import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CircleDot, X } from 'lucide-react';

interface RadiusFilterProps {
  radius: number | null;
  center: { lat: number; lng: number } | null;
  onChange: (radius: number | null) => void;
  onSetCenter: () => void;
}

const RADIUS_OPTIONS = [1, 3, 5, 10, 20];

export function RadiusFilter({
  radius,
  center,
  onChange,
  onSetCenter,
}: RadiusFilterProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all border ${
          radius !== null
            ? 'bg-indigo-600 text-white border-indigo-600'
            : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
        }`}
      >
        <CircleDot size={13} />
        {radius !== null ? `${radius} км` : 'Радиус'}
        {radius !== null && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onChange(null);
              }
            }}
            className="ml-1 hover:opacity-80 transition-opacity"
          >
            <X size={11} />
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            className="absolute top-full right-0 mt-1.5 bg-white rounded-xl shadow-xl border border-gray-200 p-3 z-50 w-52 min-w-[200px]"
          >
            {!center && (
              <div className="mb-2">
                <p className="text-xs text-gray-500 mb-1.5">
                  Сначала укажите центр поиска:
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onSetCenter();
                    setOpen(false);
                  }}
                  className="w-full text-xs font-medium text-indigo-600 bg-indigo-50 rounded-lg py-1.5 px-2 hover:bg-indigo-100 transition-colors text-left"
                >
                  Использовать моё местоположение
                </button>
              </div>
            )}

            {center && (
              <>
                <p className="text-xs text-gray-500 mb-2">
                  Показать инициативы в радиусе:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {RADIUS_OPTIONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        onChange(r);
                        setOpen(false);
                      }}
                      className={`min-w-[3.5rem] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-center ${
                        radius === r
                          ? 'bg-indigo-600 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {r} км
                    </button>
                  ))}
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
