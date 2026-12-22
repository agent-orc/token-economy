// Checks the C# examples of the website and README.md for outdated models and
// for the package version they state.
//
// 1. An example fails when it names a model (a KnownModels constant or a model
//    id string) and the catalogue has a newer version in the same family, for
//    example KnownModels.ClaudeSonnet5 while claude-sonnet-5-6 exists. An
//    example that keeps an older model on purpose says so in a code comment
//    that starts with "Historical:".
// 2. The package version comes from <Version> in Directory.Build.props. Every
//    data-package-version element, every pinned "dotnet add package
//    TokenEconomy --version" command and every "TokenEconomy x.y.z" comment in
//    an example must state it. A page or file whose examples name a model must
//    state it next to them.
//
// Usage: node scripts/check-example-models.mjs [--root <checkout>]
// --root checks the examples of another checkout against its own catalogue.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { collectExamples } from './run-code-examples.mjs';

const args = process.argv.slice(2);
const rootIndex = args.indexOf('--root');
const root = resolve(rootIndex >= 0 ? args[rootIndex + 1] : join(import.meta.dirname, '..'));

const normalize = id => id.trim().toLowerCase().replace(/\./g, '-');

// "claude-opus-5-6" -> family "claude-opus-#", version [5, 6];
// "gpt-6.2-sol" -> "gpt-#-sol", [6, 2]; "mimo-v2.6-pro" -> "mimo-#-pro", [2, 6].
// The first run of numeric parts is the version; an id without one has none.
export function familyOf(id) {
  const parts = id.toLowerCase().split('-');
  const start = parts.findIndex(part => /^v?\d+(\.\d+)*$/.test(part));
  if (start < 0) return null;
  let end = start;
  while (end + 1 < parts.length && /^\d+(\.\d+)*$/.test(parts[end + 1])) end++;
  const version = parts.slice(start, end + 1).join('.').replace(/^v/, '').split('.').map(Number);
  return { family: [...parts.slice(0, start), '#', ...parts.slice(end + 1)].join('-'), version };
}

const compareVersions = (a, b) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff) return diff;
  }
  return 0;
};

export function loadCatalogue(base) {
  const models = JSON.parse(readFileSync(join(base, 'src/TokenEconomy/catalog/model-prices.json'), 'utf8'));
  const byName = new Map();
  for (const model of models) {
    byName.set(normalize(model.modelId), model.modelId);
    for (const alias of model.aliases ?? []) byName.set(normalize(alias), model.modelId);
  }
  const constants = new Map();
  const generated = readFileSync(join(base, 'src/TokenEconomy/KnownModels.g.cs'), 'utf8');
  for (const [, name, id] of generated.matchAll(/public static readonly ModelId (\w+) = ModelId\.Of\("([^"]+)"\)/g))
    constants.set(name, id);
  const newest = new Map();
  for (const { modelId } of models) {
    const parsed = familyOf(modelId);
    if (!parsed) continue;
    const current = newest.get(parsed.family);
    if (!current || compareVersions(parsed.version, current.version) > 0) newest.set(parsed.family, { id: modelId, version: parsed.version });
  }
  return { byName, constants, newest };
}

// Removes // comments outside string literals, so a model named in an
// explanation or a result comment does not count as a model the code uses.
function codeWithoutComments(code) {
  return code.split('\n').map(line => {
    let quote = false;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '\\' && quote) { i++; continue; }
      if (line[i] === '"') quote = !quote;
      if (!quote && line.startsWith('//', i)) return line.slice(0, i);
    }
    return line;
  }).join('\n');
}

export const isHistorical = code => /^\s*\/\/\s*Historical:/m.test(code);

export function modelsNamed(code, catalogue) {
  const ids = new Set();
  const text = codeWithoutComments(code);
  for (const [, name] of text.matchAll(/\bKnownModels\.(\w+)/g)) {
    const id = catalogue.constants.get(name);
    if (id) ids.add(id);
  }
  for (const [, literal] of text.matchAll(/"([A-Za-z0-9.\-]+)"/g)) {
    const id = catalogue.byName.get(normalize(literal));
    if (id) ids.add(id);
  }
  return [...ids];
}

export function outdatedModels(code, catalogue) {
  if (isHistorical(code)) return [];
  return modelsNamed(code, catalogue).flatMap(id => {
    const parsed = familyOf(id);
    const newest = parsed && catalogue.newest.get(parsed.family);
    return newest && compareVersions(newest.version, parsed.version) > 0 ? [`${id} (newer: ${newest.id})`] : [];
  });
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'data' ? [] : walk(path);
    return [path];
  });
}

export function versionProblems(base, examples, catalogue) {
  const props = readFileSync(join(base, 'Directory.Build.props'), 'utf8');
  const version = /<Version>([^<]+)<\/Version>/.exec(props)?.[1];
  if (!version) return ['Directory.Build.props has no <Version>'];
  const problems = [];
  const files = [...walk(join(base, 'website')).filter(file => /\.(html|cs)$/.test(file)), join(base, 'README.md')];
  const stated = new Set();
  for (const file of files) {
    const rel = file.slice(base.length + 1);
    const text = readFileSync(file, 'utf8');
    for (const [, value] of text.matchAll(/data-package-version[^>]*>([^<]*)</g)) {
      stated.add(rel);
      if (value.trim() !== version) problems.push(`${rel}: data-package-version says ${value.trim()}, the build is ${version}`);
    }
    for (const [, value] of text.replace(/<[^>]+>/g, '').matchAll(/dotnet add package TokenEconomy --version ([0-9A-Za-z.+-]+)/g)) {
      stated.add(rel);
      if (value !== version) problems.push(`${rel}: install command pins ${value}, the build is ${version}`);
    }
    if (rel.endsWith('.cs')) {
      for (const [, value] of text.matchAll(/^\s*\/\/.*\bTokenEconomy (\d+\.\d+\.\d+)/gm)) {
        stated.add(rel);
        if (value !== version) problems.push(`${rel}: comment names TokenEconomy ${value}, the build is ${version}`);
      }
    }
  }
  const pages = new Set(examples.filter(example => modelsNamed(example.code, catalogue).length).map(example => example.id.replace(/:\d+$/, '')));
  for (const page of pages)
    if (!stated.has(page)) problems.push(`${page}: names a model in an example but does not state the package version ${version}`);
  return problems;
}

function selfTest() {
  const catalogue = {
    byName: new Map([['claude-sonnet-5', 'claude-sonnet-5'], ['claude-sonnet-5-6', 'claude-sonnet-5-6'], ['gpt-6-2-sol', 'gpt-6.2-sol'], ['gpt-6-sol', 'gpt-6-sol']]),
    constants: new Map([['ClaudeSonnet5', 'claude-sonnet-5'], ['ClaudeSonnet56', 'claude-sonnet-5-6'], ['Gpt62Sol', 'gpt-6.2-sol'], ['Gpt6Sol', 'gpt-6-sol']]),
    newest: new Map([['claude-sonnet-#', { id: 'claude-sonnet-5-6', version: [5, 6] }], ['gpt-#-sol', { id: 'gpt-6.2-sol', version: [6, 2] }]]),
  };
  const cases = [
    ['var m = KnownModels.ClaudeSonnet5;', 1],
    ['var m = KnownModels.ClaudeSonnet56;', 0],
    ['var m = ModelId.Of("gpt-6-sol");', 1],
    ['var m = ModelId.Of("gpt-6.2-sol"); // was gpt-6-sol', 0],
    ['// Historical: the September price.\nvar m = KnownModels.ClaudeSonnet5;', 0],
    ['Console.WriteLine(x); // claude-sonnet-5 / High', 0],
  ];
  for (const [code, expected] of cases) {
    const found = outdatedModels(code, catalogue).length;
    if (found !== expected) throw new Error(`self-test: expected ${expected} outdated model(s) in ${JSON.stringify(code)}, found ${found}`);
  }
  const families = [['claude-opus-5-6', 'claude-opus-#', [5, 6]], ['claude-opus-5', 'claude-opus-#', [5]], ['gpt-6.2-sol', 'gpt-#-sol', [6, 2]], ['mimo-v2.6-pro', 'mimo-#-pro', [2, 6]], ['gpt-rosalind-research', null, null]];
  for (const [id, family, version] of families) {
    const parsed = familyOf(id);
    if ((parsed?.family ?? null) !== family || JSON.stringify(parsed?.version ?? null) !== JSON.stringify(version))
      throw new Error(`self-test: ${id} parsed as ${JSON.stringify(parsed)}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  selfTest();
  const catalogue = loadCatalogue(root);
  const examples = collectExamples(root);
  const problems = [];
  for (const example of examples) {
    const outdated = outdatedModels(example.code, catalogue);
    if (outdated.length) problems.push(`${example.id}: names ${outdated.join(', ')}; use the newer model or mark the example "// Historical: <reason>"`);
  }
  problems.push(...versionProblems(root, examples, catalogue));
  if (problems.length) {
    console.error(`Code example check failed:\n${problems.map(problem => `  - ${problem}`).join('\n')}`);
    process.exit(1);
  }
  console.log(`Code examples: ${examples.length} checked; no outdated model; package version stated.`);
}
