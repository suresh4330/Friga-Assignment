import { useState } from 'react';
import { Link } from 'react-router';
import { clock, dayName, duration, minutesBetween } from '../helpers/time.js';
import Icon from './Icon.jsx';
import SeverityBadge from './SeverityBadge.jsx';
import ShowMore from './ShowMore.jsx';

const FIRST_SHOWN = 8;

export default function ResolvedList({ incidents }) {
  const [all, setAll] = useState(false);
  const shown = all ? incidents : incidents.slice(0, FIRST_SHOWN);

  return (
    <section>
      <div className="list-title resolved-columns">
        <h2>
          Resolved <span className="quiet">{incidents.length}</span>
        </h2>
        <span className="quiet">Cause</span>
        <span className="quiet">Took</span>
      </div>
      <div className="card">
        <ul>
          {shown.map((incident) => (
            <li key={incident.id}>
              <Link className="resolved-row" to={`/incidents/${incident.id}`}>
                <SeverityBadge severity={incident.severity} />
                <div>
                  <h3 className="two-lines">{incident.title}</h3>
                  <p className="quiet small">{incident.service.name}</p>
                </div>
                <p className="resolved-cause with-icon small">
                  <Icon name={incident.causeChange?.type ?? 'dash'} />
                  <span className="two-lines">{incident.causeChange?.title ?? 'Not caused by a change'}</span>
                </p>
                <div className="resolved-row-end small">
                  <strong>{duration(minutesBetween(incident.startedAt, incident.resolvedAt))}</strong>
                  <span className="quiet">{resolvedDay(incident.resolvedAt)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
        {incidents.length > shown.length && (
          <ShowMore onClick={() => setAll(true)}>Show {incidents.length - shown.length} more</ShowMore>
        )}
      </div>
    </section>
  );
}

function resolvedDay(date) {
  const day = dayName(date);
  return day === 'Today' ? `Today ${clock(date)}` : day;
}
