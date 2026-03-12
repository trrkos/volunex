import React, { useState } from 'react';
import { useMap } from 'react-map-gl/maplibre';
import { motion } from 'framer-motion';
import { Plus, Minus, Locate, Layers, Maximize2 } from 'lucide-react';
import { MAP_STYLES, type MapStyleKey } from '../../config/mapStyle';

interface MapControlsProps {
  currentStyle: MapStyleKey;
  onStyleChange: (style: MapStyleKey) => void;
  onFitAll?: () => void;
  onLocationFound?: (lng: number, lat: number) => void;
  onLocateClick?: () => void;
}

function ControlButton({
  onClick,
  title,
  children,
  className = '',
}: {
  onClick: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.9 }}
      onClick={onClick}
      title={title}
      className={`w-9 h-9 flex items-center justify-center text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors ${className}`}
    >
      {children}
    </motion.button>
  );
}

export function MapControls({
  currentStyle,
  onStyleChange,
  onFitAll,
  onLocationFound,
  onLocateClick,
}: MapControlsProps) {
  const { current: map } = useMap();
  const [showStylePicker, setShowStylePicker] = useState(false);

  const zoomIn = () => map?.zoomIn({ duration: 300 });
  const zoomOut = () => map?.zoomOut({ duration: 300 });
  const locateUser = () => {
    if (onLocateClick) {
      onLocateClick();
      return;
    }
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        const lng = pos.coords.longitude;
        const lat = pos.coords.latitude;
        map?.flyTo({
          center: [lng, lat],
          zoom: 13,
          duration: 1500,
        });
        onLocationFound?.(lng, lat);
      },
      () => {},
      { enableHighAccuracy: true }
    );
  };

  const styleLabels: Record<MapStyleKey, string> = {
    voyager: 'Стандартная',
    dark: 'Тёмная',
    light: 'Светлая',
  };

  return (
    <div className="absolute right-4 top-4 flex flex-col gap-2 z-10">
      <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
        <ControlButton onClick={zoomIn} title="Приблизить">
          <Plus size={15} />
        </ControlButton>
        <div className="h-px bg-gray-100" />
        <ControlButton onClick={zoomOut} title="Отдалить">
          <Minus size={15} />
        </ControlButton>
      </div>

      <ControlButton
        onClick={locateUser}
        title="Моё местоположение"
        className="bg-white rounded-xl shadow-md border border-gray-200 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50"
      >
        <Locate size={15} />
      </ControlButton>

      {onFitAll && (
        <ControlButton
          onClick={onFitAll}
          title="Показать все инициативы"
          className="bg-white rounded-xl shadow-md border border-gray-200 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50"
        >
          <Maximize2 size={15} />
        </ControlButton>
      )}

      <div className="relative">
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => setShowStylePicker((v) => !v)}
          className={`w-9 h-9 bg-white rounded-xl shadow-md border flex items-center justify-center transition-colors ${
            showStylePicker
              ? 'border-indigo-300 text-indigo-600 bg-indigo-50'
              : 'border-gray-200 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50'
          }`}
        >
          <Layers size={15} />
        </motion.button>

        {showStylePicker && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, x: 4 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            className="absolute right-11 top-0 bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden w-36 z-20"
          >
            {(Object.keys(MAP_STYLES) as MapStyleKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  onStyleChange(key);
                  setShowStylePicker(false);
                }}
                className={`w-full text-left px-3 py-2.5 text-sm transition-colors ${
                  currentStyle === key
                    ? 'bg-indigo-50 text-indigo-700 font-medium'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                {styleLabels[key]}
              </button>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  );
}
