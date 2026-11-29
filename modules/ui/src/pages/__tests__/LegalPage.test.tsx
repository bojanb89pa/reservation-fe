import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LegalPage } from '../LegalPage';
import i18n from '../../i18n';

function renderPage(kind: 'privacy' | 'terms') {
  return render(
    <MemoryRouter>
      <LegalPage kind={kind} />
    </MemoryRouter>,
  );
}

describe('LegalPage', () => {
  it('renders the privacy policy with a link to the contact form', async () => {
    await i18n.changeLanguage('en');
    renderPage('privacy');
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeTruthy();
    const link = screen.getByRole('link', { name: /contact form/i });
    expect(link.getAttribute('href')).toBe('/contact');
    expect(document.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(screen.getByText(/Last updated/)).toBeTruthy();
  });

  it('renders the terms in Serbian with a link to the contact form', async () => {
    await i18n.changeLanguage('sr');
    renderPage('terms');
    expect(screen.getByRole('heading', { level: 1, name: 'Uslovi korišćenja' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /kontakt forme/i }).getAttribute('href')).toBe(
      '/contact',
    );
  });
});
