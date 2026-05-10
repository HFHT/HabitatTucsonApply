import { useLocalStorage } from '@mantine/hooks';
import { STORAGE_KEYS } from '../constants';
import { useStableCallback } from './useStableCallback';

/** Return shape of {@link usePlayerProgress}. */
export interface PlayerProgressApi {
  /** Persisted seconds-watched for the current video. */
  savedProgress: number;
  /** Whether the user has previously completed this video. */
  completedPersisted: boolean;
  /** Stable setter for saved progress (seconds). */
  setSavedProgress: (value: number) => void;
  /** Stable remover for saved progress. */
  removeSavedProgress: () => void;
  /** Stable setter for the persisted completion flag. */
  setCompletedPersisted: (value: boolean) => void;
}

/**
 * Persist video playback progress and completion state to localStorage,
 * keyed by `videoId`. All setters returned have stable identity.
 *
 * @param {string | number} videoId - Vimeo video id or URL.
 * @returns {PlayerProgressApi}
 */
export function usePlayerProgress(videoId: string | number): PlayerProgressApi {
  const [savedProgress, setSavedProgress, removeSavedProgress] =
    useLocalStorage<number>({
      key: STORAGE_KEYS.progress(videoId),
      defaultValue: 0,
      getInitialValueInEffect: false,
    });

  const [completedPersisted, setCompletedPersisted] = useLocalStorage<boolean>({
    key: STORAGE_KEYS.completed(videoId),
    defaultValue: false,
    getInitialValueInEffect: false,
  });

  return {
    savedProgress,
    completedPersisted,
    setSavedProgress: useStableCallback(setSavedProgress),
    removeSavedProgress: useStableCallback(removeSavedProgress),
    setCompletedPersisted: useStableCallback(setCompletedPersisted),
  };
}