// Shared test harness for the screen tests: mounts the App on a hash route with the repo's own
// `_sample-*` content. Append-only; do not change existing exports.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { buildContent } from '../../src/content/load';
import { App } from '../../src/app/App';
import { preloadRoutes } from '../../src/app/lazy';
import { AppProviders } from '../../src/app/context';
import { MemoryStorage } from '../../src/app/storage';
import { Store } from '../../src/app/store';

export const content = buildContent(process.cwd());

export async function mount(hash: string, store = new Store(new MemoryStorage())) {
  location.hash = hash;
  const el = document.createElement('div');
  document.body.appendChild(el);
  await preloadRoutes(false);
  await act(() => {
    render(
      <AppProviders content={content} store={store}>
        <App />
      </AppProviders>,
      el,
    );
  });
  return { el, store };
}

export const btn = (el: HTMLElement, text: string | RegExp) =>
  [...el.querySelectorAll<HTMLElement>('button, a.btn')].find((b) =>
    typeof text === 'string' ? b.textContent?.trim() === text : text.test(b.textContent ?? ''),
  )!;
