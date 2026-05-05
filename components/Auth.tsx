/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/exhaustive-deps -- see LINT-WARNINGS.md */
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ChevronDown, Mail, Lock, User, Loader2, Heart, Briefcase, ShieldCheck, UserCircle, Briefcase as OrgIcon } from 'lucide-react';
import { useAppStore } from '../store';
import { UserRole } from '../types';
import { Button, TextField, FormError, BrandMark } from './ui';
import { useTranslation } from 'react-i18next';
import { parseFormError } from '../hooks/useFormError';

// --- Shared Layout for Auth Pages ---
const AuthLayout: React.FC<{ 
    children: React.ReactNode; 
    title: string; 
    subtitle: string;
    quote: string;
    author: string;
}> = ({ children, title, subtitle, quote, author }) => {
    const { t } = useTranslation();
    return (
        <div className="min-h-screen bg-stone-50 flex flex-col lg:flex-row pt-20 lg:pt-0">
            {/* Left Side - Form */}
            <div className="w-full lg:w-1/2 flex flex-col justify-center items-center p-6 md:p-12 lg:p-16 relative z-10 bg-stone-50">
                <div className="w-full max-w-md">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6 }}
                    >
                        <div className="mb-8">
                             <Link to="/" className="inline-block font-serif text-2xl font-bold text-stone-900 mb-8 hover:opacity-70 transition-opacity">
                                <BrandMark name={t('brand.name')} />
                             </Link>
                            <h1 className="text-4xl md:text-5xl font-serif text-stone-900 mb-4 tracking-tight">{title}</h1>
                            <p className="text-stone-500 text-lg font-light leading-relaxed">{subtitle}</p>
                        </div>
                        {children}
                    </motion.div>
                </div>
            </div>

            {/* Right Side - Cinematic Image */}
            <div className="hidden lg:block w-1/2 relative overflow-hidden bg-stone-900">
                <motion.div 
                    initial={{ scale: 1.1 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 10, ease: "easeOut" }}
                    className="absolute inset-0 bg-[radial-gradient(circle_at_20%_18%,rgba(16,185,129,0.24),transparent_30%),radial-gradient(circle_at_82%_24%,rgba(245,158,11,0.18),transparent_28%),linear-gradient(135deg,#0c0a09_0%,#1c1917_54%,#064e3b_100%)]"
                >
                    <div className="absolute left-20 top-24 flex h-24 w-24 items-center justify-center rounded-[2rem] border border-white/10 bg-white/10 text-emerald-200 backdrop-blur-md">
                        <Heart size={36} />
                    </div>
                    <div className="absolute right-20 top-44 flex h-20 w-20 items-center justify-center rounded-full border border-amber-200/20 bg-amber-200/10 text-amber-100 backdrop-blur-md">
                        <ShieldCheck size={30} />
                    </div>
                    <div className="absolute left-32 bottom-52 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-stone-100 backdrop-blur-md">
                        <Briefcase size={24} />
                    </div>
                </motion.div>
                
                {/* Gradient Overlays */}
                <div className="absolute inset-0 bg-gradient-to-t from-stone-900/90 via-stone-900/20 to-stone-900/20" />
                <div className="absolute inset-0 bg-stone-900/10 mix-blend-multiply" />
                
                <div className="absolute bottom-0 left-0 right-0 p-20 text-white">
                    <motion.figure 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5, duration: 0.8 }}
                    >
                        <blockquote className="text-3xl font-serif italic font-light leading-relaxed opacity-90 mb-6">
                            "{quote}"
                        </blockquote>
                        <figcaption className="flex items-center gap-4">
                            <div className="h-px w-12 bg-amber-500/80"></div>
                            <span className="text-sm font-medium tracking-widest uppercase text-stone-300">{author}</span>
                        </figcaption>
                    </motion.figure>
                </div>
            </div>
        </div>
    );
};

// --- Components ---

const RoleCard = ({ role, current, icon: Icon, title, desc, onSelect }: any) => (
    <button
        type="button"
        onClick={() => onSelect(role)}
        className={`flex-1 p-4 rounded-xl border-2 text-left transition-all duration-200 relative overflow-hidden ${
            current === role 
            ? 'border-stone-900 bg-stone-900 text-white shadow-lg' 
            : 'border-stone-100 bg-white text-stone-500 hover:border-stone-300 hover:bg-stone-50'
        }`}
    >
        <div className="flex flex-col h-full justify-between gap-2 relative z-10">
            <Icon size={24} className={current === role ? 'text-amber-400' : 'text-stone-400'} />
            <div>
                <div className={`font-serif text-lg font-medium ${current === role ? 'text-white' : 'text-stone-900'}`}>{title}</div>
                <div className={`text-xs leading-tight ${current === role ? 'text-stone-300' : 'text-stone-400'}`}>{desc}</div>
            </div>
        </div>
    </button>
)

type DemoAccount = {
    email: string;
    password: string;
    name: string;
    details: string;
};

type DemoAccountGroup = 'volunteer' | 'organizer';

const DEMO_ADMIN_ACCOUNT: DemoAccount = {
    email: 'admin@volunex.local',
    password: 'AdminVolunex2026!',
    name: 'Админ платформы',
    details: 'Модерация, пользователи, настройки',
};

const DEMO_MODERATOR_ACCOUNT: DemoAccount = {
    email: 'moderator@volunex.local',
    password: 'VolunexMod2026!',
    name: 'Модератор',
    details: 'Очередь жалоб и решения',
};

const DEMO_VOLUNTEER_PASSWORD = 'Seed2026Volunteer!';
const DEMO_ORGANIZER_PASSWORD = 'VolunexOrg2026!';

const DEMO_VOLUNTEERS: DemoAccount[] = [
    { email: 'vol.seed1@dobro.local', name: 'Анна Иванова', details: 'Москва · 120 ч · медицина', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed2@dobro.local', name: 'Дмитрий Соколов', details: 'Санкт-Петербург · 95 ч · IT', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed3@dobro.local', name: 'Елена Морозова', details: 'Казань · 88 ч · экология', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed4@dobro.local', name: 'Игорь Волков', details: 'Екатеринбург · 65 ч · документы', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed5@dobro.local', name: 'Мария Кузнецова', details: 'Новосибирск · 48 ч · дети', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed6@dobro.local', name: 'Сергей Лебедев', details: 'Москва · 32 ч · экология', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed7@dobro.local', name: 'Ольга Фёдорова', details: 'Санкт-Петербург · 28 ч · психология', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed8@dobro.local', name: 'Павел Новиков', details: 'Казань · 18 ч · верстка', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed9@dobro.local', name: 'Татьяна Романова', details: 'Екатеринбург · 12 ч · логопедия', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed10@dobro.local', name: 'Николай Смирнов', details: 'Новосибирск · 5 ч · фотография', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed11@dobro.local', name: 'Вера Алексеева', details: 'Москва · 42 ч · пожилые', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed12@dobro.local', name: 'Руслан Ганиев', details: 'Казань · 36 ч · животные', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed13@dobro.local', name: 'Ксения Белова', details: 'Санкт-Петербург · 54 ч · наставничество', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed14@dobro.local', name: 'Артём Захаров', details: 'Москва · 27 ч · аналитика', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed15@dobro.local', name: 'Лилия Сафарова', details: 'Казань · 63 ч · регистрация', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed16@dobro.local', name: 'Георгий Орлов', details: 'Екатеринбург · 21 ч · склад', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed17@dobro.local', name: 'Алина Зайцева', details: 'Новосибирск · 16 ч · карты', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed18@dobro.local', name: 'Михаил Карпов', details: 'Москва · 31 ч · спорт', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed19@dobro.local', name: 'Дарья Мельникова', details: 'Санкт-Петербург · 24 ч · тексты', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed20@dobro.local', name: 'Степан Никитин', details: 'Москва · 19 ч · подростки', password: DEMO_VOLUNTEER_PASSWORD },
    { email: 'vol.seed21@dobro.local', name: 'Юлия Осипова', details: 'Екатеринбург · 9 ч · дизайн', password: DEMO_VOLUNTEER_PASSWORD },
];

const DEMO_ORGANIZERS: DemoAccount[] = [
    { email: 'organizer@volunex.local', name: 'Добрый город', details: 'Городские инициативы · Москва', password: DEMO_ORGANIZER_PASSWORD },
    { email: 'rkk.organizer@dobro.local', name: 'Российский Красный Крест', details: 'Здоровье и донорство · Москва', password: DEMO_ORGANIZER_PASSWORD },
    { email: 'teplo.organizer@dobro.local', name: 'Тепло рядом', details: 'Социальная помощь · Екатеринбург', password: DEMO_ORGANIZER_PASSWORD },
    { email: 'animals.organizer@dobro.local', name: 'Фонд помощи животным', details: 'Зооволонтёрство · Казань', password: DEMO_ORGANIZER_PASSWORD },
    { email: 'victory.organizer@dobro.local', name: 'Волонтёры Победы', details: 'Память и события · Москва', password: DEMO_ORGANIZER_PASSWORD },
];

// --- Login Page ---

export const LoginPage: React.FC = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [activeDemoGroup, setActiveDemoGroup] = useState<DemoAccountGroup | null>(null);
    const { login, isLoading, authError, clearError } = useAppStore();
    const navigate = useNavigate();
    const { t } = useTranslation();

    useEffect(() => { clearError() }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await login(email, password);
        const store = useAppStore.getState();
        if (store.currentUser) {
            let pending: string | null = null;
            try {
                pending = sessionStorage.getItem('volunex_pending_join_token');
            } catch {
                pending = null;
            }
            if (pending) {
                try { sessionStorage.removeItem('volunex_pending_join_token'); } catch {}
                navigate(`/join/${pending}`);
                return;
            }
            const needsOnboarding =
                (store.currentUser.role === UserRole.VOLUNTEER || store.currentUser.role === UserRole.ORGANIZER) &&
                !store.currentUser.settings?.onboarding?.completed &&
                (!store.currentUser.city || (store.currentUser.skills ?? []).length === 0);
            if (needsOnboarding) {
                navigate('/onboarding');
                return;
            }
            if (store.currentUser.role === UserRole.ORGANIZER) navigate('/org');
            else if (store.currentUser.role === UserRole.MODERATOR) navigate('/moderation');
            else if (store.currentUser.role === UserRole.ADMIN) navigate('/admin');
            else navigate('/app');
        }
    };

    const quickLogin = async (account: DemoAccount) => {
        clearError();
        setEmail(account.email);
        setPassword(account.password);
        await login(account.email, account.password);
        const store = useAppStore.getState();
        if (store.currentUser) {
            let pending: string | null = null;
            try { pending = sessionStorage.getItem('volunex_pending_join_token'); } catch { pending = null; }
            if (pending) {
                try { sessionStorage.removeItem('volunex_pending_join_token'); } catch {}
                navigate(`/join/${pending}`);
                return;
            }
            const needsOnboarding =
                (store.currentUser.role === UserRole.VOLUNTEER || store.currentUser.role === UserRole.ORGANIZER) &&
                !store.currentUser.settings?.onboarding?.completed &&
                (!store.currentUser.city || (store.currentUser.skills ?? []).length === 0);
            if (needsOnboarding) navigate('/onboarding');
            else if (store.currentUser.role === UserRole.ORGANIZER) navigate('/org');
            else if (store.currentUser.role === UserRole.MODERATOR) navigate('/moderation');
            else if (store.currentUser.role === UserRole.ADMIN) navigate('/admin');
            else navigate('/app');
        }
    };

    return (
        <AuthLayout 
            title={t('auth.loginTitle')}
            subtitle={t('auth.loginSubtitle')}
            quote={t('auth.loginQuote')}
            author={t('auth.loginQuoteAuthor')}
        >
            <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
                <div className="text-sm font-semibold text-amber-900">Быстрый вход для проверки</div>
                <p className="mt-1 text-xs text-amber-700/90">Выберите конкретный демо-профиль, чтобы открыть нужный сценарий.</p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <button
                        type="button"
                        onClick={() => quickLogin(DEMO_ADMIN_ACCOUNT)}
                        disabled={isLoading}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-sm font-medium text-amber-950 transition-colors hover:bg-amber-50 disabled:opacity-60"
                    >
                        <ShieldCheck size={16} /> Админ
                    </button>
                    <button
                        type="button"
                        onClick={() => quickLogin(DEMO_MODERATOR_ACCOUNT)}
                        disabled={isLoading}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-sm font-medium text-amber-950 transition-colors hover:bg-amber-50 disabled:opacity-60"
                    >
                        <ShieldCheck size={16} /> Модератор
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveDemoGroup(activeDemoGroup === 'volunteer' ? null : 'volunteer')}
                        disabled={isLoading}
                        className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors disabled:opacity-60 ${
                            activeDemoGroup === 'volunteer'
                                ? 'border-stone-900 bg-stone-900 text-white'
                                : 'border-amber-300 bg-white text-amber-950 hover:bg-amber-50'
                        }`}
                    >
                        <UserCircle size={16} /> Волонтёр <ChevronDown size={14} className={activeDemoGroup === 'volunteer' ? 'rotate-180 transition-transform' : 'transition-transform'} />
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveDemoGroup(activeDemoGroup === 'organizer' ? null : 'organizer')}
                        disabled={isLoading}
                        className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors disabled:opacity-60 ${
                            activeDemoGroup === 'organizer'
                                ? 'border-stone-900 bg-stone-900 text-white'
                                : 'border-amber-300 bg-white text-amber-950 hover:bg-amber-50'
                        }`}
                    >
                        <OrgIcon size={16} /> Организатор <ChevronDown size={14} className={activeDemoGroup === 'organizer' ? 'rotate-180 transition-transform' : 'transition-transform'} />
                    </button>
                </div>

                {activeDemoGroup && (
                    <div className="mt-3 max-h-72 overflow-y-auto rounded-2xl border border-amber-200 bg-white p-2 shadow-sm">
                        {(activeDemoGroup === 'volunteer' ? DEMO_VOLUNTEERS : DEMO_ORGANIZERS).map((account) => (
                            <button
                                type="button"
                                key={account.email}
                                onClick={() => quickLogin(account)}
                                disabled={isLoading}
                                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-stone-50 disabled:opacity-60"
                            >
                                <span>
                                    <span className="block text-sm font-semibold text-stone-900">{account.name}</span>
                                    <span className="block text-xs text-stone-500">{account.details}</span>
                                </span>
                                <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                                    Войти
                                </span>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <form onSubmit={handleSubmit} className="mt-8">
                <TextField
                    label={t('auth.yourEmail')}
                    icon={Mail}
                    type="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
                <div className="relative">
                    <TextField
                        label={t('auth.password')}
                        icon={Lock}
                        type="password"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                    <Link to="/forgot-password" className="absolute right-0 top-0 text-xs text-stone-400 hover:text-stone-900 transition-colors">
                        {t('auth.forgotPassword')}
                    </Link>
                </div>

                {authError && (
                    <div className="mb-6">
                        <FormError errors={parseFormError(authError)} />
                    </div>
                )}

                <Button
                    type="submit"
                    disabled={isLoading}
                    size="lg"
                    className="w-full py-4 text-lg group"
                >
                    {isLoading ? <Loader2 className="animate-spin" /> : t('auth.login')}
                    {!isLoading && <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />}
                </Button>

                <div className="mt-8 text-center text-stone-500 text-sm">
                    {t('auth.noAccount')}{' '}
                    <Link to="/signup" className="text-stone-900 font-medium hover:underline underline-offset-4 decoration-stone-300">
                        {t('auth.register')}
                    </Link>
                </div>
            </form>
        </AuthLayout>
    );
};

// --- Signup Page ---

export const SignupPage: React.FC = () => {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState<UserRole>(UserRole.VOLUNTEER);
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const { register, isLoading, authError, clearError } = useAppStore();
    const navigate = useNavigate();
    const { t } = useTranslation();

    useEffect(() => { clearError() }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!acceptedTerms) return;
        await register(name, email, password, role);
        const store = useAppStore.getState();
        if (store.currentUser) {
             let pending: string | null = null;
             try {
                 pending = sessionStorage.getItem('volunex_pending_join_token');
             } catch {
                 pending = null;
             }
             if (pending) {
                 try { sessionStorage.removeItem('volunex_pending_join_token'); } catch {}
                 navigate(`/join/${pending}`);
                 return;
             }
             navigate('/onboarding');
        }
    };

    return (
        <AuthLayout 
            title={t('auth.signupTitle')}
            subtitle={t('auth.signupSubtitle')}
            quote={t('auth.signupQuote')}
            author={t('auth.signupQuoteAuthor')}
        >
            <form onSubmit={handleSubmit} className="mt-6">
                
                <div className="flex gap-4 mb-8">
                    <RoleCard 
                        role={UserRole.VOLUNTEER} 
                        current={role} 
                        onSelect={setRole} 
                        icon={Heart}
                        title={t('auth.volunteerRoleTitle')}
                        desc={t('auth.volunteerRoleDesc')}
                    />
                    <RoleCard 
                        role={UserRole.ORGANIZER} 
                        current={role} 
                        onSelect={setRole} 
                        icon={Briefcase}
                        title={t('auth.organizerRoleTitle')}
                        desc={t('auth.organizerRoleDesc')}
                    />
                </div>

                <div className="space-y-1">
                    <TextField
                        label={t('auth.name')}
                        icon={User}
                        type="text"
                        placeholder={t('auth.namePlaceholder')}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                    <TextField
                        label={t('auth.email')}
                        icon={Mail}
                        type="email"
                        placeholder="ivan@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                    <TextField
                        label={t('auth.passwordCreate')}
                        icon={Lock}
                        type="password"
                        placeholder={t('auth.passwordMin')}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </div>

                {authError && (
                    <div className="mb-6">
                        <FormError errors={parseFormError(authError)} />
                    </div>
                )}

                <div className="mb-8 flex items-start gap-3 mt-4">
                    <label className="mt-1 inline-flex items-center gap-3 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={acceptedTerms}
                            onChange={(e) => setAcceptedTerms(e.target.checked)}
                            className="h-5 w-5 rounded border-stone-300 text-stone-900 focus:ring-stone-900"
                        />
                        <span className="sr-only">Принять условия</span>
                    </label>
                    <p className="text-xs text-stone-500 leading-relaxed">
                        {t('auth.termsText')}{' '}
                        <Link to="/terms" className="underline decoration-stone-300 hover:text-stone-800">{t('auth.termsLink')}</Link>
                        {' '}{t('auth.termsAnd')}{' '}
                        <Link to="/privacy" className="underline decoration-stone-300 hover:text-stone-800">{t('auth.privacyLink')}</Link>
                    </p>
                </div>

                <Button
                    type="submit"
                    disabled={isLoading || !acceptedTerms}
                    size="lg"
                    className="w-full py-4 text-lg group"
                >
                    {isLoading ? <Loader2 className="animate-spin" /> : t('auth.start')}
                    {!isLoading && <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />}
                </Button>
                {!acceptedTerms && (
                    <div className="mt-4 text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg p-3">
                        {t('auth.acceptTermsHint')}
                    </div>
                )}

                <div className="mt-8 text-center text-stone-500 text-sm">
                    {t('auth.haveAccount')}{' '}
                    <Link to="/login" className="text-stone-900 font-medium hover:underline underline-offset-4 decoration-stone-300">
                        {t('auth.login')}
                    </Link>
                </div>
            </form>
        </AuthLayout>
    );
};

// --- Forgot Password Page ---

export const ForgotPasswordPage: React.FC = () => {
    const [email, setEmail] = useState('');
    const [sent, setSent] = useState(false);
    const { requestPasswordReset, isLoading, authError, clearError } = useAppStore();
    const { t } = useTranslation();

    useEffect(() => { clearError(); }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const result = await requestPasswordReset(email);
        if (result.ok) setSent(true);
    };

    return (
        <AuthLayout
            title={t('auth.forgotTitle')}
            subtitle={t('auth.forgotSubtitle')}
            image="/placeholder.svg"
            quote={t('auth.forgotQuote')}
            author={t('auth.forgotQuoteAuthor')}
        >
            <form onSubmit={handleSubmit} className="mt-8">
                <TextField
                    label={t('auth.yourEmail')}
                    icon={Mail}
                    type="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />

                {authError && (
                    <div className="mb-6">
                        <FormError errors={parseFormError(authError)} />
                    </div>
                )}

                {sent && (
                    <div className="mb-6 bg-emerald-50 text-emerald-700 text-sm p-3 rounded-lg border border-emerald-100">
                        {t('auth.forgotSuccess')}
                    </div>
                )}

                <Button type="submit" disabled={isLoading} size="lg" className="w-full py-4 text-lg group">
                    {isLoading ? <Loader2 className="animate-spin" /> : t('auth.sendReset')}
                    {!isLoading && <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />}
                </Button>

                <div className="mt-8 text-center text-stone-500 text-sm">
                    <Link to="/login" className="text-stone-900 font-medium hover:underline underline-offset-4 decoration-stone-300">
                        {t('auth.backToLogin')}
                    </Link>
                </div>
            </form>
        </AuthLayout>
    );
};

// --- Reset Password Page ---

export const ResetPasswordPage: React.FC = () => {
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [done, setDone] = useState(false);
    const [localError, setLocalError] = useState<string | null>(null);
    const [params] = useSearchParams();
    const token = params.get('token') ?? '';
    const { resetPassword, isLoading, authError, clearError } = useAppStore();
    const { t } = useTranslation();

    useEffect(() => { clearError(); }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLocalError(null);
        if (!token) {
            setLocalError(t('auth.resetMissingToken'));
            return;
        }
        if (password.length < 6) {
            setLocalError(t('auth.passwordMin'));
            return;
        }
        if (password !== confirm) {
            setLocalError(t('auth.passwordMismatch'));
            return;
        }
        const result = await resetPassword(token, password);
        if (result.ok) setDone(true);
    };

    return (
        <AuthLayout
            title={t('auth.resetTitle')}
            subtitle={t('auth.resetSubtitle')}
            image="/placeholder.svg"
            quote={t('auth.resetQuote')}
            author={t('auth.resetQuoteAuthor')}
        >
            <form onSubmit={handleSubmit} className="mt-8">
                <TextField
                    label={t('auth.newPassword')}
                    icon={Lock}
                    type="password"
                    placeholder={t('auth.passwordMin')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />
                <TextField
                    label={t('auth.confirmPassword')}
                    icon={Lock}
                    type="password"
                    placeholder="••••••••"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                />

                {(authError || localError) && (
                    <div className="mb-6">
                        <FormError errors={parseFormError(localError ?? authError)} />
                    </div>
                )}

                {done && (
                    <div className="mb-6 bg-emerald-50 text-emerald-700 text-sm p-3 rounded-lg border border-emerald-100">
                        {t('auth.resetSuccess')}
                    </div>
                )}

                <Button type="submit" disabled={isLoading} size="lg" className="w-full py-4 text-lg group">
                    {isLoading ? <Loader2 className="animate-spin" /> : t('auth.resetAction')}
                    {!isLoading && <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />}
                </Button>

                <div className="mt-8 text-center text-stone-500 text-sm">
                    <Link to="/login" className="text-stone-900 font-medium hover:underline underline-offset-4 decoration-stone-300">
                        {t('auth.backToLogin')}
                    </Link>
                </div>
            </form>
        </AuthLayout>
    );
};
