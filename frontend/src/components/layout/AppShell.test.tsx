import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { AppShell } from './AppShell';
import { mockApi, renderAt } from '../../test/render';

beforeEach(() => { mockApi({ '/api/assessments': { items: [], total: 0, skip: 0, limit: 100 } }); });
afterEach(() => { vi.unstubAllGlobals(); });

function activeNavItems() {
  return screen.getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page').map((link) => link.textContent);
}

describe('sidebar highlight (Phase 2 bug 3)', () => {
  it('highlights only "New assessment" on /assessments/new', () => {
    renderAt('/assessments/new', <AppShell><p>page</p></AppShell>);
    expect(activeNavItems()).toEqual(['New assessment']);
  });
  it('still highlights "Assessments" on a saved result page', () => {
    renderAt('/assessments/1234', <AppShell><p>page</p></AppShell>);
    expect(activeNavItems()).toEqual(['Assessments']);
  });
});

describe('search shortcut (Phase 2 bug 4)', () => {
  it.each([{ ctrlKey: true }, { metaKey: true }])('focuses the search box on K with %o', (modifier) => {
    renderAt('/', <AppShell><p>page</p></AppShell>);
    fireEvent.keyDown(window, { key: 'k', ...modifier });
    expect(screen.getByRole('searchbox', { name: 'Search assessments' })).toHaveFocus();
  });
});

describe('no placeholder content (Phase 2 bug 5)', () => {
  it('shows no fake workspace or user', () => {
    renderAt('/', <AppShell><p>page</p></AppShell>);
    expect(document.body.textContent).not.toMatch(/placeholder|JD|Analyst|Demo workspace/i);
  });
});

describe('demo notice (Phase 2 bug 9)', () => {
  it.each(['/', '/assessments/new', '/assessments'])('warns on %s that this is a public demo', (path) => {
    renderAt(path, <AppShell><p>page</p></AppShell>);
    const notice = screen.getByRole('note', { name: 'Demo notice' });
    expect(notice).toHaveTextContent('Demo: do not enter real personal data');
    expect(notice).toHaveTextContent('Anyone with the link can see saved assessments');
  });
});
