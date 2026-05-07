import { Alert, Button, Group, Stack, Text } from '@mantine/core';
import type { JSX } from 'react';

/** Props for {@link PlayerErrorAlert}. */
export interface PlayerErrorAlertProps {
  /** Error message to display. */
  message: string;
  /** True when the network is currently online (controls Retry enablement). */
  isOnline: boolean;
  /** Click handler for the Retry button. */
  onRetry: () => void;
}

/**
 * Hard-error alert with a Retry action. Disabled while offline so the user
 * can't kick off a retry that's guaranteed to fail.
 */
export function PlayerErrorAlert({
  message,
  isOnline,
  onRetry,
}: PlayerErrorAlertProps): JSX.Element {
  return (
    <Alert color='red' variant='filled' title='Video error' role='alert'>
      <Stack gap='xs'>
        <Text size='sm'>{message}</Text>
        <Group>
          <Button
            size='xs'
            variant='white'
            color='red'
            onClick={onRetry}
            disabled={!isOnline}
          >
            Retry
          </Button>
        </Group>
      </Stack>
    </Alert>
  );
}