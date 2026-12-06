import { useEffect, useState } from 'react';

// A clock that ticks while `enabled` is true (used for the countdown and the climbing multiplier)
export function useNow(enabled: boolean, intervalMs = 50): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs]);

  return now;
}