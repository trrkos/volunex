import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { getAuthToken } from '../../api/client';

export type CrisisSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface CrisisVolunteer {
  id: string;
  name: string;
  avatar: string;
  status: 'ACCEPTED' | 'DECLINED' | 'PENDING';
}

export interface Crisis {
  id: string;
  title: string;
  description: string;
  severity: CrisisSeverity;
  organization: string;
  organizationId: string;
  location: string;
  geo: { lat: number; lng: number };
  volunteersNeeded: number;
  volunteersResponding: number;
  skills: string[];
  volunteers: CrisisVolunteer[];
  createdAt: string;
  updatedAt: string;
  status: 'ACTIVE' | 'RESOLVED';
  missionId?: string;
  distanceKm?: number;
}

export interface CrisisLiveEvent {
  id: string;
  type: 'volunteer_joined' | 'severity_updated' | 'mission_activated' | 'resolved';
  text: string;
  createdAt: string;
}

interface UseCrisisSocketResult {
  activeCrises: Crisis[];
  liveEvents: CrisisLiveEvent[];
  newCrisisAlert: Crisis | null;
  dismissAlert: () => void;
  connected: boolean;
}

function getSocketBaseUrl(): string {
  const base = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/api\/?$/, '');
  return base || 'http://localhost:3000';
}

export const useCrisisSocket = (crisisId?: string): UseCrisisSocketResult => {
  const [activeCrises, setActiveCrises] = useState<Crisis[]>([]);
  const [liveEvents, setLiveEvents] = useState<CrisisLiveEvent[]>([]);
  const [newCrisisAlert, setNewCrisisAlert] = useState<Crisis | null>(null);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    const uri = getSocketBaseUrl();

    const socket = io(`${uri}/crisis`, {
      auth: { token },
      extraHeaders: token ? { Authorization: `Bearer ${token}` } : {},
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
    });

    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));

    socket.on('crisis:snapshot', (crises: Crisis[]) => {
      setActiveCrises(crises.filter((c) => c.status === 'ACTIVE'));
    });

    socket.on('crisis:new', (crisis: Crisis) => {
      setActiveCrises((prev) => {
        if (prev.find((c) => c.id === crisis.id)) return prev;
        return [crisis, ...prev];
      });
      if (crisis.severity === 'CRITICAL') {
        setNewCrisisAlert(crisis);
      }
    });

    socket.on('crisis:updated', (crisis: Crisis) => {
      setActiveCrises((prev) => prev.map((c) => (c.id === crisis.id ? crisis : c)));
    });

    socket.on(
      'crisis:volunteer_joined',
      (payload: { crisisId: string; volunteer: CrisisVolunteer; volunteersResponding: number }) => {
        setActiveCrises((prev) =>
          prev.map((c) =>
            c.id === payload.crisisId
              ? {
                  ...c,
                  volunteersResponding: payload.volunteersResponding,
                  volunteers: c.volunteers.find((v) => v.id === payload.volunteer.id)
                    ? c.volunteers.map((v) => (v.id === payload.volunteer.id ? payload.volunteer : v))
                    : [...c.volunteers, payload.volunteer],
                }
              : c,
          ),
        );

        if (!crisisId || payload.crisisId === crisisId) {
          const event: CrisisLiveEvent = {
            id: `evt_${Date.now()}_${Math.random()}`,
            type: 'volunteer_joined',
            text: `${payload.volunteer.name} just joined the response`,
            createdAt: new Date().toISOString(),
          };
          setLiveEvents((prev) => [event, ...prev].slice(0, 50));
        }
      },
    );

    socket.on('crisis:resolved', (payload: { crisisId: string }) => {
      setActiveCrises((prev) => prev.filter((c) => c.id !== payload.crisisId));

      if (!crisisId || payload.crisisId === crisisId) {
        const event: CrisisLiveEvent = {
          id: `evt_${Date.now()}`,
          type: 'resolved',
          text: 'Crisis has been resolved',
          createdAt: new Date().toISOString(),
        };
        setLiveEvents((prev) => [event, ...prev].slice(0, 50));
      }
    });

    socket.on(
      'crisis:severity_updated',
      (payload: { crisisId: string; severity: CrisisSeverity }) => {
        setActiveCrises((prev) =>
          prev.map((c) => (c.id === payload.crisisId ? { ...c, severity: payload.severity } : c)),
        );

        if (!crisisId || payload.crisisId === crisisId) {
          const event: CrisisLiveEvent = {
            id: `evt_${Date.now()}`,
            type: 'severity_updated',
            text: `Crisis updated: severity changed to ${payload.severity}`,
            createdAt: new Date().toISOString(),
          };
          setLiveEvents((prev) => [event, ...prev].slice(0, 50));
        }
      },
    );

    socket.on('crisis:mission_activated', (payload: { crisisId: string; missionId: string }) => {
      setActiveCrises((prev) =>
        prev.map((c) =>
          c.id === payload.crisisId ? { ...c, missionId: payload.missionId } : c,
        ),
      );

      if (!crisisId || payload.crisisId === crisisId) {
        const event: CrisisLiveEvent = {
          id: `evt_${Date.now()}`,
          type: 'mission_activated',
          text: 'Mission Control activated',
          createdAt: new Date().toISOString(),
        };
        setLiveEvents((prev) => [event, ...prev].slice(0, 50));
      }
    });

    return () => {
      socket.close();
    };
  }, [crisisId]);

  const dismissAlert = useCallback(() => setNewCrisisAlert(null), []);

  return { activeCrises, liveEvents, newCrisisAlert, dismissAlert, connected };
};
