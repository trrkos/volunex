import type { StateCreator } from 'zustand';
import { ApplicationMethod, NotificationType, UserRole } from '../types';
import type { Application } from '../types';
import { APPLICATIONS, ORG_VERIFICATION_REQUESTS } from '../constants';
import { ApiError, asApiError, getApiClient } from '../api';
import i18n from '../i18n';
import { createNotification, getStatusLabel } from './_utils';
import type { AppState } from './types';

export type ApplicationsSlice = Pick<
  AppState,
  | 'applications'
  | 'orgVerifications'
  | 'applyToOpportunity'
  | 'applyToOpportunityWithForm'
  | 'cancelApplication'
  | 'loadApplications'
  | 'setApplicationStatus'
  | 'submitOrgVerification'
  | 'setOrgVerificationStatus'
>;

export const createApplicationsSlice: StateCreator<AppState, [], [], ApplicationsSlice> = (set, get) => ({
  applications: APPLICATIONS,
  orgVerifications: ORG_VERIFICATION_REQUESTS,

  applyToOpportunity: async (oppId, opts) => {
    const api = getApiClient();
    const { currentUser, applications, opportunities, conversations, users, orgVerifications, moderationReports, hourEntries, certificates } = get();
    try {
      const { application, conversation } = await api.applyToOpportunity(
        { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
        currentUser,
        { opportunityId: oppId, method: ApplicationMethod.ONE_CLICK, force: opts?.force }
      );
      set((state) => ({
        applications: [application, ...state.applications],
        conversations: state.conversations.some((c) => c.applicationId === application.id)
          ? state.conversations
          : [conversation, ...state.conversations],
      }));
      const opp = opportunities.find((o) => o.id === oppId);
      if (opp && currentUser) {
        get().addNotification(
          createNotification({
            userId: currentUser.id,
            type: NotificationType.SYSTEM,
            title: i18n.t('notifications.events.applicationSentTitle', { title: opp.title }),
            body: i18n.t('notifications.events.applicationSentBody'),
            link: '/my-applications',
          })
        );
        get().addNotification(
          createNotification({
            userId: opp.organizerId,
            type: NotificationType.APPLICATION_STATUS_CHANGED,
            title: i18n.t('notifications.events.newApplicationTitle', { title: opp.title }),
            body: i18n.t('notifications.events.newApplicationBody'),
            link: `/org/opportunities/${opp.id}/applicants`,
          })
        );
      }
      void get().trackEvent('APPLICATION_SUBMIT', {
        method: 'ONE_CLICK',
        opportunityId: oppId,
        applicationId: application.id,
        conversationId: conversation.id,
      });
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  applyToOpportunityWithForm: async (oppId, form) => {
    const api = getApiClient();
    const { currentUser, applications, opportunities, conversations, users, orgVerifications, moderationReports, hourEntries, certificates } = get();
    try {
      const { application, conversation } = await api.applyToOpportunity(
        { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
        currentUser,
        { opportunityId: oppId, method: ApplicationMethod.FORM, form }
      );
      set((state) => ({
        applications: [application, ...state.applications],
        conversations: state.conversations.some((c) => c.applicationId === application.id)
          ? state.conversations
          : [conversation, ...state.conversations],
      }));
      const opp = opportunities.find((o) => o.id === oppId);
      if (opp && currentUser) {
        get().addNotification(
          createNotification({
            userId: currentUser.id,
            type: NotificationType.SYSTEM,
            title: i18n.t('notifications.events.applicationSentTitle', { title: opp.title }),
            body: i18n.t('notifications.events.applicationSentBody'),
            link: '/my-applications',
          })
        );
        get().addNotification(
          createNotification({
            userId: opp.organizerId,
            type: NotificationType.APPLICATION_STATUS_CHANGED,
            title: i18n.t('notifications.events.newApplicationTitle', { title: opp.title }),
            body: i18n.t('notifications.events.newApplicationBody'),
            link: `/org/opportunities/${opp.id}/applicants`,
          })
        );
      }
      void get().trackEvent('APPLICATION_SUBMIT', {
        method: 'FORM',
        opportunityId: oppId,
        applicationId: application.id,
        conversationId: conversation.id,
      });
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  cancelApplication: async (appId) => {
    const api = getApiClient();
    const { currentUser, users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates } = get();
    try {
      await api.cancelApplication(
        { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
        currentUser,
        { applicationId: appId }
      );
      set((state) => ({
        applications: state.applications.filter((a) => a.id !== appId),
        conversations: state.conversations.filter((c) => c.applicationId !== appId),
      }));
      const app = applications.find((a) => a.id === appId);
      const opp = app ? opportunities.find((o) => o.id === app.opportunityId) : null;
      if (app && opp) {
        get().addNotification(
          createNotification({
            userId: opp.organizerId,
            type: NotificationType.APPLICATION_STATUS_CHANGED,
            title: i18n.t('notifications.events.applicationCanceledTitle', { title: opp.title }),
            body: i18n.t('notifications.events.applicationCanceledBody'),
            link: `/org/opportunities/${opp.id}/applicants`,
          })
        );
      }
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  loadApplications: async (req) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const page = await api.listApplications(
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
        req,
      );
      set((state) => {
        const byId = new Map(state.applications.map((app) => [app.id, app]));
        page.items.forEach((app) => byId.set(app.id, app));
        return { applications: [...byId.values()] };
      });
      return { ok: true as const, page };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  setApplicationStatus: async (appId, status) => {
    const { applications } = get();
    const app = applications.find((a) => a.id === appId);
    if (!app) return { ok: false as const, error: new ApiError('Not found', 'NOT_FOUND', { status: 404 }) };
    get().ensureConversationForApplication({ ...app, status } as Application);
    const api = getApiClient();
    const snapshot = get();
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
        { applicationId: appId, status }
      );
      set((state) => ({
        applications: state.applications.map((a) => (a.id === appId ? application : a)),
        conversations: state.conversations.map((c) => (c.applicationId === appId ? conversation : c)),
      }));
      const opp = snapshot.opportunities.find((o) => o.id === application.opportunityId);
      if (opp) {
        get().addNotification(
          createNotification({
            userId: application.volunteerId,
            type: NotificationType.APPLICATION_STATUS_CHANGED,
            title: i18n.t('notifications.events.applicationStatusTitle', { title: opp.title }),
            body: i18n.t('notifications.events.applicationStatusBody', { status: getStatusLabel(application.status) }),
            link: '/my-applications',
          })
        );
      }
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  submitOrgVerification: async (payload) => {
    const api = getApiClient();
    const { currentUser, users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates } = get();
    try {
      const { request } = await api.submitOrgVerification(
        { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
        currentUser,
        payload
      );
      set((state) => ({ orgVerifications: [request, ...state.orgVerifications] }));
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  setOrgVerificationStatus: async (id, status, reviewerNote) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const { request } = await api.setOrgVerificationStatus(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
          auditEvents: snapshot.auditEvents,
        },
        snapshot.currentUser,
        { id, status, reviewerNote }
      );
      const prev = snapshot.orgVerifications.find((r) => r.id === id);
      const auditEvent = {
        id: `aud_${Date.now()}_${Math.random().toString(16).slice(2)}`,
        actorId: snapshot.currentUser?.id ?? 'unknown',
        actorRole: snapshot.currentUser?.role ?? UserRole.GUEST,
        action: 'SET_ORG_VERIFICATION_STATUS',
        targetType: 'ORG_VERIFICATION' as const,
        targetId: id,
        details: { from: prev?.status, to: status },
        createdAt: new Date().toISOString(),
      };
      set((state) => ({
        orgVerifications: state.orgVerifications.map((r) => (r.id === id ? request : r)),
        auditEvents: [auditEvent, ...state.auditEvents],
      }));
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },
});
