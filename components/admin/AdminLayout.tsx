import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { ShieldCheck, Users, Flag, Settings, FileText, BarChart3, Sliders, Download, FlaskConical, Activity, Leaf } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../ui/Layouts';

const SideLink = ({
  to,
  icon: Icon,
  label,
  activeVariant = 'default',
}: {
  to: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  activeVariant?: 'default' | 'indigo';
}) => {
  return (
    <NavLink
      to={to}
      className={({ isActive }) => {
        const activeClass = isActive
          ? activeVariant === 'indigo'
            ? 'bg-indigo-600 text-white border-indigo-600'
            : 'bg-stone-900 text-white border-stone-900'
          : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300 hover:bg-stone-50';
        return `flex items-center gap-3 px-4 py-3 rounded-2xl border transition-colors ${activeClass}`;
      }}
      end={to === '/admin'}
    >
      <Icon size={16} className="shrink-0" />
      <span className="text-sm font-semibold">{label}</span>
    </NavLink>
  );
};

export const AdminLayout: React.FC = () => {
  const { t } = useTranslation();
  const esgEnabled = (import.meta.env.VITE_FEATURE_ESG ?? '').toLowerCase() === 'true';

  return (
    <PageContainer className="pb-20">
      <div className="mb-10">
        <div className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('roles.admin')}</div>
        <h1 className="mt-2 text-4xl md:text-5xl font-serif text-stone-900 tracking-tight">
          {t('admin.title')}
        </h1>
        <p className="mt-3 text-stone-600 font-light max-w-2xl">{t('admin.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3">
          <div className="bg-white rounded-[2.5rem] border border-stone-200 p-5 shadow-sm space-y-3">
            <SideLink to="/admin" icon={ShieldCheck} label={t('admin.nav.overview')} />
            <SideLink to="/admin/users" icon={Users} label={t('admin.nav.users')} />
            <SideLink to="/admin/moderation" icon={Flag} label={t('admin.nav.moderation')} />
            <SideLink to="/admin/moderation-settings" icon={Sliders} label={t('admin.nav.moderationSettings')} />
            <SideLink to="/admin/org-verification" icon={ShieldCheck} label={t('admin.nav.orgVerification')} />
            <SideLink to="/admin/settings" icon={Settings} label={t('admin.nav.settings')} />
            <SideLink to="/admin/audit" icon={FileText} label={t('admin.nav.audit')} />
            <SideLink to="/admin/analytics" icon={BarChart3} label={t('admin.nav.analytics')} />
            <SideLink to="/admin/realtime" icon={Activity} label="Live Analytics" />
            <SideLink to="/admin/performance" icon={Activity} label={t('admin.nav.performance')} />
            <SideLink to="/admin/ab-test" icon={FlaskConical} label={t('admin.nav.abTest', 'A/B Тест')} activeVariant="indigo" />
            <SideLink to="/admin/export" icon={Download} label={t('admin.nav.export')} />
            {esgEnabled && <SideLink to="/admin/esg" icon={Leaf} label="ESG Reports" />}
          </div>
        </aside>

        <main className="lg:col-span-9 min-w-0">
          <Outlet />
        </main>
      </div>
    </PageContainer>
  );
};

