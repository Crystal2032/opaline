import type { SVGProps } from "react";

// A single, consistent line icon set: 24px grid, 1.6 stroke, round joins.
const paths = {
  home: <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  library: <path d="M5.5 4.5v15M10 4.5v15M14 5.5l4.6 14" />,
  heart: <path d="M12 19.3s-7-4.2-7-9.4a3.9 3.9 0 0 1 7-2.4 3.9 3.9 0 0 1 7 2.4c0 5.2-7 9.4-7 9.4z" />,
  heartFill: <path d="M12 19.3s-7-4.2-7-9.4a3.9 3.9 0 0 1 7-2.4 3.9 3.9 0 0 1 7 2.4c0 5.2-7 9.4-7 9.4z" fill="currentColor" />,
  album: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="2.2" />
    </>
  ),
  artist: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
    </>
  ),
  playlist: (
    <>
      <path d="M4 6.5h12M4 11h12M4 15.5h6.5" />
      <circle cx="15.5" cy="17.5" r="2" />
      <path d="M17.5 17.5V10l2.5-.8" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9" />
      <circle cx="15" cy="7.5" r="2" />
      <circle cx="9" cy="16.5" r="2" />
    </>
  ),
  play: <path d="M8 5.6v12.8a1 1 0 0 0 1.52.85l10.2-6.4a1 1 0 0 0 0-1.7L9.52 4.75A1 1 0 0 0 8 5.6z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="6.5" y="5" width="3.8" height="14" rx="1.2" fill="currentColor" stroke="none" />
      <rect x="13.7" y="5" width="3.8" height="14" rx="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  prev: (
    <>
      <path d="M6.5 6v12" strokeWidth="2" />
      <path d="M18 6.7v10.6a.8.8 0 0 1-1.26.65l-7.3-5.3a.8.8 0 0 1 0-1.3l7.3-5.3A.8.8 0 0 1 18 6.7z" fill="currentColor" stroke="none" />
    </>
  ),
  next: (
    <>
      <path d="M17.5 6v12" strokeWidth="2" />
      <path d="M6 6.7v10.6a.8.8 0 0 0 1.26.65l7.3-5.3a.8.8 0 0 0 0-1.3l-7.3-5.3A.8.8 0 0 0 6 6.7z" fill="currentColor" stroke="none" />
    </>
  ),
  shuffle: (
    <>
      <path d="M4 7h2.5c2 0 3.1 1 4 2.5l2.9 5c.9 1.5 2 2.5 4 2.5H20" />
      <path d="M4 17h2.5c1.2 0 2.1-.35 2.8-1M13.7 8c.7-.65 1.6-1 2.8-1H20" />
      <path d="m17.5 4.5 2.5 2.5-2.5 2.5M17.5 14.5l2.5 2.5-2.5 2.5" />
    </>
  ),
  repeat: (
    <>
      <path d="M5 11.5V9.5A2.5 2.5 0 0 1 7.5 7H19" />
      <path d="m16.5 4.5 2.5 2.5-2.5 2.5" />
      <path d="M19 12.5v2A2.5 2.5 0 0 1 16.5 17H5" />
      <path d="m7.5 19.5-2.5-2.5 2.5-2.5" />
    </>
  ),
  lyrics: (
    <>
      <path d="M6 5h12a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 18 16h-7.5L6 19.5V16a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 6 5z" />
      <path d="M8.5 9h7M8.5 12h4.5" />
    </>
  ),
  queue: (
    <>
      <path d="M4 6.5h13M4 11h13M4 15.5h7" />
      <path d="M15 14.2v5.6l4.4-2.8z" fill="currentColor" />
    </>
  ),
  speaker: (
    <>
      <rect x="6" y="3.5" width="12" height="17" rx="2.5" />
      <circle cx="12" cy="14" r="3" />
      <circle cx="12" cy="7.6" r="0.9" fill="currentColor" />
    </>
  ),
  headphones: (
    <>
      <path d="M4.5 17v-4a7.5 7.5 0 0 1 15 0v4" />
      <path d="M4.5 15h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1zM19.5 15h-2a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1z" />
    </>
  ),
  cast: (
    <>
      <path d="M4 8V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-5" />
      <path d="M4 12a7 7 0 0 1 7 7M4 15.5A3.5 3.5 0 0 1 7.5 19" />
      <circle cx="4.5" cy="18.8" r="0.6" fill="currentColor" />
    </>
  ),
  volume: (
    <>
      <path d="M4.5 9.5v5h3.2l4.3 3.6V5.9L7.7 9.5z" />
      <path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10" />
    </>
  ),
  volumeLow: (
    <>
      <path d="M4.5 9.5v5h3.2l4.3 3.6V5.9L7.7 9.5z" />
      <path d="M15.5 9.5a3.5 3.5 0 0 1 0 5" />
    </>
  ),
  mute: (
    <>
      <path d="M4.5 9.5v5h3.2l4.3 3.6V5.9L7.7 9.5z" />
      <path d="m16 10 4 4m0-4-4 4" />
    </>
  ),
  chevronLeft: <path d="M14.5 6 8.5 12l6 6" />,
  chevronRight: <path d="m9.5 6 6 6-6 6" />,
  chevronDown: <path d="m6 9.5 6 6 6-6" />,
  more: (
    <>
      <circle cx="6" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  folder: <path d="M4 7.5V17a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 17V9.5A1.5 1.5 0 0 0 18.5 8h-6.3l-1.9-2.5H5.5A1.5 1.5 0 0 0 4 7z" />,
  refresh: <path d="M19 12a7 7 0 1 1-2.05-4.95M19 5v4h-4" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4.5l3 1.8" />
    </>
  ),
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  grip: (
    <>
      {[8, 12, 16].map((y) => (
        <g key={y}>
          <circle cx="9.5" cy={y} r="1" fill="currentColor" stroke="none" />
          <circle cx="14.5" cy={y} r="1" fill="currentColor" stroke="none" />
        </g>
      ))}
    </>
  ),
  grid: (
    <>
      <rect x="4.5" y="4.5" width="6" height="6" rx="1.5" />
      <rect x="13.5" y="4.5" width="6" height="6" rx="1.5" />
      <rect x="4.5" y="13.5" width="6" height="6" rx="1.5" />
      <rect x="13.5" y="13.5" width="6" height="6" rx="1.5" />
    </>
  ),
  list: <path d="M4.5 6.5h15M4.5 12h15M4.5 17.5h15" />,
  sort: <path d="M7 5v14M4 16l3 3 3-3M13.5 7h6M13.5 12h4.5M13.5 17h3" />,
  expand: <path d="M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5 13.5 10.5M4.5 19.5l6-6" />,
} as const;

export type IconName = keyof typeof paths;

interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 20, strokeWidth = 1.6, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}

/** Opaline mark: a small opal lens with a crescent of light. */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="opal-a" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#cfc6ec" />
          <stop offset="0.5" stopColor="#e9c6cd" />
          <stop offset="1" stopColor="#b8d2e8" />
        </linearGradient>
        <radialGradient id="opal-b" cx="9" cy="7.5" r="9" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="2.5" y="2.5" width="19" height="19" rx="6.5" fill="url(#opal-a)" />
      <rect x="2.5" y="2.5" width="19" height="19" rx="6.5" fill="url(#opal-b)" />
      <path d="M7 15.5c1.4 1.6 3.1 2.4 5 2.4 2.6 0 4.8-1.5 5.8-3.8" fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.4" strokeLinecap="round" />
      <rect x="2.9" y="2.9" width="18.2" height="18.2" rx="6.1" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="0.8" />
    </svg>
  );
}
