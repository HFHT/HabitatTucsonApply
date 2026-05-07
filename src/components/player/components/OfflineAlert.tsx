import { Alert } from '@mantine/core';
import type { JSX } from 'react';

/** Props for {@link OfflineAlert}. */
export interface OfflineAlertProps {
  /** Whether the user has already started watching. */
  started: boolean;
  /** Whether the user has already finished watching. */
  completed: boolean;
}

/**
 * Banner shown while the user is offline. Adapts its message based on
 * whether playback has started.
 */
export function OfflineAlert({
  started,
  completed,
}: OfflineAlertProps): JSX.Element {
  return (
    <Alert color='red' variant='light' title='You are offline' role='status'>
      Your device has lost its internet connection.
      {started && !completed
        ? ' Playback has been paused — it will resume automatically when you’re back online.'
        : ' Reconnect to load the video.'}
    </Alert>
  );
}