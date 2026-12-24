import { useId } from 'react';
import Icon from './Icon.jsx';

// A row of choices where one is always picked. Built on radio buttons, so arrow keys work.
// `options` is a list of { value, label, count, icon }.
export default function Segmented({ label, options, value, onChange }) {
  const name = useId();
  return (
    <fieldset className="segmented">
      <legend className="visually-hidden">{label}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            className="visually-hidden"
            name={name}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {option.icon && <Icon name={option.icon} />}
          {option.label}
          {option.count !== undefined && <span className="quiet">{option.count}</span>}
        </label>
      ))}
    </fieldset>
  );
}
