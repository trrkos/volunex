import React from 'react';
import { Marker } from 'react-map-gl/maplibre';
import { motion } from 'framer-motion';

interface UserLocationMarkerProps {
  longitude: number;
  latitude: number;
  name?: string;
}

export function UserLocationMarker({
  longitude,
  latitude,
  name,
}: UserLocationMarkerProps) {
  return (
    <Marker longitude={longitude} latitude={latitude} anchor="center">
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="relative flex items-center justify-center"
      >
        <motion.div
          className="absolute w-12 h-12 rounded-full bg-indigo-500"
          animate={{ scale: [1, 1.8], opacity: [0.3, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
        <div className="w-5 h-5 rounded-full bg-indigo-600 border-2 border-white shadow-lg flex items-center justify-center z-10">
          <div className="w-2 h-2 rounded-full bg-white" />
        </div>
        {name && (
          <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap shadow-md">
            {name}
          </div>
        )}
      </motion.div>
    </Marker>
  );
}
