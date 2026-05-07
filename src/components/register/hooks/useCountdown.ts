import { useEffect, useState } from 'react';

export interface CountdownState {
  secondsLeft: number;
  expired: boolean;
  formatted: string;
}

export function useCountdown(expiresAt: number | null): CountdownState {
  // 'tick' just forces re-renders once per second; we recompute from Date.now().
  const [, setTick] = useState<number>(0);

  useEffect(() => {
    if (!expiresAt) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  const secondsLeft =
    expiresAt === null ? 0 : Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));

  const expired = expiresAt !== null && Date.now() >= expiresAt;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;

  return {
    secondsLeft,
    expired,
    formatted: `${minutes}:${seconds.toString().padStart(2, '0')}`,
  };
}