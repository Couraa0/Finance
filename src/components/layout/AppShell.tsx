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
import { BrandMark } from '@/components/common/BrandMark';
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
  '/reports': 'Laporan & Analitik',
  '/settings': 'Pengaturan',
  '/settings/profile': 'Profil & Avatar',
  '/settings/appearance': 'Tema Warna',
  '/settings/wallets': 'Sumber Dana',
  '/settings/budget': 'Budget & Kategori',
  '/settings/recurring': 'Transaksi Rutin',
  '/settings/shortcuts': 'Shortcut Nominal',
  '/settings/security': 'PIN & Auto-Lock',
};

function getGreeting(): string {
  const h = new Date().getHours();
  if (h >= 4 && h < 11) return 'Selamat Pagi';
  if (h >= 11 && h < 15) return 'Selamat Siang';
  if (h >= 15 && h < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

function getTodayShortID(): string {
  return new Date().toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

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
  const shortName = displayName.split(' ')[0];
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

    // Slight resistance at the first and last tab edges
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
    <div className="min-h-dvh finance-canvas text-slate-900 flex flex-col overflow-x-clip">
      {/* Stylish Floating Crystal Header Pill */}
      <header className="sticky top-0 z-30 px-3 pt-safe pt-2.5 pb-1.5 no-print">
        <div className="finora-top-pill max-w-md mx-auto rounded-full px-3 py-1.5 flex items-center justify-between gap-2">
          {isHome ? (
            <div className="flex items-center gap-2.5 min-w-0 pl-0.5">
              <Link
                to="/settings/profile"
                title="Profil & Avatar"
                className="relative p-[2px] rounded-full bg-gradient-to-tr from-sky-700 via-amber-300 to-sky-400 shrink-0 shadow-sm hover:scale-105 transition-transform"
              >
                <div className="w-9 h-9 rounded-full overflow-hidden border-[1.5px] border-white bg-sky-50">
                  <img
                    src={avatar.src}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
                />
              </Link>
              <div className="min-w-0">
                <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-sky-700/90 leading-none truncate">
                  {getGreeting()} &bull; {getTodayShortID()}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <h1 className="font-display text-[15px] font-bold tracking-tight text-slate-900 truncate">
                    {shortName}
                  </h1>
                  <BrandMark size={16} />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={() => navigate(backTarget)}
                aria-label={isSettingsSubpage ? 'Kembali ke Pengaturan' : 'Kembali ke Beranda'}
                className="w-9 h-9 rounded-full bg-slate-100/90 hover:bg-sky-50 border border-slate-200/80 hover:border-sky-200 flex items-center justify-center text-slate-700 hover:text-sky-700 transition-colors shrink-0 cursor-pointer"
              >
                <ArrowLeft size={16} />
              </motion.button>
              <div className="min-w-0">
                <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-sky-700/90 leading-none flex items-center gap-1">
                  <BrandMark size={12} />
                  <span>{isSettingsSubpage ? 'Pengaturan' : 'Private Wealth'}</span>
                </p>
                <h1 className="font-display text-[14.5px] font-bold tracking-tight text-slate-900 mt-0.5 truncate">
                  {PAGE_TITLES[pathname] || 'Rakha Finance'}
                </h1>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0 pr-0.5">
            <motion.button
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={lockNow}
              title="Kunci Aplikasi (PIN)"
              aria-label="Kunci Aplikasi"
              className="h-8 px-3 rounded-full bg-slate-100/85 text-slate-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 border border-slate-200/80 inline-flex items-center gap-1.5 text-[10.5px] font-extrabold transition-colors cursor-pointer"
            >
              <Lock size={12} />
              <span className="hidden min-[360px]:inline">Kunci</span>
            </motion.button>
            {!isHome && (
              <Link
                to="/settings/profile"
                title="Profil & Avatar"
                className="p-[1.5px] rounded-full bg-gradient-to-tr from-sky-700 via-amber-300 to-sky-400 shrink-0 shadow-sm hover:scale-105 transition-transform"
              >
                <div className="w-8 h-8 rounded-full overflow-hidden border border-white bg-sky-50">
                  <img
                    src={avatar.src}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                </div>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content with Pull-to-Refresh + Seamless Horizontal Page Swipe */}
      <div
        className="flex-1 flex flex-col"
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
                    : { opacity: 0.85, x: lastDirectionRef.current * 24 }
                }
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className={`flex-1 w-full max-w-md mx-auto px-4 pt-2 ${
                  isHome ? 'pb-36' : 'pb-28'
                }`}
              >
                {children}
              </motion.main>
            </PullToRefresh>
          ) : (
            <motion.main
              key={pathname}
              initial={
                lastDirectionRef.current === 0
                  ? false
                  : { opacity: 0.85, x: lastDirectionRef.current * 24 }
              }
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className={`flex-1 w-full max-w-md mx-auto px-4 pt-2 ${
                isHome ? 'pb-36' : 'pb-28'
              }`}
            >
              {children}
            </motion.main>
          )}
        </div>
      </div>

      {/* Floating Circular Luxury Quick-Add Medallion — Appears ONLY on Home */}
      <div className="fixed bottom-[90px] inset-x-0 z-30 pointer-events-none no-print">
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
                className="pointer-events-auto relative finora-cta-btn w-[56px] h-[56px] rounded-full text-white ring-4 ring-white/95 shadow-[0_18px_36px_-8px_rgb(var(--rf-700)/0.58)] flex items-center justify-center cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-1 rounded-full border border-white/25"
                />
                <Plus size={25} strokeWidth={2.7} />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Floating Detached Bottom Navigation Dock: Home | Analytics | Goals | History | Settings */}
      <nav
        aria-label="Navigasi Utama"
        aria-hidden={hasOpenModal || undefined}
        className="fixed bottom-0 inset-x-0 z-30 px-3 pb-safe pb-2.5 pointer-events-none no-print"
      >
        <div
          className={`finora-bottom-dock max-w-md mx-auto rounded-[30px] h-[68px] px-2 grid grid-cols-5 items-center relative ${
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
            className="relative flex flex-col items-center justify-center h-12 rounded-2xl"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1 inset-y-0.5 rounded-2xl bg-gradient-to-b from-sky-50 to-sky-100/70 border border-sky-200/80 shadow-sm"
                  />
                )}
                <div
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isActive
                      ? 'text-sky-700'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <Home size={18} strokeWidth={isActive ? 2.5 : 2} />
                  <span>Home</span>
                </div>
              </>
            )}
          </NavLink>

          {/* 2. Analytics */}
          <NavLink
            to="/reports"
            onClick={() => {
              if (activeTabIdx >= 0 && 1 !== activeTabIdx) {
                lastDirectionRef.current = 1 > activeTabIdx ? 1 : -1;
              }
            }}
            className="relative flex flex-col items-center justify-center h-12 rounded-2xl"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1 inset-y-0.5 rounded-2xl bg-gradient-to-b from-sky-50 to-sky-100/70 border border-sky-200/80 shadow-sm"
                  />
                )}
                <div
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isActive
                      ? 'text-sky-700'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <BarChart3 size={18} strokeWidth={isActive ? 2.5 : 2} />
                  <span>Analytics</span>
                </div>
              </>
            )}
          </NavLink>

          {/* 3. Center Elevated Circular Medallion Tab: Goals */}
          <NavLink
            to="/goals"
            onClick={() => {
              if (activeTabIdx >= 0 && 2 !== activeTabIdx) {
                lastDirectionRef.current = 2 > activeTabIdx ? 1 : -1;
              }
            }}
            className="flex flex-col items-center justify-center -mt-6"
          >
            {({ isActive }) => (
              <div className="flex flex-col items-center gap-0.5">
                <div
                  className={`relative w-[52px] h-[52px] rounded-full ring-4 ring-white flex items-center justify-center transition-all ${
                    isActive
                      ? 'finora-cta-btn text-white scale-105'
                      : 'bg-white text-sky-700 border border-sky-200/90 shadow-md shadow-slate-900/10 hover:bg-sky-50'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-1 rounded-full border border-white/25"
                    />
                  )}
                  <Target size={22} strokeWidth={isActive ? 2.6 : 2.2} />
                </div>
                <span
                  className={`text-[9.5px] font-extrabold leading-none ${
                    isActive ? 'text-sky-700' : 'text-slate-400'
                  }`}
                >
                  Goals
                </span>
              </div>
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
            className="relative flex flex-col items-center justify-center h-12 rounded-2xl"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1 inset-y-0.5 rounded-2xl bg-gradient-to-b from-sky-50 to-sky-100/70 border border-sky-200/80 shadow-sm"
                  />
                )}
                <div
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isActive
                      ? 'text-sky-700'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <ListOrdered size={18} strokeWidth={isActive ? 2.5 : 2} />
                  <span>History</span>
                </div>
              </>
            )}
          </NavLink>

          {/* 5. Settings (far right) */}
          <NavLink
            to="/settings"
            onClick={() => {
              if (activeTabIdx >= 0 && 4 !== activeTabIdx) {
                lastDirectionRef.current = 1;
              }
            }}
            className="relative flex flex-col items-center justify-center h-12 rounded-2xl"
          >
            {() => (
              <>
                {isSettingsTab && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1 inset-y-0.5 rounded-2xl bg-gradient-to-b from-sky-50 to-sky-100/70 border border-sky-200/80 shadow-sm"
                  />
                )}
                <div
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isSettingsTab
                      ? 'text-sky-700'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <Settings size={18} strokeWidth={isSettingsTab ? 2.5 : 2} />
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
