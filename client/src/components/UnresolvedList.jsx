import { Link } from 'react-router';
import { duration, minutesBetween } from '../helpers/time.js';
import { useNow } from '../helpers/useNow.js';
import Avatar from './Avatar.jsx';
import SeverityBadge from './SeverityBadge.jsx';
import StatusLabel from './StatusLabel.jsx';
import SuspectLine from './SuspectLine.jsx';

export default function UnresolvedList({ incidents }) {
  const now = useNow();
  return (
    <section>
      <h2 className="list-title">
        Unresolved <span className="quiet">{incidents.length}</span>
      </h2>
      <ul className="card">
        {incidents.map((incident) => (
          <li key={incident.id}>
            <Link className="incident-row" to={`/incidents/${incident.id}`}>
              <SeverityBadge severity={incident.severity} />
              <div className="incident-row-main">
                <h3 className="two-lines">{incident.title}</h3>
                <p className="quiet small">
                  <span>{incident.service.name}</span>
                  <span className="with-icon">
                    <Avatar name={incident.lead.name} size={20} />
                    {incident.lead.name}
                  </span>
                </p>
              </div>
              <SuspectLine suspect={incident.topSuspect} />
              <div className="incident-row-end">
                <StatusLabel status={incident.status} />
                <span className="running">{duration(minutesBetween(incident.startedAt, now))}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
