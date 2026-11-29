import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ContactMessage } from '@fe/domain';
import { DashboardContactMessageDetailPage } from '../DashboardContactMessageDetailPage';
import i18n from '../../../i18n';

const mockUpdate = vi.fn();
const mockUseContactMessage = vi.fn();

vi.mock('../../../hooks/useContactMessages', () => ({
  useContactMessage: (...args: unknown[]) => mockUseContactMessage(...args),
  useUpdateContactMessage: () => ({ mutateAsync: mockUpdate, isPending: false }),
}));

const base: ContactMessage = {
  id: 'm1',
  name: 'Ana',
  email: 'sender@example.test',
  category: 'BUG',
  message: 'Something is broken.',
  userId: null,
  status: 'NEW',
  answeredAt: null,
  answeredBy: null,
  adminNote: null,
  createdAt: '2026-11-01T10:00:00Z',
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/dashboard/contact-messages/m1']}>
      <Routes>
        <Route
          path="/dashboard/contact-messages/:id"
          element={<DashboardContactMessageDetailPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DashboardContactMessageDetailPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('en');
    mockUpdate.mockResolvedValue(base);
    mockUseContactMessage.mockReturnValue({ data: base, isLoading: false, isError: false });
  });

  it('shows the message to the admin', () => {
    renderPage();
    expect(screen.getByText('Something is broken.')).toBeTruthy();
    expect(screen.getByText('sender@example.test')).toBeTruthy();
  });

  it('marks the message as answered', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Mark as answered' }));
    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith({ id: 'm1', command: { status: 'ANSWERED' } }),
    );
  });

  it('archives the message', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith({ id: 'm1', command: { status: 'ARCHIVED' } }),
    );
  });

  it('saves the admin note', async () => {
    renderPage();
    const save = screen.getByRole('button', { name: 'Save note' });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'Called back' } });
    fireEvent.click(save);
    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith({ id: 'm1', command: { adminNote: 'Called back' } }),
    );
  });
});
