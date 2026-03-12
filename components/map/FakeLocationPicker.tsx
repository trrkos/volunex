import React from 'react';
import { motion } from 'framer-motion';
import { MapPin, Navigation, Shuffle } from 'lucide-react';

const DEMO_LOCATIONS = [
  { name: 'Красная площадь', lat: 55.7539, lng: 37.6208 },
  { name: 'Парк Горького', lat: 55.7297, lng: 37.6011 },
  { name: 'ВДНХ', lat: 55.8296, lng: 37.6407 },
  { name: 'Арбат', lat: 55.752, lng: 37.5956 },
  { name: 'Коломенское', lat: 55.669, lng: 37.6682 },
  { name: 'Воробьёвы горы', lat: 55.7096, lng: 37.5538 },
  { name: 'Измайловский парк', lat: 55.7896, lng: 37.7431 },
  { name: 'Сокольники', lat: 55.7954, lng: 37.675 },
];

export interface DemoLocation {
  lat: number;
  lng: number;
  name: string;
}

interface FakeLocationPickerProps {
  currentLocation: DemoLocation | null;
  onSelect: (loc: DemoLocation) => void;
  onUseReal: () => void;
}

export function FakeLocationPicker({
  currentLocation,
  onSelect,
  onUseReal,
}: FakeLocationPickerProps) {
  const random = () => {
    const loc =
      DEMO_LOCATIONS[Math.floor(Math.random() * DEMO_LOCATIONS.length)];
    onSelect(loc);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-white rounded-2xl shadow-xl border border-gray-200 px-4 py-3 w-80"
    >
      <div className="flex items-center gap-2 mb-2">
        <MapPin size={14} className="text-indigo-500" />
        <span className="text-xs font-semibold text-gray-700">
          Ваша начальная точка
        </span>
      </div>

      {currentLocation && (
        <div className="text-xs text-indigo-600 font-medium bg-indigo-50 rounded-lg px-2 py-1 mb-2 flex items-center gap-1.5">
          <Navigation size={11} />
          {currentLocation.name}
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5 mb-2">
        {DEMO_LOCATIONS.slice(0, 4).map((loc) => (
          <button
            key={loc.name}
            type="button"
            onClick={() => onSelect(loc)}
            className={`text-left text-xs px-2 py-1.5 rounded-lg transition-colors truncate ${
              currentLocation?.name === loc.name
                ? 'bg-indigo-100 text-indigo-700 font-medium'
                : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
            }`}
          >
            {loc.name}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={random}
          className="flex-1 flex items-center justify-center gap-1.5 text-xs py-1.5 rounded-lg bg-gray-50 text-gray-600 hover:bg-gray-100 transition-colors"
        >
          <Shuffle size={11} />
          Случайная
        </button>
        <button
          type="button"
          onClick={onUseReal}
          className="flex-1 flex items-center justify-center gap-1.5 text-xs py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
        >
          <Navigation size={11} />
          Реальная
        </button>
      </div>
    </motion.div>
  );
}
