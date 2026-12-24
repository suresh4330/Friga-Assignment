import { serviceLevels } from '../helpers/serviceLevels.js';
import RankBadge from './RankBadge.jsx';
import ServiceLevels from './ServiceLevels.jsx';

const MOST_RANKS = 3;

// "Where they sit": each suspect's number on the service it changed.
// The ranking of a resolved incident is kept, but its dependencies are not. So then this map says
// that it shows today's, and leaves out who was affected and what didn't change.
export default function SuspectMap({ incident, suspects, services }) {
  const { usedBy, home, uses, usesNext } = serviceLevels(services, incident.service.id);
  const resolved = incident.status === 'resolved';

  function rankBadges(service) {
    const badges = suspects.flatMap(({ change, score }, index) => {
      if (change.service.id !== service.id) return [];
      let look = '';
      if (change.id === incident.causeChange?.id) look = 'cause';
      else if (!resolved && score === suspects[0].score) look = 'first';
      return [<RankBadge key={change.id} rank={index + 1} look={look} />];
    });
    if (badges.length === 0) return null;
    return (
      <span className="service-node-ranks">
        {badges.slice(0, MOST_RANKS)}
        {badges.length > MOST_RANKS && <span className="quiet small">+{badges.length - MOST_RANKS}</span>}
      </span>
    );
  }

  const dependency = (service) => {
    const ranks = rankBadges(service);
    return { ...service, look: ranks ? '' : 'service-node-idle', end: ranks ?? (!resolved && <small>No changes</small>) };
  };

  // A long row is cut off, so the services with the highest suspects come first.
  function dependencyRow(items) {
    const placeOf = (service) => {
      const index = suspects.findIndex(({ change }) => change.service.id === service.id);
      return index === -1 ? suspects.length : index;
    };
    return items.toSorted((a, b) => placeOf(a) - placeOf(b)).map(dependency);
  }

  return (
    <section>
      <div className="section-title">
        <h2>Where they sit</h2>
        {resolved && <span className="quiet small">Dependencies as they are now</span>}
      </div>
      <ServiceLevels
        levels={[
          usedBy.map((service) => ({ ...service, end: !resolved && <small>Affected</small> })),
          [{ ...home, look: resolved ? 'service-node-home' : 'service-node-broken', end: rankBadges(home) }],
          dependencyRow(uses),
          dependencyRow(usesNext),
        ]}
      />
    </section>
  );
}
