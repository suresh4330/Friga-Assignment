import { Link } from 'react-router';
import { changeSummary } from '../helpers/labels.js';
import { clock } from '../helpers/time.js';
import ActivityIcon from './ActivityIcon.jsx';
import Icon from './Icon.jsx';

// `caused` and `suspectIn` are incidents, or undefined.
export default function ChangeRow({ change, caused, suspectIn }) {
  return (
    <li className="change-row">
      <ActivityIcon kind={change.type} />
      <div className="change-row-main">
        <h3>{change.title}</h3>
        {caused && (
          <Link className="tag tone-green" to={`/incidents/${caused.id}`} title={caused.title}>
            Caused an incident
          </Link>
        )}
        {!caused && suspectIn && (
          <Link className="tag tone-blue" to={`/incidents/${suspectIn.id}`} title={suspectIn.title}>
            Top suspect
          </Link>
        )}
        <p className="quiet small">{changeSummary(change)}</p>
      </div>
      <span className={`change-row-tests tests-${change.tests}`}>Tests {change.tests}</span>
      <span className="change-row-lines small">
        {change.linesChanged.toLocaleString('en-GB')} {change.linesChanged === 1 ? 'line' : 'lines'}
      </span>
      <time dateTime={change.deployedAt}>{clock(change.deployedAt)}</time>
      {change.url && (
        <a className="icon-button" href={change.url} target="_blank" rel="noreferrer" aria-label={`Open “${change.title}”`}>
          <Icon name="external" />
        </a>
      )}
    </li>
  );
}
