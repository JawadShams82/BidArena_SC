// Each status has its own words and its own shape, so colour is never the only sign.
const statuses = {
  draft: {
    label: "Draft",
    look: "border-dashed border-border-control bg-transparent text-text-muted",
    icon: <path d="M6 1a5 5 0 1 0 0 10A5 5 0 0 0 6 1zm0 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" />,
  },
  live: {
    label: "Live",
    look: "border-green bg-green text-on-accent",
    icon: <circle cx="6" cy="6" r="5" />,
  },
  paused: {
    label: "Paused",
    look: "border-border-control bg-surface-raised text-text",
    icon: <path d="M2 1h3v10H2zM7 1h3v10H7z" />,
  },
  ended: {
    label: "Ended",
    look: "border-border-control bg-transparent text-text-muted",
    icon: <path d="M1 1h10v10H1z" />,
  },
  reconnecting: {
    label: "Reconnecting",
    look: "border-danger bg-surface-raised text-danger",
    icon: <path d="M6 0l6 11H0z" />,
  },
};

export type Status = keyof typeof statuses;

export function StatusPill({ status }: { status: Status }) {
  const { label, look, icon } = statuses[status];

  return (
    <span
      className={`type-label inline-flex items-center gap-2 rounded-pill border px-3 py-1 ${look}`}
    >
      <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 fill-current">
        {icon}
      </svg>
      {label}
    </span>
  );
}
