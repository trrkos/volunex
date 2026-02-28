import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import { Button } from './ui';
import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';

export const SuspendedPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { logout } = useAppStore();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center px-6 py-16">
      <div className="max-w-md w-full bg-white border border-stone-200 rounded-[2rem] p-8 text-center shadow-sm">
        <div className="flex justify-center mb-6">
          <div className="w-14 h-14 rounded-full bg-amber-100 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7 text-amber-600" aria-hidden />
          </div>
        </div>
        <h1 className="text-2xl font-serif text-stone-900">{t('auth.suspendedTitle')}</h1>
        <p className="mt-3 text-stone-500">{t('auth.suspendedDesc')}</p>
        <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
          <Button variant="secondary" onClick={handleLogout}>
            {t('nav.logout')}
          </Button>
          <Link to="/">
            <Button variant="primary">{t('auth.toHome')}</Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
