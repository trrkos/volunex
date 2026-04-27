import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../../store';
import { NotificationType } from '../../types';

const formatDateTime = (value: string, locale: string) => {
  try {
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));
  } catch {
    return value;
  }
};

export const NotificationCenter: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const {
    currentUser,
    notifications,
    notificationsLoading,
    notificationsError,
    fetchNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAppStore();
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'messages' | 'applications' | 'system'>('all');
  const containerRef = useRef<HTMLDivElement | null>(null);

  const items = useMemo(() => {
    if (!currentUser) return [];
    return notifications
      .filter((n) => n.userId === currentUser.id)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [currentUser, notifications]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'messages') return items.filter((n) => n.type === NotificationType.NEW_MESSAGE);
    if (filter === 'applications') {
      return items.filter(
        (n) =>
          n.type === NotificationType.APPLICATION_STATUS_CHANGED ||
          n.type === NotificationType.NEW_APPLICATION ||
          n.type === NotificationType.OPPORTUNITY_UPDATE
      );
    }
    return items.filter(
      (n) => n.type === NotificationType.SYSTEM || n.type === NotificationType.NEW_MODERATION_REPORT
    );
  }, [filter, items]);

  const unreadCount = useMemo(() => items.filter((n) => !n.read).length, [items]);

  useEffect(() => {
    if (!currentUser) return;
    void fetchNotifications();
  }, [currentUser, fetchNotifications]);

  useEffect(() => {
    if (!currentUser || !isOpen) return;
    void fetchNotifications();
  }, [currentUser, fetchNotifications, isOpen]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  if (!currentUser) return null;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-label={t('notifications.open')}
        className="relative w-10 h-10 rounded-full flex items-center justify-center transition-colors text-stone-600 hover:bg-stone-100"
        onClick={() => {
          setIsOpen((prev) => !prev);
        }}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1.5 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-3 w-80 rounded-2xl border border-stone-200 bg-white shadow-xl overflow-hidden z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100">
            <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
              {t('notifications.title')}
            </div>
            <button
              type="button"
              className="text-[10px] font-bold uppercase tracking-widest text-stone-500 hover:text-stone-900 flex items-center gap-1"
              onClick={() => void markAllNotificationsRead()}
              disabled={unreadCount === 0 || notificationsLoading}
            >
              <CheckCheck size={14} />
              {t('notifications.markAll')}
            </button>
          </div>

          <div className="px-4 py-3 border-b border-stone-100 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`text-[10px] font-bold uppercase tracking-widest px-3 py-2 rounded-xl border w-full ${
                filter === 'all' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-600 border-stone-200'
              }`}
            >
              {t('notifications.filters.all')}
            </button>
            <button
              type="button"
              onClick={() => setFilter('messages')}
              className={`text-[10px] font-bold uppercase tracking-widest px-3 py-2 rounded-xl border w-full ${
                filter === 'messages' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-600 border-stone-200'
              }`}
            >
              {t('notifications.filters.messages')}
            </button>
            <button
              type="button"
              onClick={() => setFilter('applications')}
              className={`text-[10px] font-bold uppercase tracking-widest px-3 py-2 rounded-xl border w-full ${
                filter === 'applications' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-600 border-stone-200'
              }`}
            >
              {t('notifications.filters.applications')}
            </button>
            <button
              type="button"
              onClick={() => setFilter('system')}
              className={`text-[10px] font-bold uppercase tracking-widest px-3 py-2 rounded-xl border w-full ${
                filter === 'system' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-600 border-stone-200'
              }`}
            >
              {t('notifications.filters.system')}
            </button>
          </div>

          {notificationsError && items.length > 0 && (
            <div className="px-4 py-2 text-xs text-red-700 bg-red-50 border-b border-red-100">
              {notificationsError}
            </div>
          )}

          {notificationsLoading ? (
            <div className="px-4 py-6 text-center">
              <div className="text-sm font-serif text-stone-900">{t('notifications.loading')}</div>
            </div>
          ) : notificationsError && items.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <div className="text-sm font-serif text-stone-900">{t('notifications.errorTitle')}</div>
              <button
                type="button"
                className="mt-3 text-[10px] font-bold uppercase tracking-widest text-stone-500 hover:text-stone-900"
                onClick={() => void fetchNotifications()}
              >
                {t('notifications.retry')}
              </button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <div className="text-sm font-serif text-stone-900">{t('notifications.emptyTitle')}</div>
              <div className="mt-1 text-xs text-stone-500">{t('notifications.emptyDesc')}</div>
            </div>
          ) : (
            <div className="max-h-96 overflow-y-auto">
              {filteredItems.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    void markNotificationRead(n.id);
                    if (n.link) navigate(n.link);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-4 py-3 border-b border-stone-100 transition-colors ${
                    n.read ? 'bg-white hover:bg-stone-50' : 'bg-amber-50/40 hover:bg-amber-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm text-stone-900 font-medium truncate">{n.title}</div>
                      {n.body && <div className="mt-1 text-xs text-stone-500">{n.body}</div>}
                    </div>
                    {!n.read && (
                      <span className="mt-1 w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                    )}
                  </div>
                  <div className="mt-2 text-[10px] uppercase tracking-widest text-stone-400">
                    {formatDateTime(n.createdAt, i18n.language)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
