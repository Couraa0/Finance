import { useEffect, useRef, useState, type ReactNode } from 'react';

interface PullToRefreshProps {
  onRefresh: () => Promise<unknown> | void;
  children: ReactNode;
  disabled?: boolean;
}

const TRIGGER_OFFSET = 58;
const MAX_OFFSET = 96;
const REFRESH_HOLD_OFFSET = 54;
const DAMPING_TAU = 128;
const PULL_SLOP = 8;
const GLYPH_STAGE_HEIGHT = 44;
const MIN_REFRESH_MS = 620;
const SPRING_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const POP_EASE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

const DOLLAR_CURVE_PATH =
  'M 23.4 11.6 C 23.4 8.8 21.1 7.4 18 7.4 C 14.5 7.4 12.3 9.2 12.3 12.1 C 12.3 15.3 15.2 16.7 18 17.8 C 20.8 18.9 23.7 20.3 23.7 23.6 C 23.7 26.7 21.3 28.6 18 28.6 C 14.6 28.6 12.4 26.9 12.4 24.2';

function hasScrolledAncestor(el: EventTarget | null): boolean {
  let node = el instanceof HTMLElement ? el : null;
  while (node && node !== document.body && node !== document.documentElement) {
    if (
      node.dataset.noPullRefresh === 'true' ||
      node.getAttribute('role') === 'dialog'
    ) {
      return true;
    }
    // Fast-path: check scrollTop > 0 before getComputedStyle to avoid style thrashing
    if (node.scrollTop > 0) {
      const overflowY = window.getComputedStyle(node).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * GPU-composited Pull-to-Refresh (60/120fps):
 * - Zero React re-render saat jari menarik (100% direct DOM + requestAnimationFrame).
 * - Zero layout reflow: tidak pernah mengubah `height`, murni `translate3d` & `opacity`.
 * - Non-passive `touchmove` mencegah konflik rubber-band bawaan browser saat aktif menarik.
 */
export function PullToRefresh({
  onRefresh,
  children,
  disabled = false,
}: PullToRefreshProps) {
  const [refreshing, setRefreshing] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const glyphScaleRef = useRef<HTMLDivElement>(null);
  const glyphPopRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);
  const ringCircleRef = useRef<SVGCircleElement>(null);
  const stemLineRef = useRef<SVGLineElement>(null);
  const curvePathRef = useRef<SVGPathElement>(null);

  const onRefreshRef = useRef(onRefresh);
  const disabledRef = useRef(disabled);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
    disabledRef.current = disabled;
  }, [onRefresh, disabled]);

  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const activePullRef = useRef(false);
  const refreshingRef = useRef(false);
  const vibratedRef = useRef(false);
  const readyRef = useRef(false);
  const layerPromotedRef = useRef(false);
  const currentOffsetRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const cleanupTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const root = rootRef.current;
    if (!root) return;

    const clearCleanupTimer = () => {
      if (cleanupTimerRef.current !== null) {
        window.clearTimeout(cleanupTimerRef.current);
        cleanupTimerRef.current = null;
      }
    };

    const cancelPendingRaf = () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };

    const resetTouchTracking = () => {
      startYRef.current = null;
      startXRef.current = null;
      activePullRef.current = false;
      vibratedRef.current = false;
    };

    const promoteLayers = () => {
      clearCleanupTimer();
      const content = contentRef.current;
      const stage = stageRef.current;
      const glyphScale = glyphScaleRef.current;
      if (!layerPromotedRef.current) {
        layerPromotedRef.current = true;
        if (content) content.style.willChange = 'transform';
        if (stage) stage.style.willChange = 'transform, opacity';
      }
      if (content) content.style.transition = 'none';
      if (stage) stage.style.transition = 'none';
      if (glyphScale) glyphScale.style.transition = 'none';
      if (ringCircleRef.current) ringCircleRef.current.style.opacity = '1';
    };

    const scheduleIdleCleanup = (delayMs: number) => {
      clearCleanupTimer();
      cleanupTimerRef.current = window.setTimeout(() => {
        cleanupTimerRef.current = null;
        if (activePullRef.current || refreshingRef.current) return;
        const content = contentRef.current;
        const stage = stageRef.current;
        const glyphScale = glyphScaleRef.current;
        if (content) {
          content.style.transition = '';
          content.style.transform = '';
          content.style.willChange = '';
        }
        if (stage) {
          stage.style.transition = '';
          stage.style.transform = '';
          stage.style.opacity = '';
          stage.style.willChange = '';
        }
        if (glyphScale) {
          glyphScale.style.transition = '';
          glyphScale.style.transform = '';
        }
        if (glyphPopRef.current) {
          glyphPopRef.current.style.transform = '';
        }
        if (haloRef.current) {
          haloRef.current.style.opacity = '';
        }
        if (ringCircleRef.current) {
          ringCircleRef.current.style.strokeDashoffset = '';
          ringCircleRef.current.style.opacity = '';
        }
        if (stemLineRef.current) {
          stemLineRef.current.style.strokeDashoffset = '';
        }
        if (curvePathRef.current) {
          curvePathRef.current.style.strokeDashoffset = '';
        }
        currentOffsetRef.current = 0;
        layerPromotedRef.current = false;
      }, delayMs);
    };

    const flushPullFrame = () => {
      rafIdRef.current = null;
      if (!activePullRef.current || refreshingRef.current) return;

      const offset = currentOffsetRef.current;
      const clamped = Math.max(0, Math.min(1, offset / TRIGGER_OFFSET));
      const ready = offset >= TRIGGER_OFFSET;
      const stageY = offset * 0.5 - GLYPH_STAGE_HEIGHT * 0.5;
      const opacity = offset <= 2 ? 0 : Math.min(1, 0.2 + clamped * 1.35);
      const scale = 0.72 + clamped * 0.28;

      if (contentRef.current) {
        contentRef.current.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
      }
      if (stageRef.current) {
        stageRef.current.style.transform = `translate3d(0, ${stageY.toFixed(2)}px, 0)`;
        stageRef.current.style.opacity = opacity.toFixed(3);
      }
      if (glyphScaleRef.current) {
        glyphScaleRef.current.style.transform = `scale(${scale.toFixed(3)})`;
      }

      if (ready !== readyRef.current) {
        readyRef.current = ready;
        if (glyphPopRef.current) {
          glyphPopRef.current.style.transform = ready ? 'scale(1.09)' : 'scale(1)';
        }
        if (haloRef.current) {
          haloRef.current.style.opacity = ready ? '1' : '0';
        }
      }

      const stemProgress = Math.min(1, clamped / 0.55);
      const curveProgress = Math.max(0, Math.min(1, (clamped - 0.08) / 0.92));

      if (ringCircleRef.current) {
        ringCircleRef.current.style.strokeDashoffset = (100 - clamped * 100).toFixed(2);
      }
      if (stemLineRef.current) {
        stemLineRef.current.style.strokeDashoffset = (100 - stemProgress * 100).toFixed(2);
      }
      if (curvePathRef.current) {
        curvePathRef.current.style.strokeDashoffset = (100 - curveProgress * 100).toFixed(2);
      }
    };

    const snapToZero = (durationMs = 260) => {
      cancelPendingRaf();
      readyRef.current = false;
      currentOffsetRef.current = 0;

      const content = contentRef.current;
      const stage = stageRef.current;
      const glyphScale = glyphScaleRef.current;

      if (content) {
        content.style.transition = `transform ${durationMs}ms ${SPRING_EASE}`;
        content.style.transform = 'translate3d(0, 0px, 0)';
      }
      if (stage) {
        stage.style.transition = `transform ${durationMs}ms ${SPRING_EASE}, opacity ${Math.round(
          durationMs * 0.78
        )}ms ease-out`;
        stage.style.transform = `translate3d(0, ${-GLYPH_STAGE_HEIGHT * 0.5}px, 0)`;
        stage.style.opacity = '0';
      }
      if (glyphScale) {
        glyphScale.style.transition = `transform ${durationMs}ms ${SPRING_EASE}`;
        glyphScale.style.transform = 'scale(0.72)';
      }
      if (glyphPopRef.current) {
        glyphPopRef.current.style.transform = 'scale(1)';
      }
      if (haloRef.current) {
        haloRef.current.style.opacity = '0';
      }

      scheduleIdleCleanup(durationMs + 24);
    };

    const handleTouchStart = (e: globalThis.TouchEvent) => {
      if (disabledRef.current || refreshingRef.current) return;
      if (e.touches.length !== 1) return;
      if (window.scrollY > 2) return;
      if (hasScrolledAncestor(e.target)) return;

      const touch = e.touches[0];
      if (!touch) return;
      startYRef.current = touch.clientY;
      startXRef.current = touch.clientX;
      activePullRef.current = false;
      vibratedRef.current = false;
    };

    const handleTouchMove = (e: globalThis.TouchEvent) => {
      if (disabledRef.current || refreshingRef.current) return;
      if (startYRef.current === null || startXRef.current === null) return;
      const touch = e.touches[0];
      if (!touch) return;

      const dy = touch.clientY - startYRef.current;
      const dx = touch.clientX - startXRef.current;

      if (!activePullRef.current) {
        if (dy < -PULL_SLOP) {
          resetTouchTracking();
          return;
        }
        if (Math.abs(dx) > PULL_SLOP && Math.abs(dx) >= dy) {
          resetTouchTracking();
          return;
        }
        if (dy < PULL_SLOP) return;
        if (dy <= Math.abs(dx) * 1.15 || window.scrollY > 2) {
          resetTouchTracking();
          return;
        }
        activePullRef.current = true;
        promoteLayers();
      }

      if (e.cancelable) {
        e.preventDefault();
      }

      const effectiveDy = Math.max(0, dy - PULL_SLOP);
      const damped =
        effectiveDy <= 0 ? 0 : MAX_OFFSET * (1 - Math.exp(-effectiveDy / DAMPING_TAU));

      currentOffsetRef.current = damped;

      if (damped >= TRIGGER_OFFSET && !vibratedRef.current) {
        vibratedRef.current = true;
        try {
          navigator.vibrate?.(10);
        } catch {
          // ignore unsupported vibrate API
        }
      } else if (damped < TRIGGER_OFFSET - 6 && vibratedRef.current) {
        vibratedRef.current = false;
      }

      if (rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(flushPullFrame);
      }
    };

    const triggerRefreshCycle = async () => {
      cancelPendingRaf();
      refreshingRef.current = true;
      readyRef.current = false;
      currentOffsetRef.current = REFRESH_HOLD_OFFSET;

      // Clear curve inline dashoffset so CSS wave keyframe takes over; keep stem solid
      if (stemLineRef.current) stemLineRef.current.style.strokeDashoffset = '0';
      if (curvePathRef.current) curvePathRef.current.style.strokeDashoffset = '';
      if (ringCircleRef.current) ringCircleRef.current.style.opacity = '0';

      const holdStageY = REFRESH_HOLD_OFFSET * 0.5 - GLYPH_STAGE_HEIGHT * 0.5;
      if (contentRef.current) {
        contentRef.current.style.transition = `transform 250ms ${SPRING_EASE}`;
        contentRef.current.style.transform = `translate3d(0, ${REFRESH_HOLD_OFFSET}px, 0)`;
      }
      if (stageRef.current) {
        stageRef.current.style.transition = `transform 250ms ${SPRING_EASE}, opacity 180ms ease-out`;
        stageRef.current.style.transform = `translate3d(0, ${holdStageY}px, 0)`;
        stageRef.current.style.opacity = '1';
      }
      if (glyphScaleRef.current) {
        glyphScaleRef.current.style.transition = `transform 240ms ${SPRING_EASE}`;
        glyphScaleRef.current.style.transform = 'scale(1)';
      }
      if (glyphPopRef.current) {
        glyphPopRef.current.style.transform = 'scale(1)';
      }
      if (haloRef.current) {
        haloRef.current.style.opacity = '1';
      }

      setRefreshing(true);

      // Let the compositor commit the release transition frame before running heavy fetch/query updates
      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
      });

      const startedAt = performance.now();
      try {
        await onRefreshRef.current();
      } finally {
        const elapsed = performance.now() - startedAt;
        const remaining = Math.max(0, MIN_REFRESH_MS - elapsed);
        if (remaining > 0) {
          await new Promise((r) => window.setTimeout(r, remaining));
        }
        if (mountedRef.current) {
          // Keep "$" fully drawn while collapsing smoothly
          if (stemLineRef.current) stemLineRef.current.style.strokeDashoffset = '0';
          if (curvePathRef.current) curvePathRef.current.style.strokeDashoffset = '0';
          refreshingRef.current = false;
          setRefreshing(false);
          snapToZero(280);
        }
      }
    };

    const handleTouchEnd = () => {
      if (!activePullRef.current) {
        resetTouchTracking();
        return;
      }
      const reached = currentOffsetRef.current >= TRIGGER_OFFSET;
      resetTouchTracking();

      if (!reached) {
        snapToZero(260);
        return;
      }

      void triggerRefreshCycle();
    };

    const handleTouchCancel = () => {
      const wasActive = activePullRef.current;
      resetTouchTracking();
      if (wasActive && !refreshingRef.current) {
        snapToZero(240);
      }
    };

    root.addEventListener('touchstart', handleTouchStart, { passive: true });
    root.addEventListener('touchmove', handleTouchMove, { passive: false });
    root.addEventListener('touchend', handleTouchEnd, { passive: true });
    root.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      mountedRef.current = false;
      cancelPendingRaf();
      clearCleanupTimer();
      root.removeEventListener('touchstart', handleTouchStart);
      root.removeEventListener('touchmove', handleTouchMove);
      root.removeEventListener('touchend', handleTouchEnd);
      root.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, []);

  return (
    <div ref={rootRef} className="flex-1 flex flex-col relative">
      {/* Fixed-box Top Reveal Stage: zero height mutation, pure GPU translate3d + opacity */}
      <div
        aria-live="polite"
        aria-label={refreshing ? 'Menyegarkan data' : undefined}
        className="absolute inset-x-0 top-0 h-28 overflow-hidden pointer-events-none select-none z-0"
      >
        <div
          ref={stageRef}
          className="w-full h-11 flex items-center justify-center opacity-0 -translate-y-[22px]"
        >
          <div
            ref={glyphScaleRef}
            style={{ contain: 'layout style' }}
            className="w-11 h-11 flex items-center justify-center scale-[0.72]"
          >
            <div
              ref={glyphPopRef}
              style={{ transition: `transform 200ms ${POP_EASE}` }}
              className="relative w-11 h-11 flex items-center justify-center"
            >
              {/* Luminous GPU-friendly radial halo visible over colored sky backdrop */}
              <div
                ref={haloRef}
                aria-hidden="true"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255, 255, 255, 0.62) 0%, rgb(var(--rf-200) / 0.32) 50%, transparent 75%)',
                }}
                className="absolute -inset-2.5 rounded-full opacity-0 transition-opacity duration-200"
              />

              {/* High-contrast white medallion puck so icon stands out over finora-sky-backdrop across all themes */}
              <div
                aria-hidden="true"
                data-testid="pull-refresh-medallion"
                className="absolute inset-0.5 rounded-full bg-white shadow-[0_10px_24px_-4px_rgba(15,23,42,0.28),0_2px_8px_-2px_rgba(15,23,42,0.14),0_0_0_1px_rgba(15,23,42,0.06)]"
              />

              {/* Outer orbital arc during active refresh */}
              <svg
                viewBox="0 0 36 36"
                className={`absolute inset-0 m-auto w-8 h-8 transition-opacity duration-150 ${
                  refreshing ? 'opacity-100 animate-threads-orbit' : 'opacity-0'
                }`}
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  pathLength={100}
                  stroke="rgb(var(--rf-600))"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeDasharray="30 70"
                />
              </svg>

              {/* Main "$" glyph vector */}
              <svg
                viewBox="0 0 36 36"
                className="relative w-8 h-8 overflow-visible"
                fill="none"
                aria-hidden="true"
              >
                {/* Subtle outer circular track */}
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  stroke="rgb(var(--rf-600) / 0.2)"
                  strokeWidth="1.75"
                />

                {/* Pull progress arc */}
                <circle
                  ref={ringCircleRef}
                  cx="18"
                  cy="18"
                  r="15.5"
                  pathLength={100}
                  stroke="rgb(var(--rf-600) / 0.85)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray={100}
                  strokeDashoffset={100}
                  className="transition-opacity duration-150"
                  transform="rotate(-90 18 18)"
                />

                {/* Base ghost "$" silhouette */}
                <line
                  x1="18"
                  y1="4.6"
                  x2="18"
                  y2="31.4"
                  stroke="rgb(var(--rf-600) / 0.22)"
                  strokeWidth="2.35"
                  strokeLinecap="round"
                />
                <path
                  d={DOLLAR_CURVE_PATH}
                  stroke="rgb(var(--rf-600) / 0.22)"
                  strokeWidth="2.55"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Active animated "$" vertical spine */}
                <line
                  ref={stemLineRef}
                  x1="18"
                  y1="4.6"
                  x2="18"
                  y2="31.4"
                  pathLength={100}
                  stroke="rgb(var(--rf-600))"
                  strokeWidth="2.35"
                  strokeLinecap="round"
                  strokeDasharray={100}
                  strokeDashoffset={100}
                  className={refreshing ? 'animate-threads-stem-pulse' : undefined}
                />

                {/* Active animated "$" S-curve */}
                <path
                  ref={curvePathRef}
                  d={DOLLAR_CURVE_PATH}
                  pathLength={100}
                  stroke="rgb(var(--rf-600))"
                  strokeWidth="2.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={100}
                  strokeDashoffset={100}
                  className={refreshing ? 'animate-threads-dollar-wave' : undefined}
                />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Content Wrapper: stays transform: none when idle */}
      <div ref={contentRef} className="relative flex-1 flex flex-col">
        {children}
      </div>
    </div>
  );
}
