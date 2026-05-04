import type { StateCreator } from 'zustand';
import { NotificationType } from '../types';
import { ApiError, asApiError, getApiClient } from '../api';
import i18n from '../i18n';
import { createNotification } from './_utils';
import type { AppState } from './types';

export type ChatSlice = Pick<
  AppState,
  'sendMessage' | 'updateApplicationStatusInChat'
>;

export const createChatSlice: StateCreator<AppState, [], [], ChatSlice> = (set, get) => ({
  sendMessage: async (conversationId, text, senderId, attachments) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const { message } = await api.sendMessage(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
        },
        { conversationId, senderId, text, attachments }
      );
      set((state) => ({
        conversations: state.conversations.map((c) => {
          if (c.id !== conversationId) return c;
          return {
            ...c,
            messages: [...c.messages, message],
            unread: senderId !== state.currentUser?.id,
          };
        }),
      }));
      const conv = snapshot.conversations.find((c) => c.id === conversationId);
      if (conv) {
        const senderName = senderId === conv.volunteerId ? conv.volunteerName : conv.organizerName;
        const recipientId = senderId === conv.volunteerId ? conv.organizerId : conv.volunteerId;
        const snippet = text.length > 80 ? `${text.slice(0, 77)}...` : text;
        get().addNotification(
          createNotification({
            userId: recipientId,
            type: NotificationType.NEW_MESSAGE,
            title: i18n.t('notifications.events.newMessageTitle', { name: senderName }),
            body: i18n.t('notifications.events.newMessageBody', { text: snippet }),
            link: `/messages?c=${conversationId}`,
          })
        );
      }
      void get().trackEvent('MESSAGE_SEND', {
        conversationId,
        hasAttachments: !!(attachments && attachments.length),
        textLen: text?.length ?? 0,
      });
      return { ok: true as const, message };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  updateApplicationStatusInChat: async (conversationId, status) => {
    const api = getApiClient();
    const snapshot = get();
    const conv = snapshot.conversations.find((c) => c.id === conversationId);
    if (!conv) return { ok: false as const, error: new ApiError('Not found', 'NOT_FOUND', { status: 404 }) };
    try {
      const { application, conversation } = await api.updateApplicationStatus(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
        },
        { applicationId: conv.applicationId, status }
      );
      set((state) => ({
        conversations: state.conversations.map((c) => (c.id === conversationId ? conversation : c)),
        applications: state.applications.map((a) => (a.id === conv.applicationId ? application : a)),
      }));
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },
});
