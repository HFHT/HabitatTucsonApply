import { useState, type JSX } from 'react';
import {
  Paper,
  Stack,
  Title,
  Text,
  TextInput,
  Button,
  Group,
  ActionIcon,
  Divider,
  Box,
  Alert,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import {
  IconMail,
  IconPhone,
  IconUser,
  IconPlus,
  IconTrash,
  IconCheck,
  IconAlertCircle,
} from '@tabler/icons-react';
import { updatePrimary } from '../register/services/emailVerification';
import type { PrimaryInfo, RegisteredUser } from '../../types/user';
import { GooglePlaceAutocomplete } from '../places/GooglePlacesAutoComplete';

/**
 * Props for {@link PrimaryInfoForm}.
 */
export interface PrimaryInfoFormProps {
  /** The currently authenticated user. */
  user: RegisteredUser;
  /** Fired with the updated user document after a successful save. */
  onSaved: (user: RegisteredUser) => void;
  /** Fired when the user clicks Cancel. */
  onCancel: () => void;
}

/**
 * Builds an initial form payload from the user's current `primary` data,
 * falling back to sensible defaults for first-time profile entry.
 *
 * @param {RegisteredUser} user - The current user document.
 * @returns {PrimaryInfo} The default form values.
 */
function buildInitialValues(user: RegisteredUser): PrimaryInfo {
  return {
    name: {
      first: user.primary?.name?.first ?? '',
      last: user.primary?.name?.last ?? '',
    },
    address: user.primary?.address ?? null,
    phoneNumbers:
      user.primary?.phoneNumbers && user.primary.phoneNumbers.length > 0
        ? [...user.primary.phoneNumbers]
        : [''],
    emailAddress: user.primary?.emailAddress ?? user.email,
  };
}

/**
 * Mantine form that captures the user's primary contact information:
 * first / last name, Google Place address, phone numbers, and email.
 * Save persists to `auth/update-primary`; Cancel calls `onCancel`.
 *
 * @param {PrimaryInfoFormProps} props - Component props.
 * @returns {JSX.Element} The rendered form.
 */
export function PrimaryInfoForm({
  user,
  onSaved,
  onCancel,
}: PrimaryInfoFormProps): JSX.Element {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<PrimaryInfo>({
    initialValues: buildInitialValues(user),
    validate: {
      name: {
        first: (v) => (v.trim().length > 0 ? null : 'First name is required'),
        last: (v) => (v.trim().length > 0 ? null : 'Last name is required'),
      },
      emailAddress: (v) =>
        /^\S+@\S+\.\S+$/.test(v) ? null : 'Please enter a valid email',
      //   phoneNumbers: {
      //     // Allow empties (they are filtered out on save) but reject
      //     // anything obviously malformed.
      //     // eslint-disable-next-line @typescript-eslint/no-unused-vars
      //     '': () => null,
      //   },
    },
  });

  /**
   * Submits the form payload to the backend.
   *
   * @param {PrimaryInfo} values - The validated form values.
   */
  const handleSubmit = async (values: PrimaryInfo): Promise<void> => {
    setError(null);
    setLoading(true);
    try {
      const cleaned: PrimaryInfo = {
        ...values,
        phoneNumbers: values.phoneNumbers
          .map((p) => p.trim())
          .filter((p) => p.length > 0),
      };
      const updated = await updatePrimary(user.userId, cleaned);
      notifications.show({
        title: 'Profile saved',
        message: 'Your information has been updated.',
        color: 'green',
        icon: <IconCheck size={18} />,
      });
      onSaved(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save profile.');
    } finally {
      setLoading(false);
    }
  };

  const phoneFields = form.values.phoneNumbers.map((_, index) => (
    <Group key={index} gap="xs" align="flex-end">
      <TextInput
        flex={1}
        label={index === 0 ? 'Phone numbers' : undefined}
        placeholder="+1 555 123 4567"
        leftSection={<IconPhone size={16} />}
        {...form.getInputProps(`phoneNumbers.${index}`)}
      />
      <ActionIcon
        variant="light"
        color="red"
        size="lg"
        onClick={() => form.removeListItem('phoneNumbers', index)}
        disabled={form.values.phoneNumbers.length === 1}
        aria-label="Remove phone number"
      >
        <IconTrash size={16} />
      </ActionIcon>
    </Group>
  ));
  const isUpdate = Boolean(user.primary);
  return (
    <Paper shadow="md" p="xl" radius="md" withBorder maw={560} mx="auto">
      <Stack gap="lg">
        <Box>
          <Title order={2} ta="center">
            {isUpdate ? 'Review your information' : 'Tell us about yourself'}
          </Title>
          <Text c="dimmed" size="sm" ta="center" mt={4}>
            {isUpdate
              ? 'Confirm or update your details below.'
              : 'Provide your primary contact details. You can update these later.'}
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

        <form onSubmit={form.onSubmit(handleSubmit)}>
          <Stack gap="md">
            <Group grow>
              <TextInput
                label="First name"
                placeholder="Jane"
                leftSection={<IconUser size={16} />}
                required
                {...form.getInputProps('name.first')}
              />
              <TextInput
                label="Last name"
                placeholder="Doe"
                required
                {...form.getInputProps('name.last')}
              />
            </Group>

            <GooglePlaceAutocomplete
              label="Address"
              value={form.values.address}
              onChange={(place) => form.setFieldValue('address', place)}
            />

            <Stack gap="xs">
              {phoneFields}
              <Button
                variant="light"
                size="xs"
                leftSection={<IconPlus size={14} />}
                onClick={() => form.insertListItem('phoneNumbers', '')}
              >
                Add another phone number
              </Button>
            </Stack>

            <TextInput
              label="Email address"
              placeholder="you@example.com"
              leftSection={<IconMail size={16} />}
              required
              {...form.getInputProps('emailAddress')}
            />

            <Divider my="xs" />

            <Group justify="flex-end">
              <Button variant="default" onClick={onCancel} disabled={loading}>
                {isUpdate ? 'Looks Good' : 'Cancel'}
              </Button>
              <Button type="submit" loading={loading}>
                {isUpdate ? 'Update' : 'Save'}
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Paper>
  );
}