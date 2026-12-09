// Static, JS-free chart pages: `charts/` (the index) and `charts/<chartId>/` (one page per chart,
// every table a real <table>). The numbers come from the chart registry (`ChartDef.data`) at build
// time, so the page can never disagree with the app; the words (title, summary, how to read)
// come from content/charts.json (`ChartCopy`). Works with the WP0 sample registry and with the
// study WP's real one: nothing here names a chart id.
import { CHARTS } from '../../src/sim/charts';
import type { ChartCell, ChartData, ChartDef, ChartGroup, Exactness } from '../../src/sim/charts';
import { cardFace, cardsHtml, parseGroup, splitInline } from '../../src/content/cards';
import { GAMES } from '../../src/sim/engine';
import type { GameId } from '../../src/sim/engine';
import type { ContentBundle } from '../../src/content/types';
import {
  APP,
  APP_ID,
  WEBSITE_ID,
  GAME,
  OG_IMAGE,
  PERSON,
  PERSON_ID,
  abs,
  ctaBox,
  describe,
  esc,
  upFrom,
} from './site';
import type { Crumb, PageInput } from './site';

export type ChartPage = PageInput & { markdown: string };

export const CHART_GROUP_LABEL: Record<ChartGroup, string> = {
  rankings: 'Hand rankings',
  odds: 'Outs, pot odds and equity',
  preflop: 'Preflop charts',
  omaha: 'Omaha hand charts',
  hilo: 'Hi-lo and low hands',
  bankroll: 'Bankroll and variance',
};
const GROUP_ORDER = Object.keys(CHART_GROUP_LABEL) as ChartGroup[];

/** Variants of one chart (game x parameter values) per page; the default variants always come first. */
const MAX_VARIANTS = 24;

const FILL = [
  `A free ${GAME} odds chart from pokey.`,
  'Every number is exact or labelled as simulated.',
  'Free, no sign-up, works offline. Play money only.',
];

const RANKS = 'AKQJT98765432';

/** The registry entries that get a page: the WP0 `sample-*` entries only when nothing else exists. */
export function publishedCharts(charts: readonly ChartDef[] = CHARTS): ChartDef[] {
  const real = charts.filter((c) => !c.id.startsWith('sample-'));
  return [...(real.length ? real : charts)];
}

export const chartDir = (id: string) => `charts/${id}/`;

export function exactnessText(e: Exactness): string {
  return e.exact
    ? 'Exact: computed by enumeration or exact arithmetic.'
    : `Simulated: n = ${e.samples.toLocaleString('en-US')} (${e.method === 'mc' ? 'Monte Carlo' : 'sampled enumeration'}).`;
}

interface Variant {
  game: GameId;
  params: Record<string, string>;
  label: string;
}

/** Game x parameter combinations of a chart, defaults first, capped at MAX_VARIANTS. */
export function chartVariants(def: ChartDef): Variant[] {
  const params = def.params ?? [];
  let combos: { params: Record<string, string>; labels: string[] }[] = [{ params: {}, labels: [] }];
  for (const p of params) {
    const ordered = [...p.values].sort(
      (a, b) => Number(b.id === p.default) - Number(a.id === p.default),
    );
    combos = combos.flatMap((c) =>
      ordered.map((v) => ({
        params: { ...c.params, [p.id]: v.id },
        labels: [...c.labels, v.label],
      })),
    );
  }
  const out: Variant[] = [];
  for (const game of def.games)
    for (const c of combos)
      out.push({
        game,
        params: c.params,
        label: [def.games.length > 1 ? GAMES[game].label : '', ...c.labels]
          .filter(Boolean)
          .join(', '),
      });
  if (out.length > MAX_VARIANTS)
    console.warn(
      `seo: chart "${def.id}" has ${out.length} variants; the static page shows the first ${MAX_VARIANTS}`,
    );
  return out.slice(0, MAX_VARIANTS);
}

// ---------- rendering one ChartData ----------

/** `{{As Kd}}` card tokens as accessible HTML (the lessons' rendering), other text escaped. */
const richHtml = (text: string) =>
  splitInline(text)
    .map((x) => (x.t === 'text' ? esc(x.text) : cardsHtml(x.codes)))
    .join('');
/** The same text as plain characters: 'A♠ K♦' (markdown, attributes, llms.txt). */
export const plainText = (text: string) =>
  text.replace(/\{\{([^{}]*)\}\}/g, (_m, codes: string) =>
    parseGroup(codes)
      .map((c) => {
        const f = cardFace(c);
        return f.rank + f.glyph.replace('\uFE0E', '');
      })
      .join(' '),
  );

const cellHtml = (c: ChartCell | undefined, tag: 'td' | 'th' = 'td') => {
  if (!c) return `<${tag}></${tag}>`;
  const num = c.value !== undefined && /^[\s\d.,%+\-−:/x×]*$/.test(c.text) ? ' class="num"' : '';
  const title = c.label ? ` title="${esc(plainText(c.label))}"` : '';
  return `<${tag}${num}${title}>${richHtml(c.text)}</${tag}>`;
};

/** 13x13 grid key for a rank pair: pairs on the diagonal, suited above it, offsuit below. */
export function gridKey(row: number, col: number): string {
  const a = RANKS[Math.min(row, col)]!;
  const b = RANKS[Math.max(row, col)]!;
  return row === col ? a + b : row < col ? `${a}${b}s` : `${a}${b}o`;
}

const toneClass = (tone: string | undefined) =>
  tone ? ` class="t-${tone.replace(/[^a-z0-9_-]/gi, '')}"` : '';

export function chartDataHtml(data: ChartData, caption: string): string {
  const badge = `<p class="meta"><strong>${esc(exactnessText(data.exactness))}</strong>${data.note ? ` ${esc(data.note)}` : ''}</p>`;
  if (data.kind === 'table') {
    const head = data.columns.map((c) => `<th scope="col">${richHtml(c)}</th>`).join('');
    const rows = data.rows
      .map(
        (r) =>
          `<tr>${r.map((c, i) => (i === 0 ? cellHtml(c, 'th').replace('<th', '<th scope="row"') : cellHtml(c))).join('')}</tr>`,
      )
      .join('');
    return `${badge}<table><caption class="vh">${esc(caption)}</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
  }
  const head = [...RANKS].map((r) => `<th scope="col">${r}</th>`).join('');
  const rows = [...RANKS]
    .map((rr, r) => {
      const tds = [...RANKS]
        .map((_c, c) => {
          const key = gridKey(r, c);
          const cell = data.cells[key];
          const title = ` title="${esc(plainText(cell?.label ?? key))}"`;
          return `<td${toneClass(cell?.tone)}${title}>${richHtml(cell?.text ?? '')}</td>`;
        })
        .join('');
      return `<tr><th scope="row">${rr}</th>${tds}</tr>`;
    })
    .join('');
  const legend = data.legend.length
    ? `<ul class="legend">${data.legend.map((l) => `<li><span class="sw t-${l.tone.replace(/[^a-z0-9_-]/gi, '')}">${esc(l.tone)}</span> ${esc(l.label)}</li>`).join('')}</ul>`
    : '';
  return `${badge}<div class="grid-wrap"><table class="grid"><caption class="vh">${esc(caption)}. Pairs on the diagonal, suited hands above it, offsuit below.</caption><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table></div>${legend}`;
}

const mdCell = (c: ChartCell | undefined) => plainText(c?.text ?? '').replace(/\|/g, '\\|');

export function chartDataMarkdown(data: ChartData): string {
  const note = `${exactnessText(data.exactness)}${data.note ? ` ${data.note}` : ''}`;
  if (data.kind === 'table')
    return `${note}\n\n| ${data.columns.join(' | ')} |\n| ${data.columns.map(() => '---').join(' | ')} |\n${data.rows
      .map((r) => `| ${r.map(mdCell).join(' | ')} |`)
      .join('\n')}`;
  const rows = [...RANKS].map(
    (rr, r) =>
      `| ${rr} | ${[...RANKS].map((_c, c) => mdCell(data.cells[gridKey(r, c)])).join(' | ')} |`,
  );
  return `${note} Pairs on the diagonal, suited above it, offsuit below. ${data.legend
    .map((l) => `${l.tone}: ${l.label}`)
    .join(
      '; ',
    )}\n\n|   | ${[...RANKS].join(' | ')} |\n| --- | ${[...RANKS].map(() => '---').join(' | ')} |\n${rows.join('\n')}`;
}

// ---------- pages ----------

const gamesText = (games: GameId[]) => games.map((g) => GAMES[g].label).join(', ');

/** `charts/` and `charts/<id>/` for every published chart. `fixLinks` rewrites SPA glossary links. */
export function chartPages(
  content: ContentBundle,
  fixLinks: (html: string, up: string) => string,
  stripTags: (html: string) => string,
  charts: readonly ChartDef[] = CHARTS,
): ChartPage[] {
  const defs = publishedCharts(charts);
  if (!defs.length) return [];
  const copy = (id: string) => content.charts[id];
  const titleOf = (d: ChartDef) => copy(d.id)?.title ?? d.id;
  const trail: Crumb[] = [{ name: 'Charts', dir: 'charts/' }];

  const index: ChartPage = {
    dir: 'charts/',
    title: `${GAME} Odds Charts: Free Reference Tables | ${APP}`,
    description: describe(
      `Free ${GAME} odds charts: hand rankings, outs to odds, pot odds, preflop starting hands by position and hand equities. Exact or labelled as simulated.`,
      FILL.slice(1),
    ),
    type: 'website',
    trail,
    h1: `${GAME} odds charts`,
    ld: [
      PERSON,
      {
        '@type': 'ItemList',
        '@id': `${abs('charts/')}#charts`,
        name: `${GAME} odds charts`,
        isPartOf: [{ '@id': WEBSITE_ID }, { '@id': APP_ID }],
        numberOfItems: defs.length,
        itemListElement: defs.map((d, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: abs(chartDir(d.id)),
          name: titleOf(d),
        })),
      },
    ],
    body: [
      `<p class="lead">${defs.length} reference charts for ${GAME}. Every number is exact or labelled as simulated, with its sample size.</p>`,
      ctaBox('../#/practice/charts', `Open the charts in ${APP}`),
      ...GROUP_ORDER.filter((g) => defs.some((d) => d.group === g)).map(
        (g) =>
          `<section><h2>${esc(CHART_GROUP_LABEL[g])}</h2><ul class="lessons">${defs
            .filter((d) => d.group === g)
            .map(
              (d) =>
                `<li><a href="${d.id}/">${esc(titleOf(d))}</a>${copy(d.id)?.summary ? `<span class="s">${esc(copy(d.id)!.summary)}</span>` : ''}</li>`,
            )
            .join('')}</ul></section>`,
      ),
      `<h2>Reference</h2><ul><li><a href="../learn/">The course</a></li><li><a href="../glossary/">Glossary</a></li></ul>`,
    ].join('\n'),
    markdown: GROUP_ORDER.filter((g) => defs.some((d) => d.group === g))
      .map(
        (g) =>
          `### ${CHART_GROUP_LABEL[g]}\n\n${defs
            .filter((d) => d.group === g)
            .map((d) => `- [${titleOf(d)}](${abs(chartDir(d.id))}): ${copy(d.id)?.summary ?? ''}`)
            .join('\n')}`,
      )
      .join('\n\n'),
  };

  const pages = defs.map((d): ChartPage => {
    const dir = chartDir(d.id);
    const up = upFrom(dir);
    const c = copy(d.id);
    const name = titleOf(d);
    const long = `${name} | ${GAME} Odds Chart | ${APP}`;
    const mid = `${name} | ${GAME} | ${APP}`;
    const title = long.length <= 65 ? long : mid.length <= 65 ? mid : `${name} | ${APP}`;
    const description = describe(c?.summary ?? `${name}: a ${GAME} odds chart.`, [
      `For ${gamesText(d.games)}.`,
      ...FILL,
    ]);
    const variants = chartVariants(d).map((v) => {
      const data = d.data(v.game, v.params);
      return { v, data, caption: [name, v.label].filter(Boolean).join(': ') };
    });
    const lesson = c?.lessonId ? content.lessons.find((l) => l.id === c.lessonId) : undefined;
    const sections = variants.map(
      ({ v, data, caption }) =>
        `<section>${v.label ? `<h2>${esc(v.label)}</h2>` : '<h2>The chart</h2>'}${chartDataHtml(data, caption)}</section>`,
    );
    const first = variants[0]?.data;
    const links = [
      lesson ? `<li>Lesson: <a href="${up}learn/${lesson.id}/">${esc(lesson.title)}</a></li>` : '',
      `<li><a href="../">All charts</a></li><li><a href="${up}glossary/">Glossary</a></li>`,
    ].join('');
    return {
      dir,
      title,
      description,
      type: 'article',
      trail: [...trail, { name, dir }],
      h1: esc(name),
      ld: [
        PERSON,
        {
          '@type': ['Article', 'LearningResource'],
          '@id': `${abs(dir)}#chart`,
          headline: name,
          name,
          description,
          url: abs(dir),
          mainEntityOfPage: abs(dir),
          image: OG_IMAGE,
          inLanguage: 'en',
          learningResourceType: 'Reference chart',
          keywords: gamesText(d.games),
          about: { '@id': APP_ID },
          isPartOf: [{ '@id': WEBSITE_ID }, { '@id': APP_ID }],
          isAccessibleForFree: true,
          author: { '@id': PERSON_ID },
          publisher: { '@id': PERSON_ID },
        },
      ],
      body: [
        c?.summary ? `<p class="lead">${esc(c.summary)}</p>` : '',
        `<p class="meta">${esc(CHART_GROUP_LABEL[d.group])} · ${esc(gamesText(d.games))}${first ? ` · ${first.exactness.exact ? 'exact' : 'simulated'}` : ''}</p>`,
        c?.howToRead ? `<h2>How to read it</h2>\n${fixLinks(c.howToRead, up)}` : '',
        ...sections,
        ctaBox(
          `${up}#/practice/charts/${d.id}`,
          `Open this chart in ${APP}`,
          'Switch games and positions, jump to the lesson, and practise it as flashcards. Works offline.',
        ),
        `<ul>${links}</ul>`,
      ]
        .filter(Boolean)
        .join('\n'),
      markdown: [
        c?.summary ?? '',
        c?.howToRead ? `**How to read it:** ${stripTags(c.howToRead)}` : '',
        ...variants.map(
          ({ v, data }) => `${v.label ? `#### ${v.label}\n\n` : ''}${chartDataMarkdown(data)}`,
        ),
      ]
        .filter(Boolean)
        .join('\n\n'),
    };
  });
  return [index, ...pages];
}
