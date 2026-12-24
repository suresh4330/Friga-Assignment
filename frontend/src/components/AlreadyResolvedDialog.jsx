import { changeSummary } from '../helpers/labels.js';
import { when } from '../helpers/time.js';
import Dialog from './Dialog.jsx';

// For the second of two people who change an incident at the same moment.
export default function AlreadyResolvedDialog({ incident, onClose }) {
  const { by } = incident.timeline.find((entry) => entry.kind === 'resolved');
  return (
    <Dialog
      small
      title="Already resolved"
      text={`${by.name} resolved this first (${when(incident.resolvedAt)}). Your change wasn’t saved.`}
      onClose={onClose}
    >
      <div className="dialog-body">
        <div className="picked-cause">
          <p className="quiet small">Cause they picked</p>
          <strong>{incident.causeChange?.title ?? 'Not caused by a change'}</strong>
          <p className="quiet small">{incident.causeChange ? changeSummary(incident.causeChange) : incident.causeNote}</p>
        </div>
      </div>
      <div className="dialog-foot">
        <button type="button" className="button button-primary" onClick={onClose}>
          See the incident
        </button>
      </div>
    </Dialog>
  );
}
