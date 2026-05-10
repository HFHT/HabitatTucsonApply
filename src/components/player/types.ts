import type Player from '@vimeo/player';

/** Viewer language selection. */
export type Language = 'en' | 'es';

/** Props exposed by the `<VimeoGatedPlayer />` component. */
export interface VimeoGatedPlayerProps {
  /**
   * Two-element tuple: `[englishVideoId, spanishVideoId]`.
   * Each entry is a numeric Vimeo video id (e.g. `76979871`) or a full URL.
   */
  videoIds: [string | number, string | number];
  /** Fired once when the user has watched the entire video. */
  onComplete?: () => void;
  /** Fired once when the user presses the download button. */
  onDownloaded?: () => void;
  /** URL to the application file users can download after completing. */
  applicationUrl?: string;
  /** Filename suggested when downloading the application. */
  applicationFileName?: string;
  /** Number of seconds the rewind button jumps back. */
  rewindSeconds?: number;
  /**
   * When true (and in dev), exposes a "Skip to End" button for testing.
   * Has no effect in production builds.
   */
  debug?: boolean;
}

/** Payload of Vimeo `timeupdate` / `seeked` events. */
export interface VimeoTimeEvent {
  seconds: number;
  percent: number;
  duration: number;
}

/** Payload of Vimeo `error` events. */
export interface VimeoErrorEvent {
  name?: string;
  message?: string;
  method?: string;
}

/** Convenient alias for the SDK player instance. */
export type VimeoPlayer = Player;