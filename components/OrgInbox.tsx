/* eslint-disable @typescript-eslint/no-explicit-any -- see LINT-WARNINGS.md */
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Clock, FileText, MessageCircle, Search, ShieldCheck, Tag, Users, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { OrgConversationPriority, OrgConversationState, OrgMemberRole, UserRole } from '../types';
import { PageContainer } from './ui/Layouts';
import { Button, EmptyState, PillTabs, SelectField, TextAreaField, TextField, toast } from './ui';
import { getApiErrorMessage } from '../utils/apiError';

function isOverdue(slaDueAt?: string) {
  if (!slaDueAt) return false;
  return new Date(slaDueAt).getTime() < Date.now();
}

function dueLabel(t: (k: string, p?: any) => string, slaDueAt?: string) {
  if (!slaDueAt) return t('orgInbox.sla.none');
  const ms = new Date(slaDueAt).getTime() - Date.now();
  const m = Math.round(ms / 60000);
  if (m <= 0) return t('orgInbox.sla.overdue');
  if (m < 60) return t('orgInbox.sla.inMinutes', { n: m });
  const h = Math.round(m / 60);
  return t('orgInbox.sla.inHours', { n: h });
}

function roleLabel(t: (k: string) => string, role: OrgMemberRole) {
  return t(`orgTeam.roles.${role.toLowerCase()}`);
}

const SYSTEM_MESSAGE_KEY_BY_TEXT: Record<string, string> = {
  Applied: 'messages.system.applied',
  'Application approved': 'messages.system.approved',
  'Application rejected': 'messages.system.rejected',
  'Application completed': 'messages.system.completed',
  'Application pending': 'messages.system.pending',
  'Application submitted': 'messages.system.submitted',
  'Added to waitlist': 'messages.system.waitlisted',
  'Status updated': 'messages.system.updated',
};

function localizeSystemMessageText(t: (key: string) => string, text: string): string {
  const directKey = SYSTEM_MESSAGE_KEY_BY_TEXT[text.trim()];
  if (directKey) return t(directKey);
  const statusMatch = text.match(/^Status changed to (APPROVED|REJECTED|COMPLETED|PENDING|WAITLISTED|SUBMITTED)$/);
  if (!statusMatch) return text;
  const statusKey = statusMatch[1].toLowerCase();
  return t(SYSTEM_MESSAGE_KEY_BY_TEXT[`Application ${statusKey}`] ?? 'messages.system.updated');
}

export const OrgInboxPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    currentUser,
    users,
    orgMembers,
    orgAssignments,
    orgQuickReplies,
    orgConversationMetas,
    listConversations,
    setConversationAssignment,
    updateOrgConversationMeta,
    upsertQuickReply,
    deleteQuickReply,
  } = useAppStore();

  const [tab, setTab] = useState<'inbox' | 'templates'>('inbox');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'mine' | 'unassigned' | 'overdue'>('all');
  const [stateFilter, setStateFilter] = useState<'all' | OrgConversationState>('all');

  const [tplTitle, setTplTitle] = useState('');
  const [tplText, setTplText] = useState('');

  const orgId = useMemo(() => {
    if (!currentUser) return 'org_unknown';
    return orgMembers.find((m) => m.userId === currentUser.id)?.organizationId ?? `org_${currentUser.id}`;
  }, [currentUser, orgMembers]);

  const myRole = useMemo(() => {
    if (!currentUser) return null;
    return orgMembers.find((m) => m.organizationId === orgId && m.userId === currentUser.id)?.role ?? null;
  }, [currentUser, orgId, orgMembers]);

  const ownerUserId = useMemo(
    () => orgMembers.find((m) => m.organizationId === orgId && m.role === OrgMemberRole.OWNER)?.userId ?? currentUser?.id ?? orgId,
    [currentUser?.id, orgId, orgMembers],
  );

  const canWrite = !!myRole && myRole !== OrgMemberRole.VIEWER;

  const [convs, setConvs] = useState<any[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const loadFirst = async () => {
    setIsLoading(true);
    const res = await listConversations({ organizerId: ownerUserId, page: { limit: 40, cursor: null } });
    if ('error' in res) {
      toast.error(getApiErrorMessage(t, res.error));
      setConvs([]);
      setNextCursor(null);
      setIsLoading(false);
      return;
    }
    setConvs(res.page.items);
    setNextCursor(res.page.nextCursor ?? null);
    setIsLoading(false);
  };

  const loadMore = async () => {
    if (!nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    const res = await listConversations({ organizerId: ownerUserId, page: { limit: 40, cursor: nextCursor } });
    if ('error' in res) {
      toast.error(getApiErrorMessage(t, res.error));
      setIsLoadingMore(false);
      return;
    }
    setConvs((prev) => [...prev, ...res.page.items]);
    setNextCursor(res.page.nextCursor ?? null);
    setIsLoadingMore(false);
  };

  useEffect(() => {
    if (tab !== 'inbox') return;
    void loadFirst();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerUserId, tab]);

  const members = useMemo(() => {
    return orgMembers
      .filter((m) => m.organizationId === orgId)
      .map((m) => ({ m, u: users.find((u) => u.id === m.userId) ?? null }))
      .sort((a, b) => (a.m.role === OrgMemberRole.OWNER ? -1 : 1) - (b.m.role === OrgMemberRole.OWNER ? -1 : 1));
  }, [orgId, orgMembers, users]);

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    const mapped = convs.map((c) => {
      const a = orgAssignments.find((x) => x.organizationId === orgId && x.conversationId === c.id) ?? null;
      const assignedTo = a?.assignedToUserId ? users.find((u) => u.id === a.assignedToUserId) ?? null : null;
      const overdue = isOverdue(a?.slaDueAt);
      const meta = orgConversationMetas.find((m) => m.organizationId === orgId && m.conversationId === c.id) ?? null;
      const state = meta?.state ?? OrgConversationState.OPEN;
      const hay = `${c.opportunityTitle} ${c.volunteerName} ${c.volunteerId} ${c.id}`.toLowerCase();
      return { c, a, assignedTo, overdue, hay, meta, state };
    });

    const filtered = mapped.filter((r) => {
      if (query && !r.hay.includes(query)) return false;
      if (filter === 'mine') return r.a?.assignedToUserId === currentUser?.id;
      if (filter === 'unassigned') return !r.a?.assignedToUserId;
      if (filter === 'overdue') return r.overdue;
      if (stateFilter !== 'all' && r.state !== stateFilter) return false;
      return true;
    });

    filtered.sort((x, y) => {
      const xo = x.overdue ? 1 : 0;
      const yo = y.overdue ? 1 : 0;
      if (xo !== yo) return yo - xo;
      const xl = x.c.messages.length ? x.c.messages[x.c.messages.length - 1].timestamp : '';
      const yl = y.c.messages.length ? y.c.messages[y.c.messages.length - 1].timestamp : '';
      return String(yl).localeCompare(String(xl));
    });

    return filtered;
  }, [convs, currentUser?.id, filter, orgAssignments, orgConversationMetas, orgId, q, stateFilter, users]);

  if (!currentUser) return null;
  if (currentUser.role !== UserRole.ORGANIZER) {
    return (
      <PageContainer>
        <EmptyState title={t('common.accessDenied')} description={t('orgInbox.accessDenied')} />
      </PageContainer>
    );
  }

  const tabs = [
    { id: 'inbox', label: t('orgInbox.tabs.inbox', { count: rows.length }) },
    { id: 'templates', label: t('orgInbox.tabs.templates', { count: orgQuickReplies.filter((x) => x.organizationId === orgId).length }) },
  ];

  const filterOptions = [
    t('orgInbox.filters.all'),
    t('orgInbox.filters.mine'),
    t('orgInbox.filters.unassigned'),
    t('orgInbox.filters.overdue'),
  ];

  const stateFilterOptions = [
    t('orgInbox.stateFilter.all'),
    t('orgInbox.stateFilter.open'),
    t('orgInbox.stateFilter.waiting'),
    t('orgInbox.stateFilter.needsReview'),
    t('orgInbox.stateFilter.done'),
  ];

  const templates = orgQuickReplies.filter((x) => x.organizationId === orgId);
  const memberOptionLabel = ({ m, u }: { m: { role: OrgMemberRole }; u: { name?: string | null } | null }) =>
    `${u?.name ?? t('orgTeam.unknownUser')} — ${roleLabel(t, m.role)}`;

  return (
    <PageContainer className="pb-20">
      <div className="max-w-6xl mx-auto">
        <div className="mb-10">
          <Link to="/org" className="text-xs font-bold uppercase tracking-widest text-stone-400 hover:text-stone-900 transition-colors">
            ← {t('common.back')}
          </Link>
          <h1 className="mt-4 text-4xl md:text-5xl font-serif text-stone-900 tracking-tight">{t('orgInbox.title')}</h1>
          <p className="mt-4 text-stone-600 max-w-3xl">{t('orgInbox.subtitle')}</p>
        </div>

        <div className="mb-6 flex flex-col md:flex-row gap-4 md:items-center md:justify-between">
          <div className="w-full md:w-auto">
            <PillTabs tabs={tabs as any} value={tab} onChange={(v) => setTab(v as any)} layoutId="orgInboxTabs" />
          </div>
          {tab === 'inbox' && (
            <div className="w-full md:w-[860px] grid grid-cols-1 md:grid-cols-3 gap-3">
              <TextField
                label={t('common.search')}
                icon={Search}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('orgInbox.searchPlaceholder')}
                containerClassName="mb-0"
              />
              <SelectField
                label={t('orgInbox.filters.title')}
                options={filterOptions}
                value={
                  filter === 'mine'
                    ? t('orgInbox.filters.mine')
                    : filter === 'unassigned'
                      ? t('orgInbox.filters.unassigned')
                      : filter === 'overdue'
                        ? t('orgInbox.filters.overdue')
                        : t('orgInbox.filters.all')
                }
                onChange={(v) => {
                  const next =
                    v === t('orgInbox.filters.mine')
                      ? 'mine'
                      : v === t('orgInbox.filters.unassigned')
                        ? 'unassigned'
                        : v === t('orgInbox.filters.overdue')
                          ? 'overdue'
                          : 'all';
                  setFilter(next);
                }}
              />
              <SelectField
                label={t('orgInbox.stateFilter.title')}
                options={stateFilterOptions}
                value={
                  stateFilter === OrgConversationState.OPEN
                    ? t('orgInbox.stateFilter.open')
                    : stateFilter === OrgConversationState.WAITING_VOLUNTEER
                      ? t('orgInbox.stateFilter.waiting')
                      : stateFilter === OrgConversationState.NEEDS_REVIEW
                        ? t('orgInbox.stateFilter.needsReview')
                        : stateFilter === OrgConversationState.DONE
                          ? t('orgInbox.stateFilter.done')
                          : t('orgInbox.stateFilter.all')
                }
                onChange={(v) => {
                  const next: 'all' | OrgConversationState =
                    v === t('orgInbox.stateFilter.open')
                      ? OrgConversationState.OPEN
                      : v === t('orgInbox.stateFilter.waiting')
                        ? OrgConversationState.WAITING_VOLUNTEER
                        : v === t('orgInbox.stateFilter.needsReview')
                          ? OrgConversationState.NEEDS_REVIEW
                          : v === t('orgInbox.stateFilter.done')
                            ? OrgConversationState.DONE
                            : 'all';
                  setStateFilter(next);
                }}
              />
            </div>
          )}
        </div>

        {tab === 'inbox' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-3">
              {isLoading && (
                <div className="py-16 text-center text-stone-500">{t('common.loading')}</div>
              )}
              {rows.map(({ c, a, assignedTo, overdue, meta, state }) => {
                const last = c.messages.length ? c.messages[c.messages.length - 1] : null;
                const preview = last
                  ? last.isSystem
                    ? t('messages.systemPreview', { text: localizeSystemMessageText(t, String(last.text ?? '')) })
                    : !last.text && last.attachments?.length
                      ? t('messages.attachmentsPreview', { count: last.attachments.length })
                      : last.text
                  : t('messages.startChat');
                const stateLabel =
                  state === OrgConversationState.DONE
                    ? t('orgInbox.stateFilter.done')
                    : state === OrgConversationState.WAITING_VOLUNTEER
                      ? t('orgInbox.stateFilter.waiting')
                      : state === OrgConversationState.NEEDS_REVIEW
                        ? t('orgInbox.stateFilter.needsReview')
                        : t('orgInbox.stateFilter.open');
                const statePillClass =
                  state === OrgConversationState.DONE
                    ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                    : state === OrgConversationState.NEEDS_REVIEW
                      ? 'border-amber-100 bg-amber-50 text-amber-800'
                      : state === OrgConversationState.WAITING_VOLUNTEER
                        ? 'border-sky-100 bg-sky-50 text-sky-700'
                        : 'border-stone-200 bg-stone-50 text-stone-600';
                return (
                  <div key={c.id} className="bg-white border border-stone-200 rounded-[2rem] p-6 shadow-sm">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">{t('orgInbox.conversation')}</div>
                        <div className="mt-2 text-xl font-serif text-stone-900 truncate">{c.opportunityTitle}</div>
                        <div className="mt-2 text-sm text-stone-600 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-2">
                            <Users size={16} className="text-stone-400" />
                            {c.volunteerName}
                          </span>
                          <span className="text-stone-300">•</span>
                          <span className="inline-flex items-center gap-2">
                            <MessageCircle size={16} className="text-stone-400" />
                            {t('orgInbox.messages', { n: c.messages.length })}
                          </span>
                          <span className="text-stone-300">•</span>
                          <span className={`inline-flex items-center gap-2 ${overdue ? 'text-red-700' : 'text-stone-600'}`}>
                            {overdue ? <AlertTriangle size={16} className="text-red-600" /> : <Clock size={16} className="text-stone-400" />}
                            {dueLabel(t, a?.slaDueAt)}
                          </span>
                          <span className="text-stone-300">•</span>
                          <span className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-widest ${statePillClass}`}>
                            {stateLabel}
                          </span>
                          {!!(meta?.internalNote && meta.internalNote.trim()) && (
                            <>
                              <span className="text-stone-300">•</span>
                              <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full border border-stone-200 bg-white text-[10px] font-bold uppercase tracking-widest text-stone-700">
                                <FileText size={14} className="text-stone-500" />
                                {t('orgInbox.noteBadge')}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="mt-3 text-xs text-stone-500 truncate">
                          {preview}
                        </div>
                        {!!(meta?.internalNote && meta.internalNote.trim()) && (
                          <div className="mt-2 text-xs text-stone-600 truncate" title={meta?.internalNote ?? ''}>
                            <span className="inline-flex items-center gap-2">
                              <FileText size={14} className="text-stone-400" />
                              {meta?.internalNote}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-2">
                        <Button variant="secondary" onClick={() => navigate('/messages', { state: { conversationId: c.id } })}>
                          {t('orgInbox.openChat')}
                        </Button>
                      </div>
                    </div>

                    <div className="mt-5 pt-5 border-t border-stone-100 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                      <div className="md:col-span-3 flex flex-wrap gap-2 justify-between items-center">
                        <div className="text-xs text-stone-500">
                          {t('messages.crm.stateLabel')}: <span className="font-semibold text-stone-700">{stateLabel}</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="secondary"
                            onClick={() => {
                              void (async () => {
                                const res = await updateOrgConversationMeta(c.id, { state: OrgConversationState.NEEDS_REVIEW });
                                if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                                else toast.success(t('orgInbox.saved'));
                              })();
                            }}
                            disabled={!canWrite}
                          >
                            {t('orgInbox.actions.markNeedsReview')}
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => {
                              void (async () => {
                                const res = await updateOrgConversationMeta(c.id, { state: OrgConversationState.DONE });
                                if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                                else toast.success(t('orgInbox.saved'));
                              })();
                            }}
                            disabled={!canWrite}
                          >
                            {t('orgInbox.actions.markDone')}
                          </Button>
                        </div>
                      </div>

                      <SelectField
                        label={t('orgInbox.assignee')}
                        options={[t('orgInbox.unassigned'), ...members.map(memberOptionLabel)]}
                        value={
                          assignedTo
                            ? `${assignedTo.name} — ${roleLabel(t, orgMembers.find((m) => m.organizationId === orgId && m.userId === assignedTo.id)?.role ?? OrgMemberRole.VIEWER)}`
                            : t('orgInbox.unassigned')
                        }
                        onChange={(v) => {
                          // simple mapping: compare against members labels
                          const pick = members.find((member) => memberOptionLabel(member) === v);
                          void (async () => {
                            const res = await setConversationAssignment(c.id, pick?.u?.id, { slaDueAt: a?.slaDueAt, priority: a?.priority });
                            if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                          })();
                        }}
                        disabled={!canWrite}
                      />

                      <SelectField
                        label={t('orgInbox.priority')}
                        options={[t('orgInbox.priorityNormal'), t('orgInbox.priorityHigh')]}
                        value={a?.priority === OrgConversationPriority.HIGH ? t('orgInbox.priorityHigh') : t('orgInbox.priorityNormal')}
                        onChange={(v) => {
                          const next = v === t('orgInbox.priorityHigh') ? OrgConversationPriority.HIGH : OrgConversationPriority.NORMAL;
                          void (async () => {
                            const res = await setConversationAssignment(c.id, a?.assignedToUserId, { slaDueAt: a?.slaDueAt, priority: next });
                            if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                          })();
                        }}
                        disabled={!canWrite}
                      />

                      <div className="flex flex-wrap gap-2 justify-end">
                        <Button
                          variant="ghost"
                          onClick={() => {
                            void (async () => {
                              const res = await setConversationAssignment(c.id, a?.assignedToUserId, {
                                slaDueAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
                                priority: a?.priority,
                              });
                              if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                              else toast.success(t('orgInbox.slaSet'));
                            })();
                          }}
                          disabled={!canWrite}
                        >
                          <Zap size={16} /> {t('orgInbox.sla2h')}
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => {
                            void (async () => {
                              const res = await setConversationAssignment(c.id, a?.assignedToUserId, {
                                slaDueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
                                priority: a?.priority,
                              });
                              if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                              else toast.success(t('orgInbox.slaSet'));
                            })();
                          }}
                          disabled={!canWrite}
                        >
                          <Clock size={16} /> {t('orgInbox.sla24h')}
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {!isLoading && nextCursor && rows.length > 0 && (
                <div className="pt-4 flex justify-center">
                  <Button variant="secondary" onClick={() => void loadMore()} disabled={isLoadingMore}>
                    {isLoadingMore ? t('common.loading') : t('opportunities.loadMore')}
                  </Button>
                </div>
              )}

              {rows.length === 0 && (
                <div className="text-center py-16 border-2 border-dashed border-stone-200 rounded-[2rem] bg-stone-50/50 text-stone-500">
                  {t('orgInbox.empty')}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-stone-50 rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
                <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('orgInbox.wowKicker')}</div>
                <div className="mt-2 text-2xl font-serif text-stone-900">{t('orgInbox.wowTitle')}</div>
                <ul className="mt-4 text-sm text-stone-600 space-y-2">
                  <li>• {t('orgInbox.wow1')}</li>
                  <li>• {t('orgInbox.wow2')}</li>
                  <li>• {t('orgInbox.wow3')}</li>
                </ul>
                <div className="mt-5 text-xs text-stone-500">{t('orgInbox.wowNote')}</div>
              </div>
              <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
                <div className="flex items-center gap-3 text-stone-900">
                  <ShieldCheck size={18} />
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('orgInbox.security')}</div>
                </div>
                <div className="mt-4 text-sm text-stone-600 leading-relaxed">{t('orgInbox.securityDesc')}</div>
              </div>
            </div>
          </div>
        )}

        {tab === 'templates' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-3">
              {templates.map((x) => (
                <div key={x.id} className="bg-white border border-stone-200 rounded-[2rem] p-6 shadow-sm">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('orgInbox.template')}</div>
                      <div className="mt-2 text-xl font-serif text-stone-900 truncate">{x.title}</div>
                      <div className="mt-3 text-sm text-stone-700 whitespace-pre-wrap">{x.text}</div>
                      <div className="mt-3 text-xs text-stone-400 tabular-nums">{new Date(x.createdAt).toLocaleString()}</div>
                    </div>
                    <div className="shrink-0 flex gap-2">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          toast.info(t('orgInbox.templateUseHint'));
                          navigate('/messages');
                        }}
                      >
                        <Tag size={16} /> {t('orgInbox.use')}
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={async () => {
                          if (!window.confirm(t('orgInbox.confirmDeleteTemplate'))) return;
                          const res = await deleteQuickReply(x.id);
                          if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                          else toast.success(t('orgInbox.deleted'));
                        }}
                        disabled={!canWrite}
                      >
                        {t('common.delete')}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              {templates.length === 0 && (
                <div className="text-center py-16 border-2 border-dashed border-stone-200 rounded-[2rem] bg-stone-50/50 text-stone-500">
                  {t('orgInbox.noTemplates')}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
                <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('orgInbox.newTemplateKicker')}</div>
                <div className="mt-2 text-2xl font-serif text-stone-900">{t('orgInbox.newTemplateTitle')}</div>
                <div className="mt-2 text-sm text-stone-600">{t('orgInbox.newTemplateHint')}</div>

                <div className="mt-6 space-y-4">
                  <TextField label={t('orgInbox.templateTitle')} value={tplTitle} onChange={(e) => setTplTitle(e.target.value)} />
                  <TextAreaField label={t('orgInbox.templateText')} value={tplText} onChange={(e) => setTplText(e.target.value)} rows={6} />
                  <Button
                    className="w-full justify-center rounded-2xl"
                    onClick={async () => {
                      const res = await upsertQuickReply(tplTitle, tplText);
                      if ('error' in res) {
                        toast.error(getApiErrorMessage(t, res.error));
                        return;
                      }
                      setTplTitle('');
                      setTplText('');
                      toast.success(t('orgInbox.saved'));
                    }}
                    disabled={!canWrite || !tplTitle.trim() || !tplText.trim()}
                  >
                    {t('common.save')}
                  </Button>
                </div>
              </div>

              <div className="bg-stone-50 rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
                <div className="flex items-center gap-3 text-stone-900">
                  <Tag size={18} />
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('orgInbox.tip')}</div>
                </div>
                <div className="mt-4 text-sm text-stone-600 leading-relaxed">{t('orgInbox.tipDesc')}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
};
