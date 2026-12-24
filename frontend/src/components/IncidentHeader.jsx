import { Link } from 'react-router';
import { usePageTitle } from '../helpers/usePageTitle.js';
import { duration, minutesBetween } from '../helpers/time.js';
import Avatar from './Avatar.jsx';
import CopySummary from './CopySummary.jsx';
import Icon from './Icon.jsx';
import SeverityBadge from './SeverityBadge.jsx';
import StatusLabel from './StatusLabel.jsx';

// The title, the facts and the buttons. People who can't use a button still see it, locked, with the reason.
export default function IncidentHeader({ incident, now, canChange, error, summary, onInvestigate, onHandOver, onResolve }) {
  usePageTitle(incident.title);
  const resolved = incident.status === 'resolved';
  const minutes = minutesBetween(incident.startedAt, incident.resolvedAt ?? now);
  const next =
    incident.status === 'open'
      ? { label: 'Start investigating', action: onInvestigate }
      : { label: 'Resolve incident', action: onResolve };

  return (
    <header className="page-header">
      <div>
        <p className="crumbs">
          <Link to="/incidents">Incidents</Link> <span aria-hidden="true">/</span> {incident.service.name}
        </p>
        <h1>{incident.title}</h1>
        <div className="facts">
          <StatusLabel status={incident.status} pill />
          <SeverityBadge severity={incident.severity} />
          <Link to={`/services/${incident.service.id}`}>{incident.service.name}</Link>
          <span>
            {resolved ? 'Took ' : 'Running '}
            <strong className={resolved ? undefined : 'running'}>{duration(minutes)}</strong>
          </span>
          <span className="lead">
            <Avatar name={incident.lead.name} />
            <span>
              <strong>{incident.lead.name}</strong> {resolved ? 'led' : 'leads'}
            </span>
            {!resolved && (
              <button
                type="button"
                className="button button-small"
                disabled={!canChange}
                aria-describedby={canChange ? undefined : 'why-locked'}
                onClick={onHandOver}
              >
                {!canChange && <Icon name="lock" />}
                Hand over
              </button>
            )}
          </span>
        </div>
      </div>

      <div className={resolved ? 'incident-actions' : 'incident-actions incident-actions-live'}>
        <div className="page-actions">
          <CopySummary text={summary} />
          {!resolved && (
            <button
              type="button"
              className="button button-primary"
              disabled={!canChange}
              aria-describedby={canChange ? undefined : 'why-locked'}
              onClick={next.action}
            >
              {!canChange && <Icon name="lock" />}
              {next.label}
            </button>
          )}
        </div>
        {!resolved && !canChange && (
          <p id="why-locked" className="why-locked">
            <Icon name="lock" />
            Only {incident.lead.name} or an admin can change this
          </p>
        )}
        <p role="alert" className="action-error">
          {error}
        </p>
      </div>
    </header>
  );
}
