import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// ===== 定数（ステージ面積を約3倍に拡大！） =====
const ARENA_SIZE = 140; // 超広大140x140ステージ！
const HALF_ARENA = ARENA_SIZE / 2;
const INK_TEX_SIZE = 1024;
const GRID_RES = 64;
const TOWER_GOAL_X = 52;
const AXO_LEN = 2.2; // ウーパールーパー1体分の長さ（射程基準）
const BASE_HP = 100;
const CURRENT_VERSION = "3d13";

// ===== ショップ強化データ（localStorage保存） =====
const UPGRADE_CATALOG = [
  { id: "atk", name: "💥 攻撃力アップ", desc: "弾のダメージ +10%", price: 120 },
  { id: "hp",  name: "❤️ 体力アップ", desc: "最大HP +15", price: 120 },
  { id: "spd", name: "👟 足速アップ", desc: "移動速度 +10%", price: 120 },
  { id: "ink", name: "💧 インク節約", desc: "インク消費 -15%", price: 120 },
  { id: "sp",  name: "⚡ SPチャージ", desc: "SPたまる速さ +20%", price: 150 },
  { id: "rel", name: "🔄 高速リロード", desc: "リロード時間 -15%", price: 120 },
];

const SAVE_KEY = "axolotl_gunfight_save_v1";
let saveData = { points: 250, owned: {}, equipped: [] };
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) saveData = Object.assign(saveData, JSON.parse(raw));
} catch {}
function persistSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveData)); } catch {}
}
function getPlayerBuffs() {
  const b = { atk: 1, hp: 0, spd: 1, ink: 1, sp: 1, rel: 1 };
  saveData.equipped.forEach((uid, idx) => {
    const mult = idx < 2 ? 1.5 : 1.0; // 最初の2枠は効果1.5倍！
    if (uid === "atk") b.atk += 0.1 * mult;
    if (uid === "hp") b.hp += Math.round(15 * mult);
    if (uid === "spd") b.spd += 0.1 * mult;
    if (uid === "ink") b.ink *= Math.max(0.5, 1 - 0.15 * mult);
    if (uid === "sp") b.sp += 0.2 * mult;
    if (uid === "rel") b.rel *= Math.max(0.5, 1 - 0.15 * mult);
  });
  return b;
}

// ===== ステージ情報 =====
const STAGE_META = {
  lazy_pool: {
    name: "🌊 流れるプール",
    desc: "中央の島を囲むリアル水流＆盛り上がり段差！観戦ウーパーも応援！",
    sky: 0x6fd0ff,
    fog: 0x6fd0ff,
    fogFar: 290,
    floorHex: "#1c7eb8",
    gridHex: "rgba(255,255,255,0.16)",
    gravity: 26,
  },
  amazon_river: {
    name: "🌿 アマゾン川",
    desc: "お花のハスの葉・キノコ丸太・滝と川の流れが広がる広大ジャングル！",
    sky: 0x76b888,
    fog: 0x5d9971,
    fogFar: 260,
    floorHex: "#2e5e46",
    gridHex: "rgba(180,255,200,0.09)",
    gravity: 26,
  },
  underwater: {
    name: "🐠 海の中",
    desc: "真珠貝・宝箱・サンゴの丘と熱帯魚！低重力でふわっと大ジャンプ！",
    sky: 0x0b4f73,
    fog: 0x0a4466,
    fogFar: 210,
    floorHex: "#1c546e",
    gridHex: "rgba(120,235,255,0.12)",
    gravity: 16.5,
  },
};

// ===== ゆるキャラ・ウーパールーパー スキン（色ごとの固有スペシャル！） =====
const AXOLOTL_SKINS = [
  {
    id: "pink", name: "ネオンピンク", body: 0xffd6e8, gill: 0xff4f94, ink: "#ff3385", inkHex: 0xff3385, inkLight: "#ff85b8",
    spName: "強力扇風機", spDesc: "🩷 ピンクSP：強力扇風機（Qで設置→3秒後に10秒間、向いた方向へ敵を吹き飛ばす！）",
  },
  {
    id: "lime", name: "ライムグリーン", body: 0xfff0a6, gill: 0xff9933, ink: "#32eb68", inkHex: 0x32eb68, inkLight: "#85ffaa",
    spName: "半透明ステルス", spDesc: "💚 緑SP：半透明ステルス（Qを押して3秒後に10秒間、味方全員が半透明になる！）",
  },
  {
    id: "cyan", name: "サイバーシアン", body: 0xcbf7ff, gill: 0x00b4d8, ink: "#00ccff", inkHex: 0x00ccff, inkLight: "#7ee8ff",
    spName: "ロックオン移動ボム", spDesc: "🩵 空SP：ロックオン移動ボム（敵を追尾する移動ボム！30秒または命中で爆発）",
  },
  {
    id: "purple", name: "バイオレット", body: 0xead9ff, gill: 0x9b5de5, ink: "#b347ff", inkHex: 0xb347ff, inkLight: "#d99bff",
    spName: "毒リキッド", spDesc: "💜 紫SP：毒リキッド（Qで10秒間、触れると敵が毒になる紫の液体を発射！）",
  },
  {
    id: "orange", name: "サンセットオレンジ", body: 0xffe4c4, gill: 0xff6b35, ink: "#ff7714", inkHex: 0xff7714, inkLight: "#ffb273",
    spName: "巨大お寿司突進", spDesc: "🧡 オレンジSP：巨大お寿司突進（10秒間、特大お寿司を作って狙った方向へ突進！）",
  },
];

// ===== 4種のブキ（ユーザー指定の名称・右クリック射程・威力！） =====
const WEAPONS = {
  ar: {
    id: "ar",
    name: "銃",
    spec: "右クリックで連射！射程：ウーパー5体分 ／ 1インク威力：初期HPの1/10 (10)",
    chargeable: false,
    fireRate: 0.12,
    damage: BASE_HP / 10, // 10
    maxDist: AXO_LEN * 5, // 5体分 = 11.0
    speed: 44,
    spread: 0.03,
    count: 1,
    magSize: 30,
    reloadTime: 1.2,
    inkCost: 1.7,
    inkRadius: 2.3,
    gravity: 3.5,
  },
  shotgun: {
    id: "shotgun",
    name: "散乱銃",
    spec: "右クリックでチャージ発射！射程：ウーパー7体分 ／ 1インク威力：初期HPの1/15 (約6.7)",
    chargeable: true,
    chargeTime: 0.55,
    fireRate: 0.45,
    damage: BASE_HP / 15, // 6.67
    maxDist: AXO_LEN * 7, // 7体分 = 15.4
    speed: 42,
    spread: 0.18,
    count: 9,
    magSize: 8,
    reloadTime: 1.4,
    inkCost: 8.5,
    inkRadius: 2.5,
    gravity: 4.5,
  },
  sniper: {
    id: "sniper",
    name: "ライフル",
    spec: "右クリックでチャージ狙撃！射程：ウーパー20体分 ／ 威力：100（使用中は移動不可！）",
    chargeable: true,
    chargeTime: 0.85,
    fireRate: 0.55,
    damage: BASE_HP, // 100（初期ライフと同じ威力！）
    maxDist: AXO_LEN * 20, // 20体分 = 44.0
    speed: 240,
    spread: 0.002,
    count: 1,
    magSize: 6,
    reloadTime: 1.55,
    inkCost: 13,
    inkRadius: 3.0,
    gravity: 0.05,
  },
  smg: {
    id: "smg",
    name: "二丁拳銃",
    spec: "右クリックで両手から高速連射！射程：ウーパー5体分 ／ 1インク威力：初期HPの1/8 (12.5)",
    chargeable: false,
    fireRate: 0.085,
    damage: BASE_HP / 8, // 12.5
    maxDist: AXO_LEN * 5, // 5体分 = 11.0
    speed: 42,
    spread: 0.055,
    count: 1,
    magSize: 36,
    reloadTime: 1.1,
    inkCost: 1.4,
    inkRadius: 2.0,
    gravity: 4.0,
  },
};

// ===== DOM参照 =====
const viewport = document.getElementById("viewport");
const crosshair = document.getElementById("crosshair");
const hitMarker = document.getElementById("hitMarker");
const chargeWrap = document.getElementById("chargeWrap");
const chargeFill = document.getElementById("chargeFill");
const lockHint = document.getElementById("lockHint");
const damageOverlay = document.getElementById("damageOverlay");
const underwaterTint = document.getElementById("underwaterTint");
const hud = document.getElementById("hud");
const killFeed = document.getElementById("killFeed");
const weaponBar = document.getElementById("weaponBar");
const titleOverlay = document.getElementById("titleOverlay");
const pauseOverlay = document.getElementById("pauseOverlay");
const resultOverlay = document.getElementById("resultOverlay");
const roundBanner = document.getElementById("roundBanner");
const bannerSub = document.getElementById("bannerSub");
const bannerMain = document.getElementById("bannerMain");
const bootError = document.getElementById("bootError");

const rosterT1 = document.getElementById("rosterT1");
const rosterT2 = document.getElementById("rosterT2");
const hudP1Name = document.getElementById("hudP1Name");
const hudAwakeBadge = document.getElementById("hudAwakeBadge");
const hudP1Ammo = document.getElementById("hudP1Ammo");
const hudP1Hp = document.getElementById("hudP1Hp");
const hudP1HpText = document.getElementById("hudP1HpText");
const hudP1Ink = document.getElementById("hudP1Ink");
const hudP1InkText = document.getElementById("hudP1InkText");
const hudP1Sp = document.getElementById("hudP1Sp");
const hudP1SpText = document.getElementById("hudP1SpText");
const hudStageName = document.getElementById("hudStageName");
const hudTimer = document.getElementById("hudTimer");
const hudModeTag = document.getElementById("hudModeTag");
const turfP1Bar = document.getElementById("turfP1Bar");
const turfP2Bar = document.getElementById("turfP2Bar");
const turfP1Text = document.getElementById("turfP1Text");
const turfP2Text = document.getElementById("turfP2Text");

const stageDesc = document.getElementById("stageDesc");
const weaponSpec = document.getElementById("weaponSpec");
const specialSpec = document.getElementById("specialSpec");
const customStageStatus = document.getElementById("customStageStatus");
const btnClearStage = document.getElementById("btnClearStage");
const btnUpdateApp = document.getElementById("btnUpdateApp");

// ===== ゲーム設定 =====
const config = {
  rule: "tower",
  size: "4v4",
  difficulty: "normal",
  p1Skin: 0,
  p2Skin: 1,
  p1Weapon: "ar",
  stageId: "lazy_pool",
  customStageName: null,
};

// ===== Three.js セットアップ =====
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x6fd0ff);
scene.fog = new THREE.Fog(0x6fd0ff, 65, 210);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 460);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0xe5f7ff, 0x3b4f66, 1.12);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff9e8, 1.25);
dirLight.position.set(34, 58, 28);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
dirLight.shadow.camera.near = 5;
dirLight.shadow.camera.far = 210;
const dCam = 82;
dirLight.shadow.camera.left = -dCam;
dirLight.shadow.camera.right = dCam;
dirLight.shadow.camera.top = dCam;
dirLight.shadow.camera.bottom = -dCam;
scene.add(dirLight);

// ===== インク描画用ダイナミック床テクスチャ =====
const inkCanvas = document.createElement("canvas");
inkCanvas.width = INK_TEX_SIZE;
inkCanvas.height = INK_TEX_SIZE;
const inkCtx = inkCanvas.getContext("2d");
const inkTexture = new THREE.CanvasTexture(inkCanvas);
inkTexture.colorSpace = THREE.SRGBColorSpace;

const inkGrid = new Uint8Array(GRID_RES * GRID_RES);
let turfCounts = [0, 0];
const totalGridCells = GRID_RES * GRID_RES;

const floorMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(ARENA_SIZE, ARENA_SIZE),
  new THREE.MeshStandardMaterial({ map: inkTexture, roughness: 0.72, metalness: 0.06 })
);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.receiveShadow = true;
scene.add(floorMesh);

const decalGroup = new THREE.Group();
scene.add(decalGroup);

function resetInkFloor() {
  const meta = STAGE_META[config.stageId] || STAGE_META.lazy_pool;
  inkCtx.fillStyle = meta.floorHex;
  inkCtx.fillRect(0, 0, INK_TEX_SIZE, INK_TEX_SIZE);

  inkCtx.strokeStyle = meta.gridHex;
  inkCtx.lineWidth = 2;
  for (let i = 0; i <= INK_TEX_SIZE; i += 48) {
    inkCtx.beginPath();
    inkCtx.moveTo(i, 0);
    inkCtx.lineTo(i, INK_TEX_SIZE);
    inkCtx.stroke();
    inkCtx.beginPath();
    inkCtx.moveTo(0, i);
    inkCtx.lineTo(INK_TEX_SIZE, i);
    inkCtx.stroke();
  }

  if (!customGLTFScene && config.stageId === "lazy_pool") {
    inkCtx.strokeStyle = "rgba(180, 245, 255, 0.35)";
    inkCtx.lineWidth = 56;
    inkCtx.beginPath();
    inkCtx.arc(INK_TEX_SIZE / 2, INK_TEX_SIZE / 2, 275, 0, Math.PI * 2);
    inkCtx.stroke();
  } else if (!customGLTFScene && config.stageId === "amazon_river") {
    inkCtx.fillStyle = "rgba(24, 118, 125, 0.45)";
    inkCtx.fillRect(INK_TEX_SIZE * 0.35, 0, INK_TEX_SIZE * 0.3, INK_TEX_SIZE);
  }

  inkTexture.needsUpdate = true;
  inkGrid.fill(0);
  turfCounts = [0, 0];

  while (decalGroup.children.length > 0) {
    const c = decalGroup.children[0];
    c.geometry.dispose();
    c.material.dispose();
    decalGroup.remove(c);
  }
}

function paintInkWorld(wx, wz, radius, team, colorHexStr, painter = null, wy = 0.03) {
  if (Math.abs(wx) > HALF_ARENA || Math.abs(wz) > HALF_ARENA) return;
  const u = (wx + HALF_ARENA) / ARENA_SIZE;
  const v = (wz + HALF_ARENA) / ARENA_SIZE;
  const cx = u * INK_TEX_SIZE;
  const cy = v * INK_TEX_SIZE;
  const pr = (radius / ARENA_SIZE) * INK_TEX_SIZE;

  inkCtx.fillStyle = colorHexStr;
  inkCtx.beginPath();
  inkCtx.arc(cx, cy, pr * 0.85, 0, Math.PI * 2);
  inkCtx.fill();

  for (let i = 0; i < 5; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = pr * (0.45 + Math.random() * 0.72);
    const br = pr * (0.16 + Math.random() * 0.24);
    inkCtx.beginPath();
    inkCtx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, br, 0, Math.PI * 2);
    inkCtx.fill();
  }
  inkTexture.needsUpdate = true;

  const gxC = Math.floor(u * GRID_RES);
  const gzC = Math.floor(v * GRID_RES);
  const gRad = Math.max(1, Math.ceil((radius / ARENA_SIZE) * GRID_RES));
  const teamVal = team + 1;
  let newly = 0;

  for (let gz = Math.max(0, gzC - gRad); gz <= Math.min(GRID_RES - 1, gzC + gRad); gz++) {
    for (let gx = Math.max(0, gxC - gRad); gx <= Math.min(GRID_RES - 1, gxC + gRad); gx++) {
      if ((gx - gxC) * (gx - gxC) + (gz - gzC) * (gz - gzC) > gRad * gRad) continue;
      const idx = gz * GRID_RES + gx;
      const prev = inkGrid[idx];
      if (prev !== teamVal) {
        if (prev === 1) turfCounts[0]--;
        else if (prev === 2) turfCounts[1]--;
        inkGrid[idx] = teamVal;
        turfCounts[team]++;
        newly++;
      }
    }
  }
  if (painter && newly > 0) {
    painter.painted += newly;
    painter.special = Math.min(100, painter.special + newly * 1.0);
  }
}

function getInkAtWorld(wx, wz) {
  const gx = Math.max(0, Math.min(GRID_RES - 1, Math.floor(((wx + HALF_ARENA) / ARENA_SIZE) * GRID_RES)));
  const gz = Math.max(0, Math.min(GRID_RES - 1, Math.floor(((wz + HALF_ARENA) / ARENA_SIZE) * GRID_RES)));
  return inkGrid[gz * GRID_RES + gx];
}

// ===== ステージ管理（3倍広大ステージ＋丘・段差＋可愛い障害物＋観戦ウーパー） =====
const stageGroup = new THREE.Group();
scene.add(stageGroup);
const ambientBubbles = [];
const animatedWaters = [];
const swimmingFish = [];
const waterRipples = [];
const spectators = [];
const movableFloats = [];
let stageColliders = [];
let stageBoxes = [];
let jumpPads = [];
let customGLTFScene = null;
const gltfLoader = new GLTFLoader();

function createWaterTexture(bgCol, causticCol, foamCol) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = bgCol;
  g.fillRect(0, 0, 256, 256);

  g.strokeStyle = causticCol;
  g.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const x = (i * 37) % 256;
    const y = (i * 71) % 256;
    g.beginPath();
    g.ellipse(x, y, 22 + (i % 14), 10 + (i % 8), (i % 5) * 0.4, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = foamCol;
  g.lineWidth = 2.2;
  for (let y = 12; y < 256; y += 28) {
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 256; x += 32) {
      g.quadraticCurveTo(x + 16, y + ((x / 32) % 2 === 0 ? 7 : -7), x + 32, y);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ===== 二足歩行の可愛い3Dゆるキャラ・ウーパールーパー モデル =====
function createAxolotlMesh(skin, isSpectator = false) {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: skin.body, roughness: 0.42, transparent: true, opacity: 1 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, transparent: true, opacity: 1 });
  const gillMat = new THREE.MeshStandardMaterial({ color: skin.gill, roughness: 0.45, transparent: true, opacity: 1 });
  const inkMat = new THREE.MeshStandardMaterial({ color: skin.inkHex, roughness: 0.35, transparent: true, opacity: 1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1d28, roughness: 0.3, transparent: true, opacity: 1 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
  const stealthMats = [bodyMat, bellyMat, gillMat, inkMat, darkMat, whiteMat];

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 二足歩行の短いあんよ（トコトコ歩く！）
  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.32, 6, 8), bodyMat);
  leftLeg.position.set(-0.3, 0.34, 0.04);
  bodyGroup.add(leftLeg);
  const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.32, 6, 8), bodyMat);
  rightLeg.position.set(0.3, 0.34, 0.04);
  bodyGroup.add(rightLeg);

  // 縦長のぽてっとした2足立ちボディ
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 0.55, 8, 16), bodyMat);
  torso.position.y = 1.05;
  torso.castShadow = !isSpectator;
  bodyGroup.add(torso);

  // ふわふわ白いお腹
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12), bellyMat);
  belly.scale.set(0.95, 1.12, 0.55);
  belly.position.set(0, 1.02, 0.38);
  bodyGroup.add(belly);

  // 二足歩行の可愛い両腕（武器に合わせてポーズが変わる！）
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.38, 6, 8), bodyMat);
  leftArm.position.set(-0.58, 1.12, 0.35);
  leftArm.rotation.x = Math.PI / 2.3;
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.38, 6, 8), bodyMat);
  rightArm.position.set(0.58, 1.12, 0.35);
  rightArm.rotation.x = Math.PI / 2.3;
  bodyGroup.add(rightArm);

  // ぽてっと大きな頭
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.72, 18, 16), bodyMat);
  head.scale.set(1.14, 0.94, 1.0);
  head.position.set(0, 1.92, 0.08);
  head.castShadow = !isSpectator;
  bodyGroup.add(head);

  // 6本のふさふさ外鰓（先端に可愛い丸玉付き！）
  [-1, 1].forEach((side) => {
    [-0.32, 0, 0.32].forEach((angY, idx) => {
      const gill = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.44, 6, 8), gillMat);
      gill.position.set(side * 0.86, 1.92 + (idx - 1) * 0.24, 0.04);
      gill.rotation.z = side * (-1.15 - (idx - 1) * 0.28);
      gill.rotation.y = angY;
      bodyGroup.add(gill);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), gillMat);
      tip.position.set(side * 1.14, 1.92 + (idx - 1) * 0.34, 0.04);
      bodyGroup.add(tip);
    });
  });

  // キラキラ2重ハイライト黒目＆ぷっくりほっぺ
  [-0.29, 0.29].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 12), darkMat);
    eye.position.set(ex, 1.98, 0.72);
    bodyGroup.add(eye);
    const hl1 = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), whiteMat);
    hl1.position.set(ex + 0.04, 2.03, 0.82);
    bodyGroup.add(hl1);
    const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), whiteMat);
    hl2.position.set(ex - 0.03, 1.94, 0.83);
    bodyGroup.add(hl2);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), gillMat);
    cheek.scale.set(1.35, 0.72, 0.5);
    cheek.position.set(ex * 1.48, 1.8, 0.67);
    bodyGroup.add(cheek);
  });

  // にっこりスマイル口
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 6, 12, Math.PI), darkMat);
  smile.rotation.z = Math.PI;
  smile.position.set(0, 1.81, 0.77);
  bodyGroup.add(smile);

  // 後ろからちょこんと出る尻尾
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 10), bodyMat);
  tail.rotation.x = -Math.PI / 2.4;
  tail.position.set(0, 0.72, -0.78);
  bodyGroup.add(tail);

  if (isSpectator) {
    return { root, bodyGroup, tail };
  }

  // 背中のインクタンク
  const tankFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.88, 12), darkMat);
  tankFrame.position.set(0, 1.15, -0.62);
  bodyGroup.add(tankFrame);

  const tankInk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.74, 12), inkMat);
  tankInk.position.set(0, 1.15, -0.62);
  bodyGroup.add(tankInk);

  // 頭上の分かりやすいチームマーカー（逆三角形）
  const markerMat = new THREE.MeshBasicMaterial({ color: skin.inkHex, transparent: true, opacity: 1 });
  stealthMats.push(markerMat);
  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.52, 4), markerMat);
  marker.rotation.x = Math.PI;
  marker.position.y = 3.1;
  root.add(marker);

  // 武器グループ（銃・散乱銃・ライフルは体の前で両手持ち！二丁拳銃は左右の片手に1丁ずつ！）
  const gunGroup = new THREE.Group();
  bodyGroup.add(gunGroup);

  const gunModels = {};
  // 1. 銃（両手持ち）
  const arG = new THREE.Group();
  const arB = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 1.3), darkMat);
  arB.position.set(0, 1.1, 0.85);
  arG.add(arB);
  const arT = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), inkMat);
  arT.position.set(0, 1.34, 0.65);
  arG.add(arT);
  gunGroup.add(arG);
  gunModels.ar = arG;

  // 2. 散乱銃（両手持ち・太いラッパ銃口）
  const sgG = new THREE.Group();
  const sgB = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 1.25, 10), inkMat);
  sgB.rotation.x = Math.PI / 2;
  sgB.position.set(0, 1.1, 0.9);
  sgG.add(sgB);
  gunGroup.add(sgG);
  gunModels.shotgun = sgG;

  // 3. ライフル（両手持ち・超ロングバレル＋スコープ）
  const snG = new THREE.Group();
  const snB = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 2.25), darkMat);
  snB.position.set(0, 1.12, 1.25);
  snG.add(snB);
  const snSc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.6, 8), inkMat);
  snSc.rotation.x = Math.PI / 2;
  snSc.position.set(0, 1.34, 0.85);
  snG.add(snSc);
  gunGroup.add(snG);
  gunModels.sniper = snG;

  // 4. 二丁拳銃（左右の片手に1つずつ！）
  const smgG = new THREE.Group();
  [-0.66, 0.66].forEach((gx) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.85), inkMat);
    p.position.set(gx, 1.1, 0.82);
    smgG.add(p);
  });
  gunGroup.add(smgG);
  gunModels.smg = smgG;

  const swimBlob = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), inkMat);
  swimBlob.scale.set(1.15, 0.28, 1.35);
  swimBlob.position.y = 0.18;
  swimBlob.visible = false;
  root.add(swimBlob);

  return { root, bodyGroup, tankInk, tail, leftLeg, rightLeg, leftArm, rightArm, gunModels, swimBlob, marker, stealthMats };
}

// ===== プール・川の水深判定（水の中に入れる！） =====
function getWaterInfoAt(wx, wz) {
  if (customGLTFScene) return { inWater: false, bottomY: 0, surfaceY: 0 };
  if (config.stageId === "lazy_pool") {
    const r = Math.hypot(wx, wz);
    if (r > 22.0 && r < 54.0) return { inWater: true, bottomY: -1.35, surfaceY: 0.28 };
  } else if (config.stageId === "amazon_river") {
    if (Math.abs(wx) < 21.0) return { inWater: true, bottomY: -1.25, surfaceY: 0.24 };
  }
  return { inWater: false, bottomY: 0, surfaceY: 0 };
}

// ===== 5種のカラー別スペシャルエンティティ =====
let fans3D = [];        // ピンク：強力扇風機
let homingBombs3D = []; // 空：ロックオン移動ボム
let poisonPools3D = []; // 紫：毒沼
let sushis3D = [];      // オレンジ：巨大お寿司突進

function createFanMesh(colorHex) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.3, 12), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  base.position.y = 0.15;
  g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.7, 10), new THREE.MeshStandardMaterial({ color: 0xdbe4f0 }));
  pole.position.y = 1.0;
  g.add(pole);
  const cage = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.12, 8, 22), new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.3 }));
  cage.position.set(0, 2.0, 0);
  g.add(cage);
  const blades = new THREE.Group();
  blades.position.set(0, 2.0, 0);
  const bladeMat = new THREE.MeshStandardMaterial({ color: colorHex, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.15, 0.08), bladeMat);
    const a = (i / 4) * Math.PI * 2;
    b.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0);
    b.rotation.z = a + Math.PI / 2;
    blades.add(b);
  }
  g.add(blades);
  return { root: g, blades };
}

function createHomingBombMesh(colorHex) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.65, 14, 12), new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.35 }));
  body.position.y = 0.72;
  g.add(body);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe866 }));
  eye.position.set(0, 0.85, 0.55);
  g.add(eye);
  [-0.55, 0.55].forEach((wx) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 10), new THREE.MeshStandardMaterial({ color: 0x1e222e }));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.35, 0);
    g.add(wheel);
  });
  return g;
}

function createGiantSushiMesh() {
  const g = new THREE.Group();
  // 白いシャリ
  const rice = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 3.6), new THREE.MeshStandardMaterial({ color: 0xfffdf5, roughness: 0.7 }));
  rice.position.y = 0.6;
  g.add(rice);
  // サーモン/オレンジのネタ！
  const neta = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.58, 4.1), new THREE.MeshStandardMaterial({ color: 0xff7714, roughness: 0.3 }));
  neta.position.y = 1.35;
  g.add(neta);
  // 黒い海苔バンド
  const nori = new THREE.Mesh(new THREE.BoxGeometry(2.72, 1.45, 0.85), new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.8 }));
  nori.position.y = 0.9;
  g.add(nori);
  return g;
}

// ===== 観戦スタンド＆応援ウーパールーパーたち！ =====
function buildSpectatorStands() {
  [-HALF_ARENA - 6.5, HALF_ARENA + 6.5].forEach((sz, sideIdx) => {
    const dirSign = sideIdx === 0 ? 1 : -1;
    // 3段の可愛いカラフル観戦席
    for (let row = 0; row < 3; row++) {
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(58, 1.4, 3.2),
        new THREE.MeshStandardMaterial({ color: row % 2 === 0 ? 0xfff3d6 : 0xffd6e8, roughness: 0.55 })
      );
      bench.position.set(0, 0.7 + row * 1.4, sz - dirSign * row * 2.8);
      bench.receiveShadow = true;
      stageGroup.add(bench);
    }

    // 観戦しているゆるキャラ・ウーパールーパー（片側8匹 × 両側 = 16匹！）
    for (let i = 0; i < 8; i++) {
      const skin = AXOLOTL_SKINS[(i + sideIdx * 2) % AXOLOTL_SKINS.length];
      const spec = createAxolotlMesh(skin, true);
      const row = i % 3;
      const sx = -24 + i * 6.8;
      const sy = 1.45 + row * 1.4;
      const curZ = sz - dirSign * row * 2.8;
      spec.root.position.set(sx, sy, curZ);
      spec.root.rotation.y = sideIdx === 0 ? 0 : Math.PI;
      spec.root.scale.setScalar(1.12);
      stageGroup.add(spec.root);
      spectators.push({ mesh: spec.root, baseY: sy, phase: i * 0.9 + sideIdx * 2 });
    }
  });
}

// ===== 盛り上がり（丘）・段差（階段付き高台）・可愛い障害物ヘルパー =====
function addHillMound(x, z, radius, height, color) {
  const geo = new THREE.SphereGeometry(radius, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  geo.scale(1, height / radius, 1);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.65 }));
  mesh.position.set(x, 0, z);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  stageGroup.add(mesh);
  stageColliders.push(mesh);
}

function addSteppedPlatform(x, z, w, h, d, color, trimColor = 0xffffff) {
  // 本体高台
  const main = addStageBox(x, h / 2, z, w, h, d, color, true);
  // 分かりやすい明るい縁取り
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.3, 0.22, d + 0.3),
    new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.4 })
  );
  trim.position.set(x, h - 0.08, z);
  stageGroup.add(trim);

  // 左右に歩いて登れる段差（ステップ階段）
  const steps = 3;
  for (let i = 1; i <= steps; i++) {
    const sh = h * (1 - i / (steps + 1));
    const offset = w / 2 + i * 1.4 - 0.7;
    addStageBox(x - offset, sh / 2, z, 1.5, sh, d * 0.72, trimColor, true);
    addStageBox(x + offset, sh / 2, z, 1.5, sh, d * 0.72, trimColor, true);
  }
  return main;
}

function addDuckFloat(x, z, color = 0xffe047, withDuck = true) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.72, 10, 22), new THREE.MeshStandardMaterial({ color, roughness: 0.28 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.72;
  ring.castShadow = true;
  g.add(ring);
  if (withDuck) {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.92, 14, 12), new THREE.MeshStandardMaterial({ color, roughness: 0.28 }));
    head.position.set(0, 2.15, 2.0);
    g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.85, 8), new THREE.MeshStandardMaterial({ color: 0xff7b1a }));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 2.0, 2.95);
    g.add(beak);
  }
  stageGroup.add(g);
  stageColliders.push(ring);
  movableFloats.push({
    mesh: g,
    pos: new THREE.Vector3(x, 0, z),
    vel: new THREE.Vector3(),
    radius: 2.85,
    bobPhase: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.6,
  });
}

function addBeachBall(x, z, r = 1.8) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(r, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0xff597b, roughness: 0.25 })
  );
  m.position.set(x, r, z);
  m.castShadow = true;
  stageGroup.add(m);
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(r * 0.98, 0.2, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xffe866 })
  );
  band.position.set(x, r, z);
  stageGroup.add(band);
  stageColliders.push(m);
  stageBoxes.push({ box: new THREE.Box3().setFromObject(m), topY: r * 2 });
}

function addCutePearlShell(x, z) {
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.8, 0.8, 16),
    new THREE.MeshStandardMaterial({ color: 0xffb3d9, roughness: 0.4 })
  );
  base.position.set(x, 0.4, z);
  stageGroup.add(base);
  const pearl = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0xfff8f0, roughness: 0.12, metalness: 0.25 })
  );
  pearl.position.set(x, 1.55, z);
  stageGroup.add(pearl);
  stageColliders.push(base, pearl);
  stageBoxes.push({ box: new THREE.Box3().setFromObject(base), topY: 2.2 });
}

function addCuteMushroomLog(x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const log = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.35, 8.5, 12), new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.8 }));
  log.rotation.z = Math.PI / 2;
  log.position.y = 1.1;
  log.castShadow = true;
  g.add(log);
  // 可愛い赤キノコ
  [-2.2, 2.0].forEach((mx) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0xfff4e0 }));
    stem.position.set(mx, 2.5, 0);
    g.add(stem);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xff4d6d }));
    cap.position.set(mx, 2.8, 0);
    g.add(cap);
  });
  stageGroup.add(g);
  stageColliders.push(log);
  stageBoxes.push({ box: new THREE.Box3().setFromObject(log), topY: 2.35 });
}

function addPalmTree(x, z, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.35 - i * 0.03, 0.45 - i * 0.03, 2.0, 8), trunkMat);
    seg.position.set(i * 0.25, 1.0 + i * 1.85, 0);
    seg.rotation.z = -0.11;
    g.add(seg);
  }
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2ec46b, roughness: 0.65, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.8, 5), leafMat);
    leaf.scale.set(1, 1, 0.25);
    leaf.position.set(1.2 + Math.cos(ang) * 2.1, 9.8, Math.sin(ang) * 2.1);
    leaf.rotation.z = -Math.PI / 2 - 0.35;
    leaf.rotation.y = -ang;
    g.add(leaf);
  }
  stageGroup.add(g);
}

function addSkyCloudsAndSun() {
  const sun = new THREE.Mesh(new THREE.SphereGeometry(7.5, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfff5b8 }));
  sun.position.set(78, 66, -88);
  stageGroup.add(sun);

  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 14; i++) {
    const cg = new THREE.Group();
    const ang = (i / 14) * Math.PI * 2;
    const r = 92 + (i % 3) * 18;
    cg.position.set(Math.cos(ang) * r, 32 + (i % 4) * 6, Math.sin(ang) * r);
    for (let j = 0; j < 3; j++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(4.5 + j * 1.1, 10, 8), cloudMat);
      m.position.set((j - 1) * 4.5, (j % 2) * 1.5, 0);
      cg.add(m);
    }
    stageGroup.add(cg);
  }
}

function buildPoolSurroundings() {
  addSkyCloudsAndSun();
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xf6f1e7, roughness: 0.7 });
  const deckOuter = new THREE.Mesh(new THREE.RingGeometry(94, 134, 4), deckMat);
  deckOuter.rotation.x = -Math.PI / 2;
  deckOuter.rotation.z = Math.PI / 4;
  deckOuter.position.y = -0.2;
  stageGroup.add(deckOuter);

  const oceanTex = createWaterTexture("#0096c7", "rgba(180,245,255,0.45)", "rgba(255,255,255,0.35)");
  oceanTex.repeat.set(22, 22);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.14, metalness: 0.2 }));
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.9;
  stageGroup.add(ocean);
  animatedWaters.push({ type: "scroll", tex: oceanTex, vx: 0.08, vy: 0.05 });

  // 巨大螺旋ウォータースライダー
  const slidePts = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const ang = t * Math.PI * 3.2;
    slidePts.push(new THREE.Vector3(-86 + Math.cos(ang) * 11, 28 - t * 26, -80 + Math.sin(ang) * 11));
  }
  stageGroup.add(new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(slidePts), 44, 1.9, 10, false),
    new THREE.MeshStandardMaterial({ color: 0xff597b, roughness: 0.25 })
  ));
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 30, 12), new THREE.MeshStandardMaterial({ color: 0xffe866 }));
  pole.position.set(-86, 15, -80);
  stageGroup.add(pole);

  [[-80, -28], [-80, 28], [80, -28], [80, 28], [-50, -86], [50, -86], [-50, 86], [50, 86]].forEach(([px, pz], idx) => {
    addPalmTree(px, pz, 1.25 + (idx % 3) * 0.2);
  });
}

function buildAmazonSurroundings() {
  addSkyCloudsAndSun();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: 0x244a32, roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.5;
  stageGroup.add(ground);

  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x4d594e, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1f5c3a, roughness: 0.8 });
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2;
    const distR = 98 + (i % 3) * 14;
    const h = 18 + (i % 4) * 8;
    const rock = new THREE.Mesh(new THREE.ConeGeometry(16 + (i % 3) * 4, h, 7), cliffMat);
    rock.position.set(Math.cos(ang) * distR, h / 2 - 1, Math.sin(ang) * distR);
    stageGroup.add(rock);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(8.5), leafMat);
    bush.position.set(Math.cos(ang) * (distR - 6), h * 0.65, Math.sin(ang) * (distR - 6));
    stageGroup.add(bush);
  }

  const fallTex = createWaterTexture("#36c2d6", "rgba(255,255,255,0.75)", "rgba(255,255,255,0.85)");
  fallTex.repeat.set(2, 3);
  const waterfall = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 30),
    new THREE.MeshStandardMaterial({ map: fallTex, transparent: true, opacity: 0.86, roughness: 0.15 })
  );
  waterfall.position.set(0, 14, -88);
  stageGroup.add(waterfall);
  animatedWaters.push({ type: "scroll", tex: fallTex, vx: 0, vy: 0.95 });
}

function buildUnderwaterSurroundings() {
  const seabed = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: 0x0f3b52, roughness: 0.85 }));
  seabed.rotation.x = -Math.PI / 2;
  seabed.position.y = -0.45;
  stageGroup.add(seabed);

  const coralColors = [0xff6b8b, 0xff9f1c, 0xb565f2, 0x2ec4b6, 0x3a86ff];
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    const r = 94 + (i % 3) * 14;
    const h = 14 + (i % 4) * 6;
    const c = new THREE.Mesh(new THREE.ConeGeometry(7 + (i % 3) * 2, h, 7), new THREE.MeshStandardMaterial({ color: coralColors[i % coralColors.length], roughness: 0.6 }));
    c.position.set(Math.cos(ang) * r, h / 2 - 0.5, Math.sin(ang) * r);
    stageGroup.add(c);
  }

  const rayMat = new THREE.MeshBasicMaterial({ color: 0x9ef0ff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
  for (let i = 0; i < 8; i++) {
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 7.5, 48, 8, 1, true), rayMat);
    ray.position.set((i - 3.5) * 14, 22, ((i % 3) - 1) * 18);
    ray.rotation.z = 0.22;
    stageGroup.add(ray);
  }

  const fishColors = [0xffd166, 0xff6b8b, 0x5ce1ff, 0x80ff72, 0xff9f1c];
  for (let i = 0; i < 24; i++) {
    const fg = new THREE.Group();
    const col = fishColors[i % fishColors.length];
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
    body.scale.set(0.6, 0.75, 1.5);
    fg.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.6, 4), new THREE.MeshStandardMaterial({ color: col }));
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -0.85;
    fg.add(tail);
    stageGroup.add(fg);
    swimmingFish.push({ mesh: fg, radius: 78 + (i % 5) * 8, angle: (i / 24) * Math.PI * 2, speed: 0.2 + (i % 4) * 0.07, y: 5 + (i % 6) * 2.5 });
  }
}

function clearStageObjects() {
  while (stageGroup.children.length > 0) stageGroup.remove(stageGroup.children[0]);
  ambientBubbles.length = 0;
  animatedWaters.length = 0;
  swimmingFish.length = 0;
  spectators.length = 0;
  movableFloats.length = 0;
  stageColliders = [floorMesh];
  stageBoxes = [];
  jumpPads = [];
}

function addStageBox(x, y, z, w, h, d, color, isWalkableTop = true) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.06 })
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  stageGroup.add(mesh);
  stageColliders.push(mesh);
  if (!isWalkableTop || h > 1.4) {
    stageBoxes.push({ box: new THREE.Box3().setFromObject(mesh), topY: y + h / 2 });
  }
  return mesh;
}

function addCylinderObstacle(x, y, z, rt, rb, h, color) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rt, rb, h, 14),
    new THREE.MeshStandardMaterial({ color, roughness: 0.6 })
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  stageGroup.add(mesh);
  stageColliders.push(mesh);
  if (h > 1.4) stageBoxes.push({ box: new THREE.Box3().setFromObject(mesh), topY: y + h / 2 });
  return mesh;
}

function addJumpPad(x, z, tx, tz) {
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 2.2, 0.3, 18),
    new THREE.MeshStandardMaterial({ color: 0xffe866, emissive: 0x554400, roughness: 0.3 })
  );
  pad.position.set(x, 0.15, z);
  stageGroup.add(pad);
  jumpPads.push({ x, z, tx, tz, mesh: pad });
}

function buildArenaPerimeter(wallColor = 0x1e2536, trimColor = 0xffe866) {
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.6 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.4 });
  const specs = [
    [0, 1.4, -HALF_ARENA - 0.5, ARENA_SIZE + 2, 2.8, 1],
    [0, 1.4, HALF_ARENA + 0.5, ARENA_SIZE + 2, 2.8, 1],
    [-HALF_ARENA - 0.5, 1.4, 0, 1, 2.8, ARENA_SIZE + 2],
    [HALF_ARENA + 0.5, 1.4, 0, 1, 2.8, ARENA_SIZE + 2],
  ];
  for (const [x, y, z, w, h, d] of specs) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, y, z);
    stageGroup.add(m);
    stageColliders.push(m);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), trimMat);
    trim.position.set(x, y + 1.45, z);
    stageGroup.add(trim);
  }
  // 敵が登れないリスポーン安全高台 ＆ 3方向トランポリン（nurichaスタイル！）
  const s1 = AXOLOTL_SKINS[config.p1Skin];
  const s2 = AXOLOTL_SKINS[config.p2Skin];
  [
    { x: -62, dir: 1, col: s1.inkHex },
    { x: 62, dir: -1, col: s2.inkHex },
  ].forEach(({ x, dir, col }) => {
    addStageBox(x, 1.8, 0, 8.5, 3.6, 16, col, true);
    [-5.2, 0, 5.2].forEach((tz) => {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.7, 0.28, 16),
        new THREE.MeshStandardMaterial({ color: 0xffe866, emissive: 0x665500, roughness: 0.3 })
      );
      pad.position.set(x + dir * 2.4, 3.74, tz);
      stageGroup.add(pad);
      jumpPads.push({ x: x + dir * 2.4, z: tz, yMin: 3.0, tx: x + dir * 26, tz: tz * 3.2, mesh: pad });
    });
  });
}

function buildStage() {
  clearStageObjects();
  const meta = STAGE_META[config.stageId] || STAGE_META.lazy_pool;
  scene.background = new THREE.Color(meta.sky);
  scene.fog = new THREE.Fog(meta.fog, 58, meta.fogFar);

  if (customGLTFScene) {
    buildArenaPerimeter(0x222a3d, 0xffe866);
    buildSpectatorStands();
    const clone = customGLTFScene.clone(true);
    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        stageColliders.push(child);
      }
    });
    stageGroup.add(clone);
    hudStageName.textContent = config.customStageName || "BLENDER STAGE";
    return;
  }

  hudStageName.textContent = meta.name;
  buildSpectatorStands();

  if (config.stageId === "lazy_pool") {
    buildArenaPerimeter(0xe8f4ff, 0x00b4d8);
    buildPoolSurroundings();

    // 超広大リアル3Dドーナツ水流面（半径 22.0 〜 54.0）
    const poolWaterTex = createWaterTexture("rgba(12, 168, 224, 0.52)", "rgba(215, 252, 255, 0.75)", "rgba(255, 255, 255, 0.58)");
    poolWaterTex.repeat.set(12, 12);
    const poolGeo = new THREE.RingGeometry(22.0, 54.0, 72, 12);
    poolGeo.rotateX(-Math.PI / 2);
    const poolWater = new THREE.Mesh(
      poolGeo,
      new THREE.MeshStandardMaterial({ map: poolWaterTex, color: 0x3ad6ff, transparent: true, opacity: 0.62, roughness: 0.06, metalness: 0.18, depthWrite: false })
    );
    poolWater.position.y = 0.28;
    stageGroup.add(poolWater);
    animatedWaters.push({ type: "ring", mesh: poolWater, geo: poolGeo, speed: -0.2 });

    [21.9, 54.1].forEach((rr) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.32, 8, 72), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.24;
      stageGroup.add(rim);
    });

    // プール中央の陸地（半径22以内）：段差高台＆ステップを増設！
    addSteppedPlatform(0, -12, 12, 2.2, 6.5, 0xf7d794, 0xff85a2);
    addSteppedPlatform(0, 12, 12, 2.2, 6.5, 0xf7d794, 0x70d6ff);
    addStageBox(-11, 0.6, 0, 5, 1.2, 7, 0xffd166, true);
    addStageBox(11, 0.6, 0, 5, 1.2, 7, 0xffd166, true);
    // 流れるプールの上（半径22〜54）には動かせる浮き輪だけを配置！
    addDuckFloat(-28, -24, 0xffe047, true);
    addDuckFloat(28, 24, 0xff85b8, true);
    addDuckFloat(-36, 20, 0x4ff27c, false);
    addDuckFloat(36, -20, 0x4cc9f0, false);
    addDuckFloat(0, 38, 0xff9f1c, false);
    addDuckFloat(0, -38, 0xb565f2, false);
    // プールの外側（プールサイド）に段差テラス・丘・ビーチボール・ジャンプパッドをたっぷり配置！
    addSteppedPlatform(-58, -28, 10, 2.4, 8, 0xffe5b4, 0x4cc9f0);
    addSteppedPlatform(58, 28, 10, 2.4, 8, 0xffe5b4, 0xff85b8);
    addSteppedPlatform(-26, 60, 12, 2.0, 7, 0xe8f4ff, 0x4ff27c);
    addSteppedPlatform(26, -60, 12, 2.0, 7, 0xe8f4ff, 0xffd166);
    addHillMound(-58, -58, 8.5, 2.8, 0xffe5b4);
    addHillMound(58, 58, 8.5, 2.8, 0xffe5b4);
    addBeachBall(-60, 54, 2.5);
    addBeachBall(60, -54, 2.5);
    addJumpPad(-60, 36, -14, 14);
    addJumpPad(60, -36, 14, -14);
  } else if (config.stageId === "amazon_river") {
    buildArenaPerimeter(0x28422b, 0x74c69d);
    buildAmazonSurroundings();

    const riverTex = createWaterTexture("rgba(18, 128, 122, 0.56)", "rgba(170, 245, 225, 0.5)", "rgba(255, 255, 255, 0.35)");
    riverTex.repeat.set(4, 12);
    const riverGeo = new THREE.PlaneGeometry(42, ARENA_SIZE, 16, 40);
    riverGeo.rotateX(-Math.PI / 2);
    const riverMesh = new THREE.Mesh(
      riverGeo,
      new THREE.MeshStandardMaterial({ map: riverTex, color: 0x26b5a9, transparent: true, opacity: 0.58, roughness: 0.1, metalness: 0.15, depthWrite: false })
    );
    riverMesh.position.y = 0.24;
    stageGroup.add(riverMesh);
    animatedWaters.push({ type: "plane", mesh: riverMesh, geo: riverGeo, tex: riverTex, vx: 0, vy: 0.42 });

    // 盛り上がった苔の丘＆段差ブリッジをたっぷり配置！
    addHillMound(-40, 0, 11, 3.4, 0x52b788);
    addHillMound(40, 0, 11, 3.4, 0x52b788);
    addSteppedPlatform(0, -28, 16, 2.4, 8, 0x9c6644, 0x74c69d);
    addSteppedPlatform(0, 28, 16, 2.4, 8, 0x9c6644, 0x74c69d);
    addSteppedPlatform(-44, -30, 11, 2.2, 8, 0x6f4518, 0x95d5b2);
    addSteppedPlatform(44, 30, 11, 2.2, 8, 0x6f4518, 0x95d5b2);
    addSteppedPlatform(-44, 30, 11, 2.0, 8, 0x6f4518, 0xffd166);
    addSteppedPlatform(44, -30, 11, 2.0, 8, 0x6f4518, 0xffd166);
    // 可愛いキノコ付き丸太
    addCuteMushroomLog(-28, -22, 0.4);
    addCuteMushroomLog(28, 22, 0.4);
    // お花の咲いた大きなハスの葉
    [[-14, -14], [14, 14], [-16, 34], [16, -34]].forEach(([lx, lz]) => {
      addCylinderObstacle(lx, 0.35, lz, 5.2, 5.0, 0.55, 0x40916c);
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff8fab }));
      flower.position.set(lx + 2.0, 0.95, lz);
      stageGroup.add(flower);
    });
    addJumpPad(-46, -36, -12, -16);
    addJumpPad(46, 36, 12, 16);
  } else {
    buildArenaPerimeter(0x0b3a54, 0x48cae4);
    buildUnderwaterSurroundings();

    // 盛り上がったサンゴの丘＆沈没船の段差デッキをたっぷり配置！
    addHillMound(-36, -28, 10.5, 3.6, 0x2ec4b6);
    addHillMound(36, 28, 10.5, 3.6, 0xb565f2);
    addSteppedPlatform(0, -28, 18, 2.4, 8, 0x8d5b4c, 0xffe866);
    addSteppedPlatform(0, 28, 18, 2.4, 8, 0x8d5b4c, 0xffe866);
    addSteppedPlatform(-42, 26, 12, 2.4, 8, 0x3a86ff, 0x9ef0ff);
    addSteppedPlatform(42, -26, 12, 2.4, 8, 0xff6b8b, 0xffe866);
    addSteppedPlatform(-26, -44, 12, 2.0, 7, 0x2ec4b6, 0xffffff);
    addSteppedPlatform(26, 44, 12, 2.0, 7, 0xb565f2, 0xffffff);
    // 可愛い真珠貝！
    addCutePearlShell(-28, 24);
    addCutePearlShell(28, -24);
    // 色鮮やかなサンゴ柱
    addCylinderObstacle(-20, 2.2, -16, 1.8, 2.8, 4.4, 0xff6b8b);
    addCylinderObstacle(20, 2.2, 16, 1.8, 2.8, 4.4, 0xff9f1c);
    const bMat = new THREE.MeshBasicMaterial({ color: 0xb8f3ff, transparent: true, opacity: 0.45 });
    for (let i = 0; i < 64; i++) {
      const bm = new THREE.Mesh(new THREE.SphereGeometry(0.32 + Math.random() * 0.35, 8, 8), bMat);
      bm.position.set((Math.random() - 0.5) * 124, Math.random() * 28, (Math.random() - 0.5) * 124);
      stageGroup.add(bm);
      ambientBubbles.push({ mesh: bm, speed: 1.8 + Math.random() * 2.4 });
    }
    addJumpPad(-46, 36, 0, 22);
    addJumpPad(46, -36, 0, -22);
  }
}

// ===== 🗼 ガチヤグラ（うねうねS字カーブレール！） =====
const towerGroup = new THREE.Group();
scene.add(towerGroup);

const towerState = {
  active: false, progress: 0, x: 0, z: 0, bestTeam0: 0, bestTeam1: 0, riderTeam: -1, idleTimer: 0,
  mover: null, platformMesh: null, beaconMesh: null,
};

function getTowerCurvePos(prog) {
  const x = prog * TOWER_GOAL_X;
  const z = Math.sin(prog * Math.PI * 2.0) * 14.5; // うねうねS字コース！
  return { x, z };
}

function setupTowerForMatch() {
  while (towerGroup.children.length > 0) towerGroup.remove(towerGroup.children[0]);
  towerState.active = config.rule === "tower";
  towerState.progress = 0;
  towerState.x = 0;
  towerState.z = 0;
  towerState.bestTeam0 = 0;
  towerState.bestTeam1 = 0;
  towerState.riderTeam = -1;
  towerState.idleTimer = 0;
  if (!towerState.active) return;

  const s1 = AXOLOTL_SKINS[config.p1Skin];
  const s2 = AXOLOTL_SKINS[config.p2Skin];

  // うねうね光る3Dカーブレール！
  const railPts = [];
  for (let i = 0; i <= 48; i++) {
    const p = -1 + (i / 48) * 2;
    const pt = getTowerCurvePos(p);
    railPts.push(new THREE.Vector3(pt.x, 0.25, pt.z));
  }
  const railCurve = new THREE.CatmullRomCurve3(railPts);
  const rail = new THREE.Mesh(
    new THREE.TubeGeometry(railCurve, 64, 0.34, 8, false),
    new THREE.MeshBasicMaterial({ color: 0xffe866 })
  );
  towerGroup.add(rail);

  [[-1, s1.inkHex], [1, s2.inkHex]].forEach(([gp, col]) => {
    const gpt = getTowerCurvePos(gp);
    const goal = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.38, 10, 24),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.48 })
    );
    goal.rotation.x = Math.PI / 2;
    goal.position.set(gpt.x, 0.35, gpt.z);
    towerGroup.add(goal);
  });

  const mover = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.0, 4.6), new THREE.MeshStandardMaterial({ color: 0x2a3347, roughness: 0.4 }));
  base.position.y = 0.5;
  base.castShadow = true;
  base.receiveShadow = true;
  mover.add(base);

  const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.4, 1.0), new THREE.MeshStandardMaterial({ color: 0xe2e8f5, roughness: 0.35 }));
  pillar.position.y = 2.2;
  mover.add(pillar);

  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.76),
    new THREE.MeshStandardMaterial({ color: 0xffe866, emissive: 0xffe866, emissiveIntensity: 0.65 })
  );
  beacon.position.y = 4.0;
  mover.add(beacon);

  towerGroup.add(mover);
  towerState.mover = mover;
  towerState.platformMesh = base;
  towerState.beaconMesh = beacon;
  stageColliders.push(base, pillar);
}

function updateTower(dt) {
  if (!towerState.active || state !== "playing") return;

  let count0 = 0, count1 = 0;
  const riders = [];
  for (const f of fighters) {
    if (!f.alive) continue;
    if (Math.abs(f.pos.x - towerState.x) < 2.75 && Math.abs(f.pos.z - towerState.z) < 2.75 && f.pos.y >= 0.7) {
      if (f.team === 0) count0++; else count1++;
      riders.push(f);
    }
  }

  let dProg = 0;
  const s1 = AXOLOTL_SKINS[config.p1Skin];
  const s2 = AXOLOTL_SKINS[config.p2Skin];
  const baseSpeed = 0.11; // 毎秒 progress 進行速度

  if (count0 > 0 && count1 > 0) {
    towerState.riderTeam = 2;
    towerState.idleTimer = 0;
    towerState.beaconMesh.material.color.setHex(0xffe866);
    towerState.beaconMesh.material.emissive.setHex(0xffe866);
  } else if (count0 > 0) {
    towerState.riderTeam = 0;
    towerState.idleTimer = 0;
    dProg = (baseSpeed + Math.min(count0 - 1, 2) * 0.025) * dt;
    towerState.beaconMesh.material.color.setHex(s1.inkHex);
    towerState.beaconMesh.material.emissive.setHex(s1.inkHex);
  } else if (count1 > 0) {
    towerState.riderTeam = 1;
    towerState.idleTimer = 0;
    dProg = -(baseSpeed + Math.min(count1 - 1, 2) * 0.025) * dt;
    towerState.beaconMesh.material.color.setHex(s2.inkHex);
    towerState.beaconMesh.material.emissive.setHex(s2.inkHex);
  } else {
    towerState.riderTeam = -1;
    towerState.idleTimer += dt;
    towerState.beaconMesh.material.color.setHex(0xffffff);
    towerState.beaconMesh.material.emissive.setHex(0x555555);
    if (towerState.idleTimer > 2.5 && Math.abs(towerState.progress) > 0.005) {
      dProg = -Math.sign(towerState.progress) * 0.055 * dt;
    }
  }

  const prevX = towerState.x;
  const prevZ = towerState.z;
  towerState.progress = Math.max(-1, Math.min(1, towerState.progress + dProg));
  const nextPt = getTowerCurvePos(towerState.progress);
  towerState.x = nextPt.x;
  towerState.z = nextPt.z;
  const actualDx = towerState.x - prevX;
  const actualDz = towerState.z - prevZ;

  towerState.mover.position.set(towerState.x, 0, towerState.z);
  towerState.beaconMesh.rotation.y += dt * 3.5;

  for (const r of riders) {
    r.pos.x += actualDx;
    r.pos.z += actualDz;
  }

  if (towerState.progress > 0) towerState.bestTeam0 = Math.max(towerState.bestTeam0, towerState.progress * 100);
  else if (towerState.progress < 0) towerState.bestTeam1 = Math.max(towerState.bestTeam1, -towerState.progress * 100);

  if (towerState.bestTeam0 >= 99.5 || towerState.bestTeam1 >= 99.5) {
    state = "finish";
    stateTimer = 1.8;
    showBanner("ガチヤグラ", "KNOCKOUT!!");
    window.soundFX?.win();
  }
}

// ===== Blender .glb / .gltf ローダー =====
function loadBlenderStageFile(file) {
  if (!file) return;
  customStageStatus.textContent = `読み込み中: ${file.name} ...`;
  const url = URL.createObjectURL(file);
  gltfLoader.load(
    url,
    (gltf) => {
      URL.revokeObjectURL(url);
      const root = gltf.scene;
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxXZ = Math.max(size.x, size.z, 0.001);
      const scale = maxXZ > 86 || maxXZ < 24 ? 76 / maxXZ : 1.0;

      root.scale.setScalar(scale);
      root.updateMatrixWorld(true);
      const box2 = new THREE.Box3().setFromObject(root);
      const center2 = new THREE.Vector3();
      box2.getCenter(center2);
      root.position.set(-center2.x, -box2.min.y, -center2.z);

      customGLTFScene = root;
      config.customStageName = file.name.replace(/\.(glb|gltf)$/i, "");
      customStageStatus.textContent = `✅ 読込完了: ${file.name} (スケール ${scale.toFixed(2)}x)`;
      btnClearStage.classList.remove("hidden");
      buildStage();
    },
    undefined,
    (err) => {
      URL.revokeObjectURL(url);
      console.error(err);
      customStageStatus.textContent = `❌ 読込失敗: .glb 形式でエクスポートしてください`;
    }
  );
}

// ===== ファイター =====
const raycaster = new THREE.Raycaster();
const DOWN_VEC = new THREE.Vector3(0, -1, 0);
const UP_VEC = new THREE.Vector3(0, 1, 0);

// ===== 3D 弾丸メッシュ（尖った弾頭＋真鍮ボディ＋チームカラー光跡！） =====
function createBulletMesh(weaponId, teamColorHex) {
  const g = new THREE.Group();
  const isSniper = weaponId === "sniper";
  const isShotgun = weaponId === "shotgun";
  const r = isSniper ? 0.11 : isShotgun ? 0.08 : 0.095;
  const bodyLen = isSniper ? 0.72 : isShotgun ? 0.28 : 0.42;

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf5c84c, metalness: 0.75, roughness: 0.25 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xd97a2b, metalness: 0.8, roughness: 0.2 });
  const glowMat = new THREE.MeshBasicMaterial({ color: teamColorHex, transparent: true, opacity: 0.8 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, bodyLen, 8), brassMat);
  g.add(body);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(r, bodyLen * 0.65, 8), tipMat);
  tip.position.y = bodyLen * 0.5 + bodyLen * 0.325;
  g.add(tip);

  // チームカラーの弾道光トレイル
  const trailLen = isSniper ? 1.8 : 0.75;
  const trail = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.65, 0.01, trailLen, 6), glowMat);
  trail.position.y = -(bodyLen * 0.5 + trailLen * 0.5);
  g.add(trail);

  return g;
}

class Fighter {
  constructor({ id, team, name, shortTag, isPlayer, skin, weaponId, spawnPos }) {
    this.id = id;
    this.team = team;
    this.name = name;
    this.shortTag = shortTag;
    this.isPlayer = isPlayer;
    this.skin = skin;
    this.spawnPos = spawnPos.clone();

    this.meshObj = createAxolotlMesh(skin, false);
    scene.add(this.meshObj.root);

    this.pos = spawnPos.clone();
    this.vel = new THREE.Vector3();
    this.yaw = team === 0 ? -Math.PI / 2 : Math.PI / 2;
    this.pitch = -0.1;
    this.onGround = true;

    const buffs = isPlayer ? getPlayerBuffs() : { atk: 1, hp: 0, spd: 1, ink: 1, sp: 1, rel: 1 };
    this.buffs = buffs;
    this.maxHp = BASE_HP + buffs.hp;
    this.hp = this.maxHp;
    this.ink = 100;
    this.special = 0;
    this.alive = true;
    this.respawnTimer = 0;
    this.invulnTimer = 2.0;
    this.revivePowerTimer = 10.0; // 復活パワー（10秒間強化！）
    this.streak = 0;              // 連続キル（3連続で覚醒モード！）
    this.awakeLevel = 0;
    this.awakeTimer = 0;

    this.weapon = WEAPONS[weaponId] || WEAPONS.ar;
    this.ammo = this.weapon.magSize;
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.bombCooldown = 0;
    this.isSubmerged = false;
    this.chargeRatio = 0;
    this.isCharging = false;
    this.sniperLockTimer = 0; // ライフル使用時の移動不可タイマー
    this.stealthDelay = 0;    // 緑SP：3秒後に半透明
    this.stealthTimer = 0;    // 緑SP：10秒間半透明
    this.poisonModeTimer = 0; // 紫SP：10秒間毒液体発射
    this.poisonedTimer = 0;   // 敵に毒を受けた残り時間
    this.poisonAttacker = null;
    this.sushiModeTimer = 0;  // オレンジSP：10秒間お寿司発射
    this.sushiCooldown = 0;
    this.wasInWater = false;
    this.dualToggle = 1;
    this.jumpPadCd = 0;
    this.timeSinceHit = 0;

    this.kills = 0;
    this.deaths = 0;
    this.painted = 0;

    this.aiGoal = new THREE.Vector3((Math.random() - 0.5) * 64, 0, (Math.random() - 0.5) * 64);
    this.aiGoalTimer = 2 + Math.random() * 2;
    this.aiStrafe = Math.random() < 0.5 ? 1 : -1;

    this.updateWeaponVisibility();
    this.syncMesh();
  }

  updateWeaponVisibility() {
    for (const [wid, m] of Object.entries(this.meshObj.gunModels)) {
      m.visible = wid === this.weapon.id;
    }
    // 武器ごとの腕ポーズ（銃・散乱銃・ライフル＝両手で前で支える / 二丁拳銃＝片手ずつ左右）
    if (this.weapon.id === "smg") {
      this.meshObj.leftArm.position.set(-0.62, 1.1, 0.45);
      this.meshObj.leftArm.rotation.set(Math.PI / 2, 0, 0);
      this.meshObj.rightArm.position.set(0.62, 1.1, 0.45);
      this.meshObj.rightArm.rotation.set(Math.PI / 2, 0, 0);
    } else {
      this.meshObj.leftArm.position.set(-0.34, 1.1, 0.56);
      this.meshObj.leftArm.rotation.set(Math.PI / 2, 0.42, 0);
      this.meshObj.rightArm.position.set(0.34, 1.1, 0.56);
      this.meshObj.rightArm.rotation.set(Math.PI / 2, -0.42, 0);
    }
  }

  respawn() {
    this.pos.copy(this.spawnPos);
    this.pos.x += (Math.random() - 0.5) * 2.5;
    this.pos.z += (Math.random() - 0.5) * 6;
    this.pos.y = 4.0; // 安全高台の上にリスポーン！
    this.vel.set(0, 0, 0);
    this.hp = this.maxHp;
    this.ink = 100;
    this.ammo = this.weapon.magSize;
    this.reloading = false;
    this.isCharging = false;
    this.chargeRatio = 0;
    this.alive = true;
    this.invulnTimer = 2.0;
    this.revivePowerTimer = 10.0;
    this.streak = 0;
    this.awakeLevel = 0;
    this.awakeTimer = 0;
    this.isSubmerged = false;
    this.meshObj.root.visible = true;
  }

  switchWeapon(id) {
    const w = WEAPONS[id];
    if (!w || w.id === this.weapon.id) return;
    this.weapon = w;
    this.ammo = w.magSize;
    this.reloading = false;
    this.isCharging = false;
    this.chargeRatio = 0;
    this.updateWeaponVisibility();
    if (this.isPlayer) {
      window.soundFX?.reloadDone();
      refreshWeaponBarUI();
    }
  }

  startReload() {
    if (this.reloading || this.ammo >= this.weapon.magSize || !this.alive) return;
    this.reloading = true;
    this.reloadTimer = this.weapon.reloadTime;
    this.isCharging = false;
    this.chargeRatio = 0;
    if (this.isPlayer) window.soundFX?.reloadStart();
  }

  takeDamage(amount, attacker, isCrit = false) {
    if (!this.alive || this.invulnTimer > 0) return;
    // 復活パワー中は受けるダメージ軽減
    const dmgScale = this.revivePowerTimer > 0 ? 0.78 : 1.0;
    this.hp = Math.max(0, this.hp - amount * dmgScale);
    this.timeSinceHit = 0;

    if (attacker) {
      paintInkWorld(this.pos.x, this.pos.z, 2.0, attacker.team, attacker.skin.ink, attacker, this.pos.y);
      if (attacker.isPlayer) {
        triggerHitMarker(isCrit);
        window.soundFX?.hitMarker();
      }
    }
    if (this.isPlayer) {
      damageFlash = Math.min(0.8, damageFlash + 0.42);
      window.soundFX?.hit(isCrit);
    }

    if (this.hp <= 0) {
      this.alive = false;
      this.deaths++;
      this.respawnTimer = 3.2;
      this.meshObj.root.visible = false;
      if (attacker) {
        attacker.kills++;
        attacker.streak++;
        // やられずに3人倒すと覚醒モード！（覚醒中は1人倒すごとにLvUP＆残り15秒リセット＆全回復！）
        if (attacker.streak >= 3) {
          attacker.awakeLevel = Math.max(attacker.awakeLevel + 1, this.awakeLevel);
          attacker.awakeTimer = 15.0;
          attacker.hp = attacker.maxHp;
          attacker.ink = 100;
          if (attacker.isPlayer) {
            showTempBanner(`⚡ 覚醒モード Lv.${attacker.awakeLevel}!!`, "全ステータスUP＆全回復 (15秒)");
            window.soundFX?.awaken();
          }
        }
        attacker.special = Math.min(100, attacker.special + 20 * attacker.buffs.sp);
        paintInkWorld(this.pos.x, this.pos.z, 5.5, attacker.team, attacker.skin.ink, attacker, this.pos.y);
        pushKillFeed(attacker, this);
        if (attacker.isPlayer) window.soundFX?.ko();
      }
      spawn3DSplash(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), attacker ? attacker.skin.inkHex : this.skin.inkHex, 18);
      if (this.isPlayer) window.soundFX?.ko();
    }
  }

  // やさしいエイムアシスト（狙いやすさUP！）
  applyAimAssist(aimDir) {
    if (!this.isPlayer) return aimDir;
    const origin = this.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
    let bestDir = aimDir;
    let bestDot = 0.965; // 約15度以内の敵に軽くアシスト
    for (const f of fighters) {
      if (!f.alive || f.team === this.team) continue;
      const toF = f.pos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(origin);
      const d = toF.length();
      if (d > this.weapon.maxDist + 3) continue;
      toF.normalize();
      const dot = toF.dot(aimDir);
      if (dot > bestDot) {
        bestDot = dot;
        bestDir = aimDir.clone().lerp(toF, 0.55).normalize();
      }
    }
    return bestDir;
  }

  shoot(rawAimDir, chargePower = 1.0) {
    if (this.fireCooldown > 0 || !this.alive || this.isSubmerged || this.reloading) return;
    if (this.ammo <= 0) { this.startReload(); return; }
    if (this.ink < this.weapon.inkCost) return;

    const w = this.weapon;
    const awakeBoost = this.awakeTimer > 0 ? (1 + 0.14 * Math.min(this.awakeLevel, 5)) : 1.0;
    const revBoost = this.revivePowerTimer > 0 ? 1.12 : 1.0;
    this.fireCooldown = w.fireRate / awakeBoost;
    this.ammo--;
    this.ink = Math.max(0, this.ink - w.inkCost * this.buffs.ink);

    const aimDir = this.applyAimAssist(rawAimDir);
    const sideOffset = w.id === "smg" ? (this.dualToggle *= -1) * 0.65 : 0.45;
    const rightVec = new THREE.Vector3(-aimDir.z, 0, aimDir.x).normalize();
    const origin = this.pos.clone().add(new THREE.Vector3(0, 1.3, 0)).addScaledVector(rightVec, sideOffset).addScaledVector(aimDir, 0.9);

    // チャージ武器（散乱銃・ライフル）はチャージ率に応じて射程と威力が最大100%へ！
    const powerScale = w.chargeable ? (0.45 + 0.55 * chargePower) : 1.0;
    const shotDist = w.maxDist * powerScale;
    const shotDmg = w.damage * powerScale * this.buffs.atk * awakeBoost * revBoost;
    const pellets = w.chargeable && w.id === "shotgun" ? Math.max(4, Math.round(w.count * powerScale)) : w.count;

    for (let i = 0; i < pellets; i++) {
      const dir = aimDir.clone();
      dir.x += (Math.random() - 0.5) * w.spread * 2;
      dir.y += (Math.random() - 0.5) * w.spread * 1.1;
      dir.z += (Math.random() - 0.5) * w.spread * 2;
      dir.normalize();

      const mesh = createBulletMesh(w.id, this.skin.inkHex);
      mesh.position.copy(origin);
      mesh.quaternion.setFromUnitVectors(UP_VEC, dir);
      scene.add(mesh);

      bullets3D.push({
        owner: this,
        team: this.team,
        pos: origin.clone(),
        vel: dir.multiplyScalar(w.speed),
        traveled: 0,
        maxDist: shotDist,
        damage: shotDmg,
        isCrit: w.id === "sniper" && chargePower >= 0.9,
        inkRadius: w.inkRadius,
        gravity: w.gravity,
        mesh,
      });
    }

    if (w.id === "sniper") {
      this.sniperLockTimer = 0.38; // ライフルは撃った直後も一瞬動けない
      // 超高速ライフルのレーザー弾道フラッシュ！
      const traceLen = shotDist;
      const traceMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, traceLen, 6),
        new THREE.MeshBasicMaterial({ color: this.skin.inkHex, transparent: true, opacity: 0.9 })
      );
      traceMesh.position.copy(origin.clone().addScaledVector(aimDir, traceLen / 2));
      traceMesh.quaternion.setFromUnitVectors(UP_VEC, aimDir);
      scene.add(traceMesh);
      beams3D.push({ mesh: traceMesh, life: 0.14, maxLife: 0.14 });
    }
    paintInkWorld(this.pos.x, this.pos.z, 1.2, this.team, this.skin.ink, this, this.pos.y);
    if (this.isPlayer) window.soundFX?.shoot(w.id);
    if (this.ammo <= 0) this.startReload();
  }

  launchSushi(aimDir) {
    if (this.sushiCooldown > 0) return;
    this.sushiCooldown = 0.7;
    const origin = this.pos.clone().add(new THREE.Vector3(0, 0.3, 0)).addScaledVector(aimDir, 2.5);
    const dir = new THREE.Vector3(aimDir.x, 0, aimDir.z).normalize();
    const mesh = createGiantSushiMesh();
    mesh.position.copy(origin);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    scene.add(mesh);
    sushis3D.push({ owner: this, team: this.team, pos: origin, dir, speed: 24, life: 3.2, mesh });
    window.soundFX?.specialBazooka();
  }

  launchPoisonLiquid(aimDir) {
    const origin = this.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0x9b2cff })
    );
    mesh.position.copy(origin);
    scene.add(mesh);
    const vel = aimDir.clone().multiplyScalar(24);
    vel.y += 5.5;
    bombs3D.push({ owner: this, team: this.team, pos: origin, vel, life: 0.75, mesh, isPoison: true });
    if (this.isPlayer) window.soundFX?.bombLaunch();
  }

  throwBomb(aimDir) {
    if (this.bombCooldown > 0 || !this.alive || this.ink < 45) return;
    this.ink -= 45;
    this.bombCooldown = 2.6;
    const origin = this.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
    const mesh = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.5),
      new THREE.MeshStandardMaterial({ color: this.skin.inkHex, emissive: this.skin.inkHex, emissiveIntensity: 0.35 })
    );
    mesh.position.copy(origin);
    scene.add(mesh);
    const vel = aimDir.clone().multiplyScalar(26);
    vel.y += 9.0;
    bombs3D.push({ owner: this, team: this.team, pos: origin, vel, life: 1.15, mesh });
    if (this.isPlayer) window.soundFX?.bombLaunch();
  }

  fireSpecial(aimDir) {
    if (this.special < 100 || !this.alive) return;
    this.special = 0;
    this.ink = 100;
    this.ammo = this.weapon.magSize;
    this.reloading = false;

    const spId = this.skin.id;
    const flatDir = new THREE.Vector3(aimDir.x, 0, aimDir.z).normalize();

    if (spId === "pink") {
      // 🩷 ピンク：強力扇風機（3秒後に起動して10秒間、敵を吹き飛ばす！）
      const fanPos = this.pos.clone().addScaledVector(flatDir, 2.2);
      const fanObj = createFanMesh(this.skin.inkHex);
      fanObj.root.position.set(fanPos.x, Math.max(0, this.pos.y), fanPos.z);
      fanObj.root.rotation.y = Math.atan2(flatDir.x, flatDir.z);
      scene.add(fanObj.root);
      fans3D.push({
        owner: this, team: this.team, pos: fanPos, dir: flatDir,
        warmup: 3.0, activeTime: 10.0, root: fanObj.root, blades: fanObj.blades,
      });
      if (this.isPlayer) showTempBanner("🩷 強力扇風機 設置！", "3秒後に10秒間フル稼働！");
      window.soundFX?.countdown(false);
    } else if (spId === "lime") {
      // 💚 緑：3秒後に10秒間、味方全員が半透明になる！
      for (const f of fighters) {
        if (f.team === this.team) f.stealthDelay = 3.0;
      }
      if (this.isPlayer) showTempBanner("💚 ステルス準備中...", "3秒後に10秒間 半透明！");
      window.soundFX?.countdown(false);
    } else if (spId === "cyan") {
      // 🩵 空：敵をロックオンして遅い移動ボムが追尾（30秒または命中で爆発）
      let target = null, bestScore = -Infinity;
      for (const f of fighters) {
        if (!f.alive || f.team === this.team) continue;
        const toF = f.pos.clone().sub(this.pos);
        const d = toF.length();
        const dot = toF.normalize().dot(flatDir);
        const score = dot * 30 - d * 0.4;
        if (score > bestScore) { bestScore = score; target = f; }
      }
      const bPos = this.pos.clone().addScaledVector(flatDir, 2.0);
      const mesh = createHomingBombMesh(this.skin.inkHex);
      mesh.position.copy(bPos);
      scene.add(mesh);
      homingBombs3D.push({ owner: this, team: this.team, target, pos: bPos, life: 30.0, mesh });
      if (this.isPlayer) showTempBanner("🩵 ロックオン移動ボム発進！", target ? `${target.name} を追尾中！` : "敵を探索中！");
      window.soundFX?.bombLaunch();
    } else if (spId === "purple") {
      // 💜 紫：10秒間、触れると敵が毒になる紫の液体を発射！
      this.poisonModeTimer = 10.0;
      this.launchPoisonLiquid(aimDir);
      if (this.isPlayer) showTempBanner("💜 毒リキッド起動！", "10秒間 触れたら毒の液体を発射！");
      window.soundFX?.specialBazooka();
    } else {
      // 🧡 オレンジ：10秒間、特大お寿司を作って狙った方向へ突進！
      this.sushiModeTimer = 10.0;
      this.sushiCooldown = 0;
      this.launchSushi(aimDir);
      if (this.isPlayer) showTempBanner("🧡 巨大お寿司モード！", "10秒間 狙った方向に特大寿司が突進！");
    }
  }

  update(dt) {
    if (!this.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this.respawn();
      return;
    }

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.bombCooldown = Math.max(0, this.bombCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.jumpPadCd = Math.max(0, this.jumpPadCd - dt);
    this.sniperLockTimer = Math.max(0, this.sniperLockTimer - dt);
    this.sushiCooldown = Math.max(0, this.sushiCooldown - dt);
    this.revivePowerTimer = Math.max(0, this.revivePowerTimer - dt);
    if (this.awakeTimer > 0) {
      this.awakeTimer = Math.max(0, this.awakeTimer - dt);
      if (this.awakeTimer <= 0) this.awakeLevel = 0;
    }
    this.timeSinceHit += dt;

    // 緑SP：3秒後に10秒間半透明
    if (this.stealthDelay > 0) {
      this.stealthDelay -= dt;
      if (this.stealthDelay <= 0) {
        this.stealthTimer = 10.0;
        if (this.isPlayer) {
          showTempBanner("💚 ステルス発動！", "10秒間 半透明！");
          window.soundFX?.chargeReady();
        }
      }
    }
    if (this.stealthTimer > 0) this.stealthTimer = Math.max(0, this.stealthTimer - dt);

    // 紫SP・オレンジSP残り時間
    if (this.poisonModeTimer > 0) this.poisonModeTimer = Math.max(0, this.poisonModeTimer - dt);
    if (this.sushiModeTimer > 0) this.sushiModeTimer = Math.max(0, this.sushiModeTimer - dt);

    // 毒状態（継続ダメージ＋紫の泡）
    if (this.poisonedTimer > 0) {
      this.poisonedTimer -= dt;
      this.takeDamage(12 * dt, this.poisonAttacker, false);
      if (Math.random() < 0.25) {
        spawn3DSplash(this.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x9b2cff, 1);
      }
    }

    const inkHere = getInkAtWorld(this.pos.x, this.pos.z);
    const onOwnInk = inkHere === this.team + 1;
    const onEnemyInk = inkHere !== 0 && !onOwnInk;

    let moveX = 0, moveZ = 0, wantJump = false, wantFireHeld = false, wantSwim = false, wantBomb = false, wantSpecial = false;
    let aimDir = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));

    if (this.isPlayer) {
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      if (keys.has("KeyW")) { moveX += forward.x; moveZ += forward.z; }
      if (keys.has("KeyS")) { moveX -= forward.x; moveZ -= forward.z; }
      if (keys.has("KeyD")) { moveX += right.x; moveZ += right.z; }
      if (keys.has("KeyA")) { moveX -= right.x; moveZ -= right.z; }
      // 矢印キーでも視点操作できる（nurichaスタイル！）
      if (keys.has("ArrowLeft")) this.yaw += 2.2 * dt;
      if (keys.has("ArrowRight")) this.yaw -= 2.2 * dt;
      if (keys.has("ArrowUp")) this.pitch = Math.min(0.45, this.pitch + 1.5 * dt);
      if (keys.has("ArrowDown")) this.pitch = Math.max(-0.55, this.pitch - 1.5 * dt);

      wantJump = keys.has("Space");
      wantSwim = keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("KeyE") || keys.has("KeyC");
      // 右クリック＝こうげき／チャージ、左クリック＝サブ武器（ボム）
      wantFireHeld = rightMouseDown;
      wantBomb = mouseDown;
      if (keys.has("KeyR")) this.startReload();
      wantSpecial = keys.has("KeyQ");

      camera.getWorldDirection(aimDir);
      aimDir.normalize();
    } else {
      const ai = computeAI3D(this, dt);
      moveX = ai.moveX;
      moveZ = ai.moveZ;
      this.yaw = ai.yaw;
      wantJump = ai.jump;
      wantFireHeld = ai.shoot;
      wantSwim = ai.swim;
      wantBomb = ai.bomb;
      wantSpecial = ai.special;
      aimDir = ai.aimDir;
    }

    const wasSubmerged = this.isSubmerged;
    this.isSubmerged = wantSwim && onOwnInk && !wantFireHeld;
    if (this.isSubmerged && !wasSubmerged && this.isPlayer) {
      window.soundFX?.swimDip();
    }
    const inkRegen = this.isSubmerged ? 46 : onOwnInk ? 12 : 6.5;
    this.ink = Math.min(100, this.ink + inkRegen * dt);
    if (this.isSubmerged && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 28 * dt);
    else if (this.timeSinceHit > 3.5 && this.hp < this.maxHp && !onEnemyInk) this.hp = Math.min(this.maxHp, this.hp + 8 * dt);

    if (this.reloading) {
      this.reloadTimer -= dt * (this.isSubmerged ? 1.7 : onOwnInk ? 1.3 : 1.0);
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.ammo = this.weapon.magSize;
        if (this.isPlayer) window.soundFX?.reloadDone();
      }
    }

    if (wantSpecial) this.fireSpecial(aimDir);
    if (wantBomb) this.throwBomb(aimDir);

    // オレンジSP（お寿司モード中）は右クリック/左クリックで特大お寿司を発射！
    if (this.sushiModeTimer > 0 && wantFireHeld) {
      this.launchSushi(aimDir);
    } else if (this.poisonModeTimer > 0 && wantFireHeld && this.fireCooldown <= 0) {
      // 紫SP（毒リキッド中）は毒の液体を連続発射！
      this.fireCooldown = 0.42;
      this.launchPoisonLiquid(aimDir);
    } else if (this.weapon.chargeable) {
      // 射撃＆チャージ処理（散乱銃・ライフルは右クリックでチャージ→離して発射！）
      if (wantFireHeld && !this.isSubmerged && !this.reloading && this.ammo > 0) {
        const prevFull = this.chargeRatio >= 1;
        this.isCharging = true;
        this.chargeRatio = Math.min(1, this.chargeRatio + dt / this.weapon.chargeTime);
        if (this.isPlayer && !prevFull && Math.random() < 0.25) window.soundFX?.chargeTick(this.chargeRatio);
        if (!prevFull && this.chargeRatio >= 1 && this.isPlayer) window.soundFX?.chargeReady();
        if (!this.isPlayer && this.chargeRatio >= 1) {
          this.shoot(aimDir, 1.0);
          this.isCharging = false;
          this.chargeRatio = 0;
        }
      } else if (this.isCharging) {
        this.shoot(aimDir, this.chargeRatio);
        this.isCharging = false;
        this.chargeRatio = 0;
      }
    } else {
      this.isCharging = false;
      this.chargeRatio = 0;
      if (wantFireHeld) this.shoot(aimDir, 1.0);
    }

    // ライフルは使うと（チャージ中・射撃直後）動けなくなる！
    const sniperImmobilized = this.weapon.id === "sniper" && (this.isCharging || this.sniperLockTimer > 0);
    const waterInfo = getWaterInfoAt(this.pos.x, this.pos.z);
    const inPoolWater = waterInfo.inWater && this.pos.y < waterInfo.surfaceY;
    if (inPoolWater && !this.wasInWater) {
      spawn3DSplash(new THREE.Vector3(this.pos.x, waterInfo.surfaceY + 0.1, this.pos.z), 0x8ef0ff, 10);
      if (this.isPlayer) window.soundFX?.swimDip();
    }
    this.wasInWater = inPoolWater;

    let speed = 13.5 * this.buffs.spd * (this.awakeTimer > 0 ? 1.18 : 1.0) * (this.revivePowerTimer > 0 ? 1.14 : 1.0);
    if (this.isSubmerged) speed = 20.5;
    else if (inPoolWater) speed = wantSwim ? 16.5 : 10.2;
    else if (onOwnInk) speed = 15.2;
    else if (onEnemyInk) speed = 8.2;
    if (this.isCharging) speed *= 0.78;
    if (sniperImmobilized) speed = 0;

    const len = Math.hypot(moveX, moveZ);
    if (len > 0.01 && !sniperImmobilized) {
      this.vel.x = (moveX / len) * speed;
      this.vel.z = (moveZ / len) * speed;
    } else {
      this.vel.x *= Math.pow(0.0005, dt);
      this.vel.z *= Math.pow(0.0005, dt);
    }

    // 流れるプール＆アマゾン川の水流（水の中に入っているときに押し流される！）
    if (inPoolWater) {
      if (config.stageId === "lazy_pool") {
        const r = Math.hypot(this.pos.x, this.pos.z);
        this.vel.x += (-this.pos.z / Math.max(r, 1)) * 4.5;
        this.vel.z += (this.pos.x / Math.max(r, 1)) * 4.5;
      } else if (config.stageId === "amazon_river") {
        this.vel.z += 3.4;
      }
    }

    const meta = STAGE_META[config.stageId] || STAGE_META.lazy_pool;
    if (wantJump && !sniperImmobilized) {
      if (inPoolWater) {
        // 水中では緩やかに浮上（飛びすぎ防止！）
        this.vel.y = Math.min(this.vel.y + 26 * dt, 6.8);
        this.onGround = false;
      } else if (this.onGround) {
        this.vel.y = config.stageId === "underwater" ? 10.5 : 10.2;
        this.onGround = false;
        if (this.isPlayer) window.soundFX?.jump();
      }
    }

    this.vel.y -= (inPoolWater ? 11.0 : meta.gravity) * dt;
    this.vel.y = Math.max(-24, Math.min(14, this.vel.y));

    const prevX = this.pos.x;
    const prevZ = this.pos.z;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.pos.y += this.vel.y * dt;

    this.pos.x = Math.max(-HALF_ARENA + 1.2, Math.min(HALF_ARENA - 1.2, this.pos.x));
    this.pos.z = Math.max(-HALF_ARENA + 1.2, Math.min(HALF_ARENA - 1.2, this.pos.z));
    this.pos.y = Math.min(11.0, this.pos.y);

    for (const sb of stageBoxes) {
      if (this.pos.y + 0.7 < sb.topY) {
        const b = sb.box;
        if (this.pos.x > b.min.x - 0.8 && this.pos.x < b.max.x + 0.8 && this.pos.z > b.min.z - 0.8 && this.pos.z < b.max.z + 0.8) {
          this.pos.x = prevX;
          this.pos.z = prevZ;
        }
      }
    }

    // 盛り上がり丘・階段段差・水底を判定（現在の足元から最大+1.1mの段差のみ登れる＝柱へのワープ防止！）
    raycaster.set(new THREE.Vector3(this.pos.x, this.pos.y + 1.15, this.pos.z), DOWN_VEC);
    raycaster.far = 3.2;
    const hits = raycaster.intersectObjects(stageColliders, false);
    const waterBaseY = waterInfo.inWater ? waterInfo.bottomY : 0;
    const validHit = hits.find((h) => h.object !== floorMesh && h.point.y <= this.pos.y + 1.1);
    if (validHit && this.vel.y <= 0) {
      const groundY = validHit.point.y;
      if (this.pos.y <= groundY + 0.35) {
        this.pos.y = groundY;
        this.vel.y = 0;
        this.onGround = true;
      }
    } else if (this.pos.y <= waterBaseY) {
      this.pos.y = waterBaseY;
      this.vel.y = 0;
      this.onGround = true;
    }

    if (this.jumpPadCd <= 0) {
      for (const jp of jumpPads) {
        const yOk = jp.yMin ? (this.pos.y >= jp.yMin && this.pos.y <= jp.yMin + 1.5) : (this.pos.y < 0.8);
        if (Math.hypot(this.pos.x - jp.x, this.pos.z - jp.z) < 2.2 && yOk) {
          this.vel.y = 12.8;
          const jdx = jp.tx - this.pos.x;
          const jdz = jp.tz - this.pos.z;
          const jlen = Math.max(1, Math.hypot(jdx, jdz));
          const jSpd = Math.min(18, jlen * 0.72);
          this.vel.x = (jdx / jlen) * jSpd;
          this.vel.z = (jdz / jlen) * jSpd;
          this.onGround = false;
          this.jumpPadCd = 1.8;
          if (this.isPlayer) window.soundFX?.jumpPad();
        }
      }
    }

    this.syncMesh();
  }

  syncMesh() {
    this.meshObj.root.position.copy(this.pos);
    this.meshObj.root.rotation.y = this.isPlayer ? this.yaw + Math.PI : this.yaw;
    this.meshObj.bodyGroup.visible = !this.isSubmerged;
    this.meshObj.swimBlob.visible = this.isSubmerged;

    // 緑SP：半透明ステルス反映
    const targetOp = this.stealthTimer > 0 ? 0.22 : 1.0;
    for (const mat of this.meshObj.stealthMats) {
      if (mat.opacity !== targetOp) mat.opacity = targetOp;
    }

    // 二足歩行のトコトコ足振りアニメーション！
    const spd = Math.hypot(this.vel.x, this.vel.z);
    const walkSwing = spd > 0.6 ? Math.sin(elapsed * 13) * 0.55 : 0;
    this.meshObj.leftLeg.rotation.x = walkSwing;
    this.meshObj.rightLeg.rotation.x = -walkSwing;
    const bob = Math.sin(elapsed * (6 + spd * 0.4)) * (spd > 0.5 ? 0.08 : 0.025);
    this.meshObj.bodyGroup.position.y = Math.abs(bob);
    this.meshObj.tail.rotation.y = Math.sin(elapsed * 9) * 0.38;
    this.meshObj.marker.position.y = 3.1 + Math.sin(elapsed * 5) * 0.14;

    const inkScale = Math.max(0.05, this.ink / 100);
    this.meshObj.tankInk.scale.y = inkScale;
    this.meshObj.tankInk.position.y = 0.78 + inkScale * 0.35;
  }
}

// ===== 3D AI =====
function computeAI3D(me, dt) {
  me.aiGoalTimer -= dt;
  if (me.aiGoalTimer <= 0 || me.pos.distanceTo(me.aiGoal) < 4.5) {
    me.aiGoal.set((Math.random() - 0.5) * 68, 0, (Math.random() - 0.5) * 68);
    me.aiGoalTimer = 2.2 + Math.random() * 2.5;
    me.aiStrafe *= -1;
  }

  let nearest = null;
  let bestD = Infinity;
  for (const f of fighters) {
    if (!f.alive || f.team === me.team) continue;
    // 緑SPの半透明ステルス中は近くでないとAIに見つかりにくい！
    const d = me.pos.distanceTo(f.pos);
    if (f.stealthTimer > 0 && d > 10) continue;
    if (d < bestD) { bestD = d; nearest = f; }
  }

  const onOwnInk = getInkAtWorld(me.pos.x, me.pos.z) === me.team + 1;
  const shootProb = config.difficulty === "hard" ? 0.92 : config.difficulty === "easy" ? 0.45 : 0.72;
  const engageRange = Math.max(18, me.weapon.maxDist + 3);

  if (towerState.active) {
    const towerPos = new THREE.Vector3(towerState.x, 1.0, towerState.z);
    const dTower = Math.hypot(me.pos.x - towerState.x, me.pos.z - towerState.z);
    if (towerState.riderTeam !== me.team && dTower < 65) {
      const toT = towerPos.clone().sub(me.pos);
      const dirT = new THREE.Vector3(toT.x, 0, toT.z).normalize();
      const jump = me.onGround && dTower < 3.6 && dTower > 1.7 && me.pos.y < 0.6;
      const aimTarget = nearest && bestD < engageRange ? nearest.pos : towerPos;
      const aimD = aimTarget.clone().sub(me.pos).normalize();
      return {
        moveX: dirT.x, moveZ: dirT.z, yaw: Math.atan2(aimD.x, aimD.z), jump,
        shoot: nearest && bestD < engageRange && Math.random() < shootProb,
        swim: false, bomb: false, special: me.special >= 100 && bestD < 34, aimDir: aimD,
      };
    }
  }

  if (onOwnInk && (me.ink < 22 || me.hp < 35)) {
    const toSpawn = me.spawnPos.clone().sub(me.pos).normalize();
    return { moveX: toSpawn.x, moveZ: toSpawn.z, yaw: Math.atan2(toSpawn.x, toSpawn.z), jump: false, shoot: false, swim: true, bomb: false, special: false, aimDir: toSpawn };
  }

  if (nearest && bestD < engageRange + 6) {
    const dir = nearest.pos.clone().sub(me.pos).normalize();
    const yaw = Math.atan2(dir.x, dir.z);
    const strafe = new THREE.Vector3(-dir.z * me.aiStrafe, 0, dir.x * me.aiStrafe);
    let move = strafe.clone();
    const ideal = me.weapon.maxDist * 0.72;
    if (bestD > ideal + 3) move.add(dir);
    else if (bestD < ideal - 3) move.sub(dir);
    return {
      moveX: move.x, moveZ: move.z, yaw, jump: false,
      shoot: bestD <= me.weapon.maxDist + 2 && Math.random() < shootProb, swim: false,
      bomb: me.ink > 55 && me.bombCooldown <= 0 && bestD < 22 && Math.random() < 0.015,
      special: me.special >= 100 && bestD < 36,
      aimDir: new THREE.Vector3(dir.x, (nearest.pos.y - me.pos.y) / Math.max(bestD, 1), dir.z).normalize(),
    };
  }

  const toGoal = me.aiGoal.clone().sub(me.pos).normalize();
  return {
    moveX: toGoal.x, moveZ: toGoal.z, yaw: Math.atan2(toGoal.x, toGoal.z), jump: false,
    shoot: me.ink > 35 && Math.random() < 0.42,
    swim: onOwnInk && me.ink > 65 && Math.random() < 0.25,
    bomb: false, special: false,
    aimDir: new THREE.Vector3(toGoal.x, -0.15, toGoal.z).normalize(),
  };
}

// ===== 弾・ボム・ビーム・スプラッシュ =====
let fighters = [];
let bullets3D = [];
let bombs3D = [];
let beams3D = [];
let splashes3D = [];
let killFeedItems = [];

function spawn3DSplash(pos, colorHex, count = 10) {
  if (splashes3D.length > 120) return;
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.16 + Math.random() * 0.16, 6, 6), new THREE.MeshBasicMaterial({ color: colorHex }));
    m.position.copy(pos);
    scene.add(m);
    splashes3D.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 12, 3 + Math.random() * 8, (Math.random() - 0.5) * 12),
      life: 0.4 + Math.random() * 0.3,
    });
  }
}

function pushKillFeed(attacker, victim) {
  killFeedItems.unshift({
    text: `${attacker.name} [${attacker.weapon.name}] ▶ ${victim.name}`,
    color: attacker.skin.ink,
    life: 4.0,
  });
  if (killFeedItems.length > 4) killFeedItems.pop();
  killFeed.innerHTML = killFeedItems.map((k) => `<div class="kill-item" style="border-left-color:${k.color}">${k.text}</div>`).join("");
}

let hitMarkerTimer = 0;
function triggerHitMarker(isCrit) {
  hitMarkerTimer = 0.14;
  hitMarker.classList.remove("hidden");
  hitMarker.classList.toggle("crit", isCrit);
}

// ===== 試合管理 =====
let state = "title";
let elapsed = 0;
let matchTimer = 90;
let stateTimer = 0;
let urgentTriggered = false;
let damageFlash = 0;

function safePointerLock() {
  try {
    const res = renderer.domElement.requestPointerLock?.();
    if (res && typeof res.catch === "function") res.catch(() => {});
  } catch {}
}

function clearDynamicEntities() {
  for (const f of fighters) scene.remove(f.meshObj.root);
  for (const b of bullets3D) scene.remove(b.mesh);
  for (const bm of bombs3D) scene.remove(bm.mesh);
  for (const l of beams3D) scene.remove(l.mesh);
  for (const s of splashes3D) scene.remove(s.mesh);
  for (const fn of fans3D) scene.remove(fn.root);
  for (const hb of homingBombs3D) scene.remove(hb.mesh);
  for (const pp of poisonPools3D) scene.remove(pp.mesh);
  for (const su of sushis3D) scene.remove(su.mesh);
  fighters = []; bullets3D = []; bombs3D = []; beams3D = []; splashes3D = [];
  fans3D = []; homingBombs3D = []; poisonPools3D = []; sushis3D = [];
  killFeedItems = [];
  killFeed.innerHTML = "";
}

function showTempBanner(sub, main) {
  showBanner(sub, main);
  setTimeout(() => { if (state === "playing") hideBanner(); }, 1350);
}

function startMatch() {
  clearDynamicEntities();
  resetInkFloor();
  buildStage();
  setupTowerForMatch();

  const s1 = AXOLOTL_SKINS[config.p1Skin];
  const s2 = AXOLOTL_SKINS[config.p2Skin];
  const sp1 = new THREE.Vector3(-62, 4.0, 0);
  const sp2 = new THREE.Vector3(62, 4.0, 0);
  const ruleLabel = config.rule === "tower" ? "🗼 ガチヤグラ" : "🎨 床塗り";

  if (config.size === "4v4") {
    matchTimer = 120;
    hudModeTag.textContent = `${ruleLabel} 4v4`;
    fighters.push(
      new Fighter({ id: 0, team: 0, name: "YOU", shortTag: "YOU", isPlayer: true, skin: s1, weaponId: config.p1Weapon, spawnPos: sp1 }),
      new Fighter({ id: 1, team: 0, name: "ALLY-1", shortTag: "A1", isPlayer: false, skin: s1, weaponId: "shotgun", spawnPos: sp1.clone().add(new THREE.Vector3(0, 0, -5)) }),
      new Fighter({ id: 2, team: 0, name: "ALLY-2", shortTag: "A2", isPlayer: false, skin: s1, weaponId: "smg", spawnPos: sp1.clone().add(new THREE.Vector3(0, 0, 5)) }),
      new Fighter({ id: 3, team: 0, name: "ALLY-3", shortTag: "A3", isPlayer: false, skin: s1, weaponId: "sniper", spawnPos: sp1.clone().add(new THREE.Vector3(-1.5, 0, -2.5)) }),
      new Fighter({ id: 4, team: 1, name: "ENEMY-1", shortTag: "E1", isPlayer: false, skin: s2, weaponId: "ar", spawnPos: sp2 }),
      new Fighter({ id: 5, team: 1, name: "ENEMY-2", shortTag: "E2", isPlayer: false, skin: s2, weaponId: "sniper", spawnPos: sp2.clone().add(new THREE.Vector3(0, 0, -5)) }),
      new Fighter({ id: 6, team: 1, name: "ENEMY-3", shortTag: "E3", isPlayer: false, skin: s2, weaponId: "shotgun", spawnPos: sp2.clone().add(new THREE.Vector3(0, 0, 5)) }),
      new Fighter({ id: 7, team: 1, name: "ENEMY-4", shortTag: "E4", isPlayer: false, skin: s2, weaponId: "smg", spawnPos: sp2.clone().add(new THREE.Vector3(1.5, 0, 2.5)) })
    );
  } else if (config.size === "3v3") {
    matchTimer = 90;
    hudModeTag.textContent = `${ruleLabel} 3v3`;
    fighters.push(
      new Fighter({ id: 0, team: 0, name: "YOU", shortTag: "YOU", isPlayer: true, skin: s1, weaponId: config.p1Weapon, spawnPos: sp1 }),
      new Fighter({ id: 1, team: 0, name: "ALLY-1", shortTag: "A1", isPlayer: false, skin: s1, weaponId: "shotgun", spawnPos: sp1.clone().add(new THREE.Vector3(0, 0, -5)) }),
      new Fighter({ id: 2, team: 0, name: "ALLY-2", shortTag: "A2", isPlayer: false, skin: s1, weaponId: "smg", spawnPos: sp1.clone().add(new THREE.Vector3(0, 0, 5)) }),
      new Fighter({ id: 3, team: 1, name: "ENEMY-1", shortTag: "E1", isPlayer: false, skin: s2, weaponId: "ar", spawnPos: sp2 }),
      new Fighter({ id: 4, team: 1, name: "ENEMY-2", shortTag: "E2", isPlayer: false, skin: s2, weaponId: "sniper", spawnPos: sp2.clone().add(new THREE.Vector3(0, 0, -5)) }),
      new Fighter({ id: 5, team: 1, name: "ENEMY-3", shortTag: "E3", isPlayer: false, skin: s2, weaponId: "shotgun", spawnPos: sp2.clone().add(new THREE.Vector3(0, 0, 5)) })
    );
  } else {
    matchTimer = 60;
    hudModeTag.textContent = `${ruleLabel} 1v1`;
    fighters.push(
      new Fighter({ id: 0, team: 0, name: "YOU", shortTag: "YOU", isPlayer: true, skin: s1, weaponId: config.p1Weapon, spawnPos: sp1 }),
      new Fighter({ id: 1, team: 1, name: "RIVAL", shortTag: "CPU", isPlayer: false, skin: s2, weaponId: "ar", spawnPos: sp2 })
    );
  }
  window.soundFX?.startBgm();

  paintInkWorld(sp1.x, sp1.z, 7.5, 0, s1.ink);
  paintInkWorld(sp2.x, sp2.z, 7.5, 1, s2.ink);

  turfP1Bar.style.background = s1.ink;
  turfP2Bar.style.background = s2.ink;
  urgentTriggered = false;
  hudTimer.classList.remove("urgent");

  titleOverlay.classList.add("hidden");
  resultOverlay.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  hud.classList.remove("hidden");
  killFeed.classList.remove("hidden");
  weaponBar.classList.remove("hidden");
  crosshair.classList.remove("hidden");
  lockHint.classList.remove("hidden");
  refreshWeaponBarUI();

  state = "intro";
  stateTimer = 1.4;
  showBanner(`${hudStageName.textContent} — ${ruleLabel}`, "READY...");
  window.soundFX?.countdown(false);
  safePointerLock();
}

function showBanner(sub, main) {
  bannerSub.textContent = sub;
  bannerMain.textContent = main;
  roundBanner.classList.remove("hidden");
}

function hideBanner() { roundBanner.classList.add("hidden"); }

function refreshWeaponBarUI() {
  const p1 = fighters[0];
  if (!p1) return;
  document.querySelectorAll("#weaponBar .wslot").forEach((el) => {
    el.classList.toggle("active", el.dataset.w === p1.weapon.id);
  });
}

function showResult() {
  state = "result";
  hideBanner();
  document.exitPointerLock?.();
  crosshair.classList.add("hidden");
  lockHint.classList.add("hidden");
  window.soundFX?.stopBgm();
  window.soundFX?.win();

  const s1 = AXOLOTL_SKINS[config.p1Skin];
  const s2 = AXOLOTL_SKINS[config.p2Skin];
  let v1, v2, label1, label2, win0;

  if (config.rule === "tower") {
    const c1 = Math.max(0, Math.round(100 - towerState.bestTeam0));
    const c2 = Math.max(0, Math.round(100 - towerState.bestTeam1));
    v1 = Math.max(1, towerState.bestTeam0);
    v2 = Math.max(1, towerState.bestTeam1);
    label1 = `残り ${c1}`;
    label2 = `残り ${c2}`;
    win0 = c1 <= c2;
  } else {
    v1 = (turfCounts[0] / totalGridCells) * 100;
    v2 = (turfCounts[1] / totalGridCells) * 100;
    label1 = `${v1.toFixed(1)}%`;
    label2 = `${v2.toFixed(1)}%`;
    win0 = v1 >= v2;
  }

  // ポイント獲得＆MVP表彰（nurichaスタイル！）
  const p1 = fighters[0];
  const earned = Math.round((p1 ? p1.painted * 0.4 + p1.kills * 25 : 0) + (win0 ? 120 : 40));
  saveData.points += earned;
  persistSave();
  const titlePtEl = document.getElementById("titlePoints");
  if (titlePtEl) titlePtEl.textContent = saveData.points;

  const topPainter = [...fighters].sort((a, b) => b.painted - a.painted)[0];
  const topKiller = [...fighters].sort((a, b) => b.kills - a.kills)[0];
  const mvpEl = document.getElementById("resultMvp");
  if (mvpEl) {
    mvpEl.innerHTML = `
      <div>🎨 いちばんぬった人：<b>${topPainter?.name || "-"}</b> (${topPainter?.painted || 0}p)</div>
      <div>💥 いちばんたおした人：<b>${topKiller?.name || "-"}</b> (${topKiller?.kills || 0}キル)</div>
      <div>🪙 獲得ポイント：<b>+${earned} pt</b>（合計 ${saveData.points} pt）</div>
    `;
  }

  const tot = Math.max(0.1, v1 + v2);
  document.getElementById("resultWinner").textContent = win0 ? "YOUR TEAM WIN!!" : "ENEMY TEAM WIN...";
  document.getElementById("resultTrophy").textContent = win0 ? "🏆" : "🎨";
  document.getElementById("judgeBar1").style.background = s1.ink;
  document.getElementById("judgeBar2").style.background = s2.ink;
  document.getElementById("judgeBar1").style.width = `${((v1 / tot) * 100).toFixed(1)}%`;
  document.getElementById("judgeBar2").style.width = `${((v2 / tot) * 100).toFixed(1)}%`;
  document.getElementById("judgePct1").textContent = label1;
  document.getElementById("judgePct1").style.color = s1.inkLight;
  document.getElementById("judgePct2").textContent = label2;
  document.getElementById("judgePct2").style.color = s2.inkLight;

  document.getElementById("resultStats").innerHTML = fighters
    .map(
      (f) => `<div style="display:flex;justify-content:space-between;color:${f.team === 0 ? s1.inkLight : s2.inkLight}">
        <span><b>${f.name}</b> (${f.weapon.name})</span>
        <span>${f.kills}キル / ${f.deaths}デス / 塗り${f.painted}p</span>
      </div>`
    )
    .join("");
  resultOverlay.classList.remove("hidden");
}

function updateHud() {
  if (!fighters.length) return;
  const p1 = fighters[0];
  rosterT1.innerHTML = fighters.filter((f) => f.team === 0)
    .map((f) => `<div class="roster-chip ${f.alive ? "" : "dead"}" style="background:${f.skin.ink}">${f.shortTag}</div>`).join("");
  rosterT2.innerHTML = fighters.filter((f) => f.team === 1)
    .map((f) => `<div class="roster-chip ${f.alive ? "" : "dead"}" style="background:${f.skin.ink}">${f.shortTag}</div>`).join("");

  hudP1Name.textContent = `${p1.name} (${p1.weapon.name})`;
  if (p1.awakeTimer > 0) {
    hudAwakeBadge.textContent = `⚡ 覚醒Lv.${p1.awakeLevel} (${Math.ceil(p1.awakeTimer)}s)`;
    hudAwakeBadge.classList.remove("hidden");
  } else {
    hudAwakeBadge.classList.add("hidden");
  }
  hudP1Ammo.textContent = p1.reloading ? "RELOAD" : `${p1.ammo} / ${p1.weapon.magSize}`;
  hudP1Hp.style.width = `${(p1.hp / p1.maxHp) * 100}%`;
  hudP1HpText.textContent = p1.alive ? `${Math.ceil(p1.hp)}` : `復帰 ${p1.respawnTimer.toFixed(1)}s`;
  hudP1Ink.style.width = `${p1.ink}%`;
  hudP1InkText.textContent = `${Math.floor(p1.ink)}%`;
  hudP1Sp.style.width = `${p1.special}%`;
  hudP1Sp.classList.toggle("ready", p1.special >= 100);
  hudP1SpText.textContent = p1.special >= 100 ? `${p1.skin.spName} [Q]` : `${Math.floor(p1.special)}%`;

  // チャージゲージ表示
  if (p1.weapon.chargeable && p1.isCharging) {
    chargeWrap.classList.remove("hidden");
    chargeFill.style.width = `${Math.round(p1.chargeRatio * 100)}%`;
  } else {
    chargeWrap.classList.add("hidden");
  }

  const sec = Math.max(0, Math.ceil(matchTimer));
  hudTimer.textContent = `${Math.floor(sec / 60)}:${sec % 60 < 10 ? "0" : ""}${sec % 60}`;

  if (config.rule === "tower") {
    const posPct = ((towerState.x + TOWER_GOAL_X) / (TOWER_GOAL_X * 2)) * 100;
    turfP1Bar.style.width = `${posPct}%`;
    turfP2Bar.style.width = `${100 - posPct}%`;
    turfP1Text.textContent = `残り ${Math.max(0, Math.round(100 - towerState.bestTeam0))}`;
    turfP2Text.textContent = `残り ${Math.max(0, Math.round(100 - towerState.bestTeam1))}`;
  } else {
    const tot = Math.max(1, turfCounts[0] + turfCounts[1]);
    const r1 = (turfCounts[0] / tot) * 100;
    turfP1Bar.style.width = `${r1}%`;
    turfP2Bar.style.width = `${100 - r1}%`;
    turfP1Text.textContent = `${((turfCounts[0] / totalGridCells) * 100).toFixed(1)}%`;
    turfP2Text.textContent = `${((turfCounts[1] / totalGridCells) * 100).toFixed(1)}%`;
  }
}

// ===== TPSカメラ =====
function updateCamera() {
  if (state === "title") {
    const a = elapsed * 0.2;
    camera.position.set(Math.cos(a) * 82, 34, Math.sin(a) * 82);
    camera.lookAt(0, 2, 0);
    return;
  }
  const p1 = fighters[0];
  if (!p1) return;

  const camDist = p1.isCharging ? 5.2 : 7.2;
  const camHeight = p1.isCharging ? 3.1 : 3.9;
  const offset = new THREE.Vector3(
    Math.sin(p1.yaw) * camDist,
    camHeight - Math.sin(p1.pitch) * 4.0,
    Math.cos(p1.yaw) * camDist
  );
  const desiredPos = p1.pos.clone().add(offset);
  desiredPos.x = Math.max(-HALF_ARENA + 1.2, Math.min(HALF_ARENA - 1.2, desiredPos.x));
  desiredPos.z = Math.max(-HALF_ARENA + 1.2, Math.min(HALF_ARENA - 1.2, desiredPos.z));
  desiredPos.y = Math.max(1.5, desiredPos.y);
  camera.position.lerp(desiredPos, 0.28);

  const lookTarget = p1.pos.clone().add(
    new THREE.Vector3(-Math.sin(p1.yaw) * 16, 1.9 + Math.sin(p1.pitch) * 11, -Math.cos(p1.yaw) * 16)
  );
  camera.lookAt(lookTarget);
  crosshair.classList.toggle("ads", p1.isCharging);

  // 倒せる位置（射程内＆照準一致）になったら中央のアイコンを変化！
  let inRange = false;
  let canKill = false;
  if (state === "playing" && p1.alive) {
    const aimDir = new THREE.Vector3();
    camera.getWorldDirection(aimDir);
    aimDir.normalize();
    const origin = p1.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
    const powerScale = p1.weapon.chargeable ? (0.45 + 0.55 * (p1.isCharging ? p1.chargeRatio : 1.0)) : 1.0;
    const maxR = p1.weapon.maxDist * powerScale;
    const estDmg = p1.weapon.damage * powerScale * (p1.weapon.id === "shotgun" ? p1.weapon.count * 0.65 : 1) * p1.buffs.atk;

    for (const f of fighters) {
      if (!f.alive || f.team === p1.team) continue;
      const toF = f.pos.clone().add(new THREE.Vector3(0, 1.25, 0)).sub(origin);
      const d = toF.length();
      if (d <= maxR + 1.5) {
        const dot = toF.normalize().dot(aimDir);
        if (dot > 0.978) {
          inRange = true;
          if (estDmg >= f.hp || (p1.weapon.id === "sniper" && p1.chargeRatio >= 0.85)) {
            canKill = true;
            break;
          }
        }
      }
    }
  }
  crosshair.classList.toggle("in-range", inRange && !canKill);
  crosshair.classList.toggle("can-kill", canKill);
}

// ===== 入力管理 =====
const keys = new Set();
let mouseDown = false;
let rightMouseDown = false;

window.addEventListener("keydown", (e) => {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  if (e.code === "Escape" && (state === "playing" || state === "paused")) { togglePause(); return; }
  if (e.code === "KeyM") {
    const muted = window.soundFX?.toggleMute();
    document.getElementById("btnMute").textContent = muted ? "🔇" : "🔊";
    if (!muted && state === "playing") window.soundFX?.startBgm();
  }
  if (state === "playing" && fighters[0]) {
    if (e.code === "Digit1") fighters[0].switchWeapon("ar");
    else if (e.code === "Digit2") fighters[0].switchWeapon("shotgun");
    else if (e.code === "Digit3") fighters[0].switchWeapon("sniper");
    else if (e.code === "Digit4") fighters[0].switchWeapon("smg");
  }
  keys.add(e.code);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

renderer.domElement.addEventListener("mousedown", (e) => {
  window.soundFX?.ensureContext();
  if (state === "playing" && document.pointerLockElement !== renderer.domElement) safePointerLock();
  if (e.button === 0) mouseDown = true;
  if (e.button === 2) rightMouseDown = true;
});
window.addEventListener("mouseup", (e) => {
  if (e.button === 0) mouseDown = false;
  if (e.button === 2) rightMouseDown = false;
});
renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());

window.addEventListener("mousemove", (e) => {
  if (state !== "playing" || !fighters[0]) return;
  if (document.pointerLockElement === renderer.domElement || rightMouseDown || mouseDown) {
    fighters[0].yaw -= e.movementX * 0.0026;
    fighters[0].pitch = Math.max(-0.55, Math.min(0.45, fighters[0].pitch - e.movementY * 0.0022));
  }
});

document.addEventListener("pointerlockchange", () => {
  const locked = document.pointerLockElement === renderer.domElement;
  lockHint.classList.toggle("hidden", locked || state !== "playing");
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ===== UIセットアップ =====
function setupUI() {
  const p1Sw = document.getElementById("p1Colors");
  const p2Sw = document.getElementById("p2Colors");
  AXOLOTL_SKINS.forEach((skin, idx) => {
    const b1 = document.createElement("button");
    b1.className = "swatch" + (idx === config.p1Skin ? " selected" : "");
    b1.style.background = skin.ink;
    b1.title = skin.name;
    b1.addEventListener("click", () => {
      config.p1Skin = idx;
      specialSpec.textContent = AXOLOTL_SKINS[idx].spDesc;
      refreshSw();
    });
    p1Sw.appendChild(b1);

    const b2 = document.createElement("button");
    b2.className = "swatch" + (idx === config.p2Skin ? " selected" : "");
    b2.style.background = skin.ink;
    b2.title = skin.name;
    b2.addEventListener("click", () => { config.p2Skin = idx; refreshSw(); });
    p2Sw.appendChild(b2);
  });
  function refreshSw() {
    [...p1Sw.children].forEach((el, i) => el.classList.toggle("selected", i === config.p1Skin));
    [...p2Sw.children].forEach((el, i) => el.classList.toggle("selected", i === config.p2Skin));
  }

  document.querySelectorAll("#ruleGroup .choice-btn").forEach((b) =>
    b.addEventListener("click", () => {
      config.rule = b.dataset.rule;
      document.querySelectorAll("#ruleGroup .choice-btn").forEach((x) => x.classList.toggle("active", x === b));
      setupTowerForMatch();
    })
  );
  document.querySelectorAll("#sizeGroup .choice-btn").forEach((b) =>
    b.addEventListener("click", () => {
      config.size = b.dataset.size;
      document.querySelectorAll("#sizeGroup .choice-btn").forEach((x) => x.classList.toggle("active", x === b));
    })
  );
  document.querySelectorAll("#weaponGroup .choice-btn").forEach((b) =>
    b.addEventListener("click", () => {
      config.p1Weapon = b.dataset.w;
      weaponSpec.textContent = WEAPONS[config.p1Weapon].spec;
      document.querySelectorAll("#weaponGroup .choice-btn").forEach((x) => x.classList.toggle("active", x === b));
    })
  );
  document.querySelectorAll("#diffGroup .choice-btn").forEach((b) =>
    b.addEventListener("click", () => {
      config.difficulty = b.dataset.diff;
      document.querySelectorAll("#diffGroup .choice-btn").forEach((x) => x.classList.toggle("active", x === b));
    })
  );
  document.querySelectorAll("#stageGroup .choice-btn").forEach((b) =>
    b.addEventListener("click", () => {
      config.stageId = b.dataset.stage;
      customGLTFScene = null;
      config.customStageName = null;
      stageDesc.textContent = STAGE_META[config.stageId].desc;
      customStageStatus.textContent = "ここに .glb ファイルをドロップ、またはクリックして選択";
      btnClearStage.classList.add("hidden");
      document.querySelectorAll("#stageGroup .choice-btn").forEach((x) => x.classList.toggle("active", x === b));
      resetInkFloor();
      buildStage();
      setupTowerForMatch();
    })
  );

  const dropZone = document.getElementById("blenderDropZone");
  const fileInput = document.getElementById("stageFileInput");
  document.getElementById("btnPickStage").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", (e) => loadBlenderStageFile(e.target.files[0]));
  dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("dragover"); });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    if (e.dataTransfer.files[0]) loadBlenderStageFile(e.dataTransfer.files[0]);
  });
  btnClearStage.addEventListener("click", () => {
    customGLTFScene = null;
    config.customStageName = null;
    customStageStatus.textContent = "ここに .glb ファイルをドロップ、またはクリックして選択";
    btnClearStage.classList.add("hidden");
    resetInkFloor();
    buildStage();
    setupTowerForMatch();
  });

  document.querySelectorAll("#weaponBar .wslot").forEach((slot) =>
    slot.addEventListener("click", () => {
      if (state === "playing" && fighters[0]) fighters[0].switchWeapon(slot.dataset.w);
    })
  );

  document.getElementById("btnStart").addEventListener("click", () => {
    window.soundFX?.ensureContext();
    startMatch();
  });
  document.getElementById("btnRematch").addEventListener("click", startMatch);

  const backTitle = () => {
    state = "title";
    window.soundFX?.stopBgm();
    document.exitPointerLock?.();
    hud.classList.add("hidden");
    killFeed.classList.add("hidden");
    weaponBar.classList.add("hidden");
    crosshair.classList.add("hidden");
    lockHint.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    resultOverlay.classList.add("hidden");
    hideBanner();
    titleOverlay.classList.remove("hidden");
  };
  document.getElementById("btnBackTitlePause").addEventListener("click", backTitle);
  document.getElementById("btnBackTitleResult").addEventListener("click", backTitle);
  document.getElementById("btnResume").addEventListener("click", () => {
    if (state === "paused") {
      state = "playing";
      pauseOverlay.classList.add("hidden");
      safePointerLock();
    }
  });
  document.getElementById("btnPause").addEventListener("click", togglePause);
  document.getElementById("btnMute").addEventListener("click", () => {
    const muted = window.soundFX?.toggleMute();
    document.getElementById("btnMute").textContent = muted ? "🔇" : "🔊";
    if (!muted && state === "playing") window.soundFX?.startBgm();
  });

  // 🛒 ショップ＆強化装備UI（最大5枠・最初の2枠は効果1.5倍！）
  const shopOverlay = document.getElementById("shopOverlay");
  const titlePoints = document.getElementById("titlePoints");
  const shopPoints = document.getElementById("shopPoints");
  const equippedSlots = document.getElementById("equippedSlots");
  const shopGrid = document.getElementById("shopGrid");

  function renderShop() {
    titlePoints.textContent = saveData.points;
    shopPoints.textContent = `${saveData.points} pt`;
    equippedSlots.innerHTML = "";
    for (let i = 0; i < 5; i++) {
      const uid = saveData.equipped[i];
      const item = UPGRADE_CATALOG.find((u) => u.id === uid);
      const el = document.createElement("div");
      el.className = "eq-slot" + (i < 2 ? " boost" : "");
      el.innerHTML = `<div>${i < 2 ? "★1.5倍 枠" + (i + 1) : "枠" + (i + 1)}</div><div>${item ? item.name : "空き"}</div>`;
      if (item) {
        el.title = "クリックで外す";
        el.addEventListener("click", () => {
          saveData.equipped.splice(i, 1);
          persistSave();
          window.soundFX?.uiClick();
          renderShop();
        });
      }
      equippedSlots.appendChild(el);
    }

    shopGrid.innerHTML = "";
    UPGRADE_CATALOG.forEach((u) => {
      const owned = saveData.owned[u.id] || 0;
      const card = document.createElement("div");
      card.className = "shop-item";
      card.innerHTML = `
        <div>
          <div class="shop-item-title">${u.name} ${owned > 0 ? `(所持${owned})` : ""}</div>
          <div class="shop-item-desc">${u.desc}</div>
        </div>
        <button class="mini-btn">${owned > 0 ? "装備 / 購入(" + u.price + ")" : "購入 " + u.price + "pt"}</button>
      `;
      card.querySelector("button").addEventListener("click", () => {
        if (owned > 0 && saveData.equipped.length < 5 && !saveData.equipped.includes(u.id)) {
          saveData.equipped.push(u.id);
          persistSave();
          window.soundFX?.reloadDone();
          renderShop();
        } else if (saveData.points >= u.price) {
          saveData.points -= u.price;
          saveData.owned[u.id] = owned + 1;
          if (saveData.equipped.length < 5) saveData.equipped.push(u.id);
          persistSave();
          window.soundFX?.reloadDone();
          renderShop();
        } else {
          window.soundFX?.uiClick();
        }
      });
      shopGrid.appendChild(card);
    });
  }

  document.getElementById("btnOpenShop").addEventListener("click", () => {
    renderShop();
    shopOverlay.classList.remove("hidden");
  });
  document.getElementById("btnCloseShop").addEventListener("click", () => {
    shopOverlay.classList.add("hidden");
  });
  renderShop();

  // タイトル画面のすべてのボタンに効果音を付与
  document.querySelectorAll("#titleOverlay button").forEach((btn) => {
    btn.addEventListener("click", () => window.soundFX?.uiClick());
  });

  // 更新チェック（新しいバージョンが公開されたときだけ更新ボタンを表示！）
  let latestAvailableVersion = null;
  async function checkForAppUpdate() {
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.version && data.version !== CURRENT_VERSION) {
        latestAvailableVersion = data.version;
        btnUpdateApp.textContent = `🔄 新しいバージョン (${data.version}) に更新`;
        btnUpdateApp.classList.remove("hidden");
      } else {
        btnUpdateApp.classList.add("hidden");
      }
    } catch {
      // オフライン・ローカル環境では静かにスキップ
    }
  }
  btnUpdateApp.addEventListener("click", () => {
    const v = encodeURIComponent(latestAvailableVersion || Date.now());
    window.location.href = `${window.location.pathname}?v=${v}`;
  });
  checkForAppUpdate();
  setInterval(() => {
    if (state === "title") checkForAppUpdate();
  }, 30000);
}

function togglePause() {
  if (state === "playing") {
    state = "paused";
    document.exitPointerLock?.();
    pauseOverlay.classList.remove("hidden");
  } else if (state === "paused") {
    state = "playing";
    pauseOverlay.classList.add("hidden");
    safePointerLock();
  }
}

// ===== メインループ =====
resetInkFloor();
buildStage();
setupTowerForMatch();
setupUI();

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  elapsed += dt;

  // 観戦ウーパーたちがぴょんぴょん応援！
  for (const sp of spectators) {
    sp.mesh.position.y = sp.baseY + Math.abs(Math.sin(elapsed * 4.5 + sp.phase)) * 0.55;
  }

  // 動かせる浮き輪の物理更新（押して動かせる・弾で飛ぶ・水流でぷかぷか流れる！）
  for (let i = 0; i < movableFloats.length; i++) {
    const fl = movableFloats[i];
    const wi = getWaterInfoAt(fl.pos.x, fl.pos.z);

    // 流れるプールの水流でぷかぷか移動
    if (wi.inWater && config.stageId === "lazy_pool") {
      const r = Math.hypot(fl.pos.x, fl.pos.z);
      if (r > 1) {
        fl.vel.x += (-fl.pos.z / r) * 3.8 * dt;
        fl.vel.z += (fl.pos.x / r) * 3.8 * dt;
      }
    }

    // ファイターの体当たりで押せる！
    for (const f of fighters) {
      if (!f.alive || f.pos.y > 1.8) continue;
      const dx = fl.pos.x - f.pos.x;
      const dz = fl.pos.z - f.pos.z;
      const d = Math.hypot(dx, dz);
      const minD = fl.radius + 0.95;
      if (d < minD && d > 0.01) {
        const nx = dx / d, nz = dz / d;
        const push = (minD - d);
        fl.pos.x += nx * push * 0.85;
        fl.pos.z += nz * push * 0.85;
        fl.vel.x += nx * 12.5 + f.vel.x * 0.45;
        fl.vel.z += nz * 12.5 + f.vel.z * 0.45;
        fl.rotSpeed = (Math.random() - 0.5) * 2.5;
      }
    }

    // 弾が当たったらポヨンと動く！
    for (const b of bullets3D) {
      if (b.pos.y < 2.2 && Math.hypot(b.pos.x - fl.pos.x, b.pos.z - fl.pos.z) < fl.radius) {
        fl.vel.x += b.vel.x * 0.12;
        fl.vel.z += b.vel.z * 0.12;
      }
    }

    // 扇風機の風＆巨大お寿司でも吹っ飛ぶ！
    for (const fn of fans3D) {
      if (fn.warmup > 0) continue;
      const toF = fl.pos.clone().sub(fn.pos);
      const proj = toF.x * fn.dir.x + toF.z * fn.dir.z;
      if (proj > 0 && proj < 26 && Math.hypot(toF.x - fn.dir.x * proj, toF.z - fn.dir.z * proj) < 6.0) {
        fl.vel.x += fn.dir.x * 26 * dt;
        fl.vel.z += fn.dir.z * 26 * dt;
      }
    }
    for (const su of sushis3D) {
      if (Math.hypot(su.pos.x - fl.pos.x, su.pos.z - fl.pos.z) < fl.radius + 2.2) {
        fl.vel.x += su.dir.x * 18;
        fl.vel.z += su.dir.z * 18;
      }
    }

    // 浮き輪同士のバウンド
    for (let j = i + 1; j < movableFloats.length; j++) {
      const other = movableFloats[j];
      const dx = other.pos.x - fl.pos.x;
      const dz = other.pos.z - fl.pos.z;
      const d = Math.hypot(dx, dz);
      const minD = fl.radius + other.radius;
      if (d < minD && d > 0.01) {
        const nx = dx / d, nz = dz / d;
        const overlap = (minD - d) * 0.5;
        fl.pos.x -= nx * overlap; fl.pos.z -= nz * overlap;
        other.pos.x += nx * overlap; other.pos.z += nz * overlap;
        fl.vel.x -= nx * 4; fl.vel.z -= nz * 4;
        other.vel.x += nx * 4; other.vel.z += nz * 4;
      }
    }

    fl.pos.x += fl.vel.x * dt;
    fl.pos.z += fl.vel.z * dt;
    const damp = Math.pow(0.18, dt);
    fl.vel.x *= damp;
    fl.vel.z *= damp;

    // アリーナ壁でポヨンと反射
    const lim = HALF_ARENA - fl.radius - 0.8;
    if (fl.pos.x < -lim) { fl.pos.x = -lim; fl.vel.x = Math.abs(fl.vel.x) * 0.65; }
    if (fl.pos.x > lim) { fl.pos.x = lim; fl.vel.x = -Math.abs(fl.vel.x) * 0.65; }
    if (fl.pos.z < -lim) { fl.pos.z = -lim; fl.vel.z = Math.abs(fl.vel.z) * 0.65; }
    if (fl.pos.z > lim) { fl.pos.z = lim; fl.vel.z = -Math.abs(fl.vel.z) * 0.65; }

    const bobY = (wi.inWater ? 0.15 : 0) + Math.sin(elapsed * 3.2 + fl.bobPhase) * 0.12;
    fl.mesh.position.set(fl.pos.x, bobY, fl.pos.z);
    fl.mesh.rotation.y += fl.rotSpeed * dt;
  }

  for (const ab of ambientBubbles) {
    ab.mesh.position.y += ab.speed * dt;
    if (ab.mesh.position.y > 26) ab.mesh.position.y = 0.5;
  }

  for (const aw of animatedWaters) {
    if (aw.type === "ring") {
      aw.mesh.rotation.y += aw.speed * dt;
      const pos = aw.geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vz = pos.getZ(i);
        pos.setY(i, Math.sin(vx * 0.35 + elapsed * 3.4) * 0.1 + Math.cos(vz * 0.35 + elapsed * 2.8) * 0.1);
      }
      pos.needsUpdate = true;
    } else if (aw.type === "plane") {
      aw.tex.offset.x += aw.vx * dt;
      aw.tex.offset.y += aw.vy * dt;
      const pos = aw.geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vz = pos.getZ(i);
        pos.setY(i, Math.sin(vx * 0.4 + elapsed * 3.0) * 0.08 + Math.cos(vz * 0.35 - elapsed * 3.6) * 0.08);
      }
      pos.needsUpdate = true;
    } else if (aw.type === "scroll") {
      aw.tex.offset.x += aw.vx * dt;
      aw.tex.offset.y += aw.vy * dt;
    }
  }

  for (const sf of swimmingFish) {
    sf.angle += sf.speed * dt;
    sf.mesh.position.set(Math.cos(sf.angle) * sf.radius, sf.y + Math.sin(elapsed * 2 + sf.angle) * 0.6, Math.sin(sf.angle) * sf.radius);
    sf.mesh.rotation.y = -sf.angle;
  }

  if (!customGLTFScene && (config.stageId === "lazy_pool" || config.stageId === "amazon_river") && state === "playing") {
    for (const f of fighters) {
      if (!f.alive || f.pos.y > 0.35 || Math.hypot(f.vel.x, f.vel.z) < 2) continue;
      const inWater = config.stageId === "lazy_pool"
        ? (Math.hypot(f.pos.x, f.pos.z) > 22.0 && Math.hypot(f.pos.x, f.pos.z) < 54.0)
        : Math.abs(f.pos.x) < 21.0;
      if (inWater && Math.random() < 0.22 && waterRipples.length < 30) {
        const rm = new THREE.Mesh(
          new THREE.RingGeometry(0.45, 0.65, 16),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
        );
        rm.rotation.x = -Math.PI / 2;
        rm.position.set(f.pos.x, 0.34, f.pos.z);
        scene.add(rm);
        waterRipples.push({ mesh: rm, life: 0.55 });
      }
    }
  }
  for (let i = waterRipples.length - 1; i >= 0; i--) {
    const wr = waterRipples[i];
    wr.life -= dt;
    wr.mesh.scale.addScalar(dt * 4.0);
    wr.mesh.material.opacity = Math.max(0, wr.life * 1.1);
    if (wr.life <= 0) { scene.remove(wr.mesh); waterRipples.splice(i, 1); }
  }

  if (hitMarkerTimer > 0) {
    hitMarkerTimer -= dt;
    if (hitMarkerTimer <= 0) hitMarker.classList.add("hidden");
  }
  damageFlash = Math.max(0, damageFlash - dt * 2.0);
  damageOverlay.style.opacity = damageFlash.toFixed(2);

  if (state === "intro") {
    stateTimer -= dt;
    if (stateTimer <= 0.45 && bannerMain.textContent === "READY...") {
      showBanner(config.rule === "tower" ? "ヤグラに乗れ！" : "床を塗りまくれ！", "GO!!");
      window.soundFX?.countdown(true);
    }
    if (stateTimer <= 0) { state = "playing"; hideBanner(); }
  } else if (state === "playing") {
    matchTimer -= dt;
    if (matchTimer <= 30 && !urgentTriggered) {
      urgentTriggered = true;
      hudTimer.classList.add("urgent");
      window.soundFX?.urgentBell();
      showBanner("NOW OR NEVER!", "残り 30 秒!!");
      setTimeout(() => { if (state === "playing") hideBanner(); }, 1400);
    }
    if (matchTimer <= 0) {
      matchTimer = 0;
      state = "finish";
      stateTimer = 1.6;
      showBanner("TIME UP!", "FINISH!!");
      window.soundFX?.ko();
    }

    for (const f of fighters) f.update(dt);
    updateTower(dt);

    // 3D弾更新（指定射程で確実に着弾＆塗り！）
    for (let i = bullets3D.length - 1; i >= 0; i--) {
      const b = bullets3D[i];
      b.vel.y -= b.gravity * dt;
      const step = b.vel.clone().multiplyScalar(dt);
      const stepLen = step.length();
      b.traveled += stepLen;

      let hit = false;
      if (b.traveled >= b.maxDist) {
        paintInkWorld(b.pos.x, b.pos.z, b.inkRadius, b.team, b.owner.skin.ink, b.owner, 0.03);
        spawn3DSplash(b.pos, b.owner.skin.inkHex, 3);
        hit = true;
      }

      if (!hit && stepLen > 0.001) {
        raycaster.set(b.pos, step.clone().normalize());
        raycaster.far = stepLen + 0.15;
        const wallHits = raycaster.intersectObjects(stageColliders, false);
        if (wallHits.length > 0) {
          const pt = wallHits[0].point;
          paintInkWorld(pt.x, pt.z, b.inkRadius, b.team, b.owner.skin.ink, b.owner, pt.y);
          spawn3DSplash(pt, b.owner.skin.inkHex, 4);
          if (b.owner.isPlayer) window.soundFX?.inkSplat();
          hit = true;
        }
      }

      if (!hit) {
        const prevPos = b.pos.clone();
        b.pos.add(step);
        b.mesh.position.copy(b.pos);
        if (stepLen > 0.001) {
          b.mesh.quaternion.setFromUnitVectors(UP_VEC, step.clone().normalize());
        }
        // 高速弾（ライフル等）でもすり抜けない線分距離ヒット判定！
        const segDir = stepLen > 0.001 ? step.clone().divideScalar(stepLen) : UP_VEC;
        for (const f of fighters) {
          if (!f.alive || f.team === b.team) continue;
          const center = f.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
          const toC = center.clone().sub(prevPos);
          const proj = Math.max(0, Math.min(stepLen, toC.dot(segDir)));
          const closest = prevPos.clone().addScaledVector(segDir, proj);
          if (closest.distanceTo(center) < 1.35) {
            f.takeDamage(b.damage, b.owner, b.isCrit);
            spawn3DSplash(closest, b.owner.skin.inkHex, 6);
            hit = true;
            break;
          }
        }
      }

      if (hit) {
        scene.remove(b.mesh);
        bullets3D.splice(i, 1);
      }
    }

    // 3Dボム更新
    for (let i = bombs3D.length - 1; i >= 0; i--) {
      const bm = bombs3D[i];
      bm.life -= dt;
      bm.vel.y -= 24 * dt;
      bm.pos.addScaledVector(bm.vel, dt);
      bm.mesh.position.copy(bm.pos);
      bm.mesh.rotation.x += dt * 7;
      bm.mesh.rotation.y += dt * 9;

      if (bm.pos.y <= 0.45) {
        bm.pos.y = 0.45;
        bm.vel.y *= -0.45;
        bm.vel.x *= 0.65;
        bm.vel.z *= 0.65;
      }

      if (bm.life <= 0) {
        if (bm.isPoison) {
          // 💜 紫SP：触れたら敵が毒になる毒沼を10秒間生成！
          const pool = new THREE.Mesh(
            new THREE.CircleGeometry(4.8, 18),
            new THREE.MeshBasicMaterial({ color: 0x9b2cff, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
          );
          pool.rotation.x = -Math.PI / 2;
          pool.position.set(bm.pos.x, 0.12, bm.pos.z);
          scene.add(pool);
          poisonPools3D.push({ owner: bm.owner, team: bm.team, x: bm.pos.x, z: bm.pos.z, radius: 4.8, life: 10.0, mesh: pool });
          paintInkWorld(bm.pos.x, bm.pos.z, 4.8, bm.team, bm.owner.skin.ink, bm.owner, 0.03);
          spawn3DSplash(bm.pos, 0x9b2cff, 12);
          for (const f of fighters) {
            if (!f.alive || f.team === bm.team) continue;
            if (Math.hypot(f.pos.x - bm.pos.x, f.pos.z - bm.pos.z) < 5.0) {
              f.poisonedTimer = 5.0;
              f.poisonAttacker = bm.owner;
            }
          }
        } else {
          paintInkWorld(bm.pos.x, bm.pos.z, 6.2, bm.team, bm.owner.skin.ink, bm.owner, bm.pos.y);
          spawn3DSplash(bm.pos, bm.owner.skin.inkHex, 16);
          if (bm.owner.isPlayer) window.soundFX?.bombExplode();
          for (const f of fighters) {
            if (!f.alive || f.team === bm.team) continue;
            if (f.pos.distanceTo(bm.pos) < 6.2) f.takeDamage(55, bm.owner, false);
          }
        }
        scene.remove(bm.mesh);
        bombs3D.splice(i, 1);
      }
    }

    // 🩷 ピンクSP：強力扇風機（3秒後に起動→10秒間、敵を向いている方向へ吹き飛ばす！）
    for (let i = fans3D.length - 1; i >= 0; i--) {
      const fn = fans3D[i];
      if (fn.warmup > 0) {
        fn.warmup -= dt;
        fn.blades.rotation.z += dt * 3.0;
      } else {
        fn.activeTime -= dt;
        fn.blades.rotation.z += dt * 26.0;
        if (Math.random() < 0.35) {
          spawn3DSplash(fn.pos.clone().add(new THREE.Vector3(0, 1.8, 0)).addScaledVector(fn.dir, 2 + Math.random() * 14), 0xffffff, 1);
        }
        for (const f of fighters) {
          if (!f.alive || f.team === fn.team) continue;
          const toF = f.pos.clone().sub(fn.pos);
          const proj = toF.x * fn.dir.x + toF.z * fn.dir.z;
          if (proj > 0 && proj < 26) {
            const perp = Math.hypot(toF.x - fn.dir.x * proj, toF.z - fn.dir.z * proj);
            if (perp < 5.2) {
              f.pos.x = Math.max(-HALF_ARENA + 1.4, Math.min(HALF_ARENA - 1.4, f.pos.x + fn.dir.x * 16 * dt));
              f.pos.z = Math.max(-HALF_ARENA + 1.4, Math.min(HALF_ARENA - 1.4, f.pos.z + fn.dir.z * 16 * dt));
              if (f.onGround) f.vel.y = Math.max(f.vel.y, 2.0);
            }
          }
        }
        if (fn.activeTime <= 0) { scene.remove(fn.root); fans3D.splice(i, 1); }
      }
    }

    // 🩵 空SP：ロックオン移動ボム（遅いが追尾、30秒または敵命中で爆発消滅！）
    for (let i = homingBombs3D.length - 1; i >= 0; i--) {
      const hb = homingBombs3D[i];
      hb.life -= dt;
      if (!hb.target || !hb.target.alive) {
        hb.target = fighters.find((f) => f.alive && f.team !== hb.team) || null;
      }
      if (hb.target) {
        const toT = hb.target.pos.clone().sub(hb.pos);
        toT.y = 0;
        const d = toT.length();
        if (d > 0.1) {
          toT.normalize();
          hb.pos.addScaledVector(toT, 8.2 * dt); // ゆっくり追尾！
          hb.mesh.rotation.y = Math.atan2(toT.x, toT.z);
        }
        hb.mesh.position.set(hb.pos.x, Math.max(0, hb.pos.y), hb.pos.z);
        if (d < 2.2) hb.life = 0;
      }
      if (hb.life <= 0) {
        paintInkWorld(hb.pos.x, hb.pos.z, 6.8, hb.team, hb.owner.skin.ink, hb.owner, 0.03);
        spawn3DSplash(hb.pos.clone().add(new THREE.Vector3(0, 1, 0)), hb.owner.skin.inkHex, 20);
        window.soundFX?.bombExplode();
        for (const f of fighters) {
          if (!f.alive || f.team === hb.team) continue;
          if (f.pos.distanceTo(hb.pos) < 6.5) f.takeDamage(75, hb.owner, true);
        }
        scene.remove(hb.mesh);
        homingBombs3D.splice(i, 1);
      }
    }

    // 💜 紫SP：毒沼（触れた敵を毒状態にする！）
    for (let i = poisonPools3D.length - 1; i >= 0; i--) {
      const pp = poisonPools3D[i];
      pp.life -= dt;
      for (const f of fighters) {
        if (!f.alive || f.team === pp.team) continue;
        if (Math.hypot(f.pos.x - pp.x, f.pos.z - pp.z) < pp.radius && f.pos.y < 1.2) {
          f.poisonedTimer = Math.max(f.poisonedTimer, 3.5);
          f.poisonAttacker = pp.owner;
        }
      }
      if (pp.life <= 0) { scene.remove(pp.mesh); poisonPools3D.splice(i, 1); }
    }

    // 🧡 オレンジSP：巨大お寿司突進！
    for (let i = sushis3D.length - 1; i >= 0; i--) {
      const su = sushis3D[i];
      su.life -= dt;
      su.pos.addScaledVector(su.dir, su.speed * dt);
      su.mesh.position.copy(su.pos);
      paintInkWorld(su.pos.x, su.pos.z, 3.6, su.team, su.owner.skin.ink, su.owner, 0.03);
      for (const f of fighters) {
        if (!f.alive || f.team === su.team) continue;
        if (Math.hypot(f.pos.x - su.pos.x, f.pos.z - su.pos.z) < 2.8) {
          f.takeDamage(68, su.owner, true);
          f.pos.addScaledVector(su.dir, 3.5);
        }
      }
      if (su.life <= 0 || Math.abs(su.pos.x) > HALF_ARENA || Math.abs(su.pos.z) > HALF_ARENA) {
        spawn3DSplash(su.pos, 0xff7714, 14);
        scene.remove(su.mesh);
        sushis3D.splice(i, 1);
      }
    }

    // プレイヤー水中フィルター
    const p1 = fighters[0];
    if (p1 && p1.alive) {
      const wi = getWaterInfoAt(p1.pos.x, p1.pos.z);
      underwaterTint.style.opacity = wi.inWater && p1.pos.y < wi.surfaceY - 0.15 ? "1" : "0";
    } else {
      underwaterTint.style.opacity = "0";
    }

    for (let i = beams3D.length - 1; i >= 0; i--) {
      const l = beams3D[i];
      l.life -= dt;
      l.mesh.material.opacity = Math.max(0, l.life / l.maxLife);
      if (l.life <= 0) { scene.remove(l.mesh); beams3D.splice(i, 1); }
    }
    for (let i = splashes3D.length - 1; i >= 0; i--) {
      const s = splashes3D[i];
      s.life -= dt;
      s.vel.y -= 22 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.life <= 0) { scene.remove(s.mesh); splashes3D.splice(i, 1); }
    }

    updateHud();
  } else if (state === "finish") {
    stateTimer -= dt;
    if (stateTimer <= 0) showResult();
  }

  updateCamera();
  renderer.render(scene, camera);
}

try {
  requestAnimationFrame(animate);
} catch (err) {
  bootError.textContent = "3D初期化エラー: " + err.message;
  bootError.classList.remove("hidden");
}
