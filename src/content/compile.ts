import { Marked, marked } from 'marked';
import type { Token, Tokens, TokenizerAndRendererExtension } from 'marked';
import { parse as parseYaml } from 'yaml';
import { GAME_IDS, GAMES, parseCards } from '../sim/engine';
import type { GameId } from '../sim/engine';
import { getChart } from '../sim/charts';
import { GENERATED_DECK_IDS } from '../sim/flash';
import type { FlashAnswer, FlashCard } from '../sim/flash';
import { validateScene } from '../sim/scene';
import { cardsHtml, checkInline, isHandClass } from './cards';
import { NUMBERS } from './numbers';
import { matchesPractiseRoute } from './routes';
import type {
  Block,
  ChartBlockData,
  DeckBlockData,
  Lesson,
  LessonSource,
  PractiseLink,
  Quiz,
  QuizHand,
  SourceItem,
} from './types';

export interface CompileOptions {
  /** known glossary slugs, for `[[term]]` links; omit to skip link checking */
  glossarySlugs?: ReadonlySet<string>;
  /** glossary term (lowercase) → slug, for `[[term]]` */
  glossaryTerms?: ReadonlyMap<string, string>;
  /** subtract from every heading depth (min result 2), so lesson headings sit under the page h1 */
  headingShift?: number;
  /** number of sources the text may cite with `[^n]`; omit (or 0) where citations aren't allowed */
  sourceCount?: number;
  /** content/sources.json entries by id, for `sources:` front matter ids */
  sources?: ReadonlyMap<string, SourceItem>;
  /** ids a ```deck block may name (generated decks and static YAML decks); default: generators */
  deckIds?: ReadonlySet<string>;
}

/**
 * `[^n]` citation marker (n = 1-based index into the lesson's `sources`). Rendered as a button,
 * not a link: the app uses hash routing, so `#fragment` hrefs would navigate. The lesson screen
 * scrolls to the matching list item on click.
 */
const citeExtension: TokenizerAndRendererExtension = {
  name: 'cite',
  level: 'inline',
  start(src: string) {
    const i = src.indexOf('[^');
    return i < 0 ? undefined : i;
  },
  tokenizer(src: string) {
    // A run of directly adjacent markers ([^2][^3][^4]) is one token, so it renders as one button.
    const m = /^(?:\[\^\d+\])+/.exec(src);
    if (!m) return undefined;
    const ns = [...m[0].matchAll(/\[\^(\d+)\]/g)].map((x) => Number(x[1]));
    return { type: 'cite', raw: m[0], ns };
  },
  renderer(token) {
    const ns = (token as unknown as { ns: number[] }).ns;
    const first = ns[0]!;
    const consecutive = ns.every((n, i) => n === first + i);
    const label =
      ns.length === 1 ? `${first}` : consecutive && ns.length > 2 ? `${first}\u2013${ns[ns.length - 1]}` : ns.join(',');
    const aria = ns.length === 1 ? `Source ${first}` : `Sources ${label}`; // must contain the visible text
    // data-cite is the first source (the click target); data-cites lists all of them for validation.
    return `<sup class="cite"><button type="button" class="cite-btn" data-cite="${first}" data-cites="${ns.join(',')}" aria-label="${aria}">${label}</button></sup>`;
  },
};

/** Inline `{{As Kd}}` cards, tokenised by marked so code spans and code blocks stay literal. */
const cardsExtension: TokenizerAndRendererExtension = {
  name: 'cards',
  level: 'inline',
  start(src: string) {
    const i = src.indexOf('{{');
    return i < 0 ? undefined : i;
  },
  tokenizer(src: string) {
    const m = /^\{\{([^{}]*)\}\}/.exec(src);
    return m ? { type: 'cards', raw: m[0], codes: m[1] ?? '' } : undefined;
  },
  renderer(token) {
    return cardsHtml(String((token as unknown as { codes: string }).codes));
  },
};

const instances = new Map<number, Marked>();
function markedFor(shift: number): Marked {
  let m = instances.get(shift);
  if (!m) {
    m = new Marked({
      extensions: [cardsExtension, citeExtension],
      ...(shift
        ? {
            renderer: {
              heading({ tokens, depth }: Tokens.Heading) {
                const d = Math.min(6, Math.max(2, depth - shift));
                return `<h${d}>${this.parser.parseInline(tokens)}</h${d}>\n`;
              },
            },
          }
        : {}),
    });
    instances.set(shift, m);
  }
  return m;
}

/** Shallowest markdown heading depth (ATX and setext; code blocks ignored), 7 if none. */
export function minHeadingDepth(body: string): number {
  let min = 7;
  const walk = (tokens: readonly Token[]) => {
    for (const t of tokens) {
      if (t.type === 'heading') min = Math.min(min, (t as Tokens.Heading).depth);
      else {
        if ('tokens' in t && Array.isArray(t.tokens)) walk(t.tokens);
        if (t.type === 'list') for (const it of (t as Tokens.List).items) walk(it.tokens);
      }
    }
  };
  walk(marked.lexer(body));
  return min;
}

/** Resolve the optional `sources:` front matter: ids from sources.json, or `{ title, url?, note? }`. */
export function parseLessonSources(
  raw: unknown,
  known?: ReadonlyMap<string, SourceItem>,
): LessonSource[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new Error('front matter sources must be a list');
  return raw.map((e, i): LessonSource => {
    const what = `sources[${i + 1}]`;
    if (typeof e === 'string') {
      const hit = known?.get(e);
      if (!hit) throw new Error(`${what}: unknown source id "${e}" (not in content/sources.json)`);
      return hit;
    }
    if (!isObj(e)) throw new Error(`${what} must be a source id or a { title, url?, note? } mapping`);
    const out: LessonSource = { title: str(e.title, `${what}.title`) };
    for (const k of ['author', 'url', 'note'] as const) {
      if (e[k] !== undefined) out[k] = str(e[k], `${what}.${k}`);
    }
    if (out.url && !/^https:\/\//.test(out.url)) throw new Error(`${what}.url must be an https URL`);
    return out;
  });
}

/** A compiled lesson; `chapter` is the front-matter chapter id (checked against chapters.json). */
export type CompiledLesson = Omit<Lesson, 'chapterId'> & { chapter?: string };

const FM = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export function splitFrontMatter(source: string): { data: Record<string, unknown>; body: string } {
  const m = FM.exec(source);
  if (!m) return { data: {}, body: source };
  const data: unknown = parseYaml(m[1] ?? '');
  if (typeof data !== 'object' || data === null || Array.isArray(data))
    throw new Error('front matter must be a YAML mapping');
  return { data: data as Record<string, unknown>, body: source.slice(m[0].length) };
}

/** Render markdown to HTML, resolving `[[term]]` / `[[term|label]]` glossary links and `{{cards}}`. */
export function renderMarkdown(md: string, opts: CompileOptions = {}): string {
  const withLinks = md.replace(
    /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
    (_m, term: string, label?: string) => {
      const key = term.trim().toLowerCase();
      const slug = opts.glossaryTerms?.get(key) ?? (opts.glossarySlugs?.has(key) ? key : undefined);
      if (!slug) {
        if (opts.glossarySlugs || opts.glossaryTerms)
          throw new Error(`unknown glossary term [[${term}]]`);
        return label ?? term;
      }
      return `<a class="gloss" href="#/glossary?term=${encodeURIComponent(slug)}">${label ?? term.trim()}</a>`;
    },
  );
  const html = markedFor(opts.headingShift ?? 0)
    .parse(withLinks, { async: false })
    .trim();
  const cited = [...html.matchAll(/data-cites="([\d,]+)"/g)].flatMap((m) => m[1]!.split(',').map(Number));
  for (const n of cited) {
    const max = opts.sourceCount ?? 0;
    if (n < 1 || n > max)
      throw new Error(
        max
          ? `citation [^${n}] is out of range (this lesson lists ${max} source${max === 1 ? '' : 's'})`
          : `citation [^${n}] needs a \`sources:\` list in the front matter`,
      );
  }
  // Tables scroll sideways on phones; a scrolling region must be keyboard focusable (axe).
  return html.replace(/<table>/g, '<table tabindex="0" aria-label="Table, scrolls sideways">');
}

function str(v: unknown, what: string): string {
  if (typeof v !== 'string' || v.trim() === '')
    throw new Error(`${what} must be a non-empty string`);
  return v;
}

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

function parseGame(v: unknown, what: string): GameId {
  const g = str(v, what);
  if (!(GAME_IDS as readonly string[]).includes(g))
    throw new Error(`${what}: unknown game "${g}" (known: ${GAME_IDS.join(', ')})`);
  return g as GameId;
}

/** `hand: { game?, hole?, board? }`; `hole` may be absent (board-only questions, R21). */
function parseHand(raw: unknown, what: string, lessonGame?: GameId): QuizHand {
  if (!isObj(raw)) throw new Error(`${what}: hand must be a mapping { game?, hole?, board? }`);
  const extra = Object.keys(raw).filter((k) => !['game', 'hole', 'board'].includes(k));
  if (extra.length) throw new Error(`${what}: unknown hand key "${extra[0]}"`);
  const hole = raw.hole === undefined ? undefined : str(raw.hole, `${what}: hand.hole`);
  const board = raw.board === undefined ? undefined : str(raw.board, `${what}: hand.board`);
  const game = raw.game === undefined ? lessonGame : parseGame(raw.game, `${what}: hand.game`);
  try {
    if (hole !== undefined) {
      if (!game) throw new Error('hand.hole needs hand.game (or a lesson `game`)');
      const need = GAMES[game].holeCards;
      if (parseCards(hole).length !== need)
        throw new Error(`hole must be exactly ${need} cards for ${game}`);
    }
    const bn = board === undefined ? 0 : parseCards(board).length;
    if (bn !== 0 && (bn < 3 || bn > 5)) throw new Error('board must be 3 to 5 cards');
    parseCards(`${hole ?? ''} ${board ?? ''}`); // also rejects a card in both hole and board
  } catch (e) {
    throw new Error(`${what}: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
  }
  return {
    ...(raw.game !== undefined && game ? { game } : {}),
    ...(hole !== undefined ? { hole } : {}),
    ...(board !== undefined ? { board } : {}),
  };
}

export function parseQuizzes(
  yamlText: string,
  lessonId: string,
  startIndex: number,
  lessonGame?: GameId,
): Quiz[] {
  const raw: unknown = parseYaml(yamlText);
  const list: unknown[] = Array.isArray(raw) ? raw : [raw];
  return list.map((item, i) => {
    const n = startIndex + i + 1;
    const what = `quiz ${n}`;
    if (!isObj(item)) throw new Error(`${what}: entry must be a mapping`);
    const options = item.options ?? item.choices;
    if (!Array.isArray(options) || !options.every((x) => typeof x === 'string' && x.trim() !== ''))
      throw new Error(`${what}: options must be a list of non-empty strings`);
    if (options.length < 2) throw new Error(`${what}: needs at least 2 options`);
    if (new Set(options.map((o: string) => o.trim())).size !== options.length)
      throw new Error(`${what}: options must be distinct`);
    const answer = item.answer;
    if (typeof answer !== 'number' || !Number.isInteger(answer) || answer < 0 || answer >= options.length)
      throw new Error(`${what}: answer must be a 0-based index into options (0..${options.length - 1})`);
    const prompt = str(item.q ?? item.prompt, `${what}: q`);
    const explanation = str(item.explain ?? item.explanation, `${what}: explain`);
    checkInline(prompt, `${what}: q`);
    options.forEach((o: string, k) => checkInline(o, `${what}: option ${k + 1}`));
    checkInline(explanation, `${what}: explain`);
    const quiz: Quiz = {
      id: typeof item.id === 'string' && item.id ? item.id : `${lessonId}-q${n}`,
      prompt,
      choices: options as string[],
      answer,
      explanation,
    };
    if (item.hand !== undefined) quiz.hand = parseHand(item.hand, what, lessonGame);
    return quiz;
  });
}

/**
 * ```chart YAML `{ id, game?, params?, highlight? }` (architecture.md §5.2): the id must be in the
 * registry, the game one of the chart's, every param a declared one with a declared value, and a
 * highlight on a 13x13 chart a valid hand class.
 */
export function parseChart(yamlText: string, lessonGame?: GameId): ChartBlockData {
  const raw: unknown = parseYaml(yamlText);
  if (!isObj(raw)) throw new Error('chart block must be a YAML mapping { id, game?, params?, highlight? }');
  const extra = Object.keys(raw).filter((k) => !['id', 'game', 'params', 'highlight'].includes(k));
  if (extra.length) throw new Error(`chart: unknown key "${extra[0]}"`);
  const id = str(raw.id, 'chart: id');
  const def = getChart(id);
  if (!def) throw new Error(`chart: unknown chart id "${id}"`);
  const chart: ChartBlockData = { id };
  const game = raw.game === undefined ? undefined : parseGame(raw.game, 'chart: game');
  if (game) {
    if (!def.games.includes(game))
      throw new Error(`chart ${id}: game "${game}" is not one of ${def.games.join(', ')}`);
    chart.game = game;
  }
  const effective = game ?? (lessonGame && def.games.includes(lessonGame) ? lessonGame : def.games[0]!);
  const params: Record<string, string> = {};
  if (raw.params !== undefined) {
    if (!isObj(raw.params)) throw new Error('chart: params must be a mapping');
    for (const [k, v] of Object.entries(raw.params)) {
      const p = def.params?.find((q) => q.id === k);
      if (!p) throw new Error(`chart ${id}: unknown param "${k}"`);
      const val = str(v, `chart ${id}: param ${k}`);
      if (!p.values.some((x) => x.id === val))
        throw new Error(`chart ${id}: param ${k} has no value "${val}"`);
      params[k] = val;
    }
    chart.params = params;
  }
  if (raw.highlight !== undefined) {
    const h = raw.highlight;
    if (!Array.isArray(h) || !h.every((x) => typeof x === 'string' && x !== ''))
      throw new Error('chart: highlight must be a list of quoted strings, e.g. ["AKs", "9"]');
    const defaults = Object.fromEntries((def.params ?? []).map((p) => [p.id, p.default]));
    const data = def.data(effective, { ...defaults, ...params });
    if (data.kind === 'grid13') {
      const bad = (h as string[]).filter((c) => !isHandClass(c));
      if (bad.length) throw new Error(`chart ${id}: invalid hand classes in highlight: ${bad.join(', ')}`);
    }
    chart.highlight = h as string[];
  }
  return chart;
}

/** ```deck YAML `{ id, embed? }`: a "Practise" link, or `embed` ungraded sample cards (<= 5). */
export function parseDeck(yamlText: string, known?: ReadonlySet<string>): DeckBlockData {
  const raw: unknown = parseYaml(yamlText);
  if (!isObj(raw)) throw new Error('deck block must be a YAML mapping { id, embed? }');
  const extra = Object.keys(raw).filter((k) => k !== 'id' && k !== 'embed');
  if (extra.length) throw new Error(`deck: unknown key "${extra[0]}"`);
  const id = str(raw.id, 'deck: id');
  const ids = known ?? new Set<string>(GENERATED_DECK_IDS);
  if (!ids.has(id)) throw new Error(`deck: unknown deck id "${id}"`);
  const deck: DeckBlockData = { id };
  if (raw.embed !== undefined) {
    const n = raw.embed;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 5)
      throw new Error('deck: embed must be a whole number from 1 to 5');
    deck.embed = n;
  }
  return deck;
}

/** Text a scene shows at runtime must also have valid `{{cards}}`. */
function checkSceneText(scene: unknown): void {
  if (!isObj(scene) || !Array.isArray(scene.steps)) return;
  for (const step of scene.steps as unknown[]) {
    if (!isObj(step)) continue;
    for (const k of ['text', 'hint', 'math'] as const) {
      const v = step[k];
      if (typeof v === 'string') checkInline(v, `scene ${String(scene.id)} step ${String(step.id)} ${k}`);
    }
  }
}

/**
 * `{{num:<id>}}` -> the computed figure from the registry (I064), before anything else is parsed, so
 * it works in prose, tables, quizzes and scenes alike. An unknown id names the lesson line.
 */
export function expandNumbers(body: string, offset = 0, source = body): string {
  return body.replace(/\{\{num:([^}]*)\}\}/g, (m, id: string, at: number) => {
    const v = NUMBERS[id.trim()];
    if (v === undefined) {
      const line = source.slice(0, offset + at).split('\n').length;
      throw new Error(`line ${line}: unknown number token "${m}"`);
    }
    return v;
  });
}

/**
 * `:::practise` container (R17): a list of `- [label](/route)` links, 1 to 4. Each route must
 * match an app route; cards in a `/play` link must parse (the engine's parseCards).
 */
export function parsePractise(text: string): PractiseLink[] {
  const links: PractiseLink[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '') continue;
    const m = /^\s*[-*]\s+\[([^\]]+)\]\(([^)\s]+)\)\s*$/.exec(line);
    if (!m) throw new Error(`practise: expected "- [label](/route)", got "${line.trim()}"`);
    const label = m[1]!.trim();
    const to = m[2]!.replace(/^#/, '');
    const q = to.indexOf('?');
    const path = q < 0 ? to : to.slice(0, q);
    if (!matchesPractiseRoute(path)) throw new Error(`practise: "${to}" is not an app route`);
    if (q >= 0) {
      const query = new URLSearchParams(to.slice(q + 1));
      for (const k of ['hole', 'board']) {
        const v = query.get(k);
        if (v === null) continue;
        try {
          parseCards(v);
        } catch (e) {
          throw new Error(`practise: "${to}": bad ${k} (${e instanceof Error ? e.message : String(e)})`, {
            cause: e,
          });
        }
      }
      const game = query.get('game');
      if (game !== null && !(GAME_IDS as readonly string[]).includes(game))
        throw new Error(`practise: "${to}": unknown game "${game}"`);
    }
    links.push({ label, to });
  }
  if (links.length < 1 || links.length > 4) throw new Error('practise: list 1 to 4 links');
  return links;
}

const CHOICE_KINDS = ['choice', 'multi', 'order', 'number', 'reveal'] as const;

function parseAnswer(raw: unknown, what: string): FlashAnswer {
  if (!isObj(raw)) throw new Error(`${what}: answer must be a mapping`);
  const kind = str(raw.kind, `${what}: answer.kind`);
  const strs = (v: unknown, k: string): string[] => {
    if (!Array.isArray(v) || v.length < 2 || !v.every((x) => typeof x === 'string' && x !== ''))
      throw new Error(`${what}: answer.${k} must be a list of at least 2 non-empty strings`);
    if (new Set(v).size !== v.length) throw new Error(`${what}: answer.${k} must be distinct`);
    return v as string[];
  };
  const idx = (v: unknown, n: number, k: string): number => {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= n)
      throw new Error(`${what}: answer.${k} must be a 0-based index (0..${n - 1})`);
    return v;
  };
  switch (kind) {
    case 'choice': {
      const choices = strs(raw.choices, 'choices');
      return { kind, choices, answer: idx(raw.answer, choices.length, 'answer') };
    }
    case 'multi': {
      const choices = strs(raw.choices, 'choices');
      if (!Array.isArray(raw.answers) || raw.answers.length < 1)
        throw new Error(`${what}: answer.answers must be a non-empty list of indexes`);
      const answers = raw.answers.map((a: unknown) => idx(a, choices.length, 'answers'));
      return { kind, choices, answers };
    }
    case 'order': {
      const items = strs(raw.items, 'items');
      const order = Array.isArray(raw.order) ? raw.order.map((a: unknown) => idx(a, items.length, 'order')) : [];
      if (order.length !== items.length || new Set(order).size !== items.length)
        throw new Error(`${what}: answer.order must list every item index once`);
      return { kind, items, order };
    }
    case 'number': {
      if (typeof raw.answer !== 'number' || !Number.isFinite(raw.answer))
        throw new Error(`${what}: answer.answer must be a number`);
      const out: FlashAnswer = { kind, answer: raw.answer };
      if (raw.tolerance !== undefined) {
        if (typeof raw.tolerance !== 'number' || raw.tolerance < 0)
          throw new Error(`${what}: answer.tolerance must be a number >= 0`);
        out.tolerance = raw.tolerance;
      }
      if (raw.unit !== undefined) out.unit = str(raw.unit, `${what}: answer.unit`);
      return out;
    }
    case 'reveal':
      return { kind, back: str(raw.back, `${what}: answer.back`) };
    default:
      throw new Error(`${what}: unknown answer kind "${kind}" (known: ${CHOICE_KINDS.join(', ')})`);
  }
}

/** A static deck (`content/decks/<deckId>.yaml`, architecture.md §5.3) -> cards coded `<deck>/<id>`. */
export function parseStaticDeck(yamlText: string, deckId: string): FlashCard[] {
  const raw: unknown = parseYaml(yamlText);
  if (!Array.isArray(raw) || raw.length === 0)
    throw new Error(`deck ${deckId}: expected a non-empty YAML list of cards`);
  const seen = new Set<string>();
  return raw.map((item: unknown, i) => {
    const what = `deck ${deckId} card ${i + 1}`;
    if (!isObj(item)) throw new Error(`${what}: entry must be a mapping`);
    const extra = Object.keys(item).filter(
      (k) => !['id', 'prompt', 'answer', 'explain', 'game', 'hole', 'board'].includes(k),
    );
    if (extra.length) throw new Error(`${what}: unknown key "${extra[0]}"`);
    const id = str(item.id, `${what}: id`);
    if (seen.has(id)) throw new Error(`${what}: duplicate id "${id}"`);
    seen.add(id);
    const text = str(item.prompt, `${what}: prompt`);
    const explain = str(item.explain, `${what}: explain`);
    checkInline(text, `${what}: prompt`);
    checkInline(explain, `${what}: explain`);
    const game = item.game === undefined ? undefined : parseGame(item.game, `${what}: game`);
    const hole = item.hole === undefined ? undefined : str(item.hole, `${what}: hole`);
    const board = item.board === undefined ? undefined : str(item.board, `${what}: board`);
    try {
      if (hole !== undefined && game && parseCards(hole).length !== GAMES[game].holeCards)
        throw new Error(`hole must be exactly ${GAMES[game].holeCards} cards for ${game}`);
      parseCards(`${hole ?? ''} ${board ?? ''}`);
    } catch (e) {
      throw new Error(`${what}: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
    }
    return {
      code: `${deckId}/${id}`,
      deckId,
      prompt: {
        text,
        ...(game ? { game } : {}),
        ...(hole !== undefined ? { hole: [hole] } : {}),
        ...(board !== undefined ? { board } : {}),
      },
      answer: parseAnswer(item.answer, what),
      explain,
    };
  });
}

type FenceLang = 'scene' | 'quiz' | 'chart' | 'deck';
export type Seg =
  | { t: 'md'; text: string }
  | { t: 'fence'; lang: FenceLang; text: string }
  | { t: 'box'; kind: 'math' | 'tip' | 'practise'; title: string; text: string };

/** Split a lesson body into markdown / scene / quiz / chart / deck / math / tip / practise segments. */
export function segment(body: string): Seg[] {
  const lines = body.split(/\r?\n/);
  const segs: Seg[] = [];
  let md: string[] = [];
  const flush = () => {
    if (md.join('').trim()) segs.push({ t: 'md', text: md.join('\n') });
    md = [];
  };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    const fence = /^(`{3,})\s*([\w-]*)\s*$/.exec(line);
    if (fence) {
      const [, ticks = '```', lang = ''] = fence;
      const end = findFenceEnd(lines, i + 1, ticks);
      if (lang === 'scene' || lang === 'quiz' || lang === 'chart' || lang === 'deck') {
        flush();
        segs.push({ t: 'fence', lang, text: lines.slice(i + 1, end).join('\n') });
      } else if (lang === 'math' || lang === 'callout' || lang === 'tip' || lang === 'practise') {
        throw new Error(
          `unknown directive \`\`\`${lang} (use :::${lang === 'math' ? 'math Title' : lang})`,
        );
      } else md.push(...lines.slice(i, end + 1));
      i = end + 1;
      continue;
    }
    const box = /^:::\s*(math|tip|practise)\b\s*(.*)$/.exec(line);
    if (box) {
      flush();
      const kind = box[1] as 'math' | 'tip' | 'practise';
      const inner: string[] = [];
      i++;
      let closed = false;
      while (i < lines.length) {
        const l = lines[i] ?? '';
        const f = /^(`{3,})/.exec(l);
        if (f) {
          const end = findFenceEnd(lines, i + 1, f[1] ?? '```');
          inner.push(...lines.slice(i, end + 1));
          i = end + 1;
          continue;
        }
        if (/^:::\s*$/.test(l)) {
          closed = true;
          i++;
          break;
        }
        inner.push(l);
        i++;
      }
      if (!closed) throw new Error(`unclosed :::${kind} container`);
      segs.push({ t: 'box', kind, title: (box[2] ?? '').trim(), text: inner.join('\n') });
      continue;
    }
    if (/^:::/.test(line)) throw new Error(`unknown or stray container: ${line}`);
    md.push(line);
    i++;
  }
  flush();
  return segs;
}

function findFenceEnd(lines: string[], from: number, ticks: string): number {
  for (let j = from; j < lines.length; j++) {
    if ((lines[j] ?? '').trim() === ticks) return j;
  }
  throw new Error(`unclosed code fence (${ticks})`);
}

/** Pure: lesson source → Lesson (minus chapterId). Throws with a clear message on any error. */
export function compileLesson(
  source: string,
  file: string,
  opts: CompileOptions = {},
): CompiledLesson {
  try {
    const { data, body: raw } = splitFrontMatter(source);
    const body = expandNumbers(raw, source.length - raw.length, source);
    const id = str(data.id, 'front matter id');
    const game = data.game === undefined ? undefined : parseGame(data.game, 'front matter game');
    const min = minHeadingDepth(body);
    const sources = parseLessonSources(data.sources, opts.sources);
    opts = {
      ...opts,
      headingShift: min <= 6 ? Math.max(0, min - 2) : 0,
      sourceCount: sources.length,
    };
    const blocks: Block[] = [];
    const quizIds = new Set<string>();
    let quizCount = 0;
    for (const seg of segment(body)) {
      if (seg.t === 'md') blocks.push({ kind: 'html', html: renderMarkdown(seg.text, opts) });
      else if (seg.t === 'box') {
        const html = seg.kind === 'practise' ? '' : renderMarkdown(seg.text, opts);
        if (seg.kind === 'tip') blocks.push({ kind: 'tip', html });
        else if (seg.kind === 'practise') blocks.push({ kind: 'practise', links: parsePractise(seg.text) });
        else {
          if (!seg.title) throw new Error(':::math needs a title (":::math Title")');
          blocks.push({ kind: 'math', title: seg.title, html });
        }
      } else if (seg.lang === 'scene') {
        const parsed: unknown = parseYaml(seg.text);
        // The lesson's `game` is the default game of its scenes.
        const json: unknown =
          isObj(parsed) && parsed.game === undefined && game ? { ...parsed, game } : parsed;
        const res = validateScene(json);
        if (!res.ok) throw new Error(
            `invalid scene${isObj(json) && typeof json.id === 'string' ? ` "${json.id}"` : ''}: ${res.errors.join('; ')}`,
          );
        checkSceneText(json);
        blocks.push({ kind: 'scene', scene: res.scene });
      } else if (seg.lang === 'chart') {
        blocks.push({ kind: 'chart', chart: parseChart(seg.text, game) });
      } else if (seg.lang === 'deck') {
        blocks.push({ kind: 'deck', deck: parseDeck(seg.text, opts.deckIds) });
      } else {
        const quizzes = parseQuizzes(seg.text, id, quizCount, game);
        quizCount += quizzes.length;
        for (const quiz of quizzes) {
          if (quizIds.has(quiz.id)) throw new Error(`duplicate quiz id "${quiz.id}"`);
          quizIds.add(quiz.id);
          blocks.push({ kind: 'quiz', quiz });
        }
      }
    }
    const sceneIds = blocks.flatMap((b) => (b.kind === 'scene' ? [b.scene.id] : []));
    const dupScene = sceneIds.find((s, k) => sceneIds.indexOf(s) !== k);
    if (dupScene) throw new Error(`duplicate scene id "${dupScene}"`);
    const minutes = data.minutes;
    if (typeof minutes !== 'number' || !(minutes > 0))
      throw new Error('front matter minutes must be a positive number');
    const chapter = data.chapter === undefined ? undefined : str(data.chapter, 'front matter chapter');
    return {
      id,
      title: str(data.title, 'front matter title'),
      summary: str(data.summary, 'front matter summary'),
      minutes,
      ...(game ? { game } : {}),
      blocks,
      ...(sources.length ? { sources } : {}),
      ...(chapter ? { chapter } : {}),
    };
  } catch (e) {
    throw new Error(`${file}: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
  }
}
