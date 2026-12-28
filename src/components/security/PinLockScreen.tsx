import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Delete,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { resolveProfileAvatar } from '@/lib/avatars';
import { formatPinCooldown, getPinCooldownSeconds } from '@/lib/crypto';

interface PinLockScreenProps {
  mode: 'setup' | 'unlock';
}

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

  const triggerShake = (msg: string) => {
    setErrorText(msg);
    setShake(true);
    setTimeout(() => {
      setShake(false);
      setDigits('');
    }, 420);
  };

  const isCoolingDown = cooldownRemainingSec > 0;

  useEffect(() => {
    if (isCoolingDown) {
      setErrorText(null);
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
      if (busy || cooldownRemainingSec > 0 || digits.length >= 6) return;
      setErrorText(null);
      setDigits((prev) => prev + d);
    },
    [busy, cooldownRemainingSec, digits.length]
  );

  const backspace = useCallback(() => {
    if (busy || digits.length === 0) return;
    setDigits((prev) => prev.slice(0, -1));
  }, [busy, digits.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
  }, [appendDigit, backspace]);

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

  return (
    <div className="min-h-dvh w-full finance-canvas flex flex-col justify-between px-5 pt-safe pb-safe">
      {/* Top Bar */}
      <div className="w-full max-w-md mx-auto flex items-center justify-between pt-2">
        <span className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-800">
          <span className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
            <ShieldCheck size={16} />
          </span>
          Rakha Finance
        </span>
        <button
          type="button"
          onClick={() => void switchUser()}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-sky-700 bg-slate-100 px-3.5 py-2 rounded-full transition-colors"
        >
          <Users size={14} /> Ganti User
        </button>
      </div>

      {/* Main Profile & PIN Indicators (Vertically Centered) */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md mx-auto flex-1 flex flex-col items-center justify-center text-center py-4"
      >
        {mode === 'setup' ? (
          <img
            src="/assets/pin-vault.svg"
            alt="Brankas Pintar"
            className="w-32 h-28 object-contain mb-3 select-none"
          />
        ) : (
          <div className="relative mb-3.5">
            <img
              src={avatar.src}
              alt={displayName}
              className="w-24 h-24 rounded-full object-cover border-4 border-sky-100 shadow-lg select-none"
            />
            <img
              src="/assets/pin-vault.svg"
              alt="PIN Lock"
              className="w-9 h-9 rounded-full bg-white border border-sky-200 p-0.5 object-contain absolute -bottom-1 -right-1 shadow-sm"
            />
          </div>
        )}

        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="text-xs font-bold text-sky-600 mt-0.5 truncate max-w-[300px]">
          {user?.email}
        </p>
        <p className="text-xs text-slate-500 mt-1.5 max-w-[290px] leading-relaxed">
          {subtitle}
        </p>

        {mode === 'unlock' && (
          <span className="mt-3 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-50 border border-sky-200/80 text-[10.5px] font-bold text-sky-700">
            <Sparkles size={11} /> Cukup PIN Saja
          </span>
        )}

        {/* 6 PIN Dots */}
        <div className={`flex items-center gap-4 mt-7 mb-4 ${shake ? 'animate-pin-shake' : ''}`}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const filled = i < digits.length;
            return (
              <motion.span
                key={i}
                animate={{ scale: filled ? 1.2 : 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                className={`w-4 h-4 rounded-full border-2 transition-colors duration-150 ${
                  filled
                    ? 'bg-sky-600 border-sky-600 shadow-[0_0_12px_rgb(var(--rf-600)/0.45)]'
                    : 'bg-slate-100 border-slate-300'
                }`}
              />
            );
          })}
        </div>

        <div className="min-h-[36px] flex items-center justify-center">
          {cooldownRemainingSec > 0 ? (
            <div className="px-4 py-2 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold flex items-center gap-2 text-rose-600">
              <AlertTriangle size={15} className="shrink-0" />
              <span>
                Gagal {Math.max(1, failedAttempts)}x — tunggu{' '}
                {formatPinCooldown(cooldownRemainingSec)} untuk coba lagi.
              </span>
            </div>
          ) : errorText ? (
            <p className="text-xs font-bold text-rose-600">
              {errorText}
              {mode === 'unlock' && failedAttempts > 0
                ? ` (Salah ${failedAttempts}x)`
                : ''}
            </p>
          ) : failedAttempts > 0 && mode === 'unlock' ? (
            <p className="text-[11.5px] font-semibold text-amber-600">
              {getPinCooldownSeconds(failedAttempts + 1) > 0
                ? `Percobaan salah: ${failedAttempts}x — salah lagi tunggu ${formatPinCooldown(
                    getPinCooldownSeconds(failedAttempts + 1)
                  )}`
                : `Percobaan salah: ${failedAttempts}x`}
            </p>
          ) : null}
        </div>
      </motion.div>

      {/* Bottom Full-Width Large Thumb-Friendly Keypad + Copyright Footer */}
      <div className="w-full max-w-md mx-auto space-y-5 pb-3">
        <div className="grid grid-cols-3 gap-3.5 w-full">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <motion.button
              key={num}
              whileTap={{ scale: 0.94 }}
              type="button"
              disabled={busy || cooldownRemainingSec > 0}
              onClick={() => appendDigit(num)}
              className="h-[72px] rounded-3xl bg-slate-50 hover:bg-sky-50 active:bg-sky-100 disabled:opacity-40 border border-slate-200/90 shadow-sm text-[28px] font-extrabold text-slate-900 transition-colors flex items-center justify-center cursor-pointer select-none"
            >
              {num}
            </motion.button>
          ))}
          <div />
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            disabled={busy || cooldownRemainingSec > 0}
            onClick={() => appendDigit('0')}
            className="h-[72px] rounded-3xl bg-slate-50 hover:bg-sky-50 active:bg-sky-100 disabled:opacity-40 border border-slate-200/90 shadow-sm text-[28px] font-extrabold text-slate-900 transition-colors flex items-center justify-center cursor-pointer select-none"
          >
            0
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            disabled={busy || digits.length === 0}
            onClick={backspace}
            aria-label="Hapus digit"
            className="h-[72px] rounded-3xl bg-slate-100/90 hover:bg-rose-50 hover:text-rose-600 active:bg-rose-100 disabled:opacity-30 border border-slate-200/70 text-slate-600 transition-colors flex items-center justify-center cursor-pointer"
          >
            <Delete size={26} />
          </motion.button>
        </div>

        <footer className="text-center text-[11px] font-semibold text-slate-400 pt-1">
          &copy; {new Date().getFullYear()} M Rakha Syamputra
        </footer>
      </div>
    </div>
  );
}
