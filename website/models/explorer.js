import { joinCatalogue } from './catalogue.js';

const el = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const link = (url, label) => `<a href="${esc(url)}">${esc(label)}</a>`;
const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;
const missing = 'not measured';
const format = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 5 });
const filters = ['provider', 'availability', 'costClass'];
const defaults = { board: 'aa5', sort: 'score', dir: 'desc' };
const maxCompare = 4;
const feed = async name => {
  const response = await fetch('../data/' + name + '.json');
  if (!response.ok) throw new Error(name + ' unavailable');
  return response.json();
};

function start({ models, byId, boards, verified }) {
  const params = new URLSearchParams(location.search);
  const knownIds = key => [...new Set(params.getAll(key))].filter(id => byId.has(id));
  const expanded = new Set(knownIds('open'));
  const selected = knownIds('compare').slice(0, maxCompare);
  let view = selected.length && ['charts', 'table'].includes(params.get('view')) ? params.get('view') : '';
  let sort = params.get('sort') || defaults.sort;
  let dir = params.get('dir') === 'asc' ? 'asc' : defaults.dir;
  let visible = [];
  let columns = [];
  const boardId = () => el('board').value;
  const companion = () => boardId() === 'tb41' ? 'aa5' : 'tb41';
  const best = (row, key) => row.results.get(key)?.[0];

  for (const key of filters) {
    const choices = [...new Set(models.map(row => row[key] ?? missing))].sort();
    el(key).insertAdjacentHTML('beforeend', choices.map(v => option(v, v)).join(''));
    if (choices.includes(params.get(key))) el(key).value = params.get(key);
  }
  el('q').value = params.get('q') ?? '';
  el('measured').checked = params.get('measured') === '1';
  el('board').innerHTML = [...boards].map(([id, board]) => option(id, board.name)).join('');
  el('board').value = boards.has(params.get('board')) ? params.get('board') : defaults.board;
  el('snapshot').textContent = verified + ' ↗';

  function setColumns() {
    const board = boards.get(boardId());
    const other = boards.get(companion());
    columns = [
      { key: 'name', label: 'Model' }, { key: 'provider', label: 'Provider' },
      { key: 'availability', label: 'Availability' }, { key: 'costClass', label: 'Cost class' },
      ...['input', 'output', 'cached'].map((key, i) => ({
        key, label: ['Input', 'Output', 'Cached input'][i], unit: 'USD / million tokens', money: true
      })),
      { key: 'verified', label: 'Price checked' },
      { key: 'score', label: board.short, unit: board.unit, board: boardId() },
      { key: 'cost', label: 'Cost / ' + board.per, unit: 'USD / ' + board.per, money: true, board: boardId() },
      { key: 'other', label: other.short, unit: other.unit, board: companion() },
      { key: 'effort', label: 'Effort levels' }
    ];
    if (!columns.some(col => col.key === sort)) sort = defaults.sort;
    el('sort').innerHTML = columns.map(col => option(col.key, col.label)).join('');
  }

  function value(row, col) {
    if (!col.board) return row[col.key];
    const result = best(row, col.board);
    return col.key === 'cost' ? result?.cost : result?.score;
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
    if (v == null) return `<span class="unknown">${missing}</span>`;
    const url = source(row, col);
    const label = formatted(v, col) + (col.board && !col.money && col.unit.startsWith('%') ? '%' : '');
    const content = url ? link(url, label) : esc(label);
    if (col.board && !col.money) return content + `<small>${esc(best(row, col.board).setting)}</small>`;
    if (col.key === 'costClass') return `<span class="class-label">${content}</span>`;
    return content;
  }

  function save() {
    const query = new URLSearchParams();
    for (const key of ['q', ...filters]) if (el(key).value) query.set(key, el(key).value);
    if (el('measured').checked) query.set('measured', '1');
    if (boardId() !== defaults.board) query.set('board', boardId());
    if (sort !== defaults.sort) query.set('sort', sort);
    if (dir !== defaults.dir) query.set('dir', dir);
    for (const id of expanded) query.append('open', id);
    for (const id of selected) query.append('compare', id);
    if (view) query.set('view', view);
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
    return `<div class="detail"><h3>Evidence for ${esc(row.name)}</h3><div class="evidence-grid"><div><h4>Prices &amp; availability</h4>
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
        <button data-open="${id}" aria-expanded="${expanded.has(row.id)}"><span>${esc(row.name)}</span><small>${expanded.has(row.id) ? 'Hide evidence ▴' : 'Evidence ▾'}</small></button></div></th>`;
      return `<td data-label="${esc(col.label)}" class="${col.unit ? 'numeric' : ''}">${cell(row, col)}</td>`;
    }).join('') + '</tr>' + (expanded.has(row.id) ? `<tr class="evidence-row"><td colspan="${columns.length}">${evidence(row)}</td></tr>` : '');
  }

  function drawRows() {
    const needle = el('q').value.trim().toLowerCase();
    const sorted = columns.find(col => col.key === sort);
    visible = models.filter(row => (!needle || (row.name + ' ' + row.id).toLowerCase().includes(needle))
      && filters.every(key => !el(key).value || el(key).value === (row[key] ?? missing))
      && (!el('measured').checked || best(row, boardId())?.cost != null));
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
    el('count').innerHTML = link('../data/price-history.json', visible.length + ' of ' + models.length + ' models');
    el('empty').hidden = visible.length > 0;
    el('columns').innerHTML = columns.map(col => `<th scope="col" ${col.key === sort ? 'aria-sort="' + (dir === 'asc' ? 'ascending' : 'descending') + '"' : ''}>
      <button data-sort="${esc(col.key)}" aria-label="Sort by ${esc(col.label)}">${esc(col.label)}${col.key === sort ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}</button></th>`).join('');
    el('rows').innerHTML = visible.map(modelRow).join('');
    el('sort').value = sort;
    el('direction').textContent = dir === 'asc' ? 'Ascending ↑' : 'Descending ↓';
  }

  function drawComparison() {
    const rows = selected.map(id => byId.get(id));
    el('selection').innerHTML = rows.length ? rows.map((row, i) =>
      `<button class="chip series-${i}" data-remove="${esc(row.id)}" aria-label="Remove ${esc(row.name)}"><i></i>${esc(row.name)} ×</button>`).join('') : 'Select up to four models.';
    if (!rows.length) view = '';
    el('open-compare').disabled = !rows.length;
    el('open-compare').textContent = view ? 'Close comparison' : 'View comparison';
    el('open-compare').setAttribute('aria-expanded', String(Boolean(view)));
    el('comparison').hidden = !view;
    el('charts').setAttribute('aria-pressed', String(view === 'charts'));
    el('table').setAttribute('aria-pressed', String(view === 'table'));
    if (!view) { el('compare-content').replaceChildren(); return; }
    if (view === 'table') {
      el('compare-content').innerHTML = `<table class="te-table comparison-table"><caption class="sr">Selected models side by side</caption><thead><tr><th>Metric</th>
        ${rows.map(row => '<th scope="col">' + esc(row.name) + '</th>').join('')}</tr></thead><tbody>` +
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
        return `<div class="bar-row series-${i}"><span>${esc(row.name)}</span>` + (v == null ? `<small>${missing}</small>` :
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
    drawRows();
    drawComparison();
    save();
    if (focusSelector) document.querySelector(focusSelector)?.focus({ preventScroll: true });
  }
  el('q').addEventListener('input', () => render());
  for (const key of [...filters, 'measured']) el(key).onchange = () => render();
  el('board').onchange = () => { setColumns(); render(); };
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
    if (!expanded.delete(id)) expanded.add(id);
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
  el('open-compare').onclick = () => { view = view ? '' : 'charts'; render(); };
  for (const tab of ['table', 'charts']) el(tab).onclick = () => { view = tab; render(); };
  el('clear').onclick = () => {
    for (const key of ['q', ...filters]) el(key).value = '';
    el('measured').checked = false;
    render('#q');
  };

  function download(kind) {
    const keys = ['Model ID', ...columns.map(col => col.label + (col.unit ? ' (' + col.unit + ')' : '')),
      'Benchmark', 'Setting', 'Benchmark source', 'Second benchmark', 'Second setting', 'Second source', 'Price history'];
    const records = visible.map(row => {
      const primary = best(row, boardId()), secondary = best(row, companion());
      return [row.id, ...columns.map(col => value(row, col) ?? null), boards.get(boardId()).name,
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
  const feeds = await Promise.all(['price-history', 'model-efficiency-matrix', 'model-benchmark-matrix', 'cost-frontier'].map(feed));
  start(joinCatalogue(...feeds));
} catch (error) {
  console.error(error);
  el('count').textContent = 'Catalogue unavailable. Reload to try again.';
  document.querySelectorAll('main input, main select, main button').forEach(control => { control.disabled = true; });
} finally {
  el('main-content').removeAttribute('data-pending-content');
  document.dispatchEvent(new Event('site:content-ready'));
}
