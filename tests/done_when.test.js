/* Spark Academy: browser tests for the brief's "Done when" list and game rules.
 * Run: node tests/done_when.test.js   (needs Playwright + Chromium; starts its own static server)
 */
'use strict';
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const PORT = 8765 + Math.floor(Math.random() * 1000);
const URL = `http://127.0.0.1:${PORT}/index.html`;
const SHOTS = process.env.SHOTS || '';
const content = JSON.parse(fs.readFileSync(path.join(ROOT, 'spark_content.json'), 'utf8'));
const strings = JSON.parse(fs.readFileSync(path.join(ROOT, 'strings.json'), 'utf8'));
const questions = content.levels.flatMap((l) => l.questions);

let failures = 0;
let passes = 0;
function ok(cond, msg) {
  if (cond) { passes++; console.log('  ✓ ' + msg); } else { failures++; console.log('  ✗ ' + msg); }
}
function section(name) { console.log('\n' + name); }

/* All {en, it} pairs in both files. */
function pairs() {
  const out = [];
  const walk = (o) => {
    if (o && typeof o === 'object') {
      if (typeof o.en === 'string' && typeof o.it === 'string') out.push(o);
      Object.values(o).forEach(walk);
    }
  };
  walk(content); walk(strings);
  return out;
}
const PAIRS = pairs();
const words = (s) => s.match(/\p{L}+/gu) || [];
const VOCAB = {
  en: new Set(PAIRS.flatMap((p) => words(p.en.toLowerCase()))),
  it: new Set(PAIRS.flatMap((p) => words(p.it.toLowerCase()))),
};
/* English-only phrases that must never show in Italian mode (and vice versa). */
function onlyIn(lang) {
  const other = lang === 'en' ? 'it' : 'en';
  return PAIRS.map((p) => p[lang]).filter((s, i) => s !== PAIRS[i][other])
    .flatMap((s) => s.split(/\{\w+\}/)).map((s) => s.trim()).filter((s) => s.length >= 3)
    .filter((s) => !PAIRS.some((p) => p[other].includes(s)));
}
const ONLY = { en: onlyIn('en'), it: onlyIn('it') };

/* Every visible word must belong to the current language's vocabulary. */
async function strayWords(page, lang) {
  const text = await page.evaluate(() => document.body.innerText + ' ' + document.title + ' '
    + [...document.querySelectorAll('svg text')].map((t) => t.textContent).join(' '));
  const stray = [...new Set(words(text).filter((w) => w.length > 1 && !VOCAB[lang].has(w.toLowerCase())))];
  const other = lang === 'en' ? 'it' : 'en';
  const leaked = ONLY[other].filter((s) => text.includes(s));
  return { stray, leaked };
}
async function languageClean(page, lang, label) {
  const { stray, leaked } = await strayWords(page, lang);
  ok(stray.length === 0 && leaked.length === 0,
    `${label}: every visible word is ${lang.toUpperCase()}` + (stray.length || leaked.length ? ` (stray: ${stray.join(', ')} | leaked: ${leaked.join(' / ')})` : ''));
}
async function noOverflow(page, label) {
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth }));
  ok(r.sw <= r.w, `${label}: no sideways scroll at ${r.w}px (content ${r.sw}px)`);
}
async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: true });
}

const lang = (page) => page.evaluate(() => document.documentElement.lang);
const xp = (page) => page.evaluate(() => Number(document.querySelector('.hud .pill b').textContent));
const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sparkAcademy.v1') || '{}'));

async function currentQuestion(page) {
  const l = await lang(page);
  const text = await page.textContent('.question');
  const q = questions.find((x) => x.q[l] === text);
  if (!q) throw new Error('Unknown question on screen: ' + text);
  return { q, l };
}
/* Returns the option indices (into content order) as displayed. */
async function displayedOrder(page) {
  const { q, l } = await currentQuestion(page);
  const opts = await page.$$eval('.opt', (els) => els.map((e) => e.textContent));
  return opts.map((o) => q.options.findIndex((x) => x[l] === o));
}
async function select(page, correct) {
  const { q } = await currentQuestion(page);
  const order = await displayedOrder(page);
  const di = correct ? order.indexOf(q.answer) : order.findIndex((oi) => oi !== q.answer);
  await page.click(`.opt[data-i="${di}"]`);
  return di;
}
async function answer(page, correct) {
  await select(page, correct);
  await page.click('[data-act=check]');
  await page.click('[data-act=next]');
}
async function openLevel(page, id) {
  await page.click(`.level-card[data-id="${id}"]`, { force: true }); // force: locked cards are aria-disabled but still tappable
}
async function skipLessons(page) {
  while (await page.$('[data-act=nextCard]')) await page.click('[data-act=nextCard]');
  await page.click('[data-act=startQuiz]');
}
/* pattern: string of 'c' / 'w' per question. */
async function playLevel(page, id, pattern) {
  await openLevel(page, id);
  await skipLessons(page);
  for (const ch of pattern) await answer(page, ch === 'c');
}
async function home(page) { await page.click('[data-act=home]'); }
async function level2Locked(page) {
  await openLevel(page, 2);
  return !(await page.$('.question, .lesson')) && !!(await page.$('.path'));
}

async function main() {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });

  try {
    await page.goto(URL);
    await page.waitForSelector('.path');

    section('Content');
    ok(PAIRS.every((p) => p.en.trim() && p.it.trim()), `all ${PAIRS.length} strings have English and Italian`);
    ok(content.levels.length === 6 && content.levels.every((l) => l.questions.length === 5), '6 levels × 5 questions');

    section('Start state + Italiano button');
    ok((await page.textContent('#langBtn')) === 'Italiano', 'button reads "Italiano"');
    const box = await page.locator('#langBtn').boundingBox();
    ok(box.x + box.width > 390 - 20 && box.y < 20, 'button is fixed at the top right');
    await languageClean(page, 'en', 'Map (EN)');
    await noOverflow(page, 'Map');
    await shot(page, '01-map-en');

    section('Done when: Level 2 cannot be opened until Level 1 is 5/5');
    ok(await level2Locked(page), 'fresh start: tapping Level 2 stays on the map');
    await playLevel(page, 1, 'wcccc');
    ok((await page.textContent('.result h2')) === strings.levelFailed.en, '4/5 on Level 1 is a fail (100% needed)');
    ok((await page.textContent('.big-num b')) === '4 / 5', 'result shows 4 / 5');
    await shot(page, '02-result-fail');
    await home(page);
    ok(await level2Locked(page), 'after 4/5: Level 2 still locked');
    ok(await page.evaluate(() => {
      const card = document.querySelector('.level-card[data-id="2"]');
      return card.classList.contains('locked') && card.textContent.includes('Locked');
    }), 'Level 2 card shows "Locked"');

    section('XP and hearts');
    ok((await xp(page)) === 40, `first run: 10 XP per correct answer (4 correct → ${await xp(page)})`);
    await openLevel(page, 1);
    await skipLessons(page);
    ok((await page.textContent('.hearts')).includes('♥♥♥'), 'level starts with 3 hearts');
    await answer(page, false);
    ok((await page.textContent('.hearts')).includes('♥♥♡'), 'wrong answer costs one heart');
    await answer(page, true);
    await answer(page, false);
    await select(page, false);
    await page.click('[data-act=check]');
    ok((await page.textContent('.feedback p')).length > 0, 'explanation shown after a wrong answer');
    ok(!!(await page.$('.opt.right')), 'correct option is highlighted');
    await page.click('[data-act=next]');
    ok(!!(await page.$('.lesson')) && !!(await page.$('.notice')), 'zero hearts: lessons shown again with a notice');
    ok((await page.textContent('.lesson .count')).startsWith('1 /'), 'level restarts at the first lesson');
    await shot(page, '03-out-of-hearts');
    ok((await xp(page)) === 50, 'correct answer in a failed run still earned 10 XP');
    await skipLessons(page);
    ok((await page.textContent('.hearts')).includes('♥♥♥'), 'hearts refilled after restart');
    ok((await page.textContent('.qcount')) === '1 / 5', 'restart is at question 1');
    await home(page);

    section('Pass Level 1 with 5/5');
    const before = await xp(page);
    await playLevel(page, 1, 'ccccc');
    ok((await page.textContent('.result h2')) === content.ui.complete.en, 'shows "Level complete"');
    ok((await page.textContent('.big-stars')).trim() === '★★★', '5/5 = 3 stars');
    ok((await page.textContent('.badge-won b')) === content.levels[0].badge.en, 'Safety Guardian badge awarded');
    ok((await xp(page)) - before === 50, '+50 XP for 5 correct on first pass');
    await shot(page, '04-result-pass');
    await home(page);
    await openLevel(page, 2);
    ok(!!(await page.$('.lesson')), 'Level 2 now opens');
    await home(page);

    section('Replay XP + streak');
    const b2 = await xp(page);
    await playLevel(page, 1, 'ccccc');
    ok((await xp(page)) - b2 === 25, 'replay: 5 XP per correct answer');
    const s = await store(page);
    ok(s.streak >= 10, `streak counts correct answers in a row (${s.streak})`);
    await home(page);
    // Streak animation at 3
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('sparkAcademy.v1')); s.streak = 0; localStorage.setItem('sparkAcademy.v1', JSON.stringify(s)); });
    await page.reload(); await page.waitForSelector('.path');
    await openLevel(page, 1); await skipLessons(page);
    await answer(page, true); await answer(page, true);
    await select(page, true); await page.click('[data-act=check]');
    ok(await page.$eval('.pill.streak', (e) => e.classList.contains('pop')), 'streak pill animates at 3');
    ok((await page.textContent('#toast')).includes(strings.streakToast.en.replace('{n}', '3')), 'streak toast at 3');
    ok((await page.$$('.feedback')).length === 1, 'one explanation per answer');
    await home(page);

    section('Done when: tapping Italiano mid-question changes every word and loses nothing');
    await openLevel(page, 2); await skipLessons(page);
    await answer(page, false);           // hearts 2
    await answer(page, true);            // score 1
    const selDi = await select(page, true); // selected, not checked
    const snap = async () => ({
      q: await page.$eval('.question', (e) => e.textContent),
      order: await displayedOrder(page),
      sel: await page.$eval('.opt.sel', (e) => e.dataset.i),
      hearts: await page.$eval('.hearts-icons', (e) => e.textContent),
      count: await page.textContent('.qcount'),
      bar: await page.$eval('.bar > span', (e) => e.style.width),
      xp: await xp(page),
    });
    const en1 = await snap();
    const xpBefore = en1.xp;
    await page.click('#langBtn');
    const it1 = await snap();
    const qObj = questions.find((x) => x.q.en === en1.q);
    ok(it1.q === qObj.q.it, 'question text switched to Italian');
    ok(JSON.stringify(it1.order) === JSON.stringify(en1.order), 'answer order kept');
    ok(it1.sel === String(selDi), 'selected answer kept');
    ok(it1.hearts === en1.hearts && en1.hearts === '♥♥♡', 'hearts kept');
    ok(it1.count === en1.count && it1.count === '3 / 5', 'question number kept');
    ok(it1.bar === en1.bar, 'progress bar kept');
    ok(it1.xp === xpBefore, 'XP kept');
    ok((await page.textContent('#langBtn')) === 'English', 'button now reads "English"');
    ok((await lang(page)) === 'it', '<html lang> is "it"');
    await languageClean(page, 'it', 'Question (IT, unchecked)');
    await shot(page, '05-question-it');
    await page.click('[data-act=check]');
    await languageClean(page, 'it', 'Question (IT, feedback)');
    await page.click('#langBtn');
    await languageClean(page, 'en', 'Question (EN, feedback after switching back)');
    ok((await page.$eval('.feedback p', (e) => e.textContent)) === qObj.why.en, 'explanation switches back to English');
    await page.click('#langBtn');
    await page.click('[data-act=next]');
    await answer(page, true); await answer(page, true);
    ok((await page.textContent('.result h2')) === content.ui.complete.it, 'Level 2 passed at 4/5 (80%), result in Italian');
    ok((await page.textContent('.big-stars')).trim() === '★★☆', '4/5 = 2 stars');
    await languageClean(page, 'it', 'Result (IT)');
    await home(page);

    section('Italian sweep: play Levels 3–6 and visit every screen');
    await languageClean(page, 'it', 'Map (IT)');
    await shot(page, '06-map-it');
    await openLevel(page, 3);
    await languageClean(page, 'it', 'Lesson (IT)');
    await noOverflow(page, 'Lesson');
    await home(page);
    for (const id of [3, 4, 5, 6]) await (async () => { await playLevel(page, id, 'ccccc'); await home(page); })();
    ok((await store(page)).levels['6'].passed, 'all 6 levels passed');
    await page.click('[data-act=openMission]');
    await languageClean(page, 'it', 'Final Mission (IT)');
    await noOverflow(page, 'Final Mission');
    ok((await page.textContent('.adult span')) === content.ui.parent.it, 'adult tick box present');
    await page.click('.adult input');
    ok((await store(page)).missionDone === true, 'adult tick saved');
    await shot(page, '07-mission-it');
    await home(page);
    await page.click('[data-act=askReset]');
    await languageClean(page, 'it', 'Reset dialog (IT)');
    await page.click('[data-act=cancelReset]');

    section('Pictures: every lesson card and question (Italian, then English)');
    for (const l of ['it', 'en']) {
      if ((await lang(page)) !== l) await page.click('#langBtn');
      for (const lv of content.levels) {
        const issues = [];
        await openLevel(page, lv.id);
        for (let k = 1; ; k++) {
          if (!(await page.$('.lesson figure.visual svg'))) issues.push(`lesson card ${k} has no picture`);
          const sw = await strayWords(page, l);
          if (sw.stray.length || sw.leaked.length) issues.push(`card ${k} words: ${sw.stray.concat(sw.leaked).join(', ')}`);
          if (!(await page.$('[data-act=nextCard]'))) break;
          await page.click('[data-act=nextCard]');
        }
        await page.click('[data-act=startQuiz]');
        for (let i = 0; i < lv.questions.length; i++) {
          const q = lv.questions[i];
          if (!(await page.$('.visual svg'))) issues.push(`Q${i + 1} has no picture`);
          const visText = await page.$eval('.visual', (f) => f.textContent);
          const right = q.options[q.answer][l];
          if (right.length >= 3 && new RegExp(`(^|[^\\p{L}])${right.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'u').test(visText)) issues.push(`Q${i + 1} picture gives away "${right}"`);
          const before = await page.$eval('.visual', (f) => f.innerHTML);
          await select(page, true);
          await page.click('[data-act=check]');
          if (!(await page.$('.visual svg'))) issues.push(`Q${i + 1} picture missing after Check`);
          if ((await page.$eval('.visual', (f) => f.innerHTML)) === before && lv.id !== 2) issues.push(`Q${i + 1} picture does not explain after Check`);
          const sw = await strayWords(page, l);
          if (sw.stray.length || sw.leaked.length) issues.push(`Q${i + 1} words: ${sw.stray.concat(sw.leaked).join(', ')}`);
          if (l === 'it' && lv.id === 3 && i === 0) await shot(page, '11-ohm-question-after-it');
          await page.click('[data-act=next]');
        }
        await noOverflow(page, `Level ${lv.id} result (${l})`);
        ok(issues.length === 0, `Level ${lv.id} (${l}): pictures on all cards and questions, no giveaways, all words ${l.toUpperCase()}` + (issues.length ? ` → ${issues.join(' | ')}` : ''));
        await home(page);
      }
    }

    section("Ohm's law explorer and triangle");
    await page.click('#langBtn'); // to Italian
    await openLevel(page, 3);
    await page.click('[data-act=nextCard]');
    ok(!!(await page.$('#exV')) && !!(await page.$('#exR')), 'card 2 has voltage and resistance sliders');
    const setRange = (id, v) => page.$eval('#' + id, (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await setRange('exV', 12); await setRange('exR', 4);
    ok((await page.textContent('#exOut')) === 'I = V ÷ R = 12 ÷ 4 = 3 A', '12 V and 4 Ω → I = 3 A');
    await setRange('exR', 8);
    ok((await page.textContent('#exOut')) === 'I = V ÷ R = 12 ÷ 8 = 1,5 A', '12 V and 8 Ω → 1,5 A (Italian comma)');
    const g1 = Number(await page.$eval('#exGlow', (e) => e.style.opacity));
    await setRange('exR', 2);
    const g2 = Number(await page.$eval('#exGlow', (e) => e.style.opacity));
    ok(g2 > g1, `less resistance → brighter bulb (${g1} → ${g2})`);
    const cx1 = await page.$eval('#exDots circle', (e) => e.getAttribute('cx'));
    await page.waitForTimeout(300);
    const cx2 = await page.$eval('#exDots circle', (e) => e.getAttribute('cx'));
    ok(cx1 !== cx2, 'current dots move');
    await shot(page, '12-explorer-it');
    await page.click('#langBtn');
    ok((await page.inputValue('#exV')) === '12' && (await page.inputValue('#exR')) === '2', 'switching language keeps the slider settings');
    ok((await page.textContent('#exOut')) === 'I = V ÷ R = 12 ÷ 2 = 6 A', 'result still shown after switching');
    await languageClean(page, 'en', 'Explorer (EN)');
    await noOverflow(page, 'Explorer');
    await page.click('[data-act=nextCard]');
    await page.click('[data-tri="I"]');
    ok((await page.textContent('.tri-out')) === 'I = V ÷ R', 'tap I on the triangle → I = V ÷ R');
    await page.click('[data-tri="R"]');
    ok((await page.textContent('.tri-out')) === 'R = V ÷ I', 'tap R → R = V ÷ I');
    await page.click('#langBtn');
    await home(page);

    section('Done when: refreshing keeps XP, badges and language');
    const pre = { xp: await xp(page), badges: await page.$$eval('.badge.got', (e) => e.length) };
    await page.reload(); await page.waitForSelector('.path');
    ok((await xp(page)) === pre.xp, `XP kept after refresh (${pre.xp})`);
    ok((await page.$$eval('.badge.got', (e) => e.length)) === pre.badges && pre.badges === 6, 'badges kept after refresh (6)');
    ok((await lang(page)) === 'it' && (await page.textContent('#langBtn')) === 'English', 'Italian kept after refresh');
    ok(await page.$eval('.level-card[data-id="2"]', (e) => !e.classList.contains('locked')), 'unlocks kept after refresh');

    section('Done when: works on a phone screen');
    for (const w of [320, 360, 390, 430]) {
      await page.setViewportSize({ width: w, height: 760 });
      await noOverflow(page, `Map @${w}`);
      await openLevel(page, 6); await skipLessons(page);
      await noOverflow(page, `Question @${w}`);
      const lb = await page.locator('#langBtn').boundingBox();
      const back = await page.locator('.back').boundingBox();
      ok(lb.x > back.x + back.width, `Language button does not cover the back button @${w}`);
      await home(page);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const small = await page.$$eval('button', (bs) => bs.filter((b) => b.offsetParent && b.getBoundingClientRect().height < 40).map((b) => b.textContent.trim()));
    ok(small.length === 0, 'all buttons on the map are at least 40px tall' + (small.length ? ` (${small.join(', ')})` : ''));

    section('Done when: no screen tells the user to touch mains');
    const risky = PAIRS.map((p) => p.en).filter((s) => /\b(touch|socket|fuse|mains|230 V)\b/i.test(s));
    const safe = risky.every((s) => /\b(never|not|don't|no)\b/i.test(s) || /\?$/.test(s) || /knowledge only/i.test(s)
      || /^(A house socket|Socket|Fuse board|Without touching the circuit points|Who proves a mains circuit is dead\?|230 V|Nominal household voltage in Ireland\?|Homes are supplied at 230 V\.)$/.test(s));
    const unsafe = risky.filter((s) => !(/\b(never|not|don't|no)\b/i.test(s) || /\?$/.test(s) || /knowledge only/i.test(s)
      || /^(A house socket|Socket|Fuse board|Without touching the circuit points|Who proves a mains circuit is dead\?|230 V|Nominal household voltage in Ireland\?|Homes are supplied at 230 V\.)$/.test(s)));
    ok(safe, 'every mains/touch line is a warning, a question, a wrong answer or a picture label marked ✗' + (unsafe.length ? ': ' + unsafe.join(' | ') : ''));
    risky.forEach((s) => console.log('      · ' + s));

    section('Reset');
    await page.click('[data-act=askReset]');
    await page.click('[data-act=doReset]');
    ok((await xp(page)) === 0 && (await page.$$eval('.badge.got', (e) => e.length)) === 0, 'reset clears XP and badges');
    ok((await lang(page)) === 'it', 'reset keeps the language choice');
    ok(await level2Locked(page), 'reset locks Level 2 again');

    if (process.env.MINIGAMES) await require('./minigames.test.js')(page, { ok, section, languageClean, noOverflow, shot, store, strings, content });

    section('Console');
    ok(errors.length === 0, 'no page errors or console warnings' + (errors.length ? ': ' + errors.join(' | ') : ''));
  } finally {
    await browser.close();
    server.kill();
  }
  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
