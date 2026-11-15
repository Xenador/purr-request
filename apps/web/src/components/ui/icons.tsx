import type { SVGProps } from 'react';

/** Custom original cat icons (paw, running cat) to sit beside lucide's stroke set. */
type P = SVGProps<SVGSVGElement> & { size?: number };

export function PawIcon({ size = 16, ...p }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      {...p}
    >
      <ellipse cx="12" cy="16.5" rx="5.5" ry="4.5" />
      <ellipse cx="5.2" cy="10.5" rx="2.2" ry="2.8" />
      <ellipse cx="9.4" cy="6.2" rx="2.2" ry="2.8" />
      <ellipse cx="14.6" cy="6.2" rx="2.2" ry="2.8" />
      <ellipse cx="18.8" cy="10.5" rx="2.2" ry="2.8" />
    </svg>
  );
}

export function RunningCatIcon({ size = 14, ...p }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      {...p}
    >
      <path d="M3 13c2-3 6-4 10-3l3-3 1 2 2-2 .5 3c1 1 1.5 2.5.5 4l-2 .5-1 3h-2l.5-2.5c-2 .5-4 .3-6-.5L7 19H5l1.5-4.5c-1.2-.2-2.5-.8-3.5-1.5z" />
      <path
        d="M3 13c-1-1-1.5-2.5-1-4"
        stroke="currentColor"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Drag handle: 2×3 dot grid arranged like a paw (design.md §6.3). */
export function PawGripIcon({ size = 16, ...p }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      {...p}
    >
      <circle cx="5.5" cy="3.5" r="1.4" />
      <circle cx="10.5" cy="3.5" r="1.4" />
      <circle cx="4" cy="8" r="1.4" />
      <circle cx="12" cy="8" r="1.4" />
      <ellipse cx="8" cy="12.3" rx="2.6" ry="2.1" />
    </svg>
  );
}
