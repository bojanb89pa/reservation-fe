# FE brief: preuzimanje .ics kalendara rezervacije (#488, parent #484)

## Endpoint-i

Oba su `GET`, bez request body-ja. Prefiks servisa je `/api`. Obe rute traže Bearer token.

| Ruta | Ko | Uslov |
|---|---|---|
| `GET /api/reservations/{id}/calendar.ics` | aplikacija (Reserva korisnik) | samo sopstvena rezervacija |
| `GET /api/client-applications/reservations/{id}/calendar.ics` | widget (partnerski korisnik) | scope `reservation:read:own` |

Request header: `Accept-Language`. FE treba da šalje **izabrani jezik aplikacije** (npr. `sr`). Koristi se primarni kod jezika (`sr-RS` → `sr`); ako header nedostaje ili je neispravan, opis je na `en`.

Response 200:
- `Content-Type: text/calendar;charset=UTF-8`
- `Content-Disposition: attachment; filename="reservation-<id>.ics"`
- Telo: `.ics` tekst (UTF-8, CRLF). `CONFIRMED` daje `METHOD:REQUEST`, a `CANCELLED` posle potvrde daje `METHOD:CANCEL`.

`ReservationResponse` se nije promenio. Ne izlaže podatak da li je otkazana rezervacija ranije bila potvrđena.

## Greške

Telo je uvek JSON, i kad je `Accept: text/calendar`:

```ts
interface ErrorResponse {
  message: string;      // lokalizovano po Accept-Language
  code: string | null;
}
```

| Status | `code` | Značenje |
|---|---|---|
| 401 | — | nema tokena ili nije ispravan |
| 403 | — | pogrešna vrsta tokena, ili partnerski token bez `reservation:read:own` |
| 404 | `error.reservation.not_found` | rezervacija ne postoji ili nije korisnikova |
| 409 | `error.reservation.calendar_not_available` | za trenutni status nema kalendara |

Pošto se traži blob, telo greške stiže kao `Blob` i treba ga pročitati i parsirati kao JSON.

## TypeScript

Nema novih request/response DTO-a. Metode repozitorijuma vraćaju blob:

```ts
downloadReservationCalendar(reservationId: string): Promise<Blob>;        // aplikacija
downloadPartnerReservationCalendar(reservationId: string): Promise<Blob>; // widget
```

## Zadaci (iz tiketa)

- `@fe/domain` i `@fe/infrastructure`: metoda u repozitorijumu rezervacija za preuzimanje `.ics` (blob preko autentifikovanog HTTP klijenta, ne običan link). Posebno za aplikaciju (`/reservations/{id}/calendar.ics`) i za widget (`/client-applications/reservations/{id}/calendar.ics`).
- `@fe/ui`:
  - dugme „Dodaj u kalendar“ na potvrđenim rezervacijama u „Moje rezervacije“;
  - isto dugme na ekranu potvrde u widget-u (iframe već ima `allow-downloads`).
- Rukovanje greškom 409.
- Testovi komponenti; E2E po pravilima repoa.

Ime fajla pri preuzimanju: `reservation-<id>.ics`. FE ga može sam sastaviti i ne mora da čita `Content-Disposition`.

## Predlog

- Naziv feature-a: `reservation-calendar-download`
- Komanda u FE repou: `./scripts/implement-feature.sh reservation-calendar-download` (proveriti prema skriptama FE repoa)
