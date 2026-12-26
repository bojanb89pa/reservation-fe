# FE brief — ticket #493 (auth-service light palette for login/consent)

- No FE changes required. No endpoints, DTOs or error codes were added or changed, so there are no TypeScript interfaces.
- Only `auth-service/src/main/resources/static/login.css` changed: light palette aligned with `apps/web/src/styles/tokens.css` (`[data-theme='light']`), using the values listed in the ticket. Dark palette is unchanged.
- Deviations from FE for WCAG AA contrast (FE could adopt them if the two should match):
  - `--ink-500`: `#6a6f8a` instead of `#717692` (about 4.1:1 on `--bg`).
  - Error alert text: `#c62a2f` instead of `--color-danger` `#e5484d` (about 3.2:1 on the alert background).
  - Divider and input placeholder text use `--ink-500` instead of `--ink-300` (about 1.8:1 on `--bg`).
- Suggested FE feature / implementation command: none.
