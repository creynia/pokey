# pokey

A phone-first web app that teaches **Texas Hold'em** and **Omaha** (4-card, 5-card and Hi-Lo) from zero to solid strategy: short lessons, odds charts, spaced-repetition flashcards, and a 6-max play-money table against bots that shows your equity, pot odds and a verdict before you act.

Part of [Know the Odds](https://creynia.com/), with [crappy](https://creynia.com/crappy/), [baccaratton](https://creynia.com/baccaratton/), [holdumb](https://creynia.com/holdumb/) and [spinner](https://creynia.com/spinner/).

## Use it

- **Open it:** <https://creynia.com/pokey/>
- **Add to Home screen (Android/Chrome):** open the link, tap the Chrome menu (three dots), then **Add to Home screen** (or **Install app**). It launches full screen and works offline after the first load.
- **Download one offline file:** go to this repo's **Releases**, open **Latest build** and download `pokey.html` (also linked from the site's Home screen). Open it from Chrome's Downloads list and choose **Chrome**, not "HTML Viewer". It makes no external requests. Progress in this copy is separate from the website copy, so use **More, Settings, Export/Import** to move it.
- **Reload past the cache:** the installed app updates itself and shows "Update available, Reload". If it doesn't, open **More, About, Check for updates**. Tap **Reload** on the toast; if none shows, close the app completely (swipe it away from Recents) and open it again. To wipe the site's data in Chrome on Android: **⋮, Settings, Site settings, All sites, creynia.com, Delete & reset**. Careful: creynia.com is one origin shared by all five Know the Odds apps, so this also erases your progress in crappy, baccaratton, holdumb and spinner. Export from **More, Settings** first (in each app you want to keep).

### One-time setup (maintainer, from a phone)

The repo must be public (**Settings, General, Danger Zone, Change visibility**). In Chrome on github.com (menu, then **Desktop site** if a tab is hidden):

1. **Settings, Pages, Build and deployment, Source: GitHub Actions.**
2. Run **Deploy to GitHub Pages** from the **Actions** tab (**Run workflow**), or merge to `main`.

If a deploy fails with "deployment in progress", re-run the failed job. Every merge to `main` redeploys Pages and refreshes the **Latest build** prerelease.

## Is this gambling advice?

No. pokey is for education, with play money only. Poker for real money is gambling: you can lose it, rake and variance are real, and no lesson here promises a win. The apps teach the maths and the decisions, not a way to beat the game. If gambling is causing you or someone you know harm, call or text **1-800-GAMBLER** (US) or find local resources at your national problem-gambling helpline.

## Privacy

Your progress stays in your browser and is never synced to a server (**More, Settings, Export/Import** moves it between copies). The site counts anonymous, cookieless page views with GoatCounter (no identifiers, no tracking across sites, off with Do Not Track or Global Privacy Control, never in the offline file; the JS-free static pages use the landing site's same gated snippet); see [`docs/analytics.md`](docs/analytics.md).

## Development

Requires Node >= 22.12.

```sh
npm ci
npm run dev        # local dev server
npm run check      # lint, typecheck, format check, unit tests
npm run build:all  # dist/ (PWA) and dist-single/pokey.html
npm run test:e2e   # Playwright (needs a browser, see CONTRIBUTING.md)
```

### Delivery

- **Pages and PWA:** `npm run build` writes `dist/` with a hand-written service worker (`src/pwa/sw.ts`, emitted as `sw.js` by `build/vite-plugin-sw.ts`) that precaches every built file under a versioned cache. There is no automatic `skipWaiting`: a new version shows an update toast, which posts `SKIP_WAITING` and reloads.
- **Offline file:** `npm run build:single` writes `dist-single/pokey.html` (no service worker, no analytics, no external references). `scripts/finalize-single.mjs` fails the build on any external reference or above 1,100,000 bytes (target 800,000).
- **Releases:** `release.yml` keeps a rolling `latest-build` prerelease with `pokey.html` on every push to `main`, and cuts a versioned release for `v*` tags.

### Static pages for search engines and LLMs

The app uses hash routes (`#/learn/<id>`), which crawlers ignore. So `npm run build` (not `build:single`) also writes plain, JS-free HTML pages at real paths, rendered from the same content bundle and chart registry the app ships (`build/vite-plugin-seo.ts`, `build/seo/`):

- `learn/` (course index) and `learn/<lessonId>/` for every lesson; scenes become a "try it in the app" note, quizzes show their answers in a `<details>`.
- `charts/` and `charts/<chartId>/`: every chart as a real `<table>` (or a 13×13 grid), labelled exact or simulated with its sample size. The numbers come from the chart registry at build time.
- `glossary/`, `sitemap.xml`, `llms.txt` and `llms-full.txt` (the full text of every page as markdown).

The same plugin fills the SPA head (title, canonical, Open Graph, JSON-LD) and a `<noscript>` block. The service worker does not precache these files; offline, a static page redirects to the same screen in the app. After each deploy to `main`, `pages.yml` sends the sitemap URLs to IndexNow (`scripts/indexnow.mjs`). Canonical URLs use `https://creynia.com/pokey/`, and the link-preview image comes from the landing site (`/assets/og/pokey.jpg`). Tests: `tests/build/`.

Design documents are in [`docs/design/`](docs/design/). Planned future work is listed in [`docs/chips.md`](docs/chips.md). See [CONTRIBUTING.md](CONTRIBUTING.md) to get involved.

## License

MIT, see [LICENSE](LICENSE).
