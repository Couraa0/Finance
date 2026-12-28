import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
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
    <div className="min-h-dvh finora-auth-canvas relative overflow-hidden flex flex-col justify-between px-5 py-4 pt-safe pb-safe">
      {/* Decorative Ambient Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-sky-300/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 -left-24 w-64 h-64 rounded-full bg-sky-200/25 blur-3xl"
      />

      {/* Top Brand Header */}
      <div className="relative z-10 w-full max-w-md mx-auto flex items-center justify-between pt-1">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl finora-cta-btn text-white flex items-center justify-center">
            <Wallet size={17} strokeWidth={2.3} />
          </div>
          <div>
            <span className="block text-sm font-extrabold tracking-tight text-slate-900 leading-none">
              Rakha Finance
            </span>
            <span className="block text-[10px] font-bold text-slate-400 mt-0.5">
              Personal Wealth Suite
            </span>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 border border-sky-200/80 shadow-sm text-[10px] font-extrabold text-sky-700">
          <ShieldCheck size={12} /> Vault Ready
        </span>
      </div>

      {/* Main Content */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md mx-auto my-auto py-4 space-y-4"
      >
        {/* Hero Visual Banner + Editorial Copy */}
        <div className="space-y-3">
          <div className="relative rounded-[26px] overflow-hidden border border-white shadow-[0_20px_44px_-18px_rgb(var(--rf-700)/0.34)] bg-slate-900">
            <img
              src="/assets/login-banner.jpg"
              alt="Ilustrasi Rakha Finance"
              className="w-full aspect-[16/8.6] object-cover object-center scale-[1.01]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
            <div className="absolute inset-x-3.5 bottom-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/25 text-[10px] font-extrabold text-white">
                <Sparkles size={11} className="text-amber-300" /> AI Struk OCR &amp; Analitik
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950/55 backdrop-blur-md border border-white/15 text-[10px] font-bold text-white/90">
                <Lock size={10} /> 6-Digit PIN
              </span>
            </div>
          </div>

          <div className="px-0.5 space-y-1">
            <h1 className="text-[24px] leading-[1.18] font-extrabold tracking-tight text-slate-900">
              Take Control of{' '}
              <span className="text-sky-600">Your Finances</span>
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Catat transaksi &amp; foto struk otomatis, kelola sumber dana, dan pantau target tabungan. Login sekali, selanjutnya buka instan pakai PIN.
            </p>
          </div>
        </div>

        {/* Elevated Glass Auth Card */}
        <div className="finora-card rounded-[28px] p-4 sm:p-5 space-y-4">
          {/* Quick Account Switcher Chips */}
          {savedAccounts.length > 0 && (
            <div className="space-y-2 pb-1 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
                  Akun Tersimpan
                </p>
                <span className="text-[10px] font-semibold text-sky-600">
                  Ketuk untuk isi cepat
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {savedAccounts.map((acc) => {
                  const active = email === acc.email;
                  const avatar = resolveProfileAvatar(acc.avatarColor);
                  return (
                    <div
                      key={acc.id}
                      className={`inline-flex items-center gap-1.5 pl-1 pr-1.5 py-1 rounded-full border text-xs transition-all ${
                        active
                          ? 'bg-sky-50 border-sky-500 text-sky-800 ring-2 ring-sky-500/15 shadow-sm'
                          : 'bg-slate-50/90 border-slate-200/90 text-slate-700 hover:border-sky-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setEmail(acc.email)}
                        className="inline-flex items-center gap-1.5 font-bold cursor-pointer"
                      >
                        <img
                          src={avatar.src}
                          alt={acc.fullName}
                          className="w-5 h-5 rounded-full object-cover shrink-0 ring-1 ring-black/5"
                        />
                        <span className="max-w-[120px] truncate">{acc.fullName}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSavedAccount(acc.id)}
                        aria-label={`Hapus ${acc.fullName}`}
                        className="w-4 h-4 rounded-full hover:bg-rose-100 hover:text-rose-600 flex items-center justify-center text-slate-400 transition-colors"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!isSupabaseConfigured && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200/90 p-3 text-xs text-amber-800 leading-relaxed">
              Variabel <code className="font-mono font-bold">VITE_SUPABASE_URL</code> dan{' '}
              <code className="font-mono font-bold">VITE_SUPABASE_ANON_KEY</code> belum diatur di{' '}
              <code className="font-mono">.env</code>.
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold text-slate-600 pl-1">
                Email Akun
              </label>
              <div className="relative group">
                <Mail
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-sky-600 transition-colors"
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  autoComplete="email"
                  className="finora-input w-full h-12 pl-11 pr-4 rounded-2xl text-sm font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-normal"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold text-slate-600 pl-1">
                Password
              </label>
              <div className="relative group">
                <Lock
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-sky-600 transition-colors"
                />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password akun"
                  autoComplete="current-password"
                  className="finora-input w-full h-12 pl-11 pr-11 rounded-2xl text-sm font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-normal"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-sky-600 transition-colors"
                  aria-label="Lihat password"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <motion.button
              whileTap={{ scale: 0.985 }}
              type="submit"
              disabled={submitting}
              className="finora-cta-btn w-full h-12 rounded-2xl disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer mt-1"
            >
              {submitting ? <Loader2 size={17} className="animate-spin" /> : null}
              <span>{submitting ? 'Memverifikasi Brankas...' : 'Masuk ke Brankas'}</span>
              {!submitting && <ArrowRight size={17} />}
            </motion.button>
          </form>
        </div>
      </motion.div>

      {/* Security & Copyright Footer */}
      <footer className="relative z-10 text-center text-[11px] font-semibold text-slate-400 pt-1">
        Enkripsi PIN SHA-256 &bull; &copy; {new Date().getFullYear()} M Rakha Syamputra
      </footer>
    </div>
  );
}
