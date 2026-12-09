// Generates the static, JS-free pages (learn, lessons, glossary), the sitemap and the llms files
// from the same content bundle the app ships (src/content/load.ts), so the text matches the app.
// Pure: returns strings; build/vite-plugin-seo.ts writes them into dist/. WP0 ships lessons and
// glossary only; the infra WP adds `charts/` and `charts/<id>/` (every chart as a real table, from
// the chart registry) once the study WP has landed it (architecture.md §6.6).
import { buildContent, readSources } from '../../src/content/load';
import {
  expandNumbers,
  parseChart,
  parseDeck,
  parsePractise,
  parseQuizzes,
  segment,
  splitFrontMatter,
} from '../../src/content/compile';
import { cardFace, cardsHtml, parseGroup, splitInline } from '../../src/content/cards';
import type { ContentBundle, Lesson, Quiz } from '../../src/content/types';
import type { GameId } from '../../src/sim/engine';
import {
  APP,
  APP_ID,
  BASE_URL,
  COURSE_ID,
  GAME,
  OG_IMAGE,
  ORIGIN,
  PERSON,
  PERSON_ID,
  WEBSITE,
  WEBSITE_ID,
  abs,
  ctaBox,
  isSampleDir,
  describe,
  esc,
  metaTags,
  renderPage,
  upFrom,
} from './site';
import type { Crumb, PageInput } from './site';
import type { ChartDef } from '../../src/sim/charts';
import { chartDir, chartPages, publishedCharts } from './charts';

export interface StaticPage {
  /** dist-relative directory with trailing slash; the file is `${dir}index.html` */
  dir: string;
  title: string;
  description: string;
  html: string;
  /** left out of the sitemap and llms files, and carries `noindex` */
  noindex: boolean;
  /** readable markdown of the page, for llms-full.txt */
  markdown: string;
}

export interface SeoSite {
  pages: StaticPage[];
  sitemap: string;
  llms: string;
  llmsFull: string;
  spa: { title: string; description: string; head: string; noscript: string };
}

const FILL = [
  `Free ${GAME} course from pokey.`,
  'Practise on a play-money table that shows your equity and pot odds before you act.',
  'No sign-up, works offline.',
  'Play money only.',
];

const lcFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/**
 * Search-facing <title> and description lead for lessons that answer a common question (the infra
 * WP fills this in once the lesson ids exist). The h1 and the text stay the app's own.
 */
export const LESSON_SEO: Record<string, { title: string; lead: string }> = {};

const iso = (minutes: number) => `PT${Math.round(minutes)}M`;

// ---------- inline text (quiz prompts, options) ----------

/** Plain text with `{{cards}}` → HTML (the app's InlineText). */
const inlineHtml = (text: string) =>
  splitInline(text)
    .map((s) => (s.t === 'text' ? esc(s.text) : cardsHtml(s.codes)))
    .join('');

/** `{{As Kd}}` → 'A♠ K♦' for markdown/plain text. */
const cardsText = (codes: string) =>
  parseGroup(codes)
    .map((c) => {
      const f = cardFace(c);
      return f.rank + f.glyph.replace('\uFE0E', '');
    })
    .join(' ');

const inlineMd = (text: string) =>
  text
    .replace(/\{\{([^{}]*)\}\}/g, (_m, codes: string) => cardsText(codes))
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, term: string, label?: string) =>
      (label ?? term).trim(),
    );

const stripTags = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/** The compiled HTML links glossary terms into the SPA (`#/glossary?term=x`); point them here. */
const fixLinks = (html: string, up: string, onGlossary = false) =>
  html.replace(
    /href="#\/glossary\?term=([^"]+)"/g,
    (_m, slug: string) =>
      `href="${onGlossary ? '' : `${up}glossary/`}#${decodeURIComponent(slug)}"`,
  );

// ---------- quizzes ----------

const LETTERS = 'ABCDEFGH';

function quizHandHtml(q: Quiz): string {
  if (!q.hand || (!q.hand.hole && !q.hand.board)) return '';
  const parts = [
    q.hand.hole ? cardsHtml(q.hand.hole) : '',
    q.hand.board ? `Board: ${cardsHtml(q.hand.board)}` : '',
  ].filter(Boolean);
  return `<p>${parts.join(' ')}</p>`;
}

function quizHtml(q: Quiz): string {
  const opts = q.choices.map((c) => `<li>${inlineHtml(c)}</li>`).join('');
  return `<div class="quiz"><p class="tag">Quiz</p>${quizHandHtml(q)}<p class="q">${inlineHtml(q.prompt)}</p><ol type="A">${opts}</ol><details><summary>Show the answer</summary><p class="answer"><strong>${LETTERS[q.answer]}: ${inlineHtml(q.choices[q.answer] ?? '')}.</strong> ${inlineHtml(q.explanation)}</p></details></div>`;
}

function quizMd(q: Quiz): string {
  const cards = [
    q.hand?.hole ? `your cards: ${cardsText(q.hand.hole)}` : '',
    q.hand?.board ? `board: ${cardsText(q.hand.board)}` : '',
  ].filter(Boolean);
  const hand = cards.length ? `${cards.join('; ')}\n` : '';
  return `**Quiz:** ${hand}${inlineMd(q.prompt)}\n${q.choices
    .map((c, i) => `- ${LETTERS[i]}) ${inlineMd(c)}`)
    .join(
      '\n',
    )}\n\nAnswer: ${LETTERS[q.answer]}) ${inlineMd(q.choices[q.answer] ?? '')}. ${inlineMd(q.explanation)}`;
}

// ---------- lessons ----------

function lessonBodyHtml(lesson: Lesson, up: string): string {
  const cta = `${up}#/learn/${lesson.id}`;
  return lesson.blocks
    .map((b) => {
      switch (b.kind) {
        case 'html':
          return fixLinks(b.html, up);
        case 'tip':
          return `<aside class="tip"><p class="tip-tag">Tip</p>${fixLinks(b.html, up)}</aside>`;
        case 'math':
          return `<details class="math"><summary>Show the math: ${esc(b.title)}</summary>${fixLinks(b.html, up)}</details>`;
        case 'chart':
          return `<aside class="chart"><p class="tag">Chart</p><p>See the <a href="${up}#/practice/charts/${b.chart.id}">${esc(b.chart.id)} chart</a> in the app.</p></aside>`;
        case 'deck':
          return `<aside class="scene"><p class="tag">Flashcards</p><p><a href="${up}#/practice/cards/study?deck=${b.deck.id}">Practise this deck</a> in the app.</p></aside>`;
        case 'practise':
          return `<aside class="card"><p class="tag">Practise this</p><ul>${b.links.map((l) => `<li><a href="${up}#${l.to}">${esc(l.label)}</a></li>`).join('')}</ul></aside>`;
        case 'quiz':
          return quizHtml(b.quiz);
        case 'scene':
          return `<aside class="scene"><p class="tag">Interactive hand</p><p>${b.scene.title ? `<strong>${esc(b.scene.title)}.</strong> ` : ''}This part of the lesson is played at the practice table. <a href="${cta}">Try it in the app</a>.</p></aside>`;
      }
    })
    .join('\n');
}

/** Heading depth shift so the lesson's own headings sit under the page title (## in llms-full). */
function shiftHeadings(md: string, shift: number): string {
  let fence = false;
  return md
    .split('\n')
    .map((l) => {
      if (/^```/.test(l)) fence = !fence;
      if (fence) return l;
      return l.replace(
        /^(#{1,6})(\s)/,
        (_m, h: string, s: string) => '#'.repeat(Math.min(6, Math.max(3, h.length + shift))) + s,
      );
    })
    .join('\n');
}

function lessonMarkdown(source: string, id: string, game?: GameId): string {
  const body = expandNumbers(splitFrontMatter(source).body); // {{num:…}} tokens
  const out: string[] = [];
  let quizCount = 0;
  const mins = [...body.matchAll(/^(#{1,6})\s/gm)].map((m) => m[1]!.length);
  const shift = mins.length ? 3 - Math.min(...mins) : 0;
  for (const seg of segment(body)) {
    if (seg.t === 'md') out.push(shiftHeadings(inlineMd(seg.text).trim(), shift));
    else if (seg.t === 'box') {
      if (seg.kind === 'tip')
        out.push(
          inlineMd(seg.text)
            .trim()
            .split('\n')
            .map((l, i) => `> ${i === 0 ? '**Tip:** ' : ''}${l}`)
            .join('\n'),
        );
      else if (seg.kind === 'practise')
        out.push(
          `**Practise this:** ${parsePractise(seg.text)
            .map((l) => l.label)
            .join('; ')}`,
        );
      else
        out.push(
          `**Show the math: ${seg.title}**\n\n${shiftHeadings(inlineMd(seg.text).trim(), shift)}`,
        );
    } else if (seg.lang === 'chart')
      out.push(`*Chart: ${parseChart(seg.text, game).id} (in the app).*`);
    else if (seg.lang === 'deck') out.push(`*Flashcards: ${parseDeck(seg.text).id} (in the app).*`);
    else if (seg.lang === 'quiz') {
      const qs = parseQuizzes(seg.text, id, quizCount, game);
      quizCount += qs.length;
      out.push(...qs.map(quizMd));
    } else {
      const title = /^title:\s*(.+)$/m.exec(seg.text)?.[1]?.replace(/^["']|["']$/g, '');
      out.push(
        `*Interactive hand${title ? `: ${title}` : ''} (played at the practice table in the app).*`,
      );
    }
  }
  return out.join('\n\n');
}

// ---------- page builders ----------

type Page = PageInput & { markdown: string };

function educationalLevel(chapterIdx: number) {
  return chapterIdx <= 1 ? 'Beginner' : 'Intermediate';
}

function learnPages(content: ContentBundle, sources: Map<string, string>): Page[] {
  const hasCharts = publishedCharts().length > 0;
  const { chapters, lessons } = content;
  const total = lessons.reduce((s, l) => s + l.minutes, 0);
  const courseName = `Learn ${GAME}: from zero to solid strategy`;
  const courseDesc = describe(
    `A free ${lessons.length}-lesson ${GAME} course in ${chapters.length} chapters: ${chapters.join(
      ', ',
    )}.`,
    FILL,
  );
  const course = {
    '@type': 'Course',
    '@id': COURSE_ID,
    name: courseName,
    description: courseDesc,
    url: abs('learn/'),
    inLanguage: 'en',
    isAccessibleForFree: true,
    provider: { '@id': PERSON_ID },
    author: { '@id': PERSON_ID },
    timeRequired: iso(total),
    numberOfLessons: lessons.length,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD', category: 'Free' },
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'online',
      courseWorkload: iso(total),
    },
    image: OG_IMAGE,
  };
  const learnTrail: Crumb[] = [{ name: 'Learn', dir: 'learn/' }];

  const index: Page = {
    dir: 'learn/',
    title: `Learn ${GAME}: Free Course, ${lessons.length} Lessons | ${APP}`,
    description: courseDesc,
    type: 'website',
    trail: learnTrail,
    h1: `Learn ${GAME}`,
    ld: [
      PERSON,
      course,
      {
        '@type': 'ItemList',
        '@id': `${abs('learn/')}#lessons`,
        name: `${courseName}: lessons`,
        numberOfItems: lessons.length,
        itemListElement: lessons.map((l, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: abs(`learn/${l.id}/`),
          name: l.title,
        })),
      },
    ],
    body: [
      `<p class="lead">${lessons.length} short lessons in ${chapters.length} chapters, about ${Math.round(total / 5) * 5} minutes in all. Every lesson has a quiz, and many have hands you play at a practice table that shows your equity and pot odds before you act.</p>`,
      ctaBox('../#/learn', `Start the course in ${APP}`),
      ...chapters.map((ch, ci) => {
        const items = ch.lessons
          .map((id) => lessons.find((l) => l.id === id)!)
          .map(
            (l) =>
              `<li><a href="${l.id}/">${esc(l.title)}</a> <span class="meta">(${l.minutes} min)</span><span class="s">${esc(l.summary)}</span></li>`,
          )
          .join('\n');
        return `<section><h2>${ci + 1}. ${esc(ch.title)}</h2><p>${esc(ch.summary)}</p><ol class="lessons" start="${lessons.findIndex((l) => l.id === ch.lessons[0]) + 1}">${items}</ol></section>`;
      }),
      `<h2>Reference</h2><ul>${hasCharts ? '<li><a href="../charts/">Odds charts</a></li>' : ''}<li><a href="../glossary/">Glossary</a></li></ul>`,
    ].join('\n'),
    markdown: [
      `${lessons.length} lessons in ${chapters.length} chapters.`,
      ...chapters.map(
        (ch, ci) =>
          `### ${ci + 1}. ${ch.title}\n\n${ch.summary}\n\n${ch.lessons
            .map((id) => lessons.find((l) => l.id === id)!)
            .map((l) => `- [${l.title}](${abs(`learn/${l.id}/`)}): ${l.summary}`)
            .join('\n')}`,
      ),
    ].join('\n\n'),
  };

  const lessonPages = lessons.map((l, i): Page => {
    const dir = `learn/${l.id}/`;
    const up = upFrom(dir);
    const chIdx = chapters.findIndex((c) => c.id === l.chapterId);
    const ch = chapters[chIdx]!;
    const prev = lessons[i - 1];
    const next = lessons[i + 1];
    const long = `${l.title} | Learn ${GAME} | ${APP}`;
    const mid = `${l.title} | ${GAME} | ${APP}`;
    const seo = LESSON_SEO[l.id];
    const title =
      seo?.title ?? (long.length <= 65 ? long : mid.length <= 65 ? mid : `${l.title} | ${APP}`);
    const description = describe(seo ? `${seo.lead} ${lcFirst(l.summary)}` : l.summary, [
      `Lesson ${i + 1} of ${lessons.length} in a free ${GAME} course.`,
      FILL[1]!,
      'Includes quizzes with answers.',
      'Free, no sign-up, works offline.',
      'Play money only.',
    ]);
    const nav = `<nav class="prevnext" aria-label="Lessons">${
      prev ? `<a class="prev" href="../${prev.id}/" rel="prev">← ${esc(prev.title)}</a>` : ''
    }${next ? `<a class="next" href="../${next.id}/" rel="next">${esc(next.title)} →</a>` : ''}</nav>
<p><a href="../">All ${lessons.length} lessons</a></p>`;
    return {
      dir,
      title,
      description,
      type: 'article',
      trail: [...learnTrail, { name: l.title, dir }],
      h1: esc(l.title),
      ld: [
        PERSON,
        { '@type': 'Course', '@id': COURSE_ID, name: courseName, url: abs('learn/') },
        {
          '@type': ['Article', 'LearningResource'],
          '@id': `${abs(dir)}#lesson`,
          headline: l.title,
          name: l.title,
          description,
          abstract: l.summary,
          url: abs(dir),
          mainEntityOfPage: abs(dir),
          image: OG_IMAGE,
          inLanguage: 'en',
          timeRequired: iso(l.minutes),
          educationalLevel: educationalLevel(chIdx),
          learningResourceType: 'Lesson',
          teaches: ch.title,
          position: i + 1,
          isAccessibleForFree: true,
          isPartOf: { '@id': COURSE_ID },
          author: { '@id': PERSON_ID },
          publisher: { '@id': PERSON_ID },
        },
      ],
      body: [
        `<p class="meta">Lesson ${i + 1} of ${lessons.length} · ${esc(ch.title)} · ${l.minutes} min read</p>`,
        `<p class="lead">${esc(l.summary)}</p>`,
        lessonBodyHtml(l, up),
        ctaBox(
          `${up}#/learn/${l.id}`,
          `Open this lesson in ${APP}: free, play money`,
          'Play the hands, answer the quizzes and track your progress. Works offline.',
        ),
        nav,
      ].join('\n'),
      markdown: `${l.summary}\n\n${lessonMarkdown(sources.get(l.id) ?? '', l.id, l.game)}`,
    };
  });
  return [index, ...lessonPages];
}

function glossaryPage(content: ContentBundle): Page {
  const dir = 'glossary/';
  const termOf = new Map(content.glossary.map((g) => [g.slug, g.term] as const));
  const entries = [...content.glossary].sort((a, b) => a.term.localeCompare(b.term));
  const url = abs(dir);
  const items = entries
    .map((g) => {
      const lesson = g.lessonId ? content.lessons.find((l) => l.id === g.lessonId) : undefined;
      const see = (g.see ?? []).filter((s) => termOf.has(s));
      const extra = [
        see.length
          ? `See also: ${see.map((s) => `<a href="#${s}">${esc(termOf.get(s)!)}</a>`).join(', ')}.`
          : '',
        lesson ? `Lesson: <a href="../learn/${lesson.id}/">${esc(lesson.title)}</a>.` : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `<dt id="${g.slug}">${esc(g.term)}</dt><dd>${fixLinks(g.definition, '../', true)}${extra ? `<p class="see">${extra}</p>` : ''}</dd>`;
    })
    .join('\n');
  return {
    dir,
    title: `${GAME} Glossary: ${entries.length} Terms Explained | ${APP}`,
    description: describe(
      `Plain-English definitions of ${entries.length} ${GAME} terms, from blinds, position and outs to pot odds, equity and the nuts.`,
      FILL,
    ),
    type: 'website',
    trail: [{ name: 'Glossary', dir }],
    h1: `${GAME} glossary`,
    ld: [
      PERSON,
      {
        '@type': 'DefinedTermSet',
        '@id': `${url}#terms`,
        name: `${GAME} glossary`,
        isPartOf: [{ '@id': WEBSITE_ID }, { '@id': APP_ID }],
        about: { '@id': APP_ID },
        url,
        inLanguage: 'en',
        hasDefinedTerm: entries.map((g) => ({
          '@type': 'DefinedTerm',
          '@id': `${url}#${g.slug}`,
          name: g.term,
          description: stripTags(g.definition),
          url: `${url}#${g.slug}`,
          inDefinedTermSet: `${url}#terms`,
        })),
      },
    ],
    body: [
      `<p class="lead">${entries.length} terms, in alphabetical order, most with a link to the lesson that teaches them.</p>`,
      `<dl class="gloss">${items}</dl>`,
      ctaBox('../#/glossary', `Open the glossary in ${APP}`),
    ].join('\n'),
    markdown: entries.map((g) => `- **${g.term}**: ${stripTags(g.definition)}`).join('\n'),
  };
}

// ---------- related pages ----------

const RELATED_MAX = 5;

/** The lessons whose body embeds a chart, plus the one named by charts.json (`lessonId`). */
function lessonsForChart(content: ContentBundle, chartId: string): string[] {
  const embeds = content.lessons
    .filter((l) => l.blocks.some((b) => b.kind === 'chart' && b.chart.id === chartId))
    .map((l) => l.id);
  const named = content.charts[chartId]?.lessonId;
  return [...new Set([...(named ? [named] : []), ...embeds])].filter((id) =>
    content.lessons.some((l) => l.id === id),
  );
}

/**
 * Up to five closely related page dirs: for a lesson, the charts it embeds (at most two), then the
 * nearest lessons in the same chapter, then in the course (prev/next are already linked), then the
 * glossary; for a chart, its lessons, the other charts of its group, then the glossary. [] for the
 * index pages.
 */
export function relatedDirs(
  content: ContentBundle,
  dir: string,
  charts: readonly ChartDef[] = publishedCharts(),
): string[] {
  const { lessons, chapters } = content;
  const pick = (xs: string[]) => [...new Set(xs)].filter((d) => d !== dir).slice(0, RELATED_MAX);
  const lessonDir = (id: string) => `learn/${id}/`;
  const chartIds = new Set(charts.map((c) => c.id));
  const cm = /^charts\/([^/]+)\/$/.exec(dir);
  if (cm) {
    const def = charts.find((c) => c.id === cm[1]);
    if (!def) return [];
    return pick([
      ...lessonsForChart(content, def.id).slice(0, 2).map(lessonDir),
      ...charts.filter((c) => c.group === def.group).map((c) => chartDir(c.id)),
      ...charts.map((c) => chartDir(c.id)).slice(0, 2),
      'glossary/',
    ]);
  }
  const byDistance = (i: number, pool: string[]) =>
    pool
      .map((id) => ({ id, d: Math.abs(lessons.findIndex((l) => l.id === id) - i) }))
      .filter((x) => x.d > 1)
      .sort(
        (a, b) =>
          a.d - b.d ||
          lessons.findIndex((l) => l.id === a.id) - lessons.findIndex((l) => l.id === b.id),
      )
      .map((x) => lessonDir(x.id));
  const m = /^learn\/([^/]+)\/$/.exec(dir);
  if (!m) return [];
  const id = m[1]!;
  const i = lessons.findIndex((l) => l.id === id);
  if (i < 0) return [];
  const lesson = lessons[i]!;
  const ch = chapters.find((c) => c.id === lesson.chapterId);
  const own = [
    ...lesson.blocks.flatMap((b) => (b.kind === 'chart' ? [b.chart.id] : [])),
    ...charts.filter((c) => content.charts[c.id]?.lessonId === id).map((c) => c.id),
  ].filter((c) => chartIds.has(c));
  return pick([
    ...[...new Set(own)].slice(0, 2).map(chartDir),
    ...byDistance(i, ch?.lessons ?? []),
    ...byDistance(
      i,
      lessons.map((l) => l.id),
    ),
    'glossary/',
  ]);
}

function withRelated(content: ContentBundle, pages: Page[]): Page[] {
  const label = new Map(pages.map((p) => [p.dir, stripTags(p.h1)] as const));
  return pages.map((p) => {
    const rel = relatedDirs(content, p.dir).filter((d) => label.has(d));
    if (!rel.length) return p;
    const up = upFrom(p.dir);
    return {
      ...p,
      body: `${p.body}
<nav class="related" aria-labelledby="related-h"><h2 id="related-h">Related</h2><ul>${rel
        .map((d) => `<li><a href="${up}${d}">${esc(label.get(d)!)}</a></li>`)
        .join('')}</ul></nav>`,
      markdown: `${p.markdown.trim()}

Related: ${rel.map((d) => `[${label.get(d)!}](${abs(d)})`).join(', ')}`,
    };
  });
}

// ---------- SPA head, sitemap, llms ----------

function spaHead(content: ContentBundle) {
  const hasCharts = publishedCharts().length > 0;
  const title = `${GAME}: Free Course and Practice Table | ${APP}`;
  const description = describe(
    `Learn ${GAME} free: ${content.lessons.length} short lessons, odds charts, flashcards and a play-money table that shows your equity and pot odds before you act.`,
    FILL.slice(2),
  );
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      PERSON,
      WEBSITE,
      {
        '@type': 'WebApplication',
        '@id': APP_ID,
        name: `${APP}: ${GAME} trainer`,
        alternateName: APP,
        url: BASE_URL,
        description,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Any (web browser)',
        inLanguage: 'en',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
        image: OG_IMAGE,
        author: { '@id': PERSON_ID },
        isPartOf: { '@id': WEBSITE_ID },
      },
    ],
  };
  const head = [
    metaTags({ title, description, url: BASE_URL, type: 'website' }),
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ');
  const noscript = `<noscript><div style="max-width:40rem;margin:2rem auto;padding:0 16px;font:17px/1.6 system-ui,sans-serif;color:#f1e9f5;background:#3b1f4a">
<h1>${GAME}: free lessons, odds charts and a practice table</h1>
<p>pokey teaches ${GAME} from zero to solid strategy in ${content.lessons.length} short lessons, with odds charts, flashcards and a play-money practice table that shows your equity and pot odds before you act. The interactive parts need JavaScript, but you can read everything below without it.</p>
<ul><li><a style="color:#d9b8ec" href="./learn/">The course: all ${content.lessons.length} lessons</a></li>${hasCharts ? '<li><a style="color:#d9b8ec" href="./charts/">Odds charts</a></li>' : ''}<li><a style="color:#d9b8ec" href="./glossary/">Glossary</a></li></ul>
<p>For education only, with play money only. If gambling is hurting you or someone you know, call or text 1-800-GAMBLER (US).</p>
</div></noscript>`;
  return { title, description, head, noscript };
}

export function generateSite(root: string): SeoSite {
  const content = buildContent(root);
  const sources = new Map<string, string>();
  for (const f of readSources(root).lessonFiles) {
    const id = splitFrontMatter(f.source).data.id;
    if (typeof id === 'string') sources.set(id, f.source);
  }
  const unflagged: Page[] = withRelated(content, [
    ...learnPages(content, sources),
    ...chartPages(content, fixLinks, stripTags),
    glossaryPage(content),
  ]);
  // Placeholder (`sample-*`) pages are emitted with noindex and kept out of every listing; the hub
  // pages go with them while all they list is placeholder.
  const allSample = (dirs: string[]) => dirs.length > 0 && dirs.every(isSampleDir);
  const hubSample: Record<string, boolean> = {
    'learn/': allSample(content.lessons.map((l) => `learn/${l.id}/`)),
    'charts/': allSample(publishedCharts().map((c) => chartDir(c.id))),
  };
  const raw: Page[] = unflagged.map((p) => ({
    ...p,
    noindex: isSampleDir(p.dir) || (hubSample[p.dir] ?? false),
  }));
  const all: StaticPage[] = raw.map((p) => ({
    dir: p.dir,
    title: p.title,
    description: p.description,
    html: renderPage(p),
    noindex: !!p.noindex,
    markdown: p.markdown,
  }));
  const pages = all.filter((p) => !p.noindex); // what the listings below mention
  const urls = [BASE_URL, ...pages.map((p) => abs(p.dir))];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}
</urlset>
`;
  const lessons = content.lessons.filter((l) => !isSampleDir(`learn/${l.id}/`));
  const has = (dir: string) => pages.some((p) => p.dir === dir);
  const chartLines = pages
    .filter((p) => p.dir.startsWith('charts/'))
    .map((p) => `- [${p.title.split(' | ')[0]}](${abs(p.dir)}): ${p.description}`)
    .join('\n')
    .concat(pages.some((p) => p.dir.startsWith('charts/')) ? '\n' : '');
  const llms = `# pokey: ${GAME}

> pokey is a free, phone-first web app by creynia (part of Know the Odds, ${ORIGIN}/) that teaches ${GAME} from zero to solid strategy: ${lessons.length} short lessons, odds charts, spaced-repetition flashcards and a play-money 6-max practice table that shows your equity, pot odds and a verdict before you act. It is for education only, with play money only.

The app itself is a single-page app at ${BASE_URL}. Every lesson and reference page below is also published as plain HTML, and the full text is in ${BASE_URL}llms-full.txt.

## Course

${has('learn/') ? `- [Learn ${GAME}](${abs('learn/')}): course index, ${content.chapters.length} ${content.chapters.length === 1 ? 'chapter' : 'chapters'}\n` : ''}${lessons.map((l) => `- [${l.title}](${abs(`learn/${l.id}/`)}): ${l.summary}`).join('\n')}

## Reference

${chartLines}${has('glossary/') ? `- [Glossary](${abs('glossary/')}): ${content.glossary.length} ${GAME} terms\n` : ''}

## App

- [pokey](${BASE_URL}): the interactive app (lessons, charts, flashcards, practice table); free, no sign-up, works offline

## Optional

- [Full text](${BASE_URL}llms-full.txt): every page above as markdown
- [Know the Odds](${ORIGIN}/): the other casino-math apps by creynia
`;
  const llmsFull = `# pokey: ${GAME}, full text

> The full readable text of every static page of pokey (${BASE_URL}), a free ${GAME} course and play-money practice app by creynia. Education only.

${pages.map((p) => `## ${stripTags(raw.find((r) => r.dir === p.dir)!.h1)}\n\nURL: ${abs(p.dir)}\n\n${p.markdown.trim()}`).join('\n\n---\n\n')}
`;
  return { pages: all, sitemap, llms, llmsFull, spa: spaHead(content) };
}
