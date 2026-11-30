import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ContactMessage, ContactReply } from '@fe/domain';
import { DashboardContactMessageDetailPage } from '../DashboardContactMessageDetailPage';
import i18n from '../../../i18n';

const mockUpdate = vi.fn();
const mockUseContactMessage = vi.fn();

vi.mock('../../../hooks/useContactMessages', () => ({
  useContactMessage: (...args: unknown[]) => mockUseContactMessage(...args),
  useUpdateContactMessage: () => ({ mutateAsync: mockUpdate, isPending: false }),
}));

const mockSendReply = vi.fn();
const mockUseContactReplies = vi.fn();

vi.mock('../../../hooks/useContactReplies', () => ({
  useContactReplies: (...args: unknown[]) => mockUseContactReplies(...args),
  useSendContactReply: () => ({ mutateAsync: mockSendReply, isPending: false }),
}));

const sentReply: ContactReply = {
  id: 'r1',
  body: 'First answer',
  sentAt: '2026-11-02T10:00:00Z',
  deliveryStatus: 'SENT',
  error: null,
};
const failedReply: ContactReply = {
  id: 'r2',
  body: 'Second answer',
  sentAt: '2026-11-03T10:00:00Z',
  deliveryStatus: 'FAILED',
  error: 'SMTP down',
};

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
    mockUseContactReplies.mockReturnValue({ data: [], isError: false });
    mockSendReply.mockResolvedValue(sentReply);
  });

  it('keeps the send button disabled for blank replies', () => {
    renderPage();
    const send = screen.getByRole('button', { name: 'Send reply' }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Reply'), { target: { value: '   ' } });
    expect(send.disabled).toBe(true);
  });

  it('sends a reply and clears the form on SENT', async () => {
    renderPage();
    const field = screen.getByLabelText('Reply') as HTMLTextAreaElement;
    fireEvent.change(field, { target: { value: 'Thanks!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reply' }));
    await waitFor(() =>
      expect(mockSendReply).toHaveBeenCalledWith({ id: 'm1', command: { body: 'Thanks!' } }),
    );
    await waitFor(() => expect(field.value).toBe(''));
  });

  it('keeps the text and shows a notice on FAILED', async () => {
    mockSendReply.mockResolvedValue(failedReply);
    renderPage();
    const field = screen.getByLabelText('Reply') as HTMLTextAreaElement;
    fireEvent.change(field, { target: { value: 'Second answer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reply' }));
    await screen.findByText(/was not delivered/);
    expect(field.value).toBe('Second answer');
  });

  it('lists replies oldest first with status and error, and resends a failed one', async () => {
    mockUseContactReplies.mockReturnValue({ data: [failedReply, sentReply], isError: false });
    renderPage();
    const items = screen.getAllByTestId('contact-reply');
    expect(items[0].textContent).toContain('First answer');
    expect(items[0].textContent).toContain('Sent');
    expect(items[1].textContent).toContain('Delivery failed');
    expect(items[1].textContent).toContain('SMTP down');
    fireEvent.click(screen.getByRole('button', { name: 'Send again' }));
    await waitFor(() =>
      expect(mockSendReply).toHaveBeenCalledWith({ id: 'm1', command: { body: 'Second answer' } }),
    );
  });

  it('shows the ANSWERED status once the refreshed message is answered', () => {
    mockUseContactMessage.mockReturnValue({
      data: { ...base, status: 'ANSWERED', answeredAt: '2026-11-02T10:00:00Z', answeredBy: 'a1' },
      isLoading: false,
      isError: false,
    });
    mockUseContactReplies.mockReturnValue({ data: [sentReply], isError: false });
    renderPage();
    expect(screen.getByText('Answered by (ID)')).toBeTruthy();
    expect(screen.getByText('a1')).toBeTruthy();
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
