import { Box, Stack } from '@mantine/core';
import type { JSX } from 'react';
import { useCallback } from 'react';
import { BufferingOverlay } from './components/BufferingOverlay';
import { OfflineAlert } from './components/OfflineAlert';
import { PlaybackControls } from './components/PlaybackControls';
import { PlayerErrorAlert } from './components/PlayerErrorAlert';
import { PlayerSurface } from './components/PlayerSurface';
import { PreStartScreen } from './components/PreStartScreen';
import { useVimeoGatedPlayer } from './hooks/useVimeoGatedPlayer';
import type { VimeoGatedPlayerProps } from './types';

/**
 * A bilingual, gated Vimeo player. See README for full feature list.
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
  const {
    containerRef,
    started,
    playerReady,
    completed,
    completedPersisted,
    downloaded,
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
    videoIds,
    rewindSeconds,
    onComplete,
    onDownloaded,
  });

  const handleStartEnglish = useCallback(
    () => actions.startInLanguage('en'),
    [actions]
  );
  const handleStartSpanish = useCallback(
    () => actions.startInLanguage('es'),
    [actions]
  );

  const remaining = Math.max(0, duration - currentTime);
  const hasResume = !started && savedProgress > 0;
  const hasError = Boolean(playerError);

  return (
    <Box mt='xl'>
      <Stack gap='sm'>
        {!isOnline && <OfflineAlert started={started} completed={completed} />}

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
            downloaded={downloaded}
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
            downloaded={downloaded}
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