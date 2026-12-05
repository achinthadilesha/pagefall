// Mode icons as drawn in the design canvas (22px, 1.75 stroke, round caps).
const base = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export const FullPageIcon = () => (
  <svg {...base}>
    <rect x="5" y="2" width="14" height="20" rx="2" />
    <path d="M9 7h6M9 10h6M9 13h4" />
    <path d="M12 16v3M10.5 17.5 12 19l1.5-1.5" />
  </svg>
);

export const VisibleAreaIcon = () => (
  <svg {...base}>
    <rect x="2" y="4" width="20" height="14" rx="2" />
    <path d="M8 21h8M12 18v3" />
  </svg>
);

export const RegionIcon = () => (
  <svg {...base}>
    <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
    <rect x="8.5" y="8.5" width="7" height="7" rx="1" />
  </svg>
);
