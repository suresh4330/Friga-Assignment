import { changePhrase } from '../helpers/labels.js';
import { whenLabel } from '../helpers/time.js';
import Avatar from './Avatar.jsx';
import Icon from './Icon.jsx';
import RankBadge from './RankBadge.jsx';
import ReasonBar from './ReasonBar.jsx';

const parts = {
  timing: { label: 'Timing', icon: 'clock' },
  closeness: { label: 'Closeness', icon: 'target' },
  risk: { label: 'Risk', icon: 'shield' },
};

// The big card. `verdict` is "first" while it's open, then "cause" or "cleared".
export default function TopSuspect({ suspect, rank, verdict, tied }) {
  const { change, score, reasons } = suspect;
  const tags = { first: tied ? 'Check first, same score' : 'Check first', cause: 'Caused it', cleared: 'Top suspect' };

  return (
    <article className={`top-suspect top-suspect-${verdict}`} id={`suspect-${change.id}`}>
      <div className="top-suspect-main">
        <p className="top-suspect-tag">
          <RankBadge rank={rank} look={verdict === 'cleared' ? '' : verdict} />
          {tags[verdict]}
        </p>
        <h3>{change.title}</h3>
        <p className="top-suspect-facts">
          <span className="with-icon">
            <Icon name={change.type} />
            {changePhrase(change)}
          </span>
          <span className="with-icon">
            <Avatar name={change.createdBy.name} size={20} />
            {change.createdBy.name}
          </span>
          <span>{whenLabel(change.deployedAt)}</span>
        </p>
      </div>

      <p className="big-score">
        <span className="visually-hidden">Score </span>
        {score}
      </p>

      {change.url && (
        <a className="button button-small view-change" href={change.url} target="_blank" rel="noreferrer">
          View change
          <Icon name="external" />
        </a>
      )}

      <dl className="reasons">
        {reasons.map((reason) => (
          <div key={reason.kind}>
            <dt>
              <Icon name={parts[reason.kind].icon} />
              {parts[reason.kind].label}
            </dt>
            <dd>
              <span>{reason.text}</span>
              <span>{reason.points}</span>
              <ReasonBar points={reason.points} max={reason.max} />
            </dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
