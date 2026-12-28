import { labIcon } from '../lab-icon.js';
import { loadOutcomePolicy, outcomeBasis, resultPoints } from '../outcome.js';
(async () => {
  try {
    const [response, policy, prices] = await Promise.all([fetch('/token-economy/data/cost-frontier.json'), loadOutcomePolicy(), fetch('../data/price-history.json').then(r=>r.json())]);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const {asOf, models, modelIds, vendors, rungs, reporters, benchmarks, restricted, references, nameLinks, extraLinks, releases, categories, evidence, insights, missions, current: currentList} = await response.json();
    // The price catalogue can restrict additional models between Atlas snapshots.
    const unavailable = new Set(prices.models.filter(m => m.selectionStatus === 'restricted').map(m => m.modelId));
    for (const [key, id] of Object.entries(modelIds)) {
      if (unavailable.has(id)) restricted[key] ??= 'Restricted in the current catalogue';
    }
    const currentIds = new Set(currentList);
const $ = (s, r=document) => r.querySelector(s);
const { esc, money, eff, shape, glyph, benchmarkPoints, compare, frontier, drawChart, shortName } =
  window.createFrontierChart({ benchmarks, models, restricted, vendors });
const bigMoney = v => v >= 1000 ? '$' + Math.round(v).toLocaleString('en-US') : v >= 10 ? '$' + v.toFixed(0) : '$' + v.toFixed(2);
const ANCHOR = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
const benchHome = id => references[id][0][1];
const LINK_MAP = Object.assign(Object.fromEntries(nameLinks.map(([n, id]) => [n, benchHome(id)])), extraLinks);
const LINK_RE = new RegExp('\\b(' + Object.keys(LINK_MAP).sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'g');
const linked = t => esc(t).replace(LINK_RE, m => ANCHOR(LINK_MAP[m], m));
const benchLink = id => ANCHOR(benchHome(id), benchmarks[id].short);
pageDates.showFreshness(asOf);
const fmtDate = pageDates.format;
const releaseOf = m => releases.find(r => r.ms.includes(m));
const store = { get(k, d) { try { const v = localStorage.getItem('cf-' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('cf-' + k, JSON.stringify(v)); } catch {} } };
const PROFILES = [ { id:'short', label:'Short call', i:2000, o:200 }, { id:'std', label:'Standard', i:100000, o:10000 }, { id:'agent', label:'Long agent run', i:2000000, o:60000 } ];
const S = { view:'atlas', cat:'code', bench:'tb41', effort:'all', budgetT:null, off:new Set(), profile:'std', sel:null, ins:new Set(store.get('ins', [])), best:store.get('best', null), playing:null };

function boardBasis(id) { return outcomeBasis(benchmarks[id], policy.boards[id]); }
function points(bid, profileId=S.profile) {
  return benchmarkPoints(bid, PROFILES.find(p => p.id === profileId));
}
function premium(bid) {
  return compare(resultPoints(points(bid), boardBasis(bid)), benchmarks[bid].elo);
}
function unplaced(bid) {
  const b = benchmarks[bid], extra = b.cost === 'estimated' ? b.rows.filter(r => models[r[0]][2] == null).map(r => [models[r[0]][0], r[2], models[r[0]][1]]) : [];
  const scores = (b.noCost || []).map(([name, score], i) => {
    const id = b.scoreOnlyEvidence?.[i]?.modelId;
    const vendor = prices.models.find(m => m.modelId === id)?.vendor ?? models[id]?.[1];
    return [name, score, vendor];
  });
  return scores.concat(extra);
}
/* ---------- Atlas ---------- */
function benchXLabel(b) { return (b.cost==='estimated'?'Estimated cost per ':b.cost==='chartRead'?'Cost per ':'Cost per ')+b.per; }
const costChip={ measured:['measured','Cost measured'], chartRead:['chartRead','Cost read from chart'], estimated:['estimated','Cost estimated from list price'] };
function sparkFor(bid) {
  const pts=resultPoints(points(bid), boardBasis(bid)); const fr=frontier(pts); if(fr.length<1) return '';
  const lo=Math.log10(Math.min(...pts.map(p=>p.cost))), hi=Math.log10(Math.max(...pts.map(p=>p.cost))), sLo=Math.min(...pts.map(p=>p.score)), sHi=Math.max(...pts.map(p=>p.score));
  const px=c=>4+(hi===lo?.5:(Math.log10(c)-lo)/(hi-lo))*132, py=s=>26-(sHi===sLo?.5:(s-sLo)/(sHi-sLo))*22;
  const d='M'+fr.map(p=>px(p.cost).toFixed(1)+','+py(p.score).toFixed(1)).join('L');
  const dots=pts.map(p=>`<circle class="spark-dot" r="1.4" cx="${px(p.cost).toFixed(1)}" cy="${py(p.score).toFixed(1)}"/>`).join('');
  return `<svg viewBox="0 0 140 30" aria-hidden="true">${dots}${fr.length>1?`<path class="spark${benchmarks[bid].cost==='estimated'?' dashed':''}" d="${d}"/>`:''}</svg>`;
}
function renderAtlasShell() {
  $('#view-atlas').innerHTML=`
    <div class="card"><h2 id="board-title"></h2><p class="detail-quote">Atlas picks compare priced settings in this view. The <a href="../finder/">finder</a> also uses scores without prices to set its target.</p><div class="picks" id="picks" aria-live="polite"></div><p class="detail-quote" id="basis"></p></div>
    <details class="board-switch"><summary>Change category</summary><div class="cats" id="cats" role="group" aria-label="Categories"></div></details>
    <div class="atlas-chart">
      <div class="stage" id="stage">
        <div class="stage-head">
          <div class="seg" id="bench-seg" role="group" aria-label="Benchmark"></div>
          <div class="legend" id="legend"></div>
        </div>
        <div class="controls" id="controls" role="group" aria-label="Chart controls"></div>
        <div class="plot" id="plot"><div class="tip" id="tip" hidden></div></div>
      </div>
      <aside class="side" id="side"></aside>
    </div>
    <div id="below" style="display:grid;gap:1rem"></div>
    <section style="display:grid;gap:.6rem">
      <div class="section-head"><h2>Insights</h2><p id="ins-count"></p></div>
      <div class="insights" id="insights"></div>
    </section>`;
}
function renderCats() {
  $('#cats').innerHTML=categories.map(c=>{ const bid=c.benches[0], pr=premium(bid), b=benchmarks[bid];
    const tag=b.cost==='estimated'?'estimated':b.cost==='chartRead'?'chart-read':'measured';
    return `<button class="cat" data-cat="${c.id}" aria-pressed="${S.cat===c.id}"><b>${esc(c.name)}</b>${sparkFor(bid)}<small><span>${!pr?'few rows':pr.ratio<1.05?'No premium':'Last 10%: ×'+(pr.ratio>=10?pr.ratio.toFixed(0):pr.ratio.toFixed(1))}</span><span>${tag}</span></small></button>`; }).join('');
  $('#cats').querySelectorAll('.cat').forEach(el=>el.onclick=()=>{ stopPlay(); S.cat=el.dataset.cat; S.bench=categories.find(c=>c.id===S.cat).benches[0]; resetBench(); renderAtlas(); });
}
function resetBench(){ S.effort='all'; S.budgetT=null; S.sel=null; }
function bounds(pts){ const c=pts.map(p=>p.cost); return [Math.min(...c)*.8, Math.max(...c)*1.2]; }
function budgetValue(pts){ const [lo,hi]=bounds(pts); if(S.budgetT==null) return 10**(Math.log10(lo)+.8*(Math.log10(hi)-Math.log10(lo))); return 10**(Math.log10(lo)+S.budgetT*(Math.log10(hi)-Math.log10(lo))); }
function basis() { return boardBasis(S.bench); }
function atlasPoints() { return resultPoints(points(S.bench), basis()); }
function priceUnit() { return basis().pages ? 'solved task' : benchmarks[S.bench].per; }
function currentPts() { return atlasPoints().filter(p=>!S.off.has(p.v)&&(S.effort==='all'||p.effort===S.effort||p.effort==='default')); }
function bestUnder(pts,budget){ const ok=pts.filter(p=>p.cost<=budget&&!p.restricted); if(!ok.length) return null; const top=Math.max(...ok.map(p=>p.score)); return ok.filter(p=>p.score===top).sort((a,b)=>a.cost-b.cost)[0]; }

function renderChart() {
  const b=benchmarks[S.bench], all=atlasPoints(), pts=currentPts(), budget=budgetValue(all), under=bestUnder(pts,budget);
  const drawn=S.effort==='all'?all:all.filter(p=>p.effort===S.effort||p.effort==='default');
  const sel=S.sel&&all.find(p=>p.key===S.sel);
  const scale=drawChart($('#plot'),drawn,{ domain:all, interactive:true, budget, off:S.off, effort:S.effort, ladder:!!b.ladder, sel:S.sel, ring:under, ref:b.ref, elo:b.elo, yLabel:b.yLabel, xLabel:'USD per '+priceUnit(), sig:S.bench+S.effort+S.profile,
    labelFirst:[sel,under,...all.filter(p=>p.restricted)].filter(Boolean), aria:`${b.name}: cost against score`, labelAll:all.length<=8,
    onHover:showTip, onPick:p=>{ S.sel=p.key; checkInsights({b:S.bench,m:p.model,e:p.effort}); renderChart(); renderSide(); } });
  return {pts,budget,under,scale};
}
function showTip(p,node) {
  const tip=$('#tip'); if(!p){ tip.hidden=true; return; }
  const b=benchmarks[p.bench], ratio=p.trialCost == null?'':`<div>${money(p.trialCost)} per ${esc(b.per)}</div>`;
  tip.innerHTML=`<b>${labIcon(p.v, p.name)}${esc(p.name)}${p.effort!=='default'?' · '+esc(eff(p.effort)):''}</b><div class="num">${p.score} ${esc(b.unit)}</div><div class="num">${money(p.cost)} per ${esc(priceUnit())}${p.estimated?' (estimate)':b.cost==='chartRead'?' (read from chart)':''}</div>${ratio}${p.restricted?'<div>Not generally available</div>':''}`;
  tip.hidden=false;
  const r=$('#plot').getBoundingClientRect(), n=node.querySelector('.mark').getBoundingClientRect();
  const tw=tip.offsetWidth, th=tip.offsetHeight; let left=n.left-r.left+16, top=n.top-r.top-th-6;
  if(left+tw>r.width) left=n.left-r.left-tw-10; if(left<0) left=4; if(top<0) top=n.bottom-r.top+8;
  tip.style.left=left+'px'; tip.style.top=top+'px';
}
function renderControls() {
  const b=benchmarks[S.bench], all=atlasPoints(), [lo,hi]=bounds(all), budget=budgetValue(all);
  const t=(Math.log10(budget)-Math.log10(lo))/(Math.log10(hi)-Math.log10(lo));
  let html=`<div class="ctrl"><label for="budget">Budget per ${esc(priceUnit())}: <output id="budget-out">${money(budget)}</output></label><input id="budget" type="range" min="0" max="1000" value="${Math.round(t*1000)}"></div>`;
  if(b.ladder) html+=`<div class="ctrl"><span>${b.ladder===rungs?'Effort rung (levels differ by model)':'Effort level'}</span><div class="ctrl-row"><div class="seg" id="effort-seg" role="group" aria-label="Effort">${['all',...b.ladder].map(e=>`<button data-e="${e}" aria-pressed="${S.effort===e}">${e==='all'?'All':esc(eff(e)).replace('rung ','R')}</button>`).join('')}</div><button class="play" id="play">${S.playing?'Stop':'Play ladder'}</button></div></div>`;
  else if(b.cost==='estimated') html+=`<div class="ctrl"><span>Estimate assumes this token volume per task</span><div class="seg" id="profile-seg" role="group" aria-label="Token profile">${PROFILES.map(p=>`<button data-p="${p.id}" aria-pressed="${S.profile===p.id}">${p.label}: ${p.i>=1e6?p.i/1e6+'M':p.i/1000+'k'} in, ${p.o/1000}k out</button>`).join('')}</div></div>`;
  $('#controls').innerHTML=html;
  $('#budget').oninput=e=>{ stopPlay(); S.budgetT=e.target.value/1000; const v=budgetValue(all); $('#budget-out').textContent=money(v); renderChart(); renderPicks(); };
  $('#effort-seg')?.querySelectorAll('button').forEach(el=>el.onclick=()=>{ stopPlay(); S.effort=el.dataset.e; syncEffort(); });
  if($('#play')) $('#play').onclick=()=>togglePlay();
  $('#profile-seg')?.querySelectorAll('button').forEach(el=>el.onclick=()=>{ S.profile=el.dataset.p; S.budgetT=null; renderAtlas(); });
}
function syncEffort(){ $('#effort-seg')?.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',S.effort===el.dataset.e)); renderChart(); renderPicks(); }
function togglePlay(){ if(S.playing){ stopPlay(); return; }
  const lad=benchmarks[S.bench].ladder; let i=-1; const step=()=>{ i=(i+1)%lad.length; S.effort=lad[i]; syncEffort(); };
  step(); S.playing=setInterval(step,1300); $('#play').textContent='Stop'; }
function stopPlay(){ if(S.playing){ clearInterval(S.playing); S.playing=null; if($('#play')) $('#play').textContent='Play ladder'; } }
function renderLegend(){ const used=[...new Set(atlasPoints().map(p=>p.v))]; const b=benchmarks[S.bench];
  $('#legend').innerHTML=used.map(v=>`<button data-v="${v}" aria-pressed="${!S.off.has(v)}" title="Show or hide ${vendors[v][0]}">${glyph(v,b.cost==='estimated')}${vendors[v][0]}</button>`).join('')+`<span>${b.cost==='estimated'?'Hollow: cost is an estimate':b.cost==='chartRead'?'Filled: cost read from chart':'Filled: cost measured'}</span>${b.ref ? '<span>'+esc(b.ref.label)+'</span>' : ''}<span>White line: frontier</span>${atlasPoints().some(p=>p.restricted)?'<span>Gold dashes: not generally available</span>':''}`;
  $('#legend').querySelectorAll('button').forEach(el=>el.onclick=()=>{ const v=el.dataset.v; S.off.has(v)?S.off.delete(v):S.off.add(v); S.budgetT=null; renderLegend(); renderChart(); renderPicks(); renderControls(); }); }
function renderPicks(){ const host=$('#picks'); if(!host) return; const b=benchmarks[S.bench], pts=currentPts(), budget=budgetValue(atlasPoints()), under=bestUnder(pts,budget);
  if(!pts.length){ host.innerHTML='<p class="detail-quote">No rows match this filter.</p>'; return; }
  const buy=pts.filter(p=>!p.restricted); if(!buy.length){ host.innerHTML='<p class="detail-quote">No generally available rows match this filter.</p>'; return; }
  const top=[...buy].sort((a,c)=>c.score-a.score||a.cost-c.cost)[0], floor=b.elo?top.score-100:top.score*.9, cheap=buy.filter(p=>p.score>=floor).sort((a,c)=>a.cost-c.cost)[0], locked=pts.filter(p=>p.restricted);
  const row=(lab,p,sub)=>p?`<div class="pick"><span class="lab">${lab}</span><b>${labIcon(p.v, p.name)}${esc(shortName(p.name))}${p.effort!=='default'?' '+esc(eff(p.effort)):''}</b><span class="num">${p.estimated?'Est. ':b.cost==='chartRead'?'≈ ':''}${money(p.cost)} / ${esc(priceUnit())}</span><small>${p.score} ${esc(b.unit)}</small>${sub?`<small>${sub}</small>`:''}</div>`:`<div class="pick"><span class="lab">${lab}</span><small>Nothing fits this budget.</small></div>`;
  host.innerHTML=row('Best under your budget',under)+row('Highest score you can buy',top)+row(b.elo?'Cheapest within 100 Elo of the top':'Cheapest within 10% of the top',cheap,cheap&&top.cost>cheap.cost?`The top score costs ×${(top.cost/cheap.cost).toFixed(1)} as much.`:'')+(locked.length?`<p class="detail-quote excluded">Excluded here: ${[...new Set(locked.map(p=>esc(p.name)))].join(', ')}. ${esc(restricted[locked[0].model])}</p>`:'');

}
function ageDays(d){ return Math.round((new Date(asOf)-new Date(d))/864e5); }
function renderSide() {
  const b=benchmarks[S.bench], c=costChip[b.cost], sel=S.sel&&atlasPoints().find(p=>p.key===S.sel);
  $('#side').innerHTML=`
    ${sel?`<div class="card"><span class="lab">Selected</span><h3>${labIcon(sel.v, sel.name)}${esc(sel.name)}${sel.effort!=='default'?' · '+esc(eff(sel.effort)):''}</h3><div class="num">${sel.score} ${esc(b.unit)} · ${money(sel.cost)} per ${esc(priceUnit())}</div><p class="detail-quote">List price ${models[sel.model][2]!=null?`$${models[sel.model][2]} in / $${models[sel.model][3]} out per million tokens`:'not in our price set'}.${sel.restricted?' '+esc(restricted[sel.model]):frontier(atlasPoints()).some(p=>p.key===sel.key)?' On the frontier: no row is both cheaper and better.':dominator(sel)}</p>${releaseOf(sel.model)?`<p style="font-size:.82rem"><span class="lab">Release</span><br>${fmtDate(releaseOf(sel.model).d)}: ${ANCHOR(releaseOf(sel.model).u,releaseOf(sel.model).t)}</p>`:''}</div>`:''}
    <div class="card"><h3>${ANCHOR(benchHome(S.bench),b.name)}</h3>
      <div class="chips"><span class="chip ${c[0]}">${c[1]}</span><span class="chip">${reporters[b.rep]}</span><span class="chip">${esc(b.date)}</span>${ageDays(b.date)>90?'<span class="chip stale">Older than 90 days</span>':''}</div>
      <details><summary>Method, sources and coverage</summary><p style="font-size:.88rem">${linked(b.what)}</p>${b.costMethod?`<p class="detail-quote">${esc(b.costMethod)}</p>`:''}
      <ul class="notes">${b.notes.map(n=>`<li>${linked(n)}</li>`).join('')}</ul>
      <div class="refs"><span class="lab">The benchmark</span><div>${references[S.bench].map(r=>ANCHOR(r[1],r[0])).join(' · ')}</div><span class="lab" style="margin-top:.3rem">Numbers read from</span><div>${[[b.url,b.rep==='own'?'Study results':'Results'],...(b.urls||[])].map(u=>ANCHOR(u[0],u[1])).join(' · ')}</div></div>
      ${newerThan(S.bench)}</details>
    </div>`;
  renderPicks();
}
function newerThan(id){ const b=benchmarks[id], on=new Set(b.rows.map(r=>r[0])), labels=(b.noCost||[]).map(r=>r[0]);
  const missing=[...currentIds].filter(m=>!on.has(m)&&!labels.some(l=>l.includes(models[m][0].replace('Claude ','')))).map(m=>{ const r=releaseOf(m); return labIcon(models[m][1], models[m][0]) + (r?ANCHOR(r.u,models[m][0]):esc(models[m][0])); });
  return missing.length?`<p class="detail-quote"><b>Current models not on this benchmark yet:</b> ${missing.join(', ')}.</p>`:''; }
function dominator(sel){ const d=atlasPoints().filter(p=>p.cost<=sel.cost&&p.score>=sel.score&&p.key!==sel.key).sort((a,c)=>a.cost-c.cost)[0]; return d?` Beaten by ${esc(shortName(d.name))}${d.effort!=='default'?' '+esc(eff(d.effort)):''}: ${d.score} at ${money(d.cost)}.`:''; }
function pointTable(rows, name, per, scoreOnly = []) {
  return `<details class="card"><summary>Data table for ${esc(name)}</summary><div tabindex="0" class="tbl-scroll" style="margin-top:.5rem"><table><thead><tr><th>Model</th><th>Setting</th><th class="r">Score</th><th class="r">Cost per ${esc(per)}</th></tr></thead><tbody>${rows.map(p=>`<tr><td>${labIcon(p.v, p.name)}${esc(p.name)}</td><td>${esc(eff(p.effort))}</td><td class="r num">${p.score}</td><td class="r num">${money(p.cost)}</td></tr>`).join('')}${scoreOnly.map(r=>`<tr><td>${labIcon(r[2], r[0])}${esc(r[0])}</td><td></td><td class="r num">${r[1]}</td><td class="r">${r[1]===0 && per==='solved task'?'No solved tasks':'no cost'}</td></tr>`).join('')}</tbody></table></div></details>`;
}

function pointLegend(rows) {
  const labs = Object.keys(vendors).filter(lab => rows.some(row => row.v === lab));
  return '<div class="point-legend">' + labs.map(lab => '<span>' + glyph(lab) + esc(vendors[lab][0]) + '</span>').join('') + '</div>';
}

function renderBelow(){ const c=categories.find(x=>x.id===S.cat), b=benchmarks[S.bench], rows=atlasPoints().sort((a,z)=>z.score-a.score||a.cost-z.cost);
  const ev=c.evidence?evidence[c.evidence]:null;
  $('#below').innerHTML=(ev?`<details class="card" id="evidence-box"><summary>${esc(ev.title)}</summary><div style="display:grid;gap:.5rem;font-size:.88rem;margin-top:.5rem">${ev.body}</div></details>`:'')+
   pointTable(rows, b.short, priceUnit(), [...unplaced(S.bench), ...points(S.bench)
     .filter(p=>basis().pages && p.score===0).map(p=>[p.name+' · '+eff(p.effort), 0, p.v])]);
  const box=$('#evidence-box'); if(box) box.addEventListener('toggle',()=>{ if(box.open) checkInsights({evidence:c.evidence}); });
}
function renderAtlas() {
  const url = new URL(location.href);
  if (S.bench === 'tb41') url.searchParams.delete('board');
  else url.searchParams.set('board', S.bench);
  if (url.href !== location.href) history.replaceState(null, '', url);
  renderCats();
  const c=categories.find(x=>x.id===S.cat);
  $('#bench-seg').innerHTML=c.benches.map(id=>`<button data-b="${id}" aria-pressed="${S.bench===id}">${esc(benchmarks[id].short)}</button>`).join('');
  $('#bench-seg').querySelectorAll('button').forEach(el=>el.onclick=()=>{ stopPlay(); S.bench=el.dataset.b; resetBench(); renderAtlas(); });
  $('#board-title').textContent = benchmarks[S.bench].short;
  const b = benchmarks[S.bench];
  $('#basis').innerHTML = esc(basis().reason || basis().note) + ' · ' + ANCHOR(b.url, costChip[b.cost][1] + ' · ' + fmtDate(b.date))
    + ' · <a href="#mix">Fleet cost per accepted task</a>';
  renderLegend(); renderControls(); renderSide(); renderChart(); renderBelow(); renderInsights();
  checkInsights({b:S.bench});
}
function checkInsights(ev){
  for(const i of insights){ if(S.ins.has(i.id)) continue; const o=i.on;
    if(ev.evidence){ if(o.evidence===ev.evidence) unlock(i); continue; }
    if(o.evidence) continue;
    if(o.b!==ev.b) continue;
    if(o.m&&o.m!==ev.m) continue;
    if(o.e&&o.e!==ev.e) continue;
    if(!ev.m&&o.m) continue;
    unlock(i); }
}
function unlock(i){ S.ins.add(i.id); store.set('ins',[...S.ins]); updateHud(); renderInsights();
  const host=$('#toast-host'); host.innerHTML=`<div class="toast pop"><small>Insight ${S.ins.size} of ${insights.length}</small><b>${esc(i.t)}</b><p>${linked(i.x)}</p></div>`;
  clearTimeout(unlock._t); unlock._t=setTimeout(()=>{ host.innerHTML=''; },6500); }
function renderInsights(){ const host=$('#insights'); if(!host) return;
  $('#ins-count').textContent=`${S.ins.size} of ${insights.length} found. Click dots and open benchmarks to discover the rest.`;
  host.innerHTML=insights.map(i=>S.ins.has(i.id)?`<div class="ins"><b>${esc(i.t)}</b><p>${linked(i.x)}</p></div>`:`<div class="ins locked"><span class="lab">Locked</span><p>${linked(i.hint)}</p><button data-go="${i.id}">Go to this chart</button></div>`).join('');
  host.querySelectorAll('[data-go]').forEach(el=>el.onclick=()=>{ const i=insights.find(x=>x.id===el.dataset.go); stopPlay(); S.cat=i.cat; S.bench=i.b; resetBench(); renderAtlas(); $('#cats').scrollIntoView({behavior:'smooth',block:'start'}); }); }
function updateHud(){ $('#hud-ins').textContent=`${S.ins.size}/${insights.length}`; $('#hud-best').textContent=S.best==null?'none':S.best+'/1000'; }

/* ---------- Missions ---------- */
const G={ i:0, total:0, log:[], picked:null };
function rowOf(bid,m,e){ return points(bid).find(p=>p.model===m&&p.effort===e); }
function scoreMission(ms,p){ const opts=ms.opts.map(o=>rowOf(ms.bench,o[0],o[1])); const ok=opts.filter(o=>o.cost<=ms.budget);
  if(p.cost>ms.budget) return {pts:0,stars:0,over:true,opts,best:bestUnder(ok,ms.budget)};
  const top=Math.max(...ok.map(o=>o.score)), lo=Math.min(...opts.map(o=>o.score)), best=bestUnder(ok,ms.budget);
  let pts=top===lo?100:Math.round(100*(p.score-lo)/(top-lo));
  if(p.score===top&&p.key!==best.key) pts=80; pts=Math.max(pts,p.score===lo?10:pts);
  return {pts,stars:pts>=100?3:pts>=60?2:pts>=25?1:0,over:false,opts,best}; }
function renderMissions(){ const v=$('#view-missions');
  if(G.i>=missions.length) return renderEnd(v);
  const ms=missions[G.i], b=benchmarks[ms.bench];
  const prog=missions.map((_,k)=>`<i class="${k<G.i?'done':k===G.i?'now':''}"></i>`).join('');
  v.innerHTML=`<div class="progress" aria-label="Mission ${G.i+1} of ${missions.length}">${prog}</div>
    <div class="mission-grid"><div class="mission-card" id="mission-left">
      <span class="lab">Mission ${G.i+1} of ${missions.length} · ${G.total} points · ${benchLink(ms.bench)}</span>
      <h2>${esc(ms.t)}</h2><p>${linked(ms.brief)}</p>
      ${ms.check?'<span class="chip" style="justify-self:start">Evidence check</span>':`<span class="budget-chip">Budget ${money(ms.budget)} per ${esc(b.per)}</span>`}
      <div class="opts" id="opts"></div><div class="result" id="result"></div></div>
      <div class="stage" id="mission-stage"><div class="plot" id="mplot" style="min-height:22rem;display:grid;place-items:center"><p style="color:var(--te-stage-muted);text-align:center;max-width:30ch" id="mhold">${ms.check?'The chart appears after your answer.':'Choose a setting using its score and list price. The chart reveals what each trial cost.'}</p></div></div></div>`;
  const host=$('#opts');
  if(ms.check){ host.innerHTML=ms.choices.map((c,k)=>`<button class="opt" data-k="${k}" style="grid-template-columns:minmax(0,1fr)"><span>${esc(c[0])}</span></button>`).join('');
    host.querySelectorAll('.opt').forEach(el=>el.onclick=()=>answerCheck(ms,+el.dataset.k)); return; }
  host.innerHTML=ms.opts.map((o,k)=>{ const m=models[o[0]]; return `<button class="opt" data-k="${k}">${labIcon(m[1], m[0])}<span><b>${esc(m[0])}</b>${o[1]!=='default'?' · '+esc(eff(o[1])):''}<small>${rowOf(ms.bench,o[0],o[1]).score} ${esc(b.unit)} · ${m[2]!=null?`List $${m[2]} / $${m[3]} per million`:'List price not in our set'}</small></span><span class="val"></span></button>`; }).join('');
  host.querySelectorAll('.opt').forEach(el=>el.onclick=()=>answer(ms,+el.dataset.k));
}
function revealChart(ms,o={}){ $('#mplot').removeAttribute('style'); $('#mplot').innerHTML=''; const b=benchmarks[ms.bench], all=points(ms.bench);
  drawChart($('#mplot'),all,{ budget:ms.budget, ladder:!!b.ladder, effort:'all', elo:b.elo, yLabel:b.yLabel, xLabel:benchXLabel(b), ring:o.ring, ring2:o.ring2, labelFirst:o.labels||[], ref:b.ref, height:400, sig:'m'+G.i, aria:b.name });
  $('#mplot').insertAdjacentHTML('afterend', pointLegend(all) + pointTable(all, b.short, b.per)); }
function answer(ms,k){ const o=ms.opts[k], p=rowOf(ms.bench,o[0],o[1]), r=scoreMission(ms,p), b=benchmarks[ms.bench]; G.total+=r.pts; G.log.push(r.pts);
  $('#opts').querySelectorAll('.opt').forEach((el,i)=>{ el.disabled=true; const q=r.opts[i]; el.querySelector('.val').innerHTML=`${q.score}<br>${money(q.cost)}`;
    if(i===k) el.classList.add('picked'); if(q.cost>ms.budget) el.classList.add('bust'); if(r.best&&q.key===r.best.key) el.classList.add('best'); });
  $('#result').innerHTML=`<div class="result-head pop"><span class="result-pts">+${r.pts}</span><span class="stars" aria-label="${r.stars} of 3 stars">${'★'.repeat(r.stars)}${'☆'.repeat(3-r.stars)}</span><b>${r.over?'Over budget':r.pts>=100?'Best available pick':r.pts>=60?'Close to the best':'Better options existed'}</b></div><p style="font-size:.92rem">${linked(ms.lesson)}</p><p class="detail-quote">Measured on ${benchLink(ms.bench)} (${esc(reporters[b.rep].toLowerCase())}, ${esc(b.date)}, ${ANCHOR(b.url,'results')}). Green marks the best in-budget option, red marks options over budget.</p><button class="primary" id="next">${G.i+1<missions.length?'Next mission':'See results'}</button>`;
  revealChart(ms,{ring:r.best,ring2:r.best&&p.key===r.best.key?null:p,labels:[p,r.best].filter(Boolean)});
  $('#next').onclick=()=>{ G.i++; renderMissions(); window.scrollTo({top:$('.bar').offsetTop,behavior:'smooth'}); }; $('#next').focus({preventScroll:true}); }
function answerCheck(ms,k){ const b=benchmarks[ms.bench], ok=ms.choices[k][1], pts=ok?100:0; G.total+=pts; G.log.push(pts);
  $('#opts').querySelectorAll('.opt').forEach((el,i)=>{ el.disabled=true; if(i===k) el.classList.add('picked'); el.classList.add(ms.choices[i][1]?'best':'x'); });
  $('#result').innerHTML=`<div class="result-head pop"><span class="result-pts">+${pts}</span><span class="stars" aria-label="${ok?3:0} of 3 stars">${ok?'★★★':'☆☆☆'}</span><b>${ok?'Correct':'Not supported by the evidence'}</b></div><p style="font-size:.92rem">${linked(ms.lesson)}</p><p class="detail-quote">About ${benchLink(ms.bench)}: ${ANCHOR(b.url,'results')}.</p><button class="primary" id="next">${G.i+1<missions.length?'Next mission':'See results'}</button>`;
  const all=points(ms.bench); $('#mplot').removeAttribute('style'); $('#mplot').innerHTML=''; drawChart($('#mplot'),all,{ elo:b.elo, yLabel:b.yLabel, xLabel:benchXLabel(b), height:400, sig:'m'+G.i, labelAll:true, rug:unplaced(ms.bench), aria:b.name });
  $('#mplot').insertAdjacentHTML('afterend', pointLegend(all) + pointTable(all, b.short, b.per, unplaced(ms.bench)));
  $('#next').onclick=()=>{ G.i++; renderMissions(); window.scrollTo({top:$('.bar').offsetTop,behavior:'smooth'}); }; $('#next').focus({preventScroll:true}); }
function rankOf(t){ return t>=900?'Cost auditor':t>=720?'Frontier reader':t>=480?'Budget keeper':'List-price reader'; }
function renderEnd(v){ if(S.best==null||G.total>S.best){ S.best=G.total; store.set('best',G.total); updateHud(); }
  const blurb={ 'Cost auditor':'You checked what the numbers measure and picked by per-task cost.', 'Frontier reader':'You read the cost curves well. Your remaining losses are in effort settings or evidence checks.', 'Budget keeper':'You stayed mostly on budget. The Atlas shows which models you could have paid less for.', 'List-price reader':'List prices misled you often, as they do most buyers. Try the Atlas, then run again.' };
  const r=rankOf(G.total);
  v.innerHTML=`<div class="mission-card"><span class="lab">Run complete</span><div class="endstat">${G.total}<span style="font-size:.4em;color:var(--te-muted)"> / 1000</span></div><h2>${r}</h2><p>${blurb[r]}</p>
    <div tabindex="0" class="tbl-scroll"><table><thead><tr><th>Mission</th><th>Benchmark</th><th class="r">Points</th></tr></thead><tbody>${missions.map((ms,k)=>`<tr><td>${esc(ms.t)}</td><td>${benchLink(ms.bench)}</td><td class="r num">${G.log[k]}</td></tr>`).join('')}</tbody></table></div>
    <div class="ctrl-row"><button class="primary" id="again">Play again</button><button class="secondary" id="to-atlas">Open the Atlas</button></div></div>`;
  $('#again').onclick=()=>{ G.i=0; G.total=0; G.log=[]; renderMissions(); };
  $('#to-atlas').onclick=()=>setView('atlas');
}

/* ---------- Quality dial and effort ladders (dial.js, one slider from frugal to strong) ---------- */
const dialContext = { labIcon, boardBasis, resultPoints, esc, money, bigMoney, fmtDate, drawChart, pointTable, pointLegend };
function renderMix(){ window.CostFrontierDial.renderDial($('#view-mix'), dialContext); }
function renderLadders(){ window.CostFrontierDial.renderLadders($('#view-ladders'), dialContext); }

/* ---------- Releases ---------- */
const RL={ lab:'all', sel:null };
function jumpTo(id,m){ S.cat=categories.find(c=>c.benches.includes(id)).id; S.bench=id; resetBench(); const r=points(id).filter(p=>p.model===m).sort((a,c)=>c.score-a.score)[0]; S.sel=r?r.key:null; setView('atlas'); if(r) checkInsights({b:id,m:r.model,e:r.effort}); $('#cats').scrollIntoView({behavior:'smooth',block:'start'}); }
function renderReleases(){ const v=$('#view-releases');
  if(!$('#rel-list',v)){ v.innerHTML=`<div class="section-head"><h2>What the labs announced</h2><p>Each entry links to the lab’s announcement. The figures come from the lab. We have not measured them ourselves.</p></div>
    <div class="stage"><div class="seg" id="rel-seg" role="group" aria-label="Lab">${[['all','All labs'],...Object.entries(vendors).map(([k,x])=>[k,x[0]])].map(([k,n])=>`<button data-l="${k}" aria-pressed="${RL.lab===k}">${n}</button>`).join('')}</div><div class="plot" id="rel-tl"></div></div>
    <div class="rel-list" id="rel-list"></div>`;
    v.querySelectorAll('#rel-seg button').forEach(el=>el.onclick=()=>{ RL.lab=el.dataset.l; RL.sel=null; v.querySelectorAll('#rel-seg button').forEach(x=>x.setAttribute('aria-pressed',x===el)); drawTimeline(); drawReleaseList(); }); }
  drawTimeline(); drawReleaseList(); }
function drawTimeline(){ const host=$('#rel-tl'), W=Math.max(280,host.clientWidth||800), narrow=W<560, lanes=Object.keys(vendors).filter(k=>RL.lab==='all'||RL.lab===k), laneH=narrow?54:64, m={l:narrow?8:88,r:14,t:narrow?20:14,b:28}, H=m.t+m.b+laneH*lanes.length;
  const newest=releases.reduce((d,r)=>r.d>d?r.d:d,asOf), lo=+new Date('2026-07-20'), hi=+new Date(newest)+9*864e5, x=d=>m.l+(+new Date(d)-lo)/(hi-lo)*(W-m.l-m.r), months=['2026-08-01','2026-09-01','2026-10-01','2026-11-01'];
  let t=`<g class="grid">${months.map(d=>`<line x1="${x(d)}" x2="${x(d)}" y1="${m.t}" y2="${H-m.b}"/>`).join('')}</g><g class="axis">${months.map(d=>`<text x="${x(d)}" y="${H-m.b+17}" text-anchor="middle">${new Date(d).toLocaleDateString('en-GB',{month:'short',timeZone:'UTC'})}</text>`).join('')}</g><line class="rel-today" x1="${x(newest)}" x2="${x(newest)}" y1="${m.t}" y2="${H-m.b}"/>`;
  lanes.forEach((k,li)=>{ const cy=m.t+laneH*li+laneH/2, rows=releases.map((r,i)=>({r,i})).filter(o=>o.r.l===k).sort((a,c)=>a.r.d<c.r.d?-1:1);
    t+=`<text class="lane-label" x="${narrow?m.l:m.l-12}" y="${narrow?cy-laneH/2+13:cy+4}" text-anchor="${narrow?'start':'end'}">${vendors[k][0]}</text>`;
    let last=-99,flip=1; rows.forEach(o=>{ const px=x(o.r.d); let off=0; if(px-last<15){ off=11*flip; flip=-flip; } else flip=1; last=px; const py=cy+off+(narrow?6:0);
      t+=`<g class="rel-dot${RL.sel===o.i?' sel':''}" data-i="${o.i}" tabindex="0" role="button" aria-label="${esc(o.r.t)}, ${fmtDate(o.r.d)}" transform="translate(${px.toFixed(1)},${py})"><title>${esc(o.r.t)} (${fmtDate(o.r.d)})</title><circle class="hit" r="11"/><path d="${shape(k,narrow?5:6)}" fill="${vendors[k][1]}" stroke="var(--te-stage)" stroke-width="1.5"/></g>`; });
    const latest=rows[rows.length-1]; if(latest&&!narrow){ const lx=x(latest.r.d); t+=`<text class="pt-label" x="${lx-10}" y="${cy-13}" text-anchor="end">${esc(models[latest.r.ms[0]][0])}</text>`; } });
  host.innerHTML=`<svg viewBox="0 0 ${W} ${H}" height="${H}" role="group" aria-label="Release timeline by lab">${t}</svg>`;
  host.querySelectorAll('.rel-dot').forEach(el=>{ const go=()=>{ RL.sel=+el.dataset.i; drawTimeline(); drawReleaseList(); document.getElementById('rel-'+RL.sel)?.scrollIntoView({behavior:'smooth',block:'nearest'}); }; el.addEventListener('click',go); el.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); go(); } }); }); }
function drawReleaseList(){ const host=$('#rel-list'), rows=releases.map((r,i)=>({r,i})).filter(o=>RL.lab==='all'||o.r.l===RL.lab);
  host.innerHTML=rows.map(({r,i})=>{ const bench=Object.keys(benchmarks).filter(id=>benchmarks[id].rows.some(x=>r.ms.includes(x[0]))), first=bench.find(id=>benchmarks[id].rows.some(row=>row[0]===r.ms[0])), m=models[r.ms[0]], sample=first && benchmarks[first].rows.find(row=>row[0]===r.ms[0]);
    return `<article class="rel${RL.sel===i?' sel':''}" id="rel-${i}"><div class="rel-date">${r.approx?'about ':''}<time datetime="${r.d}">${fmtDate(r.d)}</time></div><div class="rel-body"><div class="rel-title">${labIcon(r.l, r.t)}${ANCHOR(r.u,r.t)}</div>${r.c?`<p>${linked(r.c)}</p>`:''}<div class="rel-jump">${sample && m[2]!=null?`<span>${labIcon(m[1], m[0])}${esc(m[0])} · ${sample[2]} ${esc(benchmarks[first].unit)} on ${esc(benchmarks[first].short)} · $${m[2]} in / $${m[3]} out per million tokens</span>`:''}${bench.length?bench.map(id=>`<button data-b="${id}" data-m="${r.ms.find(m=>benchmarks[id].rows.some(x=>x[0]===m))}">${esc(benchmarks[id].short)}</button>`).join(''):'<span>Not on a chart yet</span>'}</div></div></article>`; }).join('');
  host.querySelectorAll('.rel-jump button').forEach(el=>el.onclick=()=>jumpTo(el.dataset.b,el.dataset.m)); }

/* ---------- Sources ---------- */
function renderSources(){ const rows=categories.flatMap(c=>c.benches.map(id=>({c,id,b:benchmarks[id]})));
  $('#view-sources').innerHTML=`<div class="section-head"><h2>Where the numbers come from</h2><p>Atlas boards were read on ${fmtDate(asOf)}, Terminal-Bench 4.1 on 17 and 20 Nov 2026, and the Quality dial evidence through 27 Nov 2026. Live boards change, so every row keeps its date.</p></div>
  <div class="card"><div tabindex="0" class="tbl-scroll"><table><thead><tr><th>Category</th><th>Benchmark</th><th>References</th><th>Reported by</th><th>Cost</th><th>Date</th><th class="r">Rows</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.c.name)}</td><td>${ANCHOR(benchHome(r.id),r.b.name)}</td><td>${references[r.id].slice(1).map(x=>ANCHOR(x[1],x[0])).concat(ANCHOR(r.b.url,'Results')).join(' · ')}</td><td>${reporters[r.b.rep]}</td><td><span class="chip ${r.b.cost}">${costChip[r.b.cost][1]}</span></td><td class="num">${r.b.date}</td><td class="r num">${r.b.rows.length+(r.b.noCost||[]).length}</td></tr>`).join('')}</tbody></table></div></div>
  <div class="layout" style="grid-template-columns:repeat(auto-fit,minmax(min(22rem,100%),1fr))">
    <div class="card"><h3>Models and evidence</h3><ul class="notes"><li>The Atlas shows benchmark results where measurements are available. Earlier models supply evidence on boards where their successors have no results or score lower.</li><li>The Quality dial uses GPT-6.2 Sol for Codex defaults and GPT-6.2 Astra for explicit escalation. GPT-6.3 Astra is a recorded candidate.</li><li>Measured fleet costs come from the dated cohort. Current-model estimates use those cohorts and current tariffs.</li></ul></div>
    <div class="card"><h3>Three kinds of cost</h3><ul class="notes"><li><b>Cost measured:</b> the benchmark owner or study publishes the spend per task, page or outcome.</li><li><b>Cost read from chart:</b> a vendor plots the spend without printing values. We read it off the figure, accurate to about ±5%.</li><li><b>Cost estimated from list price:</b> nobody publishes spend, so we apply each model's list price to one token volume. The default is 100k input and 10k output, as on the Token Economy benchmark page. It ignores how many tokens each model really uses, and measured rows show that gap can reach seven times. Those dots are hollow.</li></ul></div>
    <div class="card"><h3>How to read a score</h3><ul class="notes"><li>A frontier row has no other row that is both cheaper and at least as good. It is the shortlist, not a verdict.</li><li>Scores compare only within one benchmark version. "Last 10%" on a category card is the one figure meant to compare across categories: the cost of the top score divided by the cheapest row within 10% of it.</li><li>External benchmarks suggest candidates for your own test. The correctness floors in Token Economy's model recommendation are separate and stay in force.</li><li>Rows older than 90 days at the read date are flagged.</li></ul></div>
    <div class="card"><h3>Known conflicts and gaps</h3><ul class="notes"><li><b>Gemini 4 Carbon price:</b> Artificial Analysis states $4 / $20 and Arena shows $2 / $10. Google now claims general API availability from 10 Nov and publishes a price, but our catalogue keeps Carbon restricted and unpriced until a separate access decision, so this explorer shows no list-price estimate for it.</li><li><b>Dated price changes:</b> Gemini 4 Argon moves from $2 / $10 to $4 / $20 on 1 Dec 2026, and Gemini 3.8 Flash from $0.75 / $3.75 to $1.50 / $7.50 on 1 Jan 2027. We show today's prices.</li><li><b>Gemini 4 Carbon access:</b> Google first limited it to a subset of cyber defenders and trusted partners. Our fleet still treats it as restricted, so it stays out of every pick. <a href="https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-carbon/" target="_blank" rel="noopener">Google, 28 Oct</a></li><li><b>Release dates:</b> Kimi K3.1 Pro and MiMo-V2.6 posts show no date, so we use press dates. The Qwen post did not load in our browser check, so its title and date come from search results.</li><li><b>OSWorld version:</b> Haiku 5.5's 72.4% claim uses an OSWorld 2.1 offline subset, so it is omitted from the OSWorld 2.0 score strip.</li><li><b>HLE-Diamond lead:</b> the v5 article names Opus 5.5, while the later Carbon article names Carbon.</li><li><b>Price coverage:</b> GPT-6.1 Terra now has a verified OpenAI API price. Gemini 4 Carbon has no tariff in our catalogue. Grok 4.7, Qwen3.8 Max and DeepSeek V4.1 Flash use separately attributed third-party price claims for this explorer.</li><li><b>Missing rows:</b> no Claude 5.5, GPT-6.1 or Gemini 4 rows on DeepSWE. The official OSWorld 2.0 board has no current model yet. No per-task cost for security or language. Artificial Analysis charts GDPval cost as stacked parts without totals, so knowledge work stays an estimate. No independent classification benchmark, and no version-level German translation test.</li><li><b>Quality dial sources:</b> the dial reads Terminal-Bench 4.1, ARC-AGI-2 (17 Nov snapshot), the Intelligence Index, AA-3D, WebDev Arena, Arena 3D, Design Arena, OpenAI's credit rate card, vendor statements on plan limits, and our anonymised fleet cohort. Each number on that tab links its own row with its evidence class and date.</li><li><b>Lab claims:</b> figures on the Releases tab are the labs' own. Each lab picks its benchmarks and setups, so read them as claims until an independent row exists.</li><li><b>Secondary sources:</b> the feedback-labelling study comes from a secondary report.</li></ul></div>
  </div>`; }

/* ---------- Boot ---------- */
function setView(vw){ stopPlay(); S.view=vw;
  document.querySelectorAll('.tab').forEach(t=>{
    t.tabIndex = t.dataset.view===vw ? 0 : -1;
    t.setAttribute('aria-selected',t.dataset.view===vw);
  });
  document.querySelectorAll('.view').forEach(s=>s.hidden=s.id!=='view-'+vw);
  if(vw==='atlas') renderAtlas(); if(vw==='missions') renderMissions(); if(vw==='mix') renderMix(); if(vw==='ladders') renderLadders(); if(vw==='releases') renderReleases(); if(vw==='sources') renderSources();
  try{
    const url=new URL(location.href);
    url.hash=vw;
    if(vw==='atlas' && S.bench!=='tb41') url.searchParams.set('board',S.bench);
    else url.searchParams.delete('board');
    history.replaceState(null,'',url);
  }catch{} }
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>setView(t.dataset.view));
$('.tabs').onkeydown = event => {
  const tabs = [...document.querySelectorAll('.tab')], i = tabs.indexOf(event.target);
  const index = { ArrowRight: (i+1)%tabs.length, ArrowLeft: (i+tabs.length-1)%tabs.length, Home: 0, End: tabs.length-1 }[event.key];
  if (index == null || i < 0) return;
  event.preventDefault();
  setView(tabs[index].dataset.view);
  tabs[index].focus();
};
renderAtlasShell(); updateHud();
let resizeT; window.addEventListener('resize',()=>{ clearTimeout(resizeT); resizeT=setTimeout(()=>{ if(S.view==='atlas') renderChart(); if(S.view==='mix'||S.view==='ladders') window.CostFrontierDial.resize(); if(S.view==='releases') drawTimeline(); },150); });
window.addEventListener('hashchange',()=>{ const h=location.hash.slice(1); if(['atlas','missions','mix','ladders','releases','sources'].includes(h)&&h!==S.view) setView(h); });
const requestedBoard=new URLSearchParams(location.search).get('board');
const requestedCategory=categories.find(c=>c.benches.includes(requestedBoard));
if(requestedCategory){ S.cat=requestedCategory.id; S.bench=requestedBoard; resetBench(); }
const startHash=location.hash.slice(1);
setView(['atlas','missions','mix','ladders','releases','sources'].includes(startHash)?startHash:'atlas');

  } catch (error) {
    console.error('Cost Frontier could not load', error);
    document.querySelector('#view-atlas').innerHTML = '<p class="card">The Cost Frontier data could not be loaded. Please try again.</p>';
  }
})();
