import { useEffect } from 'react';
import type { RefObject } from 'react';

type UseModalA11yArgs = {
  /** Called when user requests close (Esc / overlay) */
  onClose: () => void;
  /** The element that contains all focusable controls inside the modal */
  containerRef: RefObject<HTMLElement | null>;
  /** If provided, focus will go here first */
  initialFocusRef?: RefObject<HTMLElement | null>;
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && el.tabIndex !== -1 && el.offsetParent !== null
  );
}

export function useModalA11y({ onClose, containerRef, initialFocusRef }: UseModalA11yArgs) {
  useEffect(() => {
    const prevActive = document.activeElement as HTMLElement | null;

    const focusInitial = () => {
      const container = containerRef.current;
      const initial = initialFocusRef?.current ?? null;

      if (initial && typeof initial.focus === 'function') {
        initial.focus();
        return;
      }

      if (!container) return;
      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        focusables[0].focus();
        return;
      }

      // Fallback: make container focusable and focus it
      container.focus?.();
    };

    // Wait one tick to ensure DOM is mounted
    const raf = window.requestAnimationFrame(focusInitial);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key !== 'Tab') return;

      const container = containerRef.current;
      if (!container) return;

      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || active === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      // Restore focus for better UX
      prevActive?.focus?.();
    };
  }, [onClose, containerRef, initialFocusRef]);
}

