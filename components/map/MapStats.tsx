import React from 'react';
import { motion } from 'framer-motion';
import { CATEGORY_COLORS } from '../../config/markerConfig';
import { getCategoryLabel } from '../../utils/categoryLabels';

interface MapStatsOpportunity {
  category?: string;
  spotsTotal?: number;
  spotsFilled?: number;
}

interface MapStatsProps {
  opportunities: MapStatsOpportunity[];
  radiusKm: number | null;
}

export function MapStats({ opportunities, radiusKm }: MapStatsProps) {
  const total = opportunities.length;
  if (total === 0) return null;

  const catCounts: Record<string, number> = {};
  for (const opp of opportunities) {
    const cat = opp.category?.toLowerCase() ?? '';
    if (cat) catCounts[cat] = (catCounts[cat] ?? 0) + 1;
  }
  const topCat = Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0];

  const totalSpots = opportunities.reduce(
    (sum, o) => sum + Math.max(0, (o.spotsTotal ?? 0) - (o.spotsFilled ?? 0)),
    0
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="absolute top-10 left-1/2 -translate-x-1/2 z-10 bg-white/95 backdrop-blur-sm rounded-2xl shadow-lg border border-gray-200 px-5 py-2.5 flex items-center gap-5 min-w-0 max-w-[95vw]"
    >
      <div className="text-center flex-shrink-0">
        <div className="text-lg font-bold text-gray-900 leading-none">
          {total}
        </div>
        <div className="text-xs text-gray-400 mt-0.5 whitespace-nowrap">
          {radiusKm != null ? `в ${radiusKm} км` : 'инициатив'}
        </div>
      </div>

      {topCat && (
        <>
          <div className="w-px h-8 bg-gray-200 flex-shrink-0" />
          <div className="text-center flex-shrink-0 min-w-0">
            <div
              className="text-sm font-semibold leading-none capitalize truncate"
              style={{
                color:
                  CATEGORY_COLORS[topCat[0]] ?? CATEGORY_COLORS['default'],
              }}
            >
              {getCategoryLabel(topCat[0])}
            </div>
            <div className="text-xs text-gray-400 mt-0.5 whitespace-nowrap">
              топ категория
            </div>
          </div>
        </>
      )}

      {totalSpots > 0 && (
        <>
          <div className="w-px h-8 bg-gray-200 flex-shrink-0" />
          <div className="text-center flex-shrink-0">
            <div className="text-lg font-bold text-green-600 leading-none">
              {totalSpots}
            </div>
            <div className="text-xs text-gray-400 mt-0.5 whitespace-nowrap">
              мест свободно
            </div>
          </div>
        </>
      )}
    </motion.div>
  );
}
