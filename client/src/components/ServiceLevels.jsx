import { Link } from 'react-router';

const MOST_SHOWN = 4;

// A small service map: rows of services, each row depending on the next.
// `levels` is a list of rows, and each row is a list of { id, name, look, end }. `end` goes on the right.
// In a dependency loop, the same service can be in two rows.
export default function ServiceLevels({ levels }) {
  return (
    <ol className="card service-levels">
      {levels
        .filter((nodes) => nodes.length > 0)
        .map((nodes, index) => (
          <li key={index}>
            <ul className={nodes.length === 1 ? undefined : 'service-level-many'}>
              {nodes.slice(0, MOST_SHOWN).map((node) => (
                <li key={node.id}>
                  <Link className={`service-node ${node.look ?? ''}`} to={`/services/${node.id}`}>
                    <span className="one-line">{node.name}</span>
                    {node.end}
                  </Link>
                </li>
              ))}
            </ul>
            {nodes.length > MOST_SHOWN && <p className="quiet small">and {nodes.length - MOST_SHOWN} more</p>}
          </li>
        ))}
    </ol>
  );
}
