import React from 'react';
import { Popup } from 'react-map-gl/maplibre';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapPin, Calendar, Users, ArrowRight, X } from 'lucide-react';
import { getCategoryColor } from '../../config/markerConfig';
import { getCategoryLabel } from '../../utils/categoryLabels';

export interface OpportunityPopupData {
  id: string;
  title: string;
  description?: string;
  city?: string;
  categories: string[];
  latitude: number;
  longitude: number;
  startDate?: string;
  capacity?: number;
}

interface OpportunityPopupProps {
  opportunity: OpportunityPopupData;
  onClose: () => void;
  key?: React.Key;
}

export function OpportunityPopup({
  opportunity,
  onClose,
}: OpportunityPopupProps) {
  const navigate = useNavigate();
  const color = getCategoryColor(opportunity.categories ?? []);

  return (
    <Popup
      longitude={opportunity.longitude}
      latitude={opportunity.latitude}
      anchor="bottom"
      offset={24}
      closeButton={false}
      closeOnClick={false}
      className="maplibre-popup"
      maxWidth="300px"
    >
      <motion.div
        initial={{ opacity: 0, y: 6, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="bg-white rounded-2xl shadow-2xl overflow-hidden w-72 border border-gray-100"
      >
        <div className="h-1 w-full" style={{ backgroundColor: color }} />

        <div className="p-4">
          <div className="flex items-start justify-between mb-2">
            <div className="flex flex-wrap gap-1">
              {(opportunity.categories ?? []).slice(0, 2).map((cat) => (
                <span
                  key={cat}
                  className="text-xs font-medium px-2 py-0.5 rounded-full capitalize"
                  style={{
                    backgroundColor: color + '15',
                    color,
                  }}
                >
                  {getCategoryLabel(cat)}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-gray-300 hover:text-gray-500 transition-colors ml-2 flex-shrink-0"
              aria-label="Закрыть"
            >
              <X size={15} />
            </button>
          </div>

          <h3 className="text-sm font-semibold text-gray-900 leading-snug mb-2 line-clamp-2">
            {opportunity.title}
          </h3>

          {opportunity.description && (
            <p className="text-xs text-gray-500 line-clamp-2 mb-3">
              {opportunity.description}
            </p>
          )}

          <div className="flex items-center gap-3 text-xs text-gray-400 mb-3 flex-wrap">
            {opportunity.city && (
              <span className="flex items-center gap-1">
                <MapPin size={11} />
                {opportunity.city}
              </span>
            )}
            {opportunity.startDate && (
              <span className="flex items-center gap-1">
                <Calendar size={11} />
                {new Date(opportunity.startDate).toLocaleDateString('ru', {
                  day: 'numeric',
                  month: 'short',
                })}
              </span>
            )}
            {opportunity.capacity != null && (
              <span className="flex items-center gap-1">
                <Users size={11} />
                {opportunity.capacity}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate(`/opportunities/${opportunity.id}`)}
            className="w-full flex items-center justify-center gap-1.5 text-sm font-medium text-white rounded-xl py-2.5 transition-all duration-200 hover:opacity-90 active:scale-[0.98]"
            style={{
              background: `linear-gradient(135deg, ${color}, ${color}cc)`,
            }}
          >
            Подробнее
            <ArrowRight size={14} />
          </button>
        </div>
      </motion.div>
    </Popup>
  );
}
