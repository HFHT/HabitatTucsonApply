import { Group } from '@mantine/core';
import type { JSX } from 'react';
import { VIDEO_ENDED_THRESHOLD_SECONDS } from '../constants';
import { ActivePlaybackControls } from './ActivePlaybackControls';
import { CompletionActions } from './CompletionActions';
import { TimeRemaining } from './TimeRemaining';

/** Props for {@link PlaybackControls}. */
export interface PlaybackControlsProps {
  completed: boolean;
  completedPersisted: boolean;
  duration: number;
  remaining: number;
  isOnline: boolean;
  hasError: boolean;
  isPaused: boolean;
  isFullscreen: boolean;
  canRewind: boolean;
  rewindSeconds: number;
  hasCaptions: boolean;
  ccEnabled: boolean;
  downloaded: boolean;
  applicationUrl: string;
  applicationFileName: string;
  onTogglePlayPause: () => void;
  onRewind: () => void;
  onToggleFullscreen: () => void;
  onToggleCaptions: () => void;
  onDebug: () => void;
  onAppDownloaded: () => void;
  onStartEnglish: () => void;
  onStartSpanish: () => void;
  /** When true (and in dev), shows the debug "Skip to End" button. */
  debug: boolean;
}

/**
 * Composite playback control bar shown after Start.
 *
 * @param {PlaybackControlsProps} props
 * @returns {JSX.Element}
 */
export function PlaybackControls({
  completed,
  completedPersisted,
  duration,
  remaining,
  isOnline,
  hasError,
  isPaused,
  isFullscreen,
  canRewind,
  rewindSeconds,
  hasCaptions,
  ccEnabled,
  downloaded,
  applicationUrl,
  applicationFileName,
  onTogglePlayPause,
  onRewind,
  onToggleFullscreen,
  onToggleCaptions,
  onDebug,
  onAppDownloaded,
  onStartEnglish,
  onStartSpanish,
  debug,
}: PlaybackControlsProps): JSX.Element {
  const showCompletionActions = completed || completedPersisted;
  const showWatchAgain = remaining < VIDEO_ENDED_THRESHOLD_SECONDS;
  const showDebug = debug;

  return (
    <>
      <Group>
        {!completed && (
          <ActivePlaybackControls
            isOnline={isOnline}
            hasError={hasError}
            isPaused={isPaused}
            isFullscreen={isFullscreen}
            canRewind={canRewind}
            rewindSeconds={rewindSeconds}
            hasCaptions={hasCaptions}
            ccEnabled={ccEnabled}
            onTogglePlayPause={onTogglePlayPause}
            onRewind={onRewind}
            onToggleFullscreen={onToggleFullscreen}
            onToggleCaptions={onToggleCaptions}
            onDebug={onDebug}
            showDebug={showDebug}
          />
        )}

        {showCompletionActions && (
          <CompletionActions
            showWatchAgain={showWatchAgain}
            isOnline={isOnline}
            hasError={hasError}
            downloaded={downloaded}
            applicationUrl={applicationUrl}
            applicationFileName={applicationFileName}
            onStartEnglish={onStartEnglish}
            onStartSpanish={onStartSpanish}
            onAppDownloaded={onAppDownloaded}
          />
        )}

        <TimeRemaining duration={duration} remaining={remaining} />
      </Group>

      {completed && <p>✅ Video completed. Thanks for watching!</p>}
    </>
  );
}