import { useEffect, useState } from 'react';

export interface AppFooterProps {
  className?: string;
  now?: Date;
}

export function getCopyrightYear(now: Date = new Date()): number {
  return now.getFullYear();
}

export function AppFooter({ className = '', now }: AppFooterProps) {
  const [liveYear, setLiveYear] = useState(() => getCopyrightYear());

  useEffect(() => {
    if (now) return;

    const syncYear = () => {
      const latest = getCopyrightYear();
      setLiveYear((prev) => (prev === latest ? prev : latest));
    };

    syncYear();

    // Jika sedang tanggal 31 Desember, jadwalkan 1x timer tepat saat pergantian tahun pukul 00:00 waktu lokal
    let midnightTimer: number | undefined;
    const current = new Date();
    if (current.getMonth() === 11 && current.getDate() === 31) {
      const nextYearMidnight = new Date(current.getFullYear() + 1, 0, 1, 0, 0, 0, 50).getTime();
      const msUntilNewYear = Math.max(50, nextYearMidnight - current.getTime());
      midnightTimer = window.setTimeout(syncYear, msUntilNewYear);
    }

    window.addEventListener('focus', syncYear);
    document.addEventListener('visibilitychange', syncYear);
    return () => {
      if (midnightTimer !== undefined) {
        window.clearTimeout(midnightTimer);
      }
      window.removeEventListener('focus', syncYear);
      document.removeEventListener('visibilitychange', syncYear);
    };
  }, [now, liveYear]);

  const year = now ? getCopyrightYear(now) : getCopyrightYear();

  return (
    <footer
      data-testid="app-footer"
      className={`w-full text-center text-[11px] font-semibold tracking-tight text-slate-400 select-none no-print ${className}`.trim()}
    >
      &copy; {year} M Rakha Syamputra
    </footer>
  );
}
