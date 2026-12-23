import { useEffect, useId, useState } from 'react';
import { useController, type Control, type FieldValues } from 'react-hook-form';
import { useCountries, useCountryLookup } from '../../hooks/useCountries';
import type { Country } from '../../types/models';

type Props = { label: string; name: string; control: Control<FieldValues>; hint?: string; required?: boolean };

/**
 * Searchable country field (WAI-ARIA combobox). It stores the ISO code the
 * server expects and shows the name. The EU/EEA and adequacy notes are the
 * server's own data, shown as-is; the browser classifies nothing.
 */
export function CountryPicker({ label, name, control, hint, required }: Props) {
  const { field, fieldState } = useController({ name, control });
  const countries = useCountries();
  const lookup = useCountryLookup();
  const selected = lookup.find(field.value as string | undefined);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const id = useId();
  const listId = `${id}-list`;

  // Show the stored value's name once the list arrives (e.g. a restored draft).
  useEffect(() => { if (!open) setText(selected?.name ?? (field.value as string) ?? ''); }, [selected, field.value, open]);

  const options = open ? lookup.search(text, 8) : [];
  const choose = (country: Country) => { field.onChange(country.code); setText(country.name); setOpen(false); };
  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); setActive((i) => Math.min(i + 1, Math.max(options.length - 1, 0))); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (event.key === 'Enter' && open && options[active]) { event.preventDefault(); choose(options[active]); }
    else if (event.key === 'Escape') setOpen(false);
  };
  // An exact name, alias or code counts as soon as it is typed, and text that
  // no longer matches clears the stored code. Saving on each keystroke (not on
  // blur) keeps the layout still when the user clicks Continue.
  const onType = (value: string) => {
    setText(value); setOpen(true); setActive(0);
    const exact = lookup.find(value);
    field.onChange(exact ? exact.code : '');
  };
  const onBlur = () => {
    window.setTimeout(() => setOpen(false), 120);
    const exact = lookup.find(text);
    if (exact) setText(exact.name);
    field.onBlur();
  };
  const error = fieldState.error?.message;

  return <div className="field country-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-required={required || undefined}
      aria-activedescendant={open && options[active] ? `${id}-${options[active].code}` : undefined} aria-invalid={Boolean(error)}
      autoComplete="off" placeholder={countries.isLoading ? 'Loading countries…' : 'Type a country name or code'}
      value={text} onChange={(event) => onType(event.target.value)} onFocus={() => setOpen(true)} onKeyDown={onKeyDown} onBlur={onBlur} />
    {open && <ul className="country-options" id={listId} role="listbox" aria-label={`${label} options`}>
      {options.length ? options.map((country, index) => <li key={country.code} id={`${id}-${country.code}`} role="option" aria-selected={index === active}
        className={index === active ? 'country-option-active' : undefined} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(country)}>
        <span className="country-code">{country.code}</span><span>{country.name}</span>{country.eu_eea && <span className="country-tag">EU/EEA</span>}
      </li>) : <li className="country-none" role="option" aria-selected={false} aria-disabled>No matching country</li>}
    </ul>}
    {selected && <small className="country-facts">{selected.eu_eea ? <span className="country-tag">EU/EEA</span> : selected.adequacy_scope ? <>Adequacy decision on record: {selected.adequacy_scope.replaceAll('_', ' ')}</> : 'Outside the EU/EEA · no adequacy decision on record'}</small>}
    {hint && <small>{hint}</small>}
    {error && <em>{error}</em>}
  </div>;
}
