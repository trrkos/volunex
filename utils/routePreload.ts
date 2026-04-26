import type { ComponentType } from 'react';

let mapPagePromise: Promise<{ default: ComponentType }> | null = null;

export const loadMapPage = () => {
  mapPagePromise ??= import('../components/MapPage').then((m) => ({
    default: m.MapPage as ComponentType,
  }));
  return mapPagePromise;
};

export const preloadMapPage = () => {
  void loadMapPage();
};
