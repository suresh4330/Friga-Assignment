import { useState } from 'react';
import { Link } from 'react-router';
import { clock, groupByDay } from '../helpers/time.js';
import ActivityIcon from './ActivityIcon.jsx';
import MessageCard from './MessageCard.jsx';
import Segmented from './Segmented.jsx';
import ShowMore from './ShowMore.jsx';

const FIRST_SHOWN = 8;
const MOST_SENT = 50; // the server sends no more than this, changes and incidents together
const filters = [
  { value: 'all', label: 'All' },
  { value: 'changes', label: 'Changes' },
  { value: 'incidents', label: 'Incidents' },
];

export default function ServiceActivity({ service, activity }) {
  const [filter, setFilter] = useState('all');
  const [all, setAll] = useState(false);

  const matching = activity.filter((item) => {
    if (filter === 'changes') return item.incidentId === null;
    if (filter === 'incidents') return item.incidentId !== null;
    return true;
  });
  const shown = all ? matching : matching.slice(0, FIRST_SHOWN);

  const mayHaveOlder = activity.length === MOST_SENT;

  return (
    <section aria-labelledby="service-activity-title">
      <div className="section-title">
        <h2 id="service-activity-title">Activity</h2>
        <Segmented label="Show" options={filters} value={filter} onChange={setFilter} />
      </div>

      {matching.length === 0 ? (
        <MessageCard
          title={mayHaveOlder ? 'Nothing recent' : 'Nothing here yet'}
          text={mayHaveOlder ? undefined : `Changes and incidents for ${service.name} will show up here.`}
        />
      ) : (
        <div className="card">
          {groupByDay(shown, (item) => item.at).map((group) => (
            <div key={group.day} className="activity-day">
              <h3 className="quiet small">{group.day}</h3>
              <ul>
                {group.items.map((item) => (
                  <li key={item.id}>
                    <Link
                      className="feed-row"
                      to={item.incidentId ? `/incidents/${item.incidentId}` : `/changes?service=${service.id}`}
                    >
                      <ActivityIcon kind={item.kind} />
                      <div>
                        <strong className="two-lines">{item.title}</strong>
                        <p className="quiet small">
                          {item.by.name} {item.text}
                        </p>
                      </div>
                      <time className="quiet small" dateTime={item.at}>
                        {clock(item.at)}
                      </time>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {matching.length > shown.length && (
            <ShowMore onClick={() => setAll(true)}>Show {matching.length - shown.length} more</ShowMore>
          )}
        </div>
      )}
      {mayHaveOlder && <p className="quiet small activity-limit">Only the latest {MOST_SENT} changes and incident updates are shown.</p>}
    </section>
  );
}
