import { useCallback, useRef, useEffect } from 'react';

/**
 * Returns a callback with stable identity that always invokes the latest
 * version of `callback`. Useful for handlers passed to `useEffect` deps,
 * event subscriptions, and Mantine setters whose identity may change.
 *
 * @template T
 * @param {T} callback - The callback to stabilize.
 * @returns {T} A stable wrapper around the latest callback.
 */
export function useStableCallback<T extends (...args: never[]) => unknown>(
  callback: T
): T {
  const ref = useRef(callback);

  useEffect(() => {
    ref.current = callback;
  }, [callback]);

  return useCallback(
    ((...args: Parameters<T>) => ref.current(...args)) as T,
    []
  );
}