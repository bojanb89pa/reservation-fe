import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ContactMessage } from '@fe/domain';
import { DashboardContactMessagesPage } from '../DashboardContactMessagesPage';
import i18n from '../../../i18n';

const mockUseContactMessagesList = vi.fn();

vi.mock('../../../hooks/useContactMessages', () => ({
  useContactMessagesList: (...args: unknown[]) => mockUseContactMessagesList(...args),
}));

function message(id: string, name: string): ContactMessage {
  return {
    id,
    name,
    email: 'sender@example.test',
    category: 'GENERAL',
    message: `Message from ${name}`,
    userId: null,
    status: 'NEW',
    answeredAt: null,
    answeredBy: null,
    adminNote: null,
    createdAt: '2026-11-01T10:00:00Z',
  };
}

function listResult(content: ContactMessage[]) {
  return {
    data: {
      content,
      totalElements: content.length,
      totalPages: 1,
      page: 0,
      size: 20,
      nextCursor: null,
      prevCursor: null,
      hasNext: null,
      hasPrevious: null,
    },
    isLoading: false,
    isError: false,
  };
}

describe('DashboardContactMessagesPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('en');
    mockUseContactMessagesList.mockReturnValue(
      listResult([message('m1', 'Ana'), message('m2', 'Mika')]),
    );
  });

  it('lists messages and links each row to its detail', () => {
    render(
      <MemoryRouter>
        <DashboardContactMessagesPage />
      </MemoryRouter>,
    );
    expect(screen.getAllByTestId('contact-message-row')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Ana' }).getAttribute('href')).toBe(
      '/dashboard/contact-messages/m1',
    );
  });

  it('starts on unanswered messages and refilters by status', () => {
    render(
      <MemoryRouter>
        <DashboardContactMessagesPage />
      </MemoryRouter>,
    );
    expect(mockUseContactMessagesList).toHaveBeenLastCalledWith(
      { status: 'NEW' },
      { page: 0, size: 20 },
    );
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'ARCHIVED' } });
    expect(mockUseContactMessagesList).toHaveBeenLastCalledWith(
      { status: 'ARCHIVED' },
      { page: 0, size: 20 },
    );
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: '' } });
    expect(mockUseContactMessagesList).toHaveBeenLastCalledWith(
      { status: undefined },
      { page: 0, size: 20 },
    );
  });

  it('shows the empty state', () => {
    mockUseContactMessagesList.mockReturnValue(listResult([]));
    render(
      <MemoryRouter>
        <DashboardContactMessagesPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('No messages for the selected filter.')).toBeTruthy();
  });
});
