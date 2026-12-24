import { useId } from 'react';
import Avatar from './Avatar.jsx';
import FieldError from './FieldError.jsx';

// Pick any number of people or services. `value` is a list of ids.
// `lockedId` is always picked and can't be taken off.
export default function ChipPicker({ label, hint, options, value, onChange, error, lockedId, people = false }) {
  const errorId = useId();

  function toggle(id) {
    onChange(value.includes(id) ? value.filter((picked) => picked !== id) : [...value, id]);
  }

  return (
    <fieldset className="field" data-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}>
      <legend>
        {label} {hint && <span className="quiet">{hint}</span>}
      </legend>
      <div className="chips">
        {options.map((option) => (
          <label key={option.id} className={people ? 'chip chip-person' : 'chip'}>
            <input
              type="checkbox"
              className="visually-hidden"
              checked={option.id === lockedId || value.includes(option.id)}
              disabled={option.id === lockedId}
              onChange={() => toggle(option.id)}
            />
            {people && <Avatar name={option.name} size={20} />}
            {option.label ?? option.name}
          </label>
        ))}
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </fieldset>
  );
}
