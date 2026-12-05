import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { BusinessOwnerRequiredError } from '@fe/domain';
import { ServiceSection } from '../ServiceSection';
import '../../../i18n';

const mocks = vi.hoisted(() => ({ removeError: null as Error | null }));

vi.mock('../../../hooks/useBusinessServices', () => ({
  useBusinessServices: () => ({
    data: [
      {
        id: 's1',
        name: 'Haircut',
        durationUnit: 'MINUTES',
        fixedDuration: true,
        minDuration: 30,
        maxDuration: 30,
        durationStep: 30,
      },
    ],
  }),
  useCreateBusinessService: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateBusinessService: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteBusinessService: () => ({
    mutateAsync: async () => {
      if (mocks.removeError) throw mocks.removeError;
    },
    isPending: false,
  }),
}));

describe('ServiceSection', () => {
  beforeEach(() => {
    mocks.removeError = null;
  });

  it('shows add, edit and delete to an owner or admin', () => {
    render(<ServiceSection businessId="b1" canManage />);
    expect(screen.getByRole('button', { name: '+ Add service' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('hides add, edit and delete from an employee or outsider but still lists services', () => {
    render(<ServiceSection businessId="b1" canManage={false} />);
    expect(screen.getByText('Haircut')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows the owner-only message when delete is rejected with 403', async () => {
    mocks.removeError = new BusinessOwnerRequiredError();
    render(<ServiceSection businessId="b1" canManage />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByTestId('delete-service-dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(
      await screen.findByText('Only the business owner can make this change.'),
    ).toBeInTheDocument();
  });
});
