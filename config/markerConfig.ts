// Category colors only — no emoji (Lucide icons on map)

export const CATEGORY_COLORS: Record<string, string> = {
  ecology: '#22c55e',
  children: '#f59e0b',
  animals: '#f97316',
  elderly: '#06b6d4',
  health: '#ef4444',
  urban: '#64748b',
  social: '#6366f1',
  education: '#3b82f6',
  culture: '#ec4899',
  sport: '#8b5cf6',
  it: '#0ea5e9',
  mentorship: '#14b8a6',
  default: '#64748b',
};

const CATEGORY_ALIASES: Record<string, string> = {
  экология: 'ecology',
  дети: 'children',
  животные: 'animals',
  медицина: 'health',
  здоровье: 'health',
  город: 'urban',
  городское: 'urban',
  социальное: 'social',
  пожилые: 'elderly',
  образование: 'education',
  культура: 'culture',
  искусство: 'culture',
  спорт: 'sport',
  наставничество: 'mentorship',
};

export function getCategoryColor(categories: string[]): string {
  for (const cat of categories) {
    const key = cat.toLowerCase().trim();
    const normalized = CATEGORY_ALIASES[key] ?? key;
    if (CATEGORY_COLORS[normalized]) return CATEGORY_COLORS[normalized];
  }
  return CATEGORY_COLORS['default'];
}

// Backward compat for popup/legend (no emoji)
export function getMarkerConfig(categories: string[]) {
  const color = getCategoryColor(categories);
  return { color, bg: color + '15', emoji: '' };
}
