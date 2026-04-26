import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Map, { Marker, Source, Layer, type MapRef } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, MapPin, Users, Zap, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { useCrisisSocket, type Crisis, type CrisisSeverity, type CrisisVolunteer } from '../../hooks/useCrisisSocket';
import { useAppStore } from '../../../store';
import { MAP_STYLES, DEFAULT_MAP_STYLE } from '../../../config/mapStyle';
import { getAuthHeaders } from '../../../api';

// ─── Severity label map ───────────────────────────────────────────────────────

const SEVERITY_EMOJI: Record<CrisisSeverity, string> = {
  CRITICAL: '🚨',
  HIGH: '🔴',
  MEDIUM: '🟠',
  LOW: '🟡',
};

const SEVERITY_COLORS: Record<CrisisSeverity, string> = {
  CRITICAL: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30',
  HIGH: 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/30',
  MEDIUM: 'text-yellow-600 dark:text-yellow-500 bg-yellow-50 dark:bg-yellow-900/30',
  LOW: 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30',
};

// ─── Mock fallback ────────────────────────────────────────────────────────────

const MOCK_CRISIS: Crisis = {
  id: 'c1',
  title: 'Наводнение в Южном районе',
  description:
    'Сильные осадки привели к затоплению жилых кварталов. Необходима эвакуация пожилых жителей, доставка гуманитарной помощи и расчистка путей эвакуации. Обстановка остаётся нестабильной.',
  severity: 'CRITICAL',
  organization: 'МЧС Добровольцы',
  organizationId: 'org_mchg',
  location: 'Южный район, ул. Речная, 12',
  geo: { lat: 55.6973, lng: 37.5817 },
  volunteersNeeded: 15,
  volunteersResponding: 8,
  skills: ['Физический труд', 'Медицина', 'Логистика', 'Водители'],
  volunteers: [
    { id: 'v1', name: 'Алексей Н.', avatar: 'https://ui-avatars.com/api/?name=A+N&background=10b981&color=fff', status: 'ACCEPTED' },
    { id: 'v2', name: 'Мария К.', avatar: 'https://ui-avatars.com/api/?name=M+K&background=10b981&color=fff', status: 'ACCEPTED' },
    { id: 'v3', name: 'Иван П.', avatar: 'https://ui-avatars.com/api/?name=I+P&background=10b981&color=fff', status: 'ACCEPTED' },
    { id: 'v4', name: 'Дмитрий В.', avatar: 'https://ui-avatars.com/api/?name=D+V&background=6366f1&color=fff', status: 'PENDING' },
  ],
  createdAt: new Date(Date.now() - 23 * 60 * 1000).toISOString(),
  updatedAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
  status: 'ACTIVE',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function playBeep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    // AudioContext not supported or blocked
  }
}

type UserResponseStatus = 'none' | 'accepted' | 'declined';

// ─── Pulsing map marker ───────────────────────────────────────────────────────

const PulsingPin: React.FC<{ color: string }> = ({ color }) => (
  <div className="relative w-5 h-5 flex items-center justify-center">
    <span
      className="absolute inset-0 rounded-full animate-ping opacity-60"
      style={{ backgroundColor: color }}
    />
    <span
      className="relative w-3.5 h-3.5 rounded-full border-2 border-white shadow-md"
      style={{ backgroundColor: color }}
    />
  </div>
);

// ─── Volunteer avatar ─────────────────────────────────────────────────────────

const VolunteerAvatar: React.FC<{ volunteer: CrisisVolunteer }> = ({ volunteer }) => {
  const statusColors: Record<string, string> = {
    ACCEPTED: 'ring-emerald-400',
    DECLINED: 'ring-red-400',
    PENDING: 'ring-stone-300 dark:ring-gray-600',
  };
  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`relative ring-2 ${statusColors[volunteer.status]} rounded-full`}>
        <img
          src={volunteer.avatar}
          alt={volunteer.name}
          className="w-9 h-9 rounded-full object-cover"
        />
        {volunteer.status === 'ACCEPTED' && (
          <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-white dark:border-gray-900" />
        )}
      </div>
      <span className="text-[10px] text-stone-500 dark:text-gray-400 text-center leading-tight max-w-[44px] truncate">
        {volunteer.name}
      </span>
    </div>
  );
};

// ─── Live event item ──────────────────────────────────────────────────────────

const LiveEventItem: React.FC<{ text: string; type: string }> = ({ text, type }) => {
  const icons: Record<string, React.ReactNode> = {
    volunteer_joined: <Users size={13} className="text-emerald-500 shrink-0" />,
    severity_updated: <AlertTriangle size={13} className="text-orange-500 shrink-0" />,
    mission_activated: <Zap size={13} className="text-purple-500 shrink-0" />,
    resolved: <CheckCircle2 size={13} className="text-blue-500 shrink-0" />,
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="flex items-center gap-2 py-2 px-3 rounded-xl bg-stone-50 dark:bg-gray-800/60 text-sm text-stone-700 dark:text-gray-300"
    >
      {icons[type] ?? <Zap size={13} className="text-stone-400 shrink-0" />}
      <span>{text}</span>
    </motion.div>
  );
};

// ─── CrisisDetailPage ─────────────────────────────────────────────────────────

export default function CrisisDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAppStore();
  const mapRef = useRef<MapRef>(null);

  const { activeCrises, liveEvents } = useCrisisSocket(id);

  const [crisis, setCrisis] = useState<Crisis | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [responseStatus, setResponseStatus] = useState<UserResponseStatus>('none');
  const [mapLoaded, setMapLoaded] = useState(false);

  // Resolve crisis from socket state or fetch from API
  useEffect(() => {
    const fromSocket = activeCrises.find((c) => c.id === id);
    if (fromSocket) {
      setCrisis(fromSocket);
      return;
    }

    // Fallback: fetch from API
    const fetchCrisis = async () => {
      try {
        const base = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/api\/?$/, '');
        const url = base ? `${base}/api/crisis/${id}` : null;
        if (!url) {
          setCrisis({ ...MOCK_CRISIS, id: id ?? 'c1' });
          return;
        }
        const res = await fetch(url, {
          headers: currentUser ? getAuthHeaders() : {},
          credentials: 'include',
        });
        if (res.ok) {
          setCrisis(await res.json());
        } else {
          setCrisis({ ...MOCK_CRISIS, id: id ?? 'c1' });
        }
      } catch {
        setCrisis({ ...MOCK_CRISIS, id: id ?? 'c1' });
      }
    };

    fetchCrisis();
  }, [id, activeCrises, currentUser]);

  // User location
  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
    );
  }, []);

  // Beep on new live event
  const prevEventCountRef = useRef(0);
  useEffect(() => {
    if (liveEvents.length > prevEventCountRef.current) {
      playBeep();
    }
    prevEventCountRef.current = liveEvents.length;
  }, [liveEvents.length]);

  const handleAccept = useCallback(() => setResponseStatus('accepted'), []);
  const handleDecline = useCallback(() => setResponseStatus('declined'), []);

  if (!crisis) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-gray-950 pt-28 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-stone-200 dark:border-gray-700 border-t-stone-900 dark:border-t-gray-200 rounded-full animate-spin" />
      </div>
    );
  }

  const isAccepted = responseStatus === 'accepted';
  const isDeclined = responseStatus === 'declined';
  const isCritical = crisis.severity === 'CRITICAL';
  const acceptedVolunteers = crisis.volunteers.filter((v) => v.status === 'ACCEPTED');

  // Radius circle GeoJSON (3 km)
  const radiusKm = 3;
  const radiusCircle = {
    type: 'Feature' as const,
    geometry: {
      type: 'Point' as const,
      coordinates: [crisis.geo.lng, crisis.geo.lat],
    },
    properties: { radius: radiusKm * 1000 },
  };

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-gray-950 pb-16">
      {/* Back nav */}
      <div className="fixed top-20 left-4 z-40">
        <button
          type="button"
          onClick={() => navigate('/crisis')}
          className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-gray-800 rounded-full shadow-md border border-stone-200 dark:border-gray-700 text-sm font-medium text-stone-700 dark:text-gray-200 hover:shadow-lg transition-all"
        >
          <ArrowLeft size={16} />
          All Crises
        </button>
      </div>

      {/* Map section */}
      <div className="h-72 sm:h-96 relative">
        <Map
          ref={mapRef}
          initialViewState={{
            longitude: crisis.geo.lng,
            latitude: crisis.geo.lat,
            zoom: 13,
          }}
          style={{ width: '100%', height: '100%' }}
          mapStyle={MAP_STYLES[DEFAULT_MAP_STYLE]}
          onLoad={() => setMapLoaded(true)}
        >
          {mapLoaded && (
            <>
              {/* Radius circle */}
              <Source
                id="crisis-radius"
                type="geojson"
                data={radiusCircle}
              >
                <Layer
                  id="crisis-radius-fill"
                  type="circle"
                  paint={{
                    'circle-radius': {
                      stops: [
                        [0, 0],
                        [20, radiusKm * 1000 * (Math.PI / 180) * Math.cos((crisis.geo.lat * Math.PI) / 180) * 6378137 * 2],
                      ],
                      base: 2,
                    } as unknown as number,
                    'circle-color': 'rgba(239,68,68,0.1)',
                    'circle-stroke-color': 'rgba(239,68,68,0.5)',
                    'circle-stroke-width': 2,
                    'circle-pitch-alignment': 'map',
                  }}
                />
              </Source>

              {/* Crisis pin (red, pulsing) */}
              <Marker longitude={crisis.geo.lng} latitude={crisis.geo.lat} anchor="center">
                <div className="relative cursor-pointer" title={crisis.title}>
                  <span className="absolute inset-0 -m-2 rounded-full bg-red-500 opacity-20 animate-ping" />
                  <div className="w-8 h-8 rounded-full bg-red-600 border-3 border-white shadow-lg flex items-center justify-center text-white text-sm">
                    🚨
                  </div>
                </div>
              </Marker>

              {/* Accepted volunteer pins (green) */}
              {acceptedVolunteers.map((v, i) => {
                // Place volunteers in a small orbit around the crisis point
                const angle = (i / Math.max(acceptedVolunteers.length, 1)) * 2 * Math.PI;
                const offsetLat = 0.002 * Math.sin(angle);
                const offsetLng = 0.002 * Math.cos(angle);
                return (
                  <Marker
                    key={v.id}
                    longitude={crisis.geo.lng + offsetLng}
                    latitude={crisis.geo.lat + offsetLat}
                    anchor="center"
                  >
                    <div title={v.name}>
                      <img
                        src={v.avatar}
                        alt={v.name}
                        className="w-7 h-7 rounded-full border-2 border-emerald-400 shadow"
                      />
                    </div>
                  </Marker>
                );
              })}

              {/* User location pin (blue) */}
              {userLocation && (
                <Marker longitude={userLocation.lng} latitude={userLocation.lat} anchor="center">
                  <PulsingPin color="#3b82f6" />
                </Marker>
              )}
            </>
          )}
        </Map>

        {/* Map overlay gradient */}
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-stone-50 dark:from-gray-950 to-transparent pointer-events-none" />
      </div>

      {/* Content */}
      <div className="max-w-2xl mx-auto px-4 sm:px-6 -mt-4 space-y-6">
        {/* Crisis info card */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-stone-100 dark:border-gray-800 p-6 shadow-sm space-y-4">
          {/* Severity + title */}
          <div className="flex items-start gap-3">
            <span
              className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${SEVERITY_COLORS[crisis.severity]}`}
            >
              {SEVERITY_EMOJI[crisis.severity]} {crisis.severity}
            </span>
            {isCritical && (
              <motion.span
                animate={{ opacity: [1, 0.4, 1] }}
                transition={{ repeat: Infinity, duration: 1.2 }}
                className="text-xs font-bold text-red-600 dark:text-red-400 mt-1"
              >
                URGENT
              </motion.span>
            )}
          </div>

          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-gray-100 leading-tight">
            {crisis.title}
          </h1>

          <p className="text-stone-600 dark:text-gray-300 text-sm leading-relaxed">
            {crisis.description}
          </p>

          <div className="flex items-center gap-2 text-sm text-stone-500 dark:text-gray-400">
            <MapPin size={14} className="shrink-0" />
            <span>{crisis.location}</span>
          </div>

          <div className="flex items-center gap-2 text-sm font-medium text-stone-700 dark:text-gray-300">
            <span className="w-6 h-6 rounded-full bg-stone-100 dark:bg-gray-800 flex items-center justify-center text-xs">
              🏢
            </span>
            {crisis.organization}
          </div>

          {/* Needed skills */}
          {crisis.skills.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-stone-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                Needed Skills
              </p>
              <div className="flex flex-wrap gap-2">
                {crisis.skills.map((skill) => (
                  <span
                    key={skill}
                    className="px-2.5 py-1 rounded-full bg-stone-100 dark:bg-gray-800 text-xs font-medium text-stone-700 dark:text-gray-300"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Volunteer roster */}
          {crisis.volunteers.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-stone-500 dark:text-gray-400 uppercase tracking-wide mb-3">
                Volunteers ({crisis.volunteersResponding}/{crisis.volunteersNeeded})
              </p>
              <div className="flex flex-wrap gap-3">
                {crisis.volunteers.map((v) => (
                  <VolunteerAvatar key={v.id} volunteer={v} />
                ))}
              </div>
            </div>
          )}

          {/* Response status panel */}
          <div className="pt-4 border-t border-stone-100 dark:border-gray-800">
            <AnimatePresence mode="wait">
              {responseStatus === 'none' && (
                <motion.div
                  key="none"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="space-y-3"
                >
                  <p className="text-sm font-semibold text-stone-800 dark:text-gray-200">
                    Will you help?
                  </p>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={handleAccept}
                      className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-semibold text-sm transition-all shadow-sm"
                    >
                      <CheckCircle2 size={16} />
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={handleDecline}
                      className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-stone-100 dark:bg-gray-800 hover:bg-stone-200 dark:hover:bg-gray-700 active:scale-95 text-stone-600 dark:text-gray-300 font-semibold text-sm transition-all"
                    >
                      <XCircle size={16} />
                      Decline
                    </button>
                  </div>
                </motion.div>
              )}

              {isAccepted && (
                <motion.div
                  key="accepted"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center justify-between"
                >
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                    <CheckCircle2 size={20} />
                    You&apos;re responding 💚
                  </div>
                  <button
                    type="button"
                    onClick={handleDecline}
                    className="text-xs text-stone-400 hover:text-red-500 underline transition-colors"
                  >
                    I can&apos;t make it
                  </button>
                </motion.div>
              )}

              {isDeclined && (
                <motion.div
                  key="declined"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center justify-between"
                >
                  <span className="text-stone-500 dark:text-gray-400 text-sm">You declined</span>
                  <button
                    type="button"
                    onClick={handleAccept}
                    className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline transition-colors font-medium"
                  >
                    Changed your mind?
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Live feed */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-stone-100 dark:border-gray-800 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <h2 className="text-sm font-semibold text-stone-800 dark:text-gray-200">Live Feed</h2>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            <AnimatePresence initial={false}>
              {liveEvents.length > 0 ? (
                liveEvents.map((evt) => (
                  <LiveEventItem key={evt.id} text={evt.text} type={evt.type} />
                ))
              ) : (
                <p className="text-sm text-stone-400 dark:text-gray-500 text-center py-6">
                  Waiting for updates…
                </p>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Mission Control CTA */}
        {crisis.missionId && isAccepted && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700 rounded-2xl p-5 flex items-center justify-between gap-4"
          >
            <div>
              <p className="font-semibold text-purple-800 dark:text-purple-300 text-sm">
                Mission Control is active
              </p>
              <p className="text-xs text-purple-600 dark:text-purple-400 mt-0.5">
                Coordinate with your response team
              </p>
            </div>
            <Link
              to={`/crisis/${crisis.id}/mission`}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 active:scale-95 text-white text-sm font-semibold transition-all shadow-sm whitespace-nowrap"
            >
              Open Mission Control →
            </Link>
          </motion.div>
        )}
      </div>
    </div>
  );
}
