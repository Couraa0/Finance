import { type ReactNode } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Eye,
  EyeOff,
  Home,
  ListOrdered,
  Lock,
  Moon,
  Plus,
  Settings,
  Sun,
  Target,
} from 'lucide-react';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';

interface AppShellProps {
  children: ReactNode;
  onQuickAdd: () => void;
}

const PAGE_TITLES: Record<string, string> = {
  '/': 'Ringkasan Keuangan',
  '/transactions': 'Riwayat Transaksi',
  '/goals': 'Target Tabungan',
  '/reports': 'Laporan Bulanan',
  '/settings': 'Profil & Keamanan',
};

export function AppShell({ children, onQuickAdd }: AppShellProps) {
  const { pathname } = useLocation();
  const {
    profile,
    user,
    hideBalance,
    toggleHideBalance,
    lockNow,
    theme,
    setThemePreference,
  } = useFinanceAuth();

  const pageTitle = PAGE_TITLES[pathname] || 'Rakha Finance';
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Pengguna';
  const avatarLetter = displayName.charAt(0).toUpperCase();

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const toggleTheme = () => {
    void setThemePreference(isDark ? 'light' : 'dark');
  };

  return (
    <div className="min-h-dvh bg-[#f0f7ff] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Sticky Compact Mobile Top Bar */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-sky-200/70 dark:border-slate-800 pt-safe no-print">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl text-white flex items-center justify-center shadow-sm font-extrabold text-sm shrink-0"
              style={{ backgroundColor: profile?.avatar_color || '#0284c7' }}
              title={displayName}
            >
              {avatarLetter}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-sky-600 dark:text-sky-400 leading-none truncate">
                {displayName} • Finance
              </p>
              <h1 className="text-sm font-extrabold truncate text-slate-900 dark:text-white mt-0.5">
                {pageTitle}
              </h1>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleHideBalance}
              title={hideBalance ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
              aria-label="Toggle Privasi Saldo"
              className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-slate-800 text-sky-700 dark:text-slate-200 hover:bg-sky-100 dark:hover:bg-slate-700 border border-sky-200/70 dark:border-slate-700 flex items-center justify-center transition-colors"
            >
              {hideBalance ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              title="Ganti Tema"
              aria-label="Ganti Tema"
              className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-slate-800 text-slate-700 dark:text-amber-300 hover:bg-sky-100 dark:hover:bg-slate-700 border border-sky-200/70 dark:border-slate-700 flex items-center justify-center transition-colors"
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              type="button"
              onClick={lockNow}
              title="Kunci Aplikasi (PIN)"
              aria-label="Kunci Aplikasi"
              className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-slate-700 border border-sky-200/70 dark:border-slate-700 flex items-center justify-center transition-colors"
            >
              <Lock size={16} />
            </button>
            <Link
              to="/settings"
              title="Profil & Pengaturan"
              aria-label="Profil & Pengaturan"
              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
                pathname === '/settings'
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-sky-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-sky-100 dark:hover:bg-slate-700 border-sky-200/70 dark:border-slate-700'
              }`}
            >
              <Settings size={16} />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 pt-4 pb-28">{children}</main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Utama"
        className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-sky-200/80 dark:border-slate-800 pb-safe no-print"
      >
        <div className="max-w-lg mx-auto h-16 px-2 grid grid-cols-5 items-center">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
                isActive
                  ? 'text-sky-600 dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-sky-600'
              }`
            }
          >
            <Home size={20} />
            <span>Home</span>
          </NavLink>

          <NavLink
            to="/transactions"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
                isActive
                  ? 'text-sky-600 dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-sky-600'
              }`
            }
          >
            <ListOrdered size={20} />
            <span>Transaksi</span>
          </NavLink>

          <div className="flex items-center justify-center -mt-6">
            <button
              type="button"
              onClick={onQuickAdd}
              aria-label="Catat Transaksi Cepat"
              className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-400 to-sky-600 hover:from-sky-500 hover:to-sky-700 text-white shadow-lg shadow-sky-600/35 ring-4 ring-[#f0f7ff] dark:ring-slate-950 flex items-center justify-center active:scale-95 transition-transform"
            >
              <Plus size={26} strokeWidth={2.5} />
            </button>
          </div>

          <NavLink
            to="/goals"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
                isActive
                  ? 'text-sky-600 dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-sky-600'
              }`
            }
          >
            <Target size={20} />
            <span>Target</span>
          </NavLink>

          <NavLink
            to="/reports"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
                isActive
                  ? 'text-sky-600 dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-sky-600'
              }`
            }
          >
            <BarChart3 size={20} />
            <span>Laporan</span>
          </NavLink>
        </div>
      </nav>
    </div>
  );
}
