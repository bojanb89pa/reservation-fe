import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ContactMessageRateLimitError, ValidationError } from '@fe/domain';
import { ContactPage } from '../ContactPage';
import i18n from '../../i18n';

const mockSubmit = vi.fn();
const mockUseCurrentUser = vi.fn();

vi.mock('../../hooks/useContactMessages', () => ({
  useSubmitContactMessage: () => ({ mutateAsync: mockSubmit, isPending: false }),
}));

vi.mock('../../hooks/useProfilePicture', () => ({
  useCurrentUser: () => mockUseCurrentUser(),
}));

function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ana Anić' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ana@example.test' } });
  fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'BUG' } });
  fireEvent.change(screen.getByLabelText('Message'), {
    target: { value: 'Something is broken on the page.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
}

describe('ContactPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    mockUseCurrentUser.mockReturnValue({ user: null });
    mockSubmit.mockResolvedValue(undefined);
    await i18n.changeLanguage('en');
  });

  it('submits the form with an empty honeypot and shows the confirmation', async () => {
    render(<ContactPage />);
    fillAndSubmit();

    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
    expect(mockSubmit).toHaveBeenCalledWith({
      name: 'Ana Anić',
      email: 'ana@example.test',
      category: 'BUG',
      message: 'Something is broken on the page.',
      honeypot: '',
      language: 'en',
    });
    expect(screen.getByText('Message sent')).toBeTruthy();
  });

  it('sends language sr when the UI is Serbian', async () => {
    await i18n.changeLanguage('sr');
    render(<ContactPage />);
    fireEvent.change(screen.getByLabelText('Ime'), { target: { value: 'Ana Anić' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ana@example.test' } });
    fireEvent.change(screen.getByLabelText('Poruka'), {
      target: { value: 'Nešto ne radi na stranici.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Pošalji poruku' }));
    await waitFor(() => expect(mockSubmit).toHaveBeenCalled());
    expect(mockSubmit.mock.calls[0][0].language).toBe('sr');
  });

  it('prefills name and email for a signed-in user', async () => {
    mockUseCurrentUser.mockReturnValue({
      user: { firstName: 'Mika', lastName: 'Mikić', email: 'mika@example.test' },
    });
    render(<ContactPage />);
    await waitFor(() =>
      expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Mika Mikić'),
    );
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('mika@example.test');
  });

  it('keeps the honeypot hidden from assistive tech and the tab order', () => {
    const { container } = render(<ContactPage />);
    const honeypot = container.querySelector('input[name="honeypot"]') as HTMLInputElement;
    expect(honeypot.tabIndex).toBe(-1);
    expect(honeypot.getAttribute('autocomplete')).toBe('off');
    expect(honeypot.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(honeypot.value).toBe('');
  });

  it('shows the rate limit message on 429', async () => {
    mockSubmit.mockRejectedValue(new ContactMessageRateLimitError());
    render(<ContactPage />);
    fillAndSubmit();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'You have sent too many messages. Please try again later.',
    );
  });

  it('shows the validation error from the backend', async () => {
    mockSubmit.mockRejectedValue(new ValidationError('Email is not valid'));
    render(<ContactPage />);
    fillAndSubmit();
    expect((await screen.findByRole('alert')).textContent).toBe('Email is not valid');
  });
});
