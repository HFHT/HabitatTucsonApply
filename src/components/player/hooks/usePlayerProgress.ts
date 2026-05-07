import { useEffect, useRef } from 'react';
import { useLocalStorage } from '@mantine/hooks';
import { STORAGE_KEYS } from '../constants';

/** Return shape of {@link usePlayerProgress}. */
export interface PlayerProgressApi {
  /** Persisted seconds-watched for the current video. */
  savedProgress: number;
  /** Whether the user has previously completed this video. */
  completedPersisted: boolean;
  /** Set the saved progress (seconds). */
  setSavedProgress: (value: number) => void;
  /** Remove the saved progress entry entirely. */
  removeSavedProgress: () => void;
  /** Set the persisted completion flag. */
  setCompletedPersisted: (value: boolean) => void;
  /** Refs that always point at the current setters (stable identity). */
  refs: {
    setSavedProgress: React.MutableRefObject<(value: number) => void>;
    removeSavedProgress: React.MutableRefObject<() => void>;
    setCompletedPersisted: React.MutableRefObject<(value: boolean) => void>;
  };
}

/**
 * Persist video playback progress and completion state to localStorage,
 * keyed by `videoId`. Also exposes ref-stable setters so event handlers
 * don't need to re-bind when Mantine returns new function identities.
 *
 * @param {string | number} videoId - Vimeo video id or URL.
 * @returns {PlayerProgressApi}
 */
export function usePlayerProgress(videoId: string | number): PlayerProgressApi {
  const storageKey = STORAGE_KEYS.progress(videoId);
  const completedKey = STORAGE_KEYS.completed(videoId);

  const [savedProgress, setSavedProgress, removeSavedProgress] =
    useLocalStorage<number>({
      key: storageKey,
      defaultValue: 0,
      getInitialValueInEffect: false,
    });

  const [completedPersisted, setCompletedPersisted] = useLocalStorage<boolean>({
    key: completedKey,
    defaultValue: false,
    getInitialValueInEffect: false,
  });

  const setSavedProgressRef = useRef(setSavedProgress);
  const removeSavedProgressRef = useRef(removeSavedProgress);
  const setCompletedPersistedRef = useRef(setCompletedPersisted);

  useEffect(() => {
    setSavedProgressRef.current = setSavedProgress;
    removeSavedProgressRef.current = removeSavedProgress;
    setCompletedPersistedRef.current = setCompletedPersisted;
  }, [setSavedProgress, removeSavedProgress, setCompletedPersisted]);

  return {
    savedProgress,
    completedPersisted,
    setSavedProgress,
    removeSavedProgress,
    setCompletedPersisted,
    refs: {
      setSavedProgress: setSavedProgressRef,
      removeSavedProgress: removeSavedProgressRef,
      setCompletedPersisted: setCompletedPersistedRef,
    },
  };
}