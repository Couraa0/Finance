import { useRef, useState, type ReactNode } from 'react';
import { motion, useAnimation, type PanInfo } from 'framer-motion';

export interface SwipeActionItem {
  label: string;
  icon: ReactNode;
  tone: 'danger' | 'primary' | 'success' | 'warning';
  onTrigger: () => void;
}

interface SwipeableRowProps {
  children: ReactNode;
  leftActions?: SwipeActionItem[];
  rightActions?: SwipeActionItem[];
  className?: string;
  roundedClassName?: string;
}

const TONE_CLASSES: Record<SwipeActionItem['tone'], string> = {
  danger: 'bg-rose-500 hover:bg-rose-600 text-white',
  primary: 'bg-sky-600 hover:bg-sky-700 text-white',
  success: 'bg-emerald-500 hover:bg-emerald-600 text-white',
  warning: 'bg-amber-500 hover:bg-amber-600 text-white',
};

const ACTION_WIDTH = 72;

/**
 * Wrapper swipeable mobile-first:
 * - Geser kiri untuk menampilkan tombol aksi kanan (mis. Edit / Hapus)
 * - Geser kanan untuk menampilkan tombol aksi kiri (mis. Setor / Edit / Catat)
 */
export function SwipeableRow({
  children,
  leftActions = [],
  rightActions = [],
  className = '',
  roundedClassName = 'rounded-2xl',
}: SwipeableRowProps) {
  const controls = useAnimation();
  const [openSide, setOpenSide] = useState<'none' | 'left' | 'right'>('none');
  const draggingRef = useRef(false);

  const leftSpan = leftActions.length * ACTION_WIDTH;
  const rightSpan = rightActions.length * ACTION_WIDTH;

  const snapTo = (side: 'none' | 'left' | 'right', instant = false) => {
    setOpenSide(side);
    const x = side === 'left' ? leftSpan : side === 'right' ? -rightSpan : 0;
    if (instant) {
      controls.set({ x });
      return;
    }
    void controls.start({
      x,
      transition: { duration: 0.12, ease: 'easeOut' },
    });
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    window.setTimeout(() => {
      draggingRef.current = false;
    }, 80);

    const offsetX = info.offset.x;
    const velocityX = info.velocity.x;

    if (openSide === 'right') {
      if (offsetX > 28 || velocityX > 260) {
        snapTo('none');
      } else {
        snapTo('right');
      }
      return;
    }

    if (openSide === 'left') {
      if (offsetX < -28 || velocityX < -260) {
        snapTo('none');
      } else {
        snapTo('left');
      }
      return;
    }

    if (rightSpan > 0 && (offsetX < -38 || velocityX < -300)) {
      snapTo('right');
    } else if (leftSpan > 0 && (offsetX > 38 || velocityX > 300)) {
      snapTo('left');
    } else {
      snapTo('none');
    }
  };

  return (
    <div
      data-no-page-swipe="true"
      className={`relative overflow-hidden select-none ${roundedClassName} ${className}`}
    >
      {/* Left Action Tray (revealed on swipe right) */}
      {leftActions.length > 0 && (
        <div className="absolute inset-y-0 left-0 flex items-stretch z-0">
          {leftActions.map((act, idx) => (
            <button
              key={idx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                snapTo('none', true);
                act.onTrigger();
              }}
              style={{ width: ACTION_WIDTH }}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors ${TONE_CLASSES[act.tone]}`}
            >
              {act.icon}
              <span>{act.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Right Action Tray (revealed on swipe left) */}
      {rightActions.length > 0 && (
        <div className="absolute inset-y-0 right-0 flex items-stretch z-0">
          {rightActions.map((act, idx) => (
            <button
              key={idx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                snapTo('none', true);
                act.onTrigger();
              }}
              style={{ width: ACTION_WIDTH }}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors ${TONE_CLASSES[act.tone]}`}
            >
              {act.icon}
              <span>{act.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Draggable Foreground Content */}
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -rightSpan, right: leftSpan }}
        dragElastic={0.14}
        dragMomentum={false}
        animate={controls}
        style={{ touchAction: 'pan-y' }}
        onDragStart={() => {
          draggingRef.current = true;
        }}
        onDragEnd={handleDragEnd}
        onClickCapture={(e) => {
          if (draggingRef.current) {
            e.stopPropagation();
            e.preventDefault();
            return;
          }
          if (openSide !== 'none') {
            e.stopPropagation();
            e.preventDefault();
            snapTo('none');
          }
        }}
        className="relative z-10"
      >
        {children}
      </motion.div>
    </div>
  );
}
