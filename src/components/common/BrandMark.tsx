import { useId } from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Non-square circular luxury medallion brand emblem for Rakha Finance.
 * Dynamically adapts to the active app theme (--rf-*) with champagne-gold accents.
 */
export function BrandMark({ size = 38, className = '' }: BrandMarkProps) {
  const uid = useId().replace(/:/g, '');
  const rimId = `rf-rim-${uid}`;
  const jewelId = `rf-jewel-${uid}`;
  const auroraId = `rf-aurora-${uid}`;
  const goldId = `rf-gold-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 select-none drop-shadow-sm ${className}`}
    >
      <defs>
        <linearGradient id={rimId} x1="64" y1="36" x2="448" y2="476" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="30%" stopColor="rgb(var(--rf-200))" />
          <stop offset="58%" stopColor="#fcd34d" />
          <stop offset="85%" stopColor="rgb(var(--rf-400))" />
          <stop offset="100%" stopColor="rgb(var(--rf-700))" />
        </linearGradient>

        <linearGradient id={jewelId} x1="96" y1="64" x2="432" y2="456" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgb(var(--rf-400))" />
          <stop offset="38%" stopColor="rgb(var(--rf-600))" />
          <stop offset="76%" stopColor="rgb(var(--rf-800))" />
          <stop offset="100%" stopColor="rgb(var(--rf-950))" />
        </linearGradient>

        <radialGradient
          id={auroraId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(176 136) rotate(48) scale(240 210)"
        >
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
          <stop offset="55%" stopColor="rgb(var(--rf-300))" stopOpacity="0.14" />
          <stop offset="100%" stopColor="rgb(var(--rf-950))" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={goldId} x1="316" y1="108" x2="392" y2="196" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>

      <circle cx="256" cy="256" r="244" fill={`url(#${rimId})`} />
      <circle cx="256" cy="256" r="224" fill={`url(#${jewelId})`} />
      <circle cx="256" cy="256" r="224" fill={`url(#${auroraId})`} />
      <circle
        cx="256"
        cy="256"
        r="192"
        stroke="#ffffff"
        strokeOpacity="0.22"
        strokeWidth="4"
        strokeDasharray="10 12"
      />

      <line
        x1="256"
        y1="98"
        x2="256"
        y2="414"
        stroke={`url(#${goldId})`}
        strokeWidth="30"
        strokeLinecap="round"
      />
      <path
        d="M 316 180 C 316 147 290 130 254 130 C 213 130 186 151 186 184 C 186 221 219 237 256 251 C 293 265 326 282 326 321 C 326 357 298 382 254 382 C 213 382 186 362 184 331"
        stroke="#ffffff"
        strokeWidth="40"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 374 104 L 384 129 L 409 139 L 384 149 L 374 174 L 364 149 L 339 139 L 364 129 Z"
        fill={`url(#${goldId})`}
      />
    </svg>
  );
}
