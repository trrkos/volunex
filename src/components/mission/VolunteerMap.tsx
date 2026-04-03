import React, { useRef, useEffect, useState, useCallback } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Navigation,
  CheckCircle2,
  Crown,
  Zap,
  Palette,
  ClipboardList,
  Handshake,
  User as UserIcon,
} from 'lucide-react';
import type {
  MissionVolunteer,
  MissionTask,
  MissionCrisis,
  DNAType,
} from '../../hooks/useMissionSocket';

const DNA_MAP_COLORS: Record<DNAType, string> = {
  LEADER: '#f59e0b',
  EXECUTOR: '#3b82f6',
  CREATOR: '#a855f7',
  ORGANIZER: '#6b7280',
  MEDIATOR: '#10b981',
};

const DNA_ICONS: Record<DNAType, React.ReactNode> = {
  LEADER: <Crown className="w-3 h-3" />,
  EXECUTOR: <Zap className="w-3 h-3" />,
  CREATOR: <Palette className="w-3 h-3" />,
  ORGANIZER: <ClipboardList className="w-3 h-3" />,
  MEDIATOR: <Handshake className="w-3 h-3" />,
};

const DNA_LABELS: Record<DNAType, string> = {
  LEADER: 'Лидер',
  EXECUTOR: 'Исполнитель',
  CREATOR: 'Креатор',
  ORGANIZER: 'Организатор',
  MEDIATOR: 'Медиатор',
};

const FIELD_STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  en_route: { label: 'В пути', color: 'text-amber-400', icon: <Navigation className="w-3 h-3" /> },
  on_site: { label: 'На месте', color: 'text-emerald-400', icon: <CheckCircle2 className="w-3 h-3" /> },
  available: { label: 'Свободен', color: 'text-blue-400', icon: <MapPin className="w-3 h-3" /> },
};

interface VolunteerMapProps {
  crisis: MissionCrisis;
  volunteers: MissionVolunteer[];
  tasks: MissionTask[];
}

function createColoredMarkerElement(color: string, size = 14): HTMLElement {
  const el = document.createElement('div');
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.borderRadius = '50%';
  el.style.backgroundColor = color;
  el.style.border = '2px solid rgba(255,255,255,0.8)';
  el.style.boxShadow = `0 0 8px ${color}80`;
  el.style.cursor = 'pointer';
  return el;
}

function createCrisisMarkerElement(): HTMLElement {
  const el = document.createElement('div');
  el.style.width = '20px';
  el.style.height = '20px';
  el.style.borderRadius = '50%';
  el.style.backgroundColor = '#ef4444';
  el.style.border = '3px solid rgba(255,255,255,0.9)';
  el.style.boxShadow = '0 0 16px rgba(239,68,68,0.6)';
  el.style.animation = 'pulse 2s infinite';
  return el;
}

export default function VolunteerMap({ crisis, volunteers, tasks }: VolunteerMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [selectedVolunteer, setSelectedVolunteer] = useState<string | null>(null);

  const crisisLat = crisis.lat ?? 55.7558;
  const crisisLng = crisis.lng ?? 37.6173;

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
      center: [crisisLng, crisisLat],
      zoom: 13,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    mapRef.current = map;

    const crisisMarker = createCrisisMarkerElement();
    new maplibregl.Marker({ element: crisisMarker })
      .setLngLat([crisisLng, crisisLat])
      .setPopup(
        new maplibregl.Popup({ offset: 15, className: 'mission-popup' }).setHTML(
          `<div class="text-xs font-semibold">${crisis.title}</div><div class="text-[10px] text-gray-400">Эпицентр кризиса</div>`,
        ),
      )
      .addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [crisisLat, crisisLng, crisis.title]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const m of markersRef.current) m.remove();
    markersRef.current = [];

    for (const vol of volunteers) {
      const loc = vol.location;
      if (!loc) continue;

      const dnaType = vol.dnaType ?? 'EXECUTOR';
      const color = DNA_MAP_COLORS[dnaType];
      const el = createColoredMarkerElement(color);

      const assignedTask = tasks.find((t) => t.assignedTo === vol.userId);
      const taskLabel = assignedTask ? assignedTask.title : 'Нет задачи';

      el.addEventListener('click', () => setSelectedVolunteer(vol.userId));

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([loc.lng, loc.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 12, className: 'mission-popup' }).setHTML(
            `<div class="text-xs font-semibold">${vol.user.name}</div>
             <div class="text-[10px] text-gray-400">${DNA_LABELS[dnaType]} · ${taskLabel}</div>`,
          ),
        )
        .addTo(map);

      markersRef.current.push(marker);
    }
  }, [volunteers, tasks]);

  const getAssignedTask = useCallback(
    (userId: string) => tasks.find((t) => t.assignedTo === userId),
    [tasks],
  );

  return (
    <div className="flex flex-col h-full">
      <div className="relative flex-1 min-h-[220px] rounded-lg overflow-hidden border border-slate-700/40">
        <div ref={mapContainer} className="absolute inset-0" />
        <style>{`
          .mission-popup .maplibregl-popup-content {
            background: #1e293b;
            color: #e2e8f0;
            border: 1px solid #334155;
            border-radius: 8px;
            padding: 8px 12px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
          }
          .mission-popup .maplibregl-popup-tip {
            border-top-color: #1e293b;
          }
          @keyframes pulse {
            0%, 100% { box-shadow: 0 0 8px rgba(239,68,68,0.4); }
            50% { box-shadow: 0 0 20px rgba(239,68,68,0.8); }
          }
        `}</style>
      </div>

      <div className="mt-3 space-y-1.5 max-h-[180px] overflow-y-auto scrollbar-thin">
        <AnimatePresence>
          {volunteers.map((vol) => {
            const dnaType = vol.dnaType ?? 'EXECUTOR';
            const assignedTask = getAssignedTask(vol.userId);
            const fieldStatus = vol.fieldStatus ?? 'available';
            const statusConf = FIELD_STATUS_CONFIG[fieldStatus];
            const isSelected = selectedVolunteer === vol.userId;

            return (
              <motion.div
                key={vol.userId}
                layout
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                onClick={() => setSelectedVolunteer(isSelected ? null : vol.userId)}
                className={`
                  flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer transition-colors
                  ${isSelected ? 'bg-slate-700/60 ring-1 ring-cyan-500/30' : 'bg-slate-800/40 hover:bg-slate-800/70'}
                `}
              >
                {vol.user.avatar ? (
                  <img src={vol.user.avatar} alt="" className="w-7 h-7 rounded-full ring-1 ring-slate-600" />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center">
                    <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-200 truncate">
                      {vol.user.name}
                    </span>
                    <span
                      className="inline-flex items-center gap-0.5 text-[10px] px-1 py-0.5 rounded"
                      style={{ color: DNA_MAP_COLORS[dnaType], backgroundColor: `${DNA_MAP_COLORS[dnaType]}15` }}
                    >
                      {DNA_ICONS[dnaType]}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 truncate">
                    {assignedTask ? assignedTask.title : 'Задача не назначена'}
                  </p>
                </div>

                <span className={`inline-flex items-center gap-1 text-[10px] ${statusConf.color}`}>
                  {statusConf.icon}
                  <span className="hidden sm:inline">{statusConf.label}</span>
                </span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
