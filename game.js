import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// ===== 超巨大10世界合体パズルワールド定数（720x720・20v20・4路線6関門トロッコ！） =====
const WORLD_SIZE = 720;
const HALF_WORLD = WORLD_SIZE / 2;
const TOWER_GOAL_X = 95;
const AXO_LEN = 2.2;
const BASE_HP = 100;
const CURRENT_VERSION = "6.2";

const PUZZLE_BIOMES = [
  { id: "autumn",    name: "🍁 紅葉の世界",         color: "#d96b38", accent: 0xe85d2a }, // 0: 北 (-80°)
  { id: "jungle",    name: "🌿 ジャングルの世界",   color: "#2b7a4b", accent: 0x2d9c5a }, // 1: 北北東 (-40°)
  { id: "pool",      name: "🌊 プールリゾートの世界", color: "#f2e7d3", accent: 0x3ad6ff }, // 2: 東 (0°)
  { id: "tropics",   name: "🌺 南国リゾートの世界", color: "#f6de9c", accent: 0xff8fab }, // 3: 南東 (+40°)
  { id: "city",      name: "🏙️ 都市の世界",         color: "#7c8899", accent: 0x4cc9f0 }, // 4: 南 (+80°)
  { id: "snow",      name: "❄️ 雪の世界",           color: "#e6f5ff", accent: 0xa8e0ff }, // 5: 南南西 (+120°)
  { id: "sakura",    name: "🌸 桜の世界",           color: "#ffd6e8", accent: 0xff9ec4 }, // 6: 西南西 (+160°)
  { id: "desert",    name: "🏜️ 砂漠の世界",         color: "#ecc874", accent: 0xf4a261 }, // 7: 西北西 (-160°)
  { id: "wasteland", name: "🤠 荒野の世界",         color: "#b86b43", accent: 0xc95f3a }, // 8: 北北西 (-120°)
];

function getBiomeAt(x, z) {
  if (Math.hypot(x, z) < 92) return { id: "mountains", name: "🏔️ 中央大山脈の世界", color: "#8ba699", accent: 0xffffff };
  const deg = (Math.atan2(z, x) * 180) / Math.PI;
  const shifted = (deg + 100 + 360) % 360;
  return PUZZLE_BIOMES[Math.floor(shifted / 40) % 9];
}

const MAP_META = {
  puzzle_world: {
    name: "🧩 10世界パズルワールド",
    desc: "中央大山脈を囲んで「紅葉・ジャングル・プールリゾート・南国リゾート・都市・雪・桜・砂漠・荒野」の10世界が1つに合体！",
    sky: 0x9ce3ff, fog: 0xb2ecff,
  },
};

// ===== ショップ強化データ（localStorage保存） =====
const UPGRADE_CATALOG = [
  { id: "atk", name: "💥 攻撃力アップ", desc: "弾丸ダメージ +10%", price: 120 },
  { id: "hp",  name: "❤️ 体力アップ", desc: "最大HP +15", price: 120 },
  { id: "spd", name: "👟 足速アップ", desc: "移動＆スライド速度 +10%", price: 120 },
  { id: "shd", name: "🛡️ シールド強化", desc: "初期シールド +25", price: 150 },
  { id: "sp",  name: "⚡ ウルト加速", desc: "ULTチャージ +20%", price: 150 },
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
  const b = { atk: 1, hp: 0, spd: 1, shd: 0, sp: 1, rel: 1 };
  saveData.equipped.forEach((uid, idx) => {
    const mult = idx < 2 ? 1.5 : 1.0;
    if (uid === "atk") b.atk += 0.1 * mult;
    if (uid === "hp") b.hp += Math.round(15 * mult);
    if (uid === "spd") b.spd += 0.1 * mult;
    if (uid === "shd") b.shd += Math.round(25 * mult);
    if (uid === "sp") b.sp += 0.2 * mult;
    if (uid === "rel") b.rel *= Math.max(0.5, 1 - 0.15 * mult);
  });
  return b;
}

// ===== キャラクターカラー ＆ 5種のウルト必殺技 =====
const AXOLOTL_SKINS = [
  {
    id: "pink", name: "ネオンピンク", body: 0xffd6e8, gill: 0xff4f94, accent: "#ff3385", accentHex: 0xff3385, accentLight: "#ff85b8",
    spName: "強力扇風機", spDesc: "🩷 ピンクULT：強力扇風機（Qで設置→3秒後に10秒間、敵を吹き飛ばす！）",
  },
  {
    id: "lime", name: "ライムグリーン", body: 0xfff0a6, gill: 0xff9933, accent: "#32eb68", accentHex: 0x32eb68, accentLight: "#85ffaa",
    spName: "半透明ステルス", spDesc: "💚 緑ULT：半透明ステルス（Qを押して3秒後に10秒間、味方が半透明に！）",
  },
  {
    id: "cyan", name: "サイバーシアン", body: 0xcbf7ff, gill: 0x00b4d8, accent: "#00ccff", accentHex: 0x00ccff, accentLight: "#7ee8ff",
    spName: "ロックオン移動ボム", spDesc: "🩵 空ULT：ロックオン移動ボム（敵を追尾する移動ボム！30秒または命中で爆発）",
  },
  {
    id: "purple", name: "バイオレット", body: 0xead9ff, gill: 0x9b5de5, accent: "#b347ff", accentHex: 0xb347ff, accentLight: "#d99bff",
    spName: "毒ガス弾", spDesc: "💜 紫ULT：毒ガス弾（Qで10秒間、触れると敵が毒になる紫のエリアを発射！）",
  },
  {
    id: "orange", name: "サンセットオレンジ", body: 0xffe4c4, gill: 0xff6b35, accent: "#ff7714", accentHex: 0xff7714, accentLight: "#ffb273",
    spName: "巨大お寿司突進", spDesc: "🧡 オレンジULT：巨大お寿司突進（10秒間、特大お寿司を作って狙った方向へ突進！）",
  },
];

// ===== 4種の本格ブキ（3D弾丸） =====
const WEAPONS = {
  ar: {
    id: "ar", name: "銃",
    spec: "右クリックで連射！射程：ウーパー5体分 ／ 1発威力：10",
    chargeable: false, fireRate: 0.115, damage: BASE_HP / 10, maxDist: AXO_LEN * 5,
    speed: 62, spread: 0.028, count: 1, magSize: 30, reloadTime: 1.2, gravity: 2.0,
  },
  shotgun: {
    id: "shotgun", name: "散乱銃",
    spec: "右クリックでチャージ発射！射程：ウーパー7体分 ／ 1発威力：約6.7 × 9発",
    chargeable: true, chargeTime: 0.55, fireRate: 0.45, damage: BASE_HP / 15, maxDist: AXO_LEN * 7,
    speed: 58, spread: 0.16, count: 9, magSize: 8, reloadTime: 1.4, gravity: 2.8,
  },
  sniper: {
    id: "sniper", name: "ライフル",
    spec: "右クリックで超高速チャージ狙撃！射程：ウーパー20体分 ／ 威力：100（使用中は移動不可）",
    chargeable: true, chargeTime: 0.85, fireRate: 0.55, damage: BASE_HP, maxDist: AXO_LEN * 20,
    speed: 250, spread: 0.002, count: 1, magSize: 6, reloadTime: 1.55, gravity: 0.04,
  },
  smg: {
    id: "smg", name: "二丁拳銃",
    spec: "右クリックで両手から高速連射！射程：ウーパー5体分 ／ 1発威力：12.5",
    chargeable: false, fireRate: 0.082, damage: BASE_HP / 8, maxDist: AXO_LEN * 5,
    speed: 58, spread: 0.05, count: 1, magSize: 36, reloadTime: 1.1, gravity: 2.4,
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
const ringWarning = document.getElementById("ringWarning");
const miniMapCanvas = document.getElementById("miniMap");
const miniMapCtx = miniMapCanvas.getContext("2d");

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
const hudP1Shield = document.getElementById("hudP1Shield");
const hudP1ShieldText = document.getElementById("hudP1ShieldText");
const hudP1Hp = document.getElementById("hudP1Hp");
const hudP1HpText = document.getElementById("hudP1HpText");
const hudP1Sp = document.getElementById("hudP1Sp");
const hudP1SpText = document.getElementById("hudP1SpText");
const hudStageName = document.getElementById("hudStageName");
const hudTimer = document.getElementById("hudTimer");
const hudModeTag = document.getElementById("hudModeTag");
const turfP1Bar = document.getElementById("turfP1Bar");
const turfP2Bar = document.getElementById("turfP2Bar");
const turfP1Text = document.getElementById("turfP1Text");
const turfP2Text = document.getElementById("turfP2Text");

const weaponSpec = document.getElementById("weaponSpec");
const specialSpec = document.getElementById("specialSpec");
const stageDesc = document.getElementById("stageDesc");
const customStageStatus = document.getElementById("customStageStatus");
const btnClearStage = document.getElementById("btnClearStage");
const btnUpdateApp = document.getElementById("btnUpdateApp");

// ===== 設定 =====
const config = {
  rule: "tower", // 'tower' | 'tdm' | 'br'
  stageId: "puzzle_world",
  courseCount: 18, // 4 | 10 | 18 (最大18コース！)
  difficulty: "normal",
  p1Skin: 0,
  p2Skin: 1,
  p1Weapon: "ar",
  customStageName: null,
};

// ===== Three.js シーン =====
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x74cbff);
scene.fog = new THREE.Fog(0x74cbff, 180, 540);

const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.2, 1200);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xebf8ff, 0x3b4f66, 1.15));
const dirLight = new THREE.DirectionalLight(0xfff9e8, 1.25);
dirLight.position.set(60, 100, 45);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
dirLight.shadow.camera.near = 10;
dirLight.shadow.camera.far = 280;
const dCam = 120;
dirLight.shadow.camera.left = -dCam;
dirLight.shadow.camera.right = dCam;
dirLight.shadow.camera.top = dCam;
dirLight.shadow.camera.bottom = -dCam;
scene.add(dirLight);

// ===== 10世界パズルワールド地面テクスチャ生成（中央山脈＋9つの世界ピース！） =====
function createGroundTextureForMap() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext("2d");
  const cx = 512, cy = 512, rad = 760;

  // 9つの外周ピースをパズルのように塗り分け！
  for (let i = 0; i < 9; i++) {
    const a0 = ((-100 + i * 40) * Math.PI) / 180;
    const a1 = ((-100 + (i + 1) * 40) * Math.PI) / 180;
    g.fillStyle = PUZZLE_BIOMES[i].color;
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, rad, a0, a1);
    g.closePath();
    g.fill();

    // パズルピースの凸タブ（境界が可愛く噛み合う！）
    const midR = 320;
    g.beginPath();
    g.arc(cx + Math.cos(a1) * midR, cy + Math.sin(a1) * midR, 36, 0, Math.PI * 2);
    g.fill();
  }

  // プールリゾートの流れるプール底（東側 x=225, z=0）
  const toC = (v) => ((v + HALF_WORLD) / WORLD_SIZE) * 1024;
  g.fillStyle = "#1792cc";
  g.beginPath(); g.arc(toC(225), toC(0), (42 / WORLD_SIZE) * 1024, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#f2e7d3";
  g.beginPath(); g.arc(toC(225), toC(0), (18 / WORLD_SIZE) * 1024, 0, Math.PI * 2); g.fill();

  // 都市の道路グリッド（南側）
  g.strokeStyle = "rgba(255,255,255,0.22)";
  g.lineWidth = 5;
  for (let ux = -80; ux <= 160; ux += 48) {
    g.beginPath(); g.moveTo(toC(ux), toC(140)); g.lineTo(toC(ux), toC(340)); g.stroke();
  }

  // 中央に大きな山脈のベース
  g.fillStyle = "#8ba699";
  g.beginPath(); g.arc(cx, cy, (92 / WORLD_SIZE) * 1024, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "rgba(255,255,255,0.35)";
  g.lineWidth = 6;
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const floorMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
  new THREE.MeshStandardMaterial({ map: createGroundTextureForMap(), roughness: 0.85 })
);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.receiveShadow = true;
scene.add(floorMesh);

// 水平線まで広がる周囲の海
function createWaterTexture(bgCol, causticCol, foamCol) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = bgCol;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = causticCol;
  g.lineWidth = 3;
  for (let i = 0; i < 22; i++) {
    const x = (i * 37) % 256, y = (i * 71) % 256;
    g.beginPath(); g.ellipse(x, y, 22 + (i % 12), 10 + (i % 8), (i % 5) * 0.4, 0, Math.PI * 2); g.stroke();
  }
  g.strokeStyle = foamCol;
  g.lineWidth = 2.2;
  for (let y = 12; y < 256; y += 28) {
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= 256; x += 32) g.quadraticCurveTo(x + 16, y + ((x / 32) % 2 === 0 ? 7 : -7), x + 32, y);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ===== もちもち大福フォルムのゆるキャラ・ウーパールーパー モデル =====
function createAxolotlMesh(skin, isSpectator = false) {
  const root = new THREE.Group();
  // つるんと柔らかいおもち質感（ほんのりパステル発光で可愛さ倍増！）
  const bodyMat = new THREE.MeshStandardMaterial({ color: skin.body, roughness: 0.28, metalness: 0.02, emissive: skin.body, emissiveIntensity: 0.08, transparent: true, opacity: 1 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.05, transparent: true, opacity: 1 });
  const gillMat = new THREE.MeshStandardMaterial({ color: skin.gill, roughness: 0.32, emissive: skin.gill, emissiveIntensity: 0.08, transparent: true, opacity: 1 });
  const finMat = new THREE.MeshStandardMaterial({ color: skin.gill, roughness: 0.35, transparent: true, opacity: 0.62, side: THREE.DoubleSide });
  const accentMat = new THREE.MeshStandardMaterial({ color: skin.accentHex, roughness: 0.3, transparent: true, opacity: 1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x261f30, roughness: 0.25, transparent: true, opacity: 1 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
  const stealthMats = [bodyMat, bellyMat, gillMat, finMat, accentMat, darkMat, whiteMat];

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // ちょこんと短いおもちあんよ
  const leftLeg = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), bodyMat);
  leftLeg.scale.set(1.0, 0.85, 1.25);
  leftLeg.position.set(-0.34, 0.22, 0.06);
  bodyGroup.add(leftLeg);
  const rightLeg = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), bodyMat);
  rightLeg.scale.set(1.0, 0.85, 1.25);
  rightLeg.position.set(0.34, 0.22, 0.06);
  bodyGroup.add(rightLeg);

  // ぽてっと丸く広がる大福もちボディ！
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.82, 22, 18), bodyMat);
  torso.scale.set(1.06, 0.92, 1.02);
  torso.position.y = 0.95;
  torso.castShadow = !isSpectator;
  bodyGroup.add(torso);

  // ぷっくり白いおもちお腹
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 14), bellyMat);
  belly.scale.set(0.96, 0.95, 0.55);
  belly.position.set(0, 0.92, 0.48);
  bodyGroup.add(belly);

  // もちもち両腕
  const leftArm = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), bodyMat);
  leftArm.scale.set(0.9, 0.9, 1.5);
  leftArm.position.set(-0.68, 1.06, 0.36);
  bodyGroup.add(leftArm);
  const rightArm = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), bodyMat);
  rightArm.scale.set(0.9, 0.9, 1.5);
  rightArm.position.set(0.68, 1.06, 0.36);
  bodyGroup.add(rightArm);

  // 頭と体がなめらかにつながる大きなぷにぷに頭！
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.84, 22, 18), bodyMat);
  head.scale.set(1.16, 0.9, 1.02);
  head.position.set(0, 1.78, 0.08);
  head.castShadow = !isSpectator;
  bodyGroup.add(head);

  // 頭の両脇から綺麗に広がるもちもち6本外鰓（ヒレ）
  const gillPivots = [];
  [-1, 1].forEach((side) => {
    const fanAngles = [0.5, 0.0, -0.48];
    fanAngles.forEach((angZ, idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.82, 1.78 + (1 - idx) * 0.16, 0.02);
      pivot.rotation.z = side * angZ;
      pivot.rotation.y = side * -0.15;

      const stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 8, 10), gillMat);
      stem.rotation.z = Math.PI / 2;
      stem.position.x = side * 0.25;
      pivot.add(stem);

      for (let f = 0; f < 3; f++) {
        const fx = side * (0.16 + f * 0.13);
        const fluff = new THREE.Mesh(new THREE.SphereGeometry(0.115 - f * 0.01, 10, 10), gillMat);
        fluff.scale.set(0.85, 1.35, 0.7);
        fluff.position.set(fx, 0.06, 0);
        pivot.add(fluff);
      }

      bodyGroup.add(pivot);
      gillPivots.push({ pivot, side, baseZ: side * angZ, phase: idx * 0.9 });
    });
  });

  // 大きくてうるうるキラキラ黒目＆ぷっくりピンクほっぺ
  [-0.34, 0.34].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 14), darkMat);
    eye.position.set(ex, 1.84, 0.8);
    bodyGroup.add(eye);
    const hl1 = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), whiteMat);
    hl1.position.set(ex + 0.05, 1.9, 0.92);
    bodyGroup.add(hl1);
    const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), whiteMat);
    hl2.position.set(ex - 0.04, 1.79, 0.93);
    bodyGroup.add(hl2);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 10), gillMat);
    cheek.scale.set(1.35, 0.68, 0.5);
    cheek.position.set(ex * 1.48, 1.66, 0.75);
    bodyGroup.add(cheek);
  });

  // ゆるかわ「ω」スマイル口
  [-0.085, 0.085].forEach((mx) => {
    const mArc = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.026, 6, 10, Math.PI), darkMat);
    mArc.rotation.z = Math.PI;
    mArc.position.set(mx, 1.68, 0.87);
    bodyGroup.add(mArc);
  });

  // ぷりぷりもちもち尻尾＋可愛い半透明尾びれ
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.7, -0.6);
  const tailCore = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 12), bodyMat);
  tailCore.rotation.x = -Math.PI / 2.2;
  tailCore.position.set(0, -0.05, -0.45);
  tailGroup.add(tailCore);
  const tailFin = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.5), finMat);
  tailFin.rotation.y = Math.PI / 2;
  tailFin.position.set(0, 0.05, -0.48);
  tailGroup.add(tailFin);
  bodyGroup.add(tailGroup);

  if (isSpectator) return { root, bodyGroup, tail: tailGroup, gillPivots };

  // パステル可愛いジャンプパック
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.28), darkMat);
  pack.position.set(0, 1.1, -0.68);
  bodyGroup.add(pack);
  [-0.18, 0.18].forEach((px) => {
    const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.28, 8), accentMat);
    thruster.position.set(px, 0.78, -0.7);
    bodyGroup.add(thruster);
  });

  const markerMat = new THREE.MeshBasicMaterial({ color: skin.accentHex, transparent: true, opacity: 1 });
  stealthMats.push(markerMat);
  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.52, 4), markerMat);
  marker.rotation.x = Math.PI;
  marker.position.y = 3.05;
  root.add(marker);

  const gunGroup = new THREE.Group();
  bodyGroup.add(gunGroup);
  const gunModels = {};

  const arG = new THREE.Group();
  const arB = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 1.3), darkMat);
  arB.position.set(0, 1.05, 0.92); arG.add(arB);
  const arAccent = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.55), accentMat);
  arAccent.position.set(0, 1.2, 0.8); arG.add(arAccent);
  gunGroup.add(arG); gunModels.ar = arG;

  const sgG = new THREE.Group();
  const sgB = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.16, 1.25, 10), accentMat);
  sgB.rotation.x = Math.PI / 2; sgB.position.set(0, 1.05, 0.95); sgG.add(sgB);
  gunGroup.add(sgG); gunModels.shotgun = sgG;

  const snG = new THREE.Group();
  const snB = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 2.25), darkMat);
  snB.position.set(0, 1.08, 1.3); snG.add(snB);
  const snSc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.6, 8), accentMat);
  snSc.rotation.x = Math.PI / 2; snSc.position.set(0, 1.3, 0.9); snG.add(snSc);
  gunGroup.add(snG); gunModels.sniper = snG;

  const smgG = new THREE.Group();
  [-0.72, 0.72].forEach((gx) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.85), accentMat);
    p.position.set(gx, 1.05, 0.88); smgG.add(p);
  });
  gunGroup.add(smgG); gunModels.smg = smgG;

  return { root, bodyGroup, tail: tailGroup, gillPivots, leftLeg, rightLeg, leftArm, rightArm, gunModels, marker, stealthMats };
}

// ===== 10世界パズルワールドの水深判定（プールリゾートの流れるプール＆南国ラグーン！） =====
const POOL_CENTER = { x: 225, z: 0 };
function getWaterInfoAt(wx, wz) {
  if (customGLTFScene) return { inWater: false, bottomY: 0, surfaceY: 0, biome: "custom" };
  // プールリゾートの流れるプール（東側 x=225, z=0、半径 18〜42）
  const pr = Math.hypot(wx - POOL_CENTER.x, wz - POOL_CENTER.z);
  if (pr > 18.0 && pr < 42.0) return { inWater: true, bottomY: -1.5, surfaceY: 0.28, biome: "pool" };
  // 南国リゾートのラグーン（南東 x=185, z=155、半径 28）
  if (Math.hypot(wx - 185, wz - 155) < 28) return { inWater: true, bottomY: -1.6, surfaceY: 0.25, biome: "ocean" };
  // 砂漠のオアシス（西 x=-255, z=-105、半径 20）
  if (Math.hypot(wx + 255, wz + 105) < 20) return { inWater: true, bottomY: -1.2, surfaceY: 0.22, biome: "ocean" };
  return { inWater: false, bottomY: 0, surfaceY: 0, biome: "land" };
}

// ===== オープンワールド構築（320x320：流れるプール＋アマゾン川＋サンゴビーチ＋APEX拠点） =====
const stageGroup = new THREE.Group();
scene.add(stageGroup);
const animatedWaters = [];
const spectators = [];
const movableFloats = [];
const supplyBins = [];
const jumpTowers = [];
let stageColliders = [];
let stageBoxes = [];
let jumpPads = [];
let customGLTFScene = null;
const gltfLoader = new GLTFLoader();

function clearStageObjects() {
  while (stageGroup.children.length > 0) stageGroup.remove(stageGroup.children[0]);
  animatedWaters.length = 0;
  spectators.length = 0;
  movableFloats.length = 0;
  supplyBins.length = 0;
  jumpTowers.length = 0;
  stageColliders = [floorMesh];
  stageBoxes = [];
  jumpPads = [];
}

function addStageBox(x, y, z, w, h, d, color, isWalkableTop = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  stageGroup.add(mesh);
  stageColliders.push(mesh);
  if (!isWalkableTop || h > 1.4) stageBoxes.push({ box: new THREE.Box3().setFromObject(mesh), topY: y + h / 2 });
  return mesh;
}

function addSteppedPlatform(x, z, w, h, d, color, trimColor = 0xffffff) {
  addStageBox(x, h / 2, z, w, h, d, color, true);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.22, d + 0.3), new THREE.MeshStandardMaterial({ color: trimColor }));
  trim.position.set(x, h - 0.08, z);
  stageGroup.add(trim);
  for (let i = 1; i <= 3; i++) {
    const sh = h * (1 - i / 4);
    const off = w / 2 + i * 1.4 - 0.7;
    addStageBox(x - off, sh / 2, z, 1.5, sh, d * 0.72, trimColor, true);
    addStageBox(x + off, sh / 2, z, 1.5, sh, d * 0.72, trimColor, true);
  }
}

function addHillMound(x, z, radius, height, color) {
  const geo = new THREE.SphereGeometry(radius, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  geo.scale(1, height / radius, 1);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
  mesh.position.set(x, 0, z);
  mesh.receiveShadow = true;
  stageGroup.add(mesh);
  stageColliders.push(mesh);
}

function addDuckFloat(x, z, color = 0xffe047, withDuck = true) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.72, 10, 20), new THREE.MeshStandardMaterial({ color, roughness: 0.28 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.72;
  g.add(ring);
  if (withDuck) {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 10), new THREE.MeshStandardMaterial({ color }));
    head.position.set(0, 2.1, 2.0);
    g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.85, 8), new THREE.MeshStandardMaterial({ color: 0xff7b1a }));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 1.98, 2.9);
    g.add(beak);
  }
  stageGroup.add(g);
  stageColliders.push(ring);
  movableFloats.push({ mesh: g, pos: new THREE.Vector3(x, 0, z), vel: new THREE.Vector3(), radius: 2.85, bobPhase: Math.random() * 6, rotSpeed: (Math.random() - 0.5) * 0.6 });
}

// 📦 APEX風 サプライビン（物資ボックス：近づくとシールド＆HP＆ULT回復！）
function addSupplyBin(x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 1.4), new THREE.MeshStandardMaterial({ color: 0x263248, roughness: 0.4 }));
  base.position.y = 0.55;
  g.add(base);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.45, 1.5), new THREE.MeshStandardMaterial({ color: 0x00ccff, emissive: 0x004466, roughness: 0.3 }));
  lid.position.y = 1.28;
  g.add(lid);
  stageGroup.add(g);
  supplyBins.push({ x, z, lid, cooldown: 0 });
}

// 🛫 APEX風 ジャンプタワー（乗ると上空へ急上昇してオープンワールドを滑空！）
function addJumpTower(x, z) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 26, 10), new THREE.MeshStandardMaterial({ color: 0x3b4861 }));
  pole.position.set(x, 13, z);
  stageGroup.add(pole);
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 14), new THREE.MeshStandardMaterial({ color: 0xff3d5a, emissive: 0x440812 }));
  balloon.position.set(x, 28, z);
  stageGroup.add(balloon);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.35, 16), new THREE.MeshStandardMaterial({ color: 0xffe866, emissive: 0x554400 }));
  pad.position.set(x, 0.18, z);
  stageGroup.add(pad);
  jumpTowers.push({ x, z });
}

function addPalmTree(x, z, scale = 1.1) {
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
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2ec46b, side: THREE.DoubleSide });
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

// 🏮 屋台（大型リゾートプール用）
function addFoodStall(x, z, roofColor) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(8, 2.2, 4.5), new THREE.MeshStandardMaterial({ color: 0xf4e3c1, roughness: 0.6 }));
  counter.position.y = 1.1; g.add(counter);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.9, 5.8), new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.4 }));
  roof.position.y = 4.6; g.add(roof);
  [[-3.6, -1.8], [3.6, -1.8], [-3.6, 1.8], [3.6, 1.8]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.5, 8), new THREE.MeshStandardMaterial({ color: 0x8b5a2b }));
    p.position.set(px, 2.25, pz); g.add(p);
  });
  // 可愛い提灯
  [-2.4, 0, 2.4].forEach((lx) => {
    const lan = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe866 }));
    lan.position.set(lx, 3.85, 2.5); g.add(lan);
  });
  stageGroup.add(g);
  stageColliders.push(counter, roof);
  stageBoxes.push({ box: new THREE.Box3().setFromObject(counter), topY: 2.3 });
}

// 🏠 ブラジル風のカラフルな村の家
function addVillageHouse(x, z, wallCol, roofCol, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const body = new THREE.Mesh(new THREE.BoxGeometry(11, 6.5, 9), new THREE.MeshStandardMaterial({ color: wallCol, roughness: 0.65 }));
  body.position.y = 3.25; g.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.5, 3.8, 4), new THREE.MeshStandardMaterial({ color: roofCol, roughness: 0.5 }));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 8.4; g.add(roof);
  stageGroup.add(g);
  stageColliders.push(body, roof);
  stageBoxes.push({ box: new THREE.Box3().setFromObject(body), topY: 6.6 });
}

// ⛱️ リゾート用：ビーチパラソル＆デッキチェア
function addBeachUmbrella(x, z, color, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.4, 8), new THREE.MeshStandardMaterial({ color: 0xfff8e7 }));
  pole.position.y = 2.2; g.add(pole);
  const top = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.35, 12), new THREE.MeshStandardMaterial({ color, roughness: 0.45, side: THREE.DoubleSide }));
  top.position.y = 4.35; g.add(top);
  // 2脚のデッキチェア
  [-1.7, 1.7].forEach((cx) => {
    const chair = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 3.0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
    chair.position.set(cx, 0.45, 0.4); g.add(chair);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 1.2), new THREE.MeshStandardMaterial({ color }));
    back.position.set(cx, 0.92, -0.95); back.rotation.x = 0.65; g.add(back);
  });
  stageGroup.add(g);
}

// 🏕️ リゾート用：ガゼボ（カバナ）
function addResortCabana(x, z, roofColor) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.45, 8.5), new THREE.MeshStandardMaterial({ color: 0xf5deb3, roughness: 0.6 }));
  deck.position.y = 0.22; g.add(deck);
  [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 5.2, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    p.position.set(px, 2.8, pz); g.add(p);
  });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 2.4, 4), new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.45 }));
  roof.rotation.y = Math.PI / 4; roof.position.y = 6.4; g.add(roof);
  stageGroup.add(g);
  stageColliders.push(deck);
}

// 🌺 ハイビスカス＆パステルお花畑クラスター
function addFlowerCluster(x, z, count = 6) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 1), new THREE.MeshStandardMaterial({ color: 0x3bd16f, roughness: 0.8 }));
  bush.scale.set(1.4, 0.65, 1.4); bush.position.y = 0.65; g.add(bush);
  const fCols = [0xff6b9d, 0xffe066, 0xff9f43, 0xc79bff, 0x72efdd];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ color: fCols[i % fCols.length] }));
    fl.position.set(Math.cos(a) * 1.6, 1.25 + (i % 2) * 0.25, Math.sin(a) * 1.6);
    g.add(fl);
  }
  stageGroup.add(g);
}

// 🌳 大自然用：多層ジャングル巨木（つる＆豊かな葉冠）
function addRainforestTree(x, z, scale = 1.0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.9, 17, 8), new THREE.MeshStandardMaterial({ color: 0x6f4518, roughness: 0.9 }));
  trunk.position.y = 8.5; g.add(trunk);
  [[0, 18.5, 0, 8.2, 0x1f7a4c], [-4.2, 16.5, 2.5, 5.5, 0x2da662], [4.0, 16.8, -2.5, 5.8, 0x3bc274]].forEach(([cx, cy, cz, r, col]) => {
    const c = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 }));
    c.scale.set(1.15, 0.72, 1.15); c.position.set(cx, cy, cz); g.add(c);
  });
  // 垂れ下がるつる
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 9, 5), new THREE.MeshStandardMaterial({ color: 0x4ad66d }));
    vine.position.set(Math.cos(a) * 5.2, 11.5, Math.sin(a) * 5.2); g.add(vine);
  }
  stageGroup.add(g);
}

// 🪷 アマゾン川のスイレン（大きな葉＋ピンクの蓮の花）
function addWaterLily(x, z, scale = 1.0) {
  const g = new THREE.Group();
  g.position.set(x, 0.3, z);
  g.scale.setScalar(scale);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.1, 14), new THREE.MeshStandardMaterial({ color: 0x38b000, roughness: 0.6 }));
  g.add(pad);
  const flower = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.9, 7), new THREE.MeshStandardMaterial({ color: 0xff8fab }));
  flower.position.y = 0.5; flower.rotation.x = Math.PI; g.add(flower);
  stageGroup.add(g);
}

// 🪨 苔むした自然の岩＆遠景の山々
function addMossyBoulder(x, z, r = 4.0) {
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: 0x6c7a72, roughness: 0.9 }));
  rock.scale.set(1.3, 0.75, 1.1); rock.position.set(x, r * 0.45, z); stageGroup.add(rock);
  const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.85, 1), new THREE.MeshStandardMaterial({ color: 0x4ea854, roughness: 0.85 }));
  moss.scale.set(1.25, 0.4, 1.05); moss.position.set(x, r * 0.82, z); stageGroup.add(moss);
}

function addDistantMountain(x, z, radius, height, color) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 7), new THREE.MeshStandardMaterial({ color, roughness: 0.92 }));
  m.position.set(x, height / 2 - 2, z);
  stageGroup.add(m);
}

// 🌋 海底火山（噴火口＆マグマ発光！）
const volcanoPos = { x: -115, z: -115 };
function addUnderwaterVolcano(x, z) {
  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 34, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0x3b3336, roughness: 0.85 })
  );
  cone.position.set(x, 12, z);
  stageGroup.add(cone);
  stageColliders.push(cone);

  const magma = new THREE.Mesh(
    new THREE.CircleGeometry(10.5, 16),
    new THREE.MeshBasicMaterial({ color: 0xff3d00 })
  );
  magma.rotation.x = -Math.PI / 2;
  magma.position.set(x, 24.1, z);
  stageGroup.add(magma);
}

function buildOpenWorld() {
  clearStageObjects();
  const meta = MAP_META.puzzle_world;
  scene.background = new THREE.Color(meta.sky);
  scene.fog = new THREE.Fog(meta.fog, 240, 820);
  floorMesh.material.map = createGroundTextureForMap();
  floorMesh.material.needsUpdate = true;

  // 周囲の海＆太陽＆パステル虹＆マシュマロ雲
  const oceanTex = createWaterTexture("#008ec2", "rgba(180,245,255,0.4)", "rgba(255,255,255,0.3)");
  oceanTex.repeat.set(42, 42);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.15 }));
  ocean.rotation.x = -Math.PI / 2; ocean.position.y = -1.5; stageGroup.add(ocean);
  animatedWaters.push({ type: "scroll", tex: oceanTex, vx: 0.05, vy: 0.04 });

  const sun = new THREE.Mesh(new THREE.SphereGeometry(18, 14, 14), new THREE.MeshBasicMaterial({ color: 0xfff5b8 }));
  sun.position.set(260, 190, -290); stageGroup.add(sun);

  const rainbowCols = [0xff8fab, 0xffc875, 0xfff085, 0x8ef5a8, 0x8ae3ff, 0xc79bff];
  rainbowCols.forEach((col, i) => {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(280 - i * 5.5, 2.8, 6, 42, Math.PI), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5 }));
    arc.position.set(0, 0, -330); stageGroup.add(arc);
  });
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 });
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const ang = (i / 16) * Math.PI * 2;
    cg.position.set(Math.cos(ang) * 290, 74 + (i % 4) * 16, Math.sin(ang) * 290);
    for (let j = 0; j < 3; j++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(11 + j * 3, 10, 8), cloudMat);
      m.position.set((j - 1) * 11, (j % 2) * 3.5, 0); cg.add(m);
    }
    stageGroup.add(cg);
  }

  if (customGLTFScene) {
    hudStageName.textContent = config.customStageName || "BLENDER OPEN WORLD";
    const clone = customGLTFScene.clone(true);
    clone.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; stageColliders.push(c); } });
    stageGroup.add(clone);
    return;
  }

  hudStageName.textContent = meta.name;

  // ===== ① 🏔️ 中央に大きな山脈の世界（中心 r < 92・冠雪アルプス連峰＋峠道！） =====
  [[42, -32, 34, 42], [-56, -24, 30, 38], [50, 42, 32, 36], [-48, 48, 28, 34], [24, 6, 22, 26]].forEach(([mx, mz, r, h]) => {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), new THREE.MeshStandardMaterial({ color: 0x6b7f78, roughness: 0.88 }));
    peak.position.set(mx, h / 2, mz); stageGroup.add(peak);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.44, h * 0.42, 7), new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.5 }));
    cap.position.set(mx, h * 0.8, mz); stageGroup.add(cap);
  });
  addSteppedPlatform(0, 0, 22, 3.0, 22, 0x8ea39a, 0xffe866);

  // ===== ② 🍁 紅葉の世界（北：もみじ林＆朱色の鳥居！） =====
  const mapleCols = [0xe63946, 0xf77f00, 0xfcbf49, 0xd62828];
  for (let i = 0; i < 16; i++) {
    const mx = -95 + (i % 4) * 58 + (i % 2) * 14, mz = -145 - Math.floor(i / 4) * 48;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 10, 6), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
    tr.position.set(mx, 5, mz); stageGroup.add(tr);
    const lf = new THREE.Mesh(new THREE.DodecahedronGeometry(6.5, 0), new THREE.MeshStandardMaterial({ color: mapleCols[i % 4], roughness: 0.7 }));
    lf.position.set(mx, 12, mz); stageGroup.add(lf);
  }
  // 朱色の鳥居ゲート
  [[-35, -210], [20, -270]].forEach(([tx, tz]) => {
    const tMat = new THREE.MeshStandardMaterial({ color: 0xd62828 });
    [-6, 6].forEach((ox) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 13, 8), tMat); p.position.set(tx + ox, 6.5, tz); stageGroup.add(p); });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(16.5, 1.5, 1.6), tMat); bar.position.set(tx, 12.8, tz); stageGroup.add(bar);
  });

  // ===== ③ 🌿 ジャングルの世界（北北東：多層ジャングル巨木・遺跡・苔岩） =====
  for (let i = 0; i < 14; i++) {
    const a = ((-58 + (i % 5) * 8.5) * Math.PI) / 180;
    const r = 135 + Math.floor(i / 5) * 68;
    addRainforestTree(Math.cos(a) * r, Math.sin(a) * r, 0.95 + (i % 3) * 0.2);
  }
  addSteppedPlatform(165, -175, 24, 4.5, 22, 0x7b8a78, 0x95d5b2);
  addMossyBoulder(125, -135, 5.5); addMossyBoulder(210, -225, 6.5);

  // ===== ④ 🌊 プールリゾートの世界（東：流れるプール・浮き輪・屋台・パラソル・スライダー） =====
  const poolTex = createWaterTexture("rgba(12, 168, 224, 0.55)", "rgba(215, 252, 255, 0.78)", "rgba(255, 255, 255, 0.6)");
  poolTex.repeat.set(10, 10);
  const poolGeo = new THREE.RingGeometry(18.0, 42.0, 48, 8);
  poolGeo.rotateX(-Math.PI / 2);
  const poolWater = new THREE.Mesh(poolGeo, new THREE.MeshStandardMaterial({ map: poolTex, color: 0x3ad6ff, transparent: true, opacity: 0.62, roughness: 0.06, depthWrite: false }));
  poolWater.position.set(POOL_CENTER.x, 0.28, POOL_CENTER.z); stageGroup.add(poolWater);
  animatedWaters.push({ type: "ring", mesh: poolWater, geo: poolGeo, speed: -0.1 });
  addDuckFloat(POOL_CENTER.x - 24, POOL_CENTER.z - 16, 0xffe047, true);
  addDuckFloat(POOL_CENTER.x + 24, POOL_CENTER.z + 16, 0xff85b8, true);
  addDuckFloat(POOL_CENTER.x + 26, POOL_CENTER.z - 14, 0x4ff27c, false);
  addDuckFloat(POOL_CENTER.x - 26, POOL_CENTER.z + 14, 0x4cc9f0, false);
  addSteppedPlatform(POOL_CENTER.x, POOL_CENTER.z, 12, 2.2, 12, 0xf7d794, 0xff85a2);
  addFoodStall(225, -62, 0xff4f94); addFoodStall(265, -56, 0x00ccff);
  addBeachUmbrella(170, -24, 0xff6b9d, 0.3); addBeachUmbrella(170, 24, 0xffe066, -0.3);
  addResortCabana(272, 48, 0x72efdd);
  addPalmTree(180, -50, 1.4); addPalmTree(275, -25, 1.5); addPalmTree(265, 65, 1.4);

  // ===== ⑤ 🌺 南国リゾートの世界（南東：ラグーン・ヤシの木・パラソル・コテージ・ハイビスカス） =====
  const lagTex = createWaterTexture("rgba(10, 162, 215, 0.55)", "rgba(200, 250, 255, 0.65)", "rgba(255, 255, 255, 0.45)");
  lagTex.repeat.set(6, 6);
  const lagMesh = new THREE.Mesh(new THREE.CircleGeometry(28, 28), new THREE.MeshStandardMaterial({ map: lagTex, transparent: true, opacity: 0.62, depthWrite: false }));
  lagMesh.rotation.x = -Math.PI / 2; lagMesh.position.set(185, 0.25, 155); stageGroup.add(lagMesh);
  animatedWaters.push({ type: "scroll", tex: lagTex, vx: 0.05, vy: 0.04 });
  [[145, 115], [225, 130], [235, 195], [150, 210], [275, 175]].forEach(([px, pz], i) => {
    addPalmTree(px, pz, 1.45);
    if (i % 2 === 0) addBeachUmbrella(px + 12, pz - 10, [0xff6b9d, 0xffe066, 0x4cc9f0][i % 3], i);
    addFlowerCluster(px - 10, pz + 10, 6);
  });
  addResortCabana(145, 175, 0xff8fab);
  addVillageHouse(230, 215, 0xf7e1b5, 0xd4a373, 0.5);

  // ===== ⑥ 🏙️ 都市の世界（南：カラフルパステル高層ビル群＆ネオン広場！） =====
  const bCols = [0x8ecae6, 0xffafcc, 0xc79bff, 0xffe066, 0x72efdd, 0xb8c4d4];
  [
    [-40, 185, 16, 28, 16], [10, 195, 18, 36, 18], [62, 180, 16, 24, 16],
    [-25, 255, 20, 42, 18], [35, 265, 18, 32, 18], [92, 245, 16, 38, 16],
    [-5, 315, 22, 48, 20], [55, 315, 18, 34, 18],
  ].forEach(([bx, bz, w, h, d], i) => {
    addStageBox(bx, h / 2, bz, w, h, d, bCols[i % bCols.length], true);
    const roofGlow = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.8, d + 0.6), new THREE.MeshBasicMaterial({ color: 0xffe866 }));
    roofGlow.position.set(bx, h + 0.4, bz); stageGroup.add(roofGlow);
  });

  // ===== ⑦ ❄️ 雪の世界（南南西：雪山・かまくら・雪だるま・雪の針葉樹！） =====
  addHillMound(-145, 205, 28, 8.5, 0xf2faff);
  addHillMound(-205, 255, 24, 7.5, 0xe8f6ff);
  for (let i = 0; i < 12; i++) {
    const sx = -95 - (i % 4) * 42, sz = 145 + Math.floor(i / 4) * 58;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 6, 6), new THREE.MeshStandardMaterial({ color: 0x6b4c35 }));
    tr.position.set(sx, 3, sz); stageGroup.add(tr);
    const pine = new THREE.Mesh(new THREE.ConeGeometry(4.5, 12, 7), new THREE.MeshStandardMaterial({ color: 0xdff4ff, roughness: 0.5 }));
    pine.position.set(sx, 10, sz); stageGroup.add(pine);
  }
  // 可愛い雪だるま＆かまくら
  [[-120, 175], [-175, 235]].forEach(([sx, sz]) => {
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff })); b1.position.set(sx, 2.2, sz); stageGroup.add(b1);
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff })); b2.position.set(sx, 5.2, sz); stageGroup.add(b2);
  });

  // ===== ⑧ 🌸 桜の世界（西南西：満開の桜並木＆和風あずまや＆ピンクのお花畑！） =====
  for (let i = 0; i < 16; i++) {
    const a = ((144 + (i % 4) * 9) * Math.PI) / 180;
    const r = 135 + Math.floor(i / 4) * 52;
    const sx = Math.cos(a) * r, sz = Math.sin(a) * r;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.2, 9, 6), new THREE.MeshStandardMaterial({ color: 0x6d4c41 }));
    tr.position.set(sx, 4.5, sz); stageGroup.add(tr);
    const bl = new THREE.Mesh(new THREE.DodecahedronGeometry(6.8, 0), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xffb3d1 : 0xff8fab, roughness: 0.6 }));
    bl.position.set(sx, 11.5, sz); stageGroup.add(bl);
  }
  addResortCabana(-225, 75, 0xff8fab);
  addFlowerCluster(-175, 55, 7); addFlowerCluster(-255, 110, 7);

  // ===== ⑨ 🏜️ 砂漠の世界（西北西：黄金ピラミッド・砂丘・サボテン・オアシス！） =====
  [[-215, -45, 22, 26], [-275, -145, 26, 30]].forEach(([px, pz, r, h]) => {
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(r, h, 4), new THREE.MeshStandardMaterial({ color: 0xe9c46a, roughness: 0.8 }));
    pyr.rotation.y = Math.PI / 4; pyr.position.set(px, h / 2, pz); stageGroup.add(pyr);
    stageColliders.push(pyr);
  });
  const oas = new THREE.Mesh(new THREE.CircleGeometry(20, 22), new THREE.MeshStandardMaterial({ color: 0x2ec4b6, transparent: true, opacity: 0.68, depthWrite: false }));
  oas.rotation.x = -Math.PI / 2; oas.position.set(-255, 0.22, -105); stageGroup.add(oas);
  addPalmTree(-238, -110, 1.3); addPalmTree(-270, -98, 1.2);
  for (let i = 0; i < 10; i++) {
    const cx = -155 - (i % 4) * 44, cz = -25 - Math.floor(i / 4) * 48;
    const cac = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 6.5, 7), new THREE.MeshStandardMaterial({ color: 0x3a9d5d }));
    cac.position.set(cx, 3.25, cz); stageGroup.add(cac);
  }

  // ===== ⑩ 🤠 荒野の世界（北北西：赤岩メサ・大峡谷の岩山・西部劇ハウス！） =====
  [[-155, -175, 22, 12, 18], [-215, -235, 28, 16, 22], [-115, -255, 20, 10, 16]].forEach(([mx, mz, w, h, d]) => {
    addStageBox(mx, h / 2, mz, w, h, d, 0xc25934, true);
  });
  addVillageHouse(-185, -195, 0xc98a5b, 0x7f4f24, 0.4);
  addMossyBoulder(-135, -155, 5.5);

  // 応援ウーパールーパー（中央山脈テラス）
  for (let i = 0; i < 6; i++) {
    const sp = createAxolotlMesh(AXOLOTL_SKINS[i % AXOLOTL_SKINS.length], true);
    sp.root.position.set(-10 + i * 4, 3.1, 0); stageGroup.add(sp.root);
    spectators.push({ mesh: sp.root, baseY: 3.1, phase: i });
  }

  // 📦 サプライビン（16個：全10世界に配置！）
  [
    [0, -180], [160, -160], [260, 0], [180, 180], [0, 200],
    [-160, 180], [-250, 60], [-240, -90], [-160, -190], [60, -60],
    [-60, 60], [80, 80], [-80, -80], [140, 20], [-140, -20], [20, 130],
  ].forEach(([bx, bz]) => addSupplyBin(bx, bz));

  // 🛫 ジャンプタワー（10基：各世界から空へ大滑空！）
  [
    [0, -280], [220, -220], [310, 0], [230, 220], [0, 290],
    [-210, 230], [-300, 80], [-290, -110], [-210, -250], [0, 75],
  ].forEach(([jx, jz]) => addJumpTower(jx, jz));
}

// ===== 🔴 APEX風 収縮リング =====
const ringState = { active: false, radius: 345, minRadius: 22, shrinkSpeed: 1.85, mesh: null };
function setupRing() {
  if (ringState.mesh) scene.remove(ringState.mesh);
  ringState.active = config.rule === "br";
  ringState.radius = 345;
  if (!ringState.active) return;
  const geo = new THREE.CylinderGeometry(1, 1, 65, 64, 1, true);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff2e55, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
  ringState.mesh = new THREE.Mesh(geo, mat);
  ringState.mesh.position.y = 32.5;
  ringState.mesh.scale.set(ringState.radius, 1, ringState.radius);
  scene.add(ringState.mesh);
}

// ===== 🚃 マルチ・手漕ぎトロッコ大横断（端から端まで4路線 × 各6関門！） =====
const towerGroup = new THREE.Group();
scene.add(towerGroup);
const towerState = {
  active: false,
  carts: [],
  completedTeam0: 0,
  completedTeam1: 0,
  totalCarts: 4,
};

const RAILWAY_DEFS = [
  // 🍁 紅葉の世界 (2コース)
  { name: "1号線（紅葉・西縦断）", color: 0xe63946, hexStr: "#e63946", pts: [[-110, -325], [-55, -245], [-20, -145], [-18, -35], [-15, 65], [15, 165], [55, 255], [90, 325]] },
  { name: "2号線（紅葉・鳥居エクスプレス）", color: 0xf77f00, hexStr: "#f77f00", pts: [[-155, -305], [-75, -265], [5, -230], [75, -210], [145, -155], [215, -95], [305, -55]] },
  // 🌿 ジャングルの世界 (2コース)
  { name: "3号線（ジャングル・巨木横断）", color: 0x2ec46b, hexStr: "#2ec46b", pts: [[155, -325], [185, -225], [295, -135], [305, 5], [265, 135], [155, 225], [5, 265], [-145, 315]] },
  { name: "4号線（ジャングル遺跡→雪）", color: 0x52b788, hexStr: "#52b788", pts: [[95, -325], [135, -220], [110, -110], [55, -20], [15, 85], [-45, 185], [-115, 285]] },
  // 🌊 プールリゾートの世界 (2コース)
  { name: "5号線（プール北・屋台通り）", color: 0x3ad6ff, hexStr: "#3ad6ff", pts: [[-315, -120], [-200, -115], [-95, -105], [35, -100], [155, -88], [265, -82], [328, -70]] },
  { name: "6号線（プール外周グランド）", color: 0x00b4d8, hexStr: "#00b4d8", pts: [[245, -275], [295, -175], [318, -55], [322, 45], [285, 155], [215, 245], [135, 310]] },
  // 🌺 南国リゾートの世界 (2コース)
  { name: "7号線（南国ビーチ→砂漠）", color: 0xff8fab, hexStr: "#ff8fab", pts: [[-325, -95], [-235, -35], [-185, 65], [-115, 145], [-20, 140], [115, 130], [235, 115], [325, 85]] },
  { name: "8号線（南国コテージ→紅葉）", color: 0xffb703, hexStr: "#ffb703", pts: [[295, 215], [225, 195], [145, 110], [95, 10], [85, -105], [55, -215], [15, -320]] },
  // 🏙️ 都市の世界 (2コース)
  { name: "9号線（都市メインストリート）", color: 0x8ecae6, hexStr: "#8ecae6", pts: [[-195, 285], [-95, 235], [-5, 215], [85, 225], [175, 245], [255, 255]] },
  { name: "10号線（都市ビル街→北山脈）", color: 0xc79bff, hexStr: "#c79bff", pts: [[135, 325], [85, 225], [40, 125], [25, 20], [15, -85], [-25, -195], [-65, -315]] },
  // ❄️ 雪の世界 (2コース)
  { name: "11号線（雪山ゲレンデ横断）", color: 0xa8e0ff, hexStr: "#a8e0ff", pts: [[-265, 245], [-175, 215], [-95, 195], [-5, 170], [95, 165], [195, 185], [285, 165]] },
  { name: "12号線（雪だるま→ジャングル）", color: 0x72efdd, hexStr: "#72efdd", pts: [[-185, 315], [-135, 215], [-85, 115], [-45, 15], [35, -75], [125, -165], [215, -265]] },
  // 🌸 桜の世界 (2コース)
  { name: "13号線（満開桜並木ライン）", color: 0xff9ec4, hexStr: "#ff9ec4", pts: [[-325, 115], [-235, 95], [-145, 75], [-55, 75], [45, 80], [155, 75], [295, 65]] },
  { name: "14号線（桜あずまや→東リゾート）", color: 0xff6b9d, hexStr: "#ff6b9d", pts: [[-315, 175], [-215, 125], [-125, 55], [-65, -25], [25, -65], [135, -65], [295, -45]] },
  // 🏜️ 砂漠の世界 (2コース)
  { name: "15号線（黄金ピラミッド横断）", color: 0xffe866, hexStr: "#ffe866", pts: [[-325, -35], [-235, -20], [-145, -10], [-65, 10], [45, 15], [150, 25], [315, 25]] },
  { name: "16号線（オアシス→南都市）", color: 0xf4a261, hexStr: "#f4a261", pts: [[-315, -165], [-225, -95], [-155, 5], [-95, 105], [-35, 205], [25, 315]] },
  // 🤠 荒野の世界 (1コース)
  { name: "17号線（荒野・赤岩メサ横断）", color: 0xd96b38, hexStr: "#d96b38", pts: [[-295, -225], [-210, -275], [-65, -295], [75, -285], [175, -150], [115, -45], [55, 60], [-145, 175], [-275, 235]] },
  // 🏔️ 中央大山脈の世界 (1コース)
  { name: "18号線（中央大山脈エクスプレス）", color: 0x4ff27c, hexStr: "#4ff27c", pts: [[-295, -285], [-185, -175], [-85, -85], [0, 0], [85, 85], [185, 175], [285, 285]] },
];
const GATE_PROGS = [-0.72, -0.44, -0.16, 0.16, 0.44, 0.72]; // 各路線に6つの関門（次の線路への移り変わりゲート！）

function getCartCurvePos(cart, prog) {
  const t = Math.max(0, Math.min(1, (prog + 1) / 2));
  const p = cart.curve.getPoint(t);
  return { x: p.x, z: p.z };
}

function getTowerSurfaceY(x, z) {
  let surfY = 0;
  raycaster.set(new THREE.Vector3(x, 60, z), DOWN_VEC);
  raycaster.far = 90;
  const hits = raycaster.intersectObjects(stageColliders, false);
  for (const h of hits) {
    if (h.point.y > surfY) surfY = h.point.y;
  }
  return surfY;
}

function setupTowerForMatch() {
  while (towerGroup.children.length > 0) towerGroup.remove(towerGroup.children[0]);
  towerState.active = config.rule === "tower";
  towerState.carts = [];
  towerState.completedTeam0 = 0;
  towerState.completedTeam1 = 0;
  const activeDefs = RAILWAY_DEFS.slice(0, Math.max(1, Math.min(RAILWAY_DEFS.length, config.courseCount || 18)));
  towerState.totalCarts = activeDefs.length;
  if (!towerState.active) return;

  scene.updateMatrixWorld(true);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.6 });
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x3b4252, metalness: 0.6, roughness: 0.35 });
  const sleeperMatrices = [];
  const dummy = new THREE.Object3D();

  activeDefs.forEach((def, idx) => {
    const curve = new THREE.CatmullRomCurve3(def.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const leftPts = [], rightPts = [];
    const steps = 44;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = curve.getPoint(t);
      const pNext = curve.getPoint(Math.min(1, t + 0.015));
      const sy = getTowerSurfaceY(p.x, p.z);
      const dx = pNext.x - p.x, dz = pNext.z - p.z;
      const len = Math.max(0.001, Math.hypot(dx, dz));
      const nx = -dz / len, nz = dx / len;
      leftPts.push(new THREE.Vector3(p.x + nx * 1.15, sy + 0.2, p.z + nz * 1.15));
      rightPts.push(new THREE.Vector3(p.x - nx * 1.15, sy + 0.2, p.z - nz * 1.15));
      dummy.position.set(p.x, sy + 0.08, p.z);
      dummy.rotation.set(0, Math.atan2(dx, dz), 0);
      dummy.updateMatrix();
      sleeperMatrices.push(dummy.matrix.clone());
    }
    const railMat = new THREE.MeshStandardMaterial({ color: def.color, metalness: 0.4, roughness: 0.38 });
    towerGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftPts), 54, 0.14, 4, false), railMat));
    towerGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightPts), 54, 0.14, 4, false), railMat));

    // 🚧 6つの関門（次の線路へ移り替わるポイント切替アーチ！）
    const gates = GATE_PROGS.map((gp, gIdx) => {
      const t = (gp + 1) / 2;
      const p = curve.getPoint(t);
      const pNext = curve.getPoint(Math.min(1, t + 0.01));
      const sy = getTowerSurfaceY(p.x, p.z);
      const yaw = Math.atan2(pNext.x - p.x, pNext.z - p.z);
      const gg = new THREE.Group();
      gg.position.set(p.x, sy, p.z);
      gg.rotation.y = yaw;
      const gateMat = new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.35 });
      [-3.1, 3.1].forEach((ox) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 6.2, 8), gateMat);
        col.position.set(ox, 3.1, 0); gg.add(col);
      });
      const arch = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.85, 0.9), gateMat);
      arch.position.set(0, 6.2, 0); gg.add(arch);
      // 次の線路への分岐切替ポイント（転轍機レバー）
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 2.8), new THREE.MeshStandardMaterial({ color: 0xffe866 }));
      sw.position.set(3.8, 0.7, 0); sw.rotation.y = 0.35; gg.add(sw);
      towerGroup.add(gg);
      return { prog: gp, index: gIdx + 1, passedBy: -1, mat: gateMat };
    });

    // 🚃 手漕ぎトロッコ本体
    const mover = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.42, 5.2), woodMat);
    deck.position.y = 0.62; mover.add(deck);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.22, 5.45), new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.3 }));
    rim.position.y = 0.84; mover.add(rim);
    const wheels = [];
    [[-1.25, -1.6], [1.25, -1.6], [-1.25, 1.6], [1.25, 1.6]].forEach(([wx, wz]) => {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 10), darkIron);
      wh.rotation.z = Math.PI / 2; wh.position.set(wx, 0.42, wz); mover.add(wh); wheels.push(wh);
    });
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 1.25, 8), darkIron);
    stand.position.set(0, 1.4, 0); mover.add(stand);
    const leverGroup = new THREE.Group();
    leverGroup.position.set(0, 1.98, 0);
    leverGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 2.3), new THREE.MeshStandardMaterial({ color: 0xff597b })));
    [-1.1, 1.1].forEach((hz) => {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.35, 8), new THREE.MeshStandardMaterial({ color: 0xffe866 }));
      handle.rotation.z = Math.PI / 2; handle.position.set(0, 0.08, hz); leverGroup.add(handle);
    });
    mover.add(leverGroup);
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.75), new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.8 }));
    beacon.position.y = 3.4; mover.add(beacon);

    const startPt = curve.getPoint(0.5);
    const nextPt = curve.getPoint(0.51);
    const sy = getTowerSurfaceY(startPt.x, startPt.z);
    const yaw = Math.atan2(nextPt.x - startPt.x, nextPt.z - startPt.z);
    mover.position.set(startPt.x, sy, startPt.z);
    mover.rotation.y = yaw;
    towerGroup.add(mover);

    towerState.carts.push({
      id: idx, name: def.name, color: def.color, hexStr: def.hexStr, curve,
      progress: 0, x: startPt.x, y: sy, z: startPt.z, yaw,
      riderTeam: -1, idleTimer: 0, completedBy: -1, gates,
      mover, beaconMesh: beacon, rimMesh: rim, leverGroup, wheels, pumpPhase: 0,
    });
  });

  // 全コースの枕木を1つのInstancedMeshにまとめて超軽量60FPS描画！
  if (sleeperMatrices.length > 0) {
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.0, 0.14, 0.55), sleeperMat, sleeperMatrices.length);
    sleeperMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    towerGroup.add(inst);
  }
}

function updateTower(dt) {
  if (!towerState.active || state !== "playing") return;
  for (const cart of towerState.carts) {
    if (cart.completedBy !== -1) {
      cart.beaconMesh.rotation.y += dt * 4.0;
      continue;
    }
    let c0 = 0, c1 = 0;
    for (const f of fighters) {
      if (!f.alive || f.pumpingCartIdx !== cart.id) continue;
      if (f.team === 0) c0++; else c1++;
    }
    let dp = 0;
    if (c0 > 0 && c1 > 0) { cart.riderTeam = 2; cart.idleTimer = 0; }
    else if (c0 > 0) { cart.riderTeam = 0; cart.idleTimer = 0; dp = 0.022 * (1 + Math.min(2, c0 - 1) * 0.2) * dt; }
    else if (c1 > 0) { cart.riderTeam = 1; cart.idleTimer = 0; dp = -0.022 * (1 + Math.min(2, c1 - 1) * 0.2) * dt; }
    else {
      cart.riderTeam = -1; cart.idleTimer += dt;
      if (cart.idleTimer > 4.0 && Math.abs(cart.progress) > 0.005) dp = -Math.sign(cart.progress) * 0.008 * dt;
    }

    const col = cart.riderTeam === 0 ? AXOLOTL_SKINS[config.p1Skin].accentHex
      : cart.riderTeam === 1 ? AXOLOTL_SKINS[config.p2Skin].accentHex
      : cart.riderTeam === 2 ? (Math.floor(elapsed * 8) % 2 === 0 ? 0xffffff : 0xffaa00)
      : cart.color;
    cart.beaconMesh.material.color.setHex(col);
    cart.beaconMesh.material.emissive.setHex(col);
    cart.rimMesh.material.color.setHex(col);
    cart.rimMesh.material.emissive.setHex(col);

    const prevProg = cart.progress;
    cart.progress = Math.max(-1, Math.min(1, cart.progress + dp));
    const pt = getCartCurvePos(cart, cart.progress);
    const ptAhead = getCartCurvePos(cart, Math.min(1, cart.progress + 0.01));
    const nextY = getTowerSurfaceY(pt.x, pt.z);
    const moveDist = Math.hypot(pt.x - cart.x, pt.z - cart.z);
    cart.x = pt.x; cart.y = nextY; cart.z = pt.z;
    cart.yaw = Math.atan2(ptAhead.x - pt.x, ptAhead.z - pt.z);
    cart.mover.position.set(pt.x, nextY, pt.z);
    cart.mover.rotation.y = cart.yaw;
    cart.beaconMesh.rotation.y += dt * (dp !== 0 ? 6.0 : 2.2);

    // 🚧 関門（次の線路への移り変わり）通過チェック！
    for (const g of cart.gates) {
      const crossedPos = prevProg < g.prog && cart.progress >= g.prog;
      const crossedNeg = prevProg > g.prog && cart.progress <= g.prog;
      if ((crossedPos && cart.riderTeam === 0 && g.passedBy !== 0) || (crossedNeg && cart.riderTeam === 1 && g.passedBy !== 1)) {
        g.passedBy = cart.riderTeam;
        const gCol = cart.riderTeam === 0 ? AXOLOTL_SKINS[config.p1Skin].accentHex : AXOLOTL_SKINS[config.p2Skin].accentHex;
        g.mat.color.setHex(gCol); g.mat.emissive.setHex(gCol);
        if (fighters[0]?.pumpingCartIdx === cart.id) {
          window.soundFX?.chargeReady();
          showTempBanner(`🚧 ${cart.name} 第${g.index}関門 突破！`, "次の線路へ移り替わった！");
        }
      }
    }

    if (c0 > 0 || c1 > 0) {
      cart.pumpPhase += dt * 7.5;
      cart.leverGroup.rotation.x = Math.sin(cart.pumpPhase) * 0.45;
    } else {
      cart.leverGroup.rotation.x *= Math.pow(0.05, dt);
    }
    const wheelSpin = Math.sign(dp || 1) * moveDist * 2.2;
    for (const wh of cart.wheels) wh.rotation.x += wheelSpin;

    // 🎉 トロッコ完走チェック！
    if (cart.progress >= 0.995 || cart.progress <= -0.995) {
      cart.completedBy = cart.progress >= 0.995 ? 0 : 1;
      if (cart.completedBy === 0) towerState.completedTeam0++;
      else towerState.completedTeam1++;
      const winCol = cart.completedBy === 0 ? AXOLOTL_SKINS[config.p1Skin].accentHex : AXOLOTL_SKINS[config.p2Skin].accentHex;
      cart.beaconMesh.material.color.setHex(winCol); cart.beaconMesh.material.emissive.setHex(winCol);
      cart.rimMesh.material.color.setHex(winCol); cart.rimMesh.material.emissive.setHex(winCol);
      for (const f of fighters) if (f.pumpingCartIdx === cart.id) { f.pumpingCartIdx = -1; f.cartLeaveCd = 1.0; }
      window.soundFX?.win();
      showTempBanner(`🎉 ${cart.name} 完走！`, `${cart.completedBy === 0 ? "味方" : "敵"} +1本！（味方 ${towerState.completedTeam0} - ${towerState.completedTeam1} 敵）`);
    }
  }

  // 全部のトロッコが終わったら勝敗決定！
  if (towerState.completedTeam0 + towerState.completedTeam1 >= towerState.totalCarts) {
    state = "finish"; stateTimer = 1.8;
    showBanner("全トロッコ完走！", `味方 ${towerState.completedTeam0}本 vs 敵 ${towerState.completedTeam1}本`);
    window.soundFX?.win();
  }
}

// ===== 5種のカラー別ウルトエンティティ =====
let fans3D = [], homingBombs3D = [], poisonPools3D = [], sushis3D = [];

function createFanMesh(colorHex) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 1.9, 10), new THREE.MeshStandardMaterial({ color: 0xdbe4f0 }));
  pole.position.y = 0.95; g.add(pole);
  const cage = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.12, 8, 22), new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.3 }));
  cage.position.set(0, 2.0, 0); g.add(cage);
  const blades = new THREE.Group(); blades.position.set(0, 2.0, 0);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.15, 0.08), new THREE.MeshStandardMaterial({ color: colorHex }));
    const a = (i / 4) * Math.PI * 2;
    b.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0); b.rotation.z = a + Math.PI / 2;
    blades.add(b);
  }
  g.add(blades);
  return { root: g, blades };
}

function createHomingBombMesh(colorHex) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.65, 14, 12), new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.35 }));
  body.position.y = 0.72; g.add(body);
  return g;
}

function createGiantSushiMesh() {
  const g = new THREE.Group();
  const rice = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 3.6), new THREE.MeshStandardMaterial({ color: 0xfffdf5 }));
  rice.position.y = 0.6; g.add(rice);
  const neta = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.58, 4.1), new THREE.MeshStandardMaterial({ color: 0xff7714 }));
  neta.position.y = 1.35; g.add(neta);
  const nori = new THREE.Mesh(new THREE.BoxGeometry(2.72, 1.45, 0.85), new THREE.MeshStandardMaterial({ color: 0x151820 }));
  nori.position.y = 0.9; g.add(nori);
  return g;
}

// ===== 3D 弾丸メッシュ（インク廃止・本格弾丸！） =====
const raycaster = new THREE.Raycaster();
const DOWN_VEC = new THREE.Vector3(0, -1, 0);
const UP_VEC = new THREE.Vector3(0, 1, 0);

function createBulletMesh(weaponId, accentHex) {
  const g = new THREE.Group();
  const isSniper = weaponId === "sniper";
  const r = isSniper ? 0.11 : weaponId === "shotgun" ? 0.08 : 0.095;
  const bodyLen = isSniper ? 0.75 : weaponId === "shotgun" ? 0.28 : 0.42;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, bodyLen, 8), new THREE.MeshStandardMaterial({ color: 0xf5c84c, metalness: 0.75, roughness: 0.25 })));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(r, bodyLen * 0.65, 8), new THREE.MeshStandardMaterial({ color: 0xd97a2b, metalness: 0.8, roughness: 0.2 }));
  tip.position.y = bodyLen * 0.825; g.add(tip);
  const trailLen = isSniper ? 2.2 : 0.85;
  const trail = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, 0.01, trailLen, 6), new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.85 }));
  trail.position.y = -(bodyLen * 0.5 + trailLen * 0.5); g.add(trail);
  return g;
}

// ===== ファイター（APEX EVOシールド・スライディング・ウルト・二足歩行） =====
class Fighter {
  constructor({ id, team, name, shortTag, isPlayer, skin, weaponId, spawnPos }) {
    this.id = id; this.team = team; this.name = name; this.shortTag = shortTag;
    this.isPlayer = isPlayer; this.skin = skin; this.spawnPos = spawnPos.clone();

    this.meshObj = createAxolotlMesh(skin, false);
    if (this.meshObj.marker) {
      this.meshObj.marker.material.color.setHex(team === 0 ? 0x4ff27c : 0xff2e55);
    }
    scene.add(this.meshObj.root);

    this.pos = spawnPos.clone();
    this.vel = new THREE.Vector3();
    this.yaw = team === 0 ? -Math.PI / 2 : Math.PI / 2;
    this.pitch = -0.08;
    this.onGround = true;

    const buffs = isPlayer ? getPlayerBuffs() : { atk: 1, hp: 0, spd: 1, shd: 0, sp: 1, rel: 1 };
    this.buffs = buffs;
    this.maxHp = BASE_HP + buffs.hp;
    this.hp = this.maxHp;
    this.maxShield = 75 + buffs.shd; // EVOシールド（ダメージを与えると最大125へ進化！）
    this.shield = this.maxShield;
    this.damageDealt = 0;

    this.special = 0;
    this.alive = true;
    this.respawnTimer = 0;
    this.invulnTimer = 2.0;
    this.streak = 0;
    this.awakeLevel = 0;
    this.awakeTimer = 0;

    this.weapon = WEAPONS[weaponId] || WEAPONS.ar;
    this.ammo = this.weapon.magSize;
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.bombCooldown = 0;
    this.healCooldown = 0;
    this.chargeRatio = 0;
    this.isCharging = false;
    this.sniperLockTimer = 0;
    this.slideTimer = 0;
    this.slideCd = 0;
    this.stealthDelay = 0;
    this.stealthTimer = 0;
    this.poisonModeTimer = 0;
    this.poisonedTimer = 0;
    this.poisonAttacker = null;
    this.sushiModeTimer = 0;
    this.sushiCooldown = 0;
    this.dualToggle = 1;
    this.wasInWater = false;
    this.wasOnTower = false;
    this.pumpingCartIdx = -1;
    this.assignedCartIdx = id % 4;
    this.cartLeaveCd = 0;

    this.kills = 0;
    this.deaths = 0;

    this.aiGoal = new THREE.Vector3((Math.random() - 0.5) * 160, 0, (Math.random() - 0.5) * 160);
    this.aiGoalTimer = 2 + Math.random() * 2;
    this.aiStrafe = Math.random() < 0.5 ? 1 : -1;

    this.updateWeaponVisibility();
    this.syncMesh();
  }

  updateWeaponVisibility() {
    for (const [wid, m] of Object.entries(this.meshObj.gunModels)) m.visible = wid === this.weapon.id;
    if (this.weapon.id === "smg") {
      this.meshObj.leftArm.position.set(-0.62, 1.1, 0.45); this.meshObj.leftArm.rotation.set(Math.PI / 2, 0, 0);
      this.meshObj.rightArm.position.set(0.62, 1.1, 0.45); this.meshObj.rightArm.rotation.set(Math.PI / 2, 0, 0);
    } else {
      this.meshObj.leftArm.position.set(-0.34, 1.1, 0.56); this.meshObj.leftArm.rotation.set(Math.PI / 2, 0.42, 0);
      this.meshObj.rightArm.position.set(0.34, 1.1, 0.56); this.meshObj.rightArm.rotation.set(Math.PI / 2, -0.42, 0);
    }
  }

  respawn() {
    if (config.rule === "br") return; // バトロワはリスポーンなし（最後の一人・部隊が勝者！）
    this.pos.copy(this.spawnPos);
    this.pos.x += (Math.random() - 0.5) * 8;
    this.pos.z += (Math.random() - 0.5) * 8;
    this.pos.y = 3.0;
    this.vel.set(0, 0, 0);
    this.hp = this.maxHp;
    this.shield = this.maxShield;
    this.ammo = this.weapon.magSize;
    this.reloading = false;
    this.alive = true;
    this.invulnTimer = 2.0;
    this.pumpingCartIdx = -1;
    this.cartLeaveCd = 0;
    this.streak = 0; this.awakeLevel = 0; this.awakeTimer = 0;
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
    if (this.isPlayer) { window.soundFX?.reloadDone(); refreshWeaponBarUI(); }
  }

  startReload() {
    if (this.reloading || this.ammo >= this.weapon.magSize || !this.alive) return;
    this.reloading = true;
    this.reloadTimer = this.weapon.reloadTime * this.buffs.rel;
    this.isCharging = false;
    this.chargeRatio = 0;
    if (this.isPlayer) window.soundFX?.reloadStart();
  }

  useShieldBattery() {
    if (this.healCooldown > 0 || !this.alive || (this.shield >= this.maxShield && this.hp >= this.maxHp)) return;
    this.healCooldown = 8.0;
    this.shield = Math.min(this.maxShield, this.shield + 50);
    this.hp = Math.min(this.maxHp, this.hp + 30);
    spawn3DSplash(this.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x5ce1ff, 12);
    if (this.isPlayer) {
      window.soundFX?.chargeReady();
      showTempBanner("🛡️ シールドバッテリー使用！", "シールド +50 / HP +30 回復！");
    }
  }

  takeDamage(amount, attacker, isCrit = false, ignoreShield = false) {
    if (!this.alive || this.invulnTimer > 0) return;

    let rem = amount;
    if (!ignoreShield && this.shield > 0) {
      const prevSh = this.shield;
      this.shield = Math.max(0, this.shield - rem);
      rem = Math.max(0, rem - prevSh);
      if (prevSh > 0 && this.shield <= 0) {
        spawn3DSplash(this.pos.clone().add(new THREE.Vector3(0, 1.3, 0)), 0x5ce1ff, 16);
        if (attacker?.isPlayer || this.isPlayer) window.soundFX?.shieldBreak?.();
      }
    }
    if (rem > 0) this.hp = Math.max(0, this.hp - rem);

    if (attacker && attacker !== this) {
      attacker.damageDealt += amount;
      // EVOシールド進化（150ダメで紫100、350ダメで赤125！）
      const targetMax = (attacker.damageDealt >= 350 ? 125 : attacker.damageDealt >= 150 ? 100 : 75) + attacker.buffs.shd;
      if (targetMax > attacker.maxShield) {
        attacker.maxShield = targetMax;
        attacker.shield = Math.min(attacker.maxShield, attacker.shield + 25);
        if (attacker.isPlayer) showTempBanner("🛡️ EVOアーマー進化！", `最大シールド ${attacker.maxShield}！`);
      }
      attacker.special = Math.min(100, attacker.special + amount * 0.45 * attacker.buffs.sp);
      if (attacker.isPlayer) { triggerHitMarker(isCrit); window.soundFX?.hitMarker(); }
    }
    if (this.isPlayer) { damageFlash = Math.min(0.8, damageFlash + 0.42); window.soundFX?.hit(isCrit); }

    if (this.hp <= 0) {
      this.alive = false;
      this.deaths++;
      this.respawnTimer = 4.0;
      this.meshObj.root.visible = false;
      if (attacker && attacker !== this) {
        attacker.kills++;
        attacker.streak++;
        if (attacker.streak >= 3) {
          attacker.awakeLevel = Math.max(attacker.awakeLevel + 1, this.awakeLevel);
          attacker.awakeTimer = 15.0;
          attacker.hp = attacker.maxHp;
          attacker.shield = attacker.maxShield;
          if (attacker.isPlayer) { showTempBanner(`⚡ 覚醒 Lv.${attacker.awakeLevel}!!`, "全ステータスUP＆全回復！"); window.soundFX?.awaken(); }
        }
        attacker.special = Math.min(100, attacker.special + 25 * attacker.buffs.sp);
        pushKillFeed(attacker, this);
        if (attacker.isPlayer) window.soundFX?.ko();
      }
      spawn3DSplash(this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffe866, 20);
      if (this.isPlayer) window.soundFX?.ko();

      // バトロワの勝敗チェック
      if (config.rule === "br") {
        const alive0 = fighters.filter((f) => f.team === 0 && f.alive).length;
        const alive1 = fighters.filter((f) => f.team === 1 && f.alive).length;
        if (alive0 === 0 || alive1 === 0) {
          state = "finish"; stateTimer = 1.6;
          showBanner("BATTLE ROYALE", alive0 > 0 ? "CHAMPION!!" : "ELIMINATED...");
        }
      }
    }
  }

  applyAimAssist(aimDir) {
    if (!this.isPlayer) return aimDir;
    const origin = this.pos.clone().add(new THREE.Vector3(0, 1.35, 0));
    let bestDir = aimDir, bestDot = 0.968;
    for (const f of fighters) {
      if (!f.alive || f.team === this.team) continue;
      const toF = f.pos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(origin);
      if (toF.length() > this.weapon.maxDist + 3) continue;
      toF.normalize();
      const dot = toF.dot(aimDir);
      if (dot > bestDot) { bestDot = dot; bestDir = aimDir.clone().lerp(toF, 0.55).normalize(); }
    }
    return bestDir;
  }

  shoot(rawAimDir, chargePower = 1.0) {
    if (this.fireCooldown > 0 || !this.alive || this.reloading) return;
    if (this.ammo <= 0) { this.startReload(); return; }

    const w = this.weapon;
    const awakeBoost = this.awakeTimer > 0 ? (1 + 0.14 * Math.min(this.awakeLevel, 5)) : 1.0;
    const isEnemyAI = !this.isPlayer && this.team === 1;
    const aiRateMult = isEnemyAI ? (config.difficulty === "easy" ? 1.7 : config.difficulty === "hard" ? 1.15 : 1.4) : 1.0;
    const aiDmgMult = isEnemyAI ? (config.difficulty === "easy" ? 0.5 : config.difficulty === "hard" ? 0.82 : 0.68) : 1.0;
    const aiExtraSpread = isEnemyAI ? (config.difficulty === "easy" ? 0.24 : config.difficulty === "hard" ? 0.08 : 0.16) : 0;

    this.fireCooldown = (w.fireRate / awakeBoost) * aiRateMult;
    this.ammo--;

    const aimDir = this.applyAimAssist(rawAimDir);
    const sideOffset = w.id === "smg" ? (this.dualToggle *= -1) * 0.65 : 0.45;
    const rightVec = new THREE.Vector3(-aimDir.z, 0, aimDir.x).normalize();
    const origin = this.pos.clone().add(new THREE.Vector3(0, 1.35, 0)).addScaledVector(rightVec, sideOffset).addScaledVector(aimDir, 0.9);

    const powerScale = w.chargeable ? (0.45 + 0.55 * chargePower) : 1.0;
    const shotDist = w.maxDist * powerScale;
    const shotDmg = w.damage * powerScale * this.buffs.atk * awakeBoost * aiDmgMult;
    const pellets = w.chargeable && w.id === "shotgun" ? Math.max(4, Math.round(w.count * powerScale)) : w.count;
    const totalSpread = w.spread + aiExtraSpread;

    for (let i = 0; i < pellets; i++) {
      const dir = aimDir.clone();
      dir.x += (Math.random() - 0.5) * totalSpread * 2;
      dir.y += (Math.random() - 0.5) * totalSpread * 1.1;
      dir.z += (Math.random() - 0.5) * totalSpread * 2;
      dir.normalize();

      const mesh = createBulletMesh(w.id, this.skin.accentHex);
      mesh.position.copy(origin);
      mesh.quaternion.setFromUnitVectors(UP_VEC, dir);
      scene.add(mesh);

      bullets3D.push({
        owner: this, team: this.team, pos: origin.clone(), vel: dir.multiplyScalar(w.speed),
        traveled: 0, maxDist: shotDist, damage: shotDmg,
        isCrit: w.id === "sniper" && chargePower >= 0.9, gravity: w.gravity, mesh,
      });
    }

    if (w.id === "sniper") {
      this.sniperLockTimer = 0.35;
      const traceMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, shotDist, 6),
        new THREE.MeshBasicMaterial({ color: this.skin.accentHex, transparent: true, opacity: 0.9 })
      );
      traceMesh.position.copy(origin.clone().addScaledVector(aimDir, shotDist / 2));
      traceMesh.quaternion.setFromUnitVectors(UP_VEC, aimDir);
      scene.add(traceMesh);
      beams3D.push({ mesh: traceMesh, life: 0.14, maxLife: 0.14 });
    }
    if (this.isPlayer) window.soundFX?.shoot(w.id);
    if (this.ammo <= 0) this.startReload();
  }

  throwGrenade(aimDir) {
    if (this.bombCooldown > 0 || !this.alive) return;
    this.bombCooldown = 4.0;
    const origin = this.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0x660015 }));
    mesh.position.copy(origin);
    scene.add(mesh);
    const vel = aimDir.clone().multiplyScalar(28);
    vel.y += 9.0;
    bombs3D.push({ owner: this, team: this.team, pos: origin, vel, life: 1.25, mesh });
    if (this.isPlayer) window.soundFX?.bombLaunch();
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
    sushis3D.push({ owner: this, team: this.team, pos: origin, dir, speed: 26, life: 3.2, mesh });
    window.soundFX?.specialBazooka();
  }

  launchPoisonLiquid(aimDir) {
    const origin = this.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), new THREE.MeshBasicMaterial({ color: 0x9b2cff }));
    mesh.position.copy(origin);
    scene.add(mesh);
    const vel = aimDir.clone().multiplyScalar(25);
    vel.y += 5.5;
    bombs3D.push({ owner: this, team: this.team, pos: origin, vel, life: 0.75, mesh, isPoison: true });
    if (this.isPlayer) window.soundFX?.bombLaunch();
  }

  fireSpecial(aimDir) {
    if (this.special < 100 || !this.alive) return;
    this.special = 0;
    const spId = this.skin.id;
    const flatDir = new THREE.Vector3(aimDir.x, 0, aimDir.z).normalize();

    if (spId === "pink") {
      const fanPos = this.pos.clone().addScaledVector(flatDir, 2.2);
      const fanObj = createFanMesh(this.skin.accentHex);
      fanObj.root.position.set(fanPos.x, Math.max(0, this.pos.y), fanPos.z);
      fanObj.root.rotation.y = Math.atan2(flatDir.x, flatDir.z);
      scene.add(fanObj.root);
      fans3D.push({ owner: this, team: this.team, pos: fanPos, dir: flatDir, warmup: 3.0, activeTime: 10.0, root: fanObj.root, blades: fanObj.blades });
      if (this.isPlayer) showTempBanner("🩷 強力扇風機 設置！", "3秒後に10秒間フル稼働！");
      window.soundFX?.countdown(false);
    } else if (spId === "lime") {
      for (const f of fighters) if (f.team === this.team) f.stealthDelay = 3.0;
      if (this.isPlayer) showTempBanner("💚 ステルス準備中...", "3秒後に10秒間 半透明！");
      window.soundFX?.countdown(false);
    } else if (spId === "cyan") {
      let target = null, bestScore = -Infinity;
      for (const f of fighters) {
        if (!f.alive || f.team === this.team) continue;
        const toF = f.pos.clone().sub(this.pos);
        const score = toF.clone().normalize().dot(flatDir) * 30 - toF.length() * 0.3;
        if (score > bestScore) { bestScore = score; target = f; }
      }
      const bPos = this.pos.clone().addScaledVector(flatDir, 2.0);
      const mesh = createHomingBombMesh(this.skin.accentHex);
      mesh.position.copy(bPos);
      scene.add(mesh);
      homingBombs3D.push({ owner: this, team: this.team, target, pos: bPos, life: 30.0, mesh });
      if (this.isPlayer) showTempBanner("🩵 ロックオン移動ボム発進！", target ? `${target.name} を追尾中！` : "敵を探索中！");
      window.soundFX?.bombLaunch();
    } else if (spId === "purple") {
      this.poisonModeTimer = 10.0;
      this.launchPoisonLiquid(aimDir);
      if (this.isPlayer) showTempBanner("💜 毒ガス弾起動！", "10秒間 触れたら毒エリアを発射！");
      window.soundFX?.specialBazooka();
    } else {
      this.sushiModeTimer = 10.0; this.sushiCooldown = 0;
      this.launchSushi(aimDir);
      if (this.isPlayer) showTempBanner("🧡 巨大お寿司モード！", "10秒間 特大寿司が突進！");
    }
  }

  update(dt) {
    if (!this.alive) {
      if (config.rule !== "br") {
        this.respawnTimer -= dt;
        if (this.respawnTimer <= 0) this.respawn();
      }
      return;
    }

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.bombCooldown = Math.max(0, this.bombCooldown - dt);
    this.healCooldown = Math.max(0, this.healCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.sniperLockTimer = Math.max(0, this.sniperLockTimer - dt);
    this.slideTimer = Math.max(0, this.slideTimer - dt);
    this.slideCd = Math.max(0, this.slideCd - dt);
    this.cartLeaveCd = Math.max(0, this.cartLeaveCd - dt);
    this.sushiCooldown = Math.max(0, this.sushiCooldown - dt);
    this.special = Math.min(100, this.special + 2.2 * dt * this.buffs.sp); // 時間経過でもウルト少しずつ溜まる

    if (this.awakeTimer > 0) {
      this.awakeTimer = Math.max(0, this.awakeTimer - dt);
      if (this.awakeTimer <= 0) this.awakeLevel = 0;
    }
    if (this.stealthDelay > 0) {
      this.stealthDelay -= dt;
      if (this.stealthDelay <= 0) { this.stealthTimer = 10.0; if (this.isPlayer) { showTempBanner("💚 ステルス発動！", "10秒間 半透明！"); window.soundFX?.chargeReady(); } }
    }
    if (this.stealthTimer > 0) this.stealthTimer = Math.max(0, this.stealthTimer - dt);
    if (this.poisonModeTimer > 0) this.poisonModeTimer = Math.max(0, this.poisonModeTimer - dt);
    if (this.sushiModeTimer > 0) this.sushiModeTimer = Math.max(0, this.sushiModeTimer - dt);
    if (this.poisonedTimer > 0) {
      this.poisonedTimer -= dt;
      this.takeDamage(12 * dt, this.poisonAttacker, false, true);
      if (Math.random() < 0.22) spawn3DSplash(this.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x9b2cff, 1);
    }

    // 🔴 リング外ダメージ（バトロワ）
    if (ringState.active) {
      const distCenter = Math.hypot(this.pos.x, this.pos.z);
      if (distCenter > ringState.radius) {
        this.takeDamage(7.5 * dt, null, false, true);
      }
    }

    let moveX = 0, moveZ = 0, wantJump = false, wantFireHeld = false, wantSlide = false, wantBomb = false, wantSpecial = false, wantHeal = false;
    let aimDir = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));

    if (this.isPlayer) {
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      if (keys.has("KeyW")) { moveX += forward.x; moveZ += forward.z; }
      if (keys.has("KeyS")) { moveX -= forward.x; moveZ -= forward.z; }
      if (keys.has("KeyD")) { moveX += right.x; moveZ += right.z; }
      if (keys.has("KeyA")) { moveX -= right.x; moveZ -= right.z; }
      if (keys.has("ArrowLeft")) this.yaw += 2.2 * dt;
      if (keys.has("ArrowRight")) this.yaw -= 2.2 * dt;
      if (keys.has("ArrowUp")) this.pitch = Math.min(0.45, this.pitch + 1.5 * dt);
      if (keys.has("ArrowDown")) this.pitch = Math.max(-0.55, this.pitch - 1.5 * dt);

      wantJump = keys.has("Space");
      wantSlide = keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("KeyC");
      wantFireHeld = rightMouseDown;
      wantBomb = mouseDown;
      wantHeal = keys.has("KeyE");
      if (keys.has("KeyR")) this.startReload();
      wantSpecial = keys.has("KeyQ");

      camera.getWorldDirection(aimDir);
      aimDir.normalize();
    } else {
      const ai = computeAI3D(this, dt);
      moveX = ai.moveX; moveZ = ai.moveZ; this.yaw = ai.yaw;
      wantJump = ai.jump; wantFireHeld = ai.shoot; wantBomb = ai.bomb; wantSpecial = ai.special; aimDir = ai.aimDir;
    }

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.ammo = this.weapon.magSize;
        if (this.isPlayer) window.soundFX?.reloadDone();
      }
    }

    // 🚃 手漕ぎトロッコ運転中：真ん中の手漕ぎを操作！動けなくなり撃てなくなる（Spaceで降りる！）
    if (this.pumpingCartIdx >= 0) {
      const cart = towerState.carts[this.pumpingCartIdx];
      if (!towerState.active || !cart || cart.completedBy !== -1 || wantJump) {
        this.pumpingCartIdx = -1;
        this.cartLeaveCd = 0.85;
        this.vel.y = 9.5;
        this.onGround = false;
        if (this.isPlayer) window.soundFX?.jump();
      } else {
        this.isCharging = false; this.chargeRatio = 0;
        const sideSign = this.team === 0 ? -1.25 : 1.25;
        const fwdX = Math.sin(cart.yaw), fwdZ = Math.cos(cart.yaw);
        this.pos.set(cart.x + fwdX * sideSign, cart.y + 0.86, cart.z + fwdZ * sideSign);
        this.vel.set(0, 0, 0);
        this.onGround = true;
        this.wasOnTower = true;
        if (!this.isPlayer) this.yaw = Math.atan2(cart.x - this.pos.x, cart.z - this.pos.z);
        this.syncMesh();
        return;
      }
    }

    if (wantHeal) this.useShieldBattery();
    if (wantSpecial) this.fireSpecial(aimDir);
    if (wantBomb) this.throwGrenade(aimDir);

    if (this.sushiModeTimer > 0 && wantFireHeld) this.launchSushi(aimDir);
    else if (this.poisonModeTimer > 0 && wantFireHeld && this.fireCooldown <= 0) { this.fireCooldown = 0.42; this.launchPoisonLiquid(aimDir); }
    else if (this.weapon.chargeable) {
      if (wantFireHeld && !this.reloading && this.ammo > 0) {
        const prevFull = this.chargeRatio >= 1;
        this.isCharging = true;
        this.chargeRatio = Math.min(1, this.chargeRatio + dt / this.weapon.chargeTime);
        if (this.isPlayer && !prevFull && Math.random() < 0.25) window.soundFX?.chargeTick(this.chargeRatio);
        if (!prevFull && this.chargeRatio >= 1 && this.isPlayer) window.soundFX?.chargeReady();
        if (!this.isPlayer && this.chargeRatio >= 1) { this.shoot(aimDir, 1.0); this.isCharging = false; this.chargeRatio = 0; }
      } else if (this.isCharging) {
        this.shoot(aimDir, this.chargeRatio);
        this.isCharging = false; this.chargeRatio = 0;
      }
    } else {
      this.isCharging = false; this.chargeRatio = 0;
      if (wantFireHeld) this.shoot(aimDir, 1.0);
    }

    const sniperImmobilized = this.weapon.id === "sniper" && (this.isCharging || this.sniperLockTimer > 0);
    const nearbyCart = towerState.active
      ? towerState.carts.find((c) => c.completedBy === -1 && Math.abs(this.pos.x - c.x) < 4.2 && Math.abs(this.pos.z - c.z) < 4.2)
      : null;
    const onTowerArea = Boolean(nearbyCart);
    const waterInfo = getWaterInfoAt(this.pos.x, this.pos.z);
    // トロッコの台座の上なら水中扱いしない
    const inPoolWater = !onTowerArea && waterInfo.inWater && this.pos.y < waterInfo.surfaceY;
    if (inPoolWater && !this.wasInWater) {
      spawn3DSplash(new THREE.Vector3(this.pos.x, waterInfo.surfaceY + 0.1, this.pos.z), 0x8ef0ff, 10);
      if (this.isPlayer) window.soundFX?.swimDip();
    }
    this.wasInWater = inPoolWater;

    // APEX風スライディング発動！
    if (wantSlide && this.onGround && !inPoolWater && this.slideCd <= 0 && Math.hypot(moveX, moveZ) > 0.1 && !sniperImmobilized) {
      this.slideTimer = 0.55;
      this.slideCd = 1.4;
      if (this.isPlayer) window.soundFX?.dash(false);
    }

    let speed = 18.0 * this.buffs.spd * (this.awakeTimer > 0 ? 1.18 : 1.0);
    if (this.slideTimer > 0) speed *= 1.55;
    else if (inPoolWater) speed *= 0.78;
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

    if (inPoolWater) {
      if (waterInfo.biome === "pool") {
        const dx = this.pos.x - POOL_CENTER.x, dz = this.pos.z - POOL_CENTER.z;
        const r = Math.max(1, Math.hypot(dx, dz));
        this.vel.x += (-dz / r) * 1.6;
        this.vel.z += (dx / r) * 1.6;
      } else if (waterInfo.biome === "river") {
        this.vel.z += 1.2;
      }
    }

    if (wantJump && !sniperImmobilized) {
      if (inPoolWater) { this.vel.y = Math.min(this.vel.y + 26 * dt, 7.0); this.onGround = false; }
      else if (this.onGround) { this.vel.y = 10.6; this.onGround = false; if (this.isPlayer) window.soundFX?.jump(); }
    }

    this.vel.y -= (inPoolWater ? 11.0 : 25.0) * dt;
    this.vel.y = Math.max(-24, Math.min(22, this.vel.y));

    const prevX = this.pos.x, prevZ = this.pos.z;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.pos.y += this.vel.y * dt;

    this.pos.x = Math.max(-HALF_WORLD + 2, Math.min(HALF_WORLD - 2, this.pos.x));
    this.pos.z = Math.max(-HALF_WORLD + 2, Math.min(HALF_WORLD - 2, this.pos.z));
    this.pos.y = Math.min(34, this.pos.y);

    const hitCart = towerState.active
      ? towerState.carts.find((c) => c.completedBy === -1 && Math.abs(this.pos.x - c.x) < 4.2 && Math.abs(this.pos.z - c.z) < 4.2)
      : null;
    const onTowerDeck = Boolean(hitCart);
    const towerDeckY = hitCart ? hitCart.y + 0.88 : 0;

    if (!(onTowerDeck && this.pos.y >= towerDeckY - 0.35)) {
      for (const sb of stageBoxes) {
        if (this.pos.y + 0.7 < sb.topY) {
          const b = sb.box;
          if (this.pos.x > b.min.x - 0.8 && this.pos.x < b.max.x + 0.8 && this.pos.z > b.min.z - 0.8 && this.pos.z < b.max.z + 0.8) {
            this.pos.x = prevX; this.pos.z = prevZ;
          }
        }
      }
    }

    // 🚃 どのトロッコでも乗ったら真ん中の手漕ぎを掴んで運転開始！（動けない＆撃てない／Spaceで降りる）
    if (hitCart && this.cartLeaveCd <= 0 && this.pos.y <= towerDeckY + 1.85) {
      this.pumpingCartIdx = hitCart.id;
      this.isCharging = false;
      this.chargeRatio = 0;
      this.vel.set(0, 0, 0);
      this.onGround = true;
      this.wasOnTower = true;
      if (this.isPlayer) {
        window.soundFX?.chargeReady();
        showTempBanner(`🚃 ${hitCart.name} 運転中！`, "動けない＆撃てない ／ Spaceで降りる！");
      }
    } else {
      this.wasOnTower = false;
      raycaster.set(new THREE.Vector3(this.pos.x, this.pos.y + 1.15, this.pos.z), DOWN_VEC);
      raycaster.far = 3.2;
      const hits = raycaster.intersectObjects(stageColliders, false);
      const waterBaseY = waterInfo.inWater ? waterInfo.bottomY : 0;
      const validHit = hits.find((h) => h.object !== floorMesh && h.point.y <= this.pos.y + 1.1);
      if (validHit && this.vel.y <= 0) {
        if (this.pos.y <= validHit.point.y + 0.35) { this.pos.y = validHit.point.y; this.vel.y = 0; this.onGround = true; }
      } else if (this.pos.y <= waterBaseY) {
        this.pos.y = waterBaseY; this.vel.y = 0; this.onGround = true;
      }
    }

    // 🌋 南国・太平洋の海底火山の熱上昇気流！
    if (config.stageId === "pacific_tropics" && Math.hypot(this.pos.x - volcanoPos.x, this.pos.z - volcanoPos.z) < 16) {
      this.vel.y = Math.max(this.vel.y, 16.0);
      this.onGround = false;
    }

    // 🛫 ジャンプタワー（乗ると上空へ大ジャンプ＆滑空！）
    for (const jt of jumpTowers) {
      if (Math.hypot(this.pos.x - jt.x, this.pos.z - jt.z) < 2.8 && this.pos.y < 2.0) {
        this.vel.y = 22.0;
        const toCenter = new THREE.Vector3(-this.pos.x, 0, -this.pos.z).normalize();
        this.vel.x = toCenter.x * 24;
        this.vel.z = toCenter.z * 24;
        this.onGround = false;
        if (this.isPlayer) { window.soundFX?.jumpPad(); showTempBanner("🛫 ジャンプタワー起動！", "オープンワールドを滑空！"); }
      }
    }

    this.syncMesh();
  }

  syncMesh() {
    this.meshObj.root.position.copy(this.pos);
    this.meshObj.root.rotation.y = this.isPlayer ? this.yaw + Math.PI : this.yaw;

    const targetOp = this.stealthTimer > 0 ? 0.22 : 1.0;
    for (const mat of this.meshObj.stealthMats) if (mat.opacity !== targetOp) mat.opacity = targetOp;

    // もちもち弾むスクワッシュ＆ストレッチ（手漕ぎ中はレバーに合わせて上下にぷにぷに！）
    const spd = Math.hypot(this.vel.x, this.vel.z);
    if (this.pumpingCartIdx >= 0 && towerState.carts[this.pumpingCartIdx]) {
      const pump = Math.sin(towerState.carts[this.pumpingCartIdx].pumpPhase);
      this.meshObj.bodyGroup.scale.set(1 + pump * 0.08, 1 - pump * 0.1, 1 + pump * 0.08);
      this.meshObj.bodyGroup.rotation.x = 0.18 + pump * 0.22;
      this.meshObj.bodyGroup.position.y = Math.max(0, -pump * 0.12);
      this.meshObj.leftArm.rotation.x = Math.PI / 2 - 0.35 + pump * 0.45;
      this.meshObj.rightArm.rotation.x = Math.PI / 2 - 0.35 + pump * 0.45;
      this.meshObj.leftLeg.rotation.x = 0;
      this.meshObj.rightLeg.rotation.x = 0;
    } else {
      const squish = this.onGround
        ? Math.sin(elapsed * (spd > 0.6 ? 12 : 4.2)) * (spd > 0.6 ? 0.095 : 0.04)
        : -0.1; // ジャンプ中は縦にびよんと伸びる！
      this.meshObj.bodyGroup.scale.set(1 + squish, 1 - squish, 1 + squish);
      this.meshObj.bodyGroup.rotation.x = this.slideTimer > 0 ? -0.45 : 0;
      this.meshObj.bodyGroup.position.y = this.slideTimer > 0 ? -0.35 : Math.abs(Math.sin(elapsed * 8) * (spd > 0.5 ? 0.08 : 0.02));
      this.meshObj.leftArm.rotation.x = Math.PI / 2;
      this.meshObj.rightArm.rotation.x = Math.PI / 2;
      const walkSwing = spd > 0.6 && this.slideTimer <= 0 ? Math.sin(elapsed * 13) * 0.55 : 0;
      this.meshObj.leftLeg.rotation.x = walkSwing;
      this.meshObj.rightLeg.rotation.x = -walkSwing;
    }
    this.meshObj.tail.rotation.y = Math.sin(elapsed * 8) * 0.32;

    // 修正した6本の外鰓（ヒレ）がふわふわ揺れる！
    for (const gp of this.meshObj.gillPivots) {
      gp.pivot.rotation.z = gp.baseZ + Math.sin(elapsed * 4.5 + gp.phase) * 0.1;
    }
  }
}

// ===== 3D AI（リング内へ移動＆敵と交戦＆ヤグラ対応） =====
function computeAI3D(me, dt) {
  me.aiGoalTimer -= dt;
  if (me.aiGoalTimer <= 0 || me.pos.distanceTo(me.aiGoal) < 6) {
    const r = ringState.active ? Math.max(15, ringState.radius * 0.72) : 95;
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * r;
    me.aiGoal.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    me.aiGoalTimer = 2.5 + Math.random() * 2.5;
    me.aiStrafe *= -1;
  }

  // リング外なら急いで内側へ戻る！
  if (ringState.active && Math.hypot(me.pos.x, me.pos.z) > ringState.radius - 8) {
    const toC = new THREE.Vector3(-me.pos.x, 0, -me.pos.z).normalize();
    return { moveX: toC.x, moveZ: toC.z, yaw: Math.atan2(toC.x, toC.z), jump: false, shoot: false, bomb: false, special: false, aimDir: toC };
  }

  let nearest = null, bestD = Infinity;
  for (const f of fighters) {
    if (!f.alive || f.team === me.team) continue;
    const d = me.pos.distanceTo(f.pos);
    if (f.stealthTimer > 0 && d > 12) continue;
    if (d < bestD) { bestD = d; nearest = f; }
  }

  const isEnemyAI = me.team === 1;
  const shootProb = isEnemyAI
    ? (config.difficulty === "hard" ? 0.65 : config.difficulty === "easy" ? 0.24 : 0.42)
    : 0.72;
  const aimWobble = isEnemyAI
    ? (config.difficulty === "hard" ? 0.06 : config.difficulty === "easy" ? 0.22 : 0.14)
    : 0.04;
  const engageRange = Math.max(22, me.weapon.maxDist + 4);

  if (towerState.active && towerState.carts.length > 0) {
    // トロッコ運転中のAIは敵がすぐ近くに来たら降りて戦う！
    if (me.pumpingCartIdx >= 0) {
      const jumpOff = Boolean(nearest && bestD < 8.5 && Math.random() < 0.04);
      return { moveX: 0, moveZ: 0, yaw: me.yaw, jump: jumpOff, shoot: false, bomb: false, special: false, aimDir: new THREE.Vector3(0, 0, 1) };
    }
    let targetCart = towerState.carts[me.assignedCartIdx];
    if (!targetCart || targetCart.completedBy !== -1) {
      targetCart = towerState.carts.find((c) => c.completedBy === -1) || null;
    }
    if (targetCart) {
      const towerPos = new THREE.Vector3(targetCart.x, targetCart.y + 1.0, targetCart.z);
      const dTower = Math.hypot(me.pos.x - targetCart.x, me.pos.z - targetCart.z);
      const isTowerRiderAI = me.id % 2 === 0;
      if (isTowerRiderAI && targetCart.riderTeam !== me.team && dTower < 220) {
        const dirT = new THREE.Vector3(targetCart.x - me.pos.x, 0, targetCart.z - me.pos.z).normalize();
        const aimD = (nearest && bestD < engageRange ? nearest.pos : towerPos).clone().sub(me.pos).normalize();
        return {
          moveX: dirT.x, moveZ: dirT.z, yaw: Math.atan2(aimD.x, aimD.z),
          jump: false,
          shoot: nearest && bestD < engageRange && Math.random() < shootProb,
          bomb: false, special: me.special >= 100 && bestD < 34, aimDir: aimD,
        };
      }
    }
  }

  if (nearest && bestD < engageRange + 14) {
    const dir = nearest.pos.clone().sub(me.pos).normalize();
    const strafe = new THREE.Vector3(-dir.z * me.aiStrafe, 0, dir.x * me.aiStrafe);
    let move = strafe.clone();
    const ideal = me.weapon.maxDist * 0.72;
    if (bestD > ideal + 3) move.add(dir);
    else if (bestD < ideal - 3) move.sub(dir);
    const errX = Math.sin(elapsed * 3.1 + me.id * 2) * aimWobble;
    const errZ = Math.cos(elapsed * 2.7 + me.id * 3) * aimWobble;
    return {
      moveX: move.x, moveZ: move.z, yaw: Math.atan2(dir.x, dir.z), jump: false,
      shoot: bestD <= me.weapon.maxDist + 2 && Math.random() < shootProb,
      bomb: me.bombCooldown <= 0 && bestD < 22 && Math.random() < 0.008,
      special: me.special >= 100 && bestD < 34,
      aimDir: new THREE.Vector3(dir.x + errX, (nearest.pos.y - me.pos.y) / Math.max(bestD, 1) + errX * 0.3, dir.z + errZ).normalize(),
    };
  }

  const toGoal = me.aiGoal.clone().sub(me.pos).normalize();
  return { moveX: toGoal.x, moveZ: toGoal.z, yaw: Math.atan2(toGoal.x, toGoal.z), jump: false, shoot: false, bomb: false, special: false, aimDir: toGoal };
}

// ===== エンティティ＆試合管理 =====
let fighters = [], bullets3D = [], bombs3D = [], beams3D = [], splashes3D = [], killFeedItems = [];
let state = "title", elapsed = 0, matchTimer = 150, stateTimer = 0, urgentTriggered = false, damageFlash = 0, hitMarkerTimer = 0;

function spawn3DSplash(pos, colorHex, count = 8) {
  if (splashes3D.length > 110) return;
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.15 + Math.random() * 0.14, 6, 6), new THREE.MeshBasicMaterial({ color: colorHex }));
    m.position.copy(pos); scene.add(m);
    splashes3D.push({ mesh: m, vel: new THREE.Vector3((Math.random() - 0.5) * 12, 3 + Math.random() * 7, (Math.random() - 0.5) * 12), life: 0.35 + Math.random() * 0.25 });
  }
}

function pushKillFeed(attacker, victim) {
  killFeedItems.unshift({ text: `${attacker.name} [${attacker.weapon.name}] ▶ ${victim.name}`, color: attacker.skin.accent, life: 4.0 });
  if (killFeedItems.length > 4) killFeedItems.pop();
  killFeed.innerHTML = killFeedItems.map((k) => `<div class="kill-item" style="border-left-color:${k.color}">${k.text}</div>`).join("");
}

function triggerHitMarker(isCrit) {
  hitMarkerTimer = 0.14;
  hitMarker.classList.remove("hidden");
  hitMarker.classList.toggle("crit", isCrit);
}

function safePointerLock() {
  try { const r = renderer.domElement.requestPointerLock?.(); if (r && typeof r.catch === "function") r.catch(() => {}); } catch {}
}

function showBanner(sub, main) { bannerSub.textContent = sub; bannerMain.textContent = main; roundBanner.classList.remove("hidden"); }
function hideBanner() { roundBanner.classList.add("hidden"); }
function showTempBanner(sub, main) { showBanner(sub, main); setTimeout(() => { if (state === "playing") hideBanner(); }, 1350); }

function clearDynamicEntities() {
  [...fighters.map((f) => f.meshObj.root), ...bullets3D.map((b) => b.mesh), ...bombs3D.map((b) => b.mesh), ...beams3D.map((l) => l.mesh), ...splashes3D.map((s) => s.mesh), ...fans3D.map((f) => f.root), ...homingBombs3D.map((h) => h.mesh), ...poisonPools3D.map((p) => p.mesh), ...sushis3D.map((s) => s.mesh)].forEach((m) => scene.remove(m));
  fighters = []; bullets3D = []; bombs3D = []; beams3D = []; splashes3D = [];
  fans3D = []; homingBombs3D = []; poisonPools3D = []; sushis3D = [];
  killFeedItems = []; killFeed.innerHTML = "";
}

function startMatch() {
  clearDynamicEntities();
  buildOpenWorld();
  setupRing();
  setupTowerForMatch();

  const s1 = AXOLOTL_SKINS[config.p1Skin];
  const s2 = AXOLOTL_SKINS[config.p2Skin];
  const ruleLabel = config.rule === "br" ? "👑 40人バトロワ" : config.rule === "tower" ? `🚃 ${towerState.totalCarts}路線トロッコ大横断` : "⚔️ 20v20 チーム戦";
  matchTimer = config.rule === "tower" ? (towerState.totalCarts >= 12 ? 360 : 300) : config.rule === "br" ? 210 : 180;
  hudModeTag.textContent = ruleLabel;

  // 1グループ 20人 × 2チーム = 計40体のウーパーを全10世界＆4路線へ配置！
  const wIds = ["ar", "shotgun", "sniper", "smg"];
  const TEAM_SIZE = 20;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const cartIdx = i % Math.max(1, towerState.carts.length);
    let sp;
    if (config.rule === "tower" && towerState.carts[cartIdx]) {
      const p = getCartCurvePos(towerState.carts[cartIdx], -0.22 - (i % 3) * 0.06);
      sp = new THREE.Vector3(p.x + (i % 5 - 2) * 3.5, getTowerSurfaceY(p.x, p.z) + 1.5, p.z + ((i * 3) % 5 - 2) * 3.5);
    } else {
      const ang = (i / TEAM_SIZE) * Math.PI * 2;
      sp = new THREE.Vector3(Math.cos(ang) * 185, 2.0, Math.sin(ang) * 185);
    }
    const f0 = new Fighter({
      id: i, team: 0, name: i === 0 ? "YOU" : `ALLY-${i}`, shortTag: i === 0 ? "Y" : `${i}`,
      isPlayer: i === 0, skin: s1, weaponId: i === 0 ? config.p1Weapon : wIds[i % 4], spawnPos: sp,
    });
    f0.assignedCartIdx = cartIdx;
    fighters.push(f0);
  }
  for (let i = 0; i < TEAM_SIZE; i++) {
    const cartIdx = i % Math.max(1, towerState.carts.length);
    let sp;
    if (config.rule === "tower" && towerState.carts[cartIdx]) {
      const p = getCartCurvePos(towerState.carts[cartIdx], 0.22 + (i % 3) * 0.06);
      sp = new THREE.Vector3(p.x + (i % 5 - 2) * 3.5, getTowerSurfaceY(p.x, p.z) + 1.5, p.z + ((i * 3) % 5 - 2) * 3.5);
    } else {
      const ang = (i / TEAM_SIZE) * Math.PI * 2 + 0.16;
      sp = new THREE.Vector3(Math.cos(ang) * 235, 2.0, Math.sin(ang) * 235);
    }
    // 1回の試合で全5種類のウーパールーパー（ピンク・みどり・そら・むらさき・オレンジ）と戦える！
    const enemySkin = AXOLOTL_SKINS[(config.p2Skin + i) % AXOLOTL_SKINS.length];
    const f1 = new Fighter({
      id: TEAM_SIZE + i, team: 1, name: `${enemySkin.name}-${Math.floor(i / AXOLOTL_SKINS.length) + 1}`, shortTag: `${i + 1}`,
      isPlayer: false, skin: enemySkin, weaponId: wIds[i % 4], spawnPos: sp,
    });
    f1.assignedCartIdx = cartIdx;
    fighters.push(f1);
  }
  if (config.rule === "tower" && towerState.carts[0]) {
    const c0 = towerState.carts[0];
    fighters[0].yaw = Math.atan2(-(c0.x - fighters[0].pos.x), -(c0.z - fighters[0].pos.z));
    fighters[0].syncMesh();
  }

  turfP1Bar.style.background = s1.accent;
  turfP2Bar.style.background = s2.accent;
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
  miniMapCanvas.classList.remove("hidden");
  refreshWeaponBarUI();

  window.soundFX?.startBgm();
  state = "intro";
  stateTimer = 1.3;
  showBanner(ruleLabel, "DROP IN!!");
  window.soundFX?.countdown(false);
  safePointerLock();
}

function refreshWeaponBarUI() {
  const p1 = fighters[0];
  if (!p1) return;
  document.querySelectorAll("#weaponBar .wslot").forEach((el) => el.classList.toggle("active", el.dataset.w === p1.weapon.id));
}

function showResult() {
  state = "result";
  hideBanner();
  document.exitPointerLock?.();
  crosshair.classList.add("hidden");
  lockHint.classList.add("hidden");
  miniMapCanvas.classList.add("hidden");
  ringWarning.classList.add("hidden");
  window.soundFX?.stopBgm();
  window.soundFX?.win();

  const s1 = AXOLOTL_SKINS[config.p1Skin], s2 = AXOLOTL_SKINS[config.p2Skin];
  const k0 = fighters.filter((f) => f.team === 0).reduce((s, f) => s + f.kills, 0);
  const k1 = fighters.filter((f) => f.team === 1).reduce((s, f) => s + f.kills, 0);
  const alive0 = fighters.filter((f) => f.team === 0 && f.alive).length;
  const alive1 = fighters.filter((f) => f.team === 1 && f.alive).length;

  let v1 = k0, v2 = k1, label1 = `${k0} キル`, label2 = `${k1} キル`, win0 = k0 >= k1;
  if (config.rule === "br") {
    v1 = alive0; v2 = alive1; label1 = `生存 ${alive0}`; label2 = `生存 ${alive1}`; win0 = alive0 >= alive1;
  } else if (config.rule === "tower") {
    const done0 = towerState.completedTeam0;
    const done1 = towerState.completedTeam1;
    const sumProg0 = towerState.carts.reduce((s, c) => s + Math.max(0, c.progress), 0);
    const sumProg1 = towerState.carts.reduce((s, c) => s + Math.max(0, -c.progress), 0);
    v1 = done0 + sumProg0 * 0.25 + 0.1;
    v2 = done1 + sumProg1 * 0.25 + 0.1;
    label1 = `トロッコ ${done0} / ${towerState.totalCarts}本`;
    label2 = `トロッコ ${done1} / ${towerState.totalCarts}本`;
    win0 = done0 !== done1 ? done0 > done1 : sumProg0 >= sumProg1;
  }

  const p1 = fighters[0];
  const earned = Math.round((p1 ? p1.kills * 35 + p1.damageDealt * 0.25 : 0) + (win0 ? 140 : 50));
  saveData.points += earned;
  persistSave();
  document.getElementById("titlePoints").textContent = saveData.points;

  const topKiller = [...fighters].sort((a, b) => b.kills - a.kills)[0];
  const topDmg = [...fighters].sort((a, b) => b.damageDealt - a.damageDealt)[0];
  document.getElementById("resultMvp").innerHTML = `
    <div>💥 キルリーダー：<b>${topKiller?.name || "-"}</b> (${topKiller?.kills || 0}キル)</div>
    <div>🔥 ダメージ王：<b>${topDmg?.name || "-"}</b> (${Math.round(topDmg?.damageDealt || 0)} DMG)</div>
    <div>🪙 獲得ポイント：<b>+${earned} pt</b>（合計 ${saveData.points} pt）</div>
  `;

  const tot = Math.max(0.1, v1 + v2);
  document.getElementById("resultWinner").textContent = win0 ? "CHAMPION!! 勝利！" : "DEFEAT...";
  document.getElementById("resultTrophy").textContent = win0 ? "🏆" : "💀";
  document.getElementById("judgeBar1").style.background = s1.accent;
  document.getElementById("judgeBar2").style.background = s2.accent;
  document.getElementById("judgeBar1").style.width = `${((v1 / tot) * 100).toFixed(1)}%`;
  document.getElementById("judgeBar2").style.width = `${((v2 / tot) * 100).toFixed(1)}%`;
  document.getElementById("judgePct1").textContent = label1;
  document.getElementById("judgePct2").textContent = label2;

  document.getElementById("resultStats").innerHTML = fighters
    .map((f) => `<div style="display:flex;justify-content:space-between;color:${f.team === 0 ? s1.accentLight : s2.accentLight}">
      <span><b>${f.name}</b> (${f.weapon.name})</span>
      <span>${f.kills}キル / ${Math.round(f.damageDealt)} DMG</span>
    </div>`).join("");
  resultOverlay.classList.remove("hidden");
}

function drawMiniMap() {
  const w = miniMapCanvas.width, h = miniMapCanvas.height;
  miniMapCtx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2;
  const toM = (val) => ((val + HALF_WORLD) / WORLD_SIZE) * w;

  // 10世界パズルバイオームをミニマップに色分け表示！
  for (let i = 0; i < 9; i++) {
    const a0 = ((-100 + i * 40) * Math.PI) / 180;
    const a1 = ((-100 + (i + 1) * 40) * Math.PI) / 180;
    miniMapCtx.fillStyle = PUZZLE_BIOMES[i].color;
    miniMapCtx.globalAlpha = 0.55;
    miniMapCtx.beginPath();
    miniMapCtx.moveTo(cx, cy);
    miniMapCtx.arc(cx, cy, w * 0.72, a0, a1);
    miniMapCtx.closePath();
    miniMapCtx.fill();
  }
  miniMapCtx.globalAlpha = 0.8;
  miniMapCtx.fillStyle = "#8ba699";
  miniMapCtx.beginPath(); miniMapCtx.arc(cx, cy, (92 / WORLD_SIZE) * w, 0, Math.PI * 2); miniMapCtx.fill();
  miniMapCtx.globalAlpha = 1.0;

  // 🛤️ 4路線の超ロング線路＆6関門＆トロッコ現在地をミニマップに表示！
  if (towerState.active) {
    for (const cart of towerState.carts) {
      miniMapCtx.strokeStyle = cart.hexStr;
      miniMapCtx.lineWidth = 2.0;
      miniMapCtx.beginPath();
      for (let i = 0; i <= 28; i++) {
        const p = cart.curve.getPoint(i / 28);
        if (i === 0) miniMapCtx.moveTo(toM(p.x), toM(p.z));
        else miniMapCtx.lineTo(toM(p.x), toM(p.z));
      }
      miniMapCtx.stroke();
      miniMapCtx.fillStyle = cart.completedBy !== -1 ? "#4ff27c" : "#ffffff";
      miniMapCtx.beginPath();
      miniMapCtx.arc(toM(cart.x), toM(cart.z), 4.0, 0, Math.PI * 2);
      miniMapCtx.fill();
    }
  }

  // 🔴 セーフゾーンリング
  if (ringState.active) {
    miniMapCtx.strokeStyle = "#ff2e55";
    miniMapCtx.lineWidth = 2.5;
    miniMapCtx.beginPath();
    miniMapCtx.arc(cx, cy, (ringState.radius / WORLD_SIZE) * w, 0, Math.PI * 2);
    miniMapCtx.stroke();
  }

  // 40人のファイター点（自分＝黄・味方＝緑・敵＝赤枠＋各ウーパー色）
  for (const f of fighters) {
    if (!f.alive) continue;
    miniMapCtx.fillStyle = f.isPlayer ? "#ffe866" : f.team === 0 ? "#4ff27c" : "#ff2e55";
    miniMapCtx.beginPath();
    miniMapCtx.arc(toM(f.pos.x), toM(f.pos.z), f.isPlayer ? 4.4 : 2.3, 0, Math.PI * 2);
    miniMapCtx.fill();
  }
}

function updateHud() {
  if (!fighters.length) return;
  const p1 = fighters[0];
  rosterT1.innerHTML = fighters.filter((f) => f.team === 0).map((f) => `<div class="roster-chip ${f.alive ? "" : "dead"}" style="background:${f.skin.accent}">${f.shortTag}</div>`).join("");
  rosterT2.innerHTML = fighters.filter((f) => f.team === 1).map((f) => `<div class="roster-chip ${f.alive ? "" : "dead"}" style="background:${f.skin.accent}">${f.shortTag}</div>`).join("");

  hudP1Name.textContent = `${p1.name} (${p1.weapon.name})`;
  if (p1.awakeTimer > 0) { hudAwakeBadge.textContent = `⚡ 覚醒Lv.${p1.awakeLevel} (${Math.ceil(p1.awakeTimer)}s)`; hudAwakeBadge.classList.remove("hidden"); }
  else hudAwakeBadge.classList.add("hidden");

  hudP1Ammo.textContent = p1.reloading ? "RELOAD" : `${p1.ammo} / ${p1.weapon.magSize}`;
  hudP1Shield.style.width = `${(p1.shield / p1.maxShield) * 100}%`;
  hudP1Shield.classList.toggle("evo-purple", p1.maxShield >= 100 && p1.maxShield < 125);
  hudP1Shield.classList.toggle("evo-red", p1.maxShield >= 125);
  hudP1ShieldText.textContent = `${Math.ceil(p1.shield)} / ${p1.maxShield}`;
  hudP1Hp.style.width = `${(p1.hp / p1.maxHp) * 100}%`;
  hudP1HpText.textContent = p1.alive ? `${Math.ceil(p1.hp)} / ${p1.maxHp}` : (config.rule === "br" ? "ELIMINATED" : `復帰 ${p1.respawnTimer.toFixed(1)}s`);
  hudP1Sp.style.width = `${p1.special}%`;
  hudP1Sp.classList.toggle("ready", p1.special >= 100);
  hudP1SpText.textContent = p1.special >= 100 ? `${p1.skin.spName} [Q]` : `${Math.floor(p1.special)}%`;

  const sec = Math.max(0, Math.ceil(matchTimer));
  hudTimer.textContent = `${Math.floor(sec / 60)}:${sec % 60 < 10 ? "0" : ""}${sec % 60}`;

  if (config.rule === "br") {
    const a0 = fighters.filter((f) => f.team === 0 && f.alive).length;
    const a1 = fighters.filter((f) => f.team === 1 && f.alive).length;
    const tot = Math.max(1, a0 + a1);
    turfP1Bar.style.width = `${(a0 / tot) * 100}%`; turfP2Bar.style.width = `${(a1 / tot) * 100}%`;
    turfP1Text.textContent = `味方生存 ${a0}`; turfP2Text.textContent = `敵生存 ${a1}`;
    ringWarning.classList.toggle("hidden", !(p1.alive && Math.hypot(p1.pos.x, p1.pos.z) > ringState.radius));
  } else if (config.rule === "tower") {
    const done0 = towerState.completedTeam0;
    const done1 = towerState.completedTeam1;
    const tot = Math.max(1, done0 + done1);
    turfP1Bar.style.width = done0 + done1 === 0 ? "50%" : `${(done0 / tot) * 100}%`;
    turfP2Bar.style.width = done0 + done1 === 0 ? "50%" : `${(done1 / tot) * 100}%`;
    turfP1Text.textContent = `味方 ${done0}/${towerState.totalCarts}本`;
    turfP2Text.textContent = `敵 ${done1}/${towerState.totalCarts}本`;
    hudStageName.textContent = getBiomeAt(p1.pos.x, p1.pos.z).name;
    if (p1.pumpingCartIdx >= 0 && towerState.carts[p1.pumpingCartIdx]) {
      const c = towerState.carts[p1.pumpingCartIdx];
      hudModeTag.textContent = c.riderTeam === 2 ? "⚔️ 競合中！Spaceで降りて倒せ！" : `🚃 ${c.id + 1}号車 手漕ぎ中！(Spaceで降りる)`;
    } else {
      const activeCount = towerState.carts.filter((c) => c.completedBy === -1).length;
      hudModeTag.textContent = `🚃 残りトロッコ ${activeCount}本！`;
    }
    ringWarning.classList.add("hidden");
  } else {
    const k0 = fighters.filter((f) => f.team === 0).reduce((s, f) => s + f.kills, 0);
    const k1 = fighters.filter((f) => f.team === 1).reduce((s, f) => s + f.kills, 0);
    const tot = Math.max(1, k0 + k1);
    turfP1Bar.style.width = `${(k0 / tot) * 100}%`; turfP2Bar.style.width = `${(k1 / tot) * 100}%`;
    turfP1Text.textContent = `味方 ${k0} キル`; turfP2Text.textContent = `敵 ${k1} キル`;
    ringWarning.classList.add("hidden");
  }
  drawMiniMap();
}

// ===== TPSカメラ＆倒せる位置アイコン変化 =====
function updateCamera() {
  if (state === "title") {
    const a = elapsed * 0.14;
    camera.position.set(Math.cos(a) * 185, 78, Math.sin(a) * 185);
    camera.lookAt(0, 4, 0);
    return;
  }
  const p1 = fighters[0];
  if (!p1) return;

  const camDist = p1.isCharging ? 5.0 : 7.2;
  const camHeight = p1.slideTimer > 0 ? 2.5 : (p1.isCharging ? 3.1 : 3.9);
  const offset = new THREE.Vector3(Math.sin(p1.yaw) * camDist, camHeight - Math.sin(p1.pitch) * 4.0, Math.cos(p1.yaw) * camDist);
  const desired = p1.pos.clone().add(offset);
  desired.y = Math.max(1.4, desired.y);
  camera.position.lerp(desired, 0.28);

  camera.lookAt(p1.pos.clone().add(new THREE.Vector3(-Math.sin(p1.yaw) * 18, 1.9 + Math.sin(p1.pitch) * 12, -Math.cos(p1.yaw) * 18)));
  crosshair.classList.toggle("ads", p1.isCharging);

  let inRange = false, canKill = false;
  if (state === "playing" && p1.alive) {
    const aimDir = new THREE.Vector3();
    camera.getWorldDirection(aimDir); aimDir.normalize();
    const origin = p1.pos.clone().add(new THREE.Vector3(0, 1.35, 0));
    const pScale = p1.weapon.chargeable ? (0.45 + 0.55 * (p1.isCharging ? p1.chargeRatio : 1.0)) : 1.0;
    const maxR = p1.weapon.maxDist * pScale;
    const estDmg = p1.weapon.damage * pScale * (p1.weapon.id === "shotgun" ? p1.weapon.count * 0.65 : 1) * p1.buffs.atk;

    for (const f of fighters) {
      if (!f.alive || f.team === p1.team) continue;
      const toF = f.pos.clone().add(new THREE.Vector3(0, 1.25, 0)).sub(origin);
      if (toF.length() <= maxR + 1.5 && toF.normalize().dot(aimDir) > 0.978) {
        inRange = true;
        if (estDmg >= f.hp + f.shield || (p1.weapon.id === "sniper" && p1.chargeRatio >= 0.85 && f.shield <= 0)) {
          canKill = true; break;
        }
      }
    }
  }
  crosshair.classList.toggle("in-range", inRange && !canKill);
  crosshair.classList.toggle("can-kill", canKill);
}

// ===== Blender .glb / .gltf ローダー =====
function loadBlenderStageFile(file) {
  if (!file) return;
  customStageStatus.textContent = `読み込み中: ${file.name} ...`;
  const url = URL.createObjectURL(file);
  gltfLoader.load(url, (gltf) => {
    URL.revokeObjectURL(url);
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3(); box.getSize(size);
    const maxXZ = Math.max(size.x, size.z, 0.001);
    const scale = maxXZ > 240 || maxXZ < 40 ? 180 / maxXZ : 1.0;
    root.scale.setScalar(scale); root.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(root);
    const c2 = new THREE.Vector3(); box2.getCenter(c2);
    root.position.set(-c2.x, -box2.min.y, -c2.z);
    customGLTFScene = root;
    config.customStageName = file.name.replace(/\.(glb|gltf)$/i, "");
    customStageStatus.textContent = `✅ 読込完了: ${file.name}`;
    btnClearStage.classList.remove("hidden");
    buildOpenWorld();
  }, undefined, () => {
    URL.revokeObjectURL(url);
    customStageStatus.textContent = `❌ 読込失敗: .glb 形式でエクスポートしてください`;
  });
}

// ===== 入力＆UI =====
const keys = new Set();
let mouseDown = false, rightMouseDown = false;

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
window.addEventListener("mouseup", (e) => { if (e.button === 0) mouseDown = false; if (e.button === 2) rightMouseDown = false; });
renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());

window.addEventListener("mousemove", (e) => {
  if (state !== "playing" || !fighters[0]) return;
  if (document.pointerLockElement === renderer.domElement || rightMouseDown || mouseDown) {
    fighters[0].yaw -= e.movementX * 0.0026;
    fighters[0].pitch = Math.max(-0.55, Math.min(0.45, fighters[0].pitch - e.movementY * 0.0022));
  }
});

document.addEventListener("pointerlockchange", () => {
  lockHint.classList.toggle("hidden", document.pointerLockElement === renderer.domElement || state !== "playing");
});
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function setupUI() {
  const p1Sw = document.getElementById("p1Colors"), p2Sw = document.getElementById("p2Colors");
  AXOLOTL_SKINS.forEach((skin, idx) => {
    const b1 = document.createElement("button");
    b1.className = "swatch" + (idx === config.p1Skin ? " selected" : "");
    b1.style.background = skin.accent; b1.title = skin.name;
    b1.addEventListener("click", () => { config.p1Skin = idx; specialSpec.textContent = skin.spDesc; refreshSw(); });
    p1Sw.appendChild(b1);

    const b2 = document.createElement("button");
    b2.className = "swatch" + (idx === config.p2Skin ? " selected" : "");
    b2.style.background = skin.accent; b2.title = skin.name;
    b2.addEventListener("click", () => { config.p2Skin = idx; refreshSw(); });
    p2Sw.appendChild(b2);
  });
  function refreshSw() {
    [...p1Sw.children].forEach((el, i) => el.classList.toggle("selected", i === config.p1Skin));
    [...p2Sw.children].forEach((el, i) => el.classList.toggle("selected", i === config.p2Skin));
  }

  document.querySelectorAll("#stageGroup .choice-btn").forEach((b) => b.addEventListener("click", () => {
    config.stageId = b.dataset.stage;
    customGLTFScene = null;
    config.customStageName = null;
    stageDesc.textContent = MAP_META[config.stageId].desc;
    customStageStatus.textContent = "ここに .glb ファイルをドロップ、またはクリックして選択";
    btnClearStage.classList.add("hidden");
    document.querySelectorAll("#stageGroup .choice-btn").forEach((x) => x.classList.toggle("active", x === b));
    buildOpenWorld();
  }));

  document.querySelectorAll("#ruleGroup .choice-btn").forEach((b) => b.addEventListener("click", () => {
    config.rule = b.dataset.rule;
    document.querySelectorAll("#ruleGroup .choice-btn").forEach((x) => x.classList.toggle("active", x === b));
  }));
  document.querySelectorAll("#courseCountGroup .choice-btn").forEach((b) => b.addEventListener("click", () => {
    config.courseCount = Number(b.dataset.courses) || 18;
    document.querySelectorAll("#courseCountGroup .choice-btn").forEach((x) => x.classList.toggle("active", x === b));
  }));
  document.querySelectorAll("#diffGroup .choice-btn").forEach((b) => b.addEventListener("click", () => {
    config.difficulty = b.dataset.diff;
    document.querySelectorAll("#diffGroup .choice-btn").forEach((x) => x.classList.toggle("active", x === b));
  }));
  document.querySelectorAll("#weaponGroup .choice-btn").forEach((b) => b.addEventListener("click", () => {
    config.p1Weapon = b.dataset.w;
    weaponSpec.textContent = WEAPONS[config.p1Weapon].spec;
    document.querySelectorAll("#weaponGroup .choice-btn").forEach((x) => x.classList.toggle("active", x === b));
  }));

  const dropZone = document.getElementById("blenderDropZone"), fileInput = document.getElementById("stageFileInput");
  document.getElementById("btnPickStage").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", (e) => loadBlenderStageFile(e.target.files[0]));
  dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("dragover"); });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone.addEventListener("drop", (e) => { e.preventDefault(); dropZone.classList.remove("dragover"); if (e.dataTransfer.files[0]) loadBlenderStageFile(e.dataTransfer.files[0]); });
  btnClearStage.addEventListener("click", () => { customGLTFScene = null; config.customStageName = null; customStageStatus.textContent = "ここに .glb ファイルをドロップ、またはクリックして選択"; btnClearStage.classList.add("hidden"); buildOpenWorld(); });

  document.querySelectorAll("#weaponBar .wslot").forEach((slot) => slot.addEventListener("click", () => { if (state === "playing" && fighters[0]) fighters[0].switchWeapon(slot.dataset.w); }));
  document.getElementById("btnStart").addEventListener("click", () => { window.soundFX?.ensureContext(); startMatch(); });
  document.getElementById("btnRematch").addEventListener("click", startMatch);

  const backTitle = () => {
    state = "title"; window.soundFX?.stopBgm(); document.exitPointerLock?.();
    [hud, killFeed, weaponBar, crosshair, lockHint, miniMapCanvas, ringWarning, pauseOverlay, resultOverlay].forEach((e) => e.classList.add("hidden"));
    hideBanner(); titleOverlay.classList.remove("hidden");
  };
  document.getElementById("btnBackTitlePause").addEventListener("click", backTitle);
  document.getElementById("btnBackTitleResult").addEventListener("click", backTitle);
  document.getElementById("btnResume").addEventListener("click", () => { if (state === "paused") { state = "playing"; pauseOverlay.classList.add("hidden"); safePointerLock(); } });
  document.getElementById("btnPause").addEventListener("click", togglePause);
  document.getElementById("btnMute").addEventListener("click", () => {
    const muted = window.soundFX?.toggleMute();
    document.getElementById("btnMute").textContent = muted ? "🔇" : "🔊";
    if (!muted && state === "playing") window.soundFX?.startBgm();
  });

  // 🛒 ショップ
  const shopOverlay = document.getElementById("shopOverlay"), titlePoints = document.getElementById("titlePoints"), shopPoints = document.getElementById("shopPoints"), equippedSlots = document.getElementById("equippedSlots"), shopGrid = document.getElementById("shopGrid");
  function renderShop() {
    titlePoints.textContent = saveData.points;
    shopPoints.textContent = `${saveData.points} pt`;
    equippedSlots.innerHTML = "";
    for (let i = 0; i < 5; i++) {
      const uid = saveData.equipped[i], item = UPGRADE_CATALOG.find((u) => u.id === uid);
      const el = document.createElement("div");
      el.className = "eq-slot" + (i < 2 ? " boost" : "");
      el.innerHTML = `<div>${i < 2 ? "★1.5倍 枠" + (i + 1) : "枠" + (i + 1)}</div><div>${item ? item.name : "空き"}</div>`;
      if (item) el.addEventListener("click", () => { saveData.equipped.splice(i, 1); persistSave(); window.soundFX?.uiClick(); renderShop(); });
      equippedSlots.appendChild(el);
    }
    shopGrid.innerHTML = "";
    UPGRADE_CATALOG.forEach((u) => {
      const owned = saveData.owned[u.id] || 0;
      const card = document.createElement("div");
      card.className = "shop-item";
      card.innerHTML = `<div><div class="shop-item-title">${u.name} ${owned > 0 ? `(所持${owned})` : ""}</div><div class="shop-item-desc">${u.desc}</div></div><button class="mini-btn">${owned > 0 ? "装備 / 購入(" + u.price + ")" : "購入 " + u.price + "pt"}</button>`;
      card.querySelector("button").addEventListener("click", () => {
        if (owned > 0 && saveData.equipped.length < 5 && !saveData.equipped.includes(u.id)) { saveData.equipped.push(u.id); persistSave(); window.soundFX?.reloadDone(); renderShop(); }
        else if (saveData.points >= u.price) { saveData.points -= u.price; saveData.owned[u.id] = owned + 1; if (saveData.equipped.length < 5) saveData.equipped.push(u.id); persistSave(); window.soundFX?.reloadDone(); renderShop(); }
      });
      shopGrid.appendChild(card);
    });
  }
  document.getElementById("btnOpenShop").addEventListener("click", () => { renderShop(); shopOverlay.classList.remove("hidden"); });
  document.getElementById("btnCloseShop").addEventListener("click", () => shopOverlay.classList.add("hidden"));
  renderShop();

  document.querySelectorAll("#titleOverlay button").forEach((btn) => btn.addEventListener("click", () => window.soundFX?.uiClick()));

  let latestVer = null;
  async function checkUpdate() {
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      if (d?.version && d.version !== CURRENT_VERSION) { latestVer = d.version; btnUpdateApp.textContent = `🔄 新しいバージョン (${d.version}) に更新`; btnUpdateApp.classList.remove("hidden"); }
    } catch {}
  }
  btnUpdateApp.addEventListener("click", () => { window.location.href = `${window.location.pathname}?v=${encodeURIComponent(latestVer || Date.now())}`; });
  checkUpdate(); setInterval(() => { if (state === "title") checkUpdate(); }, 30000);
}

function togglePause() {
  if (state === "playing") { state = "paused"; document.exitPointerLock?.(); pauseOverlay.classList.remove("hidden"); }
  else if (state === "paused") { state = "playing"; pauseOverlay.classList.add("hidden"); safePointerLock(); }
}

// ===== メインループ =====
buildOpenWorld();
setupUI();

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  elapsed += dt;

  for (const sp of spectators) sp.mesh.position.y = sp.baseY + Math.abs(Math.sin(elapsed * 4.5 + sp.phase)) * 0.55;

  // リアル水面アニメ
  for (const aw of animatedWaters) {
    if (aw.type === "ring") {
      aw.mesh.rotation.y += aw.speed * dt;
      const pos = aw.geo.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setY(i, Math.sin(pos.getX(i) * 0.35 + elapsed * 3.4) * 0.1 + Math.cos(pos.getZ(i) * 0.35 + elapsed * 2.8) * 0.1);
      pos.needsUpdate = true;
    } else if (aw.type === "plane") {
      aw.tex.offset.x += aw.vx * dt; aw.tex.offset.y += aw.vy * dt;
    } else if (aw.type === "scroll") {
      aw.tex.offset.x += aw.vx * dt; aw.tex.offset.y += aw.vy * dt;
    }
  }

  // 動かせる浮き輪（流れるプール上）
  for (const fl of movableFloats) {
    const dx = fl.pos.x - POOL_CENTER.x, dz = fl.pos.z - POOL_CENTER.z;
    const r = Math.hypot(dx, dz);
    if (r > 24 && r < 60) { fl.vel.x += (-dz / r) * 1.5 * dt; fl.vel.z += (dx / r) * 1.5 * dt; }
    for (const f of fighters) {
      if (!f.alive || f.pos.y > 1.8) continue;
      const fx = fl.pos.x - f.pos.x, fz = fl.pos.z - f.pos.z, d = Math.hypot(fx, fz);
      if (d < fl.radius + 0.95 && d > 0.01) { fl.vel.x += (fx / d) * 12; fl.vel.z += (fz / d) * 12; }
    }
    fl.pos.x += fl.vel.x * dt; fl.pos.z += fl.vel.z * dt;
    fl.vel.multiplyScalar(Math.pow(0.18, dt));
    fl.mesh.position.set(fl.pos.x, 0.15 + Math.sin(elapsed * 3 + fl.bobPhase) * 0.12, fl.pos.z);
    fl.mesh.rotation.y += fl.rotSpeed * dt;
  }

  if (hitMarkerTimer > 0) { hitMarkerTimer -= dt; if (hitMarkerTimer <= 0) hitMarker.classList.add("hidden"); }
  damageFlash = Math.max(0, damageFlash - dt * 2.0);
  damageOverlay.style.opacity = damageFlash.toFixed(2);

  if (state === "intro") {
    stateTimer -= dt;
    if (stateTimer <= 0.45 && bannerMain.textContent === "DROP IN!!") { showBanner("BATTLE START!", "GO!!"); window.soundFX?.countdown(true); }
    if (stateTimer <= 0) { state = "playing"; hideBanner(); }
  } else if (state === "playing") {
    matchTimer -= dt;
    if (matchTimer <= 30 && !urgentTriggered) {
      urgentTriggered = true; hudTimer.classList.add("urgent"); window.soundFX?.urgentBell();
      showTempBanner("FINAL RING!", "残り 30 秒!!");
    }
    if (matchTimer <= 0) { matchTimer = 0; state = "finish"; stateTimer = 1.6; showBanner("TIME UP!", "FINISH!!"); window.soundFX?.ko(); }

    // 🔴 リング収縮
    if (ringState.active && ringState.radius > ringState.minRadius) {
      ringState.radius = Math.max(ringState.minRadius, ringState.radius - ringState.shrinkSpeed * dt);
      ringState.mesh.scale.set(ringState.radius, 1, ringState.radius);
    }

    // 📦 サプライビン回復
    for (const sb of supplyBins) {
      if (sb.cooldown > 0) { sb.cooldown -= dt; sb.lid.visible = sb.cooldown <= 0; continue; }
      for (const f of fighters) {
        if (!f.alive) continue;
        if (Math.hypot(f.pos.x - sb.x, f.pos.z - sb.z) < 2.6) {
          sb.cooldown = 18.0; sb.lid.visible = false;
          f.shield = f.maxShield; f.hp = Math.min(f.maxHp, f.hp + 45); f.special = Math.min(100, f.special + 25);
          if (f.isPlayer) { window.soundFX?.chargeReady(); showTempBanner("📦 サプライビン開封！", "シールド全回復 / HP+45 / ULT+25%"); }
          break;
        }
      }
    }

    for (const f of fighters) f.update(dt);
    updateTower(dt);

    // 3D弾丸更新（線分ヒット判定・インクなし！）
    for (let i = bullets3D.length - 1; i >= 0; i--) {
      const b = bullets3D[i];
      b.vel.y -= b.gravity * dt;
      const step = b.vel.clone().multiplyScalar(dt);
      const stepLen = step.length();
      b.traveled += stepLen;
      let hit = b.traveled >= b.maxDist;

      if (!hit && stepLen > 0.001) {
        raycaster.set(b.pos, step.clone().normalize());
        raycaster.far = stepLen + 0.15;
        const wHits = raycaster.intersectObjects(stageColliders, false);
        if (wHits.length > 0) { spawn3DSplash(wHits[0].point, 0xffe866, 3); hit = true; }
      }
      if (!hit) {
        const prevPos = b.pos.clone();
        b.pos.add(step); b.mesh.position.copy(b.pos);
        if (stepLen > 0.001) b.mesh.quaternion.setFromUnitVectors(UP_VEC, step.clone().normalize());
        const segDir = stepLen > 0.001 ? step.clone().divideScalar(stepLen) : UP_VEC;
        for (const f of fighters) {
          if (!f.alive || f.team === b.team) continue;
          const center = f.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
          const proj = Math.max(0, Math.min(stepLen, center.clone().sub(prevPos).dot(segDir)));
          const closest = prevPos.clone().addScaledVector(segDir, proj);
          if (closest.distanceTo(center) < 1.35) {
            f.takeDamage(b.damage, b.owner, b.isCrit);
            spawn3DSplash(closest, b.owner.skin.accentHex, 6);
            hit = true; break;
          }
        }
      }
      if (hit) { scene.remove(b.mesh); bullets3D.splice(i, 1); }
    }

    // グレネード＆毒弾
    for (let i = bombs3D.length - 1; i >= 0; i--) {
      const bm = bombs3D[i];
      bm.life -= dt; bm.vel.y -= 24 * dt; bm.pos.addScaledVector(bm.vel, dt); bm.mesh.position.copy(bm.pos);
      if (bm.pos.y <= 0.45) { bm.pos.y = 0.45; bm.vel.y *= -0.45; bm.vel.x *= 0.65; bm.vel.z *= 0.65; }
      if (bm.life <= 0) {
        if (bm.isPoison) {
          const pool = new THREE.Mesh(new THREE.CircleGeometry(5.2, 18), new THREE.MeshBasicMaterial({ color: 0x9b2cff, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
          pool.rotation.x = -Math.PI / 2; pool.position.set(bm.pos.x, 0.12, bm.pos.z); scene.add(pool);
          poisonPools3D.push({ owner: bm.owner, team: bm.team, x: bm.pos.x, z: bm.pos.z, radius: 5.2, life: 10.0, mesh: pool });
        } else {
          spawn3DSplash(bm.pos, 0xff597b, 16);
          if (bm.owner.isPlayer) window.soundFX?.bombExplode();
          for (const f of fighters) if (f.alive && f.team !== bm.team && f.pos.distanceTo(bm.pos) < 7.0) f.takeDamage(65, bm.owner, false);
        }
        scene.remove(bm.mesh); bombs3D.splice(i, 1);
      }
    }

    // 5種ウルト更新
    for (let i = fans3D.length - 1; i >= 0; i--) {
      const fn = fans3D[i];
      if (fn.warmup > 0) { fn.warmup -= dt; fn.blades.rotation.z += dt * 3; }
      else {
        fn.activeTime -= dt; fn.blades.rotation.z += dt * 26;
        for (const f of fighters) {
          if (!f.alive || f.team === fn.team) continue;
          const toF = f.pos.clone().sub(fn.pos);
          const proj = toF.x * fn.dir.x + toF.z * fn.dir.z;
          if (proj > 0 && proj < 28 && Math.hypot(toF.x - fn.dir.x * proj, toF.z - fn.dir.z * proj) < 5.5) {
            f.pos.x = Math.max(-HALF_WORLD + 2, Math.min(HALF_WORLD - 2, f.pos.x + fn.dir.x * 18 * dt));
            f.pos.z = Math.max(-HALF_WORLD + 2, Math.min(HALF_WORLD - 2, f.pos.z + fn.dir.z * 18 * dt));
          }
        }
        if (fn.activeTime <= 0) { scene.remove(fn.root); fans3D.splice(i, 1); }
      }
    }
    for (let i = homingBombs3D.length - 1; i >= 0; i--) {
      const hb = homingBombs3D[i]; hb.life -= dt;
      if (!hb.target || !hb.target.alive) hb.target = fighters.find((f) => f.alive && f.team !== hb.team) || null;
      if (hb.target) {
        const toT = hb.target.pos.clone().sub(hb.pos); toT.y = 0; const d = toT.length();
        if (d > 0.1) hb.pos.addScaledVector(toT.normalize(), 8.5 * dt);
        hb.mesh.position.set(hb.pos.x, Math.max(0, hb.pos.y), hb.pos.z);
        if (d < 2.2) hb.life = 0;
      }
      if (hb.life <= 0) {
        spawn3DSplash(hb.pos, hb.owner.skin.accentHex, 20); window.soundFX?.bombExplode();
        for (const f of fighters) if (f.alive && f.team !== hb.team && f.pos.distanceTo(hb.pos) < 7.0) f.takeDamage(80, hb.owner, true);
        scene.remove(hb.mesh); homingBombs3D.splice(i, 1);
      }
    }
    for (let i = poisonPools3D.length - 1; i >= 0; i--) {
      const pp = poisonPools3D[i]; pp.life -= dt;
      for (const f of fighters) if (f.alive && f.team !== pp.team && Math.hypot(f.pos.x - pp.x, f.pos.z - pp.z) < pp.radius) { f.poisonedTimer = Math.max(f.poisonedTimer, 3.5); f.poisonAttacker = pp.owner; }
      if (pp.life <= 0) { scene.remove(pp.mesh); poisonPools3D.splice(i, 1); }
    }
    for (let i = sushis3D.length - 1; i >= 0; i--) {
      const su = sushis3D[i]; su.life -= dt; su.pos.addScaledVector(su.dir, su.speed * dt); su.mesh.position.copy(su.pos);
      for (const f of fighters) if (f.alive && f.team !== su.team && Math.hypot(f.pos.x - su.pos.x, f.pos.z - su.pos.z) < 2.8) { f.takeDamage(75, su.owner, true); f.pos.addScaledVector(su.dir, 3.5); }
      if (su.life <= 0 || Math.abs(su.pos.x) > HALF_WORLD || Math.abs(su.pos.z) > HALF_WORLD) { scene.remove(su.mesh); sushis3D.splice(i, 1); }
    }

    for (let i = beams3D.length - 1; i >= 0; i--) {
      const l = beams3D[i]; l.life -= dt; l.mesh.material.opacity = Math.max(0, l.life / l.maxLife);
      if (l.life <= 0) { scene.remove(l.mesh); beams3D.splice(i, 1); }
    }
    for (let i = splashes3D.length - 1; i >= 0; i--) {
      const s = splashes3D[i]; s.life -= dt; s.vel.y -= 22 * dt; s.mesh.position.addScaledVector(s.vel, dt);
      if (s.life <= 0) { scene.remove(s.mesh); splashes3D.splice(i, 1); }
    }

    const p1 = fighters[0];
    if (p1 && p1.alive) {
      const wi = getWaterInfoAt(p1.pos.x, p1.pos.z);
      underwaterTint.style.opacity = wi.inWater && p1.pos.y < wi.surfaceY - 0.15 ? "1" : "0";
      if (p1.weapon.chargeable && p1.isCharging) { chargeWrap.classList.remove("hidden"); chargeFill.style.width = `${Math.round(p1.chargeRatio * 100)}%`; }
      else chargeWrap.classList.add("hidden");
    } else underwaterTint.style.opacity = "0";

    updateHud();
  } else if (state === "finish") {
    stateTimer -= dt;
    if (stateTimer <= 0) showResult();
  }

  updateCamera();
  renderer.render(scene, camera);
}

try { requestAnimationFrame(animate); } catch (err) { bootError.textContent = "3Dエラー: " + err.message; bootError.classList.remove("hidden"); }
