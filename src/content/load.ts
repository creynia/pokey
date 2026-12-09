import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compileLesson, expandNumbers, parseStaticDeck, renderMarkdown } from './compile';
import type { CompiledLesson } from './compile';
import type {
  Chapter,
  ChartCopy,
  ContentBundle,
  DeckCopy,
  GlossaryEntry,
  Lesson,
  SourceGroup,
  SourceItem,
} from './types';
import { GENERATED_DECK_IDS } from '../sim/flash';
import type { FlashCard } from '../sim/flash';

interface RawGlossary {
  term: string;
  slug?: string;
  definition: string;
  see?: string[];
  seeAlso?: string;
  lessonId?: string;
}

export const slugify = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Source entries may omit `slug` (derived from the term) and use `seeAlso: lessonId`. */
export function normalizeGlossary(g: RawGlossary): GlossaryEntry {
  const { seeAlso, slug, lessonId, ...rest } = g;
  const lid = lessonId ?? seeAlso;
  return { ...rest, slug: slug ?? slugify(g.term), ...(lid ? { lessonId: lid } : {}) };
}

/** Raw (uncompiled) source files, exposed so content tests can check them directly. */
export interface ContentSources {
  chapters: Chapter[];
  glossary: GlossaryEntry[];
  sources: SourceGroup[];
  charts: Record<string, ChartCopy>;
  decks: Record<string, DeckCopy>;
  /** static decks: deck id -> YAML text */
  staticDeckFiles: { file: string; deckId: string; source: string }[];
  samplesActive: boolean;
  lessonFiles: { file: string; slug: string; source: string }[];
}

/**
 * Reads content/ (architecture.md §5.5). Real files (chapters.json, glossary.json, sources.json,
 * charts.json, decks.json, lessons/NN-id.md, decks/<id>.yaml) belong to the content WPs. A missing
 * JSON file falls back to its `_sample-*` placeholder; `_sample-*.md` lessons join the bundle
 * only while chapters.json is missing (`samplesActive`), and `decks/_sample-*.yaml` only while
 * decks.json is. Tests can read them all with `includeSamples`.
 */
export function readSources(root: string, includeSamples = false): ContentSources {
  const dir = join(root, 'content');
  const has = (name: string) => existsSync(join(dir, name));
  const json = <T>(name: string, fallbackName: string, fallback: T): T => {
    const f = has(name) ? name : has(fallbackName) ? fallbackName : null;
    return f ? (JSON.parse(readFileSync(join(dir, f), 'utf8')) as T) : fallback;
  };
  const samplesActive = !has('chapters.json');
  const decksSamplesActive = !has('decks.json');
  const listDir = (sub: string, ext: string, samples: boolean) => {
    const d = join(dir, sub);
    return existsSync(d)
      ? readdirSync(d)
          .filter((f) => f.endsWith(ext) && (!f.startsWith('_') || samples || includeSamples))
          .sort()
      : [];
  };
  const lessonDir = join(dir, 'lessons');
  const deckDir = join(dir, 'decks');
  return {
    // Chapter summaries take {{num:…}} tokens too.
    chapters: json<Chapter[]>('chapters.json', '_sample-chapters.json', []).map((c) => ({
      ...c,
      summary: expandNumbers(c.summary),
    })),
    glossary: json<RawGlossary[]>('glossary.json', '_sample-glossary.json', []).map(
      normalizeGlossary,
    ),
    sources: json<SourceGroup[]>('sources.json', '_sample-sources.json', []),
    charts: json<Record<string, ChartCopy>>('charts.json', '_sample-charts.json', {}),
    decks: json<Record<string, DeckCopy>>('decks.json', '_sample-decks.json', {}),
    staticDeckFiles: listDir('decks', '.yaml', decksSamplesActive).map((f) => ({
      file: f,
      deckId: f.startsWith('_sample-') ? `sample-${f.slice(8, -5)}` : f.slice(0, -5),
      source: readFileSync(join(deckDir, f), 'utf8'),
    })),
    samplesActive,
    lessonFiles: listDir('lessons', '.md', samplesActive).map((f) => ({
      file: f,
      slug: f.replace(/^(\d+-|_sample-)/, '').replace(/\.md$/, ''),
      source: readFileSync(join(lessonDir, f), 'utf8'),
    })),
  };
}

export function buildContent(root: string): ContentBundle {
  const src = readSources(root);
  const glossarySlugs = new Set(src.glossary.map((g) => g.slug));
  const glossaryTerms = new Map(src.glossary.map((g) => [g.term.toLowerCase(), g.slug] as const));
  const sourceById = new Map<string, SourceItem>();
  for (const g of src.sources)
    for (const it of g.items) {
      if (sourceById.has(it.id))
        throw new Error(`content/sources.json: duplicate source id "${it.id}"`);
      sourceById.set(it.id, it);
    }
  const staticDecks: Record<string, FlashCard[]> = {};
  for (const f of src.staticDeckFiles) {
    try {
      staticDecks[f.deckId] = parseStaticDeck(f.source, f.deckId);
    } catch (e) {
      throw new Error(`content/decks/${f.file}: ${e instanceof Error ? e.message : String(e)}`, {
        cause: e,
      });
    }
  }
  const deckIds = new Set<string>([...GENERATED_DECK_IDS, ...Object.keys(staticDecks)]);
  const opts = { glossarySlugs, glossaryTerms, sources: sourceById, deckIds };
  const compiled = new Map<string, CompiledLesson>();
  for (const f of src.lessonFiles) {
    const file = `content/lessons/${f.file}`;
    const l = compileLesson(f.source, file, opts);
    const want = f.file.startsWith('_sample-') ? `sample-${f.slug}` : f.slug;
    if (l.id !== want) throw new Error(`${file}: front matter id "${l.id}" must equal "${want}"`);
    if (compiled.has(l.id)) throw new Error(`${file}: duplicate lesson id "${l.id}"`);
    compiled.set(l.id, l);
  }
  const lessons: Lesson[] = [];
  const placed = new Set<string>();
  for (const ch of src.chapters)
    for (const id of ch.lessons) {
      const l = compiled.get(id);
      if (!l) throw new Error(`chapters.json: chapter ${ch.id} references missing lesson ${id}`);
      if (placed.has(id)) throw new Error(`chapters.json: lesson ${id} is listed in two chapters`);
      if (l.chapter !== undefined && l.chapter !== ch.id)
        throw new Error(
          `lesson ${id}: front matter chapter "${l.chapter}" but chapters.json lists it in "${ch.id}"`,
        );
      placed.add(id);
      const { chapter: _chapter, ...rest } = l;
      lessons.push({ ...rest, chapterId: ch.id });
    }
  const unlisted = [...compiled.keys()].filter((id) => !placed.has(id));
  if (unlisted.length && !src.samplesActive)
    throw new Error(`lessons not listed in chapters.json: ${unlisted.join(', ')}`);
  const glossary = src.glossary.map((g) => ({
    ...g,
    definition: renderMarkdown(g.definition, opts),
  }));
  const charts = Object.fromEntries(
    Object.entries(src.charts).map(([k, v]) => [k, { ...v, howToRead: renderMarkdown(v.howToRead, opts) }]),
  );
  return {
    chapters: src.chapters,
    lessons,
    glossary,
    sources: src.sources,
    charts,
    decks: src.decks,
    staticDecks,
  };
}
