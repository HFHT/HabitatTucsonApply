/**
 * Progress step a user can be on in the registration / onboarding flow.
 *
 * 0 - Auth (Register / Sign-in)
 * 1 - Profile (Review)
 * 2 - Watch Video
 * 3 - Watched
 * 4 - Download Application (final)
 */
export type ProgressStep = 0 | 1 | 2 | 3 | 4;