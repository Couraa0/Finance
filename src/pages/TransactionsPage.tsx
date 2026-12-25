import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  Loader2,
  Pencil,
  Receipt,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { deleteTransaction, getReceiptSignedUrl } from '@/lib/finance-db';
import {
  formatDateID,
  formatDateTimeID,
  formatIDR,
  formatMonthLabel,
  getMonthKey,
  shiftMonthKey,
} from '@/lib/format';
import { buildTransactionsCSV } from '@/lib/reports';
import type { FinanceTransaction, TransactionType } from '@/types/finance';

interface TransactionsPageProps {
  onEditTransaction: (tx: FinanceTransaction) => void;
}

export function TransactionsPage({ onEditTransaction }: TransactionsPageProps) {
  const { hideBalance } = useFinanceAuth();
  const { transactions, wallets, categories, invalidateAll } = useFinanceData();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [walletFilter, setWalletFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');

  const [detailTx, setDetailTx] = useState<FinanceTransaction | null>(null);
  const [signedReceiptUrl, setSignedReceiptUrl] = useState<string | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const monthOptions = useMemo(() => {
    const keys = new Set<string>([getMonthKey(), shiftMonthKey(getMonthKey(), -1)]);
    for (const t of transactions) keys.add(getMonthKey(t.occurred_at));
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (
        walletFilter !== 'all' &&
        t.wallet_id !== walletFilter &&
        t.destination_wallet_id !== walletFilter
      ) {
        return false;
      }
      if (monthFilter !== 'all' && getMonthKey(t.occurred_at) !== monthFilter) return false;
      if (!q) return true;
      const catName = t.category_id ? catMap.get(t.category_id) || '' : '';
      const wName = walletMap.get(t.wallet_id) || '';
      return (
        (t.merchant || '').toLowerCase().includes(q) ||
        (t.notes || '').toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q) ||
        wName.toLowerCase().includes(q)
      );
    });
  }, [transactions, typeFilter, walletFilter, monthFilter, search, catMap, walletMap]);

  const openDetail = async (tx: FinanceTransaction) => {
    setDetailTx(tx);
    setSignedReceiptUrl(null);
    if (tx.receipt_path) {
      setLoadingReceipt(true);
      const url = await getReceiptSignedUrl(tx.receipt_path);
      setSignedReceiptUrl(url);
      setLoadingReceipt(false);
    }
  };

  const handleDelete = async (tx: FinanceTransaction) => {
    if (!window.confirm('Hapus transaksi ini secara permanen?')) return;
    setDeleting(true);
    try {
      await deleteTransaction(tx.id, tx.receipt_path);
      toast.success('Transaksi dihapus.');
      setDetailTx(null);
      await invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menghapus transaksi.');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCSV = () => {
    const csv = buildTransactionsCSV(filtered, wallets, categories);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rakha_finance_transaksi_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('File CSV transaksi diunduh!');
  };

  return (
    <div className="space-y-3.5">
      {/* Filter Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-3.5 space-y-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari toko, catatan, atau kategori..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-xs focus:outline-none focus:border-sky-500"
            />
          </div>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
            title="Export CSV"
            className="h-10 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-xs font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-40"
          >
            <Download size={14} /> CSV
          </button>
        </div>

        {/* Type Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-sky-50 dark:bg-slate-800">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'expense', label: 'Keluar' },
              { id: 'income', label: 'Masuk' },
              { id: 'transfer', label: 'Transfer' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTypeFilter(t.id)}
              className={`h-8 rounded-lg text-[11px] font-bold transition-all ${
                typeFilter === t.id
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Wallet & Month Dropdowns */}
        <div className="grid grid-cols-2 gap-2">
          <select
            value={walletFilter}
            onChange={(e) => setWalletFilter(e.target.value)}
            className="h-9 px-2.5 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-xs font-semibold"
          >
            <option value="all">Semua Sumber Dana</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="h-9 px-2.5 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-xs font-semibold"
          >
            <option value="all">Semua Bulan</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Transaction List */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 divide-y divide-sky-100 dark:divide-slate-800 overflow-hidden shadow-sm">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Tidak ada transaksi yang sesuai filter.
          </div>
        ) : (
          filtered.map((tx) => {
            const title =
              tx.merchant ||
              (tx.category_id ? catMap.get(tx.category_id) : null) ||
              (tx.type === 'transfer' ? 'Transfer Saldo' : 'Transaksi');
            const sub =
              tx.type === 'transfer'
                ? `${walletMap.get(tx.wallet_id) || '-'} → ${
                    walletMap.get(tx.destination_wallet_id || '') || '-'
                  }`
                : `${walletMap.get(tx.wallet_id) || '-'} • ${
                    tx.category_id ? catMap.get(tx.category_id) || 'Tanpa Kategori' : 'Umum'
                  }`;

            return (
              <button
                key={tx.id}
                type="button"
                onClick={() => void openDetail(tx)}
                className="w-full text-left flex items-center justify-between gap-3 p-3.5 hover:bg-sky-50/60 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      tx.type === 'income'
                        ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                        : tx.type === 'transfer'
                          ? 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400'
                          : 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'
                    }`}
                  >
                    {tx.type === 'income' ? (
                      <TrendingUp size={17} />
                    ) : tx.type === 'transfer' ? (
                      <ArrowLeftRight size={17} />
                    ) : (
                      <TrendingDown size={17} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {title}
                      </p>
                      {tx.receipt_path && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 text-[10px] font-bold shrink-0">
                          <Receipt size={10} /> Struk
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">{sub}</p>
                    <p className="text-[10px] text-slate-400">{formatDateID(tx.occurred_at)}</p>
                  </div>
                </div>

                <p
                  className={`text-xs font-extrabold font-mono shrink-0 ${
                    tx.type === 'income'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : tx.type === 'transfer'
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                  {formatIDR(tx.amount, hideBalance)}
                </p>
              </button>
            );
          })
        )}
      </div>

      {/* Transaction Detail Modal + Signed Receipt Viewer */}
      {detailTx && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setDetailTx(null)}
        >
          <div
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-sky-200 dark:border-slate-800 shadow-2xl p-5 pb-safe space-y-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Detail Transaksi
              </h3>
              <button
                type="button"
                onClick={() => setDetailTx(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500"
              >
                <X size={16} />
              </button>
            </div>

            <div className="rounded-2xl bg-sky-50/70 dark:bg-slate-800 p-4 text-center space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {detailTx.type === 'income'
                  ? 'Pemasukan'
                  : detailTx.type === 'transfer'
                    ? 'Transfer Saldo'
                    : 'Pengeluaran'}
              </p>
              <p
                className={`text-2xl font-extrabold font-mono ${
                  detailTx.type === 'income'
                    ? 'text-emerald-600'
                    : detailTx.type === 'transfer'
                      ? 'text-sky-600'
                      : 'text-rose-600'
                }`}
              >
                {formatIDR(detailTx.amount)}
              </p>
              <p className="text-xs text-slate-500">{formatDateTimeID(detailTx.occurred_at)}</p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Sumber Dana</span>
                <strong className="text-slate-800 dark:text-white">
                  {walletMap.get(detailTx.wallet_id) || '-'}
                  {detailTx.type === 'transfer' && detailTx.destination_wallet_id
                    ? ` → ${walletMap.get(detailTx.destination_wallet_id) || '-'}`
                    : ''}
                </strong>
              </div>
              {detailTx.type !== 'transfer' && (
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Kategori</span>
                  <strong className="text-slate-800 dark:text-white">
                    {detailTx.category_id ? catMap.get(detailTx.category_id) || '-' : 'Umum'}
                  </strong>
                </div>
              )}
              {detailTx.merchant && (
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Merchant / Judul</span>
                  <strong className="text-slate-800 dark:text-white">{detailTx.merchant}</strong>
                </div>
              )}
              {detailTx.notes && (
                <div className="pt-1">
                  <span className="text-slate-500 block mb-1">Catatan</span>
                  <p className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    {detailTx.notes}
                  </p>
                </div>
              )}
            </div>

            {detailTx.receipt_path && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Receipt size={14} className="text-sky-600" /> Foto Struk Tersimpan
                </p>
                {loadingReceipt ? (
                  <div className="h-32 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                    <Loader2 size={20} className="animate-spin text-sky-600" />
                  </div>
                ) : signedReceiptUrl ? (
                  <a href={signedReceiptUrl} target="_blank" rel="noreferrer" className="block">
                    <img
                      src={signedReceiptUrl}
                      alt="Foto Struk"
                      className="w-full max-h-64 object-contain rounded-2xl border border-sky-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </a>
                ) : (
                  <p className="text-xs text-slate-400">Tidak dapat memuat preview foto struk.</p>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => handleDelete(detailTx)}
                className="h-11 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 border border-rose-200 dark:border-rose-800 text-xs font-bold flex items-center gap-1.5"
              >
                <Trash2 size={15} /> Hapus
              </button>
              <button
                type="button"
                onClick={() => {
                  const tx = detailTx;
                  setDetailTx(null);
                  onEditTransaction(tx);
                }}
                className="flex-1 h-11 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold flex items-center justify-center gap-1.5"
              >
                <Pencil size={15} /> Edit Transaksi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
