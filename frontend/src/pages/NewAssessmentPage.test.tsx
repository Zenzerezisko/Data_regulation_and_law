import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import NewAssessmentPage from './NewAssessmentPage';
import { mockApi, renderAt } from '../test/render';
import countries from '../test/fixtures/countries.json';

beforeEach(() => { localStorage.clear(); mockApi({ '/api/countries': countries }); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('country picker (Phase 2 bug 2)', () => {
  it('lets you search "Deutschland" and pick Germany, stored as DE', async () => {
    renderAt('/assessments/new', <NewAssessmentPage />);
    const picker = await screen.findByRole('combobox', { name: 'Data exporter country *' });
    fireEvent.change(picker, { target: { value: 'Deutschland' } });
    fireEvent.click(await screen.findByRole('option', { name: /Germany/ }));
    expect(picker).toHaveValue('Germany');
    expect(screen.getByText('EU/EEA')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Save draft/ }));
    expect(JSON.parse(localStorage.getItem('northstar-assessment-draft') ?? '{}').exporter_country).toBe('DE');
  });
});
