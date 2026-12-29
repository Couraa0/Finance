import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppFooter } from '@/components/common/AppFooter';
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
      toast.error('Masukkan email dan password akun.');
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
    <div className="min-h-dvh finora-auth-canvas relative overflow-hidden flex flex-col justify-between px-5 py-5 pt-safe pb-safe">
      {/* Top Status Capsule Pill (matches reference Image 2 "Connected ●") */}
      <div className="relative z-10 w-full max-w-md mx-auto flex items-center justify-center pt-1">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/95 border border-slate-200/75 shadow-[0_8px_22px_-8px_rgba(15,23,42,0.12)]">
          <span className="text-[11.5px] font-bold text-slate-800">
            RF-V1 Vault Ready
          </span>
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        </div>
      </div>

      {/* Main Mascot + Auth Form */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md mx-auto my-auto py-3 space-y-5"
      >
        {/* Centered 3D Mascot Buddy Welcome */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="relative">
            <div className="w-28 h-28 rounded-[34px] overflow-hidden border-4 border-white shadow-[0_22px_48px_-14px_rgba(40,117,251,0.24)] bg-white">
              <img
                src="/assets/avatars/cielo.jpg"
                alt="RF-V1 Mascot"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="absolute -bottom-1.5 -right-1.5 px-2.5 py-0.5 rounded-full finora-cta-btn text-white text-[9.5px] font-extrabold shadow-md inline-flex items-center gap-1">
              <Sparkles size={10} /> RF-V1
            </span>
          </div>

          <div className="space-y-1 px-2">
            <h1 className="font-display text-[26px] leading-[1.18] font-extrabold tracking-tight text-slate-900">
              Hello, Welcome Back!
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed max-w-[290px] mx-auto font-medium">
              Masuk sekali ke akunmu — selanjutnya buka aplikasi instan dengan PIN 6-digit.
            </p>
          </div>
        </div>

        {/* Clean Airy White Auth Card */}
        <div className="finora-card rounded-[30px] p-5 space-y-4">
          {/* Quick Account Switcher Chips */}
          {savedAccounts.length > 0 && (
            <div className="space-y-2 pb-2 border-b border-slate-100">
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
                          ? 'bg-sky-50 border-sky-500 text-sky-800 ring-2 ring-sky-500/15'
                          : 'bg-slate-50 border-slate-200/90 text-slate-700 hover:border-sky-300'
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
                          className="w-5 h-5 rounded-full object-cover shrink-0"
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
              className="finora-cta-btn w-full h-12 rounded-full disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer mt-1"
            >
              {submitting ? <Loader2 size={17} className="animate-spin" /> : null}
              <span>{submitting ? 'Memverifikasi...' : 'Masuk ke RF-V1'}</span>
              {!submitting && <ArrowRight size={17} />}
            </motion.button>
          </form>
        </div>
      </motion.div>

      <AppFooter className="relative z-10 pt-1" />
    </div>
  );
}
