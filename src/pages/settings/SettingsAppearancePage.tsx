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
      <section className="finora-blue-card rounded-[26px] p-5 text-white space-y-3 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 mix-blend-overlay"
          style={{
            backgroundImage: "url('/assets/batik-card-pattern.svg')",
            backgroundSize: '140px 140px',
          }}
        />
        <img
          src="/assets/batik-mega-mendung.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -bottom-2 right-0 w-44 h-auto opacity-80"
        />

        <div className="relative z-10 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/25 text-[11px] font-extrabold">
            <Palette size={12} /> Tema Aktif: {activeTheme.label}
          </span>
          <span
            className="w-5 h-5 rounded-full border-2 border-white shadow-sm"
            style={{ backgroundColor: activeTheme.swatch }}
          />
        </div>
        <div className="relative z-10">
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-white/80">
            Total Net Balance
          </p>
          <p className="text-2xl font-extrabold font-mono tabular-nums mt-0.5">
            Rp 12.500.000
          </p>
        </div>
        <div className="relative z-10 flex items-center gap-2 pt-0.5">
          <span className="px-3 py-1 rounded-full bg-white text-sky-700 text-[11px] font-extrabold shadow-sm">
            Tombol Utama
          </span>
          <span className="px-3 py-1 rounded-full bg-white/20 border border-white/25 text-[11px] font-semibold">
            Lencana Aksen
          </span>
        </div>
      </section>

      {/* Theme Choices */}
      <section className="finora-card rounded-[26px] p-4 space-y-3.5">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Pilih Aksen Warna</h2>
          <p className="text-[11px] text-slate-500">
            Kanvas aplikasi tetap cerah dan bersih, seluruh aksen serta kartu menyesuaikan tema pilihanmu.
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
                className={`rounded-2xl p-3.5 border text-left transition-all space-y-3 cursor-pointer ${
                  active
                    ? 'bg-sky-50/90 border-sky-500 ring-2 ring-sky-500/20 shadow-sm'
                    : 'bg-slate-50/70 border-slate-200/90 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className="w-11 h-11 rounded-2xl shadow-sm border border-black/10"
                    style={{
                      background: `linear-gradient(135deg, ${t.darkHex}, ${t.swatch}, ${t.lightHex})`,
                    }}
                  />
                  {active && (
                    <span className="w-6 h-6 rounded-full finora-cta-btn text-white flex items-center justify-center">
                      <Check size={13} strokeWidth={3} />
                    </span>
                  )}
                </div>
                <div>
                  <p className={`text-sm font-extrabold ${active ? 'text-sky-700' : 'text-slate-900'}`}>
                    {t.label}
                  </p>
                  <p className="text-[10.5px] text-slate-400 font-mono uppercase">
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
