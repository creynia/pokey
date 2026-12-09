// @vitest-environment node
// Lints a temporary bad import in each layer and expects an error, so the layering rules in
// eslint.config.js can't silently stop working (architecture.md §6.1).
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

// The files below don't exist, so the type-aware project service can't load them: lint them
// without type information and switch the type-checked rules off. Layering rules still run.
const typed = Object.fromEntries(
  tseslint.configs.recommendedTypeChecked.flatMap((c) =>
    Object.keys(c.rules ?? {}).map((r) => [r, 'off'] as const),
  ),
);
const eslint = new ESLint({
  cwd: process.cwd(),
  overrideConfig: [
    {
      languageOptions: { parserOptions: { projectService: false, project: false } },
      rules: typed,
    },
  ] as never,
});

async function violations(filePath: string, code: string): Promise<string[]> {
  const [res] = await eslint.lintText(code, { filePath });
  return (res?.messages ?? [])
    .filter((m) => m.ruleId === 'no-restricted-imports' || m.ruleId === 'no-restricted-globals')
    .map((m) => `${m.ruleId}: ${m.message}`);
}

const bad: [string, string, string][] = [
  ['engine imports math', 'src/sim/engine/__tmp.ts', "import '../math/types';"],
  ['engine imports preact', 'src/sim/engine/__tmp.ts', "import 'preact';"],
  ['engine imports the sim barrel', 'src/sim/engine/__tmp.ts', "import '..';"],
  ['engine (nested) imports bots', 'src/sim/engine/a/__tmp.ts', "import '../../bots';"],
  ['math imports bots', 'src/sim/math/__tmp.ts', "import '../bots';"],
  ['math imports app', 'src/sim/math/__tmp.ts', "import '../../app/store';"],
  ['bots imports charts', 'src/sim/bots/__tmp.ts', "import '../charts';"],
  ['bots imports scene', 'src/sim/bots/__tmp.ts', "import '../scene';"],
  ['charts imports bots', 'src/sim/charts/__tmp.ts', "import '../bots';"],
  ['charts imports flash', 'src/sim/charts/__tmp.ts', "import '../flash';"],
  ['flash imports scene', 'src/sim/flash/__tmp.ts', "import '../scene';"],
  ['flash imports bots', 'src/sim/flash/__tmp.ts', "import '../bots';"],
  ['scene imports charts', 'src/sim/scene/__tmp.ts', "import '../charts';"],
  ['scene imports worker', 'src/sim/scene/__tmp.ts', "import '../worker/client';"],
  ['worker imports flash', 'src/sim/worker/__tmp.ts', "import '../flash';"],
  ['worker imports ui', 'src/sim/worker/__tmp.ts', "import '../ui/Simulator';"],
  ['worker imports app', 'src/sim/worker/__tmp.ts', "import '../../app/settings';"],
  ['ui imports app', 'src/sim/ui/__tmp.ts', "import '../../app/settings';"],
  ['ui imports worker internals', 'src/sim/ui/__tmp.ts', "import '../worker/runner';"],
  ['content imports app', 'src/content/__tmp.ts', "import '../app/settings';"],
  ['content imports the worker', 'src/content/__tmp.ts', "import '../sim/worker';"],
  ['pwa imports app', 'src/pwa/__tmp.ts', "import '../app/settings';"],
  ['pwa imports sim', 'src/pwa/__tmp.ts', "import '../sim/engine';"],
  ['engine uses document', 'src/sim/engine/__tmp.ts', 'export const a = document.title;'],
  ['math uses localStorage', 'src/sim/math/__tmp.ts', 'export const a = localStorage;'],
  ['flash uses window', 'src/sim/flash/__tmp.ts', 'export const a = window;'],
  ['worker uses window', 'src/sim/worker/__tmp.ts', 'export const a = window;'],
];

const good: [string, string, string][] = [
  ['engine imports itself', 'src/sim/engine/__tmp.ts', "import './types';\nexport const a = 1;"],
  ['math imports engine', 'src/sim/math/__tmp.ts', "import '../engine';\nexport const a = 1;"],
  ['bots imports math', 'src/sim/bots/__tmp.ts', "import '../math';\nexport const a = 1;"],
  ['charts imports math', 'src/sim/charts/__tmp.ts', "import '../math';\nexport const a = 1;"],
  ['flash imports charts', 'src/sim/flash/__tmp.ts', "import '../charts';\nexport const a = 1;"],
  ['scene imports bots', 'src/sim/scene/__tmp.ts', "import '../bots';\nexport const a = 1;"],
  ['worker imports charts', 'src/sim/worker/__tmp.ts', "import '../charts';\nexport const a = 1;"],
  ['ui imports the worker client', 'src/sim/ui/__tmp.ts', "import '../worker/client';"],
  [
    'content imports a sim barrel',
    'src/content/__tmp.ts',
    "import '../sim/flash';\nexport const a = 1;",
  ],
  ['app imports the sim', 'src/app/__tmp.ts', "import '../sim';\nexport const a = 1;"],
];

describe('layering lint', () => {
  it.each(bad)('rejects: %s', async (_name, path, code) => {
    expect((await violations(path, code)).length).toBeGreaterThan(0);
  });
  it.each(good)('allows: %s', async (_name, path, code) => {
    expect(await violations(path, code)).toEqual([]);
  });
});
