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
    <div className="min-h-dvh w-full finora-auth-canvas relative overflow-hidden flex flex-col justify-between px-5 pt-safe pb-safe">
      {/* Ambient Vault Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-sky-300/25 blur-3xl"
      />

      {/* Top Bar */}
      <div className="relative z-10 w-full max-w-md mx-auto flex items-center justify-between pt-2">
        <div className="inline-flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-2xl finora-cta-btn text-white flex items-center justify-center">
            <ShieldCheck size={17} strokeWidth={2.3} />
          </span>
          <div>
            <span className="block text-xs font-extrabold text-slate-900 leading-none">
              Rakha Finance
            </span>
            <span className="block text-[10px] font-bold text-slate-400 mt-0.5">
              Encrypted PIN Vault
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void switchUser()}
          className="finora-card inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700 hover:text-sky-700 hover:border-sky-300 px-3.5 py-2 rounded-full transition-all cursor-pointer"
        >
          <Users size={13} /> Ganti User
        </button>
      </div>

      {/* Main Profile & PIN Indicators (Vertically Centered) */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md mx-auto flex-1 flex flex-col items-center justify-center text-center py-3"
      >
        {mode === 'setup' ? (
          <div className="relative mb-3.5 flex flex-col items-center">
            <div className="w-28 h-28 rounded-[30px] bg-white/90 border border-sky-200/80 shadow-xl shadow-sky-600/15 flex items-center justify-center p-3">
              <img
                src="/assets/pin-vault.svg"
                alt="Brankas Pintar"
                className="w-full h-full object-contain select-none"
              />
            </div>
            <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-sky-200/80 shadow-sm text-[10.5px] font-extrabold text-sky-700">
              <span>Langkah {step === 'enter' ? '1/2' : '2/2'}</span>
              <span className="text-slate-300">&bull;</span>
              <span>{step === 'enter' ? 'Buat PIN' : 'Konfirmasi'}</span>
            </div>
          </div>
        ) : (
          <div className="relative mb-3.5">
            <div className="p-1 rounded-full bg-gradient-to-tr from-sky-600 via-sky-400 to-sky-100 shadow-xl shadow-sky-600/20">
              <img
                src={avatar.src}
                alt={displayName}
                className="w-24 h-24 rounded-full object-cover border-[3px] border-white bg-sky-50 select-none"
              />
            </div>
            <div className="w-9 h-9 rounded-full bg-white border border-sky-200 p-1 absolute -bottom-1 -right-1 shadow-md flex items-center justify-center">
              <img
                src="/assets/pin-vault.svg"
                alt="PIN Lock"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        )}

        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          {title}
        </h1>
        {user?.email && (
          <span className="mt-1 inline-flex items-center px-3 py-0.5 rounded-full bg-white/85 border border-slate-200/80 text-[11px] font-bold text-sky-700 max-w-[290px] truncate shadow-sm">
            {user.email}
          </span>
        )}
        <p className="text-xs text-slate-500 mt-2 max-w-[290px] leading-relaxed">
          {subtitle}
        </p>

        {mode === 'unlock' && (
          <span className="mt-2.5 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-50/90 border border-sky-200/80 text-[10.5px] font-extrabold text-sky-700">
            <Sparkles size={11} /> Akses Cepat Brankas
          </span>
        )}

        {/* 6 PIN Dots inside Frosted Glass Pill */}
        <div
          className={`mt-5 mb-3.5 px-6 py-3.5 rounded-full bg-white/90 backdrop-blur-md border border-slate-200/90 shadow-sm flex items-center gap-4 ${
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

        <div className="min-h-[38px] flex items-center justify-center px-2">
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

      {/* Bottom Full-Width Tactile Vault Keypad + Copyright Footer */}
      <div className="relative z-10 w-full max-w-md mx-auto space-y-4 pb-3">
        <div className="grid grid-cols-3 gap-3 w-full">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <motion.button
              key={num}
              whileTap={{ scale: 0.94 }}
              type="button"
              disabled={busy || cooldownRemainingSec > 0}
              onClick={() => appendDigit(num)}
              className="finora-keypad-btn h-[68px] rounded-[24px] disabled:opacity-40 text-[26px] font-extrabold text-slate-900 transition-all flex items-center justify-center cursor-pointer select-none"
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
            className="finora-keypad-btn h-[68px] rounded-[24px] disabled:opacity-40 text-[26px] font-extrabold text-slate-900 transition-all flex items-center justify-center cursor-pointer select-none"
          >
            0
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            disabled={busy || digits.length === 0}
            onClick={backspace}
            aria-label="Hapus digit"
            className="h-[68px] rounded-[24px] bg-white/80 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 active:bg-rose-100 disabled:opacity-30 border border-slate-200/80 shadow-sm text-slate-600 transition-all flex items-center justify-center cursor-pointer"
          >
            <Delete size={24} />
          </motion.button>
        </div>

        <footer className="text-center text-[11px] font-semibold text-slate-400 pt-0.5">
          &copy; {new Date().getFullYear()} M Rakha Syamputra
        </footer>
      </div>
    </div>
  );
}
