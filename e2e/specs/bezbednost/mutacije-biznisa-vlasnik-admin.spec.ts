// Epic #168 · resource-service: provera prava (vlasnik/admin) na svim mutacijama biznisa
//
// Pokriva kriterijum iz kontrolnog tiketa reservation-agents#168:
//  - za svaki endpoint sa spiska: vlasnik prolazi, admin (koji nije član) prolazi,
//    zaposleni i korisnik izvan biznisa dobijaju 403 `owner_required` i ništa se ne menja;
//  - `businessId` iz putanje koji ne odgovara entitetu daje 403 ili 404;
//  - mutacije /business-categories su samo za admina.
//
// Napomena: PUT .../place (traži pravi Google placeId) i PUT|DELETE .../image (traži
// prethodno otpremljen fajl) ne mogu da uspeju u CI-ju bez spoljnih servisa, pa se za
// vlasnika i admina proverava samo da odgovor NIJE 403; za ostale je 403 egzaktno.

import { deflateSync } from 'node:zlib';
import type { APIResponse } from '@playwright/test';
import { expect, test } from '../../fixtures/auth';
import { ApiClient, adminCredentials, createActivatedUser, uniqueEmail, uniqueName } from '../../fixtures/api';
import type { Credentials } from '../../fixtures/api';

interface IdDto {
  id: string;
}
interface ErrorDto {
  code?: string;
}
interface UserSummaryDto {
  id: string;
  email: string;
}
interface PageResponseDto<T> {
  content: T[];
}

const OWNER_REQUIRED_CODE = 'error.business.owner_required';

function locationPayload() {
  return {
    name: uniqueName('Lokacija'),
    addressLine1: uniqueName('Ulica'),
    city: 'Novi Sad',
    postalCode: '21000',
    countryCode: 'RS',
    latitude: 45.2671,
    longitude: 19.8335,
  };
}

const servicePayload = (name: string) => ({
  name,
  minDuration: 30,
  maxDuration: 30,
  durationUnit: 'MINUTES',
  durationStep: 15,
});

async function describeResponse(response: APIResponse): Promise<string> {
  return `HTTP ${response.status()} ${await response.text()}`;
}

async function expectStatus(response: APIResponse, expected: number, label: string): Promise<void> {
  expect(response.status(), `${label}: očekivan HTTP ${expected}, stiglo ${await describeResponse(response)}`).toBe(
    expected,
  );
}

async function expectOwnerRequired(response: APIResponse, label: string): Promise<void> {
  await expectStatus(response, 403, label);
  expect(((await response.json()) as ErrorDto).code, `${label}: code`).toBe(OWNER_REQUIRED_CODE);
}

async function userIdOf(adminApi: ApiClient, email: string): Promise<string> {
  const accounts = await adminApi.auth.get('users/admin/accounts', { params: { search: email } });
  await expectStatus(accounts, 200, 'GET /auth/users/admin/accounts');
  const found = ((await accounts.json()) as PageResponseDto<UserSummaryDto>).content.find((u) => u.email === email);
  if (!found) throw new Error(`korisnik ${email} nije pronađen u admin pretrazi`);
  return found.id;
}

interface MembershipDto {
  userId: string;
  email: string;
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** Validan PNG 8x8 (isti kao u verzionisan-url-slike.spec.ts). */
function createPng(): Buffer {
  const size = 8;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(size * 3, 0x80)]);
  const raw = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Pozivalac otprema svoju sliku: BE prvo preuzima upload (nepoznat uploadId → 404),
 * pa tek onda proverava prava, zato 403 traži pravi uploadId samog pozivaoca.
 */
async function uploadImage(api: ApiClient): Promise<string> {
  const response = await api.post('/files', {
    multipart: { type: 'business-image', file: { name: 'slika.png', mimeType: 'image/png', buffer: createPng() } },
  });
  expect(response.ok(), `POST /files: HTTP ${response.status()} ${await response.text()}`).toBe(true);
  return ((await response.json()) as { uploadId: string }).uploadId;
}

/** userId iz liste članova biznisa (read-model može da kasni, zato se čeka). */
async function memberIdOf(
  api: ApiClient,
  businessId: string,
  role: 'owners' | 'employees',
  email: string,
): Promise<string> {
  let found: string | undefined;
  await expect
    .poll(
      async () => {
        const r = await api.get(`/businesses/${businessId}/${role}`);
        if (!r.ok()) return false;
        found = ((await r.json()) as MembershipDto[]).find((m) => m.email === email)?.userId;
        return Boolean(found);
      },
      { message: `${email} nije viđen u listi ${role}` },
    )
    .toBe(true);
  return found!;
}

interface Fixture {
  businessId: string;
  locationId: string;
  serviceId: string;
  deletableServiceId: string;
  linkableServiceId: string;
  resourceId: string;
  ruleId: string;
  employeeId: string;
  coOwnerId: string;
}

/** Biznis sa jednom lokacijom, uslugama, resursom, pravilom, zaposlenim i drugim vlasnikom. */
async function createFixture(owner: Credentials, ownerId: string): Promise<Fixture> {
  const adminApi = await ApiClient.as(adminCredentials());
  const ownerApi = await ApiClient.as(owner);
  try {
    const created = await adminApi.post('/businesses/admin', {
      data: { name: uniqueName('E2E Prava'), ownerId, location: locationPayload() },
    });
    await expectStatus(created, 200, 'POST /businesses/admin');
    const businessId = ((await created.json()) as IdDto).id;

    const locations = await ownerApi.get(`/businesses/${businessId}/locations`);
    await expectStatus(locations, 200, 'GET locations');
    const locationId = ((await locations.json()) as IdDto[])[0]!.id;

    const makeService = async (prefix: string): Promise<string> => {
      const r = await ownerApi.post(`/businesses/${businessId}/services`, { data: servicePayload(uniqueName(prefix)) });
      await expectStatus(r, 200, 'priprema usluge');
      return ((await r.json()) as IdDto).id;
    };
    const serviceId = await makeService('Usluga');
    const deletableServiceId = await makeService('Usluga za brisanje');
    const linkableServiceId = await makeService('Usluga za lokaciju');

    const resource = await ownerApi.post(`/businesses/${businessId}/resources`, {
      data: { id: null, businessId, type: 'EMPLOYEE', name: uniqueName('Resurs') },
    });
    await expectStatus(resource, 200, 'priprema resursa');
    const resourceId = ((await resource.json()) as IdDto).id;

    const rule = await ownerApi.post(`/resources/${resourceId}/availability-rules`, {
      data: { id: null, resourceId, dayOfWeek: 'MONDAY', startTime: '08:00', endTime: '12:00' },
    });
    await expectStatus(rule, 200, 'priprema pravila');
    const ruleId = ((await rule.json()) as IdDto).id;

    const employee = await createActivatedUser({ email: uniqueEmail('prava-zaposleni') });
    await expectStatus(
      await ownerApi.post(`/businesses/${businessId}/employees`, { data: { email: employee.email } }),
      200,
      'priprema zaposlenog',
    );
    // Zaposleni se upisuje kao pending (userId = null, uparen po email-u); pravi userId se
    // upisuje tek kad zaposleni pozove GET /businesses/me.
    const employeeApi = await ApiClient.as(employee);
    try {
      await expectStatus(await employeeApi.get('/businesses/me'), 200, 'razrešavanje pending članstva zaposlenog');
    } finally {
      await employeeApi.dispose();
    }
    const coOwner = await createActivatedUser({ email: uniqueEmail('prava-savlasnik') });
    await expectStatus(
      await adminApi.post(`/businesses/${businessId}/owners`, { data: { email: coOwner.email } }),
      200,
      'priprema drugog vlasnika',
    );
    // Isto kao kod zaposlenog: vlasničko članstvo je pending dok drugi vlasnik ne pozove /businesses/me.
    const coOwnerApi = await ApiClient.as(coOwner);
    try {
      await expectStatus(await coOwnerApi.get('/businesses/me'), 200, 'razrešavanje pending članstva drugog vlasnika');
    } finally {
      await coOwnerApi.dispose();
    }

    return {
      businessId,
      locationId,
      serviceId,
      deletableServiceId,
      linkableServiceId,
      resourceId,
      ruleId,
      employeeId: await memberIdOf(ownerApi, businessId, 'employees', employee.email),
      coOwnerId: await memberIdOf(ownerApi, businessId, 'owners', coOwner.email),
    };
  } finally {
    await adminApi.dispose();
    await ownerApi.dispose();
  }
}

interface Mutation {
  name: string;
  /** true = ne može da uspe bez spoljnog servisa; dozvoljenom pozivaocu se proverava samo „nije 403“. */
  external?: boolean;
  run: (api: ApiClient, f: Fixture) => Promise<APIResponse>;
}

const MUTATIONS: Mutation[] = [
  {
    name: 'POST /businesses/{id}/resources',
    run: (api, f) =>
      api.post(`/businesses/${f.businessId}/resources`, {
        data: { id: null, businessId: f.businessId, type: 'EMPLOYEE', name: uniqueName('Resurs') },
      }),
  },
  {
    name: 'POST /resources/{id}/availability-rules',
    run: (api, f) =>
      api.post(`/resources/${f.resourceId}/availability-rules`, {
        data: { id: null, resourceId: f.resourceId, dayOfWeek: 'TUESDAY', startTime: '08:00', endTime: '12:00' },
      }),
  },
  {
    name: 'POST /businesses/{id}/locations',
    run: (api, f) => api.post(`/businesses/${f.businessId}/locations`, { data: locationPayload() }),
  },
  {
    name: 'POST /businesses/{id}/locations/{loc}/resources',
    run: (api, f) =>
      api.post(`/businesses/${f.businessId}/locations/${f.locationId}/resources`, {
        data: { resourceId: f.resourceId },
      }),
  },
  {
    name: 'DELETE /businesses/{id}/locations/{loc}/resources/{resourceId}',
    run: (api, f) => api.delete(`/businesses/${f.businessId}/locations/${f.locationId}/resources/${f.resourceId}`),
  },
  {
    name: 'POST /businesses/{id}/locations/{loc}/services',
    run: (api, f) =>
      api.post(`/businesses/${f.businessId}/locations/${f.locationId}/services`, {
        data: { serviceId: f.linkableServiceId },
      }),
  },
  {
    name: 'DELETE /businesses/{id}/locations/{loc}/services/{serviceId}',
    run: (api, f) =>
      api.delete(`/businesses/${f.businessId}/locations/${f.locationId}/services/${f.linkableServiceId}`),
  },
  {
    name: 'PUT /businesses/{id}/locations/{loc}/place',
    external: true,
    run: (api, f) =>
      api.put(`/businesses/${f.businessId}/locations/${f.locationId}/place`, {
        data: { placeId: 'e2e-nepostojeci-place' },
      }),
  },
  {
    name: 'POST /businesses/{id}/locations/{loc}/confirm',
    run: (api, f) => api.post(`/businesses/${f.businessId}/locations/${f.locationId}/confirm`),
  },
  {
    name: 'POST /businesses/{id}/services',
    run: (api, f) =>
      api.post(`/businesses/${f.businessId}/services`, { data: servicePayload(uniqueName('Nova usluga')) }),
  },
  {
    name: 'PUT /businesses/{id}/services/{serviceId}',
    run: (api, f) =>
      api.put(`/businesses/${f.businessId}/services/${f.serviceId}`, {
        data: servicePayload(uniqueName('Izmenjena usluga')),
      }),
  },
  {
    name: 'DELETE /businesses/{id}/services/{serviceId}',
    run: (api, f) => api.delete(`/businesses/${f.businessId}/services/${f.deletableServiceId}`),
  },
  {
    name: 'PUT /businesses/{id}/category',
    run: (api, f) => api.put(`/businesses/${f.businessId}/category`, { data: { categoryId: null } }),
  },
  {
    name: 'PUT /businesses/{id}/image',
    external: true,
    run: async (api, f) => api.put(`/businesses/${f.businessId}/image`, { data: { uploadId: await uploadImage(api) } }),
  },
  {
    name: 'DELETE /businesses/{id}/image',
    external: true,
    run: (api, f) => api.delete(`/businesses/${f.businessId}/image`),
  },
  {
    name: 'DELETE /resources/{id}/availability-rules/{ruleId}',
    run: (api, f) => api.delete(`/resources/${f.resourceId}/availability-rules/${f.ruleId}`),
  },
  {
    name: 'DELETE /businesses/{id}/employees/{userId}',
    run: (api, f) => api.delete(`/businesses/${f.businessId}/employees/${f.employeeId}`),
  },
  {
    name: 'DELETE /businesses/{id}/owners/{userId}',
    run: (api, f) => api.delete(`/businesses/${f.businessId}/owners/${f.coOwnerId}`),
  },
];

async function snapshot(api: ApiClient, f: Fixture): Promise<string> {
  const read = async (path: string): Promise<unknown> => {
    const r = await api.get(path);
    await expectStatus(r, 200, `GET ${path}`);
    return r.json();
  };
  return JSON.stringify({
    business: await read(`/businesses/${f.businessId}`),
    services: await read(`/businesses/${f.businessId}/services`),
    resources: await read(`/businesses/${f.businessId}/resources`),
    locations: await read(`/businesses/${f.businessId}/locations`),
  });
}

async function createOwner(): Promise<{ owner: Credentials; ownerId: string }> {
  const owner = await createActivatedUser({ email: uniqueEmail('prava-vlasnik') });
  const adminApi = await ApiClient.as(adminCredentials());
  try {
    return { owner, ownerId: await userIdOf(adminApi, owner.email) };
  } finally {
    await adminApi.dispose();
  }
}

test.describe('epic:168 mutacije biznisa: vlasnik ili admin', () => {
  test.describe.configure({ timeout: 240_000 });

  test('API: korisnik izvan biznisa i zaposleni dobijaju 403 owner_required na svim mutacijama, ništa se ne menja', async () => {
    const { owner, ownerId } = await createOwner();
    const fixture = await createFixture(owner, ownerId);
    const outsider = await createActivatedUser({ email: uniqueEmail('prava-tudji') });
    const employee = await createActivatedUser({ email: uniqueEmail('prava-zaposleni-poziva') });

    const ownerApi = await ApiClient.as(owner);
    try {
      await expectStatus(
        await ownerApi.post(`/businesses/${fixture.businessId}/employees`, { data: { email: employee.email } }),
        200,
        'vlasnik dodaje zaposlenog koji poziva',
      );
      const before = await snapshot(ownerApi, fixture);

      for (const [who, credentials] of [
        ['tuđi korisnik', outsider],
        ['zaposleni', employee],
      ] as const) {
        const api = await ApiClient.as(credentials);
        try {
          for (const mutation of MUTATIONS) {
            await expectOwnerRequired(await mutation.run(api, fixture), `${who}, ${mutation.name}`);
          }
        } finally {
          await api.dispose();
        }
      }

      expect(await snapshot(ownerApi, fixture), 'stanje biznisa posle odbijenih mutacija').toBe(before);
    } finally {
      await ownerApi.dispose();
    }
  });

  for (const actor of ['vlasnik', 'admin'] as const) {
    test(`API: ${actor} prolazi na svim mutacijama biznisa`, async () => {
      const { owner, ownerId } = await createOwner();
      const fixture = await createFixture(owner, ownerId);
      const api = await ApiClient.as(actor === 'vlasnik' ? owner : adminCredentials());
      try {
        for (const mutation of MUTATIONS) {
          const response = await mutation.run(api, fixture);
          const label = `${actor}, ${mutation.name}`;
          if (mutation.external) {
            expect(response.status(), `${label}: ne sme biti 403, stiglo ${await describeResponse(response)}`).not.toBe(
              403,
            );
          } else {
            expect(response.ok(), `${label}: očekivan uspeh, stiglo ${await describeResponse(response)}`).toBe(true);
          }
        }
      } finally {
        await api.dispose();
      }
    });
  }

  test('API: businessId iz putanje koji ne odgovara entitetu ne daje prava (403 ili 404)', async () => {
    const mine = await createOwner();
    const theirs = await createOwner();
    const myFixture = await createFixture(mine.owner, mine.ownerId);
    const theirFixture = await createFixture(theirs.owner, theirs.ownerId);

    const ownerApi = await ApiClient.as(mine.owner);
    const theirOwnerApi = await ApiClient.as(theirs.owner);
    try {
      const before = await snapshot(theirOwnerApi, theirFixture);
      const swapped: Array<[string, () => Promise<APIResponse>]> = [
        [
          'PUT usluge tuđeg biznisa',
          () =>
            ownerApi.put(`/businesses/${myFixture.businessId}/services/${theirFixture.serviceId}`, {
              data: servicePayload(uniqueName('Otmica')),
            }),
        ],
        [
          'DELETE usluge tuđeg biznisa',
          () => ownerApi.delete(`/businesses/${myFixture.businessId}/services/${theirFixture.deletableServiceId}`),
        ],
        [
          'POST confirm tuđe lokacije',
          () => ownerApi.post(`/businesses/${myFixture.businessId}/locations/${theirFixture.locationId}/confirm`),
        ],
        [
          'POST resursa na tuđu lokaciju',
          () =>
            ownerApi.post(`/businesses/${myFixture.businessId}/locations/${theirFixture.locationId}/resources`, {
              data: { resourceId: myFixture.resourceId },
            }),
        ],
        [
          'POST pravila na tuđ resurs',
          () =>
            ownerApi.post(`/resources/${theirFixture.resourceId}/availability-rules`, {
              data: {
                id: null,
                resourceId: theirFixture.resourceId,
                dayOfWeek: 'FRIDAY',
                startTime: '08:00',
                endTime: '12:00',
              },
            }),
        ],
      ];
      for (const [name, call] of swapped) {
        const response = await call();
        expect([403, 404], `${name}: stiglo ${await describeResponse(response)}`).toContain(response.status());
      }
      expect(await snapshot(theirOwnerApi, theirFixture), 'tuđ biznis nepromenjen').toBe(before);
    } finally {
      await ownerApi.dispose();
      await theirOwnerApi.dispose();
    }
  });

  test('API: /business-categories mutacije su samo za admina', async () => {
    const { owner } = await createOwner();
    const ownerApi = await ApiClient.as(owner);
    const adminApi = await ApiClient.as(adminCredentials());
    try {
      const name = uniqueName('Kategorija prava');
      const code = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const body = { code, translations: { en: name, sr: name } };

      await expectStatus(await ownerApi.post('/business-categories', { data: body }), 403, 'vlasnik, POST kategorije');

      const created = await adminApi.post('/business-categories', { data: body });
      await expectStatus(created, 200, 'admin, POST kategorije');
      const id = ((await created.json()) as IdDto).id;

      const denied: Array<[string, Promise<APIResponse>]> = [
        ['PUT', ownerApi.put(`/business-categories/${id}`, { data: { translations: { en: 'Hack', sr: 'Hack' } } })],
        ['PUT translations', ownerApi.put(`/business-categories/${id}/translations/en`, { data: { name: 'Hack' } })],
        [
          'PATCH appearance',
          ownerApi.patch(`/business-categories/${id}/appearance`, { data: { symbol: 'X', color: '#000000' } }),
        ],
        ['DELETE', ownerApi.delete(`/business-categories/${id}`)],
      ];
      for (const [label, pending] of denied) {
        await expectStatus(await pending, 403, `vlasnik, ${label} kategorije`);
      }

      const stillThere = await adminApi.get(`/business-categories/${id}`);
      await expectStatus(stillThere, 200, 'kategorija nepromenjena');
      expect(((await stillThere.json()) as { name: string }).name).toBe(name);

      await expectStatus(
        await adminApi.patch(`/business-categories/${id}/appearance`, { data: { symbol: 'S', color: '#112233' } }),
        200,
        'admin, PATCH appearance',
      );
      await expectStatus(
        await adminApi.put(`/business-categories/${id}`, {
          data: { translations: { en: `${name} 2`, sr: `${name} 2` } },
        }),
        200,
        'admin, PUT kategorije',
      );
      await expectStatus(await adminApi.delete(`/business-categories/${id}`), 200, 'admin, DELETE kategorije');
    } finally {
      await ownerApi.dispose();
      await adminApi.dispose();
    }
  });
});
