// ===== src/content/types.ts — FROZEN (architecture.md §5.4; decisions.md R17, R21). Baton file. =====
import type { GameId } from '../sim/engine/types';
import type { ChartId } from '../sim/charts/types';
import type { DeckId, FlashCard } from '../sim/flash/types';
import type { SceneConfig } from '../sim/scene/types';

export type LessonId = string;
export type ChapterId = string;

/** R21: `hole` is optional (board-only questions). `game` defaults to the lesson's game. */
export interface QuizHand {
  game?: GameId;
  hole?: string; // 'As 7d' (2 cards NLHE, 4 PLO4/PLO8, 5 PLO5/Big O)
  board?: string; // 'Ah 9c 2s'
}
export interface Quiz {
  /** `<lessonId>-q<n>` (1-based) unless the author gave one */
  id: string;
  prompt: string;
  choices: string[];
  /** index into `choices` (0-based) */
  answer: number;
  explanation: string;
  hand?: QuizHand;
}

/** A ```chart block: any chart id from the registry. */
export interface ChartBlockData {
  id: ChartId;
  game?: GameId;
  params?: Record<string, string>;
  highlight?: string[]; // cell ids, e.g. 'AKs', '9'
}
/** A ```deck block: a "Practise" link, or `embed` ungraded sample cards (<= 5). */
export interface DeckBlockData {
  id: DeckId;
  embed?: number;
}

export type Block =
  | { kind: 'html'; html: string } // marked output, trusted repo content
  | { kind: 'math'; title: string; html: string } // collapsible "Show the math"
  | { kind: 'tip'; html: string }
  | { kind: 'scene'; scene: SceneConfig }
  | { kind: 'chart'; chart: ChartBlockData }
  | { kind: 'deck'; deck: DeckBlockData }
  | { kind: 'quiz'; quiz: Quiz }
  | { kind: 'practise'; links: PractiseLink[] };

/** A `:::practise` link (R17): an in-app route from the lesson. */
export interface PractiseLink {
  label: string;
  /** In-app route, e.g. '/practice/charts/outs-odds-nlhe' or '/play?game=nlhe&hole=AhKh'. */
  to: string;
}

/** One entry of content/sources.json (shown on #/sources and cited by lessons). */
export interface SourceItem {
  id: string;
  title: string;
  author?: string;
  url?: string;
  note?: string;
}
export interface SourceGroup {
  group: string;
  items: SourceItem[];
}
/** A source as a lesson cites it (resolved from `sources:` front matter). */
export type LessonSource = Omit<SourceItem, 'id'> & { id?: string };

export interface Lesson {
  id: LessonId;
  title: string;
  summary: string;
  minutes: number;
  chapterId: ChapterId;
  /** R21: one GameId, or absent for multi-game lessons. */
  game?: GameId;
  blocks: Block[];
  /** cited sources, in `[^n]` order (1-based); absent when the lesson cites none */
  sources?: LessonSource[];
}

export type ChapterGame = 'holdem' | 'omaha' | 'both';
export interface Chapter {
  id: ChapterId;
  title: string;
  summary: string;
  game?: ChapterGame;
  lessons: LessonId[];
}

/** Source form (content/glossary.json) has markdown; the compiled bundle holds HTML. */
export interface GlossaryEntry {
  term: string;
  slug: string;
  definition: string; // markdown in source, HTML in the bundle
  see?: string[];
  /** lesson that teaches the term (source field `seeAlso`) */
  lessonId?: LessonId;
}

/** content/charts.json: copy per chart. Numbers come from the chart registry, never from here. */
export interface ChartCopy {
  title: string;
  summary: string;
  howToRead: string; // markdown in source, HTML in the bundle
  lessonId?: LessonId;
  deckId?: DeckId;
}
/** content/decks.json: copy per deck. */
export interface DeckCopy {
  title: string;
  summary: string;
  lessonId?: LessonId;
  chartId?: ChartId;
  order: number;
}

export interface ContentBundle {
  chapters: Chapter[];
  lessons: Lesson[];
  glossary: GlossaryEntry[];
  sources: SourceGroup[];
  charts: Record<ChartId, ChartCopy>;
  decks: Record<DeckId, DeckCopy>;
  staticDecks: Record<DeckId, FlashCard[]>;
}
