import { useState } from 'react';
import { Link } from 'react-router';
import { duration, shortDate } from '../helpers/time.js';

// Sizes in pixels. Across, everything is in percent, so the chart fits any width without stretching the text.
const TOP = 16;
const PLOT_HEIGHT = 200;
const BASELINE = TOP + PLOT_HEIGHT;
const CHART_HEIGHT = BASELINE + 44;
const LABEL_WIDTH = 34; // for "3 h", to the left of the bars

// One bar per resolved incident: how long it took to fix.
export default function FixTimeChart({ incidents, average }) {
  const [active, setActive] = useState(null);

  const longest = Math.max(60, ...incidents.map((incident) => incident.minutesToFix));
  const heightOf = (minutes) => (minutes / longest) * PLOT_HEIGHT;
  const slot = 100 / incidents.length;
  const barWidth = Math.min(slot * 0.66, 8);
  const centreOf = (index) => slot * (index + 0.5);

  // Aim for about four lines, on whole hours.
  const hoursPerLine = Math.max(1, Math.ceil(longest / 60 / 4));
  const lines = [];
  for (let hours = hoursPerLine; hours * 60 <= longest; hours += hoursPerLine) lines.push(hours);

  return (
    <div className="fix-chart" style={{ marginLeft: LABEL_WIDTH }}>
      <svg width="100%" height={CHART_HEIGHT} role="group" aria-label="Time to fix each incident, oldest first">
        {lines.map((hours) => (
          <g key={hours} className="chart-line" aria-hidden="true">
            <line x1="0" x2="100%" y1={BASELINE - heightOf(hours * 60)} y2={BASELINE - heightOf(hours * 60)} />
            <text x={-LABEL_WIDTH} y={BASELINE - heightOf(hours * 60) + 4}>
              {hours} h
            </text>
          </g>
        ))}

        {incidents.map((incident, index) => (
          <Link
            key={incident.id}
            to={`/incidents/${incident.id}`}
            className={active && active.incident !== incident ? 'chart-bar chart-bar-dim' : 'chart-bar'}
            aria-label={`${incident.title}. Sev ${incident.severity}, ${duration(incident.minutesToFix)}, ${shortDate(incident.resolvedAt)}`}
            onPointerEnter={() => setActive({ incident, index })}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive({ incident, index })}
            onBlur={() => setActive(null)}
          >
            {/* An invisible strip, so the whole column reacts and not only the painted bar */}
            <rect className="chart-hit-area" x={`${slot * index}%`} width={`${slot}%`} y={TOP} height={CHART_HEIGHT - TOP} />
            <rect
              className={`bar-severity-${incident.severity}`}
              x={`${centreOf(index) - barWidth / 2}%`}
              width={`${barWidth}%`}
              y={BASELINE - heightOf(incident.minutesToFix)}
              height={heightOf(incident.minutesToFix)}
              rx="4"
            />
            <text x={`${centreOf(index)}%`} y={BASELINE + 18}>
              <tspan className="wide-only">Sev </tspan>
              {incident.severity}
            </text>
            <text className={index % 2 ? 'wide-only quiet-label' : 'quiet-label'} x={`${centreOf(index)}%`} y={BASELINE + 36}>
              {shortDate(incident.resolvedAt)}
            </text>
          </Link>
        ))}

        <g className="chart-average" aria-hidden="true">
          <line x1="0" x2="100%" y1={BASELINE - heightOf(average)} y2={BASELINE - heightOf(average)} />
          <text x="100%" y={BASELINE - heightOf(average) - 6}>
            Average
          </text>
        </g>
      </svg>

      {active && (
        <div
          className="chart-tip"
          aria-hidden="true"
          style={{ '--at': `${centreOf(active.index)}%`, bottom: CHART_HEIGHT - BASELINE + heightOf(active.incident.minutesToFix) + 8 }}
        >
          <strong>{duration(active.incident.minutesToFix)}</strong>
          <span>{active.incident.title}</span>
        </div>
      )}
    </div>
  );
}
