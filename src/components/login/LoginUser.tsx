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
    sendSignInCode,
    completeSignIn,
    verifyCode,
    EMAIL_NOT_REGISTERED,
} from '../register/services/emailVerification';
import { useCountdown } from '../register/hooks/useCountdown';
import type { RegisteredUser } from '../../types/user';

/** Sign-in flow stages. */
type SignInStep = 'email' | 'verify' | 'success';

/**
 * Props for the LoginUser component.
 */
export interface LoginUserProps {
    /** Optional pre-filled user (e.g. last registered) to short-circuit lookup. */
    registeredUser?: { userId: string; email: string } | null;
    /** Callback fired when authentication succeeds. */
    onAuthenticated: (user: RegisteredUser) => void;
    /** Callback fired when the user opts to switch to the registration flow. */
    onRegisterClick?: () => void;
}

/** Default fallback code lifetime, used if the server omits `expiresAt`. */
const DEFAULT_CODE_TTL_MS = 10 * 60 * 1000;

/**
 * Sign-in component.
 *
 * Step 1: collect email -> POST /auth/sign-in. If the email is not known,
 *         displays an actionable error directing the user to register.
 * Step 2: enter 6-digit code -> POST /auth/verify-code, then /auth/register
 *         (which is idempotent and returns the existing userId).
 *
 * @param {LoginUserProps} props - Component props.
 * @returns {JSX.Element} The rendered sign-in form.
 */
export default function LoginUser({
    registeredUser,
    onAuthenticated,
    onRegisterClick,
}: LoginUserProps): JSX.Element {
    const [step, setStep] = useState<SignInStep>('email');
    const [verificationId, setVerificationId] = useState<string>('');
    const [code, setCode] = useState<string>('');
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [needsRegistration, setNeedsRegistration] = useState<boolean>(false);
    const [expiresAt, setExpiresAt] = useState<number | null>(null);
    const { secondsLeft, expired, formatted } = useCountdown(expiresAt);

    const form = useForm({
        initialValues: { email: registeredUser?.email ?? '' },
        validate: {
            email: (value) =>
                /^\S+@\S+\.\S+$/.test(value) ? null : 'Please enter a valid email address',
        },
    });

    /** Surface an inline error when the countdown lapses on the verify step. */
    useEffect(() => {
        if (step === 'verify' && expired) {
            setCode('');
            setError('Your verification code has expired. Please request a new one.');
        }
    }, [expired, step]);

    /**
     * Submits the email to the sign-in endpoint and advances the flow.
     *
     * @param {{ email: string }} values - Form values from the email step.
     */
    const handleSendCode = async (values: { email: string }): Promise<void> => {
        setError(null);
        setNeedsRegistration(false);
        setLoading(true);
        try {
            const result = await sendSignInCode(values.email);

            if (!result.success) {
                if (result.code === EMAIL_NOT_REGISTERED) {
                    setNeedsRegistration(true);
                    setError(
                        result.message ||
                        'This email is not registered. Please register first.'
                    );
                } else {
                    setError(result.message || 'Failed to send verification code.');
                }
                return;
            }

            setVerificationId(result.verificationId ?? '');
            setExpiresAt(result.expiresAt ?? Date.now() + DEFAULT_CODE_TTL_MS);
            setStep('verify');
            notifications.show({
                title: 'Code sent',
                message: `A verification code was sent to ${values.email}`,
                color: 'blue',
                icon: <IconMail size={18} />,
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unexpected error.');
        } finally {
            setLoading(false);
        }
    };

    /** Verifies the entered code, completes sign-in, and notifies the parent. */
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
            const user = await completeSignIn(form.values.email, verificationId);
            setStep('success');
            setExpiresAt(null);
            notifications.show({
                title: 'Welcome back!',
                message: 'You are now signed in.',
                color: 'green',
                icon: <IconCheck size={18} />,
            });
            onAuthenticated(user);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Sign-in failed.');
        } finally {
            setLoading(false);
        }
    };

    /** Re-issues a verification code to the same email. */
    const handleResend = async (): Promise<void> => {
        setCode('');
        setExpiresAt(null);
        await handleSendCode({ email: form.values.email });
    };

    /** Mantine color token for the countdown row. */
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
                        Sign in to your account
                    </Title>
                    <Text c="dimmed" size="sm" ta="center" mt={4}>
                        {step === 'email' && 'Enter your email to receive a one-time code'}
                        {step === 'verify' && `Enter the code sent to ${form.values.email}`}
                        {step === 'success' && 'You are signed in.'}
                    </Text>
                </Box>

                {error && (
                    <Alert
                        color="red"
                        icon={<IconAlertCircle size={18} />}
                        variant="light"
                        withCloseButton
                        onClose={() => {
                            setError(null);
                            setNeedsRegistration(false);
                        }}
                    >
                        <Stack gap={6}>
                            <Text size="sm">{error}</Text>
                            {needsRegistration && onRegisterClick && (
                                <Anchor
                                    component="button"
                                    type="button"
                                    size="sm"
                                    onClick={onRegisterClick}
                                >
                                    Create an account
                                </Anchor>
                            )}
                        </Stack>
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
                            Don&apos;t have an account?{' '}
                            <Anchor component="button" type="button" onClick={onRegisterClick}>
                                Register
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
                            aria-label="Sign-in verification code"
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
                            Verify & sign in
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
                            <Anchor
                                size="sm"
                                component="button"
                                type="button"
                                onClick={handleResend}
                            >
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
                        title="Signed in"
                    >
                        You are now signed in.
                    </Alert>
                )}
            </Stack>
        </Paper>
    );
}