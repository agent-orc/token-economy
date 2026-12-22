// Runs the website checks of the GitHub workflows in one command, so the Agent
// Studio gate fails a delivery before it reaches main:
//   - ci.yml, step "Check website and context-cost explorer"
//   - deploy-website.yml, step "Build and sanity-check the site data"
// Keep the command list in step with both workflow steps.
//
// Like ci.yml, the checks run on Linux only. Python packages from
// scripts/requirements-language.txt and Chromium are installed by the shared
// .agent-studio/prepare-website script when missing, including in review checkouts.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { findBrowser } from './headless-browser.mjs';

const root = resolve(import.meta.dirname, '..');

if (process.platform !== 'linux') {
  console.log(`Website checks run on Linux only, as in ci.yml; skipped on ${process.platform}.`);
  process.exit(0);
}

const env = { ...process.env };
const packages = join(root, '.agent-studio', '.python');
env.JOB_RESULTS_DIR ||= mkdtempSync(join(tmpdir(), 'context-cost-results-'));

if (!existsSync(join(root, 'website', 'index.html'))) {
  console.error('website/index.html is missing');
  process.exit(1);
}

// jsonschema is the import provided by scripts/requirements-language.txt.
const localPythonPath = [packages, env.PYTHONPATH].filter(Boolean).join(delimiter);
const canImportLanguagePackages = pythonEnv => spawnSync('python3', ['-c', 'import jsonschema'], {
  cwd: root, env: pythonEnv, stdio: 'ignore',
}).status === 0;
const missing = [];
if (!canImportLanguagePackages({ ...env, PYTHONPATH: localPythonPath }) && !canImportLanguagePackages(env)) {
  missing.push('python');
}
try {
  findBrowser();
} catch {
  missing.push('browser');
}
if (missing.length) {
  const result = spawnSync(join(root, '.agent-studio', 'prepare-website'), missing, { cwd: root, env, stdio: 'inherit' });
  if (result.status !== 0) {
    if (result.status === null) console.error(`Website preparation failed: ${missing.join(', ')} (${result.error?.message ?? result.signal})`);
    process.exit(result.status || 1);
  }
}
if (existsSync(packages) && canImportLanguagePackages({ ...env, PYTHONPATH: localPythonPath })) {
  env.PYTHONPATH = localPythonPath;
}
if (!canImportLanguagePackages(env)) {
  console.error('Website preparation failed: Python language packages cannot be imported');
  process.exit(1);
}
try {
  findBrowser();
} catch {
  console.error('Website preparation failed: Chromium headless shell not found');
  process.exit(1);
}

const commands = [
  ['python3', '-m', 'unittest', 'discover', '-s', 'scripts', '-p', 'test_language_evidence.py'],
  ['python3', '-m', 'unittest', 'discover', '-s', 'scripts', '-p', 'test_price_history.py'],
  ['python3', '-m', 'unittest', 'discover', '-s', 'scripts', '-p', 'test_benchmark_matrix.py'],
  ['python3', 'scripts/generate-website-data.py', '--check'],
  ['python3', 'scripts/check-website-links.py'],
  [process.execPath, 'scripts/check-example-models.mjs'],
  [process.execPath, 'scripts/test-page-headers.mjs'],
  [process.execPath, 'scripts/test-homepage.mjs'],
  [process.execPath, 'scripts/test-calculator.mjs'],
  [process.execPath, 'scripts/test-finder.mjs'],
  [process.execPath, 'scripts/test-price-history.mjs'],
  [process.execPath, 'scripts/test-models.mjs'],
  [process.execPath, 'scripts/test-context-cost.mjs'],
  [process.execPath, 'scripts/test-language-page.mjs'],
  [process.execPath, 'scripts/test-cost-frontier-dial.mjs'],
  [process.execPath, 'scripts/test-atlas-layout.mjs'],
];
for (const [command, ...args] of commands) {
  console.log(`$ ${[command, ...args].join(' ')}`);
  const result = spawnSync(command, args, { cwd: root, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    console.error(`Website check failed (exit ${result.status ?? result.signal}): ${[command, ...args].join(' ')}`);
    process.exit(result.status || 1);
  }
}
console.log('All website checks passed.');
