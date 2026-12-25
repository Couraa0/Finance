import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Camera,
  Check,
  ImagePlus,
  Layers,
  ListPlus,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { AccountingInput } from '@/components/common/AccountingInput';
import { FinanceSelect } from '@/components/common/FinanceSelect';
import { CategoryFormModal } from '@/components/categories/CategoryFormModal';
import type { CapturedReceiptPayload } from '@/components/transactions/ReceiptCameraModal';
import {
  createTransaction,
  updateTransaction,
  uploadReceiptFile,
} from '@/lib/finance-db';
import { formatIDR, toLocalDateTimeInputValue } from '@/lib/format';
import { formatQuickAmountLabel, readQuickAmounts } from '@/lib/quick-amounts';
import { compressReceiptImage, extractReceiptWithAI } from '@/lib/receipt-ocr';
import {
  createEmptyLineItem,
  filterValidLineItems,
  formatLineItemsAsNotes,
  sumLineItems,
  toReceiptOcrItems,
  type EditableLineItem,
} from '@/lib/transaction-items';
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
  initialReceipt?: CapturedReceiptPayload | null;
  wallets: FinanceWallet[];
  categories: FinanceCategory[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  onOpenLiveCamera?: () => void;
}

export function TransactionFormModal({
  open,
  initialType = 'expense',
  editingTx,
  initialReceipt,
  wallets,
  categories,
  onClose,
  onSaved,
  onOpenLiveCamera,
}: TransactionFormModalProps) {
  const { user } = useFinanceAuth();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const lastReceiptKeyRef = useRef<string | null>(null);

  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState<number>(0);
  const [walletId, setWalletId] = useState('');
  const [destinationWalletId, setDestinationWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [merchant, setMerchant] = useState('');
  const [notes, setNotes] = useState('');
  const [occurredAt, setOccurredAt] = useState(toLocalDateTimeInputValue());

  // Multi-item / Batch entry state
  const [lineItems, setLineItems] = useState<EditableLineItem[]>([]);
  const [saveMode, setSaveMode] = useState<'grouped' | 'separate'>('grouped');

  // Receipt & OCR state
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [receiptBlob, setReceiptBlob] = useState<Blob | null>(null);
  const [receiptFileName, setReceiptFileName] = useState<string>('receipt.jpg');
  const [existingReceiptPath, setExistingReceiptPath] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<ReceiptOcrResult | null>(null);
  const [ocrBanner, setOcrBanner] = useState<{ tone: 'success' | 'warn'; text: string } | null>(null);
  const [scanningReceipt, setScanningReceipt] = useState(false);

  const [saving, setSaving] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const quickAmounts = useMemo(
    () => (open ? readQuickAmounts(user?.id) : []),
    [open, user?.id]
  );

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const validItems = useMemo(() => filterValidLineItems(lineItems), [lineItems]);
  const itemsTotal = useMemo(() => sumLineItems(validItems), [validItems]);

  const runOcrExtraction = useCallback(
    async (dataUrl: string, currentType: TransactionType) => {
      setScanningReceipt(true);
      setOcrBanner(null);
      try {
        const candidateCats = categories.filter(
          (c) => c.type === (currentType === 'transfer' ? 'expense' : currentType)
        );
        const ocr = await extractReceiptWithAI(
          dataUrl,
          candidateCats.map((c) => c.name)
        );
        setOcrResult(ocr);

        if (ocr.merchant) {
          setMerchant(ocr.merchant);
        }
        if (ocr.occurred_at) {
          setOccurredAt(toLocalDateTimeInputValue(ocr.occurred_at));
        }
        if (ocr.suggested_category && currentType !== 'transfer') {
          const targetLower = ocr.suggested_category.toLowerCase();
          const matched = candidateCats.find(
            (c) =>
              c.name.toLowerCase() === targetLower ||
              c.name.toLowerCase().includes(targetLower) ||
              targetLower.includes(c.name.toLowerCase())
          );
          if (matched) {
            setCategoryId(matched.id);
          }
        }

        if (ocr.items && ocr.items.length > 0 && currentType !== 'transfer') {
          const extractedRows = ocr.items.map((it) =>
            createEmptyLineItem(it.name, Number(it.price) || 0, Number(it.qty) || 1)
          );
          setLineItems(extractedRows);
          setSaveMode('grouped');
          const sum = sumLineItems(extractedRows);
          setAmount(ocr.amount && ocr.amount > 0 ? ocr.amount : sum);
        } else if (ocr.amount && ocr.amount > 0) {
          setAmount(ocr.amount);
        }

        if (ocr.notes) {
          setNotes(ocr.notes);
        }

        if (ocr.confidence === 'ai' && (ocr.amount || ocr.items?.length)) {
          const countInfo = ocr.items?.length ? ` (${ocr.items.length} item)` : '';
          setOcrBanner({
            tone: 'success',
            text: `Data struk berhasil diekstrak${countInfo}. Silakan cek & edit jika ada yang kurang tepat.`,
          });
          toast.success(
            ocr.amount
              ? `Struk terbaca: ${formatIDR(ocr.amount)}${countInfo}`
              : `Berhasil membaca ${ocr.items?.length || 0} item dari struk!`
          );
        } else {
          setOcrBanner({
            tone: 'warn',
            text: ocr.error_message || 'Foto struk terlampir. Lengkapi nominal & item secara manual.',
          });
          toast.info('Foto struk terlampir. Silakan cek & lengkapi datanya.');
        }
      } catch (err) {
        setOcrBanner({
          tone: 'warn',
          text: (err as Error).message || 'Gagal mengekstrak struk.',
        });
      } finally {
        setScanningReceipt(false);
      }
    },
    [categories]
  );

  // Initialize form when opened
  useEffect(() => {
    if (!open) {
      lastReceiptKeyRef.current = null;
      return;
    }

    if (editingTx) {
      setType(editingTx.type);
      setAmount(Number(editingTx.amount) || 0);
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
      setOcrBanner(null);
      setSaveMode('grouped');
      if (editingTx.ocr_raw?.items && editingTx.ocr_raw.items.length > 0) {
        setLineItems(
          editingTx.ocr_raw.items.map((it) =>
            createEmptyLineItem(it.name, Number(it.price) || 0, Number(it.qty) || 1)
          )
        );
      } else {
        setLineItems([]);
      }
    } else if (!initialReceipt) {
      setType(initialType);
      setAmount(0);
      setWalletId(wallets[0]?.id || '');
      setDestinationWalletId(wallets[1]?.id || '');
      const firstCat = categories.find((c) => c.type === initialType);
      setCategoryId(firstCat?.id || '');
      setMerchant('');
      setNotes('');
      setOccurredAt(toLocalDateTimeInputValue());
      setLineItems([]);
      setSaveMode('grouped');
      setExistingReceiptPath(null);
      setReceiptPreviewUrl(null);
      setReceiptBlob(null);
      setOcrResult(null);
      setOcrBanner(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingTx, initialType]);

  // Handle fresh photo passed from Live Camera Modal
  useEffect(() => {
    if (!open || !initialReceipt) return;
    if (lastReceiptKeyRef.current === initialReceipt.fileName) return;
    lastReceiptKeyRef.current = initialReceipt.fileName;

    setType('expense');
    setWalletId((prev) => prev || wallets[0]?.id || '');
    const firstExpenseCat = categories.find((c) => c.type === 'expense');
    setCategoryId((prev) => prev || firstExpenseCat?.id || '');
    setOccurredAt(toLocalDateTimeInputValue());
    setReceiptBlob(initialReceipt.blob);
    setReceiptPreviewUrl(initialReceipt.dataUrl);
    setReceiptFileName(initialReceipt.fileName);
    setExistingReceiptPath(null);
    void runOcrExtraction(initialReceipt.dataUrl, 'expense');
  }, [open, initialReceipt, wallets, categories, runOcrExtraction]);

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
    setOcrBanner(null);
    try {
      const { blob, dataUrl } = await compressReceiptImage(file, 1280, 0.82);
      setReceiptBlob(blob);
      setReceiptPreviewUrl(dataUrl);
      setReceiptFileName(file.name || 'receipt.jpg');
      await runOcrExtraction(dataUrl, type);
    } catch (err) {
      toast.error((err as Error).message || 'Gagal memproses foto struk.');
      setScanningReceipt(false);
    }
  };

  // Multi-item CRUD helpers
  const handleAddLineItem = () => {
    setLineItems((prev) => [...prev, createEmptyLineItem()]);
  };

  const handleUpdateLineItem = (
    id: string,
    patch: Partial<Pick<EditableLineItem, 'name' | 'amount' | 'qty'>>
  ) => {
    setLineItems((prev) => {
      const next = prev.map((it) => (it.id === id ? { ...it, ...patch } : it));
      if (patch.amount !== undefined && type !== 'transfer') {
        const nextSum = sumLineItems(next);
        setAmount(nextSum);
      }
      return next;
    });
  };

  const handleRemoveLineItem = (id: string) => {
    setLineItems((prev) => {
      const next = prev.filter((it) => it.id !== id);
      if (next.length > 0 && type !== 'transfer') {
        setAmount(sumLineItems(next));
      }
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!walletId) {
      toast.error('Pilih sumber dana terlebih dahulu (tambahkan di Beranda jika kosong).');
      return;
    }
    if (type === 'transfer') {
      if (amount <= 0) {
        toast.error('Masukkan nominal transfer lebih dari 0.');
        return;
      }
      if (!destinationWalletId || destinationWalletId === walletId) {
        toast.error('Pilih sumber dana tujuan yang berbeda.');
        return;
      }
    }

    const isSeparateBatch =
      !editingTx &&
      type !== 'transfer' &&
      saveMode === 'separate' &&
      validItems.length >= 2;

    if (isSeparateBatch) {
      const itemsWithAmount = validItems.filter((it) => it.amount > 0);
      if (itemsWithAmount.length === 0) {
        toast.error('Isi nominal pada minimal satu item.');
        return;
      }
      setSaving(true);
      try {
        if (!user) throw new Error('User belum terdeteksi.');
        let receiptPath = existingReceiptPath;
        if (receiptBlob) {
          receiptPath = await uploadReceiptFile(user.id, receiptBlob, receiptFileName);
        }
        const occurredIso = new Date(occurredAt).toISOString();
        const groupNote = merchant.trim() ? `Grup: ${merchant.trim()}` : '';
        const extraNote = notes.trim();
        const combinedNote = [groupNote, extraNote].filter(Boolean).join(' • ') || null;

        await Promise.all(
          itemsWithAmount.map((it) =>
            createTransaction(user.id, {
              type,
              amount: it.amount,
              wallet_id: walletId,
              destination_wallet_id: null,
              category_id: categoryId || null,
              merchant: it.name.trim() || merchant.trim() || 'Item',
              notes: combinedNote,
              occurred_at: occurredIso,
              receipt_path: receiptPath,
              receipt_url: null,
              ocr_raw: null,
            })
          )
        );
        toast.success(`${itemsWithAmount.length} transaksi sekaligus berhasil disimpan!`);
        await onSaved();
        onClose();
      } catch (err) {
        toast.error((err as Error).message || 'Gagal menyimpan batch transaksi.');
      } finally {
        setSaving(false);
      }
      return;
    }

    const effectiveAmount = amount > 0 ? amount : itemsTotal;
    if (effectiveAmount <= 0) {
      toast.error('Masukkan nominal transaksi lebih dari 0.');
      return;
    }

    setSaving(true);
    try {
      if (!user) throw new Error('User belum terdeteksi.');
      let receiptPath = existingReceiptPath;
      if (receiptBlob) {
        receiptPath = await uploadReceiptFile(user.id, receiptBlob, receiptFileName);
      }

      const structuredItems = type !== 'transfer' ? toReceiptOcrItems(lineItems) : [];
      const mergedOcr: ReceiptOcrResult | null =
        structuredItems.length > 0 || ocrResult
          ? {
              ...(ocrResult || {}),
              amount: effectiveAmount,
              merchant: merchant.trim() || ocrResult?.merchant,
              items: structuredItems.length > 0 ? structuredItems : undefined,
            }
          : null;

      let finalNotes = notes.trim();
      if (structuredItems.length > 0 && !finalNotes) {
        finalNotes = formatLineItemsAsNotes(structuredItems);
      }

      const payload = {
        type,
        amount: effectiveAmount,
        wallet_id: walletId,
        destination_wallet_id: type === 'transfer' ? destinationWalletId : null,
        category_id: type === 'transfer' ? null : categoryId || null,
        merchant: merchant.trim() || null,
        notes: finalNotes || null,
        occurred_at: new Date(occurredAt).toISOString(),
        receipt_path: receiptPath,
        receipt_url: null,
        ocr_raw: mergedOcr,
      };

      if (editingTx) {
        await updateTransaction(editingTx.id, payload);
        toast.success('Transaksi diperbarui!');
      } else {
        await createTransaction(user.id, payload);
        toast.success(
          structuredItems.length > 0
            ? `Transaksi disimpan dengan ${structuredItems.length} rincian item!`
            : 'Transaksi berhasil dicatat!'
        );
      }
      await onSaved();
      onClose();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menyimpan transaksi.');
    } finally {
      setSaving(false);
    }
  };

  const hasMismatchTotal =
    type !== 'transfer' &&
    validItems.length > 0 &&
    itemsTotal > 0 &&
    amount > 0 &&
    amount !== itemsTotal;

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
          <h2 className="text-base font-extrabold text-slate-900">
            {editingTx ? 'Edit Transaksi' : 'Catat Transaksi'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
          >
            <X size={16} />
          </button>
        </div>

        {/* Hidden File Inputs for Camera Fallback & Gallery */}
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
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-sky-50 border border-sky-200/70">
          <button
            type="button"
            onClick={() => setType('expense')}
            className={`h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              type === 'expense'
                ? 'bg-rose-500 text-white shadow-sm'
                : 'text-slate-600'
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
                : 'text-slate-600'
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
                : 'text-slate-600'
            }`}
          >
            <ArrowLeftRight size={14} /> Transfer
          </button>
        </div>

        {/* Receipt Photo / OCR Strip */}
        <div className="rounded-2xl bg-sky-50/80 border border-dashed border-sky-300 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 flex items-center justify-center shrink-0">
                {scanningReceipt ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Sparkles size={16} />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 truncate">
                  {scanningReceipt ? 'Mengekstrak data struk...' : 'Scan / Upload Struk'}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  Otomatis isi form &amp; rincian item (tetap bisa diedit)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={scanningReceipt}
                onClick={() =>
                  onOpenLiveCamera
                    ? onOpenLiveCamera()
                    : cameraInputRef.current?.click()
                }
                className="h-8 px-2.5 rounded-lg bg-sky-600 text-white text-[11px] font-bold flex items-center gap-1"
              >
                <Camera size={13} /> Kamera
              </button>
              <button
                type="button"
                disabled={scanningReceipt}
                onClick={() => galleryInputRef.current?.click()}
                className="h-8 px-2.5 rounded-lg bg-white text-slate-700 border border-sky-200 text-[11px] font-bold flex items-center gap-1"
              >
                <ImagePlus size={13} /> Galeri
              </button>
            </div>
          </div>

          {receiptPreviewUrl && (
            <div className="relative rounded-xl overflow-hidden border border-sky-200 bg-white">
              <img
                src={receiptPreviewUrl}
                alt="Preview Struk"
                className="w-full max-h-36 object-cover"
              />
              <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                <button
                  type="button"
                  disabled={scanningReceipt}
                  onClick={() => void runOcrExtraction(receiptPreviewUrl, type)}
                  title="Ekstrak ulang struk"
                  className="h-6 px-2 rounded-full bg-slate-900/75 text-white text-[10px] font-bold flex items-center gap-1"
                >
                  <RefreshCw size={10} className={scanningReceipt ? 'animate-spin' : ''} /> Scan Ulang
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReceiptPreviewUrl(null);
                    setReceiptBlob(null);
                    setOcrBanner(null);
                  }}
                  className="w-6 h-6 rounded-full bg-slate-900/75 text-white flex items-center justify-center"
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          )}

          {ocrBanner && (
            <div
              className={`rounded-xl px-2.5 py-2 text-[11px] font-semibold flex items-start gap-1.5 ${
                ocrBanner.tone === 'success'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              {ocrBanner.tone === 'success' ? (
                <Check size={13} className="shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={13} className="shrink-0 mt-0.5" />
              )}
              <span>{ocrBanner.text}</span>
            </div>
          )}

          {!receiptPreviewUrl && existingReceiptPath && (
            <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
              <Check size={13} /> Struk sebelumnya sudah tersimpan di brankas privat.
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Merchant / Judul */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">
              {type === 'transfer' ? 'Judul Transfer (Opsional)' : 'Judul / Nama Toko'}
            </label>
            <input
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="Contoh: Belanja Bulanan, Indomaret, Gaji..."
              className="w-full h-10 px-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-semibold focus:outline-none focus:border-sky-500 focus:bg-white"
            />
          </div>

          {/* Multi-Item / Batch Breakdown Section */}
          {type !== 'transfer' && (
            <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <ListPlus size={15} className="text-sky-600 shrink-0" />
                  <span className="text-xs font-extrabold text-slate-800 truncate">
                    Rincian Item ({lineItems.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAddLineItem}
                  className="h-7 px-2.5 rounded-full bg-sky-600 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                >
                  <Plus size={12} /> Tambah Item
                </button>
              </div>

              {lineItems.length === 0 ? (
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Ingin catat banyak item sekaligus (mis. <strong>Ayam 20.000</strong>,{' '}
                  <strong>Telur 10.000</strong>, <strong>Mie 5.000</strong>)? Klik{' '}
                  <strong>+ Tambah Item</strong>.
                </p>
              ) : (
                <div className="space-y-2">
                  {lineItems.map((item, idx) => (
                    <div key={item.id} className="flex items-center gap-1.5">
                      <span className="w-5 text-[10.5px] font-extrabold text-slate-400 text-center shrink-0">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) =>
                          handleUpdateLineItem(item.id, { name: e.target.value })
                        }
                        placeholder="Nama item (mis. Ayam)"
                        className="flex-1 min-w-0 h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold focus:outline-none focus:border-sky-500"
                      />
                      <div className="w-[126px] shrink-0">
                        <AccountingInput
                          size="sm"
                          value={item.amount}
                          onChange={(val) =>
                            handleUpdateLineItem(item.id, { amount: val })
                          }
                          placeholder="0"
                          ariaLabel={`Nominal item ${idx + 1}`}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveLineItem(item.id)}
                        aria-label="Hapus item"
                        className="w-7 h-7 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center shrink-0"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}

                  {/* Summary + Save Mode Toggle */}
                  <div className="pt-2 border-t border-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-500">Total Rincian:</span>
                      <span className="font-mono tabular-nums font-extrabold text-sky-700">
                        {formatIDR(itemsTotal)}
                      </span>
                    </div>

                    {!editingTx && validItems.length >= 2 && (
                      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setSaveMode('grouped')}
                          className={`h-8 px-2 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all ${
                            saveMode === 'grouped'
                              ? 'bg-sky-600 text-white shadow-sm'
                              : 'text-slate-600'
                          }`}
                        >
                          <Layers size={12} /> 1 Transaksi (Gabung)
                        </button>
                        <button
                          type="button"
                          onClick={() => setSaveMode('separate')}
                          className={`h-8 px-2 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all ${
                            saveMode === 'separate'
                              ? 'bg-sky-600 text-white shadow-sm'
                              : 'text-slate-600'
                          }`}
                        >
                          <ListPlus size={12} /> Pisah ({validItems.length})
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Total Amount (hidden only when saving separate batch rows) */}
          {!(
            !editingTx &&
            type !== 'transfer' &&
            saveMode === 'separate' &&
            validItems.length >= 2
          ) && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-600">
                  {lineItems.length > 0 ? 'Total Nominal (Rp)' : 'Nominal (Rp)'}
                </label>
                {hasMismatchTotal && (
                  <button
                    type="button"
                    onClick={() => setAmount(itemsTotal)}
                    className="text-[10.5px] font-bold text-sky-600 hover:underline"
                  >
                    Samakan rincian ({formatIDR(itemsTotal)})
                  </button>
                )}
              </div>
              <AccountingInput
                size="lg"
                value={amount}
                onChange={setAmount}
                placeholder="0"
                ariaLabel="Nominal Transaksi"
              />
              {lineItems.length === 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {quickAmounts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setAmount((prev) => prev + q)}
                      className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200/80 text-[11px] font-bold font-mono tabular-nums"
                    >
                      {formatQuickAmountLabel(q)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Wallet & Category Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600">
                {type === 'transfer' ? 'Dari Sumber Dana' : 'Sumber Dana'}
              </label>
              <FinanceSelect
                value={walletId}
                onChange={setWalletId}
                placeholder="Belum ada sumber dana"
                ariaLabel="Pilih Sumber Dana"
                options={wallets.map((w) => ({
                  value: w.id,
                  label: w.name,
                  dotColor: w.color,
                }))}
              />
            </div>

            {type === 'transfer' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600">
                  Ke Sumber Dana
                </label>
                <FinanceSelect
                  value={destinationWalletId}
                  onChange={setDestinationWalletId}
                  placeholder="Pilih tujuan"
                  ariaLabel="Pilih Sumber Dana Tujuan"
                  options={wallets.map((w) => ({
                    value: w.id,
                    label: w.name,
                    dotColor: w.color,
                  }))}
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-600">
                    Kategori
                  </label>
                  <button
                    type="button"
                    onClick={() => setCatModalOpen(true)}
                    className="text-[11px] font-bold text-sky-600 hover:underline"
                  >
                    + / Edit
                  </button>
                </div>
                <FinanceSelect
                  value={categoryId}
                  onChange={setCategoryId}
                  placeholder="Pilih kategori"
                  ariaLabel="Pilih Kategori"
                  options={filteredCategories.map((c) => ({
                    value: c.id,
                    label: c.name,
                    dotColor: c.color,
                  }))}
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">
              Waktu Transaksi
            </label>
            <input
              type="datetime-local"
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
              className="w-full h-10 px-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-sky-500 focus:bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">
              Catatan (Opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detail tambahan, diskon, metode pembayaran..."
              className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={saving || scanningReceipt}
            className="w-full h-11 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md shadow-slate-900/15"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            <span>
              {editingTx
                ? 'Simpan Perubahan'
                : type !== 'transfer' && saveMode === 'separate' && validItems.length >= 2
                  ? `Simpan ${validItems.filter((it) => it.amount > 0).length} Transaksi`
                  : 'Simpan Transaksi'}
            </span>
          </button>
        </form>
      </div>

      <CategoryFormModal
        open={catModalOpen}
        category={categories.find((c) => c.id === categoryId) || null}
        onClose={() => setCatModalOpen(false)}
        onSaved={onSaved}
      />
    </div>
  );
}
