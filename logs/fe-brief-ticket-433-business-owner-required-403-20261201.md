# FE brief — #433: `error.business.owner_required` je sada 403 (resource-service)

## Šta se menja u API-ju
Greška `error.business.owner_required` ("samo vlasnik") u resource-service-u vraća **HTTP 403** umesto 409 (isto kao auth-service `notify-membership`). Telo greške je nepromenjeno: `{ "message": string, "code": "error.business.owner_required" }`.

| Metoda | Putanja | Telo zahteva | Odgovor |
|---|---|---|---|
| PATCH | `/api/businesses/{id}/overlapping-pending-reservations` | nepromenjeno | nepromenjen; greška 403 |
| PUT | `/api/businesses/{id}/cancellation-deadline` | nepromenjeno | nepromenjen; greška 403 |
| DELETE | `/api/businesses/{id}/cancellation-deadline` | — | nepromenjen; greška 403 |

Isti kod/status važi i za `POST /api/businesses/{id}/owners` i `/employees` (već je bio 403 preko mapiranja po kodu).

## TypeScript

```ts
interface ApiErrorBody { message: string; code?: string }
// 403 + code === 'error.business.owner_required' -> "samo vlasnik"
```

## Kodovi grešaka

| code | status | značenje |
|---|---|---|
| `error.business.owner_required` | 403 (ranije 409) | Pozivalac nije vlasnik biznisa |

Ostali statusi tih ruta (401, 404, 422 `cancellation_min_notice_invalid`) su isti.

## FE posao (reservation-fe)
- `apiError.ts`: `toCancellationDeadlineError` treba da očekuje 403 + `error.business.owner_required`; grana za overlapping-pending da mapira 403 u domensku grešku sa tim kodom (ne `ConflictError`). Ukloniti `WARNING` komentar na `apiError.ts:306`.
- `OverlappingPendingSection.tsx` i `CancellationDeadlineSection.tsx`: i dalje prikazuju poruku "samo vlasnik", sada za 403.
- Ažurirati testove za `apiError` i obe komponente.

Predlog naziva feature-a: `owner-required-403`.
