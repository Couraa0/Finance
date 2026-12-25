import { type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Camera,
  Home,
  ListOrdered,
  Lock,
  Plus,
  Settings,
  Sparkles,
  Target,
} from 'lucide-react';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { PullToRefresh } from '@/components/common/PullToRefresh';
import { resolveProfileAvatar } from '@/lib/avatars';

interface AppShellProps {
  children: ReactNode;
  onQuickAdd: () => void;
  onOpenCamera: () => void;
  onRefresh?: () => Promise<unknown> | void;
}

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
  if (h >= 4 && h < 11) return 'Selamat Pagi,';
  if (h >= 11 && h < 15) return 'Selamat Siang,';
  if (h >= 15 && h < 18) return 'Selamat Sore,';
  return 'Selamat Malam,';
}

export function AppShell({ children, onQuickAdd, onOpenCamera, onRefresh }: AppShellProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { profile, user, lockNow } = useFinanceAuth();

  const isHome = pathname === '/';
  const isSettingsSubpage = pathname.startsWith('/settings/');
  const backTarget = isSettingsSubpage ? '/settings' : '/';
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Pengguna';
  const shortName = displayName.split(' ')[0];
  const avatar = resolveProfileAvatar(profile?.avatar_color);

  return (
    <div className="min-h-dvh finance-canvas text-slate-900 flex flex-col">
      {/* Stylish Floating Header Pill */}
      <header className="sticky top-0 z-30 px-3 pt-safe pt-2 pb-1 no-print">
        <div className="finora-top-pill max-w-md mx-auto rounded-full backdrop-blur-xl px-3 py-1.5 flex items-center justify-between gap-2">
          {isHome ? (
            <div className="flex items-center gap-2.5 min-w-0 pl-0.5">
              <Link
                to="/settings"
                title="Profil & Avatar"
                className="w-9 h-9 rounded-full overflow-hidden border-2 border-sky-300 shrink-0 shadow-sm hover:scale-105 transition-transform bg-sky-50"
              >
                <img
                  src={avatar.src}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              </Link>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold text-sky-600 leading-none flex items-center gap-1">
                  <span>{getGreeting()}</span>
                </p>
                <h1 className="text-[15px] font-extrabold tracking-tight text-slate-900 mt-0.5 truncate">
                  {shortName} 👋
                </h1>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={() => navigate(backTarget)}
                aria-label={isSettingsSubpage ? 'Kembali ke Pengaturan' : 'Kembali ke Beranda'}
                className="w-9 h-9 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200/70 flex items-center justify-center text-sky-700 transition-colors shrink-0"
              >
                <ArrowLeft size={16} />
              </motion.button>
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-sky-600 leading-none">
                  {isSettingsSubpage ? 'Pengaturan' : 'Rakha Finance'}
                </p>
                <h1 className="text-sm font-extrabold tracking-tight text-slate-900 mt-0.5 truncate">
                  {PAGE_TITLES[pathname] || 'Rakha Finance'}
                </h1>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0 pr-0.5">
            {!pathname.startsWith('/settings') && (
              <Link
                to="/settings"
                title="Pengaturan"
                aria-label="Buka Pengaturan"
                className="w-8 h-8 rounded-full bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200/70 flex items-center justify-center transition-colors"
              >
                <Settings size={15} />
              </Link>
            )}
            <motion.button
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={lockNow}
              title="Kunci Aplikasi (PIN)"
              aria-label="Kunci Aplikasi"
              className="w-8 h-8 rounded-full bg-sky-50 text-slate-700 hover:bg-rose-50 hover:text-rose-600 border border-sky-200/60 flex items-center justify-center transition-colors"
            >
              <Lock size={15} />
            </motion.button>
            {!isHome && (
              <Link
                to="/settings"
                title="Profil & Pengaturan"
                className="w-8 h-8 rounded-full overflow-hidden border-2 border-sky-300 shrink-0 shadow-sm hover:scale-105 transition-transform bg-sky-50"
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
      </header>

      {/* Main Content with Native-Feel Pull-to-Refresh */}
      {onRefresh ? (
        <PullToRefresh onRefresh={onRefresh}>
          <main className="flex-1 w-full max-w-md mx-auto px-4 pt-2 pb-28">{children}</main>
        </PullToRefresh>
      ) : (
        <main className="flex-1 w-full max-w-md mx-auto px-4 pt-2 pb-28">{children}</main>
      )}

      {/* Floating Live Camera FAB (Bottom-Right above Bottom Dock) */}
      <div className="fixed bottom-[86px] inset-x-0 z-30 pointer-events-none no-print">
        <div className="max-w-md mx-auto px-4 flex justify-end">
          <motion.button
            whileHover={{ scale: 1.06, y: -2 }}
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={onOpenCamera}
            title="Scan Foto Struk"
            aria-label="Buka Kamera Struk"
            className="pointer-events-auto finora-cta-btn w-12 h-12 rounded-2xl text-white ring-4 ring-white flex items-center justify-center shadow-xl"
          >
            <Camera size={21} strokeWidth={2.3} />
          </motion.button>
        </div>
      </div>

      {/* Floating Detached Animated Bottom Navigation Dock */}
      <nav
        aria-label="Navigasi Utama"
        className="fixed bottom-0 inset-x-0 z-30 px-3 pb-safe pb-2.5 pointer-events-none no-print"
      >
        <div className="finora-bottom-dock max-w-md mx-auto pointer-events-auto rounded-[28px] backdrop-blur-xl h-[66px] px-2 grid grid-cols-5 items-center relative">
          {/* Home */}
          <NavLink
            to="/"
            end
            className="relative flex flex-col items-center justify-center h-12 rounded-2xl"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1.5 inset-y-0.5 rounded-2xl bg-sky-50 border border-sky-200/70"
                  />
                )}
                <motion.div
                  animate={{ y: isActive ? -1.5 : 0, scale: isActive ? 1.06 : 1 }}
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isActive
                      ? 'text-sky-600'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <Home size={18} strokeWidth={isActive ? 2.5 : 2} />
                  <span>Home</span>
                </motion.div>
              </>
            )}
          </NavLink>

          {/* Analytics */}
          <NavLink
            to="/reports"
            className="relative flex flex-col items-center justify-center h-12 rounded-2xl"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1.5 inset-y-0.5 rounded-2xl bg-sky-50 border border-sky-200/70"
                  />
                )}
                <motion.div
                  animate={{ y: isActive ? -1.5 : 0, scale: isActive ? 1.06 : 1 }}
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isActive
                      ? 'text-sky-600'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <BarChart3 size={18} strokeWidth={isActive ? 2.5 : 2} />
                  <span>Analytics</span>
                </motion.div>
              </>
            )}
          </NavLink>

          {/* Center Floating Interactive Quick Catat CTA */}
          <div className="flex items-center justify-center -mt-7">
            <motion.button
              whileHover={{ scale: 1.07, y: -2 }}
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={onQuickAdd}
              aria-label="Catat Transaksi Cepat"
              className="finora-cta-btn relative w-14 h-14 rounded-[20px] text-white ring-4 ring-white flex items-center justify-center"
            >
              <Plus size={25} strokeWidth={2.7} />
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-slate-900 flex items-center justify-center shadow-sm">
                <Sparkles size={9} strokeWidth={2.5} />
              </span>
            </motion.button>
          </div>

          {/* Goals */}
          <NavLink
            to="/goals"
            className="relative flex flex-col items-center justify-center h-12 rounded-2xl"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1.5 inset-y-0.5 rounded-2xl bg-sky-50 border border-sky-200/70"
                  />
                )}
                <motion.div
                  animate={{ y: isActive ? -1.5 : 0, scale: isActive ? 1.06 : 1 }}
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isActive
                      ? 'text-sky-600'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <Target size={18} strokeWidth={isActive ? 2.5 : 2} />
                  <span>Goals</span>
                </motion.div>
              </>
            )}
          </NavLink>

          {/* History */}
          <NavLink
            to="/transactions"
            className="relative flex flex-col items-center justify-center h-12 rounded-2xl"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="finance-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-x-1.5 inset-y-0.5 rounded-2xl bg-sky-50 border border-sky-200/70"
                  />
                )}
                <motion.div
                  animate={{ y: isActive ? -1.5 : 0, scale: isActive ? 1.06 : 1 }}
                  className={`relative z-10 flex flex-col items-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isActive
                      ? 'text-sky-600'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <ListOrdered size={18} strokeWidth={isActive ? 2.5 : 2} />
                  <span>History</span>
                </motion.div>
              </>
            )}
          </NavLink>
        </div>
      </nav>
    </div>
  );
}
