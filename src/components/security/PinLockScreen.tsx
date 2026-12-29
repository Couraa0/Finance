import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type TouchEvent,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ChevronDown,
  Delete,
  Eye,
  Sparkles,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppFooter } from '@/components/common/AppFooter';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { PeekBalanceDrawer } from '@/components/security/PeekBalanceDrawer';
import { resolveProfileAvatar } from '@/lib/avatars';
import { formatPinCooldown, getPinCooldownSeconds } from '@/lib/crypto';
import { computeWalletBalances, getTransactions, getWallets } from '@/lib/finance-db';

interface PinLockScreenProps {
  mode: 'setup' | 'unlock';
}

const SWIPE_PEEK_THRESHOLD = 54;

export function PinLockScreen({ mode }: PinLockScreenProps) {
  const {
    setupPin,
    unlockWithPin,
    cooldownRemainingSec,
    failedAttempts,
    switchUser,
    user,
    profile,
  } = useFinanceAuth();

  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [firstPin, setFirstPin] = useState('');
  const [digits, setDigits] = useState('');
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Intip Saldo (Swipe-down Quick Peek like Livin' by Mandiri)
  const [peekOpen, setPeekOpen] = useState(false);
  const [pullOffset, setPullOffset] = useState(0);
  const swipeRef = useRef<{
    x: number;
    y: number;
    time: number;
    active: boolean;
    vibrated: boolean;
  } | null>(null);

  const isCoolingDown = cooldownRemainingSec > 0;
  const canPeek = mode === 'unlock' && !isCoolingDown && Boolean(user?.id);

  const peekQuery = useQuery({
    queryKey: ['rakha-peek-balance', user?.id],
    enabled: mode === 'unlock' && Boolean(user?.id),
    staleTime: 30_000,
    queryFn: async () => {
      if (!user?.id) return [];
      const [wallets, transactions] = await Promise.all([
        getWallets(user.id),
        getTransactions(user.id),
      ]);
      return computeWalletBalances(wallets, transactions);
    },
  });

  const peekWallets = peekQuery.data ?? [];
  const activePeekWallets = useMemo(
    () => peekWallets.filter((w) => !w.is_archived),
    [peekWallets]
  );
  const excludedPeekWallets = useMemo(
    () => peekWallets.filter((w) => Boolean(w.is_archived)),
    [peekWallets]
  );
  const totalPeekBalance = useMemo(
    () => activePeekWallets.reduce((sum, w) => sum + w.current_balance, 0),
    [activePeekWallets]
  );

  const triggerShake = (msg: string) => {
    setErrorText(msg);
    setShake(true);
    setTimeout(() => {
      setShake(false);
      setDigits('');
    }, 420);
  };

  useEffect(() => {
    if (isCoolingDown) {
      setErrorText(null);
      setPeekOpen(false);
    }
  }, [isCoolingDown]);

  useEffect(() => {
    if (digits.length !== 6 || busy) return;

    const processPin = async () => {
      if (mode === 'setup') {
        if (step === 'enter') {
          setFirstPin(digits);
          setDigits('');
          setErrorText(null);
          setStep('confirm');
          return;
        }
        if (digits !== firstPin) {
          triggerShake('Konfirmasi PIN tidak cocok. Ulangi lagi.');
          setStep('enter');
          setFirstPin('');
          return;
        }
        setBusy(true);
        try {
          await setupPin(digits);
          toast.success('PIN dibuat! Mulai sekarang cukup masuk pakai PIN.');
        } catch (err) {
          triggerShake((err as Error).message || 'Gagal menyimpan PIN.');
        } finally {
          setBusy(false);
        }
        return;
      }

      if (cooldownRemainingSec > 0) return;
      setBusy(true);
      try {
        const ok = await unlockWithPin(digits);
        if (!ok) {
          triggerShake('PIN salah. Periksa kembali 6 digit PIN Anda.');
        }
      } finally {
        setBusy(false);
      }
    };

    void processPin();
  }, [digits, mode, step, firstPin, busy, setupPin, unlockWithPin, cooldownRemainingSec]);

  const appendDigit = useCallback(
    (d: string) => {
      if (peekOpen || busy || cooldownRemainingSec > 0 || digits.length >= 6) return;
      setErrorText(null);
      setDigits((prev) => prev + d);
    },
    [peekOpen, busy, cooldownRemainingSec, digits.length]
  );

  const backspace = useCallback(() => {
    if (peekOpen || busy || digits.length === 0) return;
    setDigits((prev) => prev.slice(0, -1));
  }, [peekOpen, busy, digits.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (peekOpen) return;
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendDigit, backspace, peekOpen]);

  // Swipe-Down Gesture Handlers for Intip Saldo
  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (!canPeek || peekOpen || e.touches.length !== 1) {
      swipeRef.current = null;
      return;
    }
    const t = e.touches[0];
    if (!t) return;
    swipeRef.current = {
      x: t.clientX,
      y: t.clientY,
      time: Date.now(),
      active: false,
      vibrated: false,
    };
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const state = swipeRef.current;
    if (!state || !canPeek || peekOpen) return;
    const t = e.touches[0];
    if (!t) return;

    const dy = t.clientY - state.y;
    const dx = t.clientX - state.x;

    if (!state.active) {
      if (dy < -8 || (Math.abs(dx) > 10 && Math.abs(dx) >= dy)) {
        swipeRef.current = null;
        setPullOffset(0);
        return;
      }
      if (dy < 10) return;
      state.active = true;
    }

    const damped = Math.max(0, Math.min(72, (dy - 8) * 0.65));
    setPullOffset(damped);

    if (dy >= SWIPE_PEEK_THRESHOLD && !state.vibrated) {
      state.vibrated = true;
      try {
        navigator.vibrate?.(10);
      } catch {
        // ignore unsupported vibrate API
      }
    } else if (dy < SWIPE_PEEK_THRESHOLD - 8 && state.vibrated) {
      state.vibrated = false;
    }
  };

  const finishSwipe = (endY?: number) => {
    const state = swipeRef.current;
    swipeRef.current = null;
    setPullOffset(0);
    if (!state || !state.active || !canPeek || peekOpen) return;

    const dy = typeof endY === 'number' ? endY - state.y : 0;
    const elapsed = Math.max(1, Date.now() - state.time);
    const velocity = dy / elapsed;

    if (dy >= SWIPE_PEEK_THRESHOLD || (dy >= 32 && velocity >= 0.35)) {
      setPeekOpen(true);
    }
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.changedTouches[0];
    finishSwipe(t?.clientY);
  };

  const handleTouchCancel = () => {
    swipeRef.current = null;
    setPullOffset(0);
  };

  // Optional Desktop Mouse Drag-Down Support
  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (!canPeek || peekOpen || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button')) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const startTime = Date.now();
    let active = false;

    const onMove = (ev: globalThis.MouseEvent) => {
      const dy = ev.clientY - startY;
      const dx = ev.clientX - startX;
      if (!active) {
        if (dy < -8 || (Math.abs(dx) > 10 && Math.abs(dx) >= dy)) {
          cleanup();
          return;
        }
        if (dy < 10) return;
        active = true;
      }
      setPullOffset(Math.max(0, Math.min(72, (dy - 8) * 0.65)));
    };

    const onUp = (ev: globalThis.MouseEvent) => {
      const dy = ev.clientY - startY;
      const elapsed = Math.max(1, Date.now() - startTime);
      const velocity = dy / elapsed;
      cleanup();
      if (active && (dy >= SWIPE_PEEK_THRESHOLD || (dy >= 32 && velocity >= 0.35))) {
        setPeekOpen(true);
      }
    };

    const cleanup = () => {
      setPullOffset(0);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Pengguna';
  const avatar = resolveProfileAvatar(profile?.avatar_color);

  const title =
    mode === 'setup'
      ? step === 'enter'
        ? `Atur PIN untuk ${displayName}`
        : 'Konfirmasi PIN Baru'
      : `Halo, ${displayName}!`;

  const subtitle =
    mode === 'setup'
      ? step === 'enter'
        ? 'Buat 6 digit PIN sekali saja — seterusnya buka app langsung pakai PIN ini.'
        : 'Masukkan ulang 6 digit PIN yang sama untuk konfirmasi.'
      : 'Masukkan 6 digit PIN untuk membuka dompet Anda.';

  const pullReady = pullOffset >= (SWIPE_PEEK_THRESHOLD - 8) * 0.65;

  return (
    <div
      data-testid="pin-lock-root"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      onMouseDown={handleMouseDown}
      className="min-h-dvh w-full finora-auth-canvas relative overflow-hidden flex flex-col justify-between px-5 pt-safe pb-safe select-none"
    >
      {/* Ambient Vault Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-sky-300/25 blur-3xl"
      />

      {/* Top Bar + Swipe-Down Intip Saldo Indicator (z-30 ensures capsule stays above avatar image) */}
      <div
        data-testid="pin-top-bar"
        className="relative z-30 w-full max-w-md mx-auto pt-2 space-y-2.5"
      >
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/90 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-display text-xs font-bold text-slate-900 leading-none">
              RF-V1 Vault
            </span>
          </div>
          <button
            type="button"
            onClick={() => void switchUser()}
            className="finora-card inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700 hover:text-sky-700 hover:border-sky-300 px-3.5 py-1.5 rounded-full transition-all cursor-pointer"
          >
            <Users size={13} /> Ganti User
          </button>
        </div>

        {/* Livin'-style Swipe-Down Intip Saldo Pull Capsule */}
        {canPeek && (
          <div className="flex justify-center">
            <button
              type="button"
              data-testid="peek-pull-capsule"
              onClick={() => setPeekOpen(true)}
              style={{
                transform:
                  pullOffset > 0
                    ? `translate3d(0, ${Math.round(pullOffset * 0.26)}px, 0) scale(${(
                        1 +
                        pullOffset * 0.001
                      ).toFixed(3)})`
                    : undefined,
              }}
              className={`relative z-30 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-[11px] font-extrabold transition-colors cursor-pointer ${
                pullReady
                  ? 'finora-cta-btn text-white border-transparent shadow-lg'
                  : 'bg-white hover:bg-sky-50 border-sky-200 text-sky-800 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.14)]'
              }`}
            >
              <Eye size={12} className={pullReady ? 'text-amber-200' : 'text-sky-600'} />
              <span>
                {pullReady
                  ? 'Lepas untuk Intip Saldo'
                  : pullOffset > 4
                    ? 'Tarik ke bawah untuk Intip Saldo...'
                    : 'Geser ke bawah untuk Intip Saldo'}
              </span>
              <ChevronDown
                size={13}
                className={`transition-transform ${
                  pullReady ? 'translate-y-0.5 text-white' : 'animate-bounce text-sky-600'
                }`}
              />
            </button>
          </div>
        )}
      </div>

      {/* Main Profile & PIN Indicators (Outer plain wrapper so Framer Motion never clobbers pullOffset transform) */}
      <div
        data-testid="pin-profile-stage"
        style={{
          transform:
            pullOffset > 0 ? `translate3d(0, ${Math.round(pullOffset * 0.48)}px, 0)` : undefined,
        }}
        className="relative z-10 w-full max-w-md mx-auto flex-1 flex flex-col justify-center pt-3 pb-1"
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full flex flex-col items-center justify-center text-center"
        >
          {mode === 'setup' ? (
            <div className="relative mb-3 flex flex-col items-center">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[32px] overflow-hidden bg-white border-4 border-white shadow-[0_18px_40px_-12px_rgba(16,185,129,0.22)]">
                <img
                  src="/assets/avatars/minty.jpg"
                  alt="Setup PIN Mascot"
                  className="w-full h-full object-cover select-none"
                />
              </div>
              <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-sky-200/80 shadow-sm text-[10.5px] font-extrabold text-sky-700">
                <span>Langkah {step === 'enter' ? '1/2' : '2/2'}</span>
                <span className="text-slate-300">&bull;</span>
                <span>{step === 'enter' ? 'Buat PIN' : 'Konfirmasi'}</span>
              </div>
            </div>
          ) : (
            <div className="relative mb-2.5">
              <div className="w-[88px] h-[88px] sm:w-24 sm:h-24 rounded-[28px] overflow-hidden border-4 border-white shadow-[0_18px_40px_-12px_rgba(40,117,251,0.22)] bg-white">
                <img
                  src={avatar.src}
                  alt={displayName}
                  className="w-full h-full object-cover select-none"
                />
              </div>
            </div>
          )}

        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {title}
        </h1>
        {user?.email && (
          <span className="mt-1 inline-flex items-center px-3 py-0.5 rounded-full bg-white/85 border border-slate-200/80 text-[11px] font-bold text-sky-700 max-w-[290px] truncate shadow-sm">
            {user.email}
          </span>
        )}
        <p className="text-xs text-slate-500 mt-1.5 max-w-[290px] leading-relaxed">
          {subtitle}
        </p>

        {mode === 'unlock' && (
          <span className="mt-2 inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-sky-50/90 border border-sky-200/80 text-[10px] font-extrabold text-sky-700">
            <Sparkles size={11} /> Akses Cepat Brankas
          </span>
        )}

        {/* 6 PIN Dots inside Frosted Glass Pill */}
        <div
          className={`mt-4 mb-3 px-6 py-3.5 rounded-full bg-white/90 backdrop-blur-md border border-slate-200/90 shadow-sm flex items-center gap-4 ${
            shake ? 'animate-pin-shake border-rose-300 bg-rose-50/50' : ''
          }`}
        >
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const filled = i < digits.length;
            return (
              <motion.span
                key={i}
                animate={{ scale: filled ? 1.22 : 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-150 ${
                  filled
                    ? 'bg-sky-600 border-sky-600 ring-4 ring-sky-500/20 shadow-[0_0_12px_rgb(var(--rf-600)/0.5)]'
                    : 'bg-slate-100 border-slate-300'
                }`}
              />
            );
          })}
        </div>

        <div className="min-h-[34px] flex items-center justify-center px-2">
          {cooldownRemainingSec > 0 ? (
            <div className="px-4 py-2 rounded-2xl bg-rose-50/95 border border-rose-200 shadow-sm text-xs font-bold flex items-center gap-2 text-rose-600">
              <AlertTriangle size={15} className="shrink-0" />
              <span>
                Gagal {Math.max(1, failedAttempts)}x — tunggu{' '}
                {formatPinCooldown(cooldownRemainingSec)} untuk coba lagi.
              </span>
            </div>
          ) : errorText ? (
            <p className="px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200/80 text-xs font-bold text-rose-600">
              {errorText}
              {mode === 'unlock' && failedAttempts > 0
                ? ` (Salah ${failedAttempts}x)`
                : ''}
            </p>
          ) : failedAttempts > 0 && mode === 'unlock' ? (
            <p className="px-3.5 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-[11.5px] font-bold text-amber-700">
              {getPinCooldownSeconds(failedAttempts + 1) > 0
                ? `Percobaan salah: ${failedAttempts}x — salah lagi tunggu ${formatPinCooldown(
                    getPinCooldownSeconds(failedAttempts + 1)
                  )}`
                : `Percobaan salah: ${failedAttempts}x`}
            </p>
          ) : null}
        </div>
        </motion.div>
      </div>

      {/* Bottom Full-Width Tactile Vault Keypad + Copyright Footer */}
      <div
        style={{
          transform:
            pullOffset > 0 ? `translate3d(0, ${Math.round(pullOffset * 0.2)}px, 0)` : undefined,
        }}
        className="relative z-10 w-full max-w-md mx-auto space-y-3.5 pb-2.5"
      >
        <div className="grid grid-cols-3 gap-2.5 w-full">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <motion.button
              key={num}
              whileTap={{ scale: 0.94 }}
              type="button"
              disabled={busy || cooldownRemainingSec > 0}
              onClick={() => appendDigit(num)}
              className="finora-keypad-btn h-[64px] rounded-full disabled:opacity-40 font-mono text-[25px] font-bold text-slate-900 transition-all flex items-center justify-center cursor-pointer select-none"
            >
              {num}
            </motion.button>
          ))}
          <div className="flex items-center justify-center">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-300 select-none">
              PIN
            </span>
          </div>
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            disabled={busy || cooldownRemainingSec > 0}
            onClick={() => appendDigit('0')}
            className="finora-keypad-btn h-[64px] rounded-full disabled:opacity-40 font-mono text-[25px] font-bold text-slate-900 transition-all flex items-center justify-center cursor-pointer select-none"
          >
            0
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            disabled={busy || digits.length === 0}
            onClick={backspace}
            aria-label="Hapus digit"
            className="h-[64px] rounded-full bg-white/85 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 active:bg-rose-100 disabled:opacity-30 border border-slate-200/80 shadow-sm text-slate-600 transition-all flex items-center justify-center cursor-pointer"
          >
            <Delete size={23} />
          </motion.button>
        </div>

        <AppFooter className="pt-0.5" />
      </div>

      {/* Livin'-style Intip Saldo Pull-Down Drawer */}
      <PeekBalanceDrawer
        open={peekOpen}
        onClose={() => setPeekOpen(false)}
        displayName={displayName}
        avatarSrc={avatar.src}
        activeWallets={activePeekWallets}
        excludedWallets={excludedPeekWallets}
        totalNetBalance={totalPeekBalance}
        isLoading={peekQuery.isLoading}
      />
    </div>
  );
}
