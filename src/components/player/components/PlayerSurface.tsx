import { forwardRef, type ReactNode } from 'react';

/** Props for {@link PlayerSurface}. */
export interface PlayerSurfaceProps {
  /** Whether the user has clicked Start (controls visibility). */
  started: boolean;
  /** Whether the player is in fullscreen. */
  isFullscreen: boolean;
  /** Children rendered as overlays (e.g., buffering indicator). */
  children?: ReactNode;
}

/**
 * Wrapper around the Vimeo iframe container. Hides the player surface
 * before playback starts (keeping it mounted so the SDK can pre-warm),
 * and exposes a relative-positioned host for overlays.
 */
export const PlayerSurface = forwardRef<HTMLDivElement, PlayerSurfaceProps>(
  function PlayerSurface({ started, isFullscreen, children }, ref) {
    return (
      <div
        hidden={!started}
        style={{
          width: '100%',
          maxWidth: isFullscreen ? '100%' : 800,
          height: started ? 'auto' : 0,
          overflow: 'hidden',
          display: 'block',
          position: 'relative',
        }}
      >
        <div
          ref={ref}
          style={{
            width: '100%',
            aspectRatio: '16 / 9',
            backgroundColor: '#000',
          }}
        />
        {children}
      </div>
    );
  }
);