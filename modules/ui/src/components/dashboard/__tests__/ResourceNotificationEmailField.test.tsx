import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import { ResourceNotificationEmailField } from '../ResourceNotificationEmailField';
import { mergeEmailSuggestions } from '../mergeEmailSuggestions';
import '../../../i18n';

const mocks = vi.hoisted(() => ({
  known: {} as Record<string, string | null>,
}));

vi.mock('../../../hooks/useResources', () => ({
  useKnownResourceEmails: () => mocks.known,
}));

vi.mock('../../../hooks/useBusinessMembers', () => ({
  useBusinessMembers: (_b: string, role: string) => ({
    data:
      role === 'OWNER'
        ? [{ id: 'm1', businessId: 'b1', userId: 'u1', email: null, role }]
        : [
            { id: 'm2', businessId: 'b1', userId: null, email: 'invited@x.rs', role },
            { id: 'm3', businessId: 'b1', userId: 'u3', email: null, role },
          ],
  }),
}));

vi.mock('../../../hooks/useUsersByIds', async () => {
  const actual = await vi.importActual<typeof import('../../../hooks/useUsersByIds')>(
    '../../../hooks/useUsersByIds',
  );
  return {
    ...actual,
    useUsersByIds: () => ({
      data: [
        { id: 'u1', email: 'owner@x.rs' },
        { id: 'u3', email: 'ANNA@x.rs' },
      ],
    }),
  };
});

function Harness({ excludeResourceId }: { excludeResourceId?: string }) {
  const [value, setValue] = useState('');
  return (
    <ResourceNotificationEmailField
      businessId="b1"
      value={value}
      onChange={setValue}
      excludeResourceId={excludeResourceId}
    />
  );
}

const options = (c: HTMLElement) =>
  Array.from(c.querySelectorAll('datalist option')).map((o) => o.getAttribute('value'));

describe('ResourceNotificationEmailField', () => {
  it('offers other resources (newest first), then members, without duplicates', () => {
    mocks.known = {
      r1: 'old@x.rs',
      r2: null,
      r3: 'anna@x.rs',
      r4: 'new@x.rs',
    };
    const { container } = render(<Harness />);
    expect(options(container)).toEqual([
      'new@x.rs',
      'anna@x.rs',
      'old@x.rs',
      'owner@x.rs',
      'invited@x.rs',
    ]);
  });

  it('skips the edited resource own address', () => {
    mocks.known = { r1: 'mine@x.rs', r2: 'other@x.rs' };
    const { container } = render(<Harness excludeResourceId="r1" />);
    expect(options(container)[0]).toBe('other@x.rs');
    expect(options(container)).not.toContain('mine@x.rs');
  });

  it('allows a brand new address, shows help text and can be cleared', () => {
    mocks.known = {};
    render(<Harness />);
    const input = screen.getByLabelText('Notification email (optional)') as HTMLInputElement;
    expect(input.maxLength).toBe(320);
    expect(screen.getByText(/calendar invitation/)).toBeTruthy();
    fireEvent.change(input, { target: { value: 'brand.new@x.rs' } });
    expect(input.value).toBe('brand.new@x.rs');
    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');
  });
});

describe('mergeEmailSuggestions', () => {
  it('keeps group order and drops blanks and case-insensitive duplicates', () => {
    expect(mergeEmailSuggestions(['a@x.rs', null, ' '], ['A@x.rs', 'b@x.rs'])).toEqual([
      'a@x.rs',
      'b@x.rs',
    ]);
  });
});
