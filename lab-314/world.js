// 3D 공간: 랩실, 복도, 시약실, 그리고 두 사람
import * as THREE from 'three';

export const ROOMS = ['계단', '복도', '시약실', '랩실'];

export function makeWorld(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020304);
  scene.fog = new THREE.FogExp2(0x030506, 0.07);

  // ---- 그려서 만든 질감 ----
  const tex = (w, h, fn, rx = 1, ry = 1) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
    return t;
  };
  const speck = (x, w, h, n, a) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } };
  const wallT = (rx, ry) => tex(256, 256, (x, w, h) => {
    x.fillStyle = '#a9b0aa'; x.fillRect(0, 0, w, h); x.fillStyle = '#6f8078'; x.fillRect(0, h * .58, w, h * .42);
    x.fillStyle = '#4c5953'; x.fillRect(0, h * .57, w, 4); speck(x, w, h, 2600, .06);
    const g = x.createLinearGradient(0, h * .8, 0, h); g.addColorStop(0, '#0000'); g.addColorStop(1, '#0006'); x.fillStyle = g; x.fillRect(0, h * .8, w, h * .2);
  }, rx, ry);
  const floorT = (rx, ry) => tex(256, 256, (x, w, h) => {
    x.fillStyle = '#7b807a'; x.fillRect(0, 0, w, h); speck(x, w, h, 5200, .14);
    x.strokeStyle = '#0005'; x.lineWidth = 2; x.strokeRect(0, 0, w / 2, h / 2); x.strokeRect(w / 2, h / 2, w / 2, h / 2); x.strokeRect(0, 0, w, h);
  }, rx, ry);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: .8, ...o });
  const M = {
    steel: std({ color: 0x8b959b, metalness: .7, roughness: .35 }), dark: std({ color: 0x23282b }), white: std({ color: 0xc9cfcc, roughness: .55 }),
    wood: std({ color: 0x6d5b45, roughness: .6 }), black: std({ color: 0x0c0e10, roughness: .4 }), ceil: std({ color: 0x5a605c, roughness: 1 }),
  };
  const add = (geo, mat, p, par = scene, sh = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.castShadow = sh; m.receiveShadow = true; par.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const H = 2.7;
  // 벽은 얇은 상자로: [가운데x, 가운데z, 가로, 세로]
  const wall = (x, z, w, d, y = H / 2, h = H) => add(box(w, h, d), std({ map: wallT(Math.max(1, Math.round(Math.max(w, d) / 2.4)), 1), roughness: .85 }), [x, y, z], scene, false);
  const slab = (x, z, w, d) => {
    const f = add(new THREE.PlaneGeometry(w, d), std({ map: floorT(w / 1.2, d / 1.2), roughness: .32, metalness: .08 }), [x, 0, z], scene, false); f.rotation.x = -Math.PI / 2;
    const c = add(new THREE.PlaneGeometry(w, d), M.ceil, [x, H, z], scene, false); c.rotation.x = Math.PI / 2;
  };
  // 랩실
  slab(0, 0, 5.2, 6.4);
  wall(-2.65, 0, .1, 6.4); wall(2.65, 0, .1, 6.4); wall(0, 3.25, 5.4, .1);
  wall(-1.63, -3.2, 2.14, .1); wall(1.63, -3.2, 2.14, .1); wall(0, -3.2, 1.12, .1, 2.42, .56);
  // 복도
  slab(-1.5, -4.35, 15, 2.2); wall(-1.5, -5.5, 15, .1); wall(-9, -4.35, .1, 2.3); wall(6, -4.35, .1, 2.3); wall(-5.85, -3.2, 6.3, .1);
  // 시약실 (랩실 오른쪽)
  slab(4.35, -1.3, 3.3, 3.8); wall(6, -1.3, .1, 3.8); wall(4.35, .6, 3.3, .1); wall(3.0, -3.2, .6, .1); wall(5.45, -3.2, 1.1, .1);

  // ---- 랩실 문 ----
  const door = new THREE.Group(); door.position.set(-.55, 0, -3.2); scene.add(door);
  const dm = std({ color: 0x5f7a70, roughness: .5, metalness: .25 });
  add(box(1.1, 1.12, .06), dm, [.55, .56, 0], door); add(box(1.1, .27, .06), dm, [.55, 2.0, 0], door);
  add(box(.24, .75, .06), dm, [.12, 1.49, 0], door); add(box(.24, .75, .06), dm, [.98, 1.49, 0], door);
  add(box(.62, .75, .015), new THREE.MeshPhysicalMaterial({ color: 0x9fb8b0, transparent: true, opacity: .16, roughness: .08 }), [.55, 1.49, 0], door, false);
  const knob = add(box(.16, .035, .05), M.steel, [.96, 1.04, .06], door);
  const bolt = add(box(.09, .16, .05), new THREE.MeshBasicMaterial({ color: 0x3a0d0a }), [.98, 1.28, .05], door, false);

  // ---- 내 책상 ----
  add(box(1.9, .05, .8), M.wood, [0, .74, -.25]); for (const x of [-.88, .88]) add(box(.05, .74, .7), M.dark, [x, .37, -.25]);
  const mon = add(box(.84, .5, .04), M.black, [0, .97, -.62]); add(box(.08, .2, .08), M.black, [0, .8, -.66]);
  const screenM = new THREE.MeshBasicMaterial({ color: 0x9fc4d8 });
  add(new THREE.PlaneGeometry(.8, .46), screenM, [0, .97, -.598], scene, false);
  add(box(.46, .02, .15), M.dark, [0, .775, -.06]); add(new THREE.CylinderGeometry(.04, .035, .1, 20), M.white, [.55, .815, -.12]);
  add(box(.21, .015, .3), std({ color: 0xd9d2b8 }), [-.55, .775, -.1]).rotation.y = .25;

  // ---- 실험대, 후드, 냉동고, 칠판 ----
  add(box(.7, .9, 3), M.white, [-2.25, .45, -.9]); add(box(.76, .05, 3.05), M.black, [-2.25, .92, -.9]);
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xbfe0d6, transparent: true, opacity: .35, roughness: .1 });
  const cols = [0x5a86c9, 0xb9722b, 0x6fae78, 0xa94d5c, 0xd8c56a];
  const bottle = (x, y, z, s, k, par = scene) => { add(new THREE.CylinderGeometry(.045 * s, .045 * s, .15 * s, 14), glassM, [x, y + .075 * s, z], par); add(new THREE.CylinderGeometry(.04 * s, .04 * s, .08 * s, 14), std({ color: cols[k % 5], roughness: .3 }), [x, y + .045 * s, z], par, false); add(new THREE.CylinderGeometry(.02 * s, .02 * s, .04 * s, 10), M.dark, [x, y + .17 * s, z], par, false); };
  for (let i = 0; i < 5; i++) bottle(-2.38 + (i % 3) * .13, .945, -2.2 + i * .25, .8 + (i * 7 % 4) * .16, i);
  add(box(.8, 1.95, .8), M.white, [2.15, .975, -2.6]); add(box(.02, .6, .03), M.steel, [1.73, 1.1, -2.3]);
  const led = add(box(.01, .05, .16), new THREE.MeshBasicMaterial({ color: 0x43c7ff }), [1.745, 1.62, -2.62], scene, false);
  const boardT = tex(512, 320, (x, w, h) => { x.fillStyle = '#dfe4e0'; x.fillRect(0, 0, w, h); x.fillStyle = '#27323a'; x.font = '26px sans-serif'; ['랩미팅 (금) 10시', '하: 리비전, 그림 3 다시', '원본 데이터 어디 있음?', 'v12 말고 v47'].forEach((s, i) => x.fillText(s, 28, 56 + i * 58)); x.strokeStyle = '#b3261c'; x.lineWidth = 4; x.beginPath(); x.moveTo(24, 176); x.lineTo(290, 170); x.stroke(); });
  const bd = add(new THREE.PlaneGeometry(1.5, .95), std({ map: boardT, roughness: .4 }), [2.59, 1.55, -.6], scene, false); bd.rotation.y = -Math.PI / 2;

  // ---- PC 3 ----
  add(box(1.5, .05, .7), M.wood, [.9, .74, 2.78]); for (const x of [.2, 1.6]) add(box(.05, .74, .6), M.dark, [x, .37, 2.78]);
  add(box(.62, .4, .04), M.black, [.9, 1.0, 2.98]);
  const pc3M = new THREE.MeshBasicMaterial({ color: 0x6f9fd0 });
  const pc3 = add(new THREE.PlaneGeometry(.58, .36), pc3M, [.9, 1.0, 2.955], scene, false); pc3.rotation.y = Math.PI;
  const chair = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); add(box(.46, .07, .44), M.dark, [0, .47, 0], g); add(box(.44, .5, .06), M.dark, [0, .8, .24], g); add(new THREE.CylinderGeometry(.03, .03, .4, 8), M.steel, [0, .25, 0], g); for (let i = 0; i < 5; i++) { const l = add(box(.28, .03, .04), M.dark, [Math.cos(i * 1.257) * .14, .05, Math.sin(i * 1.257) * .14], g); l.rotation.y = -i * 1.257; } return g; };
  chair(.9, 2.2, Math.PI); const seat = chair(0, .62, 0);

  // ---- 1부에서 뒤지는 물건들 ----
  const face = (w1, h1, t, p, ry) => { const m = add(new THREE.PlaneGeometry(w1, h1), std({ map: t, roughness: .55 }), p, scene, false); m.rotation.y = ry; return m; };
  face(.74, .52, tex(370, 260, (x) => { x.fillStyle = '#e6e1d0'; x.fillRect(0, 0, 370, 260); x.fillStyle = '#23303a'; x.font = 'bold 30px sans-serif'; x.fillText('재실 명단', 24, 46); x.font = '26px sans-serif'; [['하선배', '퇴근', '#5b6870'], ['나', '재실', '#1c7a3c'], ['한도윤', '재실', '#b3261c']].forEach(([a, b, c], i) => { x.fillStyle = '#c9c2ab'; x.fillRect(20, 72 + i * 60, 330, 2); x.fillStyle = '#23303a'; x.fillText(a, 28, 112 + i * 60); x.fillStyle = c; x.fillText(b, 270, 112 + i * 60); }); }), [-1.3, 1.6, -3.14], 0);
  add(box(.2, .3, .07), std({ color: 0xd8d6cb, roughness: .5 }), [1.25, 1.35, -3.11]); add(box(.05, .24, .06), M.black, [1.19, 1.35, -3.06]);
  add(box(.13, .22, .04), M.black, [.76, 1.2, -3.13]); const kpad = add(box(.09, .03, .01), new THREE.MeshBasicMaterial({ color: 0xff3b28 }), [.76, 1.27, -3.105], scene, false);
  add(box(.22, .02, .3), std({ color: 0x2f5b46 }), [-2.05, .955, .3]).rotation.y = -.3;
  add(box(.03, .26, .62), std({ color: 0x9aa39f, metalness: .4, roughness: .4 }), [-1.885, .62, -.15]); add(box(.03, .03, .2), M.steel, [-1.86, .68, -.15]); add(box(.02, .07, .05), M.black, [-1.862, .58, -.15]);
  add(new THREE.CylinderGeometry(.2, .22, .2, 32), M.white, [-2.2, 1.045, -.55]); add(new THREE.CylinderGeometry(.17, .17, .03, 32), M.black, [-2.2, 1.155, -.55]); add(box(.02, .06, .14), new THREE.MeshBasicMaterial({ color: 0x53d08c }), [-1.985, 1.0, -.55], scene, false);
  add(box(.16, .03, .34), M.dark, [-2.15, .96, -1.05]); for (let i = 0; i < 3; i++) { const q = add(new THREE.CylinderGeometry(.013, .006, .27, 10), std({ color: [0x4c86c9, 0x9a62b8, 0xd19a2e][i] }), [-2.15, 1.1, -1.15 + i * .1]); q.rotation.x = .1; }
  ['Na', 'Cl', 'Fe'].forEach((s, i) => { bottle(1.9, 1.95, -2.85 + i * .24, 1.25, i * 2 + 1); face(.1, .07, tex(128, 90, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 90); x.fillStyle = '#111'; x.font = 'bold 60px sans-serif'; x.textAlign = 'center'; x.fillText(s, 64, 66); }), [1.838, 2.03, -2.85 + i * .24], -Math.PI / 2); });
  face(1.15, .75, tex(460, 300, (x) => { x.fillStyle = '#f2f1ea'; x.fillRect(0, 0, 460, 300); const C = ['#e3a7a0', '#e9cd8f', '#a9c7e2', '#b4d8b4', '#cdb7df']; const col = (c) => (c < 2 ? 0 : c < 12 ? 1 : c < 16 ? 2 : c < 17 ? 3 : 4); for (let r = 0; r < 7; r++) for (let c = 0; c < 18; c++) { if ((r === 0 && c > 0 && c < 17) || (r > 0 && r < 3 && c > 1 && c < 12)) continue; x.fillStyle = C[col(c)]; x.fillRect(16 + c * 24, 60 + r * 31, 21, 28); } x.fillStyle = '#222'; x.font = 'bold 26px sans-serif'; x.fillText('원소 주기율표', 18, 40); }), [2.59, 1.6, 1.1], -Math.PI / 2);

  // ---- 복도와 시약실 소품 ----
  const sign = (t, bg, fg, w, h) => new THREE.MeshBasicMaterial({ map: tex(256, 128, (x) => { x.fillStyle = bg; x.fillRect(0, 0, 256, 128); x.fillStyle = fg; x.font = 'bold 62px sans-serif'; x.textAlign = 'center'; x.fillText(t, 128, 86); }) });
  const ex = add(new THREE.PlaneGeometry(.5, .25), sign('비상구', '#0a5b35', '#d9ffe9'), [-8.93, 2.35, -4.35], scene, false); ex.rotation.y = Math.PI / 2;
  add(box(.05, 2.1, 1.1), std({ color: 0x6b5f58, metalness: .3 }), [-8.93, 1.05, -4.35]);
  for (const x of [-7.4, -4.4, 1.9]) add(box(.5, 1.7, .35), std({ color: 0x55646b, metalness: .4, roughness: .5 }), [x, .85, -5.25]);
  add(box(.28, .5, .2), std({ color: 0xa8241b, roughness: .4 }), [-2.6, .95, -5.38]);
  for (let s = 0; s < 2; s++) { const x = s ? 5.75 : 3.0; for (let y = 0; y < 4; y++) { add(box(.4, .03, 2.4), M.steel, [x, .4 + y * .5, -.75]); for (let i = 0; i < 9; i++) bottle(x + (i % 2 ? .08 : -.08), .415 + y * .5, -1.8 + i * .26, .8 + (i * 5 + y) % 3 * .25, i + y); } }

  add(new THREE.CylinderGeometry(.17, .13, .36, 20, 1, true), std({ color: 0x3f4a52, side: THREE.DoubleSide }), [-1.25, .18, -1.9]);
  add(new THREE.IcosahedronGeometry(.07, 0), std({ color: 0xe8e2c8 }), [-1.23, .34, -1.9]);
  add(box(1.0, .34, .35), std({ color: 0x8a6f4d, roughness: .9 }), [3.6, .17, -.35]);

  // ---- 사람 ----
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
  function person({ coat, skin, hair, ghost, sit, hood }) {
    const g = new THREE.Group(), C = std({ color: coat, roughness: .9, side: THREE.DoubleSide }), P = std({ color: 0x1b1f24 }), S = std({ color: skin, roughness: .6 }), Hm = std({ color: hair, roughness: ghost ? .95 : .7 });
    const dy = sit ? -.42 : 0;
    if (sit) for (const x of [-.1, .1]) { const t = add(cap(.075, .34), P, [x, .52, -.2], g); t.rotation.x = Math.PI / 2; add(cap(.06, .36), P, [x, .25, -.42], g); }
    const legs = [];
    if (!sit) for (const x of [-.1, .1]) { const q = new THREE.Group(); q.position.set(x, .86, 0); g.add(q); add(cap(.07, .7), P, [0, -.42, 0], q); add(box(.1, .07, .24), M.black, [0, -.825, -.04], q); legs.push(q); }
    g.rotation.order = 'YXZ';
    const body = new THREE.Mesh(new THREE.LatheGeometry([[.25, sit ? .44 : 0], [.235, .3], [.19, .5], [.205, .74], [.2, .84], [.1, .93], [.0, .94]].map(([r, y]) => new THREE.Vector2(r, y)), 22), C);
    body.position.y = .56 + dy; body.scale.z = .66; body.castShadow = true; g.add(body);
    const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * .215, 1.38 + dy, 0); a.rotation.z = s * .1; add(cap(.052, .52), C, [0, -.3, 0], a); add(new THREE.SphereGeometry(.045, 12, 10), S, [0, -.64, 0], a).scale.y = 1.5; g.add(a); return a; });
    const head = new THREE.Group(); head.position.set(0, 1.62 + dy, -.01); g.add(head);
    add(new THREE.CylinderGeometry(.045, .055, .14, 12), S, [0, -.13, .01], head);
    add(new THREE.SphereGeometry(.105, 26, 22), S, [0, 0, 0], head).scale.set(.86, 1.18, .98);
    const hr = add(new THREE.SphereGeometry(.116, 26, 18, 0, Math.PI * 2, 0, 1.75), Hm, [0, .016, .018], head); hr.scale.set(.93, 1.16, 1.02); hr.rotation.x = .34;
    const E = new THREE.MeshBasicMaterial({ color: ghost ? 0xf4f7ff : 0x15181a, fog: false });
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(ghost ? .0065 : .011, 12, 10), E, [s * .033, .012, ghost ? -.118 : -.088], head, false).scale.z = .5;
    if (!ghost) add(new THREE.SphereGeometry(.013, 10, 8), S, [0, -.02, -.1], head, false).scale.set(.8, 1.5, 1);
    if (!ghost) add(box(.036, .005, .006), E, [0, -.066, -.092], head, false);
    if (ghost) for (let i = 0; i < 54; i++) { const a = -1.7 + i * .064, L = .2 + (i * 13 % 9) * .014, st = add(new THREE.CylinderGeometry(.0055, .0012, L, 5), Hm, [Math.sin(a) * .101, .1 - L / 2, -Math.cos(a) * .112 + .012], head, false); st.rotation.z = (i * 7 % 5 - 2) * .05; st.rotation.x = -.05; if (Math.abs(a - .12) < .2 && i % 3) st.scale.y = .45; }
    else if (!hood) for (const s of [-1, 1]) { const r = add(new THREE.TorusGeometry(.026, .003, 6, 18), M.black, [s * .038, .008, -.1], head, false); const lens = add(new THREE.CircleGeometry(.0245, 20), new THREE.MeshBasicMaterial({ color: 0xb9cbd4 }), [s * .038, .008, -.1005], head, false); lens.rotation.y = Math.PI; }
    if (hood) add(new THREE.SphereGeometry(.14, 20, 16, 0, Math.PI * 2, 0, 2), C, [0, .01, .03], head).rotation.x = .6;
    if (ghost) { const dark = new THREE.MeshBasicMaterial({ color: 0x010202 }); g.traverse((o) => { if (o.isMesh && o.material !== E) o.material = dark; }); }
    return Object.assign(g, { head, arms, legs });
  }
  const ha = person({ coat: 0xb9bfbd, skin: 0xa98570, hair: 0x14110f }); scene.add(ha);
  const phone = new THREE.SpotLight(0xdce8ff, 5, 6, .5, .6, 1.4); phone.position.set(.25, 1.05, -.3); phone.target.position.set(0, .6, -2.4); ha.add(phone, phone.target);
  ha.arms[1].rotation.x = 1.0;
  const doS = person({ coat: 0x7f8a8c, skin: 0x9aa5a3, hair: 0x08090a, ghost: true, sit: true }), doT = person({ coat: 0x7f8a8c, skin: 0x9aa5a3, hair: 0x08090a, ghost: true });
  scene.add(doS, doT); doT.head.rotation.z = .34; doT.head.rotation.x = -.12;
  const me = person({ coat: 0x39465a, skin: 0xa98570, hair: 0x1a1410, sit: true, hood: true }); me.position.set(0, 0, .5); me.arms.forEach((a) => (a.rotation.x = 1.15)); me.traverse((o) => o.layers.set(1)); scene.add(me);

  // ---- 빛 ----
  const hemi = new THREE.HemisphereLight(0x8fa6b0, 0x2a2a26, .55); scene.add(hemi);
  const full = new THREE.PointLight(0xf2f5ea, 0, 14, 1.1); full.position.set(0, 2.4, .3); const red = new THREE.PointLight(0xff2a1c, 0, 9, 1.3); red.position.set(0, 2.45, -2.4); scene.add(full, red);
  const pl = (c, i, d, p) => { const l = new THREE.PointLight(c, i, d, 1.7); l.position.set(...p); scene.add(l); return l; };
  const L = {
    mon: pl(0xa9d2ea, 1.6, 4, [0, 1.1, -.25]), pc3: pl(0x6fa0e0, 1.5, 4, [.9, 1.15, 2.6]), exit: pl(0x37d184, 2.4, 6, [-8.3, 2.2, -4.35]),
    hall: pl(0xcfe0d4, 3.2, 7, [-3.2, 2.5, -4.35]), store: pl(0xff6a4a, 2.4, 6, [4.4, 2.45, -1.2]), em: pl(0xff9a6a, 3.4, 7, [-1.7, 2.3, -2.2]), door: pl(0xdfeaf2, 0, 6, [0, 2.45, -4.7]),
  };
  const top = new THREE.SpotLight(0xe6efe9, 0, 9, 1.1, .7, 1.2); top.position.set(0, 2.65, .4); top.target.position.set(0, 0, .2); top.castShadow = true; top.shadow.mapSize.set(1024, 1024); top.shadow.bias = -.002; scene.add(top, top.target);

  // ---- 카메라 ----
  const eye = new THREE.PerspectiveCamera(66, 1, .05, 30);
  const mk = (p, t, f) => { const c = new THREE.PerspectiveCamera(f, 1, .05, 30); c.position.set(...p); c.lookAt(...t); c.layers.enable(1); return c; };
  const cams = [mk([-5.0, 2.45, -5.2], [-8.2, .85, -4.1], 62), mk([4.4, 2.5, -5.2], [-3.6, .6, -4.15], 50), mk([5.7, 2.5, .3], [3.9, .75, -2.3], 74), mk([2.3, 2.5, -2.0], [.1, .75, 1.9], 66)];
  const look = { p: new THREE.Vector3(0, 1.36, .62), t: new THREE.Vector3(0, 1.26, -3), yaw: 0, shake: 0 };
  const P = look.p.clone(), Tt = look.t.clone();

  const HA = [[-7.5, -4.35, -1.35], [-3.1, -4.3, -1.45], [4.2, -1.5, 2.5], [0, -3.78, Math.PI]];
  const api = {
    R, scene, L, door, look, me, ha, doS, doT, eye,
    // free: 1부에서 방 안을 둘러볼 때 {yaw, pitch}, room: 형광등 밝기, alarm: 붉은 경보
    free: null, room: 0, alarm: 0, seat, kpad,
    lift: 0, hideFar: false, haAt: -1, lamp: 0, top: 0, monOn: true, near: false, dim: 1, t: 0,
    pose(x, z, r, step = 0, low = 0) { ha.visible = true; ha.position.set(x, -.36 * low + Math.abs(Math.sin(step)) * .03, z); ha.rotation.set(-.42 * low, r, 0); ha.legs.forEach((q, i) => { q.rotation.x = Math.sin(step + i * Math.PI) * .5 + .42 * low; }); ha.head.rotation.set(.25 * low, 0, .18 * low); },
    setHa(n) { api.haAt = n; ha.rotation.x = 0; ha.legs.forEach((q) => (q.rotation.x = 0)); ha.visible = n >= 0; if (n >= 0) { ha.position.set(HA[n][0], 0, HA[n][1]); ha.rotation.y = HA[n][2]; ha.head.rotation.set(0, 0, 0); if (n === 3) ha.head.rotation.x = .12; } phone.intensity = n === 3 ? 1.6 : 5; },
    setDo(n) { doS.visible = n === 0; doT.visible = n > 0; doS.position.set(.9, 0, 2.3); doS.rotation.y = Math.PI; doS.arms.forEach((a) => (a.rotation.x = 1.2)); const p = [[0, 0, 0], [.95, 1.95, .35], [.55, 1.35, .3], [.3, .98, .25]][Math.max(0, n)]; doT.position.set(p[0], 0, p[1]); doT.rotation.y = p[2]; doT.head.rotation.set(-.12, 0, .34); },
    // 화면 가장자리로 들이미는 얼굴
    peek(k) { if (!k) return; doT.visible = true; doT.position.set(.3 - k * .06, -.2, .02); doT.rotation.y = 2.55; doT.head.rotation.set(-.15, 0, .5); },
    lock(on) { bolt.material.color.set(on ? 0xff3b28 : 0x3a0d0a); },
    knob(a) { knob.rotation.z = a; },
    resize(w, h) { R.setSize(w, h, false); },
    // 3D 위치가 화면 어디에 보이는지
    spot(p) { const v = new THREE.Vector3(...p).project(eye), e = R.domElement; return { x: (v.x + 1) / 2 * e.clientWidth, y: (1 - v.y) / 2 * e.clientHeight, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }; },
    draw(view, dt, rect) {
      api.t += dt; const t = api.t, f = (Math.sin(t * 21) + Math.sin(t * 34.7) > 1.55) ? .25 : 1;
      L.hall.intensity = 3.2 * f; L.door.intensity += (api.lamp * 14 - L.door.intensity) * .35; top.intensity += (api.top * 26 - top.intensity) * .3;
      hemi.intensity = .55 + api.room * .9; full.intensity += (api.room * 11 - full.intensity) * .2; red.intensity = api.alarm ? 7 + Math.sin(t * 5) * 6 : 0; seat.visible = !api.free;
      L.mon.intensity = api.monOn ? (api.near ? 1.6 : .55) * api.dim : 0; screenM.color.setHex(!api.monOn ? 0x050607 : api.near ? 0x9fc4d8 : 0x1c3440); if (api.monOn) screenM.color.multiplyScalar(api.dim);
      L.pc3.intensity = 1.4 + Math.sin(t * 5) * .12; led.visible = t % 3 < 2.8;
      const el = R.domElement, W = el.clientWidth, Hh = el.clientHeight;
      R.setScissorTest(false);
        eye.aspect = W / Hh; eye.fov = W < Hh ? 66 : 52; eye.updateProjectionMatrix();
        if (api.free) eye.fov = W < Hh ? 76 : 58; eye.updateProjectionMatrix();
        P.lerp(look.p, .12); Tt.lerp(look.t, .12);
        eye.position.copy(P); eye.position.y += Math.sin(t * 1.3) * .006; if (api.free) eye.rotation.set(api.free.pitch, api.free.yaw, 0, 'YXZ'); else { eye.lookAt(Tt); eye.rotateY(look.yaw); }
        if (look.shake > 0) { eye.rotation.z += (Math.random() - .5) * look.shake; eye.position.x += (Math.random() - .5) * look.shake * .2; look.shake = Math.max(0, look.shake - dt * .25); }
        if (api.lift) eye.setViewOffset(W, Hh, 0, api.lift * Hh, W, Hh); else eye.clearViewOffset();
        R.setViewport(0, 0, W, Hh); R.toneMappingExposure = 1.5 - api.room * .35;
        // 방에서는 문 앞에 오기 전까지 하선배가 안 보여요. 위치는 CCTV로만.
        const hv = ha.visible; if (api.hideFar && api.haAt < 3) ha.visible = false; R.render(scene, eye); ha.visible = hv;
      // 휴대폰 CCTV 화면은 방 위에 겹쳐 그려요
      if (view >= 0 && rect) {
        const c = cams[view], x = rect.x, y = Hh - rect.y - rect.h; c.aspect = rect.w / rect.h; c.updateProjectionMatrix();
        const b = c.rotation.y; c.rotation.y += Math.sin(t * .35) * .035;
        R.setScissorTest(true); R.setClearColor(0); R.setViewport(x, y, rect.w, rect.h); R.setScissor(x, y, rect.w, rect.h);
        R.toneMappingExposure = 2.5; R.render(scene, c); c.rotation.y = b; R.setScissorTest(false);
      }
    },
  };
  return api;
}
