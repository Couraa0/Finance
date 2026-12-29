import { motion } from 'framer-motion';
import { AppFooter } from '@/components/common/AppFooter';
import { BrandMark } from '@/components/common/BrandMark';

interface VaultLoadingScreenProps {
  subtitle?: string;
}

export function VaultLoadingScreen({
  subtitle = 'Menyiapkan profil & brankas pintar...',
}: VaultLoadingScreenProps) {
  return (
    <div className="min-h-dvh finora-auth-canvas relative overflow-hidden flex flex-col items-center justify-between px-6 py-8 pt-safe pb-safe select-none">
      {/* Multi-layered Ambient Pastel Aurora Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-sky-300/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-sky-200/30 blur-3xl"
      />

      {/* Top Spacer */}
      <div className="h-6" aria-hidden="true" />

      {/* Center RF-V1 3D Mascot Circular Emblem + Liquid Progress Bar */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="relative z-10 flex flex-col items-center text-center"
      >
        <div className="relative w-32 h-32 flex items-center justify-center mb-5">
          {/* Ambient Core Pulse */}
          <div
            aria-hidden="true"
            className="absolute inset-4 rounded-full bg-sky-400/25 blur-2xl animate-pulse"
          />

          {/* Outer Slow Dashed Precision Ring */}
          <svg
            viewBox="0 0 120 120"
            className="absolute inset-0 w-full h-full animate-threads-orbit-slow"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="60"
              cy="60"
              r="56"
              stroke="rgb(var(--rf-400) / 0.28)"
              strokeWidth="1.2"
              strokeDasharray="4 6"
            />
          </svg>

          {/* Middle Active Orbital Arc */}
          <svg
            viewBox="0 0 104 104"
            className="absolute w-[104px] h-[104px] animate-threads-orbit"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="52"
              cy="52"
              r="49"
              stroke="rgb(var(--rf-600) / 0.15)"
              strokeWidth="1.75"
            />
            <circle
              cx="52"
              cy="52"
              r="49"
              pathLength={100}
              stroke="rgb(var(--rf-500))"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="28 72"
            />
          </svg>

          {/* Center Circular RF-V1 3D Mascot App Icon */}
          <div className="relative rounded-full ring-4 ring-white shadow-[0_18px_38px_-10px_rgb(var(--rf-600)/0.45)] flex items-center justify-center">
            <BrandMark size={80} />
          </div>
        </div>

        {/* Brand Typography */}
        <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-sky-600">
          Smart Finance Buddy
        </span>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 mt-1">
          RF-V1
        </h1>
        <p className="text-xs font-medium text-slate-500 mt-1 max-w-[240px]">
          {subtitle}
        </p>

        {/* Sleek Liquid Comet Progress Bar */}
        <div
          aria-hidden="true"
          className="mt-5 w-44 h-1.5 rounded-full bg-slate-200/80 border border-white overflow-hidden relative"
        >
          <div className="w-1/2 h-full rounded-full finora-cta-btn animate-vault-comet" />
        </div>
      </motion.div>

      {/* Unified Copyright Footer */}
      <AppFooter className="relative z-10" />
    </div>
  );
}
