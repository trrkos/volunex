import React from 'react';
import { Marker } from 'react-map-gl/maplibre';
import { motion } from 'framer-motion';

interface ClusterMarkerProps {
  longitude: number;
  latitude: number;
  count: number;
  onClick: () => void;
  key?: React.Key;
}

export function ClusterMarker({
  longitude,
  latitude,
  count,
  onClick,
}: ClusterMarkerProps) {
  const size = count < 10 ? 36 : count < 50 ? 44 : 52;
  const fontSize = count < 10 ? 14 : count < 50 ? 13 : 12;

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
        className="cursor-pointer flex items-center justify-center rounded-full font-bold text-white shadow-lg border-2 border-white"
        style={{
          width: size,
          height: size,
          fontSize,
          background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
          boxShadow: '0 4px 16px rgba(99, 102, 241, 0.5)',
        }}
      >
        {count}
      </motion.div>
    </Marker>
  );
}
