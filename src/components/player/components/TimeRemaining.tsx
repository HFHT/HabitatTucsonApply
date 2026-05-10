import { Text } from '@mantine/core';
import type { JSX } from 'react';
import { formatTime } from '../utils/formatTime';

/** Props for {@link TimeRemaining}. */
export interface TimeRemainingProps {
  duration: number;
  remaining: number;
}

/**
 * Small live-region readout of the remaining playback time.
 *
 * @param {TimeRemainingProps} props
 * @returns {JSX.Element}
 */
export function TimeRemaining({
  duration,
  remaining,
}: TimeRemainingProps): JSX.Element {
  return (
    <Text size='sm' c='dimmed' aria-live='polite'>
      {duration > 0
        ? `Time remaining: ${formatTime(remaining)}`
        : 'Loading…'}
    </Text>
  );
}