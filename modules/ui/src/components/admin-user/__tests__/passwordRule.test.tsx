import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { DomainError, PasswordErrorCode } from '@fe/domain';
import { RegisterPage } from '../../../pages/RegisterPage';
import { UserForm } from '../UserForm';
import { ResetPasswordDialog } from '../ResetPasswordDialog';
import { useAdminUserMessages } from '../../../hooks/useAdminUserMessages';
import { renderHook } from '@testing-library/react';
import i18n from '../../../i18n';

const registerExecute = vi.fn();

vi.mock('../../../app/container', () => ({
  env: { authBaseUrl: 'https://auth.example.test' },
  registerUseCase: { execute: (...args: unknown[]) => registerExecute(...args) },
}));

const SHORT = 'a'.repeat(7);
const OK = 'a'.repeat(8);
const BYTES_72 = 'ж'.repeat(36);
const BYTES_73 = 'ж'.repeat(36) + 'a';
const TOO_SHORT = 'Password must be at least 8 characters.';
const TOO_LONG =
  'Password is too long (maximum 72 bytes; special characters count as more than one).';

beforeEach(async () => {
  registerExecute.mockReset();
  await i18n.changeLanguage('en');
});

async function fillRegister(password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('First name'), 'Ana');
  await user.type(screen.getByLabelText('Last name'), 'Anic');
  await user.type(screen.getByLabelText('Email'), 'a@b.rs');
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Create account' }));
}

function renderRegister() {
  return render(
    <MemoryRouter>
      <RegisterPage />
    </MemoryRouter>,
  );
}

describe('RegisterPage password rule', () => {
  it('rejects 7 characters', async () => {
    renderRegister();
    await fillRegister(SHORT);
    expect(await screen.findByText(TOO_SHORT)).toBeInTheDocument();
    expect(registerExecute).not.toHaveBeenCalled();
  });

  it('accepts 8 characters and 72 bytes', async () => {
    registerExecute.mockResolvedValue(undefined);
    renderRegister();
    await fillRegister(OK);
    await waitFor(() => expect(registerExecute).toHaveBeenCalledTimes(1));
  });

  it('accepts 72 bytes', async () => {
    registerExecute.mockResolvedValue(undefined);
    renderRegister();
    await fillRegister(BYTES_72);
    await waitFor(() => expect(registerExecute).toHaveBeenCalledTimes(1));
  });

  it('rejects 73 bytes', async () => {
    renderRegister();
    await fillRegister(BYTES_73);
    expect(await screen.findByText(TOO_LONG)).toBeInTheDocument();
    expect(registerExecute).not.toHaveBeenCalled();
  });

  it('shows the localized message for a BE password error code', async () => {
    registerExecute.mockRejectedValue(
      new DomainError('raw backend text', PasswordErrorCode.TOO_SHORT),
    );
    renderRegister();
    await fillRegister(OK);
    expect(await screen.findByText(TOO_SHORT)).toBeInTheDocument();
    expect(screen.queryByText('raw backend text')).not.toBeInTheDocument();
  });
});

describe('UserForm password rule (create)', () => {
  async function submit(password: string, onSave: () => Promise<void>) {
    const user = userEvent.setup();
    render(<UserForm onSave={onSave} onCancel={vi.fn()} isPending={false} />);
    await user.type(screen.getByLabelText('Email'), 'a@b.rs');
    await user.type(screen.getByLabelText('Password'), password);
    await user.type(screen.getByLabelText('First name'), 'Ana');
    await user.type(screen.getByLabelText('Last name'), 'Anic');
    await user.click(screen.getByRole('checkbox', { name: /user/i }));
    await user.click(screen.getByRole('button', { name: 'Create user' }));
  }

  it('rejects 7 characters', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    await submit(SHORT, onSave);
    expect(await screen.findByText(TOO_SHORT)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('accepts 8 characters', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    await submit(OK, onSave);
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  });

  it('accepts 72 bytes and rejects 73 bytes', async () => {
    const ok = vi.fn().mockResolvedValue(undefined);
    await submit(BYTES_72, ok);
    await waitFor(() => expect(ok).toHaveBeenCalledTimes(1));
  });

  it('rejects 73 bytes', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    await submit(BYTES_73, onSave);
    expect(await screen.findByText(TOO_LONG)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe('ResetPasswordDialog password rule', () => {
  async function submit(password: string, onConfirm: () => Promise<void>) {
    const user = userEvent.setup();
    render(
      <ResetPasswordDialog onConfirm={onConfirm} onCancel={vi.fn()} isPending={false} />,
    );
    await user.type(screen.getByLabelText('New password'), password);
    await user.type(screen.getByLabelText('Confirm password'), password);
    await user.click(screen.getByRole('button', { name: 'Reset password' }));
  }

  it('rejects 7 characters', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    await submit(SHORT, onConfirm);
    expect(await screen.findByText(TOO_SHORT)).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('accepts 8 characters', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    await submit(OK, onConfirm);
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
  });

  it('accepts 72 bytes', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    await submit(BYTES_72, onConfirm);
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
  });

  it('rejects 73 bytes', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    await submit(BYTES_73, onConfirm);
    expect(await screen.findByText(TOO_LONG)).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('BE error code mapping (admin create/reset)', () => {
  it('maps both password codes to the same localized text', () => {
    const { result } = renderHook(() => useAdminUserMessages());
    expect(
      result.current.errorMessage(new DomainError('x', PasswordErrorCode.TOO_SHORT)),
    ).toBe(TOO_SHORT);
    expect(
      result.current.errorMessage(new DomainError('x', PasswordErrorCode.TOO_LONG)),
    ).toBe(TOO_LONG);
  });
});
