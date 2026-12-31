import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-saffron/30 bg-saffron-container px-4 py-1.5 text-xs font-bold text-saffron-dark shadow-lg backdrop-blur-md dark:text-saffron-light"
    >
      <WifiOff size={13} strokeWidth={2.3} aria-hidden="true" />
      <span>Offline — viewing cached data</span>
    </div>
  );
};
