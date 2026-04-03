import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { getAuthToken } from '../../../api/client';

// ─── Types (mirrored from useCrisisSocket to avoid circular deps) ─────────────

interface CrisisAlertData {
  id: string;
  title: string;
  location: string;
  distanceKm?: number;
}

// ─── Audio helper ─────────────────────────────────────────────────────────────

function playAlertBeep() {
  try {
    const ctx = new AudioContext();
    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      gain.gain.setValueAtTime(0.25, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration);
    };
    // Three short ascending beeps
    playTone(660, 0, 0.15);
    playTone(880, 0.2, 0.15);
    playTone(1100, 0.4, 0.3);
  } catch {
    // AudioContext blocked or unsupported
  }
}

// ─── Auto-dismiss countdown ───────────────────────────────────────────────────

const DISMISS_AFTER = 30;

// ─── Inner alert overlay ──────────────────────────────────────────────────────

interface AlertOverlayProps {
  crisis: CrisisAlertData;
  onRespond: () => void;
  onDismiss: () => void;
}

const AlertOverlay: React.FC<AlertOverlayProps> = ({ crisis, onRespond, onDismiss }) => {
  const [remaining, setRemaining] = useState(DISMISS_AFTER);

  useEffect(() => {
    playAlertBeep();
    const interval = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          clearInterval(interval);
          onDismiss();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [onDismiss]);

  const distanceLabel =
    crisis.distanceKm !== undefined
      ? crisis.distanceKm < 1
        ? `${Math.round(crisis.distanceKm * 1000)} m away`
        : `${crisis.distanceKm.toFixed(1)} km away`
      : 'Nearby';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
    >
      {/* Dark backdrop */}
      <div
        className="absolute inset-0 bg-gray-950/80 backdrop-blur-sm"
        onClick={onDismiss}
        aria-hidden
      />

      {/* Alert card */}
      <motion.div
        initial={{ scale: 0.88, y: 24, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.92, y: 12, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
        className="relative z-10 w-full max-w-md bg-gray-950 border-2 border-red-600 rounded-3xl p-6 shadow-2xl"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="crisis-alert-title"
      >
        {/* Dismiss button */}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X size={18} />
        </button>

        {/* Flashing header */}
        <motion.div
          animate={{ opacity: [1, 0.4, 1] }}
          transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }}
          className="flex items-center gap-2 mb-4"
          id="crisis-alert-title"
        >
          <AlertTriangle size={22} className="text-red-500 shrink-0" />
          <span className="text-red-400 font-black text-lg tracking-wide uppercase">
            🚨 Crisis Alert
          </span>
        </motion.div>

        {/* Crisis info */}
        <h2 className="text-white font-bold text-xl leading-snug mb-1">{crisis.title}</h2>
        <p className="text-gray-400 text-sm mb-6">{crisis.location} · {distanceLabel}</p>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onRespond}
            className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-sm transition-all shadow-lg"
          >
            Respond Now
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="flex-1 py-3 rounded-xl border border-white/20 text-gray-300 hover:bg-white/5 active:scale-95 font-semibold text-sm transition-all"
          >
            Not available
          </button>
        </div>

        {/* Countdown */}
        <div className="mt-4 flex items-center gap-3">
          <div className="flex-1 h-1 bg-white/10 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-red-600 rounded-full"
              initial={{ width: '100%' }}
              animate={{ width: `${(remaining / DISMISS_AFTER) * 100}%` }}
              transition={{ duration: 0.9, ease: 'linear' }}
            />
          </div>
          <span className="text-xs text-gray-500 shrink-0 tabular-nums">
            {remaining}s
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
};

// ─── CrisisAlert — self-contained with socket listener ────────────────────────

export const CrisisAlert: React.FC = () => {
  const navigate = useNavigate();
  const [pendingCrisis, setPendingCrisis] = useState<CrisisAlertData | null>(null);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return; // Only connect for authenticated users

    const base = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/api\/?$/, '');
    const uri = base || 'http://localhost:3000';

    const socket = io(`${uri}/crisis`, {
      auth: { token },
      extraHeaders: { Authorization: `Bearer ${token}` },
      reconnection: true,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 30000,
    });

    socketRef.current = socket;

    socket.on('crisis:new', (crisis: { id: string; title: string; location: string; severity: string; distanceKm?: number }) => {
      if (crisis.severity === 'CRITICAL') {
        setPendingCrisis({
          id: crisis.id,
          title: crisis.title,
          location: crisis.location,
          distanceKm: crisis.distanceKm,
        });
      }
    });

    return () => {
      socket.close();
    };
  }, []);

  const handleRespond = useCallback(() => {
    if (!pendingCrisis) return;
    const id = pendingCrisis.id;
    setPendingCrisis(null);
    navigate(`/crisis/${id}`);
  }, [pendingCrisis, navigate]);

  const handleDismiss = useCallback(() => {
    setPendingCrisis(null);
  }, []);

  return (
    <AnimatePresence>
      {pendingCrisis && (
        <AlertOverlay
          key={pendingCrisis.id}
          crisis={pendingCrisis}
          onRespond={handleRespond}
          onDismiss={handleDismiss}
        />
      )}
    </AnimatePresence>
  );
};
