// Category colors only — no emoji (Lucide icons on map)

export const CATEGORY_COLORS: Record<string, string> = {
  экология: '#22c55e',
  дети: '#f59e0b',
  медицина: '#ef4444',
  образование: '#3b82f6',
  спорт: '#8b5cf6',
  животные: '#f97316',
  пожилые: '#06b6d4',
  искусство: '#ec4899',
  социальное: '#6366f1',
  default: '#64748b',
};

export function getCategoryColor(categories: string[]): string {
  for (const cat of categories) {
    const key = cat.toLowerCase().trim();
    if (CATEGORY_COLORS[key]) return CATEGORY_COLORS[key];
  }
  return CATEGORY_COLORS['default'];
}

// Backward compat for popup/legend (no emoji)
export function getMarkerConfig(categories: string[]) {
  const color = getCategoryColor(categories);
  return { color, bg: color + '15', emoji: '' };
}
