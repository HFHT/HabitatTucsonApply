import { useCallback, useEffect, useState, type RefObject } from 'react';

/** Return shape of {@link useFullscreen}. */
export interface FullscreenApi {
  /** True when the document is currently in fullscreen mode. */
  isFullscreen: boolean;
  /** Toggle fullscreen for the referenced element. */
  toggleFullscreen: () => Promise<void>;
}

/**
 * Track and toggle fullscreen state for a particular element.
 *
 * @param {RefObject<HTMLElement | null>} ref - The element to fullscreen.
 * @returns {FullscreenApi}
 */
export function useFullscreen(
  ref: RefObject<HTMLElement | null>
): FullscreenApi {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  useEffect(() => {
    const onFsChange = (): void => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async (): Promise<void> => {
    const el = ref.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch (err) {
      console.error('Fullscreen toggle failed:', err);
    }
  }, [ref]);

  return { isFullscreen, toggleFullscreen };
}