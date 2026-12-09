// PWA build: every screen except Home (the first-paint screen, kept in the entry chunk) is its own
// chunk, loaded on first visit and precached by the service worker. Play and the study screens
// are lazy too, so the simulator never sits in Home's first paint.
// vite.config.ts aliases `#screens` here; the single-file build uses ./screens-static instead.
import { lazyScreen } from './lazy';

export { Home } from './screens/Home';
export const Practice = lazyScreen(() => import('./screens/Practice').then((m) => m.Practice));
export const Charts = lazyScreen(() => import('./screens/Charts').then((m) => m.Charts));
export const ChartScreen = lazyScreen(() =>
  import('./screens/ChartScreen').then((m) => m.ChartScreen),
);
export const Cards = lazyScreen(() => import('./screens/Cards').then((m) => m.Cards));
export const DeckScreen = lazyScreen(() =>
  import('./screens/DeckScreen').then((m) => m.DeckScreen),
);
export const Study = lazyScreen(() => import('./screens/Study').then((m) => m.Study));
export const Play = lazyScreen(() => import('./screens/Play').then((m) => m.Play), false, true);
export const History = lazyScreen(() => import('./screens/History').then((m) => m.History));
export const HandReplayScreen = lazyScreen(
  () => import('./screens/HandReplayScreen').then((m) => m.HandReplayScreen),
  false,
  true,
);
export const Learn = lazyScreen(() => import('./screens/Learn').then((m) => m.Learn), true);
export const LessonView = lazyScreen(
  () => import('./screens/Lesson').then((m) => m.LessonView),
  true,
);
export const Glossary = lazyScreen(
  () => import('./screens/Glossary').then((m) => m.Glossary),
  true,
);
export const Sources = lazyScreen(() => import('./screens/Sources').then((m) => m.Sources), true);
export const Settings = lazyScreen(() => import('./screens/Settings').then((m) => m.Settings));
export const About = lazyScreen(() => import('./screens/About').then((m) => m.About));
export const More = lazyScreen(() => import('./screens/More').then((m) => m.More));
