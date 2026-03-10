import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './ui/Layouts';
import { ArrowLeft } from 'lucide-react';

export const PrivacyPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <PageContainer>
      <div className="max-w-3xl mx-auto py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-stone-600 hover:text-stone-900 text-sm mb-8"
        >
          <ArrowLeft size={18} />
          {t('common.backToHome')}
        </Link>
        <h1 className="text-3xl font-serif text-stone-900 mb-2">
          {t('legal.privacyTitle')}
        </h1>
        <p className="text-stone-500 text-sm mb-10">
          {t('legal.lastUpdated')}: {t('legal.privacyLastUpdated')}
        </p>
        <div className="prose prose-stone max-w-none text-stone-700 leading-relaxed space-y-4">
          <p>{t('legal.privacyIntro')}</p>
          <section>
            <h2 className="text-xl font-medium text-stone-900 mt-8 mb-2">
              {t('legal.privacySection1Title')}
            </h2>
            <p>{t('legal.privacySection1Body')}</p>
          </section>
          <section>
            <h2 className="text-xl font-medium text-stone-900 mt-8 mb-2">
              {t('legal.privacySection2Title')}
            </h2>
            <p>{t('legal.privacySection2Body')}</p>
          </section>
          <section>
            <h2 className="text-xl font-medium text-stone-900 mt-8 mb-2">
              {t('legal.privacySection3Title')}
            </h2>
            <p>{t('legal.privacySection3Body')}</p>
          </section>
        </div>
        <div className="mt-12 pt-8 border-t border-stone-200">
          <Link to="/terms" className="text-stone-600 hover:text-stone-900 underline">
            {t('legal.termsTitle')}
          </Link>
        </div>
      </div>
    </PageContainer>
  );
};
