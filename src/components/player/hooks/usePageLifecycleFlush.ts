import { useEffect } from 'react';

/**
 * Invoke `flush` whenever the page is being hidden, navigated away from,
 * or unloaded. Useful for persisting state right before the tab dies.
 *
 * @param {() => void} flush - Function to invoke on lifecycle events.
 * @returns {void}
 */
export function usePageLifecycleFlush(flush: () => void): void {
  useEffect(() => {
    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [flush]);
}