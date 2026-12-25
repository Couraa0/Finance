import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import {
  createTransaction,
  updateTransaction,
  uploadReceiptFile,
} from '@/lib/finance-db';
import { parseNumericInput, toLocalDateTimeInputValue } from '@/lib/format';
import { compressReceiptImage, extractReceiptWithAI } from '@/lib/receipt-ocr';
import type {
  FinanceCategory,
  FinanceTransaction,
  FinanceWallet,
  ReceiptOcrResult,
  TransactionType,
} from '@/types/finance';

interface TransactionFormModalProps {
  open: boolean;
  initialType?: TransactionType;
  editingTx?: FinanceTransaction | null;
  wallets: FinanceWallet[];
  categories: FinanceCategory[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

const QUICK_AMOUNTS = [10000, 25000, 50000, 100000, 250000];

export function TransactionFormModal({
  open,
  initialType = 'expense',
  editingTx,
  wallets,
  categories,
  onClose,
  onSaved,
}: TransactionFormModalProps) {
  const { user } = useFinanceAuth();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [type, setType] = useState<TransactionType>(initialType);
  const [amountRaw, setAmountRaw] = useState('');
  const [walletId, setWalletId] = useState('');
  const [destinationWalletId, setDestinationWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [merchant, setMerchant] = useState('');
  const [notes, setNotes] = useState('');
  const [occurredAt, setOccurredAt] = useState(toLocalDateTimeInputValue());

  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [receiptBlob, setReceiptBlob] = useState<Blob | null>(null);
  const [receiptFileName, setReceiptFileName] = useState<string>('receipt.jpg');
  const [existingReceiptPath, setExistingReceiptPath] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<ReceiptOcrResult | null>(null);
  const [scanningReceipt, setScanningReceipt] = useState(false);
  const [saving, setSaving] = useState(false);

  const filteredCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    if (!open) return;
    if (editingTx) {
      setType(editingTx.type);
      setAmountRaw(String(editingTx.amount));
      setWalletId(editingTx.wallet_id);
      setDestinationWalletId(editingTx.destination_wallet_id || '');
      setCategoryId(editingTx.category_id || '');
      setMerchant(editingTx.merchant || '');
      setNotes(editingTx.notes || '');
      setOccurredAt(toLocalDateTimeInputValue(editingTx.occurred_at));
      setExistingReceiptPath(editingTx.receipt_path || null);
      setReceiptPreviewUrl(null);
      setReceiptBlob(null);
      setOcrResult(editingTx.ocr_raw || null);
    } else {
      setType(initialType);
      setAmountRaw('');
      setWalletId(wallets[0]?.id || '');
      setDestinationWalletId(wallets[1]?.id || '');
      const firstCat = categories.find((c) => c.type === initialType);
      setCategoryId(firstCat?.id || '');
      setMerchant('');
      setNotes('');
      setOccurredAt(toLocalDateTimeInputValue());
      setExistingReceiptPath(null);
      setReceiptPreviewUrl(null);
      setReceiptBlob(null);
      setOcrResult(null);
    }
  }, [open, editingTx, initialType, wallets, categories]);

  // Keep category synced with transaction type
  useEffect(() => {
    if (!open || type === 'transfer') return;
    const valid = filteredCategories.some((c) => c.id === categoryId);
    if (!valid && filteredCategories.length > 0) {
      setCategoryId(filteredCategories[0].id);
    }
  }, [type, filteredCategories, categoryId, open]);

  if (!open) return null;

  const handleReceiptSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanningReceipt(true);
    try {
      const { blob, dataUrl } = await compressReceiptImage(file, 1280, 0.8);
      setReceiptBlob(blob);
      setReceiptPreviewUrl(dataUrl);
      setReceiptFileName(file.name || 'receipt.jpg');

      const expenseCatNames = categories
        .filter((c) => c.type === 'expense')
        .map((c) => c.name);
      const ocr = await extractReceiptWithAI(dataUrl, expenseCatNames);
      setOcrResult(ocr);

      if (ocr.amount && ocr.amount > 0) {
        setAmountRaw(String(ocr.amount));
      }
      if (ocr.merchant && !merchant.trim()) {
        setMerchant(ocr.merchant);
      }
      if (ocr.occurred_at) {
        setOccurredAt(toLocalDateTimeInputValue(ocr.occurred_at));
      }
      if (ocr.notes && !notes.trim()) {
        setNotes(ocr.notes);
      }

      if (ocr.confidence === 'ai' && ocr.amount) {
        toast.success(`Struk terbaca otomatis: Rp ${ocr.amount.toLocaleString('id-ID')}`);
      } else {
        toast.info('Foto struk dilampirkan. Silakan lengkapi nominal & detail.');
      }
    } catch (err) {
      toast.error((err as Error).message || 'Gagal memproses foto struk.');
    } finally {
      setScanningReceipt(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amount = parseNumericInput(amountRaw);
    if (amount <= 0) {
      toast.error('Masukkan nominal transaksi lebih dari 0.');
      return;
    }
    if (!walletId) {
      toast.error('Pilih sumber dana terlebih dahulu (tambahkan di Beranda jika kosong).');
      return;
    }
    if (type === 'transfer') {
      if (!destinationWalletId || destinationWalletId === walletId) {
        toast.error('Pilih sumber dana tujuan yang berbeda.');
        return;
      }
    }

    setSaving(true);
    try {
      if (!user) throw new Error('User belum terdeteksi.');
      let receiptPath = existingReceiptPath;
      if (receiptBlob) {
        receiptPath = await uploadReceiptFile(user.id, receiptBlob, receiptFileName);
      }

      const payload = {
        type,
        amount,
        wallet_id: walletId,
        destination_wallet_id: type === 'transfer' ? destinationWalletId : null,
        category_id: type === 'transfer' ? null : categoryId || null,
        merchant: merchant.trim() || null,
        notes: notes.trim() || null,
        occurred_at: new Date(occurredAt).toISOString(),
        receipt_path: receiptPath,
        receipt_url: null,
        ocr_raw: ocrResult,
      };

      if (editingTx) {
        await updateTransaction(editingTx.id, payload);
        toast.success('Transaksi diperbarui!');
      } else {
        await createTransaction(user.id, payload);
        toast.success('Transaksi berhasil dicatat!');
      }
      await onSaved();
      onClose();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menyimpan transaksi.');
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
        className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-sky-200 dark:border-slate-800 shadow-2xl p-5 pb-safe space-y-4 max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            {editingTx ? 'Edit Transaksi' : 'Catat Transaksi'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500"
          >
            <X size={16} />
          </button>
        </div>

        {/* Hidden File Inputs for Camera & Gallery */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleReceiptSelected}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleReceiptSelected}
        />

        {/* Type Switcher */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-sky-50 dark:bg-slate-800 border border-sky-200/70 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setType('expense')}
            className={`h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              type === 'expense'
                ? 'bg-rose-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <TrendingDown size={14} /> Keluar
          </button>
          <button
            type="button"
            onClick={() => setType('income')}
            className={`h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              type === 'income'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <TrendingUp size={14} /> Masuk
          </button>
          <button
            type="button"
            onClick={() => setType('transfer')}
            className={`h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              type === 'transfer'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <ArrowLeftRight size={14} /> Transfer
          </button>
        </div>

        {/* Receipt Photo / OCR Strip */}
        <div className="rounded-2xl bg-sky-50/80 dark:bg-slate-800/70 border border-dashed border-sky-300 dark:border-slate-700 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                {scanningReceipt ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Sparkles size={16} />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                  {scanningReceipt ? 'Membaca foto struk...' : 'Foto Struk Belanja'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Lampirkan struk atau isi form otomatis
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={scanningReceipt}
                onClick={() => cameraInputRef.current?.click()}
                className="h-8 px-2.5 rounded-lg bg-sky-600 text-white text-[11px] font-bold flex items-center gap-1"
              >
                <Camera size={13} /> Kamera
              </button>
              <button
                type="button"
                disabled={scanningReceipt}
                onClick={() => galleryInputRef.current?.click()}
                className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-sky-200 dark:border-slate-600 text-[11px] font-bold flex items-center gap-1"
              >
                <ImagePlus size={13} /> Galeri
              </button>
            </div>
          </div>

          {receiptPreviewUrl && (
            <div className="relative rounded-xl overflow-hidden border border-sky-200 dark:border-slate-700">
              <img
                src={receiptPreviewUrl}
                alt="Preview Struk"
                className="w-full max-h-36 object-cover"
              />
              <button
                type="button"
                onClick={() => {
                  setReceiptPreviewUrl(null);
                  setReceiptBlob(null);
                }}
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/70 text-white flex items-center justify-center"
              >
                <X size={13} />
              </button>
            </div>
          )}
          {!receiptPreviewUrl && existingReceiptPath && (
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
              <Check size={13} /> Struk sebelumnya sudah tersimpan di brankas privat.
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Amount */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Nominal (Rp)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={amountRaw ? parseNumericInput(amountRaw).toLocaleString('id-ID') : ''}
              onChange={(e) => setAmountRaw(e.target.value)}
              placeholder="0"
              className="w-full h-12 px-3.5 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-lg font-mono font-extrabold text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
            <div className="flex flex-wrap gap-1.5">
              {QUICK_AMOUNTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() =>
                    setAmountRaw(String(parseNumericInput(amountRaw) + q))
                  }
                  className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-slate-800 hover:bg-sky-100 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-slate-700 text-[11px] font-bold"
                >
                  +{q >= 1000 ? `${q / 1000}rb` : q}
                </button>
              ))}
            </div>
          </div>

          {/* Wallet Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {type === 'transfer' ? 'Dari Sumber Dana' : 'Sumber Dana'}
              </label>
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm focus:outline-none focus:border-sky-500"
              >
                {wallets.length === 0 && <option value="">Belum ada sumber dana</option>}
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            {type === 'transfer' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Ke Sumber Dana
                </label>
                <select
                  value={destinationWalletId}
                  onChange={(e) => setDestinationWalletId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm focus:outline-none focus:border-sky-500"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Kategori
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm focus:outline-none focus:border-sky-500"
                >
                  {filteredCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Merchant / Judul
              </label>
              <input
                type="text"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder="Alfamart, Gaji Bulanan..."
                className="w-full h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Waktu Transaksi
              </label>
              <input
                type="datetime-local"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Catatan (Opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detail barang, keterangan transfer, dll..."
              className="w-full p-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm focus:outline-none focus:border-sky-500"
            />
          </div>

          <button
            type="submit"
            disabled={saving || scanningReceipt}
            className="w-full h-11 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-sky-600/25"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            <span>{editingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
