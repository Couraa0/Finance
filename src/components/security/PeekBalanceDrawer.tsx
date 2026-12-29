import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Landmark,
  PiggyBank,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { registerOpenModal } from '@/components/common/SwipeDismissModal';
import { formatIDR } from '@/lib/format';
import type { WalletWithBalance } from '@/types/finance';

interface PeekBalanceDrawerProps {
  open: boolean;
  onClose: () => void;
  displayName: string;
  avatarSrc?: string;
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
      return <PiggyBank size={16} />;
    case 'bank':
    case 'salary':
      return <Landmark size={16} />;
    case 'ewallet':
      return <Smartphone size={16} />;
    default:
      return <Wallet size={16} />;
  }
}

export function PeekBalanceDrawer({
  open,
  onClose,
  displayName,
  avatarSrc = '/assets/avatars/minty.jpg',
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

    const unregisterModal = registerOpenModal(() => onCloseRef.current());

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

    return () => {
      window.clearInterval(interval);
      unregisterModal();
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
          className="fixed inset-0 z-[95] bg-slate-950/60 backdrop-blur-md flex flex-col items-center justify-start px-3.5 pt-safe pt-3.5"
        >
          <motion.div
            key="peek-balance-sheet"
            data-testid="peek-balance-sheet"
            initial={{ opacity: 0, y: -56, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -48, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => {
              e.stopPropagation();
              resetAutoClose();
            }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative w-full max-w-md bg-white text-slate-900 rounded-[32px] border border-slate-200/95 ring-1 ring-slate-900/5 shadow-[0_32px_68px_-16px_rgba(15,23,42,0.48)] overflow-hidden p-5 space-y-4"
          >
            {/* Top Auto-Hide Countdown Progress Bar */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1.5 bg-slate-100 overflow-hidden"
            >
              <div
                className="h-full finora-cta-btn transition-all duration-1000 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Clean Mascot Header Row */}
            <div className="flex items-center justify-between gap-3 pt-0.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl overflow-hidden border-2 border-sky-100 bg-slate-50 shadow-sm shrink-0">
                  <img
                    src={avatarSrc}
                    alt={shortName}
                    className="w-full h-full object-cover select-none"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-[15px] font-extrabold text-slate-900 leading-none">
                      Intip Saldo
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-extrabold font-mono text-sky-700">
                      <Clock size={10} />
                      <span>{secondsLeft}d</span>
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-500 truncate mt-1">
                    Brankas {shortName} &bull; Mode intip cepat
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup Intip Saldo"
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* High-Contrast Total Active Balance Hero Card */}
            <div className="finora-blue-card rounded-[26px] p-4 text-white relative overflow-hidden space-y-2.5">
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-white/90">
                  Total Saldo Aktif
                </span>
                <button
                  type="button"
                  onClick={() => setMasked((m) => !m)}
                  aria-label={masked ? 'Tampilkan nominal intip saldo' : 'Samarkan nominal intip saldo'}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/25 hover:bg-black/35 border border-white/25 text-[10.5px] font-extrabold text-white transition-colors cursor-pointer"
                >
                  {masked ? <EyeOff size={11} /> : <Eye size={11} />}
                  <span>{masked ? 'Tampil' : 'Sensor'}</span>
                </button>
              </div>

              <p className="relative z-10 text-[26px] sm:text-[28px] font-extrabold font-mono tabular-nums leading-tight tracking-tight text-white drop-shadow-sm">
                {isLoading ? 'Memuat...' : formatIDR(totalNetBalance, masked)}
              </p>

              <div className="relative z-10 flex items-center justify-between gap-2 pt-0.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/20 border border-white/20 text-[10.5px] font-bold font-mono text-white whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
                  {activeWallets.length} Aktif
                  {excludedWallets.length > 0 ? ` · ${excludedWallets.length} Excl` : ''}
                </span>
                <span className="text-[10.5px] font-semibold text-white/85 truncate">
                  Otomatis tertutup {secondsLeft}d
                </span>
              </div>
            </div>

            {/* Active & Excluded Wallets Breakdown List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-600">
                  Rincian Sumber Dana
                </span>
                {excludedWallets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowExcluded((v) => !v)}
                    className="px-2.5 py-1 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[10.5px] font-extrabold text-sky-700 transition-colors cursor-pointer"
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
                      className="h-14 rounded-2xl finora-skeleton"
                    />
                  ))}
                </div>
              ) : activeWallets.length === 0 && excludedWallets.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 border border-slate-200/90 p-4 text-center text-xs font-semibold text-slate-600">
                  Belum ada sumber dana tercatat di brankas ini.
                </div>
              ) : (
                <div className="max-h-[34dvh] overflow-y-auto no-scrollbar space-y-2 pr-0.5">
                  {activeWallets.map((w) => (
                    <div
                      key={w.id}
                      className="rounded-2xl bg-slate-50 border border-slate-200/90 px-3.5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 shadow-sm"
                          style={{ backgroundColor: w.color || '#0284c7' }}
                        >
                          <PeekWalletIcon type={w.wallet_type} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {w.name}
                          </p>
                          <p className="text-[10.5px] font-semibold text-slate-500">
                            {WALLET_TYPE_LABEL[w.wallet_type] || w.wallet_type}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs font-extrabold font-mono tabular-nums text-slate-900 shrink-0">
                        {formatIDR(w.current_balance, masked)}
                      </p>
                    </div>
                  ))}

                  {showExcluded &&
                    excludedWallets.map((w) => (
                      <div
                        key={w.id}
                        className="rounded-2xl px-3.5 py-3 bg-amber-50/90 border border-amber-200 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 shadow-sm"
                            style={{ backgroundColor: w.color || '#d97706' }}
                          >
                            <PeekWalletIcon type={w.wallet_type} />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-extrabold text-slate-900 truncate">
                                {w.name}
                              </p>
                              <span className="px-1.5 py-0.5 rounded-full bg-amber-100 border border-amber-300/80 text-amber-900 text-[9px] font-extrabold">
                                Excl
                              </span>
                            </div>
                            <p className="text-[10.5px] font-semibold text-amber-800">
                              Dikecualikan dari Total
                            </p>
                          </div>
                        </div>
                        <p className="text-xs font-extrabold font-mono tabular-nums text-slate-800 shrink-0">
                          {formatIDR(w.current_balance, masked)}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Clean Solid Bottom Dismiss Button */}
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 transition-colors cursor-pointer flex items-center justify-center gap-1.5 text-[11px] font-extrabold"
            >
              <ChevronUp size={14} />
              <span>Geser ke atas atau ketuk untuk tutup</span>
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
