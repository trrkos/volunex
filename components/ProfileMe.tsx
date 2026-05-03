import React, { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle, ChevronRight, Mail, MapPin, Phone, Save, Trophy, User as UserIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store';
import { getApiClient } from '../api';
import type { BadgeItem } from '../api';
import { PageContainer } from './ui/Layouts';
import { Badge } from './ui/Badge';
import { Button, TextAreaField, TextField, toast } from './ui';
import { getApiErrorMessage } from '../utils/apiError';
import { UserRole } from '../types';
import { getUserDisplayName } from '../utils/userLabels';

export const ProfileMePage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { currentUser, saveCurrentUser } = useAppStore();
  const [showSaved, setShowSaved] = useState(false);
  const [skillInput, setSkillInput] = useState('');
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [form, setForm] = useState(() => ({
    name: currentUser?.name ?? '',
    email: currentUser?.email ?? '',
    bio: currentUser?.bio ?? '',
    city: currentUser?.city ?? '',
    phone: currentUser?.phone ?? '',
    telegram: currentUser?.telegram ?? '',
    skills: currentUser?.skills ?? [],
  }));

  const canSave = useMemo(() => {
    if (!currentUser) return false;
    const same =
      (currentUser.name ?? '') === form.name &&
      (currentUser.email ?? '') === form.email &&
      (currentUser.bio ?? '') === form.bio &&
      (currentUser.city ?? '') === form.city &&
      (currentUser.phone ?? '') === form.phone &&
      (currentUser.telegram ?? '') === form.telegram &&
      JSON.stringify(currentUser.skills ?? []) === JSON.stringify(form.skills ?? []);
    return !same;
  }, [currentUser, form]);

  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role !== UserRole.VOLUNTEER) {
      setBadges([]);
      return;
    }
    getApiClient().getMyBadges().then(setBadges).catch(() => setBadges([]));
  }, [currentUser]);

  const earnedBadges = useMemo(() => badges.filter((b) => b.earned), [badges]);

  if (!currentUser) return null;
  const showAchievements = currentUser.role === UserRole.VOLUNTEER;
  const currentUserDisplayName = getUserDisplayName(currentUser);

  const handleSave = async () => {
    const res = await saveCurrentUser({
      name: form.name.trim(),
      email: form.email.trim(),
      bio: form.bio.trim() || undefined,
      city: form.city.trim() || undefined,
      phone: form.phone.trim() || undefined,
      telegram: form.telegram.trim() || undefined,
      skills: form.skills,
    });
    if ('error' in res) {
      toast.error(getApiErrorMessage(t, res.error));
      return;
    }
    setShowSaved(true);
    setTimeout(() => setShowSaved(false), 1800);
  };

  const handleAddSkill = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && skillInput.trim()) {
      const next = [...(form.skills ?? []), skillInput.trim()];
      setForm((p) => ({ ...p, skills: next }));
      setSkillInput('');
    }
  };

  const handleRemoveSkill = (skill: string) => {
    setForm((p) => ({ ...p, skills: (p.skills ?? []).filter((s) => s !== skill) }));
  };

  return (
    <PageContainer className="pt-24">
      <div className="max-w-4xl mx-auto pb-20">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Button variant="ghost" onClick={() => navigate(-1)} className="px-0 rounded-none text-stone-500 hover:text-stone-900">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Button>
        </div>

        <div className="mb-8 text-center md:text-left">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-3 pl-1">
            {t('profile.meKicker')}
          </div>
          <h1 className="text-5xl font-serif text-stone-900 mb-4 tracking-tight">{t('profile.meTitle')}</h1>
          <p className="text-stone-500 font-light text-xl">{t('profile.meSubtitle')}</p>
        </div>

        <div className="bg-white rounded-[3rem] border border-stone-200 shadow-xl shadow-stone-200/20 overflow-hidden">
          <div className="h-48 bg-stone-100 border-b border-stone-100 relative">
            <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20"></div>
            <div className="absolute inset-0 bg-gradient-to-r from-stone-200/50 to-stone-100/50" />
          </div>

          <div className="px-10 pb-12">
            <div className="relative -mt-20 mb-12 flex flex-col md:flex-row items-center md:items-end gap-8">
              <div className="w-40 h-40 rounded-[2rem] border-4 border-white bg-stone-200 overflow-hidden shadow-2xl rotate-3">
                <img src={currentUser.avatar} alt="Avatar" className="w-full h-full object-cover" />
              </div>
              <div className="text-center md:text-left mb-2">
                <h2 className="text-3xl font-serif font-bold text-stone-900">{currentUserDisplayName}</h2>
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
                      <CheckCircle size={14} /> {t('profile.saved')}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
              <div className="space-y-8">
                <TextField
                  label={t('profile.fullName')}
                  icon={UserIcon}
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="py-4 rounded-2xl"
                />
                <TextField
                  label={t('profile.email')}
                  icon={Mail}
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  className="py-4 rounded-2xl"
                />
                <TextField
                  label={t('profile.city')}
                  icon={MapPin}
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                  placeholder={t('profile.cityPlaceholder')}
                  className="py-4 rounded-2xl"
                />
                <TextAreaField
                  label={t('profile.about')}
                  placeholder={t('profile.aboutPlaceholder')}
                  value={form.bio}
                  onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                  className="h-40"
                />
              </div>

              <div className="space-y-10">
                <div>
                  <div className="text-xs font-bold uppercase text-stone-400 mb-2 ml-1">
                    {t('profile.contacts')}
                  </div>
                  <div className="bg-stone-50 rounded-2xl p-6 border border-stone-100">
                    <TextField
                      label={t('profile.phone')}
                      icon={Phone}
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder={t('profile.phonePlaceholder')}
                      className="py-4 rounded-2xl"
                      containerClassName="mb-0"
                    />
                    <div className="mt-4">
                      <TextField
                        label={t('profile.telegram')}
                        type="text"
                        value={form.telegram}
                        onChange={(e) => setForm((p) => ({ ...p, telegram: e.target.value }))}
                        placeholder={t('profile.telegramPlaceholder')}
                        className="py-4 rounded-2xl"
                        containerClassName="mb-0"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold uppercase text-stone-400 mb-2 ml-1">
                    {t('profile.skills')}
                  </div>
                  <div className="flex flex-wrap gap-2.5 mb-4 min-h-[40px]">
                    {form.skills.length > 0 ? form.skills.map(skill => (
                      <span key={skill} className="px-4 py-2 bg-stone-100 text-stone-700 rounded-xl text-sm font-bold flex items-center gap-2">
                        {skill}{' '}
                        <button
                          type="button"
                          onClick={() => handleRemoveSkill(skill)}
                          className="hover:text-red-500 transition-colors"
                          aria-label={t('profile.removeSkillAria', { skill })}
                        >
                          ×
                        </button>
                      </span>
                    )) : <span className="text-sm text-stone-400 italic py-2">{t('profile.skillsEmpty')}</span>}
                  </div>
                  <TextField
                    label={t('profile.addSkill')}
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={handleAddSkill}
                    placeholder={t('profile.addSkillPlaceholder')}
                    className="py-4 rounded-2xl"
                    containerClassName="mb-0"
                  />
                </div>

                <div className="bg-white rounded-2xl p-6 border border-stone-100">
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">
                    {t('profile.publicLink')}
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => navigate(`/profile/${currentUser.id}`)}
                    className="mt-3 rounded-2xl"
                  >
                    {t('profile.openPublic')}
                  </Button>
                </div>

                {showAchievements && (
                  <div className="bg-white rounded-2xl p-6 border border-stone-100">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-400 mb-3">
                      <Trophy size={14} className="text-amber-500" />
                      {t('profile.achievements', 'Достижения')} ({earnedBadges.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {earnedBadges.map((b) => (
                        <Badge key={b.id} badge={b} size="sm" />
                      ))}
                      {earnedBadges.length === 0 && (
                        <span className="text-sm text-stone-400 italic py-2">{t('profile.achievementsEmpty', 'Пока нет достижений')}</span>
                      )}
                    </div>
                    <Link
                      to="/achievements"
                      className="mt-4 flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-stone-100 text-stone-700 text-sm font-medium hover:bg-stone-200 transition-colors"
                    >
                      {t('profile.viewAllAchievements', 'Посмотреть все')}
                      <ChevronRight size={16} />
                    </Link>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
      </div>
    </PageContainer>
  );
};
