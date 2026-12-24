import { currentIncident } from '../helpers/incidents.js';
import { serviceLevels } from '../helpers/serviceLevels.js';
import ServiceLevels from './ServiceLevels.jsx';
import SeverityBadge from './SeverityBadge.jsx';

// On a service page: who uses this service and what it depends on, with any open incidents.
export default function DependencyMap({ service, services, incidents }) {
  const { usedBy, home, uses } = serviceLevels(services, service.id);

  const neighbour = (item) => {
    const incident = currentIncident(incidents, item.id);
    if (!incident) return item;
    return { ...item, look: 'service-node-broken', end: <SeverityBadge severity={incident.severity} /> };
  };
  // A long row is cut off, so services with an incident come first.
  const severityOf = (item) => currentIncident(incidents, item.id)?.severity ?? 4;
  const row = (items) => items.toSorted((a, b) => severityOf(a) - severityOf(b)).map(neighbour);
  const homeLook = currentIncident(incidents, home.id) ? 'service-node-broken' : 'service-node-home';

  return (
    <section>
      <h2 className="section-title">Dependencies</h2>
      <ServiceLevels
        levels={[row(usedBy), [{ ...home, look: homeLook, end: <small>This service</small> }], row(uses)]}
      />
      {usedBy.length === 0 && <p className="quiet small">No other service depends on it.</p>}
      {uses.length === 0 && <p className="quiet small">It doesn’t depend on anything.</p>}
    </section>
  );
}
