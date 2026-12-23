import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import App from '../App';
import { mockApi, renderAt } from '../test/render';
import assessment from '../test/fixtures/assessment.json';
import list from '../test/fixtures/assessment-list.json';
import countries from '../test/fixtures/countries.json';

beforeEach(() => {
  mockApi({ '/api/assessments?': list, [`/api/assessments/${assessment.assessment_id}`]: assessment, '/api/countries': countries });
});
afterEach(() => { vi.unstubAllGlobals(); });

// Words that describe how the app is built rather than anything a user needs.
const DEVELOPER_TEXT = /backend|placeholder|fetched (page|records)|not exposed|not included in|returned by the API|frontend|inferred|paginated/i;

const pages = ['/', '/assessments', '/map', '/vendors', '/risk', '/legal', '/settings', '/assessments/new', `/assessments/${assessment.assessment_id}`];

describe('no developer text on any page (Phase 2 bug 5)', () => {
  it.each(pages)('%s', { timeout: 15000 }, async (path) => {
    renderAt(path, <App />);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull(), { timeout: 4000 });
    expect(await screen.findByRole('heading', { level: 1 }, { timeout: 8000 })).toBeInTheDocument();
    const text = document.querySelector('main')?.textContent ?? '';
    expect(text.match(DEVELOPER_TEXT)?.[0] ?? null).toBeNull();
  });
});

describe('recommendations (Phase 2 bug 7)', () => {
  it('shows the top 5 first, critical first, with "Show all" for the rest', async () => {
    renderAt(`/assessments/${assessment.assessment_id}`, <App />);
    const section = await screen.findByRole('region', { name: 'Prioritised actions' });
    const shown = () => section.querySelectorAll('article.recommendation');
    expect(shown()).toHaveLength(5);
    expect(shown()[0].textContent).toMatch(/critical/i);
    fireEvent.click(screen.getByRole('button', { name: `Show all ${assessment.recommendations.length} actions` }));
    expect(shown()).toHaveLength(assessment.recommendations.length);
  });
});

describe('country names (Phase 2 bug 2)', () => {
  it('shows country names, not codes, on the result page', async () => {
    renderAt(`/assessments/${assessment.assessment_id}`, <App />);
    const destination = await screen.findByText('Destination');
    expect(destination.nextElementSibling).toHaveTextContent('India');
  });
});
