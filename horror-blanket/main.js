import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CinematicAudio } from './audio.js';
import { ANOMALIES, ANOMALY_COUNT, ENDINGS, MESSAGES, phaseAt } from './anomalies.js';

// =========================================================================
// 0. 저장 (도감 · 최고 기록 · 엔딩 · 클리어 여부)
// =========================================================================
const SAVE_KEY = 'blanket_cinematic_3d_v1';
function loadSave() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return {
      codex: Array.isArray(d.codex) ? d.codex : [],
      best: Number(d.best || 0),
      endings: Array.isArray(d.endings) ? d.endings : [],
      cleared: Boolean(d.cleared),
    };
  } catch {
    return { codex: [], best: 0, endings: [], cleared: false };
  }
}
function persistSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      codex: [...state.codex], best: state.bestMins, endings: [...state.endings], cleared: state.cleared,
    }));
  } catch {}
}

const audio = new CinematicAudio();
const saved = loadSave();
const state = {
  screen: 'title', // 'title' | 'play' | 'result'
  mode: 'normal', // 'normal' | 'blackout'(정전된 날)
  hiding: false,
  minutes: 0, // 0 ~ 60 (03:00 ~ 04:00)
  tension: 0, // 0 ~ 100
  peeks: 0,
  codex: new Set(saved.codex),
  bestMins: saved.best,
  endings: new Set(saved.endings),
  cleared: saved.cleared,
  active: new Set(),
  sessionFound: new Set(),
  lastAnomaly: null,
  nextAnomalyAt: 5.5,
  hbCooldown: 1.0,
  flicker: 0,
  yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0,
  // 이불 속 할 일
  battery: 16, brightness: 1, // 0 어둡게 · 1 보통 · 2 밝게
  breath: 100, holdingBreath: false, breathLock: 0,
  listen: 0, listenExposure: 0,
  msgIndex: 0, pendingMsg: null,
  // 시간대 이벤트
  fake: { at: null, active: 0, done: false },
  freeze: { planned: false, active: 0, done: false },
  door: { eligible: false, offered: false },
  stare: 0,
  draft: 0,
  // 바뀐 곳 찾기 · 다가오는 그것
  gaze: { id: null, time: 0 },
  ages: {}, // 확인하지 않은 기척이 남아 있던 시간(게임 분)
  figureStage: 0, // 0 없음 · 1 방문 앞 · 2 방 가운데 · 3 침대 옆
  timers: [],
  gapPeek: false,
  torch: false,
  confirmed: 0,
  clock: 0,
};

const $ = (id) => document.getElementById(id);

// =========================================================================
// 1. 렌더러 · 씬 · 카메라
// =========================================================================
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('webgl-error').hidden = false;
  throw e;
}
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$('canvas-wrap').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04060a);
scene.fog = new THREE.FogExp2(0x05070c, 0.085);

// 침대에 누워 방문 쪽을 바라보는 시점
const EYE = new THREE.Vector3(0, 0.88, 2.05);
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.05, 30);
camera.rotation.order = 'YXZ';
camera.position.copy(EYE);

// =========================================================================
// 2. 재질 (PBR 텍스처가 있으면 입히고, 없으면 기본 색)
// =========================================================================
const texLoader = new THREE.TextureLoader();
const quiet = () => {};
function loadPBRMaterial(prefix, repeatX = 2, repeatY = 2, fallbackColor = 0x2a2d34, roughness = 0.85) {
  const mat = new THREE.MeshStandardMaterial({ color: fallbackColor, roughness, metalness: 0.05 });
  const setup = (tex) => { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeatX, repeatY); };
  texLoader.load(`./assets/textures/${prefix}_color.jpg`, (tex) => {
    setup(tex); tex.colorSpace = THREE.SRGBColorSpace;
    mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true;
  }, undefined, quiet);
  texLoader.load(`./assets/textures/${prefix}_normal.jpg`, (tex) => {
    setup(tex); mat.normalMap = tex; mat.needsUpdate = true;
  }, undefined, quiet);
  texLoader.load(`./assets/textures/${prefix}_rough.jpg`, (tex) => {
    setup(tex); mat.roughnessMap = tex; mat.needsUpdate = true;
  }, undefined, quiet);
  return mat;
}

const floorMat = loadPBRMaterial('floor', 3, 3, 0x2a2420, 0.7);
const wallMat = loadPBRMaterial('wallpaper', 4, 2, 0x262a33);
const fabricMat = loadPBRMaterial('fabric', 2, 2, 0x343a48, 0.95);
const std = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.05, ...opts });
const basic = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, ...opts });

function mesh(geo, mat, pos, parent = scene, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}
const boxGeo = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// =========================================================================
// 3. 방 (6m × 5.5m 원룸)
// =========================================================================
const ROOM = { x: 3, back: -2.5, front: 3, h: 2.6 };
function wall(w, h, pos, rotY) {
  const m = mesh(new THREE.PlaneGeometry(w, h), wallMat, pos, scene, { cast: false });
  m.rotation.y = rotY;
  return m;
}
const floor = mesh(new THREE.PlaneGeometry(6, 5.5), floorMat, [0, 0, 0.25], scene, { cast: false });
floor.rotation.x = -Math.PI / 2;
const ceiling = mesh(new THREE.PlaneGeometry(6, 5.5), std(0x16181d, { roughness: 1 }), [0, ROOM.h, 0.25], scene, { cast: false });
ceiling.rotation.x = Math.PI / 2;
wall(6, ROOM.h, [0, ROOM.h / 2, ROOM.back], 0);
wall(5.5, ROOM.h, [-ROOM.x, ROOM.h / 2, 0.25], Math.PI / 2);
wall(5.5, ROOM.h, [ROOM.x, ROOM.h / 2, 0.25], -Math.PI / 2);
wall(6, ROOM.h, [0, ROOM.h / 2, ROOM.front], Math.PI);
// 걸레받이
const trimMat = std(0x3a4252);
mesh(boxGeo(6, 0.08, 0.02), trimMat, [0, 0.04, ROOM.back + 0.01]);
mesh(boxGeo(0.02, 0.08, 5.5), trimMat, [-ROOM.x + 0.01, 0.04, 0.25]);
mesh(boxGeo(0.02, 0.08, 5.5), trimMat, [ROOM.x - 0.01, 0.04, 0.25]);

// =========================================================================
// 4. 조명
// =========================================================================
const ambientLight = new THREE.AmbientLight(0x4a5878, 1.1);
const hemiLight = new THREE.HemisphereLight(0x5a6c96, 0x14100c, 0.6);
scene.add(ambientLight, hemiLight);
// 방 전체를 아주 약하게 비추는 푸른 밤빛 (벽·가구 윤곽이 보이도록)
const nightFill = new THREE.DirectionalLight(0x7088c0, 0.55);
nightFill.position.set(1.5, 2.4, 3.5);
scene.add(nightFill);

// 창밖 달빛 (창문 → 침대)
const moonLight = new THREE.SpotLight(0x8fb0ff, 9, 9, Math.PI / 5, 0.55, 1.3);
moonLight.position.set(0.25, 2.3, ROOM.back - 0.6);
moonLight.target.position.set(0.2, 0.3, 1.0);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(1024, 1024);
moonLight.shadow.bias = -0.0015;
scene.add(moonLight, moonLight.target);

// 문틈 복도빛
const DOOR = { x: -1.7, w: 0.9, h: 2.05 };
const GAP_COOL = new THREE.Color(0xa8c6ee);
const GAP_WARM = new THREE.Color(0xfbbf24);
const doorGapLight = new THREE.PointLight(0xa8c6ee, 0.6, 3.5, 2);
doorGapLight.position.set(DOOR.x, 0.06, ROOM.back + 0.15);
scene.add(doorGapLight);

// =========================================================================
// 5. 소품 — 기척(이상현상)과 연결되는 부분은 직접 만든 모형
// =========================================================================
const rig = {};

// --- 방문 (왼쪽 벽 앞, 뒤쪽 벽) ---
{
  const g = new THREE.Group();
  g.position.set(DOOR.x, 0, ROOM.back + 0.03);
  scene.add(g);
  const panelMat = std(0x1a2232, { roughness: 0.6 });
  rig.doorPanel = mesh(boxGeo(DOOR.w, DOOR.h, 0.05), panelMat, [0, DOOR.h / 2 + 0.012, 0], g);
  // 몰딩
  const mold = std(0x121926, { roughness: 0.7 });
  mesh(boxGeo(DOOR.w - 0.2, DOOR.h * 0.36, 0.012), mold, [0, DOOR.h * 0.74, 0.03], g);
  mesh(boxGeo(DOOR.w - 0.2, DOOR.h * 0.4, 0.012), mold, [0, DOOR.h * 0.3, 0.03], g);
  // 문틀
  const frame = std(0x263348);
  mesh(boxGeo(DOOR.w + 0.12, 0.06, 0.08), frame, [0, DOOR.h + 0.04, 0], g);
  mesh(boxGeo(0.06, DOOR.h + 0.06, 0.08), frame, [-DOOR.w / 2 - 0.03, DOOR.h / 2, 0], g);
  mesh(boxGeo(0.06, DOOR.h + 0.06, 0.08), frame, [DOOR.w / 2 + 0.03, DOOR.h / 2, 0], g);
  // 황동 문고리 (door_handle 때 회전)
  const brass = std(0xa08c68, { metalness: 0.85, roughness: 0.3 });
  const handle = new THREE.Group();
  handle.position.set(DOOR.w * 0.32, 1.0, 0.05);
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 20).rotateX(Math.PI / 2), brass, [0, 0, 0], handle);
  mesh(boxGeo(0.13, 0.022, 0.022), brass, [-0.06, 0, 0.03], handle);
  g.add(handle);
  rig.handle = handle;
  // 경첩: 문짝·몰딩·손잡이를 함께 돌림
  const hinge = new THREE.Group();
  hinge.position.set(-DOOR.w / 2, 0, 0);
  g.add(hinge);
  for (const part of g.children.filter((c) => c !== hinge && Math.abs(c.position.x) < DOOR.w / 2 - 0.01 && c.position.y < DOOR.h)) { part.position.x += DOOR.w / 2; hinge.add(part); }
  rig.hinge = hinge;
  rig.hall = mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.h), basic(0xffffff), [0, DOOR.h / 2 + 0.012, -0.027], g, { cast: false, receive: false });
  rig.hall.visible = false;
  // 문틈 빛줄기
  rig.gapStripMat = basic(0xa8c6ee, { transparent: true, opacity: 0.55 });
  rig.gapStrip = mesh(boxGeo(DOOR.w - 0.04, 0.012, 0.01), rig.gapStripMat, [0, 0.006, 0.04], g, { cast: false, receive: false });
  // 바닥에 번지는 빛
  rig.gapGlowMat = basic(0xa8c6ee, { transparent: true, opacity: 0.14, depthWrite: false });
  const glow = mesh(new THREE.PlaneGeometry(DOOR.w + 0.2, 0.5), rig.gapGlowMat, [0, 0.003, 0.28], g, { cast: false, receive: false });
  glow.rotation.x = -Math.PI / 2;
  rig.gapGlow = glow;
  // 문 밑 두 발 그림자 (door_shadow)
  const feetMat = basic(0x020306);
  rig.feet = new THREE.Group();
  mesh(boxGeo(0.12, 0.014, 0.02), feetMat, [-0.12, 0.007, 0.046], rig.feet, { cast: false });
  mesh(boxGeo(0.12, 0.014, 0.02), feetMat, [0.12, 0.007, 0.046], rig.feet, { cast: false });
  const feetShadow = mesh(new THREE.PlaneGeometry(0.5, 0.3), basic(0x000000, { transparent: true, opacity: 0.75, depthWrite: false }), [0, 0.004, 0.18], rig.feet, { cast: false });
  feetShadow.rotation.x = -Math.PI / 2;
  rig.feet.visible = false;
  g.add(rig.feet);
  rig.door = g;
}

// --- 창문 + 베네시안 블라인드 (뒤쪽 벽 가운데) ---
{
  const W = 1.25, H = 1.1;
  const g = new THREE.Group();
  g.position.set(0.25, 1.55, ROOM.back + 0.02);
  scene.add(g);
  // 밤하늘
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 64; skyCanvas.height = 128;
  const sc = skyCanvas.getContext('2d');
  const grad = sc.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#16284a'); grad.addColorStop(1, '#3a5a8c');
  sc.fillStyle = grad; sc.fillRect(0, 0, 64, 128);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  rig.skyMat = basic(0xffffff, { map: skyTex });
  mesh(new THREE.PlaneGeometry(W, H), rig.skyMat, [0, 0, -0.005], g, { cast: false, receive: false });
  // 블라인드 날개 (빛이 새도록 간격)
  const slatMat = std(0x0c1220, { roughness: 0.9 });
  const slats = 14;
  for (let i = 0; i < slats; i++) {
    const s = mesh(boxGeo(W, (H / slats) * 0.58, 0.006), slatMat, [0, H / 2 - (i + 0.5) * (H / slats), 0.035], g);
    s.rotation.x = -0.35;
  }
  // 블라인드 틈새 눈동자 (blind_eyes)
  rig.eyes = new THREE.Group();
  const eyeY = H / 2 - 6.8 * (H / slats);
  for (const x of [-0.07, 0.07]) {
    const white = mesh(new THREE.CircleGeometry(0.03, 20), basic(0xe6f0ff), [x, eyeY, 0.012], rig.eyes, { cast: false });
    white.scale.y = 0.42;
    mesh(new THREE.CircleGeometry(0.011, 16), basic(0x04060b), [x, eyeY, 0.014], rig.eyes, { cast: false });
  }
  rig.eyes.visible = false;
  g.add(rig.eyes);
  // 창틀
  const frame = std(0x334155);
  mesh(boxGeo(W + 0.1, 0.05, 0.08), frame, [0, H / 2 + 0.025, 0.02], g);
  mesh(boxGeo(W + 0.1, 0.05, 0.12), frame, [0, -H / 2 - 0.025, 0.04], g);
  mesh(boxGeo(0.05, H, 0.08), frame, [-W / 2 - 0.025, 0, 0.02], g);
  mesh(boxGeo(0.05, H, 0.08), frame, [W / 2 + 0.025, 0, 0.02], g);
  // 시스루 커튼 (흔들림)
  const curtainMat = std(0x1a2336, { transparent: true, opacity: 0.82, side: THREE.DoubleSide, roughness: 1 });
  rig.curtains = [-1, 1].map((side) => {
    const geo = new THREE.PlaneGeometry(0.32, H + 0.35, 6, 12);
    const m = mesh(geo, curtainMat, [side * (W / 2 - 0.02), -0.12, 0.09], g, { cast: false });
    m.userData.base = geo.attributes.position.array.slice();
    m.userData.side = side;
    return m;
  });
  rig.window = g;
  rig.slats = g.children.filter((c) => c.geometry?.parameters?.depth === 0.006);
  rig.sky = g.children[0];
}

// 열었을 때 보이는 밖 (그림). 두 번째 장은 무언가 서 있는 모습
function picture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function drawHall(x, w, h, who) {
  x.fillStyle = '#10151d'; x.fillRect(0, 0, w, h);
  const q = (pts, c) => { x.fillStyle = c; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.fill(); };
  q([[0, 0], [w, 0], [w * .68, h * .28], [w * .32, h * .28]], '#1b222d'); q([[0, h], [w, h], [w * .68, h * .66], [w * .32, h * .66]], '#3a342c'); q([[0, 0], [w * .32, h * .28], [w * .32, h * .66], [0, h]], '#252e3b'); q([[w, 0], [w * .68, h * .28], [w * .68, h * .66], [w, h]], '#1e2633');
  const g = x.createRadialGradient(w / 2, h * .3, 2, w / 2, h * .3, w * .7); g.addColorStop(0, 'rgba(255,214,150,.75)'); g.addColorStop(1, 'rgba(255,214,150,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = '#0d1118'; x.fillRect(w * .42, h * .38, w * .16, h * .28);
  if (who) { x.fillStyle = '#000'; x.beginPath(); x.ellipse(w * .5, h * .25, w * .1, h * .065, .25, 0, 7); x.fill(); q([[w * .38, h * .32], [w * .62, h * .32], [w * .68, h * .86], [w * .32, h * .86]], '#000'); x.fillStyle = '#e8eefc'; for (const a of [.465, .535]) { x.beginPath(); x.arc(w * a, h * .25, w * .012, 0, 7); x.fill(); } }
}
function drawOutside(x, w, h, who) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b1630'); g.addColorStop(1, '#31507c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = '#e8edf7'; x.beginPath(); x.arc(w * .8, h * .2, 16, 0, 7); x.fill();
  [[0, .62, .2], [.18, .5, .17], [.34, .68, .22], [.55, .55, .18], [.72, .64, .3]].forEach(([a, b, c], i) => { x.fillStyle = '#0a0f1c'; x.fillRect(a * w, b * h, c * w, h); x.fillStyle = '#f4c86a'; for (let r = 0; r < 4; r++) if ((i * 3 + r * 5) % 7 < 2) x.fillRect(a * w + 8 + (r % 2) * 22, b * h + 12 + r * 18, 8, 10); });
  x.fillStyle = '#f7d98c'; x.fillRect(w * .12, h * .72, 3, h * .28); x.beginPath(); x.arc(w * .125, h * .72, 7, 0, 7); x.fill();
  if (who) { x.fillStyle = '#05070c'; x.beginPath(); x.ellipse(w * .45, h * .58, w * .16, h * .3, -.15, 0, 7); x.fill(); x.fillRect(w * .22, h * .82, w * .46, h * .18); for (const a of [.4, .5]) { x.fillStyle = '#eef4ff'; x.beginPath(); x.ellipse(w * a, h * .54, 11, 6, 0, 0, 7); x.fill(); x.fillStyle = '#000'; x.beginPath(); x.arc(w * a, h * .54, 3.5, 0, 7); x.fill(); } }
}
const VIEWS = {
  door: [false, true].map((who) => picture(225, 512, (x, w, h) => drawHall(x, w, h, who))),
  window: [false, true].map((who) => picture(320, 282, (x, w, h) => drawOutside(x, w, h, who))),
  dawn: picture(320, 282, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9cc3ee'); g.addColorStop(.6, '#ffd9b0'); g.addColorStop(1, '#ff9d6c'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#fff6d8'; x.beginPath(); x.arc(w * .68, h * .72, 30, 0, 7); x.fill(); x.fillStyle = '#5b4a5c'; [[0, .84, .22], [.2, .76, .16], [.35, .88, .25], [.6, .8, .14], [.74, .86, .26]].forEach(([a, b, c]) => x.fillRect(a * w, b * h, c * w, h)); }),
};

// --- 천장 펜던트 조명 (upstairs_step 때 흔들림) ---
{
  const g = new THREE.Group();
  g.position.set(0, ROOM.h, 0.2);
  mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.5, 6), std(0x111111), [0, -0.25, 0], g, { cast: false });
  mesh(new THREE.ConeGeometry(0.16, 0.14, 24, 1, true), std(0x2a2e36, { side: THREE.DoubleSide, metalness: 0.4 }), [0, -0.55, 0], g);
  scene.add(g);
  rig.pendant = g;
}

// --- 오른쪽 벽거울 (mirror_mismatch) ---
{
  const g = new THREE.Group();
  g.position.set(ROOM.x - 0.03, 1.0, -0.55);
  g.rotation.y = -Math.PI / 2;
  scene.add(g);
  mesh(boxGeo(0.56, 1.6, 0.04), std(0x3c4d66), [0, 0, 0], g);
  rig.mirror = g;
  rig.mirrorMat = std(0x0e1624, { metalness: 0.95, roughness: 0.06, emissive: 0x000000 });
  mesh(boxGeo(0.48, 1.52, 0.01), rig.mirrorMat, [0, 0, 0.024], g, { cast: false });
  // 거울 속 그림자 (반 박자 늦게 고개를 돌림)
  rig.mirrorFigure = new THREE.Group();
  rig.mirrorFigure.position.set(0, -0.05, 0.031);
  const figMat = basic(0x03050a, { transparent: true, opacity: 0.85 });
  mesh(new THREE.CircleGeometry(0.075, 24), figMat, [0, 0.42, 0], rig.mirrorFigure, { cast: false });
  mesh(new THREE.PlaneGeometry(0.26, 0.7), figMat, [0, -0.05, 0], rig.mirrorFigure, { cast: false });
  rig.mirrorFigure.visible = false;
  g.add(rig.mirrorFigure);
}

// --- 스탠딩 행거 + 외투 (coat_closer) ---
const RACK_HOME = new THREE.Vector3(1.95, 0, -1.75);
const RACK_NEAR = new THREE.Vector3(1.35, 0, -0.75);
{
  const g = new THREE.Group();
  g.position.copy(RACK_HOME);
  g.rotation.y = -0.5;
  scene.add(g);
  rig.rack = g;
  rig.rackFallback = buildRack();
  g.add(rig.rackFallback);
}
function buildRack() {
  const g = new THREE.Group();
  const pole = std(0x6b7d99, { metalness: 0.6, roughness: 0.4 });
  const W = 0.9, H = 1.65;
  mesh(new THREE.CylinderGeometry(0.014, 0.014, H, 8), pole, [-W / 2, H / 2, 0], g);
  mesh(new THREE.CylinderGeometry(0.014, 0.014, H, 8), pole, [W / 2, H / 2, 0], g);
  mesh(new THREE.CylinderGeometry(0.014, 0.014, W, 8).rotateZ(Math.PI / 2), pole, [0, H, 0], g);
  mesh(boxGeo(0.06, 0.02, 0.45), pole, [-W / 2, 0.01, 0], g);
  mesh(boxGeo(0.06, 0.02, 0.45), pole, [W / 2, 0.01, 0], g);
  // 외투 (어깨 넓은 실루엣)
  const coatMat = std(0x0b101b, { roughness: 1 });
  const coatShape = new THREE.Shape();
  coatShape.moveTo(-0.08, 0); coatShape.lineTo(0.08, 0);
  coatShape.lineTo(0.22, -0.12); coatShape.lineTo(0.2, -1.15);
  coatShape.lineTo(-0.2, -1.15); coatShape.lineTo(-0.22, -0.12); coatShape.closePath();
  const coat = mesh(new THREE.ExtrudeGeometry(coatShape, { depth: 0.18, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), coatMat, [-0.05, H - 0.04, -0.09], g);
  coat.rotation.y = 0.15;
  mesh(new THREE.SphereGeometry(0.07, 12, 10), coatMat, [-0.05, H - 0.02, 0], g); // 후드
  return g;
}

// --- 책상 (왼쪽 벽) ---
{
  const g = new THREE.Group();
  g.position.set(-2.6, 0, -0.5);
  scene.add(g);
  rig.desk = g;
  rig.deskFallback = new THREE.Group();
  const top = std(0x5a5650, { metalness: 0.35, roughness: 0.5 });
  mesh(boxGeo(0.6, 0.04, 1.2), top, [0, 0.74, 0], rig.deskFallback);
  for (const [x, z] of [[-0.26, -0.56], [0.26, -0.56], [-0.26, 0.56], [0.26, 0.56]]) {
    mesh(boxGeo(0.035, 0.72, 0.035), std(0x2f2e2c, { metalness: 0.6 }), [x, 0.36, z], rig.deskFallback);
  }
  const lap = mesh(boxGeo(0.24, 0.015, 0.32), std(0x0e0f12, { metalness: 0.5, roughness: 0.4 }), [0.02, 0.77, 0.2], rig.deskFallback);
  lap.rotation.y = 0.2;
  // 충전 중 LED
  mesh(new THREE.SphereGeometry(0.006, 8, 6), basic(0x3be37a), [-0.1, 0.78, 0.1], rig.deskFallback, { cast: false });
  g.add(rig.deskFallback);
}

// --- 침대 (내가 누운 자리) ---
{
  const g = new THREE.Group();
  g.position.set(0, 0, 1.6);
  scene.add(g);
  rig.bed = g;
  rig.bedFallback = new THREE.Group();
  const wood = std(0x2b2420, { roughness: 0.7 });
  mesh(boxGeo(1.25, 0.28, 2.15), wood, [0, 0.14, 0], rig.bedFallback);
  mesh(boxGeo(1.18, 0.2, 2.08), std(0x8d9099, { roughness: 0.95 }), [0, 0.38, 0], rig.bedFallback);
  mesh(boxGeo(1.25, 0.95, 0.07), wood, [0, 0.47, 1.06], rig.bedFallback);
  // 이불 (주름진 천)
  const blanketGeo = new THREE.PlaneGeometry(1.36, 1.6, 28, 32);
  blanketGeo.rotateX(-Math.PI / 2);
  const p = blanketGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const edge = Math.max(0, Math.abs(x) - 0.55) * 1.8;
    p.setY(i, 0.05 + Math.sin(x * 9 + z * 3) * 0.012 + Math.sin(z * 7.5) * 0.018 - edge * edge * 1.4);
  }
  blanketGeo.computeVertexNormals();
  const blanket = mesh(blanketGeo, fabricMat, [0, 0.48, -0.15], rig.bedFallback);
  rig.blanket = blanket;
  g.add(rig.bedFallback);
}

// --- 침대 바로 옆의 기척 (beside_bed) ---
{
  const g = new THREE.Group();
  g.position.set(0.95, 0, 0.55);
  g.rotation.order = 'YXZ';
  const m = std(0x0b0d14, { roughness: 0.55 });
  mesh(new THREE.CapsuleGeometry(0.2, 1.35, 4, 12), m, [0, 0.95, 0], g, { cast: true });
  mesh(new THREE.SphereGeometry(0.15, 16, 12), m, [0, 1.92, 0.02], g);
  // 어둠 속에서 희미하게 빛나는 두 눈
  for (const x of [-0.05, 0.05]) {
    mesh(new THREE.SphereGeometry(0.02, 10, 8), basic(0xdfe6f2), [x * 1.3, 1.94, 0.16], g, { cast: false });
  }
  g.scale.set(1, 0.86, 0.7); // 침대 쪽으로 몸을 숙인 자세
  g.visible = false;
  scene.add(g);
  rig.figure = g;
}

// --- 달빛 먼지 ---
{
  const N = 90;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = -0.6 + Math.random() * 1.8;
    pos[i * 3 + 1] = Math.random() * 2.2;
    pos[i * 3 + 2] = -2.3 + Math.random() * 3.3;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  rig.dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xc8d9f2, size: 0.008, transparent: true, opacity: 0.3, depthWrite: false }));
  scene.add(rig.dust);
}

// --- 새 기척용 소품 ---
// 젖은 발자국 (wet_steps): 방문에서 침대 쪽으로
{
  rig.footprints = new THREE.Group();
  const wetMat = std(0x06080c, { metalness: 0.7, roughness: 0.12, transparent: true, opacity: 0.85 });
  const steps = [[-1.82, -2.15], [-1.6, -1.85], [-1.72, -1.5], [-1.45, -1.2], [-1.55, -0.85], [-1.25, -0.6]];
  steps.forEach(([x, z], i) => {
    const f = mesh(new THREE.CircleGeometry(0.05, 14), wetMat, [x, 0.004, z], rig.footprints, { cast: false });
    f.rotation.x = -Math.PI / 2;
    f.scale.set(0.8, 1.9, 1);
    f.rotation.z = (i % 2 ? 0.15 : -0.15);
  });
  rig.footprints.visible = false;
  scene.add(rig.footprints);
}
// 롱패딩 위 둥근 머리 (long_padding) — .glb 행거로 바뀌어도 남도록 행거 그룹에 직접 붙임
{
  const m = std(0x0b101b, { roughness: 1 });
  rig.paddingHead = new THREE.Group();
  mesh(new THREE.SphereGeometry(0.11, 16, 12), m, [-0.05, 1.8, 0], rig.paddingHead);
  mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.1, 10), m, [-0.05, 1.68, 0], rig.paddingHead);
  mesh(new THREE.CapsuleGeometry(0.045, 0.7, 4, 8), m, [-0.31, 1.22, 0.02], rig.paddingHead).rotation.z = 0.08;
  mesh(new THREE.CapsuleGeometry(0.045, 0.7, 4, 8), m, [0.21, 1.22, 0.02], rig.paddingHead).rotation.z = -0.08;
  rig.paddingHead.visible = false;
  rig.rack.add(rig.paddingHead);
}
// 거울 속 이불을 안 덮은 나 (mirror_me)
{
  rig.mirrorMe = new THREE.Group();
  rig.mirrorMe.position.set(0, -0.2, 0.032);
  const pale = basic(0xb9c0cc, { transparent: true, opacity: 0.55 });
  const dark = basic(0x05070c);
  mesh(new THREE.CircleGeometry(0.07, 24), pale, [0, 0.38, 0], rig.mirrorMe, { cast: false });
  mesh(new THREE.PlaneGeometry(0.2, 0.36), pale, [0, 0.1, 0], rig.mirrorMe, { cast: false });
  for (const x of [-0.022, 0.022]) mesh(new THREE.CircleGeometry(0.009, 10), dark, [x, 0.39, 0.001], rig.mirrorMe, { cast: false });
  rig.mirrorMe.visible = false;
  rig.mirror.add(rig.mirrorMe);
}
// 거울이 사라진 자리 (mirror_gone): 벽지가 덜 바랜 자국
{
  const m = mesh(new THREE.PlaneGeometry(0.56, 1.6), std(0x30353f, { roughness: 0.95 }), [ROOM.x - 0.005, 1.0, -0.55], scene, { cast: false });
  m.rotation.y = -Math.PI / 2;
  m.visible = false;
  rig.mirrorGhost = m;
}
// 정전 모드용 휴대폰 손전등
{
  rig.flashlight = new THREE.SpotLight(0xdfe8ff, 0, 7, 0.42, 0.65, 1.4);
  rig.flashlight.position.set(0.12, -0.12, 0);
  rig.flashlight.target.position.set(0, -0.15, -1);
  camera.add(rig.flashlight, rig.flashlight.target);
  scene.add(camera);
}

// =========================================================================
// 6. 외부 .glb 모델 (있으면 임시 모형 대신 사용)
// =========================================================================
const gltfLoader = new GLTFLoader();
function swapGLB(name, holder, fallback, { scale = 1, rotY = 0, offset = [0, 0, 0] } = {}) {
  gltfLoader.load(`./assets/models/${name}.glb`, (gltf) => {
    const model = gltf.scene;
    model.scale.setScalar(scale);
    model.rotation.y = rotY;
    model.position.set(...offset);
    model.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    holder.remove(fallback);
    holder.add(model);
  }, undefined, () => console.info(`[안내] ${name}.glb 가 없어서 임시 모형을 씁니다.`));
}
swapGLB('bed', rig.bed, rig.bedFallback);
swapGLB('desk', rig.desk, rig.deskFallback, { rotY: Math.PI / 2 });
swapGLB('coat_rack', rig.rack, rig.rackFallback);

$('loader').textContent = '';

// =========================================================================
// 7. 기척 연출 (활성화된 이상현상을 3D 방에 반영)
// =========================================================================
const tmpColor = new THREE.Color();
const tmpVec = new THREE.Vector3();
function applyAnomalies(t, dt) {
  const A = state.active;
  const dark = state.mode === 'blackout';

  // 문고리: 천천히 아래로 비틀림
  const hTarget = A.has('door_handle') ? -0.42 : 0;
  rig.handle.rotation.z += (hTarget - rig.handle.rotation.z) * Math.min(1, dt * 1.5);

  // 문틈: 그림자 / 센서등 (정전 날에는 복도도 꺼져 있음)
  rig.feet.visible = A.has('door_shadow');
  const sensor = A.has('hall_sensor');
  const sensorBlink = sensor ? (Math.sin(t * 9) > -0.2 ? 1 : 0.35) : 1;
  const gapOn = dark ? (sensor ? 1 : 0) : 1;
  tmpColor.copy(sensor ? GAP_WARM : GAP_COOL);
  rig.gapStripMat.color.copy(tmpColor);
  rig.gapGlowMat.color.copy(tmpColor);
  rig.gapStripMat.opacity = (sensor ? 0.95 : 0.55) * sensorBlink * gapOn;
  rig.gapGlowMat.opacity = (sensor ? 0.28 : 0.1) * sensorBlink * gapOn;
  rig.gapGlow.scale.y = sensor ? 1.9 : 1;
  doorGapLight.color.copy(tmpColor);
  doorGapLight.intensity = (sensor ? 1.6 : 0.5) * sensorBlink * gapOn * (A.has('door_shadow') ? 0.4 : 1);

  // 블라인드 틈새 눈동자
  rig.eyes.visible = A.has('blind_eyes');

  // 창문 노크: 유리가 순간 밝아짐 / 정전 날엔 바깥도 어두움
  if (rig.knockFlash > 0) rig.knockFlash = Math.max(0, rig.knockFlash - dt * 2.5);
  rig.skyMat.color.setScalar((dark ? 0.22 : 1) + (rig.knockFlash || 0) * 0.8);

  // 옷걸이가 침대 쪽으로 / 롱패딩이 사람처럼
  const rackTarget = A.has('coat_closer') ? RACK_NEAR : RACK_HOME;
  rig.rack.position.lerp(rackTarget, Math.min(1, dt * 0.8));
  rig.paddingHead.visible = A.has('long_padding');

  // 거울: 불일치 / 이불 안 덮은 나 / 사라짐
  const gone = A.has('mirror_gone');
  rig.mirror.visible = !gone;
  rig.mirrorGhost.visible = gone;
  rig.mirrorFigure.visible = A.has('mirror_mismatch');
  rig.mirrorMe.visible = A.has('mirror_me');
  rig.mirrorMat.emissive.setHex(A.has('mirror_mismatch') || A.has('mirror_me') ? 0x0c1628 : 0x000000);
  if (rig.mirrorFigure.visible) {
    rig.mirrorLag = (rig.mirrorLag ?? 0) + (state.yaw - (rig.mirrorLag ?? 0)) * Math.min(1, dt * 1.2);
    rig.mirrorFigure.children[0].position.x = -rig.mirrorLag * 0.12;
  }

  // 젖은 발자국
  rig.footprints.visible = A.has('wet_steps');

  // 윗집 발소리: 펜던트 흔들림
  if (rig.swing > 0) rig.swing = Math.max(0, rig.swing - dt * 0.35);
  rig.pendant.rotation.z = Math.sin(t * 3.1) * 0.09 * (rig.swing || 0);
  rig.pendant.rotation.x = Math.cos(t * 2.3) * 0.05 * (rig.swing || 0);

  // 다가오는 그림자: 방문 앞 → 방 가운데 → 침대 옆 (나를 향해 몸을 돌림)
  const stage = state.figureStage;
  if (stage > 0) {
    rig.figure.visible = true;
    if (rig.figure.userData.stage !== stage) {
      rig.figure.position.copy(FIG_POS[stage]); // 보지 않는 사이에 순간이동
      rig.figure.userData.stage = stage;
    }
    rig.figure.rotation.y = Math.atan2(camera.position.x - rig.figure.position.x, camera.position.z - rig.figure.position.z) + Math.sin(t * 0.7) * 0.05;
    rig.figure.rotation.x = stage === 3 ? 0.16 : 0;
  } else {
    rig.figure.visible = false;
    rig.figure.userData.stage = 0;
  }

  // 찬바람 세기
  if (state.draft > 0) state.draft = Math.max(0, state.draft - dt * 0.12);
}

// 기척마다 한 번만 실행하는 연출
const anomalyOnce = {
  window_knock() { rig.knockFlash = 1; },
  upstairs_step() { rig.swing = 1; },
  cold_draft() {
    state.draft = 1;
    document.body.classList.add('cold');
    setTimeout(() => document.body.classList.remove('cold'), 7000);
  },
};

// 그림자가 서는 자리 (0은 숨어 있을 때)
const FIG_POS = [
  new THREE.Vector3(DOOR.x, 0, ROOM.back - 1),
  new THREE.Vector3(DOOR.x + 0.1, 0, ROOM.back + 0.45),
  new THREE.Vector3(-0.75, 0, -0.7),
  new THREE.Vector3(0.95, 0, 0.55),
];

// 바라봐서 '확인'할 수 있는 기척의 위치 (presence = 다가오는 그림자)
const TARGETS = {
  door_handle: () => rig.handle.getWorldPosition(tmpVec),
  door_shadow: () => tmpVec.set(DOOR.x, 0.05, ROOM.back + 0.1),
  hall_sensor: () => tmpVec.set(DOOR.x, 0.05, ROOM.back + 0.1),
  blind_eyes: () => rig.eyes.getWorldPosition(tmpVec),
  coat_closer: () => rig.rack.localToWorld(tmpVec.set(0, 1.0, 0)),
  long_padding: () => rig.rack.localToWorld(tmpVec.set(-0.05, 1.8, 0)),
  mirror_mismatch: () => rig.mirror.getWorldPosition(tmpVec),
  mirror_me: () => rig.mirror.getWorldPosition(tmpVec),
  mirror_gone: () => rig.mirrorGhost.getWorldPosition(tmpVec),
  wet_steps: () => tmpVec.set(-1.55, 0.02, -1.25),
  beside_bed: () => rig.figure.localToWorld(tmpVec.set(0, 1.9, 0)),
  presence: () => rig.figure.localToWorld(tmpVec.set(0, 1.6, 0)),
};
const WATCH = new Set(ANOMALIES.filter((a) => a.watch).map((a) => a.id).concat('presence'));

// 소리가 나는 자리 (헤드폰 방향감)
const v3 = (x, y, z) => () => new THREE.Vector3(x, y, z);
const SOUND_POS = {
  door_handle: v3(DOOR.x, 1, ROOM.back), door_shadow: v3(DOOR.x, 0.1, ROOM.back - 0.3), hall_sensor: v3(DOOR.x, 0.2, ROOM.back - 0.5),
  wet_steps: v3(DOOR.x, 0.1, ROOM.back - 0.2), blind_eyes: v3(0.25, 1.6, ROOM.back), window_knock: v3(0.25, 1.6, ROOM.back),
  cold_draft: v3(0.25, 1.4, ROOM.back), coat_closer: () => rig.rack.position.clone().setY(1), long_padding: () => rig.rack.position.clone().setY(1.6),
  mirror_mismatch: v3(ROOM.x, 1, -0.55), mirror_me: v3(ROOM.x, 1, -0.55), mirror_gone: v3(ROOM.x, 1, -0.55),
  upstairs_step: v3(0, ROOM.h + 0.5, 1.4), under_bed_vibe: v3(0.2, 0, 1.7), doorlock: v3(-2.6, 1.2, ROOM.front + 1.5),
  presence: () => rig.figure.position.clone().setY(1.2),
};

function after(sec, fn) { state.timers.push({ at: state.clock + sec, fn }); }

function setFigureStage(n) {
  const prev = state.figureStage;
  state.figureStage = Math.max(0, Math.min(3, n));
  if (state.figureStage === 3) {
    if (!state.active.has('beside_bed')) {
      state.active.add('beside_bed');
      state.sessionFound.add('beside_bed');
      state.lastAnomaly = ANOMALIES.find((a) => a.id === 'beside_bed');
      addCodex('beside_bed');
      audio.playCue('breath', new THREE.Vector3(0.95, 1.5, 0.55));
      startListen();
    }
  } else {
    state.active.delete('beside_bed');
  }
  if (state.figureStage > prev && state.figureStage < 3) {
    audio.playCue('step', FIG_POS[state.figureStage].clone().setY(0.2));
  }
}

let toastTimer = 0;
function toast(text) {
  const el = $('confirm-toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 900);
}

// 바뀐 곳을 '확인'함
function confirmTarget(id) {
  if (id === 'presence') {
    setFigureStage(state.figureStage - 1);
    toast('물러났다');
  } else if (id === 'beside_bed') {
    setFigureStage(2);
    toast('물러났다');
  } else {
    state.active.delete(id);
    delete state.ages[id];
    toast('확인');
  }
  state.confirmed++;
  state.tension = Math.max(0, state.tension - 18);
  audio.playCue('click');
}

// 지금 바라보는 기척 찾기 (화면 가운데 기준)
function gazedTarget() {
  camera.getWorldDirection(tmpDir);
  const ids = [...state.active].filter((id) => TARGETS[id] && !ANOMALIES.find((a) => a.id === id)?.transient);
  if (state.figureStage === 1 || state.figureStage === 2) ids.push('presence');
  let best = null, bestAng = 0.2;
  for (const id of ids) {
    if ((id === 'mirror_me' || id === 'mirror_mismatch') && state.active.has('mirror_gone')) continue;
    tmpTo.copy(TARGETS[id]()).sub(camera.position).normalize();
    const ang = tmpTo.angleTo(tmpDir);
    if (ang < bestAng) { bestAng = ang; best = id; }
  }
  return best;
}

let help = true;
try { help = localStorage.getItem('blanket_help') !== 'off'; } catch {}
function gazeHint(text, danger) {
  const el = $('gaze-hint');
  el.hidden = !text || !help || state.mode === 'blackout';
  el.textContent = text || '';
  el.classList.toggle('danger', Boolean(danger));
}
function updateGaze(dt, viewing) {
  const ring = $('gaze-ring');
  const g = state.gaze;
  const id = viewing ? gazedTarget() : null;
  if (id !== g.id) {
    // 눈을 마주쳤다가 피하면 확인 (0.8초 이상 봤을 때)
    if (g.id && WATCH.has(g.id) && g.time >= 0.8) confirmTarget(g.id);
    g.id = id; g.time = 0;
  }
  if (!id) { ring.hidden = true; gazeHint(''); return false; }
  g.time += dt * (state.gapPeek && state.hiding ? 0.6 : 1);
  ring.hidden = false;
  if (WATCH.has(id)) {
    ring.classList.toggle('danger', g.time >= 0.8);
    ring.style.setProperty('--p', String(Math.min(1, g.time / 3)));
    gazeHint(g.time < 0.8 ? '눈이 마주쳤다…' : '지금 눈을 돌려요!', g.time >= 0.8);
    state.stare = g.time;
    state.stareId = id === 'presence' ? 'beside_bed' : id;
    if (g.time >= 3) { finishGame('stare'); return true; }
  } else {
    ring.classList.remove('danger');
    ring.style.setProperty('--p', String(Math.min(1, g.time / 1)));
    gazeHint('계속 보면 사라져요', false);
    if (g.time >= 1) { confirmTarget(id); g.id = null; g.time = 0; ring.hidden = true; gazeHint(''); }
  }
  return false;
}

// =========================================================================
// 8. 게임 진행
// =========================================================================
const fmt = (m) => (m >= 60 ? '04:00' : `03:${String(m).padStart(2, '0')}`);
const ENDING_BY_ID = Object.fromEntries(ENDINGS.map((e) => [e.id, e]));

function setNotif(sender, text, { unread = false, alarm = false, action = '' } = {}) {
  $('phone-notif-sender').textContent = sender;
  $('phone-notif-text').textContent = text;
  $('phone-notif').classList.toggle('unread', unread);
  $('phone-notif').classList.toggle('alarm', alarm);
  $('phone-notif-action').hidden = !action;
  $('phone-notif-action').textContent = action;
}

function addCodex(id) {
  if (!state.codex.has(id)) {
    state.codex.add(id);
    persistSave();
    updateMetaUI();
  }
}

function startListen(seconds = 4.5) {
  state.listen = seconds;
  state.listenExposure = -0.8; // 숨 참을 여유
  $('listen-warning').hidden = false;
}

function triggerAnomaly() {
  const phase = phaseAt(state.minutes);
  let pool = ANOMALIES.filter((a) => a.phase === phase && !state.sessionFound.has(a.id));
  if (pool.length === 0) pool = ANOMALIES.filter((a) => a.phase !== 'special' && !state.sessionFound.has(a.id));
  if (pool.length === 0) return;
  const pick = pool[Math.floor(Math.random() * pool.length)];

  state.sessionFound.add(pick.id);
  state.lastAnomaly = pick;
  addCodex(pick.id);

  if (pick.id === 'beside_bed') {
    setFigureStage(3);
  } else {
    state.active.add(pick.id);
    if (!pick.transient) state.ages[pick.id] = 0;
    audio.playCue(pick.sound, SOUND_POS[pick.id]?.());
    if (pick.listen) startListen();
    // 소리·잠깐의 변화만 있는 기척은 몇 초 뒤 사라짐
    if (pick.transient) after(8, () => { state.active.delete(pick.id); delete state.ages[pick.id]; });
  }
  anomalyOnce[pick.id]?.();

  // 폰에는 알리지 않음: 소리와 방 안의 변화로만 알아채야 함

  document.body.classList.add('glitch-once');
  setTimeout(() => document.body.classList.remove('glitch-once'), 360);
}

// 특별 기척 (시간대 이벤트)
function registerSpecial(id) {
  const a = ANOMALIES.find((x) => x.id === id);
  state.sessionFound.add(id);
  state.lastAnomaly = a;
  addCodex(id);
}

function deliverMessage(msg) {
  state.pendingMsg = msg;
  audio.playCue('notify');
  setNotif(msg.sender, msg.preview, { unread: true, action: 'R · 읽기 (배터리 1%)' });
  $('read-btn').hidden = false;
}

function readMessage() {
  const msg = state.pendingMsg;
  if (!msg || state.screen !== 'play' || !state.hiding || state.battery <= 0) return;
  state.pendingMsg = null;
  $('read-btn').hidden = true;
  state.battery = Math.max(0, state.battery - 1);
  setNotif(msg.sender, msg.full);
  if (msg.risky) {
    // 화면을 오래 켜 둔 만큼 빛이 샘
    state.tension = Math.min(100, state.tension + 12);
    setTimeout(() => {
      if (state.screen !== 'play') return;
      audio.playCue('vibe');
      setNotif(msg.sender, msg.followUp);
      if (msg.codex) registerSpecial(msg.codex);
    }, 1600);
  }
}

function cycleBrightness() {
  if (state.screen !== 'play') return;
  state.brightness = (state.brightness + 1) % 3;
  updatePhoneUI();
}

function openDoor() {
  if (state.screen !== 'play' || !state.door.offered) return;
  finishGame('door');
}

const OUTSIDE = { window: ['blind_eyes', 'window_knock', 'cold_draft'], door: ['door_shadow', 'door_handle', 'hall_sensor', 'wet_steps', 'doorlock'] };
const OPEN_LABEL = { window: ['window-btn', '창문 열어 보기', '창문 닫기'], door: ['open-btn', '문 열어 보기', '문 닫기'] };
function setOpen(which) {
  if (state.screen !== 'play' || state.hiding || state.opened) return;
  state.opened = { which, t: 0, who: false, whoT: 0, checked: false, forced: OUTSIDE[which].some((id) => (id === 'blind_eyes' || id === 'door_shadow') && state.active.has(id)) };
  state.opened.will = state.opened.forced || (state.clock > (state.nextVisit || 0) && Math.random() < 0.28);
  const [btn, , close] = OPEN_LABEL[which];
  $(btn).textContent = close;
  $(btn).classList.add('on');
  audio.playCue('creak', which === 'door' ? new THREE.Vector3(DOOR.x, 1, ROOM.back) : new THREE.Vector3(0.25, 1.6, ROOM.back));
  if (which === 'window') { audio.playCue('draft'); state.draft = 0.8; state.targetYaw = -0.05; state.targetPitch = 0.1; } else { state.targetYaw = 0.34; state.targetPitch = -0.02; }
}
function closeOpen(quiet) {
  const o = state.opened;
  if (!o) return;
  state.opened = null;
  const [btn, open] = OPEN_LABEL[o.which];
  $(btn).textContent = open;
  $(btn).classList.remove('on');
  if (quiet) return;
  audio.playCue('click');
  if (o.who) { toast('닫았다!'); state.confirmed++; state.tension = Math.min(100, state.tension + 6); state.nextVisit = state.clock + 12; }
}
function toggleOpen(which) { if (state.opened) { const same = state.opened.which === which; closeOpen(); if (same) return; } setOpen(which); }
function updateOpen(dt) {
  const o = state.opened;
  if (!o) return false;
  o.t += dt;
  if (!o.checked && o.t > 0.8) {
    o.checked = true;
    const found = OUTSIDE[o.which].filter((id) => state.active.has(id));
    found.forEach((id) => { state.active.delete(id); delete state.ages[id]; });
    if (found.length) { state.confirmed += found.length; state.tension = Math.max(0, state.tension - 18); toast('확인'); }
    if (o.will) { o.who = true; audio.playCue('breath', new THREE.Vector3(o.which === 'door' ? DOOR.x : 0.25, 1.5, ROOM.back)); }
    else if (!found.length) { toast('아무것도 없다'); state.tension = Math.max(0, state.tension - 4); }
  }
  if (o.who) {
    o.whoT += dt;
    gazeHint('닫아요!', true);
    if (o.whoT > 2) { closeOpen(true); finishGame('open'); return true; }
  }
  return false;
}

// ---------- 아침: 04:00을 버틴 다음, 학교 갈 준비 ----------
function morningStep(time, text, choices) {
  $('morning-time').textContent = time;
  $('morning-text').textContent = text;
  return new Promise((done) => {
    $('morning-choices').replaceChildren(...choices.map((label, i) => {
      const b = document.createElement('button');
      b.className = 'serif';
      b.textContent = label;
      b.addEventListener('click', () => { audio.playCue('click'); done(i); });
      return b;
    }));
  });
}
async function startMorning() {
  const left = [...state.active].map((id) => ANOMALIES.find((a) => a.id === id)).filter((a) => a && !a.transient);
  const shadow = state.figureStage > 0;
  closeOpen(true);
  toggles.hide = false; toggles.breath = false;
  state.screen = 'morning'; state.hiding = false; state.holdingBreath = false; state.gapPeek = false;
  state.active.clear(); state.figureStage = 0; state.dawn = 1; state.torch = false;
  state.targetYaw = 0; state.targetPitch = 0.05;
  document.body.classList.remove('is-hiding', 'holding-breath', 'cold', 'gap-peek', 'blackout');
  $('gaze-ring').hidden = true; $('listen-warning').hidden = true; gazeHint('');
  audio.setMuffled(false); audio.playCue('birds');
  showScreen('morning');
  const run = (state.run = (state.run || 0) + 1);

  await morningStep('04:00 AM', '새 소리가 들립니다. 이번에는 창밖이 정말로 밝아집니다.\n밤이 끝났습니다.', ['이불 밖으로 나간다']);
  const trace = left.length || shadow
    ? `밤에 확인하지 못한 것이 있습니다.\n${left.length ? `‘${left[0].title}’의 흔적이 아직 그대로입니다.` : '침대 옆 바닥에 발 모양 물기가 남아 있습니다.'}`
    : '방은 어젯밤 눕기 전 그대로입니다.\n옷걸이도, 거울도, 문도.';
  await morningStep('06:50', `알람이 울립니다. 1교시까지 두 시간.\n\n${trace}`, ['씻으러 간다']);
  state.targetYaw = -0.9; state.targetPitch = -0.05;
  const mirror = await morningStep('07:05', '세수를 하고 고개를 들면 거울입니다.', ['거울을 보며 머리를 말린다', '거울은 안 보고 대충 말린다']);
  if (mirror === 0) await morningStep('07:12', '거울 속의 내가 머리를 다 말렸습니다.\n나는 아직 말리는 중인데.', ['못 본 척한다']);
  state.targetYaw = -0.7; state.targetPitch = -0.08;
  const coat = await morningStep('07:25', '밖은 영하 8도. 무엇을 입을까요?', ['행거의 롱패딩', '서랍의 얇은 코트']);
  if (coat === 0) await morningStep('07:28', '지퍼를 올리는데 안감이 따뜻합니다.\n방금까지 누가 입고 있던 것처럼.', ['그냥 입고 간다']);
  state.targetYaw = 0.55; state.targetPitch = -0.05;
  const bye = await morningStep('07:40', '신발을 신고 현관문 손잡이를 잡았습니다.\n습관처럼 말이 나오려고 합니다.', ['“다녀오겠습니다.”', '말없이 문을 닫는다']);
  if (state.screen !== 'morning' || state.run !== run) return;

  state.screen = 'play';
  finishGame(bye === 0 ? 'seeyou' : (left.length || shadow || (mirror === 0 && coat === 0)) ? 'together' : 'morning');
}

function setBreath(flag) {
  if (state.screen !== 'play') flag = false;
  state.holdingBreath = flag;
}

function updateGame(dt, nowMs) {
  if (state.screen !== 'play') {
    $('tension-vignette').style.opacity = '0';
    return;
  }
  const phase = phaseAt(state.minutes);
  state.clock += dt;
  state.timers = state.timers.filter((tm) => (tm.at <= state.clock ? (tm.fn(), false) : true));

  // --- 확인하지 않은 기척은 시간이 지나면 그림자가 되어 다가옴 ---
  const ageRate = state.hiding && !state.gapPeek ? 1 : 0.25; // 게임 분 기준
  for (const id of Object.keys(state.ages)) {
    state.ages[id] += dt * ageRate;
    if (state.ages[id] >= 9) {
      state.active.delete(id);
      delete state.ages[id];
      setFigureStage(state.figureStage + 1);
    }
  }

  // --- 숨 참기 게이지 ---
  const holding = state.holdingBreath && state.breathLock <= 0 && state.breath > 0;
  if (holding) {
    state.breath -= dt * 16; // 약 6초
    if (state.breath <= 0) {
      state.breath = 0;
      state.breathLock = 2.2;
      toggles.breath = false;
      updateHoldLabels();
      audio.playCue('gasp');
      if (state.listen > 0) { finishGame('breath'); return; }
    }
  } else {
    state.breath = Math.min(100, state.breath + dt * 20);
  }
  state.breathLock = Math.max(0, state.breathLock - dt);

  // --- 귀를 기울이는 기척 (숨 참기 판정) ---
  if (state.listen > 0) {
    state.listen -= dt;
    if (!holding) state.listenExposure += dt * (state.hiding ? 1 : 1.5);
    if (state.listenExposure > 1.3) { finishGame('breath'); return; }
    if (state.listen <= 0) $('listen-warning').hidden = true;
  }

  // --- 가짜 알람 (속아서 이불을 걷으면 엔딩) ---
  if (state.fake.active > 0) {
    state.fake.active -= dt;
    if (state.fake.active <= 0) setNotif('알림', '…방금 그건 뭐였지?');
  }

  if (state.hiding) {
    // 이불 안: 시간 흐름 (시계가 멈춘 동안은 정지)
    if (state.freeze.active > 0) state.freeze.active -= dt;
    else state.minutes = Math.min(60, state.minutes + dt * (state.gapPeek ? 0.3 : 1.0));

    // 틈으로 보기: 안전하진 않지만 걷는 것보단 덜 위험
    if (state.gapPeek) {
      state.tension = Math.min(100, state.tension + dt * threatRate() * 0.35);
      if (state.torch) state.battery = Math.max(0, state.battery - dt * 0.3);
      if (updateGaze(dt, true)) return;
    } else if (state.brightness === 2) state.tension = Math.min(100, state.tension + dt * 4);
    else state.tension = Math.max(0, state.tension - dt * (state.brightness === 0 ? 8.5 : 7.2));
    if (state.tension >= 100) { finishGame('caught', 'light'); return; }

    // 배터리 (폰을 보는 동안만)
    if (!state.gapPeek) {
      updateGaze(dt, false);
      state.battery = Math.max(0, state.battery - dt * [0.11, 0.2, 0.6][state.brightness]);
    }
    if (state.battery <= 0) { finishGame('battery'); return; }

    // 기척 (클라이맥스엔 더 자주)
    if (state.minutes >= state.nextAnomalyAt && state.minutes < 57) {
      triggerAnomaly();
      state.nextAnomalyAt += phase === 'climax' ? 3.5 + Math.random() * 2.5 : 6 + Math.random() * 4;
    }

    // 문자
    const nextMsg = MESSAGES[state.msgIndex];
    if (nextMsg && state.minutes >= nextMsg.at) {
      state.msgIndex++;
      deliverMessage(nextMsg);
    }

    // 가짜 04:00
    if (state.fake.at !== null && !state.fake.done && state.minutes >= state.fake.at) {
      state.fake.done = true;
      state.fake.active = 6;
      registerSpecial('fake_alarm');
      audio.playCue('birds');
      setNotif('⏰ 알람', '04:00 · 일어날 시간이에요', { alarm: true });
    }

    // 03:59에서 멈춘 시계
    if (state.freeze.planned && !state.freeze.done && state.minutes >= 59) {
      state.freeze.done = true;
      state.freeze.active = 20;
      state.minutes = 59;
      registerSpecial('clock_freeze');
      audio.triggerSilence(20);
      setNotif('시스템', '시간을 동기화하는 중…');
    }

    // 히든: 도감을 다 모은 뒤 마지막 문자
    if (state.door.eligible && !state.door.offered && state.minutes >= 57) {
      state.door.offered = true;
      audio.playCue('knock');
      setNotif('알 수 없는 번호', '마지막이야. 문 열어줄래?', { unread: true, action: 'O · 문 열어주기' });
      $('door-btn').hidden = false;
    }

    if (state.minutes >= 60) { startMorning(); return; }
  } else {
    // 이불 밖: 시간은 거의 멈추고, 기척이 있을수록 긴장도 급상승
    state.minutes = Math.min(60, state.minutes + dt * 0.04);
    state.tension = Math.min(100, state.tension + dt * threatRate());
    if (state.tension >= 100) { finishGame('caught'); return; }

    if (updateOpen(dt)) return;

    // 손전등은 배터리를 씀
    if (state.torch && state.battery > 0) {
      state.battery = Math.max(0, state.battery - dt * 0.3);
      if (state.battery <= 0) { finishGame('battery'); return; }
    }
    if (!state.opened?.who && updateGaze(dt, true)) return;

  }

  if (!state.gaze.id || !WATCH.has(state.gaze.id)) state.stare = 0;
  updatePhoneUI();

  // 심박 비네팅 & 심장 박동 (클라이맥스엔 더 빠르게)
  const intensity = Math.min(1, state.tension / 100 + state.stare * 0.15);
  const pulse = Math.sin(nowMs * (0.004 + intensity * 0.009)) * 0.5 + 0.5;
  $('tension-vignette').style.opacity = String(intensity * (0.45 + pulse * 0.55));
  if (state.tension > 24 || state.hiding) {
    state.hbCooldown -= dt;
    if (state.hbCooldown <= 0) {
      audio.playHeartbeat(Math.max(0.18, intensity), state.hiding);
      state.hbCooldown = Math.max(0.36, 1.32 - intensity * 0.82) * (phase === 'climax' ? 0.72 : 1);
    }
  }
}
const tmpDir = new THREE.Vector3();
const tmpTo = new THREE.Vector3();

// 이불 밖에서 긴장도가 오르는 속도: 남은 기척이 많고 그림자가 가까울수록 빠름
// (기척 없음 약 50초 · 기척 1~2개 약 25~30초 · 침대 옆 그림자 약 15초)
function threatRate() {
  let n = 0;
  for (const id of state.active) if (!ANOMALIES.find((a) => a.id === id)?.transient) n++;
  let r = 2 + Math.min(n, 4) * 1.0 + [0, 0.8, 1.6, 4][state.figureStage];
  return r * (state.mode === 'blackout' ? 1.25 : 1);
}

const BRIGHT_LABEL = ['밝기 어둡게', '밝기 보통', '밝기 밝게'];
function updatePhoneUI() {
  const mins = Math.floor(state.minutes);
  let time = fmt(mins);
  let date = '12월 23일 수요일';
  if (state.fake.active > 0) { time = '04:00'; date = '12월 32일 목요일'; }
  if (state.freeze.active > 0) time = '03:59';
  $('phone-time').textContent = time;
  $('phone-date').textContent = date;
  const bat = Math.ceil(state.battery);
  $('phone-battery-text').textContent = `${bat}%`;
  $('phone-battery-bar').style.width = `${Math.max(6, (state.battery / 16) * 100)}%`;
  $('phone-battery-bar').style.background = bat <= 3 ? 'rgba(248,113,113,0.9)' : '';
  document.body.classList.toggle('bright-low', state.brightness === 0);
  document.body.classList.toggle('bright-high', state.brightness === 2);
  document.body.classList.toggle('phone-off', state.battery <= 0);
  $('phone-dead').hidden = state.battery > 0;
  $('bright-btn').textContent = BRIGHT_LABEL[state.brightness];
  // 숨
  const holding = state.holdingBreath && state.breathLock <= 0 && state.breath > 0;
  $('breath-fill').style.width = `${state.breath}%`;
  $('breath-state').textContent = holding ? '참는 중' : state.breathLock > 0 ? '헐떡임' : '보통';
  document.body.classList.toggle('holding-breath', holding);
}

function setHiding(flag) {
  if (state.screen !== 'play' || state.hiding === flag) return;
  state.hiding = flag;
  if (flag) { closeOpen(); gazeHint(''); }
  audio.playRustle();
  audio.setMuffled(flag);
  document.body.classList.toggle('is-hiding', flag);
  if (!flag) {
    setGap(false);
    state.peeks++;
    if (state.fake.active > 0) finishGame('fake');
  }
}

function setGap(flag) {
  if (state.screen !== 'play' || !state.hiding) flag = false;
  if (state.gapPeek === flag) return;
  state.gapPeek = flag;
  audio.setMuffled(state.hiding && !flag);
  document.body.classList.toggle('gap-peek', flag);
  $('gap-btn').classList.toggle('on', flag);
  if (flag) audio.playRustle();
}
function toggleTorch() {
  if (state.screen !== 'play') return;
  state.torch = !state.torch;
  updateTorchBtn();
}
function updateTorchBtn() {
  $('torch-btn').textContent = state.torch ? '손전등 켜짐 (F)' : '손전등 꺼짐 (F)';
  $('torch-btn').classList.toggle('on', state.torch);
}

function showScreen(name) {
  for (const id of ['screen-title', 'screen-play', 'screen-morning', 'screen-result']) {
    $(id).classList.toggle('ui-hidden', id !== `screen-${name}`);
  }
}

function startGame(mode = 'normal') {
  toggles.hide = false;
  toggles.breath = false;
  audio.init();
  audio.startAmbience();
  audio.setMuffled(false);

  Object.assign(state, {
    screen: 'play', mode, hiding: false, minutes: 0, tension: 0, peeks: 0,
    lastAnomaly: null, nextAnomalyAt: 5 + Math.random() * 2, hbCooldown: 1.0,
    battery: 16, brightness: 1, breath: 100, holdingBreath: false, breathLock: 0,
    listen: 0, listenExposure: 0, msgIndex: 0, pendingMsg: null, stare: 0, draft: 0,
    fake: { at: Math.random() < 0.75 ? 49 + Math.random() * 5 : null, active: 0, done: false },
    freeze: { planned: Math.random() < 0.5, active: 0, done: false },
    door: { eligible: state.codex.size >= ANOMALY_COUNT, offered: false },
    gaze: { id: null, time: 0 }, ages: {}, figureStage: 0, timers: [], gapPeek: false,
    torch: mode === 'blackout', confirmed: 0, clock: 0, dawn: 0, nextVisit: 0,
  });
  closeOpen(true);
  gazeHint('');
  document.body.classList.remove('gap-peek');
  $('gap-btn').classList.remove('on');
  $('gaze-ring').hidden = true;
  updateTorchBtn();
  state.active.clear();
  state.sessionFound.clear();
  holdPointers.clear();
  breathPointers.clear();
  rig.rack.position.copy(RACK_HOME);
  rig.handle.rotation.z = 0;
  document.body.classList.remove('is-hiding', 'cold');
  document.body.classList.toggle('blackout', mode === 'blackout');
  $('listen-warning').hidden = true;
  $('read-btn').hidden = true;
  $('door-btn').hidden = true;

  setNotif('알림', mode === 'blackout' ? '정전 · 휴대폰 불빛만 남았습니다.' : '이불 속은 안전합니다.');
  updatePhoneUI();
  showScreen('play');
  updateHoldLabels();
}

function finishGame(endingId, detail) {
  if (state.screen !== 'play') return;
  toggles.hide = false;
  toggles.breath = false;
  state.screen = 'result';
  state.hiding = false;
  state.holdingBreath = false;
  document.body.classList.remove('is-hiding', 'holding-breath', 'cold', 'gap-peek');
  state.gapPeek = false;
  $('gaze-ring').hidden = true;
  $('listen-warning').hidden = true;
  gazeHint('');
  closeOpen(true);
  audio.setMuffled(false);

  const ending = ENDING_BY_ID[endingId];
  const isNew = !state.endings.has(endingId);
  state.endings.add(endingId);
  const survived = ['morning', 'together', 'seeyou'].includes(endingId);
  if (survived) state.cleared = true;
  const mins = Math.floor(state.minutes);
  if (mins > state.bestMins) state.bestMins = mins;
  persistSave();
  updateMetaUI();

  if (!ending.good) {
    audio.playScare();
    document.body.classList.add('scare-impact');
    setTimeout(() => document.body.classList.remove('scare-impact'), 700);
  }
  showScreen('result');

  let desc = ending.desc;
  if (endingId === 'caught') {
    if (detail === 'light') desc = '이불 틈으로 새어 나간 휴대폰 불빛을, 문밖의 그것이 보았습니다.';
    else if (state.lastAnomaly) desc = `[${state.lastAnomaly.title}] — 이불 밖을 너무 오래 바라보았습니다. 어둠 속에서 시선이 마주쳤습니다.`;
  }
  if (endingId === 'stare' && state.stareId) {
    const a = ANOMALIES.find((x) => x.id === state.stareId);
    if (a) desc = `[${a.title}] — ${ending.desc}`;
  }
  $('result-kicker').textContent = survived
    ? `08:50 AM · 등교 성공${state.mode === 'blackout' ? ' (정전된 날)' : ''}`
    : `${fmt(mins)} · ${ending.name}`;
  $('result-ending').textContent = `엔딩 · ${ending.name}${isNew ? ' · NEW' : ''}`;
  $('result-title').textContent = ending.title;
  $('result-desc').textContent = desc;
  $('stat-peeks').textContent = `${state.peeks}회`;
  $('stat-anomalies').textContent = `${state.confirmed}회`;
  $('stat-endings').textContent = `${state.endings.size} / ${ENDINGS.length}`;
  $('stat-best').textContent = state.bestMins > 0 ? fmt(state.bestMins) : '—';
}

// =========================================================================
// 9. 입력 (마우스 · 터치 · 키보드)
// =========================================================================
const holdPointers = new Set();
const breathPointers = new Set();
let spaceDown = false;

function lookAt(clientX, clientY) {
  const nx = (clientX / window.innerWidth) * 2 - 1;
  const ny = (clientY / window.innerHeight) * 2 - 1;
  state.targetYaw = -nx * 1.0;
  state.targetPitch = -ny * 0.48 - 0.02;
}
// 터치: 화면을 끌어서 둘러보기 (이불은 아래 버튼으로)
const touchLook = new Map();
const isUI = (el) => el.closest('button') || el.closest('#codex-modal');
// 모바일은 탭으로 켜고 끄기 (컴퓨터는 꾹 누르기)
const toggles = { hide: false, breath: false };
function refreshHolds() {
  setHiding(spaceDown || holdPointers.size > 0 || toggles.hide);
  setBreath(shiftDown || breathPointers.size > 0 || toggles.breath);
  updateHoldLabels();
}
function updateHoldLabels() {
  const touch = matchMedia('(pointer: coarse)').matches;
  $('hold-blanket-btn').textContent = touch
    ? (state.hiding ? '탭해서 이불 걷기' : '탭해서 이불 덮기')
    : '길게 눌러 이불 덮기 (Space)';
  $('breath-btn').textContent = touch && toggles.breath ? '숨 쉬기' : '숨 참기';
  $('hold-blanket-btn').classList.toggle('on', touch && state.hiding);
  $('breath-btn').classList.toggle('on', touch && toggles.breath);
  $('phone-tip-main').textContent = touch ? '버튼을 다시 탭하면 이불 밖을 확인합니다' : '손을 떼면 이불 밖을 확인합니다';
}
let shiftDown = false;

window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') {
    const last = touchLook.get(e.pointerId);
    if (!last) return;
    state.targetYaw = Math.max(-1, Math.min(1, state.targetYaw + (e.clientX - last.x) / window.innerWidth * 2.2));
    state.targetPitch = Math.max(-0.5, Math.min(0.46, state.targetPitch + (e.clientY - last.y) / window.innerHeight * 1.2));
    touchLook.set(e.pointerId, { x: e.clientX, y: e.clientY });
    return;
  }
  if (!breathPointers.has(e.pointerId)) lookAt(e.clientX, e.clientY);
});
window.addEventListener('pointerdown', (e) => {
  if (isUI(e.target)) return;
  if (e.pointerType === 'touch') { touchLook.set(e.pointerId, { x: e.clientX, y: e.clientY }); return; }
  if (e.button === 2) { breathPointers.add(e.pointerId); refreshHolds(); return; }
  lookAt(e.clientX, e.clientY);
  holdPointers.add(e.pointerId);
  refreshHolds();
});
function releasePointer(e) {
  touchLook.delete(e.pointerId);
  holdPointers.delete(e.pointerId);
  breathPointers.delete(e.pointerId);
  refreshHolds();
}
window.addEventListener('pointerup', releasePointer);
window.addEventListener('pointercancel', releasePointer);
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('blur', () => releaseAll());

// 길게 누르는 버튼: 손가락이 버튼 밖으로 나가도 떼는 신호를 놓치지 않게 포인터를 붙잡음
function holdButton(el, set, toggleKey) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.pointerType === 'touch') {
      // 터치: 한 번 탭하면 켜지고, 다시 탭하면 꺼짐
      toggles[toggleKey] = !toggles[toggleKey];
      refreshHolds();
      return;
    }
    try { el.setPointerCapture(e.pointerId); } catch {}
    set.add(e.pointerId);
    refreshHolds();
  });
  el.addEventListener('lostpointercapture', releasePointer);
  // iOS: 길게 누를 때 글자 선택·메뉴가 뜨지 않게
  el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
}
holdButton($('hold-blanket-btn'), holdPointers, 'hide');
holdButton($('breath-btn'), breathPointers, 'breath');
$('canvas-wrap').addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

// 안전장치: 화면에 닿은 손가락이 하나도 없으면 누르고 있던 것을 모두 놓음
function releaseAll() {
  holdPointers.clear();
  breathPointers.clear();
  touchLook.clear();
  spaceDown = false;
  shiftDown = false;
  refreshHolds();
}
window.addEventListener('touchend', (e) => { if (e.touches.length === 0) releaseAll(); });
window.addEventListener('touchcancel', (e) => { if (e.touches.length === 0) releaseAll(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
document.addEventListener('selectstart', (e) => e.preventDefault());
$('bright-btn').addEventListener('click', cycleBrightness);
$('gap-btn').addEventListener('click', () => setGap(!state.gapPeek));
$('torch-btn').addEventListener('click', toggleTorch);
$('read-btn').addEventListener('click', readMessage);
$('door-btn').addEventListener('click', openDoor);
$('window-btn').addEventListener('click', () => toggleOpen('window'));
$('open-btn').addEventListener('click', () => toggleOpen('door'));
const helpLabel = () => { $('help-toggle').textContent = help ? '눈 도움말 켜짐' : '눈 도움말 꺼짐'; };
$('help-toggle').addEventListener('click', () => { help = !help; try { localStorage.setItem('blanket_help', help ? 'on' : 'off'); } catch {} helpLabel(); });
helpLabel();

window.addEventListener('keydown', (e) => {
  if (state.screen !== 'play') return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { spaceDown = true; refreshHolds(); } }
  else if (e.key === 'Shift') { shiftDown = true; refreshHolds(); }
  else if (e.repeat) return;
  else if (e.code === 'KeyB') cycleBrightness();
  else if (e.code === 'KeyE') setGap(!state.gapPeek);
  else if (e.code === 'KeyF') toggleTorch();
  else if (e.code === 'KeyR') readMessage();
  else if (e.code === 'KeyO') openDoor();
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') { spaceDown = false; refreshHolds(); }
  if (e.key === 'Shift') { shiftDown = false; refreshHolds(); }
});

$('start-btn').addEventListener('click', () => startGame('normal'));
$('start-hard-btn').addEventListener('click', () => startGame('blackout'));
$('retry-btn').addEventListener('click', () => startGame(state.mode));
$('to-title-btn').addEventListener('click', () => { state.screen = 'title'; state.dawn = 0; showScreen('title'); });

function toggleSound() {
  audio.init();
  audio.setEnabled(!audio.enabled);
  const label = audio.enabled ? '음향 켜짐' : '음향 꺼짐';
  $('sound-toggle-title').textContent = label;
  $('sound-toggle-play').textContent = label;
}
$('sound-toggle-title').addEventListener('click', toggleSound);
$('sound-toggle-play').addEventListener('click', toggleSound);

function updateMetaUI() {
  $('title-codex-count').textContent = `(${state.codex.size} / ${ANOMALY_COUNT})`;
  $('codex-sub').textContent = `기척 ${state.codex.size} / ${ANOMALY_COUNT} · 엔딩 ${state.endings.size} / ${ENDINGS.length}`;
  $('title-best').textContent = state.bestMins > 0 ? `최고 기록 ${fmt(state.bestMins)}` : '최고 기록 —';
  $('start-hard-btn').hidden = !state.cleared;
  $('hard-locked').hidden = state.cleared;
}

// 도감
const PHASE_LABEL = { explore: '탐색기', pressure: '압박기', climax: '클라이맥스', special: '특수' };
const ENDING_HINT = {
  morning: '04:00까지 버티고, 아침 준비를 조심해서 하세요.',
  together: '아침에도 흔적이 남아 있다면…',
  seeyou: '나가면서 인사를 하면…',
  open: '열어 본 밖에 뭔가 있는데 늦게 닫으면…',
  caught: '이불 밖을 너무 오래 보면…',
  stare: '그것과 오래 눈을 맞추면…',
  breath: '귀를 기울일 때 숨을 참지 못하면…',
  fake: '너무 이른 아침을 믿으면…',
  battery: '휴대폰 불빛을 아끼지 않으면…',
  door: '기척 도감 20종을 모두 모은 뒤의 마지막 문자.',
};
let codexTab = 'anomaly';
function codexItem(found, titleText, bodyText, num, tag) {
  const item = document.createElement('div');
  item.className = `codex-item${found ? ' found' : ''}`;
  const head = document.createElement('div');
  head.className = 'codex-item-head';
  const title = document.createElement('span');
  title.className = 'codex-item-title';
  title.textContent = titleText;
  if (tag) {
    const t = document.createElement('span');
    t.className = 'phase';
    t.textContent = tag;
    title.append(t);
  }
  const n = document.createElement('span');
  n.className = 'codex-item-num';
  n.textContent = num;
  head.append(title, n);
  const p = document.createElement('p');
  p.textContent = bodyText;
  item.append(head, p);
  return item;
}
function renderCodex() {
  $('tab-anomaly').classList.toggle('on', codexTab === 'anomaly');
  $('tab-ending').classList.toggle('on', codexTab === 'ending');
  const items = codexTab === 'anomaly'
    ? ANOMALIES.map((a, i) => {
      const found = state.codex.has(a.id);
      return codexItem(found, found ? a.title : '???', found ? a.desc : a.hint, `#${String(i + 1).padStart(2, '0')}`, PHASE_LABEL[a.phase]);
    })
    : ENDINGS.map((e, i) => {
      const found = state.endings.has(e.id);
      return codexItem(found, found ? e.name : (e.hidden ? '히든' : '???'), found ? e.desc : ENDING_HINT[e.id], String.fromCharCode(65 + i));
    });
  $('codex-list').replaceChildren(...items);
}
function openCodex() {
  updateMetaUI();
  renderCodex();
  $('codex-modal').hidden = false;
}
$('tab-anomaly').addEventListener('click', () => { codexTab = 'anomaly'; renderCodex(); });
$('tab-ending').addEventListener('click', () => { codexTab = 'ending'; renderCodex(); });
$('open-codex-title').addEventListener('click', openCodex);
$('open-codex-result').addEventListener('click', openCodex);
$('close-codex-btn').addEventListener('click', () => { $('codex-modal').hidden = true; });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// =========================================================================
// 10. 렌더 루프
// =========================================================================
const clock = new THREE.Clock();
const listenDir = new THREE.Vector3();
const dustPos = rig.dust.geometry.attributes.position;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;

  updateGame(dt, performance.now());

  // 시선 (부드럽게 따라감) + 숨쉬기 (숨을 참으면 멈춤)
  state.yaw += (state.targetYaw - state.yaw) * Math.min(1, dt * 4.5);
  state.pitch += (state.targetPitch - state.pitch) * Math.min(1, dt * 4.5);
  const breathing = state.holdingBreath && state.breath > 0 && state.breathLock <= 0 ? 0 : 1;
  const breath = Math.sin(t * (state.breathLock > 0 ? 4 : 1.2)) * 0.008 * breathing;
  camera.rotation.y = state.yaw;
  camera.rotation.x = state.pitch + breath * 0.6;

  // 이불 속: 몸을 웅크림 / 긴장도가 높으면 떨림
  const shake = state.screen === 'play' && !state.hiding ? (state.tension / 100) * 0.012 + state.stare * 0.004 : 0;
  const targetY = state.hiding ? (state.gapPeek ? 0.7 : 0.62) : EYE.y + breath;
  camera.position.x = EYE.x + (Math.random() - 0.5) * shake;
  camera.position.y += (targetY - camera.position.y) * Math.min(1, dt * 7) + (Math.random() - 0.5) * shake;
  camera.position.z = EYE.z;

  // 조명: 정전 날은 달빛·환경광이 거의 없음
  const dark = state.mode === 'blackout' && state.screen !== 'title';
  if (Math.random() < 0.004) state.flicker = 0.35;
  state.flicker *= 0.9;
  const moonTarget = dark ? 0 : (state.hiding ? 2.5 : 9) * (1 + state.flicker);
  moonLight.intensity += (moonTarget - moonLight.intensity) * Math.min(1, dt * 5);
  ambientLight.intensity = dark ? 0.12 : 1.1;
  hemiLight.intensity = dark ? 0.04 : 0.6;
  nightFill.intensity = dark ? 0.03 : 0.55;
  const torchOn = state.torch && state.screen === 'play' && (!state.hiding || state.gapPeek) && state.battery > 0;
  rig.flashlight.intensity += ((torchOn ? 7 : 0) - rig.flashlight.intensity) * Math.min(1, dt * 10);

  // 커튼 흔들림 (찬바람이 불면 크게)
  const sway = 0.035 * (1 + state.draft * 5);
  for (const c of rig.curtains) {
    const pos = c.geometry.attributes.position;
    const base = c.userData.base;
    for (let i = 0; i < pos.count; i++) {
      const y = base[i * 3 + 1];
      const k = (0.65 - y) / 1.3; // 아래로 갈수록 더 흔들림
      pos.setZ(i, base[i * 3 + 2] + Math.abs(Math.sin(t * (1.4 + state.draft * 2) + y * 2 + c.userData.side)) * sway * k);
    }
    pos.needsUpdate = true;
  }

  // 먼지
  for (let i = 0; i < dustPos.count; i++) {
    let y = dustPos.getY(i) - dt * 0.03;
    if (y < 0) y = 2.2;
    dustPos.setY(i, y);
    dustPos.setX(i, dustPos.getX(i) + Math.sin(t * 0.5 + i) * dt * 0.01 * (1 + state.draft * 6));
  }
  dustPos.needsUpdate = true;
  rig.dust.visible = !dark;

  applyAnomalies(t, dt);
  // 아침 빛
  if (state.dawn) {
    ambientLight.color.set(0xb9a9a4); ambientLight.intensity = 3.6; hemiLight.intensity = 2.4; nightFill.intensity = 3.2;
    nightFill.color.set(0xffd9a8); moonLight.color.set(0xffc27a); rig.skyMat.color.setScalar(1);
    renderer.toneMappingExposure = 2.1; scene.fog.color.set(0x8a7470); scene.fog.density = 0.025;
  } else { ambientLight.color.set(0x4a5878); nightFill.color.set(0x7088c0); moonLight.color.set(0x8fb0ff); renderer.toneMappingExposure = 1.05; scene.fog.color.set(0x05070c); scene.fog.density = 0.085; }

  // 열어 둔 창문·문
  const o = state.opened;
  rig.hinge.rotation.y += ((o?.which === 'door' ? -1.2 : 0) - rig.hinge.rotation.y) * Math.min(1, dt * 6);
  rig.hall.visible = rig.hinge.rotation.y < -0.03;
  if (o?.which === 'door') { const v = VIEWS.door[o.who ? 1 : 0]; if (rig.hall.material.map !== v) { rig.hall.material.map = v; rig.hall.material.needsUpdate = true; } }
  const open = o?.which === 'window';
  rig.slats.forEach((s) => { s.visible = !open && !state.dawn; });
  const view = state.dawn ? VIEWS.dawn : open ? VIEWS.window[o.who ? 1 : 0] : rig.skyTex || (rig.skyTex = rig.skyMat.map);
  document.body.classList.toggle('dawn', Boolean(state.dawn));
  if (rig.skyMat.map !== view) { rig.skyTex ||= rig.skyMat.map; rig.skyMat.map = view; rig.skyMat.needsUpdate = true; }

  camera.getWorldDirection(listenDir);
  audio.setListener(camera.position, listenDir);
  renderer.render(scene, camera);
}

updateMetaUI();
animate();

// 테스트용 훅 (콘솔에서 기척·엔딩을 바로 확인할 때)
window.__blanket = { state, triggerAnomaly, finishGame, startGame, startMorning, setFigureStage, toggleOpen, ANOMALIES };
