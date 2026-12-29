import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';

interface VaultLoadingScreenProps {
  subtitle?: string;
}

const DOLLAR_CURVE_PATH =
  'M 23.4 11.6 C 23.4 8.8 21.1 7.4 18 7.4 C 14.5 7.4 12.3 9.2 12.3 12.1 C 12.3 15.3 15.2 16.7 18 17.8 C 20.8 18.9 23.7 20.3 23.7 23.6 C 23.7 26.7 21.3 28.6 18 28.6 C 14.6 28.6 12.4 26.9 12.4 24.2';

export function VaultLoadingScreen({
  subtitle = 'Menyiapkan profil & enkripsi keamanan...',
}: VaultLoadingScreenProps) {
  return (
    <div className="min-h-dvh finora-auth-canvas relative overflow-hidden flex flex-col items-center justify-between px-6 py-8 pt-safe pb-safe select-none">
      {/* Multi-layered Ambient Aurora Orbs */}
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

      {/* Center Vault Emblem + Brand + Liquid Progress Bar */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="relative z-10 flex flex-col items-center text-center"
      >
        {/* Multi-Ring Orbital Emblem */}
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
              stroke="rgb(var(--rf-400) / 0.25)"
              strokeWidth="1"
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
              stroke="rgb(var(--rf-600) / 0.14)"
              strokeWidth="1.75"
            />
            <circle
              cx="52"
              cy="52"
              r="49"
              pathLength={100}
              stroke="rgb(var(--rf-600))"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="28 72"
            />
          </svg>

          {/* Center Circular Jewel Vault Core with Animated "$" Monogram */}
          <div className="relative w-[74px] h-[74px] rounded-full finora-blue-card ring-4 ring-white shadow-2xl flex items-center justify-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-1 rounded-full border border-amber-200/35"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-45 mix-blend-overlay"
              style={{
                backgroundImage: "url('/assets/batik-card-pattern.svg')",
                backgroundSize: '84px 84px',
              }}
            />

            <svg
              viewBox="0 0 36 36"
              className="relative z-10 w-9 h-9"
              fill="none"
              aria-hidden="true"
            >
              {/* Ghost White Track */}
              <line
                x1="18"
                y1="4.8"
                x2="18"
                y2="31.2"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path
                d={DOLLAR_CURVE_PATH}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Animated White "$" Spine & Wave */}
              <line
                x1="18"
                y1="4.8"
                x2="18"
                y2="31.2"
                stroke="#ffffff"
                strokeWidth="2.3"
                strokeLinecap="round"
                className="animate-threads-stem-pulse"
              />
              <path
                d={DOLLAR_CURVE_PATH}
                pathLength={100}
                stroke="#ffffff"
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-threads-dollar-wave"
              />
            </svg>
          </div>
        </div>

        {/* Brand Typography */}
        <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-sky-600">
          Private Wealth Suite
        </span>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 mt-1">
          Rakha Finance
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

      {/* Bottom Security Badge */}
      <div className="relative z-10 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/85 backdrop-blur-md border border-slate-200/80 shadow-sm text-[10.5px] font-bold text-slate-500">
        <ShieldCheck size={13} className="text-sky-600" />
        <span>SHA-256 Encrypted Personal Vault</span>
      </div>
    </div>
  );
}
