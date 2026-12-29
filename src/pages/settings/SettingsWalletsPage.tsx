import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  EyeOff,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  Smartphone,
  Trash2,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { deleteWallet, updateWallet } from '@/lib/finance-db';
import { formatCompactIDR, formatIDR } from '@/lib/format';
import { SwipeableRow } from '@/components/common/SwipeableRow';
import { WalletFormModal } from '@/components/wallets/WalletFormModal';
import type { FinanceWallet, WalletWithBalance } from '@/types/finance';

const WALLET_TYPE_LABEL: Record<string, string> = {
  salary: 'Gaji',
  savings: 'Tabungan',
  bank: 'Bank',
  ewallet: 'E-Wallet',
  cash: 'Tunai',
};

function WalletIcon({ type }: { type: string }) {
  switch (type) {
    case 'savings':
      return <PiggyBank size={17} />;
    case 'bank':
    case 'salary':
      return <Landmark size={17} />;
    case 'ewallet':
      return <Smartphone size={17} />;
    default:
      return <Wallet size={17} />;
  }
}

export function SettingsWalletsPage() {
  const { hideBalance } = useFinanceAuth();
  const { walletsWithBalance, invalidateAll } = useFinanceData();
  const confirm = useConfirm();

  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<FinanceWallet | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const summary = useMemo(() => {
    let includedTotal = 0;
    let excludedTotal = 0;
    let includedCount = 0;
    let excludedCount = 0;

    for (const w of walletsWithBalance) {
      if (w.is_archived) {
        excludedTotal += w.current_balance;
        excludedCount += 1;
      } else {
        includedTotal += w.current_balance;
        includedCount += 1;
      }
    }

    return { includedTotal, excludedTotal, includedCount, excludedCount };
  }, [walletsWithBalance]);

  const handleToggleInclude = async (w: WalletWithBalance) => {
    const nextExcluded = !w.is_archived;
    setTogglingId(w.id);
    try {
      await updateWallet(w.id, { is_archived: nextExcluded });
      toast.success(
        nextExcluded
          ? `"${w.name}" di-exclude dari Total Balance.`
          : `"${w.name}" di-include ke Total Balance.`
      );
      void invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal memperbarui status sumber dana.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteWallet = async (w: WalletWithBalance) => {
    const ok = await confirm({
      title: 'Hapus Sumber Dana?',
      description: 'Semua transaksi yang terhubung ke sumber dana ini akan ikut terhapus permanen.',
      highlight: w.name,
      confirmText: 'Ya, Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteWallet(w.id);
      toast.success('Sumber dana dihapus.');
      void invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menghapus sumber dana.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Hero Summary Card (Batik motif) */}
      <section className="finora-blue-card rounded-[24px] p-5 text-white space-y-3.5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-65 mix-blend-overlay"
          style={{
            backgroundImage: "url('/assets/batik-card-pattern.svg')",
            backgroundSize: '140px 140px',
            backgroundRepeat: 'repeat',
          }}
        />
        <img
          src="/assets/batik-mega-mendung.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -bottom-2 right-0 w-44 h-auto opacity-80"
        />

        <div className="relative z-10 flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold text-white/85">
              Total Balance (Include)
            </p>
            <p className="text-2xl font-extrabold font-mono tabular-nums leading-none">
              {formatIDR(summary.includedTotal, hideBalance)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingWallet(null);
              setWalletModalOpen(true);
            }}
            className="h-9 px-3.5 rounded-full bg-white text-sky-700 text-xs font-extrabold inline-flex items-center gap-1 shadow-sm shrink-0"
          >
            <Plus size={14} /> Tambah
          </button>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/15 px-3 py-2">
            <p className="text-[9.5px] text-white/75 font-semibold flex items-center gap-1">
              <CheckCircle2 size={10} className="text-emerald-300" /> Include ({summary.includedCount})
            </p>
            <p className="font-mono tabular-nums font-extrabold mt-0.5 truncate">
              {formatCompactIDR(summary.includedTotal, hideBalance)}
            </p>
          </div>
          <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/15 px-3 py-2">
            <p className="text-[9.5px] text-white/75 font-semibold flex items-center gap-1">
              <EyeOff size={10} className="text-amber-300" /> Exclude ({summary.excludedCount})
            </p>
            <p className="font-mono tabular-nums font-extrabold mt-0.5 truncate">
              {formatCompactIDR(summary.excludedTotal, hideBalance)}
            </p>
          </div>
        </div>
      </section>

      {/* Info tip */}
      <p className="text-[11px] text-slate-500 px-1 leading-relaxed">
        Aktifkan <strong>Exclude</strong> pada sumber dana (mis. <strong>Tabungan</strong>) jika ingin saldonya tetap aman tercatat tetapi <strong>tidak dihitung</strong> ke Total Balance di Beranda.
      </p>

      {/* Wallets List */}
      {walletsWithBalance.length === 0 ? (
        <div className="finora-card rounded-[24px] p-6 flex flex-col items-center text-center space-y-3">
          <img
            src="/assets/empty-wallet.svg"
            alt="Sumber Dana Kosong"
            className="w-28 h-22 object-contain"
          />
          <p className="text-xs text-slate-500">
            Belum ada sumber dana. Tambahkan akun Gaji, Bank, E-Wallet, atau Tabungan!
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingWallet(null);
              setWalletModalOpen(true);
            }}
            className="h-9 px-4 rounded-full bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus size={14} /> Tambah Sumber Dana
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {walletsWithBalance.map((w) => {
            const isExcluded = Boolean(w.is_archived);
            return (
              <SwipeableRow
                key={w.id}
                roundedClassName="rounded-2xl"
                leftActions={[
                  {
                    label: isExcluded ? 'Include' : 'Exclude',
                    icon: isExcluded ? <CheckCircle2 size={14} /> : <EyeOff size={14} />,
                    tone: isExcluded ? 'success' : 'warning',
                    onTrigger: () => void handleToggleInclude(w),
                  },
                ]}
                rightActions={[
                  {
                    label: 'Edit',
                    icon: <Pencil size={14} />,
                    tone: 'primary',
                    onTrigger: () => {
                      setEditingWallet(w);
                      setWalletModalOpen(true);
                    },
                  },
                  {
                    label: 'Hapus',
                    icon: <Trash2 size={14} />,
                    tone: 'danger',
                    onTrigger: () => void handleDeleteWallet(w),
                  },
                ]}
              >
                <div
                  className={`finora-card relative overflow-hidden rounded-[22px] p-3.5 space-y-3 ${
                    isExcluded ? 'border-dashed border-amber-300/90 bg-amber-50/25' : ''
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1"
                    style={{
                      backgroundColor: w.color || '#0284c7',
                      opacity: isExcluded ? 0.45 : 0.9,
                    }}
                  />
                  <div className="flex items-center justify-between gap-3 pt-0.5">
                    <div
                      onClick={() => {
                        setEditingWallet(w);
                        setWalletModalOpen(true);
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                    >
                      <div
                        className="w-11 h-11 rounded-full ring-2 ring-white flex items-center justify-center text-white shrink-0 shadow-md"
                        style={{
                          backgroundColor: w.color || '#0284c7',
                          opacity: isExcluded ? 0.72 : 1,
                        }}
                      >
                        <WalletIcon type={w.wallet_type} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-extrabold text-slate-900 truncate">
                            {w.name}
                          </p>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200/70 text-slate-600 shrink-0">
                            {WALLET_TYPE_LABEL[w.wallet_type] || w.wallet_type}
                          </span>
                        </div>
                        <p className="text-xs font-extrabold font-mono tabular-nums text-slate-700 mt-0.5">
                          {formatIDR(w.current_balance, hideBalance)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingWallet(w);
                        setWalletModalOpen(true);
                      }}
                      className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-sky-50 hover:text-sky-600 text-slate-500 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      title="Edit Sumber Dana"
                    >
                      <Pencil size={13} />
                    </button>
                  </div>

                  {/* Quick Include / Exclude Toggle Bar */}
                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-bold inline-flex items-center gap-1.5 ${
                        isExcluded ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {isExcluded ? (
                        <>
                          <EyeOff size={13} /> Dikecualikan dari Total Balance
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={13} /> Masuk hitungan Total Balance
                        </>
                      )}
                    </span>

                    <div className="inline-flex rounded-full bg-slate-100 p-0.5 text-[10.5px] font-extrabold shrink-0">
                      <button
                        type="button"
                        disabled={togglingId === w.id}
                        onClick={() => {
                          if (isExcluded) void handleToggleInclude(w);
                        }}
                        className={`px-2.5 py-1 rounded-full ${
                          !isExcluded
                            ? 'bg-emerald-500 text-white shadow-sm'
                            : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        Include
                      </button>
                      <button
                        type="button"
                        disabled={togglingId === w.id}
                        onClick={() => {
                          if (!isExcluded) void handleToggleInclude(w);
                        }}
                        className={`px-2.5 py-1 rounded-full ${
                          isExcluded
                            ? 'bg-amber-500 text-white shadow-sm'
                            : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        Exclude
                      </button>
                    </div>
                  </div>
                </div>
              </SwipeableRow>
            );
          })}
        </div>
      )}

      <WalletFormModal
        open={walletModalOpen}
        wallet={editingWallet}
        onClose={() => setWalletModalOpen(false)}
        onSaved={invalidateAll}
      />
    </div>
  );
}
