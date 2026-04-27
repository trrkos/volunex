import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { getApiClient } from '../../api';
import { useAppStore } from '../../store';
import type { Notification } from '../../types';

const readSocketBaseUrl = (): string => {
  const base = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  return base.replace(/\/api$/, '');
};

export const useNotificationSocket = (): void => {
  const currentUserId = useAppStore((state) => state.currentUser?.id ?? null);
  const addNotification = useAppStore((state) => state.addNotification);

  useEffect(() => {
    if (!currentUserId) return;
    if (getApiClient().mode !== 'http') return;

    const baseUrl = readSocketBaseUrl();
    if (!baseUrl) return;

    const socket: Socket = io(`${baseUrl}/notifications`, {
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });

    const onNewNotification = (notification: Notification) => {
      if (notification.userId !== currentUserId) return;
      addNotification(notification);
    };

    socket.on('notification:new', onNewNotification);

    return () => {
      socket.off('notification:new', onNewNotification);
      socket.disconnect();
    };
  }, [addNotification, currentUserId]);
};
