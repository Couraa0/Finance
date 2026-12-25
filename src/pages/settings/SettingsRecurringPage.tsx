import { useState, type FormEvent } from 'react';
import { Loader2, Plus, Repeat, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { createRecurringRule, deleteRecurringRule } from '@/lib/finance-db';
import { formatDateID, formatIDR } from '@/lib/format';
import { AccountingInput } from '@/components/common/AccountingInput';
import { FinanceSelect } from '@/components/common/FinanceSelect';
import { SwipeableRow } from '@/components/common/SwipeableRow';
import type { CategoryType, RecurringFrequency } from '@/types/finance';

export function SettingsRecurringPage() {
  const { user } = useFinanceAuth();
  const confirm = useConfirm();
  const { wallets, recurringRules, invalidateAll } = useFinanceData();

  const [ruleTitle, setRuleTitle] = useState('');
  const [ruleType, setRuleType] = useState<CategoryType>('expense');
  const [ruleAmount, setRuleAmount] = useState<number>(0);
  const [ruleWalletId, setRuleWalletId] = useState(wallets[0]?.id || '');
  const [ruleFreq, setRuleFreq] = useState<RecurringFrequency>('monthly');
  const [ruleDueDate, setRuleDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [savingRule, setSavingRule] = useState(false);

  const handleAddRecurring = async (e: FormEvent) => {
    e.preventDefault();
    const targetWallet = ruleWalletId || wallets[0]?.id;
    if (!ruleTitle.trim() || ruleAmount <= 0 || !targetWallet || !user) {
      toast.error('Lengkapi judul, nominal, dan sumber dana.');
      return;
    }
    setSavingRule(true);
    try {
      await createRecurringRule(user.id, {
        title: ruleTitle.trim(),
        type: ruleType,
        amount: ruleAmount,
        wallet_id: targetWallet,
        frequency: ruleFreq,
        day_of_month: Number(ruleDueDate.slice(8, 10)) || 1,
        next_due_date: ruleDueDate,
        is_active: true,
      });
      toast.success('Jadwal transaksi rutin ditambahkan!');
      setRuleTitle('');
      setRuleAmount(0);
      await invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menyimpan jadwal rutin.');
    } finally {
      setSavingRule(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Add Recurring Rule Form */}
      <section className="finora-card rounded-[24px] p-4 space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Plus size={16} />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Tambah Jadwal Rutin
            </h2>
            <p className="text-[11px] text-slate-500">
              Gaji, WiFi, kos, atau langganan berkala
            </p>
          </div>
        </div>

        <form onSubmit={handleAddRecurring} className="space-y-2.5">
          <input
            type="text"
            value={ruleTitle}
            onChange={(e) => setRuleTitle(e.target.value)}
            placeholder="Contoh: Gaji Bulanan, Tagihan WiFi..."
            className="w-full h-10 px-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:border-sky-500 focus:bg-white"
          />

          <AccountingInput
            size="md"
            value={ruleAmount}
            onChange={setRuleAmount}
            placeholder="Nominal"
            ariaLabel="Nominal Jadwal Rutin"
          />

          <div className="grid grid-cols-2 gap-2">
            <FinanceSelect
              compact
              value={ruleType}
              onChange={(v) => setRuleType(v as CategoryType)}
              ariaLabel="Jenis Jadwal Rutin"
              options={[
                { value: 'expense', label: 'Tagihan', dotColor: '#e11d48' },
                { value: 'income', label: 'Pemasukan', dotColor: '#059669' },
              ]}
            />
            <FinanceSelect
              compact
              value={ruleFreq}
              onChange={(v) => setRuleFreq(v as RecurringFrequency)}
              ariaLabel="Frekuensi Jadwal Rutin"
              options={[
                { value: 'monthly', label: 'Bulanan' },
                { value: 'weekly', label: 'Mingguan' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={ruleDueDate}
              onChange={(e) => setRuleDueDate(e.target.value)}
              className="h-9 px-3 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] font-bold focus:outline-none focus:border-sky-500 focus:bg-white"
            />
            <FinanceSelect
              compact
              value={ruleWalletId}
              onChange={setRuleWalletId}
              placeholder="Sumber Dana"
              ariaLabel="Sumber Dana Jadwal Rutin"
              options={wallets.map((w) => ({
                value: w.id,
                label: w.name,
                dotColor: w.color,
              }))}
            />
          </div>

          <button
            type="submit"
            disabled={savingRule || wallets.length === 0}
            className="w-full h-11 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            {savingRule ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            <span>Simpan Jadwal Rutin</span>
          </button>
        </form>
      </section>

      {/* Active Rules List */}
      <section className="finora-card rounded-[24px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Repeat size={15} className="text-sky-600" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Jadwal Aktif ({recurringRules.length})
            </h3>
          </div>
        </div>

        {recurringRules.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-4">
            Belum ada jadwal transaksi rutin.
          </p>
        ) : (
          <div className="space-y-2">
            {recurringRules.map((r) => (
              <SwipeableRow
                key={r.id}
                roundedClassName="rounded-xl"
                rightActions={[
                  {
                    label: 'Hapus',
                    icon: <Trash2 size={13} />,
                    tone: 'danger',
                    onTrigger: async () => {
                      const ok = await confirm({
                        title: 'Hapus Jadwal Rutin?',
                        description: 'Jadwal otomatis ini akan dihapus dari daftar pengingat.',
                        highlight: r.title,
                        confirmText: 'Ya, Hapus',
                        tone: 'danger',
                      });
                      if (!ok) return;
                      await deleteRecurringRule(r.id);
                      await invalidateAll();
                    },
                  },
                ]}
              >
                <div className="py-2.5 px-3 bg-white rounded-xl border border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          r.type === 'income' ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                      <p className="font-bold text-slate-900 truncate">{r.title}</p>
                    </div>
                    <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                      {formatIDR(r.amount)} • {r.frequency === 'monthly' ? 'Bulanan' : 'Mingguan'} •{' '}
                      {formatDateID(r.next_due_date)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Hapus Jadwal Rutin?',
                        description: 'Jadwal otomatis ini akan dihapus dari daftar pengingat.',
                        highlight: r.title,
                        confirmText: 'Ya, Hapus',
                        tone: 'danger',
                      });
                      if (!ok) return;
                      await deleteRecurringRule(r.id);
                      await invalidateAll();
                    }}
                    className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0"
                    title="Hapus jadwal"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </SwipeableRow>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
