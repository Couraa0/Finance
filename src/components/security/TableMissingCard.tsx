import { useState } from 'react';
import { AlertTriangle, Check, Copy, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

export function TableMissingCard({ onRetry }: { onRetry: () => void }) {
  const [copied, setCopied] = useState(false);

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText('supabase/migrations/001_finance_schema.sql');
      setCopied(true);
      toast.success('Path file SQL disalin! Jalankan isi file tersebut di Supabase SQL Editor.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Gagal menyalin teks.');
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-[#f0f7ff] dark:bg-slate-950">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl border border-amber-200 dark:border-amber-800 p-6 space-y-4 shadow-lg">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center">
          <AlertTriangle size={24} />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Schema Database Belum Dijalankan
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Tabel keuangan (<code className="font-mono font-bold">finance_settings</code>,{' '}
            <code className="font-mono font-bold">finance_wallets</code>, dll.) belum tersedia di Supabase Anda.
            Jalankan file SQL migrasi di <strong>Supabase SQL Editor</strong> terlebih dahulu:
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono">
          <span className="truncate">supabase/migrations/001_finance_schema.sql</span>
          <button
            type="button"
            onClick={handleCopyPath}
            className="shrink-0 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-[11px] font-sans font-bold flex items-center gap-1"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? 'Disalin' : 'Salin'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onRetry}
          className="w-full h-11 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm flex items-center justify-center gap-2"
        >
          <RefreshCw size={16} />
          <span>Cek Kembali Database</span>
        </button>
      </div>
    </div>
  );
}
