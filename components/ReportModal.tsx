import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, TextAreaField, toast } from './ui';
import { useAppStore } from '../store';
import { ModerationTargetType } from '../types';
import { DEFAULT_MODERATION_SETTINGS } from '../constants';
import { getApiErrorMessage } from '../utils/apiError';

type Props = {
  targetType: ModerationTargetType.USER | ModerationTargetType.OPPORTUNITY;
  targetId: string;
  targetLabel: string;
  onClose: () => void;
};

export const ReportModal: React.FC<Props> = ({ targetType, targetId, targetLabel, onClose }) => {
  const { t } = useTranslation();
  const { currentUser, addModerationReport, platformSettings } = useAppStore();
  const reasons = platformSettings?.moderationSettings?.reportReasons ?? DEFAULT_MODERATION_SETTINGS.reportReasons;
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      toast.error(t('reportModal.reasonRequired'));
      return;
    }
    if (!currentUser) return;
    const res = await addModerationReport({
      targetType,
      targetId,
      targetLabel,
      reason: reason.trim(),
      details: details.trim() || undefined,
    });
    if ('error' in res) {
      toast.error(getApiErrorMessage(t, res.error));
      return;
    }
    toast.success(t('reportModal.submitted'));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-md bg-white rounded-[2rem] border border-stone-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-stone-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
              <Flag size={18} className="text-amber-600" />
            </div>
            <div>
              <h2 className="text-lg font-serif text-stone-900">{t('reportModal.title')}</h2>
              <p className="text-sm text-stone-500 truncate max-w-[200px]">{targetLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-stone-600 hover:bg-stone-100 transition-colors"
            aria-label={t('common.close')}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-2">
              {t('reportModal.reasonLabel')}
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl border border-stone-200 bg-stone-50 text-stone-900 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition-all"
              required
            >
              <option value="">{t('reportModal.selectReason')}</option>
              {reasons.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <TextAreaField
            label={t('reportModal.detailsLabel')}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={t('reportModal.detailsPlaceholder')}
            rows={3}
          />

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose} className="flex-1">
              {t('common.cancel')}
            </Button>
            <Button type="submit" className="flex-1">
              {t('reportModal.submit')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
