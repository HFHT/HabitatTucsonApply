import { ActionIcon, Button, Tooltip } from '@mantine/core';
import {
  IconBadgeCc,
  IconMaximize,
  IconMinimize,
  IconPlayerPause,
  IconPlayerPlay,
  IconRewindBackward10,
} from '@tabler/icons-react';
import type { JSX } from 'react';

/** Props for {@link ActivePlaybackControls}. */
export interface ActivePlaybackControlsProps {
  isOnline: boolean;
  hasError: boolean;
  isPaused: boolean;
  isFullscreen: boolean;
  canRewind: boolean;
  rewindSeconds: number;
  hasCaptions: boolean;
  ccEnabled: boolean;
  onTogglePlayPause: () => void;
  onRewind: () => void;
  onToggleFullscreen: () => void;
  onToggleCaptions: () => void;
  onDebug?: () => void;
  /** When true, exposes a "Skip to End" button for testing. */
  showDebug: boolean;
}

/**
 * The pause/resume/rewind/fullscreen/CC controls shown during playback.
 *
 * @param {ActivePlaybackControlsProps} props
 * @returns {JSX.Element}
 */
export function ActivePlaybackControls({
  isOnline,
  hasError,
  isPaused,
  isFullscreen,
  canRewind,
  rewindSeconds,
  hasCaptions,
  ccEnabled,
  onTogglePlayPause,
  onRewind,
  onToggleFullscreen,
  onToggleCaptions,
  onDebug,
  showDebug,
}: ActivePlaybackControlsProps): JSX.Element {
  const interactiveDisabled = !isOnline || hasError;
  const ccDisabled = !hasCaptions || interactiveDisabled;
  const ccLabel = ccEnabled
    ? 'Disable closed captions'
    : hasCaptions
      ? 'Enable closed captions'
      : 'Closed captions unavailable';

  return (
    <>
      {showDebug && onDebug && (
        <Button color='red' onClick={onDebug}>
          Skip to End
        </Button>
      )}

      <Button
        leftSection={
          isPaused ? <IconPlayerPlay size={16} /> : <IconPlayerPause size={16} />
        }
        onClick={onTogglePlayPause}
        disabled={interactiveDisabled}
        aria-label={isPaused ? 'Resume video' : 'Pause video'}
      >
        {isPaused ? 'Resume' : 'Pause'}
      </Button>

      <Button
        variant='default'
        leftSection={<IconRewindBackward10 size={16} />}
        onClick={onRewind}
        disabled={!canRewind || interactiveDisabled}
        aria-label={`Rewind ${rewindSeconds} seconds`}
      >
        Rewind {rewindSeconds}s
      </Button>

      <Button
        variant='default'
        leftSection={
          isFullscreen ? <IconMinimize size={16} /> : <IconMaximize size={16} />
        }
        onClick={onToggleFullscreen}
        aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
      >
        {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
      </Button>

      <Tooltip label={ccLabel} disabled={ccDisabled}>
        <ActionIcon
          size='lg'
          variant={ccEnabled ? 'filled' : 'default'}
          color={ccEnabled ? 'blue' : 'gray'}
          onClick={onToggleCaptions}
          disabled={ccDisabled}
          aria-label={ccLabel}
          aria-pressed={ccEnabled}
        >
          <IconBadgeCc size={20} />
        </ActionIcon>
      </Tooltip>
    </>
  );
}