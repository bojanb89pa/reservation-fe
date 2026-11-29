# FE brief — ticket #381

Nema FE izmena. Izmenjen je samo interni endpoint `GET /internal/reservations/pending-approval-notifications` (koristi ga auth-service), koji sada dodatno vraća `clientUserId`, `guestEmail`, `origin`, `originClient`. Endpoint nije javan i FE ga ne poziva.
