# Reference mapping from website/data to data.js. Usage: python -I build-data.py <repo/website> <target/data.js>
import json, sys, os, re, html
sys.stdout.reconfigure(encoding='utf8')
w, ziel = sys.argv[1], sys.argv[2]
L = lambda p: json.load(open(os.path.join(w, p), encoding='utf8'))
cf, pol, ph, mx, ro, sess = L('data/cost-frontier.json'), L('finder/policy.json'), L('data/price-history.json'), L('data/model-efficiency-matrix.json'), L('data/task-class-recommendations.json'), L('data/context-cost.json')
text = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s or ''))).strip()
url = lambda s: (re.findall(r'https?://[^\s;,)]+', s or '') or [''])[0].rstrip('.')
# Total cost and number of trials per setting on Terminal-Bench 4.1, for "How it works"
runs = {}
for r in mx['rows']:
    for e in r['evidence']['external']:
        c = e.get('context') or {}
        if e['benchmarkId'].startswith('terminal-bench-v4.1') and c.get('totalCostUsd'):
            runs[(r['modelId'], e['effort'])] = [c['trialCount'], c['totalCostUsd'], e['sourceUrl'], e['publishedAt']]
ids = cf['modelIds']
kat = {b: c['id'] for c in cf['categories'] for b in c['benches']}
boards = {}
for b, B in cf['benchmarks'].items():
    r = pol['boards'].get(b, {})
    rows = [[x[0], x[1], round(x[2], 3), round(x[3], 6) if len(x) > 3 and x[3] else None] for x in B['rows']]
    boards[b] = dict(name=B['name'], short=B.get('short') or B['name'], cat=kat.get(b), unit=B['unit'], per=B['per'], date=B['date'], url=B['url'], what=text(B['what']), cost=r.get('cost', 'publishedTask'), pages=r.get('pagesPerAttempt'), rows=rows)
    if b == 'tb41':
        boards[b]['runs'] = {f'{k}:{e}': runs[(ids[k], e)] for k, e, *_ in rows if (ids[k], e) in runs}
price = {m['modelId']: m for m in ph['models']}
rel = {m: r['d'] for r in cf['releases'] for m in r['ms']}
def hist(m):
    return [[p['validFrom'][:10], p['inputPerMTok'], p['outputPerMTok'], p.get('cacheReadPerMTok'), p.get('cacheWritePerMTok'), (p.get('sourceUrls') or [url(p.get('source'))])[0], p.get('verifiedOn')] for p in m.get('history', [])]
scored = {r[0] for b in boards.values() for r in b['rows']}
models = {}
for k, v in cf['models'].items():
    name, vendor, i, o = (list(v) + [None, None])[:4]
    m = price.get(ids[k], {})
    models[k] = dict(id=ids[k], name=name, vendor=vendor, inp=i, out=o, restricted=k in cf['restricted'] or m.get('selectionStatus') == 'restricted', why=cf['restricted'].get(k), test=bool(m.get('testOnly')), scored=k in scored, rel=m.get('releaseDate') or rel.get(k), life=m.get('lifecycleStatus'), hist=hist(m))
for i, m in price.items():
    if i in ids.values():
        continue
    h = hist(m)
    models[i] = dict(id=i, name=m['displayName'], vendor=m['vendor'] if m['vendor'] in cf['vendors'] else 'other', inp=h[-1][1] if h else None, out=h[-1][2] if h else None, restricted=m.get('selectionStatus') == 'restricted', why=None, test=bool(m.get('testOnly')), scored=False, rel=m.get('releaseDate'), life=m.get('lifecycleStatus') or m.get('selectionStatus'), hist=h)
tasks = [dict(id=t['id'], label=t['label'], board=t['board'], reason=t['reason']) for t in pol['tasks'] if t['board'] in boards]
missions = [{**{k: m[k] for k in ('t', 'bench', 'budget', 'opts', 'choices', 'check') if k in m}, 'brief': text(m['brief']), 'lesson': text(m['lesson'])} for m in cf['missions']]
insights = [dict(t=i['t'], hint=text(i['hint']), b=i['b'], m=i['on'].get('m'), e=i['on'].get('e'), x=text(i['x'])) for i in cf['insights']]
releases = [dict(d=r['d'], m=r['ms'], c=text(r['c']), u=r['u']) for r in cf['releases']]
routes = [dict(label=t['label'], family=t['family'], what=t['definition'], model=t['recommended']['model'], level=t['recommended']['thinkingLevel'], never=t['neverDowngradeWhen'], why=t['rationale']) for t in ro['recommendations']]
session = dict(presets=[{k: p[k] for k in ('id', 'title', 'question', 'parameters')} for p in sess['presets']], policies={k: [v['ttlMinutes'], v['minimumCacheTokens']] for k, v in sess['cachePolicies'].items()})
aus = dict(asOf=cf['asOf'], pricesAsOf=ph['asOfUtc'][:10], vendors={k: [v[0]] for k, v in cf['vendors'].items()}, categories=[[c['id'], c['name']] for c in cf['categories']], models=models, boards=boards, tasks=tasks, difficulties=pol['difficulties'], missions=missions, insights=insights, releases=releases, routes=routes, session=session)
with open(ziel, 'w', encoding='utf8', newline='\n') as f:
    f.write('// Generated from website/data\nwindow.TE = ' + json.dumps(aus, ensure_ascii=False, separators=(',', ':')) + ';\n')
