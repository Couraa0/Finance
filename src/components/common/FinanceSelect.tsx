import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface FinanceSelectOption {
  value: string;
  label: string;
  dotColor?: string;
}

interface FinanceSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: FinanceSelectOption[];
  placeholder?: string;
  icon?: ReactNode;
  ariaLabel?: string;
  className?: string;
  compact?: boolean;
}

export function FinanceSelect({
  value,
  onChange,
  options,
  placeholder = 'Pilih...',
  icon,
  ariaLabel,
  className = '',
  compact = false,
}: FinanceSelectProps) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    placement: 'top' | 'bottom';
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selected = options.find((o) => o.value === value);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const gap = 6;

    const width = Math.min(Math.max(rect.width, 170), vw - margin * 2);
    let left = rect.left;
    if (left + width > vw - margin) {
      left = Math.max(margin, rect.right - width);
    }
    if (left < margin) left = margin;

    const inDialog = Boolean(trigger.closest('[role="dialog"]'));
    const bottomClearance = inDialog ? margin : 88;
    const spaceBelow = vh - rect.bottom - bottomClearance - gap;
    const spaceAbove = rect.top - margin - gap;
    const estHeight = Math.min(options.length * 40 + 16, 260);
    const openTop = spaceBelow < Math.min(estHeight, 170) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(260, openTop ? spaceAbove : spaceBelow));
    const top = openTop ? Math.max(margin, rect.top - gap) : rect.bottom + gap;

    setMenuPos({
      top,
      left,
      width,
      maxHeight,
      placement: openTop ? 'top' : 'bottom',
    });
  }, [options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const onScrollResize = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      updatePosition();
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onScrollResize);
    window.addEventListener('scroll', onScrollResize, true);

    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onScrollResize);
      window.removeEventListener('scroll', onScrollResize, true);
    };
  }, [open, updatePosition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel || placeholder}
        onClick={() => setOpen((p) => !p)}
        className={`w-full flex items-center justify-between gap-2 rounded-2xl border text-left transition-all cursor-pointer ${
          compact ? 'h-9 px-3 text-xs font-bold' : 'h-10 px-3.5 text-xs font-bold'
        } ${
          open
            ? 'bg-white border-sky-500 ring-4 ring-sky-500/15 text-slate-900'
            : 'bg-slate-50/90 border-slate-200/80 hover:border-sky-300 text-slate-800'
        } ${className}`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {icon && <span className="text-sky-600 shrink-0">{icon}</span>}
          {selected?.dotColor && (
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: selected.dotColor }}
            />
          )}
          <span className="truncate">
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown
          size={14}
          className={`text-slate-400 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-sky-600' : ''
          }`}
        />
      </button>

      {open &&
        menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            data-finance-select-open="true"
            aria-label={ariaLabel || placeholder}
            style={{
              position: 'fixed',
              top: menuPos.placement === 'top' ? undefined : menuPos.top,
              bottom:
                menuPos.placement === 'top'
                  ? window.innerHeight - menuPos.top
                  : undefined,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: menuPos.maxHeight,
              zIndex: 9999,
            }}
            className="overflow-y-auto rounded-2xl bg-white/95 backdrop-blur-xl border border-sky-200/90 shadow-2xl shadow-slate-900/15 p-1.5 space-y-0.5 animate-in fade-in-0 zoom-in-95 duration-150"
          >
            {options.length === 0 ? (
              <div className="px-3 py-2 text-xs text-slate-400 text-center">
                Tidak ada pilihan
              </div>
            ) : (
              options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-left transition-colors ${
                      isSelected
                        ? 'bg-sky-50 text-sky-700 font-bold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {opt.dotColor && (
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: opt.dotColor }}
                        />
                      )}
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {isSelected && <Check size={14} className="text-sky-600 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </>
  );
}
