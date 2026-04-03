import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Award, CheckCircle, XCircle, ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './ui/Layouts';
import { BrandMark } from './ui/BrandMark';

interface CertificateData {
  id: string;
  volunteerId: string;
  issuedAt: string;
  periodLabel: string;
  hoursTotal: number;
}

export const CertificateVerifyPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const [cert, setCert] = useState<CertificateData | null>(null);
  const [status, setStatus] = useState<'loading' | 'found' | 'not_found' | 'error'>('loading');

  useEffect(() => {
    if (!id) { setStatus('not_found'); return; }
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    fetch(`${baseUrl}/certificates/verify/${id}`)
      .then(async (res) => {
        if (res.status === 404) { setStatus('not_found'); return; }
        if (!res.ok) { setStatus('error'); return; }
        const data: CertificateData = await res.json();
        setCert(data);
        setStatus('found');
      })
      .catch(() => setStatus('error'));
  }, [id]);

  const locale = i18n.language.startsWith('ru') ? 'ru-RU' : 'en-US';
  const issuedDate = cert
    ? new Date(cert.issuedAt).toLocaleDateString(locale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  return (
    <PageContainer>
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 hover:text-stone-700 mb-8"
      >
        <ArrowLeft size={16} />
        {t('certificateVerify.backHome')}
      </Link>

      <div className="max-w-lg mx-auto">
        {status === 'loading' && (
          <div className="text-center py-20 text-stone-500">{t('certificateVerify.loading')}</div>
        )}

        {status === 'found' && cert && (
          <div className="bg-white rounded-[2rem] border border-stone-200 shadow-sm overflow-hidden">
            <div className="bg-stone-900 px-8 py-6 text-center">
              <div className="flex items-center justify-center gap-3 text-white">
                <Award size={28} />
                <span className="text-xl font-serif"><BrandMark name={t('brand.name')} /></span>
              </div>
              <p className="mt-2 text-stone-400 text-sm">{t('certificateVerify.subtitle')}</p>
            </div>

            <div className="px-8 py-8 text-center space-y-6">
              <div className="flex items-center justify-center gap-2 text-emerald-600">
                <CheckCircle size={22} />
                <span className="font-semibold text-lg">{t('certificateVerify.authentic')}</span>
              </div>

              <div className="space-y-4 text-left">
                <div className="bg-stone-50 rounded-2xl p-4">
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">{t('certificateVerify.period')}</div>
                  <div className="text-stone-900 font-semibold text-lg">{cert.periodLabel}</div>
                </div>
                <div className="bg-stone-50 rounded-2xl p-4">
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">{t('certificateVerify.hoursLabel')}</div>
                  <div className="text-stone-900 font-semibold text-3xl">{cert.hoursTotal} {t('certificateVerify.hoursUnit')}</div>
                </div>
                <div className="bg-stone-50 rounded-2xl p-4">
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">{t('certificateVerify.issued')}</div>
                  <div className="text-stone-900">{issuedDate}</div>
                </div>
                <div className="bg-stone-50 rounded-2xl p-4">
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">{t('certificateVerify.certId')}</div>
                  <div className="text-stone-600 text-xs font-mono break-all">{cert.id}</div>
                </div>
              </div>

              <p className="text-xs text-stone-400 leading-relaxed">
                {t('certificateVerify.footnote')}
              </p>
            </div>
          </div>
        )}

        {status === 'not_found' && (
          <div className="bg-white rounded-[2rem] border border-stone-200 shadow-sm p-10 text-center">
            <XCircle size={40} className="mx-auto text-red-400 mb-4" />
            <h2 className="text-xl font-serif text-stone-900">{t('certificateVerify.notFoundTitle')}</h2>
            <p className="mt-3 text-stone-600 text-sm">
              {t('certificateVerify.notFoundDesc')}
            </p>
          </div>
        )}

        {status === 'error' && (
          <div className="bg-white rounded-[2rem] border border-stone-200 shadow-sm p-10 text-center">
            <XCircle size={40} className="mx-auto text-amber-400 mb-4" />
            <h2 className="text-xl font-serif text-stone-900">{t('certificateVerify.errorTitle')}</h2>
            <p className="mt-3 text-stone-600 text-sm">
              {t('certificateVerify.errorDesc')}
            </p>
          </div>
        )}
      </div>
    </PageContainer>
  );
};
