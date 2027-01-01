import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// ===== 超広大オープンワールド定数（520x520・インク廃止・APEXスタイル！） =====
const WORLD_SIZE = 520;
const HALF_WORLD = WORLD_SIZE / 2;
const TOWER_GOAL_X = 95;
const AXO_LEN = 2.2;
const BASE_HP = 100;
const CURRENT_VERSION = "5.1";

const MAP_META = {
  resort_pool: {
    name: "🌊 ゆるかわリゾートプール",
    desc: "パステル色の流れるプール・大きいプール・深いプール・屋台通りが揃う夢のリゾート！",
    sky: 0x9ce3ff, fog: 0xaee9ff,
  },
  amazon_brazil: {
    name: "🌿 ゆるかわアマゾン川",
    desc: "パステルグリーンの森・アマゾン川・お花の畑・おもちゃ箱みたいなブラジルの村！",
    sky: 0xa8f0c6, fog: 0xb8f5d2,
  },
  pacific_tropics: {
    name: "🌺 ゆるかわ南国・太平洋",
    desc: "マシュマロ雲と虹の下、南国の島・プレート段差・海底火山・マリアナ海溝を探検！",
    sky: 0x8be4ff, fog: 0x9eebff,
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
  rule: "br", // 'br' | 'tdm' | 'tower'
  stageId: "resort_pool", // 'resort_pool' | 'amazon_brazil' | 'pacific_tropics'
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

const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.2, 920);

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

// ===== マップ別の地面テクスチャ生成（ミックスせず各世界観に特化！） =====
function createGroundTextureForMap(stageId) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext("2d");

  if (stageId === "amazon_brazil") {
    // 🌿 アマゾン川・ブラジル（ジャングル・川・畑・村）
    g.fillStyle = "#2b6342";
    g.fillRect(0, 0, 1024, 1024);
    // 中央のアマゾン大河
    g.fillStyle = "#196f6b";
    g.fillRect(435, 0, 154, 1024);
    // 北東：ブラジル畑エリア（茶色い土＋作物の畝）
    g.fillStyle = "#7a5330";
    g.fillRect(630, 120, 290, 310);
    g.fillStyle = "#48a856";
    for (let y = 135; y < 420; y += 20) g.fillRect(645, y, 260, 9);
    // 南東：村の土広場
    g.fillStyle = "#b58b5a";
    g.fillRect(630, 560, 300, 320);
  } else if (stageId === "pacific_tropics") {
    // 🌺 南国・太平洋（太平洋ブルー・南国砂浜島・プレート境界・マリアナ海溝）
    g.fillStyle = "#147aa8";
    g.fillRect(0, 0, 1024, 1024);
    // 南国の白い砂浜島（中央＆北東＆南西）
    g.fillStyle = "#f4dc9e";
    [[512, 512, 175], [760, 260, 140], [260, 760, 145]].forEach(([cx, cy, r]) => {
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    });
    // マリアナ海溝（南東の超深い濃紺エリア）
    g.fillStyle = "#04162b";
    g.fillRect(600, 610, 240, 280);
    g.strokeStyle = "#00ccff";
    g.lineWidth = 5;
    g.strokeRect(600, 610, 240, 280);
    // プレート境界ライン
    g.strokeStyle = "rgba(255, 190, 90, 0.55)";
    g.lineWidth = 10;
    g.beginPath(); g.moveTo(100, 180); g.lineTo(920, 820); g.stroke();
  } else {
    // 🌊 大型リゾートプール（白いタイル広場・流れるプール・大きいプール・深いプール・屋台通り）
    g.fillStyle = "#efeae0";
    g.fillRect(0, 0, 1024, 1024);
    // 北：屋台ストリート舗装
    g.fillStyle = "#d9cfc1";
    g.fillRect(100, 170, 824, 110);
    // 西：流れるプール底
    g.fillStyle = "#1582ba";
    g.beginPath(); g.arc(325, 472, 120, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#efeae0";
    g.beginPath(); g.arc(325, 472, 46, 0, Math.PI * 2); g.fill();
    // 東：大きいプール底
    g.fillStyle = "#1492cc";
    g.fillRect(580, 360, 240, 260);
    // 南：深いプール（ダイビングプール）底
    g.fillStyle = "#093c66";
    g.fillRect(420, 680, 184, 160);
  }

  g.strokeStyle = "rgba(255,255,255,0.06)";
  g.lineWidth = 1.5;
  for (let i = 0; i <= 1024; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const floorMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
  new THREE.MeshStandardMaterial({ map: createGroundTextureForMap("resort_pool"), roughness: 0.85 })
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

// ===== 各マップの水深判定（流れるプール・大きいプール・深いプール・アマゾン川・マリアナ海溝！） =====
const POOL_CENTER = { x: -95, z: -20 };
function getWaterInfoAt(wx, wz) {
  if (customGLTFScene) return { inWater: false, bottomY: 0, surfaceY: 0, biome: "custom" };
  if (config.stageId === "resort_pool") {
    // 1. 流れるプール（ドーナツ半径 24〜60）
    const pr = Math.hypot(wx - POOL_CENTER.x, wz - POOL_CENTER.z);
    if (pr > 24.0 && pr < 60.0) return { inWater: true, bottomY: -1.5, surfaceY: 0.28, biome: "pool" };
    // 2. 大きいプール（X: +35〜+155, Z: -75〜+55）
    if (wx > 35 && wx < 155 && wz > -75 && wz < 55) return { inWater: true, bottomY: -1.8, surfaceY: 0.28, biome: "bigpool" };
    // 3. 深いプール（ダイビングプール X: -45〜+45, Z: +85〜+165 水深 -4.5m!）
    if (wx > -45 && wx < 45 && wz > 85 && wz < 165) return { inWater: true, bottomY: -4.5, surfaceY: 0.28, biome: "deeppool" };
  } else if (config.stageId === "amazon_brazil") {
    // アマゾン大河（X: -38〜+38）
    if (Math.abs(wx) < 38) return { inWater: true, bottomY: -1.8, surfaceY: 0.25, biome: "river" };
  } else if (config.stageId === "pacific_tropics") {
    // マリアナ海溝（南東 X: +45〜+165, Z: +50〜+190 超深海 -8.5m!!）
    if (wx > 45 && wx < 165 && wz > 50 && wz < 190) return { inWater: true, bottomY: -8.5, surfaceY: 0.2, biome: "mariana" };
    // 太平洋の浅瀬（南国島の周囲）
    const onIsland =
      Math.hypot(wx, wz) < 86 ||
      Math.hypot(wx - 125, wz + 125) < 70 ||
      Math.hypot(wx + 125, wz - 125) < 72;
    if (!onIsland) return { inWater: true, bottomY: -1.6, surfaceY: 0.22, biome: "ocean" };
  }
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
  const meta = MAP_META[config.stageId] || MAP_META.resort_pool;
  scene.background = new THREE.Color(meta.sky);
  scene.fog = new THREE.Fog(meta.fog, 180, 540);
  floorMesh.material.map = createGroundTextureForMap(config.stageId);
  floorMesh.material.needsUpdate = true;

  // 周囲の海＆太陽
  const oceanTex = createWaterTexture("#008ec2", "rgba(180,245,255,0.4)", "rgba(255,255,255,0.3)");
  oceanTex.repeat.set(36, 36);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.15 }));
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -1.5;
  stageGroup.add(ocean);
  animatedWaters.push({ type: "scroll", tex: oceanTex, vx: 0.06, vy: 0.04 });

  const sun = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfff5b8 }));
  sun.position.set(190, 150, -210);
  stageGroup.add(sun);

  // 🌈 ゆるかわいいパステル虹 ＆ マシュマロ雲！
  const rainbowCols = [0xff8fab, 0xffc875, 0xfff085, 0x8ef5a8, 0x8ae3ff, 0xc79bff];
  rainbowCols.forEach((col, i) => {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(195 - i * 4.5, 2.2, 8, 48, Math.PI),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55 })
    );
    arc.position.set(0, 0, -230);
    stageGroup.add(arc);
  });
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 14; i++) {
    const cg = new THREE.Group();
    const ang = (i / 14) * Math.PI * 2;
    cg.position.set(Math.cos(ang) * 210, 58 + (i % 4) * 14, Math.sin(ang) * 210);
    for (let j = 0; j < 3; j++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(9 + j * 2.5, 12, 10), cloudMat);
      m.position.set((j - 1) * 9, (j % 2) * 3, 0);
      cg.add(m);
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

  if (config.stageId === "resort_pool") {
    // ===== ① 🌊 大型リゾートプール（流れるプール・大きいプール・深いプール・屋台通り） =====
    // 1. 流れるプール（ドーナツ水流・浮き輪のみ！）
    const poolTex = createWaterTexture("rgba(12, 168, 224, 0.55)", "rgba(215, 252, 255, 0.78)", "rgba(255, 255, 255, 0.6)");
    poolTex.repeat.set(12, 12);
    const poolGeo = new THREE.RingGeometry(24.0, 60.0, 72, 12);
    poolGeo.rotateX(-Math.PI / 2);
    const poolWater = new THREE.Mesh(poolGeo, new THREE.MeshStandardMaterial({ map: poolTex, color: 0x3ad6ff, transparent: true, opacity: 0.62, roughness: 0.06, depthWrite: false }));
    poolWater.position.set(POOL_CENTER.x, 0.28, POOL_CENTER.z);
    stageGroup.add(poolWater);
    animatedWaters.push({ type: "ring", mesh: poolWater, geo: poolGeo, speed: -0.1 });
    // 動かせる浮き輪（流れるプール上は浮き輪のみ！）
    addDuckFloat(POOL_CENTER.x - 34, POOL_CENTER.z - 22, 0xffe047, true);
    addDuckFloat(POOL_CENTER.x + 34, POOL_CENTER.z + 22, 0xff85b8, true);
    addDuckFloat(POOL_CENTER.x - 38, POOL_CENTER.z + 20, 0x4ff27c, false);
    addDuckFloat(POOL_CENTER.x + 38, POOL_CENTER.z - 20, 0x4cc9f0, false);
    addDuckFloat(POOL_CENTER.x, POOL_CENTER.z + 42, 0xff9f1c, false);
    addDuckFloat(POOL_CENTER.x, POOL_CENTER.z - 42, 0xb565f2, false);
    // 中央リゾート島
    addSteppedPlatform(POOL_CENTER.x, POOL_CENTER.z, 16, 2.4, 14, 0xf7d794, 0xff85a2);

    // 2. 大きいプール（東側 120x130 の巨大プール＋コースロープ！）
    const bigTex = createWaterTexture("rgba(18, 178, 232, 0.55)", "rgba(215, 252, 255, 0.7)", "rgba(255, 255, 255, 0.5)");
    bigTex.repeat.set(8, 8);
    const bigPool = new THREE.Mesh(new THREE.PlaneGeometry(120, 130), new THREE.MeshStandardMaterial({ map: bigTex, transparent: true, opacity: 0.6, roughness: 0.08, depthWrite: false }));
    bigPool.rotation.x = -Math.PI / 2; bigPool.position.set(95, 0.28, -10); stageGroup.add(bigPool);
    animatedWaters.push({ type: "scroll", tex: bigTex, vx: 0.04, vy: 0.06 });
    for (let lx = 55; lx <= 135; lx += 20) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 128, 6), new THREE.MeshBasicMaterial({ color: lx % 40 === 15 ? 0xff4f94 : 0xffe866 }));
      rope.rotation.x = Math.PI / 2; rope.position.set(lx, 0.35, -10); stageGroup.add(rope);
    }

    // 3. 深いプール（南側 水深 -4.5m ＋ 3段飛び込み台タワー！）
    const deepPool = new THREE.Mesh(new THREE.PlaneGeometry(90, 80), new THREE.MeshStandardMaterial({ color: 0x074b7a, transparent: true, opacity: 0.68, roughness: 0.08, depthWrite: false }));
    deepPool.rotation.x = -Math.PI / 2; deepPool.position.set(0, 0.28, 125); stageGroup.add(deepPool);
    // 飛び込み台タワー（3段）
    addSteppedPlatform(0, 74, 10, 3.2, 8, 0xffffff, 0x00b4d8);
    addStageBox(0, 3.4, 83, 3.2, 0.4, 11, 0xffe866, true); // 飛び込み板！
    addSteppedPlatform(-14, 74, 7, 5.2, 7, 0xffffff, 0xff597b);
    addStageBox(-14, 5.4, 82, 2.8, 0.4, 10, 0xff597b, true); // 高い飛び込み板！

    // 4. 屋台通り（北側 Z=-155 に6軒のカラフルな屋台！）
    const stallColors = [0xff4f94, 0x00ccff, 0xffbe0b, 0x4ff27c, 0xff7714, 0xb565f2];
    for (let i = 0; i < 6; i++) addFoodStall(-110 + i * 44, -155, stallColors[i]);

    // 5. 巨大螺旋ウォータースライダー＆リゾートホテル＆ビーチパラソル＆カバナ＆ヤシの木＆観戦ウーパー
    const slidePts = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32, a = t * Math.PI * 3.5;
      slidePts.push(new THREE.Vector3(-185 + Math.cos(a) * 14, 38 - t * 36, -155 + Math.sin(a) * 14));
    }
    stageGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(slidePts), 48, 2.2, 10, false), new THREE.MeshStandardMaterial({ color: 0xff597b, roughness: 0.25 })));

    // ⛱️ ビーチパラソル＆デッキチェア（リゾート感たっぷり！）
    const uCols = [0xff6b9d, 0x4cc9f0, 0xffe066, 0x4ff27c, 0xff9f43, 0xc79bff];
    [
      [-168, -20, 0.5], [-168, 20, 0.3], [-20, -45, 0], [-20, 20, 0],
      [170, -45, -0.5], [170, 5, -0.3], [170, 50, -0.2],
      [-65, 115, 0.8], [65, 115, -0.8], [-65, 155, 0.4], [65, 155, -0.4],
    ].forEach(([ux, uz, rot], i) => addBeachUmbrella(ux, uz, uCols[i % uCols.length], rot));

    // 🏕️ リゾートガゼボ＆お花畑＆ビーチボール＆お祭りフラッグ
    [[-165, -95, 0xff8fab], [165, -95, 0x72efdd], [-135, 130, 0xffe066], [135, 130, 0xc79bff]].forEach(([cx, cz, col]) => addResortCabana(cx, cz, col));
    [[-125, -138], [-65, -138], [0, -138], [65, -138], [125, -138], [-90, 75], [90, 75]].forEach(([fx, fz]) => addFlowerCluster(fx, fz, 7));
    for (let i = 0; i < 18; i++) {
      const flag = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.2, 3), new THREE.MeshBasicMaterial({ color: uCols[i % uCols.length] }));
      flag.rotation.x = Math.PI;
      flag.position.set(-110 + i * 13, 8.2 + Math.sin(i * 0.7) * 0.6, -145);
      stageGroup.add(flag);
    }
    [[-15, 55, 0xff6b9d], [18, 45, 0x4cc9f0], [-140, 80, 0xffe066], [140, 85, 0x4ff27c]].forEach(([bx, bz, col]) => {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(2.0, 14, 12), new THREE.MeshStandardMaterial({ color: col, roughness: 0.25 }));
      ball.position.set(bx, 2.0, bz); stageGroup.add(ball);
    });

    [[-180, -60], [-180, 60], [190, -80], [190, 80], [-140, 175], [140, 175], [0, -210], [-95, -185], [95, -185], [-170, 120], [170, 120]].forEach(([px, pz]) => addPalmTree(px, pz, 1.55));
    [[-210, 0, 26, 36, 70, 0xfff8ec], [210, 0, 26, 32, 70, 0xffe8d6]].forEach(([hx, hz, w, h, d, col]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: col }));
      b.position.set(hx, h / 2, hz); stageGroup.add(b);
    });
    for (let i = 0; i < 8; i++) {
      const sp = createAxolotlMesh(AXOLOTL_SKINS[i % AXOLOTL_SKINS.length], true);
      sp.root.position.set(-28 + i * 8, 0.2, -98); stageGroup.add(sp.root);
      spectators.push({ mesh: sp.root, baseY: 0.2, phase: i });
    }
  } else if (config.stageId === "amazon_brazil") {
    // ===== ② 🌿 アマゾン川・ブラジル（大自然ジャングル・大河・畑・ブラジルの村） =====
    // 1. 雄大なアマゾン川（中央を南北に貫く！）
    const riverTex = createWaterTexture("rgba(18, 128, 122, 0.56)", "rgba(170, 245, 225, 0.5)", "rgba(255, 255, 255, 0.35)");
    riverTex.repeat.set(5, 16);
    const riverGeo = new THREE.PlaneGeometry(76, WORLD_SIZE - 20, 14, 36);
    riverGeo.rotateX(-Math.PI / 2);
    const riverMesh = new THREE.Mesh(riverGeo, new THREE.MeshStandardMaterial({ map: riverTex, color: 0x26b5a9, transparent: true, opacity: 0.58, roughness: 0.1, depthWrite: false }));
    riverMesh.position.set(0, 0.25, 0); stageGroup.add(riverMesh);
    animatedWaters.push({ type: "plane", mesh: riverMesh, geo: riverGeo, tex: riverTex, vx: 0, vy: 0.18 });
    // 北の崖の大滝＆雄大な大自然の山々
    const fallTex = createWaterTexture("#36c2d6", "rgba(255,255,255,0.75)", "rgba(255,255,255,0.85)");
    fallTex.repeat.set(3, 3);
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(58, 48), new THREE.MeshStandardMaterial({ map: fallTex, transparent: true, opacity: 0.88 }));
    wf.position.set(0, 22, -252); stageGroup.add(wf);
    animatedWaters.push({ type: "scroll", tex: fallTex, vx: 0, vy: 0.95 });
    [[-160, -290, 95, 95, 0x2d6a4f], [160, -290, 105, 105, 0x40916c], [-290, -80, 90, 88, 0x2b6e4e], [-290, 120, 95, 82, 0x388e5c], [290, 0, 85, 76, 0x52b788]].forEach(([mx, mz, r, h, c]) => addDistantMountain(mx, mz, r, h, c));
    // スイレンの葉＆花を川面にたっぷり浮かべる！
    for (let i = 0; i < 16; i++) addWaterLily(-26 + (i % 5) * 13, -195 + i * 25, 0.9 + (i % 3) * 0.25);
    // 川をまたぐ丸太橋
    addSteppedPlatform(0, -65, 24, 2.2, 10, 0x8d5524, 0x74c69d);
    addSteppedPlatform(0, 65, 24, 2.2, 10, 0x8d5524, 0x74c69d);

    // 2. 西側：深い大自然ジャングル（多層巨木・苔の丘・苔岩・お花畑・遺跡段差）
    addHillMound(-115, -90, 24, 8.5, 0x2d6a4f);
    addHillMound(-125, 85, 26, 9.0, 0x40916c);
    addSteppedPlatform(-145, 0, 26, 4.2, 22, 0x7f8c7d, 0x95d5b2); // 遺跡ピラミッド！
    for (let i = 0; i < 24; i++) {
      const tx = -60 - (i % 6) * 34, tz = -195 + Math.floor(i / 6) * 120 + (i % 2) * 28;
      addRainforestTree(tx, tz, 0.9 + (i % 3) * 0.22);
    }
    [[-52, -120, 4.5], [-55, 25, 5.2], [-95, 160, 6.0], [50, -145, 4.2], [50, 145, 4.8]].forEach(([rx, rz, r]) => addMossyBoulder(rx, rz, r));
    [[-50, -40], [-52, 40], [52, -45], [52, 45], [96, -20], [96, 20], [-95, -20]].forEach(([fx, fz]) => addFlowerCluster(fx, fz, 7));

    // 3. 北東側：ブラジルの広大な畑（作物の畝＆納屋）
    for (let row = 0; row < 8; row++) {
      const crop = new THREE.Mesh(new THREE.BoxGeometry(92, 1.6, 4.2), new THREE.MeshStandardMaterial({ color: row % 2 === 0 ? 0x52b788 : 0x74c69d }));
      crop.position.set(148, 0.8, -175 + row * 17); stageGroup.add(crop);
    }
    addVillageHouse(205, -135, 0xd4a373, 0x9b2226, -Math.PI / 2); // 農家の納屋

    // 4. 南東側：カラフルなブラジルの村（家々＋村の広場＋応援ウーパー！）
    const hCols = [[0xffd166, 0xe63946], [0x8ecae6, 0xfb8500], [0xffafcc, 0x219ebc], [0xcaffbf, 0xff595e], [0xfde4cf, 0x8338ec], [0xfff1d0, 0xe76f51]];
    [
      [110, 75], [155, 75], [198, 95], [110, 145], [155, 155], [198, 160],
    ].forEach(([hx, hz], idx) => addVillageHouse(hx, hz, hCols[idx][0], hCols[idx][1], (idx % 3) * 0.4));
    addSteppedPlatform(145, 115, 16, 2.2, 14, 0xd4a373, 0xffe866);
    for (let i = 0; i < 6; i++) {
      const sp = createAxolotlMesh(AXOLOTL_SKINS[i % AXOLOTL_SKINS.length], true);
      sp.root.position.set(130 + i * 6, 2.3, 115); stageGroup.add(sp.root);
      spectators.push({ mesh: sp.root, baseY: 2.3, phase: i });
    }
  } else {
    // ===== ③ 🌺 南国・太平洋（南国リゾート島・地殻プレート段差・海底火山・マリアナ海溝） =====
    // 1. 太平洋の海面
    const pacTex = createWaterTexture("rgba(10, 132, 195, 0.52)", "rgba(180, 245, 255, 0.6)", "rgba(255, 255, 255, 0.45)");
    pacTex.repeat.set(16, 16);
    const pacWater = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE), new THREE.MeshStandardMaterial({ map: pacTex, transparent: true, opacity: 0.55, roughness: 0.08, depthWrite: false }));
    pacWater.rotation.x = -Math.PI / 2; pacWater.position.y = 0.22; stageGroup.add(pacWater);
    animatedWaters.push({ type: "scroll", tex: pacTex, vx: 0.07, vy: 0.05 });

    // 2. 地殻プレートの巨大段差（太平洋プレートの境界テラス！）
    addSteppedPlatform(-30, -36, 54, 3.6, 20, 0x5c6b73, 0xffb703);
    addSteppedPlatform(35, 34, 48, 2.8, 20, 0x6d7d87, 0x4cc9f0);
    addSteppedPlatform(-95, 55, 34, 3.2, 24, 0x5c6b73, 0x4ff27c);

    // 3. 海底火山（北西にそびえるマグマ火口！）＆遠景の南国火山島
    addUnderwaterVolcano(volcanoPos.x, volcanoPos.z);
    [[-280, -240, 85, 78, 0x3b6e5c], [280, -230, 90, 82, 0x48826b], [290, 220, 80, 68, 0x3c7361]].forEach(([mx, mz, r, h, c]) => addDistantMountain(mx, mz, r, h, c));

    // 4. マリアナ海溝（南東に口を開ける超深海 -8.5m ＆ 観測ブリッジ！）
    const trenchRimMat = new THREE.MeshStandardMaterial({ color: 0x16263b, roughness: 0.85 });
    const trenchWallN = new THREE.Mesh(new THREE.BoxGeometry(120, 10, 6), trenchRimMat);
    trenchWallN.position.set(105, -4.5, 48); stageGroup.add(trenchWallN);
    const trenchWallS = new THREE.Mesh(new THREE.BoxGeometry(120, 10, 6), trenchRimMat);
    trenchWallS.position.set(105, -4.5, 192); stageGroup.add(trenchWallS);
    // 海溝の上を跨ぐ観測ブリッジ
    addSteppedPlatform(105, 120, 18, 2.6, 130, 0x2b3b52, 0x00ccff);

    // 5. 南国のリゾート島々（ヤシの木・パラソル・カバナ・ハイビスカス・コテージ・応援ウーパー）
    const pCols = [0xff6b9d, 0xffe066, 0x4cc9f0];
    [[0, 0], [125, -125], [-125, 125]].forEach(([ix, iz], idx) => {
      addHillMound(ix, iz, 28, 3.2, 0xf4dc9e);
      addPalmTree(ix - 22, iz - 18, 1.55);
      addPalmTree(ix + 22, iz + 18, 1.45);
      addPalmTree(ix - 20, iz + 22, 1.3);
      addBeachUmbrella(ix - 34, iz + 16, pCols[idx % 3], idx);
      addBeachUmbrella(ix + 32, iz - 22, pCols[(idx + 1) % 3], -idx);
      addFlowerCluster(ix - 12, iz + 28, 7);
      addFlowerCluster(ix + 16, iz - 28, 7);
      if (idx > 0) addResortCabana(ix - 16, iz - 20, pCols[idx % 3]);
      addVillageHouse(ix + 24, iz - 26, 0xf7e1b5, 0xd4a373, idx);
    });
    for (let i = 0; i < 6; i++) {
      const sp = createAxolotlMesh(AXOLOTL_SKINS[i % AXOLOTL_SKINS.length], true);
      sp.root.position.set(-45 + i * 6, 3.65, -36); stageGroup.add(sp.root);
      spectators.push({ mesh: sp.root, baseY: 3.65, phase: i });
    }
  }

  // 📦 各マップ共通：APEX風 サプライビン（16個）
  [
    [-40, -40], [40, 40], [-40, 40], [40, -40],
    [-120, -40], [120, -40], [-120, 40], [120, 40],
    [-160, -140], [160, -140], [-160, 140], [160, 140],
    [0, -140], [0, 140], [-180, 0], [180, 0],
  ].forEach(([bx, bz]) => addSupplyBin(bx, bz));

  // 🛫 各マップ共通：APEX風 ジャンプタワー（6基：超広大520x520を爽快に滑空移動！）
  [[-190, -180], [190, -180], [-190, 180], [190, 180], [0, -195], [0, 195]].forEach(([jx, jz]) => addJumpTower(jx, jz));
}

// ===== 🔴 APEX風 収縮リング =====
const ringState = { active: false, radius: 248, minRadius: 18, shrinkSpeed: 1.55, mesh: null };
function setupRing() {
  if (ringState.mesh) scene.remove(ringState.mesh);
  ringState.active = config.rule === "br";
  ringState.radius = 248;
  if (!ringState.active) return;
  const geo = new THREE.CylinderGeometry(1, 1, 55, 64, 1, true);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff2e55, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
  ringState.mesh = new THREE.Mesh(geo, mat);
  ringState.mesh.position.y = 27.5;
  ringState.mesh.scale.set(ringState.radius, 1, ringState.radius);
  scene.add(ringState.mesh);
}

// ===== 🚃 手漕ぎトロッコ（全マップの名所をぐるっと巡る超ロング地面コース！） =====
const towerGroup = new THREE.Group();
scene.add(towerGroup);
const towerState = {
  active: false, progress: 0, x: 0, y: 0, z: 0, yaw: 0, curve: null,
  bestTeam0: 0, bestTeam1: 0, riderTeam: -1, idleTimer: 0,
  mover: null, beaconMesh: null, rimMesh: null, leverGroup: null, wheels: [], pumpPhase: 0,
};

function buildTowerRouteCurve() {
  let pts;
  if (config.stageId === "resort_pool") {
    // 🌊 リゾートプール大周遊コース（西ホテル＆流れるプール沿い → 屋台通り → 東カバナ＆大プール沿い → 深いプール南広場！100%地面の上）
    pts = [
      [-172, 48], [-172, -60], [-145, -125], [-72, -122], [0, -118],
      [75, -122], [166, -98], [176, -15], [168, 72], [108, 118], [58, 178],
    ];
  } else if (config.stageId === "amazon_brazil") {
    // 🌿 アマゾン・ブラジル大周遊コース（北の川岸 → ブラジルの広大な畑＆納屋 → 川沿いのお花畑 → カラフルな村＆広場 → 南の川岸！100%地面の上）
    pts = [
      [54, -188], [118, -196], [192, -162], [202, -82], [126, -42],
      [58, -12], [58, 48], [122, 92], [174, 134], [132, 194], [58, 188],
    ];
  } else {
    // 🌺 南国リゾート島大周遊コース（西ビーチ → 北西パラソル → 北プレート段差 → 東ビーチ → 中央の砂の丘 → お花畑 → 南プレート → 南東ラグーン！100%地面の上）
    pts = [
      [-68, 22], [-58, -42], [-10, -68], [42, -52], [66, -6],
      [14, 6], [-28, 30], [16, 68], [64, 34],
    ];
  }
  return new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
}

function getTowerCurvePos(prog) {
  if (!towerState.curve) towerState.curve = buildTowerRouteCurve();
  const t = Math.max(0, Math.min(1, (prog + 1) / 2));
  const p = towerState.curve.getPoint(t);
  return { x: p.x, z: p.z };
}

function getTowerSurfaceY(x, z) {
  let surfY = 0;
  raycaster.set(new THREE.Vector3(x, 50, z), DOWN_VEC);
  raycaster.far = 80;
  const hits = raycaster.intersectObjects(stageColliders, false);
  for (const h of hits) {
    if (h.point.y > surfY) surfY = h.point.y;
  }
  return surfY;
}

function setupTowerForMatch() {
  while (towerGroup.children.length > 0) towerGroup.remove(towerGroup.children[0]);
  towerState.active = config.rule === "tower";
  towerState.curve = buildTowerRouteCurve();
  towerState.progress = 0; towerState.bestTeam0 = 0; towerState.bestTeam1 = 0;
  towerState.riderTeam = -1; towerState.idleTimer = 0; towerState.wheels = []; towerState.pumpPhase = 0;
  if (!towerState.active) return;

  scene.updateMatrixWorld(true);

  // 🛤️ 2本の鉄レール＋木の枕木を大周遊コース全体にわたって地面の上に敷設！
  const leftRailPts = [], rightRailPts = [];
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });
  const steps = 150;
  for (let i = 0; i <= steps; i++) {
    const p = -1 + (i / steps) * 2;
    const pt = getTowerCurvePos(p);
    const ptNext = getTowerCurvePos(Math.min(1, p + 0.008));
    const sy = getTowerSurfaceY(pt.x, pt.z);
    const dx = ptNext.x - pt.x, dz = ptNext.z - pt.z;
    const len = Math.max(0.001, Math.hypot(dx, dz));
    const nx = -dz / len, nz = dx / len;
    leftRailPts.push(new THREE.Vector3(pt.x + nx * 1.15, sy + 0.2, pt.z + nz * 1.15));
    rightRailPts.push(new THREE.Vector3(pt.x - nx * 1.15, sy + 0.2, pt.z - nz * 1.15));
    const sl = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.14, 0.55), sleeperMat);
    sl.position.set(pt.x, sy + 0.08, pt.z);
    sl.rotation.y = Math.atan2(dx, dz);
    towerGroup.add(sl);
  }
  const railMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, metalness: 0.65, roughness: 0.3 });
  towerGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftRailPts), 180, 0.13, 6, false), railMat));
  towerGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightRailPts), 180, 0.13, 6, false), railMat));

  // 🚃 手漕ぎトロッコ本体！
  const mover = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.6 });
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x3b4252, metalness: 0.6, roughness: 0.35 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.42, 5.2), woodMat);
  deck.position.y = 0.62;
  mover.add(deck);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.22, 5.45), new THREE.MeshStandardMaterial({ color: 0xffe866, emissive: 0xffe866, emissiveIntensity: 0.25 }));
  rim.position.y = 0.84;
  mover.add(rim);
  // 4つの鉄の車輪
  const wheels = [];
  [[-1.25, -1.6], [1.25, -1.6], [-1.25, 1.6], [1.25, 1.6]].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 12), darkIron);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.42, wz);
    mover.add(wh);
    wheels.push(wh);
  });

  // 真ん中の手漕ぎシーソーレバー台座！
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 1.25, 10), darkIron);
  stand.position.set(0, 1.4, 0);
  mover.add(stand);

  const leverGroup = new THREE.Group();
  leverGroup.position.set(0, 1.98, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 2.3), new THREE.MeshStandardMaterial({ color: 0xff597b, roughness: 0.35 }));
  leverGroup.add(beam);
  [-1.1, 1.1].forEach((hz) => {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.35, 10), new THREE.MeshStandardMaterial({ color: 0xffe866 }));
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.08, hz);
    leverGroup.add(handle);
  });
  mover.add(leverGroup);

  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.62), new THREE.MeshStandardMaterial({ color: 0xffe866, emissive: 0xffe866, emissiveIntensity: 0.75 }));
  beacon.position.y = 3.15;
  mover.add(beacon);

  const startPt = getTowerCurvePos(0);
  const nextPt = getTowerCurvePos(0.02);
  towerState.x = startPt.x;
  towerState.z = startPt.z;
  towerState.y = getTowerSurfaceY(startPt.x, startPt.z);
  towerState.yaw = Math.atan2(nextPt.x - startPt.x, nextPt.z - startPt.z);
  mover.position.set(towerState.x, towerState.y, towerState.z);
  mover.rotation.y = towerState.yaw;
  towerGroup.add(mover);
  towerState.mover = mover;
  towerState.beaconMesh = beacon;
  towerState.rimMesh = rim;
  towerState.leverGroup = leverGroup;
  towerState.wheels = wheels;
}

function updateTower(dt) {
  if (!towerState.active || state !== "playing") return;
  let c0 = 0, c1 = 0;
  for (const f of fighters) {
    if (!f.alive) continue;
    if (f.isPumpingCart) {
      if (f.team === 0) c0++; else c1++;
    }
  }
  // 手漕ぎトロッコは長い大周遊コースをゆっくり着実に進む！
  let dp = 0;
  if (c0 > 0 && c1 > 0) { towerState.riderTeam = 2; towerState.idleTimer = 0; }
  else if (c0 > 0) { towerState.riderTeam = 0; towerState.idleTimer = 0; dp = 0.032 * dt; }
  else if (c1 > 0) { towerState.riderTeam = 1; towerState.idleTimer = 0; dp = -0.032 * dt; }
  else {
    towerState.riderTeam = -1; towerState.idleTimer += dt;
    if (towerState.idleTimer > 3.5 && Math.abs(towerState.progress) > 0.005) dp = -Math.sign(towerState.progress) * 0.015 * dt;
  }

  // 乗車チームの色でトロッコを光らせる
  if (towerState.beaconMesh && towerState.rimMesh) {
    const col = towerState.riderTeam === 0 ? AXOLOTL_SKINS[config.p1Skin].accentHex
      : towerState.riderTeam === 1 ? AXOLOTL_SKINS[config.p2Skin].accentHex
      : towerState.riderTeam === 2 ? (Math.floor(elapsed * 8) % 2 === 0 ? 0xffffff : 0xffaa00)
      : 0xffe866;
    towerState.beaconMesh.material.color.setHex(col);
    towerState.beaconMesh.material.emissive.setHex(col);
    towerState.rimMesh.material.color.setHex(col);
    towerState.rimMesh.material.emissive.setHex(col);
  }

  towerState.progress = Math.max(-1, Math.min(1, towerState.progress + dp));
  const pt = getTowerCurvePos(towerState.progress);
  const ptAhead = getTowerCurvePos(Math.min(1, towerState.progress + 0.02));
  const nextY = getTowerSurfaceY(pt.x, pt.z);
  const moveDist = Math.hypot(pt.x - towerState.x, pt.z - towerState.z);
  towerState.x = pt.x; towerState.y = nextY; towerState.z = pt.z;
  towerState.yaw = Math.atan2(ptAhead.x - pt.x, ptAhead.z - pt.z);
  towerState.mover.position.set(pt.x, nextY, pt.z);
  towerState.mover.rotation.y = towerState.yaw;
  towerState.beaconMesh.rotation.y += dt * (dp !== 0 ? 6.0 : 2.5);

  // 手漕ぎシーソーレバー＆車輪アニメ！
  if (c0 > 0 || c1 > 0) {
    towerState.pumpPhase += dt * 7.5;
    if (towerState.leverGroup) towerState.leverGroup.rotation.x = Math.sin(towerState.pumpPhase) * 0.45;
  } else if (towerState.leverGroup) {
    towerState.leverGroup.rotation.x *= Math.pow(0.05, dt);
  }
  const wheelSpin = Math.sign(dp || 1) * moveDist * 2.2;
  for (const wh of towerState.wheels) wh.rotation.x += wheelSpin;

  if (towerState.progress > 0) towerState.bestTeam0 = Math.max(towerState.bestTeam0, towerState.progress * 100);
  else towerState.bestTeam1 = Math.max(towerState.bestTeam1, -towerState.progress * 100);
  if (towerState.bestTeam0 >= 99.5 || towerState.bestTeam1 >= 99.5) {
    state = "finish"; stateTimer = 1.6; showBanner("手漕ぎトロッコ", "KNOCKOUT!!"); window.soundFX?.win();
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
    this.isPumpingCart = false;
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
    this.isPumpingCart = false;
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
    if (this.isPumpingCart) {
      if (!towerState.active || wantJump) {
        this.isPumpingCart = false;
        this.cartLeaveCd = 0.85;
        this.vel.y = 9.5;
        this.onGround = false;
        if (this.isPlayer) window.soundFX?.jump();
      } else {
        this.isCharging = false; this.chargeRatio = 0;
        const sideSign = this.team === 0 ? -1.25 : 1.25;
        const fwdX = Math.sin(towerState.yaw), fwdZ = Math.cos(towerState.yaw);
        this.pos.set(towerState.x + fwdX * sideSign, towerState.y + 0.86, towerState.z + fwdZ * sideSign);
        this.vel.set(0, 0, 0);
        this.onGround = true;
        this.wasOnTower = true;
        if (!this.isPlayer) this.yaw = Math.atan2(towerState.x - this.pos.x, towerState.z - this.pos.z);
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
    const onTowerArea = towerState.active && Math.abs(this.pos.x - towerState.x) < 4.2 && Math.abs(this.pos.z - towerState.z) < 4.2;
    const waterInfo = getWaterInfoAt(this.pos.x, this.pos.z);
    // ヤグラの台座の上なら川やプールの中でも水中扱いしない（流されず確実に立てる！）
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

    const onTowerDeck = towerState.active && Math.abs(this.pos.x - towerState.x) < 4.2 && Math.abs(this.pos.z - towerState.z) < 4.2;
    const towerDeckY = towerState.y + 0.88;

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

    // 🚃 トロッコに乗ったら真ん中の手漕ぎを掴んで運転開始！（動けない＆撃てない／Spaceで降りる）
    if (onTowerDeck && this.cartLeaveCd <= 0 && this.pos.y <= towerDeckY + 1.85) {
      this.isPumpingCart = true;
      this.isCharging = false;
      this.chargeRatio = 0;
      this.vel.set(0, 0, 0);
      this.onGround = true;
      this.wasOnTower = true;
      if (this.isPlayer) {
        window.soundFX?.chargeReady();
        showTempBanner("🚃 手漕ぎトロッコ運転中！", "動けない＆撃てない ／ Spaceで降りる！");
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
    if (this.isPumpingCart) {
      const pump = Math.sin(towerState.pumpPhase);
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

  if (towerState.active) {
    // トロッコ運転中のAIは敵がすぐ近くに来たら降りて戦う！
    if (me.isPumpingCart) {
      const jumpOff = Boolean(nearest && bestD < 8.5 && Math.random() < 0.04);
      return { moveX: 0, moveZ: 0, yaw: me.yaw, jump: jumpOff, shoot: false, bomb: false, special: false, aimDir: new THREE.Vector3(0, 0, 1) };
    }
    const towerPos = new THREE.Vector3(towerState.x, towerState.y + 1.0, towerState.z);
    const dTower = Math.hypot(me.pos.x - towerState.x, me.pos.z - towerState.z);
    // トロッコ担当AI（偶数ID）のみ直接手漕ぎに乗り込み、残りは周囲から護衛・妨害！
    const isTowerRiderAI = me.id % 2 === 0;
    if (isTowerRiderAI && towerState.riderTeam !== me.team && dTower < 95) {
      const dirT = new THREE.Vector3(towerState.x - me.pos.x, 0, towerState.z - me.pos.z).normalize();
      const aimD = (nearest && bestD < engageRange ? nearest.pos : towerPos).clone().sub(me.pos).normalize();
      return {
        moveX: dirT.x, moveZ: dirT.z, yaw: Math.atan2(aimD.x, aimD.z),
        jump: false,
        shoot: nearest && bestD < engageRange && Math.random() < shootProb,
        bomb: false, special: me.special >= 100 && bestD < 34, aimDir: aimD,
      };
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
  const ruleLabel = config.rule === "br" ? "👑 バトロワ" : config.rule === "tower" ? "🚃 手漕ぎトロッコ" : "⚔️ チーム戦";
  matchTimer = config.rule === "tower" ? 180 : config.rule === "br" ? 150 : 120;
  hudModeTag.textContent = ruleLabel;

  let sp1, sp2;
  if (config.rule === "tower") {
    const tEnd0 = getTowerCurvePos(-0.28);
    const tEnd1 = getTowerCurvePos(0.28);
    sp1 = new THREE.Vector3(tEnd0.x, getTowerSurfaceY(tEnd0.x, tEnd0.z) + 1.5, tEnd0.z);
    sp2 = new THREE.Vector3(tEnd1.x, getTowerSurfaceY(tEnd1.x, tEnd1.z) + 1.5, tEnd1.z);
  } else {
    sp1 = config.rule === "br" ? new THREE.Vector3(-82, 1.5, -22) : new THREE.Vector3(-68, 2.0, 0);
    sp2 = config.rule === "br" ? new THREE.Vector3(78, 1.5, 45) : new THREE.Vector3(68, 2.0, 0);
  }

  fighters.push(
    new Fighter({ id: 0, team: 0, name: "YOU", shortTag: "YOU", isPlayer: true, skin: s1, weaponId: config.p1Weapon, spawnPos: sp1 }),
    new Fighter({ id: 1, team: 0, name: "ALLY-1", shortTag: "A1", isPlayer: false, skin: s1, weaponId: "shotgun", spawnPos: sp1.clone().add(new THREE.Vector3(-6, 0, -6)) }),
    new Fighter({ id: 2, team: 0, name: "ALLY-2", shortTag: "A2", isPlayer: false, skin: s1, weaponId: "smg", spawnPos: sp1.clone().add(new THREE.Vector3(6, 0, 6)) }),
    new Fighter({ id: 3, team: 0, name: "ALLY-3", shortTag: "A3", isPlayer: false, skin: s1, weaponId: "sniper", spawnPos: sp1.clone().add(new THREE.Vector3(-4, 0, 8)) }),
    new Fighter({ id: 4, team: 1, name: "ENEMY-1", shortTag: "E1", isPlayer: false, skin: s2, weaponId: "ar", spawnPos: sp2 }),
    new Fighter({ id: 5, team: 1, name: "ENEMY-2", shortTag: "E2", isPlayer: false, skin: s2, weaponId: "sniper", spawnPos: config.rule === "tower" ? sp2.clone().add(new THREE.Vector3(6, 0, -6)) : new THREE.Vector3(65, 1.5, -65) }),
    new Fighter({ id: 6, team: 1, name: "ENEMY-3", shortTag: "E3", isPlayer: false, skin: s2, weaponId: "shotgun", spawnPos: config.rule === "tower" ? sp2.clone().add(new THREE.Vector3(-6, 0, 6)) : new THREE.Vector3(-55, 1.5, 78) }),
    new Fighter({ id: 7, team: 1, name: "ENEMY-4", shortTag: "E4", isPlayer: false, skin: s2, weaponId: "smg", spawnPos: config.rule === "tower" ? sp2.clone().add(new THREE.Vector3(4, 0, 8)) : new THREE.Vector3(55, 1.5, 78) })
  );
  if (config.rule === "tower") {
    fighters[0].yaw = Math.atan2(-(towerState.x - sp1.x), -(towerState.z - sp1.z));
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
    const c1 = Math.max(0, Math.round(100 - towerState.bestTeam0));
    const c2 = Math.max(0, Math.round(100 - towerState.bestTeam1));
    v1 = Math.max(1, towerState.bestTeam0); v2 = Math.max(1, towerState.bestTeam1);
    label1 = `残り ${c1}`; label2 = `残り ${c2}`; win0 = c1 <= c2;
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
  miniMapCtx.fillStyle = "#182436";
  miniMapCtx.fillRect(0, 0, w, h);

  const toM = (val) => ((val + HALF_WORLD) / WORLD_SIZE) * w;
  if (config.stageId === "resort_pool") {
    miniMapCtx.fillStyle = "rgba(58, 214, 255, 0.4)";
    miniMapCtx.beginPath(); miniMapCtx.arc(toM(POOL_CENTER.x), toM(POOL_CENTER.z), (60 / WORLD_SIZE) * w, 0, Math.PI * 2); miniMapCtx.fill();
    miniMapCtx.fillRect(toM(35), toM(-75), (120 / WORLD_SIZE) * w, (130 / WORLD_SIZE) * h);
    miniMapCtx.fillStyle = "rgba(10, 75, 130, 0.65)";
    miniMapCtx.fillRect(toM(-45), toM(85), (90 / WORLD_SIZE) * w, (80 / WORLD_SIZE) * h);
  } else if (config.stageId === "amazon_brazil") {
    miniMapCtx.fillStyle = "rgba(38, 181, 169, 0.45)";
    miniMapCtx.fillRect(toM(-38), 0, (76 / WORLD_SIZE) * w, h);
    miniMapCtx.fillStyle = "rgba(140, 100, 50, 0.45)";
    miniMapCtx.fillRect(toM(65), toM(-180), (130 / WORLD_SIZE) * w, (140 / WORLD_SIZE) * h);
  } else {
    miniMapCtx.fillStyle = "rgba(255, 65, 20, 0.6)";
    miniMapCtx.beginPath(); miniMapCtx.arc(toM(volcanoPos.x), toM(volcanoPos.z), (24 / WORLD_SIZE) * w, 0, Math.PI * 2); miniMapCtx.fill();
    miniMapCtx.fillStyle = "rgba(4, 22, 43, 0.85)";
    miniMapCtx.fillRect(toM(45), toM(50), (120 / WORLD_SIZE) * w, (140 / WORLD_SIZE) * h);
  }

  // 🛤️ 手漕ぎトロッコの大周遊コース＆現在地をミニマップに表示！
  if (towerState.active && towerState.curve) {
    miniMapCtx.strokeStyle = "#ffe866";
    miniMapCtx.lineWidth = 2.2;
    miniMapCtx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const p = towerState.curve.getPoint(i / 40);
      if (i === 0) miniMapCtx.moveTo(toM(p.x), toM(p.z));
      else miniMapCtx.lineTo(toM(p.x), toM(p.z));
    }
    miniMapCtx.stroke();
    miniMapCtx.fillStyle = "#ffffff";
    miniMapCtx.beginPath();
    miniMapCtx.arc(toM(towerState.x), toM(towerState.z), 4.6, 0, Math.PI * 2);
    miniMapCtx.fill();
  }

  // 🔴 セーフゾーンリング
  if (ringState.active) {
    miniMapCtx.strokeStyle = "#ff2e55";
    miniMapCtx.lineWidth = 2.5;
    miniMapCtx.beginPath();
    miniMapCtx.arc(w / 2, h / 2, (ringState.radius / WORLD_SIZE) * w, 0, Math.PI * 2);
    miniMapCtx.stroke();
  }

  // ファイター点
  for (const f of fighters) {
    if (!f.alive) continue;
    miniMapCtx.fillStyle = f.isPlayer ? "#ffe866" : f.skin.accent;
    miniMapCtx.beginPath();
    miniMapCtx.arc(toM(f.pos.x), toM(f.pos.z), f.isPlayer ? 4.5 : 3.2, 0, Math.PI * 2);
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
    const pct = ((towerState.progress + 1) / 2) * 100;
    turfP1Bar.style.width = `${pct}%`; turfP2Bar.style.width = `${100 - pct}%`;
    turfP1Text.textContent = `残り ${Math.max(0, Math.round(100 - towerState.bestTeam0))}`;
    turfP2Text.textContent = `残り ${Math.max(0, Math.round(100 - towerState.bestTeam1))}`;
    if (p1.isPumpingCart && towerState.riderTeam === 0) hudModeTag.textContent = "🚃 手漕ぎ運転中！(Spaceで降りる)";
    else if (p1.isPumpingCart && towerState.riderTeam === 2) hudModeTag.textContent = "⚔️ 競合中！Spaceで降りて倒せ！";
    else if (towerState.riderTeam === 0) hudModeTag.textContent = "🚃 味方がトロッコ手漕ぎ中！";
    else if (towerState.riderTeam === 1) hudModeTag.textContent = "⚠️ 敵がトロッコ手漕ぎ中！";
    else hudModeTag.textContent = "🚃 トロッコに乗ろう！";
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
