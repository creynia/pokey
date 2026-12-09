import { render } from 'preact';
import content from '#content';
import { Announcer } from './app/announcer';
import { App } from './app/App';
import { AppProviders } from './app/context';
import { Store } from './app/store';
import { applyTheme } from './app/theme';
import { registerSW } from './pwa/register';
import './app/styles/tokens.css';
import './app/styles/app.css';

const store = new Store();
applyTheme(store.settings);
registerSW();
// The e2e test hook (and the EV client chunks it pulls in) loads only when a test opts in, so
// real visits never fetch or evaluate it before first paint (I095; Play LCP).
if ('__POKEY_TEST__' in window) void import('./app/test-hook');

render(
  <AppProviders content={content} store={store}>
    <App />
    <Announcer />
  </AppProviders>,
  document.getElementById('app')!,
);
