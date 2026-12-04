import { describe, it, expect } from 'vitest';
import type { BusinessMembership, User } from '@fe/domain';
import { resolveMemberEmails } from '../resolveMemberEmails';
import { mergeEmailSuggestions } from '../mergeEmailSuggestions';

const m = (userId: string | null, email: string | null): BusinessMembership => ({
  id: `m-${userId ?? email}`,
  businessId: 'b1',
  userId,
  email,
  role: 'OWNER',
});
const users = (...list: Array<[string, string]>) =>
  new Map(list.map(([id, email]) => [id, { id, email } as User]));

describe('resolveMemberEmails', () => {
  it('uses the account email for a membership with userId', () => {
    expect(resolveMemberEmails([m('u1', null)], users(['u1', 'owner@x.rs']))).toEqual([
      'owner@x.rs',
    ]);
  });

  it('uses the invite email when there is no account', () => {
    expect(resolveMemberEmails([m(null, 'invited@x.rs')], new Map())).toEqual(['invited@x.rs']);
  });

  it('skips members whose account is not loaded yet', () => {
    expect(resolveMemberEmails([m('u1', null), m(null, 'invited@x.rs')], new Map())).toEqual([
      'invited@x.rs',
    ]);
  });

  it('keeps input order and duplicates are dropped by mergeEmailSuggestions', () => {
    const emails = resolveMemberEmails(
      [m('u1', null), m('u2', null), m(null, 'OWNER@x.rs'), m(null, 'z@x.rs')],
      users(['u1', 'owner@x.rs'], ['u2', 'b@x.rs']),
    );
    expect(emails).toEqual(['owner@x.rs', 'b@x.rs', 'OWNER@x.rs', 'z@x.rs']);
    expect(mergeEmailSuggestions(emails)).toEqual(['owner@x.rs', 'b@x.rs', 'z@x.rs']);
  });
});
