import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Delete,
  KeyRound,
  Lock,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';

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
          toast.success('PIN profil Anda berhasil dibuat!');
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

  const appendDigit = (d: string) => {
    if (busy || cooldownRemainingSec > 0 || digits.length >= 6) return;
    setErrorText(null);
    setDigits((prev) => prev + d);
  };

  const backspace = () => {
    if (busy || digits.length === 0) return;
    setDigits((prev) => prev.slice(0, -1));
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Pengguna';

  const title =
    mode === 'setup'
      ? step === 'enter'
        ? `Buat PIN untuk ${displayName}`
        : 'Konfirmasi PIN Baru'
      : `Halo, ${displayName}`;

  const subtitle =
    mode === 'setup'
      ? step === 'enter'
        ? 'Atur 6 digit PIN pribadi untuk mengamankan data keuangan profil Anda.'
        : 'Masukkan kembali 6 digit PIN yang sama untuk konfirmasi.'
      : `Masukkan 6 digit PIN (${user?.email || ''})`;

  return (
    <div className="min-h-dvh flex flex-col items-center justify-between p-5 pt-safe pb-safe bg-gradient-to-b from-sky-600 via-sky-700 to-sky-900 text-white">
      <div className="w-full max-w-xs flex items-center justify-between pt-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/15 px-3 py-1 rounded-full backdrop-blur-sm">
          <ShieldCheck size={14} /> Rakha Finance
        </span>
        <button
          type="button"
          onClick={() => void switchUser()}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-white bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-full transition-colors"
        >
          <Users size={13} /> Ganti User
        </button>
      </div>

      <div className="w-full max-w-xs flex flex-col items-center text-center my-auto py-4">
        <div
          className="w-14 h-14 rounded-2xl border border-white/30 backdrop-blur-md flex items-center justify-center mb-4 shadow-lg text-lg font-extrabold"
          style={{ backgroundColor: profile?.avatar_color || 'rgba(255,255,255,0.16)' }}
        >
          {mode === 'setup' ? <KeyRound size={26} /> : <Lock size={24} />}
        </div>

        <h1 className="text-lg font-extrabold tracking-tight">{title}</h1>
        <p className="text-xs text-sky-100/85 mt-1 max-w-[270px] truncate">{subtitle}</p>

        {/* 6 PIN Dots */}
        <div className={`flex items-center gap-3.5 my-7 ${shake ? 'animate-pin-shake' : ''}`}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const filled = i < digits.length;
            return (
              <span
                key={i}
                className={`w-3.5 h-3.5 rounded-full transition-all duration-150 border-2 ${
                  filled
                    ? 'bg-white border-white scale-110 shadow-[0_0_12px_rgba(255,255,255,0.65)]'
                    : 'bg-transparent border-white/45'
                }`}
              />
            );
          })}
        </div>

        {cooldownRemainingSec > 0 ? (
          <div className="mb-4 px-3.5 py-2 rounded-xl bg-rose-500/25 border border-rose-300/40 text-xs font-semibold flex items-center gap-2 text-rose-100">
            <AlertTriangle size={15} className="shrink-0" />
            <span>Terlalu banyak percobaan. Tunggu {cooldownRemainingSec} detik.</span>
          </div>
        ) : errorText ? (
          <p className="mb-4 text-xs font-semibold text-amber-200">{errorText}</p>
        ) : failedAttempts > 0 && mode === 'unlock' ? (
          <p className="mb-4 text-[11px] text-sky-200">Percobaan gagal: {failedAttempts}x</p>
        ) : (
          <div className="h-6 mb-2" />
        )}

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-3.5 w-full max-w-[276px]">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <button
              key={num}
              type="button"
              disabled={busy || cooldownRemainingSec > 0}
              onClick={() => appendDigit(num)}
              className="h-16 rounded-2xl bg-white/12 hover:bg-white/22 active:scale-95 disabled:opacity-40 border border-white/15 text-xl font-bold tracking-tight transition-all flex items-center justify-center backdrop-blur-sm cursor-pointer select-none"
            >
              {num}
            </button>
          ))}
          <div />
          <button
            type="button"
            disabled={busy || cooldownRemainingSec > 0}
            onClick={() => appendDigit('0')}
            className="h-16 rounded-2xl bg-white/12 hover:bg-white/22 active:scale-95 disabled:opacity-40 border border-white/15 text-xl font-bold transition-all flex items-center justify-center backdrop-blur-sm cursor-pointer select-none"
          >
            0
          </button>
          <button
            type="button"
            disabled={busy || digits.length === 0}
            onClick={backspace}
            aria-label="Hapus digit"
            className="h-16 rounded-2xl bg-white/8 hover:bg-white/18 active:scale-95 disabled:opacity-30 border border-white/10 transition-all flex items-center justify-center cursor-pointer"
          >
            <Delete size={22} />
          </button>
        </div>
      </div>

      <p className="text-[11px] text-sky-200/75 pb-1">
        PIN terenkripsi SHA-256 • Data terisolasi per profil user
      </p>
    </div>
  );
}
