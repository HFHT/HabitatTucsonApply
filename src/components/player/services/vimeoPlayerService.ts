import Player from '@vimeo/player';
import type { VimeoErrorEvent, VimeoPlayer, VimeoTimeEvent } from '../types';

/**
 * Construct a Vimeo player attached to the given container element.
 *
 * When `withControls` is `false` (the default), the player is rendered
 * without native controls / keyboard / PiP — the gated-playback case.
 *
 * When `withControls` is `true`, the full Vimeo control bar is shown so
 * the viewer can scrub, fast-forward, rewind, and change playback speed.
 * This is used once the video has been completed (in this session or a
 * prior one) so re-watching is unrestricted.
 *
 * @param {HTMLElement} container - Element that will host the iframe.
 * @param {string | number} videoId - Vimeo video id or URL.
 * @param {boolean} [withControls=false] - Enable native Vimeo controls.
 * @returns {VimeoPlayer} The new player instance.
 */
export function createVimeoPlayer(
  container: HTMLElement,
  videoId: string | number,
  withControls: boolean = false
): VimeoPlayer {
  return new Player(container, {
    id: videoId as number,
    controls: withControls,
    autoplay: false,
    muted: false,
    keyboard: withControls,
    pip: withControls,
    playsinline: true,
    responsive: true,
    title: false,
    byline: false,
    portrait: false,
  });
}

/** Set of handlers wired by {@link attachPlayerEventHandlers}. */
export interface PlayerEventHandlers {
  onTimeUpdate: (data: VimeoTimeEvent) => void;
  onSeeked: (data: VimeoTimeEvent) => void;
  onEnded: () => void;
  onPlay: () => void;
  onPause: () => void;
  onError: (data: VimeoErrorEvent) => void;
  onBufferStart: () => void;
  onBufferEnd: () => void;
}

/**
 * Wire event handlers onto a Vimeo player and return a cleanup function
 * that removes them.
 *
 * @param {VimeoPlayer} player - The target player.
 * @param {PlayerEventHandlers} handlers - Event callbacks.
 * @returns {() => void} A cleanup function.
 */
export function attachPlayerEventHandlers(
  player: VimeoPlayer,
  handlers: PlayerEventHandlers
): () => void {
  player.on('timeupdate', handlers.onTimeUpdate);
  player.on('seeked', handlers.onSeeked);
  player.on('ended', handlers.onEnded);
  player.on('play', handlers.onPlay);
  player.on('pause', handlers.onPause);
  player.on('error', handlers.onError);
  player.on('bufferstart', handlers.onBufferStart);
  player.on('bufferend', handlers.onBufferEnd);

  return () => {
    player.off('timeupdate', handlers.onTimeUpdate);
    player.off('seeked', handlers.onSeeked);
    player.off('ended', handlers.onEnded);
    player.off('play', handlers.onPlay);
    player.off('pause', handlers.onPause);
    player.off('error', handlers.onError);
    player.off('bufferstart', handlers.onBufferStart);
    player.off('bufferend', handlers.onBufferEnd);
  };
}

/**
 * Safely seek a player to a target second, clamped to `[0, duration - 1]`.
 *
 * @param {VimeoPlayer} player - The target player.
 * @param {number} target - Desired playback time in seconds.
 * @param {number} [knownDuration] - Cached duration to avoid an extra round-trip.
 * @returns {Promise<number>} The seconds the player was actually seeked to.
 */
export async function safeSeek(
  player: VimeoPlayer,
  target: number,
  knownDuration?: number
): Promise<number> {
  const duration = knownDuration ?? (await player.getDuration());
  const safeTarget = Math.min(Math.max(0, target), Math.max(0, duration - 1));
  await player.setCurrentTime(safeTarget);
  return safeTarget;
}