import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  Loader2,
  Pencil,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { useConfirm } from '@/components/common/ConfirmDialog';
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
import { getCategoryIcon } from '@/lib/category-icons';
import { FinanceSelect } from '@/components/common/FinanceSelect';
import { SwipeableRow } from '@/components/common/SwipeableRow';
import type { FinanceTransaction, TransactionType } from '@/types/finance';

interface TransactionsPageProps {
  onEditTransaction: (tx: FinanceTransaction) => void;
}

function getDateGroupLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const key = (dt: Date) =>
    `${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}`;
  if (key(d) === key(today)) return 'Hari Ini';
  if (key(d) === key(yesterday)) return 'Kemarin';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function TransactionsPage({ onEditTransaction }: TransactionsPageProps) {
  const { hideBalance } = useFinanceAuth();
  const confirm = useConfirm();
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
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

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
      const catName = t.category_id ? catMap.get(t.category_id)?.name || '' : '';
      const wName = walletMap.get(t.wallet_id) || '';
      return (
        (t.merchant || '').toLowerCase().includes(q) ||
        (t.notes || '').toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q) ||
        wName.toLowerCase().includes(q)
      );
    });
  }, [transactions, typeFilter, walletFilter, monthFilter, search, catMap, walletMap]);

  const groupedByDate = useMemo(() => {
    const groups: Array<{ label: string; items: FinanceTransaction[] }> = [];
    for (const tx of filtered) {
      const label = getDateGroupLabel(tx.occurred_at);
      const last = groups[groups.length - 1];
      if (last && last.label === label) {
        last.items.push(tx);
      } else {
        groups.push({ label, items: [tx] });
      }
    }
    return groups;
  }, [filtered]);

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
    const ok = await confirm({
      title: 'Hapus Transaksi?',
      description: 'Data transaksi ini akan dihapus secara permanen dari riwayat dan saldo.',
      highlight: `${tx.merchant || 'Transaksi'} • ${formatIDR(tx.amount)}`,
      confirmText: 'Ya, Hapus',
      tone: 'danger',
    });
    if (!ok) return;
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
    <div className="space-y-4">
      {/* Filter Card (Finora style) */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari merchant, catatan, atau kategori..."
              className="w-full h-10 pl-9 pr-3 rounded-full bg-slate-100/80 border border-slate-200/70 text-xs focus:outline-none focus:border-sky-500 focus:bg-white"
            />
          </div>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
            title="Export CSV"
            className="h-10 px-3.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-40"
          >
            <Download size={14} /> CSV
          </button>
        </div>

        {/* Pill Type Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'income', label: 'Income' },
              { id: 'expense', label: 'Expenses' },
              { id: 'transfer', label: 'Transfer' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTypeFilter(t.id)}
              className={`h-8 px-4 rounded-full text-xs font-bold transition-all shrink-0 ${
                typeFilter === t.id
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Wallet & Month Filters (Custom FinanceSelect) */}
        <div className="grid grid-cols-2 gap-2">
          <FinanceSelect
            compact
            value={walletFilter}
            onChange={setWalletFilter}
            ariaLabel="Filter Sumber Dana"
            options={[
              { value: 'all', label: 'Semua Sumber Dana' },
              ...wallets.map((w) => ({
                value: w.id,
                label: w.name,
                dotColor: w.color,
              })),
            ]}
          />

          <FinanceSelect
            compact
            value={monthFilter}
            onChange={setMonthFilter}
            ariaLabel="Filter Bulan"
            options={[
              { value: 'all', label: 'Semua Bulan' },
              ...monthOptions.map((m) => ({
                value: m,
                label: formatMonthLabel(m),
              })),
            ]}
          />
        </div>
      </div>

      {/* Grouped Transaction List (Swipe kanan = Edit, Swipe kiri = Edit / Hapus) */}
      {groupedByDate.length > 0 && (
        <p className="text-[10.5px] text-slate-400 px-0.5">
          Tips: Geser kiri/kanan pada item transaksi untuk Edit atau Hapus cepat.
        </p>
      )}
      {groupedByDate.length === 0 ? (
        <div className="finora-card rounded-2xl p-6 flex flex-col items-center text-center space-y-2">
          <img
            src="/assets/receipt-scan.svg"
            alt="Scan Struk"
            className="w-36 h-26 object-contain"
          />
          <p className="text-xs text-slate-500">
            Tidak ada transaksi yang cocok dengan filter ini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => (
            <div key={group.label} className="space-y-2">
              <h3 className="text-xs font-extrabold text-slate-500 px-0.5">
                {group.label}
              </h3>

              <div className="space-y-2">
                {group.items.map((tx) => {
                  const cat = tx.category_id ? catMap.get(tx.category_id) : undefined;
                  const CatIcon =
                    tx.type === 'transfer' ? ArrowLeftRight : getCategoryIcon(cat?.icon);
                  const iconBg =
                    tx.type === 'transfer'
                      ? '#0284c7'
                      : cat?.color || (tx.type === 'income' ? '#059669' : '#e11d48');

                  const title =
                    tx.merchant ||
                    cat?.name ||
                    (tx.type === 'transfer' ? 'Transfer Saldo' : 'Transaksi');
                  const sub =
                    tx.type === 'transfer'
                      ? `${walletMap.get(tx.wallet_id) || '-'} → ${
                          walletMap.get(tx.destination_wallet_id || '') || '-'
                        }`
                      : `${cat?.name || 'Umum'} • ${walletMap.get(tx.wallet_id) || '-'}`;

                  const timeStr = new Date(tx.occurred_at).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <SwipeableRow
                      key={tx.id}
                      leftActions={[
                        {
                          label: 'Edit',
                          icon: <Pencil size={14} />,
                          tone: 'primary',
                          onTrigger: () => onEditTransaction(tx),
                        },
                      ]}
                      rightActions={[
                        {
                          label: 'Edit',
                          icon: <Pencil size={14} />,
                          tone: 'primary',
                          onTrigger: () => onEditTransaction(tx),
                        },
                        {
                          label: 'Hapus',
                          icon: <Trash2 size={14} />,
                          tone: 'danger',
                          onTrigger: () => void handleDelete(tx),
                        },
                      ]}
                    >
                      <button
                        type="button"
                        onClick={() => void openDetail(tx)}
                        className="w-full text-left finora-card flex items-center justify-between gap-3 p-3 rounded-2xl hover:border-sky-300 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: `${iconBg}18`,
                              color: iconBg,
                            }}
                          >
                            <CatIcon size={17} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-extrabold text-slate-900 truncate">
                                {title}
                              </p>
                              {tx.receipt_path && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[10px] font-bold shrink-0">
                                  <Receipt size={10} /> Struk
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 truncate">{sub}</p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p
                            className={`text-xs font-extrabold font-mono tabular-nums ${
                              tx.type === 'income'
                                ? 'text-emerald-600'
                                : tx.type === 'transfer'
                                  ? 'text-sky-600'
                                  : 'text-slate-900'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                            {formatIDR(tx.amount, hideBalance)}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5">{timeStr}</p>
                        </div>
                      </button>
                    </SwipeableRow>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {detailTx && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setDetailTx(null)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl p-5 pb-safe space-y-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Detail Transaksi
              </h3>
              <button
                type="button"
                onClick={() => setDetailTx(null)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X size={16} />
              </button>
            </div>

            <div className="finora-blue-card rounded-2xl p-4 text-center text-white space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                {detailTx.type === 'income'
                  ? 'Pemasukan'
                  : detailTx.type === 'transfer'
                    ? 'Transfer Saldo'
                    : 'Pengeluaran'}
              </p>
              <p className="text-2xl font-extrabold font-mono tabular-nums">
                {formatIDR(detailTx.amount)}
              </p>
              <p className="text-xs text-white/80">{formatDateTimeID(detailTx.occurred_at)}</p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Sumber Dana</span>
                <strong>
                  {walletMap.get(detailTx.wallet_id) || '-'}
                  {detailTx.type === 'transfer' && detailTx.destination_wallet_id
                    ? ` → ${walletMap.get(detailTx.destination_wallet_id) || '-'}`
                    : ''}
                </strong>
              </div>
              {detailTx.type !== 'transfer' && (
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Kategori</span>
                  <strong>
                    {detailTx.category_id ? catMap.get(detailTx.category_id)?.name || '-' : 'Umum'}
                  </strong>
                </div>
              )}
              {detailTx.merchant && (
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Merchant / Judul</span>
                  <strong>{detailTx.merchant}</strong>
                </div>
              )}
              {detailTx.ocr_raw?.items && detailTx.ocr_raw.items.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <span className="text-slate-500 font-bold block">
                    Rincian Item ({detailTx.ocr_raw.items.length})
                  </span>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 divide-y divide-slate-200/60 overflow-hidden">
                    {detailTx.ocr_raw.items.map((it, i) => (
                      <div
                        key={`${it.name}-${i}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-slate-700 truncate">
                          {it.qty && it.qty > 1 ? `${it.qty}x ` : ''}
                          {it.name}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-slate-900 shrink-0">
                          {formatIDR(it.price || 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detailTx.notes && (
                <div className="pt-1">
                  <span className="text-slate-500 block mb-1">Catatan</span>
                  <p className="p-2.5 rounded-xl bg-slate-50 whitespace-pre-line">
                    {detailTx.notes}
                  </p>
                </div>
              )}
            </div>

            {detailTx.receipt_path && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold flex items-center gap-1.5">
                  <Receipt size={14} className="text-sky-600" /> Foto Struk ({formatDateID(detailTx.occurred_at)})
                </p>
                {loadingReceipt ? (
                  <div className="h-32 rounded-2xl bg-slate-100 flex items-center justify-center">
                    <Loader2 size={20} className="animate-spin text-sky-600" />
                  </div>
                ) : signedReceiptUrl ? (
                  <a href={signedReceiptUrl} target="_blank" rel="noreferrer" className="block">
                    <img
                      src={signedReceiptUrl}
                      alt="Foto Struk"
                      className="w-full max-h-64 object-contain rounded-2xl border border-slate-200 bg-slate-50"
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
                className="h-11 px-4 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold flex items-center gap-1.5"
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
                className="flex-1 h-11 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold flex items-center justify-center gap-1.5"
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
