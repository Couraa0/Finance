import { useCallback, useRef, useState, type ReactNode, type TouchEvent } from 'react';

interface PullToRefreshProps {
  onRefresh: () => Promise<unknown> | void;
  children: ReactNode;
  disabled?: boolean;
}

const THRESHOLD = 66;
const MAX_PULL = 104;
const DAMPING = 0.45;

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

function DollarCoin({
  progress,
  spinning,
  ready,
}: {
  progress: number;
  spinning: boolean;
  ready: boolean;
}) {
  return (
    <div className="relative w-9 h-9 flex items-center justify-center shrink-0">
      {/* Golden Sparkles when ready or spinning */}
      {(ready || spinning) && (
        <>
          <span className="animate-dollar-sparkle absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
          <span
            className="animate-dollar-sparkle absolute -bottom-0.5 -left-0.5 w-1.5 h-1.5 rounded-full bg-yellow-300 shadow-[0_0_6px_rgba(253,224,71,0.9)]"
            style={{ animationDelay: '0.35s' }}
          />
        </>
      )}

      <div
        className={spinning ? 'animate-dollar-spin' : 'transition-transform duration-75'}
        style={
          spinning
            ? undefined
            : {
                transform: `perspective(260px) rotateY(${Math.round(progress * 360)}deg) scale(${0.75 + progress * 0.25})`,
              }
        }
      >
        <svg viewBox="0 0 40 40" className="w-8 h-8 drop-shadow-md" aria-hidden="true">
          <defs>
            <linearGradient id="goldCoinRim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <radialGradient id="goldCoinFace" cx="35%" cy="30%" r="75%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="55%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#d97706" />
            </radialGradient>
          </defs>
          <circle cx="20" cy="20" r="18.5" fill="url(#goldCoinRim)" />
          <circle
            cx="20"
            cy="20"
            r="14.5"
            fill="url(#goldCoinFace)"
            stroke="#fff7ed"
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          <text
            x="20"
            y="26.5"
            textAnchor="middle"
            fill="#78350f"
            fontSize="20"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            $
          </text>
        </svg>
      </div>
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

    // Abaikan gesture geser horizontal (swipe row / carousel dompet) atau scroll ke atas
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

    const damped = Math.min(MAX_PULL, dy * DAMPING);
    setPullDistance(damped);

    if (damped >= THRESHOLD && !vibratedRef.current) {
      vibratedRef.current = true;
      try {
        navigator.vibrate?.(10);
      } catch {
        // ignore unsupported vibrate API
      }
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
    setPullDistance(58);
    const startTime = Date.now();
    try {
      await onRefresh();
    } finally {
      // Beri jeda minimal agar animasi koin dollar berputar halus
      const elapsed = Date.now() - startTime;
      const wait = Math.max(0, 750 - elapsed);
      if (wait > 0) {
        await new Promise((r) => setTimeout(r, wait));
      }
      setRefreshing(false);
      setPullDistance(0);
    }
  };

  const progress = Math.min(1, pullDistance / THRESHOLD);
  const ready = pullDistance >= THRESHOLD;
  const visible = pullDistance > 6 || refreshing;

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
      {/* Floating Dollar Pull-to-Refresh Indicator */}
      <div
        aria-live="polite"
        style={{
          transform: `translate3d(-50%, ${visible ? Math.min(pullDistance, 78) - 42 : -60}px, 0)`,
          opacity: visible ? Math.min(1, progress * 1.4) : 0,
        }}
        className={`fixed left-1/2 top-[68px] z-20 pointer-events-none ${
          activePullRef.current ? 'duration-0' : 'transition-all duration-300 ease-out'
        }`}
      >
        <div
          className={`inline-flex items-center gap-2 pl-2 pr-3.5 py-1 rounded-full bg-white/95 backdrop-blur-md border shadow-xl text-[11px] font-extrabold ${
            ready || refreshing
              ? 'border-amber-300 text-amber-700 shadow-amber-500/20'
              : 'border-slate-200 text-slate-600 shadow-slate-900/10'
          }`}
        >
          <DollarCoin progress={progress} spinning={refreshing} ready={ready} />
          <span>
            {refreshing
              ? 'Menyegarkan...'
              : ready
                ? 'Lepas untuk segarkan'
                : 'Tarik untuk segarkan'}
          </span>
        </div>
      </div>

      {/* Content Wrapper */}
      <div
        style={{
          transform: pullDistance > 0 ? `translate3d(0, ${pullDistance * 0.45}px, 0)` : undefined,
        }}
        className={`flex-1 flex flex-col ${
          activePullRef.current ? '' : 'transition-transform duration-300 ease-out'
        }`}
      >
        {children}
      </div>
    </div>
  );
}
