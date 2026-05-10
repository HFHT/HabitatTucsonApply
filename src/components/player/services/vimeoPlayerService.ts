import Player from '@vimeo/player';
import type { VimeoErrorEvent, VimeoPlayer, VimeoTimeEvent } from '../types';

/**
 * Discriminated source for a Vimeo player. The SDK accepts either a numeric
 * video id or a Vimeo URL — `Player`'s public type signature is overly strict
 * about URL shape, so we cast at this boundary.
 */
type VimeoSource = { id: number } | { url: string };

/**
 * Construct a Vimeo player attached to the given container element.
 *
 * @param {HTMLElement} container - Element that will host the iframe.
 * @param {string | number} videoId - Numeric video id, numeric string, or full Vimeo URL.
 * @param {boolean} [withControls=false] - Enable native Vimeo controls.
 * @returns {VimeoPlayer}
 */
export function createVimeoPlayer(
  container: HTMLElement,
  videoId: string | number,
  withControls: boolean = false
): VimeoPlayer {
  // Treat numeric inputs (number or numeric string) as `id`, everything else
  // as a `url`. The runtime SDK accepts plain strings for `url` even though
  // its types insist on a branded `VimeoUrl` template literal.
  const source: VimeoSource =
    typeof videoId === 'number' || /^\d+$/.test(videoId)
      ? { id: Number(videoId) }
      : { url: videoId };

  return new Player(container, {
    ...source,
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
  } as ConstructorParameters<typeof Player>[1]);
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
 * Wire event handlers onto a Vimeo player and return a cleanup function.
 *
 * @param {VimeoPlayer} player - Target player.
 * @param {PlayerEventHandlers} handlers - Event callbacks.
 * @returns {() => void} Cleanup function.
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

  return (): void => {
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
 * @param {VimeoPlayer} player - Target player.
 * @param {number} target - Desired playback time (seconds).
 * @param {number} [knownDuration] - Cached duration to skip a round-trip.
 * @returns {Promise<number>} Seconds the player was actually seeked to.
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