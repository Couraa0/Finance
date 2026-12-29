import { useRef, type ReactNode, type TouchEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Home,
  ListOrdered,
  Lock,
  Plus,
  Settings,
  Target,
} from 'lucide-react';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { AppFooter } from '@/components/common/AppFooter';
import { PullToRefresh } from '@/components/common/PullToRefresh';
import { useHasOpenModal } from '@/components/common/SwipeDismissModal';
import { resolveProfileAvatar } from '@/lib/avatars';

interface AppShellProps {
  children: ReactNode;
  onQuickAdd: () => void;
  onRefresh?: () => Promise<unknown> | void;
}

const TAB_ROUTES = ['/', '/reports', '/goals', '/transactions', '/settings'] as const;

const PAGE_TITLES: Record<string, string> = {
  '/transactions': 'Riwayat Transaksi',
  '/goals': 'Target Tabungan',
  '/reports': 'Analitik & Tracker',
  '/settings': 'Pengaturan',
  '/settings/profile': 'Profil & Maskot',
  '/settings/appearance': 'Tema Warna',
  '/settings/wallets': 'Sumber Dana',
  '/settings/budget': 'Budget & Kategori',
  '/settings/recurring': 'Transaksi Rutin',
  '/settings/shortcuts': 'Shortcut Nominal',
  '/settings/security': 'PIN & Auto-Lock',
};

function shouldIgnorePageSwipe(target: EventTarget | null): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== document.body && node !== document.documentElement) {
    const tag = node.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || node.isContentEditable) {
      return true;
    }
    if (
      node.dataset.noPageSwipe === 'true' ||
      node.getAttribute('role') === 'dialog'
    ) {
      return true;
    }
    if (node.scrollWidth > node.clientWidth + 4) {
      const overflowX = window.getComputedStyle(node).overflowX;
      if (overflowX === 'auto' || overflowX === 'scroll') {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

function getTabIndex(pathname: string): number {
  if (pathname === '/') return 0;
  if (pathname.startsWith('/reports')) return 1;
  if (pathname.startsWith('/goals')) return 2;
  if (pathname.startsWith('/transactions')) return 3;
  if (pathname.startsWith('/settings')) return 4;
  return -1;
}

export function AppShell({ children, onQuickAdd, onRefresh }: AppShellProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { profile, user, lockNow } = useFinanceAuth();

  const isHome = pathname === '/';
  const hasOpenModal = useHasOpenModal();
  const showQuickAdd = isHome && !hasOpenModal;
  const isSettingsSubpage = pathname.startsWith('/settings/');
  const isSettingsTab = pathname === '/settings' || isSettingsSubpage;
  const backTarget = isSettingsSubpage ? '/settings' : '/';
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Pengguna';
  const avatar = resolveProfileAvatar(profile?.avatar_color);

  // Horizontal swipe-to-switch-page state
  const swipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const swipeOffsetRef = useRef(0);
  const swipeDirRef = useRef<'none' | 'horizontal' | 'vertical'>('none');
  const swipeLayerRef = useRef<HTMLDivElement>(null);
  const lastDirectionRef = useRef(0);

  const activeTabIdx = getTabIndex(pathname);

  const applySwipeTransform = (px: number, animate: boolean) => {
    const el = swipeLayerRef.current;
    if (!el) return;
    el.style.transition = animate ? 'transform 190ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
    el.style.transform = px === 0 ? '' : `translate3d(${px}px, 0, 0)`;
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (isSettingsSubpage || activeTabIdx < 0) {
      swipeStartRef.current = null;
      return;
    }
    if (shouldIgnorePageSwipe(e.target)) {
      swipeStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    if (!t) return;
    swipeStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
    swipeOffsetRef.current = 0;
    swipeDirRef.current = 'none';
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    if (!start) return;
    if (e.defaultPrevented) {
      swipeDirRef.current = 'vertical';
      return;
    }
    const t = e.touches[0];
    if (!t) return;

    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (swipeDirRef.current === 'none') {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        swipeDirRef.current = 'vertical';
        return;
      }
      swipeDirRef.current = 'horizontal';
    }

    if (swipeDirRef.current !== 'horizontal') return;

    const atLeftEdge = activeTabIdx === 0 && dx > 0;
    const atRightEdge = activeTabIdx === TAB_ROUTES.length - 1 && dx < 0;
    const damped = atLeftEdge || atRightEdge ? dx * 0.18 : Math.max(-72, Math.min(72, dx * 0.36));
    swipeOffsetRef.current = dx;
    applySwipeTransform(damped, false);
  };

  const handleTouchEnd = () => {
    const start = swipeStartRef.current;
    const dx = swipeOffsetRef.current;
    const dir = swipeDirRef.current;
    swipeStartRef.current = null;
    swipeOffsetRef.current = 0;
    swipeDirRef.current = 'none';

    if (!start || dir !== 'horizontal') {
      applySwipeTransform(0, true);
      return;
    }

    const elapsed = Math.max(1, Date.now() - start.time);
    const velocity = Math.abs(dx) / elapsed;
    const passed = Math.abs(dx) > 58 || (Math.abs(dx) > 34 && velocity > 0.35);

    if (passed && dx < 0 && activeTabIdx < TAB_ROUTES.length - 1) {
      lastDirectionRef.current = 1;
      applySwipeTransform(0, true);
      window.scrollTo({ top: 0 });
      navigate(TAB_ROUTES[activeTabIdx + 1]);
      return;
    }

    if (passed && dx > 0 && activeTabIdx > 0) {
      lastDirectionRef.current = -1;
      applySwipeTransform(0, true);
      window.scrollTo({ top: 0 });
      navigate(TAB_ROUTES[activeTabIdx - 1]);
      return;
    }

    applySwipeTransform(0, true);
  };

  return (
    <div className="min-h-dvh finance-canvas text-slate-900 flex flex-col overflow-x-clip relative">
      {/* Dreamy Soft-Gradient Top Sky Backdrop (matches modern mascot tracker UI) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 finora-sky-backdrop z-0 transition-all duration-300 ${
          isHome ? 'h-[290px]' : 'h-[215px]'
        }`}
      />

      {/* Minimal Translucent Glass Top Header over Gradient Sky */}
      <header className="relative z-20 px-4 pt-safe pt-3 pb-1.5 no-print">
        <div className="max-w-md mx-auto flex items-center justify-between gap-2">
          {isHome ? (
            <div className="flex items-center gap-2">
              <Link
                to="/settings/profile"
                title="Profil & Maskot"
                className="relative w-10 h-10 rounded-full bg-white/25 backdrop-blur-md border border-white/45 p-0.5 shadow-sm hover:scale-105 transition-transform shrink-0"
              >
                <img
                  src={avatar.src}
                  alt={displayName}
                  className="w-full h-full rounded-full object-cover bg-white"
                />
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white"
                />
              </Link>

              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/20 backdrop-blur-md border border-white/35 text-white shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                <span className="text-[11px] font-extrabold tracking-tight">RF-V1</span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={() => navigate(backTarget)}
                aria-label={isSettingsSubpage ? 'Kembali ke Pengaturan' : 'Kembali ke Beranda'}
                className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/35 flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
              >
                <ArrowLeft size={16} />
              </motion.button>
              <h1 className="font-display text-[17px] font-bold tracking-tight text-white drop-shadow-sm truncate">
                {PAGE_TITLES[pathname] || 'RF-V1'}
              </h1>
            </div>
          )}

          {/* Right Translucent Glass Action Capsule */}
          <div className="flex items-center gap-2 shrink-0">
            {isHome && (
              <span className="hidden min-[350px]:inline-flex items-center px-3 py-1.5 rounded-full bg-white/20 backdrop-blur-md border border-white/35 text-[10.5px] font-bold text-white">
                Let&apos;s grow steady!
              </span>
            )}

            <div className="inline-flex items-center gap-1.5 p-1 rounded-full bg-white/20 backdrop-blur-md border border-white/35">
              <motion.button
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={lockNow}
                title="Kunci Aplikasi (PIN)"
                aria-label="Kunci Aplikasi"
                className="h-7 px-2.5 rounded-full bg-white/20 hover:bg-white/35 text-white inline-flex items-center gap-1 text-[10.5px] font-extrabold transition-colors cursor-pointer"
              >
                <Lock size={12} />
                <span className="hidden min-[360px]:inline">Kunci</span>
              </motion.button>

              {!isHome && (
                <Link
                  to="/settings/profile"
                  title="Profil & Maskot"
                  className="w-7 h-7 rounded-full overflow-hidden border border-white/80 bg-white shrink-0 hover:scale-105 transition-transform"
                >
                  <img
                    src={avatar.src}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content with Pull-to-Refresh + Seamless Horizontal Page Swipe */}
      <div
        className="relative z-10 flex-1 flex flex-col"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          swipeStartRef.current = null;
          swipeDirRef.current = 'none';
          applySwipeTransform(0, true);
        }}
      >
        <div ref={swipeLayerRef} className="flex-1 flex flex-col">
          {onRefresh ? (
            <PullToRefresh onRefresh={onRefresh}>
              <motion.main
                key={pathname}
                initial={
                  lastDirectionRef.current === 0
                    ? false
                    : { opacity: 0.88, x: lastDirectionRef.current * 22 }
                }
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className={`flex-1 w-full max-w-md mx-auto px-4 pt-1.5 flex flex-col justify-between ${
                  isHome ? 'pb-36' : 'pb-28'
                }`}
              >
                <div>{children}</div>
                <AppFooter className="pt-6" />
              </motion.main>
            </PullToRefresh>
          ) : (
            <motion.main
              key={pathname}
              initial={
                lastDirectionRef.current === 0
                  ? false
                  : { opacity: 0.88, x: lastDirectionRef.current * 22 }
              }
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className={`flex-1 w-full max-w-md mx-auto px-4 pt-1.5 flex flex-col justify-between ${
                isHome ? 'pb-36' : 'pb-28'
              }`}
            >
              <div>{children}</div>
              <AppFooter className="pt-6" />
            </motion.main>
          )}
        </div>
      </div>

      {/* Floating Circular Quick-Add Button — Appears ONLY on Home */}
      <div className="fixed bottom-[88px] inset-x-0 z-30 pointer-events-none no-print">
        <div className="max-w-md mx-auto px-4 flex justify-end">
          <AnimatePresence initial={false}>
            {showQuickAdd && (
              <motion.button
                key="home-quick-add-fab"
                initial={{ opacity: 0, scale: 0.65, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.65, y: 14 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                whileTap={{ scale: 0.92 }}
                whileHover={{ scale: 1.05 }}
                type="button"
                onClick={onQuickAdd}
                title="Catat Transaksi"
                aria-label="Catat Transaksi Baru"
                className="pointer-events-auto relative finora-cta-btn w-[54px] h-[54px] rounded-full text-white ring-4 ring-white shadow-[0_16px_34px_-8px_rgb(var(--rf-600)/0.55)] flex items-center justify-center cursor-pointer"
              >
                <Plus size={24} strokeWidth={2.7} />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Clean Airy Floating White Pill Bottom Dock (matches reference Images 1 & 2) */}
      <nav
        aria-label="Navigasi Utama"
        aria-hidden={hasOpenModal || undefined}
        className="fixed bottom-0 inset-x-0 z-30 px-3.5 pb-safe pb-2.5 pointer-events-none no-print"
      >
        <div
          className={`finora-bottom-dock max-w-md mx-auto rounded-[32px] h-[66px] px-2 grid grid-cols-5 items-center relative ${
            hasOpenModal ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          {/* 1. Home */}
          <NavLink
            to="/"
            end
            onClick={() => {
              if (activeTabIdx >= 0 && 0 !== activeTabIdx) {
                lastDirectionRef.current = -1;
              }
            }}
            className="relative flex flex-col items-center justify-center h-12 rounded-full"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1 inset-y-0.5 rounded-full bg-sky-50 border border-sky-200/70"
                  />
                )}
                <div
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isActive
                      ? 'text-slate-900'
                      : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <Home size={18} strokeWidth={isActive ? 2.5 : 2} className={isActive ? 'text-sky-600' : ''} />
                  <span>Home</span>
                </div>
              </>
            )}
          </NavLink>

          {/* 2. Tracker / Analytics */}
          <NavLink
            to="/reports"
            onClick={() => {
              if (activeTabIdx >= 0 && 1 !== activeTabIdx) {
                lastDirectionRef.current = 1 > activeTabIdx ? 1 : -1;
              }
            }}
            className="relative flex flex-col items-center justify-center h-12 rounded-full"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1 inset-y-0.5 rounded-full bg-sky-50 border border-sky-200/70"
                  />
                )}
                <div
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isActive
                      ? 'text-slate-900'
                      : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <BarChart3 size={18} strokeWidth={isActive ? 2.5 : 2} className={isActive ? 'text-sky-600' : ''} />
                  <span>Tracker</span>
                </div>
              </>
            )}
          </NavLink>

          {/* 3. Goals */}
          <NavLink
            to="/goals"
            onClick={() => {
              if (activeTabIdx >= 0 && 2 !== activeTabIdx) {
                lastDirectionRef.current = 2 > activeTabIdx ? 1 : -1;
              }
            }}
            className="relative flex flex-col items-center justify-center h-12 rounded-full"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1 inset-y-0.5 rounded-full bg-sky-50 border border-sky-200/70"
                  />
                )}
                <div
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isActive
                      ? 'text-slate-900'
                      : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <Target size={18} strokeWidth={isActive ? 2.5 : 2} className={isActive ? 'text-sky-600' : ''} />
                  <span>Goals</span>
                </div>
              </>
            )}
          </NavLink>

          {/* 4. History */}
          <NavLink
            to="/transactions"
            onClick={() => {
              if (activeTabIdx >= 0 && 3 !== activeTabIdx) {
                lastDirectionRef.current = 3 > activeTabIdx ? 1 : -1;
              }
            }}
            className="relative flex flex-col items-center justify-center h-12 rounded-full"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1 inset-y-0.5 rounded-full bg-sky-50 border border-sky-200/70"
                  />
                )}
                <div
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isActive
                      ? 'text-slate-900'
                      : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <ListOrdered size={18} strokeWidth={isActive ? 2.5 : 2} className={isActive ? 'text-sky-600' : ''} />
                  <span>History</span>
                </div>
              </>
            )}
          </NavLink>

          {/* 5. Settings */}
          <NavLink
            to="/settings"
            onClick={() => {
              if (activeTabIdx >= 0 && 4 !== activeTabIdx) {
                lastDirectionRef.current = 1;
              }
            }}
            className="relative flex flex-col items-center justify-center h-12 rounded-full"
          >
            {() => (
              <>
                {isSettingsTab && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1 inset-y-0.5 rounded-full bg-sky-50 border border-sky-200/70"
                  />
                )}
                <div
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isSettingsTab
                      ? 'text-slate-900'
                      : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <Settings size={18} strokeWidth={isSettingsTab ? 2.5 : 2} className={isSettingsTab ? 'text-sky-600' : ''} />
                  <span>Settings</span>
                </div>
              </>
            )}
          </NavLink>
        </div>
      </nav>
    </div>
  );
}
