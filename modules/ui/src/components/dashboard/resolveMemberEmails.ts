import type { BusinessMembership, User } from '@fe/domain';

/**
 * Resolves the notification address of each membership, keeping input order.
 * A membership with a `userId` uses the account email (not yet loaded → skipped);
 * a pending invite (`userId` null) uses the email stored on the membership.
 */
export function resolveMemberEmails(
  memberships: BusinessMembership[],
  usersById: Map<string, User>,
): string[] {
  const emails: string[] = [];
  for (const m of memberships) {
    const email = m.userId !== null ? usersById.get(m.userId)?.email : m.email;
    if (email) emails.push(email);
  }
  return emails;
}
