import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { WifiOff } from 'lucide-react';
import { useOfflineStatus } from '@/src/hooks/useOfflineStatus';

export const OfflineBanner: React.FC = () => {
  const { isOnline } = useOfflineStatus();

  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ y: -48, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -48, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          className="fixed top-0 left-0 right-0 z-[100] flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-100 text-amber-950 border-b border-amber-200/80 text-sm font-medium shadow-sm"
        >
          <WifiOff className="shrink-0 opacity-90" size={18} aria-hidden />
          <span>You are offline — showing cached content</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
