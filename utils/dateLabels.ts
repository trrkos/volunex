const ISO_DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function formatPublicDate(value?: string | null): string {
  const dateText = (value ?? '').trim();
  if (!dateText || !ISO_DATE_ONLY_RE.test(dateText)) return dateText;

  const [year, month, day] = dateText.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return dateText;

  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatPublicShortDate(value?: string | null): string {
  const dateText = (value ?? '').trim();
  if (!dateText || !ISO_DATE_ONLY_RE.test(dateText)) return dateText;

  const [year, month, day] = dateText.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return dateText;

  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
  }).format(date);
}
