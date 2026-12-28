import { labIcon } from '../lab-icon.js';
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const usd = n => n == null ? 'No published price' : '$' + n.toLocaleString('en-US', { maximumFractionDigits: 5 });
  const day = iso => iso?.slice(0, 10);
  const ms = date => Date.parse(date + 'T00:00:00Z');
  const DAY = 86400000;
  const isoDay = time => new Date(time).toISOString().slice(0, 10);
  const formatDay = pageDates.format;
  const link = (url, label) => '<a href="' + esc(url) + '">' + esc(label) + '</a>';
  const providers = { openai: 'OpenAI', anthropic: 'Anthropic', google: 'Google' };
  const rateAt = (model, date) => model.history.findLast(p =>
    day(p.validFrom) <= date && (!p.validTo || day(p.validTo) >= date));
  const palette = ['input', 'read', 'write', 'output'].map(slot => 'var(--site-chart-' + slot + ')');
  const dashes = ['', '8 3', '3 3', '10 3 2 3'];

  function makeTable(caption, columns, rows) {
    return '<table class="te-table"><caption>' + esc(caption) + '</caption><thead><tr>'
      + columns.map(c => '<th scope="col">' + esc(c) + '</th>').join('') + '</tr></thead><tbody>'
      + rows.map(row => '<tr>' + row.map((cell, i) => i === 0 ? '<th scope="row">' + cell + '</th>'
        : '<td>' + cell + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  }

  function download(anchor, columns, rows) {
    if (anchor.href) URL.revokeObjectURL(anchor.href);
    const quote = v => '"' + String(v ?? '').replaceAll('"', '""') + '"';
    const csv = [columns, ...rows].map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
    anchor.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  }

  // Each segment carries its actual end. Only adjacent periods in a series get a vertical step.
  function draw(stage, series, through, axis) {
    if (stage.hidden) return;
    const plot = stage.querySelector('.plot');
    const tip = stage.querySelector('.tooltip');
    tip.hidden = true;
    const width = plot.clientWidth;
    const height = plot.clientHeight;
    if (!width) return;
    const points = series.flatMap(s => s.points);
    if (!points.length) {
      plot.textContent = 'No observations in this selection.';
      return;
    }
    const start = Math.min(...points.map(p => ms(p.date)), ms(through) - DAY);
    const end = ms(through);
    const unknown = points.some(p => p.value == null);
    const top = 19, bottom = height - (unknown ? 64 : 34), left = axis === 'capability' ? 56 : 38;
    const labels = series.length <= 4 && points.some(p => p.value != null);
    const longest = Math.max(...series.map(s => s.name.length));
    const labelWidth = labels && axis === 'price' ? Math.min(width * .36, longest * 7.3 + 20) : 0;
    const right = width - 10 - labelWidth;
    const x = t => left + (t - start) / (end - start) * (right - left);
    const max = Math.max(...points.map(p => p.value ?? 0)) || 1;
    const power = 10 ** Math.floor(Math.log10(max / 4));
    const tick = [1, 2, 2.5, 5, 10].find(n => n * power >= max / 4) * power;
    const ceiling = Math.ceil(max / tick) * tick;
    const y = v => v == null ? bottom + 22 : bottom - v / ceiling * (bottom - top);
    let svg = '';
    for (let i = 0; i <= Math.round(ceiling / tick); i++) {
      const val = i * tick;
      svg += '<line class="grid" x1="' + left + '" x2="' + right + '" y1="' + y(val) + '" y2="' + y(val) + '"/>'
        + '<text x="' + (left - 6) + '" y="' + (y(val) + 4) + '" text-anchor="end">' + usd(val) + '</text>';
    }
    if (unknown) svg += '<text x="0" y="' + (y(null) + 4) + '">N/A</text>';
    const startLabel = formatDay(start), endLabel = formatDay(end);
    const dateTick = (time, label, align) => '<text x="' + x(time) + '" y="' + (height - 8)
      + '" text-anchor="' + align + '">' + esc(label) + '</text>';
    svg += dateTick(start, startLabel, 'start') + dateTick(end, endLabel, 'end');
    let nextLabelX = left + startLabel.length * 7 + 24;
    const month = new Date(start);
    month.setUTCDate(1);
    month.setUTCMonth(month.getUTCMonth() + 1);
    while (month.getTime() < end) {
      const px = x(month.getTime());
      if (px >= nextLabelX && px <= right - endLabel.length * 7 - 24) {
        svg += dateTick(month.getTime(), month.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }), 'middle');
        nextLabelX = px + 52;
      }
      month.setUTCMonth(month.getUTCMonth() + 1);
    }

    const markers = [], ends = [], annotations = [];
    function mark(p, shape, contents) {
      return '<a href="' + esc(p.url) + '" class="' + shape + '" data-tip="' + esc(p.tip)
        + '" aria-label="' + esc(p.tip) + '">' + contents + '</a>';
    }
    for (const s of series) {
      let previous;
      for (const p of s.points) {
        const px = x(ms(p.date)), py = y(p.value);
        let periodPath = '';
        if (!p.release && p.value != null) {
          const join = previous?.value != null && previous.end === p.date;
          const path = 'M' + px + ' ' + (join ? y(previous.value) + 'V' + py : py) + 'H' + x(ms(p.end));
          periodPath = '<path class="hit-line" d="' + path + '"/><path class="series-line" d="'
            + path + '" stroke="' + s.color + '" stroke-dasharray="' + s.dash + '"/>';
        }
        const diamond = 'M0 -5.5 L5.5 0 0 5.5 -5.5 0Z';
        const glyph = p.release ? '<path d="' + diamond + '"' : '<circle r="3.6"';
        markers.push(mark(p, p.release ? 'release' : periodPath ? 'point period' : 'point',
          periodPath + '<g transform="translate(' + px + ' ' + py + ')"><circle r="9" fill="transparent"/>'
          + glyph + ' class="marker" fill="' + s.color + '" stroke="var(--te-stage-ink)" stroke-width="1.3"/></g>'));
        if (!p.release) {
          previous = p;
          if (axis === 'capability' && p.value != null && series[0].points.length <= 4) {
            annotations.push('<text class="direct" x="' + Math.min(px + 5, right - p.name.length * 7)
              + '" y="' + (py - 10) + '">' + esc(p.name) + '</text>');
          }
        }
      }
      if (labels && axis === 'price' && previous?.value != null) ends.push({ s, point: previous, at: y(previous.value) });
    }
    // Distribute end labels when two or more models have the same tariff.
    ends.sort((a, b) => a.at - b.at);
    let labelY = top - 16;
    ends.forEach((item, i) => {
      labelY = Math.min(Math.max(item.at, labelY + 16), bottom - (ends.length - i - 1) * 16);
      const maxChars = Math.floor((labelWidth - 11) / 7);
      const label = item.s.name.length > maxChars ? item.s.name.slice(0, maxChars - 1) + '…' : item.s.name;
      annotations.push('<path fill="none" stroke="var(--te-stage-muted)" d="M' + x(ms(item.point.end)) + ' ' + item.at
        + 'L' + (right + 8) + ' ' + labelY + '"/><text class="direct" x="' + (right + 11) + '" y="' + (labelY + 4)
        + '">' + esc(label) + '</text>');
    });
    plot.innerHTML = '<svg role="group" aria-label="' + esc(stage.querySelector('.unit').textContent)
      + '" viewBox="0 0 ' + width + ' ' + height + '">' + svg + annotations.join('') + markers.join('') + '</svg>';
  }

  function bindChart(section, id, redraw) {
    const stage = get(id + '-plot'), table = get(id + '-table');
    const tip = stage.querySelector('.tooltip');
    function show(event) {
      const target = event.target.closest('[data-tip]');
      if (target) { tip.textContent = target.dataset.tip; tip.hidden = false; }
    }
    stage.addEventListener('pointerover', show);
    stage.addEventListener('focusin', show);
    stage.addEventListener('pointerout', e => {
      if (!stage.contains(e.relatedTarget) || !e.relatedTarget.closest('[data-tip],.tooltip')) tip.hidden = true;
    });
    stage.addEventListener('focusout', () => { tip.hidden = true; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') tip.hidden = true; });
    const buttons = section.querySelectorAll('[data-view]');
    buttons.forEach(button => button.addEventListener('click', () => {
      stage.hidden = button.dataset.view === 'table';
      table.hidden = !stage.hidden;
      buttons.forEach(b => b.setAttribute('aria-pressed', b === button));
      redraw();
    }));
    new ResizeObserver(redraw).observe(stage.querySelector('.plot'));
  }

  function renderPage(data) {
    const through = day(data.asOfUtc);
    const byName = (a, b) => a.displayName.localeCompare(b.displayName);
    const models = [...data.models].sort(byName);
    const byId = new Map(models.map(m => [m.modelId, m]));
    const frontier = data.capabilityHistory;
    pageDates.showFreshness(data.asOfUtc);
    get('period-count').textContent = data.coverage.pricePeriods + ' periods';
    const provider = get('provider'), picker = get('models');
    const vendors = [...new Set(models.map(m => m.vendor))].sort();
    provider.replaceChildren(new Option('All providers', ''), ...vendors.map(v => new Option(providers[v] || v, v)));
    const moved = new Set(models.filter(m => {
      const history = m.history.filter(p => day(p.validFrom) <= through);
      return history.some(p => p.inputPerMTok !== history[0].inputPerMTok || p.outputPerMTok !== history[0].outputPerMTok);
    }).map(m => m.modelId));
    const ordered = [...models].sort((a, b) => Number(moved.has(b.modelId)) - Number(moved.has(a.modelId)) || byName(a, b));
    const slots = new Map(ordered.map((m, i) => [m.modelId, i]));
    const available = () => models.filter(m => !provider.value || m.vendor === provider.value);
    function options(initial) {
      const list = available();
      const last = picker.value;
      const opts = [new Option('All models', '*')];
      if (list.some(m => moved.has(m.modelId))) opts.push(new Option('Models with price changes', 'changed'));
      picker.replaceChildren(...opts, ...list.map(m => new Option(m.displayName, m.modelId)));
      picker.value = initial && moved.size ? 'changed' : list.some(m => m.modelId === last) ? last : '*';
    }
    options(true);

    let rate = 'input', priceSeries = [];
    const redrawPrice = () => draw(get('price-plot'), priceSeries, through, 'price');
    function renderPrices() {
      const selected = available().filter(m => picker.value === '*' || m.modelId === picker.value ||
        (picker.value === 'changed' && moved.has(m.modelId)));
      get('price-performance').href = '../models/' + (selected.length === 1 ? '?q=' + encodeURIComponent(selected[0].modelId) : '');
      const field = rate + 'PerMTok';
      priceSeries = selected.map(m => {
        const name = m.displayName;
        const tip = (date, value, event) => formatDay(date) + ' · ' + name + ' · ' + event + ' · '
          + usd(value) + (value == null ? '' : ' / million ' + rate + ' tokens');
        const points = m.history.filter(p => day(p.validFrom) <= through).map(p => {
          const date = day(p.validFrom), value = p[field];
          const end = p.validTo ? isoDay(Math.min(ms(through), ms(day(p.validTo)) + DAY)) : through;
          return { date, end, through: p.validTo && day(p.validTo) < through ? day(p.validTo) : through,
            value, url: p.sourceUrls[0], tip: tip(date, value, 'Price period') };
        });
        if (m.releaseDate && m.releaseDate <= through) {
          const value = rateAt(m, m.releaseDate)?.[field];
          points.push({ release: true, date: m.releaseDate, value, url: m.releaseDateSource || '#history',
            tip: tip(m.releaseDate, value, 'Release') });
        }
        const slot = slots.get(m.modelId);
        return { name, model: m, color: palette[slot % palette.length],
          dash: dashes[Math.floor(slot / palette.length) % dashes.length], points };
      });
      const entries = priceSeries.flatMap(s => s.points.map(p => ({ s, p })))
        .sort((a, b) => a.p.date.localeCompare(b.p.date) || Number(!!b.p.release) - Number(!!a.p.release));
      const rows = entries.map(({ s, p }) => [p.date, p.through ?? '', s.model.vendor, s.model.modelId, s.name,
        p.release ? 'Release' : 'Price period', p.value, p.url]);
      download(get('price-csv'), ['Date (UTC)', 'Through (UTC)', 'Provider', 'Model ID', 'Model', 'Event', 'USD / million ' + rate + ' tokens', 'Source'], rows);
      get('price-table').innerHTML = makeTable('USD per million ' + rate + ' tokens', ['Date (UTC)', 'Through', 'Model', 'Event', 'Price'],
        entries.map(({ s, p }) => [esc(p.date), esc(p.through ?? '—'), labIcon(s.model.vendor, s.name) + esc(s.name), p.release ? 'Release' : 'Price period', link(p.url, usd(p.value))]));
      get('price-legend').innerHTML = priceSeries.map(s => '<span><svg aria-hidden="true"><line x1="0" x2="20" y1="5" y2="5" stroke="'
        + s.color + '" stroke-width="3" stroke-dasharray="' + s.dash + '"/></svg>' + labIcon(s.model.vendor, s.name) + esc(s.name) + '</span>').join('')
        + '<span>◇ Model release</span>';
      get('price-plot').querySelector('.unit').textContent = 'USD per million ' + rate + ' tokens';
      redrawPrice();
    }
    provider.addEventListener('change', () => { options(false); renderPrices(); });
    picker.addEventListener('change', renderPrices);
    document.querySelectorAll('[data-rate]').forEach(button => button.addEventListener('click', () => {
      rate = button.dataset.rate;
      document.querySelectorAll('[data-rate]').forEach(b => b.setAttribute('aria-pressed', b === button));
      renderPrices();
    }));
    bindChart(get('catalog'), 'price', redrawPrice);
    renderPrices();

    const usage = frontier.usage;
    const mix = usage.input.toLocaleString('en-US') + ' fresh input and ' + usage.output.toLocaleString('en-US') + ' output tokens, without caching';
    get('basket').innerHTML = link('../data/price-history.json', mix);
    get('benchmark-source').href = frontier.methodologyUrl;
    get('benchmark-name').textContent = frontier.benchmark + ' · highest published score among catalog models';
    const points = frontier.points.map((row, i) => {
      const model = byId.get(row.modelId);
      const tariff = model.history.find(p => p.validFrom === row.priceValidFrom);
      return { ...row, date: row.date, end: frontier.points[i + 1]?.date ?? through, value: row.basketUsd,
        name: model.displayName, url: row.sourceUrl, priceUrl: tariff?.sourceUrls[0],
        tip: formatDay(row.date) + ' · ' + model.displayName + ' (' + row.effort + ') · ' + usd(row.basketUsd) + ' / request · ' + row.score + '% resolved' };
    });
    if (points.length > 1 && points[0].value != null && points.at(-1).value != null) {
      const first = points[0], last = points.at(-1);
      const change = last.value - first.value;
      const delta = Number((last.score - first.score).toFixed(3));
      get('capability-result').textContent = first.name + ' → ' + last.name + ' · '
        + (change >= 0 ? '+' : '−') + usd(Math.abs(change)) + ' per request · '
        + (delta >= 0 ? '+' : '') + delta + ' percentage points resolved.';
    }
    const capabilitySeries = [{ name: 'Benchmark frontier', color: palette[0], dash: '', points }];
    const redrawCapability = () => draw(get('capability-plot'), capabilitySeries, through, 'capability');
    bindChart(get('capability'), 'capability', redrawCapability);
    redrawCapability();
    get('capability-table').innerHTML = makeTable('Published scores and list prices', ['From (UTC)', 'Frontier model', frontier.unit, 'USD / fixed request'],
      points.map(p => [esc(p.date), labIcon(byId.get(p.modelId).vendor, p.name) + esc(p.name + ' · ' + p.effort), link(p.url, p.score),
        p.priceUrl ? link(p.priceUrl, usd(p.basketUsd)) : 'No price']));
    download(get('capability-csv'), ['Date (UTC)', 'Model ID', 'Model', 'Effort', 'Benchmark', frontier.unit, 'Input tokens', 'Output tokens',
      'Request USD', 'USD / point', 'Result published', 'Score source', 'Price source'],
      points.map(p => [p.date, p.modelId, p.name, p.effort, frontier.benchmark, p.score, usage.input, usage.output,
        p.basketUsd, p.usdPerPoint, p.publishedAt, p.url, p.priceUrl]));

    renderLog(models);
    bindSnapshot(models, through, usage);
    function reveal() {
      const target = document.getElementById(location.hash.slice(1));
      const details = target?.closest('details');
      if (details) {
        details.open = true;
        requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
      }
    }
    window.addEventListener('hashchange', reveal);
    document.addEventListener('click', event => {
      const anchor = event.target.closest('a[href^="#"]');
      if (anchor && anchor.hash === location.hash) reveal();
    });
    reveal();
  }

  function renderLog(models) {
    const rows = models.flatMap(m => m.history.length ? m.history.map(p => ({ m, p, date: day(p.validFrom) }))
      : [{ m, date: m.releaseDate }]).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const seen = new Set();
    const cells = rows.map(({ m, p, date }) => {
      const id = seen.has(m.modelId) ? '' : ' id="price-' + esc(m.modelId) + '"';
      seen.add(m.modelId);
      const model = '<span' + id + '>' + labIcon(m.vendor, m.displayName) + esc(m.displayName) + '</span><small>' + esc(m.modelId) + '</small>';
      if (!p) return [esc(date), model, 'No published API price', '—', link(m.releaseDateSource, 'Release announcement')];
      const tiers = (p.promptSizeTiers || []).map(t => '<small>From ' + t.minPromptTokens.toLocaleString('en-US')
        + ' prompt tokens: ' + usd(t.inputPerMTok) + ' / ' + usd(t.outputPerMTok) + ', cache '
        + usd(t.cacheReadPerMTok ?? t.inputPerMTok) + ' / ' + usd(t.cacheWritePerMTok ?? t.inputPerMTok) + '</small>').join('');
      const cache = usd(p.cacheReadPerMTok ?? p.inputPerMTok) + ' / '
        + (p.cacheWriteSupported === false ? 'unavailable' : usd(p.cacheWritePerMTok ?? p.inputPerMTok))
        + (p.cacheWriteOneHourPerMTok != null ? '<small>1h write ' + usd(p.cacheWriteOneHourPerMTok) + '</small>' : '')
        + (p.cacheWriteTwelveHourPerMTok != null ? '<small>12h write ' + usd(p.cacheWriteTwelveHourPerMTok) + '</small>' : '');
      const sources = p.sourceUrls.map(url => link(url, new URL(url).hostname)).join(' · ');
      return [esc(date) + '<small>' + (p.validTo ? 'through ' + day(p.validTo) : 'Open end') + '</small>', model,
        usd(p.inputPerMTok) + ' / ' + usd(p.outputPerMTok) + tiers, cache, sources + '<small>Checked ' + esc(p.verifiedOn)
        + ' · ' + esc(p.validFromBasis) + (p.unconfirmed ? ' · unconfirmed' : '') + '</small>' + esc(p.note)];
    });
    get('log').innerHTML = makeTable('Standard rates in USD per million tokens', ['Effective', 'Model', 'Input / output', 'Cache read / write', 'Evidence and changes'], cells);
  }

  function bindSnapshot(models, through, usage) {
    const date = get('price-date'), ref = get('price-reference');
    date.min = models.flatMap(m => m.history.map(p => day(p.validFrom))).sort()[0];
    date.max = through;
    date.value = through;
    ref.replaceChildren(...models.map(m => new Option(m.displayName, m.modelId)));
    if (models.some(m => m.modelId === 'gpt-6.2-sol')) ref.value = 'gpt-6.2-sol';
    function render() {
      get('snapshot-table').replaceChildren();
      if (!date.checkValidity()) { get('price-basis').textContent = 'Choose a date in the recorded period.'; return; }
      const amount = p => {
        if (!p) return null;
        const tariff = (p.promptSizeTiers || []).filter(t => t.minPromptTokens <= usage.input)
          .sort((a, b) => b.minPromptTokens - a.minPromptTokens)[0] || p;
        return (usage.input * tariff.inputPerMTok + usage.output * tariff.outputPerMTok) / 1e6;
      };
      const basis = amount(rateAt(models.find(m => m.modelId === ref.value), date.value));
      get('price-basis').textContent = usage.input.toLocaleString('en-US') + ' fresh input + ' + usage.output.toLocaleString('en-US')
        + ' output tokens. ' + (basis > 0 ? 'Reference cost ' + usd(basis) + ' = 1×.' : 'Reference price unavailable on this date.');
      get('snapshot-table').innerHTML = makeTable('API-equivalent consumption on ' + date.value,
        ['Model', 'Input / MTok', 'Output / MTok', 'Request', 'Index'], models.map(m => {
          const p = rateAt(m, date.value), cost = amount(p);
          return [labIcon(m.vendor, m.displayName) + link('#price-' + m.modelId, m.displayName), p ? link(p.sourceUrls[0], usd(p.inputPerMTok)) : '—',
            p ? usd(p.outputPerMTok) : '—', usd(cost), cost != null && basis > 0 ? (cost / basis).toFixed(2) + '×' : '—'];
        }));
    }
    date.addEventListener('input', render);
    ref.addEventListener('change', render);
    get('subscriptions').addEventListener('toggle', e => { if (e.target.open) render(); });
  }

  window.tokenEconomyPricingReady = fetch('../data/price-history.json').then(response => {
    if (!response.ok) throw new Error('Price history unavailable');
    return response.json();
  }).then(renderPage).catch(() => {
    get('load-error').hidden = false;
    document.querySelectorAll('main button, main select, main input').forEach(el => { el.disabled = true; });
  }).finally(() => {
    get('main-content').removeAttribute('data-pending-content');
    document.dispatchEvent(new CustomEvent('site:content-ready'));
  });
})();
