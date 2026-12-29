import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  ChevronRight,
  Palette,
  Pencil,
  PiggyBank,
  Repeat,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { calculateFinancialHealth } from '@/lib/financial-health';
import { resolveProfileAvatar } from '@/lib/avatars';
import { formatQuickAmountLabel, readQuickAmounts } from '@/lib/quick-amounts';
import { APP_THEMES } from '@/lib/themes';
import { formatCompactIDR } from '@/lib/format';

export function SettingsPage() {
  const {
    user,
    profile,
    monthlyBudgetLimit,
    autoLockMinutes,
    theme,
    switchUser,
  } = useFinanceAuth();
  const {
    categories,
    walletsWithBalance,
    transactions,
    goals,
    recurringRules,
  } = useFinanceData();

  const [showBreakdown, setShowBreakdown] = useState(false);

  const activeAvatar = resolveProfileAvatar(profile?.avatar_color);
  const activeTheme = APP_THEMES.find((t) => t.id === theme) || APP_THEMES[0];
  const quickAmountsPreview = useMemo(
    () => readQuickAmounts(user?.id).slice(0, 4).map(formatQuickAmountLabel).join(', '),
    [user?.id]
  );
  const excludedWalletsCount = useMemo(
    () => walletsWithBalance.filter((w) => w.is_archived).length,
    [walletsWithBalance]
  );

  const categoryBudgetSum = useMemo(
    () =>
      categories
        .filter((c) => c.type === 'expense')
        .reduce((s, c) => s + (Number(c.monthly_budget) || 0), 0),
    [categories]
  );

  const effectiveBudget =
    monthlyBudgetLimit > 0 ? monthlyBudgetLimit : categoryBudgetSum;

  const health = useMemo(
    () =>
      calculateFinancialHealth({
        transactions,
        categories,
        wallets: walletsWithBalance,
        goals,
        monthlyBudgetLimit,
      }),
    [transactions, categories, walletsWithBalance, goals, monthlyBudgetLimit]
  );

  const radius = 23;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (health.score / 100) * circumference;

  const pillarBarClass = (status: 'good' | 'warn' | 'bad' | 'empty') => {
    if (status === 'good') return 'bg-emerald-500';
    if (status === 'warn') return 'bg-amber-500';
    if (status === 'bad') return 'bg-rose-500';
    return 'bg-slate-300';
  };

  return (
    <div className="space-y-4">
      {/* Modern Mascot Profile Card */}
      <section className="finora-card rounded-[30px] p-4 flex items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5 min-w-0">
          <Link
            to="/settings/profile"
            className="w-16 h-16 rounded-[22px] overflow-hidden border-2 border-sky-100 shadow-md bg-white shrink-0 hover:scale-105 transition-transform"
          >
            <img
              src={activeAvatar.src}
              alt={activeAvatar.label}
              className="w-full h-full object-cover"
            />
          </Link>
          <div className="min-w-0 space-y-0.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50 text-[10px] font-extrabold text-sky-700">
              <Sparkles size={10} /> RF-V1 &bull; {activeAvatar.label}
            </span>
            <h2 className="text-base font-bold text-slate-900 truncate">
              {profile?.full_name || user?.email?.split('@')[0] || 'Pengguna'}
            </h2>
            <p className="text-xs text-slate-400 truncate">{user?.email}</p>
          </div>
        </div>

        <Link
          to="/settings/profile"
          aria-label="Edit Profil"
          className="w-9 h-9 rounded-full bg-slate-100 hover:bg-sky-50 hover:text-sky-700 flex items-center justify-center text-slate-600 shrink-0 transition-colors"
        >
          <Pencil size={14} />
        </Link>
      </section>

      {/* Real-Time Financial Health Card */}
      <section className="finora-card rounded-[26px] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowBreakdown((v) => !v)}
          className="w-full finora-blue-card p-4 text-white flex items-center justify-between gap-3 text-left relative overflow-hidden cursor-pointer"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-55 mix-blend-overlay"
            style={{
              backgroundImage: "url('/assets/batik-card-pattern.svg')",
              backgroundSize: '130px 130px',
            }}
          />
          <div className="relative z-10 min-w-0 space-y-0.5">
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-white/80">
              Your Financial Health
            </p>
            <p className="text-lg font-extrabold leading-tight truncate">
              {health.label}
            </p>
            <p className="text-[11px] text-white/85 flex items-center gap-1 pt-0.5 font-semibold">
              <span>{showBreakdown ? 'Sembunyikan rincian' : 'Lihat rincian real-time'}</span>
              <ChevronDown
                size={13}
                className={`transition-transform duration-200 ${showBreakdown ? 'rotate-180' : ''}`}
              />
            </p>
          </div>

          {/* Animated SVG Progress Ring */}
          <div className="relative z-10 w-16 h-16 shrink-0 flex items-center justify-center">
            <svg className="w-16 h-16 -rotate-90" viewBox="0 0 56 56">
              <circle
                cx="28"
                cy="28"
                r={radius}
                fill="rgba(255,255,255,0.12)"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="4.5"
              />
              <motion.circle
                cx="28"
                cy="28"
                r={radius}
                fill="none"
                stroke="#ffffff"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: dashOffset }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
              />
            </svg>
            <span className="absolute text-sm font-extrabold font-mono tabular-nums text-white">
              {health.score}%
            </span>
          </div>
        </button>

        <AnimatePresence initial={false}>
          {showBreakdown && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <div className="p-4 space-y-3 bg-white">
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {health.summary}
                </p>
                <div className="space-y-2.5">
                  {health.pillars.map((p) => {
                    const pct = Math.round((p.score / p.maxScore) * 100);
                    return (
                      <div key={p.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800">{p.label}</span>
                          <span className="font-mono tabular-nums font-extrabold text-slate-700">
                            {p.score}/{p.maxScore}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${pillarBarClass(p.status)}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-[10.5px] text-slate-400">{p.detail}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Group 1: Akun & Personalisasi */}
      <section className="space-y-1.5">
        <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 px-1">
          Akun &amp; Personalisasi
        </p>
        <div className="finora-card rounded-[22px] divide-y divide-slate-100 overflow-hidden">
          <Link
            to="/settings/profile"
            className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-50 to-sky-100/80 border border-sky-200/70 text-sky-700 flex items-center justify-center shrink-0">
                <UserCircle2 size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">Profil &amp; Avatar</p>
                <p className="text-[11px] text-slate-400 truncate">
                  {profile?.full_name || 'Atur nama'} • Avatar {activeAvatar.label}
                </p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-300 shrink-0" />
          </Link>

          <Link
            to="/settings/appearance"
            className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-50 to-sky-100/80 border border-sky-200/70 text-sky-700 flex items-center justify-center shrink-0">
                <Palette size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">Tema Warna</p>
                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block border border-black/10"
                    style={{ backgroundColor: activeTheme.swatch }}
                  />
                  <span>{activeTheme.label}</span>
                </p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-300 shrink-0" />
          </Link>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('rf:open-onboarding'))}
            className="w-full flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-50 to-amber-100/80 border border-amber-200/70 text-amber-600 flex items-center justify-center shrink-0">
                <Sparkles size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  Intro Onboarding RF-V1
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  Lihat kembali panduan sambutan maskot 3D
                </p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-300 shrink-0" />
          </button>
        </div>
      </section>

      {/* Group 2: Keuangan & Anggaran */}
      <section className="space-y-1.5">
        <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 px-1">
          Keuangan &amp; Anggaran
        </p>
        <div className="finora-card rounded-[22px] divide-y divide-slate-100 overflow-hidden">
          <Link
            to="/settings/wallets"
            className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-50 to-sky-100/80 border border-sky-200/70 text-sky-700 flex items-center justify-center shrink-0">
                <Wallet size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  Sumber Dana
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {walletsWithBalance.length} sumber dana
                  {excludedWalletsCount > 0 ? ` • ${excludedWalletsCount} exclude` : ''}
                </p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-300 shrink-0" />
          </Link>

          <Link
            to="/settings/budget"
            className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-50 to-sky-100/80 border border-sky-200/70 text-sky-700 flex items-center justify-center shrink-0">
                <PiggyBank size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  Budget &amp; Kategori
                </p>
                <p className="text-[11px] text-slate-400 truncate font-mono tabular-nums">
                  {effectiveBudget > 0 ? formatCompactIDR(effectiveBudget) : 'Belum diatur'} •{' '}
                  {categories.length} kategori
                </p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-300 shrink-0" />
          </Link>

          <Link
            to="/settings/recurring"
            className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-50 to-sky-100/80 border border-sky-200/70 text-sky-700 flex items-center justify-center shrink-0">
                <Repeat size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  Transaksi Rutin
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {recurringRules.length > 0
                    ? `${recurringRules.length} jadwal aktif`
                    : 'Gaji, WiFi & tagihan berkala'}
                </p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-300 shrink-0" />
          </Link>

          <Link
            to="/settings/shortcuts"
            className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-50 to-sky-100/80 border border-sky-200/70 text-sky-700 flex items-center justify-center shrink-0">
                <Zap size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  Shortcut Nominal
                </p>
                <p className="text-[11px] text-slate-400 truncate font-mono tabular-nums">
                  {quickAmountsPreview}
                </p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-300 shrink-0" />
          </Link>
        </div>
      </section>

      {/* Group 3: Keamanan */}
      <section className="space-y-1.5">
        <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 px-1">
          Keamanan
        </p>
        <div className="finora-card rounded-[22px] overflow-hidden">
          <Link
            to="/settings/security"
            className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-50 to-sky-100/80 border border-sky-200/70 text-sky-700 flex items-center justify-center shrink-0">
                <ShieldCheck size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  PIN &amp; Auto-Lock
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {autoLockMinutes > 0
                    ? `Ubah PIN • Auto-lock ${autoLockMinutes} menit`
                    : 'Ubah PIN • Auto-lock nonaktif'}
                </p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-300 shrink-0" />
          </Link>
        </div>
      </section>

      {/* Switch User / Log Out */}
      <button
        type="button"
        onClick={() => void switchUser()}
        className="w-full h-11 rounded-2xl bg-rose-50 hover:bg-rose-100/80 text-rose-600 border border-rose-200/90 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
      >
        <Users size={15} /> Ganti User / Log Out
      </button>
    </div>
  );
}
