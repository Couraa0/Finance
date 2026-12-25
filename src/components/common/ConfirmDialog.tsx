import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, HelpCircle, Trash2, X } from 'lucide-react';

export interface ConfirmOptions {
  title: string;
  description: string;
  highlight?: string;
  confirmText?: string;
  cancelText?: string;
  tone?: 'danger' | 'warning' | 'primary';
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setState({
        cancelText: 'Batal',
        confirmText: options.tone === 'danger' ? 'Ya, Hapus' : 'Lanjutkan',
        tone: 'danger',
        ...options,
      });
    });
  }, []);

  const handleClose = useCallback((accepted: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setState(null);
    if (resolve) resolve(accepted);
  }, []);

  const tone = state?.tone || 'danger';
  const Icon =
    tone === 'danger' ? Trash2 : tone === 'warning' ? AlertTriangle : HelpCircle;

  const iconBgClass =
    tone === 'danger'
      ? 'bg-rose-50 text-rose-600 ring-8 ring-rose-50/70 border border-rose-200/80'
      : tone === 'warning'
        ? 'bg-amber-50 text-amber-600 ring-8 ring-amber-50/70 border border-amber-200/80'
        : 'bg-sky-50 text-sky-600 ring-8 ring-sky-50/70 border border-sky-200/80';

  const confirmBtnClass =
    tone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/25'
      : tone === 'warning'
        ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-md shadow-amber-500/25'
        : 'bg-sky-600 hover:bg-sky-700 text-white shadow-md shadow-slate-900/15';

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AnimatePresence>
        {state && (
          <motion.div
            key="confirm-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => handleClose(false)}
            className="fixed inset-0 z-[100] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
          >
            <motion.div
              key="confirm-card"
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-xs sm:max-w-sm bg-white rounded-[28px] border border-slate-200 shadow-2xl p-6 text-center space-y-4 overflow-hidden"
            >
              {/* Decorative top pattern strip */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-1.5 ${
                  tone === 'danger'
                    ? 'bg-gradient-to-r from-rose-400 via-rose-500 to-rose-600'
                    : tone === 'warning'
                      ? 'bg-gradient-to-r from-amber-300 via-amber-500 to-orange-500'
                      : 'bg-gradient-to-r from-sky-400 via-sky-500 to-sky-700'
                }`}
              />

              <button
                type="button"
                onClick={() => handleClose(false)}
                aria-label="Tutup dialog"
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors"
              >
                <X size={15} />
              </button>

              <div className="pt-2 flex justify-center">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${iconBgClass}`}>
                  <Icon size={24} strokeWidth={2.2} />
                </div>
              </div>

              <div className="space-y-1.5">
                <h3
                  id="confirm-dialog-title"
                  className="text-base font-extrabold text-slate-900"
                >
                  {state.title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-500">
                  {state.description}
                </p>
                {state.highlight && (
                  <div className="pt-1">
                    <span className="inline-block max-w-full truncate px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-extrabold text-slate-800">
                      {state.highlight}
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => handleClose(false)}
                  className="h-11 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold transition-colors"
                >
                  {state.cancelText}
                </button>
                <button
                  type="button"
                  onClick={() => handleClose(true)}
                  className={`h-11 rounded-2xl text-xs font-extrabold transition-all active:scale-[0.98] ${confirmBtnClass}`}
                >
                  {state.confirmText}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm harus dipakai di dalam <ConfirmProvider>');
  }
  return ctx;
}
