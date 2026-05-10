import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { useLocalStorage, useNetwork } from '@mantine/hooks';
import {
  DEBUG_SKIP_OFFSET_SECONDS,
  PROGRESS_SAVE_THROTTLE_MS,
  SKIP_AHEAD_TOLERANCE_SECONDS,
  STORAGE_KEYS,
} from '../constants';
import { safeSeek } from '../services/vimeoPlayerService';
import type {
  Language,
  VimeoErrorEvent,
  VimeoTimeEvent,
} from '../types';
import { useFullscreen } from './useFullscreen';
import { useNetworkAwarePlayback } from './useNetworkAwarePlayback';
import { usePageLifecycleFlush } from './usePageLifecycleFlush';
import { usePlayerLifecycle } from './usePlayerLifecycle';
import { usePlayerProgress } from './usePlayerProgress';

/** Options accepted by {@link useVimeoGatedPlayer}. */
export interface UseVimeoGatedPlayerOptions {
  /** `[english, spanish]` video ids/URLs. */
  videoIds: [string | number, string | number];
  rewindSeconds: number;
  onComplete?: () => void;
  onDownloaded?: () => void;
}

/** Return shape of {@link useVimeoGatedPlayer}. */
export interface VimeoGatedPlayerApi {
  containerRef: RefObject<HTMLDivElement | null>;
  selectedLanguage: Language;
  currentVideoId: string | number;
  started: boolean;
  playerReady: boolean;
  completed: boolean;
  completedPersisted: boolean;
  downloaded: boolean;
  isPaused: boolean;
  isFullscreen: boolean;
  canRewind: boolean;
  duration: number;
  currentTime: number;
  isBuffering: boolean;
  playerError: string | null;
  isOnline: boolean;
  savedProgress: number;
  hasCaptions: boolean;
  ccEnabled: boolean;
  actions: {
    /** Start (or restart) playback in the given language. */
    startInLanguage: (lang: Language) => void;
    /** Resume the currently selected video from saved progress. */
    handleStartFromResume: () => void;
    togglePlayPause: () => Promise<void>;
    rewind: () => Promise<void>;
    toggleFullscreen: () => Promise<void>;
    toggleCaptions: () => Promise<void>;
    handleRetry: () => void;
    handleDebug: () => void;
    handleAppDownloaded: () => void;
  };
}

/**
 * Master hook owning the Vimeo player lifecycle and all gating/progress
 * logic. Returns a flat state object for the UI layer.
 *
 * @param {UseVimeoGatedPlayerOptions} options
 * @returns {VimeoGatedPlayerApi}
 */
export function useVimeoGatedPlayer({
  videoIds,
  rewindSeconds,
  onComplete,
  onDownloaded,
}: UseVimeoGatedPlayerOptions): VimeoGatedPlayerApi {
  const [englishVideoId, spanishVideoId] = videoIds;

  // ----- Language selection -----
  const [selectedLanguage, setSelectedLanguage] = useLocalStorage<Language>({
    key: STORAGE_KEYS.selectedLanguage,
    defaultValue: 'en',
    getInitialValueInEffect: true,
  });

  const currentVideoId = useMemo<string | number>(
    () => (selectedLanguage === 'es' ? spanishVideoId : englishVideoId),
    [selectedLanguage, englishVideoId, spanishVideoId]
  );

  // ----- Refs -----
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastTimeRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);
  const durationRef = useRef<number>(0);
  const onCompleteRef = useRef(onComplete);
  const onDownloadedRef = useRef(onDownloaded);
  const resumeSeekPendingRef = useRef<number | null>(null);
  const lastSaveTimeRef = useRef<number>(0);
  const completedPersistedRef = useRef<boolean>(false);
  /** When true, auto-start playback once the next player is ready. */
  const pendingStartRef = useRef<boolean>(false);

  // ----- State -----
  const [started, setStarted] = useState<boolean>(false);
  const [completed, setCompleted] = useState<boolean>(false);
  const [downloaded, setDownloaded] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [canRewind, setCanRewind] = useState<boolean>(false);
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [hasCaptions, setHasCaptions] = useState<boolean>(false);
  const [ccEnabled, setCcEnabled] = useState<boolean>(false);

  // ----- Network -----
  const { online: isOnline } = useNetwork();

  // ----- Persistence -----
  const [downloadedPersisted, setDownloadedPersisted] = useLocalStorage<boolean>(
    {
      key: STORAGE_KEYS.downloaded(currentVideoId),
      defaultValue: false,
      getInitialValueInEffect: true,
    }
  );
  const {
    savedProgress,
    completedPersisted,
    setSavedProgress,
    removeSavedProgress,
    setCompletedPersisted,
  } = usePlayerProgress(currentVideoId);

  // ----- Fullscreen -----
  const { isFullscreen, toggleFullscreen } = useFullscreen(containerRef);

  // Keep latest callback references in refs.
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);
  useEffect(() => {
    onDownloadedRef.current = onDownloaded;
  }, [onDownloaded]);
  useEffect(() => {
    completedPersistedRef.current = completedPersisted;
  }, [completedPersisted]);

  /** Force-flush playback time to localStorage. */
  const flushProgress = useCallback((): void => {
    const t = lastTimeRef.current;
    if (t > 0 && !completedRef.current) {
      lastSaveTimeRef.current = Date.now();
      setSavedProgress(t);
    }
  }, [setSavedProgress]);

  usePageLifecycleFlush(flushProgress);

  // ----- Player event handlers -----
  const handleTimeUpdate = useCallback(
    (data: VimeoTimeEvent): void => {
      lastTimeRef.current = data.seconds;
      setCurrentTime(data.seconds);

      if (data.duration && data.duration !== durationRef.current) {
        durationRef.current = data.duration;
        setDuration(data.duration);
      }

      setCanRewind(data.seconds > 0);
      setIsBuffering(false);

      const now = Date.now();
      if (now - lastSaveTimeRef.current > PROGRESS_SAVE_THROTTLE_MS) {
        lastSaveTimeRef.current = now;
        setSavedProgress(data.seconds);
      }
    },
    [setSavedProgress]
  );

  const handleSeeked = useCallback((data: VimeoTimeEvent): void => {
    const player = playerRef.current;

    // After completion, free seeking is allowed.
    if (completedRef.current || completedPersistedRef.current) {
      lastTimeRef.current = data.seconds;
      setCurrentTime(data.seconds);
      return;
    }

    // First-watch: skip-ahead protection.
    if (data.seconds > lastTimeRef.current + SKIP_AHEAD_TOLERANCE_SECONDS) {
      player?.setCurrentTime(lastTimeRef.current).catch(() => {});
      return;
    }
    lastTimeRef.current = data.seconds;
    setCurrentTime(data.seconds);
    // playerRef referenced via closure to be accessed below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEnded = useCallback((): void => {
    if (completedRef.current) return;
    completedRef.current = true;
    setCompleted(true);
    setCurrentTime(durationRef.current);
    removeSavedProgress();
    setCompletedPersisted(true);
    onCompleteRef.current?.();
  }, [removeSavedProgress, setCompletedPersisted]);

  const handlePlay = useCallback((): void => {
    setIsPaused(false);
    setIsBuffering(false);

    // First play after a Start/Resume click — perform any pending seek.
    const target = resumeSeekPendingRef.current;
    if (target !== null) {
      resumeSeekPendingRef.current = null;
      const player = playerRef.current;
      if (player) {
        safeSeek(player, target, durationRef.current)
          .then((actual) => {
            lastTimeRef.current = actual;
            setCurrentTime(actual);
          })
          .catch((err) => console.error('Vimeo resume seek failed:', err));
      }
    }
  }, []);

  const handlePauseEvent = useCallback((): void => {
    setIsPaused(true);
  }, []);

  const handleError = useCallback(
    (data: VimeoErrorEvent): void => {
      console.error('Vimeo player error:', data);
      flushProgress();
      lifecycleSetError(
        data?.message ||
          'The video player encountered an error. Please check your connection and try again.'
      );
      setIsBuffering(false);
      // lifecycleSetError captured below — see lifecycle wiring.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [flushProgress]
  );

  const handleBufferStart = useCallback(
    (): void => setIsBuffering(true),
    []
  );
  const handleBufferEnd = useCallback((): void => setIsBuffering(false), []);

  const handleDurationKnown = useCallback((d: number): void => {
    durationRef.current = d;
    setDuration(d);
  }, []);

  const handleTracksKnown = useCallback(
    (hasTracks: boolean, isShowing: boolean): void => {
      setHasCaptions(hasTracks);
      setCcEnabled(isShowing);
    },
    []
  );

  const handleTextTrackChange = useCallback(
    (data: { kind: string | null; language: string | null }): void => {
      setCcEnabled(data?.kind !== null && data?.language !== null);
    },
    []
  );

  // ----- Player lifecycle -----
  const {
    playerRef,
    ready: playerReady,
    error: playerError,
    setError: lifecycleSetError,
    clearError,
    retry,
  } = usePlayerLifecycle({
    containerRef,
    videoId: currentVideoId,
    // After completion, render with native controls so re-watching is
    // unrestricted (scrub, fast-forward, playback rate).
    withControls: completedPersisted,
    onTimeUpdate: handleTimeUpdate,
    onSeeked: handleSeeked,
    onEnded: handleEnded,
    onPlay: handlePlay,
    onPause: handlePauseEvent,
    onError: handleError,
    onBufferStart: handleBufferStart,
    onBufferEnd: handleBufferEnd,
    onDurationKnown: handleDurationKnown,
    onTracksKnown: handleTracksKnown,
    onTextTrackChange: handleTextTrackChange,
  });

  useNetworkAwarePlayback({
    isOnline,
    started,
    playerRef,
    completedRef,
    flushProgress,
    clearError,
  });

  // ----- Actions -----

  /** Reset only in-session completion state. */
  const resetSessionCompletion = useCallback((): void => {
    completedRef.current = false;
    setCompleted(false);
  }, []);

  /** Begin playback from the start (or 0 if rewatching a completed video). */
  const handleStartFromBeginning = useCallback((): void => {
    resumeSeekPendingRef.current = completedPersisted ? 0 : null;
    resetSessionCompletion();
    playerRef.current?.play().catch((err) => {
      console.error('Vimeo play failed:', err);
    });
    setStarted(true);
  }, [completedPersisted, resetSessionCompletion, playerRef]);

  /** Begin playback from the saved localStorage position. */
  const handleStartFromResume = useCallback((): void => {
    if (savedProgress > 0) resumeSeekPendingRef.current = savedProgress;
    resetSessionCompletion();
    playerRef.current?.play().catch((err) => {
      console.error('Vimeo play failed:', err);
    });
    setStarted(true);
  }, [savedProgress, resetSessionCompletion, playerRef]);

  /**
   * Start (or restart) playback in the given language. If the language is
   * already loaded and ready, plays immediately so iOS Safari preserves the
   * user-gesture chain. Otherwise queues a start until the new player loads.
   */
  const startInLanguage = useCallback(
    (lang: Language): void => {
      if (lang === selectedLanguage && playerReady) {
        handleStartFromBeginning();
      } else {
        pendingStartRef.current = true;
        setSelectedLanguage(lang);
      }
    },
    [
      selectedLanguage,
      playerReady,
      handleStartFromBeginning,
      setSelectedLanguage,
    ]
  );

  // After a language switch, auto-start once the new player is ready.
  useEffect(() => {
    if (
      pendingStartRef.current &&
      playerReady &&
      !started &&
      !playerError
    ) {
      pendingStartRef.current = false;
      handleStartFromBeginning();
    }
  }, [playerReady, started, playerError, handleStartFromBeginning]);

  /** Toggle play/pause on the underlying player. */
  const togglePlayPause = useCallback(async (): Promise<void> => {
    const player = playerRef.current;
    if (!player) return;
    try {
      const paused = await player.getPaused();
      if (paused) {
        await player.play();
      } else {
        await player.pause();
      }
    } catch (err) {
      console.error('Vimeo play/pause failed:', err);
    }
  }, [playerRef]);

  /** Toggle closed captions. Prefers English tracks if multiple available. */
  const toggleCaptions = useCallback(async (): Promise<void> => {
    const player = playerRef.current;
    if (!player) return;
    try {
      const tracks = await player.getTextTracks();
      if (!tracks || tracks.length === 0) {
        setHasCaptions(false);
        return;
      }
      setHasCaptions(true);

      const showing = tracks.find((t) => t.mode === 'showing');
      if (showing) {
        await player.disableTextTrack();
        setCcEnabled(false);
      } else {
        const target =
          tracks.find((t) => t.language?.toLowerCase().startsWith('en')) ??
          tracks[0];
        await player.enableTextTrack(target.language, target.kind);
        setCcEnabled(true);
      }
    } catch (err) {
      console.error('Vimeo toggleCaptions failed:', err);
    }
  }, [playerRef]);

  /** Rewind by `rewindSeconds` (clamped to 0). */
  const rewind = useCallback(async (): Promise<void> => {
    const player = playerRef.current;
    if (!player) return;
    try {
      const current = await player.getCurrentTime();
      const next = Math.max(0, current - rewindSeconds);
      lastTimeRef.current = next;
      setCurrentTime(next);
      await player.setCurrentTime(next);
    } catch (err) {
      console.error('Vimeo rewind failed:', err);
    }
  }, [rewindSeconds, playerRef]);

  /** Tear down and rebuild the iframe. */
  const handleRetry = useCallback((): void => {
    setIsBuffering(false);
    retry();
  }, [retry]);

  /** Skip near the end of the video for testing. */
  const handleDebug = useCallback(async (): Promise<void> => {
    const player = playerRef.current;
    if (!player) return;
    try {
      await player.setCurrentTime(
        Math.max(0, duration - DEBUG_SKIP_OFFSET_SECONDS)
      );
    } catch (err) {
      console.error('Vimeo debug skip failed:', err);
    }
  }, [duration, playerRef]);

  /** Mark the application as downloaded and persist the flag. */
  const handleAppDownloaded = useCallback((): void => {
    setDownloaded(true);
    setDownloadedPersisted(true);
    onDownloadedRef.current?.();
  }, [setDownloadedPersisted]);

  return {
    containerRef,
    selectedLanguage,
    currentVideoId,
    started,
    playerReady,
    completed,
    completedPersisted,
    downloaded: downloaded || downloadedPersisted,
    isPaused,
    isFullscreen,
    hasCaptions,
    ccEnabled,
    canRewind,
    duration,
    currentTime,
    isBuffering,
    playerError,
    isOnline,
    savedProgress,
    actions: {
      startInLanguage,
      handleStartFromResume,
      toggleCaptions,
      rewind,
      toggleFullscreen,
      togglePlayPause,
      handleRetry,
      handleDebug,
      handleAppDownloaded,
    },
  };
}