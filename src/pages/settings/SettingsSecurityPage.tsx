import { useState, type FormEvent } from 'react';
import { Check, Clock, KeyRound, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { FinanceSelect } from '@/components/common/FinanceSelect';

export function SettingsSecurityPage() {
  const { changePin, autoLockMinutes, setAutoLockMinutes, lockNow } = useFinanceAuth();

  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [changingPin, setChangingPin] = useState(false);

  const handleChangePin = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(oldPin) || !/^\d{6}$/.test(newPin)) {
      toast.error('PIN lama dan PIN baru wajib 6 digit angka.');
      return;
    }
    if (newPin !== confirmPin) {
      toast.error('Konfirmasi PIN baru tidak cocok.');
      return;
    }
    setChangingPin(true);
    try {
      const res = await changePin(oldPin, newPin);
      if (!res.ok) {
        toast.error(res.error || 'Gagal mengganti PIN.');
        return;
      }
      toast.success('PIN keamanan berhasil diubah!');
      setOldPin('');
      setNewPin('');
      setConfirmPin('');
    } finally {
      setChangingPin(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Status Banner */}
      <section className="finora-blue-card rounded-[24px] p-4 text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
            <ShieldCheck size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold">Brankas Terlindungi PIN</p>
            <p className="text-[11px] text-white/80">
              {autoLockMinutes > 0
                ? `Auto-lock aktif (${autoLockMinutes} menit)`
                : 'Auto-lock nonaktif'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={lockNow}
          className="h-9 px-3.5 rounded-full bg-white text-sky-700 text-xs font-extrabold flex items-center gap-1 shrink-0 shadow-sm"
        >
          <Lock size={13} /> Kunci
        </button>
      </section>

      {/* Change PIN */}
      <section className="finora-card rounded-[24px] p-4 space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <KeyRound size={16} />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Ubah PIN 6 Digit</h2>
            <p className="text-[11px] text-slate-500">
              Wajib verifikasi PIN lama sebelum membuat PIN baru
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePin} className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">PIN Lama</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={oldPin}
              onChange={(e) => setOldPin(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="••••••"
              className="w-full h-11 px-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-center font-mono font-bold tracking-[0.45em] focus:outline-none focus:border-sky-500 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600">PIN Baru</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="••••••"
                className="w-full h-11 px-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-center font-mono font-bold tracking-[0.35em] focus:outline-none focus:border-sky-500 focus:bg-white"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600">Konfirmasi</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="••••••"
                className="w-full h-11 px-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-center font-mono font-bold tracking-[0.35em] focus:outline-none focus:border-sky-500 focus:bg-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={changingPin}
            className="w-full h-11 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            {changingPin ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
            <span>Simpan PIN Baru</span>
          </button>
        </form>
      </section>

      {/* Auto-Lock */}
      <section className="finora-card rounded-[24px] p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <Clock size={16} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900">Auto-Lock</p>
            <p className="text-[11px] text-slate-500">Kunci otomatis saat idle</p>
          </div>
        </div>
        <div className="w-32 shrink-0">
          <FinanceSelect
            compact
            value={String(autoLockMinutes)}
            onChange={(v) => void setAutoLockMinutes(Number(v))}
            ariaLabel="Durasi Auto-Lock"
            options={[
              { value: '1', label: '1 Menit' },
              { value: '5', label: '5 Menit' },
              { value: '15', label: '15 Menit' },
              { value: '30', label: '30 Menit' },
              { value: '0', label: 'Nonaktif' },
            ]}
          />
        </div>
      </section>
    </div>
  );
}
