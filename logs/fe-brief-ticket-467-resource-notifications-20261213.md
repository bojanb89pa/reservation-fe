# FE brief — ticket 467 (resource reservation notifications)

Nema nove FE funkcionalnosti: novi endpointi su interni (service-to-service, auth-service -> resource-service). Jedina promena vidljiva FE-u je novo polje u MailUsage odgovoru u auth-service-u.

## Izmenjeno: MailUsageResponse (auth-service)

Dodato polje `reservedClientNotification` (budžet rezervisan za mejl klijentu i ostali nekritični mejl; mejl resursu staje na `dailyLimit - reservedCritical - reservedClientNotification`).

```ts
interface MailUsageResponse {
  asOf: string;
  sentByCategory: Record<string, number>;
  totalSent: number;
  dailyLimit: number;
  reservedCritical: number;
  reservedClientNotification: number; // novo
  remaining: number;
  quotaExhaustedUntil: string | null;
}
```

## Interni endpointi (resource-service, ne za FE)

- `GET /internal/resource-reservation-notifications?limit=50` -> `ResourceReservationNotificationResponse[]`
- `POST /internal/resource-reservation-notifications/{reservationId}/notified`, telo `{ status: "CONFIRMED"|"CANCELLED", notifiedEmail?: string|null }` -> 204

```ts
interface ResourceReservationNotificationResponse {
  reservationId: string; status: string; businessName: string; serviceName: string; resourceName: string;
  addressLine1: string|null; addressLine2: string|null; city: string|null; postalCode: string|null;
  timezone: string; startTime: string; endTime: string; clientUserId: string|null; guestEmail: string|null;
  origin: string; originClient: string|null; resourceNotificationEmail: string|null; notifiedEmail: string|null;
}
```

Greške: 400 (status nije CONFIRMED/CANCELLED), 404 (rezervacija ne postoji).

## Predlog
FE feature: prikaz `reservedClientNotification` na admin ekranu potrošnje mejlova (opciono). Komanda: `/implement-fe mail-usage-reserved-client-notification`.
