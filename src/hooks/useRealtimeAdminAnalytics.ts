import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAppStore } from '../../store';

export const useRealtimeAdminAnalytics = () => {
  const [connectionStatus, setConnectionStatus] = useState<'LIVE' | 'Reconnecting...' | 'Offline'>('Offline');
  const [lastUpdated, setLastUpdated] = useState<number>(0);
  const socketRef = useRef<Socket | null>(null);
  
  const {
    realtimeMetricsHistory,
    realtimeActivityFeed,
    addRealtimeMetric,
    addRealtimeActivity,
  } = useAppStore();

  useEffect(() => {
    let reconnectTimeout: ReturnType<typeof setTimeout>;
    let attempt = 0;
    
    const connect = () => {
      const apiMode = (import.meta.env.VITE_API_MODE ?? 'mock').trim();
      const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/api\/?$/, '');
      if (apiMode === 'mock' && !baseUrl) {
        setConnectionStatus('Offline');
        return;
      }

      const uri = baseUrl || 'http://localhost:3001';
      
      const socket = io(`${uri}/admin-analytics`, {
        withCredentials: true,
        reconnection: false, // We handle exponential backoff manually
      });

      socketRef.current = socket;

      socket.on('connect', () => {
        setConnectionStatus('LIVE');
        attempt = 0;
      });

      socket.on('disconnect', () => {
        setConnectionStatus('Offline');
        handleReconnect();
      });

      socket.on('connect_error', () => {
        setConnectionStatus('Offline');
        handleReconnect();
      });

      socket.on('metrics:update', (metrics) => {
        setLastUpdated(Date.now());
        addRealtimeMetric(metrics);
      });

      socket.on('activity:new', (activity) => {
        addRealtimeActivity(activity);
      });
    };

    const handleReconnect = () => {
      if (socketRef.current) {
        socketRef.current.close();
      }
      setConnectionStatus('Reconnecting...');
      
      const delay = Math.min(1000 * Math.pow(2, attempt), 30000);
      attempt++;
      
      reconnectTimeout = setTimeout(() => {
        connect();
      }, delay);
    };

    connect();

    return () => {
      clearTimeout(reconnectTimeout);
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, [addRealtimeActivity, addRealtimeMetric]);

  return {
    metrics: realtimeMetricsHistory[realtimeMetricsHistory.length - 1] || null,
    history: realtimeMetricsHistory,
    activityFeed: realtimeActivityFeed,
    connectionStatus,
    lastUpdated,
  };
};
