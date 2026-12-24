import { Link } from 'react-router';
import { when } from '../helpers/time.js';
import MessageCard from './MessageCard.jsx';
import SuspectRow from './SuspectRow.jsx';
import TopSuspect from './TopSuspect.jsx';

// The ranking, in the order the server gave. The top suspect gets the big card, and so does any tie with it.
export default function Suspects({ incident, suspects, canLogChange, onLogChange }) {
  const resolved = incident.status === 'resolved';
  const causeId = incident.causeChange?.id;

  if (suspects.length === 0) {
    return (
      <section className="suspects-top">
        <h2 className="section-title">Suspects</h2>
        <MessageCard
          icon="clock"
          title="No recent changes to check"
          text={`Nothing changed on ${incident.service.name}, or on what it depends on, in the 48 hours before ${when(incident.startedAt)}.`}
        >
          {canLogChange && !resolved && (
            <button type="button" className="button" onClick={onLogChange}>
              Log a missing change
            </button>
          )}
        </MessageCard>
      </section>
    );
  }

  const top = suspects.filter((suspect) => suspect.score === suspects[0].score);
  const others = suspects.slice(top.length);

  function verdict(suspect) {
    if (!resolved) return 'first';
    return suspect.change.id === causeId ? 'cause' : 'cleared';
  }

  return (
    <>
      <section className="suspects-top" aria-labelledby="suspects-title">
        <div className="section-title">
          <h2 id="suspects-title">Suspects</h2>
          <span className="quiet small">
            {resolved ? `Ranking kept from ${when(incident.resolvedAt)}` : 'Score out of 100'}
          </span>
        </div>
        {top.map((suspect, index) => (
          <TopSuspect
            key={suspect.change.id}
            suspect={suspect}
            rank={index + 1}
            verdict={verdict(suspect)}
            tied={top.length > 1}
          />
        ))}
      </section>

      <section className="suspects-others" id="other-suspects" aria-label="Other suspects">
        {others.length > 0 && (
          <>
            <h2 className="section-title others-title">Other suspects</h2>
            <ul className="card">
              {others.map((suspect, index) => (
                <SuspectRow
                  key={suspect.change.id}
                  suspect={suspect}
                  rank={top.length + index + 1}
                  isCause={suspect.change.id === causeId}
                />
              ))}
            </ul>
          </>
        )}
        <p className="quiet small">
          Ranked from changes to {incident.service.name} and what it depends on, in the 48 hours before.{' '}
          <Link className="link" to="/changes">
            See all changes
          </Link>
        </p>
      </section>
    </>
  );
}
