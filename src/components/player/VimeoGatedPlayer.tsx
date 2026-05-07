import { Box, Stack } from '@mantine/core';
import { useLocalStorage } from '@mantine/hooks';
import { useCallback, useEffect, useRef, type JSX } from 'react';
import { BufferingOverlay } from './components/BufferingOverlay';
import { OfflineAlert } from './components/OfflineAlert';
import { PlaybackControls } from './components/PlaybackControls';
import { PlayerErrorAlert } from './components/PlayerErrorAlert';
import { PlayerSurface } from './components/PlayerSurface';
import { PreStartScreen } from './components/PreStartScreen';
import { useVimeoGatedPlayer } from './hooks/useVimeoGatedPlayer';
import type { VimeoGatedPlayerProps } from './types';
import { STORAGE_KEYS } from './constants';

/**
 * A Vimeo player that:
 *  - Accepts a tuple of [englishVideoId, spanishVideoId].
 *  - Lets the viewer pick a language via "Start Video English" or
 *    "Start Video Spanish". The chosen videoId is persisted to localStorage
 *    and restored on the next visit.
 *  - Creates the underlying iframe on mount (paused) so iOS Safari can play
 *    with audio on the user's first tap.
 *  - Only reveals the player UI after the user clicks a start button.
 *  - Hides controls so the viewer cannot change playback rate, seek, or mute.
 *  - Provides custom pause/resume, rewind, and fullscreen buttons.
 *  - Displays the time remaining in the video.
 *  - Guards against programmatic seeking forward (skip-ahead protection).
 *  - Notifies the parent via `onComplete` when the video has been fully watched.
 *  - Surfaces a "Download Application" button after completion.
 *  - Persists playback progress (per videoId) so the viewer can resume.
 *  - Persists a "completed" flag (per videoId) so future visits offer both
 *    Start (rewatch) and Download up front.
 *  - Handles network outages gracefully.
 *
 * @param {VimeoGatedPlayerProps} props
 * @returns {JSX.Element}
 */
export function VimeoGatedPlayer({
    videoIds,
    onComplete,
    onDownloaded,
    applicationUrl = '/application.pdf',
    applicationFileName = 'application.pdf',
    rewindSeconds = 10,
    debug = false,
}: VimeoGatedPlayerProps): JSX.Element {
    const [englishVideoId, spanishVideoId] = videoIds;

    /**
     * The videoId most recently chosen by this viewer. Persisted across
     * sessions so a returning viewer is restored to the same language.
     */
    const [selectedVideoId, setSelectedVideoId] = useLocalStorage<string | number>({
        key: STORAGE_KEYS.selectedVideo,
        defaultValue: englishVideoId,
        getInitialValueInEffect: true,
    });

    /**
     * Defensive normalization: if the persisted value no longer matches
     * either of the configured videoIds (e.g. the parent changed them),
     * fall back to English.
     */
    const sel = String(selectedVideoId);
    const currentVideoId = sel === String(spanishVideoId) ? spanishVideoId : englishVideoId;

    const {
        containerRef,
        started,
        playerReady,
        completed,
        completedPersisted,
        isPaused,
        isFullscreen,
        canRewind,
        duration,
        currentTime,
        isBuffering,
        playerError,
        isOnline,
        savedProgress,
        hasCaptions,
        ccEnabled,
        actions,
    } = useVimeoGatedPlayer({
        videoId: currentVideoId,
        rewindSeconds,
        onComplete,
        onDownloaded,
    });

    /**
     * When the user picks a language different from the currently loaded
     * video, the underlying player must rebuild before we can call play().
     * This ref signals the post-rebuild effect below to auto-start
     * playback as soon as the new player is ready.
     */
    const pendingStartRef = useRef<boolean>(false);

    useEffect(() => {
        if (
            pendingStartRef.current &&
            playerReady &&
            !started &&
            !playerError
        ) {
            pendingStartRef.current = false;
            actions.handleStartFromBeginning();
        }
    }, [playerReady, started, playerError, actions]);

    /**
     * Begin playback in English. If English is already the loaded video,
     * play immediately (preserving the iOS user-gesture chain). Otherwise
     * swap the videoId and let the auto-start effect kick in once the new
     * player is ready.
     */
    const handleStartEnglish = useCallback((): void => {
        if (currentVideoId === englishVideoId && playerReady) {
            actions.handleStartFromBeginning();
        } else {
            pendingStartRef.current = true;
            setSelectedVideoId(englishVideoId);
        }
    }, [
        currentVideoId,
        englishVideoId,
        playerReady,
        actions,
        setSelectedVideoId,
    ]);

    /**
     * Begin playback in Spanish. Same pattern as English: play immediately
     * if it's already loaded, otherwise swap and auto-start.
     */
    const handleStartSpanish = useCallback((): void => {
        if (currentVideoId === spanishVideoId && playerReady) {
            actions.handleStartFromBeginning();
        } else {
            pendingStartRef.current = true;
            setSelectedVideoId(spanishVideoId);
        }
    }, [
        currentVideoId,
        spanishVideoId,
        playerReady,
        actions,
        setSelectedVideoId,
    ]);

    const remaining = Math.max(0, duration - currentTime);
    const hasResume = !started && savedProgress > 0;
    const hasError = Boolean(playerError);

    return (
        <Box mt='xl'>
            <Stack gap='sm'>
                {!isOnline && (
                    <OfflineAlert started={started} completed={completed} />
                )}

                {playerError && (
                    <PlayerErrorAlert
                        message={playerError}
                        isOnline={isOnline}
                        onRetry={actions.handleRetry}
                    />
                )}

                <PlayerSurface
                    ref={containerRef}
                    started={started}
                    isFullscreen={isFullscreen}
                >
                    {started && isBuffering && !completed && <BufferingOverlay />}
                </PlayerSurface>

                {!started ? (
                    <PreStartScreen
                        isOnline={isOnline}
                        playerReady={playerReady}
                        hasError={hasError}
                        hasResume={hasResume}
                        savedProgress={savedProgress}
                        completedPersisted={completedPersisted}
                        applicationUrl={applicationUrl}
                        applicationFileName={applicationFileName}
                        onStartEnglish={handleStartEnglish}
                        onStartSpanish={handleStartSpanish}
                        onStartFromResume={actions.handleStartFromResume}
                        onAppDownloaded={actions.handleAppDownloaded}
                    />
                ) : (
                    <PlaybackControls
                        completed={completed}
                        completedPersisted={completedPersisted}
                        duration={duration}
                        remaining={remaining}
                        isOnline={isOnline}
                        hasError={hasError}
                        isPaused={isPaused}
                        isFullscreen={isFullscreen}
                        canRewind={canRewind}
                        rewindSeconds={rewindSeconds}
                        hasCaptions={hasCaptions}
                        ccEnabled={ccEnabled}
                        applicationUrl={applicationUrl}
                        applicationFileName={applicationFileName}
                        onTogglePlayPause={actions.togglePlayPause}
                        onRewind={actions.rewind}
                        onToggleFullscreen={actions.toggleFullscreen}
                        onToggleCaptions={actions.toggleCaptions}
                        onDebug={actions.handleDebug}
                        onAppDownloaded={actions.handleAppDownloaded}
                        onStartEnglish={handleStartEnglish}
                        onStartSpanish={handleStartSpanish}
                        debug={debug}
                    />
                )}
            </Stack>
        </Box>
    );
}