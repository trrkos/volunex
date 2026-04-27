import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useScroll } from 'framer-motion';
import { Menu, X, LogOut, LayoutDashboard, User as UserIcon, Settings, Search, PlusCircle, FolderHeart, MessageCircle, ShieldCheck, Flag, Clock, Users, Inbox, ListChecks, ChevronDown, LayoutGrid, Sparkles, BarChart2, Trophy, Sun, Moon, Briefcase, CalendarDays, Dna } from 'lucide-react';
import { useAppStore } from '../../store';
import { OrgMemberRole, UserRole } from '../../types';
import { getHomePath, getMyAreaPath, getMyAreaLabelKey } from '../../config/roleAccess';
import { IconButton, LinkButton, NotificationCenter, BrandMark } from './index';
import { OfflineBanner } from './OfflineBanner';
import { useTranslation } from 'react-i18next';
import { useDarkMode } from '../../src/hooks/useDarkMode';
import { useNotificationSocket } from '../../src/hooks/useNotificationSocket';
import { getAuthHeaders } from '../../api';
import { preloadMapPage } from '../../utils/routePreload';

// ─── CrisisBanner ─────────────────────────────────────────────────────────────

const CrisisBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const { currentUser } = useAppStore();

  useEffect(() => {
    if (!currentUser || dismissed) return;

    const base = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/api\/?$/, '');
    if (!base) return;

    fetch(`${base}/api/crisis?severity=CRITICAL&status=ACTIVE`, {
      headers: getAuthHeaders(),
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data: unknown[]) => {
        if (Array.isArray(data) && data.length > 0) setVisible(true);
      })
      .catch(() => {});
  }, [currentUser, dismissed]);

  const handleDismiss = () => {
    setVisible(false);
    setDismissed(true);
  };

  if (!visible) return null;

  return (
    <motion.div
      initial={{ y: -48, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -48, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      className="fixed top-0 left-0 right-0 z-[98] h-12 flex items-center justify-between px-4 bg-gradient-to-r from-red-700 via-red-600 to-rose-600 text-white text-sm font-medium shadow-md"
      role="alert"
      aria-live="assertive"
    >
      <span>Critical crisis nearby — volunteers needed</span>
      <div className="flex items-center gap-3 shrink-0">
        <Link
          to="/crisis"
          className="px-3 py-1 rounded-full bg-white/20 hover:bg-white/30 transition-colors text-xs font-semibold"
        >
          View →
        </Link>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss crisis banner"
          className="p-1 rounded-full hover:bg-white/20 transition-colors"
        >
          <X size={16} />
        </button>
      </div>
    </motion.div>
  );
};

const DarkModeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { isDark, toggle } = useDarkMode();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-200 ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.div key="sun" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>
            <Sun size={18} />
          </motion.div>
        ) : (
          <motion.div key="moon" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.2 }}>
            <Moon size={18} />
          </motion.div>
        )}
      </AnimatePresence>
    </button>
  );
};

export const Navbar: React.FC = () => {
  useNotificationSocket();

  const { currentUser, logout, conversations, orgMembers, newBadgeCount } = useAppStore();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isOrgWorkspaceOpen, setIsOrgWorkspaceOpen] = useState(false);
  const [isVolunteerWorkspaceOpen, setIsVolunteerWorkspaceOpen] = useState(false);
  const orgWorkspaceRef = useRef<HTMLDivElement>(null);
  const volunteerWorkspaceRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { scrollY } = useScroll();
  const { t, i18n } = useTranslation();
  const { setLocale } = useAppStore();
  
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    return scrollY.on("change", (latest) => {
      setIsScrolled(latest > 50);
    });
  }, [scrollY]);

  useEffect(() => {
    const closeOrgWorkspace = (e: MouseEvent) => {
      if (orgWorkspaceRef.current && !orgWorkspaceRef.current.contains(e.target as Node)) {
        setIsOrgWorkspaceOpen(false);
      }
    };
    if (isOrgWorkspaceOpen) {
      document.addEventListener('click', closeOrgWorkspace);
      return () => document.removeEventListener('click', closeOrgWorkspace);
    }
  }, [isOrgWorkspaceOpen]);

  useEffect(() => {
    const closeVolunteerWorkspace = (e: MouseEvent) => {
      if (volunteerWorkspaceRef.current && !volunteerWorkspaceRef.current.contains(e.target as Node)) {
        setIsVolunteerWorkspaceOpen(false);
      }
    };
    if (isVolunteerWorkspaceOpen) {
      document.addEventListener('click', closeVolunteerWorkspace);
      return () => document.removeEventListener('click', closeVolunteerWorkspace);
    }
  }, [isVolunteerWorkspaceOpen]);

  useEffect(() => { setIsOrgWorkspaceOpen(false); setIsVolunteerWorkspaceOpen(false); }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const homePath = getHomePath(currentUser?.role ?? null);
  const myAreaPathValue = getMyAreaPath(currentUser?.role ?? null);
  const myAreaLabelKey = getMyAreaLabelKey(currentUser?.role ?? null);
  const myAreaLabel = () => t(myAreaLabelKey);

  const hasPersonalWorkspace = currentUser?.role === UserRole.VOLUNTEER || currentUser?.role === UserRole.ORGANIZER;
  const orgId = currentUser
    ? orgMembers.find((m) => m.userId === currentUser.id)?.organizationId ?? `org_${currentUser.id}`
    : null;
  const orgOwnerUserId = currentUser
    ? orgMembers.find((m) => m.organizationId === orgId && m.role === OrgMemberRole.OWNER)?.userId ?? currentUser.id
    : null;
  const unreadCount = currentUser
    ? conversations.filter((c) =>
        currentUser.role === UserRole.VOLUNTEER
          ? c.volunteerId === currentUser.id && c.unread
          : c.organizerId === orgOwnerUserId && c.unread
      ).length
    : 0;
  const _myAreaPath = () => {
    if (!currentUser) return '/my-projects';
    if (currentUser.role === UserRole.ORGANIZER) return '/my-initiatives';
    if (currentUser.role === UserRole.VOLUNTEER) return '/my-applications';
    if (currentUser.role === UserRole.MODERATOR) return '/moderation';
    if (currentUser.role === UserRole.ADMIN) return '/admin';
    return '/my-projects';
  };

  const moderationPath = () => (currentUser?.role === UserRole.ADMIN ? '/admin/moderation' : '/moderation');
  const orgVerificationPath = () => (currentUser?.role === UserRole.ADMIN ? '/admin/org-verification' : '/org/verification');
  const _adminHomePath = () => '/admin';

  const primaryAction = () => {
    if (!currentUser) return null;
    if (currentUser.role === UserRole.VOLUNTEER) {
      return { to: '/opportunities', label: t('nav.findTask'), icon: Search };
    }
    if (currentUser.role === UserRole.ORGANIZER) {
      return { to: '/create-event', label: t('nav.create'), icon: PlusCircle };
    }
    if (currentUser.role === UserRole.MODERATOR) {
      return { to: '/moderation', label: t('nav.moderation'), icon: Flag };
    }
    if (currentUser.role === UserRole.ADMIN) {
      return null;
    }
    return null;
  };

  // Hide Navbar on Auth pages for cleaner look
  const isAuthPage = location.pathname === '/login' || location.pathname === '/signup';

  return (
    <>
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-white focus:text-stone-900 focus:rounded-xl focus:shadow-lg focus:font-medium dark:focus:bg-gray-900 dark:focus:text-gray-100"
    >
      Skip to main content
    </a>
    <OfflineBanner />
    <CrisisBanner />
    <motion.nav 
      role="navigation"
      aria-label="Main navigation"
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed top-6 left-0 right-0 z-50 flex justify-center px-4 transition-all duration-300 ${isAuthPage ? 'pointer-events-none opacity-0 hidden' : ''}`}
    >
      <div className={`
        w-full max-w-5xl rounded-full px-6 py-3 flex justify-between items-center
        transition-all duration-500 border
        ${isScrolled || isMenuOpen || location.pathname !== '/'
          ? 'bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl border-stone-200 dark:border-gray-700 shadow-xl shadow-stone-200/20 dark:shadow-gray-950/40 text-stone-900 dark:text-white' 
          : 'bg-stone-900/60 backdrop-blur-md border-white/10 shadow-2xl text-white'
        }
      `}>
          <Link to={homePath} className="flex items-center space-x-2 group shrink-0">
             <span className="font-serif text-2xl tracking-tight font-medium relative overflow-hidden">
                <BrandMark name={t('brand.name')} />
             </span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center space-x-1">
            
            {/* Logic for Links based on Role */}
            <Link
              to="/opportunities"
              aria-current={location.pathname === '/opportunities' ? 'page' : undefined}
              className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${isScrolled || location.pathname !== '/' ? 'hover:bg-stone-100 text-stone-600' : 'hover:bg-white/10 text-stone-200'}`}
            >
              {t('nav.opportunities')}
            </Link>

            <Link
              to="/stories"
              aria-current={location.pathname === '/stories' ? 'page' : undefined}
              className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${isScrolled || location.pathname !== '/' ? 'hover:bg-stone-100 text-stone-600' : 'hover:bg-white/10 text-stone-200'}`}
            >
              Stories
            </Link>

            <Link
              to="/map"
              aria-current={location.pathname === '/map' ? 'page' : undefined}
              onFocus={preloadMapPage}
              onPointerEnter={preloadMapPage}
              className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${isScrolled || location.pathname !== '/' ? 'hover:bg-stone-100 text-stone-600' : 'hover:bg-white/10 text-stone-200'}`}
            >
              {t('nav.map')}
            </Link>

            <Link
              to="/search"
              aria-current={location.pathname === '/search' ? 'page' : undefined}
              className={`flex items-center gap-1.5 px-5 py-2 rounded-full text-sm font-medium transition-all ${isScrolled || location.pathname !== '/' ? 'hover:bg-stone-100 text-stone-600' : 'hover:bg-white/10 text-stone-200'}`}
            >
              <Sparkles size={14} /> {t('nav.smartSearch')}
            </Link>

            {primaryAction() && (
              <Link
                to={primaryAction()!.to}
                className={`flex items-center gap-2 px-5 py-2 rounded-full text-sm font-medium transition-all ${isScrolled || location.pathname !== '/' ? 'hover:bg-stone-100 text-stone-600' : 'hover:bg-white/10 text-stone-200'}`}
              >
                {React.createElement(primaryAction()!.icon, { size: 14 })} {primaryAction()!.label}
              </Link>
            )}
            
            {!currentUser ? (
              <div className="flex items-center space-x-2 pl-2">
                <LinkButton
                  to="/login"
                  variant="ghost"
                  className={`px-5 py-2 rounded-full text-sm font-medium ${isScrolled || location.pathname !== '/' ? 'hover:bg-stone-100 text-stone-600' : 'hover:bg-white/10 text-stone-200'}`}
                >
                  {t('nav.login')}
                </LinkButton>
                <LinkButton
                  to="/signup"
                  variant={isScrolled || location.pathname !== '/' ? 'primary' : 'secondary'}
                  className={`px-6 py-2 rounded-full text-sm font-medium transform hover:scale-105 active:scale-95 ${
                      isScrolled || location.pathname !== '/' 
                      ? '' 
                      : 'bg-white text-stone-900 hover:bg-white'
                  }`}
                >
                  {t('nav.signup')}
                </LinkButton>

                {/* Dark Mode */}
                <DarkModeToggle className={isScrolled || location.pathname !== '/' ? 'text-stone-600 hover:bg-stone-100 dark:text-gray-300 dark:hover:bg-gray-800' : 'text-stone-200 hover:bg-white/10'} />

                {/* Language */}
                <div className="pl-1">
                  <IconButton
                    aria-label={t('locale.language')}
                    variant="ghost"
                    className={`w-10 h-10 rounded-full ${isScrolled || location.pathname !== '/' ? 'text-stone-600 hover:bg-stone-100 dark:text-gray-300 dark:hover:bg-gray-800' : 'text-stone-200 hover:bg-white/10'}`}
                    onClick={() => setLocale(i18n.language.startsWith('ru') ? 'en' : 'ru')}
                    title={t('locale.language')}
                  >
                    <span className="text-xs font-bold">{i18n.language.startsWith('ru') ? 'RU' : 'EN'}</span>
                  </IconButton>
                </div>
              </div>
            ) : (
              <div className="flex items-center space-x-4 pl-4 border-l border-current/10">
                {hasPersonalWorkspace && (
                  <>
                    {currentUser.role === UserRole.ORGANIZER && (
                      <Link to={myAreaPathValue} className={`text-sm font-medium flex items-center gap-2 px-4 py-2 rounded-full transition-colors ${isScrolled ? 'hover:bg-stone-100' : 'hover:bg-white/10'}`}>
                        <FolderHeart size={16} /> <span className="hidden lg:inline">{myAreaLabel()}</span>
                      </Link>
                    )}
                    <Link to="/messages" className={`relative text-sm font-medium flex items-center gap-2 px-3 py-2 rounded-full transition-colors ${isScrolled ? 'hover:bg-stone-100' : 'hover:bg-white/10'}`}>
                       <MessageCircle size={18} />
                       {unreadCount > 0 && (
                         <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center">
                           {unreadCount}
                         </span>
                       )}
                    </Link>

                    {currentUser.role === UserRole.ORGANIZER ? (
                      <div className="relative" ref={orgWorkspaceRef}>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setIsOrgWorkspaceOpen((v) => !v); }}
                          className={`text-sm font-medium flex items-center gap-1.5 px-3 py-2 rounded-full transition-colors ${isScrolled || location.pathname !== '/' ? 'hover:bg-stone-100 text-stone-600' : 'hover:bg-white/10 text-stone-200'}`}
                          aria-expanded={isOrgWorkspaceOpen}
                          aria-haspopup="true"
                          aria-label={t('nav.workspace')}
                          title={t('nav.workspace')}
                        >
                          <LayoutGrid size={18} />
                          <ChevronDown size={14} className={`shrink-0 transition-transform ${isOrgWorkspaceOpen ? 'rotate-180' : ''}`} />
                        </button>
                        <AnimatePresence>
                          {isOrgWorkspaceOpen && (
                            <motion.div
                              initial={{ opacity: 0, y: -8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -8 }}
                              transition={{ duration: 0.15 }}
                              className="absolute right-0 top-full mt-2 w-56 py-1 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-stone-100 dark:border-gray-700 z-50"
                            >
                              <Link to="/org" onClick={() => setIsOrgWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <LayoutDashboard size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('nav.dashboard')}
                              </Link>
                              <Link to="/org/flow" onClick={() => setIsOrgWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <ListChecks size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('nav.flow')}
                              </Link>
                              <Link to="/org/team" onClick={() => setIsOrgWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <Users size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('nav.team')}
                              </Link>
                              <Link to="/org/inbox" onClick={() => setIsOrgWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <Inbox size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('orgInbox.title')}
                              </Link>
                              <Link to="/org/stats" onClick={() => setIsOrgWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <BarChart2 size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('nav.stats', 'Статистика')}
                              </Link>
                              <Link to="/marketplace" onClick={() => setIsOrgWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <Briefcase size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('nav.skillMarket', 'Skill Market')}
                              </Link>
                              <Link to="/crisis" onClick={() => setIsOrgWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <Flag size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('mission.title', 'Mission Control')}
                              </Link>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ) : currentUser.role === UserRole.VOLUNTEER ? (
                      <div className="relative" ref={volunteerWorkspaceRef}>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setIsVolunteerWorkspaceOpen((v) => !v); }}
                          className={`text-sm font-medium flex items-center gap-1.5 px-3 py-2 rounded-full transition-colors ${isScrolled || location.pathname !== '/' ? 'hover:bg-stone-100 text-stone-600' : 'hover:bg-white/10 text-stone-200'}`}
                          aria-expanded={isVolunteerWorkspaceOpen}
                          aria-haspopup="true"
                          aria-label={t('nav.workspace')}
                          title={t('nav.workspace')}
                        >
                          <LayoutGrid size={18} />
                          <ChevronDown size={14} className={`shrink-0 transition-transform ${isVolunteerWorkspaceOpen ? 'rotate-180' : ''}`} />
                        </button>
                        <AnimatePresence>
                          {isVolunteerWorkspaceOpen && (
                            <motion.div
                              initial={{ opacity: 0, y: -8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -8 }}
                              transition={{ duration: 0.15 }}
                              className="absolute right-0 top-full mt-2 w-56 py-1 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-stone-100 dark:border-gray-700 z-50"
                            >
                              <Link to="/app" onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <LayoutDashboard size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('nav.dashboard')}
                              </Link>
                              <Link to="/recommendations" onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50 transition-colors">
                                <Sparkles size={18} className="text-stone-400 shrink-0" />
                                {t('nav.recommendations')}
                              </Link>
                              <Link to={myAreaPathValue} onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50 transition-colors">
                                <FolderHeart size={18} className="text-stone-400 shrink-0" />
                                {myAreaLabel()}
                              </Link>
                              <Link to="/hours" onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50 transition-colors">
                                <Clock size={18} className="text-stone-400 shrink-0" />
                                {t('nav.hours')}
                              </Link>
                              <Link to="/volunteer/journey" onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50 transition-colors">
                                <BarChart2 size={18} className="text-stone-400 shrink-0" />
                                {t('nav.journey', 'Your Impact Story')}
                              </Link>
                              <Link to="/achievements" onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50 transition-colors relative">
                                <Trophy size={18} className="text-stone-400 shrink-0" />
                                {t('nav.achievements', 'Достижения')}
                                {newBadgeCount > 0 && (
                                  <span className="absolute -top-0.5 -right-1 bg-red-500 text-white text-xs rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 animate-pulse">
                                    {newBadgeCount > 99 ? '99+' : newBadgeCount}
                                  </span>
                                )}
                              </Link>
                              <Link to="/challenges" onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <Trophy size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('nav.challenges', 'Challenges')}
                              </Link>
                              <Link to="/volunteer/dna" onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <Dna size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('dna.title', 'My DNA')}
                              </Link>
                              <Link to="/marketplace" onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <Briefcase size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('nav.skillMarket', 'Skill Market')}
                              </Link>
                              <Link to="/crisis" onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <Flag size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('crisis.title', 'Crisis Response')}
                              </Link>
                              <Link to="/mentorship" onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <Users size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('mentorship.title', 'Mentorship')}
                              </Link>
                              <Link to="/volunteer/calendar" onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <CalendarDays size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('nav.calendar', 'Календарь')}
                              </Link>
                              <Link to="/volunteer/groups" onClick={() => setIsVolunteerWorkspaceOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 dark:text-gray-200 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors">
                                <Users size={18} className="text-stone-400 dark:text-gray-500 shrink-0" />
                                {t('nav.groups', 'Мои группы')}
                              </Link>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ) : (
                      <Link to={homePath} className={`text-sm font-medium flex items-center gap-2 px-4 py-2 rounded-full transition-colors ${isScrolled ? 'hover:bg-stone-100' : 'hover:bg-white/10'}`}>
                        <LayoutDashboard size={16} /> <span className="hidden lg:inline">{t('nav.dashboard')}</span>
                      </Link>
                    )}
                  </>
                )}

                <NotificationCenter />

                {/* Dark Mode (for logged-in too) */}
                <DarkModeToggle className={isScrolled || location.pathname !== '/' ? 'text-stone-600 hover:bg-stone-100 dark:text-gray-300 dark:hover:bg-gray-800' : 'text-stone-200 hover:bg-white/10'} />

                {/* Language (for logged-in too) */}
                <IconButton
                  aria-label={t('locale.language')}
                  variant="ghost"
                  className={`w-10 h-10 rounded-full ${isScrolled || location.pathname !== '/' ? 'text-stone-600 hover:bg-stone-100 dark:text-gray-300 dark:hover:bg-gray-800' : 'text-stone-200 hover:bg-white/10'}`}
                  onClick={() => setLocale(i18n.language.startsWith('ru') ? 'en' : 'ru')}
                  title={t('locale.language')}
                >
                  <span className="text-xs font-bold">{i18n.language.startsWith('ru') ? 'RU' : 'EN'}</span>
                </IconButton>

                <div className="relative group cursor-pointer">
                    <div className="p-1 rounded-full border border-current/20">
                         <img src={currentUser.avatar} alt="Profile" className="w-8 h-8 rounded-full object-cover" />
                    </div>
                    
                    <div className="absolute right-0 top-full mt-4 w-60 bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-stone-100 dark:border-gray-700 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 transform origin-top-right scale-95 group-hover:scale-100 p-2 text-stone-900 dark:text-gray-100">
                        <div className="p-3 border-b border-stone-100 dark:border-gray-700 mb-1">
                            <p className="text-sm font-serif font-semibold truncate">{currentUser.name}</p>
                            <p className="text-xs text-stone-500 dark:text-gray-400 capitalize">
                                {currentUser.role === UserRole.ORGANIZER
                                  ? t('roles.organizer')
                                  : currentUser.role === UserRole.ADMIN
                                  ? t('roles.admin')
                                  : currentUser.role === UserRole.MODERATOR
                                  ? t('roles.moderator')
                                  : t('roles.volunteer')}
                            </p>
                        </div>
                        <Link to="/me" className="w-full text-left px-3 py-2.5 text-sm text-stone-600 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-gray-700 rounded-xl flex items-center gap-2 transition-colors">
                            <UserIcon size={14} /> {t('nav.profile')}
                        </Link>
                        <Link to="/settings" className="w-full text-left px-3 py-2.5 text-sm text-stone-600 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-gray-700 rounded-xl flex items-center gap-2 transition-colors">
                            <Settings size={14} /> {t('nav.settings')}
                        </Link>
                        {currentUser.role === UserRole.VOLUNTEER && (
                          <Link to="/hours" className="w-full text-left px-3 py-2.5 text-sm text-stone-600 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-gray-700 rounded-xl flex items-center gap-2 transition-colors">
                              <Clock size={14} /> {t('nav.hours')}
                          </Link>
                        )}
                        {(currentUser.role === UserRole.VOLUNTEER || currentUser.role === UserRole.ORGANIZER) && (
                          <Link to="/my-reports" className="w-full text-left px-3 py-2.5 text-sm text-stone-600 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-gray-700 rounded-xl flex items-center gap-2 transition-colors">
                              <Flag size={14} /> {t('nav.myReports')}
                          </Link>
                        )}
                        {currentUser.role === UserRole.ORGANIZER && (
                          <Link to={orgVerificationPath()} className="w-full text-left px-3 py-2.5 text-sm text-stone-600 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-gray-700 rounded-xl flex items-center gap-2 transition-colors">
                              <ShieldCheck size={14} /> {t('nav.orgVerification')}
                          </Link>
                        )}
                        {(currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.MODERATOR) && (
                          <Link to={moderationPath()} className="w-full text-left px-3 py-2.5 text-sm text-stone-600 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-gray-700 rounded-xl flex items-center gap-2 transition-colors">
                              <Flag size={14} /> {t('nav.moderation')}
                          </Link>
                        )}
                        <button type="button" onClick={handleLogout} className="w-full text-left px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl flex items-center gap-2 transition-colors">
                            <LogOut size={14} /> {t('nav.logout')}
                        </button>
                    </div>
                </div>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden">
            <IconButton
              aria-label={isMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              variant="ghost"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-2 opacity-80 hover:opacity-100 transition-opacity rounded-full"
            >
              {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </IconButton>
          </div>
      </div>
    </motion.nav>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-x-4 top-24 z-40 bg-white dark:bg-gray-900 rounded-3xl shadow-2xl border border-stone-100 dark:border-gray-700 overflow-hidden md:hidden"
          >
            <div className="p-2 space-y-1">
              <Link to="/opportunities" onClick={() => setIsMenuOpen(false)} className="flex items-center justify-between px-6 py-4 rounded-2xl hover:bg-stone-50 transition-colors">
                <span className="text-lg font-serif text-stone-900">{t('nav.opportunities')}</span>
                <span className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-400">→</span>
              </Link>

              <Link to="/map" onClick={() => setIsMenuOpen(false)} onFocus={preloadMapPage} onPointerEnter={preloadMapPage} className="flex items-center justify-between px-6 py-4 rounded-2xl hover:bg-stone-50 transition-colors">
                <span className="text-lg font-serif text-stone-900">{t('nav.map')}</span>
                <span className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-400">→</span>
              </Link>

              <Link to="/stories" onClick={() => setIsMenuOpen(false)} className="flex items-center justify-between px-6 py-4 rounded-2xl hover:bg-stone-50 transition-colors">
                <span className="text-lg font-serif text-stone-900">Stories</span>
                <span className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-400">→</span>
              </Link>

              <Link to="/search" onClick={() => setIsMenuOpen(false)} className="flex items-center justify-between px-6 py-4 rounded-2xl hover:bg-stone-50 transition-colors">
                <span className="text-lg font-serif text-stone-900 flex items-center gap-2">
                  <Sparkles size={18} className="text-amber-500 shrink-0" /> {t('nav.smartSearch')}
                </span>
                <span className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-400">→</span>
              </Link>

              <div className="h-px bg-stone-100 mx-4 my-2" />
              {!currentUser ? (
                <>
                  <Link to="/login" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-600 font-medium">
                    <UserIcon size={18} /> {t('nav.login')}
                  </Link>
                  <Link to="/signup" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl bg-stone-900 text-white font-medium shadow-md">
                    <LayoutDashboard size={18} /> {t('nav.signup')}
                  </Link>
                </>
              ) : (
                <>
                 <Link to={homePath} onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                    <LayoutDashboard size={18} /> {t('nav.dashboard')}
                 </Link>
                 {hasPersonalWorkspace && (
                   <>
                     {currentUser.role === UserRole.ORGANIZER && (
                       <Link to={myAreaPathValue} onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                         <FolderHeart size={18} /> {myAreaLabel()}
                       </Link>
                     )}
                     <Link to="/messages" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center justify-between gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                       <span className="flex items-center gap-3">
                         <MessageCircle size={18} /> {t('nav.messages')}
                       </span>
                       {unreadCount > 0 && (
                         <span className="min-w-5 h-5 px-1.5 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center">
                           {unreadCount}
                         </span>
                       )}
                     </Link>
                     {currentUser.role === UserRole.ORGANIZER && (
                       <Link to="/org/flow" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                         <ListChecks size={18} /> {t('nav.flow')}
                       </Link>
                     )}
                     {currentUser.role === UserRole.ORGANIZER && (
                       <Link to="/org/inbox" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                         <MessageCircle size={18} /> {t('orgInbox.title')}
                       </Link>
                     )}
                     {currentUser.role === UserRole.ORGANIZER && (
                       <>
                         <Link to="/org/team" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                           <Users size={18} /> {t('nav.team')}
                         </Link>
                         <Link to="/org/stats" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                           <BarChart2 size={18} /> {t('nav.stats', 'Статистика')}
                         </Link>
                       </>
                     )}
                     {currentUser.role === UserRole.VOLUNTEER && (
                       <Link to="/recommendations" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                         <Sparkles size={18} /> {t('nav.recommendations')}
                       </Link>
                     )}
                     {currentUser.role === UserRole.VOLUNTEER && (
                      <Link to="/volunteer/journey" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                        <BarChart2 size={18} /> {t('nav.journey', 'Your Impact Story')}
                      </Link>
                    )}
                     {currentUser.role === UserRole.VOLUNTEER && (
                       <Link to="/achievements" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                         <Trophy size={18} /> {t('nav.achievementsNav')}
                       </Link>
                     )}
                     {currentUser.role === UserRole.VOLUNTEER && (
                       <Link to="/challenges" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                         <Trophy size={18} /> {t('nav.challenges', 'Challenges')}
                       </Link>
                     )}
                     {currentUser.role === UserRole.VOLUNTEER && (
                       <Link to="/app/leaderboard" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                         <BarChart2 size={18} /> {t('nav.leaderboardNav')}
                       </Link>
                     )}
                     {currentUser.role === UserRole.VOLUNTEER && (
                       <Link to={myAreaPathValue} onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                         <FolderHeart size={18} /> {myAreaLabel()}
                       </Link>
                     )}
                     {currentUser.role === UserRole.VOLUNTEER && (
                       <Link to="/mentorship" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                         <Users size={18} /> {t('mentorship.title', 'Mentorship')}
                       </Link>
                     )}
                     {currentUser.role === UserRole.VOLUNTEER && (
                       <Link to="/volunteer/calendar" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                         <CalendarDays size={18} /> {t('nav.calendar', 'Календарь')}
                       </Link>
                     )}
                     {currentUser.role === UserRole.VOLUNTEER && (
                       <Link to="/volunteer/groups" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                         <Users size={18} /> {t('nav.groups', 'Мои группы')}
                       </Link>
                     )}
                   </>
                 )}
                 {currentUser.role === UserRole.VOLUNTEER && (
                   <Link to="/hours" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                      <Clock size={18} /> {t('nav.hours')}
                   </Link>
                 )}
                 {(currentUser.role === UserRole.VOLUNTEER || currentUser.role === UserRole.ORGANIZER) && (
                   <Link to="/my-reports" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                      <Flag size={18} /> {t('nav.myReports')}
                   </Link>
                 )}
                 {currentUser.role === UserRole.ORGANIZER && (
                  <Link to={orgVerificationPath()} onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                      <ShieldCheck size={18} /> {t('nav.orgVerification')}
                   </Link>
                 )}
                 {(currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.MODERATOR) && (
                  <Link to={moderationPath()} onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                      <Flag size={18} /> {t('nav.moderation')}
                   </Link>
                 )}
                 <Link to="/settings" onClick={() => setIsMenuOpen(false)} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium">
                    <Settings size={18} /> {t('nav.settings')}
                 </Link>

                 <button
                   type="button"
                   onClick={() => setLocale(i18n.language.startsWith('ru') ? 'en' : 'ru')}
                   className="w-full flex items-center justify-between gap-3 px-6 py-3 rounded-xl hover:bg-stone-50 text-stone-900 font-medium"
                 >
                   <span>{t('locale.language')}</span>
                   <span className="text-xs font-bold text-stone-500">{i18n.language.startsWith('ru') ? 'RU' : 'EN'}</span>
                 </button>

                 <button type="button" onClick={() => { handleLogout(); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-6 py-3 rounded-xl hover:bg-red-50 text-red-600 font-medium">
                    <LogOut size={18} /> {t('nav.logout')}
                 </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export const Footer: React.FC = () => {
    const { t } = useTranslation();
    return (
    <footer role="contentinfo" className="bg-stone-950 dark:bg-gray-950 text-stone-400 dark:text-gray-400 py-20 border-t border-stone-900 dark:border-gray-800 relative overflow-hidden">
        {/* Ambient light */}
        <div className="absolute top-0 left-1/4 w-1/2 h-px bg-gradient-to-r from-transparent via-stone-700 to-transparent opacity-50" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-12 mb-16">
                <div className="md:col-span-5">
                    <span className="font-serif text-4xl text-stone-50 tracking-tight block mb-8">
                        <BrandMark name={t('brand.name')} />
                    </span>
                    <p className="max-w-md text-base leading-relaxed font-light text-stone-500">
                        {t('footer.tagline')}
                    </p>
                </div>
                <div className="md:col-span-2 md:col-start-7">
                    <h4 className="text-stone-50 font-medium mb-6 text-sm">{t('footer.navTitle')}</h4>
                    <ul className="space-y-4 text-sm font-light">
                        <li><Link to="/opportunities" className="hover:text-stone-200 transition-colors">{t('nav.opportunities')}</Link></li>
                        <li><Link to="/search" className="hover:text-stone-200 transition-colors">{t('nav.smartSearch')}</Link></li>
                        <li><Link to="/org/verification" className="hover:text-stone-200 transition-colors">{t('footer.forOrganizers')}</Link></li>
                        <li><Link to="/map" className="hover:text-stone-200 transition-colors">{t('footer.kindMap')}</Link></li>
                    </ul>
                </div>
                <div className="md:col-span-2">
                    <h4 className="text-stone-50 font-medium mb-6 text-sm">{t('footer.projectTitle')}</h4>
                    <ul className="space-y-4 text-sm font-light">
                        <li><Link to="/" className="hover:text-stone-200 transition-colors">{t('footer.about')}</Link></li>
                        <li><Link to="/terms" className="hover:text-stone-200 transition-colors">{t('footer.manifest')}</Link></li>
                        <li><a href={`mailto:${t('footer.contactEmail')}`} className="hover:text-stone-200 transition-colors">{t('footer.contacts')}</a></li>
                    </ul>
                </div>
                 <div className="md:col-span-2">
                    <h4 className="text-stone-50 font-medium mb-6 text-sm">{t('footer.socialTitle')}</h4>
                    <p className="text-sm font-light text-stone-500 leading-relaxed">
                      {t('footer.socialNote')}
                    </p>
                </div>
            </div>
            <div className="flex flex-col md:flex-row justify-between items-center pt-8 border-t border-white/5 text-xs font-medium tracking-wide text-stone-600">
                <div>{t('footer.copyright')}</div>
                <div className="flex gap-6 mt-4 md:mt-0">
                    <Link to="/privacy" className="hover:text-stone-400">{t('footer.privacy')}</Link>
                    <Link to="/terms" className="hover:text-stone-400">{t('footer.terms')}</Link>
                </div>
            </div>
        </div>
    </footer>
    );
};

export const PageContainer: React.FC<{ children: React.ReactNode, className?: string }> = ({ children, className = "" }) => (
    <motion.div
        id="main-content"
        tabIndex={-1}
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -15 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className={`pt-32 min-h-screen bg-stone-50 dark:bg-gray-950 transition-colors duration-200 outline-none ${className}`}
    >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {children}
        </div>
    </motion.div>
);
