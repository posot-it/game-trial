// 랩실에 누구 있나: 규칙, 이야기, 소리
import { makeWorld, ROOMS } from './world.js';
import { makeEscape, HISTORY, TODAY } from './escape.js';

const SPEED = 1; // 시험할 때만 올려요
const $ = (s) => document.querySelector(s), G = $('#g'), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);

/* ---------- 저장 ----------
   esc: 1부 진행 {inv, sv, hints, sec, cd, done}, sur: 2부 진행 {act, ends} */
const KEY = 'lab-one-v1';
const World = { read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, write(p) { try { localStorage.setItem(KEY, JSON.stringify({ ...World.read(), ...p })); } catch {} } };
const esc = () => World.read().esc || {}, has = (k) => (esc().inv || []).includes(k), sur = () => ({ act: 0, ends: [], ...(World.read().sur || {}) });

/* ---------- 난이도 ---------- */
const ACTS = [
  { from: 0, to: 34, h: [3, 0], end: [4, 0], ha: [8, 11], dy: 0, name: '1막', tip: [['원본 100% 보내기', '전송 화면을 켜 두면 올라가요. 계단·복도는 CCTV로만 보여요', '📤'], ['발소리가 또렷해지면 가까이', 'CCTV에서 소리를 내 돌려보내요', '📹'], ['열쇠 소리 = 문 앞', '문 잠그기 → 발소리가 멀어지면 풀기', '🚪']] },
  { from: 34, to: 67, h: [4, 0], end: [5, 0], ha: [9, 13], dy: [8, 11], name: '2막', tip: [] },
  { from: 67, to: 100, h: [5, 0], end: [6, 0], ha: [6.5, 9.5], dy: [6.5, 9], name: '3막', tip: [] },
];
const COST = { base: .48, pc: .28, lock: 1.45, lamp: 1.3 };
const RATE = 34 / 44;

/* ---------- 소리 ---------- */
let ac, mast, muf, snd = true, amb;
function A0() { if (!snd) return null; try { if (!ac) { ac = new AudioContext(); mast = ac.createGain(); mast.gain.value = .9; const c = ac.createDynamicsCompressor(); muf = ac.createBiquadFilter(); muf.type = 'lowpass'; muf.frequency.value = 18000; mast.connect(muf).connect(c).connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); return ac; } catch { return null; } }
function out(pan) { if (!pan) return mast; const p = ac.createStereoPanner(); p.pan.value = pan; p.connect(mast); return p; }
function nz(len, f, q, v, t = 0, ty = 'lowpass', atk = .02, pan = 0) { const a = A0(); if (!a) return; const b = a.createBuffer(1, a.sampleRate * len, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), l = a.createBiquadFilter(), g = a.createGain(), n = a.currentTime + t; s.buffer = b; l.type = ty; l.frequency.value = f; l.Q.value = q; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + atk); g.gain.linearRampToValueAtTime(0, n + len); s.connect(l).connect(g).connect(out(pan)); s.start(n); }
function tn(f, len, v, t = 0, ty = 'sine', end = 0, pan = 0) { const a = A0(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), n = a.currentTime + t; o.type = ty; o.frequency.setValueAtTime(f, n); if (end) o.frequency.exponentialRampToValueAtTime(end, n + len); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .006); g.gain.linearRampToValueAtTime(0, n + len); o.connect(g).connect(out(pan)); o.start(n); o.stop(n + len + .02); }
const X = {
  // 가까울수록 크고 또렷하고 빠르게, 멀면 먹먹하게 울려요
  step(v = .3, pan = 0, n = 4) { const k = clamp(v / .75, 0, 1), gap = .62 - .24 * k; for (let i = 0; i < n; i++) { const t = i * gap + Math.random() * .03, a = v * (i % 2 ? .82 : 1);
    nz(.11, 160 + 420 * k, .8, a * 1.5, t, 'lowpass', .004, pan); tn(70, .09, a * .55, t, 'sine', 42, pan);
    if (k > .15) nz(.035, 1200 + 2600 * k, 1.5, a * k * .7, t + .012, 'bandpass', .002, pan); // 구두 굽
    if (k > .5) nz(.14, 2600, .7, a * .16, t + .07, 'bandpass', .05, pan); // 바닥 끌림
    if (k < .3) nz(.22, 300, .7, a * .5, t + .15, 'lowpass', .03, -pan * .5); // 계단 울림
  } },
  keys() { for (let i = 0; i < 6; i++) tn(2600 + Math.random() * 1800, .05, .05, i * .07, 'triangle'); }, knob() { nz(.06, 1700, 3, .4, 0, 'bandpass', .004); nz(.06, 1400, 3, .4, .13, 'bandpass', .004); },
  knock(n = 3) { for (let i = 0; i < n; i++) { tn(150, .13, .5, i * .36, 'sine', 70); nz(.05, 1300, 2, .25, i * .36, 'bandpass', .004); } }, lock() { nz(.05, 1700, 3, .5, 0, 'bandpass', .004); tn(120, .14, .45, .04, 'triangle', 62); },
  relay() { nz(.04, 2600, 2, .5, 0, 'bandpass', .004); tn(74, .7, .35, .02, 'sine', 40); }, click() { nz(.02, 3200, 2, .22, 0, 'bandpass', .003); }, msg() { tn(880, .09, .07); tn(1174, .15, .07, .09); },
  inh() { nz(.7, 1500, .9, .13, 0, 'bandpass', .45); }, exh() { nz(.9, 800, .8, .16, 0, 'bandpass', .12); }, cough() { nz(.16, 900, 1, .6, 0, 'bandpass', .01); nz(.2, 700, 1, .6, .24, 'bandpass', .01); },
  gasp() { nz(.5, 1700, .8, .5, 0, 'bandpass', .12); nz(.8, 900, .8, .3, .6, 'bandpass', .25); }, ring(v) { tn(4100, .7, v); }, mutter() { for (let i = 0; i < 5; i++) tn(110 + Math.random() * 60, .16, .16, i * .19, 'sawtooth', 90, .25); }, away() { for (let i = 0; i < 6; i++) { tn(92, .1, .36 * (1 - i / 7), i * .45, 'sine', 46, -.2 - i * .12); nz(.06, 620 - i * 60, 1, .25 * (1 - i / 7), i * .45, 'lowpass', .004, -.2 - i * .12); } }, him() { nz(1.4, 620, 1.2, .3, 0, 'bandpass', .8, .7); nz(1.5, 380, 1, .34, 1.4, 'bandpass', .4, .7); }, cloth() { nz(.5, 2400, .6, .09, 0, 'bandpass', .2, .5); }, beat() { tn(58, .13, .5, 0, 'sine', 40); tn(52, .12, .36, .22, 'sine', 38); },
  boo() { nz(1.1, 1700, .7, .85, 0, 'bandpass', .008); tn(88, 1.4, .6, 0, 'sawtooth', 34); tn(932, .55, .2, 0, 'sawtooth', 380); tn(987, .55, .16, .01, 'sawtooth', 300); }, low() { tn(47, 3.2, .42, 0, 'sine', 31); }, type(n = 12) { for (let i = 0; i < n; i++) nz(.022, 2100 + Math.random() * 1500, 3, .2, i * .13 + Math.random() * .06, 'bandpass', .003, .5); }, ok() { [523, 659, 784].forEach((f, i) => tn(f, .3, .08, i * .12, 'triangle')); }, die() { tn(210, 2.2, .3, 0, 'sawtooth', 28); },
};
function hum(on) { const a = on ? A0() : ac; if (!a) return; if (on && !amb) { amb = [[60, .05], [120.5, .018], [41, .05]].map(([f, v]) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.value = v; o.connect(g).connect(mast); o.start(); return o; }); } else if (!on && amb) { amb.forEach((o) => o.stop()); amb = null; } }

/* ---------- 상태 ---------- */
let W, S, E, run = 0, last = 0, spd = SPEED;
const fresh = (n) => ({ act: n, up: ACTS[n].from, pw: 100, lung: 100, pc: false, was: false, tab: 'send', cam: 1, lock: false, hold: false, lamp: false, el: 0, ha: { at: 0, t: rnd(...ACTS[n].ha) * (n ? 1 : .8), g: 0, l: 0, seen: 0 }, dy: { st: 0, t: ACTS[n].dy ? rnd(...ACTS[n].dy) : 1e9, g: 0, h: 0 }, fake: 1e9, lure: 0, amb: 3, fakeOn: 0, bt: 0, note: {}, fin: null });
let mode = 'title', view = -1;

/* ---------- 화면 ---------- */
const files = ['원본_실험결과_1차.csv', '원본_실험결과_2차.csv', '효과없음_통계.xlsx', '가짜구매_영수증.pdf', '현미경사진_원본.zip', '서버_접속기록.txt', '그림3_수정전.tif', '학위논문_v41.zip', '학위논문_v44.zip', '학위논문_최종_v47.zip'];
function talk(t, who) { const p = el('p', who ? '' : 's'); if (who) { p.append(el('b', '', who)); X.msg(); } p.append(t); const T = $('#talk'); T.append(p); while (T.children.length > 2) T.firstChild.remove(); setTimeout(() => p.remove(), 2600 + t.length * 75); }
function once(k, f) { if (!S.note[k]) { S.note[k] = 1; f(); } }
function setPc(on, quiet) { if (S.pc === on) return; S.pc = on; if (!quiet) X.click(); ui(); }
function setLock(on) { if (S.lock === on) return; S.lock = on; W.lock(on); X.lock(); ui(); }
function ui() {
  G.classList.toggle('pc', S.pc && !S.fin); $('#bp').textContent = S.tab === 'cctv' ? '📤 전송 화면' : '📹 CCTV'; $('#bp').classList.toggle('on', S.tab === 'cctv');
  $('#bl').firstChild.textContent = S.lock ? '🔓 문 풀기' : '🚪 문 잠그기'; $('#bl').classList.toggle('on', S.lock); $('#bl small').textContent = S.lock ? '전력이 빨리 닳는 중' : '전력 많이 씀';
  const cc = S.tab === 'cctv'; $('#send').hidden = cc; $('#cctv').hidden = !cc; document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === S.tab)); document.querySelectorAll('#cams button').forEach((b, i) => b.classList.toggle('on', i === S.cam));
  $('#pc').classList.toggle('mini', !cc);
  view = S.pc && cc ? S.cam : -1; $('#cv').classList.toggle('cam', view >= 0); $('#noise').hidden = view < 0;
  if (view >= 0) $('#hole b').textContent = ROOMS[S.cam];
}
function hud() {
  const A = ACTS[S.act], k = clamp((S.up - A.from) / (A.to - A.from), 0, 1), m = Math.floor(A.h[0] * 60 + A.h[1] + k * ((A.end[0] - A.h[0]) * 60 + A.end[1] - A.h[1]));
  const t = `0${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; $('#time').textContent = t;
  $('#pw b').textContent = Math.ceil(S.pw) + '%'; $('#pw i').style.transform = `scaleX(${S.pw / 100})`; $('#pw').classList.toggle('lo', S.pw < 25);
  $('#pct').textContent = Math.floor(S.up) + '%'; $('#bar i').style.transform = `scaleX(${S.up / 100})`;
  const n = Math.floor(S.up / 10); if ($('#files').childElementCount !== n + 1) { $('#files').textContent = ''; for (let i = Math.max(0, n - 5); i <= n; i++) $('#files').append(el('div', '', i < n ? files[i] + '  전송됨' : (files[i] || '') + '  보내는 중')); while ($('#files').childElementCount < n + 1) $('#files').prepend(el('div')); }
  $('#bh i').style.transform = `scaleX(${S.lung / 100})`; $('#bh').classList.toggle('lo', S.lung < 30); $('#bh').classList.toggle('on', S.hold);
  if (view >= 0) $('#hole em').textContent = `CAM ${S.cam + 1}  ${t}:${String(Math.floor(S.el * 7) % 60).padStart(2, '0')}`;
}
function noise() { const c = $('#noise'); if (c.hidden) return; const x = c.getContext('2d'), d = x.createImageData(160, 200); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255 * ((i / 640 | 0) % 3 ? .75 : 1); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }
function hole() { const a = G.getBoundingClientRect(), b = $('#hole').getBoundingClientRect(), n = $('#noise').style; const r = { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height }; n.left = r.x + 'px'; n.top = r.y + 'px'; n.width = r.w + 'px'; n.height = r.h + 'px'; return r; }

/* ---------- 한 순간씩 ---------- */
function tick(dt) {
  const A = ACTS[S.act], H = S.ha, D = S.dy; S.el += dt;
  // 숨
  if (S.hold) { S.lung = Math.max(0, S.lung - 11 * dt); if (S.lung < 45 && (S.rt = (S.rt || 0) - dt) <= 0) { S.rt = .6; X.ring((45 - S.lung) / 900); } if (S.lung <= 0) { release(); X.cough(); if (D.st === 3) return dead('do'); if (S.fin) return dead('ha'); } } else S.lung = Math.min(100, S.lung + 15 * dt);
  if (S.hold || D.st === 3 || H.at === 3 || S.fin) { S.bt -= dt; if (S.bt <= 0) { S.bt = S.hold ? .4 + .55 * S.lung / 100 : S.fin || D.st === 3 ? .62 : .85; X.beat(); if (S.hold) { X.beat(); navigator.vibrate?.([30, 110, 22]); } } }
  if (S.fin) return finale(dt);
  // 전력
  S.pw = Math.max(0, S.pw - dt * (COST.base + (S.pc ? COST.pc : 0) + (S.lock ? COST.lock : 0) + (S.lamp ? COST.lamp : 0)));
  if (S.pw < 25) once('low', () => { X.relay(); talk('비상 전력이 얼마 안 남았다.'); });
  if (S.pw <= 0) return dead('pw');
  // 전송
  if (S.pc) S.up += RATE * dt * (S.tab === 'send' ? 1 : .5);
  if (S.lure > 0) S.lure = Math.max(0, S.lure - dt); $('#lure').disabled = S.lure > 0; $('#lure').textContent = S.lure > 0 ? `📢 다시 쓰기까지 ${Math.ceil(S.lure)}초` : '📢 계단에서 소리 내기';
  if (H.at < 3 && (S.amb -= dt) <= 0) { S.amb = [6, 4.2, 2.6][H.at]; X.step([.1, .26, .6][H.at], [-.8, -.6, .6][H.at], [2, 3, 3][H.at]); if (H.at === 2 && Math.random() < .6) setTimeout(() => X.keys(), 900); }
  // 하선배
  const watched = view === H.at && H.at < 3;
  if (H.at < 3) { H.seen = watched ? H.seen + dt : 0; if (!watched || H.seen > 5) H.t -= dt; if (H.t <= 0) { H.at++; H.seen = 0; H.t = rnd(...A.ha) * (H.at === 3 ? 1 : .72); W.setHa(H.at); X.step([.1, .26, .6, .8][H.at], [-.8, -.6, .6, 0][H.at], H.at === 3 ? 5 : 3); S.amb = 5; if (H.at === 3) { H.g = 6.2 + (has('receipt') ? 1.5 : 0) - S.act * .5; H.l = 0; setTimeout(() => X.keys(), 1500); } if (H.at) jolt(); } }
  else {
    H.g -= dt; const p = Math.floor(H.g * 1.4); if (S.lock) { H.l += dt; H.g = Math.max(H.g, .8); W.knob(Math.sin(S.el * 34) * .4 * (Math.sin(S.el * 3) > 0 ? 1 : 0)); if (p !== H.p) { H.p = p; } if (Math.floor(H.l * 1.1) !== H.q) { H.q = Math.floor(H.l * 1.1); X.knob(); } if (H.l > 3.4) { H.at = 0; H.t = rnd(...A.ha) * 1.35; W.setHa(0); W.knob(0); X.away(); } }
    else { W.knob(0); if (H.g <= 0) return dead('ha'); }
  }
  // 가짜 노크
  S.fake -= dt; if (S.fake <= 0 && H.at !== 3) { S.fake = 1e9; S.fakeOn = 1; X.knock(3); talk('문 좀 열어 봐. 나 카드 두고 왔어.', '하선배'); }
  // 한도윤
  if (D.st < 3) { const w = view === 3; if (!w) D.t -= dt * (S.pc && S.tab === 'send' ? 1.45 : 1); if (D.t <= 0) { D.st++; D.t = rnd(...A.dy) * .8; W.setDo(D.st); X.cloth(); if (D.st === 1) once('up', () => { X.type(5); }); if (D.st === 3) { D.g = 6.8 - S.act * .4; D.h = 0; X.him(); once('him', () => {}); } } }
  else { if (S.hold && !S.pc) { D.h += dt; if (D.h > 3) { D.st = 0; D.t = rnd(...A.dy) * 1.3; W.setDo(0); X.cloth(); once('back', () => talk('숨소리가 사라졌다. PC 3 의자가 삐걱거린다.')); } } else { D.g -= dt; if (D.g <= 0) return dead('do'); } W.dim = Math.random() < .2 ? .35 : 1; }
  if (D.st !== 3) W.dim = 1;
  if (S.up >= A.to) { S.up = A.to; return next(); }
}
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) { last = now; return; }
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (S && mode === 'play') { for (let i = 0; i < spd && mode === 'play'; i++) tick(dt); hud(); }
  if (mode === 'esc') E.tick(dt * spd);
  const h = S && mode === 'play' && S.hold; if (mode !== 'esc') strain(h ? clamp(1 - S.lung / 100, 0, 1) : 0, !!h); W.look.shake = h && !calm ? Math.max(W.look.shake, (1 - S.lung / 100) * .012) : W.look.shake;
  W.near = mode === 'play' && S.pc; if (mode === 'play') W.monOn = !S.hold && !S.fin; if (mode === 'esc') { W.near = false; W.monOn = true; } if (mode === 'play' && !S.fin) W.lampFix = 0; W.lamp = W.lampFix || (S && S.lamp ? 1 : 0);
  if (mode === 'play') {
    if (view < 0 && S.dy.st === 3 && !S.pc) { const k = S.hold ? clamp(1 - S.dy.h / 3, 0, 1) : clamp(1 - S.dy.g / 7, .15, 1); W.peek(k); } else if (S.dy.st === 3) W.setDo(3);
    if (S.fin) { /* 카메라는 finale()이 움직여요 */ } else if (!S.pc) { W.look.p.set(0, 1.4, .62); W.look.t.set(0, 1.12, -3); } else { W.look.p.set(0, 1.55, .85); W.look.t.set(0, 1.05, -3); } // 전송 창 위로 방과 문이 보이게
    W.me.visible = view === 3;
  }
  W.lift = mode === 'play' && S.pc && !S.fin && S.tab === 'send' ? .17 : 0;
  W.hideFar = mode === 'play' && !S.fin;
  noise(); W.draw(view, dt, view >= 0 ? hole() : null);
}

/* 화면 가운데 잠깐 뜨는 알림 */
let midT;
function mid(title, text, ms = 4500) { const m = $('#mid'); clearTimeout(midT); m.hidden = false; m.textContent = ''; m.append(el('b', '', title), el('span', '', text)); X.msg(); midT = setTimeout(() => (m.hidden = true), ms); }

/* ---------- 조작 ---------- */
function muffle(on) { if (ac && muf) muf.frequency.setTargetAtTime(on ? 1300 : 18000, ac.currentTime, .08); }
function strain(k, on) { G.style.setProperty('--s', on ? k.toFixed(3) : 0); G.style.setProperty('--beat', (.95 - .55 * k).toFixed(2) + 's'); G.classList.toggle('hold', on); muffle(on); }
function jolt() { if (calm) return; G.classList.remove('jolt'); void G.offsetWidth; G.classList.add('jolt'); }
function release() { if (!S || !S.hold) return; S.hold = false; S.lung < 50 ? X.gasp() : X.exh(); if (S.was && mode === 'play' && !S.fin) setPc(true, 1); S.was = false; }
function holdOn() { if (mode !== 'play' || S.hold || S.lung < 8) return; S.hold = true; S.was = S.pc; X.inh(); if (S.pc) setPc(false, 1); if (S.lamp) lampOn(false); }
function lampOn(on) { if (!S || S.lamp === on) return; S.lamp = on; X.click(); $('#lamp').classList.toggle('on', on); if (on && S.fakeOn && S.ha.at !== 3) { S.fakeOn = 0; X.low(); talk('복도에는 아무도 없다.'); } }
const play = () => mode === 'play' && !S.fin;
$('#bp').onclick = () => { if (!play() || S.hold) return; S.tab = S.tab === 'cctv' ? 'send' : 'cctv'; if (S.tab === 'cctv') S.cam = clamp(S.cam, 0, 2); X.click(); ui(); };
$('#lure').onclick = () => {
  if (!play() || S.lure > 0) return; const H = S.ha; S.lure = 18; S.pw = Math.max(1, S.pw - 3); X.knock(2);
  if (H.at === 1 || H.at === 2) { H.at = 0; H.t = rnd(...ACTS[S.act].ha) * 1.2; W.setHa(0); X.away(); mid('속았다!', '계단 쪽으로 돌아갔어요.', 2200); }
  else mid(H.at === 3 ? '이미 문 앞이에요' : '원래 계단에 있었어요', H.at === 3 ? '문을 잠그세요.' : 'CCTV로 위치를 보고 눌러요.', 2200);
};
$('#bl').onclick = () => play() && setLock(!S.lock);
$('#bh').addEventListener('pointerdown', (e) => { e.preventDefault(); A0(); holdOn(); }); $('#bh').addEventListener('contextmenu', (e) => e.preventDefault());
$('#lamp').addEventListener('pointerdown', (e) => { e.preventDefault(); if (play() && !S.hold) lampOn(true); }); $('#lamp').addEventListener('contextmenu', (e) => e.preventDefault());
for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, () => { release(); lampOn(false); });
$('#tabs').onclick = (e) => { const b = e.target.closest('button'); if (b && play()) { S.tab = b.dataset.t; X.click(); ui(); } };
ROOMS.forEach((r, i) => { const b = el('button', '', r); b.onclick = () => { if (!play()) return; S.cam = i; X.click(); nz(.12, 3000, .6, .1, 0, 'highpass'); ui(); }; $('#cams').append(b); });
$('#mute').onclick = () => { snd = !snd; if (!snd) { hum(false); ac?.suspend(); } else hum(mode === 'play'); $('#mute').textContent = snd ? '🔊 소리 끄기' : '🔇 소리 켜기'; if (!snd) talk('발소리와 숨소리를 들어야 해요. 소리를 켜 주세요.'); };
addEventListener('keydown', (e) => { if (e.repeat || mode !== 'play') return; const k = e.key.toLowerCase(); if (k === ' ' || k === 'shift') { e.preventDefault(); holdOn(); } else if (play()) { if (k === 'e') $('#bp').click(); if (k === 'q') setLock(!S.lock); if (k === 'tab') { e.preventDefault(); S.tab = S.tab === 'send' ? 'cctv' : 'send'; ui(); } if ('1234'.includes(k)) { S.tab = 'cctv'; S.cam = k - 1; setPc(true); ui(); } } });
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (k === ' ' || k === 'shift') release(); if (k === 'f') lampOn(false); });

/* ---------- 장면 ---------- */
const wait = (ms) => { const r = run; return new Promise((y, n) => setTimeout(() => (r === run ? y() : n('stop')), ms / spd)); };
const fade = async (on) => { $('#fl').style.opacity = on ? 1 : 0; await wait(520); };
/* 이야기는 눌러야 넘어가요. who가 있으면 이름표를 붙여요 */
function say(t, who) {
  const r = run, s = $('#say'); s.hidden = false; s.className = ''; s.textContent = '';
  if (who) s.append(el('span', 'who', who)); s.append(el('p', '', t), el('span', 'next', '눌러서 계속 ▶'));
  return new Promise((y, n) => { const at = performance.now(); s.onclick = () => { if (performance.now() - at < 350 / spd) return; s.onclick = null; X.click(); r === run ? y() : n('stop'); }; });
}
function ask(q, o) {
  const r = run, s = $('#say'); s.hidden = false; s.className = 'choose'; s.onclick = null; s.textContent = ''; s.append(el('p', '', q));
  return new Promise((y) => { o.forEach((t, i) => { const [a, b] = [].concat(t); const btn = el('button', 'b', a); if (b) btn.append(el('small', '', b)); btn.onclick = () => { if (r !== run) return; X.click(); s.textContent = ''; y(i); }; s.append(btn); }); });
}
/* 장이 시작될 때: 지금 상황과 할 일을 한 장에 */
function card(kicker, title, items, go, sound) {
  const r = run, c = $('#card'); c.hidden = false; c.textContent = ''; c.append(el('span', 'k', kicker), el('h2', '', title));
  const u = el('ul'); items.forEach(([a, b, ic]) => { const l = el('li'); l.append(el('i', '', ic || '👉'), el('b', '', a), el('span', '', b)); u.append(l); }); c.append(u);
  if (sound) { c.append(el('p', 'snd', '🔊 소리를 켜 주세요')); const t = el('button', 'test', '발소리 들어보기'); t.onclick = () => { A0(); X.step(.45, 0, 4); }; c.append(t); }
  const b = el('button', 'b', go); c.append(b); c.scrollTop = 0;
  return new Promise((y, n) => { b.onclick = () => { A0(); c.hidden = true; r === run ? y() : n('stop'); }; });
}
const shut = () => { const s = $('#say'); s.textContent = ''; s.onclick = null; s.hidden = true; };
function scene() { mode = 'scene'; G.classList.remove('hide'); $('#ctl').style.display = ''; $('#crawl').hidden = true; $('#card').hidden = true; G.classList.remove('play', 'pc', 'hold', 'esc'); $('#mid').hidden = $('#phone').hidden = true; muffle(false); $('#hud').hidden = true; $('#talk').textContent = ''; view = -1; $('#cv').classList.remove('cam'); $('#noise').hidden = true; if (S) { S.hold = S.lamp = false; } $('#lamp').classList.remove('on'); W.me.visible = false; }

async function begin(n, skip) {
  run++; S = fresh(n); $('#cover').hidden = true; hum(true); scene(); reset();
  try {
    if (n === 0) {
      if (!skip) {
        await say('책상으로 문을 막았다. 문을 부수면 경비 아저씨가 올라오니, 하선배도 조용히 열 틈만 노렸다. 나는 배터리가 얼마 없는 휴대폰을 껐다.');
        await say('새벽 3시. 비상 전원이 들어오면서 PC와 인터넷, CCTV가 겨우 살아났다.');
        await say('원본을 연구윤리위원회(연구 부정을 조사하는 곳)에 보내면 끝이다. 다 보내기 전에 하선배가 들어오면 안 된다.');
      }
      shut(); await card('2부 · 새벽 3시', '원본을 끝까지 보내요', ACTS[0].tip, '시작', 1);
    }
    shut(); mode = 'play'; G.classList.add('play'); $('#hud').hidden = false; $('#time').textContent = '';
    if (n === 1) { mid('뒤의 PC 3에 누가 앉았어요', '바로 뒤에서 숨소리가 들리면 ‘숨 참기’를 꾹!', 5500); W.setDo(0); X.type(12); }
    if (n === 2) { mid('둘 다 더 자주 나타나요', '마지막 구간이에요. 소리에 귀 기울이세요.'); X.relay(); }
    setPc(true, 1); ui(); hud();
  } catch (e) { if (e !== 'stop') throw e; }
}
function reset() { W.free = null; W.room = W.alarm = 0; W.monOn = true; W.lampFix = 0; W.setHa(0); W.setDo(ACTS[S.act].dy || S.act ? 0 : -1); W.lock(false); W.knob(0); W.top = 0; W.dim = 1; W.door.rotation.y = 0; W.look.yaw = 0; W.look.p.set(0, 1.36, .62); W.look.t.set(0, 1.26, -3); W.L.em.intensity = 1.1; W.L.pc3.color.set(0x6fa0e0); }
async function next() {
  if (S.act === 2) return startFinale();
  const n = S.act + 1; World.write({ sur: { ...sur(), act: Math.max(sur().act, n) } }); X.ok(); begin(n, 1);
}
const DEAD = {
  ha: ['공동저자', '하선배가 USB를 뽑아 갔다. 다음 달 논문에 내 이름이 두 번째로 올라갔다. 축하 인사를 많이 받았다.', '열쇠 소리가 난 뒤 6초쯤 여유가 있어요. 숨어 있을 때는 발소리가 멈추자마자 숨을 참으세요.'],
  crawl: ['조용한 바닥', '말이 끊긴 순간 신발이 바닥을 긁었다. 연결 문이 천천히 열렸다. “거기 있었네.”', '목소리가 끊기면 바로 손을 떼세요.'],
  do: ['야간 관찰 일지', '프린터가 혼자 돌아간다. ‘대상: 학부연구생. 숨소리로 찾았다.’ 그날부터 PC 3 옆에 의자가 하나 더 있다.', '숨소리가 들리면 PC부터 내려가요. 3초쯤 참으면 돌아가요.'],
  pw: ['정전', '모니터가 꺼졌다. 문이 저절로 풀렸다. 발소리 두 개가 동시에 들어왔다.', '문은 열쇠 소리가 날 때만 잠그고, 그 전에는 CCTV에서 소리를 내 돌려보내세요.'],
};
async function dead(k) {
  const act = S.act, fin = !!S.fin; scene(); run++; $('#fl').style.opacity = 0;
  try {
    if (k === 'ha' || k === 'crawl') { X.knob(); W.setHa(3); W.setDo(-1); W.ha.position.set(.12, 0, -1.25); W.ha.rotation.y = Math.PI; W.look.t.set(0, 1.5, -3); W.door.rotation.y = 1.5; W.monOn = false; W.lampFix = 1; W.top = .035; W.look.shake = calm ? 0 : .06; X.boo(); await wait(1700); }
    if (k === 'do') { W.setHa(-1); W.setDo(1); W.doT.position.set(.02, -.17, calm ? -.5 : -.02); W.doT.rotation.y = Math.PI; W.doT.head.rotation.set(-.1, 0, .3); W.look.p.set(0, 1.4, .62); W.look.t.set(0, 1.42, -3); W.top = .05; W.look.shake = calm ? 0 : .09; G.classList.add('scare'); X.boo(); await wait(1500); G.classList.remove('scare'); }
    if (k === 'pw') { X.die(); W.monOn = false; W.L.em.intensity = 0; hum(false); await wait(1900); X.step(.4, 0, 5); await wait(2200); }
    await fade(true); hum(false); X.low(); cover(DEAD[k][0], DEAD[k][1], DEAD[k][2], [...(fin && sur().fork ? [['갈림길부터 다시', retryFork]] : []), [fin ? '마지막 고비부터' : `${ACTS[act].name}부터 다시`, () => (fin ? retryFin() : begin(act, 1))], ['처음 화면', title]]); $('#fl').style.opacity = 0;
  } catch {}
}

/* ---------- 마지막 고비: 책상 밑. 발이 움직이면 숨 쉬고, 멈추면 참는다 ---------- */
async function startFinale() {
  scene(); World.write({ sur: { ...sur(), act: 2 } });
  try { X.ok(); await say('100%. 원본이 위원회에 도착했다. 하선배는 아직 모른다. USB를 뺏으러 올 것이다.'); X.die(); hum(false); W.monOn = false; W.L.em.intensity = .35; await say('비상 전력이 끊겼다. CCTV도 꺼졌다. 하선배는 이제 화면으로 나를 못 본다. 대신 문 잠금도 풀렸다.'); X.keys(); await say('열쇠 소리. 랩실 문이 열리기 직전, 연결된 옆 시약실로 넘어가 선반 뒤에 숨었다.'); underDesk(); W.setHa(-1); X.knob(); await say('랩실에서 책상을 뒤지는 소리가 난다.'); await say('“…없네. 옆방인가?”', '하선배');
    shut(); await card('마지막 고비 · 시약실', '들키지 않고 버텨요', [['걷는 동안', '숨 쉬기', '👣'], ['멈추면', '‘숨 참기’ 꾹 누르기', '🤫']], '숨기', 1); finPlay(false); } catch {}
}
function retryFin() { run++; S = fresh(2); S.up = 100; $('#cover').hidden = true; scene(); reset(); finPlay(false); }
function retryFork() { run++; S = fresh(2); S.up = 100; $('#cover').hidden = true; scene(); reset(); underDesk(); hum(false); W.monOn = false; W.L.em.intensity = .35; W.setHa(-1); fork(); }
function underDesk() { W.door.rotation.y = 1.5; W.setDo(-1); W.L.em.intensity = .6; W.lampFix = .22; W.look.p.set(4.0, .6, .3); W.look.t.set(4.0, .5, -3); }
/* 경로: [x, z, 바라보는 쪽, 몸을 숙인 정도] */
const ROUTE = { in: [[3.1, -2.7, Math.PI - .9, 0], [3.5, -1.4, Math.PI - .2, .35], [4.8, -1.35, Math.PI + .4, .55]], tape: [[4.8, -1.35, Math.PI + .4, .55], [3.6, -1.1, Math.PI - .3, .8], [4.1, -.95, Math.PI, 1]] };
function finPlay(tape) {
  G.classList.add('hide');
  shut(); mode = 'play'; G.classList.add('play'); S.up = 100; S.lung = 100; S.pc = false; underDesk();
  S.fin = { route: tape ? ROUTE.tape : ROUTE.in, tape, n: 0, walk: true, t: 0, dur: 3.2, miss: 0, step: 0 }; ui(); $('#bp').disabled = $('#bl').disabled = true; $('#lamp').style.display = 'none';
}
function finale(dt) {
  const F = S.fin; if (F.crawl) return crawlTick(dt);
  F.t += dt; const a = F.route[F.n], b = F.route[F.n + 1];
  if (F.walk) {
    const k = Math.min(1, F.t / F.dur), m = (i) => a[i] + (b[i] - a[i]) * k; const st = Math.floor(F.t / .48);
    if (st !== F.step && k < 1) { F.step = st; const near = clamp(1 - (-m(1) - .9) / 2.2, .15, 1); X.step(.2 + .38 * near, clamp((m(0) - 4) / 1.2, -1, 1), 1); jolt(); }
    const dir = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])); W.pose(m(0), m(1), k < .82 ? dir : b[2], F.t / .48 * Math.PI, k < .82 ? 0 : b[3] * (k - .82) / .18);
    W.look.t.set(m(0), .55, m(1));
    if (k >= 1) { F.walk = false; F.t = 0; F.miss = 0; F.dur = 5 + F.n * .5; }
  } else {
    W.pose(b[0], b[1], b[2], 0, b[3]); W.ha.head.rotation.y = Math.sin(F.t * 1.9) * .45; W.look.t.set(b[0], .6 + b[3] * .12, b[1]);
    if (F.t > .7 && !F.breathed) { F.breathed = 1; X.cloth(); } if (F.t > 1.7 && F.breathed === 1) { F.breathed = 2; X.him(); }
    if (!S.hold) { F.miss += dt; if (F.miss > 1.25) return dead('ha'); }
    if (F.t >= F.dur) { F.n++; F.breathed = 0; if (F.n >= F.route.length - 1) return void (F.tape ? taped() : fork()); F.walk = true; F.t = 0; F.dur = 2.8; F.step = 0; }
  }
}
/* 갈림길 */
async function fork() {
  scene(); World.write({ sur: { ...sur(), fork: true } }); underDesk(); W.setHa(-1);
  try {
    X.msg(); await say('하선배 전화가 울린다. 교수님이다. 위원회에서 벌써 연락이 간 모양이다. 하선배는 랩실로 나가 문을 닫고 받는다.'); X.knob(); X.mutter(); await say('“…네, 교수님. 제보요? 후배가 지어낸 거예요. 원본 같은 건 없어요.”', '하선배');
    const i = await ask('지금이 기회다. 어떻게 할까?', [['벽에 붙어 통화를 녹음한다', '증거가 늘지만, 돌아오면 더 가까워요'], ['시약실 복도 문으로 빠져나간다', '벽 너머 말소리에 맞춰 움직여요'], ['그대로 숨어서 벽 너머를 듣는다', 'PC 3 쪽에서 무슨 소리가 나요']]);
    if (i === 0) { S.tape = 1; finPlay(true); mid('녹음 성공 직전!', '통화를 끝내고 돌아와요. 멈추면 숨 참기!'); }
    else if (i === 1) { crawlPlay(); mid('말할 때만 기어가요', '‘기어가기’를 누르고, 말이 끊기면 바로 손 떼기'); }
    else { X.type(10); await say('벽 너머에서 타자 소리가 난다. 하선배의 말소리가 뚝 끊긴다.'); await say('연결 문 틈으로 랩실을 들여다봤다.'); ending(); }
  } catch {}
}
function crawlPlay() {
  shut(); mode = 'play'; G.classList.add('play'); S.up = 100; S.pc = false; underDesk(); G.classList.add('hide'); S.fin = { crawl: 1, p: 0, talk: true, t: 4, over: 0, say: 0, down: false }; ui(); $('#bp').disabled = $('#bl').disabled = true; $('#lamp').style.display = 'none'; $('#crawl').hidden = false; $('#ctl').style.display = 'none';
}
function crawlTick(dt) {
  const F = S.fin; F.t -= dt;
  if (F.talk) { F.say -= dt; if (F.say <= 0) { F.say = 1; X.mutter(); } if (F.t <= 0) { F.talk = false; F.t = rnd(1.5, 2.4); F.over = 0; X.cloth(); } }
  else if (F.t <= 0) { F.talk = true; F.t = rnd(1.8, 3.2); F.say = 0; }
  if (F.down) { if (F.talk) F.p += dt / 7.5; else { F.over += dt; if (F.over > .8) return dead('crawl'); } }
  W.setHa(-1);
  W.look.p.set(4.0 + F.p * .1, .6 + (F.down && !calm ? Math.sin(S.el * 11) * .025 : 0), .3 - F.p * 2.9); W.look.t.set(4.1, .6, -4.2);
  $('#crawl i').style.transform = `scaleX(${Math.min(1, F.p)})`;
  if (F.p >= 1) { $('#crawl').hidden = true; escaped(); }
}
const crawlBtn = $('#crawl');
crawlBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); A0(); if (S?.fin?.crawl) S.fin.down = true; }); crawlBtn.addEventListener('contextmenu', (e) => e.preventDefault());
for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, () => { if (S?.fin?.crawl) S.fin.down = false; });
async function escaped() {
  scene(); W.door.rotation.y = 1.5; W.setHa(-1);
  try {
    W.look.p.set(0, 1.4, -3.4); W.look.t.set(-6, 1.2, -4.35); W.lampFix = .9; X.step(.4, 0, 4); await say('복도다. 비상구 초록 불이 보인다. 1층 경비실까지만 가면 된다.'); X.type(8); await say('그런데 랩실 안에서 타자 소리가 따라온다. 같은 글자를 계속 치는 소리.');
    const i = await ask('어떻게 할까?', [['그대로 경비실로 뛴다'], ['PC 3을 확인하러 돌아간다']]);
    if (i === 0) { X.away(); return fin('first'); }
    W.look.p.set(0, 1.3, .5); W.look.t.set(.9, 1, 3); await say('화면에는 한 줄만 반복돼 있었다. ‘나도 퇴근하고 싶어.’'); ending();
  } catch {}
}
async function taped() {
  scene(); underDesk(); W.pose(4.1, -.95, Math.PI, 0, 1);
  try { X.mutter(); await say('통화를 끊은 하선배가 벽 바로 앞에서 중얼거린다.'); await say('“6년 전에도 아무도 몰랐어. 도윤이 형 논문도, 내 이름으로 잘만 나갔고.”', '하선배'); X.type(12); await say('녹음이 저장된 순간, 벽 너머 랩실에서 PC 3이 켜지는 소리가 났다. 하선배가 홀린 듯 그쪽으로 갔다.'); ending(); } catch {}
}
async function ending() {
  scene(); W.monOn = false; W.door.rotation.y = 1.5; $('#bp').disabled = $('#bl').disabled = false; $('#lamp').style.display = '';
  try {
    W.look.p.set(0, 1.3, .5); W.L.pc3.color.set(0xbfe0ff); X.relay(); W.setDo(1); W.doT.position.set(-.2, 0, -2.75); W.doT.rotation.y = Math.PI; W.setHa(3); W.ha.position.set(.75, 0, -1.35); W.ha.rotation.y = .5; W.lampFix = .55; W.top = .02; W.look.t.set(0, 1.3, -3); X.low();
    await say('문 앞에 누가 서 있다. 하선배의 휴대폰 불빛이 떨린다.'); await say('“…도윤이 형?”', '하선배');
    X.step(.5, 0, 8); X.keys(); W.setHa(-1); await say('하선배는 비명을 지르며 계단으로 뛰어 내려갔다.');
    await say('혼자 남았다. PC 3 화면에 출입 기록이 떠 있다.');
    await say('한도윤. 6년 전 새벽 3시 14분에 들어온 뒤로, 나간 기록이 없다.');
    await say('선배는 이 자리에서 논문을 쓰던 박사과정생이었다. 후배였던 하선배가 그 논문을 빼돌렸고, 이제 자기 이름으로 내려던 참이었다.');
    await say('선배는 아직도 퇴근을 못 하고, 자기 논문 곁에 남아 있는 것 같다.');
    if (esc().hints) await say('힌트를 보내 주던 ‘알 수 없음’의 번호가 PC 3 옆 명패에 적혀 있었다. ‘박사과정 한도윤’.');
    const t = el('table', 'log'); t.innerHTML = '<thead><tr><th>이름</th><th>입실</th><th>퇴실</th></tr></thead><tbody><tr><td>한도윤</td><td>6년 전 03:14</td><td class="x">없음</td></tr><tr><td>나</td><td>어제 14:00</td><td class="x">없음</td></tr></tbody>';
    const pick = ask('어떻게 할까?', [['도윤 선배도 같이 퇴실 처리한다', '선배를 이제 보내 준다'], ['나만 퇴실한다', '일단 나부터 나간다'], ...(has('thesis') ? [['선배 논문을 선배 이름으로 보낸다', '논문의 주인을 되찾아 준다']] : [])]); $('#say').prepend(t);
    const i = await pick;
    if (i === 0) { const j = await ask('퇴실 사유는?', [['졸업'], ['제적'], ['자퇴']]); return fin(j ? 'out' : 'grad'); }
    fin(i === 1 ? 'one' : 'author');
  } catch {}
}
/* 결말: 제목, [장면 글, 말하는 사람, 화면] 여러 장 */
const END = {
  grad: ['퇴실 2명', [['‘06:00 한도윤, 사유 졸업.’ 엔터를 누르자 PC 3 의자가 천천히 뒤로 밀렸다.', '', 'pc3'], ['‘졸업’. 선배가 6년 동안 하지 못한 것. 논문을 인정받고 이 방을 나가는 것.', '', 'pc3'], ['“6년 걸렸네. 고마워. 후배님은 제때 퇴근해.”', '한도윤', 'pc3'], ['해가 뜨고 첫 버스를 탔다. 주머니에는 프린터에서 나온 종이 한 장. 도윤 선배의 감사의 글이었다.', '그날 아침', 'dawn'], ['하선배 논문은 학술지에 보내기 전에 멈췄다. 원본에는 ‘효과 없음’, 논문에는 ‘효과 아주 큼’. 숫자를 바꾼 게 드러났다.', '한 달 뒤', 'day'], ['조사 위원회는 연구비 내역도 다시 들여다봤다. 하선배는 결국 학교를 떠났다.', '두 달 뒤', 'day'], ['2월, 학교는 한도윤에게 명예 학위를 줬다. PC 3 자리에는 이제 아무도, 아무것도 없다.', '졸업식 날', 'day']]],
  author: ['원저자 한도윤', [['원본 데이터 옆에 v47을 붙였다. 1저자 칸에 ‘한도윤’을 적고 보내기를 눌렀다.', '', 'pc3'], ['‘원저자’는 그 글을 진짜로 쓴 사람이라는 뜻이다. 6년 만에 논문이 주인을 찾았다.', '', 'pc3'], ['“내 이름, 맞게 썼네.”', '한도윤', 'pc3'], ['경비 아저씨가 문을 열었을 때 나는 PC 3 앞에서 자고 있었다. 담요가 덮여 있었다.', '그날 아침', 'dawn'], ['하선배의 논문은 취소됐다. 실험 결과를 바꾼 것도, 선배의 글을 베낀 것도 함께 드러났다.', '석 달 뒤', 'day'], ['6년 전 논문에는 ‘저자: 한도윤’이라는 정정 공지가 붙었다.', '반년 뒤', 'day'], ['정정 논문 감사의 글 마지막 줄에 내 이름이 있었다. 내가 쓴 적 없는 문장이었다.', '그리고', 'pc3']]],
  one: ['재실 1명', [['‘나, 06:00 퇴실.’ 내 이름 옆에만 시간이 찍혔다.', '', 'pc3'], ['첫차 안에서 메일이 왔다. 제보가 접수됐다는 답장이었다.', '그날 아침', 'dawn'], ['실험 결과를 바꾼 게 드러나 하선배는 랩을 떠났다. 사람들은 이제 다 끝났다고 했다.', '한 달 뒤', 'day'], ['하지만 도윤 선배의 논문과 이름은 아무도 찾아 주지 않았다. 그날 내가 두고 나왔으니까.', '', 'pc3'], ['출입 기록에는 아직 ‘재실 1명’이 남아 있다. 새벽 3시 14분, 메일. ‘자네 지금 랩실인가? 나는 아직인데.’', '월요일', 'pc3']]],
  out: ['반려', [['화면에 빨간 글씨가 떴다. ‘본인 확인이 필요합니다.’', '', 'pc3'], ['‘제적’은 학교에서 쫓겨났다는 뜻이다. 억울하게 남은 사람에게 붙일 말이 아니었다.', '', 'back'], ['“내가 왜 제적이야.”', '한도윤', 'back'], ['뒤에서 의자가 끌렸다. 어깨에 차가운 손이 올라왔다.', '', 'back'], ['경비 아저씨는 랩실에 아무도 없었다고 했다. 출입 기록에는 ‘재실 2명’.', '그날 아침', 'dawn']]],
  first: ['첫차', [['경비실 문을 두드렸다. 아저씨가 라면을 먹다 말고 나를 봤다. “학생, 4층에 또 누가 있어?”', '', 'hall'], ['해 뜰 때까지 경비실에 있었다. 원본은 이미 위원회에 도착했다.', '그날 아침', 'dawn'], ['하선배는 실험 결과를 바꾼 일로 징계를 받았고, 나는 다른 랩으로 옮겼다. 새 랩은 여섯 시면 불이 꺼진다.', '석 달 뒤', 'day'], ['PC 3에 누가 있었는지는 끝내 확인하지 않았다.', '', 'day'], ['옛 랩실 앞을 지날 때면 안에서 타자 소리가 난다. 아직 퇴근 못 한 사람이 있다.', '그리고', 'pc3']]],
};
const SHOT = { pc3: () => { W.look.p.set(0, 1.35, .7); W.look.t.set(.9, .95, 3); W.room = 0; W.lampFix = .35; }, back: () => { W.look.p.set(0, 1.4, .62); W.look.t.set(0, 1.35, -3); W.setDo(2); W.room = 0; }, dawn: () => { W.setDo(-1); W.look.p.set(0, 1.45, .7); W.look.t.set(0, .9, -3); W.room = .55; W.lampFix = .6; W.monOn = false; }, day: () => { W.setDo(-1); W.look.p.set(.8, 1.9, 1.9); W.look.t.set(-.5, .6, -1.6); W.room = 1; W.monOn = true; }, hall: () => { W.look.p.set(0, 1.4, -3.4); W.look.t.set(-6, 1.2, -4.35); W.lampFix = .9; } };
const total = () => Object.keys(END).length + Object.keys(EARLY).length;
async function fin(k) {
  const s = sur(); World.write({ sur: { ...s, act: 2, ends: [...new Set([...s.ends, k])] } }); shut(); const good = k !== 'out' && k !== 'one'; good ? X.ok() : X.low(); W.setHa(-1); W.setDo(-1);
  try {
    const pages = [...END[k][1]]; if (S.tape) pages.splice(-1, 0, ['녹음 파일은 그대로 증거가 됐다. “6년 전에도”라는 말 때문에 도윤 선배의 논문까지 다시 조사됐다.', '녹음', 'day']);
    await fade(true); SHOT[pages[0][2]](); await wait(250); await fade(false);
    for (const [t, who, shot] of pages) { SHOT[shot](); await say(t, who); }
    const tape = S.tape;
    cover(END[k][0], '결말을 봤어요.' + (tape ? ' (녹음 성공)' : ''), count() + (has('thesis') ? '' : ' 1부에서 PC 3을 열면 다른 결말이 하나 더 있어요.'), [['갈림길부터 다시', retryFork], ['마지막 선택부터', () => { run++; $('#cover').hidden = true; S = fresh(2); S.tape = tape; reset(); ending(); }], ['처음 화면', title]]);
  } catch (e) { if (e !== 'stop') throw e; }
}
/* 1부에서 끝나는 결말 */
const EARLY = {
  guard: ['시말서', '경비 아저씨가 문을 열어 줬다. 월요일까지 야간 잔류 사유서를 다섯 장 쓰기로 했다. 뒤돌아보니 PC 3이 켜져 있었다.'],
  deal: ['공동 2저자', '초기화를 승인했다. 다음 달 논문에 내 이름이 두 번째로 실렸다. 그날부터 새벽 3시 14분마다 메일이 온다. ‘원본은 어디 있나요?’'],
  wipe: ['초기화 완료', '서버가 비었다. 월요일 아침, 마지막까지 랩실에 있던 사람은 나뿐이었다. 모든 책임이 내 이름 옆에 적혔다.'],
};
const count = () => `결말 ${total()}개 중 ${sur().ends.length}개를 봤어요.`;
async function early(k) { const s = sur(); World.write({ sur: { ...s, ends: [...new Set([...s.ends, k])] } }); run++; scene(); X.low(); try { await fade(true); cover(EARLY[k][0], EARLY[k][1], count(), [['그 직전으로', () => part1(true)], ['처음 화면', title]]); $('#fl').style.opacity = 0; } catch {} }

/* ---------- 1부와 2부를 잇는 곳 ---------- */
/* 시작: 하선배와의 카톡. 지난 대화 뒤에 오늘 대화가 하나씩 */
function chatScene() {
  const r = run, ph = $('#phone'), k = el('div', 'kk'), b = el('button', 'b', '답장 보기'); let i = 0; ph.textContent = ''; ph.hidden = false; ph.append(el('header', '', '하선배 (랩 선배)'), k, b);
  const add = ([m, t]) => { k.append(el('p', m === 2 ? 'day' : m ? 'me' : '', t)); k.scrollTop = 1e6; };
  HISTORY.forEach(add); add(TODAY[i++]); add(TODAY[i++]);
  return new Promise((y, n) => { b.onclick = () => { if (r !== run) return n('stop'); A0(); if (i < TODAY.length) { X.msg(); add(TODAY[i++]); b.textContent = i < TODAY.length ? '다음' : '휴대폰 내려놓기'; } else { ph.hidden = true; y(); } }; b.textContent = '다음'; });
}
async function part1(resume) {
  run++; if (!resume) World.write({ esc: {}, sur: { ...sur(), act: 0, fork: false } }); $('#cover').hidden = true; S = null; scene(); S = fresh(0); reset(); W.setHa(-1); W.setDo(-1); W.room = 1; hum(true); A0();
  try {
    if (!resume) {
      W.look.t.set(0, 1.3, -3); $('#fl').style.opacity = 0;
      await chatScene();
      await say('하선배는 결과를 바꿔 논문을 쓰고 있다. 증거가 될 원본 데이터는 아직 이 랩실 어딘가에 있을 것이다.');
      await card('1부 · 밤 11시', '증거를 챙겨서 나가요', [['할 일', '랩실을 뒤져 퍼즐을 풀고, 진짜 실험 결과가 담긴 USB를 찾아 문을 열어요.'], ['조작', '화면을 밀어 둘러보고, 동그라미를 눌러 살펴봐요.'], ['막히면', '‘카톡’의 ‘알 수 없음’에게 물어보면 힌트를 줘요.']], '둘러보기', 1);
    }
    shut(); $('#fl').style.opacity = 0; mode = 'esc'; E.start(resume);
  } catch {}
}
/* 문을 열었더니 하선배가 서 있다 → 정전 → 2부 */
async function bridge() {
  E.stop(); run++; scene(); World.write({ esc: { ...esc(), done: true }, sur: { ...sur(), cleared: true } });
  try {
    X.lock(); W.free = null; W.look.p.set(0, 1.4, .5); W.look.t.set(0, 1.3, -3); W.room = .5; await say('카드가 읽히고, 문이 열렸다.');
    W.setHa(3); W.door.rotation.y = 1.5; W.alarm = 0; W.room = 0; W.lampFix = 1; X.boo(); W.look.shake = calm ? 0 : .05; await say('“CCTV 알림 보고 바로 택시 탔지. 가방 좀 볼까?”', '하선배');
    W.door.rotation.y = 0; X.lock(); W.look.shake = calm ? 0 : .03; await say('문을 쾅 닫고 온몸으로 막았다.');
    W.lampFix = 0; W.monOn = false; W.L.em.intensity = 0; X.die(); hum(false); await say('그 순간 건물 전체가 정전됐다. 전자 잠금장치도 꺼진다.');
    X.away(); await say('발소리가 멀어진다. 원본을 못 보내게 서버실부터 손보러 가는 것 같다. 곧 돌아올 거다.'); shut(); begin(0);
  } catch {}
}

/* ---------- 표지 ---------- */
function cover(h, t, sub, bs) {
  mode = 'title'; shut(); const C = $('#cover'); C.hidden = false; C.textContent = ''; const c = el('div', 'c'); c.append(el('h1', '', h), el('p', '', t), el('p', 'dim', sub));
  bs.forEach(([x, f], i) => { const b = el('button', 'b w', x); b.onclick = () => { A0(); f(); }; c.append(b); });
  C.append(c); C.scrollTop = 1e6;
}
function title() {
  run++; E?.stop(); hum(false); S = fresh(0); scene(); reset(); W.setHa(3); W.setDo(-1); W.lampFix = .8; W.look.t.set(0, .55, -3); $('#fl').style.opacity = 0; $('#bp').disabled = $('#bl').disabled = false; $('#lamp').style.display = '';
  const e = esc(), s = sur(), mid = e.inv?.length && !e.done, cleared = e.done || s.cleared; cover('랩실에 누구 있나', '금요일 밤, 잠긴 랩실에서 증거를 찾고 새벽 6시까지 버티세요.', '', []);
  const c = $('#cover .c'); c.lastChild.remove();
  const u = el('ul'); [['1부 밤 11시', '랩실을 뒤져 퍼즐을 풀고 증거를 모아요.'], ['2부 새벽 3시', 'CCTV, 비상 전력, 숨 참기로 두 사람을 피해요.']].forEach(([a, b]) => { const l = el('li'); l.append(el('b', '', a), el('span', '', b)); u.append(l); }); c.append(u);
  const add = (t, f, w, to = c) => { const b = el('button', w ? 'b w' : 'b', t); b.onclick = () => { A0(); f(); }; to.append(b); };
  c.append(el('p', 'snd', '🔊 발소리와 숨소리를 듣고 피하는 게임이에요. 소리를 꼭 켜 주세요.')); c.lastChild.style.cssText = 'color:var(--amber);font-weight:700';
  if (s.fork) add('이어서 하기: 갈림길', retryFork, 1); if (cleared) add(s.act ? `이어서 하기: 2부 ${ACTS[s.act].name}` : '2부 바로 하기', () => begin(s.act, s.act > 0)); if (mid) add('이어서 하기: 1부', () => part1(true), cleared); else if (!cleared) add('시작하기', () => part1(false));
  const two = el('div', 'two'); if (cleared && s.act) add('2부 처음부터', () => begin(0), 1, two); if (cleared || mid) { add('1부부터 새로', () => part1(false), 1, two); if (two.childElementCount < 2) two.style.gridTemplateColumns = '1fr'; c.append(two); }
  c.append(el('p', 'dim', `20분쯤 걸리고 중간에 저장돼요. 큰 소리와 갑자기 놀라는 장면이 있어요. ${s.ends.length ? count() + ' ' : ''}지어낸 이야기입니다.`)); $('#cover').scrollTop = 1e6;
}

/* ---------- 시작 ---------- */
try {
  W = makeWorld($('#cv'));
  E = makeEscape({ W, X, tn, nz, el, $, talk, World, esc, calm, early, bridge, strain, jolt });
  const fit = () => { const r = G.getBoundingClientRect(); W.R.setPixelRatio(Math.min(devicePixelRatio, 1.6)); W.resize(r.width, r.height); };
  new ResizeObserver(fit).observe(G); fit(); title(); requestAnimationFrame(frame);
} catch (e) { console.error(e); $('#cover p').textContent = '이 브라우저에서는 3D 화면을 열 수 없어요. 크롬이나 사파리 최신 버전으로 열어 주세요.'; }
addEventListener('visibilitychange', () => { if (document.hidden) { release(); lampOn(false); E?.letGo(); ac?.suspend(); } else if (snd) ac?.resume(); });
