// @vitest-environment node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LESSON_SEO, generateSite, relatedDirs } from '../../build/seo/pages';
import { BASE_URL, isSampleDir, isStaticPath } from '../../build/seo/site';
import { publishedCharts } from '../../build/seo/charts';
import { buildContent } from '../../src/content/load';

const root = process.cwd();
const site = generateSite(root);
const content = buildContent(root);
const sitemapUrls = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);

describe('static SEO pages (generated)', () => {
  it('has a page for every shipped lesson, plus the index and reference pages', () => {
    const dirs = site.pages.map((p) => p.dir);
    for (const l of content.lessons) expect(dirs).toContain(`learn/${l.id}/`);
    for (const d of ['learn/', 'charts/', 'glossary/']) expect(dirs).toContain(d);
    for (const c of publishedCharts()) expect(dirs).toContain(`charts/${c.id}/`);
    expect(new Set(dirs).size).toBe(dirs.length);
    expect(dirs.every((d) => d.endsWith('/') && isStaticPath(d))).toBe(true);
  });

  it.each(site.pages.map((p) => [p.dir, p] as const))(
    '%s has one h1, title, description, canonical',
    (dir, p) => {
      const h = p.html;
      expect(h.match(/<h1[\s>]/g) ?? []).toHaveLength(1);
      expect(h).toMatch(/<html lang="en">/);
      expect(h.match(/<title>[^<]+<\/title>/g) ?? []).toHaveLength(1);
      expect(h.match(/<meta name="description" content="[^"]+"/g) ?? []).toHaveLength(1);
      expect(h).toContain(`<link rel="canonical" href="${BASE_URL}${dir}" />`);
      expect(h).toContain(`<meta property="og:url" content="${BASE_URL}${dir}" />`);
      expect(h).toContain('https://creynia.com/assets/og/pokey.jpg');
      expect(h).toContain('1-800-GAMBLER');
      expect(h).not.toMatch(/creynia\.github\.io/);
      expect(p.description.length).toBeGreaterThanOrEqual(100);
      expect(p.description.length).toBeLessThanOrEqual(160);
      // JSON-LD parses and carries a breadcrumb.
      const ld = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(h)?.[1] ?? '';
      const graph = (JSON.parse(ld) as { '@graph': { '@type': unknown }[] })['@graph'];
      expect(graph.some((n) => n['@type'] === 'BreadcrumbList')).toBe(true);
      // No JS, no unrendered lesson syntax, no links into the SPA that skip the relative base.
      // The only script is the landing site's count snippet (gated to creynia.com, no DNT/GPC).
      const scripts = [
        ...h.matchAll(/<script(?! type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/g),
      ];
      expect(scripts).toHaveLength(1);
      expect(scripts[0]![1]).toContain("l.protocol!=='https:'");
      expect(scripts[0]![1]).toContain('doNotTrack');
      expect(scripts[0]![1]).toContain('globalPrivacyControl');
      expect(scripts[0]![1]).toContain('webdriver');
      expect(h).not.toContain('<img src="https://creynia.goatcounter.com');
      expect(h).not.toMatch(/\{\{|\[\[|^:::|```/m);
      expect(h).not.toMatch(/href="#\//);
      expect(h.match(/creynia\.goatcounter\.com\/count/g) ?? []).toHaveLength(1);
      // Placeholder pages never get indexed.
      expect(/<meta name="robots" content="noindex" \/>/.test(h)).toBe(p.noindex);
    },
  );

  it('lesson pages link into the app with a relative hash route', () => {
    for (const l of content.lessons) {
      const p = site.pages.find((x) => x.dir === `learn/${l.id}/`)!;
      expect(p.html).toContain(`href="../../#/learn/${l.id}"`);
      expect(p.title).toContain(LESSON_SEO[l.id]?.title ?? l.title);
    }
  });

  it('sitemap lists the SPA root and exactly the indexable pages', () => {
    expect(sitemapUrls(site.sitemap).sort()).toEqual(
      [BASE_URL, ...site.pages.filter((p) => !p.noindex).map((p) => BASE_URL + p.dir)].sort(),
    );
    expect(site.sitemap).not.toContain('<lastmod>');
  });

  it('llms.txt links every page and llms-full.txt has no raw lesson syntax', () => {
    expect(site.llms).toMatch(/^# pokey: Texas Hold'em and Omaha\n\n> /);
    for (const p of site.pages.filter((x) => !x.noindex))
      expect(site.llms).toContain(`(${BASE_URL}${p.dir})`);
    expect(site.llmsFull).not.toMatch(/\{\{|\[\[|^:::|```(scene|quiz|chart|deck)/m);
    for (const l of content.lessons.filter((x) => !isSampleDir(`learn/${x.id}/`)))
      expect(site.llmsFull).toContain(`## ${l.title}`);
  });

  it('SPA head has canonical, OG, WebApplication JSON-LD and a noscript fallback', () => {
    expect(site.spa.title.length).toBeLessThanOrEqual(65);
    expect(site.spa.head).toContain(`<link rel="canonical" href="${BASE_URL}" />`);
    expect(site.spa.head).toContain('"@type":"WebApplication"');
    expect(site.spa.noscript).toContain('href="./learn/"');
  });
});

describe('placeholder pages', () => {
  const sample = site.pages.filter((p) => isSampleDir(p.dir));
  it('are noindex and absent from the sitemap and both llms files', () => {
    for (const p of sample) {
      expect(p.noindex).toBe(true);
      expect(site.sitemap).not.toContain(p.dir);
      expect(site.llms).not.toContain(p.dir);
      expect(site.llmsFull).not.toContain(`URL: ${BASE_URL}${p.dir}`);
    }
    expect(site.sitemap).not.toMatch(/sample-/);
    expect(site.llms + site.llmsFull).not.toMatch(/\/sample-/);
  });
  it('detects placeholder dirs', () => {
    expect(isSampleDir('learn/sample-cards/')).toBe(true);
    expect(isSampleDir('charts/sample-chart/')).toBe(true);
    expect(isSampleDir('learn/welcome/')).toBe(false);
    expect(isSampleDir('learn/samplers/')).toBe(false);
  });
});

describe('Related blocks', () => {
  const dirs = new Set(site.pages.map((p) => p.dir));
  const hubs = new Set(['learn/', 'charts/', 'glossary/']);
  it.each(site.pages.map((p) => [p.dir, p] as const))('%s', (dir, p) => {
    const rel = relatedDirs(content, dir);
    if (hubs.has(dir)) {
      expect(rel).toEqual([]);
      expect(p.html).not.toContain('class="related"');
      return;
    }
    expect(rel.length).toBeLessThanOrEqual(5);
    expect(new Set(rel).size).toBe(rel.length);
    expect(rel).not.toContain(dir);
    for (const d of rel) expect(dirs.has(d)).toBe(true);
    const block = /<nav class="related"[\s\S]*?<\/nav>/.exec(p.html)?.[0] ?? '';
    const up = '../'.repeat(dir.split('/').filter(Boolean).length);
    expect([...block.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(rel.map((d) => up + d));
  });
  it('is deterministic', () => {
    expect(generateSite(root).pages.map((p) => p.html)).toEqual(site.pages.map((p) => p.html));
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

// Runs against a real `npm run build` (CI runs build:all before tests).
describe.skipIf(!existsSync('dist/sitemap.xml'))('dist static pages', () => {
  it('sitemap URLs == emitted indexable index.html pages (plus the SPA root)', () => {
    const pages = walk('dist')
      .map((f) => relative('dist', f).split('\\').join('/'))
      .filter((f) => f.endsWith('index.html'))
      .filter(
        (f) =>
          f === 'index.html' ||
          !/name="robots" content="noindex"/.test(readFileSync(join('dist', f), 'utf8')),
      )
      .map((f) => BASE_URL + f.replace(/index\.html$/, ''));
    expect(sitemapUrls(readFileSync('dist/sitemap.xml', 'utf8')).sort()).toEqual(pages.sort());
    expect(existsSync('dist/llms.txt')).toBe(true);
    expect(existsSync('dist/llms-full.txt')).toBe(true);
  });
  it('the SPA root has the improved head', () => {
    const html = readFileSync('dist/index.html', 'utf8');
    expect(html).toMatch(/<title>[^<]*pokey[^<]*<\/title>/);
    expect(html.match(/<meta name="description"/g) ?? []).toHaveLength(1);
    expect(html).toContain(`<link rel="canonical" href="${BASE_URL}" />`);
    expect(html).toContain('<noscript>');
  });
});
