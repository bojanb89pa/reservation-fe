// `.ics` rezervacije (epic:156): čitanje fajla, prilog iz mejla i priprema zaposlenog koji potvrđuje.

import { expect } from '@playwright/test';
import { env } from '../env';
import { ApiClient, type Credentials } from './api';
import { assertStatus } from './partners';

export const calendarPath = (reservationId: string) => `/reservations/${reservationId}/calendar.ics`;
export const partnerCalendarPath = (reservationId: string) =>
  `/client-applications/reservations/${reservationId}/calendar.ics`;

/** Ime fajla pod kojim FE čuva preuzeti kalendar (isto kao BE `Content-Disposition`). */
export const calendarFileName = (reservationId: string) => `reservation-${reservationId}.ics`;

/** Redovi `.ics` fajla posle spajanja prelomljenih (RFC 5545 „line folding“). */
function unfold(ics: string): string[] {
  return ics.replace(/\r?\n[ \t]/g, '').split(/\r?\n/).filter((line) => line.length > 0);
}

/** Jedini red sa datim svojstvom, ceo (sa parametrima, npr. `DTSTART;TZID=...:...`). */
export function icsLine(ics: string, property: string): string {
  const lines = unfold(ics).filter((line) => line.startsWith(`${property}:`) || line.startsWith(`${property};`));
  expect(lines, `očekivan tačno jedan ${property} u:\n${ics}`).toHaveLength(1);
  return lines[0]!;
}

/** Vrednost svojstva (deo posle poslednje dvotačke). */
export function icsValue(ics: string, property: string): string {
  const line = icsLine(ics, property);
  return line.slice(line.lastIndexOf(':') + 1);
}

/** Red svojstva unutar `VEVENT` bloka (`VTIMEZONE` ima svoj `DTSTART`). */
export function eventLine(ics: string, property: string): string {
  const event = /BEGIN:VEVENT[\s\S]*?END:VEVENT/.exec(ics)?.[0];
  if (!event) throw new Error(`nema VEVENT bloka u:\n${ics}`);
  return icsLine(event, property);
}

/** Trajanje događaja u minutima (`DTEND` − `DTSTART`, oba u istoj zoni). */
export function icsDurationMinutes(ics: string): number {
  const millis = (property: string) => {
    const line = eventLine(ics, property);
    const match = /:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/.exec(line);
    if (!match) throw new Error(`${property} nije datum i vreme: ${line}`);
    const [y, mo, d, h, mi, s] = match.slice(1).map(Number) as [number, number, number, number, number, number];
    return Date.UTC(y, mo - 1, d, h, mi, s);
  };
  return (millis('DTEND') - millis('DTSTART')) / 60_000;
}

/** Fajl bez `DTSTAMP` (trenutak generisanja), za poređenje dva preuzimanja iste rezervacije. */
export function withoutDtstamp(ics: string): string[] {
  return unfold(ics).filter((line) => !line.startsWith('DTSTAMP'));
}

/** `text/calendar` (ili `.ics`) delovi sirovog MIME mejla, dekodirani. */
function calendarParts(mime: string): string[] {
  const separator = /\r?\n\r?\n/.exec(mime);
  if (!separator) return [];
  const headers = mime.slice(0, separator.index).replace(/\r?\n[ \t]+/g, ' ');
  const body = mime.slice(separator.index + separator[0].length);
  const header = (name: string) => new RegExp(`^${name}:(.*)$`, 'im').exec(headers)?.[1]?.trim() ?? '';
  const contentType = header('Content-Type');

  const boundary = /^multipart\/.*boundary="?([^";]+)"?/i.exec(contentType)?.[1];
  if (boundary) {
    // Prvi deo je preambula, poslednji epilog (posle `--boundary--`).
    return body
      .split(`--${boundary}`)
      .slice(1, -1)
      .flatMap((part) => calendarParts(part.replace(/^\r?\n/, '')));
  }
  const isCalendar =
    /^(text\/calendar|application\/ics)/i.test(contentType) || /\.ics\b/i.test(header('Content-Disposition'));
  if (!isCalendar) return [];

  const encoding = header('Content-Transfer-Encoding').toLowerCase();
  if (encoding === 'base64') return [Buffer.from(body, 'base64').toString('utf8')];
  if (encoding === 'quoted-printable') {
    const bytes = body
      .replace(/=\r?\n/g, '')
      .replace(/=([0-9A-F]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
    return [Buffer.from(bytes, 'latin1').toString('utf8')];
  }
  return [body];
}

async function mailpitFetch(path: string): Promise<Response> {
  const response = await fetch(`${env.mailpitUrl}${path}`);
  if (!response.ok) throw new Error(`Mailpit ${path}: HTTP ${response.status}`);
  return response;
}

/**
 * Čeka mejl za `to` sa `.ics` pozivnicom (`METHOD:REQUEST`) i vraća njen sadržaj. Mejl o
 * potvrdi ne šalje se odmah: auth-service povremeno preuzima obaveštenja od resource-service-a,
 * pa je čekanje dugo.
 */
export async function waitForCalendarInvite(to: string, timeoutMs = 180_000): Promise<string> {
  let invite: string | undefined;
  await expect
    .poll(
      async () => {
        const query = encodeURIComponent(`to:"${to}"`);
        const search = await mailpitFetch(`/api/v1/search?query=${query}&limit=20`);
        const { messages } = (await search.json()) as { messages: { ID: string }[] };
        for (const { ID } of messages) {
          const raw = await (await mailpitFetch(`/api/v1/message/${ID}/raw`)).text();
          invite = calendarParts(raw).find((ics) => /^METHOD:REQUEST\r?$/m.test(ics));
          if (invite) return true;
        }
        return false;
      },
      { message: `mejl sa .ics pozivnicom za ${to} nije stigao`, timeout: timeoutMs, intervals: [2_000] },
    )
    .toBe(true);
  return invite!;
}

/**
 * Nalog postaje zaposleni biznisa, da bi mogao da potvrdi rezervaciju (vlasnik bez EMPLOYEE
 * članstva to ne može). Članstvo se vezuje za nalog tek kad on sam pozove `GET /businesses/me`.
 */
export async function makeEmployee(
  adminApi: ApiClient,
  employeeApi: ApiClient,
  businessId: string,
  employee: Credentials,
): Promise<void> {
  await assertStatus(
    await adminApi.post(`/businesses/${businessId}/employees`, { data: { email: employee.email } }),
    200,
    `POST /businesses/${businessId}/employees`,
  );
  await expect
    .poll(async () => {
      const response = await adminApi.get(`/businesses/${businessId}/employees`);
      if (!response.ok()) return false;
      return ((await response.json()) as { email: string | null }[]).some((e) => e.email === employee.email);
    })
    .toBe(true);
  await assertStatus(await employeeApi.get('/businesses/me'), 200, 'GET /businesses/me');
}

/** Zaposleni potvrđuje rezervaciju (`PENDING_APPROVAL` → `CONFIRMED`). */
export async function approveReservation(
  employeeApi: ApiClient,
  resourceId: string,
  reservationId: string,
): Promise<void> {
  await assertStatus(
    await employeeApi.post(`/resources/${resourceId}/reservations/${reservationId}/approve`),
    200,
    'POST .../approve',
  );
}
