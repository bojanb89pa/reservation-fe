import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BusinessOwnerRequiredError } from '@fe/domain';
import { DashboardBusinessPage } from '../DashboardBusinessPage';
import '../../../i18n';

const { mocks, stubModule } = vi.hoisted(() => ({
  mocks: {
    canManage: true,
    createResource: vi.fn(),
  },
  // Module stub rendering a div that exposes the `canManage` prop it received.
  stubModule: async (exportName: string, testId: string) => {
    const React = await import('react');
    return {
      [exportName]: ({ canManage }: { canManage?: boolean }) =>
        React.createElement('div', {
          'data-testid': `stub-${testId}`,
          'data-can-manage': String(canManage),
        }),
    };
  },
}));

vi.mock('../../../hooks/useBusinessMembers', () => ({
  useCanManageBusiness: () => mocks.canManage,
}));

vi.mock('../../../hooks/useAuth', () => ({ useIsAdmin: () => false }));

vi.mock('../../../hooks/useBusinesses', () => ({
  useBusiness: () => ({
    data: { id: 'b1', name: 'Barber House', status: 'ACTIVE' },
    isLoading: false,
    isError: false,
  }),
  useActivateBusiness: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRejectBusiness: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('../../../hooks/useResources', () => ({
  useResources: () => ({
    data: { content: [{ id: 'r1', name: 'Chair 1', type: 'EMPLOYEE' }] },
  }),
  useCreateResource: () => ({
    mutateAsync: (...args: unknown[]) => mocks.createResource(...args),
    isPending: false,
  }),
}));

vi.mock('../../../hooks/useAvailabilityRules', () => ({
  useAvailabilityRules: () => ({
    data: [{ id: 'rule1', dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '17:00' }],
  }),
  useCreateAvailabilityRule: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteAvailabilityRule: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

// Sections with their own tests: stubbed here to verify the page passes `canManage` down.
vi.mock('../../../components/dashboard/MemberSection', () => stubModule('MemberSection', 'member'));
vi.mock('../../../components/dashboard/LocationSection', () =>
  stubModule('LocationSection', 'location'),
);
vi.mock('../../../components/dashboard/BusinessCategorySection', () =>
  stubModule('BusinessCategorySection', 'category'),
);
vi.mock('../../../components/dashboard/BusinessImageSection', () =>
  stubModule('BusinessImageSection', 'image'),
);
vi.mock('../../../components/dashboard/OverlappingPendingSection', () => ({
  OverlappingPendingSection: () => null,
}));
vi.mock('../../../components/dashboard/CancellationDeadlineSection', () => ({
  CancellationDeadlineSection: () => null,
}));
vi.mock('../../../components/business-service/ServiceSection', () =>
  stubModule('ServiceSection', 'service'),
);
vi.mock('../../../components/dashboard/ResourceEditForm', () => ({
  ResourceEditForm: () => <form aria-label="edit-form" />,
}));
vi.mock('../../../components/dashboard/ResourceNotificationEmailField', () => ({
  ResourceNotificationEmailField: ({ errorMessage }: { errorMessage: string | null }) => (
    <div>{errorMessage}</div>
  ),
}));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/dashboard/businesses/b1']}>
      <Routes>
        <Route path="/dashboard/businesses/:id" element={<DashboardBusinessPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function openRules() {
  fireEvent.click(screen.getByRole('button', { name: 'Availability rules' }));
}

describe('DashboardBusinessPage mutations', () => {
  beforeEach(() => {
    mocks.canManage = true;
    mocks.createResource.mockReset();
  });

  it('shows resource and availability-rule actions to an owner or admin', () => {
    renderPage();
    openRules();
    expect(screen.getByRole('button', { name: '+ Add resource' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Chair 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Add rule' })).toBeInTheDocument();
    for (const s of ['member', 'location', 'category', 'image', 'service']) {
      expect(screen.getAllByTestId(`stub-${s}`)[0]).toHaveAttribute('data-can-manage', 'true');
    }
  });

  it('hides every mutation from an employee or a user outside the business', () => {
    mocks.canManage = false;
    renderPage();
    openRules();
    expect(screen.queryByRole('button', { name: '+ Add resource' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Chair 1' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Add rule' })).not.toBeInTheDocument();
    // Reading stays available.
    expect(screen.getByText('Chair 1')).toBeInTheDocument();
    expect(screen.getByText('Monday')).toBeInTheDocument();
    for (const s of ['member', 'location', 'category', 'image', 'service']) {
      expect(screen.getAllByTestId(`stub-${s}`)[0]).toHaveAttribute('data-can-manage', 'false');
    }
  });

  it('shows the owner-only message when adding a resource is rejected with 403', async () => {
    mocks.createResource.mockRejectedValue(new BusinessOwnerRequiredError());
    renderPage();
    fireEvent.change(screen.getByPlaceholderText(/name/i), { target: { value: 'Chair 2' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Add resource' }));
    expect(
      await screen.findByText('Only the business owner can make this change.'),
    ).toBeInTheDocument();
  });
});
