import { Link } from 'react-router';
import { whenLabel } from '../helpers/time.js';
import Avatar from './Avatar.jsx';
import SeverityBadge from './SeverityBadge.jsx';

const names = (items) => items.map((item) => item.name).join(', ') || 'Nothing';

// The same services as the map, as a table. Broken ones come first.
export default function ServiceTable({ services }) {
  const severityOf = (service) => service.incident?.severity ?? 4;
  const sorted = services.toSorted((a, b) => severityOf(a) - severityOf(b));

  return (
    <div className="card">
      <table className="service-table">
        <thead>
          <tr>
            <th scope="col">Service</th>
            <th scope="col">Owners</th>
            <th scope="col">Depends on</th>
            <th scope="col">Used by</th>
            <th scope="col">Last change</th>
            <th scope="col">Now</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((service) => (
            <tr key={service.id}>
              <th scope="row">
                <Link to={`/services/${service.id}`}>{service.name}</Link>
                <span className="quiet">{service.description}</span>
              </th>
              <td>
                <span className="avatars">
                  {service.owners.map((owner) => (
                    <Avatar key={owner.id} name={owner.name} />
                  ))}
                </span>
                <span className="visually-hidden">{names(service.owners)}</span>
              </td>
              <td>{names(service.dependsOn)}</td>
              <td>{names(services.filter((other) => other.dependsOn.some((item) => item.id === service.id)))}</td>
              <td>{service.lastChangeAt ? whenLabel(service.lastChangeAt) : 'None yet'}</td>
              <td>
                {service.incident ? (
                  <Link className="with-icon" to={`/incidents/${service.incident.id}`}>
                    <SeverityBadge severity={service.incident.severity} />
                    <span className="running">Incident</span>
                  </Link>
                ) : (
                  <span className="quiet">No incident</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
