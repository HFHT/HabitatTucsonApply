import { Box, Group, Loader, Text } from '@mantine/core';
import type { JSX } from 'react';

/**
 * Semi-transparent overlay shown over the player while it is buffering.
 */
export function BufferingOverlay(): JSX.Element {
  return (
    <Box
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.45)',
        pointerEvents: 'none',
      }}
      aria-live='polite'
    >
      <Group gap='xs'>
        <Loader color='white' size='sm' />
        <Text c='white' size='sm'>
          Buffering…
        </Text>
      </Group>
    </Box>
  );
}