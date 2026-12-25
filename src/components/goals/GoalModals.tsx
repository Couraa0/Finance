import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import {
  createSavingsGoal,
  deleteSavingsGoal,
  recordGoalContribution,
  updateSavingsGoal,
} from '@/lib/finance-db';
import { formatIDR, parseNumericInput } from '@/lib/format';
import { calculateGoalProgress } from '@/lib/savings';
import type { ContributionType, FinanceSavingsGoal, FinanceWallet } from '@/types/finance';

const GOAL_COLORS = ['#0284c7', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899'];

export function GoalFormModal({
  open,
  goal,
  wallets,
  onClose,
  onSaved,
}: {
  open: boolean;
  goal?: FinanceSavingsGoal | null;
  wallets: FinanceWallet[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const { user } = useFinanceAuth();
  const [title, setTitle] = useState('');
  const [targetRaw, setTargetRaw] = useState('');
  const [currentRaw, setCurrentRaw] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [walletId, setWalletId] = useState('');
  const [color, setColor] = useState('#0284c7');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (goal) {
      setTitle(goal.title);
      setTargetRaw(String(goal.target_amount));
      setCurrentRaw(String(goal.current_amount));
      setTargetDate(goal.target_date || '');
      setWalletId(goal.wallet_id || '');
      setColor(goal.color || '#0284c7');
    } else {
      setTitle('');
      setTargetRaw('');
      setCurrentRaw('0');
      setTargetDate('');
      const savingsWallet = wallets.find((w) => w.wallet_type === 'savings') || wallets[0];
      setWalletId(savingsWallet?.id || '');
      setColor('#0284c7');
    }
  }, [open, goal, wallets]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const targetAmount = parseNumericInput(targetRaw);
    const currentAmount = parseNumericInput(currentRaw);

    if (!title.trim() || targetAmount <= 0) {
      toast.error('Judul dan nominal target wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const status = currentAmount >= targetAmount ? 'completed' : 'active';
      if (goal) {
        await updateSavingsGoal(goal.id, {
          title: title.trim(),
          target_amount: targetAmount,
          current_amount: currentAmount,
          target_date: targetDate || null,
          wallet_id: walletId || null,
          color,
          status,
        });
        toast.success('Target tabungan diperbarui!');
      } else {
        if (!user) throw new Error('User belum terdeteksi.');
        await createSavingsGoal(user.id, {
          title: title.trim(),
          target_amount: targetAmount,
          current_amount: currentAmount,
          target_date: targetDate || null,
          wallet_id: walletId || null,
          color,
          icon: 'target',
          status,
        });
        toast.success('Target tabungan dibuat!');
      }
      await onSaved();
      onClose();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menyimpan target tabungan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!goal) return;
    if (!window.confirm(`Hapus target tabungan "${goal.title}"?`)) return;
    setSaving(true);
    try {
      await deleteSavingsGoal(goal.id);
      toast.success('Target tabungan dihapus.');
      await onSaved();
      onClose();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menghapus target tabungan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-sky-200 dark:border-slate-800 shadow-2xl p-5 pb-safe space-y-4 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            {goal ? 'Edit Target Tabungan' : 'Buat Target Tabungan'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Nama Target
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Dana Darurat, MacBook Pro, Liburan..."
              className="w-full h-11 px-3.5 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Target Nominal (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={targetRaw ? parseNumericInput(targetRaw).toLocaleString('id-ID') : ''}
                onChange={(e) => setTargetRaw(e.target.value)}
                placeholder="10.000.000"
                className="w-full h-11 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm font-mono font-bold focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Terkumpul Saat Ini (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={currentRaw ? parseNumericInput(currentRaw).toLocaleString('id-ID') : ''}
                onChange={(e) => setCurrentRaw(e.target.value)}
                placeholder="0"
                className="w-full h-11 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm font-mono font-bold focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Batas Waktu (Opsional)
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Sumber Dana Utama
              </label>
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs focus:outline-none focus:border-sky-500"
              >
                <option value="">-- Pilih --</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Warna Aksen
            </label>
            <div className="flex items-center gap-2.5">
              {GOAL_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  className={`w-8 h-8 rounded-full ${
                    color === swatch ? 'ring-2 ring-offset-2 ring-sky-500 scale-110' : ''
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            {goal && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="h-11 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 border border-rose-200 dark:border-rose-800 font-bold text-xs flex items-center gap-1"
              >
                <Trash2 size={15} /> Hapus
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              <span>{goal ? 'Simpan Target' : 'Buat Target'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function GoalContributionModal({
  goal,
  mode,
  wallets,
  onClose,
  onSaved,
}: {
  goal: FinanceSavingsGoal | null;
  mode: ContributionType;
  wallets: FinanceWallet[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const { user } = useFinanceAuth();
  const [amountRaw, setAmountRaw] = useState('');
  const [walletId, setWalletId] = useState('');
  const [syncWallet, setSyncWallet] = useState(true);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!goal) return;
    setAmountRaw('');
    setWalletId(goal.wallet_id || wallets[0]?.id || '');
    setSyncWallet(true);
    setNotes('');
  }, [goal, wallets]);

  if (!goal) return null;

  const metrics = calculateGoalProgress(goal);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amount = parseNumericInput(amountRaw);
    if (amount <= 0) {
      toast.error('Masukkan nominal setoran/penarikan.');
      return;
    }
    if (mode === 'withdraw' && amount > goal.current_amount) {
      toast.error('Nominal penarikan melebihi dana yang sudah terkumpul.');
      return;
    }

    setSaving(true);
    try {
      if (!user) throw new Error('User belum terdeteksi.');
      await recordGoalContribution({
        userId: user.id,
        goal,
        amount,
        type: mode,
        walletId: walletId || null,
        recordWalletMutation: syncWallet && Boolean(walletId),
        notes: notes.trim() || undefined,
      });
      toast.success(
        mode === 'deposit'
          ? `Berhasil menyetor ${formatIDR(amount)} ke ${goal.title}!`
          : `Penarikan ${formatIDR(amount)} berhasil dicatat.`
      );
      await onSaved();
      onClose();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal mencatat mutasi target.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-sky-200 dark:border-slate-800 shadow-2xl p-5 pb-safe space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              {mode === 'deposit' ? 'Setor Tabungan' : 'Tarik dari Tabungan'}
            </h2>
            <p className="text-xs text-slate-500">{goal.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500"
          >
            <X size={16} />
          </button>
        </div>

        <div className="rounded-2xl bg-sky-50 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 p-3 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-500">Terkumpul:</span>
            <strong className="text-slate-900 dark:text-white">{formatIDR(goal.current_amount)}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Kurang lagi:</span>
            <strong className="text-sky-600 dark:text-sky-400">
              {metrics.isCompleted ? 'Target Tercapai!' : formatIDR(metrics.shortageAmount)}
            </strong>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Nominal (Rp)
              </label>
              {mode === 'deposit' && metrics.shortageAmount > 0 && (
                <button
                  type="button"
                  onClick={() => setAmountRaw(String(metrics.shortageAmount))}
                  className="text-[11px] font-bold text-sky-600 hover:underline"
                >
                  Lunasi sisa ({formatIDR(metrics.shortageAmount)})
                </button>
              )}
            </div>
            <input
              type="text"
              inputMode="numeric"
              value={amountRaw ? parseNumericInput(amountRaw).toLocaleString('id-ID') : ''}
              onChange={(e) => setAmountRaw(e.target.value)}
              placeholder="500.000"
              className="w-full h-11 px-3.5 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-base font-mono font-extrabold focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Sumber Dana Terkait
            </label>
            <select
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm"
            >
              <option value="">-- Tidak dihubungkan ke dompet --</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          {walletId && (
            <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={syncWallet}
                onChange={(e) => setSyncWallet(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-sky-300 text-sky-600"
              />
              <span>
                {mode === 'deposit'
                  ? 'Potong saldo sumber dana ini otomatis (catat sebagai transaksi keluar)'
                  : 'Kembalikan saldo ke sumber dana ini otomatis'}
              </span>
            </label>
          )}

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan singkat (opsional)"
            className="w-full h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm"
          />

          <button
            type="submit"
            disabled={saving}
            className={`w-full h-11 rounded-xl text-white font-bold text-sm flex items-center justify-center gap-2 ${
              mode === 'deposit'
                ? 'bg-sky-600 hover:bg-sky-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            <span>{mode === 'deposit' ? 'Setor Sekarang' : 'Tarik Dana'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
