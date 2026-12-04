'use strict';
/* Spark Academy: all visible text comes from spark_content.json or strings.json ({en, it} pairs). */
(() => {
  const STORE_KEY = 'sparkAcademy.v1';
  const HEARTS = 3;
  const XP_FIRST = 10;
  const XP_REPLAY = 5;
  const STREAK_MILESTONES = [3, 5, 10];
  const OHM_SECONDS = 60;
  const R_VALUES = [10, 22, 47, 100, 220, 330, 470, 1000];
  const MINI_GAMES = [
    { id: 'ohm', title: 'ohmTitle', icon: 'Ω', after: 3 },
    { id: 'lab', title: 'labTitle', icon: '⚡', after: 4 },
    { id: 'wire', title: 'wireTitle', icon: '〰', after: 5 },
  ];
  const WIRES = [
    { id: 'brown', name: 'wireBrown', term: 'line' },
    { id: 'blue', name: 'wireBlue', term: 'neutral' },
    { id: 'gy', name: 'wireGY', term: 'earth' },
  ];
  const TERMS = [
    { id: 'line', name: 'termLine', mark: 'L' },
    { id: 'neutral', name: 'termNeutral', mark: 'N' },
    { id: 'earth', name: 'termEarth', mark: '⏚' },
  ];

  const app = document.getElementById('app');
  const langBtn = document.getElementById('langBtn');
  const toastEl = document.getElementById('toast');
  const modalEl = document.getElementById('modal');

  let C = null;            // spark_content.json
  let X = null;            // strings.json
  let S = defaults();      // saved progress
  let view = { name: 'map' };
  let run = null;          // current level attempt (in memory)
  let modal = null;
  let toast = null;
  let toastTimer = null;
  let timer = null;
  let streakPop = false;
  let drag = null;
  let suppressClick = 0; // time of the drop; swallows only the click that ends a drag

  /* ---------- storage ---------- */
  function defaults() {
    return { lang: 'en', xp: 0, streak: 0, levels: {}, missionDone: false, ohmBest: 0 };
  }
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      const s = Object.assign(defaults(), raw && typeof raw === 'object' ? raw : {});
      if (s.lang !== 'en' && s.lang !== 'it') s.lang = 'en';
      return s;
    } catch (e) {
      return defaults();
    }
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ }
  }

  /* ---------- text helpers ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const t = (o) => (o ? (o[S.lang] != null ? o[S.lang] : o.en) : '');
  function L(key, vars) {
    const o = (C.ui && C.ui[key]) || X[key];
    if (!o) { console.warn('Missing string:', key); return key; }
    let s = t(o);
    if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }
  const E = (key, vars) => esc(L(key, vars));
  const num = (n, d) => Number(n).toLocaleString(S.lang === 'it' ? 'it-IT' : 'en-IE', { maximumFractionDigits: d == null ? 2 : d });
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* ---------- level helpers ---------- */
  const getLevel = (id) => C.levels.find((l) => l.id === id);
  const levelIndex = (id) => C.levels.findIndex((l) => l.id === id);
  const levelRec = (id) => Object.assign({ passed: false, best: 0, stars: 0 }, S.levels[id]);
  function prevLevelId(id) { const i = levelIndex(id); return i > 0 ? C.levels[i - 1].id : null; }
  function isUnlocked(id) {
    const i = levelIndex(id);
    if (i < 0) return false;
    return i === 0 || levelRec(C.levels[i - 1].id).passed;
  }
  const lastLevelId = () => C.levels[C.levels.length - 1].id;
  const missionUnlocked = () => levelRec(lastLevelId()).passed;
  const badgeCount = () => C.levels.filter((l) => levelRec(l.id).passed).length;
  const starsFor = (score, total) => (score === total ? 3 : 2);
  const starsHtml = (n) => `<span class="stars" aria-label="${n}/3">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</span>`;
  const heartsHtml = (n) => `<span class="hearts-icons">${'♥'.repeat(Math.max(0, n))}${'♡'.repeat(HEARTS - Math.max(0, n))}</span>`;
  const level = () => getLevel(run.levelId);
  const visCtx = () => ({ L, t, num, esc, render, state: run ? run.vis : {} });

  function newRun(id) {
    const lv = getLevel(id);
    return {
      levelId: id,
      phase: 'lessons',
      card: 0,
      q: 0,
      orders: lv.questions.map((q) => shuffle(q.options.map((_, i) => i))),
      selected: null,
      checked: false,
      lastOk: false,
      score: 0,
      hearts: HEARTS,
      awarded: [],
      replay: levelRec(id).passed,
      xpGained: 0,
      notice: null,
      vis: {}, // state of interactive pictures (kept when the language changes)
    };
  }

  /* ---------- navigation ---------- */
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function go(name, extra) {
    stopTimer();
    view = Object.assign({ name }, extra || {});
    render();
    window.scrollTo(0, 0);
  }

  /* ---------- rendering ---------- */
  function render() {
    document.documentElement.lang = S.lang;
    document.title = t(C.appName);
    langBtn.textContent = L('langToggle');
    const screen = SCREENS[view.name] || SCREENS.map;
    app.innerHTML = screen();
    SparkVisuals.mount(app, visCtx());
    streakPop = false;
    renderModal();
    renderToast();
  }

  function hud() {
    return `<div class="hud">
      <span class="pill"><b>${S.xp}</b> ${E('xp')}</span>
      <span class="pill streak${streakPop ? ' pop' : ''}">🔥 <b>${S.streak}</b> ${E('streak')}</span>
      <span class="pill">🏅 <b>${badgeCount()}/${C.levels.length}</b> ${E('badges')}</span>
    </div>`;
  }
  const backBar = () => `<div class="topbar"><button type="button" class="back" data-act="home">← ${E('map')}</button></div>`;
  function levelHead(lv) {
    return `${backBar()}${hud()}<div class="lv-head"><small>${E('level')} ${lv.id}</small><h1>${esc(t(lv.title))}</h1></div>`;
  }

  const SCREENS = {
    map() {
      const levels = C.levels.map((lv) => {
        const rec = levelRec(lv.id);
        const open = isUnlocked(lv.id);
        const pct = Math.round((rec.best / lv.questions.length) * 100);
        return `<button type="button" class="level-card${open ? '' : ' locked'}${rec.passed ? ' passed' : ''}" data-act="openLevel" data-id="${lv.id}"${open ? '' : ' aria-disabled="true"'}>
          <span class="lv-num">${open ? lv.id : '🔒'}</span>
          <span class="lv-body">
            <span class="lv-label">${E('level')} ${lv.id}</span>
            <span class="lv-title">${esc(t(lv.title))}</span>
            ${open ? `<span class="bar"><span style="width:${pct}%"></span></span>` : `<span class="lock">${E('locked')}</span>`}
          </span>
          ${rec.passed ? starsHtml(rec.stars) : ''}
        </button>`;
      }).join('');

      const mOpen = missionUnlocked();
      const mission = `<button type="button" class="level-card mission${mOpen ? '' : ' locked'}${S.missionDone ? ' passed' : ''}" data-act="openMission"${mOpen ? '' : ' aria-disabled="true"'}>
        <span class="lv-num">${S.missionDone ? '🏆' : mOpen ? '💡' : '🔒'}</span>
        <span class="lv-body">
          <span class="lv-title">${esc(t(C.finalMission.title))}</span>
          ${mOpen ? '' : `<span class="lock">${E('unlockHint', { n: lastLevelId() })}</span>`}
        </span>
      </button>`;

      const minis = MINI_GAMES.map((g) => {
        const open = levelRec(g.after).passed;
        return `<button type="button" class="mini${open ? '' : ' locked'}" data-act="openMini" data-id="${g.id}"${open ? '' : ' aria-disabled="true"'}>
          <span class="mini-icon">${open ? g.icon : '🔒'}</span>
          <span class="mini-title">${E(g.title)}</span>
          ${open ? '' : `<span class="lock">${E('unlockHint', { n: g.after })}</span>`}
        </button>`;
      }).join('');

      const badges = C.levels.map((lv) => {
        const got = levelRec(lv.id).passed;
        return `<li class="badge${got ? ' got' : ''}"><span class="b-icon">${got ? '🏅' : '🔒'}</span><span>${esc(t(lv.badge))}</span></li>`;
      }).join('');

      return `<header class="app-head"><h1>⚡ ${esc(t(C.appName))}</h1></header>
        ${hud()}
        <section class="path">${levels}${mission}</section>
        <h2 class="section">${E('miniGames')}</h2>
        <section class="minis">${minis}</section>
        <h2 class="section">${E('badges')}</h2>
        <ul class="badges">${badges}</ul>
        <div class="actions center"><button type="button" class="btn ghost danger-text" data-act="askReset">${E('reset')}</button></div>
        <footer class="disclaimer">${E('disclaimer')}</footer>`;
    },

    run() {
      const lv = level();
      if (run.phase === 'lessons') return lessonScreen(lv);
      if (run.phase === 'quiz') return quizScreen(lv);
      return resultScreen(lv);
    },

    mission() {
      const m = C.finalMission;
      return `${backBar()}<h1 class="page-title">${esc(t(m.title))}</h1>
        <ol class="steps">${m.steps.map((s) => `<li>${esc(t(s))}</li>`).join('')}</ol>
        <label class="adult${S.missionDone ? ' done' : ''}">
          <input type="checkbox" data-act="mission"${S.missionDone ? ' checked' : ''}>
          <span>${E('parent')}</span>
        </label>
        ${S.missionDone ? `<div class="feedback ok"><b>🏆 ${E('missionDone')}</b></div>` : ''}`;
    },

    ohm() {
      const o = view.ohm;
      const unit = { V: 'V', I: 'A', R: 'Ω' };
      let body;
      if (o.phase === 'intro') {
        body = `<p>${E('ohmIntro')}</p><p class="muted">${E('best')}: <b>${S.ohmBest}</b></p>
          <div class="actions"><button type="button" class="btn primary" data-act="ohmStart">${E('start')}</button></div>`;
      } else if (o.phase === 'play') {
        const q = o.q;
        const given = ['V', 'I', 'R'].filter((k) => k !== q.unknown)
          .map((k) => `<span class="given">${k} = ${q[k]} ${unit[k]}</span>`).join('');
        const fb = o.fb
          ? `<div class="feedback ${o.fb.ok ? 'ok' : 'no'}"><b>${o.fb.ok ? E('correct') : E('wrong')}</b>${o.fb.ok ? '' : ` <span>${E('answerWas', { n: o.fb.ans + ' ' + o.fb.unit })}</span>`}</div>`
          : '';
        body = `<div class="quiz-meta"><span>${E('time')}: <b id="ohmTime">${ohmRemaining()}</b> s</span><span>${E('score')}: <b>${o.score}</b></span></div>
          <div class="bar timebar"><span id="ohmBar" style="width:${(ohmRemaining() / OHM_SECONDS) * 100}%"></span></div>
          <div class="formula">V = I × R</div>
          <div class="givens">${given}</div>
          <form id="ohmForm" class="ohm-form" autocomplete="off">
            <label for="ohmIn" class="ask">${q.unknown} =</label>
            <input id="ohmIn" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" value="${esc(o.input)}">
            <span class="unit">${unit[q.unknown]}</span>
            <button type="submit" class="btn primary">${E('check')}</button>
          </form>${fb}`;
      } else {
        body = `<h2>${E('timeUp')}</h2>
          <p class="big-num">${E('score')}: <b>${o.score}</b></p>
          <p class="muted">${E('best')}: <b>${S.ohmBest}</b></p>
          <div class="actions"><button type="button" class="btn primary" data-act="ohmStart">${E('retry')}</button></div>`;
      }
      return `${backBar()}<h1 class="page-title">${E('ohmTitle')}</h1><section class="card">${body}</section>`;
    },

    lab() {
      const l = view.lab;
      const vals = l.rs.map((i) => R_VALUES[i]);
      const total = l.mode === 'series' ? vals.reduce((a, b) => a + b, 0) : 1 / vals.reduce((a, b) => a + 1 / b, 0);
      const formula = l.mode === 'series' ? `R = ${vals.join(' + ')}` : `1/R = ${vals.map((v) => '1/' + v).join(' + ')}`;
      const seg = ['series', 'parallel'].map((m) =>
        `<button type="button" class="${l.mode === m ? 'on' : ''}" data-act="labMode" data-m="${m}" aria-pressed="${l.mode === m}">${E(m)}</button>`).join('');
      const rows = vals.map((v, i) => `<div class="rrow"><span class="rname">R${i + 1}</span>
          <button type="button" class="step" data-act="labStep" data-i="${i}" data-d="-1"${l.rs[i] === 0 ? ' disabled' : ''}>−</button>
          <b>${num(v, 0)} Ω</b>
          <button type="button" class="step" data-act="labStep" data-i="${i}" data-d="1"${l.rs[i] === R_VALUES.length - 1 ? ' disabled' : ''}>+</button></div>`).join('');
      return `${backBar()}<h1 class="page-title">${E('labTitle')}</h1>
        <p class="muted">${E('labIntro')}</p>
        <div class="seg" role="group">${seg}</div>
        <div class="card diagram">${labSvg(vals, l.mode)}</div>
        <div class="total"><small>${E('totalR')}</small><b id="labTotal">${num(total, 1)} Ω</b><code>${formula}</code></div>
        <div class="resistors">${rows}</div>
        <div class="actions split">
          <button type="button" class="btn ghost" data-act="labRemove"${vals.length <= 2 ? ' disabled' : ''}>${E('removeResistor')}</button>
          <button type="button" class="btn" data-act="labAdd"${vals.length >= 4 ? ' disabled' : ''}>${E('addResistor')}</button>
        </div>`;
    },

    wire() {
      const w = view.wire;
      const placedIds = Object.values(w.placed);
      const chip = (id) => {
        const def = WIRES.find((x) => x.id === id);
        return `<button type="button" class="chip wire-${id}${w.sel === id ? ' sel' : ''}" data-act="pickWire" data-wire="${id}"${w.checked ? ' disabled' : ''}><span class="sw"></span>${E(def.name)}</button>`;
      };
      const tray = w.order.filter((id) => !placedIds.includes(id)).map(chip).join('');
      const zoneOk = (tm) => { const id = w.placed[tm.id]; return !!id && WIRES.find((x) => x.id === id).term === tm.id; };
      const zones = TERMS.map((tm) => {
        const id = w.placed[tm.id];
        const st = w.checked ? (zoneOk(tm) ? ' ok' : ' bad') : '';
        return `<div class="term${st}${w.sel ? ' target' : ''}" data-act="dropWire" data-term="${tm.id}">
          <span class="mark">${tm.mark}</span><span class="tname">${E(tm.name)}</span>
          <span class="slot">${id ? chip(id) : ''}</span></div>`;
      }).join('');
      const allPlaced = placedIds.every(Boolean);
      const allOk = w.checked && TERMS.every(zoneOk);
      const fb = w.checked
        ? `<div class="feedback ${allOk ? 'ok' : 'no'}"><b>${allOk ? E('correct') : E('wrong')}</b>${allOk ? `<p>${esc(t(getLevel(5).lessons[1]))}</p>` : ''}</div>`
        : '';
      return `${backBar()}<h1 class="page-title">${E('wireTitle')}</h1>
        <p class="warn">⚠ ${esc(t(getLevel(1).lessons[0]))}</p>
        <p class="muted">${E('wireIntro')}</p>
        <div class="tray${w.sel ? ' target' : ''}" data-act="trayDrop" data-term="">${tray}</div>
        <div class="terms">${zones}</div>
        ${fb}
        <div class="actions">${w.checked
          ? `${allOk ? `<button type="button" class="btn ghost" data-act="home">${E('map')}</button>` : ''}<button type="button" class="btn primary" data-act="wireReset">${E('retry')}</button>`
          : `<button type="button" class="btn primary" data-act="wireCheck"${allPlaced ? '' : ' disabled'}>${E('check')}</button>`}</div>`;
    },
  };

  function lessonScreen(lv) {
    const list = SparkVisuals.cards(lv);
    const n = list.length;
    const i = Math.min(run.card, n - 1);
    const card = list[i];
    const text = typeof card.src === 'number' ? t(lv.lessons[card.src]) : L(card.src);
    const dots = list.map((_, k) => `<span class="dot${k === i ? ' on' : ''}"></span>`).join('');
    return `${levelHead(lv)}
      ${run.notice ? `<div class="notice">💔 ${E(run.notice)}</div>` : ''}
      <section class="card lesson"><div class="count">${i + 1} / ${n}</div>
        ${SparkVisuals.interactive(card.vis) ? `<p>${esc(text)}</p>` : ''}
        ${card.vis ? SparkVisuals.figure(visCtx(), card.vis, card.params, true) : ''}
        ${SparkVisuals.interactive(card.vis) ? '' : `<p>${esc(text)}</p>`}${card.sub ? `<p class="sub">${E(card.sub)}</p>` : ''}</section>
      <div class="dots">${dots}</div>
      <div class="actions">
        ${i > 0 ? `<button type="button" class="btn ghost" data-act="prevCard" aria-label="←">←</button>` : ''}
        ${i < n - 1
          ? `<button type="button" class="btn primary" data-act="nextCard">${E('next')}</button>`
          : `<button type="button" class="btn primary" data-act="startQuiz">${E('start')}</button>`}
      </div>`;
  }

  function quizScreen(lv) {
    const total = lv.questions.length;
    const qi = run.q;
    const q = lv.questions[qi];
    const done = qi + (run.checked ? 1 : 0);
    const qVis = SparkVisuals.question(lv.id, qi);
    const opts = run.orders[qi].map((oi, di) => {
      let cls = 'opt';
      if (run.selected === di) cls += ' sel';
      if (run.checked) {
        if (oi === q.answer) cls += ' right';
        else if (run.selected === di) cls += ' bad';
      }
      return `<button type="button" class="${cls}" data-act="pick" data-i="${di}"${run.checked ? ' disabled' : ''} aria-pressed="${run.selected === di}">${esc(t(q.options[oi]))}</button>`;
    }).join('');
    const fb = run.checked
      ? `<div class="feedback ${run.lastOk ? 'ok' : 'no'}" role="status"><b>${run.lastOk ? E('correct') : E('wrong')}</b><p>${esc(t(q.why))}</p></div>`
      : '';
    return `${levelHead(lv)}
      <div class="quiz-meta">
        <span class="hearts">${E('hearts')} ${heartsHtml(run.hearts)}</span>
        <span class="qcount">${qi + 1} / ${total}</span>
      </div>
      <div class="bar"><span style="width:${(done / total) * 100}%"></span></div>
      <h2 class="question">${esc(t(q.q))}</h2>
      ${qVis ? SparkVisuals.figure(visCtx(), qVis.vis, qVis.params, run.checked) : ''}
      <div class="options">${opts}</div>
      ${fb}
      <div class="actions">${run.checked
        ? `<button type="button" class="btn primary" data-act="next">${E('next')}</button>`
        : `<button type="button" class="btn primary" data-act="check"${run.selected == null ? ' disabled' : ''}>${E('check')}</button>`}</div>`;
  }

  function resultScreen(lv) {
    const total = lv.questions.length;
    const next = C.levels[levelIndex(lv.id) + 1];
    let primary;
    if (!run.passed) primary = `<button type="button" class="btn primary" data-act="retry">${E('retry')}</button>`;
    else if (next) primary = `<button type="button" class="btn primary" data-act="openLevel" data-id="${next.id}">${E('next')}</button>`;
    else primary = `<button type="button" class="btn primary" data-act="openMission">${esc(t(C.finalMission.title))}</button>`;
    return `${levelHead(lv)}
      <section class="card result ${run.passed ? 'pass' : 'fail'}">
        <h2>${run.passed ? E('complete') : E('levelFailed')}</h2>
        ${run.passed ? `<div class="big-stars">${starsHtml(starsFor(run.score, total))}</div>` : ''}
        <p class="big-num">${E('score')}: <b>${run.score} / ${total}</b></p>
        <p class="xp-gain">+${run.xpGained} ${E('xp')}</p>
        ${run.passed
          ? `<div class="badge-won"><span class="b-icon">🏅</span><span><small>${E('badgeEarned')}</small><b>${esc(t(lv.badge))}</b></span></div>`
          : `<p>${E('needPass', { n: lv.pass })}</p>`}
      </section>
      <div class="actions"><button type="button" class="btn ghost" data-act="home">${E('map')}</button>${primary}</div>`;
  }

  function labSvg(vals, mode) {
    const W = 320;
    const res = (cx, cy, v) => `<rect x="${cx - 26}" y="${cy - 10}" width="52" height="20" rx="4" class="r"/><text x="${cx}" y="${cy - 16}" class="rl">${num(v, 0)} Ω</text>`;
    if (mode === 'series') {
      const H = 80;
      const y = 50;
      const step = (W - 60) / vals.length;
      const parts = vals.map((v, i) => res(30 + step * (i + 0.5), y, v)).join('');
      return `<svg viewBox="0 0 ${W} ${H}" class="circuit" role="img" aria-label="${E('series')}">
        <line x1="10" y1="${y}" x2="${W - 10}" y2="${y}" class="w"/>${parts}
        <circle cx="10" cy="${y}" r="5" class="term-dot"/><circle cx="${W - 10}" cy="${y}" r="5" class="term-dot"/></svg>`;
    }
    const gap = 46;
    const top = 32;
    const H = top + gap * (vals.length - 1) + 24;
    const xl = 50;
    const xr = W - 50;
    const mid = top + (gap * (vals.length - 1)) / 2;
    const branches = vals.map((v, i) => {
      const y = top + gap * i;
      return `<line x1="${xl}" y1="${y}" x2="${xr}" y2="${y}" class="w"/>${res(W / 2, y, v)}`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="circuit" role="img" aria-label="${E('parallel')}">
      <line x1="${xl}" y1="${top}" x2="${xl}" y2="${top + gap * (vals.length - 1)}" class="w"/>
      <line x1="${xr}" y1="${top}" x2="${xr}" y2="${top + gap * (vals.length - 1)}" class="w"/>
      <line x1="10" y1="${mid}" x2="${xl}" y2="${mid}" class="w"/><line x1="${xr}" y1="${mid}" x2="${W - 10}" y2="${mid}" class="w"/>
      ${branches}
      <circle cx="10" cy="${mid}" r="5" class="term-dot"/><circle cx="${W - 10}" cy="${mid}" r="5" class="term-dot"/></svg>`;
  }

  function renderModal() {
    modalEl.innerHTML = modal === 'reset'
      ? `<div class="overlay"><div class="dialog" role="alertdialog" aria-modal="true">
          <p>${E('resetConfirm')}</p>
          <div class="actions"><button type="button" class="btn ghost" data-act="cancelReset">${E('cancel')}</button>
          <button type="button" class="btn danger" data-act="doReset">${E('reset')}</button></div></div></div>`
      : '';
  }
  function renderToast() {
    toastEl.className = toast ? 'show' + (toast.party ? ' party' : '') : '';
    toastEl.textContent = toast ? (toast.party ? '🔥 ' : '') + L(toast.key, toast.vars) : '';
  }
  function showToast(key, vars, party) {
    toast = { key, vars, party: !!party };
    renderToast();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast = null; renderToast(); }, 2000);
  }

  /* ---------- quiz flow ---------- */
  function finish() {
    const lv = level();
    const total = lv.questions.length;
    const passed = (run.score / total) * 100 >= lv.pass;
    const rec = levelRec(lv.id);
    rec.best = Math.max(rec.best, run.score);
    if (passed) { rec.passed = true; rec.stars = Math.max(rec.stars, starsFor(run.score, total)); }
    S.levels[lv.id] = rec;
    run.phase = 'result';
    run.passed = passed;
    save();
    go('run');
  }

  /* ---------- mini-games ---------- */
  function ohmQuestion(prev) {
    let q;
    do {
      const I = rand(1, 12);
      const R = rand(1, 12);
      q = { V: I * R, I, R, unknown: ['V', 'I', 'R'][rand(0, 2)] };
    } while (prev && q.I === prev.I && q.R === prev.R && q.unknown === prev.unknown);
    return q;
  }
  const ohmRemaining = () => Math.max(0, Math.ceil((view.ohm.endsAt - Date.now()) / 1000));
  function ohmTick() {
    const o = view.ohm;
    if (!o || o.phase !== 'play') return stopTimer();
    const r = ohmRemaining();
    const el = document.getElementById('ohmTime');
    const bar = document.getElementById('ohmBar');
    if (el) el.textContent = r;
    if (bar) bar.style.width = (r / OHM_SECONDS) * 100 + '%';
    if (r <= 0) {
      stopTimer();
      o.phase = 'over';
      if (o.score > S.ohmBest) { S.ohmBest = o.score; save(); }
      render();
    }
  }
  function focusOhm() { const el = document.getElementById('ohmIn'); if (el) el.focus(); }
  function ohmAnswer() {
    const o = view.ohm;
    if (!o || o.phase !== 'play' || ohmRemaining() <= 0) return;
    const raw = o.input.trim();
    if (raw === '') return;
    const unit = { V: 'V', I: 'A', R: 'Ω' }[o.q.unknown];
    const ans = o.q[o.q.unknown];
    const ok = Number(raw) === ans;
    if (ok) o.score++;
    o.fb = { ok, ans, unit };
    o.q = ohmQuestion(o.q);
    o.input = '';
    render();
    focusOhm();
  }

  function placeWire(id, term) {
    const w = view.wire;
    for (const k in w.placed) if (w.placed[k] === id) w.placed[k] = null;
    if (term) w.placed[term] = id;
    w.sel = null;
  }

  const INIT_MINI = {
    ohm: () => ({ ohm: { phase: 'intro', score: 0, endsAt: 0, q: null, input: '', fb: null } }),
    lab: () => ({ lab: { mode: 'series', rs: [3, 4] } }),
    wire: () => ({ wire: { order: shuffle(WIRES.map((w) => w.id)), placed: { line: null, neutral: null, earth: null }, sel: null, checked: false } }),
  };

  /* ---------- actions ---------- */
  const A = {
    lang() { S.lang = S.lang === 'en' ? 'it' : 'en'; save(); render(); },
    home() { run = null; go('map'); },
    openLevel(d) {
      const id = Number(d.id);
      if (!isUnlocked(id)) return showToast('unlockHint', { n: prevLevelId(id) });
      run = newRun(id);
      go('run');
    },
    prevCard() { if (run && run.card > 0) { run.card--; render(); } },
    nextCard() { if (run && run.card < SparkVisuals.cards(level()).length - 1) { run.card++; render(); } },
    startQuiz() { if (!run) return; run.phase = 'quiz'; run.notice = null; go('run'); },
    pick(d) { if (!run || run.phase !== 'quiz' || run.checked) return; run.selected = Number(d.i); render(); },
    check() {
      if (!run || run.phase !== 'quiz' || run.checked || run.selected == null) return;
      const qi = run.q;
      const q = level().questions[qi];
      const ok = run.orders[qi][run.selected] === q.answer;
      run.checked = true;
      run.lastOk = ok;
      if (ok) {
        run.score++;
        S.streak++;
        if (!run.awarded.includes(qi)) {
          const xp = run.replay ? XP_REPLAY : XP_FIRST;
          run.awarded.push(qi);
          S.xp += xp;
          run.xpGained += xp;
        }
        if (STREAK_MILESTONES.includes(S.streak)) { streakPop = true; showToast('streakToast', { n: S.streak }, true); }
      } else {
        run.hearts--;
        S.streak = 0;
      }
      save();
      render();
    },
    next() {
      if (!run || run.phase !== 'quiz' || !run.checked) return;
      if (run.hearts <= 0) {
        run = newRun(run.levelId);
        run.notice = 'outOfHearts';
        return go('run');
      }
      if (run.q < level().questions.length - 1) {
        run.q++;
        run.selected = null;
        run.checked = false;
        return go('run');
      }
      finish();
    },
    retry() { if (run) A.openLevel({ id: run.levelId }); },
    openMission() {
      if (!missionUnlocked()) return showToast('unlockHint', { n: lastLevelId() });
      run = null;
      go('mission');
    },
    mission(d, el) { if (!missionUnlocked()) return; S.missionDone = !!el.checked; save(); render(); },
    openMini(d) {
      const g = MINI_GAMES.find((m) => m.id === d.id);
      if (!g) return;
      if (!levelRec(g.after).passed) return showToast('unlockHint', { n: g.after });
      go(g.id, INIT_MINI[g.id]());
    },
    askReset() { modal = 'reset'; renderModal(); },
    cancelReset() { modal = null; renderModal(); },
    doReset() {
      const lang = S.lang;
      S = defaults();
      S.lang = lang;
      save();
      modal = null;
      run = null;
      go('map');
    },
    ohmStart() {
      const o = view.ohm;
      Object.assign(o, { phase: 'play', score: 0, endsAt: Date.now() + OHM_SECONDS * 1000, q: ohmQuestion(null), input: '', fb: null });
      render();
      stopTimer();
      timer = setInterval(ohmTick, 250);
      focusOhm();
    },
    labMode(d) { view.lab.mode = d.m === 'parallel' ? 'parallel' : 'series'; render(); },
    labStep(d) {
      const i = Number(d.i);
      const l = view.lab;
      l.rs[i] = Math.min(R_VALUES.length - 1, Math.max(0, l.rs[i] + Number(d.d)));
      render();
    },
    labAdd() { const l = view.lab; if (l.rs.length < 4) { l.rs.push(3); render(); } },
    labRemove() { const l = view.lab; if (l.rs.length > 2) { l.rs.pop(); render(); } },
    pickWire(d) {
      const w = view.wire;
      if (w.checked) return;
      w.sel = w.sel === d.wire ? null : d.wire;
      render();
    },
    dropWire(d) { const w = view.wire; if (!w.checked && w.sel) { placeWire(w.sel, d.term); render(); } },
    trayDrop() { const w = view.wire; if (!w.checked && w.sel) { placeWire(w.sel, null); render(); } },
    wireCheck() { const w = view.wire; if (Object.values(w.placed).every(Boolean)) { w.checked = true; w.sel = null; render(); } },
    wireReset() { go('wire', INIT_MINI.wire()); },
  };

  /* ---------- events ---------- */
  document.addEventListener('click', (e) => {
    if (!C) return;
    if (suppressClick) {
      const recent = Date.now() - suppressClick < 1000;
      suppressClick = 0;
      if (recent) return;
    }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = A[el.dataset.act];
    if (fn) fn(el.dataset, el, e);
  });
  document.addEventListener('submit', (e) => {
    if (e.target.id === 'ohmForm') { e.preventDefault(); ohmAnswer(); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'ohmIn' && view.ohm) {
      e.target.value = e.target.value.replace(/[^0-9]/g, '');
      view.ohm.input = e.target.value;
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal) A.cancelReset();
  });

  // Drag and drop for Wire match (pointer events: works with touch and mouse).
  document.addEventListener('pointerdown', (e) => {
    suppressClick = 0; // a new press: the next click is a real tap
    if (view.name !== 'wire') return;
    const chipEl = e.target.closest('.chip[data-wire]');
    if (!chipEl || chipEl.disabled) return;
    drag = { id: chipEl.dataset.wire, x: e.clientX, y: e.clientY, ghost: null, src: chipEl };
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.ghost = drag.src.cloneNode(true);
      drag.ghost.classList.add('ghost');
      document.body.appendChild(drag.ghost);
      drag.src.classList.add('dragging');
    }
    drag.ghost.style.left = e.clientX + 'px';
    drag.ghost.style.top = e.clientY + 'px';
    document.querySelectorAll('.term.hover').forEach((z) => z.classList.remove('hover'));
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const zone = under && under.closest('.term');
    if (zone) zone.classList.add('hover');
    e.preventDefault();
  }, { passive: false });
  function endDrag(e, cancelled) {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.ghost) return;
    d.ghost.remove();
    suppressClick = Date.now();
    if (!cancelled) {
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const zone = under && under.closest('[data-term]');
      if (zone) placeWire(d.id, zone.dataset.term || null);
    }
    render();
  }
  document.addEventListener('pointerup', (e) => endDrag(e, false));
  document.addEventListener('pointercancel', (e) => endDrag(e, true));

  /* ---------- start ---------- */
  const getJson = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
  Promise.all([getJson('spark_content.json'), getJson('strings.json')])
    .then(([content, strings]) => {
      C = content;
      X = strings;
      S = load();
      render();
    })
    .catch((err) => {
      console.error(err);
      // Content could not load, so no language data exists yet: show both languages.
      app.innerHTML = '<p class="error">Could not load content. Serve this folder from a web server.<br>Impossibile caricare i contenuti. Apri la cartella da un server web.</p>';
    });
})();
