# FE brief — ticket #439 (previousNotifiedStatus)

Nema FE posla: `GET /internal/reservations/client-notifications` je interni endpoint (poziva ga auth-service), a ne FE.

## Izmena
- `GET /internal/reservations/client-notifications` — response stavka dobija novo polje `previousNotifiedStatus` (nullable; `null` kad klijent nikad nije obavešten).

```ts
type ReservationStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';

interface ClientReservationNotificationResponse {
  // ...postojeća polja nepromenjena
  previousNotifiedStatus: ReservationStatus | null;
}
```

## Greške
Bez novih kodova.

## Predlog FE
Nije potrebna FE implementacija.
