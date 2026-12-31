import React, { useEffect, useRef, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const wasOfflineRef = useRef(!isOnline);
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true;
      setShowReconnected(false);
      return;
    }
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      setShowReconnected(true);
      const timer = window.setTimeout(() => setShowReconnected(false), 2600);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [isOnline]);

  if (isOnline && !showReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold shadow-lg backdrop-blur-md transition-colors ${
        isOnline
          ? 'border-deep-green/30 bg-deep-green-container text-deep-green'
          : 'border-saffron/30 bg-saffron-container text-saffron-dark dark:text-saffron-light'
      }`}
    >
      {isOnline ? (
        <>
          <Wifi size={13} strokeWidth={2.3} aria-hidden="true" />
          <span>Back online — syncing changes</span>
        </>
      ) : (
        <>
          <WifiOff size={13} strokeWidth={2.3} aria-hidden="true" />
          <span>Offline — viewing cached data</span>
        </>
      )}
    </div>
  );
};
