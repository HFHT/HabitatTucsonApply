import { useEffect, useRef, type MutableRefObject } from 'react';
import type { VimeoPlayer } from '../types';

/** Options for {@link useNetworkAwarePlayback}. */
export interface NetworkAwarePlaybackOptions {
  /** Current online status. */
  isOnline: boolean;
  /** Whether the user has actually started watching. */
  started: boolean;
  /** Ref pointing at the live Vimeo player. */
  playerRef: MutableRefObject<VimeoPlayer | null>;
  /** Ref tracking whether the video has already been completed. */
  completedRef: MutableRefObject<boolean>;
  /** Persist current progress immediately. */
  flushProgress: () => void;
  /** Clear any transient error UI. */
  clearError: () => void;
}

/**
 * Wire up auto-pause/auto-resume behavior around connectivity changes.
 *
 * - Going OFFLINE while playing: flush progress, remember the play state,
 *   and pause the player.
 * - Going ONLINE: clear any error message and resume playback if we paused
 *   *because of* the outage.
 *
 * @param {NetworkAwarePlaybackOptions} options
 * @returns {void}
 */
export function useNetworkAwarePlayback({
  isOnline,
  started,
  playerRef,
  completedRef,
  flushProgress,
  clearError,
}: NetworkAwarePlaybackOptions): void {
  const wasPlayingBeforeOfflineRef = useRef<boolean>(false);

  useEffect(() => {
    const player = playerRef.current;

    if (!isOnline) {
      flushProgress();

      if (!player || !started || completedRef.current) return;

      player
        .getPaused()
        .then((paused) => {
          wasPlayingBeforeOfflineRef.current = !paused;
          if (!paused) {
            player.pause().catch(() => {});
          }
        })
        .catch(() => {});
      return;
    }

    clearError();

    if (
      player &&
      started &&
      !completedRef.current &&
      wasPlayingBeforeOfflineRef.current
    ) {
      wasPlayingBeforeOfflineRef.current = false;
      player.play().catch((err) => {
        console.error('Vimeo auto-resume after reconnect failed:', err);
      });
    }
  }, [isOnline, started, flushProgress, clearError, playerRef, completedRef]);
}