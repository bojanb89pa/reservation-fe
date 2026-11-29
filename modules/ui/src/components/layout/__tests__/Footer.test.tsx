import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Footer } from '../Footer';
import i18n from '../../../i18n';

describe('Footer', () => {
  it('links "Contact" to the contact form and no longer shows "Help"', async () => {
    await i18n.changeLanguage('en');
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Contact' }).getAttribute('href')).toBe('/contact');
    expect(screen.queryByText('Help')).toBeNull();
    expect(screen.getByRole('link', { name: 'Privacy' }).getAttribute('href')).toBe('/privacy');
    expect(screen.getByRole('link', { name: 'Terms' }).getAttribute('href')).toBe('/terms');
  });

  it('shows "Kontakt" in Serbian', async () => {
    await i18n.changeLanguage('sr');
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Kontakt' }).getAttribute('href')).toBe('/contact');
  });
});
