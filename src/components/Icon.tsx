import type { ReactNode } from 'react';

/**
 * Tiffy line-icon set. One visual language everywhere: 24px grid, 1.8 stroke,
 * round caps. No emoji or icon font, so icons inherit colour and stay crisp
 * offline.
 */
const PATHS: Record<string, ReactNode> = {
  utensils: (
    <>
      <path d="M6 3v6a2.5 2.5 0 0 0 5 0V3M8.5 11.5V21" />
      <path d="M17 3c-1.6 1.4-2.4 3.3-2.4 5.8V13h4.8V8.8C19.4 6.3 18.6 4.4 17 3ZM17 13v8" />
    </>
  ),
  bowl: (
    <>
      <path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0Z" />
      <path d="M9 7.5c0-1.3.9-1.7.9-3M13.5 7.5c0-1.3.9-1.7.9-3" />
    </>
  ),
  check: <path d="M5 12.6l4.4 4.4L19 7.4" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  help: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.6 9.3a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1.1.9-1.1 1.7M12 16.7h.01" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.8" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s7-5.3 7-11a7 7 0 1 0-14 0c0 5.7 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  sparkles: (
    <>
      <path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8L11 3Z" />
      <path d="M18.5 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2Z" />
    </>
  ),
  cart: (
    <>
      <path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8.9a1.5 1.5 0 0 0 1.4-1.1L21 8H6.3" />
      <circle cx="9.5" cy="19.5" r="1.3" />
      <circle cx="17.5" cy="19.5" r="1.3" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  star: <path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.6 9.7l5.8-.8L12 3.6Z" />,
  bell: (
    <>
      <path d="M6 9.5a6 6 0 0 1 12 0c0 4.6 2 5.5 2 5.5H4s2-.9 2-5.5Z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V4M4 20h16" />
      <path d="M8.5 16v-4M12.5 16V8M16.5 16v-6" />
    </>
  ),
  qr: (
    <>
      <rect x="4" y="4" width="6" height="6" rx="1" />
      <rect x="14" y="4" width="6" height="6" rx="1" />
      <rect x="4" y="14" width="6" height="6" rx="1" />
      <path d="M14 14h2.5v2.5H14zM19.5 14v.01M14 19.5h.01M17.5 17.5H20V20h-2.5z" />
    </>
  ),
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  chevronRight: <path d="M9 5.5l6.5 6.5L9 18.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  store: (
    <>
      <path d="M4 10l1.5-5.5h13L20 10" />
      <path d="M5 10v10h14V10M9.5 20v-5.5h5V20" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19.5c.6-3.1 2.8-4.8 5.5-4.8s4.9 1.7 5.5 4.8" />
      <path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.2 14.9c1.7.6 3 2.1 3.4 4.3" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  vote: (
    <>
      <path d="M4 12.5l3-2.5h10l3 2.5V20H4V12.5Z" />
      <path d="M8 13.5l2.6 2.6L16 10.5" />
    </>
  ),
  shield: <path d="M12 3l8 3v6c0 4.6-3.3 7.9-8 9-4.7-1.1-8-4.4-8-9V6l8-3ZM8.8 12l2.3 2.3 4.2-4.3" />,
  leaf: (
    <>
      <path d="M5 19c0-8.5 5.5-13.5 14-14 .5 8.5-4.5 14-13 14" />
      <path d="M5 19c3-4.5 6.5-7.5 11-9.5" />
    </>
  ),
  flame: <path d="M12 3c1 3.3 5.5 5.6 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2 .8-3.6 2-4.8.3 1.4 1.2 2.3 2.1 2.3 1.4-2.3.6-5.3 1.4-8Z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 7.8h.01" />
    </>
  ),
  bag: (
    <>
      <path d="M5 8h14l-1.2 12H6.2L5 8Z" />
      <path d="M9 10V7a3 3 0 0 1 6 0v3" />
    </>
  ),
};

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 18,
  filled = false,
  className = '',
}: {
  name: IconName;
  size?: number;
  filled?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={`flex-none ${className}`}
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
