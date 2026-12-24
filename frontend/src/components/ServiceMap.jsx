import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { layoutServiceMap, NODE } from '../helpers/serviceMapLayout.js';
import { useWidth } from '../helpers/useWidth.js';
import ChangedText from './ChangedText.jsx';
import Icon from './Icon.jsx';
import SeverityBadge from './SeverityBadge.jsx';

// The boxes are links placed over one SVG that draws the lines.
// Pointing at a box, or tabbing to it, dims everything it isn't connected to.
export default function ServiceMap({ services }) {
  const [active, setActive] = useState(null);
  const cardRef = useRef(null);
  const { width, height, positions, lines } = layoutServiceMap(services, useWidth(cardRef));

  const touches = (line) => line.from === active || line.to === active;
  const isNear = (id) => !active || id === active || lines.some((line) => touches(line) && (line.from === id || line.to === id));

  function lineClass(line) {
    if (!active) return undefined;
    return touches(line) ? 'map-line-active' : 'map-line-dim';
  }

  return (
    <>
      <div className="card map-scroll" ref={cardRef}>
        <div className="service-map" style={{ width, height }}>
          <svg width={width} height={height} aria-hidden="true">
            {lines.map((line) => (
              <g key={`${line.from} ${line.to}`} className={lineClass(line)}>
                <path d={line.line} />
                <path d={line.arrow} />
              </g>
            ))}
          </svg>
          <ul>
            {services.map((service) => {
              const { x, y } = positions.get(service.id);
              const classes = ['map-box'];
              if (service.incident) classes.push('map-box-broken');
              if (!isNear(service.id)) classes.push('map-box-dim');
              return (
                <li key={service.id} style={{ left: x, top: y, width: NODE.width, height: NODE.height }}>
                  <Link
                    className={classes.join(' ')}
                    to={`/services/${service.id}`}
                    onPointerEnter={() => setActive(service.id)}
                    onPointerLeave={() => setActive(null)}
                    onFocus={() => setActive(service.id)}
                    onBlur={() => setActive(null)}
                  >
                    <span>
                      <strong className="one-line">{service.name}</strong>
                      <ChangedText date={service.lastChangeAt} />
                    </span>
                    {service.incident && <SeverityBadge severity={service.incident.severity} />}
                    {service.dependsOn.length > 0 && (
                      <span className="visually-hidden">
                        Depends on {service.dependsOn.map((item) => item.name).join(', ')}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <ul className="legend">
        <li>
          <span className="legend-dot legend-dot-red" /> Unresolved incident, with its severity
        </li>
        <li>
          <span className="legend-dot legend-dot-blue" /> Changed in the last 48 hours
        </li>
        <li>
          <Icon name="right" /> Points to what a service depends on
        </li>
      </ul>
    </>
  );
}
