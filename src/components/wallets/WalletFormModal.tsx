import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { AccountingInput } from '@/components/common/AccountingInput';
import { createWallet, deleteWallet, updateWallet } from '@/lib/finance-db';
import type { FinanceWallet, WalletType } from '@/types/finance';

const WALLET_TYPE_OPTIONS: Array<{ value: WalletType; label: string }> = [
  { value: 'salary', label: 'Gaji / Payroll' },
  { value: 'savings', label: 'Tabungan' },
  { value: 'bank', label: 'Rekening Bank' },
  { value: 'ewallet', label: 'E-Wallet' },
  { value: 'cash', label: 'Tunai / Dompet' },
];

const COLOR_SWATCHES = ['#0284c7', '#059669', '#8b5cf6', '#f59e0b', '#ec4899', '#0f766e'];

interface WalletFormModalProps {
  open: boolean;
  wallet?: FinanceWallet | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

export function WalletFormModal({ open, wallet, onClose, onSaved }: WalletFormModalProps) {
  const { user } = useFinanceAuth();
  const confirm = useConfirm();
  const [name, setName] = useState('');
  const [walletType, setWalletType] = useState<WalletType>('bank');
  const [initialBalance, setInitialBalance] = useState<number>(0);
  const [color, setColor] = useState('#0284c7');
  const [isArchived, setIsArchived] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (wallet) {
      setName(wallet.name);
      setWalletType(wallet.wallet_type);
      setInitialBalance(Number(wallet.initial_balance) || 0);
      setColor(wallet.color || '#0284c7');
      setIsArchived(Boolean(wallet.is_archived));
    } else {
      setName('');
      setWalletType('bank');
      setInitialBalance(0);
      setColor('#0284c7');
      setIsArchived(false);
    }
  }, [open, wallet]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Nama sumber dana wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const bal = initialBalance;
      if (wallet) {
        await updateWallet(wallet.id, {
          name: name.trim(),
          wallet_type: walletType,
          initial_balance: bal,
          color,
          is_archived: isArchived,
        });
        toast.success('Sumber dana diperbarui!');
      } else {
        if (!user) throw new Error('User belum terdeteksi.');
        await createWallet(user.id, {
          name: name.trim(),
          wallet_type: walletType,
          initial_balance: bal,
          color,
          icon: walletType,
          is_archived: false,
          sort_order: 0,
        });
        toast.success('Sumber dana ditambahkan!');
      }
      void onSaved();
      onClose();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menyimpan sumber dana.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!wallet) return;
    const ok = await confirm({
      title: 'Hapus Sumber Dana?',
      description: 'Semua transaksi yang terhubung ke sumber dana ini akan ikut terhapus permanen.',
      highlight: wallet.name,
      confirmText: 'Ya, Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await deleteWallet(wallet.id);
      toast.success('Sumber dana dihapus.');
      void onSaved();
      onClose();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menghapus sumber dana.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl p-5 pb-safe space-y-4 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">
            {wallet ? 'Edit Sumber Dana' : 'Tambah Sumber Dana'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">
              Nama Sumber Dana
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Gaji BCA, Tabungan Darurat, GoPay"
              className="w-full h-11 px-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">
              Tipe Akun
            </label>
            <div className="grid grid-cols-2 gap-2">
              {WALLET_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setWalletType(opt.value)}
                  className={`h-10 px-3 rounded-xl text-xs font-bold border text-left transition-all ${
                    walletType === opt.value
                      ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                      : 'bg-sky-50/70 text-slate-700 border-sky-200/80'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">
              Saldo Awal (Rp)
            </label>
            <AccountingInput
              size="md"
              value={initialBalance}
              onChange={setInitialBalance}
              placeholder="0"
              ariaLabel="Saldo Awal"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">
              Warna Kartu
            </label>
            <div className="flex items-center gap-2.5">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  className={`w-8 h-8 rounded-full transition-transform ${
                    color === swatch ? 'scale-110 ring-2 ring-offset-2 ring-sky-500' : ''
                  }`}
                  style={{ backgroundColor: swatch }}
                  aria-label={`Pilih warna ${swatch}`}
                />
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900">
                  Perhitungan Total Balance
                </p>
                <p className="text-[10.5px] text-slate-500 leading-snug">
                  {isArchived
                    ? 'Saldo tetap tampil & bisa transaksi, tidak dihitung ke Total Balance.'
                    : 'Saldo ikut dihitung ke Total Balance di Beranda.'}
                </p>
              </div>
              <div className="inline-flex rounded-full bg-white border border-slate-200 p-0.5 text-[10.5px] font-extrabold shrink-0">
                <button
                  type="button"
                  onClick={() => setIsArchived(false)}
                  className={`px-2.5 py-1 rounded-full ${
                    !isArchived
                      ? 'bg-emerald-500 text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Include
                </button>
                <button
                  type="button"
                  onClick={() => setIsArchived(true)}
                  className={`px-2.5 py-1 rounded-full ${
                    isArchived
                      ? 'bg-amber-500 text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Exclude
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            {wallet && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="h-11 px-4 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 font-bold text-xs flex items-center gap-1.5"
              >
                <Trash2 size={15} />
                Hapus
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              <span>{wallet ? 'Simpan Perubahan' : 'Simpan Sumber Dana'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
