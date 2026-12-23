import { describe, expect, it } from 'vitest';
import openapi from '../../openapi.json';
import { STEPS, emptyValues, setPath } from './assessmentQuestions';
import { toSubmission } from './NewAssessmentPage';

const fields = STEPS.flatMap((step) => step.fields);
type Schema = { $ref?: string; properties?: Record<string, Schema>; anyOf?: Schema[]; allOf?: Schema[] };
const schemas = (openapi as unknown as { components: { schemas: Record<string, Schema> } }).components.schemas;
const resolve = (schema: Schema | undefined): Schema | undefined => {
  if (!schema) return undefined;
  if (schema.$ref) return resolve(schemas[schema.$ref.split('/').pop()!]);
  const inner = [...(schema.anyOf ?? []), ...(schema.allOf ?? [])].map(resolve).find((s) => s?.properties);
  return inner ?? schema;
};

describe('questionnaire matches the API contract', () => {
  it.each(fields.map((f) => f.name))('%s exists in AssessmentSubmission', (name) => {
    let schema: Schema | undefined = schemas.AssessmentSubmission;
    for (const key of name.split('.')) schema = resolve(resolve(schema)?.properties?.[key]);
    expect(schema).toBeDefined();
  });
});

describe('risk, safeguard and legal questions (Phase 2 bug 1)', () => {
  const required = [
    'risk_context.data_sensitivity', 'risk_context.data_volume', 'risk_context.retention_profile',
    'risk_context.data_minimisation_opportunity', 'risk_context.government_access_risk',
    'safeguard_facts.exporter_controls_encryption_keys', 'safeguard_facts.processing_requires_plaintext',
    'safeguard_facts.subprocessor_can_access_plaintext',
    'legal_facts.article_9_exception_applies', 'legal_facts.article_35_dpia_required', 'legal_facts.article_35_dpia_completed',
  ];
  it.each(required)('asks %s with plain-language help text', (name) => {
    const field = fields.find((f) => f.name === name);
    expect(field).toBeDefined();
    expect(field?.help?.length ?? 0).toBeGreaterThan(20);
  });

  it('sends the answers in the submission', () => {
    const values = structuredClone(emptyValues);
    setPath(values, 'risk_context.data_volume', 'high');
    setPath(values, 'safeguard_facts.processing_requires_plaintext', 'no');
    const payload = toSubmission(values) as unknown as Record<string, Record<string, string>>;
    expect(payload.risk_context.data_volume).toBe('high');
    expect(payload.safeguard_facts.processing_requires_plaintext).toBe('no');
  });
});
