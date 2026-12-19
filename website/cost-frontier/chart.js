'use strict';
window.createFrontierChart = function ({ benchmarks, models, restricted, vendors }) {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const money = v => v == null ? 'n/a' : v >= 100 ? '$' + Math.round(v).toLocaleString('en-US') : v >= 1 ? '$' + v.toFixed(2) : v >= .1 ? '$' + v.toFixed(2) : v >= .01 ? '$' + v.toFixed(3) : '$' + v.toFixed(4);
  const eff = e => e === 'xhigh' ? 'xHigh' : e;
  function shape(v, r=6.5) {
    if (v === 'anthropic') return `M${-r},0a${r},${r} 0 1,0 ${2*r},0a${r},${r} 0 1,0 ${-2*r},0Z`;
    if (v === 'openai') { const s=r*.9; return `M${-s},${-s}H${s}V${s}H${-s}Z`; }
    if (v === 'google') { const s=r*1.28; return `M0,${-s}L${s},0L0,${s}L${-s},0Z`; }
    const s=r*1.2; return `M0,${-s}L${s},${s*.75}L${-s},${s*.75}Z`;
  }
  const glyph = (v, hollow) => `<svg viewBox="-9 -9 18 18" aria-hidden="true"><path d="${shape(v)}" fill="${hollow?'none':vendors[v][1]}" stroke="${vendors[v][1]}" stroke-width="${hollow?2:0}"/></svg>`;

  function benchmarkPoints(bid, profile) {
    const b = benchmarks[bid];
    return b.rows.map((r, i) => {
      const m = models[r[0]]; let cost = r[3];
      if (b.cost === 'estimated') cost = m[2] == null ? null : (m[2]*profile.i + m[3]*profile.o) / 1e6;
      return { key:r[0]+'|'+r[1], model:r[0], name:m[0], v:m[1], source:b.evidence[i].sourceUrl, effort:r[1], score:r[2], cost, estimated:b.cost==='estimated', bench:bid, restricted:!!restricted[r[0]] };
    }).filter(x => x.cost != null);
  }
  function frontier(pts) {
    const sorted = pts.filter(p => !p.restricted).sort((a,b) => a.cost - b.cost || b.score - a.score), out = [];
    let best = -Infinity;
    for (const p of sorted) if (p.score > best) { out.push(p); best = p.score; }
    return out;
  }
  function compare(available, elo) {
    const pts = available.filter(p => !p.restricted); if (pts.length < 2) return null;
    const top = Math.max(...pts.map(p => p.score));
    const best = pts.filter(p => p.score === top).sort((a,b) => a.cost-b.cost)[0];
    const floor = elo ? top-100 : top*.9;
    const cheap = pts.filter(p => p.score >= floor).sort((a,b) => a.cost-b.cost)[0];
    return { ratio:best.cost/cheap.cost, best, cheap };
  }
  function niceTicks(lo, hi, n=5) {
    const raw=(hi-lo)/n, mag=10**Math.floor(Math.log10(raw)), step=[1,2,5,10].map(s=>s*mag).find(s=>s>=raw);
    const out=[]; for(let v=Math.ceil(lo/step)*step; v<=hi+1e-9; v+=step) out.push(+v.toFixed(6)); return out;
  }
  function logTicks(lo, hi, wide) {
    const out=[]; for(let e=Math.floor(Math.log10(lo)); e<=Math.ceil(Math.log10(hi)); e++) for(const m of (wide?[1,2,5]:[1])) { const v=m*10**e; if(v>=lo*.999&&v<=hi*1.001) out.push(v); }
    if (out.length<3) for(let e=Math.floor(Math.log10(lo)); e<=Math.ceil(Math.log10(hi)); e++) for(const m of [1,2,3,5,7]) { const v=m*10**e; if(v>=lo*.999&&v<=hi*1.001&&!out.includes(v)) out.push(v); }
    return out.sort((a,b)=>a-b);
  }
  const tickMoney = v => v>=1 ? '$'+(+v.toFixed(2)) : v>=.01 ? (+(v*100).toFixed(1))+'¢' : (+(v*100).toFixed(2))+'¢';

  // Test the rectangle and the segment on the x/y axes and on the segment normal.
  function crosses(box, [x1, y1, x2, y2]) {
    const { left, right, top, bottom } = box;
    if (Math.max(x1, x2) < left || Math.min(x1, x2) > right ||
        Math.max(y1, y2) < top || Math.min(y1, y2) > bottom) return false;
    const side = (x, y) => (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1);
    const sides = [side(left, top), side(right, top), side(left, bottom), side(right, bottom)];
    return Math.min(...sides) <= 0 && Math.max(...sides) >= 0;
  }

  const shortName=n=>n.replace('Claude ','').replace('Gemini ','Gem ').replace('DeepSeek ','DS ');
  const pointName = p => p.name + (p.effort === 'default' ? '' : ' ' + eff(p.effort));
  const compactPointName = p => shortName(p.name).replace(/^GPT-/, '');

  function placeFrontierLabels(layer, required, optional, limit, points, segments, rings, x, y, m, W, H) {
    const left = m.l, right = W - m.r, bottom = H - m.b;
    const clearance = p => rings.some(r => r?.key === p.key) ? 15 : 11;
    const markers = points.map(p => {
      const radius = clearance(p);
      return { left: x(p.cost) - radius, right: x(p.cost) + radius,
        top: y(p.score) - radius, bottom: y(p.score) + radius };
    });
    const labels = [];
    const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
    function appendLabel(p, name) {
      const label = document.createElementNS(layer.namespaceURI, 'text');
      label.setAttribute('class', 'pt-label');
      label.textContent = name;
      if (name !== pointName(p)) label.setAttribute('aria-label', pointName(p));
      layer.append(label);
      return label;
    }
    function drawLeader([x1, y1, x2, y2]) {
      layer.insertAdjacentHTML('afterbegin', `<line class="label-leader" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
    }
    function place(p, name) {
      const label = appendLabel(p, name);
      const ink = label.getBBox();
      const w = ink.width, h = ink.height, px = x(p.cost), py = y(p.score);
      // Three pixels around the measured text clear its halo and the frontier stroke.
      const centeredX = clamp(px - w / 2, left + 3, right - w - 3);
      for (let gap = 19; gap <= 145; gap += 5) {
        const positions = [[px + gap, py - h / 2], [px - gap - w, py - h / 2],
          [centeredX, py - gap - h], [centeredX, py + gap]];
        if (gap > 19) {
          for (const by of [py - gap - h, py + gap]) {
            positions.push([clamp(px - w - gap / 2, left + 3, right - w - 3), by],
              [clamp(px + gap / 2, left + 3, right - w - 3), by]);
          }
        }
        for (const [bx, by] of positions) {
          const box = { left: bx - 3, right: bx + w + 3, top: by - 3, bottom: by + h + 3 };
          if (box.left < left || box.right > right || box.top < m.t || box.bottom > bottom) continue;
          if ([...markers, ...labels].some(b => box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top)
              || segments.some(segment => crosses(box, segment))) continue;
          if (gap > 19) {
            const ex = clamp(px, bx, bx + w), ey = clamp(py, by, by + h);
            const length = Math.hypot(ex - px, ey - py);
            const radius = clearance(p);
            const leader = [px + radius * (ex - px) / length, py + radius * (ey - py) / length,
              ex - 3 * (ex - px) / length, ey - 3 * (ey - py) / length];
            if (markers.some((b, i) => points[i].key !== p.key && crosses(b, leader)) ||
                labels.some(b => crosses(b, leader))) continue;
            drawLeader(leader);
            segments.push(leader);
          }
          label.setAttribute('x', bx - ink.x);
          label.setAttribute('y', by - ink.y);
          labels.push(box);
          return true;
        }
      }
      label.remove();
      return false;
    }

    // Reserve room for required labels before considering optional frontier labels.
    const allRequiredFit = required.every(p =>
      [...new Set([pointName(p), p.name, compactPointName(p)])].some(name => place(p, name)));
    if (!allRequiredFit) {
      // The clear band above the data is the last resort for required labels.
      // Give each label a separate slot and reclaim any space used by the greedy placement.
      layer.replaceChildren();
      const slotWidth = (right - left) / required.length;
      const sorted = [...required].sort((a, b) => a.cost - b.cost);
      for (const [i, p] of sorted.entries()) {
        const label = appendLabel(p, compactPointName(p));
        const width = slotWidth - 6;
        if (label.getBBox().width > width) {
          label.setAttribute('textLength', width);
          label.setAttribute('lengthAdjust', 'spacingAndGlyphs');
        }
        const ink = label.getBBox(), px = x(p.cost), py = y(p.score);
        const bx = clamp(px - ink.width / 2, left + i * slotWidth + 3, left + (i + 1) * slotWidth - ink.width - 3);
        const by = m.t + 3;
        label.setAttribute('x', bx - ink.x);
        label.setAttribute('y', by - ink.y);
        const ex = clamp(px, bx, bx + ink.width), ey = by + ink.height + 3;
        const length = Math.hypot(ex - px, ey - py), radius = clearance(p);
        if (length > radius) {
          drawLeader([px + radius * (ex - px) / length, py + radius * (ey - py) / length, ex, ey]);
        }
      }
      return;
    }
    for (const p of optional) {
      if (labels.length >= limit) break;
      place(p, pointName(p));
    }
  }

  /* ---------- The chart. Dots keep their DOM node across renders so they fly between positions. ---------- */
  function drawChart(host, pts, o={}) {
    const W = Math.max(280, host.clientWidth || 700), narrow = W < 560;
    const H = o.height || (narrow ? 360 : 470);
    const rugW = o.rug && o.rug.length ? (narrow ? 26 : 150) : 0;
    const m = { l:narrow?38:48, r:12+rugW, t:16, b:44 };
    const all = o.domain || pts;
    const costs = all.map(p=>p.cost), scores = all.map(p=>p.score).concat(o.ref?[o.ref.y]:[]).concat((o.rug||[]).map(r=>r[1]));
    let xLo=Math.min(...costs)/1.5, xHi=Math.max(...costs)*1.5;
    if (xHi/xLo<4) { const g=Math.sqrt(xHi*xLo); xLo=g/2.2; xHi=g*2.2; }
    const sLo=Math.min(...scores), sHi=Math.max(...scores), pad=Math.max((sHi-sLo)*.1, o.elo?20:2);
    const yLo=Math.max(0, sLo-pad), yHi=o.elo?sHi+pad:(sHi+pad>100?Math.max(100,sHi)+1:sHi+pad);
    const x=v=>m.l+(Math.log10(v)-Math.log10(xLo))/(Math.log10(xHi)-Math.log10(xLo))*(W-m.l-m.r);
    // Leave room above the data for full-name labels on narrow homepage plots.
    const labelHeadroom = narrow ? 58 : 30;
    const y=v=>H-m.b-(v-yLo)/(yHi-yLo)*(H-m.t-m.b-labelHeadroom);
    let svg=host.querySelector('svg.main');
    if(!svg){ svg=document.createElementNS('http://www.w3.org/2000/svg','svg'); svg.setAttribute('class','main'); host.appendChild(svg);
      svg.innerHTML='<g class="axis-layer"></g><g class="lines-layer"></g><g class="pts-layer"></g><g class="top-layer"></g>'; svg._nodes=new Map(); }
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`); svg.setAttribute('height',H);
    svg.setAttribute('role',o.interactive?'group':'img'); svg.setAttribute('aria-label',o.aria||'Cost against benchmark score');
    const axis=svg.querySelector('.axis-layer'), lines=svg.querySelector('.lines-layer'), layer=svg.querySelector('.pts-layer'), top=svg.querySelector('.top-layer');
    // Keep logarithmic tick labels legible at phone widths, even on a narrow cost range.
    const xt = [];
    for (const tick of logTicks(xLo, xHi, !narrow || xHi/xLo < 100)) {
      if (!xt.length || x(tick) - x(xt.at(-1)) >= 36) xt.push(tick);
    }
    const yt=niceTicks(yLo,yHi,narrow?4:6);
    axis.innerHTML=`<g class="grid">${yt.map(v=>`<line x1="${m.l}" x2="${W-m.r}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}</g>
      <g class="axis">${yt.map(v=>`<text x="${m.l-7}" y="${y(v)+4}" text-anchor="end">${+v.toFixed(2)}</text>`).join('')}
      ${xt.map(v=>`<text x="${x(v)}" y="${H-m.b+17}" text-anchor="middle">${tickMoney(v)}</text>`).join('')}</g>
      <text class="axis-title" x="${m.l}" y="${H-7}">${esc(o.xLabel||'Cost per task')}, log scale</text>
      <text class="axis-title" x="${m.l}" y="11">${esc(o.yLabel||'Score')}</text>`;

    // Lines: effort ladders, then the frontier.
    const visible=pts.filter(p=>!(o.off&&o.off.has(p.v)));
    const showLadders=o.ladder&&o.effort==='all';
    const segments = yt.map(v => [m.l, y(v), W-m.r, y(v)]);
    function lineSegments(rows) {
      for (let i=1; i<rows.length; i++) {
        const a=rows[i-1], b=rows[i];
        segments.push([x(a.cost), y(a.score), x(b.cost), y(b.score)]);
      }
    }
    const ladderSvg=showLadders?[...new Set(visible.map(p=>p.model))].map(id=>{
      const r=visible.filter(p=>p.model===id).sort((a,b)=>a.cost-b.cost); if(r.length<2) return '';
      lineSegments(r);
      return `<path class="ladder" stroke="${vendors[r[0].v][1]}" d="M${r.map(p=>x(p.cost).toFixed(1)+','+y(p.score).toFixed(1)).join('L')}"/>`; }).join(''):'';
    const fr=frontier(visible);
    lineSegments(fr);
    const frD=fr.length>1?`M${fr.map(p=>x(p.cost).toFixed(1)+','+y(p.score).toFixed(1)).join('L')}`:'';
    const frSig=ladderSvg+frD;
    if(lines.dataset.sig!==frSig){ lines.dataset.sig=frSig;
      lines.innerHTML=ladderSvg+(frD?`<path class="frontier" pathLength="1" d="${frD}"/>`:''); }

    // Dots with node reuse.
    const nodes=svg._nodes, used=new Set(); const next=new Map();
    for(const p of pts){
      let n=nodes.get(p.key);
      if(!n||used.has(n)) n=[...nodes.entries()].find(([k,v])=>k.split('|')[0]===p.model&&!used.has(v)&&!pts.some(q=>q.key===k))?.[1];
      let fresh=false;
      if(!n){ n=document.createElementNS('http://www.w3.org/2000/svg','g'); n.innerHTML='<circle class="hit" r="14"/><path class="mark"/>'; layer.appendChild(n); fresh=true; n.style.transform=`translate(${x(p.cost)}px,${H-m.b}px)`; n.style.opacity='0'; n.setAttribute('tabindex',o.interactive?'0':'-1');
        n.setAttribute('role', o.pointRole || (o.onPick ? 'button' : 'img'));
        if(o.onHover){ n.addEventListener('pointerenter',e=>o.onHover(n._p,n,e)); n.addEventListener('pointerleave',()=>o.onHover(null)); n.addEventListener('focus',e=>o.onHover(n._p,n,e)); n.addEventListener('blur',()=>o.onHover(null)); }
        if(o.onPick){ n.addEventListener('click',()=>o.onPick(n._p)); n.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); o.onPick(n._p); } }); } }
      used.add(n); n._p=p; next.set(p.key,n);
      n.querySelector('.mark').setAttribute('d',shape(p.v, narrow?5.8:6.5)); n.querySelector('.mark').setAttribute('fill',vendors[p.v][1]); n.querySelector('.mark').style.stroke=p.restricted?'var(--gold)':p.estimated?vendors[p.v][1]:'';
      const overB=o.budget!=null&&p.cost>o.budget, offV=o.off&&o.off.has(p.v);
      let cls='pt'+(p.estimated?' hollow':'')+(p.restricted?' restricted':'')+(overB?' over':'')+(o.sel===p.key?' sel':'');
      if(o.effort&&o.effort!=='all'&&p.effort!==o.effort&&p.effort!=='default') cls+=' hide';
      if(offV) cls+=' hide';
      n.setAttribute('class',cls);
      n.setAttribute('tabindex', o.interactive && !cls.includes(' hide') ? '0' : '-1');
      const description = `${p.name} ${eff(p.effort)}: ${p.score} at ${money(p.cost)}${p.restricted?', not generally available':''}`;
      n.setAttribute('aria-label',description);
      if (!o.onHover) {
        const title = n.querySelector('title') || n.appendChild(document.createElementNS(svg.namespaceURI, 'title'));
        title.textContent = description;
      }
      n.style.transform=`translate(${x(p.cost).toFixed(1)}px,${y(p.score).toFixed(1)}px)`;
      if(fresh){ requestAnimationFrame(()=>{ n.style.opacity=''; }); }
    }
    for(const [k,n] of nodes) if(![...next.values()].includes(n)){ n.remove(); }
    svg._nodes=next;

    // Top layer: reference, budget, rug, ring, labels.
    let t='';
    if(o.ref) { segments.push([m.l,y(o.ref.y),W-m.r,y(o.ref.y)]); t+=`<line class="ref-line" x1="${m.l}" x2="${W-m.r}" y1="${y(o.ref.y)}" y2="${y(o.ref.y)}"/>`; }
    if(o.budget!=null){ const bx=Math.min(x(o.budget),W-m.r), plotTop=m.t+labelHeadroom; t=`<rect class="budget-shade" x="${bx}" y="${plotTop}" width="${Math.max(0,W-m.r-bx)}" height="${H-plotTop-m.b}"/><line class="budget-line" x1="${bx}" x2="${bx}" y1="${plotTop}" y2="${H-m.b}"/>`+t; segments.push([bx,plotTop,bx,H-m.b]); }
    if(rugW){ const rx=W-rugW+4;
      t+=`<text class="rug-title" x="${rx}" y="11">${narrow?'':'Score only, no cost'}</text>`;
      const placed=[]; [...o.rug].sort((a,b)=>b[1]-a[1]).forEach(r=>{ const ry=y(r[1]); let ly=ry+4; while(placed.some(v=>Math.abs(v-ly)<13)) ly+=13; placed.push(ly);
        t+=`<line class="rug" x1="${rx}" x2="${rx+10}" y1="${ry}" y2="${ry}"><title>${esc(r[0])}: ${r[1]}</title></line>`; if(!narrow) t+=`<text class="axis-title" style="font-size:10.5px" x="${rx+15}" y="${ly}">${esc(r[0].length>21?r[0].slice(0,20)+'…':r[0])} ${r[1]}</text>`; }); }
    if(o.ring) t+=`<circle class="ring" cx="${x(o.ring.cost)}" cy="${y(o.ring.score)}" r="12"/>`;
    if(o.ring2) t+=`<circle class="ring" style="stroke:var(--stage-hi)" cx="${x(o.ring2.cost)}" cy="${y(o.ring2.score)}" r="12"/>`;
    // Required labels first, then frontier, then explicit extras.
    const candidates=[];
    const seen=new Set(); const push=p=>{ if(p&&!seen.has(p.key)&&!(o.off&&o.off.has(p.v))&&!(o.effort&&o.effort!=='all'&&p.effort!==o.effort&&p.effort!=='default')){ seen.add(p.key); candidates.push(p); } };
    (o.labelFirst||[]).forEach(push);
    const required = candidates.splice(0);
    [...fr].reverse().forEach(push); if(o.labelAll) pts.forEach(push);
    const maxLabels=o.maxLabels ?? 4;
    top.innerHTML=t+'<g></g>';
    placeFrontierLabels(top.lastElementChild, required, candidates, maxLabels, visible, segments, [o.ring, o.ring2], x, y, m, W, H);
    svg._scale={x,y,xLo,xHi,m,W,H};
    return svg._scale;
  }
  return { esc, money, eff, shape, glyph, benchmarkPoints, compare, frontier, drawChart, shortName };
};
