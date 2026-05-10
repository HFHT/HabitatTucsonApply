import { Button } from '@mantine/core';
import { IconPlayerPlay } from '@tabler/icons-react';
import type { JSX } from 'react';
import { DownloadApplicationButton } from './DownloadApplicationButton';

/** Props for {@link CompletionActions}. */
export interface CompletionActionsProps {
  /** True when the video is at/near the very end (show Watch Again). */
  showWatchAgain: boolean;
  isOnline: boolean;
  hasError: boolean;
  /** True after the user has pressed Download (this session or before). */
  downloaded: boolean;
  applicationUrl: string;
  applicationFileName: string;
  onStartEnglish: () => void;
  onStartSpanish: () => void;
  onAppDownloaded: () => void;
}

/**
 * Post-completion action row: Watch Again (EN/ES) + Download.
 *
 * @param {CompletionActionsProps} props
 * @returns {JSX.Element}
 */
export function CompletionActions({
  showWatchAgain,
  isOnline,
  hasError,
  downloaded,
  applicationUrl,
  applicationFileName,
  onStartEnglish,
  onStartSpanish,
  onAppDownloaded,
}: CompletionActionsProps): JSX.Element {
  const watchAgainDisabled = !isOnline || hasError;

  return (
    <>
      {showWatchAgain && (
        <>
          <Button
            leftSection={<IconPlayerPlay size={16} />}
            onClick={onStartEnglish}
            disabled={watchAgainDisabled}
            aria-label='Watch Again English'
          >
            Watch Again English
          </Button>
          <Button
            leftSection={<IconPlayerPlay size={16} />}
            onClick={onStartSpanish}
            disabled={watchAgainDisabled}
            aria-label='Watch Again Spanish'
          >
            Watch Again Spanish
          </Button>
        </>
      )}

      <DownloadApplicationButton
        applicationUrl={applicationUrl}
        applicationFileName={applicationFileName}
        downloaded={downloaded}
        onAppDownloaded={onAppDownloaded}
      />
    </>
  );
}