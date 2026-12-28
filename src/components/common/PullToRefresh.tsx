import { useCallback, useRef, useState, type ReactNode, type TouchEvent } from 'react';

interface PullToRefreshProps {
  onRefresh: () => Promise<unknown> | void;
  children: ReactNode;
  disabled?: boolean;
}

const THRESHOLD = 64;
const MAX_PULL = 112;
const REFRESH_HOLD_OFFSET = 54;

function hasScrolledAncestor(el: EventTarget | null): boolean {
  let node = el instanceof HTMLElement ? el : null;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.dataset.noPullRefresh === 'true' || node.getAttribute('role') === 'dialog') {
      return true;
    }
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollTop > 0) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Threads-inspired pure minimalist "$" vector glyph:
 * - Saat ditarik (pulling): garis vertikal & kurva S pada simbol "$" tergambar
 *   secara progresif mengikuti tarikan jari (stroke-dashoffset 100 -> 0).
 * - Saat melewati ambang (ready): efek pop halus + pendaran aksen.
 * - Saat menyegarkan (refreshing): gelombang garis mengalir kontinu sepanjang
 *   jalur kurva "$" disertai cincin orbit tipis — tanpa teks apa pun.
 */
function ThreadsDollarGlyph({
  progress,
  refreshing,
  ready,
}: {
  progress: number;
  refreshing: boolean;
  ready: boolean;
}) {
  const clamped = Math.max(0, Math.min(1, progress));
  // Stem mulai tergambar lebih dulu, diikuti kurva S "$"
  const stemProgress = Math.min(1, clamped / 0.55);
  const curveProgress = Math.max(0, Math.min(1, (clamped - 0.1) / 0.9));
  const scale = refreshing ? 1 : ready ? 1.08 : 0.72 + clamped * 0.28;

  const dollarCurvePath =
    'M 23.4 11.6 C 23.4 8.8 21.1 7.4 18 7.4 C 14.5 7.4 12.3 9.2 12.3 12.1 C 12.3 15.3 15.2 16.7 18 17.8 C 20.8 18.9 23.7 20.3 23.7 23.6 C 23.7 26.7 21.3 28.6 18 28.6 C 14.6 28.6 12.4 26.9 12.4 24.2';

  return (
    <div
      className="relative w-10 h-10 flex items-center justify-center select-none"
      style={{
        transform: `scale(${scale})`,
        transition: refreshing || ready ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
      }}
    >
      {/* Soft ambient halo when threshold reached or refreshing */}
      <div
        aria-hidden="true"
        className={`absolute inset-0.5 rounded-full bg-sky-400/20 blur-md transition-opacity duration-200 ${
          ready || refreshing ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Outer precision progress / orbital arc (HTML-level SVG spin for 100% iOS Safari compatibility) */}
      {refreshing ? (
        <svg
          viewBox="0 0 36 36"
          className="absolute inset-0 m-auto w-9 h-9 animate-threads-orbit"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="18"
            cy="18"
            r="15.5"
            pathLength={100}
            stroke="rgb(var(--rf-600))"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeDasharray="30 70"
          />
        </svg>
      ) : null}

      <svg
        viewBox="0 0 36 36"
        className="relative w-9 h-9 overflow-visible"
        fill="none"
        aria-hidden="true"
      >
        {/* Subtle outer circular track */}
        <circle
          cx="18"
          cy="18"
          r="15.5"
          stroke="rgb(var(--rf-600) / 0.12)"
          strokeWidth="1.5"
        />

        {!refreshing && (
          <circle
            cx="18"
            cy="18"
            r="15.5"
            pathLength={100}
            stroke="rgb(var(--rf-600) / 0.55)"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeDasharray={100}
            strokeDashoffset={100 - clamped * 100}
            transform="rotate(-90 18 18)"
          />
        )}

        {/* Base ghost "$" silhouette */}
        <line
          x1="18"
          y1="4.6"
          x2="18"
          y2="31.4"
          stroke="rgb(var(--rf-600) / 0.16)"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d={dollarCurvePath}
          stroke="rgb(var(--rf-600) / 0.16)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Active animated "$" vertical spine */}
        <line
          x1="18"
          y1="4.6"
          x2="18"
          y2="31.4"
          pathLength={100}
          stroke="rgb(var(--rf-600))"
          strokeWidth="2.3"
          strokeLinecap="round"
          className={refreshing ? 'animate-threads-stem-pulse' : undefined}
          strokeDasharray={refreshing ? undefined : 100}
          strokeDashoffset={refreshing ? undefined : 100 - stemProgress * 100}
        />

        {/* Active animated "$" S-curve (draws on pull, waves continuously like Threads on refresh) */}
        <path
          d={dollarCurvePath}
          pathLength={100}
          stroke="rgb(var(--rf-600))"
          strokeWidth="2.65"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={refreshing ? 'animate-threads-dollar-wave' : undefined}
          strokeDasharray={refreshing ? undefined : 100}
          strokeDashoffset={refreshing ? undefined : 100 - curveProgress * 100}
        />
      </svg>
    </div>
  );
}

export function PullToRefresh({
  onRefresh,
  children,
  disabled = false,
}: PullToRefreshProps) {
  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const activePullRef = useRef(false);
  const vibratedRef = useRef(false);

  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const resetGesture = useCallback(() => {
    startYRef.current = null;
    startXRef.current = null;
    activePullRef.current = false;
    vibratedRef.current = false;
  }, []);

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (disabled || refreshing) return;
    if (window.scrollY > 2) return;
    if (hasScrolledAncestor(e.target)) return;
    const touch = e.touches[0];
    if (!touch) return;
    startYRef.current = touch.clientY;
    startXRef.current = touch.clientX;
    activePullRef.current = false;
    vibratedRef.current = false;
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    if (disabled || refreshing) return;
    if (startYRef.current === null || startXRef.current === null) return;
    const touch = e.touches[0];
    if (!touch) return;

    const dy = touch.clientY - startYRef.current;
    const dx = touch.clientX - startXRef.current;

    if (!activePullRef.current) {
      if (dy < 8) {
        if (dy < -8) resetGesture();
        return;
      }
      if (Math.abs(dx) > dy) {
        resetGesture();
        return;
      }
      if (window.scrollY > 2) {
        resetGesture();
        return;
      }
      activePullRef.current = true;
    }

    if (dy <= 0) {
      setPullDistance(0);
      return;
    }

    // Hyperbolic rubber-band resistance (semakin ditarik, semakin kenyal seperti native iOS/Threads)
    const damped = MAX_PULL * (1 - Math.exp(-dy / 175));
    setPullDistance(damped);

    if (damped >= THRESHOLD && !vibratedRef.current) {
      vibratedRef.current = true;
      try {
        navigator.vibrate?.(12);
      } catch {
        // ignore unsupported vibrate API
      }
    } else if (damped < THRESHOLD - 6 && vibratedRef.current) {
      vibratedRef.current = false;
    }
  };

  const handleTouchEnd = async () => {
    if (!activePullRef.current) {
      resetGesture();
      return;
    }
    const reached = pullDistance >= THRESHOLD;
    resetGesture();

    if (!reached) {
      setPullDistance(0);
      return;
    }

    setRefreshing(true);
    setPullDistance(THRESHOLD);
    const startTime = Date.now();
    try {
      await onRefresh();
    } finally {
      const elapsed = Date.now() - startTime;
      const wait = Math.max(0, 850 - elapsed);
      if (wait > 0) {
        await new Promise((r) => setTimeout(r, wait));
      }
      setRefreshing(false);
      setPullDistance(0);
    }
  };

  const progress = Math.min(1, pullDistance / THRESHOLD);
  const ready = pullDistance >= THRESHOLD;
  const visible = pullDistance > 4 || refreshing;
  const contentOffset = refreshing
    ? REFRESH_HOLD_OFFSET
    : Math.round(pullDistance * 0.72);

  return (
    <div
      className="flex-1 flex flex-col relative"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={() => void handleTouchEnd()}
      onTouchCancel={() => {
        resetGesture();
        if (!refreshing) setPullDistance(0);
      }}
    >
      {/* Threads-style Top Reveal Stage — Icon "$" Only, Zero Text */}
      <div
        aria-live="polite"
        aria-label={refreshing ? 'Menyegarkan data' : undefined}
        style={{
          height: `${contentOffset}px`,
          opacity: visible ? Math.min(1, progress * 1.35) : 0,
        }}
        className={`w-full flex items-center justify-center overflow-hidden pointer-events-none select-none ${
          activePullRef.current
            ? ''
            : 'transition-[height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
        }`}
      >
        <ThreadsDollarGlyph
          progress={refreshing ? 1 : progress}
          refreshing={refreshing}
          ready={ready}
        />
      </div>

      {/* Content Wrapper */}
      <div className="flex-1 flex flex-col">{children}</div>
    </div>
  );
}
