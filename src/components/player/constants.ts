/** Prefix used for the localStorage key that stores playback progress. */
export const STORAGE_KEY_PREFIX = 'vimeo-gated-player:';

/** Suffix appended to the per-video key to store the persisted completion flag. */
export const COMPLETED_KEY_SUFFIX = ':completed';

/**
 * How long (ms) to wait for the Vimeo SDK to report the player ready before
 * treating it as a load failure (most likely caused by no network).
 */
export const PLAYER_READY_TIMEOUT_MS = 15_000;

/** Minimum interval (ms) between writes of playback progress to localStorage. */
export const PROGRESS_SAVE_THROTTLE_MS = 1000;

/** Generic error message shown when the player can't be loaded. */
export const PLAYER_LOAD_ERROR_MESSAGE =
  'Could not load the video. Please check your internet connection and tap Retry.';

export const STORAGE_KEYS = {
  selectedVideo: 'vimeo-selected-video-id',
  downloaded: (id: string | number) => `vimeo-downloaded-${id}`,
  progress: (id: string | number) => `vimeo-progress-${id}`,
  completed: (id: string | number) => `vimeo-completed-${id}`,
} as const;