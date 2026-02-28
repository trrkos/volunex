import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapPin, Sparkles, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '../store';
import { UserRole } from '../types';
import { PageContainer } from './ui/Layouts';
import { Button, TextField, toast } from './ui';
import { getApiErrorMessage } from '../utils/apiError';

function uniqTrim(list: string[]): string[] {
  const out: string[] = [];
  for (const raw of list) {
    const v = raw.trim();
    if (!v) continue;
    if (out.some((x) => x.toLowerCase() === v.toLowerCase())) continue;
    out.push(v);
  }
  return out;
}

export const OnboardingPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { currentUser, platformSettings, saveCurrentUser, trackEvent } = useAppStore();

  const isAllowed = currentUser?.role === UserRole.VOLUNTEER || currentUser?.role === UserRole.ORGANIZER;
  const alreadyDone = !!currentUser?.settings?.onboarding?.completed;

  const initialCategories = useMemo(() => currentUser?.settings?.matching?.categories ?? [], [currentUser?.settings?.matching?.categories]);

  const [city, setCity] = useState(currentUser?.city ?? '');
  const [skillsText, setSkillsText] = useState((currentUser?.skills ?? []).join(', '));
  const [categories, setCategories] = useState<string[]>(initialCategories);
  const [isSaving, setIsSaving] = useState(false);

  if (!currentUser) return null;
  if (!isAllowed) {
    return (
      <PageContainer>
        <div className="max-w-3xl mx-auto pt-24">
          <div className="bg-white border border-stone-200 rounded-[2rem] p-8">
            <div className="text-2xl font-serif text-stone-900">{t('common.accessDenied')}</div>
            <div className="mt-2 text-stone-600">{t('onboarding.onlyForUsers')}</div>
          </div>
        </div>
      </PageContainer>
    );
  }
  if (alreadyDone) {
    return (
      <PageContainer>
        <div className="max-w-3xl mx-auto pt-24">
          <div className="bg-white border border-stone-200 rounded-[2rem] p-8">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="text-emerald-600" />
              <div className="text-2xl font-serif text-stone-900">{t('onboarding.doneTitle')}</div>
            </div>
            <div className="mt-2 text-stone-600">{t('onboarding.doneDesc')}</div>
            <div className="mt-6">
              <Button onClick={() => navigate(currentUser.role === UserRole.ORGANIZER ? '/org' : '/app')}>
                {t('common.continue')}
              </Button>
            </div>
          </div>
        </div>
      </PageContainer>
    );
  }

  const allCategories = platformSettings?.categories ?? [];
  const toggleCategory = (c: string) => {
    setCategories((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const onSave = async () => {
    const nextSkills = uniqTrim(skillsText.split(','));
    if (!city.trim()) {
      toast.error(t('onboarding.cityRequired'));
      return;
    }
    if (nextSkills.length === 0) {
      toast.error(t('onboarding.skillsRequired'));
      return;
    }
    setIsSaving(true);
    const patch = {
      city: city.trim(),
      skills: nextSkills,
      settings: {
        ...(currentUser.settings ?? {}),
        onboarding: { completed: true, completedAt: new Date().toISOString() },
        matching: {
          ...(currentUser.settings?.matching ?? {}),
          categories,
        },
      },
    };
    const res = await saveCurrentUser(patch);
    if ('error' in res) {
      toast.error(getApiErrorMessage(t, res.error));
      setIsSaving(false);
      return;
    }
    void trackEvent('ONBOARDING_COMPLETE', { role: currentUser.role, categoriesCount: categories.length });
    toast.success(t('onboarding.saved'));
    navigate(currentUser.role === UserRole.ORGANIZER ? '/org' : '/app', { replace: true });
  };

  return (
    <PageContainer className="pb-20">
      <div className="max-w-4xl mx-auto pt-24">
        <div className="mb-10">
          <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">{t('onboarding.kicker')}</div>
          <h1 className="mt-3 text-4xl md:text-5xl font-serif text-stone-900 tracking-tight">{t('onboarding.title')}</h1>
          <p className="mt-4 text-stone-600 max-w-2xl">{t('onboarding.subtitle')}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white border border-stone-200 rounded-[2rem] p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-center">
                  <MapPin className="text-stone-500" />
                </div>
                <div className="min-w-0">
                  <div className="text-lg font-serif text-stone-900">{t('onboarding.cityTitle')}</div>
                  <div className="text-sm text-stone-600">{t('onboarding.cityDesc')}</div>
                </div>
              </div>
              <div className="mt-4">
                <TextField label={t('onboarding.cityLabel')} value={city} onChange={(e) => setCity(e.target.value)} placeholder={t('onboarding.cityPlaceholder')} />
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-[2rem] p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-center">
                  <Sparkles className="text-stone-500" />
                </div>
                <div className="min-w-0">
                  <div className="text-lg font-serif text-stone-900">{t('onboarding.skillsTitle')}</div>
                  <div className="text-sm text-stone-600">{t('onboarding.skillsDesc')}</div>
                </div>
              </div>
              <div className="mt-4">
                <TextField
                  label={t('onboarding.skillsLabel')}
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder={t('onboarding.skillsPlaceholder')}
                />
                <div className="mt-2 text-xs text-stone-500">{t('onboarding.skillsHint')}</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white border border-stone-200 rounded-[2rem] p-6 shadow-sm">
              <div className="text-lg font-serif text-stone-900">{t('onboarding.categoriesTitle')}</div>
              <div className="mt-2 text-sm text-stone-600">{t('onboarding.categoriesDesc')}</div>

              <div className="mt-4 flex flex-wrap gap-2">
                {allCategories.map((c) => {
                  const active = categories.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleCategory(c)}
                      className={`px-3 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest border transition-colors ${
                        active ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex items-center justify-between gap-3">
                <div className="text-xs text-stone-500">{t('onboarding.categoriesPicked', { n: categories.length })}</div>
                <Button onClick={onSave} disabled={isSaving}>
                  {isSaving ? t('common.saving') : t('common.save')}
                </Button>
              </div>
            </div>

            <div className="bg-stone-50 border border-stone-200 rounded-[2rem] p-6">
              <div className="text-sm font-semibold text-stone-900">{t('onboarding.tipTitle')}</div>
              <div className="mt-2 text-sm text-stone-600">{t('onboarding.tipDesc')}</div>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
};

