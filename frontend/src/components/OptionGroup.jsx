import { useId } from 'react';
import FieldError from './FieldError.jsx';

// A labelled set of <Option> cards with one error message below.
export default function OptionGroup({ label, hideLabel = false, error, columns = false, children }) {
  const id = useId();
  return (
    <fieldset className="field" data-invalid={error ? true : undefined} aria-describedby={error ? id : undefined}>
      <legend className={hideLabel ? 'visually-hidden' : undefined}>{label}</legend>
      <div className={columns ? 'options options-columns' : 'options'}>{children}</div>
      <FieldError id={id}>{error}</FieldError>
    </fieldset>
  );
}
