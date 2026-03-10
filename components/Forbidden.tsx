import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Home, ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './ui/Layouts';
import { Button, EmptyState } from './ui';

export const ForbiddenPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <PageContainer>
      <div className="max-w-xl mx-auto py-20">
        <EmptyState
          icon={ShieldAlert}
          title={t('errors.forbiddenTitle')}
          description={t('errors.forbiddenDesc')}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/">
                <Button variant="primary" className="inline-flex items-center gap-2">
                  <Home size={18} />
                  {t('common.backToHome')}
                </Button>
              </Link>
              <Link to="/opportunities">
                <Button variant="secondary" className="inline-flex items-center gap-2">
                  <ArrowLeft size={18} />
                  {t('nav.catalog')}
                </Button>
              </Link>
            </div>
          }
        />
      </div>
    </PageContainer>
  );
};
