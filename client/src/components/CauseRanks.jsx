import { Link } from 'react-router';
import { shortDate } from '../helpers/time.js';

// One circle per resolved incident: where the real cause was in the ranking.
export default function CauseRanks({ incidents }) {
  return (
    <ul className="cause-ranks">
      {incidents.map((incident) => {
        const { look, mark, meaning } = describe(incident);
        return (
          <li key={incident.id}>
            <Link to={`/incidents/${incident.id}`} title={incident.title}>
              <span className={`cause-rank ${look}`} aria-hidden="true">
                {mark}
              </span>
              <span className="visually-hidden">
                {incident.title}. {meaning}.
              </span>
              <span className="quiet">{shortDate(incident.resolvedAt)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function describe({ causedByChange, causeRank }) {
  if (causeRank === 1) return { look: 'cause-rank-top', mark: 1, meaning: 'The top suspect was the cause' };
  if (causeRank) return { look: '', mark: causeRank, meaning: `Suspect ${causeRank} was the cause` };
  if (causedByChange) return { look: 'cause-rank-none', mark: '?', meaning: 'Caused by a change that wasn’t ranked' };
  return { look: 'cause-rank-none', mark: 'No', meaning: 'Not caused by a change' };
}
