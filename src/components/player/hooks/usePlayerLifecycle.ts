import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { TextTrackChangeEvent } from '@vimeo/player';
import {
  PLAYER_LOAD_ERROR_MESSAGE,
  PLAYER_READY_TIMEOUT_MS,
} from '../constants';
import {
  attachPlayerEventHandlers,
  createVimeoPlayer,
  type PlayerEventHandlers,
} from '../services/vimeoPlayerService';
import type { VimeoPlayer } from '../types';

/** Options for {@link usePlayerLifecycle}. */
export interface PlayerLifecycleOptions extends PlayerEventHandlers {
  /** Container element where the iframe will be mounted. */
  containerRef: RefObject<HTMLDivElement | null>;
  /** Vimeo video id or URL. */
  videoId: string | number;
  /** Whether to enable native Vimeo controls (post-completion mode). */
  withControls: boolean;
  /** Fired once the SDK reports the duration. */
  onDurationKnown: (duration: number) => void;
  /** Fired once the SDK reports its text tracks. */
  onTracksKnown: (hasCaptions: boolean, ccEnabled: boolean) => void;
  /** Fired when a text-track change happens (e.g. user toggles native CC). */
  onTextTrackChange: (data: TextTrackChangeEvent) => void;
}

/** Return shape of {@link usePlayerLifecycle}. */
export interface PlayerLifecycleApi {
  /** Live player ref (null between mounts). */
  playerRef: RefObject<VimeoPlayer | null>;
  /** True when SDK reports ready. */
  ready: boolean;
  /** Human-readable error or null. */
  error: string | null;
  /** Clear the error string. */
  clearError: () => void;
  /** Set an external error (e.g. from the `error` event). */
  setError: (message: string) => void;
  /** Force-rebuild the player (used by Retry). */
  retry: () => void;
}

/**
 * Owns the Vimeo player's lifecycle: creation, ready/error state,
 * event-handler attachment, and teardown. Event handlers are captured by
 * ref so updating them does not rebuild the player.
 *
 * @param {PlayerLifecycleOptions} options
 * @returns {PlayerLifecycleApi}
 */
export function usePlayerLifecycle(
  options: PlayerLifecycleOptions
): PlayerLifecycleApi {
  const {
    containerRef,
    videoId,
    withControls,
    onDurationKnown,
    onTracksKnown,
    onTextTrackChange,
    ...eventHandlers
  } = options;

  const playerRef = useRef<VimeoPlayer | null>(null);
  const [ready, setReady] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState<number>(0);

  // Capture all callbacks in a ref so we can re-read them inside the
  // effect without re-running the effect (and rebuilding the player).
  const handlersRef = useRef({
    ...eventHandlers,
    onDurationKnown,
    onTracksKnown,
    onTextTrackChange,
  });
  useEffect(() => {
    handlersRef.current = {
      ...eventHandlers,
      onDurationKnown,
      onTracksKnown,
      onTextTrackChange,
    };
  });

  useEffect(() => {
    if (!containerRef.current) return;

    let cancelled = false;
    const player = createVimeoPlayer(
      containerRef.current,
      videoId,
      withControls
    );
    playerRef.current = player;

    let readyTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      if (cancelled) return;
      readyTimer = null;
      setError(PLAYER_LOAD_ERROR_MESSAGE);
    }, PLAYER_READY_TIMEOUT_MS);

    player
      .ready()
      .then(() => {
        if (cancelled) return;
        if (readyTimer) {
          clearTimeout(readyTimer);
          readyTimer = null;
        }
        setReady(true);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Vimeo player.ready() failed:', err);
        setError(PLAYER_LOAD_ERROR_MESSAGE);
      });

    player
      .getDuration()
      .then((d) => !cancelled && handlersRef.current.onDurationKnown(d))
      .catch(() => {});

    player
      .getTextTracks()
      .then((tracks) => {
        if (cancelled) return;
        const hasTracks = Array.isArray(tracks) && tracks.length > 0;
        const showing = hasTracks
          ? tracks.find((t) => t.mode === 'showing')
          : undefined;
        handlersRef.current.onTracksKnown(hasTracks, Boolean(showing));
      })
      .catch(() => {});

    const handleTextTrackChange = (data: TextTrackChangeEvent): void =>
      handlersRef.current.onTextTrackChange(data);
    player.on('texttrackchange', handleTextTrackChange);

    const detachHandlers = attachPlayerEventHandlers(player, {
      onTimeUpdate: (d) => handlersRef.current.onTimeUpdate(d),
      onSeeked: (d) => handlersRef.current.onSeeked(d),
      onEnded: () => handlersRef.current.onEnded(),
      onPlay: () => handlersRef.current.onPlay(),
      onPause: () => handlersRef.current.onPause(),
      onError: (d) => handlersRef.current.onError(d),
      onBufferStart: () => handlersRef.current.onBufferStart(),
      onBufferEnd: () => handlersRef.current.onBufferEnd(),
    });

    return () => {
      cancelled = true;
      if (readyTimer) clearTimeout(readyTimer);
      detachHandlers();
      player.off('texttrackchange', handleTextTrackChange);

      // Null the ref synchronously, then fire-and-forget the destroy.
      const p = playerRef.current;
      playerRef.current = null;
      p?.destroy().catch(() => {});

      setReady(false);
    };
  }, [containerRef, videoId, withControls, retryToken]);

  return {
    playerRef,
    ready,
    error,
    clearError: useCallback(() => setError(null), []),
    setError: useCallback((message: string) => setError(message), []),
    retry: useCallback(() => {
      setError(null);
      setReady(false);
      setRetryToken((n) => n + 1);
    }, []),
  };
}