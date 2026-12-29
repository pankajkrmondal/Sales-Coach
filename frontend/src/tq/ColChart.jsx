import { useState } from 'react';

/**
 * One value per day as columns, with a limit as a line. days: [{ label, short, value }];
 * format turns a value into text. Hover or focus shows the day.
 */
export default function ColChart({ days, cap, capLabel, format, label }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, Math.ceil(Math.max(cap ?? 0, ...days.map((d) => d.value))));
  const step = Math.ceil(max / 5);
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, k) => k * step);
  const cols = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` };
  const at = (v) => `${(v / max) * 100}%`;
  return (
    <div className="tq-colchart" role="group" aria-label={label}>
      <div className="tq-colchart-y" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} style={{ bottom: at(t) }}>
            ${t}
          </span>
        ))}
      </div>
      <div className="tq-colchart-plot" onPointerLeave={() => setHover(null)}>
        {ticks.slice(1).map((t) => (
          <span key={t} className="tq-colchart-grid" style={{ bottom: at(t) }} aria-hidden="true" />
        ))}
        {cap > 0 && (
          <span className="tq-colchart-cap" style={{ bottom: at(cap) }} aria-hidden="true">
            <span>{capLabel}</span>
          </span>
        )}
        <div className="tq-colchart-cols" style={cols}>
          {days.map((d, k) => (
            <button
              key={d.label}
              type="button"
              className="tq-colchart-col"
              aria-label={`${d.label}: ${format(d.value)}`}
              onPointerEnter={() => setHover(k)}
              onFocus={() => setHover(k)}
              onBlur={() => setHover(null)}
            >
              <span className="bar" style={{ height: at(d.value) }} />
            </button>
          ))}
        </div>
        {hover !== null && (
          <div className="tq-tooltip" role="presentation" style={{ left: `${((hover + 0.5) / days.length) * 100}%`, top: `${100 - (days[hover].value / max) * 100}%` }}>
            <strong>{format(days[hover].value)}</strong>
            <span>{days[hover].label}</span>
          </div>
        )}
      </div>
      <div className="tq-colchart-x" style={cols} aria-hidden="true">
        {days.map((d, k) => (
          <span key={d.label}>{(days.length - 1 - k) % 3 === 0 ? d.short : ''}</span>
        ))}
      </div>
    </div>
  );
}
