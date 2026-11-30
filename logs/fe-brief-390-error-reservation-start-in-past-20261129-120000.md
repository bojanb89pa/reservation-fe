# FE brief: error.reservation.start_in_past (#390, parent #387, epic #132)

## Endpoints affected (no shape change, new error response)
- `POST /api/resources/{resourceId}/reservations` (client booking)
- `POST /api/client-applications/reservations` (partner / widget)
- MCP tool `create_reservation` (returns `isError: true`, `error: "error.reservation.start_in_past"`)

Both HTTP endpoints return **422** when the reservation start has already passed in the location's time zone.

```ts
interface ErrorResponse {
  message: string;      // translated per Accept-Language (en / sr)
  code?: string | null; // "error.reservation.start_in_past"
}
```

## Error codes
| Code | HTTP | Meaning |
|---|---|---|
| `error.reservation.start_in_past` | 422 | Reservation start time is already in the past (location time zone) |

BE messages: en "The reservation start time has already passed", sr "Pocetak rezervacije je vec prosao".

## FE work
- Add translation for `error.reservation.start_in_past` (en + sr).
- Show the translated message in the reservation form and in the widget when a create call returns 422 with this code.

Suggested feature name: `reservation-start-in-past-error`
Suggested command: `./scripts/implement-feature.sh <fe-repo> reservation-start-in-past-error`
