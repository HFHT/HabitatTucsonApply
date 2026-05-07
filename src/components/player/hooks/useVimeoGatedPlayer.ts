import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type RefObject,
} from 'react';
import type { TextTrackChangeEvent } from '@vimeo/player';
import { useLocalStorage, useNetwork } from '@mantine/hooks';
import {
    PLAYER_LOAD_ERROR_MESSAGE,
    PLAYER_READY_TIMEOUT_MS,
    PROGRESS_SAVE_THROTTLE_MS,
    STORAGE_KEYS,
} from '../constants';
import {
    attachPlayerEventHandlers,
    createVimeoPlayer,
    safeSeek,
} from '../services/vimeoPlayerService';
import type {
    VimeoErrorEvent,
    VimeoPlayer,
    VimeoTimeEvent,
} from '../types';
import { useFullscreen } from './useFullscreen';
import { useNetworkAwarePlayback } from './useNetworkAwarePlayback';
import { usePageLifecycleFlush } from './usePageLifecycleFlush';
import { usePlayerProgress } from './usePlayerProgress';

/** Options accepted by {@link useVimeoGatedPlayer}. */
export interface UseVimeoGatedPlayerOptions {
    videoId: string | number;
    rewindSeconds: number;
    onComplete?: () => void;
    onDownloaded?: () => void;
}

/** Return shape of {@link useVimeoGatedPlayer}. */
export interface VimeoGatedPlayerApi {
    /** Container div ref where the iframe is mounted. */
    containerRef: RefObject<HTMLDivElement | null>;
    /** True once the user has clicked Start / Resume. */
    started: boolean;
    /** True once the SDK has reported the player as ready. */
    playerReady: boolean;
    /** True after the user finishes the video (this session). */
    completed: boolean;
    /** True if the video has ever been completed (persisted). */
    completedPersisted: boolean;
    /** True if the application has ever been downloaded. */
    downloaded: boolean;
    /** Whether the player is currently paused. */
    isPaused: boolean;
    /** Whether the player container is in fullscreen. */
    isFullscreen: boolean;
    /** Whether the rewind button should be enabled. */
    canRewind: boolean;
    /** Total duration of the video, seconds. */
    duration: number;
    /** Current playback time, seconds. */
    currentTime: number;
    /** True when the player is buffering. */
    isBuffering: boolean;
    /** Human-readable error string, or null. */
    playerError: string | null;
    /** Network online state. */
    isOnline: boolean;
    /** Persisted seconds watched (resume position). */
    savedProgress: number;
    /** True when at least one text track exists for this video. */
    hasCaptions: boolean;
    /** True when captions are currently displayed. */
    ccEnabled: boolean;
    /** Click handlers / actions consumed by the UI. */
    actions: {
        handleStartFromBeginning: () => void;
        handleStartFromResume: () => void;
        togglePlayPause: () => Promise<void>;
        rewind: () => Promise<void>;
        toggleFullscreen: () => Promise<void>;
        handleRetry: () => void;
        handleDebug: () => void;
        handleAppDownloaded: () => void;
        toggleCaptions: () => Promise<void>;
    };
}

/**
 * Master hook that owns the Vimeo player lifecycle, all of the gating /
 * progress logic, and exposes a flat state object for the UI layer to
 * render.
 *
 * @param {UseVimeoGatedPlayerOptions} options
 * @returns {VimeoGatedPlayerApi}
 */
export function useVimeoGatedPlayer({
    videoId,
    rewindSeconds,
    onComplete,
    onDownloaded,
}: UseVimeoGatedPlayerOptions): VimeoGatedPlayerApi {
    // ----- Refs -----
    const containerRef = useRef<HTMLDivElement | null>(null);
    const playerRef = useRef<VimeoPlayer | null>(null);
    const lastTimeRef = useRef<number>(0);
    const completedRef = useRef<boolean>(false);
    const downloadedRef = useRef<boolean>(false);
    const durationRef = useRef<number>(0);
    const onCompleteRef = useRef<typeof onComplete>(onComplete);
    const onDownloadedRef = useRef<typeof onDownloaded>(onDownloaded);
    const resumeSeekPendingRef = useRef<number | null>(null);
    const lastSaveTimeRef = useRef<number>(0);
    /** Mirror of `completedPersisted` for synchronous access inside player callbacks. */
    const completedPersistedRef = useRef<boolean>(false);

    // ----- State -----
    const [started, setStarted] = useState<boolean>(false);
    const [playerReady, setPlayerReady] = useState<boolean>(false);
    const [completed, setCompleted] = useState<boolean>(false);
    const [downloaded, setDownloaded] = useState<boolean>(false);
    const [isPaused, setIsPaused] = useState<boolean>(false);
    const [canRewind, setCanRewind] = useState<boolean>(false);
    const [duration, setDuration] = useState<number>(0);
    const [currentTime, setCurrentTime] = useState<number>(0);
    const [isBuffering, setIsBuffering] = useState<boolean>(false);
    const [playerError, setPlayerError] = useState<string | null>(null);
    const [retryToken, setRetryToken] = useState<number>(0);
    const [hasCaptions, setHasCaptions] = useState<boolean>(false);
    const [ccEnabled, setCcEnabled] = useState<boolean>(false);

    // ----- Network -----
    const { online: isOnline } = useNetwork();

    // ----- Persistence -----
    const [downloadedPersisted, setDownloadedPersisted] = useLocalStorage<boolean>({
        key: STORAGE_KEYS.downloaded(videoId),
        defaultValue: false,
        getInitialValueInEffect: true,
    });
    const {
        savedProgress,
        completedPersisted,
        refs: progressRefs,
    } = usePlayerProgress(videoId);

    // ----- Fullscreen -----
    const { isFullscreen, toggleFullscreen } = useFullscreen(containerRef);

    // Keep the latest onComplete callback in a ref.
    useEffect(() => {
        onCompleteRef.current = onComplete;
    }, [onComplete]);

    // Keep the latest onDownloaded callback in a ref.
    useEffect(() => {
        onDownloadedRef.current = onDownloaded;
    }, [onDownloaded]);

    // Keep the latest completedPersisted flag in a ref so player event
    // handlers can branch on it without being recreated.
    useEffect(() => {
        completedPersistedRef.current = completedPersisted;
    }, [completedPersisted]);

    /**
     * Force-flush the current playback time to localStorage, bypassing the
     * one-second throttle.
     */
    const flushProgress = useCallback((): void => {
        const t = lastTimeRef.current;
        if (t > 0 && !completedRef.current) {
            lastSaveTimeRef.current = Date.now();
            progressRefs.setSavedProgress.current(t);
        }
    }, [progressRefs.setSavedProgress]);

    const clearError = useCallback((): void => setPlayerError(null), []);

    usePageLifecycleFlush(flushProgress);

    useNetworkAwarePlayback({
        isOnline,
        started,
        playerRef,
        completedRef,
        flushProgress,
        clearError,
    });

    // ----- Player lifecycle -----
    useEffect(() => {
        if (!containerRef.current) return;

        let cancelled = false;
        // If the viewer has ever finished this video, render the player with
        // Vimeo's native controls enabled so they can freely scrub, fast-forward,
        // rewind, and adjust playback speed on a re-watch.
        const player = createVimeoPlayer(
            containerRef.current,
            videoId,
            completedPersisted
        );
        playerRef.current = player;

        let readyTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
            if (cancelled) return;
            readyTimer = null;
            setPlayerError(PLAYER_LOAD_ERROR_MESSAGE);
        }, PLAYER_READY_TIMEOUT_MS);

        player
            .ready()
            .then(() => {
                if (cancelled) return;
                if (readyTimer) {
                    clearTimeout(readyTimer);
                    readyTimer = null;
                }
                setPlayerReady(true);
                setPlayerError(null);
            })
            .catch((err) => {
                if (cancelled) return;
                console.error('Vimeo player.ready() failed:', err);
                setPlayerError(PLAYER_LOAD_ERROR_MESSAGE);
            });

        player
            .getDuration()
            .then((d) => {
                if (cancelled) return;
                durationRef.current = d;
                setDuration(d);
            })
            .catch(() => { });

        player
            .getTextTracks()
            .then((tracks) => {
                if (cancelled) return;
                setHasCaptions(Array.isArray(tracks) && tracks.length > 0);
                const showing = tracks?.find((t) => t.mode === 'showing');
                setCcEnabled(Boolean(showing));
            })
            .catch(() => { });

        /** On first `play`, perform any pending resume seek. */
        const handleFirstPlaySeek = async (): Promise<void> => {
            if (resumeSeekPendingRef.current !== null) {
                const target = resumeSeekPendingRef.current;
                resumeSeekPendingRef.current = null;
                try {
                    const actual = await safeSeek(player, target, durationRef.current);
                    lastTimeRef.current = actual;
                    setCurrentTime(actual);
                } catch (err) {
                    console.error('Vimeo resume seek failed:', err);
                }
                return;
            }
        };

        const onTimeUpdate = (data: VimeoTimeEvent): void => {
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
                progressRefs.setSavedProgress.current(data.seconds);
            }
        };

        const onSeeked = (data: VimeoTimeEvent): void => {
            // If the video has been completed (this session OR previously),
            // allow free seeking — no skip-ahead protection.
            if (completedRef.current || completedPersistedRef.current) {
                lastTimeRef.current = data.seconds;
                setCurrentTime(data.seconds);
                return;
            }

            // Skip-ahead protection for the first watch.
            if (data.seconds > lastTimeRef.current + 0.5) {
                player.setCurrentTime(lastTimeRef.current).catch(() => { });
                return;
            }
            lastTimeRef.current = data.seconds;
            setCurrentTime(data.seconds);
        };

        /**
         * Keep our local CC state in sync with whatever the player reports —
         * covers the user toggling captions via Vimeo's native controls
         * (available after completion). The SDK fires this event with
         * `kind`/`label`/`language` set to `null` when captions are turned off.
         *
         * @param {TextTrackChangeEvent} data - The track that is now active, or a
         *   payload of nulls when captions have been disabled.
         */
        const onTextTrackChange = (data: TextTrackChangeEvent): void => {
            setCcEnabled(data?.kind !== null && data?.language !== null);
        };
        player.on('texttrackchange', onTextTrackChange);

        const onEnded = (): void => {
            if (completedRef.current) return;
            completedRef.current = true;
            setCompleted(true);
            setCurrentTime(durationRef.current);
            progressRefs.removeSavedProgress.current();
            progressRefs.setCompletedPersisted.current(true);
            onCompleteRef.current?.();
        };

        const onPlay = (): void => {
            setIsPaused(false);
            setIsBuffering(false);
            void handleFirstPlaySeek();
        };

        const onPause = (): void => setIsPaused(true);

        const onError = (data: VimeoErrorEvent): void => {
            console.error('Vimeo player error:', data);
            flushProgress();
            setPlayerError(
                data?.message ||
                'The video player encountered an error. Please check your connection and try again.'
            );
            setIsBuffering(false);
        };

        const onBufferStart = (): void => setIsBuffering(true);
        const onBufferEnd = (): void => setIsBuffering(false);

        const detachHandlers = attachPlayerEventHandlers(player, {
            onTimeUpdate,
            onSeeked,
            onEnded,
            onPlay,
            onPause,
            onError,
            onBufferStart,
            onBufferEnd,
        });

        return () => {
            cancelled = true;
            if (readyTimer) clearTimeout(readyTimer);
            detachHandlers();
            player.off('texttrackchange', onTextTrackChange);
            player.destroy().catch(() => { });
            playerRef.current = null;
            setPlayerReady(false);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [videoId, retryToken, completedPersisted]);

    // ----- Actions -----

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
    }, []);

    /**
     * Toggle closed captions on the underlying Vimeo player.
     * Enables the first available track if none is showing, otherwise
     * disables the active track.
     */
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
                // Prefer English captions if present, otherwise first track.
                const target =
                    tracks.find((t) => t.language?.toLowerCase().startsWith('en')) ??
                    tracks[0];
                await player.enableTextTrack(target.language, target.kind);
                setCcEnabled(true);
            }
        } catch (err) {
            console.error('Vimeo toggleCaptions failed:', err);
        }
    }, []);

    /** Rewind the video by `rewindSeconds` seconds (clamped to 0). */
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
    }, [rewindSeconds]);

    /** Tear down and rebuild the iframe (used by the Retry button). */
    const handleRetry = useCallback((): void => {
        setPlayerError(null);
        setPlayerReady(false);
        setIsBuffering(false);
        setRetryToken((n) => n + 1);
    }, []);

    /**
     * Reset only the in-session completion state. Persisted "ever completed"
     * is intentionally left untouched.
     */
    const resetSessionCompletion = useCallback((): void => {
        completedRef.current = false;
        setCompleted(false);
    }, []);

    /**
     * Begin playback from the start. `play()` is invoked synchronously inside
     * the click handler so iOS Safari treats this as a direct user gesture
     * and allows audio playback.
     */
    const handleStartFromBeginning = useCallback((): void => {
        resumeSeekPendingRef.current = completedPersisted ? 0 : null;
        resetSessionCompletion();
        playerRef.current?.play().catch((err) => {
            console.error('Vimeo play failed:', err);
        });
        setStarted(true);
    }, [completedPersisted, resetSessionCompletion]);

    /** Begin playback from the saved localStorage position. */
    const handleStartFromResume = useCallback((): void => {
        if (savedProgress > 0) {
            resumeSeekPendingRef.current = savedProgress;
        }
        resetSessionCompletion();
        playerRef.current?.play().catch((err) => {
            console.error('Vimeo play failed:', err);
        });
        setStarted(true);
    }, [savedProgress, resetSessionCompletion]);

    /** Skip to 60 seconds remaining if debug is true. */
    const handleDebug = useCallback(async () => {
        const player = playerRef.current;
        if (!player) return;
        try {
            await player.setCurrentTime(duration - 60);
        } catch (err) {
            console.error('Vimeo play/pause failed:', err);
        }
    }, [duration])

    /**
     * Marks the application as downloaded for this session, persists the
     * flag to localStorage, and notifies the parent via `onDownloaded`.
     */
    const handleAppDownloaded = useCallback((): void => {
        downloadedRef.current = true;
        setDownloaded(true);
        setDownloadedPersisted(true);
        onDownloadedRef.current?.();
    }, [setDownloadedPersisted]);

    return {
        containerRef,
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
            handleStartFromBeginning,
            handleStartFromResume,
            toggleCaptions,
            rewind,
            toggleFullscreen,
            togglePlayPause,
            handleRetry,
            handleDebug,
            handleAppDownloaded
        },
    };
}