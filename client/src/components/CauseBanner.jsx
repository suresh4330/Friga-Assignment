import { when } from '../helpers/time.js';
import Icon from './Icon.jsx';

// On a resolved incident: what caused it and who said so.
export default function CauseBanner({ incident }) {
  const resolvedBy = incident.timeline.find((entry) => entry.kind === 'resolved').by;
  return (
    <div className="banner banner-green">
      <Icon name="resolved" />
      <div>
        <p>
          {incident.causeChange ? 'Caused by ' : 'Not caused by a change. '}
          <strong>{incident.causeChange?.title ?? incident.causeNote}</strong>
        </p>
        <p className="small">
          Resolved by {resolvedBy.name}, {when(incident.resolvedAt)}
        </p>
      </div>
    </div>
  );
}
