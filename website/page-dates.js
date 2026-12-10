// Display UTC calendar dates while keeping the original values in data, controls and exports.
window.pageDates = (() => {
  const dayMs = 86_400_000;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function format(value) {
    const date = new Date(value);
    return date.getUTCDate() + ' ' + months[date.getUTCMonth()] + ' ' + date.getUTCFullYear();
  }

  function showFreshness(value) {
    const block = document.querySelector('.page-freshness');
    if (!block) return;
    const timestamp = Date.parse(value);
    block.hidden = !Number.isFinite(timestamp);
    if (block.hidden) return;
    const time = block.querySelector('time');
    time.dateTime = value;
    time.textContent = format(timestamp);
    const age = Math.max(0, Math.floor(Date.now() / dayMs) - Math.floor(timestamp / dayMs));
    block.classList.toggle('is-stale', age > 14);
    block.querySelector('small').textContent = age + (age === 1 ? ' day ago' : ' days ago')
      + (age > 14 ? ' · may be out of date' : '');
  }

  // Evidence includes dates embedded in prose. Handle newly rendered tables and details
  // as well as static text, preserving identifiers, sample code, URLs and form values.
  const month = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
  const isoDate = /\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?/;
  const dates = new RegExp(String.raw`(?<![\w/.-])(?:${isoDate.source}|\d{1,2} ${month} \d{4}|${month} \d{1,2},? \d{4})(?![\w/-])`, 'g');
  function formatText(node) {
    if (!/\d{4}/.test(node.data)) return;
    const parent = node.parentElement;
    if (!parent || parent.closest('script, style, pre, code, textarea, select, noscript, time, svg')) return;
    const source = node.data;
    const parts = [];
    let end = 0;
    for (const match of source.matchAll(dates)) {
      const value = match[0];
      let iso = value;
      if (!/^\d{4}-/.test(value)) {
        const [first, second, year] = value.replace(',', '').split(' ');
        const dayFirst = /^\d/.test(first);
        const day = dayFirst ? first : second;
        const monthNumber = months.indexOf((dayFirst ? second : first).slice(0, 3)) + 1;
        iso = [year, String(monthNumber).padStart(2, '0'), day.padStart(2, '0')].join('-');
      }
      if (!Number.isFinite(Date.parse(iso))) continue;
      const time = document.createElement('time');
      time.dateTime = iso;
      time.textContent = format(iso);
      parts.push(source.slice(end, match.index), time);
      end = match.index + value.length;
    }
    if (parts.length) node.replaceWith(...parts, source.slice(end));
  }

  function render(root) {
    if (root.nodeType === Node.TEXT_NODE) return formatText(root);
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    for (const time of root.matches('time') ? [root] : root.querySelectorAll('time')) {
      if (time.dateTime && Number.isFinite(Date.parse(time.dateTime))) {
        const label = format(time.dateTime);
        if (time.textContent !== label) time.textContent = label;
      }
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(formatText);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const snapshot = document.getElementById('decision-time');
    if (snapshot) showFreshness(snapshot.dateTime);
    render(document.body);
    new MutationObserver(records => {
      for (const record of records) record.addedNodes.forEach(render);
    }).observe(document.body, { childList: true, subtree: true });
  });
  return { format, showFreshness };
})();
