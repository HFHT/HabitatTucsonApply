import type Player from '@vimeo/player';

/** Props exposed by the `<VimeoGatedPlayer />` component. */
export interface VimeoGatedPlayerProps {
  /** Two-element tuple: [englishVideoId, spanishVideoId]. 
   * The Vimeo video ID (e.g. 76979871) or full Vimeo URL.
  */
  videoIds: [string | number, string | number];
  /** Fired once when the user has watched the entire video. */
  onComplete?: () => void;
  /** Fired once when the user has pressed the download button. */
  onDownloaded?: () => void;
  /** URL to the application file users can download after completing the video. */
  applicationUrl?: string;
  /** Filename suggested when downloading the application. */
  applicationFileName?: string;
  /** Number of seconds to jump back when the rewind button is pressed. */
  rewindSeconds?: number;
  /** When true, start playback 1 minute from the end of the video (for testing). */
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