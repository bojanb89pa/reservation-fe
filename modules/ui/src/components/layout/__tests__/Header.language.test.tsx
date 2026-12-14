import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { User } from '@fe/domain';
import { Header } from '../Header';
import i18n from '../../../i18n';

const mutate = vi.fn();
let currentUser: User | null = null;

vi.mock('../../../hooks/useAuth', () => ({
  useAuth: () => ({
    isAuthenticated: currentUser !== null,
    logout: vi.fn(),
    initiateLogin: vi.fn(),
  }),
}));
vi.mock('../../../hooks/useBusinesses', () => ({ useHasActiveBusiness: () => false }));
vi.mock('../../../hooks/useProfilePicture', () => ({
  useCurrentUser: () => ({ user: currentUser }),
}));
vi.mock('../../../hooks/useUpdateOwnProfile', () => ({
  useUpdateOwnProfile: () => ({ mutate, isPending: false }),
}));

function makeUser(language: string | null): User {
  return {
    id: 'u1',
    firstName: 'Ana',
    lastName: 'Anic',
    language,
  } as User;
}

function renderHeader() {
  return render(
    <MemoryRouter>
      <Header />
    </MemoryRouter>,
  );
}

describe('Header language switch', () => {
  beforeEach(async () => {
    mutate.mockReset();
    localStorage.clear();
    currentUser = null;
    await i18n.changeLanguage('en');
  });

  it('writes the chosen language to the profile for a signed-in user', () => {
    currentUser = makeUser('en');
    renderHeader();
    mutate.mockReset();

    fireEvent.click(screen.getAllByRole('button', { name: 'SR' })[0]);

    expect(mutate).toHaveBeenCalledWith(
      { firstName: 'Ana', lastName: 'Anic', language: 'sr' },
      undefined,
    );
    expect(localStorage.getItem('lang')).toBe('sr');
  });

  it('does not call the profile update for a signed-out visitor', () => {
    renderHeader();
    fireEvent.click(screen.getAllByRole('button', { name: 'SR' })[0]);
    expect(mutate).not.toHaveBeenCalled();
    expect(localStorage.getItem('lang')).toBe('sr');
  });

  it('adopts the profile language after sign-in', () => {
    currentUser = makeUser('sr');
    renderHeader();
    expect(i18n.language).toBe('sr');
    expect(mutate).not.toHaveBeenCalled();
  });

  it('writes the current UI language once when the profile has none', () => {
    currentUser = makeUser(null);
    const { rerender } = renderHeader();
    rerender(
      <MemoryRouter>
        <Header />
      </MemoryRouter>,
    );
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith({ firstName: 'Ana', lastName: 'Anic', language: 'en' });
  });
});
