import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { getAuthToken } from '../../api/client';

export type DNAType = 'LEADER' | 'EXECUTOR' | 'CREATOR' | 'ORGANIZER' | 'MEDIATOR';
export type TaskStatus = 'PENDING' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'BLOCKED';
export type MissionStatusType = 'PLANNING' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
export type CrisisSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface MissionTask {
  id: string;
  missionId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  assignedTo: string | null;
  requiredDNA: DNAType | null;
  priority: number;
  completedAt: string | null;
  createdAt: string;
}

export interface MissionVolunteer {
  id: string;
  missionId: string;
  userId: string;
  role: string | null;
  joinedAt: string;
  user: {
    id: string;
    name: string;
    avatar: string | null;
  };
  dnaType?: DNAType;
  location?: { lat: number; lng: number };
  fieldStatus?: 'en_route' | 'on_site' | 'available';
}

export interface MissionCrisis {
  id: string;
  title: string;
  severity: CrisisSeverity;
  status: string;
  lat?: number | null;
  lng?: number | null;
}

export interface MissionData {
  id: string;
  crisisId: string;
  title: string;
  description: string | null;
  status: MissionStatusType;
  aiDebrief: string | null;
  createdAt: string;
  updatedAt: string;
  tasks: MissionTask[];
  volunteers: MissionVolunteer[];
  crisis: MissionCrisis;
}

interface UseMissionSocketReturn {
  mission: MissionData | null;
  tasks: MissionTask[];
  volunteers: MissionVolunteer[];
  missionStatus: MissionStatusType | null;
  debrief: string | null;
  connectionStatus: 'connected' | 'reconnecting' | 'disconnected';
  updateTask: (taskId: string, status: TaskStatus) => void;
  setMission: (updater: MissionData | null | ((prev: MissionData | null) => MissionData | null)) => void;
}

export function useMissionSocket(missionId: string | undefined): UseMissionSocketReturn {
  const [mission, setMission] = useState<MissionData | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<
    'connected' | 'reconnecting' | 'disconnected'
  >('disconnected');
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!missionId) return;

    const token = getAuthToken();
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/api\/?$/, '');
    const uri = baseUrl || 'http://localhost:3000';

    const socket = io(`${uri}/mission`, {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnectionStatus('connected');
      socket.emit('mission:join', { missionId });
    });

    socket.on('disconnect', () => setConnectionStatus('disconnected'));
    socket.on('reconnect_attempt', () => setConnectionStatus('reconnecting'));
    socket.on('reconnect', () => {
      setConnectionStatus('connected');
      socket.emit('mission:join', { missionId });
    });

    socket.on('mission:task_updated', (payload: { taskId: string; status: TaskStatus; title?: string }) => {
      setMission((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === payload.taskId ? { ...t, status: payload.status } : t,
          ),
        };
      });
    });

    socket.on('mission:volunteer_joined', (payload: { volunteerId: string; volunteerName: string; role?: string }) => {
      setMission((prev) => {
        if (!prev) return prev;
        const exists = prev.volunteers.some((v) => v.userId === payload.volunteerId);
        if (exists) return prev;
        return {
          ...prev,
          volunteers: [
            ...prev.volunteers,
            {
              id: crypto.randomUUID(),
              missionId: prev.id,
              userId: payload.volunteerId,
              role: payload.role ?? null,
              joinedAt: new Date().toISOString(),
              user: { id: payload.volunteerId, name: payload.volunteerName, avatar: null },
            },
          ],
        };
      });
    });

    socket.on('mission:completed', () => {
      setMission((prev) => (prev ? { ...prev, status: 'COMPLETED' } : prev));
    });

    socket.on('mission:debrief_ready', (payload: { debrief: string }) => {
      setMission((prev) => (prev ? { ...prev, aiDebrief: payload.debrief } : prev));
    });

    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [missionId]);

  const updateTask = useCallback(
    (taskId: string, status: TaskStatus) => {
      socketRef.current?.emit('mission:update_task', { taskId, status });
    },
    [],
  );

  return {
    mission,
    tasks: mission?.tasks ?? [],
    volunteers: mission?.volunteers ?? [],
    missionStatus: mission?.status ?? null,
    debrief: mission?.aiDebrief ?? null,
    connectionStatus,
    updateTask,
    setMission,
  };
}
