import React, { useState } from 'react';
import { Marker } from 'react-map-gl/maplibre';
import { motion, AnimatePresence } from 'framer-motion';
import { getCategoryColor } from '../../config/markerConfig';
import { getCategoryLabel } from '../../utils/categoryLabels';

export interface OpportunityMarkerData {
  id: string;
  title: string;
  latitude: number;
  longitude: number;
  categories: string[];
}

interface OpportunityMarkerProps {
  opportunity: OpportunityMarkerData;
  isSelected: boolean;
  onClick: (id: string) => void;
  key?: React.Key;
}

export function OpportunityMarker({
  opportunity,
  isSelected,
  onClick,
}: OpportunityMarkerProps) {
  const [hover, setHover] = useState(false);
  const color = getCategoryColor(opportunity.categories);
  const size = isSelected ? 40 : 32;
  const rawCategory = opportunity.categories[0] ?? '';
  const categoryLabel = rawCategory ? getCategoryLabel(rawCategory) : '';

  return (
    <Marker
      longitude={opportunity.longitude}
      latitude={opportunity.latitude}
      anchor="bottom"
      onClick={(e) => {
        e.originalEvent.stopPropagation();
        onClick(opportunity.id);
      }}
    >
      <div
        className="relative"
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        <AnimatePresence>
          {hover && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.15 }}
              className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 pointer-events-none z-20"
            >
              <div className="bg-gray-900 text-white text-xs font-medium px-2.5 py-1.5 rounded-lg shadow-lg border border-gray-700/50 max-w-[180px] truncate">
                <span className="block truncate">{opportunity.title}</span>
                {categoryLabel && (
                  <span
                    className="block truncate mt-0.5 opacity-80 capitalize"
                    style={{ color: color }}
                  >
                    {categoryLabel}
                  </span>
                )}
              </div>
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-gray-900" />
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.15, y: -2 }}
          transition={{ type: 'spring', stiffness: 400, damping: 20 }}
          className="cursor-pointer relative"
          style={{ width: size, height: size }}
        >
          <svg
          viewBox="0 0 32 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{
            width: '100%',
            height: '100%',
            filter: isSelected
              ? `drop-shadow(0 4px 12px ${color}99)`
              : `drop-shadow(0 2px 6px ${color}66)`,
          }}
        >
          <path
            d="M16 2C9.373 2 4 7.373 4 14c0 8.5 12 24 12 24S28 22.5 28 14c0-6.627-5.373-12-12-12z"
            fill={isSelected ? color : color + 'ee'}
            stroke="white"
            strokeWidth="2"
          />
          <circle cx="16" cy="14" r="5" fill="white" opacity={0.9} />
          <circle cx="16" cy="14" r="3" fill={color} />
        </svg>

        {isSelected && (
          <motion.div
            className="absolute pointer-events-none rounded-full"
            style={{
              background: `radial-gradient(circle, ${color}30, transparent 70%)`,
              top: '-50%',
              left: '-50%',
              width: '200%',
              height: '200%',
            }}
            animate={{ scale: [1, 1.3], opacity: [0.5, 0] }}
            transition={{ duration: 1.2, repeat: Infinity }}
          />
        )}
      </motion.div>
      </div>
    </Marker>
  );
}
