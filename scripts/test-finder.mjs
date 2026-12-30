import assert from 'node:assert/strict';
import { readJson } from './finder-test-site.mjs';
import { acceptedCost, finderBoards, selectModels } from '../website/finder/selection.mjs';

const [policy, atlas, dial, routing, prices] = await Promise.all(['finder/policy.json', 'data/cost-frontier.json',
  'data/effort-dial.json', 'data/routing-policy.json', 'data/price-history.json'].map(readJson));
assert.deepEqual(new Set(policy.tasks.map(t => t.id)), new Set([...dial.classes.map(c => c.id), 'reasoning',
  'writing-language', 'classification-extraction', 'knowledge-work', 'vision', 'computer-use', 'security']));
assert.deepEqual(policy.difficulties.map(d => d.id), ['easy', 'normal', 'hard']);
// A predecessor's priced rows leave a board only where its
// successor's best row scores at least as high; score-only rows stay as context.
const successorOf = new Map(Object.entries(atlas.boardSuccessors ?? {})
  .map(([old, next]) => [atlas.modelIds[old], atlas.modelIds[next]]));
const bestOf = (rows, model) => Math.max(...rows.filter(row => row.model === model).map(row => row.score));
const boards = finderBoards(policy, atlas, dial, prices, routing);
const boardModels = id => new Set(boards.get(id).rows.map(row => row.model));
assert.ok(successorOf.size, 'the Atlas exports its board successors');
for (const [old, next] of successorOf)
  for (const id of boards.keys())
    if (boardModels(id).has(next) && boards.get(id).rows.some(row => row.model === old && row.cost != null))
      assert.ok(bestOf(boards.get(id).rows, old) > bestOf(boards.get(id).rows, next),
        `${old} keeps priced rows on ${id} although ${next} scores at least as high`);
for (const family of ['opus', 'sonnet']) {
  assert.ok(boardModels('tb41').has('claude-' + family + '-5-6'));
  assert.ok(!boardModels('tb41').has('claude-' + family + '-5-5'));
}
const strong = policy.difficulties.find(d => d.id === 'normal');
for (const id of ['mechanical', 'feature-logic', 'hard']) {
  const task = policy.tasks.find(task => task.id === id);
  assert.equal(task.board, 'aacode21', id);
  const coding = selectModels(boards.get(task.board), strong, 'any', null);
  assert.equal(coding.bar.toFixed(2), '53.82', id);
  assert.deepEqual(coding.priced.map(row => [row.name, row.effort, row.cost.toFixed(2)]), [
    ['Claude Opus 5.6', 'low', '1.56'], ['Claude Sonnet 5.6', 'xhigh', '1.68'],
    ['GPT-6.3 Astra', 'max', '6.20'], ['Gemini 4 Neon', 'xhigh', '6.86']
  ], id);
}
const terminal = selectModels(boards.get('tb41'), strong, 'any', null);
assert.equal(terminal.best, 70.3);
assert.equal(terminal.bar.toFixed(2), '63.27');
assert.deepEqual(terminal.priced.map(row => [row.name, row.effort, row.cost.toFixed(2)]), [
  ['Claude Sonnet 5.6', 'max', '7.30'], ['GPT-6.3 Astra', 'max', '7.35'], ['Claude Opus 5.6', 'max', '16.03']
]);
assert.ok(terminal.remaining.some(r => r.model === 'gpt-6.2-sol' && r.score === 61.52 && r.score < terminal.bar));
assert.ok(boards.get('tb41').rows.some(r => r.model === 'deepseek-v4.1-flash' && r.effort === '1214 max' && r.score === 56.97));
const arena = boards.get('arena');
assert.deepEqual(arena.rows.filter(r => ['claude-opus-5-6', 'claude-sonnet-5-6'].includes(r.model))
  .map(r => [r.name, r.effort, r.score]), [
    ['Claude Opus 5.6', 'medium', 1468.1163], ['Claude Sonnet 5.6', 'medium', 1459.0737]
  ]);
const chat = selectModels(arena, policy.difficulties.find(d => d.id === 'normal'), 'any', null);
assert.deepEqual(chat.unpriced.filter(r => r.name.startsWith('Claude Sonnet')).map(r => r.name),
  ['Claude Sonnet 5.5', 'Claude Sonnet 5.6']);
assert.ok(boardModels('arena').has('claude-opus-5-5') && boardModels('arena').has('claude-opus-5-6'));
assert.ok(boardModels('arc2').has('claude-opus-5-6') && !boardModels('arc2').has('claude-opus-5-5'));
// On GDPval-AA, Opus 5.5 max (1866.27) leads Opus 5.6 max (1765.79), so it stays the hard research pick.
assert.ok(boardModels('gdpval').has('claude-opus-5-5') && boardModels('gdpval').has('claude-opus-5-6'));
for (const task of ['research', 'knowledge-work'])
  for (const access of ['any', 'claude-code']) {
    const hard = selectModels(boards.get(policy.tasks.find(t => t.id === task).board),
      policy.difficulties.find(d => d.id === 'hard'), access, null);
    assert.deepEqual([hard.winner?.model, hard.winner?.effort, hard.priced.length], ['claude-opus-5-5', 'max', 1],
      `${task}/hard/${access}`);
  }

const withoutObservations = finderBoards(policy, { ...atlas, benchmarks: {} }, { ...dial, creativeBoards: [] }, prices, routing);
for (const board of withoutObservations.values())
  assert.match(selectModels(board, policy.difficulties[0], 'any', null).reason, /No current model has a row/);
const dialRung = dial.classes.find(c => c.id === 'feature-logic').ladders.codex.rungs.find(r => r.cost.low != null);
assert.equal(acceptedCost(dial, 'feature-logic', dialRung).low, dialRung.cost.low);
