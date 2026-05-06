import { getCategoryLabel } from './categoryLabels';

const TECHNICAL_REASON_LABELS: Record<string, string | null> = {
  'engine:e5_precomputed': 'Подобрано по смысловому совпадению с вашим профилем',
  'engine:e5_runtime': 'Подобрано по смысловому совпадению с вашим запросом',
  'engine:tfidf_fallback': 'Подобрано по совпадению ключевых слов',
  reranked_by_cross_encoder: 'Результат дополнительно уточнён моделью ранжирования',
  cf_legacy: 'Учитывается история похожих откликов',
  cf_lightfm: 'Учитываются похожие интересы и взаимодействия пользователей',
  cf_skipped: null,
};

const mapTechnicalReason = (reason: string): string | null | undefined => {
  if (reason in TECHNICAL_REASON_LABELS) return TECHNICAL_REASON_LABELS[reason];
  if (reason.startsWith('engine:') || reason.startsWith('cf_')) return null;
  return undefined;
};

const localizeCategoryReason = (reason: string): string => {
  const match = reason.match(/^(Совпадение по (?:направлениям|категории): )(.+)$/u);
  if (!match) return reason;

  const labels = match[2]
    .split(',')
    .map((part) => getCategoryLabel(part).toLocaleLowerCase('ru-RU'))
    .filter(Boolean);

  return `${match[1]}${labels.join(', ')}`;
};

export const getVisibleMlReasons = (reasons?: string[] | null): string[] => {
  const visible: string[] = [];
  for (const reason of reasons ?? []) {
    const technicalLabel = mapTechnicalReason(reason);
    const label = technicalLabel === undefined ? localizeCategoryReason(reason) : technicalLabel;
    if (label && !visible.includes(label)) visible.push(label);
  }
  return visible;
};
