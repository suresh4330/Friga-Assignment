import { statusLabels } from '../helpers/labels.js';

// Each status has its own shape as well as its own colour: a ring, a half circle and a tick.
const shapes = {
  open: <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />,
  investigating: (
    <>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 4.7a3.3 3.3 0 0 1 0 6.6z" fill="currentColor" />
    </>
  ),
  resolved: (
    <>
      <circle cx="8" cy="8" r="6.8" fill="currentColor" />
      <path d="m5.2 8.2 2 2L10.9 6" fill="none" stroke="#fff" strokeWidth="1.7" />
    </>
  ),
};

export default function StatusLabel({ status, pill = false }) {
  return (
    <span className={`status status-${status} ${pill ? 'status-pill' : ''}`}>
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        {shapes[status]}
      </svg>
      {statusLabels[status]}
    </span>
  );
}
