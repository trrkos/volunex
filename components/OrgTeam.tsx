import React, { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ShieldCheck, Users, Mail, Copy, XCircle, CheckCircle2, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { OrgInviteStatus, OrgMemberRole, UserRole } from '../types';
import { PageContainer } from './ui/Layouts';
import { Button, EmptyState, FormError, SelectField, TextField, toast } from './ui';
import { getApiErrorMessage } from '../utils/apiError';
import { parseFormError } from '../hooks/useFormError';

const roleOptions = (t: (k: string) => string) => [
  { value: OrgMemberRole.MANAGER, label: t('orgTeam.roles.manager') },
  { value: OrgMemberRole.RECRUITER, label: t('orgTeam.roles.recruiter') },
  { value: OrgMemberRole.CONTENT, label: t('orgTeam.roles.content') },
  { value: OrgMemberRole.VIEWER, label: t('orgTeam.roles.viewer') },
];

function roleLabel(t: (k: string) => string, role: OrgMemberRole) {
  if (role === OrgMemberRole.OWNER) return t('orgTeam.roles.owner');
  const found = roleOptions(t).find((r) => r.value === role);
  return found?.label ?? role;
}

function inviteStatusLabel(t: (k: string) => string, status: OrgInviteStatus) {
  if (status === OrgInviteStatus.PENDING) return t('orgTeam.inviteStatuses.pending');
  if (status === OrgInviteStatus.ACCEPTED) return t('orgTeam.inviteStatuses.accepted');
  if (status === OrgInviteStatus.REVOKED) return t('orgTeam.inviteStatuses.revoked');
  return t('orgTeam.inviteStatuses.expired');
}

function makeInviteLink(token: string) {
  return `${window.location.origin}${window.location.pathname}#/join/${token}`;
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const OrgTeamPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { currentUser, users, orgMembers, orgInvites, createOrgInvite, revokeOrgInvite } = useAppStore();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<OrgMemberRole>(OrgMemberRole.RECRUITER);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isInviting, setIsInviting] = useState(false);
  const [inviteFormErrors, setInviteFormErrors] = useState<{ field?: string; message: string }[]>([]);

  const orgId = useMemo(() => {
    if (!currentUser) return 'org_unknown';
    return orgMembers.find((m) => m.userId === currentUser.id)?.organizationId ?? `org_${currentUser.id}`;
  }, [currentUser, orgMembers]);

  const myRole = useMemo(() => {
    if (!currentUser) return null;
    return orgMembers.find((m) => m.organizationId === orgId && m.userId === currentUser.id)?.role ?? null;
  }, [currentUser, orgId, orgMembers]);

  const members = useMemo(() => {
    return orgMembers
      .filter((m) => m.organizationId === orgId)
      .map((m) => ({
        m,
        u: users.find((u) => u.id === m.userId) ?? null,
      }))
      .sort((a, b) => (a.m.role === OrgMemberRole.OWNER ? -1 : 1) - (b.m.role === OrgMemberRole.OWNER ? -1 : 1));
  }, [orgId, orgMembers, users]);

  const invites = useMemo(() => {
    return orgInvites
      .filter(Boolean)
      .filter((i) => i.organizationId === orgId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [orgId, orgInvites]);

  if (!currentUser) return null;
  if (currentUser.role !== UserRole.ORGANIZER) {
    return (
      <PageContainer>
        <EmptyState title={t('common.accessDenied')} description={t('orgTeam.accessDenied')} />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="pb-20">
      <div className="max-w-6xl mx-auto">
        <div className="mb-10">
          <Link to="/org" className="text-xs font-bold uppercase tracking-widest text-stone-400 hover:text-stone-900 transition-colors">
            ← {t('common.back')}
          </Link>
          <h1 className="mt-4 text-4xl md:text-5xl font-serif text-stone-900 tracking-tight">{t('orgTeam.title')}</h1>
          <p className="mt-4 text-stone-600 max-w-3xl">{t('orgTeam.subtitle')}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('orgTeam.membersKicker')}</div>
                  <div className="mt-2 text-2xl font-serif text-stone-900">{t('orgTeam.membersTitle')}</div>
                  <div className="mt-2 text-sm text-stone-600">{t('orgTeam.membersHint')}</div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-stone-900 text-white flex items-center justify-center shrink-0">
                  <Users size={18} />
                </div>
              </div>

              <div className="mt-6 space-y-3">
                {members.map(({ m, u }) => {
                  const name = u?.name ?? t('orgTeam.unknownUser');
                  const email = u?.email ?? '—';
                  const isSelf = u?.id === currentUser.id;
                  const isPublic = u?.settings?.profile?.isPublic ?? true;
                  return (
                    <div key={m.id} className="border border-stone-200 rounded-[1.75rem] p-5">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={u?.avatar ?? `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`}
                            alt=""
                            className="w-10 h-10 rounded-full object-cover border border-stone-200"
                          />
                          <div className="min-w-0">
                            <div className="text-stone-900 font-serif text-lg truncate">
                              {name}{' '}
                              {isSelf && (
                                <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-100 px-2 py-1 rounded-full ml-2">
                                  {t('orgTeam.you')}
                                </span>
                              )}
                            </div>
                            <div className="text-sm text-stone-500 truncate flex items-center gap-2">
                              <Mail size={14} className="text-stone-400" />
                              {email}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {!isPublic && (
                            <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 bg-stone-50 text-stone-600">
                              <Lock size={14} className="text-stone-400" />
                              {t('orgTeam.privateProfile')}
                            </span>
                          )}
                          <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 bg-white text-stone-700">
                            {roleLabel(t, m.role)}
                          </span>
                          {u?.id ? (
                            <Button variant="secondary" onClick={() => navigate(`/profile/${u.id}`)}>
                              {t('orgTeam.openProfile')}
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {members.length === 0 && (
                  <div className="text-center py-14 border-2 border-dashed border-stone-200 rounded-[2rem] bg-stone-50/50 text-stone-500">
                    {t('orgTeam.noMembers')}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('orgTeam.invitesKicker')}</div>
                  <div className="mt-2 text-2xl font-serif text-stone-900">{t('orgTeam.invitesTitle')}</div>
                  <div className="mt-2 text-sm text-stone-600">{t('orgTeam.invitesHint')}</div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                  <ShieldCheck size={18} />
                </div>
              </div>

              <div className="mt-6 space-y-3">
                {invites.map((i) => {
                  const link = makeInviteLink(i.token);
                  const isPending = i.status === OrgInviteStatus.PENDING;
                  return (
                    <div key={i.id} className="border border-stone-200 rounded-[1.75rem] p-5">
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-stone-900 font-serif text-lg truncate">{i.email}</div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border border-stone-200 bg-white text-stone-700">
                              {roleLabel(t, i.role)}
                            </span>
                            <span
                              className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border ${
                                i.status === OrgInviteStatus.PENDING
                                  ? 'border-amber-100 bg-amber-50 text-amber-800'
                                  : i.status === OrgInviteStatus.ACCEPTED
                                    ? 'border-emerald-100 bg-emerald-50 text-emerald-800'
                                    : 'border-stone-200 bg-stone-100 text-stone-700'
                              }`}
                            >
                              {inviteStatusLabel(t, i.status)}
                            </span>
                            <span className="text-xs text-stone-400 tabular-nums">{new Date(i.createdAt).toLocaleString()}</span>
                          </div>
                          <div className="mt-3 text-xs text-stone-500">
                            {t('orgTeam.inviteLinkBoundToEmail')}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 justify-end">
                          <Button
                            variant="secondary"
                            onClick={async () => {
                              const ok = await copyText(link);
                              if (ok) toast.success(t('orgTeam.copied'));
                              else toast.info(link);
                            }}
                            disabled={!i.token}
                          >
                            <Copy size={16} /> {t('orgTeam.copyLink')}
                          </Button>
                          {isPending && (
                            <Button
                              variant="ghost"
                              onClick={async () => {
                                setBusyId(i.id);
                                const res = await revokeOrgInvite(i.id);
                                setBusyId(null);
                                if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                                else toast.success(t('orgTeam.revoked'));
                              }}
                              disabled={busyId === i.id}
                            >
                              <XCircle size={16} /> {t('orgTeam.revoke')}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {invites.length === 0 && (
                  <div className="text-center py-14 border-2 border-dashed border-stone-200 rounded-[2rem] bg-stone-50/50 text-stone-500">
                    {t('orgTeam.noInvites')}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-stone-50 rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('orgTeam.securityKicker')}</div>
              <div className="mt-2 text-2xl font-serif text-stone-900">{t('orgTeam.securityTitle')}</div>
              <ul className="mt-4 text-sm text-stone-600 space-y-2">
                <li>• {t('orgTeam.securityBullet1')}</li>
                <li>• {t('orgTeam.securityBullet2')}</li>
                <li>• {t('orgTeam.securityBullet3')}</li>
              </ul>
              <div className="mt-5 text-xs text-stone-500">{t('orgTeam.securityNote')}</div>
            </div>

            <div className="bg-white rounded-[2.5rem] border border-stone-200 p-6 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{t('orgTeam.inviteFormKicker')}</div>
              <div className="mt-2 text-2xl font-serif text-stone-900">{t('orgTeam.inviteFormTitle')}</div>
              <div className="mt-2 text-sm text-stone-600">
                {t('orgTeam.inviteFormHint')}
              </div>

              <div className="mt-6 space-y-4">
                <TextField label={t('orgTeam.email')} value={email} onChange={(e) => setEmail(e.target.value)} />
                <SelectField
                  label={t('orgTeam.role')}
                  options={roleOptions(t).map((o) => o.label)}
                  value={roleLabel(t, role)}
                  onChange={(v) => {
                    const found = roleOptions(t).find((o) => o.label === v);
                    setRole(found?.value ?? OrgMemberRole.RECRUITER);
                  }}
                />

                <FormError errors={inviteFormErrors} className="mb-4" />
                <Button
                  className="w-full justify-center rounded-2xl"
                  onClick={async () => {
                    if (!email.trim()) return;
                    setInviteFormErrors([]);
                    setIsInviting(true);
                    const res = await createOrgInvite(email.trim(), role);
                    setIsInviting(false);
                    if ('error' in res) {
                      setInviteFormErrors(parseFormError(res.error));
                      return;
                    }
                    setInviteFormErrors([]);
                    setEmail('');
                    toast.success(t('orgTeam.invited'));
                    const link = makeInviteLink(res.invite.token);
                    const ok = await copyText(link);
                    if (ok) toast.info(t('orgTeam.linkCopiedAuto'));
                    else toast.info(link);
                  }}
                  disabled={isInviting || !email.trim() || !(myRole === OrgMemberRole.OWNER || myRole === OrgMemberRole.MANAGER)}
                >
                  <CheckCircle2 size={18} />
                  {isInviting ? t('common.loading') : t('orgTeam.sendInvite')}
                </Button>

                <div className="text-xs text-stone-500">
                  {t('orgTeam.invitePermissionsHint')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
};

export const JoinOrgPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { token } = useParams();
  const { currentUser, acceptOrgInvite } = useAppStore();
  const [state, setState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const run = async () => {
      if (!token) return;
      if (!currentUser) {
        try {
          sessionStorage.setItem('volunex_pending_join_token', token);
        } catch {
          // ignore
        }
        setState('idle');
        return;
      }
      setState('loading');
      const res = await acceptOrgInvite(token);
      if ('error' in res) {
        setErr(getApiErrorMessage(t, res.error));
        setState('error');
        return;
      }
      setState('ok');
      toast.success(t('orgTeam.joined'));
      setTimeout(() => navigate('/org', { replace: true }), 600);
    };
    void run();
  }, [acceptOrgInvite, currentUser, navigate, t, token]);

  return (
    <PageContainer className="pb-20">
      <div className="max-w-3xl mx-auto">
        {!currentUser && (
          <EmptyState
            title={t('orgTeam.joinNeedAuthTitle')}
            description={t('orgTeam.joinNeedAuthDesc')}
            action={
              <div className="flex flex-col sm:flex-row gap-3">
                <Button variant="secondary" onClick={() => navigate('/login')}>
                  {t('orgTeam.joinLogin')}
                </Button>
                <Button onClick={() => navigate('/signup')}>
                  {t('orgTeam.joinSignup')}
                </Button>
              </div>
            }
          />
        )}

        {state === 'loading' && (
          <div className="bg-white rounded-[2.5rem] border border-stone-200 p-8 shadow-sm">
            <div className="text-2xl font-serif text-stone-900">{t('orgTeam.joinLoading')}</div>
            <div className="mt-2 text-stone-600">{t('orgTeam.joinLoadingDesc')}</div>
          </div>
        )}

        {state === 'ok' && (
          <div className="bg-white rounded-[2.5rem] border border-stone-200 p-8 shadow-sm">
            <div className="text-2xl font-serif text-stone-900">{t('orgTeam.joinOk')}</div>
            <div className="mt-2 text-stone-600">{t('orgTeam.joinOkDesc')}</div>
          </div>
        )}

        {state === 'error' && (
          <EmptyState
            title={t('orgTeam.joinError')}
            description={err ?? t('errors.unknown')}
            action={
              <Button variant="secondary" onClick={() => navigate('/org/team')}>
                {t('orgTeam.openTeam')}
              </Button>
            }
          />
        )}

        {state === 'idle' && (
          <EmptyState title={t('orgTeam.joinError')} description={t('errors.notFound')} />
        )}
      </div>
    </PageContainer>
  );
};
