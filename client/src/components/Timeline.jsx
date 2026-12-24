import Icon from './Icon.jsx';

// Draws the stops from helpers/timelineStops.js. Wide screens show them left to right,
// narrower ones top to bottom. That switch is all in styles/timeline.css.
export default function Timeline({ stops }) {
  return (
    <ol className="card timeline" style={{ '--stops': stops.length }}>
      {stops.map((stop, index) => {
        const Box = stop.href ? 'a' : 'div';
        return (
          <li key={stop.id} className={`stop stop-${stop.tone}`} style={{ '--place': index }}>
            <Box className="stop-box" href={stop.href}>
              <span className="stop-title">
                {stop.tag && <span className="stop-tag">{stop.tag}</span>}
                <span className="stop-name">{stop.title}</span>
              </span>
              <span className="stop-rail">
                <span className={stop.mark ? 'stop-dot stop-dot-number' : 'stop-dot'}>
                  {stop.mark ?? (['resolved', 'cause'].includes(stop.tone) && <Icon name="resolved" />)}
                </span>
              </span>
              <span className="stop-time">
                <span>{stop.time}</span>
                <span className="quiet small">{stop.detail}</span>
              </span>
            </Box>
          </li>
        );
      })}
    </ol>
  );
}
