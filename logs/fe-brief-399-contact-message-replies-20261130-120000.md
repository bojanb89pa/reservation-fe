# FE brief: admin replies to contact messages (#399, parent #394)

Auth-service endpoints (base path `/auth`), all require `ROLE_ADMIN` (401 without token, 403 otherwise).

## Endpoints

### POST /auth/admin/contact-messages/{id}/replies
- Body: `SendContactReplyRequest`
- Response: `201` with `ContactReplyResponse` for BOTH outcomes; distinguish by `deliveryStatus`.
- On `SENT` the message becomes `ANSWERED` (refetch `GET /auth/admin/contact-messages/{id}` for `status`, `answeredAt`, `answeredBy`).
- On `FAILED` the message stays `NEW`; show `error` and offer resend (a new POST creates a new record).

### GET /auth/admin/contact-messages/{id}/replies
- Response: `200` with `ContactReplyResponse[]`, oldest first, including FAILED.

### POST /auth/contact (public form) — changed
- New optional field `language` (`"sr"` | `"en"`, default `sr`). Send the current UI language so the reply email is localized. Other values → 400.

## TypeScript

```ts
interface SendContactReplyRequest {
  body: string; // required, not blank, max 5000
}

type ContactReplyDeliveryStatus = 'SENT' | 'FAILED';

interface ContactReplyResponse {
  id: string;
  body: string;
  sentAt: string; // UTC LocalDateTime, ISO
  deliveryStatus: ContactReplyDeliveryStatus;
  error: string | null;
}

interface SubmitContactMessageRequest {
  name: string;
  email: string;
  category: string;
  message: string;
  honeypot?: string | null;
  language?: 'sr' | 'en' | null; // new
}
```

## Errors
- 400: blank/too long `body`, or unsupported `language`
- 401: no token; 403: not admin
- 404: contact message does not exist

## Suggested FE feature
`admin-contact-message-replies`: reply form + reply history on the admin contact message detail page; pass `language` from the contact form.
Command: `./scripts/implement-feature.sh <fe-repo> admin-contact-message-replies`
