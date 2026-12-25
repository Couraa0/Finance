import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { AccountingInput } from '@/components/common/AccountingInput';
import { createCategory, deleteCategory, updateCategory } from '@/lib/finance-db';
import {
  CATEGORY_COLOR_SWATCHES,
  CATEGORY_ICON_OPTIONS,
  getCategoryIcon,
} from '@/lib/category-icons';
import type { CategoryType, FinanceCategory } from '@/types/finance';

interface CategoryFormModalProps {
  open: boolean;
  category?: FinanceCategory | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

export function CategoryFormModal({
  open,
  category,
  onClose,
  onSaved,
}: CategoryFormModalProps) {
  const { user } = useFinanceAuth();
  const confirm = useConfirm();
  const [name, setName] = useState('');
  const [type, setType] = useState<CategoryType>('expense');
  const [icon, setIcon] = useState('tag');
  const [color, setColor] = useState('#0284c7');
  const [budgetLimit, setBudgetLimit] = useState<number>(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (category) {
      setName(category.name);
      setType(category.type);
      setIcon(category.icon || 'tag');
      setColor(category.color || '#0284c7');
      setBudgetLimit(Number(category.monthly_budget) || 0);
    } else {
      setName('');
      setType('expense');
      setIcon('utensils');
      setColor('#0284c7');
      setBudgetLimit(0);
    }
  }, [open, category]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Nama kategori wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const monthlyBudget = type === 'expense' ? budgetLimit : 0;
      if (category) {
        await updateCategory(category.id, {
          name: name.trim(),
          type,
          icon,
          color,
          monthly_budget: monthlyBudget,
        });
        toast.success(`Kategori "${name.trim()}" diperbarui!`);
      } else {
        if (!user) throw new Error('User belum terdeteksi.');
        await createCategory(user.id, {
          name: name.trim(),
          type,
          icon,
          color,
          monthly_budget: monthlyBudget,
          is_default: false,
          sort_order: 50,
        });
        toast.success(`Kategori "${name.trim()}" ditambahkan!`);
      }
      await onSaved();
      onClose();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menyimpan kategori.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!category) return;
    const ok = await confirm({
      title: 'Hapus Kategori?',
      description: 'Kategori ini akan dihapus dari daftar pilihan transaksi Anda.',
      highlight: category.name,
      confirmText: 'Ya, Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await deleteCategory(category.id);
      toast.success('Kategori dihapus.');
      await onSaved();
      onClose();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menghapus kategori.');
    } finally {
      setSaving(false);
    }
  };

  const PreviewIcon = getCategoryIcon(icon);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl p-5 pb-safe space-y-4 max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm"
              style={{ backgroundColor: color }}
            >
              <PreviewIcon size={18} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {category ? 'Edit Kategori' : 'Tambah Kategori'}
              </h2>
              <p className="text-[11px] text-slate-500">
                Sesuaikan nama, ikon, warna &amp; budget bulanan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">
              Nama Kategori
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Kopi & Cafe, Langganan AI..."
              className="w-full h-11 px-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-semibold focus:outline-none focus:border-sky-500 focus:bg-white"
            />
          </div>

          {/* Type */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">
              Jenis Transaksi
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100">
              <button
                type="button"
                onClick={() => setType('expense')}
                className={`h-9 rounded-xl text-xs font-extrabold transition-all ${
                  type === 'expense'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => setType('income')}
                className={`h-9 rounded-xl text-xs font-extrabold transition-all ${
                  type === 'income'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Pemasukan
              </button>
            </div>
          </div>

          {/* Monthly Budget (if expense) */}
          {type === 'expense' && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600">
                Batas Budget Bulanan (Rp, opsional)
              </label>
              <AccountingInput
                size="md"
                value={budgetLimit}
                onChange={setBudgetLimit}
                placeholder="0 (tanpa batas)"
                ariaLabel="Batas Budget Bulanan Kategori"
              />
            </div>
          )}

          {/* Color Swatches */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">
              Warna Kategori
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {CATEGORY_COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  className={`w-7 h-7 rounded-full transition-transform ${
                    color === swatch ? 'scale-110 ring-2 ring-offset-2 ring-sky-500' : ''
                  }`}
                  style={{ backgroundColor: swatch }}
                  aria-label={`Warna ${swatch}`}
                />
              ))}
            </div>
          </div>

          {/* Icon Picker */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">
              Pilih Ikon
            </label>
            <div className="grid grid-cols-6 gap-2 max-h-36 overflow-y-auto p-1">
              {CATEGORY_ICON_OPTIONS.map((opt) => {
                const IconComp = getCategoryIcon(opt.id);
                const selected = icon === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setIcon(opt.id)}
                    title={opt.label}
                    className={`h-10 rounded-xl flex flex-col items-center justify-center border transition-all ${
                      selected
                        ? 'bg-sky-50 border-sky-500 text-sky-600'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <IconComp size={16} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-2">
            {category && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="h-11 px-4 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 font-bold text-xs flex items-center gap-1.5"
              >
                <Trash2 size={15} /> Hapus
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-sky-600/20"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              <span>{category ? 'Simpan Kategori' : 'Buat Kategori'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
