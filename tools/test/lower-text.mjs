// 画面下の文字（ハプニング・実況・操作説明）が重ならないこと／CPUの強さの初期値
import assert from 'node:assert/strict';
import { launchBrowser, attachErrors } from './lib.mjs';
const { b, url } = await launchBrowser(), errs = [];
const LONG = { hint: '盗塁は投手が足を上げた瞬間に押すと好スタート（早すぎると牽制）', pit: '弾く向きで球種が決まる。指を離した位置がコース、弾く速さが球速', cmt: '雨が降ってきた！この回、ぬかるんでエラーが出やすい' };
async function size(width, height) {
  const p = await b.newPage({ viewport: { width, height } }); attachErrors(p, errs); await p.goto(url); await p.waitForFunction(() => window.__dbg);
  await p.evaluate(() => { __dbg.optOff(); });
  for (const s of ['#go2', '#goBtn', '#goBtn', '#go2']) await p.click(s);
  await p.evaluate(() => { __dbg.hold(); __dbg.hap('センターが居眠り…', 'この回、センターへのフライがヒットになる'); });
  await p.waitForFunction(() => document.querySelector('#hap.show')); await p.waitForTimeout(350);
  for (const hint of ['', LONG.hint, LONG.pit]) for (const cmt of ['カキーン！', LONG.cmt]) {
    const r = await p.evaluate(({ hint, cmt }) => {
      const q = s => document.querySelector(s); q('#hint').textContent = hint; q('#cmt').textContent = cmt; q('#cmt').classList.add('show');
      const st = q('#stage').getBoundingClientRect(), f = s => { const x = q(s).getBoundingClientRect(); return { t: x.top - st.top, b: x.bottom - st.top, l: x.left - st.left, r: x.right - st.left }; };
      return { hap: f('#hap'), cmt: f('#cmt'), hint: f('#hint'), h: st.height, w: st.width, hit: document.elementFromPoint(st.left + st.width / 2, st.top + st.height - 60).id };
    }, { hint, cmt });
    const label = width + 'x' + height + ' ' + JSON.stringify(r);
    assert.ok(r.cmt.b <= r.hint.t, '実況と説明 ' + label); assert.ok(r.hap.b <= r.cmt.t, 'ハプニングと実況 ' + label);
    assert.ok(r.hint.b <= r.h && [r.hap, r.cmt, r.hint].every(x => x.l >= 0 && x.r <= r.w + .5), 'はみ出し ' + label);
    assert.equal(r.hit, 'cv', '文字の層がタップをふさがない');
  }
  if (process.env.SHOT_DIR) await p.screenshot({ path: process.env.SHOT_DIR + '/lower-' + width + '.png' });
}
async function diff() {
  for (const [saved, want] of [[null, 'ふつう'], ['0', 'よわい'], ['3', '鬼'], ['9', 'ふつう'], ['x', 'ふつう']]) {
    const c = await b.newContext(); await c.addInitScript(v => { if (v !== null) localStorage.setItem('yakyu-diff', v); }, saved);
    const p = await c.newPage(); attachErrors(p, errs); await p.goto(url); await p.waitForFunction(() => window.__dbg);
    await p.click('#go2'); assert.ok((await p.textContent('#od')).includes('いまのCPU：' + want), saved + ' → ' + want); await c.close();
  }
}
try { await Promise.all([size(390, 844), size(320, 568), size(412, 915), diff()]); console.log('✓ 文字の重なりなし・強さの初期値はふつう'); } finally { console.log(JSON.stringify(errs)); await b.close(); }
assert.deepEqual(errs, []);
