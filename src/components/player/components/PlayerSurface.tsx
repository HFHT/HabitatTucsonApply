// import { forwardRef, type ReactNode } from 'react';

// /** Props for {@link PlayerSurface}. */
// export interface PlayerSurfaceProps {
//   /** Whether the user has clicked Start (controls visibility). */
//   started: boolean;
//   /** Whether the player is in fullscreen. */
//   isFullscreen: boolean;
//   /** Children rendered as overlays (e.g., buffering indicator). */
//   children?: ReactNode;
// }

// /**
//  * Wrapper around the Vimeo iframe container. Hides the player surface
//  * before playback starts (keeping it mounted so the SDK can pre-warm),
//  * and exposes a relative-positioned host for overlays.
//  */
// export const PlayerSurface = forwardRef<HTMLDivElement, PlayerSurfaceProps>(
//   function PlayerSurface({ started, isFullscreen, children }, ref) {
//     return (
//       <div
//         hidden={!started}
//         style={{
//           width: '100%',
//           maxWidth: isFullscreen ? '100%' : 800,
//           height: started ? 'auto' : 0,
//           overflow: 'hidden',
//           display: 'block',
//           position: 'relative',
//         }}
//       >
//         <div
//           ref={ref}
//           style={{
//             width: '100%',
//             aspectRatio: '16 / 9',
//             backgroundColor: '#000',
//           }}
//         />
//         {children}
//       </div>
//     );
//   }
// );

import { forwardRef, type CSSProperties, type ReactNode } from 'react';

/** Props for {@link PlayerSurface}. */
export interface PlayerSurfaceProps {
  /** Whether the user has clicked Start (controls visibility). */
  started: boolean;
  /** Whether the player is in fullscreen. */
  isFullscreen: boolean;
  /** Children rendered as overlays (e.g., buffering indicator). */
  children?: ReactNode;
}

/** Stable class used to scope fullscreen-only CSS to this component. */
const SURFACE_CLASS = 'vimeo-player-surface';

/**
 * Scoped stylesheet for fullscreen mode.
 *
 * Vimeo's SDK injects an intermediate wrapper:
 *   <div style="padding:56.25% 0 0 0; position:relative">
 *     <iframe style="position:absolute; ...">
 *
 * In fullscreen we:
 *   - Make the surface a black, flex-centered viewport-sized box.
 *   - Replace Vimeo's padding-based aspect ratio with `aspect-ratio: 16/9`
 *     and size the wrapper to fit the viewport, so the iframe is the exact
 *     size of the video. This prevents Vimeo's own (white) page background
 *     from bleeding into the letterbox area.
 *   - Let the surface's black background paint the letterbox bars.
 *
 * `!important` is required because all of Vimeo's styles are inline.
 * 
 * Risks:
 *    - Non-16:9 video will not display correctly, the iframe will show white border.
 *    - Vimeo SDK DOM change, using the !important may conflict with future SDK changes.
 *    - Verified against @vimeo/player: 2.x
 * @remarks Assumes 16:9 source video and overrides Vimeo SDK
 */
const fullscreenStyles = `
  .${SURFACE_CLASS}:fullscreen {
    width: 100vw;
    height: 100vh;
    aspect-ratio: auto;
    background-color: #000;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .${SURFACE_CLASS}:fullscreen::backdrop {
    background-color: #000;
  }
  .${SURFACE_CLASS}:fullscreen > div {
    padding: 0 !important;
    position: relative !important;
    aspect-ratio: 16 / 9 !important;
    width: min(100vw, calc(100vh * 16 / 9)) !important;
    height: auto !important;
    background-color: #000;
  }
  .${SURFACE_CLASS}:fullscreen iframe {
    position: absolute !important;
    inset: 0 !important;
    width: 100% !important;
    height: 100% !important;
    background-color: #000;
  }
`;

/**
 * Wrapper around the Vimeo iframe container. Hides the player surface
 * before playback starts (keeping it mounted so the SDK can pre-warm),
 * and exposes a relative-positioned host for overlays.
 *
 * In fullscreen, the surface fills the viewport with a black background
 * and centers a 16:9 box sized to fit, so the player is never clipped
 * and any letterbox bars are black.
 */
export const PlayerSurface = forwardRef<HTMLDivElement, PlayerSurfaceProps>(
  function PlayerSurface({ started, isFullscreen, children }, ref) {
    const surfaceStyle: CSSProperties = {
      width: '100%',
      backgroundColor: '#000',
      position: 'relative',
      ...(isFullscreen ? null : { aspectRatio: '16 / 9' }),
    };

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
        <style>{fullscreenStyles}</style>
        <div ref={ref} className={SURFACE_CLASS} style={surfaceStyle} />
        {children}
      </div>
    );
  }
);