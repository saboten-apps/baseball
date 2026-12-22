// お楽しみ要素：動物ハプニング・応援スタンプ・ホームラン競争
import assert from 'node:assert/strict';
import { launchBrowser, attachErrors } from './lib.mjs';

const { b, url } = await launchBrowser(), errs = [], SHOT = process.env.SHOT_DIR;
const open = async (ctx, opts = {}) => {
  const p = await ctx.newPage(); attachErrors(p, errs); await p.goto(url); await p.waitForFunction(() => window.__dbg);
  if (opts.off) await p.evaluate(() => window.__dbg.optOff()); return p;
};
const newCtx = async () => { const c = await b.newContext({ viewport: { width: 390, height: 844 } }); await c.addInitScript(() => localStorage.setItem('yakyu-bgm', '0')); return c; };
const shot = (p, n) => SHOT ? p.screenshot({ path: SHOT + '/' + n + '.png' }) : null;
const HR = { kind: 'play', q: .9, dir: 5, ev: 180, launch: 28, dist: 142, res: 'ホームラン', bases: 4 };
const phase = (p, x) => p.waitForFunction(x => window.__dbg.phase === x, x, { timeout: 30000, polling: 30 });
// 投げさせて、球が飛んでいるあいだに、画面の中で打つ（動作が遅い環境で、打つ前に見逃しになるのを防ぐ）
const hitFly = (p, c, rnd) => p.waitForFunction(({ c, rnd }) => { if (__dbg.phase === 'wait') __dbg.ff(); if (__dbg.phase !== 'fly') return false; __dbg.hit(c, rnd === undefined ? undefined : () => rnd); return true; }, { c, rnd }, { timeout: 30000, polling: 10 });
const ff = async (p, from) => { await phase(p, from); await p.evaluate(() => window.__dbg.ff()); };

async function derbyTest() {
  const p = await open(await newCtx());
  // 飛びやすさ：まあまあのタップで4割前後、うまいタップなら大半が入る。ひどいタップでは入らない
  const rate = await p.evaluate(() => {
    document.querySelector('#go2').click(); document.querySelector('#go4').click(); document.querySelector('#go2').click(); __dbg.hold();
    const g = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283 * Math.random()); };
    const run = (sdT, sdP, off) => { let n = 0; for (let i = 0; i < 4000; i++) { const x = g() * sdP, y = off + g() * sdP; if (__dbg.derbyContact(g() * sdT, Math.hypot(x * .6, y), y).bases === 4) n++; } return n / 4000; };
    return { good: run(.025, .1, -.15), mid: run(.045, .2, -.1), poor: run(.09, .4, 0) };
  });
  console.log('ホームラン率', JSON.stringify(rate));
  assert.ok(rate.good > .6 && rate.mid > .25 && rate.mid < .65 && rate.poor < .3, JSON.stringify(rate));
  assert.equal(await p.textContent('#inn'), '残り10球');
  assert.doesNotMatch(await p.textContent('#cmt'), /ホームラン/); await shot(p, 'derby-start');
  for (let i = 0; i < 10; i++) {
    const swing = i !== 3;                                   // 4球目だけ見逃す（ふつうの流れで判定される）
    if (swing) await hitFly(p, i === 4 ? { ...HR, res: 'フライアウト', bases: 0, dist: 90 } : i === 5 ? { kind: 'foul', q: .3, dir: 60, ev: 90, launch: 20, dist: 40 } : { ...HR, dist: 142 + i }); else await ff(p, 'wait');
    await phase(p, 'result');
    const d = await p.evaluate(() => ({ d: __dbg.derby(), o: __dbg.G.outs, r: __dbg.G.runs }));
    assert.equal(d.d.n, i + 1); assert.equal(d.o + d.r, 0, '競争では試合の得点・アウトを動かさない');
    if (i === 0) { await p.waitForTimeout(2300); await shot(p, 'derby-hr'); }
    await p.evaluate(() => __dbg.ff());
  }
  await p.waitForFunction(() => !document.querySelector('#overlay').hidden);
  assert.equal(await p.textContent('#ot'), '8点！');   // 7本。最後の1球は2点
  assert.match(await p.textContent('#od'), /^新記録！\nホームラン 7本　最長 15\dm/); await shot(p, 'derby-over');
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('yakyu-derby')).pts), 8);
  // もう一度 → 途中でやめる → ふつうの試合に影響が残らない
  await p.click('#goBtn'); assert.equal((await p.evaluate(() => __dbg.derby())).n, 0);
  await p.click('#menuBtn'); await p.click('#go3'); assert.equal(await p.evaluate(() => __dbg.derby()), null);
  for (const s of ['#go2', '#goBtn', '#goBtn', '#go2']) await p.click(s);
  assert.equal(await p.textContent('#inn'), '1回表'); console.log('✓ ホームラン競争');
}

async function hapTest() {
  const p = await open(await newCtx(), { off: true });
  for (const s of ['#go2', '#goBtn', '#goBtn', '#go2']) await p.click(s);
  assert.equal(await p.evaluate(() => __dbg.hapN()), 9);
  const play = async (t, c, rnd) => {                         // ハプニング t の回に打球 c を打ったときの、安打になったか
    await p.evaluate(() => { const G = __dbg.G; Object.assign(G, { outs: 0, b: 0, s: 0, runs: 0, bases: [0, 0, 0] }); });
    await p.evaluate(t => __dbg.setHap(t), t); await phase(p, 'wait'); await hitFly(p, c, rnd);
    const r = await p.evaluate(() => ({ outs: __dbg.G.outs, on: __dbg.G.bases.some(Boolean) }));
    await p.evaluate(() => __dbg.ff()); return r;
  };
  const fly = { kind: 'play', q: .7, dir: 4, ev: 130, launch: 35, dist: 85, res: 'フライアウト', bases: 0 }, gr = { kind: 'play', q: .4, dir: 20, ev: 90, launch: -5, dist: 30, res: 'ゴロアウト', bases: 0 };
  assert.deepEqual(await play(null, fly, .9), { outs: 1, on: false });
  assert.deepEqual(await play('nap', fly, .9), { outs: 0, on: true }, '居眠り：センターフライがヒット');
  assert.deepEqual(await play('nap', { ...fly, dir: 30 }, .9), { outs: 1, on: false }, '居眠り：ほかの方向はアウトのまま');
  assert.deepEqual(await play(null, gr, .2), { outs: 1, on: false });
  assert.deepEqual(await play('hop', gr, .2), { outs: 0, on: true }, 'ぴょんぴょん：ゴロがヒット');
  assert.deepEqual(await play(null, gr, .15), { outs: 1, on: false });
  assert.deepEqual(await play('yarn', gr, .15), { outs: 0, on: true }, '毛糸玉：エラーが増える');
  // 小鳥は2球だけ
  await p.evaluate(() => __dbg.setHap('bird'));
  for (const want of [true, true, false]) {
    await ff(p, 'wait'); await phase(p, 'fly');
    const v = await p.evaluate(() => __dbg.hapView()); assert.equal(v.ballBird, want); if (want) assert.ok(v.wob >= .45);
    if (want) { await p.evaluate(() => __dbg.ballAt(.8)); await p.waitForFunction(() => __dbg.hapView().bird); await shot(p, 'hap-bird'); await p.evaluate(() => __dbg.ballAt(2)); }
    await phase(p, 'result'); await p.evaluate(() => __dbg.ff());
  }
  // 見た目：投球前は出て、球が来ている間は消える
  for (const [t, key] of [['yarn', 'yarn'], ['nap', 'zzz'], ['hop', null]]) {
    await phase(p, 'wait'); await p.evaluate(t => { __dbg.setHap(t); __dbg.hold(); }, t); await p.waitForFunction(() => __dbg.hapView().k > .9 || __dbg.phase !== 'wait');
    const v = await p.evaluate(() => __dbg.hapView()); assert.ok(v.k > .5); if (key) assert.equal(v[key], true, t); await shot(p, 'hap-' + t);
    await ff(p, 'wait'); await phase(p, 'fly'); await p.waitForFunction(() => __dbg.hapView().k === 0); assert.equal(await p.evaluate(() => __dbg.hapView().yarn || __dbg.hapView().zzz), false);
    await phase(p, 'result'); await p.evaluate(() => __dbg.ff());
  }
  // 打球を追う画面でも見える（眠っているセンターは動かない）
  for (const t of ['nap', 'hop']) { await phase(p, 'wait'); await p.evaluate(t => __dbg.setHap(t), t); await hitFly(p, { ...fly, dir: t === 'nap' ? 4 : 30 }, .9); await p.waitForTimeout(1800); if (t === 'nap') assert.equal(await p.evaluate(() => __dbg.hapView().zzz), true); await shot(p, 'play-' + t); await p.evaluate(() => __dbg.ff()); }
  console.log('✓ 動物ハプニング');
}

async function onlineTest() {
  const ctx = await newCtx(), A = await open(ctx, { off: true }), B = await open(ctx, { off: true });
  assert.equal(await A.isHidden('#stampBtn'), true);
  await A.click('#go3'); await A.click('#goBtn'); const code = (await A.textContent('#ot')).replace(/\D/g, '');
  await B.click('#go3'); await B.click('#go2'); await B.fill('#codeIn', code); await B.click('#goBtn');
  for (const p of [A, B]) await p.waitForFunction(() => window.__dbg.online);
  // 抽選：両端末で同じ。相手が古い版なら、最初の5種類だけ
  const roll = (p, n) => p.evaluate(n => { __dbg.setHapN(n); const o = []; for (let s = 1; s < 1500; s++) o.push(__dbg.rollHapAt(3, s * 7919)); return o; }, n);
  assert.deepEqual(await Promise.all([A, B].map(p => p.evaluate(() => __dbg.hapN()))), [9, 9]);
  const [a9, b9, a5] = [await roll(A, 9), await roll(B, 9), await roll(A, undefined)];
  assert.deepEqual(a9, b9); assert.equal(new Set(a9.filter(Boolean)).size, 9, '9種類とも出る');
  assert.deepEqual([...new Set(a5.filter(Boolean))].sort(), ['dark', 'rain', 'wave', 'windD', 'windU']);
  // スタンプ
  assert.equal(await A.isVisible('#stampBtn'), true); await A.click('#stampBtn'); assert.equal(await A.isVisible('#stampTray'), true); await A.waitForTimeout(1700); await shot(A, 'stamp-tray');
  const box = await A.locator('#stampTray').boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= 390);
  const before = await B.evaluate(() => JSON.stringify(__dbg.G));
  assert.equal(await A.evaluate(() => { document.querySelector('#stampTray button').click(); return __dbg.stamp(1); }), false, '連打は止める');
  await B.waitForFunction(() => document.querySelector('#stampYou').classList.contains('show')); assert.match(await B.textContent('#stampYou'), /ナイス！/);
  assert.ok(await B.evaluate(() => Math.max(...['ナイス！', '負けないぞ！'].map(t => { document.querySelector('#stampYou span').textContent = t; return document.querySelector('#stampYou').getBoundingClientRect().bottom - document.querySelector('#stage').getBoundingClientRect().top; }))) < 95, '投手にかからない高さ'); await B.waitForTimeout(250); await shot(B, 'stamp-got');
  assert.equal(await A.isHidden('#stampTray'), true);
  for (const i of [99, -1, '0', null, 1.5]) await B.evaluate(i => __dbg.receiveOnline({ type: 'stamp', from: 'x', round: 0, i }), i);
  assert.equal(await B.evaluate(() => JSON.stringify(__dbg.G)), before, '試合の状態は変わらない');
  await A.click('#menuBtn'); await A.click('#go2'); await A.click('#go2'); assert.equal(await A.isHidden('#stampBtn'), true); console.log('✓ 応援スタンプ・抽選の一致');
}
try { await Promise.all([derbyTest(), hapTest(), onlineTest()]); } finally { console.log(JSON.stringify(errs)); await b.close(); }
assert.deepEqual(errs, []);
