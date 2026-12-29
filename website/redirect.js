// The ordinary link is also the destination when scripts are disabled.
const target = new URL(document.getElementById('destination').href);
if (target.hash === '#finder' && location.hash === '#library') {
  target.pathname += 'library.html';
  target.hash = '';
}
if (target.hash === '#finder' && location.hash === '#bill') target.hash = 'cost';

// The homepage reads parameters inside its fragment. Only pass fields the view understands.
const fields = {
  '#finder': 'task quality labs lab eff also max find all restricted sort',
  '#cost': 'i o c n labs s sm at',
  '#explore': 'x y z color size labs q budget sel restricted rx ry rz',
  '#models': 'q labs sort cur',
  '#history': 'kind labs changed m day',
  '#routing': 'q',
};
const legacy = new URLSearchParams(location.search);
const params = new URLSearchParams();
function copy(key, oldKey = key) {
  const value = legacy.get(key) ?? legacy.get(oldKey);
  if (value) params.set(key, value);
}
for (const key of fields[target.hash]?.split(' ') ?? []) copy(key);
if (target.hash === '#finder') {
  copy('quality', 'difficulty');
  copy('max', 'budget');
  const vendor = legacy.get('access');
  if (['openai', 'anthropic', 'google'].includes(vendor) && !params.has('lab')) params.set('lab', vendor);
}
if (target.hash === '#cost') {
  if (legacy.get('units') !== 'monthly') {
    copy('i', 'input');
    copy('o', 'output');
    copy('n', 'tasks');
  }
  copy('c', 'cached');
  copy('s', 'preset');
  copy('sm', 'model');
}
if (target.hash === '#explore' && legacy.has('board')) {
  // Explore validates both metrics against the published boards.
  const board = legacy.get('board');
  if (!params.has('x')) params.set('x', 'c:' + board);
  if (!params.has('y')) params.set('y', 's:' + board);
}
if (target.hash === '#models') {
  const provider = legacy.get('provider')?.toLowerCase();
  if (provider && !params.has('labs')) params.set('labs', provider);
}
if (target.hash === '#history') {
  copy('m', 'model');
  copy('day', 'date');
  if (!params.has('m') && location.hash.startsWith('#price-')) params.set('m', location.hash.slice(7));
}
if (params.size) target.hash += '?' + params;
location.replace(target.href);
