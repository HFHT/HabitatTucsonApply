/** Common prefix for all localStorage keys owned by this component. */
const PREFIX = 'vimeo-gated-player';

/**
 * How long (ms) to wait for the Vimeo SDK to report the player ready before
 * treating it as a load failure (most likely caused by no network).
 */
export const PLAYER_READY_TIMEOUT_MS = 15_000;

/** Minimum interval (ms) between writes of playback progress to localStorage. */
export const PROGRESS_SAVE_THROTTLE_MS = 1000;

/**
 * Tolerance (seconds) above the last-known time before we consider a `seeked`
 * event to be a forward-skip attempt and revert it.
 */
export const SKIP_AHEAD_TOLERANCE_SECONDS = 0.5;

/**
 * When the remaining time falls below this (seconds), we consider the video
 * "at the end" for the purposes of swapping in the Watch-Again actions.
 */
export const VIDEO_ENDED_THRESHOLD_SECONDS = 0.7;

/** Seconds before the end where the debug "Skip to End" button jumps to. */
export const DEBUG_SKIP_OFFSET_SECONDS = 60;

/** Generic error message shown when the player can't be loaded. */
export const PLAYER_LOAD_ERROR_MESSAGE =
  'Could not load the video. Please check your internet connection and tap Retry.';

/**
 * Centralized localStorage keys.
 *
 * Format:
 *   - Global keys:    `vimeo-gated-player:<name>`
 *   - Per-video keys: `vimeo-gated-player:<videoId>:<name>`
 */
export const STORAGE_KEYS = {
  /** Persists the language the viewer last chose. */
  selectedLanguage: `${PREFIX}:selected-language`,
  /** Persists whether the application has ever been downloaded for a video. */
  downloaded: (id: string | number): string => `${PREFIX}:${id}:downloaded`,
  /** Persists the last playback position (seconds) for a video. */
  progress: (id: string | number): string => `${PREFIX}:${id}:progress`,
  /** Persists whether the video has ever been completed. */
  completed: (id: string | number): string => `${PREFIX}:${id}:completed`,
} as const;