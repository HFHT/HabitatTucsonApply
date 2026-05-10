import { Button, Group, Stack, Text } from '@mantine/core';
import { IconPlayerPlay } from '@tabler/icons-react';
import type { JSX } from 'react';
import { formatTime } from '../utils/formatTime';
import { DownloadApplicationButton } from './DownloadApplicationButton';

/** Props for {@link PreStartScreen}. */
export interface PreStartScreenProps {
  isOnline: boolean;
  playerReady: boolean;
  hasError: boolean;
  hasResume: boolean;
  savedProgress: number;
  completedPersisted: boolean;
  downloaded: boolean;
  applicationUrl: string;
  applicationFileName: string;
  onStartEnglish: () => void;
  onStartSpanish: () => void;
  onStartFromResume: () => void;
  onAppDownloaded: () => void;
}

/**
 * Pre-playback screen shown before the user clicks Start.
 *
 * @param {PreStartScreenProps} props
 * @returns {JSX.Element}
 */
export function PreStartScreen({
  isOnline,
  playerReady,
  hasError,
  hasResume,
  savedProgress,
  completedPersisted,
  downloaded,
  applicationUrl,
  applicationFileName,
  onStartEnglish,
  onStartSpanish,
  onStartFromResume,
  onAppDownloaded,
}: PreStartScreenProps): JSX.Element {
  const startDisabled = !playerReady || !isOnline || hasError;

  const englishLabel = completedPersisted
    ? 'Watch English Again'
    : 'Start Video English';
  const spanishLabel = completedPersisted
    ? 'Watch Spanish Again'
    : 'Start Video Spanish';

  /**
   * Returns a status label when the player isn't yet usable.
   *
   * @param {string} label - Default action label.
   * @returns {string}
   */
  const renderButtonLabel = (label: string): string => {
    if (!isOnline) return 'Offline';
    if (!playerReady) return 'Loading…';
    return label;
  };

  return (
    <Stack gap='xs'>
      {completedPersisted && (
        <Text size='sm' c='dimmed'>
          {hasResume
            ? `✅ You’ve already completed this video. Resume your re-watch at ${formatTime(savedProgress)}, start over, or download the application below.`
            : '✅ You’ve already completed this video. You can re-watch it or download the application below.'}
        </Text>
      )}

      <Group>
        <Button
          leftSection={<IconPlayerPlay size={16} />}
          onClick={onStartEnglish}
          disabled={startDisabled}
          loading={!playerReady}
          aria-label={englishLabel}
        >
          {renderButtonLabel(englishLabel)}
        </Button>

        <Button
          leftSection={<IconPlayerPlay size={16} />}
          onClick={onStartSpanish}
          disabled={startDisabled}
          loading={!playerReady}
          aria-label={spanishLabel}
        >
          {renderButtonLabel(spanishLabel)}
        </Button>

        {hasResume && (
          <Button
            color='blue'
            variant='filled'
            leftSection={<IconPlayerPlay size={16} />}
            disabled={startDisabled}
            onClick={onStartFromResume}
            aria-label={`Resume video at ${formatTime(savedProgress)}`}
          >
            Resume at {formatTime(savedProgress)}
          </Button>
        )}

        {completedPersisted && (
          <DownloadApplicationButton
            applicationUrl={applicationUrl}
            applicationFileName={applicationFileName}
            downloaded={downloaded}
            onAppDownloaded={onAppDownloaded}
          />
        )}
      </Group>
    </Stack>
  );
}