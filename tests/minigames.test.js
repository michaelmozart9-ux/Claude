/* Mini-game tests. Called from done_when.test.js when MINIGAMES=1. */
'use strict';
module.exports = async function (page, h) {
  const { ok, section, languageClean, noOverflow, shot, strings } = h;
  const setLang = async (l) => { if ((await page.evaluate(() => document.documentElement.lang)) !== l) await page.click('#langBtn'); };

  section('Mini-games: locked until their level is passed');
  await page.click('.mini[data-id="ohm"]', { force: true });
  ok(!!(await page.$('.path')), 'locked mini-game stays on the map');

  await page.clock.install();
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('sparkAcademy.v1'));
    s.lang = 'en';
    for (const id of [1, 2, 3, 4, 5]) s.levels[id] = { passed: true, best: 5, stars: 3 };
    localStorage.setItem('sparkAcademy.v1', JSON.stringify(s));
  });
  await page.reload(); await page.waitForSelector('.path');
  ok(await page.$$eval('.mini.locked', (e) => e.length) === 0, 'all mini-games open after Levels 3, 4 and 5');

  section("Ohm's challenge");
  await page.click('.mini[data-id="ohm"]');
  await languageClean(page, 'en', 'Ohm intro (EN)');
  await page.click('[data-act=ohmStart]');
  const solve = async () => {
    const given = await page.$$eval('.given', (els) => els.map((e) => e.textContent));
    const ask = (await page.textContent('.ask')).trim()[0];
    const v = {};
    given.forEach((g) => { const m = g.match(/^(\w) = (\d+)/); v[m[1]] = Number(m[2]); });
    if (ask === 'V') return v.I * v.R;
    if (ask === 'I') return v.V / v.R;
    return v.V / v.I;
  };
  const sums = [];
  for (let i = 0; i < 3; i++) {
    const a = await solve();
    sums.push(a);
    ok(Number.isInteger(a) && a > 0, `sum ${i + 1} has a whole-number answer (${a})`);
    await page.fill('#ohmIn', String(a));
    await page.press('#ohmIn', 'Enter');
  }
  ok((await page.textContent('.feedback b')) === h.content.ui.correct.en, 'correct answer says "Correct!"');
  ok(/: 3$/.test((await page.textContent('.quiz-meta span:last-child')).trim()), 'score counts correct answers (3)');
  const right = await solve();
  await page.fill('#ohmIn', String(right + 1));
  await page.press('#ohmIn', 'Enter');
  ok((await page.textContent('.feedback')).includes(String(right)), 'wrong answer shows the right one');
  await page.clock.fastForward(20000);
  const tLeft = Number(await page.textContent('#ohmTime'));
  ok(tLeft <= 40 && tLeft >= 38, `timer counts down (${tLeft}s left after 20s)`);
  await page.fill('#ohmIn', '7');
  await setLang('it');
  ok((await page.inputValue('#ohmIn')) === '7', 'switching language keeps the typed answer');
  ok(/: 3$/.test((await page.textContent('.quiz-meta span:last-child')).trim()), 'switching language keeps the score');
  await languageClean(page, 'it', 'Ohm game (IT)');
  await noOverflow(page, 'Ohm game');
  await shot(page, '08-ohm-it');
  await page.clock.fastForward(41000);
  await page.waitForSelector('[data-act=ohmStart]');
  ok((await page.textContent('h2')) === strings.timeUp.it, '60-second timer ends the round');
  ok((await h.store(page)).ohmBest === 3, 'best score saved');
  await languageClean(page, 'it', 'Ohm game over (IT)');
  await page.click('[data-act=home]');

  section('Circuit lab');
  await setLang('en');
  await page.click('.mini[data-id="lab"]');
  ok((await page.textContent('#labTotal')) === '320 Ω', 'series 100 Ω + 220 Ω = 320 Ω');
  await page.click('[data-act=labMode][data-m=parallel]');
  ok((await page.textContent('#labTotal')) === '68.8 Ω', 'parallel 100 Ω ‖ 220 Ω = 68.8 Ω');
  await page.click('[data-act=labAdd]');
  ok((await page.$$('.rrow')).length === 3, 'can add a third resistor');
  ok((await page.textContent('#labTotal')) === '40.7 Ω', 'parallel 100 ‖ 220 ‖ 100 = 40.7 Ω');
  await page.click('[data-act=labMode][data-m=series]');
  await page.click('[data-act=labStep][data-i="0"][data-d="1"]');
  ok((await page.textContent('#labTotal')) === '540 Ω', 'stepping R1 to 220 Ω: series total 540 Ω');
  for (let i = 0; i < 3; i++) await page.click('[data-act=labStep][data-i="0"][data-d="1"]');
  ok(!!(await page.$('[data-act=labStep][data-i="0"][data-d="1"][disabled]')), '+ disabled at the top value');
  ok((await page.textContent('#labTotal')) === '1,320 Ω', 'R1 = 1000 Ω: series total 1,320 Ω');
  await setLang('it');
  ok((await page.textContent('#labTotal')) === '1320 Ω', 'Italian number format (1320 Ω, no separator for 4 digits)');
  await page.click('[data-act=labMode][data-m=parallel]');
  ok((await page.textContent('#labTotal')) === '64,3 Ω', 'Italian decimal comma (64,3 Ω)');
  await languageClean(page, 'it', 'Circuit lab (IT)');
  await noOverflow(page, 'Circuit lab');
  await shot(page, '09-lab-it');
  await page.click('[data-act=home]');

  section('Wire match');
  await setLang('en');
  await page.click('.mini[data-id="wire"]');
  ok((await page.textContent('.warn')).includes(h.content.levels[0].lessons[0].en), 'shows the never-touch-mains warning');
  ok(!!(await page.$('[data-act=wireCheck][disabled]')), 'Check disabled until all wires placed');
  const dragTo = async (wire, term) => {
    const a = await page.locator(`.chip[data-wire="${wire}"]`).boundingBox();
    const b = await page.locator(`.term[data-term="${term}"]`).boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10, { steps: 3 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
  };
  await dragTo('brown', 'neutral');
  ok(!!(await page.$('.term[data-term="neutral"] .chip[data-wire="brown"]')), 'drag places a wire on a terminal');
  await dragTo('brown', 'line');
  ok(!!(await page.$('.term[data-term="line"] .chip[data-wire="brown"]')) && !(await page.$('.term[data-term="neutral"] .chip')), 'drag moves a placed wire');
  await page.click('.chip[data-wire="blue"]');
  await page.click('.term[data-term="earth"]');
  ok(!!(await page.$('.term[data-term="earth"] .chip[data-wire="blue"]')), 'tap wire then tap terminal also works');
  await page.click('.chip[data-wire="gy"]');
  await page.click('.term[data-term="neutral"]');
  await setLang('it');
  ok(!!(await page.$('.term[data-term="earth"] .chip[data-wire="blue"]')), 'switching language keeps placed wires');
  await languageClean(page, 'it', 'Wire match (IT)');
  await page.click('[data-act=wireCheck]');
  ok((await page.textContent('.feedback b')) === h.content.ui.wrong.it, 'wrong match says "Non proprio"');
  ok((await page.$$('.term.bad')).length === 2 && (await page.$$('.term.ok')).length === 1, 'wrong terminals marked');
  await page.click('[data-act=wireReset]');
  await dragTo('brown', 'line');
  await dragTo('blue', 'neutral');
  await dragTo('gy', 'earth');
  await page.click('[data-act=wireCheck]');
  ok((await page.textContent('.feedback b')) === h.content.ui.correct.it, 'correct match says "Giusto!"');
  await languageClean(page, 'it', 'Wire match result (IT)');

  // Real touch drag (phone): finger moves at ~60 fps and rests before lifting.
  await page.click('[data-act=wireReset]');
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  for (const [w, t] of [['brown', 'line'], ['blue', 'neutral'], ['gy', 'earth']]) {
    const a = await page.locator(`.chip[data-wire="${w}"]`).boundingBox();
    const z = await page.locator(`.term[data-term="${t}"]`).boundingBox();
    const ax = a.x + a.width / 2, ay = a.y + a.height / 2, zx = z.x + z.width / 2, zy = z.y + z.height / 2;
    await touch('touchStart', ax, ay);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', ax + ((zx - ax) * i) / 10, ay + ((zy - ay) * i) / 10); await page.waitForTimeout(16); }
    await page.waitForTimeout(150);
    await touch('touchEnd');
  }
  ok((await page.$$('.term .chip')).length === 3 && (await page.evaluate(() => scrollY)) === 0, 'touch drag places all three wires without scrolling the page');
  await page.tap('[data-act=wireCheck]');
  ok((await page.textContent('.feedback b')) === h.content.ui.correct.it, 'tap Check after touch drags works');
  await noOverflow(page, 'Wire match');
  await shot(page, '10-wire-it');
  await page.click('[data-act=home]');
};
