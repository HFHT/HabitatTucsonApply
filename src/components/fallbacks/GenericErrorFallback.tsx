import { IconAlertTriangle, IconRefresh } from '@tabler/icons-react';
import {
  Alert,
  Button,
  Center,
  Code,
  Container,
  Group,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import type { FallbackProps } from 'react-error-boundary';
import type { JSX } from 'react';

/**
 * Normalises an unknown thrown value into a real `Error` instance so we can
 * safely read `name`, `message` and `stack` properties from it.
 *
 * @param {unknown} error - The value thrown by a descendant component. In JS
 *   anything can be thrown (strings, objects, `null`, etc.), so the type is
 *   `unknown`.
 * @returns {Error} A proper `Error` instance describing the failure.
 */
function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'string') return new Error(error);
  try {
    return new Error(JSON.stringify(error));
  } catch {
    return new Error('Unknown error');
  }
}

/**
 * A generic fallback UI rendered by `react-error-boundary` when a descendant
 * component throws an uncaught error.
 *
 * Displays a user-friendly error message along with the underlying error
 * details (in development) and provides a button to reset the error boundary
 * so the user can attempt to recover.
 *
 * @param {FallbackProps} props - Props injected by `react-error-boundary`.
 * @param {unknown} props.error - The value that was thrown by a child
 *   component. Note that anything can be thrown in JavaScript, so this is
 *   typed as `unknown` and normalised internally via {@link toError}.
 * @param {() => void} props.resetErrorBoundary - Callback that resets the
 *   nearest error boundary, allowing the children to re-render.
 *
 * @example
 * ```tsx
 * <ErrorBoundary FallbackComponent={GenericErrorFallback}>
 *   <MyComponent />
 * </ErrorBoundary>
 * ```
 */
export function GenericErrorFallback({
  error,
  resetErrorBoundary,
}: FallbackProps): JSX.Element {
  const isDev = true;
  const normalisedError = toError(error);

  return (
    <Container size="sm" py="xl">
      <Center>
        <Stack align="center" gap="md" w="100%">
          <IconAlertTriangle size={56} color="var(--mantine-color-red-6)" />

          <Title order={2} ta="center">
            Something went wrong
          </Title>

          <Text c="dimmed" ta="center">
            An unexpected error occurred while rendering this part of the
            application. You can try again, or contact support if the problem
            persists.
          </Text>

          {isDev && (
            <Alert
              role="alert"
              variant="light"
              color="red"
              title="Error details (development only)"
              w="100%"
            >
              <Stack gap="xs">
                <Text size="sm" fw={500}>
                  {normalisedError.name}: {normalisedError.message}
                </Text>
                {normalisedError.stack && (
                  <Code block style={{ whiteSpace: 'pre-wrap' }}>
                    {normalisedError.stack}
                  </Code>
                )}
              </Stack>
            </Alert>
          )}

          <Group justify="center" mt="md">
            <Button
              leftSection={<IconRefresh size={16} />}
              onClick={resetErrorBoundary}
            >
              Try again
            </Button>
          </Group>
        </Stack>
      </Center>
    </Container>
  );
}

export default GenericErrorFallback;