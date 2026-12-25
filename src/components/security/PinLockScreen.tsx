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
    <div className="min-h-dvh finance-canvas flex flex-col items-center justify-between p-4 pt-safe pb-safe">
      {/* Top Bar */}
      <div className="w-full max-w-sm flex items-center justify-between pt-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
          <span className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center">
            <ShieldCheck size={14} />
          </span>
          Rakha Finance
        </span>
        <button
          type="button"
          onClick={() => void switchUser()}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-sky-700 bg-slate-100 px-3 py-1.5 rounded-full transition-colors"
        >
          <Users size={13} /> Ganti User
        </button>
      </div>

      {/* Main Content */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-xs flex flex-col items-center text-center my-auto py-3"
      >
        {mode === 'setup' ? (
          <img
            src="/assets/pin-vault.svg"
            alt="Brankas Pintar"
            className="w-28 h-24 object-contain mb-2 select-none"
          />
        ) : (
          <div className="relative mb-2.5">
            <img
              src={avatar.src}
              alt={displayName}
              className="w-20 h-20 rounded-full object-cover border-4 border-sky-100 shadow-md select-none"
            />
            <img
              src="/assets/pin-vault.svg"
              alt="PIN Lock"
              className="w-8 h-8 rounded-full bg-white border border-sky-200 p-0.5 object-contain absolute -bottom-1 -right-1 shadow-sm"
            />
          </div>
        )}

        <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="text-[11px] font-bold text-sky-600 mt-0.5 truncate max-w-[260px]">
          {user?.email}
        </p>
        <p className="text-xs text-slate-500 mt-1 max-w-[250px] leading-relaxed">
          {subtitle}
        </p>

        {mode === 'unlock' && (
          <span className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 text-[10px] font-bold text-sky-700">
            <Sparkles size={10} /> Cukup PIN Saja
          </span>
        )}

        {/* 6 PIN Dots */}
        <div className={`flex items-center gap-3.5 my-6 ${shake ? 'animate-pin-shake' : ''}`}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const filled = i < digits.length;
            return (
              <motion.span
                key={i}
                animate={{ scale: filled ? 1.18 : 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                className={`w-3.5 h-3.5 rounded-full border-2 transition-colors duration-150 ${
                  filled
                    ? 'bg-sky-600 border-sky-600 shadow-[0_0_10px_rgb(var(--rf-600)/0.38)]'
                    : 'bg-slate-100 border-slate-300'
                }`}
              />
            );
          })}
        </div>

        {cooldownRemainingSec > 0 ? (
          <div className="mb-3 px-3.5 py-2 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold flex items-center gap-2 text-rose-600">
            <AlertTriangle size={15} className="shrink-0" />
            <span>Gagal 3x — tunggu {cooldownRemainingSec} detik untuk coba lagi.</span>
          </div>
        ) : errorText ? (
          <p className="mb-3 text-xs font-bold text-rose-600">
            {errorText}
            {mode === 'unlock' && failedAttempts > 0 && failedAttempts < 3
              ? ` (${failedAttempts}/3)`
              : ''}
          </p>
        ) : failedAttempts > 0 && failedAttempts < 3 && mode === 'unlock' ? (
          <p className="mb-3 text-[11px] font-semibold text-amber-600">
            Percobaan salah: {failedAttempts}/3
          </p>
        ) : (
          <div className="h-5 mb-2" />
        )}

        {/* Clean Round-Pill Keypad */}
        <div className="grid grid-cols-3 gap-3 w-full max-w-[264px]">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <motion.button
              key={num}
              whileTap={{ scale: 0.92 }}
              type="button"
              disabled={busy || cooldownRemainingSec > 0}
              onClick={() => appendDigit(num)}
              className="h-14 rounded-2xl bg-slate-50 hover:bg-sky-50 disabled:opacity-40 border border-slate-200/80 text-xl font-extrabold text-slate-900 transition-colors flex items-center justify-center cursor-pointer select-none"
            >
              {num}
            </motion.button>
          ))}
          <div />
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            disabled={busy || cooldownRemainingSec > 0}
            onClick={() => appendDigit('0')}
            className="h-14 rounded-2xl bg-slate-50 hover:bg-sky-50 disabled:opacity-40 border border-slate-200/80 text-xl font-extrabold text-slate-900 transition-colors flex items-center justify-center cursor-pointer select-none"
          >
            0
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            disabled={busy || digits.length === 0}
            onClick={backspace}
            aria-label="Hapus digit"
            className="h-14 rounded-2xl bg-slate-100/80 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 text-slate-600 transition-colors flex items-center justify-center cursor-pointer"
          >
            <Delete size={21} />
          </motion.button>
        </div>
      </motion.div>

      <div className="h-2" />
    </div>
  );
}
