/* eslint-disable react-hooks/rules-of-hooks -- conditional useMemo after early return; see LINT-WARNINGS.md */
import React, { useMemo, useState } from 'react';
import { PageContainer } from './ui/Layouts';
import { useAppStore } from '../store';
import { User, Camera, Save, Bell, CheckCircle, ArrowLeft, Palette, Sun, Moon, Monitor } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button, ToggleSwitch, toast } from './ui';
import { useTranslation } from 'react-i18next';
import { getApiErrorMessage } from '../utils/apiError';
import { Link, useNavigate } from 'react-router-dom';
import { NotificationType, UserRole } from '../types';
import { useDarkMode, type ThemeMode } from '../src/hooks/useDarkMode';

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

const AppearanceSection: React.FC = () => {
    const { mode, setMode } = useDarkMode();
    const { t } = useTranslation();
    const options: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
        { value: 'light', label: t('settings.themeLight', 'Light'), icon: <Sun size={16} /> },
        { value: 'dark', label: t('settings.themeDark', 'Dark'), icon: <Moon size={16} /> },
        { value: 'system', label: t('settings.themeSystem', 'System'), icon: <Monitor size={16} /> },
    ];

    return (
        <div className="mb-8">
            <div className="flex items-center gap-3 border-b border-stone-100 dark:border-gray-700 pb-4 mb-6">
                <Palette className="text-stone-400 dark:text-gray-500" size={24} />
                <h3 className="text-xl font-serif font-bold text-stone-900 dark:text-gray-100">
                    {t('settings.appearance', 'Appearance')}
                </h3>
            </div>
            <div className="bg-stone-50 dark:bg-gray-800/50 rounded-2xl p-6 border border-stone-100 dark:border-gray-700">
                <div className="text-xs font-bold uppercase tracking-widest text-stone-400 dark:text-gray-500 mb-4">
                    {t('settings.theme', 'Theme')}
                </div>
                <div className="flex gap-2">
                    {options.map(({ value, label, icon }) => (
                        <button
                            key={value}
                            type="button"
                            onClick={() => setMode(value)}
                            className={`flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium transition-all duration-200 border ${
                                mode === value
                                    ? 'bg-stone-900 dark:bg-white text-white dark:text-gray-900 border-stone-900 dark:border-white shadow-md'
                                    : 'bg-white dark:bg-gray-800 text-stone-600 dark:text-gray-300 border-stone-200 dark:border-gray-600 hover:border-stone-400 dark:hover:border-gray-500'
                            }`}
                        >
                            {icon}
                            {label}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};

export const SettingsPage = () => {
    const { currentUser, setLocale, saveCurrentUser, notifications, markNotificationRead, markAllNotificationsRead, addNotification } = useAppStore();
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const [notifEmail, setNotifEmail] = useState(currentUser?.settings?.notifications?.email ?? true);
    const [notifPush, setNotifPush] = useState(currentUser?.settings?.notifications?.push ?? false);
    const [profilePublic, setProfilePublic] = useState(currentUser?.settings?.profile?.isPublic ?? true);
    const [showSaved, setShowSaved] = useState(false);
    const [showUnreadOnly, setShowUnreadOnly] = useState(false);
    const [filter, setFilter] = useState<'all' | 'messages' | 'applications' | 'system'>('all');

    if (!currentUser) return null;

    const handleSave = async () => {
        const prevEmail = currentUser.settings?.notifications?.email ?? true;
        const prevPush = currentUser.settings?.notifications?.push ?? false;
        const res = await saveCurrentUser({
            settings: {
                notifications: { email: notifEmail, push: notifPush },
                profile: { isPublic: profilePublic },
            },
        });
        if ('error' in res) {
            toast.error(getApiErrorMessage(t, res.error));
            return;
        }
        setShowSaved(true);
        setTimeout(() => setShowSaved(false), 2000);
        if (prevEmail !== notifEmail) {
            toast.info(notifEmail ? t('settings.emailDemoEnabled') : t('settings.emailDemoDisabled'));
        }
        if (prevPush !== notifPush) {
            toast.info(notifPush ? t('settings.pushDemoEnabled') : t('settings.pushDemoDisabled'));
        }
    };

    const canSave = useMemo(() => {
        const curEmail = currentUser.settings?.notifications?.email ?? true;
        const curPush = currentUser.settings?.notifications?.push ?? false;
        const curPublic = currentUser.settings?.profile?.isPublic ?? true;
        return curEmail !== notifEmail || curPush !== notifPush || curPublic !== profilePublic;
    }, [currentUser, notifEmail, notifPush, profilePublic]);

    const userNotifications = useMemo(() => {
        return notifications
            .filter((n) => n.userId === currentUser.id)
            .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    }, [currentUser.id, notifications]);

    const filteredNotifications = useMemo(() => {
        let list = userNotifications;
        if (showUnreadOnly) list = list.filter((n) => !n.read);
        if (filter === 'messages') list = list.filter((n) => n.type === NotificationType.NEW_MESSAGE);
        else if (filter === 'applications') {
            list = list.filter(
                (n) =>
                    n.type === NotificationType.APPLICATION_STATUS_CHANGED ||
                    n.type === NotificationType.OPPORTUNITY_UPDATE
            );
        } else if (filter === 'system') list = list.filter((n) => n.type === NotificationType.SYSTEM);
        return list;
    }, [filter, showUnreadOnly, userNotifications]);

    const unreadCount = useMemo(() => userNotifications.filter((n) => !n.read).length, [userNotifications]);

    const handleDemoNotification = () => {
        if (!currentUser) return;
        addNotification({
            id: `notif_demo_${Date.now()}`,
            userId: currentUser.id,
            type: NotificationType.SYSTEM,
            title: t('settings.notificationsDemoTitle'),
            body: t('settings.notificationsDemoBody'),
            link: '/messages',
            read: false,
            createdAt: new Date().toISOString(),
        });
        toast.success(t('settings.notificationsDemoToast'));
    };

    const homePath = currentUser?.role === UserRole.ORGANIZER ? '/org' : currentUser?.role === UserRole.ADMIN ? '/admin' : currentUser?.role === UserRole.MODERATOR ? '/moderation' : '/app';

    return (
        <PageContainer>
            <div className="max-w-4xl mx-auto pb-20">
                <Link
                    to={homePath}
                    className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-stone-900 mb-6 transition-colors"
                >
                    <ArrowLeft size={16} />
                    {t('nav.dashboard')}
                </Link>
                <div className="mb-12 text-center md:text-left">
                    <h1 className="text-5xl font-serif text-stone-900 mb-4 tracking-tight">{t('settings.title')}</h1>
                    <p className="text-stone-500 font-light text-xl">{t('settings.subtitle')}</p>
                </div>

                <div className="bg-white dark:bg-gray-900 rounded-[3rem] border border-stone-200 dark:border-gray-700 shadow-xl shadow-stone-200/20 dark:shadow-gray-950/40 overflow-hidden">
                    {/* Cover / Header Mock */}
                    <div className="h-48 bg-stone-100 dark:bg-gray-800 border-b border-stone-100 dark:border-gray-700 relative">
                         <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20"></div>
                         <div className="absolute inset-0 bg-gradient-to-r from-stone-200/50 to-stone-100/50" />
                    </div>

                    <div className="px-10 pb-12">
                        <div className="relative -mt-20 mb-12 flex flex-col md:flex-row items-center md:items-end gap-8">
                            <div className="relative group cursor-pointer">
                                <div className="w-40 h-40 rounded-[2rem] border-4 border-white bg-stone-200 overflow-hidden shadow-2xl rotate-3 group-hover:rotate-0 transition-transform duration-500">
                                    <img src={currentUser.avatar} alt="Avatar" className="w-full h-full object-cover" />
                                </div>
                                <div className="absolute inset-0 bg-black/40 rounded-[2rem] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Camera className="text-white drop-shadow-lg" size={32} />
                                </div>
                            </div>
                            <div className="text-center md:text-left mb-2">
                                <h2 className="text-3xl font-serif font-bold text-stone-900">{currentUser.name}</h2>
                                <p className="text-stone-500 font-medium mt-1">{currentUser.email}</p>
                            </div>
                            <div className="md:ml-auto mb-4 relative">
                                <Button
                                    onClick={handleSave}
                                    disabled={!canSave}
                                    className="px-8 py-4 rounded-2xl shadow-xl shadow-stone-900/20 hover:-translate-y-1 active:scale-95"
                                >
                                    <Save size={20} /> {t('common.save')}
                                </Button>
                                <AnimatePresence>
                                    {showSaved && (
                                        <motion.div 
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0 }}
                                            className="absolute top-full mt-2 right-0 bg-emerald-50 text-emerald-600 px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 border border-emerald-100 whitespace-nowrap"
                                        >
                                            <CheckCircle size={14} /> {t('settings.saved')}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                            <div className="space-y-8">
                                <div className="flex items-center gap-3 border-b border-stone-100 pb-4 mb-6">
                                    <User className="text-stone-400" size={24} />
                                    <h3 className="text-xl font-serif font-bold text-stone-900">{t('settings.personalData')}</h3>
                                </div>
                                <div className="bg-stone-50 rounded-2xl p-6 border border-stone-100">
                                    <div className="text-sm text-stone-700">
                                        {t('settings.profileManageHint')}
                                    </div>
                                    <Button
                                        variant="secondary"
                                        className="mt-4 rounded-2xl"
                                        onClick={() => { window.location.hash = '#/me'; }}
                                    >
                                        {t('settings.openProfile')}
                                    </Button>
                                </div>
                            </div>

                            <div className="space-y-10">
                                <div>
                                    <div className="flex items-center gap-3 border-b border-stone-100 pb-4 mb-6">
                                        <Bell className="text-stone-400" size={24} />
                                        <h3 className="text-xl font-serif font-bold text-stone-900">{t('settings.notifications')}</h3>
                                    </div>
                                    <div className="bg-stone-50 rounded-2xl p-6 border border-stone-100">
                                        <ToggleSwitch label={t('settings.notifEmail')} enabled={notifEmail} onChange={setNotifEmail} />
                                        <ToggleSwitch label={t('settings.notifPush')} enabled={notifPush} onChange={setNotifPush} />
                                        <ToggleSwitch label={t('settings.profilePublic')} enabled={profilePublic} onChange={setProfilePublic} />
                                    </div>
                                    <div className="mt-5 bg-white border border-stone-200 rounded-2xl p-6">
                                        <div className="flex items-center justify-between gap-3 mb-4">
                                            <div>
                                                <div className="text-xs font-bold uppercase tracking-widest text-stone-400">
                                                    {t('settings.notificationsFeedTitle')}
                                                </div>
                                                <div className="text-xs text-stone-500 mt-1">
                                                    {t('settings.notificationsUnread', { count: unreadCount })}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    variant={showUnreadOnly ? 'secondary' : 'ghost'}
                                                    className="text-xs px-3 py-1.5 rounded-xl"
                                                    onClick={() => setShowUnreadOnly((prev) => !prev)}
                                                >
                                                    {showUnreadOnly ? t('settings.notificationsShowAll') : t('settings.notificationsShowUnread')}
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    className="text-xs px-3 py-1.5 rounded-xl"
                                                    onClick={() => markAllNotificationsRead()}
                                                    disabled={unreadCount === 0}
                                                >
                                                    {t('settings.notificationsMarkAll')}
                                                </Button>
                                                <Button
                                                    variant="secondary"
                                                    className="text-xs px-3 py-1.5 rounded-xl"
                                                    onClick={handleDemoNotification}
                                                >
                                                    {t('settings.notificationsDemoAction')}
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap gap-2 mb-4">
                                            <Button
                                                variant={filter === 'all' ? 'secondary' : 'ghost'}
                                                className="text-xs px-3 py-1.5 rounded-xl"
                                                onClick={() => setFilter('all')}
                                            >
                                                {t('notifications.filters.all')}
                                            </Button>
                                            <Button
                                                variant={filter === 'messages' ? 'secondary' : 'ghost'}
                                                className="text-xs px-3 py-1.5 rounded-xl"
                                                onClick={() => setFilter('messages')}
                                            >
                                                {t('notifications.filters.messages')}
                                            </Button>
                                            <Button
                                                variant={filter === 'applications' ? 'secondary' : 'ghost'}
                                                className="text-xs px-3 py-1.5 rounded-xl"
                                                onClick={() => setFilter('applications')}
                                            >
                                                {t('notifications.filters.applications')}
                                            </Button>
                                            <Button
                                                variant={filter === 'system' ? 'secondary' : 'ghost'}
                                                className="text-xs px-3 py-1.5 rounded-xl"
                                                onClick={() => setFilter('system')}
                                            >
                                                {t('notifications.filters.system')}
                                            </Button>
                                        </div>

                                        {filteredNotifications.length === 0 ? (
                                            <div className="text-sm text-stone-500">{t('settings.notificationsEmpty')}</div>
                                        ) : (
                                            <div className="space-y-3 max-h-64 overflow-y-auto">
                                                {filteredNotifications.map((n) => (
                                                    <button
                                                        key={n.id}
                                                        type="button"
                                                        onClick={() => {
                                                            markNotificationRead(n.id);
                                                            if (n.link) navigate(n.link);
                                                        }}
                                                        className={`w-full text-left rounded-xl border px-4 py-3 transition-colors ${
                                                            n.read ? 'border-stone-200 bg-white hover:bg-stone-50' : 'border-amber-100 bg-amber-50/40 hover:bg-amber-50'
                                                        }`}
                                                    >
                                                        <div className="flex items-start justify-between gap-3">
                                                            <div className="min-w-0">
                                                                <div className="text-sm font-medium text-stone-900 truncate">{n.title}</div>
                                                                {n.body && <div className="mt-1 text-xs text-stone-500">{n.body}</div>}
                                                            </div>
                                                            {!n.read && <span className="mt-1 w-2 h-2 rounded-full bg-amber-500 shrink-0" />}
                                                        </div>
                                                        <div className="mt-2 text-[10px] uppercase tracking-widest text-stone-400">
                                                            {formatDateTime(n.createdAt, i18n.language)}
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <AppearanceSection />

                                <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-stone-100 dark:border-gray-700">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <div className="text-xs font-bold uppercase tracking-widest text-stone-400 dark:text-gray-500 mb-1">
                                                {t('locale.language')}
                                            </div>
                                            <div className="text-stone-900 dark:text-gray-100 font-serif text-xl">
                                                {i18n.language.startsWith('ru') ? t('locale.ru') : t('locale.en')}
                                            </div>
                                        </div>
                                        <Button
                                            variant="secondary"
                                            onClick={() => setLocale(i18n.language.startsWith('ru') ? 'en' : 'ru')}
                                        >
                                            {i18n.language.startsWith('ru') ? 'EN' : 'RU'}
                                        </Button>
                                    </div>
                                </div>

                                <div className="p-8 bg-amber-50 rounded-[2rem] border border-amber-100">
                                    <h4 className="font-serif font-bold text-amber-900 text-lg mb-2">{t('settings.accountStatusTitle')}</h4>
                                    <p className="text-sm text-amber-900/70 mb-6 leading-relaxed">{t('settings.accountStatusDesc')}</p>
                                    <div className="h-2.5 bg-amber-200 rounded-full overflow-hidden">
                                        <div className="h-full w-full bg-amber-500 rounded-full"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </PageContainer>
    )
}