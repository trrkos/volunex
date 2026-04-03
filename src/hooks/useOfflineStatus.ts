import { useEffect, useRef, useState } from 'react';
import { toast } from '@/components/ui/toast';
import { useAppStore } from '@/store';

export function useOfflineStatus() {
  const setOnlineStatus = useAppStore((s) => s.setOnlineStatus);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [wasOffline, setWasOffline] = useState(false);
  const [lastOnlineAt, setLastOnlineAt] = useState<Date | null>(() =>
    typeof navigator !== 'undefined' && navigator.onLine ? new Date() : null
  );
  const mounted = useRef(false);

  useEffect(() => {
    setOnlineStatus(navigator.onLine);
  }, [setOnlineStatus]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setLastOnlineAt(new Date());
      setOnlineStatus(true);
      if (mounted.current) {
        toast.info('Back online! Refreshing data...');
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setWasOffline(true);
      setOnlineStatus(false);
      if (mounted.current) {
        toast.info('You are offline — showing cached data');
      }
    };

    mounted.current = true;

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      mounted.current = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setOnlineStatus]);

  return { isOnline, wasOffline, lastOnlineAt };
}
