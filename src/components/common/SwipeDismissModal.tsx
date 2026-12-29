import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
  type TouchEvent,
} from 'react';
import { createPortal } from 'react-dom';

type EscapeHandler = () => void;

let openModalCount = 0;
let savedBodyOverflow: string | null = null;
const modalSubscribers = new Set<() => void>();
const modalEscapeStack: EscapeHandler[] = [];

function emitModalChange() {
  for (const sub of modalSubscribers) {
    sub();
  }
}

function handleGlobalModalKeyDown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  if (document.querySelector('[data-finance-select-open="true"]')) return;
  const topHandler = modalEscapeStack[modalEscapeStack.length - 1];
  if (topHandler) {
    e.preventDefault();
    e.stopPropagation();
    topHandler();
  }
}

/**
 * Mendaftarkan modal aktif ke stack global:
 * - Mengunci scroll `document.body` selama ada minimal 1 modal terbuka
 * - Menangani tombol `Escape` hanya untuk modal paling atas (aman untuk nested modal)
 * - Memberi sinyal reaktif ke `useHasOpenModal()` (mis. untuk auto-hide FAB di AppShell)
 */
export function registerOpenModal(onEscape?: EscapeHandler): () => void {
  if (typeof document === 'undefined') {
    return () => undefined;
  }

  if (openModalCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleGlobalModalKeyDown);
  }

  openModalCount += 1;
  const escEntry: EscapeHandler | null = onEscape ?? null;
  if (escEntry) {
    modalEscapeStack.push(escEntry);
  }
  emitModalChange();

  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;

    if (escEntry) {
      const idx = modalEscapeStack.lastIndexOf(escEntry);
      if (idx !== -1) {
        modalEscapeStack.splice(idx, 1);
      }
    }

    openModalCount = Math.max(0, openModalCount - 1);
    if (openModalCount === 0) {
      document.body.style.overflow = savedBodyOverflow ?? '';
      savedBodyOverflow = null;
      document.removeEventListener('keydown', handleGlobalModalKeyDown);
    }
    emitModalChange();
  };
}

function subscribeModalState(callback: () => void): () => void {
  modalSubscribers.add(callback);
  return () => {
    modalSubscribers.delete(callback);
  };
}

function getHasOpenModalSnapshot(): boolean {
  return openModalCount > 0;
}

function getHasOpenModalServerSnapshot(): boolean {
  return false;
}

export function useHasOpenModal(): boolean {
  return useSyncExternalStore(
    subscribeModalState,
    getHasOpenModalSnapshot,
    getHasOpenModalServerSnapshot
  );
}

interface SwipeDownOptions {
  onClose: () => void;
  threshold?: number;
}

function hasScrolledChild(target: EventTarget | null, boundary: HTMLElement | null): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== boundary && node !== document.body) {
    if (node.tagName === 'TEXTAREA' && node.scrollTop > 0) {
      return true;
    }
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollTop > 0) {
      return true;
    }
    node = node.parentElement;
  }
  if (boundary && boundary.scrollTop > 0) {
    return true;
  }
  return false;
}

/**
 * Hook ringan & instan untuk menutup modal dengan gesture swipe ke bawah.
 * Aman dipakai bersama konten scrollable (`overflow-y-auto`):
 * hanya aktif jika posisi scroll sudah di paling atas (`scrollTop <= 0`).
 */
export function useSwipeDownToClose({ onClose, threshold = 80 }: SwipeDownOptions) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const dragYRef = useRef(0);
  const dirRef = useRef<'none' | 'vertical' | 'horizontal'>('none');

  const applyTransform = (dy: number, animate: boolean) => {
    const sheet = sheetRef.current;
    if (sheet) {
      sheet.style.transition = animate
        ? 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)'
        : 'none';
      sheet.style.transform = dy > 0 ? `translate3d(0, ${dy}px, 0)` : '';
    }
    const backdrop = backdropRef.current;
    if (backdrop) {
      backdrop.style.transition = animate ? 'opacity 160ms ease-out' : 'none';
      backdrop.style.opacity = dy > 0 ? String(Math.max(0.35, 1 - dy / 360)) : '';
    }
  };

  const reset = () => {
    startRef.current = null;
    dragYRef.current = 0;
    dirRef.current = 'none';
  };

  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.tagName === 'INPUT' && (target as HTMLInputElement).type === 'range') {
      return;
    }
    if (hasScrolledChild(e.target, sheetRef.current)) {
      reset();
      return;
    }
    const t = e.touches[0];
    if (!t) return;
    startRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
    dragYRef.current = 0;
    dirRef.current = 'none';
  };

  const onTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const start = startRef.current;
    if (!start) return;
    const t = e.touches[0];
    if (!t) return;

    const dy = t.clientY - start.y;
    const dx = t.clientX - start.x;

    if (dirRef.current === 'none') {
      if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
      if (dy <= 0 || Math.abs(dx) > dy) {
        dirRef.current = 'horizontal';
        return;
      }
      if (hasScrolledChild(e.target, sheetRef.current)) {
        reset();
        return;
      }
      dirRef.current = 'vertical';
    }

    if (dirRef.current !== 'vertical') return;

    if (dy <= 0) {
      dragYRef.current = 0;
      applyTransform(0, false);
      return;
    }

    dragYRef.current = dy;
    applyTransform(dy, false);
  };

  const onTouchEnd = () => {
    const start = startRef.current;
    const dy = dragYRef.current;
    const dir = dirRef.current;
    reset();

    if (!start || dir !== 'vertical') {
      applyTransform(0, true);
      return;
    }

    const elapsed = Math.max(1, Date.now() - start.time);
    const velocity = dy / elapsed;
    const shouldClose = dy > threshold || (dy > 42 && velocity > 0.42);

    if (shouldClose) {
      applyTransform(0, false);
      onClose();
      return;
    }

    applyTransform(0, true);
  };

  const onTouchCancel = () => {
    reset();
    applyTransform(0, true);
  };

  return {
    sheetRef,
    backdropRef,
    handlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel,
    },
  };
}

interface SwipeDismissModalProps {
  onClose: () => void;
  children: ReactNode;
  variant?: 'sheet' | 'dialog';
  zIndexClass?: string;
  backdropClassName?: string;
  panelClassName?: string;
  ariaLabelledBy?: string;
}

export function SwipeDismissModal({
  onClose,
  children,
  variant = 'sheet',
  zIndexClass = 'z-[70]',
  backdropClassName = 'bg-slate-950/55 backdrop-blur-md',
  panelClassName = '',
  ariaLabelledBy,
}: SwipeDismissModalProps) {
  const { sheetRef, backdropRef, handlers } = useSwipeDownToClose({ onClose });
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    return registerOpenModal(() => onCloseRef.current());
  }, []);

  if (typeof document === 'undefined') {
    return null;
  }

  const containerAlign =
    variant === 'dialog'
      ? 'items-center justify-center p-4'
      : 'items-end sm:items-center justify-center p-0 sm:p-4';

  const defaultPanel =
    variant === 'dialog'
      ? 'relative w-full max-w-xs sm:max-w-sm bg-white rounded-[28px] border border-white/80 ring-1 ring-slate-900/5 shadow-[0_28px_60px_-16px_rgba(15,23,42,0.35)] p-6 overflow-hidden'
      : 'w-full sm:max-w-md bg-white rounded-t-[30px] sm:rounded-[30px] border border-white/80 ring-1 ring-slate-900/5 shadow-[0_28px_60px_-16px_rgba(15,23,42,0.35)] px-5 pt-2.5 pb-sheet-safe max-h-[92dvh] overflow-y-auto';

  return createPortal(
    <div
      ref={backdropRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      data-no-page-swipe="true"
      data-no-pull-refresh="true"
      className={`fixed inset-0 ${zIndexClass} ${backdropClassName} flex ${containerAlign}`}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onTouchCancel={(e) => e.stopPropagation()}
    >
      <div
        ref={sheetRef}
        {...handlers}
        onClick={(e) => e.stopPropagation()}
        className={`${defaultPanel} ${panelClassName}`}
      >
        {/* Subtle centered swipe-down grabber handle */}
        <div
          aria-hidden="true"
          className={
            variant === 'dialog'
              ? 'flex justify-center -mt-3 mb-2'
              : 'flex justify-center pb-2.5 sticky -top-2.5 pt-1 bg-white/95 backdrop-blur-sm z-10'
          }
        >
          <span className="w-11 h-1.5 rounded-full bg-slate-200/90" />
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}
