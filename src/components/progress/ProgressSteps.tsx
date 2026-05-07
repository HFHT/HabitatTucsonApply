import type { JSX } from 'react';
import { Box, Group, Progress, Stack, Text } from '@mantine/core';

/**
 * Props for {@link ProgressSteps}.
 */
export interface ProgressStepsProps {
  /** Ordered list of step labels. */
  steps: string[];
  /** Zero-based index of the currently active step. */
  currentStep: number;
}

/**
 * A lightweight stepper rendered with Mantine's {@link Progress} bar plus
 * a row of step labels. The active step is highlighted; completed steps
 * are coloured `blue`; pending steps are dimmed.
 *
 * The progress bar fills to `(currentStep + 1) / steps.length`, so the
 * active step is shown as "in progress" rather than fully complete.
 *
 * @param {ProgressStepsProps} props - Component props.
 * @returns {JSX.Element} The rendered progress + labels.
 */
export function ProgressSteps({ steps, currentStep }: ProgressStepsProps): JSX.Element {
  const clamped = Math.max(0, Math.min(currentStep, steps.length - 1));
  const value = ((clamped + 1) / steps.length) * 100;

  return (
    <Stack gap={6} w="100%" maw={560} mx="auto">
      <Progress value={value} size="md" radius="xl" transitionDuration={300} />
      <Group justify="space-between" gap={4} wrap="nowrap">
        {steps.map((label, index) => {
          const isActive = index === clamped;
          const isComplete = index < clamped;
          const color = isActive
            ? 'var(--mantine-color-blue-6)'
            : isComplete
              ? 'var(--mantine-color-blue-5)'
              : 'var(--mantine-color-dimmed)';
          const align: 'left' | 'right' | 'center' =
            index === 0 ? 'left' : index === steps.length - 1 ? 'right' : 'center';
          return (
            <Box key={label} style={{ flex: 1, textAlign: align }}>
              <Text
                size="xs"
                fw={isActive ? 700 : 500}
                style={{ color, whiteSpace: 'nowrap' }}
              >
                {index + 1}. {label}
              </Text>
            </Box>
          );
        })}
      </Group>
    </Stack>
  );
}