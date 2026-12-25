import { Check, Palette } from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { APP_THEMES } from '@/lib/themes';
import type { ThemePreference } from '@/types/finance';

export function SettingsAppearancePage() {
  const { theme, setThemePreference } = useFinanceAuth();
  const activeTheme = APP_THEMES.find((t) => t.id === theme) || APP_THEMES[0];

  return (
    <div className="space-y-4">
      {/* Live Mini Preview */}
      <section className="finora-blue-card rounded-[24px] p-5 text-white space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm text-[11px] font-bold">
            <Palette size={12} /> Preview Tema: {activeTheme.label}
          </span>
          <span
            className="w-5 h-5 rounded-full border-2 border-white shadow-sm"
            style={{ backgroundColor: activeTheme.swatch }}
          />
        </div>
        <div>
          <p className="text-[11px] text-white/80">Total Balance</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums">
            Rp 12.500.000
          </p>
        </div>
        <div className="flex items-center gap-2 pt-0.5">
          <span className="px-3 py-1 rounded-full bg-white text-sky-700 text-[11px] font-extrabold">
            Tombol Utama
          </span>
          <span className="px-3 py-1 rounded-full bg-white/20 border border-white/25 text-[11px] font-semibold">
            Lencana Aksen
          </span>
        </div>
      </section>

      {/* Theme Choices */}
      <section className="finora-card rounded-[24px] p-4 space-y-3">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Pilih Tema Warna</h2>
          <p className="text-[11px] text-slate-500">
            Latar belakang tetap putih bersih, hanya aksen warna aplikasi yang berubah.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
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
                className={`rounded-2xl p-3.5 border text-left transition-all space-y-3 ${
                  active
                    ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-500/20'
                    : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className="w-10 h-10 rounded-xl shadow-sm border border-black/10"
                    style={{
                      background: `linear-gradient(135deg, ${t.swatch}, ${t.lightHex})`,
                    }}
                  />
                  {active && (
                    <span className="w-6 h-6 rounded-full bg-sky-600 text-white flex items-center justify-center shadow-sm">
                      <Check size={13} strokeWidth={3} />
                    </span>
                  )}
                </div>
                <div>
                  <p className={`text-sm font-extrabold ${active ? 'text-sky-700' : 'text-slate-900'}`}>
                    {t.label}
                  </p>
                  <p className="text-[10.5px] text-slate-500 font-mono uppercase">
                    {t.swatch}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
