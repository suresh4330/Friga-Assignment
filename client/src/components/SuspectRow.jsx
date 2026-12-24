import { changeSummary } from '../helpers/labels.js';
import { when } from '../helpers/time.js';
import RankBadge from './RankBadge.jsx';
import ReasonBar from './ReasonBar.jsx';

// One of the other suspects, with the same three reasons in a smaller space.
export default function SuspectRow({ suspect, rank, isCause }) {
  const { change, score, reasons } = suspect;
  return (
    <li className={isCause ? 'suspect-row suspect-row-cause' : 'suspect-row'} id={`suspect-${change.id}`}>
      <RankBadge rank={rank} look={isCause ? 'cause' : ''} />
      <div>
        {isCause && <span className="tag-cause">Caused it</span>}
        <h3 className="two-lines">
          {change.url ? (
            <a href={change.url} target="_blank" rel="noreferrer">
              {change.title}
            </a>
          ) : (
            change.title
          )}
        </h3>
        <p className="quiet small two-lines">
          {changeSummary(change)}, {when(change.deployedAt)}
        </p>
      </div>
      <ul className="suspect-row-reasons">
        {reasons.map((reason) => (
          <li key={reason.kind}>
            <span>{reason.text}</span> <span className="quiet">{reason.points}</span>
            <ReasonBar points={reason.points} max={reason.max} />
          </li>
        ))}
      </ul>
      <strong className="suspect-row-score">
        <span className="visually-hidden">Score </span>
        {score}
      </strong>
    </li>
  );
}
