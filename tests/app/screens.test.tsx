import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/preact';
import { buildContent } from '../../src/content/load';
import { App } from '../../src/app/App';
import { preloadRoutes } from '../../src/app/lazy';
import { AppProviders } from '../../src/app/context';
import { About } from '../../src/app/screens/About';
import { MemoryStorage } from '../../src/app/storage';
import { Store } from '../../src/app/store';
import { resetAnnouncer } from '../../src/sim/ui/announcer';

// The repo's own `_sample-*` content (the fallback while the real lessons are missing).
const content = buildContent(process.cwd());

async function mount(hash: string, store = new Store(new MemoryStorage())) {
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
const btn = (el: HTMLElement, text: string | RegExp) =>
  [...el.querySelectorAll<HTMLElement>('button, a.btn')].find((b) =>
    typeof text === 'string' ? b.textContent?.trim() === text : text.test(b.textContent ?? ''),
  )!;

beforeEach(() => {
  document.body.innerHTML = '';
  resetAnnouncer();
});

describe('error boundary', () => {
  it('shows the fallback and keeps the tab bar alive; Reload only off /play', async () => {
    class BrokenStatusStore extends Store {
      override status(): ReturnType<Store['status']> {
        throw new Error('broken learn');
      }
    }
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { el } = await mount('#/learn', new BrokenStatusStore(new MemoryStorage()));
    expect(el.querySelector('[data-testid="error-screen"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="error-build-sha"]')?.textContent).toBeTruthy();
    expect(btn(el, 'Reload')).toBeTruthy();
    expect(btn(el, 'Reset table')).toBeUndefined();
    expect(el.querySelectorAll('nav.tabbar a')).toHaveLength(5);
    await act(() => {
      el.querySelector<HTMLElement>('nav.tabbar a[href="#/more"]')!.click();
    });
    await waitFor(() => expect(el.querySelector('[data-testid="error-screen"]')).toBeNull());
  });

  it('ignores the harmless ResizeObserver error', async () => {
    const { el } = await mount('#/more');
    await act(() => {
      window.dispatchEvent(
        new ErrorEvent('error', {
          message: 'ResizeObserver loop completed with undelivered notifications.',
        }),
      );
    });
    expect(el.querySelector('[data-testid="error-toast"]')).toBeNull();
  });

  it('shows a toast for an uncaught window error; the update toast wins over it', async () => {
    const { simulateUpdateAvailable } = await import('../../src/pwa/register');
    const { el } = await mount('#/more');
    expect(el.querySelector('[data-testid="error-toast"]')).toBeNull();
    await act(() => {
      window.dispatchEvent(new ErrorEvent('error', { message: 'boom' }));
    });
    expect(el.querySelector('[data-testid="error-toast"]')?.textContent).toContain('went wrong');
    await act(() => simulateUpdateAvailable());
    expect(el.querySelector('.pwa-toast')).not.toBeNull();
    expect(el.querySelector('[data-testid="error-toast"]')).toBeNull();
  });
});

describe('shell', () => {
  it('has the five tabs in order and marks the current one', async () => {
    const { el } = await mount('#/learn');
    const tabs = [...el.querySelectorAll('nav.tabbar a')];
    expect(tabs.map((a) => a.getAttribute('href'))).toEqual([
      '#/',
      '#/learn',
      '#/practice',
      '#/play',
      '#/more',
    ]);
    expect(el.querySelector('nav.tabbar a[aria-current="page"]')?.getAttribute('href')).toBe(
      '#/learn',
    );
  });
  it('keeps Practice highlighted on its sub-screens and More on its own', async () => {
    const want: [string, string][] = [
      ['#/practice/charts', '#/practice'],
      ['#/practice/charts/sample-chart', '#/practice'],
      ['#/practice/cards', '#/practice'],
      ['#/practice/cards/study', '#/practice'],
      ['#/play/history', '#/play'],
      ['#/settings', '#/more'],
      ['#/glossary', '#/more'],
    ];
    for (const [h, tab] of want) {
      const { el } = await mount(h);
      expect(el.querySelector('nav.tabbar a[aria-current="page"]')?.getAttribute('href'), h).toBe(
        tab,
      );
      document.body.innerHTML = '';
    }
  });
  it.each([
    '#/',
    '#/learn',
    '#/practice/charts',
    '#/practice/charts/sample-chart',
    '#/practice/cards',
    '#/practice/cards/sample-deck',
    '#/practice/cards/study',
    '#/play',
    '#/play/history',
    '#/play/history/42-1',
    '#/glossary',
    '#/settings',
    '#/about',
    '#/sources',
    '#/more',
  ])('%s renders one h1 inside main', async (h) => {
    const { el } = await mount(h);
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('main#main')).toBeTruthy();
    document.body.innerHTML = '';
  });
  it.each(['#/nope', '#/learn/missing'])('%s is not found or falls back', async (h) => {
    const { el } = await mount(h);
    expect(el.querySelectorAll('h1').length).toBe(1);
  });
  it('Practice shows both sub-tabs and /practice redirects to the last one used', async () => {
    const { el } = await mount('#/practice/charts');
    const subs = [...el.querySelectorAll('[role="tab"]')];
    expect(subs.length).toBe(2);
    expect(subs.filter((t) => t.getAttribute('aria-selected') === 'true')).toHaveLength(1);
    document.body.innerHTML = '';
    const store = new Store(new MemoryStorage());
    store.updateSettings({ practiceTab: 'cards' });
    await mount('#/practice', store);
    await waitFor(() => expect(location.hash).toBe('#/practice/cards'));
  });
});

describe('Learn and Lesson (sample content)', () => {
  it('lists the sample chapter and opens a lesson, which can be marked complete', async () => {
    const { el } = await mount('#/learn');
    expect(el.querySelectorAll('a[href^="#/learn/"]').length).toBeGreaterThan(0);
    document.body.innerHTML = '';
    const lesson = content.lessons[0]!;
    const { el: el2, store } = await mount(`#/learn/${lesson.id}`);
    expect(el2.querySelector('h1')).toBeTruthy();
    await act(() => btn(el2, 'Mark complete').click());
    expect(store.status(lesson.id)).toBe('done');
  });
});

describe('Play', () => {
  it('mounts the simulator placeholder', async () => {
    const { el } = await mount('#/play');
    expect(el.querySelector('[data-testid="simulator"]')).not.toBeNull();
  });
});

describe('Settings', () => {
  const radios = (el: HTMLElement, name: string) => [
    ...el.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${name}"]`),
  ];
  it('exposes the table, advice and display fields and writes them to the store', async () => {
    const { el, store } = await mount('#/settings');
    const selects = [...el.querySelectorAll('select')];
    expect(selects.length).toBeGreaterThanOrEqual(3);
    const game = selects[0]!;
    await act(() => {
      game.value = 'plo4';
      game.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(store.settings.game).toBe('plo4');
    expect(store.settings.confirmOn).toBe('costly'); // R19 default
    const names = [
      ...new Set(
        [...el.querySelectorAll<HTMLInputElement>('input[type="radio"]')].map((r) => r.name),
      ),
    ];
    expect(names.length).toBeGreaterThanOrEqual(2);
    const confirm = radios(el, names[1]!);
    await act(() => confirm[confirm.length - 1]!.click());
    expect(store.settings.confirmOn).toBe('never');
  });
  it('applies the theme and four-colour deck to the document', async () => {
    const { store } = await mount('#/settings');
    await act(() => store.updateSettings({ theme: 'dark', fourColorDeck: true }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-fourcolor')).toBe('true');
  });
  it('reduced motion forces instant pacing', async () => {
    const { store } = await mount('#/settings');
    await act(() => store.updateSettings({ reduceMotion: true }));
    expect(document.documentElement.getAttribute('data-motion')).toBe('reduce');
  });
  it('import needs a second confirmation; junk is rejected', async () => {
    const src = new Store(new MemoryStorage());
    src.completeLesson('a');
    const { el, store } = await mount('#/settings');
    const ta = el.querySelector('textarea')!;
    await act(() => {
      ta.value = 'junk';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(() => btn(el, 'Import').click());
    expect(el.querySelector('[data-testid="settings-msg"]')?.textContent).toContain('not valid');
    await act(() => {
      ta.value = src.exportCode();
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(() => btn(el, 'Import').click());
    expect(store.status('a')).toBe('new');
    await act(() => btn(el, 'Yes, replace').click());
    expect(store.status('a')).toBe('done');
  });
  it('warns when progress cannot be saved', async () => {
    const { el } = await mount('#/settings');
    expect(el.querySelector('.banner')).toBeNull();
    document.body.innerHTML = '';
    const s = new Store(new MemoryStorage());
    Object.defineProperty(s, 'persistent', { value: false });
    const { el: el2 } = await mount('#/settings', s);
    expect(el2.querySelector('.banner')).toBeTruthy();
  });
});

describe('About', () => {
  it('shows version and build SHA and reports each update result', async () => {
    const check = vi.fn<() => Promise<'up-to-date' | 'failed'>>().mockResolvedValue('up-to-date');
    const el = document.createElement('div');
    document.body.appendChild(el);
    await act(() => {
      render(<About check={check} />, el);
    });
    expect(el.querySelector('[data-testid="build-sha"]')!.textContent).toBe('test');
    expect(el.querySelector('[data-testid="version"]')!.textContent).toBe('test');
    await act(() => btn(el, 'Check for updates').click());
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(check).toHaveBeenCalledTimes(1);
    expect(el.querySelector('[data-testid="update-status"]')!.textContent).toContain('latest');
    check.mockResolvedValue('failed');
    await act(() => btn(el, 'Check for updates').click());
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(el.querySelector('[data-testid="update-status"]')!.textContent).toContain('Could not');
  });
});

describe('persistent storage in the app (I076)', () => {
  const stubStorage = (api: Record<string, unknown> | undefined) => {
    Object.defineProperty(navigator, 'storage', { value: api, configurable: true });
  };
  afterEach(() => stubStorage(undefined));
  it('asks once ever: not on render, once after the first completion, never again', async () => {
    const persist = vi.fn(() => Promise.resolve(true));
    stubStorage({ persist, persisted: () => Promise.resolve(false) });
    const [first, second] = content.lessons.filter((l) => l.blocks.length > 0);
    const { el, store } = await mount(`#/learn/${first!.id}`);
    expect(persist).toHaveBeenCalledTimes(0);
    await act(() => btn(el, 'Mark complete').click());
    expect(persist).toHaveBeenCalledTimes(1);
    const { el: el2 } = await mount(`#/learn/${second!.id}`, store);
    await act(() => btn(el2, 'Mark complete').click());
    expect(persist).toHaveBeenCalledTimes(1);
  });
  it('a stored answer is not asked again after a reload', async () => {
    const persist = vi.fn(() => Promise.resolve(false));
    stubStorage({ persist, persisted: () => Promise.resolve(false) });
    const store = new Store(new MemoryStorage());
    store.updateSettings({ persistAsked: 'denied' });
    const lesson = content.lessons.find((l) => l.blocks.length > 0)!;
    const { el } = await mount(`#/learn/${lesson.id}`, store);
    await act(() => btn(el, 'Mark complete').click());
    expect(persist).toHaveBeenCalledTimes(0);
  });
  it.each([
    ['persistent', true, 'Storage: persistent'],
    ['may be cleared', false, 'Storage: may be cleared by the browser'],
  ])('Settings shows the %s state', async (_label, persisted, text) => {
    stubStorage({ persisted: () => Promise.resolve(persisted) });
    const { el } = await mount('#/settings');
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(el.querySelector('[data-testid="storage-state"]')!.textContent).toContain(text);
  });
  it('Settings shows no storage text when the API is missing', async () => {
    stubStorage(undefined);
    const { el } = await mount('#/settings');
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(el.querySelector('[data-testid="storage-state"]')!.textContent?.trim()).toBe('');
  });
});
