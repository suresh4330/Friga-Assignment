import { Link } from 'react-router';
import { whenShort } from '../helpers/time.js';
import ActivityIcon from './ActivityIcon.jsx';

// What the team did lately, newest first.
export default function ActivityFeed({ items }) {
  if (items.length === 0) {
    return <p className="card feed-empty quiet">Changes and incidents will show up here.</p>;
  }
  return (
    <ul className="card feed">
      {items.map((item) => (
        <li key={item.id}>
          <Link className="feed-row" to={item.incidentId ? `/incidents/${item.incidentId}` : '/changes'}>
            <ActivityIcon kind={item.kind} />
            <div>
              <p>
                <strong>{item.by.name}</strong> {item.text}
              </p>
              <p className="quiet small two-lines">{item.title}</p>
            </div>
            <time className="quiet small" dateTime={item.at}>
              {whenShort(item.at)}
            </time>
          </Link>
        </li>
      ))}
    </ul>
  );
}
