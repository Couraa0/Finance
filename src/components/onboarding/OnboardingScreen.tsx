import { useRef, useState, type TouchEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Camera,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { AppFooter } from '@/components/common/AppFooter';

export const ONBOARDING_STORAGE_KEY = 'rf_v1_onboarding_seen';

export function hasCompletedOnboarding(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

interface OnboardingScreenProps {
  onComplete: () => void;
}

const SLIDES = [
  {
    id: 'welcome',
    statusLabel: 'RF-V1 Ready',
    statusDot: 'bg-sky-500',
    bgClass:
      'bg-[radial-gradient(circle_at_50%_36%,rgba(195,215,252,0.62)_0%,rgba(255,237,213,0.28)_38%,#ffffff_72%)]',
    mascotSrc: '/assets/avatars/cielo.jpg',
    mascotAlt: 'Cielo 3D Cloud Mascot',
    layout: 'buddy' as const,
    title: 'Halo! Apa yang ingin kita atur hari ini?',
    subtitle:
      'Teman finansial kecilmu untuk arus kas harian yang lebih rapi, ringan, dan menyenangkan.',
    noteText: 'Teman finansialmu',
    chips: [
      { icon: 'sparkles', label: 'Struk AI', tint: 'text-amber-500 bg-amber-50' },
      { icon: 'target', label: 'Set-up Goals', tint: 'text-rose-500 bg-rose-50' },
      { icon: 'wallet', label: 'Multi-Akun', tint: 'text-sky-600 bg-sky-50' },
    ],
  },
  {
    id: 'tracker',
    statusLabel: 'Smart Tracker',
    statusDot: 'bg-indigo-500',
    bgClass:
      'bg-[radial-gradient(circle_at_50%_36%,rgba(199,210,254,0.65)_0%,rgba(224,242,254,0.35)_42%,#ffffff_74%)]',
    mascotSrc: '/assets/avatars/momo.jpg',
    mascotAlt: 'Momo 3D Furry Mascot',
    layout: 'tracker' as const,
    title: 'Catat Instan & Pantau Budget Harian',
    subtitle:
      'Foto struk belanja otomatis jadi rincian item, pantau progres budget, dan jaga kebiasaan menabungmu.',
    noteText: 'Auto scan 3 detik',
    chips: [
      { icon: 'camera', label: 'OCR Struk', tint: 'text-sky-600 bg-sky-50' },
      { icon: 'trend', label: 'Analitik 6 Bln', tint: 'text-emerald-600 bg-emerald-50' },
      { icon: 'piggy', label: 'Health Score', tint: 'text-violet-600 bg-violet-50' },
    ],
  },
  {
    id: 'all-set',
    statusLabel: 'Connected & Protected',
    statusDot: 'bg-emerald-500',
    bgClass:
      'bg-[radial-gradient(circle_at_50%_46%,rgba(187,247,208,0.58)_0%,rgba(220,252,231,0.32)_42%,#ffffff_75%)]',
    mascotSrc: '/assets/avatars/minty.jpg',
    mascotAlt: 'Minty 3D Vault Cloud Mascot',
    layout: 'allset' as const,
    title: "You're all set!",
    subtitle:
      'Mari wujudkan keuangan yang lebih tenang dan terfokus — dilindungi PIN 6-digit & fitur Intip Saldo.',
    noteText: 'Keuangan lebih tenang',
    chips: [
      { icon: 'shield', label: 'PIN 6-Digit', tint: 'text-emerald-600 bg-emerald-50' },
      { icon: 'sparkles', label: 'Intip Saldo', tint: 'text-teal-600 bg-teal-50' },
      { icon: 'wallet', label: 'Auto-Hide Saldo', tint: 'text-sky-600 bg-sky-50' },
    ],
  },
];

function ChipIcon({ type }: { type: string }) {
  switch (type) {
    case 'camera':
      return <Camera size={13} />;
    case 'target':
      return <Target size={13} />;
    case 'wallet':
      return <Wallet size={13} />;
    case 'trend':
      return <TrendingUp size={13} />;
    case 'piggy':
      return <PiggyBank size={13} />;
    case 'shield':
      return <ShieldCheck size={13} />;
    default:
      return <Sparkles size={13} />;
  }
}

export function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  const goNext = () => {
    if (isLast) {
      onComplete();
      return;
    }
    setDir(1);
    setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
  };

  const goPrev = () => {
    if (index <= 0) return;
    setDir(-1);
    setIndex((i) => Math.max(0, i - 1));
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0 && !isLast) {
        goNext();
      } else if (dx > 0 && index > 0) {
        goPrev();
      }
    }
  };

  return (
    <div
      data-testid="onboarding-screen"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`min-h-dvh w-full ${slide.bgClass} transition-colors duration-500 flex flex-col justify-between px-6 py-5 pt-safe pb-safe select-none overflow-hidden relative`}
    >
      {/* Top Status Capsule Pill (like "Connected ●") + Skip */}
      <div className="relative z-10 w-full max-w-md mx-auto flex items-center justify-between pt-1">
        <div className="w-14" aria-hidden="true" />

        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/95 border border-slate-200/70 shadow-[0_8px_22px_-8px_rgba(15,23,42,0.12)]">
          <span className="text-[11.5px] font-bold text-slate-800 tracking-tight">
            {slide.statusLabel}
          </span>
          <span className={`w-2 h-2 rounded-full ${slide.statusDot} animate-pulse`} />
        </div>

        {!isLast ? (
          <button
            type="button"
            onClick={onComplete}
            className="w-14 text-right text-xs font-bold text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
          >
            Lewati
          </button>
        ) : (
          <div className="w-14" aria-hidden="true" />
        )}
      </div>

      {/* Animated Center Stage */}
      <div className="relative z-10 w-full max-w-md mx-auto flex-1 flex flex-col items-center justify-center my-auto py-3">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={slide.id}
            custom={dir}
            initial={{ opacity: 0, x: dir * 34, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -dir * 34, scale: 0.97 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="w-full flex flex-col items-center text-center"
          >
            {/* Slide 3 ("You're all set!") puts Headline ABOVE the 3D Vault Cloud Mascot, matching reference Image 2 */}
            {slide.layout === 'allset' && (
              <div className="space-y-2 mb-5 px-2">
                <h1 className="font-display text-[32px] leading-[1.12] font-extrabold tracking-tight text-slate-900">
                  {slide.title}
                </h1>
                <p className="text-[13.5px] text-slate-500 leading-relaxed max-w-[295px] mx-auto font-medium">
                  {slide.subtitle}
                </p>
              </div>
            )}

            {/* 3D Mascot Stage with Floating Mini Tiles & Handwritten Callout Arrow */}
            <div className="relative flex flex-col items-center justify-center my-1">
              {/* Slide 1 Floating Tilted Mini Feature Cards above Mascot (matching Image 1 Left) */}
              {slide.layout === 'buddy' && (
                <div className="flex items-end justify-center gap-2.5 -mb-5 relative z-20">
                  <motion.div
                    animate={{ y: [0, -5, 0] }}
                    transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="w-12 h-12 rounded-2xl bg-white border border-slate-100 shadow-[0_12px_24px_-8px_rgba(40,117,251,0.22)] flex items-center justify-center text-sky-600 -rotate-12"
                  >
                    <Camera size={21} strokeWidth={2.2} />
                  </motion.div>
                  <motion.div
                    animate={{ y: [0, -7, 0] }}
                    transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
                    className="w-14 h-14 rounded-2xl bg-white border border-slate-100 shadow-[0_14px_28px_-8px_rgba(16,185,129,0.24)] flex items-center justify-center text-emerald-500 -translate-y-2"
                  >
                    <Wallet size={24} strokeWidth={2.2} />
                  </motion.div>
                  <motion.div
                    animate={{ y: [0, -5, 0] }}
                    transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
                    className="w-12 h-12 rounded-2xl bg-white border border-slate-100 shadow-[0_12px_24px_-8px_rgba(244,63,94,0.22)] flex items-center justify-center text-rose-500 rotate-12"
                  >
                    <Target size={21} strokeWidth={2.2} />
                  </motion.div>
                </div>
              )}

              {/* Mascot Portrait Showcase */}
              <div className="relative">
                <div
                  className={`overflow-hidden shadow-[0_26px_54px_-18px_rgba(15,23,42,0.16)] border-4 border-white ${
                    slide.layout === 'allset'
                      ? 'w-[238px] h-[238px] rounded-[46px]'
                      : 'w-[208px] h-[208px] rounded-[44px]'
                  }`}
                >
                  <img
                    src={slide.mascotSrc}
                    alt={slide.mascotAlt}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Playful Tilted Callout Note + Curved Arrow (matching Image 2 "A calmer you ahead ⤵") */}
                <div className="hidden min-[340px]:flex flex-col items-center absolute -right-11 top-5 rotate-6 pointer-events-none">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shadow-sm border bg-white/95 ${
                      slide.layout === 'allset'
                        ? 'text-emerald-700 border-emerald-200'
                        : 'text-sky-700 border-sky-200'
                    }`}
                  >
                    {slide.noteText}
                  </span>
                  <svg
                    width="32"
                    height="28"
                    viewBox="0 0 32 28"
                    fill="none"
                    aria-hidden="true"
                    className={
                      slide.layout === 'allset' ? 'text-emerald-500 -ml-3' : 'text-sky-500 -ml-3'
                    }
                  >
                    <path
                      d="M22 2 C23 13, 16 20, 5 22 M5 22 L11 18 M5 22 L10 26"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            </div>

            {/* Slides 1 & 2 put Headline BELOW the Mascot (matching Image 1 Left "Hello, How can I help you?") */}
            {slide.layout !== 'allset' && (
              <div className="space-y-2 mt-6 px-2">
                <h1 className="font-display text-[25px] leading-[1.2] font-extrabold tracking-tight text-slate-900 max-w-[300px] mx-auto">
                  {slide.title}
                </h1>
                <p className="text-[13px] text-slate-500 leading-relaxed max-w-[285px] mx-auto font-medium">
                  {slide.subtitle}
                </p>
              </div>
            )}

            {/* Soft Rounded Feature Suggestion Pills (matching Image 1 Left bottom pills) */}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-5">
              {slide.chips.map((chip) => (
                <span
                  key={chip.label}
                  className="inline-flex items-center gap-1.5 pl-2 pr-3 py-1.5 rounded-full bg-white border border-slate-200/75 shadow-[0_6px_16px_-8px_rgba(15,23,42,0.1)] text-[11px] font-bold text-slate-700"
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center ${chip.tint}`}
                  >
                    <ChipIcon type={chip.icon} />
                  </span>
                  <span>{chip.label}</span>
                </span>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Pagination Dots (● ○ ○) + Rounded Action Card/CTA */}
      <div className="relative z-10 w-full max-w-md mx-auto space-y-4 pb-1">
        {/* Pagination Dots */}
        <div className="flex items-center justify-center gap-2" role="tablist" aria-label="Slide Onboarding">
          {SLIDES.map((s, idx) => {
            const active = idx === index;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Slide ${idx + 1}`}
                onClick={() => {
                  setDir(idx >= index ? 1 : -1);
                  setIndex(idx);
                }}
                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                  active
                    ? slide.layout === 'allset'
                      ? 'w-6 bg-emerald-500'
                      : 'w-6 bg-sky-600'
                    : 'w-2 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            );
          })}
        </div>

        {/* Sleek Floating White Bottom Bar / Primary CTA */}
        <div className="p-2 rounded-[28px] bg-white/95 border border-slate-200/80 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between gap-2">
          <div className="pl-3 text-left min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Langkah {index + 1} dari {SLIDES.length}
            </p>
            <p className="text-xs font-bold text-slate-700 truncate">
              {isLast ? 'Masuk ke Brankas RF-V1' : 'Geser atau ketuk Lanjut'}
            </p>
          </div>

          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={goNext}
            className={`h-11 px-5 rounded-full text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 shadow-md cursor-pointer transition-all ${
              isLast
                ? 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/25'
                : 'finora-cta-btn'
            }`}
          >
            <span>{isLast ? 'Mulai Sekarang' : 'Lanjut'}</span>
            <ArrowRight size={15} />
          </motion.button>
        </div>

        <AppFooter className="pt-0.5" />
      </div>
    </div>
  );
}
