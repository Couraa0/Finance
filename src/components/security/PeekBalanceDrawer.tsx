import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronUp,
  Eye,
  EyeOff,
  Landmark,
  PiggyBank,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { BrandMark } from '@/components/common/BrandMark';
import { formatIDR } from '@/lib/format';
import type { WalletWithBalance } from '@/types/finance';

interface PeekBalanceDrawerProps {
  open: boolean;
  onClose: () => void;
  displayName: string;
  activeWallets: WalletWithBalance[];
  excludedWallets: WalletWithBalance[];
  totalNetBalance: number;
  isLoading: boolean;
}

const AUTO_CLOSE_SECONDS = 12;

const WALLET_TYPE_LABEL: Record<string, string> = {
  salary: 'Gaji',
  savings: 'Tabungan',
  bank: 'Bank',
  ewallet: 'E-Wallet',
  cash: 'Tunai',
};

function PeekWalletIcon({ type }: { type: string }) {
  switch (type) {
    case 'savings':
      return <PiggyBank size={15} />;
    case 'bank':
    case 'salary':
      return <Landmark size={15} />;
    case 'ewallet':
      return <Smartphone size={15} />;
    default:
      return <Wallet size={15} />;
  }
}

export function PeekBalanceDrawer({
  open,
  onClose,
  displayName,
  activeWallets,
  excludedWallets,
  totalNetBalance,
  isLoading,
}: PeekBalanceDrawerProps) {
  const [masked, setMasked] = useState(false);
  const [showExcluded, setShowExcluded] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(AUTO_CLOSE_SECONDS);
  const swipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const resetAutoClose = useCallback(() => {
    setSecondsLeft(AUTO_CLOSE_SECONDS);
  }, []);

  useEffect(() => {
    if (!open) return;
    setMasked(false);
    setShowExcluded(false);
    setSecondsLeft(AUTO_CLOSE_SECONDS);

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          onCloseRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (typeof document === 'undefined') return null;

  const shortName = displayName.split(' ')[0] || 'Pengguna';

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    swipeStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dy = t.clientY - start.y;
    const dx = t.clientX - start.x;
    const elapsed = Math.max(1, Date.now() - start.time);
    const velocity = Math.abs(dy) / elapsed;

    // Geser ke atas pada kartu Intip Saldo untuk menutup kembali
    if (dy < 0 && Math.abs(dy) > Math.abs(dx) && (dy <= -40 || (dy <= -24 && velocity >= 0.35))) {
      onClose();
    }
  };

  const progressPct = Math.max(0, Math.min(100, (secondsLeft / AUTO_CLOSE_SECONDS) * 100));

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="peek-balance-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Intip Saldo"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[95] bg-slate-950/55 backdrop-blur-md flex flex-col items-center justify-start px-3.5 pt-safe pt-3"
        >
          <motion.div
            key="peek-balance-sheet"
            initial={{ opacity: 0, y: -64, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -56, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => {
              e.stopPropagation();
              resetAutoClose();
            }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative w-full max-w-md bg-white/96 backdrop-blur-2xl rounded-[30px] border border-white/90 ring-1 ring-slate-900/5 shadow-[0_30px_64px_-16px_rgba(15,23,42,0.42)] overflow-hidden p-4 space-y-3.5"
          >
            {/* Top Privacy Auto-Hide Countdown Progress Hairline */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-slate-100 overflow-hidden"
            >
              <div
                className="h-full finora-cta-btn transition-all duration-1000 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Header Row */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandMark size={30} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display text-sm font-bold text-slate-900 leading-none">
                      Intip Saldo
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 text-[9px] font-extrabold uppercase tracking-wider text-sky-700">
                      Quick Peek
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    Brankas {shortName} &bull; Otomatis tertutup {secondsLeft}d
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup Intip Saldo"
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-600 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Sovereign Total Active Balance Hero Card */}
            <div className="finora-blue-card rounded-[24px] p-4 text-white relative overflow-hidden space-y-2">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-55 mix-blend-overlay"
                style={{
                  backgroundImage: "url('/assets/batik-card-pattern.svg')",
                  backgroundSize: '128px 128px',
                }}
              />
              <img
                src="/assets/batik-mega-mendung.svg"
                alt=""
                aria-hidden="true"
                className="pointer-events-none select-none absolute -bottom-2 right-0 w-40 h-auto opacity-75"
              />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/80">
                  Total Saldo Aktif
                </span>
                <button
                  type="button"
                  onClick={() => setMasked((m) => !m)}
                  aria-label={masked ? 'Tampilkan nominal intip saldo' : 'Samarkan nominal intip saldo'}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-[10px] font-extrabold text-white backdrop-blur-sm transition-colors cursor-pointer"
                >
                  {masked ? <EyeOff size={11} /> : <Eye size={11} />}
                  <span>{masked ? 'Tampil' : 'Sensor'}</span>
                </button>
              </div>

              <div className="relative z-10 flex items-end justify-between gap-2 pt-0.5">
                <p className="text-[26px] font-bold font-mono tabular-nums leading-none tracking-tight">
                  {isLoading ? 'Memuat...' : formatIDR(totalNetBalance, masked)}
                </p>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/20 border border-white/15 text-[10px] font-bold font-mono text-white/90 whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
                  {activeWallets.length} Aktif
                  {excludedWallets.length > 0 ? ` · ${excludedWallets.length} Excl` : ''}
                </span>
              </div>
            </div>

            {/* Active Wallets Breakdown List (Livin'-style Account Peek) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-400">
                  Rincian Sumber Dana
                </span>
                {excludedWallets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowExcluded((v) => !v)}
                    className="text-[10.5px] font-extrabold text-sky-700 hover:underline cursor-pointer"
                  >
                    {showExcluded
                      ? 'Sembunyikan Exclude'
                      : `Lihat ${excludedWallets.length} Exclude`}
                  </button>
                )}
              </div>

              {isLoading ? (
                <div className="space-y-2">
                  {[0, 1].map((i) => (
                    <div
                      key={i}
                      className="h-12 rounded-2xl finora-skeleton"
                    />
                  ))}
                </div>
              ) : activeWallets.length === 0 && excludedWallets.length === 0 ? (
                <div className="finora-soft-box rounded-2xl p-3.5 text-center text-xs text-slate-500">
                  Belum ada sumber dana tercatat di brankas ini.
                </div>
              ) : (
                <div className="max-h-[36dvh] overflow-y-auto no-scrollbar space-y-1.5 pr-0.5">
                  {activeWallets.map((w) => (
                    <div
                      key={w.id}
                      className="finora-soft-box rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-8 h-8 rounded-full ring-2 ring-white text-white flex items-center justify-center shrink-0 shadow-sm"
                          style={{ backgroundColor: w.color || '#0284c7' }}
                        >
                          <PeekWalletIcon type={w.wallet_type} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {w.name}
                          </p>
                          <p className="text-[10px] font-bold text-slate-400">
                            {WALLET_TYPE_LABEL[w.wallet_type] || w.wallet_type}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs font-bold font-mono tabular-nums text-slate-900 shrink-0">
                        {formatIDR(w.current_balance, masked)}
                      </p>
                    </div>
                  ))}

                  {showExcluded &&
                    excludedWallets.map((w) => (
                      <div
                        key={w.id}
                        className="rounded-2xl px-3 py-2.5 bg-amber-50/50 border border-dashed border-amber-300/80 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-8 h-8 rounded-full ring-2 ring-white text-white/90 flex items-center justify-center shrink-0 shadow-sm opacity-80"
                            style={{ backgroundColor: w.color || '#d97706' }}
                          >
                            <PeekWalletIcon type={w.wallet_type} />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-extrabold text-slate-800 truncate">
                                {w.name}
                              </p>
                              <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-extrabold">
                                Excl
                              </span>
                            </div>
                            <p className="text-[10px] font-bold text-slate-400">
                              Dikecualikan dari Total
                            </p>
                          </div>
                        </div>
                        <p className="text-xs font-bold font-mono tabular-nums text-slate-700 shrink-0">
                          {formatIDR(w.current_balance, masked)}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Bottom Swipe-Up Dismiss Indicator */}
            <button
              type="button"
              onClick={onClose}
              className="w-full pt-1 flex flex-col items-center gap-1 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider">
                <ChevronUp size={12} /> Geser atas untuk tutup
              </span>
              <span className="w-10 h-1 rounded-full bg-slate-200" />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
