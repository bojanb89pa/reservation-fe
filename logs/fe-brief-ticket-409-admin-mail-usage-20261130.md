# FE brief — admin mail usage (#409)

FE screen not expected for now.

## Endpoint
`GET /auth/admin/mail-usage` (ROLE_ADMIN, Bearer JWT). No request body. Not public API.

## TypeScript
```ts
type MailCategory = 'ACTIVATION' | 'PASSWORD_RESET' | 'ADMIN_PASSWORD_RESET'
  | 'BUSINESS_MEMBERSHIP' | 'RESERVATION_APPROVAL_NOTIFICATION' | 'CONTACT_REPLY';

interface MailUsageResponse {
  asOf: string;                                 // ISO instant
  sentByCategory: Record<MailCategory, number>; // last 24 h, all categories present
  totalSent: number;
  dailyLimit: number;
  reservedCritical: number;                     // non-critical mail stops at dailyLimit - reservedCritical
  remaining: number;                            // for critical mail, >= 0
  quotaExhaustedUntil: string | null;
}
```

## Errors
- 401 — missing/invalid token
- 403 — not ADMIN

## Suggestion
Feature name: `admin-mail-usage` (small card on admin dashboard showing per-category counts and remaining budget).
