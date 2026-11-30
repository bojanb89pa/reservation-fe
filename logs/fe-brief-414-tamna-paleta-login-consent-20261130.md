# FE brief — ticket #414 (auth-service dark palette for login/consent)

- No FE changes required. No endpoints or DTOs were added or changed.
- Only `auth-service/src/main/resources/static/login.css` changed: dark palette now copied from `apps/web/src/styles/tokens.css` (reservation-fe).
- Known deviation from FE: `.btn` text in dark theme is `#08090e` (not white) for WCAG AA contrast on `--primary` `#7c7cf8`. FE `.btn-primary` could adopt the same if it should match.
- Light theme alignment is a separate ticket.
