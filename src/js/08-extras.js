/* ===== お楽しみ要素：動物ハプニングの見た目 / 応援スタンプ（オンライン） / ホームラン競争 =====
   ハプニングの種類と確率は 01-core の HAP・rollHap、効果は 01-core（resolveCore・launchBall）。ここは見た目だけで、試合の乱数は使わない。 */

/* ---- 動物ハプニングの見た目。球が来ている間は消して、打つ・投げる邪魔をしない ---- */
const hapFx = { k: 0, yarn: null, bird: null, zzz: null };
const NAP_I = 5;                                              // FPOS のセンター
function hapSprite(w, h, draw) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(w, h, draw), transparent: true, depthWrite: false }));
  s.visible = false; scene.add(s); return s;
}
function hapFxInit() {                                         // 最初に必要になったときに1回だけ作る
  if (hapFx.yarn) return;
  hapFx.yarn = hapSprite(128, 128, g => {
    g.clearRect(0, 0, 128, 128); g.lineWidth = 5; g.lineCap = 'round';
    g.fillStyle = '#f0708e'; g.strokeStyle = '#3a2a24'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill(); g.stroke();
    g.save(); g.clip(); g.strokeStyle = '#b8385a';
    for (let i = -3; i < 4; i++) { g.beginPath(); g.ellipse(64 + i * 17, 64 + i * 6, 14, 58, 0.5, 0, 7); g.stroke(); }
    g.restore();
  });
  hapFx.bird = hapSprite(128, 128, g => {
    g.clearRect(0, 0, 128, 128); g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#3a2a24';
    g.fillStyle = '#5fb7e8'; g.beginPath(); g.moveTo(30, 74); g.lineTo(4, 58); g.lineTo(12, 88); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(62, 74, 38, 34, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(68, 86, 22, 17, 0, 0, 7); g.fill();
    g.fillStyle = '#ffb42e'; g.beginPath(); g.moveTo(97, 62); g.lineTo(122, 70); g.lineTo(97, 80); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#1b1a1f'; g.beginPath(); g.arc(80, 62, 6, 0, 7); g.fill();
    g.fillStyle = '#3f8fc4'; g.beginPath(); g.ellipse(46, 74, 18, 12, 0.5, 0, 7); g.fill(); g.stroke();
  });
  hapFx.zzz = hapSprite(128, 128, g => {
    g.clearRect(0, 0, 128, 128); g.fillStyle = '#ffffff'; g.strokeStyle = '#2b3a66'; g.lineJoin = 'round';
    [[14, 118, 44], [50, 84, 58], [82, 46, 46]].forEach(([x, y, s]) => { g.font = '900 ' + s + 'px sans-serif'; g.lineWidth = 9; g.strokeText('Z', x, y); g.fillText('Z', x, y); });
  });
}
const yarnAt = (now, out) => out.set(15 * Math.sin(now * 0.7), 0.75, -31 + 5 * Math.cos(now * 1.1));
function updateHapFx(now, dt) {
  const y = hapOn('yarn'), n = hapOn('nap'), h = hapOn('hop'), bd = !!(ball && ball.bird) && !ball.done && !play;
  if (y || n || bd) hapFxInit();
  const quiet = phase === 'deliver' || phase === 'fly' || phase === 'idle';
  hapFx.k = clamp(hapFx.k + ((y || n || h) && !quiet ? dt * 5 : -dt * 8), 0, 1);
  if (!hapFx.yarn) return;
  hapFx.yarn.visible = y && hapFx.k > 0.02;
  if (hapFx.yarn.visible) { yarnAt(now, hapFx.yarn.position); hapFx.yarn.scale.setScalar(1.5 * hapFx.k); hapFx.yarn.material.rotation = -9 * Math.sin(now * 0.7); }
  hapFx.zzz.visible = n && hapFx.k > 0.02 && napping();
  if (hapFx.zzz.visible) { hapFx.zzz.position.set(FPOS[NAP_I][0] + 3, 4.2 + Math.sin(now * 2) * 0.5, FPOS[NAP_I][1]); hapFx.zzz.scale.setScalar(5 * hapFx.k); }
}
function updateHapBird(now) {                                  // 球の位置が決まったあとに、球の上へ重ねる
  if (!hapFx.bird) return;
  const on = !!(ball && ball.bird) && !ball.done && !play && ballMesh.visible;
  hapFx.bird.visible = on;
  if (on) { hapFx.bird.position.copy(ballMesh.position); hapFx.bird.position.y += 0.1 + Math.abs(Math.sin(now * 12)) * 0.03; hapFx.bird.scale.setScalar(0.24); }
}
/* センターが眠っているか（アウトになる打球を追うときだけ、起きて走る） */
function napping() { return hapOn('nap') && brawlK(now_()) <= 0 && !(play && play.bi === NAP_I && play.caught); }
/* 野手1人の体の位置を、ハプニングに合わせて動かす */
function hapPose(J, i, x, z, yaw, now) {
  if (i === NAP_I && napping()) return superPose(J, 'dive', 1.1, x, z, yaw);
  // 打球を追う野手・塁に入る野手のほかは、跳び続ける
  if (hapFx.k > 0 && hapOn('hop') && !(play && (play.bi === i || (play.cover && play.cover[i])))) { const up = 1.1 * hapFx.k * Math.abs(Math.sin(now * 6 + i * 1.3)); for (const k in J) J[k].y += up; }
  return J;
}

/* ---- 応援スタンプ（オンライン）：試合の結果には関わらない。古い版の相手は、この通知を無視する ---- */
const STAMPS = [['👍', 'ナイス！'], ['😮', 'すごい！'], ['😱', 'うわー！'], ['😅', 'ドンマイ！'], ['🔥', '負けないぞ！'], ['🙏', 'ありがとう！']];
const stampS = { sent: -9, got: -9, tm: {} };
function setStampTray(on) { $('#stampTray').hidden = !on; $('#stampBtn').setAttribute('aria-expanded', on ? 'true' : 'false'); }
function updateStampBtn() {
  const on = online && onl.started && !onl.finished && phase !== 'idle';
  $('#stampBtn').hidden = !on;
  if (!on) { setStampTray(false); ['#stampMe', '#stampYou'].forEach(s => $(s).classList.remove('show')); }
}
function showStamp(i, mine) {
  const id = mine ? '#stampMe' : '#stampYou', el = $(id), side = mine ? onl.side : (onl.side === 'home' ? 'away' : 'home');
  el.textContent = '';
  const im = new Image(); im.src = teamIcon(side); im.alt = '';
  const e = document.createElement('b'), t = document.createElement('span'); e.textContent = STAMPS[i][0]; t.textContent = STAMPS[i][1];
  if (mine) el.append(im, e); else el.append(im, e, t);              // 自分のぶんは小さく（投手にかからないように）
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(stampS.tm[id]); stampS.tm[id] = setTimeout(() => el.classList.remove('show'), 2600);
}
function sendStamp(i) {
  setStampTray(false);
  if (!online || !onl.started || onl.finished || !STAMPS[i] || now_() - stampS.sent < 1.5) return false;   // 連打よけ
  stampS.sent = now_(); send('stamp', { i }); showStamp(i, true); return true;
}
function receiveStamp(m) {
  if (!online || !onl.started || !Number.isInteger(m.i) || !STAMPS[m.i] || now_() - stampS.got < 1) return;
  stampS.got = now_(); showStamp(m.i, false); if (ac) burst(880, 0.09, 0.12, 'triangle');
}
STAMPS.forEach(([e, t], i) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = e + ' ' + t;
  b.addEventListener('click', () => sendStamp(i)); $('#stampTray').appendChild(b);
});
$('#stampBtn').addEventListener('click', () => { audioInit(); setStampTray($('#stampTray').hidden); });

/* ---- ホームラン競争：10球。1本1点、最後の1球だけ2点。打者の力は全チーム同じ（点数を友達と比べられるように） ---- */
const DERBY_N = 10, DERBY_KEY = 'yakyu-derby', DERBY_HINT = 'ボールの少し下を叩くと、よく飛ぶ';
function derbyBest() {
  try { const v = JSON.parse(localStorage.getItem(DERBY_KEY) || '{}') || {}; return { pts: Number(v.pts) || 0, dist: Number(v.dist) || 0 }; } catch (e) { return { pts: 0, dist: 0 }; }
}
function showDerbyMenu(page) {
  const b = derbyBest(), ts = page ? TEAM_ORDER.slice(3) : TEAM_ORDER.slice(0, 3);
  const o = { title: 'ホームラン競争', text: DERBY_N + '球で何本打てる？ 1本1点、最後の1球は2点。\n' + (b.pts ? '自己ベスト ' + b.pts + '点　最長 ' + b.dist + 'm' : 'どのチームでも、打者の力は同じです。') };
  ts.forEach((t, i) => { o['b' + (i + 1)] = [ROSTER[t].name, () => startDerby(t), t]; });
  if (page) { o.b3 = ['◀ もどる', () => showDerbyMenu(0)]; } else { o.b4 = ['ほかのチーム ▶', () => showDerbyMenu(1)]; o.b5 = ['もどる', showCpuMenu]; }
  overlay(o);
}
function startDerby(team) {
  audioInit(); story = null; match = null; clearPlay();
  derby = { team, n: 0, pts: 0, hr: 0, best: 0, streak: 0 };
  mode = 'bat'; newGame(); G.skill = { crit: 0, vn: 0 };
  const bats = ROSTER[team].bat; teamState(team).order = bats.reduce((a, x, i) => x[2] > bats[a][2] ? i : a, 0);   // 見た目は、そのチームの一番の長距離打者
  $('.seg').hidden = true; $('#menuBtn').hidden = false; $('#pitches').hidden = true; $('#overlay').hidden = true;
  setTeams(); resize(); phase = 'wait'; nextAt = now_() + 2.6; hud();
  showBanner(DERBY_N + '球勝負！', '何本スタンドに入る？', 'g'); setHint(DERBY_HINT);
}
function derbyPitch() {
  const n = derby.n, key = n < 3 ? 'str' : ['str', 'cur', 'str', 'sli', 'chg', 'two'][Math.floor(Math.random() * 6)];
  launchBall({ key, speed: 104 + n * 2.6 + rnd(-3, 3) - (key === 'cur' || key === 'chg' ? 10 : 0), tx: rnd(-0.55, 0.55), ty: rnd(-0.5, 0.5) });
}
function derbyResolve(c, C) {
  const now = now_(), last = derby.n === DERBY_N - 1;
  phase = 'result'; ball.done = true; play = null; derby.n++;
  let t, sub = '', tn = 'n', delay = 0, cheer = 0;
  if (c.kind === 'take' || c.kind === 'miss') {
    if (!ball.mitt) sfx.mitt(ball.speed);
    t = c.kind === 'take' ? '見逃し' : '空振り'; tn = 'b'; derby.streak = 0;
    ghostOn = true; ghostRing.position.set(ball.tgt.x, ball.tgt.y, 0.005);
    nextAt = now + 1.4;
  } else {
    const hr = c.kind === 'play' && c.bases === 4;
    sfx.crack(c.q, c.kind, hr); commentContact(c);
    play = makePlay(c, ball.tgt.clone(), now); play.sp = null; if (play.caught) play.endY = 1.35;
    const m = Math.round(play.dist);
    if (hr) {
      derby.hr++; derby.streak++; derby.pts += last ? 2 : 1; derby.best = Math.max(derby.best, m);
      t = 'ホームラン！'; sub = m + 'm' + (last ? '　ラスト2点！' : derby.streak > 1 ? '　' + derby.streak + '連発！' : ''); tn = 'g'; cheer = 1.6;
      bgmHR(); celebrate(now + 0.5, last || derby.streak > 2 ? 6 : 3);
    } else {
      derby.streak = 0;
      t = c.kind === 'foul' ? 'ファウル' : c.launch >= 15 && c.dist >= 80 ? 'おしい！' : c.launch < 15 ? '上がらない…' : '届かない…';
      if (c.kind === 'play') sub = m + 'm';
    }
    delay = Math.min(play.T, 2.4) * 0.9; nextAt = now + Math.max(2.2, play.T + 1.2);
    playShot(play, now); shakeUntil = now + (hr ? 0.25 : 0.12); shakeAmp = hr ? 0.03 : 0.012;
    fxFlash = now; flashRing.position.set(C.x, C.y, 0.02);
  }
  queueBanner(now + delay, t, sub, tn, cheer); setHint('');
}
function derbyNext() {
  clearPlay();
  if (derby.n >= DERBY_N) { showDerbyOver(); return; }
  phase = 'wait'; nextAt = now_() + 1.5; hud(); setHint(DERBY_HINT);
  if (derby.n === DERBY_N - 1) { showBanner('ラスト1球！', '入れば2点', 'g'); nextAt += 0.8; }
}
function showDerbyOver() {
  const d = derby, b = derbyBest(), rec = d.pts > b.pts;
  try { localStorage.setItem(DERBY_KEY, JSON.stringify({ pts: Math.max(d.pts, b.pts), dist: Math.max(d.best, b.dist) })); } catch (e) {}
  idle(); derby = null;
  if (rec) celebrate(now_() + 0.2, 6);
  overlay({ clear: rec, title: d.pts + '点！', text: (rec ? '新記録！\n' : '') + 'ホームラン ' + d.hr + '本' + (d.best ? '　最長 ' + d.best + 'm' : '') + '\n自己ベスト ' + Math.max(d.pts, b.pts) + '点　最長 ' + Math.max(d.best, b.dist) + 'm',
    b1: ['もう一度', () => startDerby(d.team)], b2: ['友達に送る', () => shareLink('「どうぶつベースボール」のホームラン競争で ' + d.pts + '点' + (d.best ? '（最長' + d.best + 'm）' : '') + '！ 超えられる？', PAGES_URL)], b3: ['メニュー', showMenu] });
}
