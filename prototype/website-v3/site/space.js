/* Interactive 3D space on a plain canvas, without a library. Every dot is one setting: a model with a reasoning effort.
   SPACE.metric(id) describes one axis, SPACE.records(axes) finds the settings, new SPACE.View(host, options) draws them. */
(() => {
  'use strict';
  const C = window.CORE,
    { T } = C;
  const LAB = { anthropic: '#3f8ff2', openai: '#f0683a', google: '#18a874', other: '#ffe27a' };
  const AXIS = { x: '#5fd0ff', y: '#ff7ad9', z: '#b6f05a' };
  // Numeric colours: lightness rises steadily, so the order also reads without colour vision
  const RAMP = [
    [91, 91, 240],
    [150, 66, 232],
    [214, 62, 164],
    [255, 122, 77],
    [255, 216, 77],
  ];
  const ramp = (t) => {
    t = Math.max(0, Math.min(1, t)) * (RAMP.length - 1);
    const i = Math.min(RAMP.length - 2, Math.floor(t)),
      f = t - i;
    return (
      '#' +
      RAMP[i]
        .map((v, k) =>
          Math.round(v + (RAMP[i + 1][k] - v) * f)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    );
  };
  const idOf = (r) => r.key + ':' + r.effort,
    name = (r) => T.models[r.key].name + (r.effort ? ' ' + r.effort : '');
  const LOOK = {};
  for (const b in T.boards) {
    LOOK[b] = {};
    for (const r of C.scores(b)) LOOK[b][idOf(r)] = r;
  }
  const ms = (d) => Date.parse(d + 'T00:00:00Z'),
    short = (t) =>
      new Date(t).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });

  function metric(id) {
    const [k, b] = id.split(':'),
      B = T.boards[b],
      at = (r) => LOOK[b]?.[idOf(r)];
    if (k === 's' && B)
      return {
        id,
        board: b,
        group: 'Score',
        label: 'Score, ' + B.short,
        kind: 'lin',
        get: (r) => at(r)?.score ?? null,
        fmt: (v) => C.score(B, v),
        up: true,
      };
    if (k === 'c' && B)
      return {
        id,
        board: b,
        group: 'Cost',
        label: `Cost ${C.unitCost(B)}, ${B.short}`,
        kind: 'log',
        get: (r) => at(r)?.cost ?? null,
        fmt: C.usd,
        cost: true,
      };
    if (k === 'v' && B)
      return {
        id,
        board: b,
        group: 'Value',
        label: 'Points per dollar, ' + B.short,
        kind: 'log',
        get: (r) => {
          const x = at(r);
          return x?.cost ? x.score / x.cost : null;
        },
        fmt: (v) => (v >= 100 ? v.toFixed(0) : v.toFixed(1)),
        up: true,
      };
    return (
      {
        in: {
          id,
          group: 'Model',
          label: 'Input price per 1M tokens',
          kind: 'log',
          get: (r) => T.models[r.key].inp,
          fmt: C.usd,
        },
        out: {
          id,
          group: 'Model',
          label: 'Output price per 1M tokens',
          kind: 'log',
          get: (r) => T.models[r.key].out,
          fmt: C.usd,
        },
        rel: {
          id,
          group: 'Model',
          label: 'Release date',
          kind: 'time',
          get: (r) => (T.models[r.key].rel ? ms(T.models[r.key].rel) : null),
          fmt: (v) => C.day(new Date(v).toISOString().slice(0, 10)),
        },
        eff: {
          id,
          group: 'Model',
          label: 'Reasoning effort',
          kind: 'ord',
          get: (r) => (r.effort ? C.effortPos(r.effort) : null),
          fmt: (v) => C.EFFORT_TICKS[v] || 'not stated',
        },
        n: {
          id,
          group: 'Model',
          label: 'Benchmarks with a score',
          kind: 'lin',
          get: (r) => Object.keys(T.boards).filter((x) => C.scores(x).some((y) => y.key === r.key)).length,
          fmt: (v) => String(Math.round(v)),
        },
      }[k] || null
    );
  }
  const METRICS = [
    ...Object.keys(T.boards).map((b) => 's:' + b),
    ...Object.keys(T.boards)
      .filter((b) => C.rows(b).length > 1)
      .flatMap((b) => ['c:' + b, 'v:' + b]),
    'in',
    'out',
    'rel',
    'eff',
    'n',
  ];
  function records(ax) {
    const m = ax.map(metric),
      bs = [...new Set(m.map((x) => x.board).filter(Boolean))],
      seen = new Map();
    if (bs.length)
      for (const b of bs) for (const r of C.scores(b)) seen.set(idOf(r), { key: r.key, effort: r.effort });
    else
      for (const k in T.models)
        if (T.models[k].hist.length) {
          const e = ax.includes('eff') ? C.efforts(k) : [''];
          for (const x of e) seen.set(k + ':' + x, { key: k, effort: x });
        }
    const all = [...seen.values()].map((r) => ({ ...r, id: idOf(r), v: m.map((x) => x.get(r)) }));
    return { all, ok: all.filter((r) => r.v.every((v, i) => v != null && (m[i].kind !== 'log' || v > 0))) };
  }
  function scale(m, vals, range) {
    const f = m.kind === 'log' ? Math.log10 : (v) => v,
      g = m.kind === 'log' ? (v) => 10 ** v : (v) => v;
    let lo = Math.min(...vals.map(f)),
      hi = Math.max(...vals.map(f));
    if (!vals.length) {
      lo = 0;
      hi = 1;
    }
    if (m.kind === 'ord') {
      lo = Math.min(lo, 1);
      hi = Math.max(hi, 5);
    }
    const [r0, r1] = range || [0, 1],
      w = hi - lo || 1,
      a = lo + w * r0,
      z = lo + w * r1,
      pad = (z - a || 1) * 0.07,
      A = a - pad,
      Z = z + pad;
    const s = {
      lo: g(a),
      hi: g(z),
      to: (v) => ((f(v) - A) / (Z - A)) * 2 - 1,
      in: (v) => f(v) >= a - 1e-9 && f(v) <= z + 1e-9,
      at: (q) => g(lo + w * q),
    };
    let t = [];
    if (m.kind === 'log') {
      for (let e = -4; e < 5; e++)
        for (const k of [1, 2, 5]) {
          const v = k * 10 ** e;
          if (Math.log10(v) >= A && Math.log10(v) <= Z)
            t.push([
              v,
              m.group === 'Value' || (!m.cost && m.group !== 'Model')
                ? String(+v.toPrecision(2))
                : '$' + +v.toPrecision(2),
            ]);
        }
      if (t.length > 6)
        t = t.filter((x) => /^[^1-9]*1/.test(x[1]) || (t.length < 10 && /^[^1-9]*5/.test(x[1])));
    } else if (m.kind === 'ord') for (let v = Math.ceil(A); v <= Z; v++) t.push([v, C.EFFORT_TICKS[v]]);
    else if (m.kind === 'time') {
      const d = new Date(A);
      d.setUTCDate(1);
      const st = Math.max(1, Math.ceil((Z - A) / 2.63e9 / 6));
      for (let i = 0; i < 90; i += st) {
        const v = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1);
        if (v >= A && v <= Z) t.push([v, short(v)]);
      }
    } else {
      const raw = (Z - A) / 5,
        p = 10 ** Math.floor(Math.log10(raw)),
        st = [1, 2, 5, 10].map((k) => k * p).find((k) => k >= raw);
      for (let v = Math.ceil(A / st) * st; v <= Z; v += st) t.push([v, String(+v.toFixed(4))]);
    }
    s.ticks = t;
    return s;
  }

  const SPR = {};
  function sprite(col, vendor) {
    return (SPR[col + vendor] ||= (() => {
      const c = document.createElement('canvas'),
        n = 128,
        m = n / 2,
        r = 26;
      c.width = c.height = n;
      const g = c.getContext('2d');
      const h = g.createRadialGradient(m, m, r * 0.6, m, m, m);
      h.addColorStop(0, col + '88');
      h.addColorStop(0.45, col + '2c');
      h.addColorStop(1, col + '00');
      g.fillStyle = h;
      g.fillRect(0, 0, n, n);
      const b = g.createRadialGradient(m - 10, m - 12, 2, m, m, r * 1.35);
      b.addColorStop(0, '#ffffff');
      b.addColorStop(0.28, col);
      b.addColorStop(1, shade(col));
      g.fillStyle = b;
      g.beginPath();
      if (vendor === 'openai') g.roundRect(m - 23, m - 23, 46, 46, 8);
      else if (vendor === 'google') {
        g.moveTo(m, m - 31);
        g.lineTo(m + 31, m);
        g.lineTo(m, m + 31);
        g.lineTo(m - 31, m);
      } else if (vendor === 'other') {
        g.moveTo(m, m - 30);
        g.lineTo(m + 30, m + 23);
        g.lineTo(m - 30, m + 23);
      } else g.arc(m, m, r, 0, 7);
      g.closePath();
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = '#ffffffb0';
      g.stroke();
      return c;
    })());
  }
  const shade = (h) =>
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(parseInt(h.slice(i, i + 2), 16) * 0.5)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');

  const W = 1.55,
    H = 1.2,
    D = 1.2,
    CAM = 7,
    POSE = { free: [-0.52, 0.27, 1], front: [0, 0, 0], top: [0, Math.PI / 2, 0], side: [Math.PI / 2, 0, 0] };
  class View {
    constructor(host, o) {
      this.o = o;
      this.host = host;
      host.classList.add('space');
      this.cv = document.createElement('canvas');
      this.tip = document.createElement('div');
      this.tip.className = 'tip';
      this.tip.hidden = true;
      this.live = document.createElement('span');
      this.live.className = 'sr';
      this.live.setAttribute('role', 'status');
      this.cv.tabIndex = 0;
      this.cv.setAttribute('role', 'application');
      this.cv.setAttribute(
        'aria-label',
        '3D space of settings. Arrow keys turn it, plus and minus zoom, N and P move between dots, Enter selects.',
      );
      host.append(this.cv, this.tip, this.live);
      this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      [this.yaw, this.pitch, this.persp] = o.pose ? POSE[o.pose] : POSE.free;
      this.zoom = 1;
      this.pts = new Map();
      this.spin = !!o.spin && !this.still;
      this.view = o.pose || 'free';
      this.frames = 0;
      this.ro = new ResizeObserver(() => this.size());
      this.ro.observe(host);
      this.events();
      this.size();
    }
    destroy() {
      this.ro.disconnect();
      cancelAnimationFrame(this.raf);
      this.dead = true;
    }
    size() {
      const r = this.host.getBoundingClientRect(),
        d = Math.min(2, devicePixelRatio || 1);
      if (!r.width) return;
      this.w = r.width;
      this.h = r.height;
      this.cv.width = r.width * d;
      this.cv.height = r.height * d;
      this.d = d;
      this.wide = Math.max(0.85, Math.min(1.55, (this.w - 110) / (this.h - 116) / 1.25));
      this.dirty();
    }
    dirty() {
      if (!this.raf && !this.dead)
        this.raf = requestAnimationFrame((t) => {
          this.raf = 0;
          this.frame(t);
        });
    }

    set(cfg) {
      const ax = [cfg.x, cfg.y, cfg.z],
        m = ax.map(metric),
        key = ax.join(),
        R = records(ax);
      this.cfg = cfg;
      this.m = m;
      const pass = (r) => {
        const M = T.models[r.key];
        return (!cfg.labs?.length || cfg.labs.includes(M.vendor)) && (cfg.restricted || !M.restricted);
      };
      const base = R.ok.filter(pass);
      this.s = m.map((x, i) =>
        scale(
          x,
          base.map((r) => r.v[i]),
          cfg.range?.['xyz'[i]],
        ),
      );
      const vis = base.filter((r) => r.v.every((v, i) => this.s[i].in(v))),
        ci = m.findIndex((x) => x.cost),
        q = (cfg.q || '').toLowerCase();
      const cm = cfg.color === 'lab' ? null : metric(cfg.color),
        cs =
          cm &&
          scale(
            cm,
            vis.map((r) => cm.get(r)).filter((v) => v != null),
          ),
        sm = cfg.size && cfg.size !== 'same' ? metric(cfg.size) : null,
        ss =
          sm &&
          scale(
            sm,
            vis.map((r) => sm.get(r)).filter((v) => v != null),
          );
      const seen = new Set(),
        t0 = performance.now(),
        jump = this.still || !this.pts.size;
      this.list = vis.map((r) => {
        const M = T.models[r.key],
          cv = cm && cm.get(r),
          sv = sm && sm.get(r),
          col = cm ? (cv == null ? '#8b97ad' : ramp((cs.to(cv) + 1) / 2)) : LAB[M.vendor];
        const dim =
            (cfg.budget != null && ci >= 0 && r.v[ci] > cfg.budget) ||
            (q && !(M.name + ' ' + M.id + ' ' + r.effort).toLowerCase().includes(q)),
          to = [this.s[0].to(r.v[0]) * W, this.s[1].to(r.v[1]) * H, this.s[2].to(r.v[2]) * D],
          old = this.pts.get(r.id);
        const p = {
          ...r,
          name: name(r),
          vendor: M.vendor,
          col,
          dim,
          to,
          from: old && !jump ? [...old.p] : to,
          a0: old && !jump ? old.a : jump ? 1 : 0,
          a1: dim ? 0.16 : 1,
          r: sm ? (sv == null ? 6 : 6 + (9 * (ss.to(sv) + 1)) / 2) : 9,
          p: old?.p || to,
          a: jump ? 1 : 0,
        };
        seen.add(r.id);
        this.pts.set(r.id, p);
        return p;
      });
      for (const [k, p] of this.pts) if (!seen.has(k)) this.pts.delete(k);
      this.t0 = t0;
      this.dur = jump ? 1 : key === this.key ? 260 : 800;
      this.key = key;
      this.costAxis = ci;
      // Ladders: one line per model, ordered by effort. Only when the axes use a board, otherwise there is one dot per model.
      const g = {};
      for (const p of this.list) (g[p.key] ||= []).push(p);
      this.lines = Object.values(g)
        .filter((l) => l.length > 1)
        .map((l) => l.sort((a, b) => C.effortPos(a.effort) - C.effortPos(b.effort)));
      const yi = m[1],
        ok = ci >= 0 && yi.up;
      this.front = ok
        ? C.frontier(this.list.filter((p) => !p.dim).map((p) => ({ p, cost: p.v[ci], score: p.v[1] }))).map(
            (x) => x.p,
          )
        : [];
      this.dirty();
      return {
        shown: this.list.length,
        bright: this.list.filter((p) => !p.dim).length,
        placed: base.length,
        missing: R.all.filter(pass).length - base.length,
        front: this.front,
        list: this.list,
        scale: this.s,
        metrics: m,
      };
    }
    look(v) {
      const [y, p, z] = POSE[v];
      this.view = v;
      this.spin = false;
      const turn = Math.round((this.yaw - y) / (2 * Math.PI)) * 2 * Math.PI;
      this.pose = {
        t: performance.now(),
        a: [this.yaw, this.pitch, this.persp, this.zoom],
        b: [y + turn, p, z, 1],
      };
      if (this.still) {
        [this.yaw, this.pitch, this.persp, this.zoom] = this.pose.b;
        this.pose = null;
      }
      this.dirty();
      this.o.onView?.(v);
    }
    proj([x, y, z], raw) {
      x *= this.wide; // the box is as wide as the canvas allows
      const c = Math.cos(this.yaw),
        s = Math.sin(this.yaw),
        X = x * c + z * s,
        Z0 = -x * s + z * c,
        cp = Math.cos(this.pitch),
        sp = Math.sin(this.pitch),
        Y = y * cp - Z0 * sp,
        Z = Z0 * cp + y * sp;
      const k = 1 / (1 - (this.persp * Z) / CAM),
        F = this.fit;
      if (raw) return [X * k, -Y * k];
      return [F.x + (X * k - F.cx) * F.u, F.y + (-Y * k - F.cy) * F.u, Z, k];
    }
    // Fit all eight corners plus room for the labels into the canvas, whatever the angle
    room() {
      const c = [];
      for (const x of [-W, W])
        for (const y of [-H, H]) for (const z of [-D, D]) c.push(this.proj([x, y, z], true));
      const xs = c.map((p) => p[0]),
        ys = c.map((p) => p[1]),
        a = Math.min(...xs),
        b = Math.max(...xs),
        o = Math.min(...ys),
        v = Math.max(...ys),
        small = this.w < 560,
        l = small ? 26 : 74,
        top = 34,
        bot = small ? 56 : 60;
      this.fit = {
        cx: (a + b) / 2,
        cy: (o + v) / 2,
        x: this.w / 2,
        y: top + (this.h - top - bot) / 2,
        u: Math.min((this.w - 2 * l) / (b - a), (this.h - top - bot) / (v - o)) * this.zoom,
      };
    }
    frame(t) {
      if (!this.cfg || !this.w) return;
      const b = performance.now();
      let more = false;
      if (this.pose) {
        const q = Math.min(1, (t - this.pose.t) / 650),
          e = 1 - (1 - Math.max(0, q)) ** 3;
        [this.yaw, this.pitch, this.persp, this.zoom] = this.pose.a.map(
          (v, i) => v + (this.pose.b[i] - v) * e,
        );
        q < 1 ? (more = true) : (this.pose = null);
      }
      if (this.spin && document.visibilityState === 'visible') {
        this.yaw = -0.52 + Math.sin((t - (this.t1 ||= t)) / 5200) * 0.5;
        more = true;
      }
      this.room();
      const q = Math.min(1, Math.max(0, (t - this.t0) / this.dur)),
        e = q < 0.5 ? 4 * q ** 3 : 1 - (-2 * q + 2) ** 3 / 2;
      if (q < 1) more = true;
      for (const p of this.list) {
        p.p = p.from.map((v, i) => v + (p.to[i] - v) * e);
        p.a = p.a0 + (p.a1 - p.a0) * e;
        const s = this.proj(p.p);
        p.sx = s[0];
        p.sy = s[1];
        p.sz = s[2];
        p.k = s[3];
      }
      this.draw(e);
      this.frames++;
      this.cost = performance.now() - b;
      if (more) this.dirty();
    }
    draw(e) {
      const g = this.cv.getContext('2d'),
        L = this.cfg.layers || {},
        { w, h } = this;
      g.setTransform(this.d, 0, 0, this.d, 0, 0);
      g.clearRect(0, 0, w, h);
      const P = (p) => this.proj(p),
        path = (a) => {
          g.beginPath();
          a.forEach((p, i) => {
            const s = P(p);
            i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]);
          });
        };
      const fx = P([W, 0, 0])[2] < P([-W, 0, 0])[2] ? W : -W,
        fz = P([0, 0, D])[2] < P([0, 0, -D])[2] ? D : -D,
        fy = this.pitch >= 0 ? -H : H,
        S = this.s,
        ink = '#c4d0e6';
      // Three walls behind the dots with their grid
      for (const [c, col] of [
        [
          [
            [-W, fy, -D],
            [W, fy, -D],
            [W, fy, D],
            [-W, fy, D],
          ],
          '#2b3f86',
        ],
        [
          [
            [-W, -H, fz],
            [W, -H, fz],
            [W, H, fz],
            [-W, H, fz],
          ],
          '#3a2a78',
        ],
        [
          [
            [fx, -H, -D],
            [fx, -H, D],
            [fx, H, D],
            [fx, H, -D],
          ],
          '#1f4a78',
        ],
      ]) {
        path(c);
        g.closePath();
        g.fillStyle = col + '38';
        g.fill();
      }
      g.lineWidth = 1;
      const line = (a, b, c) => {
        g.strokeStyle = c;
        path([a, b]);
        g.stroke();
      };
      for (const [v] of S[0].ticks) {
        const x = S[0].to(v) * W;
        line([x, fy, -D], [x, fy, D], AXIS.x + '3d');
        line([x, -H, fz], [x, H, fz], AXIS.x + '22');
      }
      for (const [v] of S[1].ticks) {
        const y = S[1].to(v) * H;
        line([-W, y, fz], [W, y, fz], AXIS.y + '3d');
        line([fx, y, -D], [fx, y, D], AXIS.y + '2c');
      }
      for (const [v] of S[2].ticks) {
        const z = S[2].to(v) * D;
        line([-W, fy, z], [W, fy, z], AXIS.z + '30');
        line([fx, -H, z], [fx, H, z], AXIS.z + '20');
      }
      // Labels on the outer edges, only where the axis is long enough on the screen
      this.boxes = [];
      const long = (a, b) => {
          const p = P(a),
            r = P(b);
          return Math.hypot(p[0] - r[0], p[1] - r[1]);
        },
        mid = P([0, 0, 0]);
      const axis = (i, at, ends) => {
        if (long(...ends) < 90) return;
        g.font = '12px ui-monospace,Consolas,monospace';
        const a = P(ends[0]),
          z = P(ends[1]),
          c = [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2];
        let dx = c[0] - mid[0],
          dy = c[1] - mid[1];
        const n = Math.hypot(dx, dy) || 1;
        dx /= n;
        dy /= n;
        let last = null;
        g.fillStyle = ink;
        for (const [v, t] of S[i].ticks) {
          const s = P(at(S[i].to(v)));
          if (last && Math.hypot(s[0] - last[0], (s[1] - last[1]) * 2.4) < 44) continue;
          last = s;
          g.textAlign = dx > 0.35 ? 'left' : dx < -0.35 ? 'right' : 'center';
          g.textBaseline = dy > 0.35 ? 'top' : 'middle';
          const tx = s[0] + dx * 10,
            o = g.textAlign === 'left' ? Math.min(tx, w - 4 - g.measureText(t).width) : tx;
          g.fillText(t, o, s[1] + dy * 10);
        }
        const m = this.m[i],
          T1 = 'XYZ'[i] + '  ' + (w < 560 ? m.label.split(',')[0] : m.label);
        g.font = '600 13px system-ui,"Segoe UI",sans-serif';
        const tw = g.measureText(T1).width;
        let x = c[0] + dx * (i === 1 ? 62 : 46 + 52 * this.persp),
          y = c[1] + dy * (i === 1 ? 20 : 40 + 14 * this.persp) + 6;
        x = Math.max(tw / 2 + 12, Math.min(w - tw / 2 - 12, x));
        y = Math.max(16, Math.min(h - 14, y));
        if (i === 1) {
          const top = P(at(1));
          x = Math.max(tw / 2 + 12, Math.min(w - tw / 2 - 12, top[0]));
          y = Math.max(16, top[1] - 16);
        }
        g.fillStyle = '#0a1024d9';
        g.beginPath();
        g.roundRect(x - tw / 2 - 9, y - 11, tw + 18, 22, 11);
        g.fill();
        g.strokeStyle = AXIS['xyz'[i]] + '99';
        g.stroke();
        g.fillStyle = '#f1f5ff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(T1, x, y + 0.5);
        this.boxes.push([x - tw / 2 - 9, y - 11, x + tw / 2 + 9, y + 11]);
      };
      axis(0, (v) => [v * W, fy, -fz], [
        [-W, fy, -fz],
        [W, fy, -fz],
      ]);
      axis(2, (v) => [-fx, fy, v * D], [
        [-fx, fy, -D],
        [-fx, fy, D],
      ]);
      const cor = [
        [-fx, fz],
        [fx, -fz],
      ].sort((a, b) => P([a[0], 0, a[1]])[0] - P([b[0], 0, b[1]])[0])[0];
      axis(1, (v) => [cor[0], v * H, cor[1]], [
        [cor[0], -H, cor[1]],
        [cor[0], H, cor[1]],
      ]);
      // Curtains and ladders
      const ls = L.lines
          ? [...this.lines].sort(
              (a, b) =>
                a.reduce((s, p) => s + p.sz, 0) / a.length - b.reduce((s, p) => s + p.sz, 0) / b.length,
            )
          : [],
        act = this.hover?.key || this.cfg.sel?.split(':')[0];
      for (const l of ls) {
        const hot = l[0].key === act,
          dimmed = l.every((p) => p.dim),
          al = dimmed ? 0.12 : hot ? 1 : 0.6;
        for (let i = 1; i < l.length; i++) {
          const a = l[i - 1],
            b = l[i],
            f = (p) => P([p.p[0], fy, p.p[2]]),
            fa = f(a),
            fb = f(b);
          g.globalAlpha = al;
          if (L.curtain && this.persp > 0.02) {
            const gr = g.createLinearGradient(0, Math.min(a.sy, b.sy), 0, Math.max(fa[1], fb[1]));
            gr.addColorStop(0, a.col + (hot ? '80' : '38'));
            gr.addColorStop(1, a.col + '00');
            g.fillStyle = gr;
            g.beginPath();
            g.moveTo(a.sx, a.sy);
            g.lineTo(b.sx, b.sy);
            g.lineTo(fb[0], fb[1]);
            g.lineTo(fa[0], fa[1]);
            g.fill();
          }
          g.strokeStyle = a.col;
          g.lineWidth = hot ? 3.4 : 2;
          g.beginPath();
          g.moveTo(a.sx, a.sy);
          g.lineTo(b.sx, b.sy);
          g.stroke();
        }
      }
      g.globalAlpha = 1;
      if (L.drop && this.persp > 0.02)
        for (const p of this.list) {
          const f = P([p.p[0], fy, p.p[2]]);
          g.globalAlpha = p.a * 0.45;
          g.fillStyle = p.col;
          g.beginPath();
          g.ellipse(f[0], f[1], 5 * f[3], 2.4 * f[3], 0, 0, 7);
          g.fill();
          if (!L.curtain || !this.lines.some((l) => l[0].key === p.key)) {
            g.strokeStyle = p.col + '77';
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(p.sx, p.sy);
            g.lineTo(f[0], f[1]);
            g.stroke();
          }
        }
      g.globalAlpha = 1;
      // Budget: a sheet of glass on the cost axis
      if (this.cfg.budget != null && this.costAxis >= 0) {
        const i = this.costAxis,
          v = Math.max(-1, Math.min(1, S[i].to(this.cfg.budget))),
          q =
            i === 0
              ? [
                  [v * W, -H, -D],
                  [v * W, H, -D],
                  [v * W, H, D],
                  [v * W, -H, D],
                ]
              : i === 2
                ? [
                    [-W, -H, v * D],
                    [W, -H, v * D],
                    [W, H, v * D],
                    [-W, H, v * D],
                  ]
                : [
                    [-W, v * H, -D],
                    [W, v * H, -D],
                    [W, v * H, D],
                    [-W, v * H, D],
                  ];
        path(q);
        g.closePath();
        g.fillStyle = '#ffd84d24';
        g.fill();
        g.strokeStyle = '#ffd84dcc';
        g.lineWidth = 1.5;
        g.stroke();
      }
      if (L.front && this.front.length > 1) {
        const f = this.front;
        for (const [lw, c] of [
          [9, '#ffffff22'],
          [2.6, '#ffffff'],
        ]) {
          g.strokeStyle = c;
          g.lineWidth = lw;
          g.lineJoin = 'round';
          g.beginPath();
          f.forEach((p, i) => (i ? g.lineTo(p.sx, p.sy) : g.moveTo(p.sx, p.sy)));
          g.stroke();
        }
      }
      // Dots from back to front
      const sel = this.cfg.sel,
        marks = this.cfg.marks || [],
        order = [...this.list].sort((a, b) => a.sz - b.sz);
      for (const p of order) {
        const on = p.id === sel || marks.includes(p.id),
          hv = this.hover?.id === p.id,
          r = p.r * p.k * (on || hv ? 1.35 : 1) * (this.w < 560 ? 0.8 : 1),
          n = (r * 128) / 26;
        g.globalAlpha = on ? 1 : p.a;
        g.drawImage(sprite(p.col, p.vendor), p.sx - n / 2, p.sy - n / 2, n, n);
        if (on || hv) {
          g.globalAlpha = 1;
          g.strokeStyle = '#fff';
          g.lineWidth = 2.2;
          g.beginPath();
          g.arc(p.sx, p.sy, r + 6, 0, 7);
          g.stroke();
        }
      }
      g.globalAlpha = 1;
      if (L.labels) this.names(g, order, sel, marks);
    }
    // Labels: selection first, then the cost line, then the nearest dots, each only where it covers nothing
    names(g, order, sel, marks) {
      g.font = '600 12.5px system-ui,"Segoe UI",sans-serif';
      g.textBaseline = 'middle';
      const must = (p) => p.id === sel || p.id === this.hover?.id || marks.includes(p.id),
        last = {};
      for (const l of this.lines) last[l[0].key] = l.at(-1).id;
      const want = [...order]
          .reverse()
          .filter((p) => must(p) || (!p.dim && p.a > 0.6))
          .sort(
            (a, b) =>
              must(b) - must(a) ||
              this.front.includes(b) - this.front.includes(a) ||
              (last[b.key] === b.id) - (last[a.key] === a.id),
          ),
        box = this.boxes,
        max = this.w < 560 ? 6 : 20;
      let n = 0;
      for (const p of want) {
        if (n >= max) break;
        const t = p.name,
          tw = g.measureText(t).width,
          r = p.r * p.k + 7;
        for (const [x, y] of [
          [p.sx + r, p.sy - tw * 0],
          [p.sx - r - tw, p.sy],
          [p.sx - tw / 2, p.sy - r - 8],
          [p.sx - tw / 2, p.sy + r + 8],
        ]) {
          const b = [x - 4, y - 9, x + tw + 4, y + 9];
          if (b[0] < 4 || b[2] > this.w - 4 || b[1] < 4 || b[3] > this.h - 4) continue;
          if (box.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue;
          if (
            !must(p) &&
            order.some(
              (o) => o !== p && o.sx > b[0] - 6 && o.sx < b[2] + 6 && o.sy > b[1] - 6 && o.sy < b[3] + 6,
            )
          )
            continue;
          box.push(b);
          n++;
          g.fillStyle = must(p) ? '#0a1024e6' : '#0a102499';
          g.beginPath();
          g.roundRect(b[0], b[1], b[2] - b[0], 18, 6);
          g.fill();
          g.textAlign = 'left';
          g.fillStyle = must(p) ? '#ffffff' : '#dbe5f7';
          g.fillText(t, x, y + 0.5);
          break;
        }
      }
    }
    near(x, y) {
      let b = null,
        d = 28;
      for (const p of this.list || []) {
        if (p.a < 0.1) continue;
        const q = Math.hypot(p.sx - x, p.sy - y) - (p.dim ? 0 : 4);
        if (q < d) {
          d = q;
          b = p;
        }
      }
      return b;
    }
    show(p, x, y) {
      if (this.hover !== p) {
        this.hover = p;
        this.dirty();
      }
      this.cv.style.cursor = p ? 'pointer' : 'grab';
      this.tip.hidden = !p;
      if (!p) return;
      this.tip.replaceChildren();
      const b = document.createElement('b');
      b.textContent = p.name;
      this.tip.append(b);
      this.m.forEach((m, i) => {
        const d = document.createElement('div'),
          s = document.createElement('strong'),
          l = document.createElement('span');
        s.textContent = m.fmt(p.v[i]);
        l.textContent = m.label;
        d.append(s, l);
        this.tip.append(d);
      });
      const r = this.tip.getBoundingClientRect();
      this.tip.style.left = Math.max(8, Math.min(this.w - r.width - 8, x + 18)) + 'px';
      this.tip.style.top =
        Math.max(8, Math.min(this.h - r.height - 8, y - r.height - 14 < 8 ? y + 20 : y - r.height - 14)) +
        'px';
    }
    hand() {
      if (this.spin) {
        this.spin = false;
        this.o.onView?.(this.view);
      }
    }
    events() {
      const c = this.cv,
        F = new Map();
      let gone = 0,
        pinch = 0;
      const xy = (e) => {
        const r = c.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
      };
      c.onpointerdown = (e) => {
        F.set(e.pointerId, xy(e));
        c.setPointerCapture(e.pointerId);
        gone = 0;
        pinch = 0;
      };
      c.onpointermove = (e) => {
        const p = xy(e),
          old = F.get(e.pointerId);
        if (!old) return this.show(this.near(...p), ...p);
        const dx = p[0] - old[0],
          dy = p[1] - old[1];
        F.set(e.pointerId, p);
        if (F.size === 2) {
          const [a, b] = [...F.values()],
            d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (pinch) this.zoom = Math.max(0.6, Math.min(4, (this.zoom * d) / pinch));
          pinch = d;
          gone = 99;
          return this.dirty();
        }
        gone += Math.abs(dx) + Math.abs(dy);
        if (gone < 5) return;
        this.hand();
        this.pose = null;
        this.show(null);
        c.style.cursor = 'grabbing';
        if (this.persp < 1) this.persp = 1;
        if (this.view !== 'free') {
          this.view = 'free';
          this.o.onView?.('free');
        }
        this.yaw += dx * 0.0085;
        this.pitch = Math.max(-0.25, Math.min(1.45, this.pitch + dy * 0.007));
        this.dirty();
      };
      c.onpointerup = c.onpointercancel = (e) => {
        const was = F.delete(e.pointerId),
          p = xy(e);
        if (was && gone < 5 && e.type === 'pointerup') {
          const n = this.near(...p);
          this.hand();
          if (n) this.o.onSelect?.(n);
        }
        c.style.cursor = 'grab';
      };
      c.onpointerleave = () => {
        if (!F.size) this.show(null);
      };
      c.ondblclick = () => this.look('free');
      c.addEventListener(
        'wheel',
        (e) => {
          if (!e.ctrlKey && !e.metaKey) return this.o.onHint?.();
          e.preventDefault();
          this.hand();
          this.zoom = Math.max(0.6, Math.min(4, this.zoom * Math.exp(-e.deltaY * 0.0022)));
          this.dirty();
        },
        { passive: false },
      );
      c.onkeydown = (e) => {
        const k = e.key,
          t = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.09], ArrowDown: [0, 0.09] }[k];
        if (t) {
          this.hand();
          this.persp = 1;
          this.view = 'free';
          this.o.onView?.('free');
          this.yaw += t[0];
          this.pitch = Math.max(-0.25, Math.min(1.45, this.pitch + t[1]));
        } else if (k === '+' || k === '=' || k === '-')
          this.zoom = Math.max(0.6, Math.min(4, this.zoom * (k === '-' ? 1 / 1.15 : 1.15)));
        else if (/^[np]$/i.test(k)) {
          const l = this.list.filter((p) => !p.dim).sort((a, b) => a.sx - b.sx),
            i = l.indexOf(this.hover),
            n = l[(i + (k.toLowerCase() === 'n' ? 1 : -1) + l.length) % l.length];
          if (n) {
            this.show(n, n.sx, n.sy);
            this.live.textContent =
              n.name + ', ' + this.m.map((m, j) => `${m.label} ${m.fmt(n.v[j])}`).join(', ');
          }
        } else if (k === 'Enter' && this.hover) this.o.onSelect?.(this.hover);
        else return;
        e.preventDefault();
        this.dirty();
      };
    }
  }
  window.SPACE = { View, metric, METRICS, records, scale, ramp, LAB, AXIS, idOf, name };
})();
