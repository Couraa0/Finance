import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Clock,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Repeat,
  ShieldCheck,
  Tag,
  Trash2,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import {
  createCategory,
  createRecurringRule,
  deleteCategory,
  deleteRecurringRule,
  updateCategory,
} from '@/lib/finance-db';
import { formatDateID, formatIDR, parseNumericInput } from '@/lib/format';
import type { CategoryType, RecurringFrequency } from '@/types/finance';

export function SettingsPage() {
  const {
    user,
    profile,
    updateProfile,
    changePin,
    autoLockMinutes,
    setAutoLockMinutes,
    theme,
    setThemePreference,
    lockNow,
    switchUser,
  } = useFinanceAuth();
  const { categories, wallets, recurringRules, invalidateAll } = useFinanceData();

  // Profile State
  const [profileName, setProfileName] = useState(profile?.full_name || '');
  const [profileColor, setProfileColor] = useState(profile?.avatar_color || '#0284c7');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (profile) {
      setProfileName(profile.full_name);
      setProfileColor(profile.avatar_color || '#0284c7');
    }
  }, [profile]);

  // Change PIN State
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [changingPin, setChangingPin] = useState(false);

  // Add Category State
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<CategoryType>('expense');
  const [catBudget, setCatBudget] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  // Add Recurring Rule State
  const [ruleTitle, setRuleTitle] = useState('');
  const [ruleType, setRuleType] = useState<CategoryType>('expense');
  const [ruleAmount, setRuleAmount] = useState('');
  const [ruleWalletId, setRuleWalletId] = useState(wallets[0]?.id || '');
  const [ruleFreq, setRuleFreq] = useState<RecurringFrequency>('monthly');
  const [ruleDueDate, setRuleDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [savingRule, setSavingRule] = useState(false);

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
        avatar_color: profileColor,
      });
      toast.success('Profil pengguna diperbarui!');
    } catch (err) {
      toast.error((err as Error).message || 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim() || !user) return;
    setSavingCat(true);
    try {
      await createCategory(user.id, {
        name: catName.trim(),
        type: catType,
        icon: 'tag',
        color: catType === 'income' ? '#10b981' : '#0284c7',
        monthly_budget: catType === 'expense' ? parseNumericInput(catBudget) : 0,
        is_default: false,
        sort_order: 99,
      });
      toast.success('Kategori ditambahkan!');
      setCatName('');
      setCatBudget('');
      await invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal membuat kategori.');
    } finally {
      setSavingCat(false);
    }
  };

  const handleUpdateBudget = async (catId: string, raw: string) => {
    const val = parseNumericInput(raw);
    try {
      await updateCategory(catId, { monthly_budget: val });
      toast.success('Budget bulanan disimpan.');
      await invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal memperbarui budget.');
    }
  };

  const handleAddRecurring = async (e: FormEvent) => {
    e.preventDefault();
    const amt = parseNumericInput(ruleAmount);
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
      setRuleAmount('');
      await invalidateAll();
    } catch (err) {
      toast.error((err as Error).message || 'Gagal menyimpan jadwal rutin.');
    } finally {
      setSavingRule(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 0. Profil Pengguna & Ganti User */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-10 h-10 rounded-xl text-white flex items-center justify-center font-extrabold text-sm shrink-0"
              style={{ backgroundColor: profileColor }}
            >
              {(profileName || user?.email || 'P').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                <UserIcon size={14} className="text-sky-600" /> Profil Pengguna
              </h2>
              <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void switchUser()}
            className="h-8 px-3 rounded-lg bg-sky-50 dark:bg-slate-800 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 shrink-0"
          >
            <Users size={13} /> Ganti User
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-2.5 pt-1">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Nama profil tampilan"
              className="flex-1 h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-semibold"
            />
            <button
              type="submit"
              disabled={savingProfile}
              className="h-10 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shrink-0 flex items-center gap-1"
            >
              {savingProfile ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              <span>Simpan</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500">Warna Avatar:</span>
            {['#0284c7', '#059669', '#8b5cf6', '#f59e0b', '#ec4899'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setProfileColor(c)}
                className={`w-6 h-6 rounded-full ${
                  profileColor === c ? 'ring-2 ring-offset-2 ring-sky-500 scale-110' : ''
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Pilih warna avatar ${c}`}
              />
            ))}
          </div>
        </form>
      </section>

      {/* 1. Ubah PIN & Auto-Lock */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-4 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950 text-sky-600 flex items-center justify-center">
              <KeyRound size={16} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Keamanan &amp; Ubah PIN
              </h2>
              <p className="text-[11px] text-slate-500">PIN 6 digit di-hash SHA-256</p>
            </div>
          </div>
          <button
            type="button"
            onClick={lockNow}
            className="h-8 px-3 rounded-lg bg-sky-50 dark:bg-slate-800 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center gap-1"
          >
            <Lock size={13} /> Kunci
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
              className="h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs text-center font-mono font-bold tracking-widest"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="PIN Baru"
              className="h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs text-center font-mono font-bold tracking-widest"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="Ulangi"
              className="h-10 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs text-center font-mono font-bold tracking-widest"
            />
          </div>
          <button
            type="submit"
            disabled={changingPin}
            className="w-full h-10 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            {changingPin ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            <span>Simpan PIN Baru</span>
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <Clock size={14} className="text-sky-500" />
            <span>Kunci Otomatis (Auto-Lock)</span>
          </div>
          <select
            value={autoLockMinutes}
            onChange={(e) => void setAutoLockMinutes(Number(e.target.value))}
            className="h-9 px-2.5 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-bold"
          >
            <option value={1}>1 Menit</option>
            <option value={5}>5 Menit</option>
            <option value={15}>15 Menit</option>
            <option value={30}>30 Menit</option>
            <option value={0}>Nonaktif</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-600 dark:text-slate-300">Preferensi Tema</span>
          <select
            value={theme}
            onChange={(e) => void setThemePreference(e.target.value as 'light' | 'dark' | 'system')}
            className="h-9 px-2.5 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-bold"
          >
            <option value="light">Terang (Sky Blue)</option>
            <option value="dark">Gelap</option>
            <option value="system">Ikuti Sistem</option>
          </select>
        </div>
      </section>

      {/* 2. Kategori & Budget Bulanan */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950 text-sky-600 flex items-center justify-center">
            <Tag size={16} />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Kategori &amp; Budget Bulanan
            </h2>
            <p className="text-[11px] text-slate-500">Atur limit pengeluaran bulanan per kategori</p>
          </div>
        </div>

        <form onSubmit={handleAddCategory} className="grid grid-cols-12 gap-2">
          <input
            type="text"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Nama kategori baru"
            className="col-span-5 h-9 px-2.5 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs"
          />
          <select
            value={catType}
            onChange={(e) => setCatType(e.target.value as CategoryType)}
            className="col-span-3 h-9 px-2 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs"
          >
            <option value="expense">Keluar</option>
            <option value="income">Masuk</option>
          </select>
          <input
            type="text"
            inputMode="numeric"
            value={catBudget}
            onChange={(e) => setCatBudget(e.target.value)}
            disabled={catType !== 'expense'}
            placeholder="Budget"
            className="col-span-3 h-9 px-2 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs disabled:opacity-40"
          />
          <button
            type="submit"
            disabled={savingCat}
            className="col-span-1 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center"
            title="Tambah Kategori"
          >
            <Plus size={15} />
          </button>
        </form>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
          {categories.map((c) => (
            <div key={c.id} className="py-2 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-slate-800 dark:text-white truncate">{c.name}</p>
                <p className="text-[10px] text-slate-400">
                  {c.type === 'income'
                    ? 'Pemasukan'
                    : c.monthly_budget > 0
                      ? `Budget: ${formatIDR(c.monthly_budget)}`
                      : 'Tanpa limit budget'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {c.type === 'expense' && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = window.prompt(
                        `Budget bulanan untuk "${c.name}" (Rp, isi 0 untuk nonaktif):`,
                        String(c.monthly_budget || 0)
                      );
                      if (next !== null) void handleUpdateBudget(c.id, next);
                    }}
                    className="px-2 py-1 rounded-lg bg-sky-50 dark:bg-slate-800 text-sky-600 text-[11px] font-bold"
                  >
                    Budget
                  </button>
                )}
                {!c.is_default && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCategory(c.id);
                      await invalidateAll();
                    }}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Jadwal Rutin / Tagihan Bulanan */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950 text-sky-600 flex items-center justify-center">
            <Repeat size={16} />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Pemasukan &amp; Tagihan Rutin
            </h2>
            <p className="text-[11px] text-slate-500">Gaji bulanan, internet, cicilan, dll.</p>
          </div>
        </div>

        <form onSubmit={handleAddRecurring} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={ruleTitle}
              onChange={(e) => setRuleTitle(e.target.value)}
              placeholder="Gaji Bulanan / WiFi"
              className="h-9 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs"
            />
            <input
              type="text"
              inputMode="numeric"
              value={ruleAmount ? parseNumericInput(ruleAmount).toLocaleString('id-ID') : ''}
              onChange={(e) => setRuleAmount(e.target.value)}
              placeholder="Nominal (Rp)"
              className="h-9 px-3 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-mono font-bold"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as CategoryType)}
              className="h-9 px-2 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs"
            >
              <option value="expense">Tagihan Keluar</option>
              <option value="income">Gaji / Masuk</option>
            </select>
            <select
              value={ruleFreq}
              onChange={(e) => setRuleFreq(e.target.value as RecurringFrequency)}
              className="h-9 px-2 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs"
            >
              <option value="monthly">Bulanan</option>
              <option value="weekly">Mingguan</option>
            </select>
            <input
              type="date"
              value={ruleDueDate}
              onChange={(e) => setRuleDueDate(e.target.value)}
              className="h-9 px-2 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-[11px]"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={ruleWalletId}
              onChange={(e) => setRuleWalletId(e.target.value)}
              className="flex-1 h-9 px-2.5 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={savingRule || wallets.length === 0}
              className="h-9 px-4 rounded-xl bg-sky-600 text-white text-xs font-bold disabled:opacity-40"
            >
              Tambah
            </button>
          </div>
        </form>

        {recurringRules.length > 0 && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recurringRules.map((r) => (
              <div key={r.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-slate-800 dark:text-white truncate">{r.title}</p>
                  <p className="text-[10px] text-slate-400">
                    {formatIDR(r.amount)} • Berikutnya {formatDateID(r.next_due_date)}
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
            ))}
          </div>
        )}
      </section>

      {/* 4. Info Sinkronisasi Admin Portofolio & Keluar Akun */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <ShieldCheck size={16} className="text-emerald-500 shrink-0" />
          <span>
            Akun aktif: <strong>{user?.email}</strong>
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <Globe size={14} className="text-sky-500 shrink-0" />
          <span>
            Report keuangan tersimpan di Supabase view{' '}
            <code className="font-mono font-bold">finance_monthly_summary</code> untuk integrasi
            Admin Portofolio (<code className="font-mono">mrakha.my.id</code>).
          </span>
        </div>
        <button
          type="button"
          onClick={() => void switchUser()}
          className="w-full h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 border border-rose-200 dark:border-rose-800 text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <Users size={15} /> Ganti User / Keluar Akun
        </button>
      </section>
    </div>
  );
}
