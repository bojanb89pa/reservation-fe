import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RegisterPage } from '../RegisterPage';
import i18n from '../../i18n';

vi.mock('../../app/container', () => ({
  env: { authBaseUrl: 'https://auth.example.test' },
  registerUseCase: { execute: vi.fn() },
}));

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <RegisterPage />
    </MemoryRouter>,
  );
}

describe('RegisterPage language field', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    [['sr-RS'], 'sr'],
    [['de-DE'], 'en'],
    [['en-US'], 'en'],
    [['de-DE', 'sr-Latn-RS'], 'sr'],
  ])('suggests the language for navigator.languages %j', (languages, expected) => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
    renderAt('/register');
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Language' }).value).toBe(
      expected,
    );
  });

  it('prefers the language chosen earlier with the switch', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
    localStorage.setItem('lang', 'sr');
    renderAt('/register');
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Language' }).value).toBe('sr');
  });

  it('changes the form language when the field changes', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
    renderAt('/register');
    fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), {
      target: { value: 'sr' },
    });
    expect(await screen.findByRole('combobox', { name: 'Jezik' })).toBeTruthy();
  });
});

describe('RegisterPage email prefill', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('prefills the email field from a valid ?email= query parameter and keeps it editable', () => {
    renderAt('/register?email=a%40b.rs');
    const email = screen.getByRole<HTMLInputElement>('textbox', { name: 'Email' });
    expect(email.value).toBe('a@b.rs');
    expect(email.readOnly).toBe(false);

    email.value = 'changed@b.rs';
    expect(email.value).toBe('changed@b.rs');
  });

  it('leaves the email field empty when the query parameter is missing', () => {
    renderAt('/register');
    const email = screen.getByRole<HTMLInputElement>('textbox', { name: 'Email' });
    expect(email.value).toBe('');
  });

  it('leaves the email field empty when the query parameter is not a valid email', () => {
    renderAt('/register?email=not-an-email');
    const email = screen.getByRole<HTMLInputElement>('textbox', { name: 'Email' });
    expect(email.value).toBe('');
  });
});
