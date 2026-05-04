import type { StateCreator } from 'zustand';
import { UserRole } from '../types';
import type { Application } from '../types';
import { MOCK_CONVERSATIONS } from '../constants';
import { asApiError, getApiClient } from '../api';
import i18n from '../i18n';
import type { AppState } from './types';
import { OrgMemberRole } from '../types';

export type ConversationsSlice = Pick<
  AppState,
  | 'conversations'
  | 'listConversations'
  | 'listMessages'
  | 'ensureConversationForApplication'
  | 'markConversationAsRead'
  | 'markAllConversationsRead'
>;

export const createConversationsSlice: StateCreator<AppState, [], [], ConversationsSlice> = (set, get) => ({
  conversations: MOCK_CONVERSATIONS,

  listConversations: async (req) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const page = await api.listConversations(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgMembers: snapshot.orgMembers,
          orgInvites: snapshot.orgInvites,
          orgConversationMetas: snapshot.orgConversationMetas,
          productEvents: snapshot.productEvents,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
          auditEvents: snapshot.auditEvents,
          platformSettings: snapshot.platformSettings,
        },
        snapshot.currentUser,
        req
      );
      return { ok: true as const, page };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  listMessages: async (req) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const page = await api.listMessages(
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
        snapshot.currentUser,
        req
      );
      return { ok: true as const, page };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  ensureConversationForApplication: (app: Application) => {
    const { currentUser, conversations, opportunities } = get();
    if (!currentUser) return;
    if (conversations.some((c) => c.applicationId === app.id)) return;
    const opp = opportunities.find((o) => o.id === app.opportunityId);
    if (!opp) return;
    const volunteerName = app.volunteerName ?? (currentUser.role === UserRole.VOLUNTEER ? currentUser.name : 'Volunteer');
    const volunteerAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(volunteerName)}&background=random`;
    const organizerId = opp.organizerId ?? `org_${opp.id}`;
    const newConversation = {
      id: `c_${Date.now()}`,
      applicationId: app.id,
      volunteerId: app.volunteerId,
      volunteerName,
      volunteerAvatar,
      organizerId,
      organizerName: opp.organization,
      organizerAvatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(opp.organization)}&background=random`,
      opportunityId: opp.id,
      opportunityTitle: opp.title,
      applicationStatus: app.status,
      unread: false,
      messages: [
        {
          id: `sys_${Date.now()}`,
          senderId: 'system',
          text: i18n.t('messages.system.applied'),
          timestamp: i18n.t('messages.system.now'),
          isSystem: true,
        },
      ],
    };
    set((state) => ({ conversations: [newConversation, ...state.conversations] }));
  },

  markConversationAsRead: (conversationId) => {
    const api = getApiClient();
    const snapshot = get();
    if (api.mode === 'http') {
      void api.markConversationRead(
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
        snapshot.currentUser,
        conversationId
      ).catch(() => {});
    }
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === conversationId ? { ...c, unread: false } : c
      ),
    }));
  },

  markAllConversationsRead: () => {
    const { currentUser, orgMembers } = get();
    if (!currentUser) return;
    const orgId =
      orgMembers.find((m) => m.userId === currentUser.id)?.organizationId ?? `org_${currentUser.id}`;
    const orgOwnerUserId =
      orgMembers.find((m) => m.organizationId === orgId && m.role === OrgMemberRole.OWNER)?.userId ?? currentUser.id;
    set((state) => ({
      conversations: state.conversations.map((c) => {
        const canRead =
          currentUser.role === UserRole.VOLUNTEER
            ? c.volunteerId === currentUser.id
            : c.organizerId === orgOwnerUserId;
        return canRead ? { ...c, unread: false } : c;
      }),
    }));
  },
});
