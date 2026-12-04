# FE brief — ticket #428: interni endpointi za obaveštenja klijenta (resource-service)

**FE nema izmena.** Endpointi su `/internal/*` (service-to-service, shared-secret), koristi ih samo auth-service. Nisu `@PublicApi`.

## Endpointi

- `GET /internal/reservations/client-notifications?limit=50` → 200, `ClientReservationNotificationResponse[]` (najstarije promene prvo)
- `POST /internal/reservations/{reservationId}/client-notified`, telo `{ "status": "CONFIRMED|REJECTED|CANCELLED" }` → 204

## TypeScript (informativno)

```ts
interface ClientReservationNotificationResponse {
  reservationId: string;
  status: 'CONFIRMED' | 'REJECTED' | 'CANCELLED';
  businessName: string;
  serviceName: string;
  resourceName: string;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  postalCode: string | null;
  timezone: string;
  startTime: string; // lokalno vreme lokacije
  endTime: string;
  clientUserId: string | null;
  guestEmail: string | null;
  origin: string;
  originClient: string | null;
}
interface MarkClientNotifiedRequest { status: 'CONFIRMED' | 'REJECTED' | 'CANCELLED'; }
```

## Greške

- 400: nevalidno telo (nedostaje/nepoznat `status`)
- 401/403: nedostaje ili pogrešan shared-secret
- 404: rezervacija ne postoji

## Predlog za FE

Nema FE feature-a; nije potrebna implementacija.
