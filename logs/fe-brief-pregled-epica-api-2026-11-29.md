# FE brief: Pregled epica: api (epic:121, PR #370)

No new or changed endpoints, DTOs or request/response shapes. Only comments were cleaned up in the API layer.

One status code change (restores the pre-epic behaviour):
- `PATCH /auth/users/me` with an empty first or last name returns **422** again, with code `error.user.name_blank`. It briefly mapped to 400. FE does not use this code, so nothing to change.

Error codes: `error.user.name_blank` — first or last name is empty (HTTP 422).

Suggested FE feature: none. No FE implementation needed.
