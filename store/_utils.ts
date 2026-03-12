import { ApplicationStatus } from '../types';
import type { Notification, NotificationType } from '../types';
import i18n from '../i18n';

export type NotificationPayload = {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
};

export const createNotification = (payload: NotificationPayload): Notification => ({
  id: `notif_${Date.now()}_${Math.random().toString(16).slice(2)}`,
  read: false,
  createdAt: new Date().toISOString(),
  ...payload,
});

export const getStatusLabel = (status: ApplicationStatus): string =>
  ({
    [ApplicationStatus.PENDING]: i18n.t('opportunities.status.pending'),
    [ApplicationStatus.APPROVED]: i18n.t('opportunities.status.approved'),
    [ApplicationStatus.REJECTED]: i18n.t('opportunities.status.rejected'),
    [ApplicationStatus.COMPLETED]: i18n.t('opportunities.status.completed'),
  })[status];
