'use strict';
/* Spark Academy pictures: one SVG per lesson card and quiz question.
 * Every word comes through ctx.L (strings.json) so both languages work.
 * Quiz pictures take `rev` (answer checked): before that they show the setup, not the answer. */
window.SparkVisuals = (() => {
  const W = 320;
  const COL = { live: '#d63a2b', ok: '#1d8a4b', water: '#3b8fd9', spark: '#f5b301', brown: '#7b4a26', blue: '#1f5fbf', green: '#2e9d3a', yellow: '#f2d21b', grey: '#b9c2bd' };
  let c = null; // context from app.js: { L, t, num, esc, state, render }

  /* ---------- drawing helpers ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const svg = (h, body) => `<svg class="vis-svg" viewBox="0 0 ${W} ${h}" role="img" aria-hidden="false">${body}</svg>`;
  const T = (x, y, s, cls = '', anchor = 'middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="lbl ${cls}">${esc(s)}</text>`;
  const ln = (x1, y1, x2, y2, cls = 'w') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
  const P = (d, cls = 'w') => `<path d="${d}" class="${cls}"/>`;
  const box = (x1, y1, x2, y2) => `M${x1} ${y1}H${x2}V${y2}H${x1}Z`;
  const L = (k) => c.L(k);
  const n = (v, d) => c.num(v, d);
  const Q = (x, y) => T(x, y, '?', 'q');

  // Battery on a vertical wire: long plate (+) on top.
  const bat = (x, y) => `<rect x="${x - 15}" y="${y - 11}" width="30" height="22" class="cut"/>${ln(x - 13, y - 5, x + 13, y - 5, 'plate')}${ln(x - 7, y + 5, x + 7, y + 5, 'plate thick')}${T(x - 19, y - 2, '+', 'small')}`;
  // Battery on a horizontal wire.
  const batH = (x, y) => `<rect x="${x - 11}" y="${y - 15}" width="22" height="30" class="cut"/>${ln(x - 5, y - 13, x - 5, y + 13, 'plate')}${ln(x + 5, y - 7, x + 5, y + 7, 'plate thick')}`;
  const res = (x, y, vert, cls = '') => (vert
    ? `<rect x="${x - 9}" y="${y - 21}" width="18" height="42" rx="3" class="r ${cls}"/>`
    : `<rect x="${x - 21}" y="${y - 9}" width="42" height="18" rx="3" class="r ${cls}"/>`);
  const bulb = (x, y, on, r = 12, extra = '') => `${on ? `<circle cx="${x}" cy="${y}" r="${r + 10}" class="glow" ${extra}/>` : ''}<circle cx="${x}" cy="${y}" r="${r}" class="bulb${on ? ' on' : ''}"/>${P(`M${x - r * 0.55} ${y - r * 0.55}L${x + r * 0.55} ${y + r * 0.55}M${x + r * 0.55} ${y - r * 0.55}L${x - r * 0.55} ${y + r * 0.55}`, 'w thin')}`;
  const brokenBulb = (x, y) => `<circle cx="${x}" cy="${y}" r="12" class="bulb broken"/>${P(`M${x - 7} ${y - 7}L${x - 1} ${y - 1}M${x + 7} ${y + 7}L${x + 2} ${y + 2}`, 'w thin')}${P(`M${x - 2} ${y - 13}l4 7-5 5 4 8`, 'crack')}`;
  const meter = (x, y, ch, cls = '') => `<circle cx="${x}" cy="${y}" r="14" class="meter ${cls}"/>${T(x, y + 5, ch, 'big')}`;
  const tick = (x, y, r = 10) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${COL.ok}"/>${P(`M${x - 4.5} ${y}l3.2 3.8 6-7.5`, 'mark')}`;
  const cross = (x, y, r = 10) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${COL.live}"/>${P(`M${x - 4} ${y - 4}l8 8m0-8l-8 8`, 'mark')}`;
  const bolt = (x, y, s = 1) => `<path d="M${x + 2 * s} ${y - 12 * s}L${x - 6 * s} ${y + 2 * s}H${x}L${x - 3 * s} ${y + 12 * s}L${x + 7 * s} ${y - 3 * s}H${x + s}Z" class="bolt"/>`;
  const sw = (x, y, open) => `<rect x="${x - 16}" y="${y - 14}" width="32" height="20" class="cut"/><circle cx="${x - 12}" cy="${y}" r="2.6" class="node"/><circle cx="${x + 12}" cy="${y}" r="2.6" class="node"/>${open ? ln(x - 12, y, x + 8, y - 12) : ln(x - 12, y, x + 12, y)}`;
  const person = (x, y, s = 1) => `<g class="person"><circle cx="${x}" cy="${y - 24 * s}" r="${6 * s}"/>${P(`M${x} ${y - 18 * s}V${y}l${-7 * s} ${15 * s}M${x} ${y}l${7 * s} ${15 * s}M${x - 9 * s} ${y - 12 * s}H${x + 9 * s}`, 'pw')}</g>`;
  const led = (x, y, on) => `<rect x="${x - 12}" y="${y - 12}" width="24" height="24" class="cut"/>${on ? `<circle cx="${x}" cy="${y}" r="17" class="glow red"/>` : ''}<path d="M${x - 10} ${y - 8}H${x + 10}L${x} ${y + 8}Z" class="ledtri"/>${ln(x - 10, y + 8, x + 10, y + 8)}${P(`M${x + 12} ${y - 2}l8-6m-4 0h4v4M${x + 12} ${y + 5}l8-6m-4 0h4v4`, 'w thin')}`;
  const socket = (x, y) => `<rect x="${x - 24}" y="${y - 24}" width="48" height="48" rx="8" class="dev"/><rect x="${x - 3}" y="${y - 15}" width="6" height="11" class="slot"/><rect x="${x - 14}" y="${y + 3}" width="10" height="6" class="slot"/><rect x="${x + 4}" y="${y + 3}" width="10" height="6" class="slot"/>`;
  const board = (x, y, k = 4) => `<rect x="${x - 7 * k - 2}" y="${y - 24}" width="${14 * k + 4}" height="48" rx="5" class="dev"/>${Array.from({ length: k }, (_, i) => `<rect x="${x - 7 * k + 2 + i * 14}" y="${y - 12}" width="10" height="24" rx="2" class="brk"/>`).join('')}`;
  const dangerSign = (x, y) => `<path d="M${x} ${y - 22}L${x + 24} ${y + 18}H${x - 24}Z" class="warnsign"/>${T(x, y + 13, '!', 'big')}`;
  const phoneIcon = (x, y, lines) => `<rect x="${x - 26}" y="${y - 46}" width="52" height="92" rx="9" class="dev"/><rect x="${x - 20}" y="${y - 36}" width="40" height="66" rx="3" class="screen"/>${lines.map((s, i) => T(x, y - 12 + i * 22, s, 'big')).join('')}`;
  const pole = (x, ground) => `<rect x="${x - 4}" y="${ground - 100}" width="8" height="100" class="pole"/>${ln(x - 18, ground - 92, x + 18, ground - 92, 'w')}`;

  // Moving charge dots along a path (SMIL: works on phones).
  const dots = (d, count, dur, cls = 'dot') => Array.from({ length: count }, (_, i) => `<circle r="3.2" class="${cls}"><animateMotion dur="${dur}s" begin="-${((i * dur) / count).toFixed(2)}s" repeatCount="indefinite" path="${d}"/></circle>`).join('');

  // Small Ohm triangle. `hi` = letter to highlight (the one we are finding).
  function miniTri(cx, top, size, hi) {
    const h = size;
    const half = size * 0.55;
    const mid = top + h * 0.52;
    const hw = ((mid - top) / h) * half;
    const L1 = (k, x, y) => `${hi === k ? `<circle cx="${x}" cy="${y - 5}" r="11" class="tri-hi"/>` : ''}${T(x, y, k, 'big')}`;
    return `<path d="M${cx} ${top}L${cx + half} ${top + h}H${cx - half}Z" class="tri"/>${ln(cx - hw, mid, cx + hw, mid, 'w thin')}${ln(cx, mid, cx, top + h, 'w thin')}`
      + L1('V', cx, mid - 6) + L1('I', cx - half * 0.42, top + h - 9) + L1('R', cx + half * 0.42, top + h - 9);
  }

  const WORK = {
    V: (p) => `V = I × R = ${n(p.I)} × ${n(p.R)} = ${n(p.V)} V`,
    I: (p) => `I = V ÷ R = ${n(p.V)} ÷ ${n(p.R)} = ${n(p.I)} A`,
    R: (p) => `R = V ÷ I = ${n(p.V)} ÷ ${n(p.I)} = ${n(p.R)} Ω`,
  };
  const UNIT = { V: 'V', I: 'A', R: 'Ω' };

  /* ---------- the pictures ---------- */
  const V = {
    /* Level 1 */
    noMains: () => ({
      svg: svg(122, `${socket(55, 50)}${cross(80, 26)}${board(160, 50)}${cross(193, 26)}
        ${P('M235 62C252 22 276 82 295 40', 'cable')}${cross(298, 26)}
        ${T(55, 98, L('vSocket'))}${T(160, 98, L('vFuseBoard'))}${T(265, 98, L('vWiring'))}`),
    }),
    switchOff: (p, rev) => ({
      svg: svg(118, `${board(32, 62, 2)}${P('M50 62H132', rev ? 'w live' : 'w')}${P('M168 62H256')}
        <rect x="132" y="38" width="36" height="48" rx="6" class="dev"/><rect x="141" y="48" width="18" height="28" rx="3" class="rocker"/>${ln(141, 68, 159, 68, 'w thin')}
        ${T(150, 104, L('vSwitchOff'), 'bold')}${bulb(270, 62, false)}
        ${rev ? `${bolt(91, 46, 1.1)}${T(91, 22, L('vLive'), 'red bold')}` : Q(91, 50)}`),
    }),
    water: () => ({
      svg: svg(118, `<path d="M55 18C55 18 32 50 32 64a23 23 0 0 0 46 0C78 50 55 18 55 18Z" class="drop"/>${T(55, 108, L('vWater'))}
        ${T(110, 70, '+', 'huge')}${bolt(160, 60, 2)}${T(160, 108, L('vElectricity'))}
        ${T(212, 70, '=', 'huge')}${dangerSign(265, 58)}${T(265, 108, L('vDanger'), 'red bold')}`),
    }),
    phone: () => ({
      svg: svg(132, `${phoneIcon(60, 58, ['112', '999'])}${T(60, 124, L('vEmergency'), 'bold')}
        ${pole(150, 112)}${P('M150 22C175 30 185 90 205 112', 'w live')}${bolt(210, 104, 0.7)}${ln(130, 112, 220, 112, 'ground')}
        ${T(270, 52, 'ESB Networks', 'bold')}${T(270, 74, '1800 372 999', 'big')}${T(175, 128, L('vFallenWire'))}`),
    }),
    fallenWire: (p, rev) => ({
      svg: svg(140, `${pole(40, 118)}${P('M40 28C70 34 90 96 112 118', 'w live')}${bolt(118, 108, 0.8)}${ln(10, 118, 310, 118, 'ground')}
        ${rev ? `${person(285, 100, 0.9)}${P('M130 128H262', 'arrow')}${P('M256 123l7 5-7 5', 'arrow')}${T(196, 110, L('vStayAway'), 'ok bold')}${T(220, 26, 'ESB Networks · 1800 372 999', 'small bold')}`
    : `${person(170, 100, 0.9)}${Q(200, 60)}`}`),
    }),
    shock: (p, rev) => ({
      svg: svg(140, `<rect x="18" y="40" width="50" height="60" rx="5" class="dev"/>${bolt(43, 70, 1)}${person(92, 100, 0.9)}${ln(68, 80, 84, 80, 'pw')}${bolt(74, 60, 0.6)}
        ${person(190, 100, 0.9)}${ln(10, 115, 310, 115, 'ground')}
        ${rev ? `${cross(141, 40)}${T(141, 24, L('vDontTouch'), 'red bold')}${phoneIcon(275, 52, ['112'])}${T(268, 130, L('vGetAdult'), 'ok bold')}` : Q(225, 50)}`),
    }),
    practice: (p, rev) => ({
      svg: svg(130, `${P(box(28, 38, 82, 82))}${bat(28, 60)}${bulb(55, 38, true, 9)}
        ${socket(160, 60)}
        <rect x="228" y="36" width="76" height="50" rx="5" class="dev"/><rect x="236" y="44" width="44" height="34" rx="3" class="screen"/><circle cx="292" cy="52" r="4" class="node"/><circle cx="292" cy="68" r="4" class="node"/>
        ${T(55, 108, L('vBattery'))}${T(160, 108, L('vSocket'))}${T(266, 108, L('vMicrowave'))}
        ${rev ? `${tick(85, 28)}${T(55, 126, L('vSafe'), 'ok bold')}${cross(186, 30)}${cross(302, 30)}` : ''}`),
    }),
    tester: (p, rev) => ({
      svg: svg(130, `<rect x="52" y="30" width="40" height="54" rx="6" class="dev"/><rect x="62" y="40" width="20" height="30" rx="3" class="rocker"/>${T(72, 102, L('vSwitchOff'), 'bold')}
        ${rev ? `<rect x="180" y="18" width="56" height="74" rx="8" class="dev"/><rect x="188" y="26" width="40" height="24" rx="3" class="screen"/>${T(208, 44, '0 V', 'bold')}${P('M196 92C190 112 120 104 93 64', 'lead red')}${P('M220 92C222 118 120 112 93 76', 'lead')}
          ${tick(248, 22)}${T(208, 122, L('vElectrician'), 'ok bold')}` : Q(200, 70)}`),
      cap: rev ? L('vIsolateTest') : '',
    }),

    /* Level 2 */
    analogy: () => {
      const pipe = 'M30 22H290V82H30Z';
      const loop = 'M30 122H290V182H30Z';
      return {
        svg: svg(196, `<path d="${pipe}" class="pipe"/><rect x="140" y="10" width="40" height="7" class="squeeze"/><rect x="140" y="27" width="40" height="7" class="squeeze"/>
          ${dots(pipe, 12, 6, 'dot water')}<circle cx="30" cy="52" r="15" class="pump"/>${P('M24 58l6-12 6 12', 'w thin')}
          ${T(160, 52, L('vSqueeze'))}${T(52, 72, L('vPump'), '', 'start')}
          ${P(loop)}${dots(loop, 12, 6)}${bat(30, 152)}${res(160, 122)}${T(160, 150, L('vResistor'))}${T(52, 172, L('vBattery'), '', 'start')}`),
      };
    },
    push: () => {
      const d = box(40, 28, 280, 108);
      return { svg: svg(124, `${P(d)}${dots(d, 10, 5)}${bat(40, 68)}<path d="M62 92V48" class="arrow big"/><path d="M55 56l7-10 7 10" class="arrow big"/>${T(170, 64, `${L('vPush')} = V`, 'huge')}${T(170, 88, 'volt', 'mut')}`) };
    },
    flow: () => {
      const d = box(40, 28, 280, 108);
      return { svg: svg(124, `${P(d)}${dots(d, 16, 4, 'dot big')}${bat(40, 68)}${T(160, 64, `${L('vFlow')} = I`, 'huge')}${T(160, 88, 'ampere (A)', 'mut')}`) };
    },
    resist: (p, rev) => {
      const d = box(40, 28, 280, 108);
      return { svg: svg(124, `${P(d)}${dots(d, 10, 9)}${bat(40, 68)}${res(160, 28, false, 'hi')}${rev ? T(160, 64, `${L('vSlows')}`, 'big') : Q(160, 70)}${T(160, 88, 'R = ohm (Ω)', 'mut')}`) };
    },
    conductor: (p, rev) => {
      const one = (x0, mat, on) => {
        const d = box(x0, 30, x0 + 120, 96);
        return `${P(d)}${on ? dots(d, 6, 4) : ''}${bat(x0, 63)}${bulb(x0 + 60, 30, on, 10)}<rect x="${x0 + 40}" y="88" width="40" height="16" rx="3" class="${mat}"/>`;
      };
      return {
        svg: svg(140, `${one(20, 'copper', rev)}${one(180, 'plastic', false)}
          ${rev ? `${T(80, 124, L('vCopper'), 'bold')}${T(240, 124, L('vPlastic'), 'bold')}${tick(140, 20)}${cross(300, 20)}` : `${Q(80, 70)}${Q(240, 70)}`}`),
      };
    },
    units: (p, rev) => {
      const rows = [['vVoltageQ', 'V', 'volt'], ['vCurrentQ', 'I', 'ampere (A)'], ['vResistanceQ', 'R', 'ohm (Ω)']];
      return {
        svg: svg(132, rows.map(([k, sym, unit], i) => {
          const y = 30 + i * 40;
          const hi = rev && sym === p.ask;
          return `${hi ? `<rect x="8" y="${y - 22}" width="304" height="34" rx="8" class="rowhi"/>` : ''}${T(20, y, L(k), 'bold', 'start')}${T(170, y, sym, 'big')}${rev ? T(250, y, unit, hi ? 'ok bold' : '') : Q(250, y + 2)}`;
        }).join('')),
      };
    },
    openClosed: (p, rev) => {
      const one = (x0, open, on) => {
        const d = box(x0, 30, x0 + 120, 96);
        return `${P(d)}${on ? dots(d, 6, 4) : ''}${bat(x0, 63)}${sw(x0 + 60, 30, open)}${bulb(x0 + 120, 63, on, 10)}`;
      };
      return {
        svg: svg(136, `${one(20, true, false)}${one(170, false, rev)}
          ${rev ? `${T(80, 124, L('vOpen'), 'bold')}${T(230, 124, L('vClosed'), 'bold')}${cross(100, 70)}${tick(250, 70)}` : `${Q(80, 72)}${Q(230, 72)}`}`),
      };
    },

    /* Level 3: Ohm's law */
    ohmIdea: () => {
      const mini = (x0, y0, cells, wide, dur, count) => {
        const d = box(x0, y0, x0 + 110, y0 + 56);
        const b = cells === 2 ? `${bat(x0, y0 + 17)}${bat(x0, y0 + 40)}` : bat(x0, y0 + 28);
        const r = wide ? `<rect x="${x0 + 30}" y="${y0 - 11}" width="50" height="22" rx="3" class="r hi"/>` : `<rect x="${x0 + 45}" y="${y0 - 6}" width="20" height="12" rx="2" class="r"/>`;
        return `${P(d)}${dots(d, count, dur)}${b}${r}`;
      };
      return {
        svg: svg(212, `${mini(20, 16, 1, false, 7, 6)}${T(150, 48, '→', 'huge')}${mini(190, 16, 2, false, 2.2, 10)}
          ${T(160, 98, L('vMorePush'), 'bold')}
          ${mini(20, 122, 1, false, 2.6, 8)}${T(150, 154, '→', 'huge')}${mini(190, 122, 1, true, 9, 5)}
          ${T(160, 205, L('vMoreR'), 'bold')}`),
      };
    },
    explorer: () => {
      const s = (c.state.ex = c.state.ex || { V: 6, R: 3 });
      return {
        svg: svg(132, `<path d="${box(40, 30, 280, 112)}" class="w"/><g id="exDots">${Array.from({ length: 12 }, () => '<circle r="3.4" class="dot"/>').join('')}</g>
          ${bat(40, 71)}${res(160, 30)}<circle id="exGlow" cx="280" cy="71" r="24" class="glow"/>${bulb(280, 71, false, 12)}
          <text id="exVl" x="60" y="76" class="lbl big" text-anchor="start"></text><text id="exRl" x="160" y="16" class="lbl big" text-anchor="middle"></text>
          <text id="exIl" x="258" y="76" class="lbl big ok" text-anchor="end"></text>`),
        html: `<div class="ex-ctl">
          <label><span>${esc(L('vVoltageQ'))} (V)</span><b id="exVv"></b><input id="exV" type="range" min="1" max="12" step="1" value="${s.V}"></label>
          <label><span>${esc(L('vResistanceQ'))} (R)</span><b id="exRv"></b><input id="exR" type="range" min="1" max="12" step="1" value="${s.R}"></label>
          <div class="ex-out" id="exOut"></div></div>`,
        cap: L('vBrighter'),
        mount: mountExplorer,
      };
    },
    triangle: () => {
      const k = c.state.tri || '';
      const f = { V: 'V = I × R', I: 'I = V ÷ R', R: 'R = V ÷ I' }[k] || 'V = I × R';
      const key = (ch, x, y) => `<g class="tri-key" data-tri="${ch}"><circle cx="${x}" cy="${y - 7}" r="24" class="tri-hit"/>${k === ch
        ? `<circle cx="${x}" cy="${y - 7}" r="19" class="tri-cover"/>${T(x, y, '?', 'huge')}`
        : T(x, y, ch, 'huge')}</g>`;
      return {
        svg: svg(156, `<path d="M160 8L256 148H64Z" class="tri"/>${ln(108, 84, 212, 84)}${ln(160, 84, 160, 148)}
          ${key('V', 160, 70)}${key('I', 122, 130)}${key('R', 198, 130)}`),
        html: `<div class="tri-out">${esc(f)}</div>`,
        cap: L('vTapLetter'),
        mount: (root) => root.querySelectorAll('[data-tri]').forEach((g) => g.addEventListener('click', () => {
          c.state.tri = c.state.tri === g.dataset.tri ? '' : g.dataset.tri;
          c.render();
        })),
      };
    },
    circuitVals: (p, rev) => {
      const d = box(30, 34, 200, 116);
      const lab = (k) => (k === p.ask ? (rev ? `${k} = ${n(p[k])} ${UNIT[k]}` : `${k} = ?`) : `${k} = ${n(p[k])} ${UNIT[k]}`);
      return {
        svg: svg(132, `${P(d)}${dots(d, 8, 5)}${bat(30, 75)}${res(115, 34)}${meter(200, 75, 'A')}
          ${T(52, 80, lab('V'), p.ask === 'V' && rev ? 'big ok' : 'big', 'start')}${T(115, 18, lab('R'), p.ask === 'R' && rev ? 'big ok' : 'big')}
          ${T(180, 80, lab('I'), p.ask === 'I' && rev ? 'big ok' : 'big', 'end')}${miniTri(266, 30, 82, rev ? p.ask : '')}`),
        cap: rev ? WORK[p.ask](p) : '',
      };
    },
    powerVals: (p, rev) => {
      const d = box(60, 34, 260, 116);
      const P0 = p.V * p.I;
      return {
        svg: svg(132, `${P(d)}${dots(d, 8, 4)}${bat(60, 75)}${meter(160, 34, 'A')}${bulb(260, 75, true, 13)}
          ${T(80, 80, `V = ${n(p.V)} V`, 'big', 'start')}${T(160, 14, `I = ${n(p.I)} A`, 'big')}
          ${T(236, 80, rev ? `P = ${n(P0)} W` : 'P = ?', rev ? 'big ok' : 'big', 'end')}`),
        cap: rev ? [p.lesson ? L('vPowerIdea') : '', `P = V × I = ${n(p.V)} × ${n(p.I)} = ${n(P0)} W`] : '',
      };
    },
    milli: (p, rev) => {
      const x0 = 20;
      const w = 280;
      const ticks = Array.from({ length: 11 }, (_, i) => ln(x0 + (w * i) / 10, 58, x0 + (w * i) / 10, i % 5 ? 66 : 72, 'w thin')).join('');
      const part = p.A ? `<rect x="${x0}" y="40" width="${Math.max(4, w * p.A)}" height="18" class="milli-hi"/>${P(`M${x0 + 3} 34V26H70`, 'arrow')}${T(74, 30, `${n(p.A)} A`, 'bold', 'start')}` : '';
      return {
        svg: svg(116, `<rect x="${x0}" y="40" width="${w}" height="18" rx="3" class="milli"/>${part}${ticks}
          ${T(x0, 90, '0', 'mut')}${T(x0 + w / 2, 90, '500 mA', 'mut')}${T(x0 + w, 90, '1000 mA', 'mut', 'end')}
          ${T(x0 + w, 30, '1 A', 'big', 'end')}
          ${p.A ? T(160, 110, rev ? `${n(p.A)} A = ${n(p.A * 1000)} mA` : `${n(p.A)} A = ? mA`, rev ? 'big ok' : 'big') : T(160, 110, '1 A = 1000 mA', 'big')}`),
        cap: p.A ? (rev ? `${n(p.A)} × 1000 = ${n(p.A * 1000)} mA` : '') : L('vMilli'),
      };
    },

    /* Level 4: circuits */
    series: () => {
      const d = box(30, 34, 290, 112);
      return { svg: svg(128, `${P(d)}${dots(d, 10, 5)}${bat(30, 73)}${bulb(125, 34, true)}${bulb(205, 34, true)}${T(160, 80, L('vOnePath'), 'big')}`), cap: 'R = R1 + R2' };
    },
    parallel: () => {
      const p1 = 'M30 24H180V124H30Z';
      const p2 = 'M30 24H270V124H30Z';
      return {
        svg: svg(136, `${P(p2)}${ln(180, 24, 180, 124)}${dots(p1, 6, 4)}${dots(p2, 7, 5)}${bat(30, 74)}${bulb(180, 74, true)}${bulb(270, 74, true)}${T(96, 80, L('vTwoPaths'), 'big')}`),
      };
    },
    ledCircuit: (p, rev) => {
      const d = box(30, 36, 290, 114);
      const show = rev || p.lesson;
      return {
        svg: svg(132, `${P(d)}${dots(d, 8, 5)}${bat(30, 75)}${res(160, 36, false, show ? 'hi' : '')}${led(290, 75, true)}
          ${T(160, 18, L('vResistor'), 'bold')}${show ? T(160, 66, L('vLimits'), 'ok bold') : Q(160, 72)}${T(270, 104, L('vLongLeg'), 'small', 'end')}`),
      };
    },
    seriesR: (p, rev) => {
      const d = box(30, 36, 290, 114);
      const tot = p.rs.reduce((a, b) => a + b, 0);
      const xs = p.rs.map((_, i) => 110 + i * 90);
      return {
        svg: svg(132, `${P(d)}${bat(30, 75)}${p.rs.map((r, i) => `${res(xs[i], 36)}${T(xs[i], 20, `${r} Ω`, 'bold')}`).join('')}
          ${T(160, 84, rev ? `R = ${n(tot)} Ω` : 'R = ?', rev ? 'huge ok' : 'huge')}`),
        cap: rev ? `${p.rs.join(' + ')} = ${n(tot)} Ω` : '',
      };
    },
    parallelR: (p, rev) => {
      const tot = 1 / p.rs.reduce((a, b) => a + 1 / b, 0);
      const xs = p.rs.map((_, i) => 160 + i * 80);
      const right = xs[xs.length - 1];
      return {
        svg: svg(136, `${P(`M30 24H${right}V124H30Z`)}${xs.slice(0, -1).map((x) => ln(x, 24, x, 124)).join('')}${bat(30, 74)}
          ${p.rs.map((r, i) => `${res(xs[i], 74, true)}${T(xs[i] + 14, 79, `${r} Ω`, 'bold', 'start')}`).join('')}
          ${T(92, 80, rev ? `R = ${n(tot)} Ω` : 'R = ?', rev ? 'big ok' : 'big')}`),
        cap: rev ? [L('vTwoPaths'), `1/R = ${p.rs.map((r) => '1/' + r).join(' + ')} → R = ${n(tot)} Ω`] : '',
      };
    },
    seriesBroken: (p, rev) => {
      const d = box(30, 36, 290, 114);
      return {
        svg: svg(140, `${P(d)}${bat(30, 75)}${bulb(100, 36, false)}${brokenBulb(160, 36)}${bulb(220, 36, false)}
          ${T(160, 70, L('vBroken'), 'red bold')}
          ${rev ? `${T(160, 98, L('vNoPath'), 'red bold')}${cross(100, 14, 8)}${cross(220, 14, 8)}` : `${Q(100, 22)}${Q(220, 22)}`}`),
      };
    },
    parallelV: (p, rev) => {
      const p1 = 'M30 24H160V124H30Z';
      const p2 = 'M30 24H250V124H30Z';
      const lab = rev ? `${n(p.V)} V` : '? V';
      return {
        svg: svg(150, `${P(p2)}${ln(160, 24, 160, 124)}${dots(p1, 5, 4)}${dots(p2, 6, 5)}${bat(30, 74)}${bulb(160, 74, true)}${bulb(250, 74, true)}
          ${T(58, 80, `${n(p.V)} V`, 'big', 'start')}${T(184, 79, lab, rev ? 'bold ok' : 'bold', 'start')}${T(274, 79, lab, rev ? 'bold ok' : 'bold', 'start')}
          ${rev ? T(205, 144, L('vSameV'), 'ok bold') : ''}`),
      };
    },

    /* Level 5: Ireland */
    ac: (p, rev) => {
      const show = rev || p.lesson;
      let d = 'M90 66';
      for (let x = 0; x <= 210; x += 3) d += `L${90 + x} ${(66 - 40 * Math.sin((x / 84) * Math.PI * 2)).toFixed(1)}`;
      return {
        svg: svg(128, `<path d="M20 52L48 28L76 52V100H20Z" class="dev"/><rect x="40" y="74" width="16" height="26" class="screen"/>
          ${T(48, 120, show ? '230 V' : '? V', show ? 'big ok' : 'big')}${ln(90, 66, 304, 66, 'w thin mut')}${P(d, 'wave')}${T(300, 120, '50 Hz', 'mut', 'end')}`),
        cap: show ? [L('vAcWave'), p.lesson ? '⚠ ' + L('vKnowledgeOnly') : ''] : '',
      };
    },
    wireColours: (p, rev) => {
      const rows = [['line', 'L', 'termLine', 'brown'], ['neutral', 'N', 'termNeutral', 'blue'], ['earth', '⏚', 'termEarth', 'gy']];
      const show = rev || p.lesson;
      return {
        svg: svg(136, rows.map(([id, mark, name, col], i) => {
          const y = 26 + i * 42;
          const hi = rev && id === p.ask;
          const line = !show ? ln(62, y, 200, y, 'wire grey') : col === 'gy' ? `${ln(62, y, 200, y, 'wire green')}${ln(62, y, 200, y, 'wire yellowdash')}` : ln(62, y, 200, y, `wire ${col}`);
          return `${hi ? `<rect x="8" y="${y - 19}" width="304" height="38" rx="8" class="rowhi"/>` : ''}<circle cx="38" cy="${y}" r="15" class="term-c"/>${T(38, y + 5, mark, 'big')}${line}${T(214, y + 5, c.L(name), 'bold', 'start')}${!show && id === p.ask ? Q(130, y - 8) : ''}`;
        }).join('')),
      };
    },
    mcbRcd: (p, rev) => {
      const show = rev || p.lesson;
      const dev = (x, test) => `<rect x="${x - 30}" y="14" width="60" height="70" rx="5" class="dev"/><rect x="${x - 8}" y="30" width="16" height="26" rx="3" class="rocker"/>${test ? `<circle cx="${x}" cy="70" r="6" class="node"/>${T(x, 74, 'T', 'tiny')}` : ''}`;
      const hi = rev && p.ask === 'rcd';
      return {
        svg: svg(132, `${hi ? '<rect x="180" y="6" width="100" height="122" rx="8" class="rowhi"/>' : ''}${dev(90, false)}${dev(230, true)}
          ${T(90, 102, show ? 'MCB' : '?', 'big')}${T(230, 102, show ? 'RCD' : '?', 'big')}
          ${show ? `${T(90, 122, L('vOverload'))}${T(230, 122, L('vLeak'), hi ? 'ok bold' : '')}` : ''}`),
      };
    },
    rules: (p, rev) => {
      const book = (x) => `<path d="M${x - 40} 16H${x + 34}a6 6 0 0 1 6 6V96H${x - 34}a6 6 0 0 1-6-6Z" class="book"/>${ln(x - 30, 96, x - 30, 16, 'w thin')}${T(x + 5, 52, 'I.S.', 'big')}${T(x + 5, 74, '10101', 'big')}`;
      if (p.lesson) {
        return {
          svg: svg(118, `${book(70)}${T(190, 38, 'Safe Electric', 'big', 'start')}${T(190, 56, L('vRegister'), '', 'start')}${T(190, 86, 'SOLAS', 'big', 'start')}${T(190, 104, L('vApprentice'), '', 'start')}`),
        };
      }
      return { svg: svg(124, `${book(160)}${rev ? T(160, 118, L('vRules'), 'ok bold') : Q(160, 118)}`) };
    },

    /* Level 6: tools and multimeter */
    meterV: (p, rev) => {
      const d = box(30, 30, 230, 90);
      return {
        svg: svg(148, `${P(d)}${dots(d, 6, 4)}${bat(30, 60)}${res(130, 30)}${meter(130, 124, 'V')}
          ${rev ? `${P('M122 112L110 40', 'lead red')}${P('M138 112L150 40', 'lead')}${tick(165, 124)}` : Q(165, 130)}`),
        cap: rev ? L('vAcross') : '',
      };
    },
    meterA: (p, rev) => {
      const d = box(30, 30, 290, 112);
      return {
        svg: svg(128, rev
          ? `${P(d)}${dots(d, 9, 4)}${bat(30, 71)}${res(130, 30)}${meter(290, 71, 'A')}${tick(260, 40)}`
          : `${P('M290 52V30H30V112H290V90', 'w')}${bat(30, 71)}${res(130, 30)}${meter(240, 71, 'A')}${Q(270, 76)}`),
        cap: rev ? L('vThrough') : '',
      };
    },
    meterR: (p, rev) => ({
      svg: svg(140, rev
        ? `${batH(75, 40)}${ln(45, 40, 64, 40)}${ln(86, 40, 105, 40)}${T(75, 76, L('vPowerOff'), 'small bold')}${cross(75, 100, 8)}
           ${ln(160, 40, 270, 40)}${res(215, 40)}${meter(215, 112, 'Ω')}${P('M207 100L195 50', 'lead red')}${P('M223 100L235 50', 'lead')}${tick(252, 112)}`
        : `${P(box(60, 40, 270, 96))}${bat(60, 68)}${res(165, 40)}${meter(165, 120, 'Ω')}${Q(200, 124)}`),
    }),
    tools: (p, rev) => {
      const pl = (x, jaw, spread, notch) => `${P(`M${x - 10} 96L${x} 54M${x + 10} 96L${x} 54`, 'handle')}${P(`M${x} 54L${x - spread} ${54 - jaw}M${x} 54L${x + spread} ${54 - jaw}`, 'jaw')}<circle cx="${x}" cy="54" r="3.5" class="node"/>${notch ? `<circle cx="${x}" cy="${54 - jaw * 0.6}" r="2.5" class="cut"/>` : ''}`;
      const driver = (x) => `<rect x="${x - 7}" y="66" width="14" height="32" rx="5" class="handle-fill"/>${ln(x, 66, x, 24, 'shaft')}`;
      const lab = (x, s) => { const w = s.split(' '); return w.length > 1 && s.length > 12 ? T(x, 114, w.slice(0, Math.ceil(w.length / 2)).join(' '), 'small') + T(x, 128, w.slice(Math.ceil(w.length / 2)).join(' '), 'small') : T(x, 114, s, 'small'); };
      if (p.ask) {
        return {
          svg: svg(128, `${ln(30, 64, 200, 64, 'insul')}${rev ? `${ln(200, 64, 240, 64, 'copperw')}${pl(205, 22, 6, true)}${T(160, 120, L('vStripper'), 'ok bold')}` : `${ln(200, 64, 240, 64, 'insul')}${Q(270, 70)}`}`),
        };
      }
      return { svg: svg(134, `${pl(42, 22, 6, true)}${lab(42, L('vStripper'))}${pl(122, 12, 7, false)}${lab(122, L('vCutters'))}${driver(202)}${lab(202, L('vScrewdriver'))}${pl(280, 34, 3, false)}${lab(280, L('vPliers'))}`) };
    },
    ledCalc: (p, rev) => {
      const d = box(30, 36, 290, 114);
      const vr = p.V - p.led;
      const i = vr / p.R;
      return {
        svg: svg(132, `${P(d)}${dots(d, 8, 5)}${bat(30, 75)}${res(150, 36)}${led(290, 75, true)}
          ${T(52, 80, `${n(p.V)} V`, 'big', 'start')}${T(150, 20, `${p.R} Ω`, 'big')}${T(270, 80, `${n(p.led)} V`, 'big', 'end')}
          ${T(160, 98, rev ? `I ≈ ${n(i * 1000, 1)} mA` : 'I = ?', rev ? 'big ok' : 'big')}`),
        cap: rev ? [`${n(p.V)} − ${n(p.led)} = ${n(vr)} V ${L('vOnResistor')}`, `I = ${n(vr)} ÷ ${p.R} ≈ ${n(i, 4)} A = ${n(i * 1000, 1)} mA`] : '',
      };
    },
  };

  /* ---------- explorer: live V, R → I ---------- */
  function mountExplorer(root) {
    const s = c.state.ex;
    const q = (id) => root.querySelector('#' + id);
    const dotsEl = q('exDots') ? [...q('exDots').children] : [];
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const x1 = 40, y1 = 30, x2 = 280, y2 = 112;
    const wv = x2 - x1, hv = y2 - y1, per = 2 * (wv + hv);
    const at = (d) => {
      d = ((d % per) + per) % per;
      if (d < wv) return [x1 + d, y1];
      if ((d -= wv) < hv) return [x2, y1 + d];
      if ((d -= hv) < wv) return [x2 - d, y2];
      return [x1, y2 - (d - wv)];
    };
    const update = () => {
      const I = s.V / s.R;
      q('exVv').textContent = `${s.V} V`;
      q('exRv').textContent = `${s.R} Ω`;
      q('exVl').textContent = `V = ${s.V} V`;
      q('exRl').textContent = `R = ${s.R} Ω`;
      q('exIl').textContent = `I = ${n(I, 2)} A`;
      q('exOut').textContent = `I = V ÷ R = ${s.V} ÷ ${s.R} = ${n(I, 2)} A`;
      q('exGlow').style.opacity = Math.min(1, I / 4).toFixed(2);
    };
    q('exV').addEventListener('input', (e) => { s.V = Number(e.target.value); update(); });
    q('exR').addEventListener('input', (e) => { s.R = Number(e.target.value); update(); });
    update();
    let pos = 0;
    let last = null;
    const frame = (time) => {
      if (!root.isConnected) return;
      const dt = last == null ? 0 : Math.min(0.05, (time - last) / 1000);
      last = time;
      if (!reduce) pos += Math.min(260, (s.V / s.R) * 30) * dt;
      dotsEl.forEach((el, i) => { const [x, y] = at(pos + (i * per) / dotsEl.length); el.setAttribute('cx', x.toFixed(1)); el.setAttribute('cy', y.toFixed(1)); });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  /* ---------- plans: which picture goes where ---------- */
  // Lesson cards: [lesson index or strings key, picture, params, extra caption key]
  const LESSONS = {
    1: [[0, 'noMains'], [1, 'switchOff'], [2, 'water'], [3, 'phone']],
    2: [['cardAnalogy', 'analogy'], [0, 'push'], [1, 'flow'], [2, 'resist'], [3, 'conductor']],
    3: [['cardOhmIdea', 'ohmIdea'], ['cardOhmTry', 'explorer'], [0, 'triangle', {}, 'cardOhmTriangle'],
      ['cardOhmExample', 'circuitVals', { V: 6, I: 3, R: 2, ask: 'I' }], [1, 'powerVals', { V: 12, I: 2, lesson: true }], [2, 'milli', {}]],
    4: [[0, 'series'], [1, 'parallel'], [2, 'ledCircuit', { lesson: true }]],
    5: [[0, 'ac', { lesson: true }], [1, 'wireColours', { lesson: true }], [2, 'mcbRcd', { lesson: true }], [3, 'rules', { lesson: true }]],
    6: [[0, 'practice'], [1, 'meterV'], [2, 'meterA'], [3, 'meterR'], [4, 'tools']],
  };
  const QUESTIONS = {
    1: [['switchOff'], ['fallenWire'], ['shock'], ['practice'], ['tester']],
    2: [['units', { ask: 'V' }], ['units', { ask: 'I' }], ['resist'], ['conductor'], ['openClosed']],
    3: [['circuitVals', { V: 9, I: 3, R: 3, ask: 'I' }], ['circuitVals', { V: 12, I: 2, R: 6, ask: 'V' }], ['circuitVals', { V: 12, I: 4, R: 3, ask: 'R' }],
      ['powerVals', { V: 6, I: 2 }], ['milli', { A: 0.02 }]],
    4: [['seriesR', { rs: [10, 20] }], ['parallelR', { rs: [10, 10] }], ['seriesBroken'], ['parallelV', { V: 4.5 }], ['ledCircuit']],
    5: [['ac'], ['wireColours', { ask: 'earth' }], ['wireColours', { ask: 'neutral' }], ['mcbRcd', { ask: 'rcd' }], ['rules']],
    6: [['meterV'], ['meterA'], ['meterR'], ['tools', { ask: 'stripper' }], ['ledCalc', { V: 4.5, led: 2, R: 330 }]],
  };

  /** Cards for a level: every content lesson appears once, plus extra explainer cards. */
  function cards(lv) {
    const plan = LESSONS[lv.id] || [];
    const out = plan.map(([src, vis, params, sub]) => ({ src, vis, params: params || {}, sub }));
    lv.lessons.forEach((_, i) => { if (!out.some((k) => k.src === i)) out.push({ src: i }); });
    return out;
  }
  const question = (levelId, qi) => {
    const e = (QUESTIONS[levelId] || [])[qi];
    return e ? { vis: e[0], params: e[1] || {} } : null;
  };

  /** HTML for one picture. Lessons always show the full picture (rev = true). */
  function figure(ctx, vis, params, rev) {
    c = ctx;
    const fn = V[vis];
    if (!fn) return '';
    const out = fn(params || {}, !!rev);
    const caps = [].concat(out.cap || []).filter(Boolean);
    return `<figure class="visual" data-vis="${vis}"${out.mount ? ' data-mount="1"' : ''}>${out.svg}${out.html || ''}${caps.length ? `<figcaption>${caps.map(esc).join('<br>')}</figcaption>` : ''}</figure>`;
  }
  /** Run interactive pictures after the page is drawn. */
  function mount(root, ctx) {
    c = ctx;
    root.querySelectorAll('figure[data-mount]').forEach((fig) => {
      const out = V[fig.dataset.vis]({}, true);
      if (out.mount) out.mount(fig);
    });
  }

  const interactive = (vis) => vis === 'explorer' || vis === 'triangle';
  return { cards, question, figure, mount, interactive, ids: Object.keys(V), LESSONS, QUESTIONS };
})();
