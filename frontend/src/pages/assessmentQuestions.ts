import type { FieldValues } from 'react-hook-form';

/**
 * The questionnaire, as data. Each question maps to one field of the API's
 * AssessmentSubmission. Wording is plain language; all interpretation of the
 * answers happens on the server.
 */
type Base = { name: string; label: string; help?: string; blank?: unknown };
export type Field =
  | (Base & { kind: 'text' | 'area' | 'list'; placeholder?: string })
  | (Base & { kind: 'country' })
  | (Base & { kind: 'select'; options: Array<[string, string]> });
export type Step = { title: string; intro?: string; fields: Field[] };

const YES_NO: Array<[string, string]> = [['unknown', 'Don’t know'], ['yes', 'Yes'], ['no', 'No']];
const DOCUMENT: Array<[string, string]> = [['unknown', 'Don’t know'], ['available', 'We have it'], ['requested', 'Requested'], ['not_available', 'Not available']];
const ROLE: Array<[string, string]> = [['unknown', 'Don’t know'], ['controller', 'Controller (decides why and how)'], ['processor', 'Processor (acts on instructions)'], ['joint_controller', 'Joint controller']];

const choice = (name: string, label: string, help: string, options: Array<[string, string]>): Field => ({ kind: 'select', name, label, help, options: [['unknown', 'Don’t know'], ...options], blank: 'unknown' });
const yesNo = (name: string, label: string, help?: string): Field => ({ kind: 'select', name, label, help, options: YES_NO, blank: 'unknown' });
const doc = (name: string, label: string, help?: string): Field => ({ kind: 'select', name, label, help, options: DOCUMENT, blank: 'unknown' });

export const STEPS: Step[] = [
  {
    title: 'Organisation',
    fields: [
      { kind: 'text', name: 'title', label: 'Assessment title *', placeholder: 'e.g. Customer support outsourcing' },
      { kind: 'text', name: 'organisation_name', label: 'Organisation name *', placeholder: 'Legal or trading name' },
      { kind: 'country', name: 'organisation_country', label: 'Where your organisation is established' },
      { kind: 'select', name: 'organisation_role', label: 'Your organisation’s GDPR role', options: ROLE, blank: 'unknown' },
      { kind: 'country', name: 'exporter_country', label: 'Data exporter country *', help: 'The country the data is sent or made available from.' },
    ],
  },
  {
    title: 'Vendor',
    fields: [
      { kind: 'text', name: 'vendor_name', label: 'Vendor name *', placeholder: 'Vendor or service provider' },
      { kind: 'text', name: 'vendor_questionnaire.legal_entity', label: 'Vendor legal entity', placeholder: 'e.g. Vendor Pvt Ltd' },
      { kind: 'country', name: 'vendor_questionnaire.country_of_establishment', label: 'Vendor country', help: 'Leave empty if it is the same as the destination.' },
      { kind: 'select', name: 'vendor_questionnaire.gdpr_role', label: 'Vendor’s GDPR role', options: ROLE, blank: 'unknown' },
      yesNo('vendor_questionnaire.uses_subprocessors', 'Does the vendor use subprocessors?', 'Other companies the vendor uses to deliver the service, such as cloud hosting.'),
      { kind: 'list', name: 'vendor_questionnaire.subprocessors', label: 'Subprocessor names', placeholder: 'Comma separated' },
      { kind: 'area', name: 'vendor_questionnaire.service_description', label: 'What does the vendor do?', placeholder: 'Short description of the service' },
    ],
  },
  {
    title: 'Data',
    fields: [
      { kind: 'area', name: 'processing_purpose', label: 'Processing purpose *', placeholder: 'Why the vendor receives the data' },
      { kind: 'list', name: 'data_subject_categories', label: 'Whose data is it?', placeholder: 'e.g. customers, employees' },
      { kind: 'list', name: 'personal_data_categories', label: 'What kind of data?', placeholder: 'e.g. contact details, support tickets' },
      yesNo('special_category_data', 'Any special-category data?', 'Health, biometric or genetic data, racial or ethnic origin, political opinions, religion, trade-union membership, sex life or sexual orientation (GDPR Article 9).'),
      yesNo('legal_facts.article_9_exception_applies', 'If yes: is an Article 9 condition identified?', 'Special-category data may only be processed under a specific condition in Article 9(2), for example explicit consent or obligations under employment law.'),
      choice('risk_context.data_sensitivity', 'How sensitive is the data overall?', 'Your overall rating. Pick the highest level that applies; special-category and criminal-offence data are the most sensitive.', [['low', 'Low (e.g. business contact details)'], ['moderate', 'Moderate (e.g. customer accounts)'], ['sensitive', 'Sensitive (e.g. financial or location data)'], ['special_category', 'Special category (Article 9)'], ['criminal_offence', 'Criminal offence data (Article 10)']]),
      choice('risk_context.data_volume', 'How much data?', 'Your own estimate of how many people’s records are involved, relative to the size of your organisation.', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['very_high', 'Very high']]),
      yesNo('risk_context.data_minimisation_opportunity', 'Could less data be sent and still do the job?', 'Yes if some fields, records or access could be removed without stopping the service from working.'),
      choice('risk_context.retention_profile', 'Is the retention period justified?', 'Whether the vendor keeps the data only as long as needed for the purpose (storage limitation).', [['justified', 'Yes, set and explained'], ['defined_but_long', 'Set, but longer than needed'], ['indefinite_or_unbounded', 'No end date']]),
      { kind: 'select', name: 'lawful_basis', label: 'Lawful basis, if known', blank: null, options: [['', 'Don’t know'], ['consent', 'Consent'], ['contract', 'Contract'], ['legal_obligation', 'Legal obligation'], ['vital_interests', 'Vital interests'], ['public_task', 'Public task'], ['legitimate_interests', 'Legitimate interests']] },
      { kind: 'text', name: 'retention_period', label: 'How long is the data kept?', placeholder: 'e.g. 24 months after contract end' },
      yesNo('model_training', 'Is the data used to train AI models?'),
      yesNo('other_secondary_purposes', 'Is it used for any other purpose?', 'Anything beyond the purpose described above.'),
    ],
  },
  {
    title: 'Transfer',
    intro: 'These answers decide whether this counts as a transfer under GDPR Chapter V. The check runs on the server when you submit.',
    fields: [
      { kind: 'country', name: 'destination_country', label: 'Importer / destination country *', help: 'Where the vendor receives or accesses the data.' },
      yesNo('transfer_context.exporter_subject_to_gdpr', 'Exporter subject to GDPR?', 'Usually yes if your organisation is in the EU/EEA, or offers goods or services to people there.'),
      yesNo('transfer_context.personal_data_made_available', 'Personal data made available to importer?', 'Yes if the vendor receives the data or can access it remotely.'),
      yesNo('transfer_context.recipient_subject_to_gdpr_article_3', 'Recipient subject to GDPR Article 3?', 'Whether the vendor itself falls under the GDPR. It does not remove the transfer rules.'),
      { kind: 'list', name: 'storage_locations', label: 'Where is the data stored?', placeholder: 'Countries or regions, comma separated' },
      { kind: 'list', name: 'remote_access_locations', label: 'Where can it be accessed from?', placeholder: 'Countries or regions, comma separated' },
      { kind: 'select', name: 'transfer_frequency', label: 'How often is data sent?', blank: 'unknown', options: [['unknown', 'Don’t know'], ['continuous', 'Continuously'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['occasional', 'Occasionally'], ['one_off', 'Once']] },
    ],
  },
  {
    title: 'Mechanism',
    intro: 'Which legal route the transfer relies on. The analysis checks it against the knowledge base after you submit.',
    fields: [
      { kind: 'select', name: 'transfer_mechanism', label: 'Transfer mechanism relied on', blank: 'unknown', options: [['unknown', 'Don’t know'], ['adequacy_decision', 'Adequacy decision (Article 45)'], ['standard_contractual_clauses', 'Standard contractual clauses (SCCs)'], ['binding_corporate_rules', 'Binding corporate rules (BCRs)'], ['derogation', 'Derogation (Article 49)'], ['none_identified', 'None identified']] },
      yesNo('adequacy_framework_coverage', 'Is the vendor covered by a limited adequacy framework?', 'Only for adequacy decisions that cover some organisations, such as the EU-US Data Privacy Framework.'),
      doc('transfer_impact_assessment_status', 'Transfer impact assessment', 'A documented review of the destination’s laws and practices, usually done for SCCs.'),
      yesNo('legal_facts.article_48_third_country_disclosure_demand', 'Has a court or authority outside the EU/EEA demanded this data?', 'For example a foreign court order or government request to the vendor to hand over this data (GDPR Article 48). Ask the vendor if unsure.'),
      { kind: 'area', name: 'transfer_mechanism_details', label: 'Notes on the mechanism', placeholder: 'Optional: document names, dates, references' },
    ],
  },
  {
    title: 'Safeguards',
    fields: [
      yesNo('encryption_in_transit', 'Is data encrypted while being sent?'),
      yesNo('encryption_at_rest', 'Is data encrypted where it is stored?'),
      { kind: 'text', name: 'encryption_key_ownership', label: 'Who holds the encryption keys?', placeholder: 'e.g. our organisation, the vendor, a cloud provider' },
      yesNo('safeguard_facts.exporter_controls_encryption_keys', 'Does your organisation (not the vendor) control the keys?', 'Yes only if the vendor cannot use the keys without you, for example keys kept in your own key management system.'),
      yesNo('safeguard_facts.processing_requires_plaintext', 'Does the service need to read the data unencrypted?', 'For example, a support desk must read tickets; pure storage or backup often does not.'),
      yesNo('vendor_can_access_plaintext', 'Can the vendor read the data unencrypted?', 'Yes if vendor staff or systems can see the data in readable form.'),
      yesNo('pseudonymisation', 'Is the data pseudonymised?', 'Names and direct identifiers replaced by codes, with the key kept separately.'),
      yesNo('safeguard_facts.subprocessor_can_access_plaintext', 'Can subprocessors read the data unencrypted?', 'For example, a cloud host whose staff could see readable data.'),
      { kind: 'text', name: 'access_controls', label: 'Access controls', placeholder: 'e.g. role-based access, MFA, logging' },
      { kind: 'list', name: 'security_certifications', label: 'Security certifications', placeholder: 'e.g. ISO 27001, SOC 2' },
      { kind: 'text', name: 'data_deletion_capabilities', label: 'How is data deleted?', placeholder: 'e.g. deleted within 30 days of contract end, certificate provided' },
      yesNo('risk_context.government_access_assessment_complete', 'Has foreign government access been assessed?', 'Whether someone has reviewed if authorities in the destination could demand access to this data.'),
      choice('risk_context.government_access_risk', 'If assessed: how high is that risk?', 'Use the result of that documented review, not the country’s name. The country alone adds no points.', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]),
    ],
  },
  {
    title: 'Evidence',
    intro: 'Which documents you have. This records availability only, not whether the documents are good enough.',
    fields: [
      doc('evidence.dpa', 'Data processing agreement (DPA)'),
      doc('evidence.scc_documentation', 'Signed standard contractual clauses'),
      doc('evidence.vendor_privacy_policy', 'Vendor privacy policy'),
      doc('evidence.subprocessor_list', 'Subprocessor list'),
      doc('evidence.security_documentation', 'Security documentation'),
      yesNo('legal_facts.article_35_dpia_required', 'Is a DPIA required?', 'A Data Protection Impact Assessment is required when processing is likely to result in a high risk to people (GDPR Article 35), for example large-scale special-category data.'),
      yesNo('legal_facts.article_35_dpia_completed', 'Has the DPIA been completed?', 'Answer only if a DPIA is required or was done anyway.'),
    ],
  },
  { title: 'Review', fields: [] },
];

export const fieldsOf = (step: Step) => step.fields;

function defaultsFrom(steps: Step[]): FieldValues {
  const values: FieldValues = {};
  for (const field of steps.flatMap((s) => s.fields)) setPath(values, field.name, field.kind === 'select' ? field.options[0][0] : '');
  return values;
}
export const emptyValues: FieldValues = defaultsFrom(STEPS);

export function getPath(source: FieldValues | undefined, path: string): any {
  return path.split('.').reduce<any>((value, key) => (value == null ? undefined : value[key]), source);
}

export function setPath(target: FieldValues, path: string, value: unknown) {
  const keys = path.split('.');
  let node = target;
  for (const key of keys.slice(0, -1)) node = node[key] ??= {};
  node[keys[keys.length - 1]] = value;
}
