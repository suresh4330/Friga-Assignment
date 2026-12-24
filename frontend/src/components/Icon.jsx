// Small line icons, drawn on a 16 by 16 grid. They are decoration, so screen readers skip them.
const shapes = {
  clock: <><circle cx="8" cy="8" r="6" /><path d="M8 4.8V8l2.2 1.4" /></>,
  target: <><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="2.5" /></>,
  shield: <path d="M8 2 3.2 3.8v3.7c0 3 2 5.3 4.8 6.5 2.8-1.2 4.8-3.5 4.8-6.5V3.8L8 2Z" />,
  deploy: <path d="M8 10.8V3.2M4.8 6.2 8 3l3.2 3.2M3 13.2h10" />,
  config: <><path d="M2.5 5h5.2M11.3 5h2.2M2.5 11h2.2M8.3 11h5.2" /><circle cx="9.5" cy="5" r="1.8" /><circle cx="6.5" cy="11" r="1.8" /></>,
  migration: <><ellipse cx="8" cy="4.1" rx="5" ry="1.9" /><path d="M3 4.1v7.8c0 1 2.2 1.9 5 1.9s5-.9 5-1.9V4.1M3 8c0 1 2.2 1.9 5 1.9S13 9 13 8" /></>,
  opened: <><circle cx="8" cy="8" r="6" /><path d="M8 5v3.6M8 10.9v.1" /></>,
  investigating: <><circle cx="7" cy="7" r="4.5" /><path d="m10.3 10.3 3.2 3.2" /></>,
  resolved: <path d="m3.2 8.6 3.2 3.2 6.4-7" />,
  lead: <path d="M3 5.5h9M9.5 3 12 5.5 9.5 8M13 10.5H4M6.5 8 4 10.5 6.5 13" />,
  copy: <><rect x="2.5" y="5.5" width="8" height="8" rx="1" /><path d="M5.5 5.5v-2a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2" /></>,
  external: <path d="M6.5 3.5h-2a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1v-2M9.5 3H13v3.5M12.8 3.2 7.5 8.5" />,
  plus: <path d="M8 3.2v9.6M3.2 8h9.6" />,
  close: <path d="m4 4 8 8M12 4l-8 8" />,
  down: <path d="M4.5 6.3 8 9.8l3.5-3.5" />,
  right: <path d="M3 8h9.5M9 4.5 12.5 8 9 11.5" />,
  lock: <><rect x="3.5" y="7" width="9" height="6.4" rx=".7" /><path d="M5 7V5a3 3 0 0 1 6 0v2" /></>,
  pencil: <path d="m3 13 .6-2.7 7.3-7.3a1.15 1.15 0 0 1 1.6 0l.5.5a1.15 1.15 0 0 1 0 1.6l-7.3 7.3L3 13Z" />,
  trash: <path d="M3 4.5h10M6.3 4.5V3h3.4v1.5M4.2 4.5l.6 8.5h6.4l.6-8.5M6.8 7.2v3.3M9.2 7.2v3.3" />,
  signOut: <path d="M9.5 11v2H3V3h6.5v2M6.5 8h7M11 5.5 13.5 8 11 10.5" />,
  map: <><circle cx="4" cy="4.5" r="1.7" /><circle cx="12" cy="11.5" r="1.7" /><path d="M5.7 4.5H9a2 2 0 0 1 2 2v3.2" /></>,
  list: <path d="M3 4.5h.1M3 8h.1M3 11.5h.1M6 4.5h7M6 8h7M6 11.5h7" />,
  chart: <path d="M3 13h10M4.5 10.5v-3M8 10.5v-7M11.5 10.5v-5" />,
  dash: <path d="M4.5 8h7" />,
};

export default function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      {shapes[name]}
    </svg>
  );
}
