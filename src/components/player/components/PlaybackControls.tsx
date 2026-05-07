import { ActionIcon, Button, Group, Text, Tooltip } from '@mantine/core';
import { IconBadgeCc } from '@tabler/icons-react';
import type { JSX } from 'react';
import { formatTime } from '../utils/formatTime';

/** Props for {@link PlaybackControls}. */
export interface PlaybackControlsProps {
    completed: boolean;
    completedPersisted: boolean;
    duration: number;
    remaining: number;
    isOnline: boolean;
    hasError: boolean;
    isPaused: boolean;
    isFullscreen: boolean;
    canRewind: boolean;
    rewindSeconds: number;
    /** Whether the video has any text tracks available. */
    hasCaptions: boolean;
    /** Whether captions are currently displayed. */
    ccEnabled: boolean;
    applicationUrl: string;
    applicationFileName: string;
    onTogglePlayPause: () => void;
    onRewind: () => void;
    onToggleFullscreen: () => void;
    /** Toggles closed captions on the underlying player. */
    onToggleCaptions: () => void;
    onDebug: () => void;
    onAppDownloaded: () => void;
    /** Restart playback in English (shown after the video ends). */
    onStartEnglish: () => void;
    /** Restart playback in Spanish (shown after the video ends). */
    onStartSpanish: () => void;
    debug: boolean;
}

/**
 * Custom playback controls rendered after Start has been clicked.
 *
 * Once the video is completed (this session) — or the viewer is re-watching a
 * previously-completed video — the active playback controls are replaced with
 * two "Watch Again" buttons (English / Spanish) plus the Download Application
 * button, so the viewer can either re-watch in either language or grab the PDF.
 *
 * @param {PlaybackControlsProps} props
 * @returns {JSX.Element}
 */
export function PlaybackControls({
    completed,
    completedPersisted,
    duration,
    remaining,
    isOnline,
    hasError,
    isPaused,
    isFullscreen,
    canRewind,
    rewindSeconds,
    hasCaptions,
    ccEnabled,
    applicationUrl,
    applicationFileName,
    onTogglePlayPause,
    onRewind,
    onToggleFullscreen,
    onToggleCaptions,
    onDebug,
    onAppDownloaded,
    onStartEnglish,
    onStartSpanish,
    debug,
}: PlaybackControlsProps): JSX.Element {
    const disableInteractive = completed || !isOnline || hasError;
    const ccDisabled = !hasCaptions || !isOnline || hasError;
    const ccLabel = ccEnabled
        ? 'Disable closed captions'
        : hasCaptions
            ? 'Enable closed captions'
            : 'Closed captions unavailable';

    /** True when the post-completion action row should be shown. */
    const showCompletionActions = completed || completedPersisted;

    /** Disable Watch Again buttons for the same reasons we disable Start. */
    const watchAgainDisabled = !isOnline || hasError;

    return (
        <>
            <Group>
                {!completed && (
                    <>
                        {debug && (
                            <Button color='red' onClick={onDebug}>
                                Skip to End
                            </Button>
                        )}
                        <Button
                            onClick={onTogglePlayPause}
                            disabled={disableInteractive}
                            aria-label={isPaused ? 'Resume video' : 'Pause video'}
                        >
                            {isPaused ? '▶ Resume' : '⏸ Pause'}
                        </Button>

                        <Button
                            variant='default'
                            onClick={onRewind}
                            disabled={!canRewind || !isOnline || hasError}
                            aria-label={`Rewind ${rewindSeconds} seconds`}
                        >
                            ⏪ Rewind {rewindSeconds}s
                        </Button>

                        <Button
                            variant='default'
                            onClick={onToggleFullscreen}
                            aria-label={
                                isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'
                            }
                        >
                            {isFullscreen ? '🡷 Exit Fullscreen' : '⛶ Fullscreen'}
                        </Button>

                        <Tooltip label={ccLabel}>
                            <ActionIcon
                                size='lg'
                                variant={ccEnabled ? 'filled' : 'default'}
                                color={ccEnabled ? 'blue' : 'gray'}
                                onClick={onToggleCaptions}
                                disabled={ccDisabled}
                                aria-label={ccLabel}
                                aria-pressed={ccEnabled}
                            >
                                <IconBadgeCc size={20} />
                            </ActionIcon>
                        </Tooltip>
                    </>
                )}

                {showCompletionActions && (
                    <>
                        {remaining < 0.5 && <>
                            <Button
                                onClick={onStartEnglish}
                                disabled={watchAgainDisabled}
                                aria-label='Watch Again English'
                            >
                                ▶ Watch Again English
                            </Button>

                            <Button
                                onClick={onStartSpanish}
                                disabled={watchAgainDisabled}
                                aria-label='Watch Again Spanish'
                            >
                                ▶ Watch Again Spanish
                            </Button>
                        </>}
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
                    </>
                )}

                <Text size='sm' c='dimmed' aria-live='polite'>
                    {duration > 0
                        ? `Time remaining: ${formatTime(remaining)}`
                        : 'Loading…'}
                </Text>
            </Group>

            {completed && <p>✅ Video completed. Thanks for watching!</p>}
        </>
    );
}