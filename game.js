import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// ===== 定数 =====
const ARENA_SIZE = 56;
const HALF_ARENA = ARENA_SIZE / 2;
const INK_TEX_SIZE = 512;
const GRID_RES = 48;
const TOWER_GOAL_X = 20; // -20 (味方ゴール) .. +20 (敵ゴール)

// ===== ステージ情報 =====
const STAGE_META = {
  lazy_pool: {
    name: "🌊 流れるプール",
    desc: "中央の島を囲む水流コース！流れに乗って高速移動しよう",
    sky: 0x6fd0ff,
    fog: 0x6fd0ff,
    fogFar: 130,
    floorHex: "#1c7eb8",
    gridHex: "rgba(255,255,255,0.16)",
    gravity: 26,
  },
  amazon_river: {
    name: "🌿 アマゾン川",
    desc: "流木・巨大なハスの葉・川の流れを活かしたジャングル戦！",
    sky: 0x76b888,
    fog: 0x5d9971,
    fogFar: 110,
    floorHex: "#2e5e46",
    gridHex: "rgba(180,255,200,0.09)",
    gravity: 26,
  },
  underwater: {
    name: "🐠 海の中",
    desc: "サンゴ礁と泡が舞う海中アリーナ！低重力でふわっと大ジャンプ！",
    sky: 0x0b4f73,
    fog: 0x0a4466,
    fogFar: 82,
    floorHex: "#1c546e",
    gridHex: "rgba(120,235,255,0.12)",
    gravity: 16.5,
  },
};

// ===== ゆるキャラ・ウーパールーパー スキン =====
const AXOLOTL_SKINS = [
  { id: "pink", name: "ネオンピンク", body: 0xffd6e8, gill: 0xff4f94, ink: "#ff3385", inkHex: 0xff3385, inkLight: "#ff85b8" },
  { id: "lime", name: "ライムグリーン", body: 0xfff0a6, gill: 0xff9933, ink: "#32eb68", inkHex: 0x32eb68, inkLight: "#85ffaa" },
  { id: "cyan", name: "サイバーシアン", body: 0xcbf7ff, gill: 0x00b4d8, ink: "#00ccff", inkHex: 0x00ccff, inkLight: "#7ee8ff" },
  { id: "purple", name: "バイオレット", body: 0xead9ff, gill: 0x9b5de5, ink: "#b347ff", inkHex: 0xb347ff, inkLight: "#d99bff" },
  { id: "orange", name: "サンセットオレンジ", body: 0xffe4c4, gill: 0xff6b35, ink: "#ff7714", inkHex: 0xff7714, inkLight: "#ffb273" },
];

// ===== 4種の本格ブキ =====
const WEAPONS = {
  ar: {
    id: "ar", name: "シューターAR", fireRate: 0.115, damage: 15, speed: 46,
    spread: 0.032, adsSpread: 0.008, count: 1, magSize: 28, reloadTime: 1.25,
    inkCost: 1.8, inkRadius: 2.0, range: 0.9, gravity: 7.5,
  },
  shotgun: {
    id: "shotgun", name: "スプラ散弾", fireRate: 0.65, damage: 10, speed: 38,
    spread: 0.16, adsSpread: 0.1, count: 7, magSize: 6, reloadTime: 1.5,
    inkCost: 9.0, inkRadius: 2.2, range: 0.48, gravity: 11,
  },
  sniper: {
    id: "sniper", name: "チャージャー狙撃", fireRate: 0.8, damage: 50, speed: 74,
    spread: 0.01, adsSpread: 0.001, count: 1, magSize: 5, reloadTime: 1.65,
    inkCost: 11.5, inkRadius: 2.6, range: 1.2, gravity: 1.5,
  },
  smg: {
    id: "smg", name: "マニューバーSMG", fireRate: 0.072, damage: 9, speed: 42,
    spread: 0.068, adsSpread: 0.026, count: 1, magSize: 36, reloadTime: 1.1,
    inkCost: 1.3, inkRadius: 1.7, range: 0.72, gravity: 9,
  },
};

// ===== DOM参照 =====
const viewport = document.getElementById("viewport");
const crosshair = document.getElementById("crosshair");
const hitMarker = document.getElementById("hitMarker");
const lockHint = document.getElementById("lockHint");
const damageOverlay = document.getElementById("damageOverlay");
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
const customStageStatus = document.getElementById("customStageStatus");
const btnClearStage = document.getElementById("btnClearStage");

// ===== ゲーム設定 =====
const config = {
  rule: "tower",       // 'tower' (ガチヤグラ) | 'turf' (床塗り)
  size: "3v3",         // '3v3' | '1v1'
  difficulty: "normal",
  p1Skin: 0,
  p2Skin: 1,
  p1Weapon: "ar",
  stageId: "lazy_pool", // 'lazy_pool' | 'amazon_river' | 'underwater'
  customStageName: null,
};

// ===== Three.js セットアップ =====
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x6fd0ff);
scene.fog = new THREE.Fog(0x6fd0ff, 44, 130);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 220);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0xdff5ff, 0x34495e, 1.08);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff9e8, 1.25);
dirLight.position.set(22, 38, 18);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
dirLight.shadow.camera.near = 5;
dirLight.shadow.camera.far = 95;
const dCam = 34;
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

  // タイルグリッド
  inkCtx.strokeStyle = meta.gridHex;
  inkCtx.lineWidth = 2;
  for (let i = 0; i <= INK_TEX_SIZE; i += 32) {
    inkCtx.beginPath();
    inkCtx.moveTo(i, 0);
    inkCtx.lineTo(i, INK_TEX_SIZE);
    inkCtx.stroke();
    inkCtx.beginPath();
    inkCtx.moveTo(0, i);
    inkCtx.lineTo(INK_TEX_SIZE, i);
    inkCtx.stroke();
  }

  // ステージ固有の床ペイント演出
  if (!customGLTFScene && config.stageId === "lazy_pool") {
    // 流れるプールのドーナツ水流レーン表示
    inkCtx.strokeStyle = "rgba(180, 245, 255, 0.35)";
    inkCtx.lineWidth = 34;
    inkCtx.beginPath();
    inkCtx.arc(INK_TEX_SIZE / 2, INK_TEX_SIZE / 2, 145, 0, Math.PI * 2);
    inkCtx.stroke();
  } else if (!customGLTFScene && config.stageId === "amazon_river") {
    // アマゾン川の中央河川帯
    inkCtx.fillStyle = "rgba(24, 118, 125, 0.45)";
    inkCtx.fillRect(INK_TEX_SIZE * 0.34, 0, INK_TEX_SIZE * 0.32, INK_TEX_SIZE);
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

  if (wy > 0.15 && decalGroup.children.length < 180) {
    const decal = new THREE.Mesh(
      new THREE.CircleGeometry(radius * 0.75, 10),
      new THREE.MeshBasicMaterial({ color: colorHexStr, transparent: true, opacity: 0.9, depthWrite: false })
    );
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(wx, wy + 0.04, wz);
    decalGroup.add(decal);
  }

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
    painter.special = Math.min(100, painter.special + newly * 1.15);
  }
}

function getInkAtWorld(wx, wz) {
  const gx = Math.max(0, Math.min(GRID_RES - 1, Math.floor(((wx + HALF_ARENA) / ARENA_SIZE) * GRID_RES)));
  const gz = Math.max(0, Math.min(GRID_RES - 1, Math.floor(((wz + HALF_ARENA) / ARENA_SIZE) * GRID_RES)));
  return inkGrid[gz * GRID_RES + gx];
}

// ===== ステージ管理（流れるプール / アマゾン川 / 海の中 / Blender自作） =====
const stageGroup = new THREE.Group();
scene.add(stageGroup);
const ambientBubbles = [];
const animatedWaters = [];
const swimmingFish = [];
const waterRipples = [];
let stageColliders = [];
let stageBoxes = [];
let jumpPads = [];
let customGLTFScene = null;
const gltfLoader = new GLTFLoader();

// ===== リアルな水面テクスチャ（光のコースティクス＆波紋） =====
function createWaterTexture(bgCol, causticCol, foamCol) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = bgCol;
  g.fillRect(0, 0, 256, 256);

  // 光の網目（コースティクス）
  g.strokeStyle = causticCol;
  g.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const x = (i * 37) % 256;
    const y = (i * 71) % 256;
    g.beginPath();
    g.ellipse(x, y, 22 + (i % 14), 10 + (i % 8), (i % 5) * 0.4, 0, Math.PI * 2);
    g.stroke();
  }
  // 白波の筋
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

function addPalmTree(x, z, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.32 - i * 0.03, 0.4 - i * 0.03, 1.8, 8), trunkMat);
    seg.position.set(i * 0.22, 0.9 + i * 1.65, 0);
    seg.rotation.z = -0.11;
    seg.castShadow = true;
    g.add(seg);
  }
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2ec46b, roughness: 0.65, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.2, 5), leafMat);
    leaf.scale.set(1, 1, 0.25);
    leaf.position.set(1.0 + Math.cos(ang) * 1.8, 8.7, Math.sin(ang) * 1.8);
    leaf.rotation.z = -Math.PI / 2 - 0.35;
    leaf.rotation.y = -ang;
    g.add(leaf);
  }
  stageGroup.add(g);
}

function addSkyCloudsAndSun() {
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(5.5, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff5b8 })
  );
  sun.position.set(55, 48, -62);
  stageGroup.add(sun);

  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 });
  for (let i = 0; i < 12; i++) {
    const cg = new THREE.Group();
    const ang = (i / 12) * Math.PI * 2;
    const r = 64 + (i % 3) * 14;
    cg.position.set(Math.cos(ang) * r, 24 + (i % 4) * 5, Math.sin(ang) * r);
    for (let j = 0; j < 3; j++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(3.4 + j * 0.9, 10, 8), cloudMat);
      m.position.set((j - 1) * 3.4, (j % 2) * 1.2, 0);
      cg.add(m);
    }
    stageGroup.add(cg);
  }
}

function buildPoolSurroundings() {
  addSkyCloudsAndSun();
  // 外周リゾートデッキ（白いタイルテラス）
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.7 });
  const deckOuter = new THREE.Mesh(new THREE.RingGeometry(36, 56, 4), deckMat);
  deckOuter.rotation.x = -Math.PI / 2;
  deckOuter.rotation.z = Math.PI / 4;
  deckOuter.position.y = -0.15;
  stageGroup.add(deckOuter);

  // 水平線まで広がる青い海
  const oceanTex = createWaterTexture("#0096c7", "rgba(180,245,255,0.45)", "rgba(255,255,255,0.35)");
  oceanTex.repeat.set(16, 16);
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 340),
    new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.14, metalness: 0.2 })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.8;
  stageGroup.add(ocean);
  animatedWaters.push({ type: "scroll", tex: oceanTex, vx: 0.08, vy: 0.05 });

  // 巨大螺旋ウォータースライダー（北西コーナー外周にそびえる！）
  const slidePts = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const ang = t * Math.PI * 3.2;
    slidePts.push(new THREE.Vector3(-38 + Math.cos(ang) * 7.5, 19 - t * 17.5, -36 + Math.sin(ang) * 7.5));
  }
  const slideCurve = new THREE.CatmullRomCurve3(slidePts);
  const slideMesh = new THREE.Mesh(
    new THREE.TubeGeometry(slideCurve, 44, 1.35, 10, false),
    new THREE.MeshStandardMaterial({ color: 0xff597b, roughness: 0.25, metalness: 0.1 })
  );
  stageGroup.add(slideMesh);
  const towerPole = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.3, 21, 12),
    new THREE.MeshStandardMaterial({ color: 0xffe866, roughness: 0.4 })
  );
  towerPole.position.set(-38, 10.5, -36);
  stageGroup.add(towerPole);

  // リゾートホテル＆観戦スタンド（東・南外周）
  [
    { x: 46, z: -20, w: 12, h: 16, d: 24, col: 0xfff8ec, roof: 0x00b4d8 },
    { x: 46, z: 20, w: 12, h: 12, d: 20, col: 0xffe8d6, roof: 0xff6fa8 },
    { x: -46, z: 22, w: 10, h: 10, d: 22, col: 0xe8f8ff, roof: 0x4ff27c },
  ].forEach((b) => {
    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), new THREE.MeshStandardMaterial({ color: b.col, roughness: 0.6 }));
    body.position.set(b.x, b.h / 2 - 0.1, b.z);
    stageGroup.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1, 1.2, b.d + 1), new THREE.MeshStandardMaterial({ color: b.roof, roughness: 0.4 }));
    roof.position.set(b.x, b.h + 0.5, b.z);
    stageGroup.add(roof);
  });

  // 外周のヤシの木
  [[-34, -12], [-34, 8], [34, -12], [34, 12], [-18, -36], [18, -36], [-18, 36], [18, 36]].forEach(([px, pz], idx) => {
    addPalmTree(px, pz, 0.9 + (idx % 3) * 0.18);
  });
}

function buildAmazonSurroundings() {
  addSkyCloudsAndSun();
  // 外周のジャングル大地
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 320),
    new THREE.MeshStandardMaterial({ color: 0x244a32, roughness: 0.9 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.5;
  stageGroup.add(ground);

  // 周囲を囲むジャングルの岩崖＆山
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x4d594e, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1f5c3a, roughness: 0.8 });
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    const distR = 46 + (i % 3) * 8;
    const h = 14 + (i % 4) * 7;
    const rock = new THREE.Mesh(new THREE.ConeGeometry(12 + (i % 3) * 4, h, 7), cliffMat);
    rock.position.set(Math.cos(ang) * distR, h / 2 - 1, Math.sin(ang) * distR);
    stageGroup.add(rock);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(6.5), leafMat);
    bush.position.set(Math.cos(ang) * (distR - 5), h * 0.65, Math.sin(ang) * (distR - 5));
    stageGroup.add(bush);
  }

  // 北側から川へ流れ落ちる3Dの滝！
  const fallTex = createWaterTexture("#36c2d6", "rgba(255,255,255,0.75)", "rgba(255,255,255,0.85)");
  fallTex.repeat.set(2, 3);
  const waterfall = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 22),
    new THREE.MeshStandardMaterial({ map: fallTex, transparent: true, opacity: 0.86, roughness: 0.15 })
  );
  waterfall.position.set(0, 10, -34);
  stageGroup.add(waterfall);
  animatedWaters.push({ type: "scroll", tex: fallTex, vx: 0, vy: 0.95 });
}

function buildUnderwaterSurroundings() {
  // 外周の海底砂地
  const seabed = new THREE.Mesh(
    new THREE.PlaneGeometry(300, 300),
    new THREE.MeshStandardMaterial({ color: 0x0f3b52, roughness: 0.85 })
  );
  seabed.rotation.x = -Math.PI / 2;
  seabed.position.y = -0.45;
  stageGroup.add(seabed);

  // 外周の巨大サンゴ岩＆アーチ
  const coralColors = [0xff6b8b, 0xff9f1c, 0xb565f2, 0x2ec4b6, 0x3a86ff];
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const r = 42 + (i % 3) * 8;
    const h = 10 + (i % 4) * 5;
    const c = new THREE.Mesh(
      new THREE.ConeGeometry(5 + (i % 3) * 2, h, 7),
      new THREE.MeshStandardMaterial({ color: coralColors[i % coralColors.length], roughness: 0.6 })
    );
    c.position.set(Math.cos(ang) * r, h / 2 - 0.5, Math.sin(ang) * r);
    stageGroup.add(c);
  }

  // 海面から斜めに差し込む光の柱（ゴッドレイ）
  const rayMat = new THREE.MeshBasicMaterial({ color: 0x9ef0ff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
  for (let i = 0; i < 7; i++) {
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 5.5, 34, 8, 1, true), rayMat);
    ray.position.set((i - 3) * 11, 16, ((i % 3) - 1) * 12);
    ray.rotation.z = 0.22;
    stageGroup.add(ray);
  }

  // ステージの周りを泳ぐ3D熱帯魚の群れ！
  const fishColors = [0xffd166, 0xff6b8b, 0x5ce1ff, 0x80ff72, 0xff9f1c];
  for (let i = 0; i < 20; i++) {
    const fg = new THREE.Group();
    const col = fishColors[i % fishColors.length];
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
    body.scale.set(0.6, 0.75, 1.5);
    fg.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.5, 4), new THREE.MeshStandardMaterial({ color: col }));
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -0.75;
    fg.add(tail);
    stageGroup.add(fg);
    swimmingFish.push({
      mesh: fg,
      radius: 31 + (i % 5) * 4.5,
      angle: (i / 20) * Math.PI * 2,
      speed: 0.22 + (i % 4) * 0.08,
      y: 3.5 + (i % 6) * 2.2,
    });
  }
}

function clearStageObjects() {
  while (stageGroup.children.length > 0) stageGroup.remove(stageGroup.children[0]);
  ambientBubbles.length = 0;
  animatedWaters.length = 0;
  swimmingFish.length = 0;
  stageColliders = [floorMesh];
  stageBoxes = [];
  jumpPads = [];
}

function addStageBox(x, y, z, w, h, d, color, isWalkableTop = true) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.08 })
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  stageGroup.add(mesh);
  stageColliders.push(mesh);
  if (!isWalkableTop || h > 1.35) {
    stageBoxes.push({ box: new THREE.Box3().setFromObject(mesh), topY: y + h / 2 });
  }
  return mesh;
}

function addCylinderObstacle(x, y, z, rt, rb, h, color, rotZ = 0, rotX = 0) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rt, rb, h, 14),
    new THREE.MeshStandardMaterial({ color, roughness: 0.6 })
  );
  mesh.position.set(x, y, z);
  mesh.rotation.set(rotX, 0, rotZ);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  stageGroup.add(mesh);
  stageColliders.push(mesh);
  if (h > 1.3 && rotZ === 0 && rotX === 0) {
    stageBoxes.push({ box: new THREE.Box3().setFromObject(mesh), topY: y + h / 2 });
  }
  return mesh;
}

function addFloatRing(x, z, color) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.55, 10, 20),
    new THREE.MeshStandardMaterial({ color, roughness: 0.3 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.55, z);
  ring.castShadow = true;
  stageGroup.add(ring);
  stageColliders.push(ring);
  stageBoxes.push({ box: new THREE.Box3().setFromObject(ring), topY: 1.15 });
}

function addJumpPad(x, z, tx, tz) {
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.7, 0.25, 16),
    new THREE.MeshStandardMaterial({ color: 0xffe866, emissive: 0x554400, roughness: 0.3 })
  );
  pad.position.set(x, 0.13, z);
  stageGroup.add(pad);
  jumpPads.push({ x, z, tx, tz, mesh: pad });
}

function buildArenaPerimeter(wallColor = 0x1e2536, trimColor = 0xffe866) {
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.6 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.4 });
  const specs = [
    [0, 1.5, -HALF_ARENA - 0.5, ARENA_SIZE + 2, 3, 1],
    [0, 1.5, HALF_ARENA + 0.5, ARENA_SIZE + 2, 3, 1],
    [-HALF_ARENA - 0.5, 1.5, 0, 1, 3, ARENA_SIZE + 2],
    [HALF_ARENA + 0.5, 1.5, 0, 1, 3, ARENA_SIZE + 2],
  ];
  for (const [x, y, z, w, h, d] of specs) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, y, z);
    stageGroup.add(m);
    stageColliders.push(m);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), trimMat);
    trim.position.set(x, y + 1.55, z);
    stageGroup.add(trim);
  }
}

function buildStage() {
  clearStageObjects();
  const meta = STAGE_META[config.stageId] || STAGE_META.lazy_pool;
  scene.background = new THREE.Color(meta.sky);
  scene.fog = new THREE.Fog(meta.fog, 36, meta.fogFar);

  if (customGLTFScene) {
    buildArenaPerimeter(0x222a3d, 0xffe866);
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

  if (config.stageId === "lazy_pool") {
    // 🌊 流れるプール ＋ リアルな3D流水面 ＋ リゾート背景
    buildArenaPerimeter(0xe8f4ff, 0x00b4d8);
    buildPoolSurroundings();

    // リアルなドーナツ型3D水面（半透明・光沢・波打ち・時計回り水流！）
    const poolWaterTex = createWaterTexture("rgba(12, 168, 224, 0.52)", "rgba(215, 252, 255, 0.72)", "rgba(255, 255, 255, 0.55)");
    poolWaterTex.repeat.set(6, 6);
    const poolGeo = new THREE.RingGeometry(9.2, 22.0, 56, 8);
    poolGeo.rotateX(-Math.PI / 2);
    const poolWater = new THREE.Mesh(
      poolGeo,
      new THREE.MeshStandardMaterial({
        map: poolWaterTex,
        color: 0x3ad6ff,
        transparent: true,
        opacity: 0.62,
        roughness: 0.06,
        metalness: 0.18,
        depthWrite: false,
      })
    );
    poolWater.position.y = 0.28;
    stageGroup.add(poolWater);
    animatedWaters.push({ type: "ring", mesh: poolWater, geo: poolGeo, baseY: 0.28, speed: -0.26 });

    // プールの内側・外側の白いタイル縁石
    [9.1, 22.1].forEach((rr) => {
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(rr, 0.22, 8, 56),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.22;
      stageGroup.add(rim);
    });

    // 中央のリゾート島（ガチヤグラの邪魔にならないよう南北に配置）
    addStageBox(0, 0.75, -10.5, 9.5, 1.5, 6.0, 0xf2d194);
    addStageBox(0, 0.75, 10.5, 9.5, 1.5, 6.0, 0xf2d194);
    // ビーチパラソル
    [[-2, -10.5, 0xff597b], [2, 10.5, 0xffbe0b]].forEach(([px, pz, col]) => {
      addCylinderObstacle(px, 2.7, pz, 0.14, 0.14, 2.6, 0xffffff);
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 1.1, 10),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 })
      );
      canopy.position.set(px, 4.1, pz);
      stageGroup.add(canopy);
    });
    // カラフル浮き輪
    addFloatRing(-12, -12, 0xff6fa8);
    addFloatRing(12, 12, 0x4ff27c);
    addFloatRing(-12, 12, 0xffd166);
    addFloatRing(12, -12, 0x4cc9f0);
    // 監視台ブロック
    addStageBox(-16, 1.1, -6, 3.5, 2.2, 4.5, 0xff8fab);
    addStageBox(16, 1.1, 6, 3.5, 2.2, 4.5, 0x72efdd);
    addJumpPad(-17, 15, -3, 10);
    addJumpPad(17, -15, 3, -10);
  } else if (config.stageId === "amazon_river") {
    // 🌿 アマゾン川 ＋ リアルな3D川水面 ＋ ジャングル＆滝背景
    buildArenaPerimeter(0x28422b, 0x74c69d);
    buildAmazonSurroundings();

    const riverTex = createWaterTexture("rgba(18, 128, 122, 0.56)", "rgba(170, 245, 225, 0.5)", "rgba(255, 255, 255, 0.35)");
    riverTex.repeat.set(3, 8);
    const riverGeo = new THREE.PlaneGeometry(19, ARENA_SIZE, 12, 28);
    riverGeo.rotateX(-Math.PI / 2);
    const riverMesh = new THREE.Mesh(
      riverGeo,
      new THREE.MeshStandardMaterial({
        map: riverTex,
        color: 0x26b5a9,
        transparent: true,
        opacity: 0.58,
        roughness: 0.1,
        metalness: 0.15,
        depthWrite: false,
      })
    );
    riverMesh.position.y = 0.24;
    stageGroup.add(riverMesh);
    animatedWaters.push({ type: "plane", mesh: riverMesh, geo: riverGeo, tex: riverTex, vx: 0, vy: 0.42, baseY: 0.24 });

    // 巨大なハスの葉（リリーパッド足場）
    [
      [-7, -9, 3.6], [7, 9, 3.6], [-8, 10, 3.2], [8, -10, 3.2], [0, -14, 3.4], [0, 14, 3.4],
    ].forEach(([lx, lz, lr]) => {
      addCylinderObstacle(lx, 0.28, lz, lr, lr * 0.95, 0.45, 0x40916c);
    });
    // 大きな流木カバー
    addStageBox(-11, 1.0, -4, 2.6, 2.0, 7.5, 0x7f4f24);
    addStageBox(11, 1.0, 4, 2.6, 2.0, 7.5, 0x7f4f24);
    // 岩場
    addStageBox(-15, 1.3, 11, 5.2, 2.6, 4.4, 0x6c757d);
    addStageBox(15, 1.3, -11, 5.2, 2.6, 4.4, 0x6c757d);
    // ジャングルの木（装飾）
    [[-22, -20], [22, -20], [-22, 20], [22, 20], [0, -24], [0, 24]].forEach(([tx, tz]) => {
      addCylinderObstacle(tx, 3.2, tz, 0.7, 0.9, 6.4, 0x6f4518);
      const leaves = new THREE.Mesh(
        new THREE.DodecahedronGeometry(3.4),
        new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.75 })
      );
      leaves.position.set(tx, 7.2, tz);
      stageGroup.add(leaves);
    });
    addJumpPad(-17, -15, -5, -8);
    addJumpPad(17, 15, 5, 8);
  } else {
    // 🐠 海の中 ＋ 光柱・サンゴの谷・泳ぐ熱帯魚背景
    buildArenaPerimeter(0x0b3a54, 0x48cae4);
    buildUnderwaterSurroundings();
    // 色鮮やかなサンゴ礁の柱＆岩
    addCylinderObstacle(-10, 1.7, -9, 1.4, 2.1, 3.4, 0xff6b8b);
    addCylinderObstacle(10, 1.7, 9, 1.4, 2.1, 3.4, 0xff9f1c);
    addCylinderObstacle(-11, 1.4, 10, 1.6, 2.2, 2.8, 0xb565f2);
    addCylinderObstacle(11, 1.4, -10, 1.6, 2.2, 2.8, 0x2ec4b6);
    // 沈没船のデッキ高台
    addStageBox(0, 0.7, -12, 10, 1.4, 5, 0x8d5b4c);
    addStageBox(0, 0.7, 12, 10, 1.4, 5, 0x8d5b4c);
    addStageBox(-17, 1.1, 0, 3.2, 2.2, 6.5, 0x5c7a89);
    addStageBox(17, 1.1, 0, 3.2, 2.2, 6.5, 0x5c7a89);
    // 海中を立ち上る3D泡パーティクル
    const bMat = new THREE.MeshBasicMaterial({ color: 0xb8f3ff, transparent: true, opacity: 0.45 });
    for (let i = 0; i < 36; i++) {
      const bm = new THREE.Mesh(new THREE.SphereGeometry(0.22 + Math.random() * 0.28, 8, 8), bMat);
      bm.position.set((Math.random() - 0.5) * 48, Math.random() * 18, (Math.random() - 0.5) * 48);
      stageGroup.add(bm);
      ambientBubbles.push({ mesh: bm, speed: 1.5 + Math.random() * 2.2 });
    }
    addJumpPad(-16, 15, 0, 11);
    addJumpPad(16, -15, 0, -11);
  }
}

// ===== 🗼 ガチヤグラ 3D オブジェクト＆状態 =====
const towerGroup = new THREE.Group();
scene.add(towerGroup);

const towerState = {
  active: false,
  x: 0,
  bestTeam0: 0, // 0..100（100でノックアウト）
  bestTeam1: 0,
  riderTeam: -1, // -1:なし, 0:味方, 1:敵, 2:攻防中(CONTESTED)
  idleTimer: 0,
  platformMesh: null,
  beaconMesh: null,
  railGroup: null,
};

function setupTowerForMatch() {
  while (towerGroup.children.length > 0) towerGroup.remove(towerGroup.children[0]);
  towerState.active = config.rule === "tower";
  towerState.x = 0;
  towerState.bestTeam0 = 0;
  towerState.bestTeam1 = 0;
  towerState.riderTeam = -1;
  towerState.idleTimer = 0;
  if (!towerState.active) return;

  const s1 = AXOLOTL_SKINS[config.p1Skin];
  const s2 = AXOLOTL_SKINS[config.p2Skin];

  // 光るレール（-20 .. +20）
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(TOWER_GOAL_X * 2, 0.14, 0.55),
    new THREE.MeshBasicMaterial({ color: 0xffe866 })
  );
  rail.position.set(0, 0.08, 0);
  towerGroup.add(rail);

  // 両端のゴールリング
  [[-TOWER_GOAL_X, s1.inkHex], [TOWER_GOAL_X, s2.inkHex]].forEach(([gx, col]) => {
    const goal = new THREE.Mesh(
      new THREE.TorusGeometry(2.4, 0.28, 10, 24),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.4 })
    );
    goal.rotation.x = Math.PI / 2;
    goal.position.set(gx, 0.25, 0);
    towerGroup.add(goal);
  });

  // ヤグラ本体（乗れる台座＋中央の柱＋チームカラービーコン）
  const mover = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 1.0, 3.8),
    new THREE.MeshStandardMaterial({ color: 0x2a3347, roughness: 0.4 })
  );
  base.position.y = 0.5;
  base.castShadow = true;
  base.receiveShadow = true;
  mover.add(base);

  const pillar = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 2.3, 0.9),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f5, roughness: 0.35 })
  );
  pillar.position.y = 2.15;
  pillar.castShadow = true;
  mover.add(pillar);

  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.62),
    new THREE.MeshStandardMaterial({ color: 0xffe866, emissive: 0xffe866, emissiveIntensity: 0.65 })
  );
  beacon.position.y = 3.8;
  mover.add(beacon);

  towerGroup.add(mover);
  towerState.mover = mover;
  towerState.platformMesh = base;
  towerState.beaconMesh = beacon;
  stageColliders.push(base, pillar);
}

function updateTower(dt) {
  if (!towerState.active || state !== "playing") return;

  let count0 = 0;
  let count1 = 0;
  const riders = [];
  for (const f of fighters) {
    if (!f.alive) continue;
    if (Math.abs(f.pos.x - towerState.x) < 2.25 && Math.abs(f.pos.z) < 2.25 && f.pos.y >= 0.7) {
      if (f.team === 0) count0++;
      else count1++;
      riders.push(f);
    }
  }

  let dx = 0;
  const s1 = AXOLOTL_SKINS[config.p1Skin];
  const s2 = AXOLOTL_SKINS[config.p2Skin];

  if (count0 > 0 && count1 > 0) {
    towerState.riderTeam = 2; // 攻防中！
    towerState.idleTimer = 0;
    towerState.beaconMesh.material.color.setHex(0xffe866);
    towerState.beaconMesh.material.emissive.setHex(0xffe866);
  } else if (count0 > 0) {
    towerState.riderTeam = 0;
    towerState.idleTimer = 0;
    dx = (3.6 + Math.min(count0 - 1, 2) * 0.6) * dt;
    towerState.beaconMesh.material.color.setHex(s1.inkHex);
    towerState.beaconMesh.material.emissive.setHex(s1.inkHex);
  } else if (count1 > 0) {
    towerState.riderTeam = 1;
    towerState.idleTimer = 0;
    dx = -(3.6 + Math.min(count1 - 1, 2) * 0.6) * dt;
    towerState.beaconMesh.material.color.setHex(s2.inkHex);
    towerState.beaconMesh.material.emissive.setHex(s2.inkHex);
  } else {
    towerState.riderTeam = -1;
    towerState.idleTimer += dt;
    towerState.beaconMesh.material.color.setHex(0xffffff);
    towerState.beaconMesh.material.emissive.setHex(0x555555);
    if (towerState.idleTimer > 2.5 && Math.abs(towerState.x) > 0.1) {
      dx = -Math.sign(towerState.x) * 2.2 * dt;
    }
  }

  const prevX = towerState.x;
  towerState.x = Math.max(-TOWER_GOAL_X, Math.min(TOWER_GOAL_X, towerState.x + dx));
  const actualDx = towerState.x - prevX;

  towerState.mover.position.x = towerState.x;
  towerState.beaconMesh.rotation.y += dt * 3.5;

  // 乗っているウーパーもヤグラと一緒に運ぶ！
  for (const r of riders) r.pos.x += actualDx;

  // カウント更新（0..100）
  if (towerState.x > 0) {
    towerState.bestTeam0 = Math.max(towerState.bestTeam0, (towerState.x / TOWER_GOAL_X) * 100);
  } else if (towerState.x < 0) {
    towerState.bestTeam1 = Math.max(towerState.bestTeam1, (-towerState.x / TOWER_GOAL_X) * 100);
  }

  // ノックアウト勝利判定！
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
      const scale = maxXZ > 48 || maxXZ < 14 ? 42 / maxXZ : 1.0;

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

// ===== 3D ゆるキャラ・ウーパールーパー モデル =====
function createAxolotlMesh(skin) {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: skin.body, roughness: 0.45 });
  const gillMat = new THREE.MeshStandardMaterial({ color: skin.gill, roughness: 0.5 });
  const inkMat = new THREE.MeshStandardMaterial({ color: skin.inkHex, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1d28, roughness: 0.3 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.72, 18, 16), bodyMat);
  torso.scale.set(1.0, 0.92, 1.12);
  torso.position.y = 0.85;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.68, 18, 16), bodyMat);
  head.scale.set(1.12, 0.92, 1.0);
  head.position.set(0, 1.48, 0.12);
  head.castShadow = true;
  bodyGroup.add(head);

  [-1, 1].forEach((side) => {
    [-0.35, 0, 0.35].forEach((angY, idx) => {
      const gill = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.42, 6, 8), gillMat);
      gill.position.set(side * 0.82, 1.48 + (idx - 1) * 0.22, 0.05);
      gill.rotation.z = side * (-1.15 - (idx - 1) * 0.28);
      gill.rotation.y = angY;
      bodyGroup.add(gill);
    });
  });

  [-0.28, 0.28].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), darkMat);
    eye.position.set(ex, 1.54, 0.72);
    bodyGroup.add(eye);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), whiteMat);
    hl.position.set(ex + 0.03, 1.58, 0.81);
    bodyGroup.add(hl);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), gillMat);
    cheek.scale.set(1.3, 0.7, 0.5);
    cheek.position.set(ex * 1.45, 1.38, 0.68);
    bodyGroup.add(cheek);
  });

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.05, 10), bodyMat);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, 0.7, -0.95);
  bodyGroup.add(tail);

  const tankFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.85, 12), darkMat);
  tankFrame.position.set(0, 1.0, -0.68);
  bodyGroup.add(tankFrame);

  const tankInk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.72, 12), inkMat);
  tankInk.position.set(0, 1.0, -0.68);
  bodyGroup.add(tankInk);

  const gun = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 1.15), darkMat);
  barrel.position.set(0.68, 1.05, 0.62);
  gun.add(barrel);
  const gunTank = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), inkMat);
  gunTank.position.set(0.68, 1.24, 0.45);
  gun.add(gunTank);
  bodyGroup.add(gun);

  const swimBlob = new THREE.Mesh(new THREE.SphereGeometry(0.65, 14, 10), inkMat);
  swimBlob.scale.set(1.1, 0.28, 1.35);
  swimBlob.position.y = 0.16;
  swimBlob.visible = false;
  root.add(swimBlob);

  return { root, bodyGroup, tankInk, tail, gun, swimBlob };
}

// ===== ファイター =====
const raycaster = new THREE.Raycaster();
const DOWN_VEC = new THREE.Vector3(0, -1, 0);

class Fighter {
  constructor({ id, team, name, shortTag, isPlayer, skin, weaponId, spawnPos }) {
    this.id = id;
    this.team = team;
    this.name = name;
    this.shortTag = shortTag;
    this.isPlayer = isPlayer;
    this.skin = skin;
    this.spawnPos = spawnPos.clone();

    this.meshObj = createAxolotlMesh(skin);
    scene.add(this.meshObj.root);

    this.pos = spawnPos.clone();
    this.vel = new THREE.Vector3();
    this.yaw = team === 0 ? -Math.PI / 2 : Math.PI / 2;
    this.pitch = -0.12;
    this.onGround = true;

    this.maxHp = 100;
    this.hp = 100;
    this.ink = 100;
    this.special = 0;
    this.alive = true;
    this.respawnTimer = 0;
    this.invulnTimer = 1.5;

    this.weapon = WEAPONS[weaponId] || WEAPONS.ar;
    this.ammo = this.weapon.magSize;
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.bombCooldown = 0;
    this.isSubmerged = false;
    this.isADS = false;
    this.jumpPadCd = 0;
    this.timeSinceHit = 0;

    this.kills = 0;
    this.deaths = 0;
    this.painted = 0;

    this.aiGoal = new THREE.Vector3((Math.random() - 0.5) * 32, 0, (Math.random() - 0.5) * 32);
    this.aiGoalTimer = 2 + Math.random() * 2;
    this.aiStrafe = Math.random() < 0.5 ? 1 : -1;

    this.syncMesh();
  }

  respawn() {
    this.pos.copy(this.spawnPos);
    this.pos.x += (Math.random() - 0.5) * 3;
    this.pos.z += (Math.random() - 0.5) * 4;
    this.pos.y = 1.5;
    this.vel.set(0, 0, 0);
    this.hp = this.maxHp;
    this.ink = 100;
    this.ammo = this.weapon.magSize;
    this.reloading = false;
    this.alive = true;
    this.invulnTimer = 1.6;
    this.isSubmerged = false;
    this.meshObj.root.visible = true;
    paintInkWorld(this.pos.x, this.pos.z, 3.5, this.team, this.skin.ink, this, 0.03);
  }

  switchWeapon(id) {
    const w = WEAPONS[id];
    if (!w || w.id === this.weapon.id) return;
    this.weapon = w;
    this.ammo = w.magSize;
    this.reloading = false;
    if (this.isPlayer) {
      window.soundFX?.reloadDone();
      refreshWeaponBarUI();
    }
  }

  startReload() {
    if (this.reloading || this.ammo >= this.weapon.magSize || !this.alive) return;
    this.reloading = true;
    this.reloadTimer = this.weapon.reloadTime;
    if (this.isPlayer) window.soundFX?.reloadStart();
  }

  takeDamage(amount, attacker, isCrit = false) {
    if (!this.alive || this.invulnTimer > 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.timeSinceHit = 0;

    if (attacker) {
      paintInkWorld(this.pos.x, this.pos.z, 1.8, attacker.team, attacker.skin.ink, attacker, this.pos.y);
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
        attacker.special = Math.min(100, attacker.special + 20);
        paintInkWorld(this.pos.x, this.pos.z, 4.8, attacker.team, attacker.skin.ink, attacker, this.pos.y);
        pushKillFeed(attacker, this);
        if (attacker.isPlayer) window.soundFX?.ko();
      }
      spawn3DSplash(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), attacker ? attacker.skin.inkHex : this.skin.inkHex, 18);
      if (this.isPlayer) window.soundFX?.ko();
    }
  }

  shoot(aimDir) {
    if (this.fireCooldown > 0 || !this.alive || this.isSubmerged || this.reloading) return;
    if (this.ammo <= 0) { this.startReload(); return; }
    if (this.ink < this.weapon.inkCost) return;

    const w = this.weapon;
    this.fireCooldown = w.fireRate;
    this.ammo--;
    this.ink = Math.max(0, this.ink - w.inkCost);

    const origin = this.pos.clone().add(new THREE.Vector3(0, 1.25, 0)).addScaledVector(aimDir, 1.0);
    const spread = this.isADS ? w.adsSpread : w.spread;

    for (let i = 0; i < w.count; i++) {
      const dir = aimDir.clone();
      dir.x += (Math.random() - 0.5) * spread * 2;
      dir.y += (Math.random() - 0.5) * spread * 1.4;
      dir.z += (Math.random() - 0.5) * spread * 2;
      dir.normalize();

      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 8, 8),
        new THREE.MeshBasicMaterial({ color: this.skin.inkHex })
      );
      mesh.position.copy(origin);
      scene.add(mesh);

      bullets3D.push({
        owner: this, team: this.team, pos: origin.clone(), vel: dir.multiplyScalar(w.speed),
        damage: w.damage, isCrit: w.id === "sniper", inkRadius: w.inkRadius,
        gravity: w.gravity, life: w.range, mesh,
      });
    }

    paintInkWorld(this.pos.x, this.pos.z, 1.1, this.team, this.skin.ink, this, this.pos.y);
    if (this.isPlayer) window.soundFX?.shoot(w.id);
    if (this.ammo <= 0) this.startReload();
  }

  throwBomb(aimDir) {
    if (this.bombCooldown > 0 || !this.alive || this.ink < 45) return;
    this.ink -= 45;
    this.bombCooldown = 2.6;

    const origin = this.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
    const mesh = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.45),
      new THREE.MeshStandardMaterial({ color: this.skin.inkHex, emissive: this.skin.inkHex, emissiveIntensity: 0.35 })
    );
    mesh.position.copy(origin);
    scene.add(mesh);

    const vel = aimDir.clone().multiplyScalar(22);
    vel.y += 8.5;
    bombs3D.push({ owner: this, team: this.team, pos: origin, vel, life: 1.15, mesh });
    if (this.isPlayer) window.soundFX?.bombLaunch();
  }

  fireSpecial(aimDir) {
    if (this.special < 100 || !this.alive) return;
    this.special = 0;
    this.ink = 100;
    this.ammo = this.weapon.magSize;
    this.reloading = false;

    const origin = this.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
    const len = 34;
    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, len, 12),
      new THREE.MeshBasicMaterial({ color: this.skin.inkHex, transparent: true, opacity: 0.88 })
    );
    beamMesh.position.copy(origin.clone().addScaledVector(aimDir, len / 2));
    beamMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aimDir.clone().normalize());
    scene.add(beamMesh);
    beams3D.push({ mesh: beamMesh, life: 0.45, maxLife: 0.45 });

    for (let i = 1; i <= 10; i++) {
      const p = origin.clone().addScaledVector(aimDir, (i / 10) * len);
      paintInkWorld(p.x, p.z, 3.6, this.team, this.skin.ink, null, 0.03);
    }
    for (const f of fighters) {
      if (!f.alive || f.team === this.team) continue;
      const toF = f.pos.clone().add(new THREE.Vector3(0, 1, 0)).sub(origin);
      const proj = toF.dot(aimDir);
      if (proj > 0 && proj < len) {
        if (toF.sub(aimDir.clone().multiplyScalar(proj)).length() < 2.6) f.takeDamage(85, this, true);
      }
    }
    window.soundFX?.specialBazooka();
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
    this.timeSinceHit += dt;

    const inkHere = getInkAtWorld(this.pos.x, this.pos.z);
    const onOwnInk = inkHere === this.team + 1;
    const onEnemyInk = inkHere !== 0 && !onOwnInk;

    let moveX = 0, moveZ = 0, wantJump = false, wantShoot = false, wantSwim = false, wantBomb = false, wantSpecial = false;
    let aimDir = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));

    if (this.isPlayer) {
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      if (keys.has("KeyW")) { moveX += forward.x; moveZ += forward.z; }
      if (keys.has("KeyS")) { moveX -= forward.x; moveZ -= forward.z; }
      if (keys.has("KeyD")) { moveX += right.x; moveZ += right.z; }
      if (keys.has("KeyA")) { moveX -= right.x; moveZ -= right.z; }
      wantJump = keys.has("Space");
      wantSwim = keys.has("ShiftLeft") || keys.has("ShiftRight");
      wantShoot = mouseDown;
      this.isADS = rightMouseDown;
      if (keys.has("KeyR")) this.startReload();
      wantBomb = keys.has("KeyE");
      wantSpecial = keys.has("KeyQ");

      camera.getWorldDirection(aimDir);
      aimDir.normalize();
    } else {
      const ai = computeAI3D(this, dt);
      moveX = ai.moveX;
      moveZ = ai.moveZ;
      this.yaw = ai.yaw;
      wantJump = ai.jump;
      wantShoot = ai.shoot;
      wantSwim = ai.swim;
      wantBomb = ai.bomb;
      wantSpecial = ai.special;
      aimDir = ai.aimDir;
    }

    this.isSubmerged = wantSwim && onOwnInk && !wantShoot;
    const inkRegen = this.isSubmerged ? 44 : onOwnInk ? 11 : 6;
    this.ink = Math.min(100, this.ink + inkRegen * dt);
    if (this.isSubmerged && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 26 * dt);
    else if (this.timeSinceHit > 3.5 && this.hp < this.maxHp && !onEnemyInk) this.hp = Math.min(this.maxHp, this.hp + 7 * dt);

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
    if (wantShoot) this.shoot(aimDir);

    let speed = 10.8;
    if (this.isSubmerged) speed = 16.5;
    else if (onOwnInk) speed = 12.2;
    else if (onEnemyInk) speed = 6.8;
    if (this.isADS) speed *= 0.72;

    const len = Math.hypot(moveX, moveZ);
    if (len > 0.01) {
      this.vel.x = (moveX / len) * speed;
      this.vel.z = (moveZ / len) * speed;
    } else {
      this.vel.x *= Math.pow(0.001, dt);
      this.vel.z *= Math.pow(0.001, dt);
    }

    // ステージ固有ギミック：流れるプールの周回水流 ＆ アマゾン川の川流
    if (!customGLTFScene && this.pos.y < 0.35) {
      if (config.stageId === "lazy_pool") {
        const r = Math.hypot(this.pos.x, this.pos.z);
        if (r > 9.5 && r < 21.5) {
          // 時計回りの水流！
          this.vel.x += (-this.pos.z / r) * 3.8;
          this.vel.z += (this.pos.x / r) * 3.8;
        }
      } else if (config.stageId === "amazon_river") {
        if (Math.abs(this.pos.x) < 9.5) {
          this.vel.z += 2.6; // 川の下流方向へ流れる
        }
      }
    }

    const meta = STAGE_META[config.stageId] || STAGE_META.lazy_pool;
    if (wantJump && this.onGround) {
      this.vel.y = config.stageId === "underwater" ? 11.2 : 10.5;
      this.onGround = false;
    }

    this.vel.y -= meta.gravity * dt;

    const prevX = this.pos.x;
    const prevZ = this.pos.z;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.pos.y += this.vel.y * dt;

    this.pos.x = Math.max(-HALF_ARENA + 1.1, Math.min(HALF_ARENA - 1.1, this.pos.x));
    this.pos.z = Math.max(-HALF_ARENA + 1.1, Math.min(HALF_ARENA - 1.1, this.pos.z));

    for (const sb of stageBoxes) {
      if (this.pos.y + 0.5 < sb.topY) {
        const b = sb.box;
        if (this.pos.x > b.min.x - 0.75 && this.pos.x < b.max.x + 0.75 && this.pos.z > b.min.z - 0.75 && this.pos.z < b.max.z + 0.75) {
          this.pos.x = prevX;
          this.pos.z = prevZ;
        }
      }
    }

    raycaster.set(new THREE.Vector3(this.pos.x, this.pos.y + 1.4, this.pos.z), DOWN_VEC);
    raycaster.far = 3.2;
    const hits = raycaster.intersectObjects(stageColliders, false);
    if (hits.length > 0 && this.vel.y <= 0) {
      const groundY = hits[0].point.y;
      if (this.pos.y <= groundY + 0.15) {
        this.pos.y = groundY;
        this.vel.y = 0;
        this.onGround = true;
      }
    } else if (this.pos.y <= 0) {
      this.pos.y = 0;
      this.vel.y = 0;
      this.onGround = true;
    }

    if (this.jumpPadCd <= 0) {
      for (const jp of jumpPads) {
        if (Math.hypot(this.pos.x - jp.x, this.pos.z - jp.z) < 1.8 && this.pos.y < 0.8) {
          this.vel.y = 16.5;
          this.vel.x = (jp.tx - this.pos.x) * 0.9;
          this.vel.z = (jp.tz - this.pos.z) * 0.9;
          this.onGround = false;
          this.jumpPadCd = 1.5;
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

    const spd = Math.hypot(this.vel.x, this.vel.z);
    const bob = Math.sin(elapsed * (6 + spd * 0.5)) * (spd > 0.5 ? 0.09 : 0.03);
    this.meshObj.bodyGroup.position.y = Math.abs(bob);
    this.meshObj.tail.rotation.y = Math.sin(elapsed * 9) * 0.35;

    const inkScale = Math.max(0.05, this.ink / 100);
    this.meshObj.tankInk.scale.y = inkScale;
    this.meshObj.tankInk.position.y = 0.65 + inkScale * 0.35;
  }
}

// ===== 3D AI（ガチヤグラ対応！） =====
function computeAI3D(me, dt) {
  me.aiGoalTimer -= dt;
  if (me.aiGoalTimer <= 0 || me.pos.distanceTo(me.aiGoal) < 3.5) {
    me.aiGoal.set((Math.random() - 0.5) * 40, 0, (Math.random() - 0.5) * 40);
    me.aiGoalTimer = 2.0 + Math.random() * 2.5;
    me.aiStrafe *= -1;
  }

  let nearest = null;
  let bestD = Infinity;
  for (const f of fighters) {
    if (!f.alive || f.team === me.team) continue;
    const d = me.pos.distanceTo(f.pos);
    if (d < bestD) { bestD = d; nearest = f; }
  }

  const onOwnInk = getInkAtWorld(me.pos.x, me.pos.z) === me.team + 1;
  const shootProb = config.difficulty === "hard" ? 0.92 : config.difficulty === "easy" ? 0.45 : 0.72;

  // ガチヤグラモード：ヤグラに乗る＆防衛する！
  if (towerState.active) {
    const towerPos = new THREE.Vector3(towerState.x, 1.0, 0);
    const dTower = Math.hypot(me.pos.x - towerState.x, me.pos.z);
    const needRide = towerState.riderTeam !== me.team && dTower < 26;
    if (needRide) {
      const toT = towerPos.clone().sub(me.pos);
      const dirT = new THREE.Vector3(toT.x, 0, toT.z).normalize();
      const jump = dTower < 3.4 && dTower > 1.4 && me.pos.y < 0.7;
      const aimTarget = nearest && bestD < 24 ? nearest.pos : towerPos;
      const aimD = aimTarget.clone().sub(me.pos).normalize();
      return {
        moveX: dirT.x, moveZ: dirT.z, yaw: Math.atan2(aimD.x, aimD.z), jump,
        shoot: nearest && bestD < 24 && Math.random() < shootProb,
        swim: false, bomb: false, special: me.special >= 100 && bestD < 22, aimDir: aimD,
      };
    }
  }

  if (onOwnInk && (me.ink < 22 || me.hp < 35)) {
    const toSpawn = me.spawnPos.clone().sub(me.pos).normalize();
    return { moveX: toSpawn.x, moveZ: toSpawn.z, yaw: Math.atan2(toSpawn.x, toSpawn.z), jump: false, shoot: false, swim: true, bomb: false, special: false, aimDir: toSpawn };
  }

  if (nearest && bestD < 26) {
    const dir = nearest.pos.clone().sub(me.pos).normalize();
    const yaw = Math.atan2(dir.x, dir.z);
    const strafe = new THREE.Vector3(-dir.z * me.aiStrafe, 0, dir.x * me.aiStrafe);
    let move = strafe.clone();
    if (bestD > 13) move.add(dir);
    else if (bestD < 7) move.sub(dir);
    return {
      moveX: move.x, moveZ: move.z, yaw, jump: false,
      shoot: Math.random() < shootProb, swim: false,
      bomb: me.ink > 55 && me.bombCooldown <= 0 && bestD < 18 && Math.random() < 0.015,
      special: me.special >= 100 && bestD < 24,
      aimDir: new THREE.Vector3(dir.x, (nearest.pos.y - me.pos.y) / Math.max(bestD, 1) - 0.02, dir.z).normalize(),
    };
  }

  const toGoal = me.aiGoal.clone().sub(me.pos).normalize();
  return {
    moveX: toGoal.x, moveZ: toGoal.z, yaw: Math.atan2(toGoal.x, toGoal.z), jump: false,
    shoot: me.ink > 35 && Math.random() < 0.42,
    swim: onOwnInk && me.ink > 65 && Math.random() < 0.25,
    bomb: false, special: false,
    aimDir: new THREE.Vector3(toGoal.x, -0.18, toGoal.z).normalize(),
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
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.14 + Math.random() * 0.16, 6, 6),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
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
  fighters = [];
  bullets3D = [];
  bombs3D = [];
  beams3D = [];
  splashes3D = [];
  killFeedItems = [];
  killFeed.innerHTML = "";
}

function startMatch() {
  clearDynamicEntities();
  resetInkFloor();
  buildStage();
  setupTowerForMatch();

  const s1 = AXOLOTL_SKINS[config.p1Skin];
  const s2 = AXOLOTL_SKINS[config.p2Skin];
  const sp1 = new THREE.Vector3(-22, 0.5, 0);
  const sp2 = new THREE.Vector3(22, 0.5, 0);
  const ruleLabel = config.rule === "tower" ? "🗼 ガチヤグラ" : "🎨 床塗り";

  if (config.size === "3v3") {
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

  paintInkWorld(sp1.x, sp1.z, 5.2, 0, s1.ink);
  paintInkWorld(sp2.x, sp2.z, 5.2, 1, s2.ink);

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

function hideBanner() {
  roundBanner.classList.add("hidden");
}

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
  rosterT1.innerHTML = fighters
    .filter((f) => f.team === 0)
    .map((f) => `<div class="roster-chip ${f.alive ? "" : "dead"}" style="background:${f.skin.ink}">${f.shortTag}</div>`)
    .join("");
  rosterT2.innerHTML = fighters
    .filter((f) => f.team === 1)
    .map((f) => `<div class="roster-chip ${f.alive ? "" : "dead"}" style="background:${f.skin.ink}">${f.shortTag}</div>`)
    .join("");

  hudP1Name.textContent = `${p1.name} (${p1.weapon.name})`;
  hudP1Ammo.textContent = p1.reloading ? "RELOAD" : `${p1.ammo} / ${p1.weapon.magSize}`;
  hudP1Hp.style.width = `${(p1.hp / p1.maxHp) * 100}%`;
  hudP1HpText.textContent = p1.alive ? `${Math.ceil(p1.hp)}` : `復帰 ${p1.respawnTimer.toFixed(1)}s`;
  hudP1Ink.style.width = `${p1.ink}%`;
  hudP1InkText.textContent = `${Math.floor(p1.ink)}%`;
  hudP1Sp.style.width = `${p1.special}%`;
  hudP1Sp.classList.toggle("ready", p1.special >= 100);
  hudP1SpText.textContent = p1.special >= 100 ? "READY! [Q]" : `${Math.floor(p1.special)}%`;

  const sec = Math.max(0, Math.ceil(matchTimer));
  hudTimer.textContent = `${Math.floor(sec / 60)}:${sec % 60 < 10 ? "0" : ""}${sec % 60}`;

  if (config.rule === "tower") {
    const posPct = ((towerState.x + TOWER_GOAL_X) / (TOWER_GOAL_X * 2)) * 100;
    turfP1Bar.style.width = `${posPct}%`;
    turfP2Bar.style.width = `${100 - posPct}%`;
    const c1 = Math.max(0, Math.round(100 - towerState.bestTeam0));
    const c2 = Math.max(0, Math.round(100 - towerState.bestTeam1));
    turfP1Text.textContent = `残り ${c1}`;
    turfP2Text.textContent = `残り ${c2}`;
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
    const a = elapsed * 0.22;
    camera.position.set(Math.cos(a) * 32, 16, Math.sin(a) * 32);
    camera.lookAt(0, 1.5, 0);
    return;
  }
  const p1 = fighters[0];
  if (!p1) return;

  const camDist = p1.isADS ? 4.2 : 6.8;
  const camHeight = p1.isADS ? 2.6 : 3.6;
  const offset = new THREE.Vector3(
    Math.sin(p1.yaw) * camDist,
    camHeight - Math.sin(p1.pitch) * 3.8,
    Math.cos(p1.yaw) * camDist
  );
  const desiredPos = p1.pos.clone().add(offset);
  desiredPos.x = Math.max(-HALF_ARENA + 1.2, Math.min(HALF_ARENA - 1.2, desiredPos.x));
  desiredPos.z = Math.max(-HALF_ARENA + 1.2, Math.min(HALF_ARENA - 1.2, desiredPos.z));
  desiredPos.y = Math.max(1.4, desiredPos.y);
  camera.position.lerp(desiredPos, 0.28);

  const lookTarget = p1.pos.clone().add(
    new THREE.Vector3(-Math.sin(p1.yaw) * 14, 1.8 + Math.sin(p1.pitch) * 10, -Math.cos(p1.yaw) * 14)
  );
  camera.lookAt(lookTarget);
  crosshair.classList.toggle("ads", p1.isADS);
}

// ===== 入力管理 =====
const keys = new Set();
let mouseDown = false;
let rightMouseDown = false;

window.addEventListener("keydown", (e) => {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  if (e.code === "Escape" && (state === "playing" || state === "paused")) { togglePause(); return; }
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
  if (document.pointerLockElement === renderer.domElement || rightMouseDown) {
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
    b1.addEventListener("click", () => { config.p1Skin = idx; refreshSw(); });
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
  });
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

  // 海の中の泡アニメーション
  for (const ab of ambientBubbles) {
    ab.mesh.position.y += ab.speed * dt;
    if (ab.mesh.position.y > 20) ab.mesh.position.y = 0.5;
  }

  // リアル水面＆滝の波打ち・流水アニメーション
  for (const aw of animatedWaters) {
    if (aw.type === "ring") {
      aw.mesh.rotation.y += aw.speed * dt;
      const pos = aw.geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        pos.setY(i, Math.sin(vx * 0.45 + elapsed * 3.4) * 0.09 + Math.cos(vz * 0.45 + elapsed * 2.8) * 0.09);
      }
      pos.needsUpdate = true;
    } else if (aw.type === "plane") {
      aw.tex.offset.x += aw.vx * dt;
      aw.tex.offset.y += aw.vy * dt;
      const pos = aw.geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        pos.setY(i, Math.sin(vx * 0.5 + elapsed * 3.0) * 0.07 + Math.cos(vz * 0.4 - elapsed * 3.6) * 0.07);
      }
      pos.needsUpdate = true;
    } else if (aw.type === "scroll") {
      aw.tex.offset.x += aw.vx * dt;
      aw.tex.offset.y += aw.vy * dt;
    }
  }

  // 海の中の外周を泳ぐ3D熱帯魚
  for (const sf of swimmingFish) {
    sf.angle += sf.speed * dt;
    sf.mesh.position.set(Math.cos(sf.angle) * sf.radius, sf.y + Math.sin(elapsed * 2 + sf.angle) * 0.6, Math.sin(sf.angle) * sf.radius);
    sf.mesh.rotation.y = -sf.angle;
  }

  // 水面の足元波紋リング
  if (!customGLTFScene && (config.stageId === "lazy_pool" || config.stageId === "amazon_river") && state === "playing") {
    for (const f of fighters) {
      if (!f.alive || f.pos.y > 0.35 || Math.hypot(f.vel.x, f.vel.z) < 2) continue;
      const inWater = config.stageId === "lazy_pool"
        ? (Math.hypot(f.pos.x, f.pos.z) > 9.2 && Math.hypot(f.pos.x, f.pos.z) < 22)
        : Math.abs(f.pos.x) < 9.5;
      if (inWater && Math.random() < 0.22 && waterRipples.length < 30) {
        const rm = new THREE.Mesh(
          new THREE.RingGeometry(0.4, 0.58, 16),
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
    wr.mesh.scale.addScalar(dt * 3.8);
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
    if (stateTimer <= 0) {
      state = "playing";
      hideBanner();
    }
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

    // 3D弾更新
    for (let i = bullets3D.length - 1; i >= 0; i--) {
      const b = bullets3D[i];
      b.life -= dt;
      b.vel.y -= b.gravity * dt;
      const step = b.vel.clone().multiplyScalar(dt);
      const stepLen = step.length();
      let hit = b.life <= 0;

      if (!hit && stepLen > 0.001) {
        raycaster.set(b.pos, step.clone().normalize());
        raycaster.far = stepLen + 0.15;
        const wallHits = raycaster.intersectObjects(stageColliders, false);
        if (wallHits.length > 0) {
          const pt = wallHits[0].point;
          paintInkWorld(pt.x, pt.z, b.inkRadius, b.team, b.owner.skin.ink, b.owner, pt.y);
          spawn3DSplash(pt, b.owner.skin.inkHex, 4);
          hit = true;
        }
      }

      if (!hit) {
        b.pos.add(step);
        b.mesh.position.copy(b.pos);
        for (const f of fighters) {
          if (!f.alive || f.team === b.team) continue;
          const center = f.pos.clone().add(new THREE.Vector3(0, 1.05, 0));
          if (b.pos.distanceTo(center) < 1.15) {
            f.takeDamage(b.damage, b.owner, b.isCrit);
            spawn3DSplash(b.pos, b.owner.skin.inkHex, 6);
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

      if (bm.pos.y <= 0.4) {
        bm.pos.y = 0.4;
        bm.vel.y *= -0.45;
        bm.vel.x *= 0.65;
        bm.vel.z *= 0.65;
      }

      if (bm.life <= 0) {
        paintInkWorld(bm.pos.x, bm.pos.z, 5.2, bm.team, bm.owner.skin.ink, bm.owner, bm.pos.y);
        spawn3DSplash(bm.pos, bm.owner.skin.inkHex, 16);
        if (bm.owner.isPlayer) window.soundFX?.bombExplode();
        for (const f of fighters) {
          if (!f.alive || f.team === bm.team) continue;
          if (f.pos.distanceTo(bm.pos) < 5.5) f.takeDamage(55, bm.owner, false);
        }
        scene.remove(bm.mesh);
        bombs3D.splice(i, 1);
      }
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
