import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import { lazy, Suspense, useState, useCallback, useMemo, type JSX } from 'react';
import { useLocalStorage } from '@mantine/hooks';
import { Skeleton, Stack } from '@mantine/core';
// import { RegisterUser } from './components/register/RegisterUser';
// import LoginUser from './components/login/LoginUser';
// import { PrimaryInfoForm } from './components/profile/PrimaryInfoForm';
// import { VimeoGatedPlayer } from './components/player/VimeoGatedPlayer';
import { ProgressSteps } from './components/progress/ProgressSteps';
import type { RegisteredUser } from './types/user';
import type { ProgressStep } from './components/progress/types/progress';
import { updateProgress } from './components/progress/services/progressService';


const RegisterUser = lazy(() => import('./components/register/RegisterUser').then(m => ({ default: m.RegisterUser })));
const LoginUser = lazy(() => import('./components/login/LoginUser'));
const PrimaryInfoForm = lazy(() => import('./components/profile/PrimaryInfoForm').then(m => ({ default: m.PrimaryInfoForm })));
const VimeoGatedPlayer = lazy(() => import('./components/player/VimeoGatedPlayer').then(m => ({ default: m.VimeoGatedPlayer })));


// ...

/** Visible auth view when no authenticated user is present. */
type AuthView = 'register' | 'login';

/** Flow type drives the labels shown in the progress bar. */
type FlowType = 'register' | 'signIn';

/** Step labels for a brand-new registrant. */
const REGISTER_STEPS = ['Register', 'Profile', 'Watch Video', 'Watched', 'Download App'];

/** Step labels for a returning, signing-in user. */
const SIGN_IN_STEPS = ['Sign-in', 'Profile', 'Watch Video', 'Watched', 'Download App'];

/**
 * Root application component.
 *
 * @returns {JSX.Element} The rendered application.
 */
export default function App(): JSX.Element {
  const [user, setUser] = useLocalStorage<RegisteredUser | null>({
    key: 'registered-user',
    defaultValue: null,
    getInitialValueInEffect: true,
  });

  const [videoWatched, setVideoWatched] = useLocalStorage<boolean>({
    key: 'video-watched',
    defaultValue: false,
    getInitialValueInEffect: true,
  });

  const [appDownloaded, setAppDownloaded] = useLocalStorage<boolean>({
    key: 'app-downloaded',
    defaultValue: false,
    getInitialValueInEffect: true,
  });

  const [authView, setAuthView] = useState<AuthView>('register');
  const [showProfileForm, setShowProfileForm] = useState<boolean>(false);

  /**
   * Whether `?debug` is present in the URL query string. When `true`,
   * child components (e.g. `RegisterUser`, `VimeoGatedPlayer`) render
   * additional debug affordances.
   *
   * @type {boolean}
   */
  const debug: boolean = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).has('debug');
  }, []);

  /**
   * Fires `POST /auth/updateProgress` for the supplied user and step.
   * Errors are logged and swallowed so a network blip never blocks the UI.
   *
   * @param {RegisteredUser} forUser - User whose `userId` and `email` are recorded.
   * @param {ProgressStep} step - The step to persist.
   */
  const persistProgress = useCallback(
    async (forUser: RegisteredUser, step: ProgressStep): Promise<void> => {
      const userId = forUser.userId?.trim();
      const email = forUser.email?.trim();

      if (!userId || !email) {
        console.warn(
          'Skipping updateProgress — missing userId or email on user.',
          { hasUserId: Boolean(userId), hasEmail: Boolean(email) }
        );
        return;
      }

      try {
        await updateProgress({ userId, email, step });
      } catch (err) {
        console.error('updateProgress failed:', err);
      }
    },
    []
  );

  /**
   * Persists the authenticated user, reveals the profile form, and
   * records progress = 1 (Profile / Review) on the backend.
   *
   * @param {RegisteredUser} authedUser - The full user document from the API.
   */
  const handleAuthenticated = (authedUser: RegisteredUser): void => {
    setUser(authedUser);
    setShowProfileForm(true);
    void persistProgress(authedUser, 1);
  };

  /**
   * Persists the saved user, dismisses the form, and records
   * progress = 2 (Watch Video) on the backend.
   *
   * @param {RegisteredUser} updated - The updated user document.
   */
  const handlePrimarySaved = (updated: RegisteredUser): void => {
    setUser(updated);
    setShowProfileForm(false);
    void persistProgress(updated, 2);
  };

  /**
   * Cancels the profile form. Only meaningful when the user already has
   * a `primary` payload — otherwise the form is mandatory.
   */
  const handleCancel = (): void => {
    if (user?.primary) setShowProfileForm(false);
  };

  /**
   * Marks the video as watched, persists the local flag, and records
   * progress = 3 (Watched) on the backend. Triggered by
   * {@link VimeoGatedPlayer}'s `onComplete` callback.
   */
  const handleVideoWatched = (): void => {
    setVideoWatched(true);
    if (user) void persistProgress(user, 3);
  };

  /**
   * Marks the application as downloaded, persists the local flag, and
   * records progress = 4 (Download App) on the backend.
   */
  const handleAppDownloaded = (): void => {
    setAppDownloaded(true);
    if (user) void persistProgress(user, 4);
  };

  const hasValidUser =
    user !== null &&
    typeof user?.userId === 'string' &&
    user.userId.trim().length > 0;

  /**
   * Determines whether the user is on the registration or sign-in flow.
   *
   * @returns {FlowType} The active flow type.
   */
  const flowType: FlowType = hasValidUser
    ? 'signIn'
    : authView === 'login'
      ? 'signIn'
      : 'register';

  const steps = flowType === 'register' ? REGISTER_STEPS : SIGN_IN_STEPS;

  /**
   * Computes the active 0-based step index.
   *
   * @returns {ProgressStep} The current step index.
   */
  const currentStep: ProgressStep = (() => {
    if (!hasValidUser) return 0;
    const u = user as RegisteredUser;
    if (showProfileForm || !u.primary) return 1;
    if (appDownloaded) return 4;
    if (videoWatched) return 3;
    return 2;
  })();

  /**
   * Resolves the screen to render based on the current auth / profile state.
   *
   * @returns {JSX.Element} The view for the current state.
   */
  const renderContent = (): JSX.Element => {
    if (!hasValidUser) {
      return authView === 'register' ? (
        <RegisterUser
          debug={debug}
          onRegistered={handleAuthenticated}
          onSignInClick={() => setAuthView('login')}
        />
      ) : (
        <LoginUser
          onAuthenticated={handleAuthenticated}
          onRegisterClick={() => setAuthView('register')}
        />
      );
    }

    const currentUser = user as RegisteredUser;

    if (showProfileForm || !currentUser.primary) {
      return (
        <PrimaryInfoForm
          user={currentUser}
          onSaved={handlePrimarySaved}
          onCancel={handleCancel}
        />
      );
    }

    return (
      <VimeoGatedPlayer
        videoIds={[
          'https://vimeo.com/1166414018/f02805b0d6?fl=pl&fe=cm',
          'https://vimeo.com/1166414018/f02805b0d6?fl=pl&fe=cm', // TODO: replace with Spanish video URL
        ]}
        applicationUrl='https://hosfiles.blob.core.windows.net/website/fillable-form.pdf?<sas>&rscd=attachment; filename="fillable-form.pdf"'
        applicationFileName='fillable-form.pdf'
        debug={debug}
        onDownloaded={handleAppDownloaded}
        onComplete={handleVideoWatched}
      />
    );
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'start center',
        padding: 24,
      }}
    >
      <Stack gap="xl" w="100%" maw={960} mt="md">
        <ProgressSteps steps={steps} currentStep={currentStep} />
        <div style={{ display: 'grid', placeItems: 'center' }}>
          <Suspense fallback={<Skeleton height={308} width={345}/>}>
            {renderContent()}
          </Suspense>
          {/* {renderContent()} */}
        </div>
      </Stack>
    </div>
  );
}