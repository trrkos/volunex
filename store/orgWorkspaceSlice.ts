import type { StateCreator } from 'zustand';
import { OrgMemberRole, UserRole } from '../types';
import type { OrgConversationAssignment, OrgConversationMeta, OrgInvite, OrgMember, OrgQuickReply, AuditEvent, User } from '../types';
import {
  ORG_MEMBERS,
  ORG_INVITES,
  ORG_CONVERSATION_ASSIGNMENTS,
  ORG_QUICK_REPLIES,
  ORG_CONVERSATION_METAS,
} from '../constants';
import { ApiError, asApiError, fetchMyOrgMembers, getApiClient } from '../api';
import type { AppState } from './types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const appendAuditEvent = (auditEvent: AuditEvent | undefined, events: AuditEvent[]) =>
  auditEvent ? [auditEvent, ...events] : events;

const normalizeInviteResult = (result: unknown): { invite: OrgInvite; auditEvent?: AuditEvent } => {
  const wrapped = isRecord(result) && isRecord(result.invite);
  const invite = (wrapped ? result.invite : result) as unknown as OrgInvite | undefined;
  if (!invite?.id || !invite.organizationId) {
    throw new ApiError('Invalid invite response', 'UNKNOWN', { details: result });
  }
  return {
    invite,
    auditEvent: wrapped && isRecord(result.auditEvent) ? (result.auditEvent as unknown as AuditEvent) : undefined,
  };
};

const normalizeAcceptInviteResult = (result: unknown): { invite: OrgInvite; member: OrgMember; user: User; auditEvent?: AuditEvent } => {
  if (!isRecord(result) || !isRecord(result.invite) || !isRecord(result.member) || !isRecord(result.user)) {
    throw new ApiError('Invalid invite response', 'UNKNOWN', { details: result });
  }
  return {
    invite: result.invite as unknown as OrgInvite,
    member: result.member as unknown as OrgMember,
    user: result.user as unknown as User,
    auditEvent: isRecord(result.auditEvent) ? (result.auditEvent as unknown as AuditEvent) : undefined,
  };
};

const normalizeMetaResult = (result: unknown): { meta: OrgConversationMeta; auditEvent?: AuditEvent } => {
  if (!isRecord(result) || !isRecord(result.meta)) {
    throw new ApiError('Invalid conversation meta response', 'UNKNOWN', { details: result });
  }
  return {
    meta: result.meta as unknown as OrgConversationMeta,
    auditEvent: isRecord(result.auditEvent) ? (result.auditEvent as unknown as AuditEvent) : undefined,
  };
};

export type OrgWorkspaceSlice = Pick<
  AppState,
  | 'orgMembers'
  | 'orgInvites'
  | 'orgAssignments'
  | 'orgQuickReplies'
  | 'orgConversationMetas'
  | 'createOrgInvite'
  | 'revokeOrgInvite'
  | 'acceptOrgInvite'
  | 'updateOrgConversationMeta'
  | 'loadOrgMembers'
  | 'setConversationAssignment'
  | 'upsertQuickReply'
  | 'deleteQuickReply'
>;

export const createOrgWorkspaceSlice: StateCreator<AppState, [], [], OrgWorkspaceSlice> = (set, get) => ({
  orgMembers: ORG_MEMBERS,
  orgInvites: ORG_INVITES,
  orgAssignments: ORG_CONVERSATION_ASSIGNMENTS,
  orgQuickReplies: ORG_QUICK_REPLIES,
  orgConversationMetas: ORG_CONVERSATION_METAS,

  loadOrgMembers: async () => {
    if (getApiClient().mode !== 'http') return;
    const me = get().currentUser;
    if (!me || me.role !== UserRole.ORGANIZER) return;
    try {
      const { members, users } = await fetchMyOrgMembers();
      set((state) => {
        const usersById = new Map(state.users.map((u) => [u.id, u]));
        users.forEach((u) => usersById.set(u.id, { ...usersById.get(u.id), ...u }));
        return {
          orgMembers: members,
          users: [...usersById.values()],
        };
      });
    } catch {
      // ignore
    }
  },

  createOrgInvite: async (email, role) => {
    const api = getApiClient();
    const snapshot = get();
    const orgId =
      snapshot.orgMembers.find((m) => m.userId === snapshot.currentUser?.id)?.organizationId ??
      (snapshot.currentUser ? `org_${snapshot.currentUser.id}` : 'org_unknown');
    try {
      const result = await api.createOrgInvite(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgMembers: snapshot.orgMembers,
          orgInvites: snapshot.orgInvites,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
          auditEvents: snapshot.auditEvents,
          platformSettings: snapshot.platformSettings,
        },
        snapshot.currentUser,
        { organizationId: orgId, email, role }
      );
      const { invite, auditEvent } = normalizeInviteResult(result);
      set((state) => ({
        orgInvites: [invite, ...state.orgInvites.filter(Boolean)],
        auditEvents: appendAuditEvent(auditEvent, state.auditEvents),
      }));
      return { ok: true as const, invite };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  revokeOrgInvite: async (inviteId) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const result = await api.revokeOrgInvite(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgMembers: snapshot.orgMembers,
          orgInvites: snapshot.orgInvites,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
          auditEvents: snapshot.auditEvents,
          platformSettings: snapshot.platformSettings,
        },
        snapshot.currentUser,
        { inviteId }
      );
      const { invite, auditEvent } = normalizeInviteResult(result);
      set((state) => ({
        orgInvites: state.orgInvites.filter(Boolean).map((i) => (i.id === invite.id ? invite : i)),
        auditEvents: appendAuditEvent(auditEvent, state.auditEvents),
      }));
      return { ok: true as const, invite };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  acceptOrgInvite: async (token) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const result = await api.acceptOrgInvite(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgMembers: snapshot.orgMembers,
          orgInvites: snapshot.orgInvites,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
          auditEvents: snapshot.auditEvents,
          platformSettings: snapshot.platformSettings,
        },
        snapshot.currentUser,
        { token }
      );
      const { invite, member, user, auditEvent } = normalizeAcceptInviteResult(result);
      set((state) => ({
        orgInvites: state.orgInvites.filter(Boolean).map((i) => (i.id === invite.id ? invite : i)),
        orgMembers: state.orgMembers.some(
          (m) => m.organizationId === member.organizationId && m.userId === member.userId
        )
          ? state.orgMembers
          : [member, ...state.orgMembers],
        users: state.users.map((u) => (u.id === user.id ? { ...u, ...user } : u)),
        currentUser: state.currentUser?.id === user.id
          ? { ...state.currentUser, ...user }
          : state.currentUser,
        auditEvents: appendAuditEvent(auditEvent, state.auditEvents),
      }));
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  setConversationAssignment: async (conversationId, assignedToUserId, opts) => {
    const snapshot = get();
    const me = snapshot.currentUser;
    if (!me) return { ok: false as const, error: new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 }) };
    const orgId =
      snapshot.orgMembers.find((m) => m.userId === me.id)?.organizationId ?? `org_${me.id}`;
    const myRole =
      snapshot.orgMembers.find((m) => m.organizationId === orgId && m.userId === me.id)?.role ?? null;
    const canWrite = myRole && myRole !== OrgMemberRole.VIEWER;
    if (!canWrite) return { ok: false as const, error: new ApiError('Forbidden', 'FORBIDDEN', { status: 403 }) };
    const conv = snapshot.conversations.find((c) => c.id === conversationId);
    if (!conv) return { ok: false as const, error: new ApiError('Not found', 'NOT_FOUND', { status: 404 }) };
    const id = `oa_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const assignment: OrgConversationAssignment = {
      id,
      organizationId: orgId,
      conversationId,
      assignedToUserId: assignedToUserId || undefined,
      assignedByUserId: me.id,
      assignedAt: new Date().toISOString(),
      slaDueAt: opts?.slaDueAt,
      priority: opts?.priority,
    };
    const auditEvent: AuditEvent = {
      id: `aud_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      actorId: me.id,
      actorRole: me.role,
      action: 'SET_CONVERSATION_ASSIGNMENT',
      targetType: 'ORG_ASSIGNMENT',
      targetId: assignment.id,
      details: {
        conversationId,
        assignedToUserId: assignment.assignedToUserId,
        slaDueAt: assignment.slaDueAt,
        priority: assignment.priority,
      },
      createdAt: new Date().toISOString(),
    };
    set((state) => {
      const prev = state.orgAssignments.find(
        (a) => a.organizationId === orgId && a.conversationId === conversationId
      );
      const nextAssignments = prev
        ? state.orgAssignments.map((a) => (a.id === prev.id ? { ...assignment, id: prev.id } : a))
        : [assignment, ...state.orgAssignments];
      return {
        orgAssignments: nextAssignments,
        auditEvents: [auditEvent, ...state.auditEvents],
      };
    });
    const actual =
      get().orgAssignments.find(
        (a) => a.organizationId === orgId && a.conversationId === conversationId
      ) ?? assignment;
    void get().trackEvent('CONVERSATION_ASSIGNMENT_SET', {
      conversationId,
      organizationId: orgId,
      assignedToUserId: actual.assignedToUserId ?? null,
      slaDueAt: actual.slaDueAt ?? null,
      priority: actual.priority ?? null,
    });
    return { ok: true as const, assignment: actual };
  },

  upsertQuickReply: async (title, text) => {
    const snapshot = get();
    const me = snapshot.currentUser;
    if (!me) return { ok: false as const, error: new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 }) };
    const orgId =
      snapshot.orgMembers.find((m) => m.userId === me.id)?.organizationId ?? `org_${me.id}`;
    const myRole =
      snapshot.orgMembers.find((m) => m.organizationId === orgId && m.userId === me.id)?.role ?? null;
    const canWrite = myRole && myRole !== OrgMemberRole.VIEWER;
    if (!canWrite) return { ok: false as const, error: new ApiError('Forbidden', 'FORBIDDEN', { status: 403 }) };
    const cleanTitle = title.trim();
    const cleanText = text.trim();
    if (!cleanTitle || !cleanText)
      return { ok: false as const, error: new ApiError('Validation', 'VALIDATION', { status: 400 }) };
    const existing = snapshot.orgQuickReplies.find(
      (q) => q.organizationId === orgId && q.title.toLowerCase() === cleanTitle.toLowerCase()
    );
    const quickReply: OrgQuickReply = existing
      ? { ...existing, title: cleanTitle, text: cleanText }
      : {
          id: `oq_${Date.now()}_${Math.random().toString(16).slice(2)}`,
          organizationId: orgId,
          title: cleanTitle,
          text: cleanText,
          createdByUserId: me.id,
          createdAt: new Date().toISOString(),
        };
    const auditEvent: AuditEvent = {
      id: `aud_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      actorId: me.id,
      actorRole: me.role,
      action: existing ? 'UPDATE_ORG_QUICK_REPLY' : 'CREATE_ORG_QUICK_REPLY',
      targetType: 'ORG_QUICK_REPLY',
      targetId: quickReply.id,
      details: { title: quickReply.title },
      createdAt: new Date().toISOString(),
    };
    set((state) => ({
      orgQuickReplies: existing
        ? state.orgQuickReplies.map((q) => (q.id === quickReply.id ? quickReply : q))
        : [quickReply, ...state.orgQuickReplies],
      auditEvents: [auditEvent, ...state.auditEvents],
    }));
    return { ok: true as const, quickReply };
  },

  deleteQuickReply: async (id) => {
    const snapshot = get();
    const me = snapshot.currentUser;
    if (!me) return { ok: false as const, error: new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 }) };
    const orgId =
      snapshot.orgMembers.find((m) => m.userId === me.id)?.organizationId ?? `org_${me.id}`;
    const myRole =
      snapshot.orgMembers.find((m) => m.organizationId === orgId && m.userId === me.id)?.role ?? null;
    const canWrite = myRole && myRole !== OrgMemberRole.VIEWER;
    if (!canWrite) return { ok: false as const, error: new ApiError('Forbidden', 'FORBIDDEN', { status: 403 }) };
    const found = snapshot.orgQuickReplies.find((q) => q.id === id);
    if (!found) return { ok: false as const, error: new ApiError('Not found', 'NOT_FOUND', { status: 404 }) };
    const auditEvent: AuditEvent = {
      id: `aud_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      actorId: me.id,
      actorRole: me.role,
      action: 'DELETE_ORG_QUICK_REPLY',
      targetType: 'ORG_QUICK_REPLY',
      targetId: id,
      details: { title: found.title },
      createdAt: new Date().toISOString(),
    };
    set((state) => ({
      orgQuickReplies: state.orgQuickReplies.filter((q) => q.id !== id),
      auditEvents: [auditEvent, ...state.auditEvents],
    }));
    return { ok: true as const };
  },

  updateOrgConversationMeta: async (conversationId, patch) => {
    const api = getApiClient();
    const snapshot = get();
    const me = snapshot.currentUser;
    if (!me) return { ok: false as const, error: new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 }) };
    const orgId =
      snapshot.orgMembers.find((m) => m.userId === me.id)?.organizationId ?? `org_${me.id}`;
    try {
      const result = await api.updateOrgConversationMeta(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgMembers: snapshot.orgMembers,
          orgInvites: snapshot.orgInvites,
          orgConversationMetas: snapshot.orgConversationMetas,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
          auditEvents: snapshot.auditEvents,
          platformSettings: snapshot.platformSettings,
        },
        me,
        { organizationId: orgId, conversationId, patch }
      );
      const { meta, auditEvent } = normalizeMetaResult(result);
      set((state) => ({
        orgConversationMetas: state.orgConversationMetas.some((m) => m.id === meta.id)
          ? state.orgConversationMetas.map((m) => (m.id === meta.id ? meta : m))
          : [meta, ...state.orgConversationMetas],
        auditEvents: appendAuditEvent(auditEvent, state.auditEvents),
      }));
      void get().trackEvent('CONVERSATION_META_UPDATE', {
        conversationId,
        organizationId: orgId,
        patch,
        metaId: meta.id,
      });
      return { ok: true as const, meta };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },
});
