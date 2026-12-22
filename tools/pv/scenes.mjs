// PV の場面。node tools/pv/scenes.mjs <出力フォルダ> [場面名…]   1小節 = BAR 秒（曲 docs/bgm/story_final.mp3 の16分の1）
import { studio, FPS } from './lib.mjs';
export const BAR = 28.290612 / 16;
export const ORDER = [['hook', 2], ['teams', 2.5], ['bat', 1.5], ['pitch', 2], ['dive', 2], ['dice', 1.5], ['nap', 1], ['yarn', .5], ['brawl', 1], ['story', 2], ['online', 2], ['derby', 2], ['end', 4]];
const LEN = Object.fromEntries(ORDER.map(([k, b]) => [k, Math.ceil(b * BAR * FPS) / FPS + 1 / FPS]));
const HOLD = (p, l, f) => `window.__hold={p:[${p}],l:[${l}],f:${f}}`;
const START = (side, mine, opp) => `startMatch('${side}','${mine}');match.opp='${opp}';matchRole();G.skill={crit:0,vn:0}`;
const READY = "clearPlay();phase='wait';nextAt=Infinity;hapQ.length=0;document.querySelector('#cmt').classList.remove('show')";
const SWING = "swing={time:now_(),x:0,y:0,C:ball.tgt.clone()};batAnim={t0:now_(),plan:makeSwingPlan(ball.tgt)};sfx.swish()";
const HR = dist => `resolve({kind:'play',q:.95,dir:-6,ev:185,launch:31,dist:${dist},res:'ホームラン',bases:4},ball.tgt.clone())`;

const S = {
  async hook(t, L) {
    await t.js(START('away', 'home', 'away')); await t.skip(3); await t.js(READY); await t.roll();
    await t.js("launchBall({key:'str',speed:132,tx:.05,ty:.1});ball.start-=.25"); await t.shoot(.42); await t.js(SWING); await t.shoot(.18);
    await t.js(HR(134)); t.flash(); await t.js('celebrate(now_()+.55,9)'); await t.shoot(.75); await t.cap('どうぶつたちの、\n本気の野球。'); await t.shoot(L - 1.35);
  },
  async teams(t, L) {
    const T = [['home', '忠犬ガッツ'], ['away', '笹パワー'], ['neko', '猫の身のこなし'], ['usagi', 'ぴょんぴょん'], ['kuma', '重い剛腕']];
    await t.js(START('away', 'home', 'away')); await t.skip(3); let first = true;
    for (let i = 0; i < 5; i++) {
      const side = i % 2 ? -1 : 1, end = Math.round((i + 1) * BAR / 2 * FPS) / FPS;
      await t.js(READY + `;setTeam(pitcherF,'${T[i][0]}');fielderF.forEach(f=>setTeam(f,'${T[i][0]}'));fielderF.forEach(f=>{f.g.visible=false});nextAt=now_()+1.3`);
      if (first) { await t.roll(); first = false; } t.flash();
      await t.cap(await t.js(`ROSTER['${T[i][0]}'].name`), T[i][1]);
      const t0 = t.now(), D = (i === 4 ? L : end) - t0;
      await t.shoot(D, x => HOLD([side * (1.5 - x * .9), 1.5 + x * .2, -14.3 - x * .3], [0, 1.5, -18.4], 40));
    }
  },
  async bat(t, L) {
    await t.js(START('away', 'home', 'usagi') + ';G.skill.crit=3'); await t.skip(3); await t.js(READY); await t.cap('ねらって、タップ！'); await t.roll();
    await t.js("launchBall({key:'str',speed:126,tx:-.1,ty:.15});ball.start-=.3"); await t.shoot(.4);
    await t.js(SWING + ";fxTap=now_();tapRing.position.set(ball.tgt.x,ball.tgt.y,.01);{const v=ball.tgt.clone().project(camera),d=document.querySelector('#pvdot').style;d.display='block';d.left=(v.x+1)*50+'%';d.top=(1-v.y)*50+'%'}"); await t.shoot(.18);
    await t.js("document.querySelector('#pvdot').style.display='none';resolve({kind:'play',q:.95,dir:20,ev:165,launch:16,dist:80,res:'ツーベース',bases:2,crit:true},ball.tgt.clone());document.body.classList.add('ban')"); t.flash(); await t.shoot(L - .58);
  },
  async pitch(t, L) {
    await t.js(START('home', 'neko', 'kuma')); await t.skip(3); await t.js("clearPlay();phase='ready';hapQ.length=0;G.s=2;G.b=1;vanishArm=true;G.skill.vn=3;hud();document.querySelector('#cmt').classList.remove('show')"); await t.cap('はじいて、投げる！', '消える魔球'); await t.roll();
    const P = await t.js("(()=>{const r=cv.getBoundingClientRect(),v=zoneToWorld(.55,.6).project(camera);return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height]})()");
    const at = u => [P[0] - 40 + 40 * u, P[1] + 190 - 190 * u], ev = (k, u) => { const [x, y] = at(u); return `cv.dispatchEvent(new PointerEvent('${k}',{clientX:${x},clientY:${y},pointerId:1,bubbles:true}));{const d=document.querySelector('#pvdot').style;d.display='${k === 'pointerup' ? 'none' : 'block'}';d.left='${x}px';d.top='${y}px'}`; };
    await t.js(ev('pointerdown', 0)); await t.shoot(.2);
    await t.shoot(.3, (s, u) => ev('pointermove', u * u)); await t.js(ev('pointermove', 1)); await t.js(ev('pointerup', 1));
    await t.js("document.body.classList.add('ban')");
    await t.shoot(L - .5, () => "if(ball&&phase==='fly'&&!ball.pv){ball.pv=1;ball.cpu={swing:true,dt:.05,d:2,vy:0};batAnim={t0:ball.start+ball.dur-.03-SWING_LEAD,plan:makeSwingPlan(zoneToWorld(-.2,-.3))}}");
  },
  async dive(t, L) {
    await t.js(START('home', 'neko', 'kuma')); await t.skip(3); await t.js("clearPlay();phase='wait';nextAt=Infinity;hapQ.length=0;G.b=G.s=0"); await t.cap('飛びついて、捕る！'); await t.roll();
    await t.js("launchBall({key:'str',speed:140,tx:0,ty:0});ball.start-=ball.dur-.15;ball.cpu={swing:true,dt:.4,d:0,vy:0};batAnim={t0:now_(),plan:makeSwingPlan(ball.tgt)}"); await t.shoot(.18);
    await t.js("{const R=Math.random;Math.random=()=>.3;resolve({kind:'play',q:.8,dir:-20,ev:128,launch:17,dist:62,res:'ライナーアウト',bases:0},ball.tgt.clone());Math.random=R}document.body.classList.add('ban')"); await t.shoot(L - .18);
  },
  async dice(t, L) {
    await t.js(START('away', 'usagi', 'kuma')); await t.skip(3); await t.js(READY + ";document.body.classList.add('ui');resize()"); await t.skip(.1); await t.cap('なにが起きるか、\nわからない！'); await t.roll();
    await t.js("showDiceBanner({v:5,text:DICE_FX[5]()});hud();resize()"); await t.shoot(L);
  },
  async nap(t, L) {
    await t.js(START('away', 'usagi', 'kuma')); await t.skip(3); await t.js(READY + ";G.hap={t:'nap',inn:G.inning,left:2}"); await t.skip(.5);
    await t.js("launchBall({key:'str',speed:140,tx:0,ty:0});ball.start-=ball.dur-.02;resolve({kind:'play',q:.7,dir:1,ev:130,launch:42,dist:84,res:'フライアウト',bases:0},ball.tgt.clone());play.roll.set(0,0,-3)"); await t.cap('センターが居眠り…');
    await t.skip(await t.js('play.T-.75')); await t.js('{const u=updateHapFx;updateHapFx=(n,d)=>{u(n,d);hapFx.zzz.position.set(1.05,2.1+Math.sin(n*3)*.12,-95);hapFx.zzz.scale.setScalar(1.5)}}'); await t.roll(); await t.shoot(L, x => HOLD([1.9 - x * .4, 1.7, -90.6], [.35, 1.25, -95], 42));
  },
  async yarn(t, L) {
    await t.js(START('away', 'usagi', 'neko')); await t.skip(3); await t.js(READY + ";G.hap={t:'yarn',inn:G.inning,left:2}"); await t.js("fielderFace=()=>'joy';window.__y0=now_()+1.2;{const u=updateHapFx;updateHapFx=(n,d)=>{u(n,d);const x=n-window.__y0;hapFx.yarn.position.set(7.6+x*3.6,.6,-34.6);hapFx.yarn.scale.setScalar(1.15);hapFx.yarn.material.rotation=-x*7}}"); await t.skip(1.2); await t.cap('毛糸玉に夢中！'); await t.roll();
    await t.shoot(L, x => HOLD([8.4 + x * .4, 1.7, -30.2], [9.5, 1.3, -37], 42));
  },
  async brawl(t, L) {
    await t.js(START('away', 'kuma', 'home')); await t.skip(3); await t.js(READY + ";G.hbp={};{const P=curPitcher();G.hbp[P.team+':'+P.name]=1}launchBall({key:'str',speed:140,tx:-1.8,ty:0});ball.start-=ball.dur;resolve({kind:'take',hbp:true},ball.tgt.clone())"); await t.skip(1.15); await t.cap('まさかの、乱闘！'); await t.roll(); await t.shoot(L, x => HOLD([0, 3.4 - x * .3, 8.2 - x * .7], [0, 1.5, -1], 48));
  },
  async story(t, L) {
    await t.p.evaluate(async () => { const d = document.createElement('div'); d.id = 'pvs'; d.style.cssText = 'position:fixed;inset:0;z-index:90;background:#06100d;display:grid;grid-template-rows:repeat(3,1fr);gap:5px;overflow:hidden';
      for (const n of ['everyday', 'rescue', 'lab']) { const w = document.createElement('div'); w.style.cssText = 'overflow:hidden;position:relative'; const im = new Image(); im.src = 'story/' + n + '.webp'; im.style.cssText = 'width:100%;height:100%;object-fit:cover;transform-origin:' + (n === 'rescue' ? '100% 45%' : '50% 50%'); await im.decode(); w.append(im); d.append(w); } document.body.append(d);
      document.querySelector('#pvcap').style.top = '60%'; });
    await t.js('phase="idle"'); await t.roll(); let c = false;
    t.flash(); const k = (x) => `[...document.querySelectorAll('#pvs>div')].forEach((w,i)=>{const u=Math.max(0,Math.min(1,(${x}-i*BARQ+(i?0:1))/.25)),e=1-(1-u)**3;w.style.transform='translateX('+(1-e)*(i%2?-110:110)+'%)';w.firstChild.style.transform='scale('+((i===1?1.5:1.18)-.03*${x})+')'})`.replace('BARQ', String(BAR / 4));
    await t.shoot(BAR * .75, x => k(x)); await t.cap('全10話のストーリー', '仲間と、自分たちの明日を選ぶ'); await t.shoot(L - Math.round(BAR * .75 * FPS) / FPS, x => k(x + BAR * .75));
  },
  async online(t, L) {
    await t.js("onl.ch={send(){},presenceState:()=>({})};onl.side='home';onl.code='1234';onl.opts={dice:false,hap:false,trait:false,skill:true};beginOnline()"); await t.skip(3); await t.js(READY + ";phase='ready';hud();document.querySelector('#cmt').classList.remove('show')");
    await t.p.addStyleTag({ content: '.stamp{top:31%!important;font-size:21px!important;padding:8px 18px 8px 10px!important}.stamp img{width:42px!important;height:42px!important}.stamp b{font-size:32px!important}#stampMe{top:41%!important}' });
    await t.cap('友だちと、対戦！', '応援スタンプも送れる'); await t.roll(); await t.shoot(.45); await t.js("receiveStamp({i:4})"); await t.shoot(.75); await t.js('sendStamp(1)');
    await t.shoot(.35); await t.js("pending={key:'sli',speed:128,tx:.4,ty:.2};phase='deliver';deliverStart=now_()"); await t.shoot(L - 1.55);
  },
  async derby(t, L) {
    await t.js("startDerby('kuma');derby.n=6;derby.streak=2;derby.pts=derby.hr=5"); await t.skip(1.5); await t.js(READY + ";document.body.classList.add('ban')"); await t.skip(.1); await t.cap('ホームラン競争', '10球で、何本打てる？'); await t.roll();
    await t.js("launchBall({key:'str',speed:118,tx:.1,ty:.1});ball.start-=.4"); await t.shoot(.4); await t.js(SWING); await t.shoot(.18); await t.js(HR(152) + ';if(pendBanner)pendBanner.at=now_()+1.1'); t.flash(); await t.shoot(L - .58);
  },
  async end(t, L) {
    await t.js(START('away', 'home', 'away')); await t.skip(3); await t.js(READY + ";document.querySelector('#stage').style.filter='saturate(1.1)'");
    await t.p.evaluate(() => { const d = document.createElement('div'); d.id = 'pve'; d.innerHTML = '<style>#pve{position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:linear-gradient(#06100d88,#06100d33 40%,#06100dbb);font-family:"Zen Kaku Gothic New";color:#fff;text-align:center}#pve .i{display:flex;gap:9px}#pve .i span{width:64px;height:64px;border-radius:50%;border:3px solid #fff;display:grid;place-items:center}#pve img{width:52px}#pve h1{margin:0;font-weight:900;font-size:62px;line-height:1.08;color:#ffd23f;-webkit-text-stroke:12px #4a2a0c;paint-order:stroke fill}#pve p{margin:0;font-weight:900;font-size:25px;-webkit-text-stroke:6px #10231b;paint-order:stroke fill}#pve .u{font-family:"Zen Kaku Gothic New";font-weight:700;font-size:22px;background:#fffdf6;color:#10231b;border-radius:999px;padding:9px 22px}</style><div class="i"></div><h1>どうぶつ<br>ベースボール</h1><p>スマホのブラウザで、<br>無料ですぐ遊べる</p><div class="u">baseball.umimachilab.com</div>'; document.body.append(d); });
    await t.js("TEAM_ORDER.forEach(k=>{const s=document.createElement('span');s.style.background=TEAM_COL[k][0];const i=new Image();i.src=teamIcon(k);s.append(i);document.querySelector('#pve .i').append(s)})");
    await t.js('celebrate(now_()+.1,16)'); await t.roll(); t.flash();
    const pop = (sel, at) => x => `{const u=Math.max(0,Math.min(1,(${x}-${at})/.3)),e=u<1?1-Math.pow(1-u,3)*(1-.9*Math.sin(u*3.14)):1;document.querySelectorAll('${sel}').forEach(n=>{n.style.opacity=u;n.style.transform='scale('+(.4+.6*e)+')'})}`;
    const parts = [pop('#pve h1', 0), ...[0, 1, 2, 3, 4].map(i => pop(`#pve .i span:nth-child(${i + 1})`, .4 + i * .11)), pop('#pve p', BAR * .75), pop('#pve .u', BAR * 1.25)];
    await t.shoot(L, x => HOLD([Math.sin(x * .12) * 10, 9 + x * .5, 26 - x * 1.2], [0, 14, -80], 58) + ';' + parts.map(f => f(x)).join(''));
  }
};
if (process.argv[1].endsWith('scenes.mjs')) {
  const [out, ...only] = process.argv.slice(2), st = await studio();
  try { for (const [k] of ORDER) if (!only.length || only.includes(k)) await st.scene(k, out, t => S[k](t, LEN[k])); } finally { await st.close(); }
}
