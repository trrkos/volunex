import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const G_TIMEOUT_MS = 500;

/** Второй ключ после G → маршрут (g+p → «мой профиль» = /me). */
const ROUTE_AFTER_G: Record<string, string> = {
  h: '/',
  o: '/opportunities',
  p: '/me',
  m: '/messages',
  l: '/app/leaderboard',
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return target.closest('[contenteditable="true"]') != null;
}

/** ChatAssistant не пишет в Zustand / body; панель рендерится только в открытом состоянии. */
function isChatAssistantOpen(): boolean {
  if (document.body.classList.contains('chat-assistant-open')) return true;
  return !!document.querySelector('div.fixed.bottom-24.right-6.z-50');
}

function focusGlobalSearchInput(): void {
  const el =
    document.querySelector<HTMLInputElement>('[data-app-search-input]') ??
    document.querySelector<HTMLInputElement>('.max-w-3xl.mx-auto input[type="text"]');
  el?.focus();
}

export function useKeyboardShortcuts(): {
  shortcutsModalOpen: boolean;
  closeShortcutsModal: () => void;
} {
  const navigate = useNavigate();
  const location = useLocation();
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);

  const navigateRef = useRef(navigate);
  const pathnameRef = useRef(location.pathname);
  const modalOpenRef = useRef(false);
  const gTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gPendingRef = useRef(false);

  navigateRef.current = navigate;
  pathnameRef.current = location.pathname;
  modalOpenRef.current = shortcutsModalOpen;

  const clearGSequence = useCallback(() => {
    gPendingRef.current = false;
    if (gTimerRef.current != null) {
      clearTimeout(gTimerRef.current);
      gTimerRef.current = null;
    }
  }, []);

  const closeShortcutsModal = useCallback(() => {
    setShortcutsModalOpen(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (isChatAssistantOpen()) return;
      if (isEditableTarget(e.target)) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (modalOpenRef.current) return;

      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      if (gPendingRef.current) {
        if (gTimerRef.current != null) {
          clearTimeout(gTimerRef.current);
          gTimerRef.current = null;
        }

        if (key === 'g') {
          e.preventDefault();
          gPendingRef.current = true;
          gTimerRef.current = setTimeout(() => {
            clearGSequence();
          }, G_TIMEOUT_MS);
          return;
        }

        gPendingRef.current = false;
        const route = ROUTE_AFTER_G[key];
        if (route) {
          e.preventDefault();
          navigateRef.current(route);
        }
        return;
      }

      if (key === 'g') {
        e.preventDefault();
        gPendingRef.current = true;
        gTimerRef.current = setTimeout(() => {
          clearGSequence();
        }, G_TIMEOUT_MS);
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        const path = pathnameRef.current;
        if (path !== '/search') {
          navigateRef.current('/search');
          window.setTimeout(() => focusGlobalSearchInput(), 200);
        } else {
          focusGlobalSearchInput();
        }
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsModalOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearGSequence();
    };
  }, [clearGSequence]);

  return { shortcutsModalOpen, closeShortcutsModal };
}
