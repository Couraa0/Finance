import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { resolveProfileAvatar } from '@/lib/avatars';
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
      toast.success('Login berhasil! Seterusnya cukup masuk pakai PIN.');
    } catch (err) {
      toast.error((err as Error).message || 'Email atau password salah.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh finance-canvas flex flex-col justify-between p-5 pt-safe pb-safe">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32 }}
        className="w-full max-w-sm mx-auto my-auto space-y-5"
      >
        {/* Top Brand Row */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
            <Wallet size={16} />
          </div>
          <span className="text-base font-extrabold tracking-tight text-slate-900">
            Rakha Finance
          </span>
        </div>

        {/* Finora-inspired Bold Headline + Cartoon Hero Illustration */}
        <div className="space-y-3">
          <div className="space-y-1">
            <h1 className="text-[26px] leading-[1.15] font-extrabold tracking-tight text-slate-900">
              Take Control of{' '}
              <span className="text-sky-600">Your Finances</span>
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Catat transaksi &amp; foto struk, pantau target tabungan, dan cek laporan bulanan. Cukup login email sekali, seterusnya pakai PIN.
            </p>
          </div>

          <div className="relative rounded-3xl overflow-hidden border border-sky-200/80 bg-white shadow-[0_14px_34px_-16px_rgb(var(--rf-600)/0.32)]">
            <img
              src="/assets/login-banner.jpg"
              alt="Ilustrasi Rakha Finance"
              className="w-full aspect-[16/9] object-cover object-center"
            />
          </div>
        </div>

        {/* Quick Account Switcher Chips */}
        {savedAccounts.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-500">Pilih Profil Tersimpan:</p>
            <div className="flex flex-wrap gap-1.5">
              {savedAccounts.map((acc) => {
                const active = email === acc.email;
                const avatar = resolveProfileAvatar(acc.avatarColor);
                return (
                  <div
                    key={acc.id}
                    className={`inline-flex items-center gap-1.5 pl-1 pr-1.5 py-1 rounded-full border text-xs transition-all ${
                      active
                        ? 'bg-sky-50 border-sky-500 text-sky-800'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setEmail(acc.email)}
                      className="inline-flex items-center gap-1.5 font-bold"
                    >
                      <img
                        src={avatar.src}
                        alt={acc.fullName}
                        className="w-5 h-5 rounded-full object-cover shrink-0"
                      />
                      <span className="max-w-[120px] truncate">{acc.fullName}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSavedAccount(acc.id)}
                      aria-label={`Hapus ${acc.fullName}`}
                      className="w-4 h-4 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-400"
                    >
                      <X size={11} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!isSupabaseConfigured && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
            Variabel <code className="font-mono font-bold">VITE_SUPABASE_URL</code> dan{' '}
            <code className="font-mono font-bold">VITE_SUPABASE_ANON_KEY</code> belum diatur di{' '}
            <code className="font-mono">.env</code>.
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <Mail
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email akun Supabase"
              autoComplete="email"
              className="w-full h-12 pl-11 pr-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-medium focus:outline-none focus:border-sky-500 focus:bg-white transition-all"
            />
          </div>

          <div className="relative">
            <Lock
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type={showPass ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete="current-password"
              className="w-full h-12 pl-11 pr-11 rounded-2xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:bg-white transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-sky-600"
              aria-label="Lihat password"
            >
              {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-full bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-600/25 transition-all"
          >
            {submitting ? <Loader2 size={17} className="animate-spin" /> : null}
            <span>{submitting ? 'Memverifikasi...' : 'Get Started'}</span>
            {!submitting && <ArrowRight size={17} />}
          </motion.button>
        </form>
      </motion.div>
    </div>
  );
}
