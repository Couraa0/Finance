import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Clock,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Repeat,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { createRecurringRule, deleteCategory, deleteRecurringRule } from '@/lib/finance-db';
import { formatDateID, formatIDR, getMonthKey } from '@/lib/format';
import { buildMonthlyReport } from '@/lib/reports';
import { getCategoryIcon } from '@/lib/category-icons';
import { AVATAR_PRESETS, resolveProfileAvatar } from '@/lib/avatars';
import { APP_THEMES } from '@/lib/themes';
import { AccountingInput } from '@/components/common/AccountingInput';
import { FinanceSelect } from '@/components/common/FinanceSelect';
import { SwipeableRow } from '@/components/common/SwipeableRow';
import { MonthlyBudgetModal } from '@/components/reports/MonthlyBudgetModal';
import type { CategoryType, FinanceCategory, RecurringFrequency, ThemePreference } from '@/types/finance';
import { CategoryFormModal } from '@/components/categories/CategoryFormModal';

export function SettingsPage() {
  const {
    user,
    profile,
    updateProfile,
    changePin,
    autoLockMinutes,
    setAutoLockMinutes,
    monthlyBudgetLimit,
    theme,
    setThemePreference,
    lockNow,
    switchUser,
  } = useFinanceAuth();
  const { categories, wallets, transactions, goals, recurringRules, invalidateAll } =
    useFinanceData();

  const [profileName, setProfileName] = useState(profile?.full_name || '');
  const [selectedAvatar, setSelectedAvatar] = useState(
    resolveProfileAvatar(profile?.avatar_color).id
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [changingPin, setChangingPin] = useState(false);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<FinanceCategory | null>(null);
  const [catTab, setCatTab] = useState<CategoryType>('expense');
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);

  const [ruleTitle, setRuleTitle] = useState('');
  const [ruleType, setRuleType] = useState<CategoryType>('expense');
  const [ruleAmount, setRuleAmount] = useState<number>(0);
  const [ruleWalletId, setRuleWalletId] = useState(wallets[0]?.id || '');
  const [ruleFreq, setRuleFreq] = useState<RecurringFrequency>('monthly');
  const [ruleDueDate, setRuleDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [savingRule, setSavingRule] = useState(false);

  useEffect(() => {
    if (profile) {
      setProfileName(profile.full_name);
      setSelectedAvatar(resolveProfileAvatar(profile.avatar_color).id);
    }
  }, [profile]);

  const activeAvatar = resolveProfileAvatar(selectedAvatar);
  const savedAvatarId = resolveProfileAvatar(profile?.avatar_color).id;
  const hasProfileChanges =
    selectedAvatar !== savedAvatarId ||
    profileName.trim() !== (profile?.full_name || '');

  const currentMonthReport = useMemo(
    () => buildMonthlyReport(transactions, categories, getMonthKey()),
    [transactions, categories]
  );

  const categoryBudgetSum = useMemo(
    () =>
      categories
        .filter((c) => c.type === 'expense')
        .reduce((s, c) => s + (Number(c.monthly_budget) || 0), 0),
    [categories]
  );

  const healthScore = useMemo(() => {
    const report = currentMonthReport;
    let score = 60;
    if (report.savingsRatePct >= 20) score += 25;
    else if (report.savingsRatePct > 0) score += 12;
    if (goals.length > 0) score += 10;
    if (wallets.length > 0) score += 5;
    return Math.min(100, Math.max(25, score));
  }, [currentMonthReport, goals.length, wallets.length]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === catTab),
    [categories, catTab]
  );

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) {
      toast.error('Nama profil tidak boleh kosong.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        full_name: profileName.trim(),
        avatar_color: selectedAvatar,
      });
      toast.success('Profil & avatar diperbarui!');
    } catch (err) {
      toast.error((err as Error).message || 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteCategory = async (c: FinanceCategory) => {
    if (!window.confirm(`Hapus kategori "${c.name}"?`)) return;
    try {
      await deleteCategory(c.id);
      toast.success(`Kategori "${c.name}" dihapus.`);
      await invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menghapus kategori.');
    }
  };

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

  const handleAddRecurring = async (e: FormEvent) => {
    e.preventDefault();
    const amt = ruleAmount;
    const targetWallet = ruleWalletId || wallets[0]?.id;
    if (!ruleTitle.trim() || amt <= 0 || !targetWallet || !user) {
      toast.error('Lengkapi judul, nominal, dan sumber dana.');
      return;
    }
    setSavingRule(true);
    try {
      await createRecurringRule(user.id, {
        title: ruleTitle.trim(),
        type: ruleType,
        amount: amt,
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
      {/* 0. Centered Cartoon Profile Header (Finora Screen #8 style) */}
      <section className="flex flex-col items-center text-center pt-1 pb-2 space-y-2">
        <div className="w-20 h-20 rounded-full overflow-hidden border-4 border-sky-100 shadow-md bg-sky-50">
          <img
            src={activeAvatar.src}
            alt={activeAvatar.label}
            className="w-full h-full object-cover"
          />
        </div>
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            {profile?.full_name || user?.email?.split('@')[0] || 'Pengguna'}
          </h2>
          <p className="text-xs text-slate-500">{user?.email}</p>
        </div>
      </section>

      {/* Financial Health Theme Card */}
      <section className="finora-blue-card rounded-[22px] p-4 text-white flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-white/80">Your Financial Health</p>
          <p className="text-lg font-extrabold mt-0.5">
            {healthScore >= 80 ? 'Excellent ✨' : healthScore >= 60 ? 'Good Progress' : 'Keep Going'}
          </p>
        </div>
        <div className="w-14 h-14 rounded-full border-4 border-white/30 bg-white/10 flex items-center justify-center shrink-0">
          <span className="text-sm font-extrabold font-mono tabular-nums">{healthScore}%</span>
        </div>
      </section>

      {/* 1. Edit Profil & Ganti User */}
      <section className="finora-card rounded-[22px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            Profil Pengguna
          </h3>
          <button
            type="button"
            onClick={() => void switchUser()}
            className="h-8 px-3 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold flex items-center gap-1"
          >
            <Users size={13} /> Ganti User
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-2.5">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Nama profil tampilan"
              className="flex-1 h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:border-sky-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={savingProfile}
              className="h-10 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1"
            >
              {savingProfile ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              Simpan
            </button>
          </div>
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-500">
                Pilih Avatar Lucu:
              </span>
              {hasProfileChanges && (
                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-700">
                  Klik Simpan untuk menerapkan
                </span>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {AVATAR_PRESETS.map((av) => {
                const isSelected = selectedAvatar === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setSelectedAvatar(av.id)}
                    className={`flex flex-col items-center gap-1 p-2 rounded-2xl border transition-all ${
                      isSelected
                        ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-500/20'
                        : 'bg-slate-50/70 border-slate-200/80 hover:border-sky-300'
                    }`}
                  >
                    <img
                      src={av.src}
                      alt={av.label}
                      className="w-11 h-11 rounded-full object-cover shadow-sm"
                    />
                    <span
                      className={`text-[10.5px] font-bold ${
                        isSelected ? 'text-sky-700' : 'text-slate-500'
                      }`}
                    >
                      {av.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </section>

      {/* 2. Kelola & Edit Kategori (Full Edit Support) */}
      <section className="finora-card rounded-[22px] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Tag size={15} />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Kelola Kategori
              </h3>
              <p className="text-[11px] text-slate-500">Edit nama, ikon, warna &amp; budget</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingCategory(null);
              setCatModalOpen(true);
            }}
            className="h-8 px-3 rounded-full bg-sky-600 text-white text-xs font-bold flex items-center gap-1"
          >
            <Plus size={13} /> Tambah
          </button>
        </div>

        {/* Monthly Budget Utama Setting */}
        <div className="finora-soft-box rounded-2xl p-3 flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="font-bold text-slate-800">Monthly Budget Utama</p>
            <p className="text-[11px] text-slate-500 font-mono tabular-nums">
              {monthlyBudgetLimit > 0
                ? formatIDR(monthlyBudgetLimit)
                : categoryBudgetSum > 0
                  ? `Ikuti total kategori (${formatIDR(categoryBudgetSum)})`
                  : 'Belum diatur'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBudgetModalOpen(true)}
            className="h-8 px-3 rounded-full bg-white border border-sky-200 text-sky-700 font-extrabold text-[11px] shrink-0"
          >
            Atur Nominal
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100">
          <button
            type="button"
            onClick={() => setCatTab('expense')}
            className={`h-8 rounded-lg text-xs font-bold transition-all ${
              catTab === 'expense'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600'
            }`}
          >
            Pengeluaran
          </button>
          <button
            type="button"
            onClick={() => setCatTab('income')}
            className={`h-8 rounded-lg text-xs font-bold transition-all ${
              catTab === 'income'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600'
            }`}
          >
            Pemasukan
          </button>
        </div>

        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
          {filteredCategories.map((c) => {
            const CatIcon = getCategoryIcon(c.icon);
            return (
              <SwipeableRow
                key={c.id}
                roundedClassName="rounded-xl"
                leftActions={[
                  {
                    label: 'Edit',
                    icon: <Pencil size={13} />,
                    tone: 'primary',
                    onTrigger: () => {
                      setEditingCategory(c);
                      setCatModalOpen(true);
                    },
                  },
                ]}
                rightActions={[
                  {
                    label: 'Hapus',
                    icon: <Trash2 size={13} />,
                    tone: 'danger',
                    onTrigger: () => void handleDeleteCategory(c),
                  },
                ]}
              >
                <div className="py-2 px-2 bg-white rounded-xl border border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${c.color || '#0284c7'}18`,
                        color: c.color || '#0284c7',
                      }}
                    >
                      <CatIcon size={14} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 truncate">{c.name}</p>
                      <p className="text-[10.5px] text-slate-400">
                        {c.type === 'income'
                          ? 'Pemasukan'
                          : c.monthly_budget > 0
                            ? `Budget: ${formatIDR(c.monthly_budget)}/bln`
                            : 'Tanpa limit budget'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(c);
                      setCatModalOpen(true);
                    }}
                    className="h-8 px-2.5 rounded-lg bg-slate-100 hover:bg-sky-50 hover:text-sky-600 text-slate-600 font-bold text-[11px] flex items-center gap-1 shrink-0"
                  >
                    <Pencil size={12} /> Edit
                  </button>
                </div>
              </SwipeableRow>
            );
          })}
        </div>
      </section>

      {/* 3. Keamanan & Ubah PIN */}
      <section className="finora-card rounded-[22px] p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <KeyRound size={15} />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Keamanan &amp; Ubah PIN
              </h3>
              <p className="text-[11px] text-slate-500">Ubah PIN 6 digit kapan saja</p>
            </div>
          </div>
          <button
            type="button"
            onClick={lockNow}
            className="h-8 px-3 rounded-full bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1"
          >
            <Lock size={12} /> Kunci
          </button>
        </div>

        <form onSubmit={handleChangePin} className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={oldPin}
              onChange={(e) => setOldPin(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="PIN Lama"
              className="h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-center font-mono font-bold tracking-widest focus:outline-none focus:border-sky-500 focus:bg-white"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="PIN Baru"
              className="h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-center font-mono font-bold tracking-widest focus:outline-none focus:border-sky-500 focus:bg-white"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="Ulangi"
              className="h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-center font-mono font-bold tracking-widest focus:outline-none focus:border-sky-500 focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={changingPin}
            className="w-full h-10 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            {changingPin ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            Simpan PIN Baru
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
          <span className="flex items-center gap-1.5 text-slate-600 shrink-0">
            <Clock size={14} className="text-sky-500" /> Auto-Lock
          </span>
          <div className="w-36">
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
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">Tema Warna Aplikasi</span>
            <span className="text-[11px] font-semibold text-slate-400">
              {APP_THEMES.find((t) => t.id === theme)?.label || 'Biru'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {APP_THEMES.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    void setThemePreference(t.id as ThemePreference);
                    toast.success(`Tema warna diubah ke ${t.label}!`);
                  }}
                  className={`flex items-center justify-center gap-1.5 h-10 rounded-xl border text-xs font-bold transition-all ${
                    active
                      ? 'bg-sky-50 border-sky-500 text-sky-700 ring-2 ring-sky-500/20'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                    style={{ backgroundColor: t.swatch }}
                  />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Pemasukan & Tagihan Rutin */}
      <section className="finora-card rounded-[22px] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Repeat size={15} />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Pemasukan &amp; Tagihan Rutin
            </h3>
            <p className="text-[11px] text-slate-500">Gaji, WiFi, atau cicilan berkala</p>
          </div>
        </div>

        <form onSubmit={handleAddRecurring} className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={ruleTitle}
              onChange={(e) => setRuleTitle(e.target.value)}
              placeholder="Gaji Bulanan / WiFi"
              className="h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-sky-500 focus:bg-white"
            />
            <AccountingInput
              size="sm"
              value={ruleAmount}
              onChange={setRuleAmount}
              placeholder="Nominal"
              ariaLabel="Nominal Jadwal Rutin"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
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
            <input
              type="date"
              value={ruleDueDate}
              onChange={(e) => setRuleDueDate(e.target.value)}
              className="h-9 px-2 rounded-2xl bg-slate-50/90 border border-slate-200/80 text-[11px] font-bold"
            />
          </div>
          <div className="flex gap-2">
            <div className="flex-1 min-w-0">
              <FinanceSelect
                compact
                value={ruleWalletId}
                onChange={setRuleWalletId}
                placeholder="Pilih Sumber Dana"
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
              className="h-9 px-4 rounded-2xl bg-sky-600 text-white text-xs font-bold disabled:opacity-40"
            >
              Tambah
            </button>
          </div>
        </form>

        {recurringRules.length > 0 && (
          <div className="space-y-1.5">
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
                      await deleteRecurringRule(r.id);
                      await invalidateAll();
                    },
                  },
                ]}
              >
                <div className="py-2 px-2.5 bg-white rounded-xl border border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{r.title}</p>
                    <p className="text-[10px] text-slate-400 font-mono tabular-nums">
                      {formatIDR(r.amount)} • {formatDateID(r.next_due_date)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteRecurringRule(r.id);
                      await invalidateAll();
                    }}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </SwipeableRow>
            ))}
          </div>
        )}
      </section>

      <button
        type="button"
        onClick={() => void switchUser()}
        className="w-full h-11 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-xs font-extrabold flex items-center justify-center gap-1.5"
      >
        <Users size={15} /> Ganti User / Log Out
      </button>

      <CategoryFormModal
        open={catModalOpen}
        category={editingCategory}
        onClose={() => setCatModalOpen(false)}
        onSaved={invalidateAll}
      />

      <MonthlyBudgetModal
        open={budgetModalOpen}
        currentSpent={currentMonthReport.totalExpense}
        categoryBudgetSum={categoryBudgetSum}
        onClose={() => setBudgetModalOpen(false)}
      />
    </div>
  );
}
