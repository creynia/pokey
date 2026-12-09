import { describe, expect, it } from 'vitest';
import { buildContent } from '../../src/content/load';
import { CHART_IDS } from '../../src/sim/charts';
import { GENERATED_DECK_IDS } from '../../src/sim/flash';
import { matchesPractiseRoute } from '../../src/content/routes';

const bundle = buildContent(process.cwd());
const lessonIds = new Set(bundle.lessons.map((l) => l.id));

describe('content bundle (structure only; the lessons are written by later WPs)', () => {
  it('lists every lesson in exactly one chapter, and every chapter lesson exists', () => {
    const listed = bundle.chapters.flatMap((c) => c.lessons);
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed.every((id) => lessonIds.has(id))).toBe(true);
    expect([...lessonIds].sort()).toEqual([...listed].sort());
    for (const l of bundle.lessons)
      expect(bundle.chapters.find((c) => c.id === l.chapterId)?.lessons).toContain(l.id);
  });
  it('every glossary lessonId / see reference resolves, and slugs are unique', () => {
    const slugs = new Set(bundle.glossary.map((g) => g.slug));
    expect(slugs.size).toBe(bundle.glossary.length);
    for (const g of bundle.glossary) {
      if (g.lessonId) expect(lessonIds.has(g.lessonId)).toBe(true);
      for (const s of g.see ?? []) expect(slugs.has(s)).toBe(true);
    }
  });
  it('quiz ids are unique across the course', () => {
    const ids = bundle.lessons.flatMap((l) =>
      l.blocks.flatMap((b) => (b.kind === 'quiz' ? [b.quiz.id] : [])),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('chart copy covers registered charts only; deck copy covers registered decks or static ones', () => {
    for (const id of Object.keys(bundle.charts)) expect(CHART_IDS).toContain(id);
    const known = new Set<string>([...GENERATED_DECK_IDS, ...Object.keys(bundle.staticDecks)]);
    for (const id of Object.keys(bundle.decks)) expect(known.has(id), id).toBe(true);
  });
  it('every practise link points at a registered route', () => {
    for (const l of bundle.lessons)
      for (const b of l.blocks)
        if (b.kind === 'practise') for (const k of b.links) expect(matchesPractiseRoute(k.to.split('?')[0]!)).toBe(true); // the compiler checks the path, not the query
  });
});
