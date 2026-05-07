import { useEffect, useState, type JSX } from 'react';
import {
  Paper,
  Stack,
  Title,
  Text,
  TextInput,
  Button,
  Group,
  PinInput,
  Alert,
  Box,
  Anchor,
  rem,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import {
  IconMail,
  IconAlertCircle,
  IconCheck,
  IconClock,
} from '@tabler/icons-react';
import {
  sendVerificationCode,
  verifyCode,
  registerUser,
} from './services/emailVerification';
import { useCountdown } from './hooks/useCountdown';
import type { RegisteredUser } from '../../types/user';

/**
 * Registration flow stages.
 */
type RegistrationStep = 'email' | 'verify' | 'success';

/**
 * Props for the RegisterUser component.
 */
export interface RegisterUserProps {
  /** Callback fired when registration succeeds with the new user's id. */
  onRegistered?: (user: RegisteredUser) => void;
  /** Callback fired when the user clicks the sign-in link. */
  onSignInClick?: () => void;
  /** When true set the code timeout to 1 minute */
  debug?: boolean;
}

/**
 * Default code lifetime in milliseconds, used as a fallback when the
 * server does not return an explicit `expiresAt`.
 */
const DEFAULT_CODE_TTL_MS = 10 * 60 * 1000;
const DEBUG_CODE_TTL_MS = 60 * 1000;

/**
 * RegisterUser component.
 *
 * Provides a multi-step registration UX:
 *   1. Collect email -> send verification code via Azure Communication Services.
 *   2. Verify 6-digit code (with a live expiration countdown).
 *   3. Complete registration.
 *
 * @param {RegisterUserProps} props - Component props.
 * @returns {JSX.Element} The rendered registration form.
 */
export function RegisterUser({ onRegistered, onSignInClick, debug = false }: RegisterUserProps): JSX.Element {
  const [step, setStep] = useState<RegistrationStep>('email');
  const [verificationId, setVerificationId] = useState<string>('');
  const [code, setCode] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const { secondsLeft, expired, formatted } = useCountdown(expiresAt);

  const form = useForm({
    initialValues: { email: '' },
    validate: {
      email: (value) =>
        /^\S+@\S+\.\S+$/.test(value) ? null : 'Please enter a valid email address',
    },
  });

  /**
   * Surfaces an error message and clears the entered code when the
   * verification deadline lapses while on the verify step.
   */
  useEffect(() => {
    if (step === 'verify' && expired) {
      setCode('');
      setError('Your verification code has expired. Please request a new one.');
    }
  }, [expired, step]);

  /**
   * Handles email submission and triggers verification email dispatch.
   *
   * @param {{ email: string }} values - Form values from the email step.
   */
  const handleSendCode = async (values: { email: string }): Promise<void> => {
    setError(null);
    setLoading(true);
    try {
      const result = await sendVerificationCode(values.email);
      if (result.success && result.verificationId) {
        setVerificationId(result.verificationId);

        const ttlMs = debug ? DEBUG_CODE_TTL_MS : DEFAULT_CODE_TTL_MS;
        const serverExpiresAt = result.expiresAt;
        const effectiveExpiresAt = debug
          ? Date.now() + ttlMs
          : serverExpiresAt ?? Date.now() + ttlMs;

        setExpiresAt(effectiveExpiresAt);
        setStep('verify');

        notifications.show({
          title: debug ? 'Code sent (debug: 1 min expiry)' : 'Code sent',
          message: `A verification code was sent to ${values.email}`,
          color: 'blue',
          icon: <IconMail size={18} />,
        });
      } else {
        setError(result.message || 'Failed to send verification code.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Validates the entered code, then registers the user. Refuses to
   * submit if the client-side countdown has already expired.
   */
  const handleVerifyCode = async (): Promise<void> => {
    if (expired) {
      setError('Your verification code has expired. Please request a new one.');
      return;
    }
    if (code.length !== 6) {
      setError('Please enter the 6-digit code.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const verifyResult = await verifyCode(verificationId, code);
      if (!verifyResult.success) {
        setError(verifyResult.message || 'Invalid verification code.');
        return;
      }
      const user = await registerUser(form.values.email, verificationId);
      setStep('success');
      setExpiresAt(null);
      notifications.show({
        title: 'Welcome!',
        message: 'Your account has been created successfully.',
        color: 'green',
        icon: <IconCheck size={18} />,
      });
      onRegistered?.(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Resends the verification code to the previously entered email and
   * resets the countdown.
   */
  const handleResend = async (): Promise<void> => {
    setCode('');
    setExpiresAt(null);
    await handleSendCode({ email: form.values.email });
  };

  /**
   * Returns the colour key for the countdown text based on the
   * remaining time and expiration state.
   *
   * @returns {string} A Mantine color token.
   */
  const countdownColor = (): string => {
    if (expired) return 'red';
    if (secondsLeft < 60) return 'orange';
    return 'dimmed';
  };

  return (
    <Paper shadow="md" p="xl" radius="md" withBorder maw={460} mx="auto">
      <Stack gap="lg">
        <Box>
          <Title order={2} ta="center">
            Create your account
          </Title>
          <Text c="dimmed" size="sm" ta="center" mt={4}>
            {step === 'email' && 'Sign up with your email address'}
            {step === 'verify' && `Enter the code sent to ${form.values.email}`}
            {step === 'success' && 'Your account is ready!'}
          </Text>
        </Box>

        {error && (
          <Alert
            color="red"
            icon={<IconAlertCircle size={18} />}
            variant="light"
            withCloseButton
            onClose={() => setError(null)}
          >
            {error}
          </Alert>
        )}

        {step === 'email' && (
          <>
            <form onSubmit={form.onSubmit(handleSendCode)}>
              <Stack gap="md">
                <TextInput
                  label="Email address"
                  placeholder="you@example.com"
                  leftSection={<IconMail size={16} />}
                  required
                  size="md"
                  {...form.getInputProps('email')}
                />
                <Button type="submit" fullWidth size="md" loading={loading}>
                  Send verification code
                </Button>
              </Stack>
            </form>

            <Text ta="center" size="sm" c="dimmed">
              Already have an account?{' '}
              <Anchor component="button" type="button" onClick={onSignInClick}>
                Sign in
              </Anchor>
            </Text>
          </>
        )}

        {step === 'verify' && (
          <Stack gap="md" align="center">
            <PinInput
              length={6}
              type="number"
              size="lg"
              oneTimeCode
              value={code}
              onChange={setCode}
              disabled={expired}
              aria-label="Email verification code"
            />

            <Group gap={6} c={countdownColor()}>
              <IconClock size={16} />
              <Text size="sm">
                {expired ? 'Code expired' : `Code expires in ${formatted}`}
              </Text>
            </Group>

            <Button
              fullWidth
              size="md"
              loading={loading}
              onClick={handleVerifyCode}
              disabled={code.length !== 6 || expired}
            >
              Verify & create account
            </Button>

            <Group justify="space-between" w="100%">
              <Anchor
                size="sm"
                component="button"
                type="button"
                onClick={() => {
                  setStep('email');
                  setExpiresAt(null);
                  setCode('');
                  setError(null);
                }}
              >
                Change email
              </Anchor>
              <Anchor size="sm" component="button" type="button" onClick={handleResend}>
                {expired ? 'Send a new code' : 'Resend code'}
              </Anchor>
            </Group>
          </Stack>
        )}

        {step === 'success' && (
          <Alert
            color="green"
            icon={<IconCheck size={rem(20)} />}
            variant="light"
            title="Registration complete"
          >
            Your account has been created. You can now sign in and start using the
            application.
          </Alert>
        )}
      </Stack>
    </Paper>
  );
}