import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { mockApi, renderAt } from '../test/render';
import assessment from '../test/fixtures/assessment.json';
import list from '../test/fixtures/assessment-list.json';
import countries from '../test/fixtures/countries.json';

const empty = { items: [], total: 0, skip: 0, limit: 100 };
beforeEach(() => { localStorage.clear(); mockApi({ '/api/assessments?': list, [`/api/assessments/${assessment.assessment_id}`]: assessment, '/api/countries': countries }); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('shell (Phase 3)', () => {
  it('has no cursor ring', async () => {
    renderAt('/assessments', <App />);
    await screen.findByRole('heading', { level: 1, name: 'Assessments' });
    expect(document.querySelector('.cursor-ring')).toBeNull();
  });
  it('shows a dimmed globe behind other pages, but not twice on the overview', async () => {
    renderAt('/assessments', <App />);
    await screen.findByRole('heading', { level: 1, name: 'Assessments' });
    expect(document.querySelectorAll('.globe-ambient')).toHaveLength(1);
  });
});

describe('overview hero (Phase 3)', () => {
  it('leads with a one-sentence summary counted from server signals, and a labelled globe', async () => {
    renderAt('/', <App />);
    expect(await screen.findByText(/1 transfer assessment saved/)).toHaveTextContent('1 with a serious issue');
    expect(screen.getByRole('img', { name: /Globe showing 1 transfer route/ })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Route colours' })).getByText('Serious issue')).toBeInTheDocument();
    expect(document.querySelectorAll('.globe-ambient')).toHaveLength(0);
  });
  it('says the routes are illustrative when nothing is saved', async () => {
    mockApi({ '/api/assessments?': empty, '/api/countries': countries });
    renderAt('/', <App />);
    expect(await screen.findByRole('img', { name: /illustrative example routes/ })).toBeInTheDocument();
    expect(await screen.findByText(/Illustrative routes\./)).toBeInTheDocument();
  });
});

describe('results page puts the answer first (Phase 3)', () => {
  it('opens with the review signal in words, before any detail', async () => {
    renderAt(`/assessments/${assessment.assessment_id}`, <App />);
    const answer = await screen.findByRole('region', { name: 'Serious issue found' });
    const transfer = screen.getByRole('heading', { name: 'Chapter V transfer' });
    expect(answer.compareDocumentPosition(transfer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(answer).getByText(/Germany to India/)).toBeInTheDocument();
    // Which rule applied comes from the server, not a guess in the browser.
    expect(within(answer).getByText(/1 critical action is open\./)).toBeInTheDocument();
    // The first actions are in the answer, so nobody has to scroll for them.
    expect(within(answer).getByText(assessment.recommendations[0].action)).toBeInTheDocument();
  });
});

describe('new assessment globe (Phase 3)', () => {
  it('turns to the chosen countries', async () => {
    renderAt('/assessments/new', <App />);
    fireEvent.change(await screen.findByRole('combobox', { name: 'Data exporter country *' }), { target: { value: 'Germany' } });
    await waitFor(() => expect(screen.getByRole('img', { name: /Germany/ })).toBeInTheDocument());
  });
});

describe('map (Phase 3)', () => {
  it('colours routes by the server signal from the list, with words', async () => {
    renderAt('/map', <App />);
    expect(await screen.findByRole('button', { name: /Support Vendor Pvt Ltd.*Germany to India.*Serious issue/ }, { timeout: 4000 })).toBeInTheDocument();
  });
});
