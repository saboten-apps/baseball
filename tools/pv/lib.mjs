// PV の撮影：ゲーム内の時計を1コマずつ進めて、画面を1枚ずつ保存する（重い環境でもカクつかない）
import fs from 'node:fs';
import path from 'node:path';
import { launchBrowser, HERE, ROOT } from '../test/lib.mjs';
export { ROOT };
export const FPS = 30;

/* テスト用ページに、ゲームの内側へ入る窓口（__pv）と、音の記録を足す */
function pvPage() {
  let s = fs.readFileSync(path.join(HERE, 'game.html'), 'utf8');
  const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error('置き換え先が1つではない: ' + a); s = s.replace(a, () => b); };
  rep('renderer.setPixelRatio(Math.min(DEV_DPR, MOBILE ? 1.25 : 1.5));', 'renderer.setPixelRatio(1.75);{const r=renderer.render.bind(renderer);renderer.render=(...a)=>{if(!window.__noDraw)r(...a);};}');
  rep('antialias: !MOBILE && DEV_DPR < 2,', 'antialias: true,');
  rep('degraded = LITE;', 'degraded = true;');
  rep('window.__dbg.derby=()=>', `window.__pv=code=>eval(code);fwPts.material.toneMapped=false;window.__log=[];
{const L=(k,v)=>window.__log.push({t:performance.now()/1000,k,...v});let busy=0;
cmtPlayFile=id=>{L('voice',{id});busy=now_()+1.6;return true;};cmtBusy=()=>now_()<busy;
playRec=(n,vol)=>{L('sfx',{n,vol});return true;};
sfx.crack=(q,kind,hr)=>{q=q===undefined?.7:q;L('sfx',{n:hr?'batHR':q>.8?'bat1':'bat2',vol:hr?1.1:.55+.6*q});};
sfx.cheer=k=>L('cheer',{v:k});sfx.boo=()=>L('cheer',{v:1});sfx.swish=()=>L('swish',{});sfx.thud=()=>L('thud',{});sfx.pop=()=>L('sfx',{n:'mitt1',vol:.4});}
window.__dbg.derby=()=>`);
  return s;
}
const CLOCK = () => {
  let vt = 1000, raf = [], timers = [], id = 1; const st = new WeakMap();
  performance.now = () => vt;
  window.requestAnimationFrame = f => { raf.push(f); return id++; };
  window.setTimeout = (f, ms = 0, ...a) => { timers.push({ id: ++id, at: vt + (+ms || 0), f, a }); return id; };
  window.clearTimeout = i => { timers = timers.filter(t => t.id !== i); };
  window.setInterval = () => 0;
  window.__step = ms => {
    vt += ms;
    for (;;) { const d = timers.filter(t => t.at <= vt).sort((a, b) => a.at - b.at)[0]; if (!d) break; timers.splice(timers.indexOf(d), 1); if (typeof d.f === 'function') d.f(...d.a); }
    const q = raf; raf = []; q.forEach(f => f(vt));
    for (const a of document.getAnimations()) { if (!st.has(a)) { st.set(a, vt - ms); a.pause(); } a.currentTime = vt - st.get(a); }   // CSS の動きも同じ時計で
  };
  window.__skip = s => { window.__noDraw = true; for (let i = 0; i < s * 30; i++) window.__step(1000 / 30); window.__noDraw = false; };
};
export const CSS = `
body, #app { background: #06100d !important; } body { margin: 0 !important; padding: 0 !important; } #app { position: fixed !important; inset: 0; box-sizing: border-box; margin: 0 !important; padding: 0 !important; gap: 0 !important; max-width: none !important; width: 100vw !important; height: 100vh !important; }
body:not(.ui) .board, body:not(.ui) .ctl { display: none !important; } #stage { border: 0 !important; border-radius: 0 !important; }
#cmtBtn, #bgmBtn, #goalBtn, #hapB, #hint, #stampBtn, #spd { display: none !important; } #lower { bottom: 70px !important; } #cmt { font-size: 17px !important; width: auto !important; max-width: 90%; }
#overlay[hidden] { display: none !important; }
body:not(.ban) #banner { display: none !important; } #banner { top: 30% !important; }
body.ui #app { padding: 10px !important; gap: 8px !important; } body.ui #acts, body.ui #menuBtn { display: none !important; } body.ui .dice-panel { zoom: 1.45; margin-bottom: 14px; } body.ui #pvcap { top: 40%; }
#pvcap { position: fixed; left: 0; right: 0; top: 7.5%; z-index: 99; text-align: center; pointer-events: none; color: #fff; font-family: 'Zen Kaku Gothic New'; font-weight: 900; }
#pvcap b { display: block; font-size: 42px; line-height: 1.2; font-weight: 900; color: #fff; -webkit-text-stroke: 9px #10231b; paint-order: stroke fill; letter-spacing: .02em; }
#pvcap small { display: inline-block; margin-top: 8px; font-size: 18px; font-weight: 700; color: #10231b; background: #ffd23f; border-radius: 999px; padding: 4px 16px; }
#pvdot { position: fixed; z-index: 98; width: 46px; height: 46px; margin: -23px; border-radius: 50%; background: rgba(255,255,255,.55); border: 3px solid #fff; box-shadow: 0 0 0 6px rgba(255,210,63,.45); display: none; }
#pvflash { position: fixed; inset: 0; z-index: 97; background: #fff; opacity: 0; pointer-events: none; }`;

export async function studio() {
  const { b, url } = await launchBrowser(), html = pvPage();
  return {
    close: () => b.close(),
    async scene(name, out, run) {
      const c = await b.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 });
      await c.addInitScript(CLOCK);
      await c.addInitScript(() => { localStorage.setItem('yakyu-opts', JSON.stringify({ dice: false, hap: false, trait: false, skill: true })); });
      const p = await c.newPage(); p.on('pageerror', e => console.log('!!', name, e.message));
      await p.route(/game\.html|localhost:\d+\/$|127\.0\.0\.1:\d+\/$/, r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
      await p.goto(url); await p.waitForFunction(() => window.__pv); await p.evaluate(() => document.fonts.ready);
      await p.addStyleTag({ content: CSS });
      await p.evaluate(() => { for (const i of ['pvcap', 'pvdot', 'pvflash']) { const e = document.createElement('div'); e.id = i; document.body.appendChild(e); }
        let s = 7; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; });
      const dir = path.join(out, name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
      let n = 0; const t = { p, js: x => p.evaluate(x => window.__pv(x), x), skip: s => p.evaluate(s => window.__skip(s), s),
        cap: (a, sub, at = n / FPS) => { t.c = { a, sub, at }; return p.evaluate(({ a, sub }) => { const e = document.querySelector('#pvcap'); e.innerHTML = ''; if (a) { const b = document.createElement('b'); b.innerText = a; e.append(b); } if (sub) { const s = document.createElement('small'); s.textContent = sub; e.append(s); } }, { a, sub }); },
        flash: () => { t.f = n / FPS; }, now: () => n / FPS,
        async shoot(sec, each) {
          for (let i = 0; i < Math.round(sec * FPS); i++) {
            if (each) { const x = each(i / FPS, i / Math.round(sec * FPS)); if (x) await t.js(x); }
            const u = t.c ? Math.min(1, (n / FPS - t.c.at + 1 / FPS) / .22) : 1, k = u < 1 ? 1.5 - .5 * (1 - (1 - u) ** 3) : 1, fl = t.f === undefined ? 0 : Math.max(0, .75 - (n / FPS - t.f) * 5);
            await p.evaluate(({ k, u, fl }) => { window.__step(1000 / 30); const e = document.querySelector('#pvcap'); e.style.transform = 'scale(' + k + ')'; e.style.opacity = u; document.querySelector('#pvflash').style.opacity = fl; }, { k, u, fl });
            await p.screenshot({ path: path.join(dir, String(n++).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 93 });
          }
        } };
      const w0 = Date.now(); const base = async () => (await p.evaluate(() => { const v = performance.now() / 1000; window.__log.length = 0; return v; }));
      t.roll = async () => { t.t0 = await base(); };
      await run(t); const log = await p.evaluate(() => window.__log);
      fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify({ frames: n, log: log.map(x => ({ ...x, t: x.t - t.t0 })) }));
      console.log(name, n + 'コマ', ((Date.now() - w0) / 1000).toFixed(0) + '秒'); await c.close();
    }
  };
}
