/* eslint-disable react-hooks/exhaustive-deps -- see LINT-WARNINGS.md */
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useAppStore } from '../store';
import { UserRole, Conversation, Message, ApplicationStatus, Attachment, OrgMemberRole, OrgConversationState } from '../types';
import { Send, CheckCircle, XCircle, Search, ChevronLeft, MoreHorizontal, MessageCircle, Paperclip, Smile, FileText, Image, Loader2, X, AlertTriangle, Clock, Zap, UserCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, EmptyState, IconButton, Input, SelectField, SkeletonAvatar, SkeletonText, TextAreaField, toast } from './ui';
import { useTranslation } from 'react-i18next';
import { DEFAULT_FILE_CONSTRAINTS, formatBytes, validateFiles } from '../utils/files';
import { getApiErrorMessage } from '../utils/apiError';

function formatMessageTimestamp(value?: string): string {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    if (diffMs >= 0 && diffMs < 60_000) return 'Только что';
    const sameDay = date.toDateString() === now.toDateString();
    const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    if (sameDay) return `Сегодня, ${time}`;
    return `${date.toLocaleDateString('ru-RU')}, ${time}`;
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

// --- Components ---

const ChatListItem: React.FC<{
    conversation: Conversation;
    isActive: boolean;
    onClick: () => void;
    displayName: string;
    displayAvatar: string;
    badges?: {
        assignee?: string;
        sla?: string;
        overdue?: boolean;
        slaSoon?: boolean;
        stateLabel?: string;
        stateKind?: 'open' | 'waiting' | 'needsReview' | 'done';
        hasNote?: boolean;
    };
    action?: { label: string; onClick: () => void; disabled?: boolean };
}> = ({ conversation, isActive, onClick, displayName, displayAvatar, badges, action }) => {
    // Format timestamp helper
    const lastMsg = conversation.messages.length > 0 ? conversation.messages[conversation.messages.length - 1] : null;
    const { t } = useTranslation();
    const preview = lastMsg
        ? lastMsg.isSystem
            ? t('messages.systemPreview', { text: localizeSystemMessageText(t, lastMsg.text) })
            : !lastMsg.text && lastMsg.attachments?.length
              ? t('messages.attachmentsPreview', { count: lastMsg.attachments.length })
              : lastMsg.text
        : t('messages.startChat');

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={onClick}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onClick();
            }}
            className={`w-full p-4 rounded-2xl flex items-center gap-4 transition-all text-left group border outline-none ${
                isActive 
                    ? 'bg-stone-50 dark:bg-gray-800 text-stone-700 border-stone-500/80 dark:border-gray-500 shadow-sm' 
                    : 'bg-stone-50/70 dark:bg-gray-800/70 border-stone-300/50 dark:border-gray-700 hover:bg-white dark:hover:bg-gray-700 hover:border-stone-300/70 hover:shadow-sm text-stone-600'
            }`}
        >
            <div className="relative shrink-0">
                <img src={displayAvatar} alt="" className="w-12 h-12 rounded-full object-cover bg-stone-200 border border-stone-100" />
                {conversation.unread && !isActive && (
                    <div className="absolute top-0 right-0 w-3 h-3 bg-stone-400 rounded-full border-2 border-stone-50" />
                )}
            </div>
            <div className="min-w-0 flex-grow">
                <div className="flex justify-between items-baseline mb-0.5">
                    <span className={`font-serif font-medium truncate ${isActive ? 'text-stone-900 dark:text-gray-100' : 'text-stone-900 dark:text-gray-100'}`}>{displayName}</span>
                    <span className={`text-[10px] ${isActive ? 'text-stone-400 dark:text-gray-500' : 'text-stone-400 dark:text-gray-500'}`}>
                        {formatMessageTimestamp(lastMsg?.timestamp)}
                    </span>
                </div>
                <div className={`text-xs truncate mb-1 ${isActive ? 'text-stone-900 dark:text-gray-100 font-medium' : 'text-stone-900 dark:text-gray-100 font-medium'}`}>
                    {conversation.opportunityTitle}
                </div>
                <p className={`text-xs truncate ${isActive ? 'text-stone-500 dark:text-gray-400' : 'text-stone-400 dark:text-gray-500'}`}>
                    {preview}
                </p>
                {(badges?.sla || badges?.stateLabel) && (
                    <div className="mt-2 flex flex-wrap gap-2">
                        {badges?.stateLabel && (
                            <span
                                className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border ${
                                    badges.stateKind === 'done'
                                        ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                                        : badges.stateKind === 'needsReview'
                                          ? 'border-stone-200 bg-stone-100 text-stone-700'
                                          : badges.stateKind === 'waiting'
                                            ? 'border-sky-100 bg-sky-50 text-sky-700'
                                            : 'border-stone-200 bg-stone-50 text-stone-600'
                                }`}
                                title={t('messages.crm.stateLabel')}
                            >
                                {badges.stateLabel}
                            </span>
                        )}
                        {badges?.sla && (
                            <span className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border ${
                                badges.overdue
                                    ? 'border-red-100 bg-red-50 text-red-700'
                                    : badges.slaSoon
                                      ? 'border-stone-200 bg-stone-100 text-stone-700'
                                      : 'border-stone-200 bg-stone-50 text-stone-600'
                            }`}>
                                {badges.overdue ? (
                                    <AlertTriangle size={14} className="inline -mt-0.5 mr-2 text-red-600" />
                                ) : (
                                    <Clock size={14} className={`inline -mt-0.5 mr-2 ${badges.slaSoon ? 'text-stone-600' : 'text-stone-400'}`} />
                                )}
                                {badges.sla}
                            </span>
                        )}
                    </div>
                )}
            </div>
            {action && (
                <div className="shrink-0">
                    <button
                        type="button"
                        className={`px-3 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest border transition-colors ${
                            isActive
                                ? 'border-white/10 bg-white/5 text-stone-200 hover:bg-white/10'
                                : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                        }`}
                        disabled={action.disabled}
                        onClick={(e) => {
                            e.stopPropagation();
                            action.onClick();
                        }}
                    >
                        <Zap size={14} className={`inline -mt-0.5 mr-2 ${isActive ? 'text-stone-400' : 'text-stone-500'}`} />
                        {action.label}
                    </button>
                </div>
            )}
        </div>
    );
}

const SystemMessage = ({ text }: { text: string }) => {
    const { t } = useTranslation();
    return (
        <div className="flex justify-center my-6">
            <span className="text-[10px] font-bold uppercase tracking-widest text-stone-700 bg-stone-200/80 backdrop-blur-sm px-4 py-1.5 rounded-full border border-stone-300/70 shadow-sm flex items-center gap-2">
                <CheckCircle size={10} className="text-stone-500"/> {localizeSystemMessageText(t, text)}
            </span>
        </div>
    );
};

const ChatBubble: React.FC<{ message: Message, isMe: boolean }> = ({ message, isMe }) => {
    if (message.isSystem) return <SystemMessage text={message.text} />;

    return (
        <div className={`flex ${isMe ? 'justify-end' : 'justify-start'} mb-4 group`}>
            <div className={`max-w-[85%] md:max-w-[70%] p-4 rounded-2xl text-sm leading-relaxed shadow-sm relative ${
                isMe 
                ? 'bg-stone-900 text-white rounded-br-none' 
                : 'bg-stone-50/90 dark:bg-gray-800 border border-stone-300/70 dark:border-gray-600 text-stone-800 dark:text-gray-200 rounded-bl-none'
            }`}>
                {message.text ? <div>{message.text}</div> : null}

                {message.attachments?.length ? (
                    <div className={`mt-3 grid gap-2 ${message.text ? '' : ''}`}>
                        {message.attachments.map((a) => (
                            <a
                                key={a.id}
                                href={a.url}
                                target="_blank"
                                rel="noreferrer"
                                className={`flex items-center gap-3 rounded-2xl p-3 border transition-colors ${
                                    isMe
                                        ? 'border-white/10 bg-white/5 hover:bg-white/10'
                                        : 'border-stone-200 bg-stone-100/70 hover:bg-white'
                                }`}
                            >
                                <div className={`p-2 rounded-xl ${isMe ? 'bg-white/10' : 'bg-white border border-stone-200'}`}>
                                    {a.kind === 'image' ? <Image size={18} /> : <FileText size={18} />}
                                </div>
                                <div className="min-w-0 flex-grow">
                                    <div className={`font-bold truncate ${isMe ? 'text-white' : 'text-stone-900'}`}>{a.name}</div>
                                    <div className={`text-[10px] ${isMe ? 'text-stone-300' : 'text-stone-400'}`}>
                                        {a.mimeType} • {formatBytes(a.size)}
                                    </div>
                                </div>
                            </a>
                        ))}
                    </div>
                ) : null}
                
                <div className={`text-[10px] mt-1.5 text-right opacity-0 group-hover:opacity-100 transition-opacity absolute -bottom-5 ${isMe ? 'right-0 text-stone-400' : 'left-0 text-stone-400'}`}>
                    {formatMessageTimestamp(message.timestamp)}
                </div>
            </div>
        </div>
    );
};

const _copyToClipboard = async (text: string) => {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        try {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.focus();
            textarea.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(textarea);
            return ok;
        } catch {
            return false;
        }
    }
};

export const MessagesPage = () => {
    const { currentUser, conversations, users, listConversations, sendMessage, updateApplicationStatusInChat, markConversationAsRead, markAllConversationsRead, orgMembers, orgQuickReplies, orgAssignments, setConversationAssignment, orgConversationMetas, updateOrgConversationMeta } = useAppStore();
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { t } = useTranslation();
    
    // State
    const [activeId, setActiveId] = useState<string | null>(null);
    const [inputText, setInputText] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [showUnreadOnly, setShowUnreadOnly] = useState(false);
    type PendingAttachment = Attachment & { status: 'uploading' | 'ready' | 'failed'; progress: number; error?: string; file?: File };
    const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
    
    const scrollRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const emojiRef = useRef<HTMLDivElement>(null);

    const isVolunteer = currentUser?.role === UserRole.VOLUNTEER;
    const getOther = (c: Conversation) => ({
        id: isVolunteer ? c.organizerId : c.volunteerId,
        name: isVolunteer ? c.organizerName : c.volunteerName,
        avatar: isVolunteer ? c.organizerAvatar : c.volunteerAvatar,
    });

    const isOrg = currentUser?.role === UserRole.ORGANIZER;
    const [orgInboxFilter, setOrgInboxFilter] = useState<'all' | 'mine' | 'unassigned' | 'overdue'>('all');
    const [orgStateFilter, setOrgStateFilter] = useState<'all' | OrgConversationState>('all');

    const orgId = useMemo(() => {
        if (!currentUser) return 'org_unknown';
        return orgMembers.find((m) => m.userId === currentUser.id)?.organizationId ?? `org_${currentUser.id}`;
    }, [currentUser, orgMembers]);

    const orgOwnerUserId = useMemo(() => {
        const owner = orgMembers.find((m) => m.organizationId === orgId && m.role === OrgMemberRole.OWNER);
        return owner?.userId ?? currentUser?.id ?? 'unknown';
    }, [currentUser?.id, orgId, orgMembers]);

    const myOrgRole = useMemo(() => {
        if (!currentUser) return null;
        return orgMembers.find((m) => m.organizationId === orgId && m.userId === currentUser.id)?.role ?? null;
    }, [currentUser, orgId, orgMembers]);

    const canOrgWrite = isOrg && !!myOrgRole && myOrgRole !== OrgMemberRole.VIEWER;

    const orgPeople = useMemo(() => {
        return orgMembers
            .filter((m) => m.organizationId === orgId)
            .map((m) => ({
                m,
                u: users.find((u) => u.id === m.userId) ?? null,
            }))
            .sort((a, b) => (a.m.role === OrgMemberRole.OWNER ? -1 : 1) - (b.m.role === OrgMemberRole.OWNER ? -1 : 1));
    }, [orgId, orgMembers, users]);

    const accessibleConversations = useMemo(() => {
        if (!currentUser) return [];
        if (currentUser.role === UserRole.VOLUNTEER) return conversations.filter((c) => c.volunteerId === currentUser.id);
        // Organizer team: see all org chats via ownerId (conversation.organizerId = owner user in mock)
        return conversations.filter((c) => c.organizerId === orgOwnerUserId);
    }, [conversations, currentUser, orgOwnerUserId]);

    const [listItems, setListItems] = useState<Conversation[]>([]);
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [isListLoading, setIsListLoading] = useState(false);
    const [isListLoadingMore, setIsListLoadingMore] = useState(false);

    const loadListFirst = async () => {
        if (!currentUser) return;
        setIsListLoading(true);
        const res = await listConversations({
            volunteerId: currentUser.role === UserRole.VOLUNTEER ? currentUser.id : undefined,
            organizerId: currentUser.role === UserRole.ORGANIZER ? orgOwnerUserId : undefined,
            page: { limit: 40, cursor: null },
        });
        if ('error' in res) {
            toast.error(getApiErrorMessage(t, res.error));
            setListItems([]);
            setNextCursor(null);
            setIsListLoading(false);
            return;
        }
        setListItems(res.page.items);
        setNextCursor(res.page.nextCursor ?? null);
        setIsListLoading(false);
    };

    const loadListMore = async () => {
        if (!currentUser || !nextCursor || isListLoadingMore) return;
        setIsListLoadingMore(true);
        const res = await listConversations({
            volunteerId: currentUser.role === UserRole.VOLUNTEER ? currentUser.id : undefined,
            organizerId: currentUser.role === UserRole.ORGANIZER ? orgOwnerUserId : undefined,
            page: { limit: 40, cursor: nextCursor },
        });
        if ('error' in res) {
            toast.error(getApiErrorMessage(t, res.error));
            setIsListLoadingMore(false);
            return;
        }
        setListItems((prev) => [...prev, ...res.page.items]);
        setNextCursor(res.page.nextCursor ?? null);
        setIsListLoadingMore(false);
    };

    useEffect(() => {
        void loadListFirst();
    }, [currentUser?.id, currentUser?.role, orgOwnerUserId]);

    // Keep list view in sync with local store updates (e.g., new messages)
    useEffect(() => {
        setListItems((prev) =>
            prev.map((c) => {
                const fresh = accessibleConversations.find((x) => x.id === c.id);
                return fresh ?? c;
            })
        );
    }, [accessibleConversations]);

    const isOverdue = (slaDueAt?: string) => {
        if (!slaDueAt) return false;
        return new Date(slaDueAt).getTime() < Date.now();
    };

    const isDueSoon = (slaDueAt?: string) => {
        if (!slaDueAt) return false;
        const ms = new Date(slaDueAt).getTime() - Date.now();
        return ms > 0 && ms <= 2 * 60 * 60 * 1000;
    };

    const dueLabel = (slaDueAt?: string) => {
        if (!slaDueAt) return t('messages.assignment.slaNone');
        const ms = new Date(slaDueAt).getTime() - Date.now();
        const m = Math.round(ms / 60000);
        if (m <= 0) return t('messages.assignment.slaOverdue');
        if (m < 60) return t('messages.assignment.slaInMinutes', { n: m });
        const h = Math.round(m / 60);
        return t('messages.assignment.slaInHours', { n: h });
    };

    const filteredConversations = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const list = listItems.filter((c) => {
            const other = getOther(c);
            const matches = !q || other.name.toLowerCase().includes(q) || c.opportunityTitle.toLowerCase().includes(q);
            if (!matches) return false;
            if (showUnreadOnly && !c.unread) return false;
            if (!isOrg) return true;

            const a = orgAssignments.find((x) => x.organizationId === orgId && x.conversationId === c.id) ?? null;
            const overdue = isOverdue(a?.slaDueAt);
            if (orgInboxFilter === 'mine') return a?.assignedToUserId === currentUser?.id;
            if (orgInboxFilter === 'unassigned') return !a?.assignedToUserId;
            if (orgInboxFilter === 'overdue') return overdue;
            const meta = orgConversationMetas.find((m) => m.organizationId === orgId && m.conversationId === c.id) ?? null;
            const state = meta?.state ?? OrgConversationState.OPEN;
            if (orgStateFilter !== 'all' && state !== orgStateFilter) return false;
            return true;
        });
        const withOrder = list.map((c, index) => ({ c, index }));
        withOrder.sort((a, b) => {
            const aTime = a.c.messages.length ? a.c.messages[a.c.messages.length - 1].timestamp : '';
            const bTime = b.c.messages.length ? b.c.messages[b.c.messages.length - 1].timestamp : '';
            const cmp = String(bTime).localeCompare(String(aTime));
            if (cmp !== 0) return cmp;
            return a.index - b.index;
        });
        return withOrder.map((x) => x.c);
    }, [
        listItems,
        currentUser?.id,
        getOther,
        isOrg,
        orgAssignments,
        orgConversationMetas,
        orgId,
        orgInboxFilter,
        orgStateFilter,
        searchQuery,
        showUnreadOnly,
    ]);

    const unreadCount = useMemo(() => listItems.filter((c) => c.unread).length, [listItems]);

    const activeConversation = accessibleConversations.find(c => c.id === activeId) ?? listItems.find((c) => c.id === activeId);
    const isUploading = pendingAttachments.some(a => a.status === 'uploading');
    const hasFailedUploads = pendingAttachments.some(a => a.status === 'failed');

    const templates = useMemo(() => {
        if (!isOrg) return [];
        return orgQuickReplies.filter((x) => x.organizationId === orgId);
    }, [isOrg, orgId, orgQuickReplies]);

    const canUseTemplates = canOrgWrite;
    const [tplPick, setTplPick] = useState<string>(t('messages.templates.pick'));

    useEffect(() => {
        setTplPick(t('messages.templates.pick'));
    }, [t]);

    const activeAssignment = useMemo(() => {
        if (!isOrg || !activeConversation) return null;
        return orgAssignments.find((x) => x.organizationId === orgId && x.conversationId === activeConversation.id) ?? null;
    }, [activeConversation?.id, isOrg, orgAssignments, orgId]);

    const assignedToUser = useMemo(() => {
        if (!activeAssignment?.assignedToUserId) return null;
        return users.find((u) => u.id === activeAssignment.assignedToUserId) ?? null;
    }, [activeAssignment?.assignedToUserId, users]);

    const activeMeta = useMemo(() => {
        if (!isOrg || !activeConversation) return null;
        return orgConversationMetas.find((m) => m.organizationId === orgId && m.conversationId === activeConversation.id) ?? null;
    }, [activeConversation?.id, isOrg, orgConversationMetas, orgId]);

    const [noteDraft, setNoteDraft] = useState('');
    const [showOrgPanel, setShowOrgPanel] = useState(false);
    const [showTemplates, setShowTemplates] = useState(false);
    const canAssignActive = isOrg && canOrgWrite && !activeAssignment?.assignedToUserId;
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);

    useEffect(() => {
        setNoteDraft(activeMeta?.internalNote ?? '');
    }, [activeMeta?.id]);

    useEffect(() => {
        if (!isMenuOpen) return;
        const onClick = (e: MouseEvent) => {
            if (!menuRef.current || menuRef.current.contains(e.target as Node)) return;
            setIsMenuOpen(false);
        };
        document.addEventListener('mousedown', onClick);
        return () => document.removeEventListener('mousedown', onClick);
    }, [isMenuOpen]);

    useEffect(() => {
        if (!showEmojiPicker) return;
        const onClick = (e: MouseEvent) => {
            if (!emojiRef.current || emojiRef.current.contains(e.target as Node)) return;
            setShowEmojiPicker(false);
        };
        document.addEventListener('mousedown', onClick);
        return () => document.removeEventListener('mousedown', onClick);
    }, [showEmojiPicker]);

    const stateOptions = [
        t('messages.crm.state.open'),
        t('messages.crm.state.waiting'),
        t('messages.crm.state.needsReview'),
        t('messages.crm.state.done'),
    ];

    const stateValue =
        activeMeta?.state === OrgConversationState.DONE
            ? t('messages.crm.state.done')
            : activeMeta?.state === OrgConversationState.WAITING_VOLUNTEER
              ? t('messages.crm.state.waiting')
              : activeMeta?.state === OrgConversationState.NEEDS_REVIEW
                ? t('messages.crm.state.needsReview')
                : t('messages.crm.state.open');

    const handleAssign = async (userId?: string) => {
        if (!activeConversation) return;
        const res = await setConversationAssignment(activeConversation.id, userId, { slaDueAt: activeAssignment?.slaDueAt, priority: activeAssignment?.priority });
        if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
        else toast.success(t('messages.assignment.updated'));
    };

    const handleSla = async (hours: number) => {
        if (!activeConversation) return;
        const slaDueAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
        const res = await setConversationAssignment(activeConversation.id, activeAssignment?.assignedToUserId, { slaDueAt, priority: activeAssignment?.priority });
        if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
        else toast.success(t('messages.assignment.updated'));
    };

    // Initial Load / Navigation Handling
    useEffect(() => {
        const queryId = searchParams.get('c');
        if (queryId) {
            setActiveId(queryId);
            return;
        }
        if (location.state?.conversationId) {
            setActiveId(location.state.conversationId);
        } else if (location.state?.applicationId) {
            const conv = (accessibleConversations.find(c => c.applicationId === location.state.applicationId) ?? listItems.find((c) => c.applicationId === location.state.applicationId)) ?? null;
            if (conv) setActiveId(conv.id);
        } else if (listItems.length > 0 && !activeId) {
            // Select first by default on desktop only
            if (window.matchMedia("(min-width: 768px)").matches) {
                setActiveId(listItems[0]?.id ?? null);
            }
        }
    }, [location.state, listItems, searchParams]);

    // Mark as read when active
    useEffect(() => {
        if (activeId) {
            markConversationAsRead(activeId);
        }
    }, [activeId]);
    
    useEffect(() => {
        setIsMenuOpen(false);
        setShowEmojiPicker(false);
    }, [activeId]);

    // Scroll to bottom on new message
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [activeConversation?.messages]);

    // Auto-resize textarea
    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
        }
    }, [inputText]);

    // Handlers
    const handleSend = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!activeId || !currentUser) return;
        if (!inputText.trim() && pendingAttachments.length === 0) return;

        const hasUploading = pendingAttachments.some(a => a.status === 'uploading');
        const hasFailed = pendingAttachments.some(a => a.status === 'failed');
        if (hasUploading) {
            toast.error(t('files.uploadInProgress'));
            return;
        }
        if (hasFailed) {
            toast.error(t('files.uploadFailed'));
            return;
        }

        const toSend = pendingAttachments
            .filter(a => a.status === 'ready')
            .map(({ status: _st, progress: _pr, error: _er, file: _fl, ...rest }) => rest);

        await sendMessage(activeId, inputText.trim(), currentUser.id, toSend.length ? toSend : undefined);
        setInputText('');
        setPendingAttachments([]);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleStatusChange = async (status: ApplicationStatus) => {
        if (!activeId) return;
        const res = await updateApplicationStatusInChat(activeId, status);
        if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
    };

    const handleFileClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files ? (Array.from(e.target.files) as File[]) : [];
        if (!files.length) return;

        const { accepted, rejected, constraints } = validateFiles(files, { existingCount: pendingAttachments.length, constraints: DEFAULT_FILE_CONSTRAINTS });
        for (const r of rejected) {
            const msg =
                r.reason === 'too_many'
                    ? t('files.tooMany', { max: constraints.maxFiles })
                    : r.reason === 'too_large'
                    ? t('files.tooLarge', { name: r.file.name, max: formatBytes(constraints.maxSizeBytes) })
                    : t('files.typeNotAllowed', { name: r.file.name });
            toast.error(msg);
        }

        const mapped = accepted.map((f) => ({
            id: `att_${Date.now()}_${Math.random().toString(16).slice(2)}`,
            kind: f.type.startsWith('image/') ? 'image' : 'file',
            name: f.name,
            mimeType: f.type || 'application/octet-stream',
            size: f.size,
            file: f,
            ...(() => {
                try {
                    return { url: URL.createObjectURL(f), status: 'uploading' as const, progress: 0 };
                } catch (err) {
                    return { url: '', status: 'failed' as const, progress: 0, error: String(err) };
                }
            })(),
        }));

        setPendingAttachments((prev) => [...prev, ...mapped]);

        mapped.filter((m) => m.status === 'uploading').forEach((m) => {
            const totalMs = 900;
            const start = Date.now();
            const timer = window.setInterval(() => {
                const p = Math.min(100, Math.round(((Date.now() - start) / totalMs) * 100));
                setPendingAttachments((prev) => prev.map((x) => (x.id === m.id ? { ...x, progress: p } : x)));
                if (p >= 100) {
                    window.clearInterval(timer);
                    setPendingAttachments((prev) => prev.map((x) => (x.id === m.id ? { ...x, status: 'ready', progress: 100 } : x)));
                }
            }, 80);
        });

        // allow picking same file again
        e.target.value = '';
    };

    if (!currentUser) return null;

    return (
        // Custom Page Container specifically for Chat to ensure full height without scrolling the body
        <div className="pt-24 md:pt-28 h-[100dvh] bg-stone-100 dark:bg-gray-950 flex flex-col overflow-hidden">
            <div className="flex-grow w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-4 md:pb-6 min-h-0">
                <div className="flex gap-6 h-full">
                    
                    {/* LIST VIEW */}
                    <div className={`
                        w-full md:w-80 lg:w-96 flex-col bg-gradient-to-b from-stone-200/80 via-stone-100/80 to-stone-200/70 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900 rounded-[2rem] border border-stone-300/80 dark:border-gray-700 shadow-lg shadow-stone-200/50 overflow-hidden shrink-0
                        ${activeId ? 'hidden md:flex' : 'flex'}
                    `}>
                        <div className="p-5 border-b border-stone-300/70 dark:border-gray-700 bg-stone-50/95 dark:bg-gray-800/95 backdrop-blur-xl z-10">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                                <div>
                                    <h2 className="text-2xl font-serif text-stone-900 dark:text-gray-100">{t('messages.title')}</h2>
                                    <div className="text-xs text-stone-500 dark:text-gray-400 mt-1">
                                        {t('messages.unreadCount', { count: unreadCount })}
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                                    <Button
                                        variant={showUnreadOnly ? 'secondary' : 'ghost'}
                                        className="text-xs px-3 py-1.5 rounded-xl whitespace-nowrap"
                                        onClick={() => setShowUnreadOnly((prev) => !prev)}
                                    >
                                        {t('messages.unreadOnly')}
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        className="text-xs px-3 py-1.5 rounded-xl whitespace-nowrap"
                                        onClick={() => markAllConversationsRead()}
                                        disabled={unreadCount === 0}
                                    >
                                        {t('messages.markAllRead')}
                                    </Button>
                                </div>
                            </div>
                            <div className={`grid gap-3 ${isOrg ? 'grid-cols-1' : 'grid-cols-1'}`}>
                                <Input
                                    aria-label={t('messages.searchAria')}
                                    icon={Search}
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={t('messages.searchPlaceholder')}
                                    className="pl-9 shadow-none focus:shadow-none bg-white/90 border-stone-300/70"
                                />

                                {isOrg && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <SelectField
                                            label={t('messages.inboxFilter.title')}
                                            options={[
                                                t('messages.inboxFilter.all'),
                                                t('messages.inboxFilter.mine'),
                                                t('messages.inboxFilter.unassigned'),
                                                t('messages.inboxFilter.overdue'),
                                            ]}
                                            value={
                                                orgInboxFilter === 'mine'
                                                    ? t('messages.inboxFilter.mine')
                                                    : orgInboxFilter === 'unassigned'
                                                      ? t('messages.inboxFilter.unassigned')
                                                      : orgInboxFilter === 'overdue'
                                                        ? t('messages.inboxFilter.overdue')
                                                        : t('messages.inboxFilter.all')
                                            }
                                            onChange={(v) => {
                                                const next =
                                                    v === t('messages.inboxFilter.mine')
                                                        ? 'mine'
                                                        : v === t('messages.inboxFilter.unassigned')
                                                          ? 'unassigned'
                                                          : v === t('messages.inboxFilter.overdue')
                                                            ? 'overdue'
                                                            : 'all';
                                                setOrgInboxFilter(next);
                                            }}
                                        />

                                        <SelectField
                                            label={t('messages.crm.filterTitle')}
                                            options={[
                                                t('messages.crm.filterAny'),
                                                t('messages.crm.state.open'),
                                                t('messages.crm.state.waiting'),
                                                t('messages.crm.state.needsReview'),
                                                t('messages.crm.state.done'),
                                            ]}
                                            value={
                                                orgStateFilter === OrgConversationState.OPEN
                                                    ? t('messages.crm.state.open')
                                                    : orgStateFilter === OrgConversationState.WAITING_VOLUNTEER
                                                      ? t('messages.crm.state.waiting')
                                                      : orgStateFilter === OrgConversationState.NEEDS_REVIEW
                                                        ? t('messages.crm.state.needsReview')
                                                        : orgStateFilter === OrgConversationState.DONE
                                                          ? t('messages.crm.state.done')
                                                          : t('messages.crm.filterAny')
                                            }
                                            onChange={(v) => {
                                                const next: 'all' | OrgConversationState =
                                                    v === t('messages.crm.state.open')
                                                        ? OrgConversationState.OPEN
                                                        : v === t('messages.crm.state.waiting')
                                                          ? OrgConversationState.WAITING_VOLUNTEER
                                                          : v === t('messages.crm.state.needsReview')
                                                            ? OrgConversationState.NEEDS_REVIEW
                                                            : v === t('messages.crm.state.done')
                                                              ? OrgConversationState.DONE
                                                              : 'all';
                                                setOrgStateFilter(next);
                                            }}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="flex-grow overflow-y-auto custom-scrollbar p-3 space-y-3 bg-stone-100/60 dark:bg-gray-900/60">
                            {isListLoading && (
                                <div className="p-3 space-y-3">
                                    {Array.from({ length: 5 }).map((_, index) => (
                                        <div key={index} className="w-full p-4 rounded-2xl flex items-center gap-4 border border-stone-300/50 bg-stone-50/70">
                                            <SkeletonAvatar size={48} />
                                            <div className="min-w-0 flex-grow">
                                                <SkeletonText lines={2} />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                            {filteredConversations.length > 0 ? (
                              <>
                                {filteredConversations.map((c) => {
                                  const other = getOther(c);
                                  const isActive = c.id === activeId;
                                  const a = isOrg ? (orgAssignments.find((x) => x.organizationId === orgId && x.conversationId === c.id) ?? null) : null;
                                  const overdue = isOverdue(a?.slaDueAt);
                                  const slaSoon = !overdue && isDueSoon(a?.slaDueAt);
                                  const m = isOrg ? (orgConversationMetas.find((x) => x.organizationId === orgId && x.conversationId === c.id) ?? null) : null;
                                  const stateLabel =
                                      !isOrg
                                          ? undefined
                                          : m?.state === OrgConversationState.DONE
                                            ? t('messages.crm.state.done')
                                            : m?.state === OrgConversationState.WAITING_VOLUNTEER
                                              ? t('messages.crm.state.waiting')
                                              : m?.state === OrgConversationState.NEEDS_REVIEW
                                                ? t('messages.crm.state.needsReview')
                                                : t('messages.crm.state.open');
                                  const stateKind =
                                      !isOrg
                                          ? undefined
                                          : m?.state === OrgConversationState.DONE
                                            ? 'done'
                                            : m?.state === OrgConversationState.WAITING_VOLUNTEER
                                              ? 'waiting'
                                              : m?.state === OrgConversationState.NEEDS_REVIEW
                                                ? 'needsReview'
                                                : 'open';
                                  const canAssignMe = isOrg && canOrgWrite && !a?.assignedToUserId;
                                  return (
                                    <ChatListItem
                                      key={c.id}
                                      conversation={c}
                                      isActive={isActive}
                                      onClick={() => setActiveId(c.id)}
                                      displayName={other.name}
                                      displayAvatar={other.avatar}
                                      badges={isOrg ? {
                                        stateLabel,
                                        stateKind,
                                        sla: a?.slaDueAt ? dueLabel(a.slaDueAt) : undefined,
                                        overdue,
                                        slaSoon
                                      } : undefined}
                                      action={canAssignMe ? {
                                        label: t('messages.assignment.assignMe'),
                                        onClick: () => {
                                          void handleAssign(currentUser?.id);
                                        },
                                        disabled: !currentUser
                                      } : undefined}
                                    />
                                  );
                                })}
                              </>
                            ) : !isListLoading ? (
                                <div className="p-4">
                                    <EmptyState
                                        title={t('messages.emptyTitle')}
                                        description={t('messages.emptyDesc')}
                                    />
                                </div>
                            ) : null}

                            {!isListLoading && nextCursor && filteredConversations.length > 0 && (
                                <div className="pt-2">
                                    <Button
                                        variant="secondary"
                                        className="w-full justify-center"
                                        onClick={() => void loadListMore()}
                                        disabled={isListLoadingMore}
                                    >
                                        {isListLoadingMore ? t('common.loading') : t('opportunities.loadMore')}
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="hidden md:block w-px bg-gradient-to-b from-transparent via-stone-300/80 dark:via-gray-700 to-transparent" />

                    {/* CHAT VIEW */}
                    <div className={`
                        flex-grow bg-gradient-to-b from-stone-50/95 via-stone-100/80 to-stone-200/50 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900 rounded-[2rem] border border-stone-300/80 dark:border-gray-700 shadow-xl shadow-stone-200/50 flex-col overflow-hidden relative
                        ${!activeId ? 'hidden md:flex' : 'flex'}
                    `}>
                        {activeId && activeConversation ? (
                            <>
                                {/* Header */}
                                <div className="p-4 border-b border-stone-300/80 dark:border-gray-700 flex items-center justify-between bg-stone-50/95 dark:bg-gray-800/95 z-20 shadow-sm">
                                    <div className="flex items-center gap-3 md:gap-4 overflow-hidden">
                                        <IconButton
                                            aria-label="Назад к списку"
                                            variant="ghost"
                                            className="md:hidden p-2 -ml-2 rounded-full text-stone-500 hover:text-stone-900"
                                            onClick={() => setActiveId(null)}
                                        >
                                            <ChevronLeft size={24} />
                                        </IconButton>
                                        {(() => {
                                            const other = getOther(activeConversation);
                                            return (
                                              <div className="w-10 h-10 md:w-11 md:h-11 rounded-full bg-stone-100 overflow-hidden shrink-0 border border-stone-100">
                                                  <img src={other.avatar} alt="" className="w-full h-full object-cover" />
                                              </div>
                                            );
                                        })()}
                                        <div className="min-w-0">
                                            <h3 className="font-serif font-bold text-stone-900 dark:text-gray-100 leading-none mb-1 truncate">{getOther(activeConversation).name}</h3>
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-[10px] uppercase font-bold tracking-wider text-stone-500 shrink-0">{t('messages.application')}:</span>
                                                <span className="text-xs text-stone-700 truncate">{activeConversation.opportunityTitle}</span>
                                                {activeConversation.applicationStatus === ApplicationStatus.APPROVED && <CheckCircle size={12} className="text-emerald-500 shrink-0" />}
                                                {activeConversation.applicationStatus === ApplicationStatus.REJECTED && <XCircle size={12} className="text-stone-500 shrink-0" />}
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div className="flex items-center gap-1 md:gap-2 shrink-0 pl-2">
                                        {/* Organizer Actions */}
                                        {isOrg && activeConversation.applicationStatus === ApplicationStatus.PENDING && (
                                            <>
                                                <Button
                                                    onClick={() => handleStatusChange(ApplicationStatus.REJECTED)}
                                                    variant="ghost"
                                                    className="text-xs px-3 py-2 rounded-full text-rose-700 hover:text-rose-800 hover:bg-rose-50 border border-rose-200/70"
                                                >
                                                    Отклонить
                                                </Button>
                                                <Button
                                                    onClick={() => handleStatusChange(ApplicationStatus.APPROVED)}
                                                    variant="ghost"
                                                    className="text-xs px-3 py-2 rounded-full text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 border border-emerald-200/70"
                                                >
                                                    Принять
                                                </Button>
                                            </>
                                        )}
                                        {activeConversation && (
                                            <Button
                                                onClick={() => navigate(`/opportunities/${activeConversation.opportunityId}`)}
                                                variant="ghost"
                                                className="text-xs px-3 py-2 rounded-full text-stone-600 hover:text-stone-800 hover:bg-stone-100 border border-stone-300/70"
                                            >
                                                {t('messages.menu.openOpportunity')}
                                            </Button>
                                        )}
                                        {isOrg && canOrgWrite && !activeAssignment?.assignedToUserId && (
                                            <button
                                                type="button"
                                                className="hidden md:inline-flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest border border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                                                onClick={() => void handleAssign(currentUser?.id)}
                                            >
                                                <Zap size={14} className="text-stone-500" />
                                                {t('messages.assignment.assignMe')}
                                            </button>
                                        )}
                                        {canAssignActive && (
                                            <div className="relative" ref={menuRef}>
                                                <IconButton
                                                    aria-label={t('messages.menu.open')}
                                                    variant="ghost"
                                                    className="p-2 rounded-lg text-stone-300 hover:text-stone-600"
                                                    onClick={() => setIsMenuOpen((prev) => !prev)}
                                                >
                                                    <MoreHorizontal size={20} />
                                                </IconButton>
                                                {isMenuOpen && activeConversation && (
                                                    <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-stone-200 bg-white shadow-xl overflow-hidden z-30">
                                                        <button
                                                            type="button"
                                                            className="w-full text-left px-4 py-3 text-sm text-stone-700 hover:bg-stone-50"
                                                            onClick={() => {
                                                                void handleAssign(currentUser?.id);
                                                                setIsMenuOpen(false);
                                                            }}
                                                        >
                                                            {t('messages.menu.assignMe')}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                        <IconButton
                                            aria-label={t('messages.menu.closeChat')}
                                            variant="outline"
                                            className="p-2 md:px-3 md:py-1.5 rounded-full bg-stone-50 text-stone-500 border border-stone-300 hover:bg-stone-100 hover:border-stone-400"
                                            onClick={() => setActiveId(null)}
                                        >
                                            <X size={18} />
                                        </IconButton>
                                    </div>
                                </div>

                                {isOrg && (assignedToUser || (activeMeta?.internalNote && activeMeta.internalNote.trim())) && (
                                    <div className="px-4 py-2 border-b border-stone-300/70 bg-stone-200/50">
                                        <div className="flex flex-wrap gap-2 text-[10px] font-semibold uppercase tracking-widest text-stone-600">
                                            {assignedToUser && (
                                                <span className="px-3 py-1.5 rounded-full border border-stone-300/70 bg-stone-50 text-stone-700">
                                                    <UserCircle2 size={12} className="inline -mt-0.5 mr-2 text-stone-500" />
                                                    {t('messages.assignment.assignedTo', { name: assignedToUser.name.split(' ')[0] })}
                                                </span>
                                            )}
                                            {activeMeta?.internalNote && activeMeta.internalNote.trim() && (
                                                <span
                                                    className="px-3 py-1.5 rounded-full border border-stone-300/70 bg-stone-50 text-stone-700"
                                                    title={t('messages.crm.internalNote')}
                                                >
                                                    <FileText size={12} className="inline -mt-0.5 mr-2 text-stone-500" />
                                                    {t('messages.crm.internalNoteShort')}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Messages Area */}
                                <div role="log" aria-live="polite" aria-label={t('messages.chatAreaLabel', 'Chat messages')} className="flex-grow overflow-y-auto custom-scrollbar p-4 md:p-6 bg-stone-100/85 dark:bg-gray-900/85 space-y-4" ref={scrollRef}>
                                    <div className="flex justify-center py-4">
                                        <div className="text-xs text-stone-700 font-medium bg-stone-200/80 px-3 py-1 rounded-full border border-stone-300/70">{t('messages.dialogStart')}</div>
                                    </div>
                                    {activeConversation.messages.map(msg => (
                                        <ChatBubble 
                                            key={msg.id} 
                                            message={msg} 
                                            isMe={msg.senderId === currentUser.id} 
                                        />
                                    ))}
                                    {isUploading && (
                                        <div className="flex justify-end mb-4">
                                             <div className="bg-stone-900/50 text-white p-3 rounded-2xl rounded-br-none flex items-center gap-2 text-xs">
                                                 <Loader2 className="animate-spin" size={14} /> {t('messages.uploading')}
                                             </div>
                                        </div>
                                    )}
                                </div>

                                {/* Input Area */}
                                <div className="p-4 bg-stone-50/95 dark:bg-gray-800/95 border-t border-stone-300/80 dark:border-gray-700 z-20">
                                    {isOrg && (
                                        <div className="mb-3">
                                            <div className="flex items-center justify-between gap-2 mb-2">
                                                <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                                                    {t('messages.teamPanel.title')}
                                                </div>
                                                <Button
                                                    variant="ghost"
                                                    className="text-xs px-3 py-1.5 rounded-xl"
                                                    onClick={() => setShowOrgPanel((prev) => !prev)}
                                                >
                                                    {showOrgPanel ? t('messages.teamPanel.hide') : t('messages.teamPanel.show')}
                                                </Button>
                                            </div>
                                            <AnimatePresence initial={false}>
                                                {showOrgPanel && (
                                                    <motion.div
                                                        initial={{ opacity: 0, height: 0 }}
                                                        animate={{ opacity: 1, height: 'auto' }}
                                                        exit={{ opacity: 0, height: 0 }}
                                                        className="bg-stone-100/90 border border-stone-300/70 rounded-2xl p-3 overflow-hidden"
                                                    >
                                                        <div className="flex flex-col md:flex-row md:items-end gap-3 md:justify-between">
                                                            <div className="flex-grow min-w-0">
                                                                <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                                                                    {t('messages.assignment.title')}
                                                                </div>
                                                                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                                                                    <SelectField
                                                                        label={t('messages.assignment.assignee')}
                                                                        options={[
                                                                            t('messages.assignment.unassigned'),
                                                                            ...orgPeople.map(({ m, u }) => `${u?.name ?? 'User'} — ${m.role}`),
                                                                        ]}
                                                                        value={
                                                                            assignedToUser
                                                                                ? `${assignedToUser.name} — ${
                                                                                    orgMembers.find((m) => m.organizationId === orgId && m.userId === assignedToUser.id)?.role ?? ''
                                                                                  }`
                                                                                : t('messages.assignment.unassigned')
                                                                        }
                                                                        onChange={(v) => {
                                                                            const pick = orgPeople.find(({ m, u }) => `${u?.name ?? 'User'} — ${m.role}` === v);
                                                                            void handleAssign(pick?.u?.id);
                                                                        }}
                                                                        disabled={!canOrgWrite}
                                                                    />
                                                                    <div>
                                                                        <div className="text-xs font-semibold text-stone-700">{t('messages.assignment.sla')}</div>
                                                                        <div className="mt-2 flex flex-wrap items-center gap-2">
                                                                            <span className={`text-xs font-semibold ${activeAssignment?.slaDueAt && isOverdue(activeAssignment.slaDueAt) ? 'text-red-700' : 'text-stone-600'}`}>
                                                                                {activeAssignment?.slaDueAt && isOverdue(activeAssignment.slaDueAt) ? (
                                                                                    <span className="inline-flex items-center gap-2"><AlertTriangle size={14} /> {dueLabel(activeAssignment.slaDueAt)}</span>
                                                                                ) : (
                                                                                    <span className="inline-flex items-center gap-2"><Clock size={14} className="text-stone-400" /> {dueLabel(activeAssignment?.slaDueAt)}</span>
                                                                                )}
                                                                            </span>
                                                                            <div className="flex-grow" />
                                                                            <Button variant="ghost" onClick={() => void handleSla(2)} disabled={!canOrgWrite}>
                                                                                <Zap size={16} /> {t('messages.assignment.sla2h')}
                                                                            </Button>
                                                                            <Button variant="ghost" onClick={() => void handleSla(24)} disabled={!canOrgWrite}>
                                                                                <Clock size={16} /> {t('messages.assignment.sla24h')}
                                                                            </Button>
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                                                                    <SelectField
                                                                        label={t('messages.crm.stateLabel')}
                                                                        options={stateOptions}
                                                                        value={stateValue}
                                                                        onChange={(v) => {
                                                                            const next: OrgConversationState =
                                                                                v === t('messages.crm.state.done')
                                                                                    ? OrgConversationState.DONE
                                                                                    : v === t('messages.crm.state.waiting')
                                                                                      ? OrgConversationState.WAITING_VOLUNTEER
                                                                                      : v === t('messages.crm.state.needsReview')
                                                                                        ? OrgConversationState.NEEDS_REVIEW
                                                                                        : OrgConversationState.OPEN;
                                                                            void (async () => {
                                                                                if (!activeConversation) return;
                                                                                const res = await updateOrgConversationMeta(activeConversation.id, { state: next });
                                                                                if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                                                                                else toast.success(t('messages.crm.saved'));
                                                                            })();
                                                                        }}
                                                                        disabled={!canOrgWrite}
                                                                    />
                                                                    <div className="flex items-end gap-2">
                                                                        <Button
                                                                            variant="secondary"
                                                                            className="rounded-2xl"
                                                                            onClick={() => {
                                                                                void (async () => {
                                                                                    if (!activeConversation) return;
                                                                                    const res = await updateOrgConversationMeta(activeConversation.id, { state: OrgConversationState.NEEDS_REVIEW });
                                                                                    if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                                                                                    else toast.success(t('messages.crm.saved'));
                                                                                })();
                                                                            }}
                                                                            disabled={!canOrgWrite}
                                                                        >
                                                                            {t('orgInbox.actions.markNeedsReview')}
                                                                        </Button>
                                                                        <Button
                                                                            variant="secondary"
                                                                            className="rounded-2xl"
                                                                            onClick={() => {
                                                                                void (async () => {
                                                                                    if (!activeConversation) return;
                                                                                    const res = await updateOrgConversationMeta(activeConversation.id, { state: OrgConversationState.DONE });
                                                                                    if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                                                                                    else toast.success(t('messages.crm.saved'));
                                                                                })();
                                                                            }}
                                                                            disabled={!canOrgWrite}
                                                                        >
                                                                            {t('orgInbox.actions.markDone')}
                                                                        </Button>
                                                                    </div>
                                                                    <div className="flex items-end gap-2 md:col-span-2">
                                                                        <div className="flex-grow min-w-0">
                                                                            <TextAreaField
                                                                                label={t('messages.crm.internalNote')}
                                                                                value={noteDraft}
                                                                                onChange={(e) => setNoteDraft(e.target.value)}
                                                                                rows={3}
                                                                                containerClassName="mb-0"
                                                                            />
                                                                        </div>
                                                                        <Button
                                                                            className="rounded-2xl"
                                                                            onClick={() => {
                                                                                void (async () => {
                                                                                    if (!activeConversation) return;
                                                                                    const res = await updateOrgConversationMeta(activeConversation.id, { internalNote: noteDraft.trim() || undefined });
                                                                                    if ('error' in res) toast.error(getApiErrorMessage(t, res.error));
                                                                                    else toast.success(t('messages.crm.saved'));
                                                                                })();
                                                                            }}
                                                                            disabled={!canOrgWrite}
                                                                        >
                                                                            {t('common.save')}
                                                                        </Button>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    )}
                                    {pendingAttachments.length > 0 && (
                                        <div className="mb-3 flex flex-wrap gap-2">
                                                    {pendingAttachments.map((a) => (
                                                <div key={a.id} className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-stone-100/90 border border-stone-300/70 text-stone-700">
                                                    {a.kind === 'image' ? <Image size={16} className="text-stone-400" /> : <FileText size={16} className="text-stone-400" />}
                                                    <span className="text-xs font-semibold max-w-[220px] truncate">{a.name}</span>
                                                    <span className="text-[10px] text-stone-400 tabular-nums">
                                                        {a.status === 'uploading' ? `${a.progress}%` : a.status === 'ready' ? 'OK' : t('files.failedShort')}
                                                    </span>
                                                    {a.status === 'failed' && (
                                                        <button
                                                            type="button"
                                                            className="text-[10px] font-bold uppercase tracking-widest text-stone-500 hover:text-stone-900"
                                                            onClick={() => {
                                                                setPendingAttachments((prev) =>
                                                                    prev.map((x) => {
                                                                        if (x.id !== a.id) return x;
                                                                        try {
                                                                            if (!x.file) return { ...x, status: 'failed', error: 'missing file' };
                                                                            const url = URL.createObjectURL(x.file);
                                                                            return { ...x, url, status: 'uploading', progress: 0, error: undefined };
                                                                        } catch (err) {
                                                                            return { ...x, status: 'failed', error: String(err) };
                                                                        }
                                                                    })
                                                                );
                                                            }}
                                                        >
                                                            {t('files.retry')}
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="p-1 rounded-full hover:bg-stone-100 text-stone-400 hover:text-stone-900"
                                                        aria-label={t('messages.removeAttachment')}
                                                        onClick={() => {
                                                            try { URL.revokeObjectURL(a.url); } catch {}
                                                            setPendingAttachments((prev) => prev.filter(x => x.id !== a.id));
                                                        }}
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {canUseTemplates && templates.length > 0 && (
                                        <div className="mb-3">
                                            <button
                                                type="button"
                                                className="text-[10px] font-bold uppercase tracking-widest text-stone-500 hover:text-stone-900"
                                                onClick={() => setShowTemplates((prev) => !prev)}
                                            >
                                                {showTemplates ? t('messages.templates.hide') : t('messages.templates.show')}
                                            </button>
                                            {showTemplates && (
                                                <div className="mt-2">
                                                    <SelectField
                                                        label={t('messages.templates.title')}
                                                        options={[t('messages.templates.pick'), ...templates.map((x) => x.title)]}
                                                        value={tplPick}
                                                        onChange={(v) => {
                                                            setTplPick(v);
                                                            const found = templates.find((x) => x.title === v);
                                                            if (!found) return;
                                                            setInputText((p) => (p ? `${p}\\n\\n${found.text}` : found.text));
                                                        }}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    <form onSubmit={handleSend} className="relative flex items-end gap-2 bg-white/95 dark:bg-gray-800/95 p-2 rounded-3xl border border-stone-300/70 dark:border-gray-600 focus-within:border-stone-300/70 focus-within:bg-white transition-all shadow-inner focus-within:ring-0 outline-none">
                                        
                                        {/* Attachment Button */}
                                        <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileChange} multiple />
                                        <IconButton
                                            aria-label="Прикрепить файл"
                                            variant="ghost"
                                            onClick={handleFileClick}
                                            disabled={isUploading}
                                            className="p-3 rounded-full text-stone-400 hover:text-stone-600 hover:bg-stone-100 shrink-0 mb-0.5"
                                        >
                                            <Paperclip size={20} />
                                        </IconButton>
                                        
                                        <textarea
                                            ref={textareaRef}
                                            value={inputText}
                                            onChange={(e) => setInputText(e.target.value)}
                                            onKeyDown={handleKeyDown}
                                            placeholder={t('messages.messagePlaceholder')}
                                            aria-label={t('messages.typeMessage', 'Написать сообщение')}
                                            rows={1}
                                            className="flex-grow py-3 bg-transparent border-none focus:ring-0 focus:outline-none focus-visible:outline-none placeholder:text-stone-400 dark:placeholder:text-gray-500 text-stone-900 dark:text-gray-100 max-h-32 resize-none custom-scrollbar leading-relaxed"
                                        />
                                        
                                        <div className="relative hidden sm:block" ref={emojiRef}>
                                            <IconButton
                                                aria-label="Эмодзи"
                                                variant="ghost"
                                                type="button"
                                                className="p-3 rounded-full text-stone-400 hover:text-stone-600 hover:bg-stone-100 shrink-0 mb-0.5"
                                                onClick={() => setShowEmojiPicker((prev) => !prev)}
                                            >
                                                <Smile size={20} />
                                            </IconButton>
                                            {showEmojiPicker && (
                                                <div className="absolute bottom-full right-0 mb-2 w-64 rounded-2xl border border-stone-200 bg-white shadow-xl p-3 z-30">
                                                    <div className="grid grid-cols-8 gap-1 text-xl">
                                                        {['😀','😁','😂','😊','😍','😘','👍','🙏','🔥','🎉','✨','💡','✅','❤️','🤝','💬'].map((e) => (
                                                            <button
                                                                key={e}
                                                                type="button"
                                                                className="w-8 h-8 rounded-lg hover:bg-stone-100"
                                                                onClick={() => {
                                                                    setInputText((prev) => `${prev}${e}`);
                                                                    setShowEmojiPicker(false);
                                                                    textareaRef.current?.focus();
                                                                }}
                                                            >
                                                                {e}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <IconButton
                                            aria-label={t('messages.sendMessage', 'Отправить сообщение')}
                                            type="submit"
                                            variant="primary"
                                            disabled={(!inputText.trim() && pendingAttachments.length === 0) || isUploading || hasFailedUploads}
                                            className="p-3 rounded-full shadow-md shadow-stone-900/10 shrink-0 mb-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <Send size={18} />
                                        </IconButton>
                                    </form>
                                    <div className="text-[10px] text-stone-300 text-center mt-2 hidden md:block">
                                        {t('messages.shortcuts')}
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="flex-grow flex flex-col items-center justify-center text-stone-500 dark:text-gray-400 p-8 text-center bg-stone-100/90 dark:bg-gray-900">
                                <div className="w-24 h-24 bg-stone-100/90 dark:bg-gray-900 rounded-full flex items-center justify-center mb-6 border border-stone-300/70 dark:border-gray-700 shadow-sm">
                                    <MessageCircle size={48} className="text-stone-400 dark:text-gray-500" />
                                </div>
                                <h3 className="font-serif text-2xl text-stone-900 dark:text-gray-100 mb-2">{t('messages.yourMessages')}</h3>
                                <p className="text-stone-500 dark:text-gray-400 max-w-xs">
                                    {t('messages.pickDialog')}
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
