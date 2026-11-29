# FE brief — #365 api cleanup (parent #361)

No FE changes required.

## API changes
- `POST /auth/users/register` and `POST /auth/users/admin`: request body `RegisterUserRequest` no longer has the
  `profilePictureUploadId` field. It was always ignored by the server; FE does not send it.

```ts
interface RegisterUserRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}
```

## Error codes
- `error.user.name_blank` — `PATCH /auth/users/me` with a blank first or last name now returns HTTP 400
  `{ "message": "..." }` (localized sr/en: "Ime i prezime ne smeju biti prazni" / "First name and last name must not be blank").

## Suggested FE feature
None. Optionally show the `message` from the 400 response on the profile edit form.
