/**
 * Schematic symbols (inline SVG). Drawn with currentColor so they follow the theme.
 * These are visual only and carry no electrical meaning.
 */
const common = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

function SolarPanel() {
  return (
    <g {...common}>
      <rect x="10" y="6" width="44" height="28" rx="1.5" />
      <path d="M10 15.3h44M10 24.6h44M21 6v28M32 6v28M43 6v28" strokeWidth={0.8} />
      <path d="M6 2l5 5M3 7l4 2" className="stroke-solar" />
    </g>
  );
}

function PvString() {
  return (
    <g {...common}>
      {[4, 23, 42].map((x) => (
        <g key={x}>
          <rect x={x} y="11" width="16" height="18" rx="1" />
          <path d={`M${x} 20h16M${x + 8} 11v18`} strokeWidth={0.8} />
        </g>
      ))}
      <path d="M20 20h3M39 20h3" />
    </g>
  );
}

function Inverter() {
  return (
    <g {...common}>
      <rect x="14" y="2" width="36" height="36" rx="2" />
      <path d="M14 38L50 2" strokeWidth={1} />
      <path d="M19 10h9M19 14h9" />
      <path d="M36 29c2-4 4-4 6 0s4 4 6 0" />
    </g>
  );
}

function Battery() {
  return (
    <g {...common}>
      <path d="M8 20h14M42 20h14" />
      <path d="M22 8v24M28 13v14M34 8v24M40 13v14" strokeWidth={2} />
      <path d="M12 10h6M15 7v6" className="stroke-dc-positive" />
      <path d="M46 10h6" />
    </g>
  );
}

function HouseholdLoad() {
  return (
    <g {...common}>
      <path d="M14 18L32 4l18 14" />
      <path d="M18 15v21h28V15" />
      <path d="M28 36v-9h8v9" />
    </g>
  );
}

function GridConnection() {
  return (
    <g {...common}>
      <path d="M32 3L22 37M32 3l10 34M24 30h16M26 21h12M28 13h8" />
      <path d="M16 10h32M18 18h28" />
      <circle cx="16" cy="10" r="1.2" />
      <circle cx="48" cy="10" r="1.2" />
    </g>
  );
}

function Unknown() {
  return (
    <g {...common}>
      <rect x="14" y="4" width="36" height="32" rx="2" strokeDasharray="4 3" />
      <path d="M28 15a4 4 0 118 0c0 3-4 3-4 6M32 27v.5" />
    </g>
  );
}

const symbols: Record<string, () => React.JSX.Element> = {
  solar_panel: SolarPanel,
  pv_string: PvString,
  inverter: Inverter,
  battery: Battery,
  household_load: HouseholdLoad,
  grid_connection: GridConnection,
};

export function ComponentSymbol({ kind, className }: { kind: string; className?: string }) {
  const Symbol = symbols[kind] ?? Unknown;
  return (
    <svg viewBox="0 0 64 40" className={className} aria-hidden>
      <Symbol />
    </svg>
  );
}
