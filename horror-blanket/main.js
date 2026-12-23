import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CinematicAudio } from './audio.js';
import { ANOMALIES } from './anomalies.js';

// =========================================================================
// 0. 저장 (도감 · 최고 기록) — 2.5D 버전과 같은 방식, 키만 3D용으로 분리
// =========================================================================
const SAVE_KEY = 'blanket_cinematic_3d_v1';
function loadSave() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return { codex: Array.isArray(d.codex) ? d.codex : [], best: Number(d.best || 0) };
  } catch {
    return { codex: [], best: 0 };
  }
}
function persistSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ codex: [...state.codex], best: state.bestMins }));
  } catch {}
}

const audio = new CinematicAudio();
const saved = loadSave();
const state = {
  screen: 'title', // 'title' | 'play' | 'result'
  hiding: false,
  minutes: 0, // 0 ~ 60 (03:00 ~ 04:00)
  tension: 0, // 0 ~ 100
  peeks: 0,
  codex: new Set(saved.codex),
  bestMins: saved.best,
  active: new Set(),
  sessionFound: new Set(),
  lastAnomaly: null,
  nextAnomalyAt: 5.5,
  hbCooldown: 1.0,
  flicker: 0,
  yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0,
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
scene.add(new THREE.AmbientLight(0x4a5878, 1.1));
scene.add(new THREE.HemisphereLight(0x5a6c96, 0x14100c, 0.6));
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
}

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
function applyAnomalies(t, dt) {
  const A = state.active;

  // 문고리: 천천히 아래로 비틀림
  const hTarget = A.has('door_handle') ? -0.42 : 0;
  rig.handle.rotation.z += (hTarget - rig.handle.rotation.z) * Math.min(1, dt * 1.5);

  // 문틈: 그림자 / 센서등
  rig.feet.visible = A.has('door_shadow');
  const sensor = A.has('hall_sensor');
  const sensorBlink = sensor ? (Math.sin(t * 9) > -0.2 ? 1 : 0.35) : 1;
  tmpColor.copy(sensor ? GAP_WARM : GAP_COOL);
  rig.gapStripMat.color.copy(tmpColor);
  rig.gapGlowMat.color.copy(tmpColor);
  rig.gapStripMat.opacity = (sensor ? 0.95 : 0.55) * sensorBlink;
  rig.gapGlowMat.opacity = (sensor ? 0.28 : 0.1) * sensorBlink;
  rig.gapGlow.scale.y = sensor ? 1.9 : 1;
  doorGapLight.color.copy(tmpColor);
  doorGapLight.intensity = (sensor ? 1.6 : 0.5) * sensorBlink * (A.has('door_shadow') ? 0.4 : 1);

  // 블라인드 틈새 눈동자
  rig.eyes.visible = A.has('blind_eyes');

  // 창문 노크: 유리가 순간 밝아짐
  if (rig.knockFlash > 0) rig.knockFlash = Math.max(0, rig.knockFlash - dt * 2.5);
  rig.skyMat.color.setScalar(1 + (rig.knockFlash || 0) * 0.8);

  // 옷걸이가 침대 쪽으로
  const rackTarget = A.has('coat_closer') ? RACK_NEAR : RACK_HOME;
  rig.rack.position.lerp(rackTarget, Math.min(1, dt * 0.8));

  // 거울 속 불일치: 반 박자 늦게 따라 도는 그림자
  rig.mirrorFigure.visible = A.has('mirror_mismatch');
  rig.mirrorMat.emissive.setHex(A.has('mirror_mismatch') ? 0x0c1628 : 0x000000);
  if (rig.mirrorFigure.visible) {
    rig.mirrorLag = (rig.mirrorLag ?? 0) + (state.yaw - (rig.mirrorLag ?? 0)) * Math.min(1, dt * 1.2);
    rig.mirrorFigure.children[0].position.x = -rig.mirrorLag * 0.12;
  }

  // 윗집 발소리: 펜던트 흔들림
  if (rig.swing > 0) rig.swing = Math.max(0, rig.swing - dt * 0.35);
  rig.pendant.rotation.z = Math.sin(t * 3.1) * 0.09 * (rig.swing || 0);
  rig.pendant.rotation.x = Math.cos(t * 2.3) * 0.05 * (rig.swing || 0);

  // 침대 옆 그림자
  rig.figure.visible = A.has('beside_bed');
  if (rig.figure.visible) { rig.figure.rotation.y = Math.atan2(camera.position.x - 0.95, camera.position.z - 0.55) + Math.sin(t * 0.7) * 0.05; rig.figure.rotation.x = 0.16; }
}

// 기척마다 한 번만 실행하는 연출
const anomalyOnce = {
  window_knock() { rig.knockFlash = 1; },
  upstairs_step() { rig.swing = 1; },
};

// =========================================================================
// 8. 게임 진행 (2.5D 버전 규칙 그대로)
// =========================================================================
function triggerAnomaly() {
  const pool = ANOMALIES.filter((a) => !state.sessionFound.has(a.id));
  if (pool.length === 0) return;
  const pick = pool[Math.floor(Math.random() * pool.length)];

  state.active.add(pick.id);
  state.sessionFound.add(pick.id);
  state.lastAnomaly = pick;
  state.codex.add(pick.id);
  persistSave();
  updateMetaUI();

  audio.playCue(pick.sound);
  anomalyOnce[pick.id]?.();

  $('phone-notif-sender').textContent = '소리 감지';
  $('phone-notif-text').textContent = pick.hint;

  document.body.classList.add('glitch-once');
  setTimeout(() => document.body.classList.remove('glitch-once'), 360);
}

const fmt = (m) => (m >= 60 ? '04:00' : `03:${String(m).padStart(2, '0')}`);

function updateGame(dt, nowMs) {
  if (state.screen !== 'play') {
    $('tension-vignette').style.opacity = '0';
    return;
  }

  if (state.hiding) {
    // 이불 안: 시간 흐름 (약 60초면 04:00)
    state.minutes = Math.min(60, state.minutes + dt * 1.0);
    state.tension = Math.max(0, state.tension - dt * 7.2);
    if (state.minutes >= state.nextAnomalyAt && state.minutes < 57) {
      triggerAnomaly();
      state.nextAnomalyAt += 6.0 + Math.random() * 4.0;
    }
    if (state.minutes >= 60) { finishGame(true); return; }
  } else {
    // 이불 밖: 시간은 거의 멈추고, 기척이 있을수록 긴장도 급상승
    state.minutes = Math.min(60, state.minutes + dt * 0.04);
    const rate = state.active.has('beside_bed') ? 19 : (state.active.size > 0 ? 12 : 4.6);
    state.tension = Math.min(100, state.tension + dt * rate);
    if (state.tension >= 100) { finishGame(false); return; }
  }

  // 스마트폰 시계 · 배터리
  const mins = Math.floor(state.minutes);
  $('phone-time').textContent = fmt(mins);
  const bat = Math.max(3, Math.floor(16 - (state.minutes / 60) * 13));
  $('phone-battery-text').textContent = `${bat}%`;
  $('phone-battery-bar').style.width = `${Math.max(10, (bat / 16) * 100)}%`;

  // 심박 비네팅 & 심장 박동
  const intensity = state.tension / 100;
  const pulse = Math.sin(nowMs * (0.004 + intensity * 0.009)) * 0.5 + 0.5;
  $('tension-vignette').style.opacity = String(intensity * (0.45 + pulse * 0.55));
  if (state.tension > 24 || state.hiding) {
    state.hbCooldown -= dt;
    if (state.hbCooldown <= 0) {
      audio.playHeartbeat(Math.max(0.18, intensity), state.hiding);
      state.hbCooldown = Math.max(0.42, 1.32 - intensity * 0.82);
    }
  }
}

function setHiding(flag) {
  if (state.screen !== 'play' || state.hiding === flag) return;
  state.hiding = flag;
  audio.playRustle();
  audio.setMuffled(flag);
  document.body.classList.toggle('is-hiding', flag);
  if (!flag) state.peeks++;
}

function showScreen(name) {
  for (const id of ['screen-title', 'screen-play', 'screen-result']) {
    $(id).classList.toggle('ui-hidden', id !== `screen-${name}`);
  }
}

function startGame() {
  audio.init();
  audio.startAmbience();
  audio.setMuffled(false);

  Object.assign(state, {
    screen: 'play', hiding: false, minutes: 0, tension: 0, peeks: 0,
    lastAnomaly: null, nextAnomalyAt: 5 + Math.random() * 2, hbCooldown: 1.0,
  });
  state.active.clear();
  state.sessionFound.clear();
  rig.rack.position.copy(RACK_HOME);
  rig.handle.rotation.z = 0;
  document.body.classList.remove('is-hiding');

  $('phone-notif-sender').textContent = '알림';
  $('phone-notif-text').textContent = '이불 속은 안전합니다.';
  showScreen('play');
}

function finishGame(survived) {
  state.screen = 'result';
  state.hiding = false;
  document.body.classList.remove('is-hiding');
  audio.setMuffled(false);

  const mins = Math.floor(state.minutes);
  if (mins > state.bestMins) { state.bestMins = mins; persistSave(); }
  updateMetaUI();

  if (!survived) {
    audio.playScare();
    document.body.classList.add('scare-impact');
    setTimeout(() => document.body.classList.remove('scare-impact'), 700);
  }
  showScreen('result');

  if (survived) {
    $('result-kicker').textContent = '04:00 AM · 생존';
    $('result-title').textContent = '새벽이 밝았습니다';
    $('result-desc').textContent = '고요한 네 시. 방문 밖의 기척은 사라졌지만, 침대 옆 마룻바닥에는 차가운 습기 하나가 남아 있습니다.';
  } else {
    $('result-kicker').textContent = `${fmt(mins)} · 발각`;
    $('result-title').textContent = '들켜버렸습니다';
    $('result-desc').textContent = state.lastAnomaly
      ? `[${state.lastAnomaly.title}] — 이불 밖을 너무 오래 바라보았습니다. 어둠 속에서 시선이 마주쳤습니다.`
      : '이불 밖의 어둠을 너무 오래 바라보았습니다.';
  }
  $('stat-peeks').textContent = `${state.peeks}회`;
  $('stat-anomalies').textContent = `${state.sessionFound.size} / 10`;
  $('stat-best').textContent = state.bestMins > 0 ? fmt(state.bestMins) : '—';
}

// =========================================================================
// 9. 입력 (마우스 · 터치 · 키보드)
// =========================================================================
function lookAt(clientX, clientY) {
  const nx = (clientX / window.innerWidth) * 2 - 1;
  const ny = (clientY / window.innerHeight) * 2 - 1;
  state.targetYaw = -nx * 0.85;
  state.targetPitch = -ny * 0.38 - 0.04;
}
const isUI = (el) => el.closest('button') || el.closest('#codex-modal');

window.addEventListener('pointermove', (e) => lookAt(e.clientX, e.clientY));
window.addEventListener('pointerdown', (e) => {
  if (isUI(e.target)) return;
  lookAt(e.clientX, e.clientY);
  setHiding(true);
});
window.addEventListener('pointerup', () => setHiding(false));
window.addEventListener('pointercancel', () => setHiding(false));
window.addEventListener('blur', () => setHiding(false));

const holdBtn = $('hold-blanket-btn');
holdBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); setHiding(true); });

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && state.screen === 'play') {
    e.preventDefault();
    if (!e.repeat) setHiding(true);
  }
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space') setHiding(false); });

$('start-btn').addEventListener('click', startGame);
$('retry-btn').addEventListener('click', startGame);
$('to-title-btn').addEventListener('click', () => { state.screen = 'title'; showScreen('title'); });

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
  $('title-codex-count').textContent = `(${state.codex.size} / 10)`;
  $('codex-sub').textContent = `발견 ${state.codex.size} / 10`;
  $('title-best').textContent = state.bestMins > 0 ? `최고 기록 ${fmt(state.bestMins)}` : '최고 기록 —';
}

function openCodex() {
  updateMetaUI();
  const list = $('codex-list');
  list.replaceChildren(...ANOMALIES.map((a, idx) => {
    const found = state.codex.has(a.id);
    const item = document.createElement('div');
    item.className = `codex-item${found ? ' found' : ''}`;
    const head = document.createElement('div');
    head.className = 'codex-item-head';
    const title = document.createElement('span');
    title.className = 'codex-item-title';
    title.textContent = found ? a.title : '???';
    const num = document.createElement('span');
    num.className = 'codex-item-num';
    num.textContent = `#${String(idx + 1).padStart(2, '0')}`;
    head.append(title, num);
    const p = document.createElement('p');
    p.textContent = found ? a.desc : a.hint;
    item.append(head, p);
    return item;
  }));
  $('codex-modal').hidden = false;
}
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
const dustPos = rig.dust.geometry.attributes.position;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;

  updateGame(dt, performance.now());

  // 시선 (부드럽게 따라감) + 숨쉬기
  state.yaw += (state.targetYaw - state.yaw) * Math.min(1, dt * 4.5);
  state.pitch += (state.targetPitch - state.pitch) * Math.min(1, dt * 4.5);
  const breath = Math.sin(t * 1.2) * 0.008;
  camera.rotation.y = state.yaw;
  camera.rotation.x = state.pitch + breath * 0.6;

  // 이불 속: 몸을 웅크림 / 긴장도가 높으면 떨림
  const shake = state.screen === 'play' && !state.hiding ? (state.tension / 100) * 0.012 : 0;
  const targetY = state.hiding ? 0.62 : EYE.y + breath;
  camera.position.x = EYE.x + (Math.random() - 0.5) * shake;
  camera.position.y += (targetY - camera.position.y) * Math.min(1, dt * 7) + (Math.random() - 0.5) * shake;
  camera.position.z = EYE.z;

  // 달빛: 가끔 구름이 스치듯 깜빡
  if (Math.random() < 0.004) state.flicker = 0.35;
  state.flicker *= 0.9;
  const moonTarget = (state.hiding ? 2.5 : 9) * (1 + state.flicker);
  moonLight.intensity += (moonTarget - moonLight.intensity) * Math.min(1, dt * 5);

  // 커튼 흔들림
  for (const c of rig.curtains) {
    const pos = c.geometry.attributes.position;
    const base = c.userData.base;
    for (let i = 0; i < pos.count; i++) {
      const y = base[i * 3 + 1];
      const k = (0.65 - y) / 1.3; // 아래로 갈수록 더 흔들림
      pos.setZ(i, base[i * 3 + 2] + Math.sin(t * 1.4 + y * 2 + c.userData.side) * 0.035 * k);
    }
    pos.needsUpdate = true;
  }

  // 먼지
  for (let i = 0; i < dustPos.count; i++) {
    let y = dustPos.getY(i) - dt * 0.03;
    if (y < 0) y = 2.2;
    dustPos.setY(i, y);
    dustPos.setX(i, dustPos.getX(i) + Math.sin(t * 0.5 + i) * dt * 0.01);
  }
  dustPos.needsUpdate = true;

  applyAnomalies(t, dt);
  renderer.render(scene, camera);
}

updateMetaUI();
animate();

// 테스트용 훅 (콘솔에서 기척을 바로 확인할 때)
window.__blanket = { state, triggerAnomaly, ANOMALIES };
