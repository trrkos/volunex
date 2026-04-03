import React, { useMemo } from 'react';
import { Marker } from 'react-map-gl/maplibre';
import { motion } from 'framer-motion';

import { CATEGORY_COLORS } from '../../config/markerConfig';

/** Эмодзи по ключам CATEGORY_COLORS (кроме default) — для крупных кластеров */
const CATEGORY_EMOJI: Record<string, string> = {
  экология: '🌿',
  дети: '👶',
  медицина: '🏥',
  образование: '📚',
  спорт: '⚽',
  животные: '🐾',
  пожилые: '👴',
  искусство: '🎨',
  социальное: '🤝',
};

interface ClusterMarkerProps {
  longitude: number;
  latitude: number;
  count: number;
  dominantCategory: string;
  onClick: () => void;
  key?: React.Key;
}

function shadeHex(hex: string, amount: number): string {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!m) return hex;
  const r = Math.min(255, Math.max(0, parseInt(m[1], 16) + amount));
  const g = Math.min(255, Math.max(0, parseInt(m[2], 16) + amount));
  const b = Math.min(255, Math.max(0, parseInt(m[3], 16) + amount));
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

export function ClusterMarker({
  longitude,
  latitude,
  count,
  dominantCategory,
  onClick,
}: ClusterMarkerProps) {
  const size = count < 10 ? 36 : count < 50 ? 44 : 52;
  const fontSize = count < 10 ? 14 : count < 50 ? 13 : 11;

  const baseColor = useMemo(() => {
    const key = dominantCategory.toLowerCase().trim();
    return CATEGORY_COLORS[key] ?? CATEGORY_COLORS.default;
  }, [dominantCategory]);

  const gradient = useMemo(
    () =>
      `linear-gradient(135deg, ${baseColor}, ${shadeHex(baseColor, -28)})`,
    [baseColor]
  );

  const emoji =
    count >= 50
      ? CATEGORY_EMOJI[dominantCategory.toLowerCase().trim()] ?? '📍'
      : null;

  const shadowRgb = useMemo(() => {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(baseColor);
    if (!m) return '99, 102, 241';
    return `${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}`;
  }, [baseColor]);

  return (
    <Marker longitude={longitude} latitude={latitude} anchor="center">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
        onClick={onClick}
        onKeyDown={(e) => e.key === 'Enter' && onClick()}
        role="button"
        tabIndex={0}
        className="cursor-pointer flex flex-col items-center justify-center rounded-full font-bold text-white shadow-lg border-2 border-white leading-none"
        style={{
          width: size,
          height: size,
          fontSize,
          background: gradient,
          boxShadow: `0 4px 16px rgba(${shadowRgb}, 0.45)`,
        }}
      >
        {emoji ? (
          <>
            <span className="text-[1.1rem] leading-none" aria-hidden>
              {emoji}
            </span>
            <span className="text-[0.65rem] font-semibold opacity-95 mt-0.5">
              {count}
            </span>
          </>
        ) : (
          count
        )}
      </motion.div>
    </Marker>
  );
}
