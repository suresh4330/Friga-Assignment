import { useId } from 'react';
import FieldError from './FieldError.jsx';
import Icon from './Icon.jsx';

// `options` is a list of { value, label }. `hideLabel` keeps the label for screen readers only.
export default function SelectField({ label, hideLabel = false, hint, placeholder, options, error, value, onChange }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : undefined}>
        {label}
      </label>
      <div className="field-control">
        <select
          id={id}
          className="input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        >
          <option value="">{placeholder}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="down" />
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
      {hint && <p className="quiet small">{hint}</p>}
    </div>
  );
}
