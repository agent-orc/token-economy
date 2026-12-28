import { labIcon } from '../lab-icon.js';
import { loadOutcomePolicy, solvedCost } from '../outcome.js';
import { taskPrice } from '../finder/cost.mjs';
import { finderComparison, joinCatalogue } from './catalogue.js';

const el = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const link = (url, label) => `<a href="${esc(url)}">${esc(label)}</a>`;
const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;
const missing = 'not measured';
const format = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 5 });
const filters = ['provider', 'availability', 'costClass'];
const defaults = { board: 'tb41', sort: 'cost', dir: 'asc' };
const maxCompare = 4;
const feed = async name => {
  const response = await fetch('../data/' + name + '.json');
  if (!response.ok) throw new Error(name + ' unavailable');
  return response.json();
};

// A finder link records observations, whereas the standalone catalogue
// compares each model's highest-scoring setting. Keep those views independent.
async function showFinderComparison(params) {
  const boardId = params.get('board');
  const ids = params.getAll('observation');
  const returnParams = new URLSearchParams(params);
  returnParams.delete('board');
  returnParams.delete('observation');
  const back = '../finder/?' + returnParams;
  const tray = el('selection').closest('section');
  for (const child of tray.parentElement.children) child.hidden = child !== tray;
  tray.hidden = false;
  el('comparison').hidden = false;
  el('open-compare').hidden = true;
  el('charts').parentElement.hidden = true;
  el('comparison').querySelector('h2').textContent = ids.length === 1 ? 'Selected observation' : 'Side by side';
  el('selection').innerHTML = link(back, 'Return to finder') + ' · ' + link('./?board=' + encodeURIComponent(boardId), 'Browse highest scores');
  el('compare-basis').textContent = 'Loading selected evidence…';
  document.querySelector('.page-hero-lead').textContent = 'Inspect the exact settings selected in the model finder.';
  const [policy, atlas, dial, prices, routing] = await Promise.all([
    loadOutcomePolicy(), feed('cost-frontier'), feed('effort-dial'), feed('price-history'), feed('routing-policy')
  ]);
  const { board, version, date, rows } = finderComparison(policy, atlas, dial, prices, routing, boardId, ids);
  const task = policy.tasks.find(task => task.id === params.get('task'));
  const difficulty = { easy: 'Economical', normal: 'Balanced', hard: 'Near best' }[params.get('difficulty')];
  const scope = [task?.label, difficulty, params.get('access') === 'any' ? 'Any API' : params.get('access'),
    params.get('budget') ? 'USD limit $' + params.get('budget') : null,
    params.get('tasks') ? params.get('tasks') + ' tasks / month' : null].filter(Boolean).join(' · ');
  el('compare-basis').textContent = [board?.name ?? boardId, version !== board?.name ? version : null, date, scope].filter(Boolean).join(' · ');
  const unit = board?.cost === 'publishedTask' ? 'USD / task' : board?.cost === 'perAttempt' ? 'USD / solved task' : 'Task price unavailable';
  const scoreFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const volume = Number(params.get('tasks'));
  const budget = params.get('budget') ? Number(params.get('budget')) : null;
  const price = value => value < .1 ? '$' + value.toLocaleString('en-US', { maximumFractionDigits: 4 }) : '$' + value.toFixed(2);
  function costText(row) {
    if (row.cost == null) return params.get('budget') ? 'Budget unverified' : 'No task price';
    return (row.costSource === 'chartRead' ? '≈ ' : '') + taskPrice(row.cost, budget)
      + (volume > 0 ? '<small>' + price(row.cost * volume) + ' / month · ' + volume.toLocaleString('en-US') + (board.cost === 'publishedTask' ? ' benchmark tasks' : ' solved benchmark tasks') + '</small>' : '');
  }
  el('compare-content').innerHTML = `<table class="te-table comparison-table finder-comparison"><caption>Finder selection in original order</caption>
    <thead><tr><th>Model</th><th>Setting</th><th>Score (${esc(board?.unit ?? 'unknown')})</th><th>${esc(unit)}</th><th>Evidence</th></tr></thead>
    <tbody>${rows.map(({ id, row }) => row ? `<tr data-observation="${esc(id)}" data-model="${esc(row.model)}">
      <th scope="row"><span>${labIcon(row.vendor, row.name)}${esc(row.name)}</span>${row.testOnly ? '<small>Test only in routing</small>' : ''}</th>
      <td data-label="Setting">${esc(row.effort || 'Unspecified')}</td>
      <td data-label="Score">${scoreFormat.format(row.score)}${board.unit.startsWith('%') ? '%' : ' ' + esc(board.unit)}</td>
      <td data-label="${esc(unit)}">${costText(row)}</td>
      <td data-label="Evidence">${link(row.url, row.date ?? 'Source')}<small>${esc(id)}</small></td>
    </tr>` : `<tr data-observation="${esc(id)}"><th scope="row">Saved observation unavailable</th>
      <td colspan="4" data-label="Evidence">${esc(id)} · This observation is no longer available on this benchmark. Return to the finder for current choices.</td></tr>`).join('')}</tbody></table>`;
  pageDates.showFreshness(prices.asOfUtc);
}

async function start({ models, byId, boards, verified }, loadDetails) {
  const params = new URLSearchParams(location.search);
  const knownIds = key => [...new Set(params.getAll(key))].filter(id => byId.has(id));
  const expanded = new Set(knownIds('open'));
  const selected = knownIds('compare').slice(0, maxCompare);
  let view = selected.length && ['charts', 'table'].includes(params.get('view')) ? params.get('view') : '';
  const quick = ['frontier', 'selectable', 'scored'];
  const active = id => el(id).getAttribute('aria-pressed') === 'true';
  const legacy = params.size && !params.has('columns') && !quick.some(id => params.has(id));
  const initialBoard = params.get('board') || (legacy ? 'aa5' : defaults.board);
  let sort = params.get('sort') || (legacy ? 'score' : defaults.sort);
  let dir = ['asc','desc'].includes(params.get('dir')) ? params.get('dir') : legacy ? 'desc' : defaults.dir;
  const extraColumns = new Set(['other','costClass','input','output','cached','verified','effort']);
  let showAll = params.get('columns') === 'all' || extraColumns.has(sort);
  let visible = [];
  let columns = [];
  const boardId = () => el('board').value;
  const companion = () => boardId() === 'tb41' ? 'aa5' : 'tb41';
  const best = (row, key) => row.results.get(key)?.[0];

  let dial;
  let pending;
  let detailed = false;
  let restoreDetailQuery = false;
  function choices() {
    for (const key of filters) {
      const current = initialized ? el(key).value : params.get(key);
      const values = [...new Set(models.map(row => row[key] ?? missing))].sort();
      el(key).length = 1;
      el(key).insertAdjacentHTML('beforeend', values.map(v => option(v, v)).join(''));
      if (values.includes(current)) el(key).value = current;
    }
  }
  function boardOptions(id) {
    el('board').innerHTML = [...boards].map(([key, board]) => option(key, board.name)).join('');
    el('board').value = boards.has(id) ? id : defaults.board;
  }
  function details() {
    if (detailed) return;
    if (pending) return pending;
    el('detail-status').textContent = 'Loading benchmark detail…';
    pending = loadDetails().then(data => {
      const selectedBoard = restoreDetailQuery && params.has('board') ? params.get('board') : boardId();
      ({ models, byId, boards, dial } = data);
      choices();
      boardOptions(selectedBoard);
      if (restoreDetailQuery && params.get('costClass') && [...el('costClass').options].some(o => o.value === params.get('costClass')))
        el('costClass').value = params.get('costClass');
      if (restoreDetailQuery && params.has('sort')) sort = params.get('sort');
      restoreDetailQuery = false;
      detailed = true;
      el('detail-status').textContent = '';
      if (initialized) { setColumns(); render(); }
    }).catch(() => {
      el('detail-status').textContent = 'Additional evidence unavailable. Reopen filters to retry.';
    }).finally(() => { pending = null; });
    return pending;
  }
  let initialized = false;
  choices();
  boardOptions(initialBoard);
  el('q').value = params.get('q') ?? '';
  el('measured').checked = params.get('measured') === '1';
  for (const id of quick) el(id).setAttribute('aria-pressed', params.get(id) === '1');
  if (showAll || active('frontier') || expanded.size || selected.length || params.has('costClass') || ['effort','costClass'].includes(sort)
      || (params.has('board') && !boards.has(params.get('board')))) {
    restoreDetailQuery = true;
    await details();
  }
  if (!detailed) el('frontier').setAttribute('aria-pressed', 'false');
  el('more-filters').open = filters.some(key => el(key).value) || el('measured').checked;
  el('more-filters').ontoggle = () => { if (el('more-filters').open) details(); };
  initialized = true;
  pageDates.showFreshness(verified);

  function setColumns() {
    const board = boards.get(boardId());
    const other = boards.get(companion());
    const unit = board.basis.pages ? 'solved task' : board.per;
    el('cost-basis').textContent = board.basis.reason || board.basis.note;
    columns = [
      { key: 'name', label: 'Model' },
      { key: 'score', label: board.short, unit: board.unit, board: boardId() },
      { key: 'cost', label: 'Cost / ' + unit, unit: 'USD / ' + unit, money: true, board: boardId() },
      { key: 'other', label: other.short, unit: other.unit, board: companion() },
      { key: 'provider', label: 'Provider' },
      { key: 'availability', label: 'Availability' }, { key: 'costClass', label: 'Cost class' },
      ...['input', 'output', 'cached'].map((key, i) => ({
        key, label: ['Input', 'Output', 'Cached input'][i], unit: 'USD / million tokens', money: true
      })),
      { key: 'verified', label: 'Price checked' },
      { key: 'effort', label: 'Effort levels' }
    ];
    if (!detailed) columns = columns.filter(col => !['costClass','effort'].includes(col.key));
    if (!columns.some(col => col.key === sort)) sort = defaults.sort;
    el('sort').innerHTML = columns.map(col => option(col.key, col.label)).join('');
  }

  function value(row, col) {
    if (!col.board) return row[col.key];
    const result = best(row, col.board);
    if (col.key !== 'cost') return result?.score;
    const pages = boards.get(col.board).basis.pages;
    return pages ? solvedCost(result?.cost, result?.score, pages) : result?.cost;
  }

  function formatted(v, col) {
    if (v == null) return missing;
    return typeof v === 'number' ? (col.money ? '$' : '') + format.format(v) : v;
  }

  function source(row, col) {
    if (col.board) return best(row, col.board)?.evidence[0]?.sourceUrl;
    if (col.money || col.key === 'verified') return row.pricePage;
  }

  function cell(row, col) {
    const v = value(row, col);
    if (col.key === 'cost' && best(row, boardId())?.score === 0 && boards.get(boardId()).basis.pages) return 'No solved tasks';
    if (v == null) return `<span class="unknown">${missing}</span>`;
    const url = source(row, col);
    const approximate = col.key === 'cost' && best(row, col.board)?.evidence[0]?.costSource === 'chartRead';
    const label = (approximate ? '≈ ' : '') + formatted(v, col) + (col.board && !col.money && col.unit.startsWith('%') ? '%' : '');
    const content = url ? link(url, label) : esc(label);
    if (col.board && !col.money) return content + `<small>${esc(best(row, col.board).setting)}</small>`;
    if (col.key === 'costClass') return `<span class="class-label">${content}</span>`;
    return content;
  }

  function save() {
    if (restoreDetailQuery && !detailed) return;
    const query = new URLSearchParams();
    for (const key of ['q', ...filters]) if (el(key).value) query.set(key, el(key).value);
    for (const id of quick) if (active(id)) query.set(id, '1');
    if (el('measured').checked) query.set('measured', '1');
    if (boardId() !== defaults.board) query.set('board', boardId());
    if (sort !== defaults.sort) query.set('sort', sort);
    if (dir !== defaults.dir) query.set('dir', dir);
    for (const id of expanded) query.append('open', id);
    for (const id of selected) query.append('compare', id);
    if (showAll) query.set('columns', 'all');
    if (view) query.set('view', view);
    if (query.size) {
      query.set('board', boardId());
      query.set('sort', sort);
      query.set('dir', dir);
    }
    const url = new URL(location.href);
    url.search = query;
    history.replaceState(null, '', url);
  }

  function evidence(row) {
    const period = row.rate;
    const rates = period ? `Effective ${link(row.pricePage, period.validFrom.slice(0, 10))} · checked ${link(row.pricePage, row.verified ?? missing)}.
      ${period.unconfirmed ? 'Unconfirmed tariff.' : ''} ${period.cacheReadPerMTok == null ? 'Cached input uses the base input rate.' : ''}
      ${(period.sourceUrls ?? []).map(url => link(url, new URL(url).hostname)).join(' · ')}` : 'No tariff for this date.';
    const matrixId = [boardId(), ...row.results.keys()].find(id => boards.get(id).matrix && best(row, id));
    const query = matrixId && new URLSearchParams({
      benchmark: matrixId, reference: row.id, referenceEffort: best(row, matrixId).setting
    });
    const benchmarkPage = 'benchmark-detail.html' + (query ? '?' + query : '');
    const sections = [boardId(), companion()].map(id => {
      const board = boards.get(id);
      const results = row.results.get(id) ?? [];
      return `<div><h4>${link(board.url, board.name)}</h4>` + (results.length ? '<ul>' + results.map(r => {
        const refs = r.evidence.map(e => link(e.sourceUrl, e.context?.observedAt ?? e.publishedAt ?? e.retrievedAt)).join(', ');
        const spend = r.cost == null ? missing : '$' + format.format(r.cost) + ' / ' + board.per;
        return `<li>${esc(r.setting)} · ${link(r.evidence[0].sourceUrl, format.format(r.score) + ' ' + board.unit + ' · ' + spend)} · ${refs}</li>`;
      }).join('') + '</ul>' : missing) + '</div>';
    }).join('');
    const fleet = dial?.classes.flatMap(work => Object.values(work.ladders).flatMap(ladder => ladder.rungs
      .filter(r => r.model === row.id && r.cost.unit === 'acceptedCard' && r.cost.low != null && r.cost.high != null)
      .map(r => esc(work.label + ' · ' + r.effort) + ' · $' + format.format(r.cost.low)
        + (r.cost.high === r.cost.low ? '' : '–$' + format.format(r.cost.high)) + ' / accepted task')));
    const expected = fleet?.length ? '<h4>Expected cost per accepted task</h4><ul><li>'
      + fleet.join('</li><li>') + '</li></ul>' + link('../cost-frontier/#mix', 'Quality dial · fleet projection') : '';
    return `<div class="detail"><h3>Evidence for ${esc(row.name)}</h3><div class="evidence-grid"><div>${expected}<h4>Prices &amp; availability</h4>
      <p>${rates}</p><p>${row.testOnly ? 'Test-only operator pin. ' : ''}Routing policy ${link('../data/model-efficiency-matrix.json', row.policyDate ?? missing)}.</p>
      <p>${link(row.pricePage, 'Price history')} · ${link(benchmarkPage, 'Benchmark matrix')} · ${link('../cost-frontier/', 'Cost Frontier')}</p>
      </div>${sections}</div></div>`;
  }

  function modelRow(row) {
    const id = esc(row.id);
    const checked = selected.includes(row.id);
    return `<tr class="model-row" data-id="${id}">` + columns.map(col => {
      if (col.key === 'name') return `<th scope="row"><div class="model-name"><input type="checkbox" data-compare="${id}" aria-label="Compare ${esc(row.name)}"
          ${checked ? 'checked' : selected.length === maxCompare ? 'disabled' : ''}>
        <button data-open="${id}" aria-expanded="${expanded.has(row.id)}"><span>${labIcon(row.provider, row.name)}${esc(row.name)}</span><small>${expanded.has(row.id) ? 'Hide evidence ▴' : 'Evidence ▾'}</small></button></div></th>`;
      return `<td data-col="${col.key}" data-label="${esc(col.label)}" class="${col.unit ? 'numeric' : ''}">${cell(row, col)}</td>`;
    }).join('') + '</tr>' + (expanded.has(row.id) ? `<tr class="evidence-row"><td colspan="${columns.length}">${evidence(row)}</td></tr>` : '');
  }

  function drawRows() {
    const terms = el('q').value.toLowerCase().match(/\S+/g) ?? [];
    function matchesQuery(row) {
      const text = (row.name + ' ' + row.id).toLowerCase();
      return terms.every(term => text.includes(term));
    }
    const sorted = columns.find(col => col.key === sort);
    visible = models.filter(row => matchesQuery(row)
      && (!active('frontier') || row.frontier)
      && (!active('scored') || best(row, boardId()))
      && (!active('selectable') || (row.availability === 'selectable' && !row.testOnly))
      && filters.every(key => !el(key).value || el(key).value === (row[key] ?? missing))
      && (!el('measured').checked || (best(row, boardId())?.cost != null && best(row, boardId()).evidence[0]?.costSource !== 'chartRead')));
    visible.sort((a, b) => {
      const x = value(a, sorted), y = value(b, sorted);
      if ((x == null) !== (y == null)) return x == null ? 1 : -1;
      if (sorted.key === 'costClass' && x !== y) {
        const rank = ['economy', 'standard', 'premium'];
        return (dir === 'asc' ? 1 : -1) * (rank.indexOf(x) - rank.indexOf(y));
      }
      const order = typeof x === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'en', { numeric: true });
      return (dir === 'asc' ? order : -order) || a.name.localeCompare(b.name);
    });
    const board = boards.get(boardId());
    const costColumn = columns.find(col => col.key === 'cost');
    const usable = visible.filter(row => row.availability === 'selectable' && !row.testOnly && best(row, boardId()));
    const floor = Math.max(...usable.map(row => best(row, boardId()).score)) * .9;
    const pick = usable.filter(row => best(row, boardId()).score >= floor && value(row, costColumn) != null)
      .sort((a,b) => value(a,costColumn) - value(b,costColumn) || best(b,boardId()).score - best(a,boardId()).score)[0];
    el('usable-result').innerHTML = board.basis.pages && pick
      ? '<strong>' + (best(pick,boardId()).evidence[0]?.costSource === 'chartRead' ? '≈ ' : '') + formatted(value(pick, costColumn), costColumn) + ' / solved task</strong> · ' + labIcon(pick.provider, pick.name) + esc(pick.name)
        + ' · ' + esc(best(pick, boardId()).setting) + ' · ' + link(source(pick,costColumn), best(pick,boardId()).score + ' ' + board.unit)
        + '<br>Lowest cost within 10% of the best selectable score in this selection · ' + esc(board.short)
      : esc(board.basis.reason || 'No selectable setting with a known solved-task cost reaches 90% of the best selectable score here.');
    el('count').innerHTML = link('../data/price-history.json', visible.length + ' of ' + models.length + ' models');
    el('tier-info').hidden = !(active('frontier') || active('selectable'));
    el('empty').hidden = visible.length > 0;
    el('columns').innerHTML = columns.map(col => `<th scope="col" data-col="${col.key}" ${col.key === sort ? 'aria-sort="' + (dir === 'asc' ? 'ascending' : 'descending') + '"' : ''}>
      <button data-sort="${esc(col.key)}" aria-label="Sort by ${esc(col.label)}">${esc(col.label)}${col.key === sort ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}</button></th>`).join('');
    el('rows').innerHTML = visible.map(modelRow).join('');
    el('sort').value = sort;
    el('direction').textContent = dir === 'asc' ? 'Ascending ↑' : 'Descending ↓';
  }

  function drawComparison() {
    const rows = selected.map(id => byId.get(id));
    el('selection').closest('section').hidden = !rows.length;
    el('selection').innerHTML = rows.length ? rows.map((row, i) =>
      `<button class="chip series-${i}" data-remove="${esc(row.id)}" aria-label="Remove ${esc(row.name)}">${labIcon(row.provider, row.name)}${esc(row.name)} ×</button>`).join('') : 'Select up to four models.';
    if (!rows.length) view = '';
    el('open-compare').disabled = !rows.length;
    el('open-compare').textContent = view ? 'Close comparison' : 'View comparison';
    el('open-compare').setAttribute('aria-expanded', String(Boolean(view)));
    el('comparison').hidden = !view;
    el('charts').setAttribute('aria-pressed', String(view === 'charts'));
    el('table').setAttribute('aria-pressed', String(view === 'table'));
    if (!view) { el('compare-content').replaceChildren(); return; }
    const board = boards.get(boardId());
    el('compare-basis').textContent = board.name + ' · ' + rows.map(row => {
      const r = best(row, boardId()), e = r?.evidence[0];
      return row.name + ' · ' + (r ? r.setting + ' · ' + (e.publishedAt ?? e.context?.observedAt ?? e.retrievedAt ?? 'undated') : missing);
    }).join(' / ');
    if (view === 'table') {
      el('compare-content').innerHTML = `<table class="te-table comparison-table"><caption class="sr">Selected models side by side</caption><thead><tr><th>Metric</th>
        ${rows.map(row => '<th scope="col">' + labIcon(row.provider, row.name) + esc(row.name) + '</th>').join('')}</tr></thead><tbody>` +
        columns.slice(1).map(col => `<tr><th scope="row">${esc(col.label)}${col.unit ? '<small>' + esc(col.unit) + '</small>' : ''}</th>
          ${rows.map(row => `<td data-label="${esc(row.name)}">${cell(row, col)}</td>`).join('')}</tr>`).join('') + '</tbody></table>';
      return;
    }
    el('compare-content').innerHTML = '<div class="charts">' + columns.filter(col => col.unit).map(col => {
      const peak = Math.max(0, ...rows.map(row => value(row, col) ?? 0));
      return `<figure><figcaption>${esc(col.label)}<small>${esc(col.unit)}</small></figcaption>` + rows.map((row, i) => {
        const v = value(row, col), label = formatted(v, col);
        const setting = col.board ? best(row, col.board)?.setting : row.verified;
        const tip = [row.name, setting, label, col.unit].filter(Boolean).join(' · ');
        return `<div class="bar-row series-${i}"><span>${labIcon(row.provider, row.name)}${esc(row.name)}</span>` + (v == null ? `<small>${missing}</small>` :
          `<a href="${esc(source(row, col))}" data-tip="${esc(tip)}" aria-label="${esc(tip)}">${esc(label)}
          <span class="track"><i style="width:${peak > 0 ? 100 * v / peak : 0}%"></i></span></a>`) + '</div>';
      }).join('') + '</figure>';
    }).join('') + '</div>';
  }

  const compareContent = el('compare-content');
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      compareContent.querySelectorAll('[data-tip]:is(:hover, :focus)').forEach(bar => bar.classList.add('dismissed'));
    }
  });
  for (const name of ['pointerover', 'focusin']) {
    compareContent.addEventListener(name, event => event.target.closest('[data-tip]')?.classList.remove('dismissed'));
  }

  function render(focusSelector) {
    if (extraColumns.has(sort)) showAll = true;
    el('columns-toggle').setAttribute('aria-pressed', showAll);
    el('columns-toggle').textContent = showAll ? 'Fewer columns' : 'More columns';
    el('catalogue').classList.toggle('compact', !showAll);
    drawRows();
    drawComparison();
    save();
    if (focusSelector) document.querySelector(focusSelector)?.focus({ preventScroll: true });
  }
  el('columns-toggle').onclick = () => {
    showAll = !showAll;
    if (!showAll && extraColumns.has(sort)) { sort = defaults.sort; dir = defaults.dir; }
    if (showAll) details();
    render();
  };
  el('q').addEventListener('input', () => render());
  for (const key of [...filters, 'measured']) el(key).onchange = () => render();
  el('board').onchange = () => { restoreDetailQuery = false; setColumns(); render(); };
  el('sort').onchange = () => { sort = el('sort').value; render(); };
  el('direction').onclick = () => { dir = dir === 'asc' ? 'desc' : 'asc'; render(); };
  el('columns').onclick = event => {
    const key = event.target.closest('button')?.dataset.sort;
    if (!key) return;
    dir = key === sort && dir === 'asc' ? 'desc' : 'asc';
    sort = key;
    render(`[data-sort="${key}"]`);
  };
  el('rows').onclick = event => {
    const toggle = event.target.closest('[data-open]');
    if (!toggle) return;
    const id = toggle.dataset.open;
    if (!expanded.delete(id)) { expanded.add(id); details(); }
    render(`[data-open="${CSS.escape(id)}"]`);
  };
  el('rows').onchange = event => {
    const id = event.target.dataset.compare;
    if (!id) return;
    if (selected.includes(id)) selected.splice(selected.indexOf(id), 1);
    else if (selected.length < maxCompare) selected.push(id);
    render(`[data-compare="${CSS.escape(id)}"]`);
  };
  el('selection').onclick = event => {
    const button = event.target.closest('[data-remove]');
    if (!button) return;
    selected.splice(selected.indexOf(button.dataset.remove), 1);
    render(selected.length ? '[data-remove]' : '#q');
  };
  el('open-compare').onclick = () => { details(); view = view ? '' : 'charts'; render(); };
  for (const tab of ['table', 'charts']) el(tab).onclick = () => { view = tab; render(); };
  for (const id of quick) el(id).onclick = async () => {
    if (id === 'frontier' && !detailed) {
      el(id).disabled = true;
      await details();
      el(id).disabled = false;
      if (!detailed) return;
    }
    el(id).setAttribute('aria-pressed', !active(id));
    render();
  };
  el('reset-quick').onclick = el('clear').onclick = () => {
    for (const id of quick) el(id).setAttribute('aria-pressed', 'false');
    for (const key of ['q', ...filters]) el(key).value = '';
    el('measured').checked = false;
    render('#q');
  };

  async function download(kind) {
    await details();
    if (!detailed) return;
    const board = boards.get(boardId());
    const rawCostKey = board.basis.pages ? ['Cost / ' + board.per + ' (USD / ' + board.per + ')'] : [];
    const keys = ['Model ID', ...columns.map(col => col.label + (col.unit ? ' (' + col.unit + ')' : '')),
      ...rawCostKey, 'Benchmark', 'Setting', 'Benchmark source', 'Second benchmark', 'Second setting', 'Second source', 'Price history'];
    const records = visible.map(row => {
      const primary = best(row, boardId()), secondary = best(row, companion());
      return [row.id, ...columns.map(col => value(row, col) ?? null), ...(rawCostKey.length ? [primary?.cost ?? null] : []), board.name,
        primary?.setting ?? null, primary?.evidence[0]?.sourceUrl ?? null, boards.get(companion()).name,
        secondary?.setting ?? null, secondary?.evidence[0]?.sourceUrl ?? null, new URL(row.pricePage, location.href).href];
    });
    const csv = v => '"' + String(v ?? missing).replaceAll('"', '""') + '"';
    const body = kind === 'csv' ? [keys, ...records].map(record => record.map(csv).join(',')).join('\r\n') :
      JSON.stringify(records.map(record => Object.fromEntries(keys.map((key, i) => [key, record[i]]))), null, 2);
    const url = URL.createObjectURL(new Blob([body], { type: kind === 'csv' ? 'text/csv;charset=utf-8' : 'application/json' }));
    const anchor = document.createElement('a');
    anchor.download = 'models.' + kind;
    anchor.href = url;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  for (const kind of ['csv', 'json']) {
    el(kind).disabled = false;
    el(kind).onclick = () => download(kind);
  }
  setColumns();
  render();
}

try {
  el('count').textContent = 'Loading models…';
  const params = new URLSearchParams(location.search);
  if (params.has('observation')) {
    await showFinderComparison(params);
  } else {
    const [history, atlas, policy] = await Promise.all([feed('price-history'), feed('cost-frontier'), loadOutcomePolicy()]);
    await start(joinCatalogue(history, { rows: [] }, { benchmarkTypes: [] }, atlas, policy), async () => {
      const [efficiency, matrix, dial] = await Promise.all(['model-efficiency-matrix', 'model-benchmark-matrix', 'effort-dial'].map(feed));
      return { ...joinCatalogue(history, efficiency, matrix, atlas, policy), dial };
    });
  }
} catch (error) {
  console.error(error);
  el('count').textContent = 'Catalogue unavailable. Reload to try again.';
  if (new URLSearchParams(location.search).has('observation'))
    el('compare-basis').textContent = 'Selected evidence unavailable. Reload to try again.';
  document.querySelectorAll('main input, main select, main button').forEach(control => { control.disabled = true; });
} finally {
  el('main-content').removeAttribute('data-pending-content');
  document.dispatchEvent(new Event('site:content-ready'));
}
