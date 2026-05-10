// import { Button, type ButtonProps } from '@mantine/core';
// import { IconDownload } from '@tabler/icons-react';
// import type { JSX, MouseEvent } from 'react';
// import { useCallback } from 'react';

// /** Props for {@link DownloadApplicationButton}. */
// export interface DownloadApplicationButtonProps
//   extends Omit<ButtonProps, 'onClick' | 'children' | 'component'> {
//   /** URL of the application file (e.g. /application.pdf). */
//   applicationUrl: string;
//   /** Suggested filename for the saved file (ignored by iOS Safari). */
//   applicationFileName: string;
//   /** True after the user has pressed Download at least once. */
//   downloaded: boolean;
//   /** Notify parent that a download was initiated. */
//   onAppDownloaded: () => void;
// }

// /**
//  * Detects iOS / iPadOS (including iPad reporting as desktop Safari).
//  *
//  * @returns {boolean} True if running on an iOS or iPadOS device.
//  */
// function isIosLike(): boolean {
//   if (typeof navigator === 'undefined') return false;
//   const ua = navigator.userAgent;
//   const platform = navigator.platform ?? '';
//   const iPadOsAsDesktop =
//     platform === 'MacIntel' && navigator.maxTouchPoints > 1;
//   return /iPad|iPhone|iPod/.test(ua) || iPadOsAsDesktop;
// }

// /**
//  * Shared "Download Application" button.
//  *
//  * Why this is not `<Button component='a' download>`:
//  *  - iOS Safari ignores the `download` attribute on cross-origin (and most
//  *    same-origin) anchors and instead routes the click into its native PDF
//  *    preview / share sheet. Because the click is intercepted at the OS
//  *    level, the Mantine `<Button>` never receives a clean pointerup, and
//  *    its `:active` / `:focus-visible` state gets "stuck" until the user
//  *    taps somewhere else. Effectively the native handler takes over and
//  *    can't be cleared.
//  *
//  * Instead we render a plain `<Button>` and, on click, build a transient
//  * `<a>` element, click it, and remove it. We also explicitly `blur()` the
//  * button so no focus/active state lingers when iOS hands control back.
//  *
//  * @param {DownloadApplicationButtonProps} props
//  * @returns {JSX.Element}
//  */
// export function DownloadApplicationButton({
//   applicationUrl,
//   applicationFileName,
//   downloaded,
//   onAppDownloaded,
//   color = 'green',
//   ...rest
// }: DownloadApplicationButtonProps): JSX.Element {
//   const handleClick = useCallback(
//     (event: MouseEvent<HTMLButtonElement>) => {
//       // Drop focus/active state immediately so iOS can't leave the
//       // button visually "stuck" after its native handler dismisses.
//       event.currentTarget.blur();

//       const ios = isIosLike();
//       const anchor = document.createElement('a');
//       anchor.href = applicationUrl;
//       anchor.rel = 'noopener noreferrer';

//       if (ios) {
//         // iOS ignores `download`; force a new browsing context so the
//         // PDF preview doesn't replace our app, and so returning to the
//         // tab leaves our UI intact.
//         anchor.target = '_blank';
//       } else {
//         anchor.download = applicationFileName;
//       }

//       anchor.style.display = 'none';
//       document.body.appendChild(anchor);
//       anchor.click();
//       document.body.removeChild(anchor);

//       onAppDownloaded();
//     },
//     [applicationUrl, applicationFileName, onAppDownloaded]
//   );

//   return (
//     <Button
//       color={color}
//       leftSection={<IconDownload size={16} />}
//       aria-label={
//         downloaded ? 'Application downloaded' : 'Download application'
//       }
//       onClick={handleClick}
//       {...rest}
//     >
//       {downloaded ? 'Downloaded ✓ (download again)' : 'Download Application'}
//     </Button>
//   );
// }


import { Button, type ButtonProps } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import type { JSX, MouseEvent } from 'react';
import { useCallback, useState } from 'react';

/** Props for {@link DownloadApplicationButton}. */
export interface DownloadApplicationButtonProps
  extends Omit<ButtonProps, 'onClick' | 'children' | 'component' | 'loading'> {
  /** URL of the application file (Azure Blob SAS URL). */
  applicationUrl: string;
  /** Suggested filename for the saved file. */
  applicationFileName: string;
  /** True after the user has pressed Download at least once. */
  downloaded: boolean;
  /** Notify parent that a download was initiated. */
  onAppDownloaded: () => void;
}

/**
 * Download button that bypasses the server's Content-Disposition entirely.
 *
 * The PDF is fetched as bytes, re-wrapped as `application/octet-stream`,
 * and exposed via a same-origin `blob:` URL. Because the URL is now
 * same-origin and the MIME type is generic-binary, every browser treats
 * the click as a file save instead of an inline preview, no matter what
 * headers Azure sends.
 *
 * @param {DownloadApplicationButtonProps} props
 * @returns {JSX.Element}
 */
export function DownloadApplicationButton({
  applicationUrl,
  applicationFileName,
  downloaded,
  onAppDownloaded,
  color = 'green',
  ...rest
}: DownloadApplicationButtonProps): JSX.Element {
  const [busy, setBusy] = useState(false);

  const handleClick = useCallback(
    async (event: MouseEvent<HTMLButtonElement>) => {
      event.currentTarget.blur();
      if (busy) return;

      setBusy(true);
      let objectUrl: string | null = null;

      try {
        const response = await fetch(applicationUrl, {
          method: 'GET',
          credentials: 'omit',
          cache: 'no-store',
        });

        if (!response.ok) {
          throw new Error(
            `Download failed: ${response.status} ${response.statusText}`
          );
        }

        const bytes = await response.arrayBuffer();
        const forced = new Blob([bytes], { type: 'application/octet-stream' });
        objectUrl = URL.createObjectURL(forced);

        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = applicationFileName;
        a.rel = 'noopener noreferrer';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        onAppDownloaded();
      } catch (err) {
        console.error('Application download failed', err);
      } finally {
        if (objectUrl) {
          setTimeout(() => URL.revokeObjectURL(objectUrl as string), 1500);
        }
        setBusy(false);
      }
    },
    [applicationUrl, applicationFileName, onAppDownloaded, busy]
  );

  return (
    <Button
      color={color}
      leftSection={<IconDownload size={16} />}
      loading={busy}
      aria-label={
        downloaded ? 'Application downloaded' : 'Download application'
      }
      onClick={handleClick}
      {...rest}
    >
      {downloaded ? 'Downloaded ✓ (download again)' : 'Download Application'}
    </Button>
  );
}