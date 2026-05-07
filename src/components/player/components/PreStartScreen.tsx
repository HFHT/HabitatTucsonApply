import { Button, Group, Stack, Text } from '@mantine/core';
import type { JSX } from 'react';
import { formatTime } from '../utils/formatTime';

/** Props for {@link PreStartScreen}. */
export interface PreStartScreenProps {
    isOnline: boolean;
    playerReady: boolean;
    hasError: boolean;
    hasResume: boolean;
    savedProgress: number;
    completedPersisted: boolean;
    applicationUrl: string;
    applicationFileName: string;
    /** Fires when the viewer wants to start (or restart) the English video. */
    onStartEnglish: () => void;
    /** Fires when the viewer wants to start (or restart) the Spanish video. */
    onStartSpanish: () => void;
    /** Fires when the viewer wants to resume the currently selected video. */
    onStartFromResume: () => void;
    /** Fires when the viewer clicks the Download Application button. */
    onAppDownloaded: () => void;
}

/**
 * Pre-playback screen shown before the user clicks Start.
 *
 * - First visit: "Start Video English" and "Start Video Spanish" buttons,
 *   plus Resume if there is saved progress for the currently selected video.
 * - Returning visit after completion of the currently selected video:
 *   the Start buttons become "Watch X Again" and the Download Application
 *   button is shown.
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
     * Renders the same status text on both language buttons (Offline /
     * Loading…) so the disabled reason is visible regardless of which one
     * the viewer was about to click.
     *
     * @param {string} label - The default action label.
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
                    onClick={onStartEnglish}
                    disabled={startDisabled}
                    aria-label={englishLabel}
                >
                    {renderButtonLabel(englishLabel)}
                </Button>

                <Button
                    onClick={onStartSpanish}
                    disabled={startDisabled}
                    aria-label={spanishLabel}
                >
                    {renderButtonLabel(spanishLabel)}
                </Button>

                {hasResume && (
                    <Button
                        color='blue'
                        variant='filled'
                        disabled={startDisabled}
                        onClick={onStartFromResume}
                        aria-label={`Resume video at ${formatTime(savedProgress)}`}
                    >
                        ▶ Resume at {formatTime(savedProgress)}
                    </Button>
                )}

                {completedPersisted && (
                    <Button
                        component='a'
                        href={applicationUrl}
                        download={applicationFileName}
                        color='green'
                        aria-label='Download application'
                        onClick={onAppDownloaded}
                    >
                        ⬇ Download Application
                    </Button>
                )}
            </Group>
        </Stack>
    );
}