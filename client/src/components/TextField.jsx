import { useId } from 'react';
import FieldError from './FieldError.jsx';

// A labelled text box. `children` can add something inside it, such as a "Show" button.
export default function TextField({ label, hint, error, value, onChange, multiline = false, children, ...rest }) {
  const id = useId();
  const Control = multiline ? 'textarea' : 'input';
  return (
    <div className="field">
      <label htmlFor={id}>
        {label} {hint && <span className="quiet">{hint}</span>}
      </label>
      <div className="field-control">
        <Control
          id={id}
          className="input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...rest}
        />
        {children}
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}
