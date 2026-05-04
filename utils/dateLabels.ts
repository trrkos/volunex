const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/;

function parsePublicDate(value: string): Date | null {
  const match = value.match(ISO_DATE_RE);
  if (!match) return null;

  const [, yearText, monthText, dayText] = match;
  const date = new Date(Number(yearText), Number(monthText) - 1, Number(dayText));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatPublicDate(value?: string | null): string {
  const dateText = (value ?? '').trim();
  if (!dateText) return dateText;
  const date = parsePublicDate(dateText);
  if (!date) return dateText;

  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatPublicShortDate(value?: string | null): string {
  const dateText = (value ?? '').trim();
  if (!dateText) return dateText;
  const date = parsePublicDate(dateText);
  if (!date) return dateText;

  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
  }).format(date);
}
