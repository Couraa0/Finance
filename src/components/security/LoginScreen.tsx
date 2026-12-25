import { useState, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { isSupabaseConfigured } from '@/lib/supabase';

export function LoginScreen() {
  const { signIn, savedAccounts, removeSavedAccount } = useFinanceAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error('Masukkan email dan password akun Supabase.');
      return;
    }
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      toast.success('Login berhasil! Profil & data Anda otomatis dimuat.');
    } catch (err) {
      toast.error((err as Error).message || 'Email atau password salah.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-gradient-to-br from-sky-50 via-white to-sky-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl border border-sky-200/80 dark:border-slate-800 shadow-xl shadow-sky-900/5 p-6 space-y-5">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-sky-400 to-sky-600 text-white flex items-center justify-center shadow-lg shadow-sky-500/30">
            <Wallet size={28} />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Rakha Finance
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Masuk dengan akun Supabase Auth Anda — sistem otomatis mendeteksi profil dan menyesuaikan data &amp; PIN pribadi.
          </p>
        </div>

        {/* Saved Quick Accounts for Fast User Switching */}
        {savedAccounts.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Pilih / Ganti User di Perangkat Ini:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {savedAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className={`inline-flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-full border text-xs transition-colors ${
                    email === acc.email
                      ? 'bg-sky-50 border-sky-400 text-sky-800 dark:bg-sky-950 dark:border-sky-600 dark:text-sky-200'
                      : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setEmail(acc.email)}
                    className="inline-flex items-center gap-1.5 font-bold"
                  >
                    <span
                      className="w-5 h-5 rounded-full text-white text-[10px] font-extrabold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: acc.avatarColor || '#0284c7' }}
                    >
                      {acc.fullName.charAt(0).toUpperCase()}
                    </span>
                    <span className="max-w-[120px] truncate">{acc.fullName}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSavedAccount(acc.id)}
                    aria-label={`Hapus pintasan ${acc.fullName}`}
                    className="w-4 h-4 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-400"
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {!isSupabaseConfigured && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-200">
            Variabel <code className="font-mono font-bold">VITE_SUPABASE_URL</code> dan{' '}
            <code className="font-mono font-bold">VITE_SUPABASE_ANON_KEY</code> belum diatur di{' '}
            <code className="font-mono">.env</code>.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Email Akun
            </label>
            <div className="relative">
              <Mail
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@domain.com"
                autoComplete="email"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Password
            </label>
            <div className="relative">
              <Lock
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="w-full h-11 pl-10 pr-10 rounded-xl bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-sky-600"
                aria-label="Lihat password"
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-sky-600/25 transition-all"
          >
            {submitting ? <Loader2 size={17} className="animate-spin" /> : <ShieldCheck size={17} />}
            <span>{submitting ? 'Mendeteksi Profil...' : 'Masuk & Muat Profil'}</span>
          </button>
        </form>

        <p className="text-center text-[11px] text-slate-400">
          Akun user dikelola via Supabase Auth • Multi-User RLS &amp; PIN 6-Digit
        </p>
      </div>
    </div>
  );
}
