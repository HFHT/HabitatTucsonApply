import ReactDOM from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import { theme } from './assets/theme';
import App from './App';
import { ErrorBoundary } from 'react-error-boundary';
import GenericErrorFallback from './components/fallbacks/GenericErrorFallback';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <MantineProvider
    theme={theme}
    forceColorScheme={window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'}
  >
    <Notifications position="top-right" />
    <ErrorBoundary
      FallbackComponent={GenericErrorFallback}
      onReset={() => {
        // optional: clear app state, refetch queries, etc.
      }}
      onError={(error, info) => {
        // optional: log to Sentry / Datadog / etc.
        console.error(error, info);
      }}
    >
      <App />
    </ErrorBoundary>
  </MantineProvider>
);
