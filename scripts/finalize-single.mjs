// Renames dist-single/index.html -> dist-single/pokey.html and fails the build if the
// result references anything external (src=/href= other than data:, #fragment, or an
// absolute https:// link, which is only allowed as a plain anchor in lesson prose).
import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';

// Size budget (architecture.md 6.4): target <= 800 kB, hard fail at 1,100 kB.
const TARGET_SINGLE_BYTES = 800_000;
const MAX_SINGLE_BYTES = 1_100_000;

const dir = 'dist-single';
if (existsSync(`${dir}/index.html`)) renameSync(`${dir}/index.html`, `${dir}/pokey.html`);
if (!existsSync(`${dir}/pokey.html`)) {
  console.error('finalize-single: dist-single/pokey.html missing');
  process.exit(1);
}

// The offline copy never counts (analytics.ts is off for file:// and __SINGLE_FILE__), so the
// GoatCounter endpoint is stubbed out of the file: the shipped code has no URL to call.
const COUNT_URL = 'https://creynia.goatcounter.com/count';
let html = readFileSync(`${dir}/pokey.html`, 'utf8');
if (html.includes(COUNT_URL)) {
  html = html.split(COUNT_URL).join('');
  writeFileSync(`${dir}/pokey.html`, html);
}
const bad = [];
// Literal attributes in the HTML shell only (inline script/style bodies are skipped).
const shell = html
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (m) => m.slice(0, m.indexOf('>') + 1))
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
for (const m of shell.matchAll(/<([a-z0-9]+)\b[^>]*?\s(src|href)\s*=\s*("([^"]*)"|'([^']*)')/gi)) {
  const tag = m[1].toLowerCase();
  const val = (m[4] ?? m[5] ?? '').trim();
  if (val.startsWith('data:') || val.startsWith('#')) continue;
  if (tag === 'a' && /^https:\/\//.test(val)) continue;
  bad.push(`<${tag} ${m[2]}="${val.slice(0, 80)}">`);
}
if (/\brel\s*=\s*["']?(manifest|apple-touch-icon|stylesheet|modulepreload)/i.test(shell)) {
  bad.push('manifest/apple-touch-icon/stylesheet/modulepreload link');
}
if (/goatcounter/i.test(html)) bad.push('GoatCounter reference');
if (/\bnavigator\.serviceWorker\.register\b/.test(html)) bad.push('service worker registration');

const size = statSync(`${dir}/pokey.html`).size;
if (size > MAX_SINGLE_BYTES) bad.push(`size ${size} B exceeds the ${MAX_SINGLE_BYTES} B budget`);

if (bad.length) {
  console.error('finalize-single: external references found:\n  ' + bad.join('\n  '));
  process.exit(1);
}
if (size > TARGET_SINGLE_BYTES) {
  console.warn(`finalize-single: WARNING ${size} B is over the ${TARGET_SINGLE_BYTES} B target`);
}
console.log(`finalize-single: dist-single/pokey.html (no external references, ${size} B)`);
