import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { TransferAtlas } from './TransferAtlas';
import { mockApi, renderAt } from '../../test/render';
import assessment from '../../test/fixtures/assessment.json';
import list from '../../test/fixtures/assessment-list.json';
import countries from '../../test/fixtures/countries.json';

beforeEach(() => { mockApi({ '/api/assessments?': list, [`/api/assessments/${assessment.assessment_id}`]: assessment, '/api/countries': countries }); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('map routes (Phase 2 bug 2)', () => {
  it('draws a route for an assessment saved with ISO codes (DE -> IN)', async () => {
    renderAt('/', <TransferAtlas />);
    expect(await screen.findByRole('button', { name: /Support Vendor Pvt Ltd.*Germany to India/ }, { timeout: 4000 })).toBeInTheDocument();
  });
});
