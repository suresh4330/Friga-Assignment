import Segmented from './Segmented.jsx';
import TextField from './TextField.jsx';

const days = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'other', label: 'Another day' },
];

// A time like 14:05, and its day. `value` is { time, day, date }. `date` only counts when `day` is "other".
export default function TimeField({ label, value, onChange, error }) {
  return (
    <div className="time-field">
      <TextField
        label={label}
        placeholder="14:00"
        maxLength={5}
        value={value.time}
        onChange={(time) => onChange({ ...value, time })}
        error={error}
      />
      <Segmented label="Day" options={days} value={value.day} onChange={(day) => onChange({ ...value, day })} />
      {value.day === 'other' && (
        <input
          type="date"
          className="input"
          aria-label="Date"
          value={value.date}
          onChange={(event) => onChange({ ...value, date: event.target.value })}
          aria-invalid={Boolean(error)}
        />
      )}
    </div>
  );
}
