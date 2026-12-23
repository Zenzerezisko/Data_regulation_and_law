import { useState } from 'react';
import { useForm, type FieldValues } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Save, Send } from 'lucide-react';
import { api, RequestError } from '../services/api';
import { assessmentKeys } from '../hooks/useAssessments';
import { useCountryLookup } from '../hooks/useCountries';
import type { AssessmentSubmission } from '../types/models';
import { PageHeading } from '../components/ui/Status';
import { CountryPicker } from '../components/form/CountryPicker';
import { RoutePreview } from '../components/globe/RoutePreview';
import { requiredAssessmentFields } from '../utils/assessmentSchema';
import { STEPS, emptyValues, fieldsOf, getPath, setPath, type Field } from './assessmentQuestions';

const draftKey = 'northstar-assessment-draft';
const requiredByStep = [
  requiredAssessmentFields.pick({ title: true, organisation_name: true, exporter_country: true }),
  requiredAssessmentFields.pick({ vendor_name: true }),
  requiredAssessmentFields.pick({ processing_purpose: true }),
  requiredAssessmentFields.pick({ destination_country: true }),
];

/** Turn form values into the API payload: lists split, blanks become null or "unknown". */
export function toSubmission(values: FieldValues): AssessmentSubmission {
  const payload: FieldValues = structuredClone({ ...emptyValues, ...values });
  for (const field of STEPS.flatMap((step) => step.fields)) {
    const value = getPath(payload, field.name);
    if (field.kind === 'list') setPath(payload, field.name, typeof value === 'string' ? value.split(',').map((x) => x.trim()).filter(Boolean) : Array.isArray(value) ? value : []);
    else if (value === '' || value === undefined) setPath(payload, field.name, field.blank ?? null);
  }
  const vendor = payload.vendor_questionnaire ?? {};
  payload.vendor_questionnaire = { ...vendor, name: vendor.name || payload.vendor_name, country_of_establishment: vendor.country_of_establishment || payload.destination_country };
  return payload as AssessmentSubmission;
}

export default function NewAssessmentPage() {
  const saved = (() => { try { return JSON.parse(localStorage.getItem(draftKey) ?? '{}') as FieldValues; } catch { return {}; } })();
  const { register, control, getValues, setError, clearErrors, formState: { errors } } = useForm({ defaultValues: { ...emptyValues, ...saved } });
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState('');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const countries = useCountryLookup();
  const mutation = useMutation({
    mutationFn: (payload: AssessmentSubmission) => api.create(payload),
    onSuccess: async (result) => { localStorage.removeItem(draftKey); await queryClient.invalidateQueries({ queryKey: assessmentKeys.lists() }); navigate(`/assessments/${result.assessment_id}`); },
    onError: (error) => {
      if (!(error instanceof RequestError)) return;
      Object.entries(error.fieldErrors ?? {}).forEach(([path, text]) => setError(path, { message: text }));
      // Jump to the first step that has a field the server rejected.
      const firstBad = STEPS.findIndex((s) => s.fields.some((f) => error.fieldErrors?.[f.name]));
      if (firstBad >= 0) setStep(firstBad);
    },
  });

  const saveDraft = () => { localStorage.setItem(draftKey, JSON.stringify(getValues())); setMessage('Draft saved in this browser only. It has not been sent anywhere.'); };
  const next = () => {
    clearErrors();
    if (step < requiredByStep.length) {
      const parsed = requiredByStep[step].safeParse(getValues());
      if (!parsed.success) { parsed.error.issues.forEach((issue) => setError(issue.path.join('.'), { message: issue.message })); setMessage('Complete the highlighted required fields before continuing.'); return; }
    }
    setStep((current) => Math.min(current + 1, STEPS.length - 1)); setMessage('');
  };
  const submit = () => {
    const data = getValues();
    if (!requiredAssessmentFields.safeParse(data).success) { setStep(0); setMessage('Complete the required fields in the first four steps.'); return; }
    setMessage(''); mutation.mutate(toSubmission(data));
  };

  const errorFor = (name: string) => getPath(errors as FieldValues, name)?.message as string | undefined;
  const renderField = (field: Field) => {
    const error = errorFor(field.name);
    const help = field.help && <small>{field.help}</small>;
    const problem = error && <em>{error}</em>;
    if (field.kind === 'country') return <CountryPicker key={field.name} label={field.label} name={field.name} control={control} hint={field.help} required={field.label.endsWith('*')} />;
    if (field.kind === 'select') return <label className="field" key={field.name}><span>{field.label}</span><select {...register(field.name)} aria-invalid={Boolean(error)}>{field.options.map(([value, text]) => <option value={value} key={value}>{text}</option>)}</select>{help}{problem}</label>;
    if (field.kind === 'area') return <label className="field field-wide" key={field.name}><span>{field.label}</span><textarea rows={3} placeholder={field.placeholder} {...register(field.name)} aria-invalid={Boolean(error)} />{help}{problem}</label>;
    return <label className="field" key={field.name}><span>{field.label}</span><input placeholder={field.placeholder} {...register(field.name)} aria-invalid={Boolean(error)} />{help}{problem}</label>;
  };

  const current = STEPS[step];
  return <>
    <PageHeading eyebrow="New assessment" title="Assess a data relationship" description="Describe the arrangement as you understand it. “Don’t know” is a valid answer: the result will show which facts are still needed." />
    <div className="wizard-layout"><aside className="wizard-steps" aria-label="Steps">{STEPS.map(({ title }, index) => <button key={title} className={`wizard-step ${index === step ? 'wizard-current' : index < step ? 'wizard-done' : ''}`} aria-current={index === step ? 'step' : undefined} onClick={() => index < step && setStep(index)} disabled={index > step}><span className="step-number">{index < step ? <Check size={14} /> : index + 1}</span><span>{title}</span></button>)}<RoutePreview control={control} /><div className="draft-note"><Save size={15} /><span>Save draft keeps your answers in this browser only.</span></div></aside>
      <section className="panel wizard-panel"><div className="wizard-header"><div><p className="section-kicker">Step {step + 1} of {STEPS.length}</p><h2>{current.title}</h2>{current.intro && <p className="step-intro">{current.intro}</p>}</div><div className="progress-track" aria-hidden="true"><i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div></div>
        {current.fields.length > 0 && <div className="form-grid">{current.fields.map(renderField)}</div>}
        {step === STEPS.length - 1 && <ReviewAnswers values={getValues()} countryLabel={countries.label} />}
        {message && <p className={message.startsWith('Draft') ? 'inline-success' : 'inline-error'} role="status">{message}</p>}
        {mutation.isError && <p className="inline-error" role="alert">{mutation.error instanceof RequestError ? mutation.error.message : 'Assessment could not be submitted.'}</p>}
        <div className="wizard-actions">{step > 0 && <button className="button button-quiet" onClick={() => setStep(step - 1)}><ArrowLeft size={15} /> Back</button>}<span className="action-spacer" />{step < STEPS.length - 1 ? <><button className="button button-quiet" onClick={saveDraft}><Save size={15} /> Save draft</button><button className="button button-primary" onClick={next}>Continue <ArrowRight size={15} /></button></> : <button className="button button-primary" onClick={submit} disabled={mutation.isPending}>{mutation.isPending ? 'Analysing…' : <>Submit assessment <Send size={15} /></>}</button>}</div>
      </section></div>
  </>;
}

/** Answers in the same words as the questions, so the user can check them before submitting. */
function ReviewAnswers({ values, countryLabel }: { values: FieldValues; countryLabel: (value?: string | null) => string }) {
  const rows = STEPS.flatMap((step) => fieldsOf(step).map((field) => {
    const value = getPath(values, field.name);
    if (value === '' || value === undefined || value === null || value === 'unknown' || (Array.isArray(value) && !value.length)) return null;
    const shown = field.kind === 'country' ? countryLabel(String(value)) : field.kind === 'select' ? field.options.find(([v]) => v === value)?.[1] ?? String(value) : Array.isArray(value) ? value.join(', ') : String(value);
    return <div className="review-row" key={field.name}><span>{field.label.replace(' *', '')}</span><strong>{shown}</strong></div>;
  }));
  return <div className="review-grid">{rows}<p className="field-note field-wide">Answers you left as “Don’t know” are not listed. Submitting saves these answers and runs the analysis. The result is decision support and needs professional review.</p></div>;
}
