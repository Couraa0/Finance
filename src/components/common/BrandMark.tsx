import { useId } from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Non-square circular 3D Mascot Finance Medallion for RF-V1.
 * Dynamically adapts its sky gradient to the active app theme (--rf-*).
 */
export function BrandMark({ size = 38, className = '' }: BrandMarkProps) {
  const uid = useId().replace(/:/g, '');
  const rimId = `rf-rim-${uid}`;
  const skyId = `rf-sky-${uid}`;
  const auroraId = `rf-aurora-${uid}`;
  const bodyId = `rf-body-${uid}`;
  const earId = `rf-ear-${uid}`;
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
        <linearGradient id={rimId} x1="68" y1="40" x2="444" y2="472" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor="rgb(var(--rf-100))" />
          <stop offset="70%" stopColor="rgb(var(--rf-400))" />
          <stop offset="100%" stopColor="rgb(var(--rf-700))" />
        </linearGradient>

        <linearGradient id={skyId} x1="96" y1="56" x2="424" y2="464" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgb(var(--rf-400))" />
          <stop offset="44%" stopColor="rgb(var(--rf-500))" />
          <stop offset="80%" stopColor="rgb(var(--rf-700))" />
          <stop offset="100%" stopColor="rgb(var(--rf-900))" />
        </linearGradient>

        <radialGradient
          id={auroraId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(184 122) rotate(46) scale(248 214)"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="55%" stopColor="rgb(var(--rf-200))" stopOpacity="0.18" />
          <stop offset="100%" stopColor="rgb(var(--rf-950))" stopOpacity="0" />
        </radialGradient>

        <radialGradient
          id={bodyId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(216 176) rotate(56) scale(236 218)"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#F2F6FF" />
          <stop offset="100%" stopColor="rgb(var(--rf-200))" />
        </radialGradient>

        <linearGradient id={earId} x1="0" y1="128" x2="0" y2="198" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgb(var(--rf-300))" />
          <stop offset="100%" stopColor="rgb(var(--rf-500))" />
        </linearGradient>

        <linearGradient id={goldId} x1="304" y1="296" x2="410" y2="404" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      <circle cx="256" cy="256" r="244" fill={`url(#${rimId})`} />
      <circle cx="256" cy="256" r="227" fill={`url(#${skyId})`} />
      <circle cx="256" cy="256" r="227" fill={`url(#${auroraId})`} />

      {/* Mascot Ears */}
      <path d="M 142 204 L 128 134 C 126 122 138 114 149 120 L 204 154 Z" fill={`url(#${bodyId})`} />
      <path d="M 148 192 L 139 143 C 138 137 144 133 149 136 L 188 160 Z" fill={`url(#${earId})`} />
      <path d="M 370 204 L 384 134 C 386 122 374 114 363 120 L 308 154 Z" fill={`url(#${bodyId})`} />
      <path d="M 364 192 L 373 143 C 374 137 368 133 363 136 L 324 160 Z" fill={`url(#${earId})`} />

      {/* Fluffy 3D Cloud-Buddy Head */}
      <path
        d="M 164 366 C 118 366 92 332 92 288 C 92 254 112 225 142 214 C 154 166 199 136 256 136 C 313 136 358 166 370 214 C 400 225 420 254 420 288 C 420 332 394 366 348 366 Z"
        fill={`url(#${bodyId})`}
      />

      {/* Blushes, Glossy Eyes & Smile */}
      <ellipse cx="152" cy="292" rx="20" ry="11" fill="#FB7185" fillOpacity="0.36" />
      <ellipse cx="360" cy="292" rx="20" ry="11" fill="#FB7185" fillOpacity="0.36" />

      <ellipse cx="198" cy="256" rx="26" ry="30" fill="#030E50" />
      <circle cx="189" cy="244" r="9.5" fill="#FFFFFF" />
      <circle cx="208" cy="267" r="4.2" fill="#C3D7FC" />

      <ellipse cx="314" cy="256" rx="26" ry="30" fill="#030E50" />
      <circle cx="305" cy="244" r="9.5" fill="#FFFFFF" />
      <circle cx="324" cy="267" r="4.2" fill="#C3D7FC" />

      <path
        d="M 237 284 Q 256 303 275 284"
        stroke="#030E50"
        strokeWidth="10.5"
        strokeLinecap="round"
      />

      {/* Golden Coin Badge */}
      <circle cx="358" cy="356" r="54" fill={`url(#${goldId})`} />
      <circle cx="358" cy="356" r="43" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="3" />
      <line x1="358" y1="322" x2="358" y2="390" stroke="#FFFFFF" strokeWidth="8.5" strokeLinecap="round" />
      <path
        d="M 374 340 C 374 331 367 327 357 327 C 346 327 339 332 339 341 C 339 351 348 354 358 358 C 368 362 377 366 377 376 C 377 386 369 391 357 391 C 346 391 339 386 338 378"
        stroke="#FFFFFF"
        strokeWidth="9.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Paws & Sparkle */}
      <ellipse cx="176" cy="364" rx="24" ry="17" fill="#FFFFFF" />
      <ellipse cx="304" cy="360" rx="23" ry="17" transform="rotate(-14 304 360)" fill="#FFFFFF" />
      <path
        d="M 408 102 L 416 122 L 436 130 L 416 138 L 408 158 L 400 138 L 380 130 L 400 122 Z"
        fill={`url(#${goldId})`}
      />
    </svg>
  );
}
