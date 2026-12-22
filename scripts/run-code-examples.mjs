// Compiles and runs every C# example of the website and README.md against the
// current source, and compares the printed result with the example's result
// comments ("// 4.00 USD") and its "example-output" block.
//
// Usage: node scripts/run-code-examples.mjs [--list] [--report <file>]
//
// Each example runs as a .NET 10 file-based app with a project reference to
// src/TokenEconomy, so it sees the source of this checkout, not a published
// package. Examples that read command-line arguments or call a host over HTTP
// are compiled but not run. A fragment marked with data-host-values uses
// values that the host supplies and is listed, not compiled. Needs the .NET
// SDK from global.json.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const project = join(root, 'src', 'TokenEconomy', 'TokenEconomy.csproj');
const args = process.argv.slice(2);
const listOnly = args.includes('--list');
const reportIndex = args.indexOf('--report');
const reportPath = reportIndex >= 0 ? args[reportIndex + 1] : null;

const decode = text => text
  .replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const lineAt = (text, index) => text.slice(0, index).split('\n').length;

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'data' ? [] : walk(path);
    return [path];
  });
}

export function collectExamples(base = root) {
  const examples = [];
  for (const file of walk(join(base, 'website'))) {
    const rel = relative(base, file);
    if (file.endsWith('.cs')) {
      examples.push({ id: `${rel}:1`, code: readFileSync(file, 'utf8'), expected: [] });
      continue;
    }
    if (!file.endsWith('.html')) continue;
    const html = readFileSync(file, 'utf8');
    const block = /<pre[^>]*>\s*<code[^>]*data-language="csharp"[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/g;
    let match;
    while ((match = block.exec(html))) {
      // Signature blocks list method shapes; they are not runnable examples.
      if (/^<pre[^>]*class="[^"]*\bsignature\b/.test(match[0])) continue;
      const after = html.slice(block.lastIndex, block.lastIndex + 400);
      const output = /^\s*<div class="example-output">[\s\S]*?<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/.exec(after);
      const hostValues = /data-host-values="([^"]+)"/.exec(match[0])?.[1];
      examples.push({
        id: `${rel}:${lineAt(html, match.index)}`,
        hostValues,
        code: decode(match[1]),
        expected: output ? decode(output[1]).split('\n').map(line => line.trim()).filter(Boolean) : [],
      });
    }
  }
  const readme = readFileSync(join(base, 'README.md'), 'utf8');
  const fence = /```csharp\n([\s\S]*?)```/g;
  let match;
  while ((match = fence.exec(readme))) {
    examples.push({ id: `README.md:${lineAt(readme, match.index)}`, code: match[1], expected: [] });
  }
  for (const example of examples) example.comments = resultComments(example.code);
  return examples;
}

// A result comment ends a Console.Write line outside an else branch, as in
// `Console.WriteLine(total); // 4.00 USD`, or is one line of the comment block
// that closes an example directly after a Console.Write line. "≈" marks a value
// that depends on the current date and is not compared; text after " — "
// explains the result and is not compared.
function resultComments(code) {
  const lines = code.replace(/\s+$/, '').split('\n');
  const texts = [];
  lines.forEach((line, index) => {
    const match = /Console\.Write(?:Line)?\(.*;\s*\/\/\s*(.+)$/.exec(line);
    if (!match) return;
    const previous = lines.slice(0, index).reverse().find(text => text.trim()) ?? '';
    if (/^\s*else\b/.test(line) || /^\s*else\s*$/.test(previous) || /^\s*:/.test(line)) return;
    texts.push(match[1]);
  });
  let start = lines.length;
  while (start > 0 && /^\s*\/\//.test(lines[start - 1])) start--;
  if (start < lines.length && start > 0 && /Console\.Write/.test(lines[start - 1]))
    texts.push(...lines.slice(start).map(line => line.replace(/^\s*\/\/\s*/, '')));
  return texts.map(text => {
    const value = text.split(' — ')[0].trim();
    return { text: value.replace(/^≈\s*/, ''), approximate: value.startsWith('≈') };
  });
}

const needsHost = code => /\bargs\[|HttpClient/.test(code);

// "≈ 1.25 USD" matches a printed "1.248 USD": same text around the number, and
// the printed number rounds to the comment's number at the comment's precision.
function roundsTo(line, text) {
  const expected = /^(.*?)(\d+(?:\.(\d+))?)(.*)$/.exec(text);
  const printed = /^(.*?)(\d+(?:\.\d+)?)(.*)$/.exec(line);
  if (!expected || !printed || expected[1] !== printed[1] || expected[4] !== printed[3]) return false;
  const digits = expected[3]?.length ?? 0;
  return Number(printed[2]).toFixed(digits) === Number(expected[2]).toFixed(digits);
}

function run(example, dir, index) {
  // A fragment continues an earlier example with values the host supplies,
  // named in data-host-values. It cannot compile on its own.
  if (example.hostValues)
    return { id: example.id, mode: 'fragment', ok: true, failures: [], output: `Not compiled: uses host values ${example.hostValues}.` };
  const file = join(dir, `example${index}.cs`);
  const usings = /^using TokenEconomy;/m.test(example.code) ? '' : 'using TokenEconomy;\n';
  writeFileSync(file, `#:project ${project}\n#:property PublishAot=false\n#:property TreatWarningsAsErrors=false\n${usings}${example.code}`);
  const env = { ...process.env, DOTNET_SYSTEM_GLOBALIZATION_INVARIANT: '1', DOTNET_NOLOGO: '1', DOTNET_CLI_TELEMETRY_OPTOUT: '1' };
  const compileOnly = needsHost(example.code);
  const command = compileOnly ? ['build', file] : ['run', file];
  const result = spawnSync('dotnet', command, { cwd: dir, env, encoding: 'utf8', timeout: 600_000 });
  const output = (result.stdout ?? '').split('\n').filter(line => !/warning NU1903/.test(line)).join('\n').trim();
  const failures = [];
  if (result.status !== 0) {
    const errors = [...new Set(`${output}\n${result.stderr ?? ''}`.split('\n').filter(line => /error [A-Z]+\d+/.test(line))
      .map(line => line.replace(/^.*?example\d+\.cs/, '').trim()))];
    failures.push(`exit ${result.status}: ${(errors.length ? errors : (result.stderr || output).trim().split('\n').slice(-6)).join(' | ')}`);
  }
  if (!compileOnly && result.status === 0) {
    const printed = output.split('\n').map(line => line.trim());
    for (const comment of example.comments) {
      const matches = comment.approximate ? line => roundsTo(line, comment.text) : line => line === comment.text || line.endsWith(comment.text);
      if (!printed.some(matches))
        failures.push(`comment "${comment.approximate ? '≈ ' : ''}${comment.text}" is not printed`);
    }
    let from = 0;
    for (const line of example.expected) {
      const found = printed.indexOf(line, from);
      if (found < 0) { failures.push(`example output line "${line}" is not printed`); continue; }
      from = found + 1;
    }
  }
  return { id: example.id, mode: compileOnly ? 'compiled' : 'ran', ok: failures.length === 0, failures, output };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const examples = collectExamples();
  if (listOnly) {
    for (const example of examples) console.log(example.id, example.comments.map(c => c.text).join(' | '));
    process.exit(0);
  }
  const dir = mkdtempSync(join(tmpdir(), 'te-examples-'));
  const results = examples.map((example, index) => {
    const result = run(example, dir, index);
    console.log(`${result.ok ? 'ok  ' : 'FAIL'} ${result.mode.padEnd(8)} ${result.id}${result.failures.map(f => `\n       ${f}`).join('')}`);
    return result;
  });
  if (reportPath) {
    const lines = ['# Code example run', '', `Source: ${project}`, ''];
    for (const result of results) {
      lines.push(`## ${result.id} — ${result.ok ? 'ok' : 'FAIL'} (${result.mode})`, '');
      for (const failure of result.failures) lines.push(`- ${failure}`);
      lines.push('```', result.output || '(no output)', '```', '');
    }
    writeFileSync(reportPath, lines.join('\n'));
  }
  const failed = results.filter(result => !result.ok).length;
  console.log(`${results.length - failed} of ${results.length} examples passed.`);
  process.exit(failed ? 1 : 0);
}
