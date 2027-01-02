import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// ===== パルデア級 超広大10世界パズルワールド定数（1200x1200・5種類×20人=100人バトル！） =====
const WORLD_SIZE = 1200;
const HALF_WORLD = WORLD_SIZE / 2;
const TOWER_GOAL_X = 95;
const AXO_LEN = 2.2;
const BASE_HP = 100;
const CURRENT_VERSION = "10.10";
const CENTER_RADIUS = 214; // 中央山脈と外周9世界の面積が10等分（各10%）で完全均等になる半径！
const SKY_CENTER_RADIUS = 165; // 空の世界：中央の神殿の孤島半径！
const UNDERGROUND_CENTER_RADIUS = 212; // 地下の世界：中央の苔むした広大な洞窟の半径！

// 🕳️ 地下の世界：中心は「苔むした広々とした洞窟」＋外周7世界！
const UNDERGROUND_BIOMES = [
  { id: "ug_onsen",    name: "♨️ 地下温泉の世界",                   color: "#5fa8a0", accent: 0x72efdd }, // 0
  { id: "ug_channel",  name: "🏛️ 首都圏外郭放水路",                 color: "#6b7785", accent: 0x8ecae6 }, // 1
  { id: "ug_pitmaze",  name: "🕳️ 穴の迷路の世界",                   color: "#5c4d42", accent: 0xd4a373 }, // 2
  { id: "ug_ruins",    name: "🗿 古代遺跡の世界",                   color: "#7a7262", accent: 0xffe866 }, // 3
  { id: "ug_pipes",    name: "🔧 排水管の迷路の世界",               color: "#4a635d", accent: 0x52b788 }, // 4
  { id: "ug_cave",     name: "🪨 洞窟の世界",                       color: "#3f4252", accent: 0xc79bff }, // 5
  { id: "ug_sunspring",name: "✨ 光が差す苔むした古代遺跡と泉の世界", color: "#4d8b5a", accent: 0xffe866 }, // 6 (特殊台座50個!)
];
const SUNSPRING_CENTER = (() => {
  const deg = -105 + 6 * (360 / 7) + (180 / 7);
  const rad = (deg * Math.PI) / 180;
  return { x: Math.cos(rad) * 380, z: Math.sin(rad) * 380, rad };
})();

// ☁️ 空の世界：中央の神殿＋周囲6つの浮かぶ孤島！
const SKY_ISLANDS = [
  { id: "temple",     name: "🏛️ 神殿の世界",   x: 0,    z: 0,    r: 165, color: "#f5f0e6", hex: 0xf5f0e6 },
  { id: "shade",      name: "🌳 木影の世界",   x: 0,    z: -395, r: 148, color: "#3a7d5c", hex: 0x3a7d5c },
  { id: "storm",      name: "⛈️ 雷雨の世界",   x: 342,  z: -198, r: 148, color: "#4a5568", hex: 0x4a5568 },
  { id: "playground", name: "🎡 遊び場の世界", x: 342,  z: 198,  r: 148, color: "#ffd6a5", hex: 0xffd6a5 },
  { id: "highland",   name: "⛰️ 高台の世界",   x: 0,    z: 395,  r: 148, color: "#99c2a2", hex: 0x99c2a2 },
  { id: "jomon",      name: "🏺 縄文の世界",   x: -342, z: 198,  r: 148, color: "#b08968", hex: 0xb08968 },
  { id: "onsen",      name: "♨️ 温泉の世界",   x: -342, z: -198, r: 148, color: "#d8f3dc", hex: 0xd8f3dc },
];

function isOnSkyGround(x, z) {
  for (const isl of SKY_ISLANDS) {
    if (Math.hypot(x - isl.x, z - isl.z) <= isl.r + 1.5) return true;
  }
  // 中央の神殿の孤島から6つの孤島へ伸びる虹の空中ブリッジ（幅14m）
  for (let i = 1; i < SKY_ISLANDS.length; i++) {
    const isl = SKY_ISLANDS[i];
    const lenSq = isl.x * isl.x + isl.z * isl.z;
    const t = Math.max(0, Math.min(1, (x * isl.x + z * isl.z) / lenSq));
    if (Math.hypot(x - isl.x * t, z - isl.z * t) <= 8.0) return true;
  }
  return false;
}

function getRandomSkyIslandPoint(margin = 22) {
  const isl = SKY_ISLANDS[Math.floor(Math.random() * SKY_ISLANDS.length)];
  const a = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * Math.max(10, isl.r - margin);
  return { x: isl.x + Math.cos(a) * r, z: isl.z + Math.sin(a) * r };
}
const TEAM_COUNT = 5;
const PER_TEAM = 20; // 全5種類 × 各20人 = 合計100人！

// 5陣営それぞれのホーム拠点（外周5方向：一番遠い線路の端をゴール判定に使用！）
const TEAM_HOMES = [0, 1, 2, 3, 4].map((t) => {
  const a = (-Math.PI / 2) + (t / 5) * Math.PI * 2;
  return { x: Math.cos(a) * 440, z: Math.sin(a) * 440 };
});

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

const SKY_BIOMES = [
  { id: "shade",      name: "🌳 木影の世界",   color: "#3a7d5c", accent: 0x2d9c5a }, // 0: 北 (-90°)
  { id: "storm",      name: "⛈️ 雷雨の世界",   color: "#4a5568", accent: 0xffe866 }, // 1: 北東 (-30°)
  { id: "playground", name: "🎡 遊び場の世界", color: "#ffd6a5", accent: 0xff6b9d }, // 2: 南東 (+30°)
  { id: "highland",   name: "⛰️ 高台の世界",   color: "#99c2a2", accent: 0x72efdd }, // 3: 南 (+90°)
  { id: "jomon",      name: "🏺 縄文の世界",   color: "#b08968", accent: 0xe9c46a }, // 4: 南西 (+150°)
  { id: "onsen",      name: "♨️ 温泉の世界",   color: "#d8f3dc", accent: 0xff8fab }, // 5: 北西 (-150°)
];

function getBiomeAt(x, z) {
  if (config.stageId === "underground_world") {
    if (Math.hypot(x, z) < UNDERGROUND_CENTER_RADIUS) {
      return { id: "ug_moss_cave", name: "🌿 苔むした広々とした洞窟の世界", color: "#3d6b4c", accent: 0x74c69d };
    }
    const deg = (Math.atan2(z, x) * 180) / Math.PI;
    const shifted = (deg + 105 + 360) % 360;
    return UNDERGROUND_BIOMES[Math.floor(shifted / (360 / 7)) % 7];
  }
  if (config.stageId === "sky_world") {
    let best = SKY_ISLANDS[0], bd = Infinity;
    for (const isl of SKY_ISLANDS) {
      const d = Math.hypot(x - isl.x, z - isl.z);
      if (d <= isl.r) return isl;
      if (d < bd) { bd = d; best = isl; }
    }
    return { id: "sky_gap", name: `☁️ 天空（${best.name}付近）`, color: "#bce6ff" };
  }
  if (Math.hypot(x, z) < CENTER_RADIUS) return { id: "mountains", name: "🏔️ 中央大山脈の世界", color: "#8ba699", accent: 0xffffff };
  const deg = (Math.atan2(z, x) * 180) / Math.PI;
  const shifted = (deg + 100 + 360) % 360;
  return PUZZLE_BIOMES[Math.floor(shifted / 40) % 9];
}

const MAP_META = {
  land_world: {
    name: "🏞️ 陸の世界（10世界パズル）",
    desc: "陸の世界：中央大山脈＋紅葉・ジャングル・プール・南国・都市・雪・桜・砂漠・荒野の10世界！（トロッコ対応）",
    sky: 0x9ce3ff, fog: 0xb2ecff,
  },
  sky_world: {
    name: "☁️ 空の世界（7世界・牛乳集め）",
    desc: "空の世界：神殿を中心に浮かぶ7つの孤島！コーヒー牛乳を集めてビーカーに入れ、レアハンマーで敵のビーカーを壊せ！",
    sky: 0xbce6ff, fog: 0xd8f1ff,
  },
  underground_world: {
    name: "🕳️ 地下の世界（8世界・遺跡の破片集め）",
    desc: "地下の世界：苔むした広大な洞窟を中心に8世界！300個の台座に破片を置いて+1pt、変化した特殊破片を光の泉の50個特殊台座へ運んで+10pt！",
    sky: 0x455a78, fog: 0x526b8c,
  },
};

// ===== 刷新ショップ：特殊ブキ・バトル用アイテム・ギア強化（localStorage保存） =====
const UPGRADE_CATALOG = [
  { id: "shell",    name: "🔮 ガラスシェル強化",   desc: "ガラスシェル耐久 +40回（合計140回！）", price: 120 },
  { id: "drone",    name: "🛸 ドローンターボ",     desc: "ドローン飛行速度 +20%＆時間 +2秒", price: 120 },
  { id: "cider",    name: "🫧 強炭酸サイダー",     desc: "サイダーの移動速度アップ +20%＆時間 +2秒", price: 120 },
  { id: "umbrella", name: "☂️ ガラス傘スピード修理", desc: "傘の修理時間を 10秒→6.5秒 に短縮！", price: 130 },
  { id: "minigun",  name: "🔥 マシンガン即回転",   desc: "マシンガンの立ち上がり速度 2倍！", price: 130 },
  { id: "glue",     name: "🧴 超ねばねばのり",     desc: "スティックのりの減速エリア拡大＆長持ち！", price: 120 },
  { id: "atk",      name: "💥 ブキ攻撃力アップ",   desc: "全ブキの弾丸ダメージ +10%", price: 140 },
  { id: "hp",       name: "❤️ 最大ライフ強化",     desc: "最大HP +15＆初期シールド +20", price: 140 },
];

const BATTLE_ITEM_CATALOG = [
  { id: "medkit",     key: "Z", icon: "💊", name: "スーパー回復パック", desc: "戦い中に[Z]で使用：HP＆シールド全回復！（使い切り）", price: 80 },
  { id: "sp_charge",  key: "X", icon: "⚡", name: "SPチャージ電池",     desc: "戦い中に[X]で使用：スペシャルを即100%チャージ！（使い切り）", price: 100 },
  { id: "speed_soda", key: "V", icon: "🥤", name: "スピードサイダー缶", desc: "戦い中に[V]で使用：8秒間、進む速度がアップ！（使い切り）", price: 70 },
];

const SAVE_KEY = "axolotl_gunfight_save_v2";
let saveData = {
  points: 300,
  owned: {},
  equipped: [],
  ownedWeapons: { marker: 1, umbrella: 1, minigun: 1, gluestick: 1 },
  battleItems: { medkit: 1, sp_charge: 0, speed_soda: 1 },
};
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) {
    const parsed = JSON.parse(raw);
    saveData = Object.assign(saveData, parsed);
    if (!parsed.ownedWeapons) saveData.ownedWeapons = { marker: 1, umbrella: 1, minigun: 1, gluestick: 1 };
    if (!parsed.battleItems) saveData.battleItems = { medkit: 1, sp_charge: 0, speed_soda: 1 };
  }
} catch {}
function persistSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveData)); } catch {}
}
function isSpecialWeapon(wid) {
  return Boolean(WEAPONS[wid]?.isSpecialWeapon);
}
function getOwnedWeaponCount(wid) {
  if (!isSpecialWeapon(wid)) return Infinity;
  return saveData.ownedWeapons?.[wid] || 0;
}
function canUseWeapon(wid) {
  return getOwnedWeaponCount(wid) > 0;
}
function getPlayerBuffs() {
  const b = { atk: 1, hp: 0, spd: 1, shd: 0, sp: 1, rel: 1, shellBonus: 0, droneBonus: 0, ciderBonus: 0, umbrellaFast: false, minigunFast: false, glueWide: false };
  for (const [uid, cnt] of Object.entries(saveData.owned || {})) {
    if (!cnt || cnt <= 0) continue;
    const stack = Math.min(cnt, 3);
    if (uid === "atk") b.atk += 0.1 * stack;
    if (uid === "hp") { b.hp += 15 * stack; b.shd += 20 * stack; }
    if (uid === "shell") b.shellBonus += 40 * stack;
    if (uid === "drone") b.droneBonus += 0.2 * stack;
    if (uid === "cider") b.ciderBonus += 0.2 * stack;
    if (uid === "umbrella") b.umbrellaFast = true;
    if (uid === "minigun") b.minigunFast = true;
    if (uid === "glue") b.glueWide = true;
  }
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

// ===== 8種のスペシャル（武器ごとに決定！） =====
const SPECIALS = {
  fan:         { id: "fan",         name: "🩷 強力扇風機",      desc: "🩷 強力扇風機（Qで設置→3秒後に10秒間、敵を吹き飛ばす！）" },
  homing:      { id: "homing",      name: "🩵 ロックオン移動ボム", desc: "🩵 ロックオン移動ボム（敵を追尾するボム！30秒または命中で爆発）" },
  stealth:     { id: "stealth",     name: "💚 半透明ステルス",   desc: "💚 半透明ステルス（3秒後に10秒間、味方が半透明に！）" },
  sushi:       { id: "sushi",       name: "🧡 巨大お寿司突進",   desc: "🧡 巨大お寿司突進（10秒間、特大お寿司を発射して突進！）" },
  drone:       { id: "drone",       name: "🛸 ドローン",         desc: "🛸 ドローン（自分を持ち上げて空中を高速浮遊！浮遊中は撃てない）" },
  cider:       { id: "cider",       name: "🫧 サイダー",         desc: "🫧 サイダー（一定時間、進む速度が大幅アップ！）" },
  glass_shell: { id: "glass_shell", name: "🔮 ガラスシェル",     desc: "🔮 ガラスシェル（自分の周りにガラスの殻ができ、弾丸から100回耐えられる！）" },
  poison:      { id: "poison",      name: "💜 毒ガス弾",         desc: "💜 毒ガス弾（10秒間、触れると毒になる液体を発射！※トロッコ乗車中は無効）" },
};

// ===== 8種の本格ブキ（3D弾丸・武器ごとにスペシャル連動！） =====
const WEAPONS = {
  ar: {
    id: "ar", name: "銃", specialId: "fan",
    spec: "右クリックで連射！射程：ウーパー5体分 ／ 1発威力：10 ／ SP：🩷 強力扇風機",
    chargeable: false, fireRate: 0.115, damage: BASE_HP / 10, maxDist: AXO_LEN * 5,
    speed: 62, spread: 0.028, count: 1, magSize: 30, reloadTime: 1.2, gravity: 2.0,
  },
  shotgun: {
    id: "shotgun", name: "散乱銃", specialId: "homing",
    spec: "右クリックでチャージ発射！射程：ウーパー7体分 ／ 1発威力：約6.7×9発 ／ SP：🩵 移動ボム",
    chargeable: true, chargeTime: 0.55, fireRate: 0.45, damage: BASE_HP / 15, maxDist: AXO_LEN * 7,
    speed: 58, spread: 0.16, count: 9, magSize: 8, reloadTime: 1.4, gravity: 2.8,
  },
  sniper: {
    id: "sniper", name: "ライフル", specialId: "stealth",
    spec: "右クリックで超高速チャージ狙撃！射程：20体分 ／ 威力：100（移動不可） ／ SP：💚 ステルス",
    chargeable: true, chargeTime: 0.85, fireRate: 0.55, damage: BASE_HP, maxDist: AXO_LEN * 20,
    speed: 250, spread: 0.002, count: 1, magSize: 6, reloadTime: 1.55, gravity: 0.04,
  },
  smg: {
    id: "smg", name: "二丁拳銃", specialId: "sushi",
    spec: "右クリックで両手から高速連射！射程：5体分 ／ 威力：12.5 ／ SP：🧡 巨大お寿司",
    chargeable: false, fireRate: 0.082, damage: BASE_HP / 8, maxDist: AXO_LEN * 5,
    speed: 58, spread: 0.05, count: 1, magSize: 36, reloadTime: 1.1, gravity: 2.4,
  },
  marker: {
    id: "marker", name: "油性ペン", icon: "🖊️", specialId: "drone", isSpecialWeapon: true, shopPrice: 150,
    spec: "【特殊ブキ】弾丸ではなく濃い油性インクを発射！1発25ダメ（※試合の2/3以上使用で消滅） ／ SP：🛸 ドローン",
    chargeable: false, fireRate: 0.48, damage: BASE_HP / 4, maxDist: AXO_LEN * 9,
    speed: 74, spread: 0.015, count: 1, magSize: 16, reloadTime: 1.25, gravity: 1.4,
  },
  umbrella: {
    id: "umbrella", name: "ガラスの傘", icon: "☂️", specialId: "cider", isSpecialWeapon: true, shopPrice: 160,
    spec: "【特殊ブキ】200回防ぐガラス盾＋射撃！※試合の2/3以上使うと終了時に消滅（ショップ購入可） ／ SP：🫧 サイダー",
    chargeable: false, fireRate: 0.13, damage: BASE_HP / 10, maxDist: AXO_LEN * 6,
    speed: 62, spread: 0.03, count: 1, magSize: 28, reloadTime: 1.25, gravity: 2.0,
  },
  minigun: {
    id: "minigun", name: "マシンガン", icon: "🔥", specialId: "glass_shell", isSpecialWeapon: true, shopPrice: 180,
    spec: "【特殊ブキ】回転が上がると超高速連射！※試合の2/3以上使うと終了時に消滅（ショップ購入可） ／ SP：🔮 ガラスシェル",
    chargeable: false, fireRate: 0.24, damage: BASE_HP / 10, maxDist: AXO_LEN * 7,
    speed: 66, spread: 0.055, count: 1, magSize: 60, reloadTime: 1.6, gravity: 2.0,
  },
  gluestick: {
    id: "gluestick", name: "スティックのり", icon: "🧴", specialId: "poison", isSpecialWeapon: true, shopPrice: 150,
    spec: "【特殊ブキ】射撃＆足元に鈍足のり設置！※試合の2/3以上使うと終了時に消滅（ショップ購入可） ／ SP：💜 毒ガス弾",
    chargeable: false, fireRate: 0.14, damage: BASE_HP / 10, maxDist: AXO_LEN * 6,
    speed: 60, spread: 0.032, count: 1, magSize: 26, reloadTime: 1.2, gravity: 2.0,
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
const respawnOverlay = document.getElementById("respawnOverlay");
const respawnBy = document.getElementById("respawnBy");
const respawnTimerText = document.getElementById("respawnTimerText");
const bootError = document.getElementById("bootError");

const rosterT1 = document.getElementById("rosterT1");
const rosterT2 = document.getElementById("rosterT2");
const hudP1Name = document.getElementById("hudP1Name");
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
  rule: "tower", // 'tower' | 'coffee_milk' | 'tdm' | 'br'
  stageId: "land_world", // 'land_world' | 'sky_world'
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

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.15, 1750);
camera.rotation.order = "YXZ";
scene.add(camera);

// ===== 一人称（FPS）手元武器＆もちもちお手手ビューモデル =====
const fpsRig = new THREE.Group();
camera.add(fpsRig);
const fpsWeaponModels = {};
let fpsDamageMarks = [];
let fpsMilkMesh = null, fpsHammerMesh = null, fpsShardMesh = null, fpsSpecialShardMesh = null;
let fpsRecoil = 0;

function buildFpsViewmodel(skin) {
  while (fpsRig.children.length > 0) fpsRig.remove(fpsRig.children[0]);
  fpsDamageMarks = [];
  const handMat = new THREE.MeshStandardMaterial({ color: skin.body, roughness: 0.3, emissive: skin.body, emissiveIntensity: 0.1 });
  const accMat = new THREE.MeshStandardMaterial({ color: skin.accentHex, roughness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x261f30, roughness: 0.3 });

  // 1. 銃 (AR)
  const ar = new THREE.Group();
  const arBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.65), darkMat);
  arBody.position.set(0.32, -0.26, -0.58); ar.add(arBody);
  const arTop = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.32), accMat);
  arTop.position.set(0.32, -0.17, -0.52); ar.add(arTop);
  const arH1 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), handMat);
  arH1.position.set(0.24, -0.34, -0.45); ar.add(arH1);
  const arH2 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), handMat);
  arH2.position.set(0.34, -0.33, -0.68); ar.add(arH2);
  fpsRig.add(ar); fpsWeaponModels.ar = ar;

  // 2. 散乱銃 (Shotgun)
  const sg = new THREE.Group();
  const sgBar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.68, 10), accMat);
  sgBar.rotation.x = Math.PI / 2; sgBar.position.set(0.32, -0.26, -0.62); sg.add(sgBar);
  const sgH1 = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), handMat);
  sgH1.position.set(0.24, -0.34, -0.46); sg.add(sgH1);
  const sgH2 = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), handMat);
  sgH2.position.set(0.32, -0.34, -0.68); sg.add(sgH2);
  fpsRig.add(sg); fpsWeaponModels.shotgun = sg;

  // 3. ライフル (Sniper)
  const sn = new THREE.Group();
  const snBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.95), darkMat);
  snBar.position.set(0.28, -0.24, -0.72); sn.add(snBar);
  const snSc = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 8), accMat);
  snSc.rotation.x = Math.PI / 2; snSc.position.set(0.28, -0.14, -0.58); sn.add(snSc);
  const snH = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), handMat);
  snH.position.set(0.24, -0.33, -0.52); sn.add(snH);
  fpsRig.add(sn); fpsWeaponModels.sniper = sn;

  // 4. 二丁拳銃 (Dual SMG：左右両手！)
  const smg = new THREE.Group();
  [-0.36, 0.36].forEach((gx) => {
    const g = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.44), accMat);
    g.position.set(gx, -0.28, -0.54); smg.add(g);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), handMat);
    h.position.set(gx, -0.36, -0.44); smg.add(h);
  });
  fpsRig.add(smg); fpsWeaponModels.smg = smg;

  // 5. 油性ペン (Marker)
  const mk = new THREE.Group();
  const mkBody = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.72, 10), new THREE.MeshStandardMaterial({ color: 0x222633 }));
  mkBody.rotation.x = Math.PI / 2; mkBody.position.set(0.3, -0.25, -0.58); mk.add(mkBody);
  const mkTip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 8), accMat);
  mkTip.rotation.x = -Math.PI / 2; mkTip.position.set(0.3, -0.25, -1.0); mk.add(mkTip);
  fpsRig.add(mk); fpsWeaponModels.marker = mk;

  // 6. ガラスの傘 (Glass Umbrella：真ん中から射撃＆透明ガラス傘！)
  const um = new THREE.Group();
  const umPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), darkMat);
  umPole.rotation.x = Math.PI / 2; umPole.position.set(0, -0.24, -0.62); um.add(umPole);
  const umCanopy = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.24, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xa8e8ff, transparent: true, opacity: 0.42, roughness: 0.08, side: THREE.DoubleSide }));
  umCanopy.rotation.x = Math.PI / 2; umCanopy.position.set(0, -0.18, -0.95); um.add(umCanopy);
  um.userData.canopy = umCanopy;
  fpsRig.add(um); fpsWeaponModels.umbrella = um;

  // 7. マシンガン (Minigun)
  const mg = new THREE.Group();
  const mgCore = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.85, 8), darkMat);
  mgCore.rotation.x = Math.PI / 2; mgCore.position.set(0.32, -0.28, -0.65); mg.add(mgCore);
  const mgRing = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 12), accMat);
  mgRing.position.set(0.32, -0.28, -0.98); mg.add(mgRing);
  fpsRig.add(mg); fpsWeaponModels.minigun = mg;

  // 8. スティックのり (Glue Stick)
  const gl = new THREE.Group();
  const glTube = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.56, 12), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  glTube.rotation.x = Math.PI / 2; glTube.position.set(0, -0.26, -0.56); gl.add(glTube);
  const glCore = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 10), new THREE.MeshBasicMaterial({ color: 0xffe866 }));
  glCore.rotation.x = Math.PI / 2; glCore.position.set(0, -0.26, -0.88); gl.add(glCore);
  fpsRig.add(gl); fpsWeaponModels.gluestick = gl;

  // 一人称の自分の手元にもダメージで傷＆ばんそうこうが出る！
  const hScar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.02), SCAR_MAT);
  hScar.position.set(0.24, -0.29, -0.44); hScar.rotation.z = 0.65; hScar.visible = false;
  fpsRig.add(hScar); fpsDamageMarks.push(hScar);
  const hBand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.045, 0.025), BANDAID_MAT);
  hBand.position.set(0.25, -0.32, -0.45); hBand.rotation.z = -0.35; hBand.visible = false;
  fpsRig.add(hBand); fpsDamageMarks.push(hBand);

  // 🥛 空の世界で運搬中のコーヒー牛乳ビン（一人称手元表示！）
  fpsMilkMesh = new THREE.Group();
  const fmBody = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.34, 10), new THREE.MeshStandardMaterial({ color: 0xa66e46, roughness: 0.25 }));
  fmBody.position.set(0, -0.22, -0.58); fpsMilkMesh.add(fmBody);
  const fmCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), new THREE.MeshBasicMaterial({ color: 0xff597b }));
  fmCap.position.set(0, -0.02, -0.58); fpsMilkMesh.add(fmCap);
  fpsMilkMesh.visible = false;
  fpsRig.add(fpsMilkMesh);

  // 🔨 レアハンマー所持中（一人称手元表示！）
  fpsHammerMesh = new THREE.Group();
  const fhStick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x8b5a2b }));
  fhStick.position.set(-0.32, -0.28, -0.55); fhStick.rotation.z = -0.25; fpsHammerMesh.add(fhStick);
  const fhHead = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 10), new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 0.45 }));
  fhHead.rotation.x = Math.PI / 2; fhHead.position.set(-0.24, -0.05, -0.55); fpsHammerMesh.add(fhHead);
  fpsHammerMesh.visible = false;
  fpsRig.add(fpsHammerMesh);

  // 🏺 地下の世界で運搬中の「遺跡の破片」（一人称手元表示！）
  fpsShardMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshStandardMaterial({ color: 0x56cfe1, emissive: 0x00b4d8, emissiveIntensity: 0.45, roughness: 0.3 })
  );
  fpsShardMesh.position.set(0, -0.22, -0.56);
  fpsShardMesh.visible = false;
  fpsRig.add(fpsShardMesh);

  // ✨ 地下の世界で運搬中の「特殊な破片」（黄金クリスタル・一人称手元表示！）
  fpsSpecialShardMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.2, 0),
    new THREE.MeshStandardMaterial({ color: 0xffe866, emissive: 0xffaa00, emissiveIntensity: 0.85, roughness: 0.2 })
  );
  fpsSpecialShardMesh.position.set(0, -0.2, -0.56);
  fpsSpecialShardMesh.visible = false;
  fpsRig.add(fpsSpecialShardMesh);
}

function updateFpsWeaponVisibility(weaponId) {
  for (const [wid, m] of Object.entries(fpsWeaponModels)) m.visible = wid === weaponId;
}

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0xebf8ff, 0x3b4f66, 1.15);
scene.add(hemiLight);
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

// ===== 陸の世界（10世界）＆空の世界（7世界）地面テクスチャ生成 =====
function createGroundTextureForMap(overrideStageId = config.stageId) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext("2d");
  const cx = 512, cy = 512, rad = 760;
  const toC = (v) => ((v + HALF_WORLD) / WORLD_SIZE) * 1024;

  if (overrideStageId === "underground_world") {
    // 🕳️ 地下の世界：外周7世界＋中央「苔むした広々とした洞窟」！
    const stepDeg = 360 / 7;
    for (let i = 0; i < 7; i++) {
      const a0 = ((-105 + i * stepDeg) * Math.PI) / 180;
      const a1 = ((-105 + (i + 1) * stepDeg) * Math.PI) / 180;
      g.fillStyle = UNDERGROUND_BIOMES[i].color;
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, rad, a0, a1); g.closePath(); g.fill();
    }
    // 光の泉の澄んだ水面
    g.fillStyle = "#56cfe1";
    g.beginPath(); g.arc(toC(SUNSPRING_CENTER.x), toC(SUNSPRING_CENTER.z), (64 / WORLD_SIZE) * 1024, 0, Math.PI * 2); g.fill();
    // 地下温泉の水面
    g.fillStyle = "#72efdd";
    g.beginPath(); g.arc(toC(25), toC(-380), (58 / WORLD_SIZE) * 1024, 0, Math.PI * 2); g.fill();
    // 中心：苔むした広々とした洞窟
    g.fillStyle = "#3d6b4c";
    g.beginPath(); g.arc(cx, cy, (UNDERGROUND_CENTER_RADIUS / WORLD_SIZE) * 1024, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#74c69d"; g.lineWidth = 6; g.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  if (config.stageId === "sky_world") {
    // ☁️ 空の世界：外周6世界＋中央神殿のパズルピース！
    for (let i = 0; i < 6; i++) {
      const a0 = ((-120 + i * 60) * Math.PI) / 180;
      const a1 = ((-120 + (i + 1) * 60) * Math.PI) / 180;
      g.fillStyle = SKY_BIOMES[i].color;
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, rad, a0, a1); g.closePath(); g.fill();
      g.beginPath(); g.arc(cx + Math.cos(a1) * 320, cy + Math.sin(a1) * 320, 42, 0, Math.PI * 2); g.fill();
    }
    // ♨️ 温泉の湯だまり（北西 -315, -215）
    g.fillStyle = "#8ae3ff";
    g.beginPath(); g.arc(toC(-315), toC(-215), (65 / WORLD_SIZE) * 1024, 0, Math.PI * 2); g.fill();
    // 🏛️ 中央神殿の大理石ベース
    g.fillStyle = "#f5f0e6";
    g.beginPath(); g.arc(cx, cy, (SKY_CENTER_RADIUS / WORLD_SIZE) * 1024, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#ffe866"; g.lineWidth = 7; g.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 🏞️ 陸の世界：9つの外周ピースをパズルのように塗り分け！
  for (let i = 0; i < 9; i++) {
    const a0 = ((-100 + i * 40) * Math.PI) / 180;
    const a1 = ((-100 + (i + 1) * 40) * Math.PI) / 180;
    g.fillStyle = PUZZLE_BIOMES[i].color;
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, rad, a0, a1);
    g.closePath();
    g.fill();

    const midR = 320;
    g.beginPath();
    g.arc(cx + Math.cos(a1) * midR, cy + Math.sin(a1) * midR, 36, 0, Math.PI * 2);
    g.fill();
  }

  // プールリゾートの流れるプール底（東側 x=375, z=0）
  g.fillStyle = "#1792cc";
  g.beginPath(); g.arc(toC(375), toC(0), (58 / WORLD_SIZE) * 1024, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#f2e7d3";
  g.beginPath(); g.arc(toC(375), toC(0), (24 / WORLD_SIZE) * 1024, 0, Math.PI * 2); g.fill();

  // 都市の道路グリッド（南側）
  g.strokeStyle = "rgba(255,255,255,0.22)";
  g.lineWidth = 4;
  for (let ux = -140; ux <= 240; ux += 64) {
    g.beginPath(); g.moveTo(toC(ux), toC(210)); g.lineTo(toC(ux), toC(560)); g.stroke();
  }

  // 中央に大きな山脈のベース（全10世界が完全均等面積になる半径 214m！）
  g.fillStyle = "#8ba699";
  g.beginPath(); g.arc(cx, cy, (CENTER_RADIUS / WORLD_SIZE) * 1024, 0, Math.PI * 2); g.fill();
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

// 100体同時描画でも超軽量60FPSを保つための共有ジオメトリ！
const AXO_GEO = {
  leg: new THREE.SphereGeometry(0.24, 8, 6),
  torso: new THREE.SphereGeometry(0.82, 12, 10),
  belly: new THREE.SphereGeometry(0.6, 10, 8),
  arm: new THREE.SphereGeometry(0.22, 8, 6),
  head: new THREE.SphereGeometry(0.84, 12, 10),
  stem: new THREE.CapsuleGeometry(0.085, 0.42, 4, 6),
  fluff: new THREE.SphereGeometry(0.11, 6, 6),
  eye: new THREE.SphereGeometry(0.165, 8, 6),
  hl1: new THREE.SphereGeometry(0.068, 6, 6),
  cheek: new THREE.SphereGeometry(0.145, 6, 6),
  mouth: new THREE.TorusGeometry(0.09, 0.026, 5, 8, Math.PI),
  tail: new THREE.ConeGeometry(0.28, 0.95, 8),
  fin: new THREE.PlaneGeometry(0.92, 0.5),
  marker: new THREE.ConeGeometry(0.35, 0.58, 4),
  scarBar: new THREE.BoxGeometry(0.28, 0.045, 0.04),
  bandAid: new THREE.BoxGeometry(0.34, 0.12, 0.05),
  bandPad: new THREE.BoxGeometry(0.12, 0.11, 0.055),
};
const SCAR_MAT = new THREE.MeshBasicMaterial({ color: 0xb8293d });
const BANDAID_MAT = new THREE.MeshStandardMaterial({ color: 0xf7d8b5, roughness: 0.7 });
const BANDPAD_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });

// ===== もちもち大福フォルムのゆるキャラ・ウーパールーパー モデル =====
function createAxolotlMesh(skin, isSpectator = false, isPlayerModel = false) {
  const root = new THREE.Group();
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

  const leftLeg = new THREE.Mesh(AXO_GEO.leg, bodyMat);
  leftLeg.scale.set(1.0, 0.85, 1.25); leftLeg.position.set(-0.34, 0.22, 0.06); bodyGroup.add(leftLeg);
  const rightLeg = new THREE.Mesh(AXO_GEO.leg, bodyMat);
  rightLeg.scale.set(1.0, 0.85, 1.25); rightLeg.position.set(0.34, 0.22, 0.06); bodyGroup.add(rightLeg);

  const torso = new THREE.Mesh(AXO_GEO.torso, bodyMat);
  torso.scale.set(1.06, 0.92, 1.02); torso.position.y = 0.95; torso.castShadow = isPlayerModel; bodyGroup.add(torso);

  const belly = new THREE.Mesh(AXO_GEO.belly, bellyMat);
  belly.scale.set(0.96, 0.95, 0.55); belly.position.set(0, 0.92, 0.48); bodyGroup.add(belly);

  const leftArm = new THREE.Mesh(AXO_GEO.arm, bodyMat);
  leftArm.scale.set(0.9, 0.9, 1.5); leftArm.position.set(-0.68, 1.06, 0.36); bodyGroup.add(leftArm);
  const rightArm = new THREE.Mesh(AXO_GEO.arm, bodyMat);
  rightArm.scale.set(0.9, 0.9, 1.5); rightArm.position.set(0.68, 1.06, 0.36); bodyGroup.add(rightArm);

  const head = new THREE.Mesh(AXO_GEO.head, bodyMat);
  head.scale.set(1.16, 0.9, 1.02); head.position.set(0, 1.78, 0.08); head.castShadow = isPlayerModel; bodyGroup.add(head);

  const gillPivots = [];
  [-1, 1].forEach((side) => {
    const fanAngles = [0.5, 0.0, -0.48];
    fanAngles.forEach((angZ, idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.82, 1.78 + (1 - idx) * 0.16, 0.02);
      pivot.rotation.z = side * angZ; pivot.rotation.y = side * -0.15;
      const stem = new THREE.Mesh(AXO_GEO.stem, gillMat);
      stem.rotation.z = Math.PI / 2; stem.position.x = side * 0.25; pivot.add(stem);
      if (isPlayerModel || isSpectator) {
        for (let f = 0; f < 2; f++) {
          const fluff = new THREE.Mesh(AXO_GEO.fluff, gillMat);
          fluff.scale.set(0.85, 1.35, 0.7); fluff.position.set(side * (0.2 + f * 0.18), 0.06, 0); pivot.add(fluff);
        }
      }
      bodyGroup.add(pivot);
      gillPivots.push({ pivot, side, baseZ: side * angZ, phase: idx * 0.9 });
    });
  });

  [-0.34, 0.34].forEach((ex) => {
    const eye = new THREE.Mesh(AXO_GEO.eye, darkMat); eye.position.set(ex, 1.84, 0.8); bodyGroup.add(eye);
    const hl1 = new THREE.Mesh(AXO_GEO.hl1, whiteMat); hl1.position.set(ex + 0.05, 1.9, 0.92); bodyGroup.add(hl1);
    const cheek = new THREE.Mesh(AXO_GEO.cheek, gillMat);
    cheek.scale.set(1.35, 0.68, 0.5); cheek.position.set(ex * 1.48, 1.66, 0.75); bodyGroup.add(cheek);
  });

  [-0.085, 0.085].forEach((mx) => {
    const mArc = new THREE.Mesh(AXO_GEO.mouth, darkMat);
    mArc.rotation.z = Math.PI; mArc.position.set(mx, 1.68, 0.87); bodyGroup.add(mArc);
  });

  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.7, -0.6);
  const tailCore = new THREE.Mesh(AXO_GEO.tail, bodyMat);
  tailCore.rotation.x = -Math.PI / 2.2; tailCore.position.set(0, -0.05, -0.45); tailGroup.add(tailCore);
  const tailFin = new THREE.Mesh(AXO_GEO.fin, finMat);
  tailFin.rotation.y = Math.PI / 2; tailFin.position.set(0, 0.05, -0.48); tailGroup.add(tailFin);
  bodyGroup.add(tailGroup);

  // 🩹 ダメージが入るほど増える傷＆ばんそうこう（4段階！）
  const damageMarks = [];
  if (!isSpectator) {
    // 傷1（HP 80%未満）：ほっぺのバッテンすり傷
    const s1 = new THREE.Group(); s1.position.set(-0.48, 1.72, 0.82); s1.rotation.y = -0.35;
    const s1a = new THREE.Mesh(AXO_GEO.scarBar, SCAR_MAT); s1a.rotation.z = 0.7; s1.add(s1a);
    const s1b = new THREE.Mesh(AXO_GEO.scarBar, SCAR_MAT); s1b.rotation.z = -0.7; s1.add(s1b);
    s1.visible = false; bodyGroup.add(s1); damageMarks.push(s1);

    // 傷2（HP 60%未満）：おでこの可愛いばんそうこう
    const s2 = new THREE.Group(); s2.position.set(0.28, 2.08, 0.74); s2.rotation.z = -0.25;
    s2.add(new THREE.Mesh(AXO_GEO.bandAid, BANDAID_MAT));
    s2.add(new THREE.Mesh(AXO_GEO.bandPad, BANDPAD_MAT));
    s2.visible = false; bodyGroup.add(s2); damageMarks.push(s2);

    // 傷3（HP 40%未満）：お腹のひっかき傷2本
    const s3 = new THREE.Group(); s3.position.set(0.12, 0.96, 0.82); s3.rotation.z = 0.35;
    const s3a = new THREE.Mesh(AXO_GEO.scarBar, SCAR_MAT); s3a.position.y = 0.06; s3.add(s3a);
    const s3b = new THREE.Mesh(AXO_GEO.scarBar, SCAR_MAT); s3b.position.y = -0.06; s3.add(s3b);
    s3.visible = false; bodyGroup.add(s3); damageMarks.push(s3);

    // 傷4（HP 25%未満・ピンチ！）：ほっぺのクロスばんそうこう＋頭上の大傷
    const s4 = new THREE.Group(); s4.position.set(0.46, 1.7, 0.8); s4.rotation.y = 0.35;
    const s4a = new THREE.Mesh(AXO_GEO.bandAid, BANDAID_MAT); s4a.rotation.z = 0.65; s4.add(s4a);
    const s4b = new THREE.Mesh(AXO_GEO.bandAid, BANDAID_MAT); s4b.rotation.z = -0.65; s4.add(s4b);
    s4.visible = false; bodyGroup.add(s4); damageMarks.push(s4);
  }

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

  // 新ブキ4種の3人称モデル（油性ペン・ガラスの傘・マシンガン・スティックのり）
  const mkG = new THREE.Group();
  const mkB = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 8), darkMat);
  mkB.rotation.x = Math.PI / 2; mkB.position.set(0, 1.05, 0.95); mkG.add(mkB);
  gunGroup.add(mkG); gunModels.marker = mkG;

  const umG = new THREE.Group();
  const umP = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 8), darkMat);
  umP.rotation.x = Math.PI / 2; umP.position.set(0, 1.05, 0.9); umG.add(umP);
  const umC = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.45, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0xa8e8ff, transparent: true, opacity: 0.48, side: THREE.DoubleSide }));
  umC.rotation.x = Math.PI / 2; umC.position.set(0, 1.05, 1.55); umG.add(umC);
  umG.userData.canopy = umC;
  gunGroup.add(umG); gunModels.umbrella = umG;

  const mgG = new THREE.Group();
  const mgB = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.55, 8), darkMat);
  mgB.rotation.x = Math.PI / 2; mgB.position.set(0, 1.02, 1.0); mgG.add(mgB);
  gunGroup.add(mgG); gunModels.minigun = mgG;

  const glG = new THREE.Group();
  const glB = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.15, 10), whiteMat);
  glB.rotation.x = Math.PI / 2; glB.position.set(0, 1.05, 0.9); glG.add(glB);
  gunGroup.add(glG); gunModels.gluestick = glG;

  // 🔮 ガラスシェルドーム（SP発動時のみ表示）＆ 🛸 ドローン
  const glassShellMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xb8f2ff, transparent: true, opacity: 0.34, roughness: 0.05, side: THREE.DoubleSide })
  );
  glassShellMesh.position.y = 1.3;
  glassShellMesh.visible = false;
  root.add(glassShellMesh);

  const droneMesh = new THREE.Group();
  const dBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 1.1), accentMat);
  droneMesh.add(dBody);
  droneMesh.position.y = 3.2;
  droneMesh.visible = false;
  root.add(droneMesh);

  return { root, bodyGroup, tail: tailGroup, gillPivots, leftLeg, rightLeg, leftArm, rightArm, gunModels, marker, stealthMats, damageMarks, glassShellMesh, droneMesh };
}

// ===== 陸の世界＆空の世界の水深判定 =====
const POOL_CENTER = { x: 375, z: 0 };
function getWaterInfoAt(wx, wz) {
  if (customGLTFScene) return { inWater: false, bottomY: 0, surfaceY: 0, biome: "custom" };
  if (config.stageId === "underground_world") {
    // ♨️ 地下温泉（北 25, -380）＆ ✨ 光の泉（SUNSPRING_CENTER）
    if (Math.hypot(wx - 25, wz + 380) < 58) return { inWater: true, bottomY: -1.3, surfaceY: 0.28, biome: "onsen" };
    if (Math.hypot(wx - SUNSPRING_CENTER.x, wz - SUNSPRING_CENTER.z) < 62) return { inWater: true, bottomY: -1.2, surfaceY: 0.26, biome: "spring" };
    return { inWater: false, bottomY: 0, surfaceY: 0, biome: "land" };
  }
  if (config.stageId === "sky_world") {
    // ♨️ 温泉の孤島の露天風呂（北西孤島 -342, -198、半径 56）
    if (Math.hypot(wx + 342, wz + 198) < 56) return { inWater: true, bottomY: -1.4, surfaceY: 0.3, biome: "onsen" };
    return { inWater: false, bottomY: 0, surfaceY: 0, biome: "land" };
  }
  // プールリゾートの流れるプール（東側 x=375, z=0、半径 24〜58）
  const pr = Math.hypot(wx - POOL_CENTER.x, wz - POOL_CENTER.z);
  if (pr > 24.0 && pr < 58.0) return { inWater: true, bottomY: -1.5, surfaceY: 0.28, biome: "pool" };
  // 南国リゾートのラグーン（南東 x=310, z=260、半径 42）
  if (Math.hypot(wx - 310, wz - 260) < 42) return { inWater: true, bottomY: -1.6, surfaceY: 0.25, biome: "ocean" };
  // 砂漠のオアシス（西 x=-425, z=-175、半径 30）
  if (Math.hypot(wx + 425, wz + 175) < 30) return { inWater: true, bottomY: -1.2, surfaceY: 0.22, biome: "ocean" };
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
const UNDERGROUND_Y = -36;
const mountainObstacles = [];
const mountainTunnels = [];
const undergroundPortals = [];
const teamBases = [];
let customGLTFScene = null;
const gltfLoader = new GLTFLoader();

function clearStageObjects() {
  while (stageGroup.children.length > 0) stageGroup.remove(stageGroup.children[0]);
  animatedWaters.length = 0;
  spectators.length = 0;
  movableFloats.length = 0;
  supplyBins.length = 0;
  jumpTowers.length = 0;
  mountainObstacles.length = 0;
  mountainTunnels.length = 0;
  undergroundPortals.length = 0;
  teamBases.length = 0;
  stageColliders = [floorMesh];
  stageBoxes = [];
  jumpPads = [];
}

// 🏰 各陣営のホーム拠点（HP・シールド自動回復＋チーム旗＋防護屋根付き！）
function addTeamBase(teamIdx, x, z, baseY = 0) {
  const skin = AXOLOTL_SKINS[teamIdx % AXOLOTL_SKINS.length];
  const g = new THREE.Group();
  g.position.set(x, baseY, z);

  // 拠点の八角形ベース台座
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(13.5, 15.0, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: 0x263248, roughness: 0.65 })
  );
  pad.position.y = 0.45;
  g.add(pad);
  stageColliders.push(pad);

  // チームカラーの発光回復リング
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(11.2, 0.45, 8, 28),
    new THREE.MeshBasicMaterial({ color: skin.accentHex })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.96;
  g.add(ring);

  // 拠点の四隅の柱＆半透明エネルギー屋根
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3b4861, roughness: 0.5 });
  const roofH = config.stageId === "underground_world" ? 7.2 : 8.5;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, roofH, 8), pillarMat);
    pil.position.set(Math.cos(a) * 10.5, roofH / 2, Math.sin(a) * 10.5);
    g.add(pil);
  }
  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(11.5, 12.2, 0.6, 8),
    new THREE.MeshStandardMaterial({ color: skin.accentHex, transparent: true, opacity: 0.34, roughness: 0.25 })
  );
  roof.position.y = roofH + 0.3;
  g.add(roof);

  // 遠くからも見えるチーム旗ポール＆フラッグ
  const poleH = config.stageId === "underground_world" ? 16 : 22;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, poleH, 8), new THREE.MeshStandardMaterial({ color: 0xe6edf8, metalness: 0.5 }));
  pole.position.set(0, poleH / 2, -10.5);
  g.add(pole);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 0.25), new THREE.MeshBasicMaterial({ color: skin.accentHex }));
  flag.position.set(3.5, poleH - 2.2, -10.5);
  g.add(flag);

  stageGroup.add(g);
  teamBases.push({ team: teamIdx, x, y: baseY, z, radius: 13.5, color: skin.accent });
}

function buildTeamBases() {
  for (let t = 0; t < TEAM_COUNT; t++) {
    if (config.stageId === "sky_world") {
      const isl = SKY_ISLANDS[t + 1];
      addTeamBase(t, isl.x * 0.72, isl.z * 0.72, 0);
    } else {
      const h = TEAM_HOMES[t];
      addTeamBase(t, h.x * 0.72, h.z * 0.72, 0);
    }
  }
}

function addSolidMountain(x, z, radius, height, bodyColor = 0x6b7f78, capColor = 0xf4fbff) {
  const peak = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 8), new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.88 }));
  peak.position.set(x, height / 2, z);
  stageGroup.add(peak);
  if (capColor !== null) {
    const cap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.44, height * 0.42, 8), new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.5 }));
    cap.position.set(x, height * 0.8, z);
    stageGroup.add(cap);
  }
  mountainObstacles.push({ x, z, radius, height });
}

function addMountainWithTunnel(x, z, radius, height, yaw = 0, halfWidth = 8.5, bodyColor = 0x6b7f78, capColor = 0xf4fbff) {
  // 山のコーンからトンネルの穴部分（アーチ断面）を実際にくり抜いて貫通穴を作る！
  const raw = new THREE.ConeGeometry(radius, height, 40, 16, true);
  raw.translate(0, height / 2, 0);
  const nonIdx = raw.toNonIndexed();
  const posAttr = nonIdx.getAttribute("position");
  const kept = [];
  const wallH = 1.8;
  const holeR = halfWidth * 1.04;
  for (let i = 0; i < posAttr.count; i += 3) {
    const x0 = posAttr.getX(i), y0 = posAttr.getY(i), z0 = posAttr.getZ(i);
    const x1 = posAttr.getX(i + 1), y1 = posAttr.getY(i + 1), z1 = posAttr.getZ(i + 1);
    const x2 = posAttr.getX(i + 2), y2 = posAttr.getY(i + 2), z2 = posAttr.getZ(i + 2);
    const cx = (x0 + x1 + x2) / 3, cy = (y0 + y1 + y2) / 3;
    if (Math.abs(cx) < holeR) {
      const archTop = wallH + Math.sqrt(Math.max(0, holeR * holeR - cx * cx));
      if (cy < archTop) continue; // トンネル開口部の三角形を除外して本物の穴を開ける！
    }
    kept.push(x0, y0, z0, x1, y1, z1, x2, y2, z2);
  }
  const carvedGeo = new THREE.BufferGeometry();
  carvedGeo.setAttribute("position", new THREE.Float32BufferAttribute(kept, 3));
  carvedGeo.computeVertexNormals();
  const peak = new THREE.Mesh(carvedGeo, new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.88, side: THREE.DoubleSide }));
  peak.position.set(x, 0, z);
  peak.rotation.y = yaw;
  stageGroup.add(peak);

  if (capColor !== null) {
    const cap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.44, height * 0.42, 12), new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.5 }));
    cap.position.set(x, height * 0.8, z);
    stageGroup.add(cap);
  }
  mountainObstacles.push({ x, z, radius, height });

  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  const halfLen = radius * 0.94;
  addMountainTunnel(x - dx * halfLen, z - dz * halfLen, x + dx * halfLen, z + dz * halfLen, halfWidth, wallH + halfWidth);
}

function addMountainTunnel(x1, z1, x2, z2, halfWidth = 8.5, height = 10.5) {
  const dx = x2 - x1, dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  const yaw = Math.atan2(dx, dz);
  mountainTunnels.push({ x1, z1, x2, z2, dx, dz, lenSq: dx * dx + dz * dz, halfWidth, height });

  // 本物の貫通トンネル内壁（アーチ天井＋左右石壁＋舗装道路）＆石造り入口アーチ＋ランタン照明！
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85 });
  const innerWallMat = new THREE.MeshStandardMaterial({ color: 0x2f3847, roughness: 0.9, side: THREE.DoubleSide });
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x525b68, roughness: 0.92 });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffe866 });
  const wallH = 1.8;

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = yaw;

  // トンネル内部の半円アーチ石天井（Z軸方向に貫通する空洞！）
  const vault = new THREE.Mesh(
    new THREE.CylinderGeometry(halfWidth, halfWidth, len, 14, 1, true, Math.PI / 2, Math.PI),
    innerWallMat
  );
  vault.rotation.x = Math.PI / 2;
  vault.position.set(0, wallH, 0);
  g.add(vault);

  // 左右の低い石壁
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(1.2, wallH + 0.3, len), innerWallMat);
    sw.position.set(side * (halfWidth + 0.45), (wallH + 0.3) / 2, 0);
    g.add(sw);
  }

  // トンネル内の石畳ロード
  const road = new THREE.Mesh(new THREE.PlaneGeometry(halfWidth * 2, len), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.08, 0);
  g.add(road);

  const segCount = Math.max(2, Math.round(len / 22));
  for (let i = 0; i <= segCount; i++) {
    const lz = -len / 2 + (i / segCount) * len;
    const isPortal = i === 0 || i === segCount;
    const archR = halfWidth + (isPortal ? 0.95 : 0.25);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(archR, isPortal ? 1.75 : 0.75, 7, 14, Math.PI), stoneMat);
    arch.position.set(0, wallH, lz);
    g.add(arch);
    if (isPortal) {
      for (const side of [-1, 1]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(2.6, wallH + 0.5, 2.8), stoneMat);
        pil.position.set(side * archR, (wallH + 0.5) / 2, lz);
        g.add(pil);
      }
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.65, 6, 6), lightMat);
    lamp.position.set(0, wallH + halfWidth - 0.85, lz);
    g.add(lamp);
  }
  stageGroup.add(g);
}

function getContainingTunnel(x, z, y = 0, margin = 0) {
  const wallH = 1.8;
  for (const t of mountainTunnels) {
    const proj = ((x - t.x1) * t.dx + (z - t.z1) * t.dz) / Math.max(1, t.lenSq);
    if (proj < -0.05 || proj > 1.05) continue;
    const clampedProj = Math.max(0, Math.min(1, proj));
    const px = t.x1 + clampedProj * t.dx;
    const pz = t.z1 + clampedProj * t.dz;
    const latDist = Math.hypot(x - px, z - pz);
    const maxLat = Math.max(1.0, t.halfWidth - margin);
    if (latDist < maxLat) {
      const archTop = wallH + Math.sqrt(Math.max(0, maxLat * maxLat - latDist * latDist));
      if (y <= archTop) return { t, px, pz, latDist, maxLat, archTop };
    }
  }
  return null;
}

function isInsideTunnel(x, z, y = 0) {
  return Boolean(getContainingTunnel(x, z, y, 0.35));
}

function addStageBox(x, y, z, w, h, d, color, isWalkableTop = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  stageGroup.add(mesh);
  stageColliders.push(mesh);
  if (!isWalkableTop || h > 1.4) stageBoxes.push({ box: new THREE.Box3().setFromObject(mesh), topY: y + h / 2, walkable: isWalkableTop });
  return mesh;
}

function addSteppedPlatform(x, z, w, h, d, color, trimColor = 0xffffff, baseY = 0) {
  addStageBox(x, baseY + h / 2, z, w, h, d, color, true);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.22, d + 0.3), new THREE.MeshStandardMaterial({ color: trimColor }));
  trim.position.set(x, baseY + h - 0.08, z);
  stageGroup.add(trim);
  for (let i = 1; i <= 3; i++) {
    const sh = h * (1 - i / 4);
    const off = w / 2 + i * 1.4 - 0.7;
    addStageBox(x - off, baseY + sh / 2, z, 1.5, sh, d * 0.72, trimColor, true);
    addStageBox(x + off, baseY + sh / 2, z, 1.5, sh, d * 0.72, trimColor, true);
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
function addSupplyBin(x, z, baseY = 0) {
  const g = new THREE.Group();
  g.position.set(x, baseY, z);
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 1.4), new THREE.MeshStandardMaterial({ color: 0x263248, roughness: 0.4 }));
  base.position.y = 0.55;
  g.add(base);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.45, 1.5), new THREE.MeshStandardMaterial({ color: 0x00ccff, emissive: 0x004466, roughness: 0.3 }));
  lid.position.y = 1.28;
  g.add(lid);
  stageGroup.add(g);
  supplyBins.push({ x, y: baseY, z, lid, cooldown: 0 });
}

// 🛫 APEX風 ジャンプタワー（乗ると上空へ急上昇してオープンワールドを滑空！）
function addJumpTower(x, z, baseY = 0) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 22, 10), new THREE.MeshStandardMaterial({ color: 0x3b4861 }));
  pole.position.set(x, baseY + 11, z);
  stageGroup.add(pole);
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 12), new THREE.MeshStandardMaterial({ color: 0xff3d5a, emissive: 0x440812 }));
  balloon.position.set(x, baseY + 23.5, z);
  stageGroup.add(balloon);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.35, 16), new THREE.MeshStandardMaterial({ color: 0xffe866, emissive: 0x554400 }));
  pad.position.set(x, baseY + 0.18, z);
  stageGroup.add(pad);
  jumpTowers.push({ x, y: baseY, z });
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
function addFoodStall(x, z, roofColor, baseY = 0) {
  const g = new THREE.Group();
  g.position.set(x, baseY, z);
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
function addMossyBoulder(x, z, r = 4.0, baseY = 0) {
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: 0x6c7a72, roughness: 0.9 }));
  rock.scale.set(1.3, 0.75, 1.1); rock.position.set(x, baseY + r * 0.45, z); stageGroup.add(rock);
  const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.85, 1), new THREE.MeshStandardMaterial({ color: 0x4ea854, roughness: 0.85 }));
  moss.scale.set(1.25, 0.4, 1.05); moss.position.set(x, baseY + r * 0.82, z); stageGroup.add(moss);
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

function addUndergroundPortal(x, z) {
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x3b4861, roughness: 0.7 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x56cfe1, transparent: true, opacity: 0.78 });
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x72efdd, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });

  // 地上側の地下入口（陸の世界 → 地下の世界）
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.85, 8, 20), ringMat);
  topRing.rotation.x = Math.PI / 2; topRing.position.set(x, 0.65, z); stageGroup.add(topRing);
  const topPad = new THREE.Mesh(new THREE.CircleGeometry(4.1, 20), glowMat);
  topPad.rotation.x = -Math.PI / 2; topPad.position.set(x, 0.24, z); stageGroup.add(topPad);
  const topBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.1, 14, 14, 1, true), beamMat);
  topBeam.position.set(x, 7.0, z); stageGroup.add(topBeam);

  // 地下側の地上行きリフト（地下の世界 → 陸の世界）
  const botRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.85, 8, 20), ringMat);
  botRing.rotation.x = Math.PI / 2; botRing.position.set(x, UNDERGROUND_Y + 0.65, z); stageGroup.add(botRing);
  const botPad = new THREE.Mesh(new THREE.CircleGeometry(4.1, 20), new THREE.MeshBasicMaterial({ color: 0xffe866, transparent: true, opacity: 0.8 }));
  botPad.rotation.x = -Math.PI / 2; botPad.position.set(x, UNDERGROUND_Y + 0.24, z); stageGroup.add(botPad);
  const botBeam = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 2.4, 24, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe866, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
  botBeam.position.set(x, UNDERGROUND_Y + 12, z); stageGroup.add(botBeam);

  undergroundPortals.push({ x, z, surfaceY: 0, undergroundY: UNDERGROUND_Y });
}

function buildUndergroundLayer(baseY = 0, includeFloor = false) {
  if (includeFloor) {
    const ugFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_SIZE + 40, WORLD_SIZE + 40),
      new THREE.MeshStandardMaterial({ map: createGroundTextureForMap("underground_world"), roughness: 0.92 })
    );
    ugFloor.rotation.x = -Math.PI / 2;
    ugFloor.position.y = baseY;
    ugFloor.receiveShadow = true;
    stageGroup.add(ugFloor);
    stageColliders.push(ugFloor);
  }

  // 低い地底の天井（高さ 26.5m！）＆天井から垂れ下がる鍾乳石＋見やすい発光クリスタル照明！
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x455269, roughness: 0.9, side: THREE.DoubleSide });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE + 80, WORLD_SIZE + 80), ceilMat);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = baseY + 26.5; stageGroup.add(ceil);
  const stalMat = new THREE.MeshStandardMaterial({ color: 0x56647d, roughness: 0.85 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x9ef7ff });
  for (let i = 0; i < 48; i++) {
    const a = i * 2.39996, r = 35 + Math.sqrt((i + 1) / 48) * 510;
    const sx = Math.cos(a) * r, sz = Math.sin(a) * r;
    const st = new THREE.Mesh(new THREE.ConeGeometry(2.8 + (i % 3), 7.5 + (i % 4) * 1.5, 6), stalMat);
    st.rotation.x = Math.PI; st.position.set(sx, baseY + 23.0, sz); stageGroup.add(st);
    if (i % 2 === 0) {
      const lm = new THREE.Mesh(new THREE.SphereGeometry(2.4, 8, 6), lampMat);
      lm.position.set(sx, baseY + 24.5, sz); stageGroup.add(lm);
    }
  }

  // ① 🌿 中心：苔むした広々とした洞窟の世界（r < 212・低い天井を支える苔岩柱＆光るクリスタル！）
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const px = Math.cos(a) * 145, pz = Math.sin(a) * 145;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 9, 27, 8), new THREE.MeshStandardMaterial({ color: 0x45594c, roughness: 0.9 }));
    pil.position.set(px, baseY + 13.5, pz); stageGroup.add(pil);
    addMossyBoulder(px + 12, pz - 10, 6.0, baseY);
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2, r = 45 + (i % 3) * 48;
    const cry = new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 0), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x74c69d : 0x56cfe1 }));
    cry.position.set(Math.cos(a) * r, baseY + 3.2, Math.sin(a) * r); stageGroup.add(cry);
  }
  addSteppedPlatform(0, 0, 32, 3.2, 32, 0x4a7856, 0x74c69d, baseY);

  const sectorPos = (idx, r) => {
    const deg = -105 + idx * (360 / 7) + (180 / 7);
    const rad = (deg * Math.PI) / 180;
    return { x: Math.cos(rad) * r, z: Math.sin(rad) * r, rad };
  };

  // ② ♨️ 温泉の世界（セクター0：地下露天風呂＆屋台！）
  const uOnsenTex = createWaterTexture("rgba(100, 220, 235, 0.72)", "rgba(255,255,255,0.8)", "rgba(255,255,255,0.6)");
  uOnsenTex.repeat.set(8, 8);
  const uOnsen = new THREE.Mesh(new THREE.CircleGeometry(58, 28), new THREE.MeshStandardMaterial({ map: uOnsenTex, transparent: true, opacity: 0.78, depthWrite: false }));
  uOnsen.rotation.x = -Math.PI / 2; uOnsen.position.set(25, baseY + 0.28, -380); stageGroup.add(uOnsen);
  animatedWaters.push({ type: "scroll", tex: uOnsenTex, vx: 0.03, vy: 0.03 });
  addFoodStall(-50, -380, 0xff597b, baseY); addFoodStall(100, -380, 0xffb703, baseY);

  // ③ 🏛️ 首都圏外郭放水路（セクター1：低い天井を支える地下神殿風の巨大コンクリート柱群！）
  const chPos = sectorPos(1, 380);
  const concMat = new THREE.MeshStandardMaterial({ color: 0x7c8794, roughness: 0.85 });
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const px = chPos.x + c * 42, pz = chPos.z + r * 42;
      const p = new THREE.Mesh(new THREE.BoxGeometry(8, 27, 12), concMat);
      p.position.set(px, baseY + 13.5, pz); stageGroup.add(p);
      stageBoxes.push({ box: new THREE.Box3().setFromObject(p), topY: baseY + 27, walkable: false });
    }
  }

  // ④ 🕳️ 穴の迷路の世界（セクター2：本格3D石壁迷路＋中央の階段付き縦穴広場！）
  const pmPos = sectorPos(2, 380);
  const mazeGrid = [
    "###.###",
    "#...#.#",
    "#.#.#.#",
    "..#...#",
    "#.#.###",
    "#.....#",
    "###.###",
  ];
  const cell = 18;
  const torchMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  for (let r = 0; r < mazeGrid.length; r++) {
    for (let c = 0; c < mazeGrid[r].length; c++) {
      const wx = pmPos.x + (c - 3) * cell;
      const wz = pmPos.z + (r - 3) * cell;
      if (mazeGrid[r][c] === "#") {
        addStageBox(wx, baseY + 5.5, wz, cell - 1.2, 11, cell - 1.2, (r + c) % 2 === 0 ? 0x6b5b4e : 0x5c4d42, false);
        if ((r + c) % 3 === 0) {
          const lt = new THREE.Mesh(new THREE.SphereGeometry(1.1, 6, 6), torchMat);
          lt.position.set(wx, baseY + 11.4, wz); stageGroup.add(lt);
        }
      }
    }
  }
  // 迷路中央に登れる階段付き宝台座＆サプライビン！
  addSteppedPlatform(pmPos.x, pmPos.z, 12, 3.0, 12, 0x8a7968, 0xffd166, baseY);
  addSupplyBin(pmPos.x, pmPos.z, baseY + 3.0);

  // ⑤ 🗿 古代遺跡の世界（セクター3：崩れた神殿柱＆黄金ルーン段差！）
  const ruPos = sectorPos(3, 380);
  addSteppedPlatform(ruPos.x, ruPos.z, 42, 4.5, 42, 0x8a8171, 0xffe866, baseY);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 18 + (i % 3) * 8, 8), new THREE.MeshStandardMaterial({ color: 0x9c927d }));
    col.position.set(ruPos.x + Math.cos(a) * 58, baseY + 10, ruPos.z + Math.sin(a) * 58); stageGroup.add(col);
  }

  // ⑥ 🔧 排水管の迷路の世界（セクター4：本格・巨大排水管ジャンクション迷路！）
  const dpPos = sectorPos(4, 380);
  const pipeMaze = [
    "##.##",
    "#...#",
    "..#..",
    "#.#.#",
    "##.##",
  ];
  const pCell = 22;
  const pipeRoofMat = new THREE.MeshStandardMaterial({ color: 0x3a7d68, metalness: 0.25, roughness: 0.55, side: THREE.DoubleSide });
  const guideLightMat = new THREE.MeshBasicMaterial({ color: 0x72efdd });
  for (let r = 0; r < pipeMaze.length; r++) {
    for (let c = 0; c < pipeMaze[r].length; c++) {
      const px = dpPos.x + (c - 2) * pCell;
      const pz = dpPos.z + (r - 2) * pCell;
      if (pipeMaze[r][c] === "#") {
        addStageBox(px, baseY + 5.0, pz, pCell - 2.0, 10, pCell - 2.0, 0x2f6656, false);
      } else {
        const arch = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, pCell, 10, 1, true, 0, Math.PI), pipeRoofMat);
        arch.rotation.z = Math.PI / 2;
        if (r === 2) arch.rotation.y = Math.PI / 2;
        arch.position.set(px, baseY + 6.5, pz); stageGroup.add(arch);
        const gl = new THREE.Mesh(new THREE.SphereGeometry(0.95, 6, 6), guideLightMat);
        gl.position.set(px, baseY + 13.5, pz); stageGroup.add(gl);
      }
    }
  }

  // ⑦ 🪨 洞窟の世界（セクター5：紫のアメジスト結晶が輝く大洞窟！）
  const cvPos = sectorPos(5, 380);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, r = 40 + (i % 3) * 42;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(4.5, 18 + (i % 3) * 8, 6), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x9d4edd : 0x4b4e6d, emissive: i % 2 === 0 ? 0x5a189a : 0x000000, emissiveIntensity: 0.45 }));
    sp.position.set(cvPos.x + Math.cos(a) * r, baseY + 9, cvPos.z + Math.sin(a) * r); stageGroup.add(sp);
  }

  // ⑧ ✨ 光が差す苔むした古代遺跡と泉の世界（セクター6：光の柱＋澄んだ泉＋50個の特殊台座！）
  const spTex = createWaterTexture("rgba(86, 207, 225, 0.72)", "rgba(255, 250, 200, 0.85)", "rgba(255, 255, 255, 0.7)");
  spTex.repeat.set(8, 8);
  const spPool = new THREE.Mesh(new THREE.CircleGeometry(62, 32), new THREE.MeshStandardMaterial({ map: spTex, transparent: true, opacity: 0.76, depthWrite: false }));
  spPool.rotation.x = -Math.PI / 2; spPool.position.set(SUNSPRING_CENTER.x, baseY + 0.26, SUNSPRING_CENTER.z); stageGroup.add(spPool);
  animatedWaters.push({ type: "scroll", tex: spTex, vx: 0.03, vy: 0.02 });
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
  [[0, 0, 26], [-45, -35, 16], [48, 30, 18]].forEach(([ox, oz, r]) => {
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.65, r * 1.15, 28, 16, 1, true), beamMat);
    bm.position.set(SUNSPRING_CENTER.x + ox, baseY + 14, SUNSPRING_CENTER.z + oz); stageGroup.add(bm);
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addMossyBoulder(SUNSPRING_CENTER.x + Math.cos(a) * 82, SUNSPRING_CENTER.z + Math.sin(a) * 82, 7.0, baseY);
  }

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, r = i % 2 === 0 ? 190 : 410;
    addSupplyBin(Math.cos(a) * r, Math.sin(a) * r, baseY);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, r = i % 2 === 0 ? 150 : 460;
    addJumpTower(Math.cos(a) * r, Math.sin(a) * r, baseY);
  }
}

function buildOpenWorld() {
  clearStageObjects();
  const meta = MAP_META[config.stageId] || MAP_META.land_world;
  scene.background = new THREE.Color(meta.sky);
  scene.fog = new THREE.Fog(meta.fog, config.stageId === "underground_world" ? 460 : 340, config.stageId === "underground_world" ? 1550 : 1280);
  hemiLight.intensity = config.stageId === "underground_world" ? 1.75 : 1.15;
  floorMesh.material.map = createGroundTextureForMap();
  floorMesh.material.needsUpdate = true;

  // 水平線まで広がる海（空の世界はふわふわ雲海！地下の世界は閉じた地底空間なので海・太陽・雲は置かない）
  if (config.stageId === "sky_world") {
    const cloudSea = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), new THREE.MeshStandardMaterial({ color: 0xf4faff, roughness: 0.9 }));
    cloudSea.rotation.x = -Math.PI / 2; cloudSea.position.y = -4.5; stageGroup.add(cloudSea);
  } else if (config.stageId !== "underground_world") {
    const oceanTex = createWaterTexture("#008ec2", "rgba(180,245,255,0.4)", "rgba(255,255,255,0.3)");
    oceanTex.repeat.set(56, 56);
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.15 }));
    ocean.rotation.x = -Math.PI / 2; ocean.position.y = -1.5; stageGroup.add(ocean);
    animatedWaters.push({ type: "scroll", tex: oceanTex, vx: 0.05, vy: 0.04 });
  }

  if (config.stageId !== "underground_world") {
    const sun = new THREE.Mesh(new THREE.SphereGeometry(26, 14, 14), new THREE.MeshBasicMaterial({ color: 0xfff5b8 }));
    sun.position.set(420, 290, -480); stageGroup.add(sun);

    const rainbowCols = [0xff8fab, 0xffc875, 0xfff085, 0x8ef5a8, 0x8ae3ff, 0xc79bff];
    rainbowCols.forEach((col, i) => {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(460 - i * 8, 4.0, 6, 44, Math.PI), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.48 }));
      arc.position.set(0, 0, -540); stageGroup.add(arc);
    });
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 });
    for (let i = 0; i < 20; i++) {
      const cg = new THREE.Group();
      const ang = (i / 20) * Math.PI * 2;
      cg.position.set(Math.cos(ang) * 460, 105 + (i % 4) * 22, Math.sin(ang) * 460);
      for (let j = 0; j < 3; j++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(16 + j * 4, 8, 6), cloudMat);
        m.position.set((j - 1) * 16, (j % 2) * 5, 0); cg.add(m);
      }
      stageGroup.add(cg);
    }
  }

  if (customGLTFScene) {
    hudStageName.textContent = config.customStageName || "BLENDER OPEN WORLD";
    const clone = customGLTFScene.clone(true);
    clone.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; stageColliders.push(c); } });
    stageGroup.add(clone);
    return;
  }

  hudStageName.textContent = meta.name;

  if (config.stageId === "underground_world") {
    // ===== 🕳️ 地下の世界（地底の世界らしい低い天井 y≈26.5m＋鍾乳石！中心は苔むした広大な洞窟＋外周7世界！） =====
    floorMesh.visible = true;
    buildUndergroundLayer(0, false);
    buildTeamBases();
    return;
  }

  if (config.stageId === "sky_world") {
    // ===== ☁️ 空の世界：神殿を中心に7つの世界がそれぞれ浮かぶ「孤島」！ =====
    floorMesh.visible = false; // 孤島のあいだは本物の空＆雲海が見える！

    // 7つの浮かぶ孤島（平らな地面＋下に伸びる浮遊岩盤！）を生成
    const rockUnderMat = new THREE.MeshStandardMaterial({ color: 0x8d8278, roughness: 0.9 });
    for (const isl of SKY_ISLANDS) {
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(isl.r, isl.r * 0.9, 6, 28),
        new THREE.MeshStandardMaterial({ color: isl.hex, roughness: 0.8 })
      );
      top.position.set(isl.x, -3, isl.z);
      top.receiveShadow = true;
      stageGroup.add(top);

      const under = new THREE.Mesh(new THREE.ConeGeometry(isl.r * 0.86, 46, 12), rockUnderMat);
      under.rotation.x = Math.PI;
      under.position.set(isl.x, -29, isl.z);
      stageGroup.add(under);
    }

    // 中央の神殿の孤島から6つの孤島へ架かる虹色の空中ブリッジ！
    const bridgeCols = [0x74c69d, 0xffe866, 0xff8fab, 0x72efdd, 0xe9c46a, 0x8ae3ff];
    for (let i = 1; i < SKY_ISLANDS.length; i++) {
      const isl = SKY_ISLANDS[i];
      const len = Math.hypot(isl.x, isl.z) - SKY_ISLANDS[0].r - isl.r + 24;
      const midFrac = (SKY_ISLANDS[0].r + len / 2 - 12) / Math.hypot(isl.x, isl.z);
      const bx = isl.x * midFrac, bz = isl.z * midFrac;
      const br = new THREE.Mesh(
        new THREE.BoxGeometry(15, 1.4, len),
        new THREE.MeshStandardMaterial({ color: bridgeCols[i - 1], roughness: 0.45, emissive: bridgeCols[i - 1], emissiveIntensity: 0.15 })
      );
      br.position.set(bx, -0.7, bz);
      br.rotation.y = Math.atan2(isl.x, isl.z);
      stageGroup.add(br);
    }

    // ① 🏛️ 神殿の孤島（中心 0, 0）
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.45 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.45, roughness: 0.3 });
    addSteppedPlatform(0, 0, 56, 3.6, 56, 0xf5efe6, 0xffd166);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.3, 24, 10), marbleMat);
      col.position.set(Math.cos(a) * 46, 12, Math.sin(a) * 46); stageGroup.add(col);
    }
    const templeRing = new THREE.Mesh(new THREE.TorusGeometry(46, 2.2, 8, 36), goldMat);
    templeRing.rotation.x = Math.PI / 2; templeRing.position.y = 24.5; stageGroup.add(templeRing);

    // ② 🌳 木影の孤島（北 0, -395）
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, r = 38 + (i % 3) * 32;
      addRainforestTree(Math.cos(a) * r, -395 + Math.sin(a) * r, 1.35 + (i % 2) * 0.2);
    }
    addSteppedPlatform(0, -395, 32, 4.5, 28, 0x6f4518, 0x74c69d);

    // ③ ⛈️ 雷雨の孤島（北東 342, -198）
    const stormCloudMat = new THREE.MeshBasicMaterial({ color: 0x3b4454, transparent: true, opacity: 0.85 });
    const boltMat = new THREE.MeshBasicMaterial({ color: 0xffe866 });
    [[342, -198], [285, -245], [400, -155], [385, -245]].forEach(([lx, lz]) => {
      const cl = new THREE.Mesh(new THREE.SphereGeometry(26, 10, 8), stormCloudMat);
      cl.scale.set(1.6, 0.55, 1.4); cl.position.set(lx, 46, lz); stageGroup.add(cl);
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 2.2, 44, 6), boltMat);
      bolt.position.set(lx, 22, lz); stageGroup.add(bolt);
    });
    addSteppedPlatform(342, -198, 34, 4.0, 30, 0x4a5568, 0xffe866);

    // ④ 🎡 遊び場の孤島（南東 342, +198）
    const pgCols = [0xff6b9d, 0xffe066, 0x4cc9f0, 0x4ff27c, 0xc79bff];
    [[300, 165], [385, 225], [395, 155], [295, 240]].forEach(([px, pz], i) => {
      addSteppedPlatform(px, pz, 24, 5.5 + (i % 2) * 3, 22, pgCols[i % pgCols.length], 0xffffff);
    });
    const pSlidePts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, a = t * Math.PI * 3;
      pSlidePts.push(new THREE.Vector3(342 + Math.cos(a) * 14, 32 - t * 30, 198 + Math.sin(a) * 14));
    }
    stageGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pSlidePts), 36, 2.0, 8, false), new THREE.MeshStandardMaterial({ color: 0xff6b9d })));

    // ⑤ ⛰️ 高台の孤島（南 0, +395）
    addSteppedPlatform(0, 395, 58, 6.5, 48, 0x7ca982, 0xffe866);
    addSteppedPlatform(0, 395, 34, 11.5, 30, 0x6b9080, 0x72efdd);
    addSteppedPlatform(-68, 385, 28, 8.0, 26, 0x84a98c, 0xffffff);
    addSteppedPlatform(68, 385, 28, 8.0, 26, 0x84a98c, 0xffffff);

    // ⑥ 🏺 縄文の孤島（南西 -342, +198）
    const thatchMat = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.9 });
    [[-342, 145], [-290, 225], [-395, 230], [-342, 265]].forEach(([jx, jz]) => {
      const hut = new THREE.Mesh(new THREE.ConeGeometry(14, 14, 8), thatchMat);
      hut.position.set(jx, 7, jz); stageGroup.add(hut);
      mountainObstacles.push({ x: jx, z: jz, radius: 13, height: 14 });
    });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(11, 7, 22, 10), new THREE.MeshStandardMaterial({ color: 0xb07d56, roughness: 0.85 }));
    pot.position.set(-342, 11, 198); stageGroup.add(pot);

    // ⑦ ♨️ 温泉の孤島（北西 -342, -198）
    const onsenTex = createWaterTexture("rgba(130, 225, 250, 0.72)", "rgba(255, 255, 255, 0.85)", "rgba(255, 255, 255, 0.7)");
    onsenTex.repeat.set(8, 8);
    const onsenPool = new THREE.Mesh(new THREE.CircleGeometry(56, 32), new THREE.MeshStandardMaterial({ map: onsenTex, transparent: true, opacity: 0.76, depthWrite: false }));
    onsenPool.rotation.x = -Math.PI / 2; onsenPool.position.set(-342, 0.3, -198); stageGroup.add(onsenPool);
    animatedWaters.push({ type: "scroll", tex: onsenTex, vx: 0.03, vy: 0.03 });
    [[-415, -198], [-270, -198], [-342, -270]].forEach(([ox, oz], i) => {
      addFoodStall(ox, oz, [0xff597b, 0xffb703, 0x72efdd][i]);
      addMossyBoulder(ox + 15, oz + 14, 5.5);
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const steam = new THREE.Mesh(new THREE.SphereGeometry(5.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }));
      steam.position.set(-342 + Math.cos(a) * 28, 6 + (i % 3) * 3, -198 + Math.sin(a) * 28); stageGroup.add(steam);
    }

    // 各孤島にサプライビン＆ジャンプタワーを配置（島から島へ大滑空もOK！）
    for (const isl of SKY_ISLANDS) {
      addSupplyBin(isl.x + 35, isl.z + 25);
      addSupplyBin(isl.x - 35, isl.z - 25);
      addJumpTower(isl.x + 65, isl.z);
      addJumpTower(isl.x - 65, isl.z);
    }
    buildTeamBases();
    return;
  }
  floorMesh.visible = true;

  // ===== ① 🏔️ 中央に大きな山脈の世界（全10世界均等サイズ r=214・山を抜けるときだけトンネル出現！） =====
  // 線路（18号線）や道が山を抜ける場所に「山＋貫通トンネル」を設置！
  addMountainWithTunnel(-92, 0, 42, 62, Math.PI / 2, 9.0);
  addMountainWithTunnel(92, 0, 42, 62, Math.PI / 2, 9.0);
  addMountainWithTunnel(0, -105, 40, 58, 0, 9.0);
  addMountainWithTunnel(0, 105, 40, 58, 0, 9.0);

  // その周囲にそびえる当たり判定付き冠雪アルプス連峰！
  [[-125, -110, 40, 64], [125, -110, 42, 68], [-125, 110, 40, 62], [125, 110, 42, 66]].forEach(([mx, mz, r, h]) => {
    addSolidMountain(mx, mz, r, h, 0x6b7f78, 0xf4fbff);
  });
  // 観客席テラス（線路や山から離れた安全な専用高台 62, -62 に設置！）
  addSteppedPlatform(62, -62, 22, 4.2, 22, 0x8ea39a, 0xffe866);

  // ===== ② 🍁 紅葉の世界（北：千本鳥居風ゲート＆もみじ大森林＆五重の塔風パゴダ！） =====
  const mapleCols = [0xe63946, 0xf77f00, 0xfcbf49, 0xd62828];
  for (let i = 0; i < 28; i++) {
    const mx = -175 + (i % 7) * 58 + (i % 2) * 16, mz = -225 - Math.floor(i / 7) * 85;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.4, 12, 6), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
    tr.position.set(mx, 6, mz); stageGroup.add(tr);
    const lf = new THREE.Mesh(new THREE.DodecahedronGeometry(8.2, 0), new THREE.MeshStandardMaterial({ color: mapleCols[i % 4], roughness: 0.7 }));
    lf.position.set(mx, 14.5, mz); stageGroup.add(lf);
  }
  const tMat = new THREE.MeshStandardMaterial({ color: 0xd62828 });
  [[-45, -260], [-45, -330], [-45, -400], [-45, -470], [45, -360]].forEach(([tx, tz]) => {
    [-7, 7].forEach((ox) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 15, 7), tMat); p.position.set(tx + ox, 7.5, tz); stageGroup.add(p); });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(19, 1.8, 1.8), tMat); bar.position.set(tx, 14.8, tz); stageGroup.add(bar);
  });
  addSteppedPlatform(55, -420, 26, 5.0, 26, 0xd62828, 0xfcbf49);
  addHillMound(-110, -440, 38, 10, 0xc8553d);

  // ===== ③ 🌿 ジャングルの世界（北北東：大自然ジャングル巨木・巨大マヤ遺跡・苔岩・お花畑） =====
  for (let i = 0; i < 24; i++) {
    const a = ((-58 + (i % 6) * 7) * Math.PI) / 180;
    const r = 215 + Math.floor(i / 6) * 92;
    addRainforestTree(Math.cos(a) * r, Math.sin(a) * r, 1.05 + (i % 3) * 0.25);
  }
  addSteppedPlatform(275, -285, 36, 6.2, 34, 0x7b8a78, 0x95d5b2);
  addSteppedPlatform(185, -385, 24, 4.5, 24, 0x6c7a6b, 0xffe866);
  [[210, -210, 6.5], [340, -350, 8.0], [260, -450, 7.0], [160, -260, 5.5]].forEach(([rx, rz, r]) => addMossyBoulder(rx, rz, r));
  [[220, -250], [310, -310], [240, -390]].forEach(([fx, fz]) => addFlowerCluster(fx, fz, 7));

  // ===== ④ 🌊 プールリゾートの世界（東：巨大流れるプール・浮き輪・屋台通り・リゾートホテル・スライダー） =====
  const poolTex = createWaterTexture("rgba(12, 168, 224, 0.55)", "rgba(215, 252, 255, 0.78)", "rgba(255, 255, 255, 0.6)");
  poolTex.repeat.set(12, 12);
  const poolGeo = new THREE.RingGeometry(24.0, 58.0, 48, 8);
  poolGeo.rotateX(-Math.PI / 2);
  const poolWater = new THREE.Mesh(poolGeo, new THREE.MeshStandardMaterial({ map: poolTex, color: 0x3ad6ff, transparent: true, opacity: 0.62, roughness: 0.06, depthWrite: false }));
  poolWater.position.set(POOL_CENTER.x, 0.28, POOL_CENTER.z); stageGroup.add(poolWater);
  animatedWaters.push({ type: "ring", mesh: poolWater, geo: poolGeo, speed: -0.1 });
  addDuckFloat(POOL_CENTER.x - 34, POOL_CENTER.z - 22, 0xffe047, true);
  addDuckFloat(POOL_CENTER.x + 34, POOL_CENTER.z + 22, 0xff85b8, true);
  addDuckFloat(POOL_CENTER.x + 36, POOL_CENTER.z - 20, 0x4ff27c, false);
  addDuckFloat(POOL_CENTER.x - 36, POOL_CENTER.z + 20, 0x4cc9f0, false);
  addSteppedPlatform(POOL_CENTER.x, POOL_CENTER.z, 16, 2.8, 16, 0xf7d794, 0xff85a2);
  [0xff4f94, 0x00ccff, 0xffe066, 0x4ff27c, 0xff9f43].forEach((c, i) => addFoodStall(265 + i * 48, -98, c));
  [[295, -45, 0.3], [295, 45, -0.3], [455, -45, 0.4], [455, 45, -0.4], [375, 85, 0]].forEach(([ux, uz, r], i) => addBeachUmbrella(ux, uz, [0xff6b9d, 0xffe066, 0x4cc9f0][i % 3], r));
  [[460, -95, 0x72efdd], [460, 95, 0xff8fab], [275, 85, 0xffe066]].forEach(([cx, cz, col]) => addResortCabana(cx, cz, col));
  addStageBox(525, 22, 0, 32, 44, 95, 0xfff8ec, true); // 大型リゾートホテル！
  [[300, -75], [450, -75], [450, 75], [300, 75], [500, -110], [500, 110]].forEach(([px, pz]) => addPalmTree(px, pz, 1.6));

  // ===== ⑤ 🌺 南国リゾートの世界（南東：ラグーン・南国コテージ村・ヤシ林・パラソル・ハイビスカス） =====
  const lagTex = createWaterTexture("rgba(10, 162, 215, 0.55)", "rgba(200, 250, 255, 0.65)", "rgba(255, 255, 255, 0.45)");
  lagTex.repeat.set(8, 8);
  const lagMesh = new THREE.Mesh(new THREE.CircleGeometry(42, 28), new THREE.MeshStandardMaterial({ map: lagTex, transparent: true, opacity: 0.62, depthWrite: false }));
  lagMesh.rotation.x = -Math.PI / 2; lagMesh.position.set(310, 0.25, 260); stageGroup.add(lagMesh);
  animatedWaters.push({ type: "scroll", tex: lagTex, vx: 0.05, vy: 0.04 });
  [[230, 190], [385, 210], [395, 325], [240, 350], [455, 290], [335, 425], [475, 195]].forEach(([px, pz], i) => {
    addPalmTree(px, pz, 1.55);
    addBeachUmbrella(px + 14, pz - 12, [0xff6b9d, 0xffe066, 0x4cc9f0][i % 3], i);
    addFlowerCluster(px - 12, pz + 12, 7);
  });
  [[245, 280, 0xff8fab], [395, 380, 0x72efdd], [460, 240, 0xffe066]].forEach(([cx, cz, c]) => addResortCabana(cx, cz, c));
  [[375, 345], [285, 410], [445, 350]].forEach(([hx, hz], i) => addVillageHouse(hx, hz, 0xf7e1b5, 0xd4a373, i * 0.5));

  // ===== ⑥ 🏙️ 都市の世界（南：テーブルシティ風の壮大なパステル大都市＆高層ビル街！） =====
  const bCols = [0x8ecae6, 0xffafcc, 0xc79bff, 0xffe066, 0x72efdd, 0xb8c4d4];
  [
    [-75, 255, 22, 36, 22], [10, 265, 24, 48, 24], [95, 255, 22, 34, 22], [170, 280, 22, 42, 22],
    [-55, 355, 26, 56, 24], [35, 370, 24, 44, 24], [125, 350, 22, 52, 22],
    [-85, 465, 26, 62, 24], [10, 485, 28, 72, 26], [105, 465, 24, 48, 24], [185, 440, 22, 40, 22],
  ].forEach(([bx, bz, w, h, d], i) => {
    addStageBox(bx, h / 2, bz, w, h, d, bCols[i % bCols.length], true);
    const roofGlow = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 1.0, d + 0.8), new THREE.MeshBasicMaterial({ color: 0xffe866 }));
    roofGlow.position.set(bx, h + 0.5, bz); stageGroup.add(roofGlow);
  });
  addSteppedPlatform(25, 315, 36, 4.0, 32, 0xe8edf5, 0xff8fab); // 大都市の階段広場！

  // ===== ⑦ ❄️ 雪の世界（南南西：ナッペ山風の雪山・氷クリスタル塔・雪だるま村・針葉樹林！） =====
  addHillMound(-225, 310, 48, 14, 0xf2faff);
  addHillMound(-345, 415, 44, 12, 0xe8f6ff);
  addHillMound(-155, 445, 38, 11, 0xf2faff);
  for (let i = 0; i < 20; i++) {
    const sx = -145 - (i % 5) * 65, sz = 235 + Math.floor(i / 5) * 78;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.0, 7, 6), new THREE.MeshStandardMaterial({ color: 0x6b4c35 }));
    tr.position.set(sx, 3.5, sz); stageGroup.add(tr);
    const pine = new THREE.Mesh(new THREE.ConeGeometry(5.5, 15, 7), new THREE.MeshStandardMaterial({ color: 0xdff4ff, roughness: 0.5 }));
    pine.position.set(sx, 12, sz); stageGroup.add(pine);
  }
  [[-195, 275], [-295, 365], [-245, 465], [-385, 325]].forEach(([sx, sz]) => {
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(2.8, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff })); b1.position.set(sx, 2.5, sz); stageGroup.add(b1);
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(1.9, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff })); b2.position.set(sx, 6.0, sz); stageGroup.add(b2);
  });

  // ===== ⑧ 🌸 桜の世界（西南西：見渡す限りの満開桜並木・和風あずまや・ピンクの花畑！） =====
  for (let i = 0; i < 28; i++) {
    const a = ((142 + (i % 7) * 5.4) * Math.PI) / 180;
    const r = 210 + Math.floor(i / 7) * 88;
    const sx = Math.cos(a) * r, sz = Math.sin(a) * r;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 10, 6), new THREE.MeshStandardMaterial({ color: 0x6d4c41 }));
    tr.position.set(sx, 5, sz); stageGroup.add(tr);
    const bl = new THREE.Mesh(new THREE.DodecahedronGeometry(8.0, 0), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xffb3d1 : 0xff8fab, roughness: 0.6 }));
    bl.position.set(sx, 13, sz); stageGroup.add(bl);
  }
  [[-365, 115], [-465, 185], [-275, 145]].forEach(([cx, cz]) => addResortCabana(cx, cz, 0xff8fab));
  [[-290, 85], [-410, 145], [-490, 85], [-340, 210]].forEach(([fx, fz]) => addFlowerCluster(fx, fz, 7));

  // ===== ⑨ 🏜️ 砂漠の世界（西北西：ロースト砂漠風の巨大ピラミッド群・砂丘・オアシス・サボテン林！） =====
  [[-345, -65, 32, 38], [-465, -215, 38, 44], [-495, -55, 28, 32], [-315, -205, 24, 28]].forEach(([px, pz, r, h]) => {
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(r, h, 4), new THREE.MeshStandardMaterial({ color: 0xe9c46a, roughness: 0.8 }));
    pyr.rotation.y = Math.PI / 4; pyr.position.set(px, h / 2, pz); stageGroup.add(pyr);
    stageColliders.push(pyr);
    mountainObstacles.push({ x: px, z: pz, radius: r * 1.02, height: h });
  });
  const oas = new THREE.Mesh(new THREE.CircleGeometry(30, 24), new THREE.MeshStandardMaterial({ color: 0x2ec4b6, transparent: true, opacity: 0.68, depthWrite: false }));
  oas.rotation.x = -Math.PI / 2; oas.position.set(-425, 0.22, -175); stageGroup.add(oas);
  [[-395, -185], [-455, -165], [-425, -142]].forEach(([px, pz]) => addPalmTree(px, pz, 1.4));
  for (let i = 0; i < 18; i++) {
    const cx = -235 - (i % 6) * 58, cz = -25 - Math.floor(i / 6) * 65;
    const cac = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 7.5, 6), new THREE.MeshStandardMaterial({ color: 0x3a9d5d }));
    cac.position.set(cx, 3.75, cz); stageGroup.add(cac);
  }

  // ===== ⑩ 🤠 荒野の世界（北北西：大峡谷メサ台地・岩山・西部劇の町！） =====
  [[-255, -285, 34, 16, 26], [-365, -395, 42, 22, 32], [-185, -425, 30, 14, 24], [-425, -305, 34, 18, 26]].forEach(([mx, mz, w, h, d]) => {
    addStageBox(mx, h / 2, mz, w, h, d, 0xc25934, true);
  });
  [[-310, -325], [-245, -395], [-385, -465]].forEach(([hx, hz], i) => addVillageHouse(hx, hz, 0xc98a5b, 0x7f4f24, i * 0.4));
  [[-215, -245, 7.0], [-335, -355, 8.5], [-445, -385, 7.5]].forEach(([rx, rz, r]) => addMossyBoulder(rx, rz, r));

  // 応援ウーパールーパー（安全な専用観客席テラス 62, -62 に設置：トロッコは絶対突っ込まない！）
  for (let i = 0; i < 5; i++) {
    const sp = createAxolotlMesh(AXOLOTL_SKINS[i], true);
    sp.root.position.set(54 + i * 4, 4.3, -62); stageGroup.add(sp.root);
    spectators.push({ mesh: sp.root, baseY: 4.3, phase: i });
  }

  // 📦 サプライビン（24個：パルデア級10世界全域に配置！）
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = i % 2 === 0 ? 240 : 420;
    addSupplyBin(Math.cos(a) * r, Math.sin(a) * r);
  }

  // 🛫 ジャンプタワー（14基：超広大な1200×1200世界を爽快に滑空！）
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = i % 3 === 0 ? 175 : 480;
    addJumpTower(Math.cos(a) * r, Math.sin(a) * r);
  }

  // 🕳️ 陸の世界の真下（y = -36）にそのまま「地下の世界」を丸ごと配置＆4ヶ所の昇降ポータルで直結！
  buildUndergroundLayer(UNDERGROUND_Y, true);
  [[0, -52], [210, 145], [-210, 145], [0, 245]].forEach(([px, pz]) => addUndergroundPortal(px, pz));
  buildTeamBases();
}

// ===== 🔴 APEX風 収縮リング =====
const ringState = { active: false, radius: 580, minRadius: 28, shrinkSpeed: 2.3, mesh: null };
function setupRing() {
  if (ringState.mesh) scene.remove(ringState.mesh);
  ringState.active = config.rule === "br";
  ringState.radius = 580;
  if (!ringState.active) return;
  const geo = new THREE.CylinderGeometry(1, 1, 85, 64, 1, true);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff2e55, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
  ringState.mesh = new THREE.Mesh(geo, mat);
  ringState.mesh.position.y = 42.5;
  ringState.mesh.scale.set(ringState.radius, 1, ringState.radius);
  scene.add(ringState.mesh);
}

// ===== 🚃 パルデア級 18路線マルチ・手漕ぎトロッコ（体当たり破壊バリケード関門＆最遠端ゴール！） =====
const towerGroup = new THREE.Group();
scene.add(towerGroup);
const towerState = {
  active: false,
  carts: [],
  teamScores: [0, 0, 0, 0, 0],
  totalCarts: 18,
};

// 各世界を「ひと世界ぶん横断する」ちょうどいい長さの18路線（1世界に1〜2コース・山を抜ける場所はトンネル通過！）
const RAILWAY_DEFS = [
  // 🍁 紅葉の世界 (2コース)
  { name: "1号線（紅葉・西〜東ライン）", color: 0xe63946, hexStr: "#e63946", pts: [[-125, -265], [-35, -315], [35, -300], [105, -270]] },
  { name: "2号線（紅葉・奥地ライン）", color: 0xf77f00, hexStr: "#f77f00", pts: [[-165, -455], [-55, -495], [45, -485], [135, -455]] },
  // 🌿 ジャングルの世界 (2コース)
  { name: "3号線（ジャングル・内周ライン）", color: 0x2ec46b, hexStr: "#2ec46b", pts: [[145, -255], [225, -210], [285, -165], [325, -115]] },
  { name: "4号線（ジャングル・遺跡奥地ライン）", color: 0x52b788, hexStr: "#52b788", pts: [[235, -455], [335, -375], [415, -295], [475, -205]] },
  // 🌊 プールリゾートの世界 (2コース)
  { name: "5号線（プール・屋台通りライン）", color: 0x3ad6ff, hexStr: "#3ad6ff", pts: [[235, -88], [325, -86], [415, -82], [505, -75]] },
  { name: "6号線（プール・南プロムナード）", color: 0x00b4d8, hexStr: "#00b4d8", pts: [[235, 78], [325, 86], [415, 84], [505, 76]] },
  // 🌺 南国リゾートの世界 (2コース)
  { name: "7号線（南国・内周ビーチライン）", color: 0xff8fab, hexStr: "#ff8fab", pts: [[325, 115], [275, 185], [215, 235], [145, 265]] },
  { name: "8号線（南国・外周コテージライン）", color: 0xffb703, hexStr: "#ffb703", pts: [[485, 205], [415, 315], [335, 395], [245, 465]] },
  // 🏙️ 都市の世界 (2コース)
  { name: "9号線（都市・駅前メインストリート）", color: 0x8ecae6, hexStr: "#8ecae6", pts: [[125, 265], [45, 305], [-35, 295], [-105, 270]] },
  { name: "10号線（都市・高層ビル大通り）", color: 0xc79bff, hexStr: "#c79bff", pts: [[165, 455], [65, 495], [-35, 490], [-125, 460]] },
  // ❄️ 雪の世界 (2コース)
  { name: "11号線（雪・内周ゲレンデライン）", color: 0xa8e0ff, hexStr: "#a8e0ff", pts: [[-135, 265], [-215, 225], [-275, 185], [-325, 125]] },
  { name: "12号線（雪・奥地かまくらライン）", color: 0x72efdd, hexStr: "#72efdd", pts: [[-225, 475], [-325, 405], [-405, 325], [-475, 235]] },
  // 🌸 桜の世界 (2コース)
  { name: "13号線（桜・満開並木ライン）", color: 0xff9ec4, hexStr: "#ff9ec4", pts: [[-235, 78], [-325, 88], [-415, 84], [-505, 74]] },
  { name: "14号線（桜・あずまや花畑ライン）", color: 0xff6b9d, hexStr: "#ff6b9d", pts: [[-255, 145], [-345, 165], [-435, 162], [-515, 145]] },
  // 🏜️ 砂漠の世界 (2コース)
  { name: "15号線（砂漠・ピラミッド通り）", color: 0xffe866, hexStr: "#ffe866", pts: [[-235, -35], [-325, -26], [-415, -28], [-505, -35]] },
  { name: "16号線（砂漠・オアシス外周ライン）", color: 0xf4a261, hexStr: "#f4a261", pts: [[-245, -125], [-335, -130], [-425, -128], [-515, -145]] },
  // 🤠 荒野の世界 (1コース)
  { name: "17号線（荒野・赤岩メサ横断ライン）", color: 0xd96b38, hexStr: "#d96b38", pts: [[-475, -225], [-385, -315], [-295, -395], [-195, -465]] },
  // 🏔️ 中央大山脈の世界 (1コース：2つの山をトンネルで貫通！)
  { name: "18号線（中央大山脈・トンネルライン）", color: 0x4ff27c, hexStr: "#4ff27c", pts: [[-195, 0], [-92, 0], [0, 0], [92, 0], [195, 0]] },
];
const GATE_PROGS = [-0.72, -0.44, -0.16, 0.16, 0.44, 0.72]; // 各路線に6つの破壊可能バリケード関門！

// 各陣営にとって「一番遠い線路の端」をゴール方向（+1 or -1）として返す！
function getTeamGoalDir(cart, team) {
  const home = TEAM_HOMES[team % TEAM_COUNT];
  const endA = cart.curve.getPoint(0); // prog = -1
  const endB = cart.curve.getPoint(1); // prog = +1
  const distA = Math.hypot(endA.x - home.x, endA.z - home.z);
  const distB = Math.hypot(endB.x - home.x, endB.z - home.z);
  return distB >= distA ? 1 : -1;
}

function getCartCurvePos(cart, prog) {
  const t = Math.max(0, Math.min(1, (prog + 1) / 2));
  const p = cart.curve.getPoint(t);
  return { x: p.x, z: p.z };
}

function getTowerSurfaceY(x, z) {
  let surfY = 0;
  raycaster.set(new THREE.Vector3(x, 75, z), DOWN_VEC);
  raycaster.far = 110;
  const hits = raycaster.intersectObjects(stageColliders, false);
  for (const h of hits) {
    if (h.point.y > surfY) surfY = h.point.y;
  }
  return surfY;
}

function setupTowerForMatch() {
  while (towerGroup.children.length > 0) towerGroup.remove(towerGroup.children[0]);
  // 陸の世界のときのみトロッコを生成
  towerState.active = config.rule === "tower" && config.stageId === "land_world";
  towerState.carts = [];
  towerState.teamScores = [0, 0, 0, 0, 0];
  const activeDefs = RAILWAY_DEFS.slice(0, Math.max(1, Math.min(RAILWAY_DEFS.length, config.courseCount || 18)));
  towerState.totalCarts = activeDefs.length;
  if (!towerState.active) return;

  scene.updateMatrixWorld(true);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.6 });
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x3b4252, metalness: 0.6, roughness: 0.35 });
  const barrierMatBase = new THREE.MeshStandardMaterial({ color: 0x8c5a32, roughness: 0.8 });
  const rockMatBase = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.85 });
  const sleeperMatrices = [];
  const dummy = new THREE.Object3D();

  activeDefs.forEach((def, idx) => {
    const curve = new THREE.CatmullRomCurve3(def.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const leftPts = [], rightPts = [];
    const steps = 48;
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
    towerGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftPts), 56, 0.14, 4, false), railMat));
    towerGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightPts), 56, 0.14, 4, false), railMat));

    // 🧱 6つの体当たり破壊バリケード関門（トロッコで3回体当たりすると砕け散る障害物！）
    const gates = GATE_PROGS.map((gp, gIdx) => {
      const t = (gp + 1) / 2;
      const p = curve.getPoint(t);
      const pNext = curve.getPoint(Math.min(1, t + 0.01));
      const sy = getTowerSurfaceY(p.x, p.z);
      const yaw = Math.atan2(pNext.x - p.x, pNext.z - p.z);
      const gg = new THREE.Group();
      gg.position.set(p.x, sy, p.z);
      gg.rotation.y = yaw;
      // 線路を塞ぐ大きな丸太＆岩バリケード！
      const wall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 1.5), barrierMatBase);
      wall.position.set(0, 1.6, 0); gg.add(wall);
      const rockL = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 0), rockMatBase);
      rockL.position.set(-2.2, 1.2, 0.6); gg.add(rockL);
      const rockR = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), rockMatBase);
      rockR.position.set(2.2, 1.1, -0.5); gg.add(rockR);
      const warnBar = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.55, 1.7), new THREE.MeshBasicMaterial({ color: 0xffe866 }));
      warnBar.position.set(0, 2.7, 0); gg.add(warnBar);
      towerGroup.add(gg);
      return { prog: gp, index: gIdx + 1, hp: 3, broken: false, group: gg, x: p.x, y: sy, z: p.z };
    });

    // 🚃 手漕ぎトロッコ本体
    const mover = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.42, 5.2), woodMat);
    deck.position.y = 0.62; mover.add(deck);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.22, 5.45), new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.3 }));
    rim.position.y = 0.84; mover.add(rim);
    const wheels = [];
    [[-1.25, -1.6], [1.25, -1.6], [-1.25, 1.6], [1.25, 1.6]].forEach(([wx, wz]) => {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 8), darkIron);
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
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.82), new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.8 }));
    beacon.position.y = 3.5; mover.add(beacon);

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
      riderTeam: -1, goalDir: 1, ramCd: 0, idleTimer: 0, completedBy: -1, gates,
      mover, beaconMesh: beacon, rimMesh: rim, leverGroup, wheels, pumpPhase: 0,
    });
  });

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
    cart.ramCd = Math.max(0, cart.ramCd - dt);

    // 5陣営それぞれの乗車人数を集計！
    const counts = [0, 0, 0, 0, 0];
    let activeTeams = 0, soleTeam = -1;
    for (const f of fighters) {
      if (!f.alive || f.pumpingCartIdx !== cart.id) continue;
      counts[f.team]++;
    }
    for (let t = 0; t < TEAM_COUNT; t++) {
      if (counts[t] > 0) { activeTeams++; soleTeam = t; }
    }

    let dp = 0;
    if (activeTeams > 1) {
      cart.riderTeam = 99; // 複数陣営で競合中！
      cart.idleTimer = 0;
    } else if (activeTeams === 1) {
      cart.riderTeam = soleTeam;
      cart.idleTimer = 0;
      // その陣営にとって「一番遠い線路の端」に向かってゆっくり進む！
      const gDir = getTeamGoalDir(cart, soleTeam);
      cart.goalDir = gDir;
      dp = gDir * 0.036 * (1 + Math.min(2, counts[soleTeam] - 1) * 0.18) * dt;
    } else {
      cart.riderTeam = -1;
      cart.idleTimer += dt;
    }

    const col = cart.riderTeam >= 0 && cart.riderTeam < TEAM_COUNT ? AXOLOTL_SKINS[cart.riderTeam].accentHex
      : cart.riderTeam === 99 ? (Math.floor(elapsed * 8) % 2 === 0 ? 0xffffff : 0xffaa00)
      : cart.color;
    cart.beaconMesh.material.color.setHex(col);
    cart.beaconMesh.material.emissive.setHex(col);
    cart.rimMesh.material.color.setHex(col);
    cart.rimMesh.material.emissive.setHex(col);

    let nextProg = Math.max(-1, Math.min(1, cart.progress + dp));

    // 🧱 関門の障害物チェック（トロッコで3回体当たりすると壊れる！）
    if (dp !== 0 && cart.ramCd <= 0) {
      const moveDir = Math.sign(dp);
      for (const g of cart.gates) {
        if (g.broken) continue;
        const hitGate = (moveDir > 0 && cart.progress < g.prog && nextProg >= g.prog - 0.02) ||
                        (moveDir < 0 && cart.progress > g.prog && nextProg <= g.prog + 0.02) ||
                        Math.abs(nextProg - g.prog) < 0.018;
        if (hitGate) {
          g.hp--;
          cart.ramCd = 0.55;
          spawn3DSplash(new THREE.Vector3(g.x, g.y + 2.0, g.z), 0xffb703, 10);
          if (g.hp <= 0) {
            g.broken = true;
            g.group.visible = false;
            if (fighters[0]?.pumpingCartIdx === cart.id) {
              window.soundFX?.bombExplode();
              showTempBanner(`💥 第${g.index}関門の障害物を破壊！！`, "線路が開通！そのまま最遠ゴールへ！");
            }
          } else {
            // 体当たりで少し跳ね返る → もう何回か体当たりして壊す！
            nextProg = Math.max(-1, Math.min(1, g.prog - moveDir * 0.042));
            g.group.scale.set(1, 0.45 + (g.hp / 3) * 0.55, 1);
            if (fighters[0]?.pumpingCartIdx === cart.id) {
              window.soundFX?.hit();
              showTempBanner(`🧱 体当たりヒット！`, `障害物 残り耐久 ${g.hp} 回！（このまま漕いで体当たり！）`);
            }
          }
          break;
        }
      }
    }

    cart.progress = nextProg;
    const pt = getCartCurvePos(cart, cart.progress);
    const ptAhead = getCartCurvePos(cart, Math.min(1, cart.progress + 0.01));
    const nextY = getTowerSurfaceY(pt.x, pt.z);
    const moveDist = Math.hypot(pt.x - cart.x, pt.z - cart.z);
    cart.x = pt.x; cart.y = nextY; cart.z = pt.z;
    cart.yaw = Math.atan2(ptAhead.x - pt.x, ptAhead.z - pt.z);
    cart.mover.position.set(pt.x, nextY, pt.z);
    cart.mover.rotation.y = cart.yaw;
    cart.beaconMesh.rotation.y += dt * (dp !== 0 ? 6.0 : 2.2);

    if (activeTeams > 0) {
      cart.pumpPhase += dt * 7.5;
      cart.leverGroup.rotation.x = Math.sin(cart.pumpPhase) * 0.45;
    } else {
      cart.leverGroup.rotation.x *= Math.pow(0.05, dt);
    }
    const wheelSpin = Math.sign(dp || 1) * moveDist * 2.2;
    for (const wh of cart.wheels) wh.rotation.x += wheelSpin;

    // 🎉 その陣営にとっての「一番遠い線路の端」に到達したら完走＆得点！
    const reachedGoal = cart.riderTeam >= 0 && cart.riderTeam < TEAM_COUNT && (
      (cart.goalDir > 0 && cart.progress >= 0.995) ||
      (cart.goalDir < 0 && cart.progress <= -0.995)
    );
    if (reachedGoal) {
      cart.completedBy = cart.riderTeam;
      towerState.teamScores[cart.completedBy]++;
      const winSkin = AXOLOTL_SKINS[cart.completedBy];
      cart.beaconMesh.material.color.setHex(winSkin.accentHex); cart.beaconMesh.material.emissive.setHex(winSkin.accentHex);
      cart.rimMesh.material.color.setHex(winSkin.accentHex); cart.rimMesh.material.emissive.setHex(winSkin.accentHex);
      for (const f of fighters) if (f.pumpingCartIdx === cart.id) { f.pumpingCartIdx = -1; f.cartLeaveCd = 1.0; }
      window.soundFX?.win();
      showTempBanner(`🎉 ${cart.name} 最遠ゴール達成！`, `${winSkin.name}団 +1本！（現在 ${towerState.teamScores[cart.completedBy]}本）`);
    }
  }

  const totalDone = towerState.teamScores.reduce((a, b) => a + b, 0);
  if (totalDone >= towerState.totalCarts) {
    state = "finish"; stateTimer = 1.8;
    showBanner("全トロッコ完走！", "最も多く完走した陣営の勝利！");
    window.soundFX?.win();
  }
}

// ===== 🥛 空の世界専用：コーヒー牛乳集め＆大きなビーカー＆レアハンマー破壊！ =====
const milkGroup = new THREE.Group();
scene.add(milkGroup);
const milkState = { active: false, teamMilk: [0, 0, 0, 0, 0], beakers: [], bottles: [], hammers: [], hammerCd: 8 };

function createCoffeeMilkBottleMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.45, 10), new THREE.MeshStandardMaterial({ color: 0xa66e46, roughness: 0.25, emissive: 0x4d2b12, emissiveIntensity: 0.25 }));
  body.position.y = 0.9; g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.35, 10), new THREE.MeshStandardMaterial({ color: 0xfff8ec }));
  neck.position.y = 1.75; g.add(neck);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 10), new THREE.MeshBasicMaterial({ color: 0xff597b }));
  cap.position.y = 1.98; g.add(cap);
  return g;
}

function createHammerItemMesh() {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x8b5a2b }));
  stick.position.y = 1.1; g.add(stick);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.4, 10), new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 0.7 }));
  head.rotation.z = Math.PI / 2; head.position.y = 2.15; g.add(head);
  return g;
}

function spawnCoffeeMilkBottle(x, z) {
  const sy = getTowerSurfaceY(x, z);
  const mesh = createCoffeeMilkBottleMesh();
  mesh.position.set(x, sy + 0.35, z);
  milkGroup.add(mesh);
  milkState.bottles.push({ x, y: sy + 0.35, z, mesh, phase: Math.random() * 6 });
}

function spawnRareHammer() {
  if (milkState.hammers.length >= 3) return;
  const pt = getRandomSkyIslandPoint(28);
  const sy = getTowerSurfaceY(pt.x, pt.z);
  const mesh = createHammerItemMesh();
  mesh.position.set(pt.x, sy + 0.6, pt.z);
  milkGroup.add(mesh);
  milkState.hammers.push({ x: pt.x, y: sy + 0.6, z: pt.z, mesh, phase: Math.random() * 6 });
}

function setupCoffeeMilkMode() {
  while (milkGroup.children.length > 0) milkGroup.remove(milkGroup.children[0]);
  milkState.active = config.rule === "coffee_milk";
  milkState.teamMilk = [0, 0, 0, 0, 0];
  milkState.beakers = [];
  milkState.bottles = [];
  milkState.hammers = [];
  milkState.hammerCd = 10;
  if (!milkState.active) return;

  scene.updateMatrixWorld(true);
  // 5陣営それぞれの大きなビーカーを外周の孤島の上に設置！
  for (let t = 0; t < TEAM_COUNT; t++) {
    const sk = AXOLOTL_SKINS[t];
    const isl = SKY_ISLANDS[t + 1];
    const bx = isl.x * 0.85, bz = isl.z * 0.85;
    const by = getTowerSurfaceY(bx, bz);
    const bg = new THREE.Group();
    bg.position.set(bx, by, bz);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.2, 0.8, 20), new THREE.MeshStandardMaterial({ color: sk.accentHex, emissive: sk.accentHex, emissiveIntensity: 0.35 }));
    base.position.y = 0.4; bg.add(base);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 11.5, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.34, roughness: 0.1, side: THREE.DoubleSide }));
    glass.position.y = 6.2; bg.add(glass);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.32, 8, 24), new THREE.MeshStandardMaterial({ color: sk.accentHex, emissive: sk.accentHex, emissiveIntensity: 0.6 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = 12.0; bg.add(rim);
    // 目盛り線
    for (let m = 2; m <= 10; m += 2) {
      const tick = new THREE.Mesh(new THREE.TorusGeometry(6.28, 0.08, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      tick.rotation.x = Math.PI / 2; tick.position.y = m; bg.add(tick);
    }
    // 中のコーヒー牛乳（集めるほど増える！）
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(5.85, 5.85, 1.0, 18), new THREE.MeshStandardMaterial({ color: 0xa66e46, roughness: 0.25 }));
    liquid.position.y = 0.9; liquid.scale.y = 0.05; bg.add(liquid);

    milkGroup.add(bg);
    milkState.beakers.push({ team: t, x: bx, y: by, z: bz, group: bg, liquid, leakTimer: 0 });
  }

  // 全7つの浮かぶ孤島の上に45本のコーヒー牛乳を配置！
  for (let i = 0; i < 45; i++) {
    const pt = getRandomSkyIslandPoint(24);
    spawnCoffeeMilkBottle(pt.x, pt.z);
  }
  // 低確率レアハンマーを初期2本だけ配置！
  spawnRareHammer();
  spawnRareHammer();
}

function updateCoffeeMilk(dt) {
  if (!milkState.active || state !== "playing") return;

  // 低確率でレアハンマーが自然出現
  milkState.hammerCd -= dt;
  if (milkState.hammerCd <= 0) {
    milkState.hammerCd = 14 + Math.random() * 10;
    if (Math.random() < 0.45) spawnRareHammer();
  }

  // コーヒー牛乳ボトルの回転＆拾う判定
  for (let i = milkState.bottles.length - 1; i >= 0; i--) {
    const bt = milkState.bottles[i];
    bt.mesh.rotation.y += dt * 2.2;
    bt.mesh.position.y = bt.y + Math.sin(elapsed * 3.2 + bt.phase) * 0.28;
    for (const f of fighters) {
      if (!f.alive || f.carryingMilk || f.dropPickCd > 0) continue;
      if (Math.hypot(f.pos.x - bt.x, f.pos.z - bt.z) < 2.6) {
        f.carryingMilk = true;
        milkGroup.remove(bt.mesh);
        milkState.bottles.splice(i, 1);
        if (f.isPlayer) {
          window.soundFX?.reloadDone();
          showTempBanner("🥛 コーヒー牛乳を拾った！", "撃てない・少し遅い！自陣の大きなビーカーへ運ぼう！");
        }
        break;
      }
    }
  }
  // 減ったら孤島の上に新しいコーヒー牛乳を補充
  if (milkState.bottles.length < 36) {
    const pt = getRandomSkyIslandPoint(24);
    spawnCoffeeMilkBottle(pt.x, pt.z);
  }

  // レアハンマーの回転＆拾う判定
  for (let i = milkState.hammers.length - 1; i >= 0; i--) {
    const hm = milkState.hammers[i];
    hm.mesh.rotation.y += dt * 3.2;
    hm.mesh.position.y = hm.y + Math.sin(elapsed * 4 + hm.phase) * 0.35;
    for (const f of fighters) {
      if (!f.alive || f.hasHammer) continue;
      if (Math.hypot(f.pos.x - hm.x, f.pos.z - hm.z) < 2.8) {
        f.hasHammer = true;
        milkGroup.remove(hm.mesh);
        milkState.hammers.splice(i, 1);
        if (f.isPlayer) {
          window.soundFX?.chargeReady();
          showTempBanner("🔨 レアハンマーGET！", "敵陣の大きなビーカーに近づいて壊そう！（3秒間流出！）");
        }
        break;
      }
    }
  }

  // 各陣営の大きなビーカー（牛乳投入＆ハンマー破壊＆3秒間流出！）
  for (const bk of milkState.beakers) {
    if (bk.leakTimer > 0) {
      bk.leakTimer = Math.max(0, bk.leakTimer - dt);
      milkState.teamMilk[bk.team] = Math.max(0, milkState.teamMilk[bk.team] - 0.95 * dt);
      bk.group.position.x = bk.x + Math.sin(elapsed * 45) * 0.35;
      if (Math.random() < 0.35) spawn3DSplash(new THREE.Vector3(bk.x, bk.y + 3.5, bk.z), 0xa66e46, 2);
    } else {
      bk.group.position.x = bk.x;
    }

    for (const f of fighters) {
      if (!f.alive) continue;
      const d = Math.hypot(f.pos.x - bk.x, f.pos.z - bk.z);
      if (d < 8.5) {
        // 自陣のビーカーへコーヒー牛乳を入れる！
        if (f.team === bk.team && f.carryingMilk) {
          f.carryingMilk = false;
          milkState.teamMilk[bk.team] += 1;
          spawn3DSplash(new THREE.Vector3(bk.x, bk.y + 6, bk.z), 0xa66e46, 10);
          if (f.isPlayer) {
            window.soundFX?.win();
            showTempBanner("🥛 ビーカーに投入！！", `自陣営のコーヒー牛乳：${Math.floor(milkState.teamMilk[bk.team])} 本！`);
          }
        }
        // 敵陣のビーカーをハンマーで壊す！（3秒間コーヒー牛乳が減る！）
        if (f.team !== bk.team && f.hasHammer) {
          f.hasHammer = false;
          bk.leakTimer = 3.0;
          spawn3DSplash(new THREE.Vector3(bk.x, bk.y + 5, bk.z), 0xffe866, 18);
          if (f.isPlayer) {
            window.soundFX?.bombExplode();
            showTempBanner(`🔨 ${AXOLOTL_SKINS[bk.team].name}団のビーカー破壊！`, "3秒間コーヒー牛乳が減り続ける！！");
          }
        }
      }
    }

    // ビーカー内のコーヒー牛乳の液面を更新
    const fillH = Math.min(10.5, 0.25 + milkState.teamMilk[bk.team] * 0.45);
    bk.liquid.scale.y = fillH;
    bk.liquid.position.y = 0.8 + fillH / 2;
  }
}

// ===== 🏺 地下の世界専用：遺跡の破片集め（台座300個・特殊台座50個・ハンマー盗み・特殊破片粉々破壊！） =====
const relicGroup = new THREE.Group();
scene.add(relicGroup);
const relicState = {
  active: false,
  teamPoints: [0, 0, 0, 0, 0],
  pedestals: [],
  specialPedestals: [],
  shards: [],
  droppedSpecials: [],
  hammers: [],
  hammerCd: 10,
  pedGemInst: null,
  specGemInst: null,
};
const TEMP_COLOR = new THREE.Color();

function createRelicShardMesh() {
  const m = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.82, 0),
    new THREE.MeshStandardMaterial({ color: 0x56cfe1, emissive: 0x00b4d8, emissiveIntensity: 0.55, roughness: 0.25 })
  );
  m.position.y = 1.1;
  return m;
}

function spawnRelicShard(x, z) {
  const sy = getTowerSurfaceY(x, z);
  const mesh = createRelicShardMesh();
  mesh.position.set(x, sy + 1.0, z);
  relicGroup.add(mesh);
  relicState.shards.push({ x, y: sy + 1.0, z, mesh, phase: Math.random() * 6 });
}

function spawnDroppedSpecialShard(x, z, ownerTeam) {
  const sy = getTowerSurfaceY(x, z);
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.0, 0),
    new THREE.MeshStandardMaterial({ color: 0xffe866, emissive: 0xffaa00, emissiveIntensity: 0.85, roughness: 0.2 })
  );
  mesh.position.set(x, sy + 1.2, z);
  relicGroup.add(mesh);
  relicState.droppedSpecials.push({ x, y: sy + 1.2, z, ownerTeam, mesh, phase: Math.random() * 6 });
}

function spawnUndergroundHammer() {
  if (relicState.hammers.length >= 3) return;
  const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 410;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  const sy = getTowerSurfaceY(x, z);
  const mesh = createHammerItemMesh();
  mesh.position.set(x, sy + 0.6, z);
  relicGroup.add(mesh);
  relicState.hammers.push({ x, y: sy + 0.6, z, mesh, phase: Math.random() * 6 });
}

function setupRelicHuntMode() {
  while (relicGroup.children.length > 0) relicGroup.remove(relicGroup.children[0]);
  relicState.active = config.rule === "relic_hunt";
  relicState.teamPoints = [0, 0, 0, 0, 0];
  relicState.pedestals = [];
  relicState.specialPedestals = [];
  relicState.shards = [];
  relicState.droppedSpecials = [];
  relicState.hammers = [];
  relicState.hammerCd = 10;
  relicState.pedGemInst = null;
  relicState.specGemInst = null;
  if (!relicState.active) return;

  scene.updateMatrixWorld(true);
  const dummy = new THREE.Object3D();

  // 1. 全8地下世界に合計300個の「遺跡の台座」を配置（InstancedMeshで超軽量！）
  const pedBaseInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.3, 1.6, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0x8f8a7e, roughness: 0.8 }), 300);
  const pedGemInst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.78, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), 300);

  for (let i = 0; i < 300; i++) {
    const golden = i * 2.399963;
    const r = 42 + Math.sqrt((i + 1) / 300) * 490;
    const x = Math.cos(golden) * r, z = Math.sin(golden) * r;
    const sy = getTowerSurfaceY(x, z);
    dummy.position.set(x, sy + 0.6, z); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    pedBaseInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, sy + 1.85, z); dummy.scale.set(0.001, 0.001, 0.001); dummy.updateMatrix();
    pedGemInst.setMatrixAt(i, dummy.matrix);
    pedGemInst.setColorAt(i, TEMP_COLOR.setHex(0x56cfe1));
    relicState.pedestals.push({ idx: i, x, y: sy, z, placedBy: -1, transformTimer: 0, isSpecialReady: false });
  }
  pedBaseInst.instanceMatrix.needsUpdate = true;
  pedGemInst.instanceMatrix.needsUpdate = true;
  if (pedGemInst.instanceColor) pedGemInst.instanceColor.needsUpdate = true;
  relicGroup.add(pedBaseInst, pedGemInst);
  relicState.pedGemInst = pedGemInst;

  // 2. 「光が差す苔むした古代遺跡と泉の世界」に合計50個の「特殊な遺跡の台座 (+10pt)」！
  const specBaseInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.5, 1.85, 1.5, 8), new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0x996515, emissiveIntensity: 0.35, roughness: 0.4 }), 50);
  const specGemInst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.95, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), 50);

  for (let i = 0; i < 50; i++) {
    const ring = i < 20 ? 0 : 1;
    const countInRing = ring === 0 ? 20 : 30;
    const ang = ((i - (ring === 0 ? 0 : 20)) / countInRing) * Math.PI * 2;
    const rad = ring === 0 ? 68 : 98;
    const x = SUNSPRING_CENTER.x + Math.cos(ang) * rad;
    const z = SUNSPRING_CENTER.z + Math.sin(ang) * rad;
    const sy = getTowerSurfaceY(x, z);
    dummy.position.set(x, sy + 0.75, z); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    specBaseInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, sy + 2.2, z); dummy.scale.set(0.001, 0.001, 0.001); dummy.updateMatrix();
    specGemInst.setMatrixAt(i, dummy.matrix);
    specGemInst.setColorAt(i, TEMP_COLOR.setHex(0xffe866));
    relicState.specialPedestals.push({ idx: i, x, y: sy, z, filledBy: -1 });
  }
  specBaseInst.instanceMatrix.needsUpdate = true;
  specGemInst.instanceMatrix.needsUpdate = true;
  if (specGemInst.instanceColor) specGemInst.instanceColor.needsUpdate = true;
  relicGroup.add(specBaseInst, specGemInst);
  relicState.specGemInst = specGemInst;

  for (let i = 0; i < 55; i++) {
    const a = (i / 55) * Math.PI * 2, r = 65 + (i % 6) * 80;
    spawnRelicShard(Math.cos(a) * r, Math.sin(a) * r);
  }
  spawnUndergroundHammer();
  spawnUndergroundHammer();
}

function updateRelicHunt(dt) {
  if (!relicState.active || state !== "playing") return;
  const dummy = new THREE.Object3D();

  relicState.hammerCd -= dt;
  if (relicState.hammerCd <= 0) {
    relicState.hammerCd = 14 + Math.random() * 10;
    if (Math.random() < 0.45) spawnUndergroundHammer();
  }

  for (let i = relicState.shards.length - 1; i >= 0; i--) {
    const sh = relicState.shards[i];
    sh.mesh.rotation.y += dt * 2.5;
    sh.mesh.position.y = sh.y + Math.sin(elapsed * 3.5 + sh.phase) * 0.25;
    for (const f of fighters) {
      if (!f.alive || f.carryingShard || f.carryingSpecialShard || f.dropPickCd > 0) continue;
      if (Math.hypot(f.pos.x - sh.x, f.pos.z - sh.z) < 2.8) {
        f.carryingShard = true;
        relicGroup.remove(sh.mesh);
        relicState.shards.splice(i, 1);
        if (f.isPlayer) { window.soundFX?.reloadDone(); showTempBanner("🏺 遺跡の破片を拾った！", "撃てない！近くの遺跡の台座に置いて +1 pt！"); }
        break;
      }
    }
  }
  if (relicState.shards.length < 44) {
    const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 460;
    spawnRelicShard(Math.cos(a) * r, Math.sin(a) * r);
  }

  // 一旦置いた特殊な破片（置いたチームのみ再回収OK！）
  for (let i = relicState.droppedSpecials.length - 1; i >= 0; i--) {
    const ds = relicState.droppedSpecials[i];
    ds.mesh.rotation.y += dt * 3.5;
    ds.mesh.position.y = ds.y + Math.sin(elapsed * 4 + ds.phase) * 0.3;
    for (const f of fighters) {
      if (!f.alive || f.team !== ds.ownerTeam || f.carryingShard || f.carryingSpecialShard || f.dropPickCd > 0) continue;
      if (Math.hypot(f.pos.x - ds.x, f.pos.z - ds.z) < 3.0) {
        f.carryingSpecialShard = true;
        relicGroup.remove(ds.mesh);
        relicState.droppedSpecials.splice(i, 1);
        if (f.isPlayer) { window.soundFX?.chargeReady(); showTempBanner("✨ 特殊な破片を再回収！", "光の泉の特殊台座へ運ぼう！([G]で一旦落とせる)"); }
        break;
      }
    }
  }

  for (let i = relicState.hammers.length - 1; i >= 0; i--) {
    const hm = relicState.hammers[i];
    hm.mesh.rotation.y += dt * 3.2;
    hm.mesh.position.y = hm.y + Math.sin(elapsed * 4 + hm.phase) * 0.35;
    for (const f of fighters) {
      if (!f.alive || f.hasHammer) continue;
      if (Math.hypot(f.pos.x - hm.x, f.pos.z - hm.z) < 2.8) {
        f.hasHammer = true;
        relicGroup.remove(hm.mesh);
        relicState.hammers.splice(i, 1);
        if (f.isPlayer) { window.soundFX?.chargeReady(); showTempBanner("🔨 レアハンマーGET！", "敵が置いた台座に近づくと破片を盗める！"); }
        break;
      }
    }
  }

  let pedDirty = false;
  for (const ped of relicState.pedestals) {
    if (ped.placedBy !== -1 && !ped.isSpecialReady) {
      ped.transformTimer -= dt;
      if (ped.transformTimer <= 0) {
        if (Math.random() < 0.7) {
          ped.isSpecialReady = true;
          dummy.position.set(ped.x, ped.y + 2.0, ped.z); dummy.scale.set(1.35, 1.35, 1.35); dummy.updateMatrix();
          relicState.pedGemInst.setMatrixAt(ped.idx, dummy.matrix);
          relicState.pedGemInst.setColorAt(ped.idx, TEMP_COLOR.setHex(0xffe866));
          pedDirty = true;
        } else { ped.transformTimer = 14; }
      }
    }

    for (const f of fighters) {
      if (!f.alive) continue;
      if (Math.abs(f.pos.x - ped.x) > 3.2 || Math.abs(f.pos.z - ped.z) > 3.2) continue;

      if (ped.placedBy === -1 && f.carryingShard) {
        f.carryingShard = false; ped.placedBy = f.team; ped.isSpecialReady = false; ped.transformTimer = 9 + Math.random() * 10;
        relicState.teamPoints[f.team] += 1;
        dummy.position.set(ped.x, ped.y + 1.85, ped.z); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        relicState.pedGemInst.setMatrixAt(ped.idx, dummy.matrix);
        relicState.pedGemInst.setColorAt(ped.idx, TEMP_COLOR.setHex(AXOLOTL_SKINS[f.team].accentHex));
        pedDirty = true;
        if (f.isPlayer) { window.soundFX?.win(); showTempBanner("🏺 遺跡の台座に設置！ +1 pt！", "一定時間たつと特殊な破片に変化するかも！"); }
        break;
      }

      if (ped.isSpecialReady && ped.placedBy === f.team && !f.carryingShard && !f.carryingSpecialShard) {
        f.carryingSpecialShard = true; ped.placedBy = -1; ped.isSpecialReady = false;
        dummy.position.set(ped.x, ped.y + 1.85, ped.z); dummy.scale.set(0.001, 0.001, 0.001); dummy.updateMatrix();
        relicState.pedGemInst.setMatrixAt(ped.idx, dummy.matrix);
        pedDirty = true;
        if (f.isPlayer) { window.soundFX?.awaken(); showTempBanner("✨ 特殊な破片を回収！！", "光の泉の特殊台座へ運んで +10 pt！（倒されると粉々に！）"); }
        break;
      }

      if (ped.placedBy !== -1 && ped.placedBy !== f.team && f.hasHammer && !f.carryingShard && !f.carryingSpecialShard) {
        f.hasHammer = false;
        relicState.teamPoints[ped.placedBy] = Math.max(0, relicState.teamPoints[ped.placedBy] - 1);
        ped.placedBy = -1; ped.isSpecialReady = false; f.carryingShard = true;
        dummy.position.set(ped.x, ped.y + 1.85, ped.z); dummy.scale.set(0.001, 0.001, 0.001); dummy.updateMatrix();
        relicState.pedGemInst.setMatrixAt(ped.idx, dummy.matrix);
        pedDirty = true;
        spawn3DSplash(new THREE.Vector3(ped.x, ped.y + 2, ped.z), 0xffe866, 12);
        if (f.isPlayer) { window.soundFX?.bombExplode(); showTempBanner("🔨 敵の台座から破片を盗んだ！", "空き台座に置いて自陣の +1 pt にしよう！"); }
        break;
      }
    }
  }
  if (pedDirty) {
    relicState.pedGemInst.instanceMatrix.needsUpdate = true;
    if (relicState.pedGemInst.instanceColor) relicState.pedGemInst.instanceColor.needsUpdate = true;
  }

  let specDirty = false;
  for (const sp of relicState.specialPedestals) {
    if (sp.filledBy !== -1) continue;
    for (const f of fighters) {
      if (!f.alive || !f.carryingSpecialShard) continue;
      if (Math.abs(f.pos.x - sp.x) < 3.6 && Math.abs(f.pos.z - sp.z) < 3.6) {
        f.carryingSpecialShard = false; sp.filledBy = f.team; relicState.teamPoints[f.team] += 10;
        dummy.position.set(sp.x, sp.y + 2.25, sp.z); dummy.scale.set(1.25, 1.25, 1.25); dummy.updateMatrix();
        relicState.specGemInst.setMatrixAt(sp.idx, dummy.matrix);
        relicState.specGemInst.setColorAt(sp.idx, TEMP_COLOR.setHex(AXOLOTL_SKINS[f.team].accentHex));
        specDirty = true;
        spawn3DSplash(new THREE.Vector3(sp.x, sp.y + 2.5, sp.z), 0xffe866, 20);
        if (f.isPlayer) { window.soundFX?.win(); showTempBanner("✨ 特殊台座に設置！！ +10 pt！！", `自陣営ポイント：${relicState.teamPoints[f.team]} pt！`); }
        break;
      }
    }
  }
  if (specDirty) {
    relicState.specGemInst.instanceMatrix.needsUpdate = true;
    if (relicState.specGemInst.instanceColor) relicState.specGemInst.instanceColor.needsUpdate = true;
  }
}

// ===== 5種のカラー別ウルトエンティティ =====
let fans3D = [], homingBombs3D = [], poisonPools3D = [], sushis3D = [], gluePools3D = [];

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
  if (weaponId === "marker") {
    // 🖊️ 油性ペン：弾丸ではなくツヤツヤの濃い油性インクの塊を飛ばす！
    const inkMat = new THREE.MeshStandardMaterial({ color: 0x11131c, roughness: 0.08, metalness: 0.35 });
    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), inkMat);
    blob.scale.set(0.95, 1.55, 0.95);
    g.add(blob);
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), inkMat);
    drop.position.y = -0.52;
    g.add(drop);
    const sheen = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), new THREE.MeshBasicMaterial({ color: 0x5c6b8a, transparent: true, opacity: 0.55 }));
    sheen.position.set(0.12, 0.14, 0.12);
    g.add(sheen);
    return g;
  }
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

    this.meshObj = createAxolotlMesh(skin, false, isPlayer);
    if (this.meshObj.marker) {
      this.meshObj.marker.material.color.setHex(skin.accentHex);
    }
    scene.add(this.meshObj.root);
    this.aiThinkCd = Math.random() * 0.22;
    this.aiCached = null;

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
    this.spKills = 0; // 6人倒すとスペシャル使用可能！
    this.alive = true;
    this.respawnTimer = 0;
    this.invulnTimer = 2.0;
    this.streak = 0;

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
    this.umbrellaHp = 200;
    this.umbrellaBrokenTimer = 0;
    this.minigunSpin = 0;
    this.glueCd = 0;
    this.glassShellHits = 0;
    this.glassShellTimer = 0;
    this.droneTimer = 0;
    this.ciderTimer = 0;
    this.dualToggle = 1;
    this.wasInWater = false;
    this.wasOnTower = false;
    this.pumpingCartIdx = -1;
    this.assignedCartIdx = id % 4;
    this.cartLeaveCd = 0;
    this.carryingMilk = false;
    this.carryingShard = false;
    this.carryingSpecialShard = false;
    this.hasHammer = false;
    this.dropPickCd = 0;
    this.portalCd = 0;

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
    this.carryingMilk = false;
    this.carryingShard = false;
    this.carryingSpecialShard = false;
    this.hasHammer = false;
    this.dropPickCd = 0;
    this.portalCd = 0;
    this.streak = 0;
    this.meshObj.root.visible = true;
  }

  switchWeapon(id) {
    const w = WEAPONS[id];
    if (!w || w.id === this.weapon.id) return;
    if (this.isPlayer && !canUseWeapon(id)) {
      window.soundFX?.uiClick();
      showTempBanner(`🔒 ${w.name} は未所持！`, "ショップで購入すると使えます！");
      return;
    }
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

    // 🔮 ガラスシェル（弾丸から100回耐えられる！）
    if (!ignoreShield && this.glassShellHits > 0 && this.glassShellTimer > 0) {
      this.glassShellHits--;
      spawn3DSplash(this.pos.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xb8f2ff, 4);
      if (this.glassShellHits <= 0) {
        this.glassShellTimer = 0;
        if (this.isPlayer) showTempBanner("🔮 ガラスシェル破壊！", "100回の攻撃を防ぎきった！");
      }
      return;
    }

    // ☂️ ガラスの傘（200回攻撃を耐えられる！壊れたら10秒で直る！）
    if (!ignoreShield && this.weapon.id === "umbrella" && this.umbrellaBrokenTimer <= 0 && this.umbrellaHp > 0) {
      this.umbrellaHp--;
      spawn3DSplash(this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x8ae3ff, 3);
      if (this.umbrellaHp <= 0) {
        this.umbrellaBrokenTimer = this.buffs.umbrellaFast ? 6.5 : 10.0;
        if (this.isPlayer) {
          window.soundFX?.bombExplode();
          showTempBanner("☂️ ガラスの傘が割れた！", `${this.umbrellaBrokenTimer.toFixed(0)}秒後に自動で直る！`);
        }
      }
      return;
    }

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
      if (attacker.isPlayer) { triggerHitMarker(isCrit); window.soundFX?.hitMarker(); }
    }
    if (this.isPlayer) { damageFlash = Math.min(0.8, damageFlash + 0.42); window.soundFX?.hit(isCrit); }

    if (this.hp <= 0) {
      if (this.carryingMilk && milkState.active) {
        this.carryingMilk = false;
        spawnCoffeeMilkBottle(this.pos.x, this.pos.z);
      }
      if (this.carryingShard && relicState.active) {
        this.carryingShard = false;
        spawnRelicShard(this.pos.x, this.pos.z);
      }
      if (this.carryingSpecialShard && relicState.active) {
        this.carryingSpecialShard = false;
        spawn3DSplash(this.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xffe866, 24);
        if (this.isPlayer) showTempBanner("💔 特殊な破片が粉々に…！", "倒されると特殊な破片は砕け散ってしまう！");
      }
      this.hasHammer = false;
      this.alive = false;
      this.deaths++;
      this.respawnTimer = 4.0;
      this.meshObj.root.visible = false;
      if (attacker && attacker !== this) {
        attacker.kills++;
        attacker.streak++;
        attacker.spKills = Math.min(6, attacker.spKills + 1);
        attacker.special = (attacker.spKills / 6) * 100;
        if (attacker.isPlayer && attacker.spKills === 6) {
          showTempBanner("⚡ スペシャル準備完了！", "6人撃破！[Q] で発動できる！");
          window.soundFX?.chargeReady();
        }
        pushKillFeed(attacker, this);
        if (this.isPlayer) this.killedByText = `${attacker.name} [${attacker.weapon.name}] にやられた！`;
        if (attacker.isPlayer) window.soundFX?.ko();
      } else if (this.isPlayer) {
        this.killedByText = "ダメージを受けてやられた！";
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
    const isEnemyAI = !this.isPlayer && this.team === 1;
    const aiRateMult = isEnemyAI ? (config.difficulty === "easy" ? 1.7 : config.difficulty === "hard" ? 1.15 : 1.4) : 1.0;
    const aiDmgMult = isEnemyAI ? (config.difficulty === "easy" ? 0.5 : config.difficulty === "hard" ? 0.82 : 0.68) : 1.0;
    const aiExtraSpread = isEnemyAI ? (config.difficulty === "easy" ? 0.24 : config.difficulty === "hard" ? 0.08 : 0.16) : 0;

    // 🔥 マシンガンは使い始めは遅く、撃ち続けると超高速連射！
    const baseRate = w.id === "minigun" ? (0.26 - 0.205 * Math.min(1, this.minigunSpin)) : w.fireRate;
    this.fireCooldown = baseRate * aiRateMult;
    this.ammo--;

    const aimDir = this.applyAimAssist(rawAimDir);
    const sideOffset = (w.id === "umbrella" || w.id === "gluestick") ? 0 : (w.id === "smg" ? (this.dualToggle *= -1) * 0.65 : 0.45);
    const rightVec = new THREE.Vector3(-aimDir.z, 0, aimDir.x).normalize();
    const origin = this.pos.clone().add(new THREE.Vector3(0, 1.35, 0)).addScaledVector(rightVec, sideOffset).addScaledVector(aimDir, 0.9);

    // 🧴 スティックのり：撃つと足元にねばねばするのりを出す！
    if (w.id === "gluestick" && this.glueCd <= 0 && gluePools3D.length < 45) {
      this.glueCd = 0.45;
      const gRad = this.buffs.glueWide ? 4.4 : 3.2;
      const gMesh = new THREE.Mesh(new THREE.CircleGeometry(gRad, 14), new THREE.MeshBasicMaterial({ color: 0xfff3a1, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
      gMesh.rotation.x = -Math.PI / 2;
      gMesh.position.set(this.pos.x, this.pos.y + 0.1, this.pos.z);
      scene.add(gMesh);
      gluePools3D.push({ team: this.team, x: this.pos.x, z: this.pos.z, radius: gRad, life: this.buffs.glueWide ? 9.5 : 6.5, mesh: gMesh });
    }

    const powerScale = w.chargeable ? (0.45 + 0.55 * chargePower) : 1.0;
    const shotDist = w.maxDist * powerScale;
    const shotDmg = w.damage * powerScale * this.buffs.atk * aiDmgMult;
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
        isCrit: w.id === "sniper" && chargePower >= 0.9, isPermanentInk: w.id === "marker", gravity: w.gravity, mesh,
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
    if (this.isPlayer) {
      fpsRecoil = Math.min(0.16, fpsRecoil + (w.id === "sniper" ? 0.14 : w.id === "shotgun" ? 0.1 : 0.04));
      window.soundFX?.shoot(w.id);
      if (onlineState.conns.size > 0) {
        broadcastOnline({ type: "shoot", ox: origin.x, oy: origin.y, oz: origin.z, dx: aimDir.x, dy: aimDir.y, dz: aimDir.z, wId: w.id, skinIdx: config.p1Skin, team: this.team });
      }
    }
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
    this.sushiCooldown = 1.25; // 弱体化：連射間隔を延長
    const origin = this.pos.clone().add(new THREE.Vector3(0, 0.3, 0)).addScaledVector(aimDir, 2.5);
    const dir = new THREE.Vector3(aimDir.x, 0, aimDir.z).normalize();
    const mesh = createGiantSushiMesh();
    mesh.position.copy(origin);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    scene.add(mesh);
    sushis3D.push({ owner: this, team: this.team, pos: origin, dir, speed: 18, life: 2.3, hitIds: new Set(), mesh });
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
    this.spKills = 0;
    // スペシャルは装備中のブキによって決まる！
    const spId = this.weapon.specialId || "fan";
    const flatDir = new THREE.Vector3(aimDir.x, 0, aimDir.z).normalize();

    if (spId === "fan") {
      const fanPos = this.pos.clone().addScaledVector(flatDir, 2.2);
      const fanObj = createFanMesh(this.skin.accentHex);
      fanObj.root.position.set(fanPos.x, Math.max(0, this.pos.y), fanPos.z);
      fanObj.root.rotation.y = Math.atan2(flatDir.x, flatDir.z);
      scene.add(fanObj.root);
      fans3D.push({ owner: this, team: this.team, pos: fanPos, dir: flatDir, warmup: 3.0, activeTime: 10.0, root: fanObj.root, blades: fanObj.blades });
      if (this.isPlayer) showTempBanner("🩷 強力扇風機 設置！", "3秒後に10秒間フル稼働！");
      window.soundFX?.countdown(false);
    } else if (spId === "stealth") {
      for (const f of fighters) if (f.team === this.team) f.stealthDelay = 3.0;
      if (this.isPlayer) showTempBanner("💚 ステルス準備中...", "3秒後に10秒間 半透明！");
      window.soundFX?.countdown(false);
    } else if (spId === "homing") {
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
    } else if (spId === "poison") {
      this.poisonModeTimer = 10.0;
      this.launchPoisonLiquid(aimDir);
      if (this.isPlayer) showTempBanner("💜 毒ガス弾起動！", "10秒間 触れたら毒エリアを発射！（トロッコ中は無効）");
      window.soundFX?.specialBazooka();
    } else if (spId === "glass_shell") {
      this.glassShellHits = 100 + (this.buffs.shellBonus || 0);
      this.glassShellTimer = 18.0;
      if (this.isPlayer) showTempBanner("🔮 ガラスシェル発動！", `弾丸から ${this.glassShellHits} 回耐えられる！`);
      window.soundFX?.chargeReady();
    } else if (spId === "drone") {
      this.droneTimer = 10.0 + (this.buffs.droneBonus > 0 ? 2.0 : 0);
      if (this.isPlayer) showTempBanner("🛸 ドローン起動！", "空中を高速浮遊！（浮遊中は撃てない）");
      window.soundFX?.jumpPad();
    } else if (spId === "cider") {
      this.ciderTimer = 8.0 + (this.buffs.ciderBonus > 0 ? 2.0 : 0);
      if (this.isPlayer) showTempBanner("🫧 サイダーサーフィン！", "足元からサイダー噴射で超高速移動！");
      window.soundFX?.dash(false);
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
    this.glueCd = Math.max(0, this.glueCd - dt);
    this.dropPickCd = Math.max(0, this.dropPickCd - dt);
    if (this.glassShellTimer > 0) {
      this.glassShellTimer = Math.max(0, this.glassShellTimer - dt);
      if (this.glassShellTimer <= 0) this.glassShellHits = 0;
    }
    if (this.droneTimer > 0) this.droneTimer = Math.max(0, this.droneTimer - dt);
    if (this.ciderTimer > 0) this.ciderTimer = Math.max(0, this.ciderTimer - dt);
    if (this.portalCd > 0) this.portalCd = Math.max(0, this.portalCd - dt);
    if (this.umbrellaBrokenTimer > 0) {
      this.umbrellaBrokenTimer = Math.max(0, this.umbrellaBrokenTimer - dt);
      if (this.umbrellaBrokenTimer <= 0) {
        this.umbrellaHp = 200;
        if (this.isPlayer) { window.soundFX?.reloadDone(); showTempBanner("☂️ ガラスの傘 修復完了！", "再び200回攻撃を防げる！"); }
      }
    }

    if (this.stealthDelay > 0) {
      this.stealthDelay -= dt;
      if (this.stealthDelay <= 0) { this.stealthTimer = 10.0; if (this.isPlayer) { showTempBanner("💚 ステルス発動！", "10秒間 半透明！"); window.soundFX?.chargeReady(); } }
    }
    if (this.stealthTimer > 0) this.stealthTimer = Math.max(0, this.stealthTimer - dt);
    if (this.poisonModeTimer > 0) this.poisonModeTimer = Math.max(0, this.poisonModeTimer - dt);
    if (this.sushiModeTimer > 0) this.sushiModeTimer = Math.max(0, this.sushiModeTimer - dt);
    if (this.pumpingCartIdx >= 0) {
      this.poisonedTimer = 0; // トロッコ乗車中は毒ガス弾の効果を受けない！
    } else if (this.poisonedTimer > 0) {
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
      if (keys.has("ArrowUp")) this.pitch = Math.min(1.15, this.pitch + 1.6 * dt);
      if (keys.has("ArrowDown")) this.pitch = Math.max(-1.15, this.pitch - 1.6 * dt);

      wantJump = keys.has("Space");
      wantSlide = keys.has("ShiftLeft") || keys.has("ShiftRight");
      wantFireHeld = rightMouseDown;
      wantBomb = mouseDown;
      wantHeal = keys.has("KeyE");
      if (keys.has("KeyR")) this.startReload();
      // 🤲 [G]キーで持っているコーヒー牛乳・破片を一旦その場へ落とせる（落として戦える！）
      if (keys.has("KeyG") && this.dropPickCd <= 0 && (this.carryingMilk || this.carryingShard || this.carryingSpecialShard)) {
        const dx = this.pos.x - Math.sin(this.yaw) * 2.2;
        const dz = this.pos.z - Math.cos(this.yaw) * 2.2;
        this.dropPickCd = 1.1;
        if (this.carryingMilk) {
          this.carryingMilk = false;
          spawnCoffeeMilkBottle(dx, dz);
          showTempBanner("🥛 コーヒー牛乳を一旦落とした！", "銃が撃てる！（近づけばまた拾える）");
        } else if (this.carryingSpecialShard) {
          this.carryingSpecialShard = false;
          spawnDroppedSpecialShard(dx, dz, this.team);
          showTempBanner("✨ 特殊な破片を一旦落とした！", "銃が撃てる！（自チームならまた拾える）");
        } else if (this.carryingShard) {
          this.carryingShard = false;
          spawnRelicShard(dx, dz);
          showTempBanner("🏺 遺跡の破片を一旦落とした！", "銃が撃てる！（近づけばまた拾える）");
        }
        window.soundFX?.uiClick();
      }
      wantSpecial = keys.has("KeyQ");

      camera.getWorldDirection(aimDir);
      aimDir.normalize();
    } else {
      this.aiThinkCd -= dt;
      if (!this.aiCached || this.aiThinkCd <= 0) {
        this.aiCached = computeAI3D(this, dt);
        this.aiThinkCd = 0.16 + Math.random() * 0.08;
      }
      const ai = this.aiCached;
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
        const sideSign = this.team % 2 === 0 ? -1.25 : 1.25;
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
    if (this.weapon.id === "minigun" && wantFireHeld && this.droneTimer <= 0 && !this.carryingMilk && !this.carryingShard && !this.carryingSpecialShard) {
      this.minigunSpin = Math.min(1, this.minigunSpin + dt * (this.buffs.minigunFast ? 1.5 : 0.72));
    } else {
      this.minigunSpin = Math.max(0, this.minigunSpin - dt * 1.2);
    }
    // 🥛 運搬中・🛸 ドローン浮遊中は撃てない！
    if (this.carryingMilk || this.carryingShard || this.carryingSpecialShard || this.droneTimer > 0) {
      this.isCharging = false; this.chargeRatio = 0;
    } else {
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

    let speed = 18.0 * this.buffs.spd;
    if (this.carryingMilk) speed *= 0.80;
    if (this.droneTimer > 0) speed *= (1.85 + (this.buffs.droneBonus || 0));
    else if (this.ciderTimer > 0) speed *= (1.65 + (this.buffs.ciderBonus || 0));
    else if (this.slideTimer > 0) speed *= 1.55;
    else if (inPoolWater) speed *= 0.78;
    for (const gp of gluePools3D) {
      if (gp.team !== this.team && Math.hypot(this.pos.x - gp.x, this.pos.z - gp.z) < gp.radius && this.pos.y < 1.2) {
        speed *= 0.42; break;
      }
    }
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

    const inUnderground = config.stageId === "underground_world" || (config.stageId === "land_world" && this.pos.y < -8);
    const ugFloorY = config.stageId === "land_world" ? UNDERGROUND_Y : 0;

    if (this.droneTimer > 0) {
      const targetAlt = inUnderground ? ugFloorY + 13.0 : 16.0;
      this.vel.y = (targetAlt - this.pos.y) * 4.0;
      this.onGround = false;
    } else {
      if (wantJump && !sniperImmobilized) {
        if (inPoolWater) { this.vel.y = Math.min(this.vel.y + 26 * dt, 7.0); this.onGround = false; }
        else if (this.onGround) { this.vel.y = 10.6; this.onGround = false; if (this.isPlayer) window.soundFX?.jump(); }
      }
      this.vel.y -= (inPoolWater ? 11.0 : 25.0) * dt;
      this.vel.y = Math.max(-24, Math.min(22, this.vel.y));
    }

    const prevX = this.pos.x, prevZ = this.pos.z;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.pos.y += this.vel.y * dt;

    this.pos.x = Math.max(-HALF_WORLD + 2, Math.min(HALF_WORLD - 2, this.pos.x));
    this.pos.z = Math.max(-HALF_WORLD + 2, Math.min(HALF_WORLD - 2, this.pos.z));
    this.pos.y = Math.min(inUnderground ? ugFloorY + 21.5 : 34, this.pos.y);

    const hitCart = towerState.active && !inUnderground
      ? towerState.carts.find((c) => c.completedBy === -1 && Math.abs(this.pos.x - c.x) < 4.2 && Math.abs(this.pos.z - c.z) < 4.2)
      : null;
    const onTowerDeck = Boolean(hitCart);
    const towerDeckY = hitCart ? hitCart.y + 0.88 : 0;

    if (!(onTowerDeck && this.pos.y >= towerDeckY - 0.35)) {
      let blockedByStep = false;
      for (const sb of stageBoxes) {
        const stepDiff = sb.topY - this.pos.y;
        if (stepDiff > 0.7 && sb.box.min.y < this.pos.y + 2.3) {
          const b = sb.box;
          if (this.pos.x > b.min.x - 0.8 && this.pos.x < b.max.x + 0.8 && this.pos.z > b.min.z - 0.8 && this.pos.z < b.max.z + 0.8) {
            // 🪜 登れる階段・段差ならCPUもプレイヤーもスッと自動で上へ登れる！
            if (sb.walkable !== false && stepDiff <= 1.95) {
              this.pos.y = sb.topY;
              this.vel.y = 0;
              this.onGround = true;
            } else {
              this.pos.x = prevX; this.pos.z = prevZ;
              if (sb.walkable !== false && stepDiff <= 4.2) blockedByStep = true;
            }
          }
        }
      }
      // CPUがさらに高い段差・階段にぶつかったら自動でジャンプして登る！
      if (blockedByStep && !this.isPlayer && this.onGround) {
        this.vel.y = 11.4;
        this.onGround = false;
      }
      // 🏔️ 山＆ピラミッドのしっかりした当たり判定（トンネル内・地下なら通り抜け可能！）
      if (!inUnderground) {
        const tun = getContainingTunnel(this.pos.x, this.pos.z, this.pos.y, 0.45);
        if (tun) {
          // トンネル内でも石壁やアーチ天井へめり込まないように制限！
          const safeLat = Math.max(1.0, tun.t.halfWidth - 1.35);
          if (tun.latDist > safeLat && tun.latDist > 0.001) {
            const ratio = safeLat / tun.latDist;
            this.pos.x = tun.px + (this.pos.x - tun.px) * ratio;
            this.pos.z = tun.pz + (this.pos.z - tun.pz) * ratio;
          }
          const maxTunY = Math.max(2.2, 1.8 + Math.sqrt(Math.max(0, safeLat * safeLat - Math.min(tun.latDist, safeLat) ** 2)) - 2.1);
          if (this.pos.y > maxTunY) { this.pos.y = maxTunY; if (this.vel.y > 0) this.vel.y = 0; }
        } else {
          const bodyPad = this.isPlayer ? 2.1 : 1.1;
          for (const m of mountainObstacles) {
            if (this.pos.y >= m.height + 1.5) continue;
            const dx = this.pos.x - m.x, dz = this.pos.z - m.z;
            const dist = Math.hypot(dx, dz);
            const rAtY = m.radius * Math.max(0.18, 1 - Math.max(0, this.pos.y) / m.height) + bodyPad;
            if (dist < rAtY && dist > 0.001) {
              this.pos.x = m.x + (dx / dist) * rAtY;
              this.pos.z = m.z + (dz / dist) * rAtY;
            }
          }
        }
      }
    }

    // 🕳️ 陸の世界 ⇔ 地下の世界 昇降ポータル！
    if (config.stageId === "land_world" && this.portalCd <= 0 && this.pumpingCartIdx < 0) {
      for (const pt of undergroundPortals) {
        if (Math.hypot(this.pos.x - pt.x, this.pos.z - pt.z) < 4.3) {
          if (!inUnderground && this.pos.y < 3.5) {
            this.pos.set(pt.x + 6.5, UNDERGROUND_Y + 1.5, pt.z);
            this.vel.set(0, 0, 0);
            this.portalCd = 3.0;
            if (this.isPlayer) { window.soundFX?.jumpPad(); showTempBanner("🕳️ 地下の世界へ移動！", "陸の世界の真下（迷路・洞窟・遺跡）！"); }
            break;
          } else if (inUnderground && this.pos.y < UNDERGROUND_Y + 3.8) {
            this.pos.set(pt.x + 6.5, 2.0, pt.z);
            this.vel.set(0, 0, 0);
            this.portalCd = 3.0;
            if (this.isPlayer) { window.soundFX?.jumpPad(); showTempBanner("🏞️ 陸の世界へ帰還！", "地上ワールドに戻りました！"); }
            break;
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
      raycaster.set(new THREE.Vector3(this.pos.x, this.pos.y + 1.85, this.pos.z), DOWN_VEC);
      raycaster.far = 3.8;
      const hits = raycaster.intersectObjects(stageColliders, false);
      const floorBaseY = (inUnderground && config.stageId === "land_world") ? UNDERGROUND_Y : (waterInfo.inWater ? waterInfo.bottomY : 0);
      const validHit = hits.find((h) => h.object !== floorMesh && h.point.y <= this.pos.y + 1.75 && h.point.y >= floorBaseY - 0.5);
      if (validHit && this.vel.y <= 0) {
        if (this.pos.y <= validHit.point.y + 0.35) { this.pos.y = validHit.point.y; this.vel.y = 0; this.onGround = true; }
      } else if (config.stageId === "sky_world" && !customGLTFScene) {
        if (isOnSkyGround(this.pos.x, this.pos.z) && this.pos.y <= floorBaseY) {
          this.pos.y = floorBaseY; this.vel.y = 0; this.onGround = true;
        } else if (this.pos.y <= -14) {
          // 孤島から雲海へ落ちたら優しい雲の上昇気流でふわっと島へ復帰！
          this.vel.y = 24.0; this.onGround = false;
          if (this.isPlayer) window.soundFX?.jumpPad();
        }
      } else if (this.pos.y <= floorBaseY) {
        this.pos.y = floorBaseY; this.vel.y = 0; this.onGround = true;
      }
    }

    // 🌋 南国・太平洋の海底火山の熱上昇気流！
    if (config.stageId === "pacific_tropics" && Math.hypot(this.pos.x - volcanoPos.x, this.pos.z - volcanoPos.z) < 16) {
      this.vel.y = Math.max(this.vel.y, 16.0);
      this.onGround = false;
    }

    // 🛫 ジャンプタワー（乗ると上空へ大ジャンプ＆滑空！）
    for (const jt of jumpTowers) {
      const jtY = jt.y || 0;
      if (Math.hypot(this.pos.x - jt.x, this.pos.z - jt.z) < 2.8 && Math.abs(this.pos.y - jtY) < 2.2) {
        this.vel.y = inUnderground ? 16.0 : 22.0;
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

    if (this.meshObj.glassShellMesh) this.meshObj.glassShellMesh.visible = this.glassShellHits > 0 && this.glassShellTimer > 0;
    if (this.meshObj.droneMesh) {
      this.meshObj.droneMesh.visible = this.droneTimer > 0;
      if (this.droneTimer > 0) this.meshObj.droneMesh.rotation.y += 0.25;
    }
    if (this.meshObj.gunModels.umbrella?.userData?.canopy) {
      this.meshObj.gunModels.umbrella.userData.canopy.visible = this.umbrellaBrokenTimer <= 0;
    }

    // 修正した6本の外鰓（ヒレ）がふわふわ揺れる！
    for (const gp of this.meshObj.gillPivots) {
      gp.pivot.rotation.z = gp.baseZ + Math.sin(elapsed * 4.5 + gp.phase) * 0.1;
    }

    // 🩹 ダメージ量に応じて傷＆ばんそうこうが増えていく！
    if (this.meshObj.damageMarks && this.meshObj.damageMarks.length === 4) {
      const hpRatio = this.hp / Math.max(1, this.maxHp);
      this.meshObj.damageMarks[0].visible = hpRatio < 0.82;
      this.meshObj.damageMarks[1].visible = hpRatio < 0.62;
      this.meshObj.damageMarks[2].visible = hpRatio < 0.42;
      this.meshObj.damageMarks[3].visible = hpRatio < 0.25;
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

  // 🏺 地下の世界・遺跡の破片集めAI
  if (relicState.active) {
    if (me.carryingSpecialShard) {
      const sp = relicState.specialPedestals.find((p) => p.filledBy === -1);
      if (sp) {
        const dP = new THREE.Vector3(sp.x - me.pos.x, 0, sp.z - me.pos.z).normalize();
        return { moveX: dP.x, moveZ: dP.z, yaw: Math.atan2(dP.x, dP.z), jump: false, shoot: false, bomb: false, special: false, aimDir: dP };
      }
    }
    if (me.carryingShard) {
      let bestP = null, bd = Infinity;
      for (let i = 0; i < relicState.pedestals.length; i += 3) {
        const p = relicState.pedestals[i];
        if (p.placedBy !== -1) continue;
        const d = Math.hypot(p.x - me.pos.x, p.z - me.pos.z);
        if (d < bd) { bd = d; bestP = p; }
      }
      if (bestP) {
        const dP = new THREE.Vector3(bestP.x - me.pos.x, 0, bestP.z - me.pos.z).normalize();
        return { moveX: dP.x, moveZ: dP.z, yaw: Math.atan2(dP.x, dP.z), jump: false, shoot: false, bomb: false, special: false, aimDir: dP };
      }
    }
    const readySpec = relicState.pedestals.find((p) => p.isSpecialReady && p.placedBy === me.team);
    if (readySpec && me.id % 3 === 0) {
      const dP = new THREE.Vector3(readySpec.x - me.pos.x, 0, readySpec.z - me.pos.z).normalize();
      return { moveX: dP.x, moveZ: dP.z, yaw: Math.atan2(dP.x, dP.z), jump: false, shoot: nearest && bestD < engageRange && Math.random() < shootProb, bomb: false, special: false, aimDir: dP };
    }
    if (me.id % 2 === 0 && relicState.shards.length > 0) {
      let bestSh = null, bd = Infinity;
      for (const sh of relicState.shards) {
        const d = Math.hypot(sh.x - me.pos.x, sh.z - me.pos.z);
        if (d < bd) { bd = d; bestSh = sh; }
      }
      if (bestSh && bd < 260) {
        const dS = new THREE.Vector3(bestSh.x - me.pos.x, 0, bestSh.z - me.pos.z).normalize();
        return { moveX: dS.x, moveZ: dS.z, yaw: Math.atan2(dS.x, dS.z), jump: false, shoot: nearest && bestD < engageRange && Math.random() < shootProb, bomb: false, special: me.special >= 100 && bestD < 34, aimDir: nearest ? nearest.pos.clone().sub(me.pos).normalize() : dS };
      }
    }
  }

  // 🥛 空の世界・コーヒー牛乳集めAI（牛乳を拾って自陣ビーカーへ運ぶ／レアハンマーで敵ビーカー破壊！）
  if (milkState.active) {
    if (me.hasHammer) {
      const targetBk = milkState.beakers.find((b) => b.team !== me.team && milkState.teamMilk[b.team] > 0) || milkState.beakers.find((b) => b.team !== me.team);
      if (targetBk) {
        const dB = new THREE.Vector3(targetBk.x - me.pos.x, 0, targetBk.z - me.pos.z).normalize();
        return { moveX: dB.x, moveZ: dB.z, yaw: Math.atan2(dB.x, dB.z), jump: false, shoot: nearest && bestD < engageRange && Math.random() < shootProb, bomb: false, special: false, aimDir: dB };
      }
    }
    if (me.carryingMilk) {
      const myBk = milkState.beakers[me.team];
      if (myBk) {
        const dB = new THREE.Vector3(myBk.x - me.pos.x, 0, myBk.z - me.pos.z).normalize();
        return { moveX: dB.x, moveZ: dB.z, yaw: Math.atan2(dB.x, dB.z), jump: false, shoot: false, bomb: false, special: false, aimDir: dB };
      }
    }
    if (me.id % 2 === 0 && milkState.bottles.length > 0) {
      let bestBt = null, bd = Infinity;
      for (const bt of milkState.bottles) {
        const d = Math.hypot(bt.x - me.pos.x, bt.z - me.pos.z);
        if (d < bd) { bd = d; bestBt = bt; }
      }
      if (bestBt && bd < 260) {
        const dB = new THREE.Vector3(bestBt.x - me.pos.x, 0, bestBt.z - me.pos.z).normalize();
        return { moveX: dB.x, moveZ: dB.z, yaw: Math.atan2(dB.x, dB.z), jump: false, shoot: nearest && bestD < engageRange && Math.random() < shootProb, bomb: false, special: me.special >= 100 && bestD < 34, aimDir: nearest ? nearest.pos.clone().sub(me.pos).normalize() : dB };
      }
    }
  }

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
let state = "title", elapsed = 0, matchTimer = 150, matchElapsed = 0, stateTimer = 0, urgentTriggered = false, damageFlash = 0, hitMarkerTimer = 0;
let playerWeaponUseTime = {};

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
  [...fighters.map((f) => f.meshObj.root), ...bullets3D.map((b) => b.mesh), ...bombs3D.map((b) => b.mesh), ...beams3D.map((l) => l.mesh), ...splashes3D.map((s) => s.mesh), ...fans3D.map((f) => f.root), ...homingBombs3D.map((h) => h.mesh), ...poisonPools3D.map((p) => p.mesh), ...gluePools3D.map((g) => g.mesh), ...sushis3D.map((s) => s.mesh)].forEach((m) => scene.remove(m));
  fighters = []; bullets3D = []; bombs3D = []; beams3D = []; splashes3D = [];
  fans3D = []; homingBombs3D = []; poisonPools3D = []; gluePools3D = []; sushis3D = [];
  killFeedItems = []; killFeed.innerHTML = "";
}

function startMatch() {
  if (config.stageId === "sky_world" && (config.rule === "tower" || config.rule === "relic_hunt")) config.rule = "coffee_milk";
  if (config.stageId === "underground_world" && (config.rule === "tower" || config.rule === "coffee_milk")) config.rule = "relic_hunt";
  if (config.stageId === "land_world" && config.rule === "coffee_milk") config.stageId = "sky_world";
  if (config.stageId === "land_world" && config.rule === "relic_hunt") config.stageId = "underground_world";

  clearTitleDemo();
  clearDynamicEntities();
  buildOpenWorld();
  setupRing();
  setupTowerForMatch();
  setupCoffeeMilkMode();
  setupRelicHuntMode();

  const playerTeam = config.p1Skin;
  const s1 = AXOLOTL_SKINS[playerTeam];
  const ruleLabel = config.rule === "br" ? "👑 100人 5陣営バトロワ"
    : config.rule === "relic_hunt" ? "🏺 遺跡の破片集め(地下)"
    : config.rule === "coffee_milk" ? "🥛 コーヒー牛乳集め(空)"
    : config.rule === "tower" ? `🚃 5陣営×${towerState.totalCarts}路線トロッコ`
    : "⚔️ 100人 5陣営チーム戦";
  matchTimer = (config.rule === "coffee_milk" || config.rule === "relic_hunt") ? 240 : config.rule === "tower" ? (towerState.totalCarts >= 12 ? 420 : 300) : config.rule === "br" ? 240 : 210;
  matchElapsed = 0;
  playerWeaponUseTime = {};
  if (!canUseWeapon(config.p1Weapon)) {
    config.p1Weapon = "ar";
    refreshTitleWeaponButtons();
  }
  hudModeTag.textContent = ruleLabel;

  // 全5種類のウーパールーパー × 各20人 ＝ 合計100人の超大規模バトル！
  const wIds = ["ar", "shotgun", "sniper", "smg", "marker", "umbrella", "minigun", "gluestick"];
  // プレイヤー(fighters[0])を最初に生成（選んだ色の20人チームのリーダー！）
  const pHome = TEAM_HOMES[playerTeam];
  let pSpawn;
  if (config.stageId === "sky_world") {
    // 孤島中央の建物・高台とかぶらないよう、神殿側を向いた見晴らしの良い平地スポーン地点へ配置！
    const isl = SKY_ISLANDS[playerTeam + 1];
    const sx = isl.x * 0.78, sz = isl.z * 0.78;
    pSpawn = new THREE.Vector3(sx, getTowerSurfaceY(sx, sz) + 2.0, sz);
  } else if (config.rule === "tower" && towerState.carts[0]) {
    const c0 = towerState.carts[0];
    const gDir = getTeamGoalDir(c0, playerTeam);
    const p = getCartCurvePos(c0, -gDir * 0.12);
    pSpawn = new THREE.Vector3(p.x, getTowerSurfaceY(p.x, p.z) + 1.5, p.z);
  } else {
    pSpawn = new THREE.Vector3(pHome.x * 0.65, 2.0, pHome.z * 0.65);
  }
  const playerFighter = new Fighter({
    id: 0, team: playerTeam, name: `YOU (${s1.name})`, shortTag: "Y",
    isPlayer: true, skin: s1, weaponId: config.p1Weapon, spawnPos: pSpawn,
  });
  playerFighter.assignedCartIdx = 0;
  fighters.push(playerFighter);

  let nextId = 1;
  for (let t = 0; t < TEAM_COUNT; t++) {
    const skin = AXOLOTL_SKINS[t];
    const home = TEAM_HOMES[t];
    const startIdx = t === playerTeam ? 1 : 0;
    for (let j = startIdx; j < PER_TEAM; j++) {
      const cartIdx = (t * 4 + j) % Math.max(1, towerState.carts.length);
      let sp;
      if (config.stageId === "sky_world") {
        const isl = SKY_ISLANDS[t + 1];
        const ang = (j / PER_TEAM) * Math.PI * 2;
        const sx = isl.x * 0.8 + Math.cos(ang) * 32, sz = isl.z * 0.8 + Math.sin(ang) * 32;
        sp = new THREE.Vector3(sx, getTowerSurfaceY(sx, sz) + 2.0, sz);
      } else if (config.rule === "tower" && towerState.carts[cartIdx]) {
        const c = towerState.carts[cartIdx];
        const gDir = getTeamGoalDir(c, t);
        const p = getCartCurvePos(c, -gDir * (0.14 + (j % 4) * 0.05));
        sp = new THREE.Vector3(p.x + ((j % 5) - 2) * 4, getTowerSurfaceY(p.x, p.z) + 1.5, p.z + (((j * 3) % 5) - 2) * 4);
      } else {
        const ang = (j / PER_TEAM) * Math.PI * 2;
        sp = new THREE.Vector3(home.x * 0.65 + Math.cos(ang) * 55, 2.0, home.z * 0.65 + Math.sin(ang) * 55);
      }
      const f = new Fighter({
        id: nextId++, team: t, name: `${skin.name}-${j + 1}`, shortTag: `${j + 1}`,
        isPlayer: false, skin, weaponId: wIds[j % 4], spawnPos: sp,
      });
      f.assignedCartIdx = cartIdx;
      fighters.push(f);
    }
  }
  if (config.stageId === "sky_world") {
    fighters[0].yaw = Math.atan2(fighters[0].pos.x, fighters[0].pos.z);
    fighters[0].syncMesh();
  } else if (config.rule === "tower" && towerState.carts[0]) {
    const c0 = towerState.carts[0];
    fighters[0].yaw = Math.atan2(-(c0.x - fighters[0].pos.x), -(c0.z - fighters[0].pos.z));
    fighters[0].syncMesh();
  }

  buildFpsViewmodel(s1);
  updateFpsWeaponVisibility(config.p1Weapon);
  fpsRig.visible = true;
  fighters[0].meshObj.root.visible = false; // 一人称なので自分の体は非表示！

  turfP1Bar.style.background = s1.accent;
  turfP2Bar.style.background = "#ff597b";
  urgentTriggered = false;
  hudTimer.classList.remove("urgent");

  titleOverlay.classList.add("hidden");
  resultOverlay.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  respawnOverlay.classList.add("hidden");
  hud.classList.remove("hidden");
  killFeed.classList.remove("hidden");
  weaponBar.classList.remove("hidden");
  document.getElementById("battleItemBar")?.classList.remove("hidden");
  crosshair.classList.remove("hidden");
  lockHint.classList.remove("hidden");
  miniMapCanvas.classList.remove("hidden");
  refreshWeaponBarUI();
  refreshBattleItemBarUI();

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
  document.querySelectorAll("#weaponBar .wslot").forEach((el) => {
    const wid = el.dataset.w;
    const owned = getOwnedWeaponCount(wid);
    el.classList.toggle("active", wid === p1.weapon.id);
    el.classList.toggle("locked", owned <= 0);
    const badge = el.querySelector(".wstock");
    if (badge) {
      if (isSpecialWeapon(wid)) {
        badge.textContent = owned > 0 ? `×${owned}` : "🔒";
      } else {
        badge.textContent = "";
      }
    }
  });
  updateFpsWeaponVisibility(p1.weapon.id);
}

function refreshBattleItemBarUI() {
  const bar = document.getElementById("battleItemBar");
  if (!bar) return;
  bar.innerHTML = "";
  BATTLE_ITEM_CATALOG.forEach((it) => {
    const count = saveData.battleItems?.[it.id] || 0;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bitem-slot" + (count <= 0 ? " empty" : "");
    btn.innerHTML = `<span class="wkey">${it.key}</span> ${it.icon} ${it.name.replace("スーパー", "").replace("スピード", "")} <b>×${count}</b>`;
    btn.addEventListener("click", () => useBattleItem(it.id));
    bar.appendChild(btn);
  });
  const ownedGearCount = Object.values(saveData.owned || {}).filter((v) => v > 0).length;
  if (ownedGearCount > 0) {
    const gearTag = document.createElement("div");
    gearTag.className = "bitem-gear-tag";
    gearTag.textContent = `⚙️ 強化ギア ${ownedGearCount}種 発動中`;
    bar.appendChild(gearTag);
  }
}

function useBattleItem(itemId) {
  if (state !== "playing" || !fighters[0] || !fighters[0].alive) return;
  const p1 = fighters[0];
  const count = saveData.battleItems?.[itemId] || 0;
  const it = BATTLE_ITEM_CATALOG.find((x) => x.id === itemId);
  if (!it) return;
  if (count <= 0) {
    window.soundFX?.uiClick();
    showTempBanner(`${it.icon} ${it.name} がありません！`, "ショップで購入すると戦いで使えます！");
    return;
  }
  saveData.battleItems[itemId] = count - 1;
  persistSave();
  if (itemId === "medkit") {
    p1.hp = p1.maxHp;
    p1.shield = p1.maxShield;
    window.soundFX?.chargeReady();
    showTempBanner("💊 スーパー回復パック使用！", "HP＆シールドが全回復！");
  } else if (itemId === "sp_charge") {
    p1.spKills = 6;
    p1.special = 100;
    window.soundFX?.chargeReady();
    showTempBanner("⚡ SPチャージ電池使用！", "スペシャルが100%になった！（Qで発動）");
  } else if (itemId === "speed_soda") {
    p1.ciderTimer = Math.max(p1.ciderTimer, 8.0 + (p1.buffs.ciderBonus > 0 ? 2.0 : 0));
    window.soundFX?.dash(false);
    showTempBanner("🥤 スピードサイダー缶使用！", "進む速度が大幅アップ！");
  }
  refreshBattleItemBarUI();
}

function refreshTitleWeaponButtons() {
  document.querySelectorAll("#weaponGroup .choice-btn").forEach((b) => {
    const wid = b.dataset.w;
    const w = WEAPONS[wid];
    if (!w) return;
    if (isSpecialWeapon(wid)) {
      const owned = getOwnedWeaponCount(wid);
      b.textContent = `${w.icon || "✨"} ${w.name} ${owned > 0 ? `(×${owned})` : "🔒"}`;
      b.classList.toggle("locked", owned <= 0);
    }
    b.classList.toggle("active", wid === config.p1Weapon);
  });
}

function showResult() {
  state = "result";
  hideBanner();
  document.exitPointerLock?.();
  crosshair.classList.add("hidden");
  lockHint.classList.add("hidden");
  miniMapCanvas.classList.add("hidden");
  ringWarning.classList.add("hidden");
  respawnOverlay.classList.add("hidden");
  window.soundFX?.stopBgm();
  window.soundFX?.win();

  const p1 = fighters[0];
  const playerTeam = p1 ? p1.team : config.p1Skin;
  const s1 = AXOLOTL_SKINS[playerTeam];

  // 全5陣営のスコアを集計＆ランキング！
  const teamRanks = AXOLOTL_SKINS.map((sk, t) => {
    const tf = fighters.filter((f) => f.team === t);
    const kills = tf.reduce((s, f) => s + f.kills, 0);
    const alive = tf.filter((f) => f.alive).length;
    const carts = towerState.teamScores[t] || 0;
    const milk = Math.floor(milkState.teamMilk[t] || 0);
    const relic = relicState.teamPoints[t] || 0;
    const score = config.rule === "relic_hunt" ? relic : config.rule === "coffee_milk" ? milk : config.rule === "tower" ? carts : config.rule === "br" ? alive : kills;
    return { team: t, skin: sk, score, kills, alive, carts, milk, relic };
  }).sort((a, b) => b.score - a.score || b.kills - a.kills);

  const champ = teamRanks[0];
  const myRank = teamRanks.find((r) => r.team === playerTeam) || teamRanks[0];
  const rivalRank = teamRanks.find((r) => r.team !== playerTeam) || teamRanks[1];
  const win0 = champ.team === playerTeam;
  const v1 = myRank.score + 0.1, v2 = rivalRank.score + 0.1;
  const unit = config.rule === "relic_hunt" ? "pt(遺跡)" : config.rule === "coffee_milk" ? "本(牛乳)" : config.rule === "tower" ? "本" : config.rule === "br" ? "人生存" : "キル";
  const label1 = `${myRank.skin.name}団 ${myRank.score}${unit}`;
  const label2 = `${rivalRank.skin.name}団 ${rivalRank.score}${unit}`;

  const earned = Math.round((p1 ? p1.kills * 35 + p1.damageDealt * 0.25 : 0) + (win0 ? 180 : 60));
  saveData.points += earned;

  // 🔫 特殊ブキの「試合時間の2/3以上使用で消滅」判定（今後追加される特殊ブキも自動対応！）
  const lostWeapons = [];
  if (matchElapsed > 1) {
    for (const w of Object.values(WEAPONS)) {
      if (!w.isSpecialWeapon) continue;
      const usedSec = playerWeaponUseTime[w.id] || 0;
      if (usedSec >= matchElapsed * (2 / 3) && (saveData.ownedWeapons?.[w.id] || 0) > 0) {
        saveData.ownedWeapons[w.id] = Math.max(0, saveData.ownedWeapons[w.id] - 1);
        lostWeapons.push(w.name);
      }
    }
  }
  if (!canUseWeapon(config.p1Weapon)) config.p1Weapon = "ar";
  persistSave();
  document.getElementById("titlePoints").textContent = saveData.points;
  document.getElementById("battleItemBar")?.classList.add("hidden");
  refreshTitleWeaponButtons();

  const topKiller = [...fighters].sort((a, b) => b.kills - a.kills)[0];
  const topDmg = [...fighters].sort((a, b) => b.damageDealt - a.damageDealt)[0];
  document.getElementById("resultMvp").innerHTML = `
    <div>🏆 優勝陣営：<b>${champ.skin.name}団</b>（${champ.score}${unit}）</div>
    <div>💥 キルリーダー：<b>${topKiller?.name || "-"}</b> (${topKiller?.kills || 0}キル) ／ 🔥 ダメージ王：<b>${topDmg?.name || "-"}</b></div>
    <div>🪙 獲得ポイント：<b>+${earned} pt</b>（合計 ${saveData.points} pt）</div>
    ${lostWeapons.length > 0 ? `<div style="color:#ff8fab;font-weight:900;margin-top:4px;">💥 使いすぎで消滅：<b>${lostWeapons.join("・")}</b>（試合時間の2/3以上使用したためなくなりました。ショップで買い直せます！）</div>` : ""}
  `;

  const tot = Math.max(0.1, v1 + v2);
  document.getElementById("resultWinner").textContent = win0 ? `CHAMPION!! ${s1.name}団 優勝！` : `${champ.skin.name}団の勝利！`;
  document.getElementById("resultTrophy").textContent = win0 ? "🏆" : "🥈";
  document.getElementById("judgeBar1").style.background = s1.accent;
  document.getElementById("judgeBar2").style.background = rivalRank.skin.accent;
  document.getElementById("judgeBar1").style.width = `${((v1 / tot) * 100).toFixed(1)}%`;
  document.getElementById("judgeBar2").style.width = `${((v2 / tot) * 100).toFixed(1)}%`;
  document.getElementById("judgePct1").textContent = label1;
  document.getElementById("judgePct2").textContent = label2;

  document.getElementById("resultStats").innerHTML = teamRanks
    .map((r, idx) => `<div style="display:flex;justify-content:space-between;color:${r.skin.accentLight}">
      <span><b>#${idx + 1} ${r.skin.name}団</b>${r.team === playerTeam ? " ★あなた" : ""}</span>
      <span>${config.rule === "relic_hunt" ? `遺跡 ${r.relic}pt` : config.rule === "coffee_milk" ? `牛乳 ${r.milk}本` : `トロッコ ${r.carts}本`} / ${r.kills}キル / 生存 ${r.alive}</span>
    </div>`).join("");
  resultOverlay.classList.remove("hidden");
}

function drawMiniMap() {
  const w = miniMapCanvas.width, h = miniMapCanvas.height;
  miniMapCtx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2;
  const toM = (val) => ((val + HALF_WORLD) / WORLD_SIZE) * w;

  // 陸（10世界）・空（7孤島）・地下（8世界）をミニマップに表示！（陸の世界の地下にいる時は地下マップ表示！）
  const showingUnderground = config.stageId === "underground_world" || (config.stageId === "land_world" && fighters[0]?.pos.y < -8);
  if (showingUnderground) {
    const stepDeg = 360 / 7;
    for (let i = 0; i < 7; i++) {
      const a0 = ((-105 + i * stepDeg) * Math.PI) / 180;
      const a1 = ((-105 + (i + 1) * stepDeg) * Math.PI) / 180;
      miniMapCtx.fillStyle = UNDERGROUND_BIOMES[i].color;
      miniMapCtx.globalAlpha = 0.65;
      miniMapCtx.beginPath(); miniMapCtx.moveTo(cx, cy); miniMapCtx.arc(cx, cy, w * 0.72, a0, a1); miniMapCtx.closePath(); miniMapCtx.fill();
    }
    miniMapCtx.globalAlpha = 0.88;
    miniMapCtx.fillStyle = "#3d6b4c";
    miniMapCtx.beginPath(); miniMapCtx.arc(cx, cy, (UNDERGROUND_CENTER_RADIUS / WORLD_SIZE) * w, 0, Math.PI * 2); miniMapCtx.fill();
    miniMapCtx.globalAlpha = 1.0;
    miniMapCtx.strokeStyle = "#ffe866"; miniMapCtx.lineWidth = 2.0;
    miniMapCtx.beginPath(); miniMapCtx.arc(toM(SUNSPRING_CENTER.x), toM(SUNSPRING_CENTER.z), (98 / WORLD_SIZE) * w, 0, Math.PI * 2); miniMapCtx.stroke();
    if (relicState.active) {
      for (const sh of relicState.shards) {
        miniMapCtx.fillStyle = "#56cfe1";
        miniMapCtx.fillRect(toM(sh.x) - 1, toM(sh.z) - 1, 2, 2);
      }
      for (const hm of relicState.hammers) {
        miniMapCtx.fillStyle = "#ffe866";
        miniMapCtx.beginPath(); miniMapCtx.arc(toM(hm.x), toM(hm.z), 3.4, 0, Math.PI * 2); miniMapCtx.fill();
      }
    }
  } else if (config.stageId === "sky_world") {
    miniMapCtx.fillStyle = "#5ba4d6";
    miniMapCtx.fillRect(0, 0, w, h);
    // 6本の虹の空中ブリッジ
    miniMapCtx.strokeStyle = "rgba(255,255,255,0.65)";
    miniMapCtx.lineWidth = 2.6;
    for (let i = 1; i < SKY_ISLANDS.length; i++) {
      miniMapCtx.beginPath();
      miniMapCtx.moveTo(toM(0), toM(0));
      miniMapCtx.lineTo(toM(SKY_ISLANDS[i].x), toM(SKY_ISLANDS[i].z));
      miniMapCtx.stroke();
    }
    // 7つの浮かぶ孤島（中央が神殿！）
    for (const isl of SKY_ISLANDS) {
      miniMapCtx.fillStyle = isl.color;
      miniMapCtx.beginPath();
      miniMapCtx.arc(toM(isl.x), toM(isl.z), (isl.r / WORLD_SIZE) * w, 0, Math.PI * 2);
      miniMapCtx.fill();
      miniMapCtx.strokeStyle = "rgba(255,255,255,0.75)";
      miniMapCtx.lineWidth = 1.2;
      miniMapCtx.stroke();
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const a0 = ((-100 + i * 40) * Math.PI) / 180;
      const a1 = ((-100 + (i + 1) * 40) * Math.PI) / 180;
      miniMapCtx.fillStyle = PUZZLE_BIOMES[i].color;
      miniMapCtx.globalAlpha = 0.55;
      miniMapCtx.beginPath(); miniMapCtx.moveTo(cx, cy); miniMapCtx.arc(cx, cy, w * 0.72, a0, a1); miniMapCtx.closePath(); miniMapCtx.fill();
    }
    miniMapCtx.globalAlpha = 0.8;
    miniMapCtx.fillStyle = "#8ba699";
    miniMapCtx.beginPath(); miniMapCtx.arc(cx, cy, (CENTER_RADIUS / WORLD_SIZE) * w, 0, Math.PI * 2); miniMapCtx.fill();
    miniMapCtx.globalAlpha = 1.0;
  }

  // 🕳️ 陸の世界 ⇔ 地下の世界 昇降ポータルをミニマップに表示！
  if (config.stageId === "land_world" && undergroundPortals.length > 0) {
    for (const pt of undergroundPortals) {
      miniMapCtx.fillStyle = showingUnderground ? "#ffe866" : "#56cfe1";
      miniMapCtx.beginPath(); miniMapCtx.arc(toM(pt.x), toM(pt.z), 4.0, 0, Math.PI * 2); miniMapCtx.fill();
      miniMapCtx.strokeStyle = "#ffffff"; miniMapCtx.lineWidth = 1.2; miniMapCtx.stroke();
    }
  }

  // 🏰 各陣営のホーム拠点をミニマップに表示！
  for (const base of teamBases) {
    miniMapCtx.fillStyle = base.color;
    miniMapCtx.fillRect(toM(base.x) - 4.5, toM(base.z) - 4.5, 9, 9);
    miniMapCtx.strokeStyle = "#ffffff"; miniMapCtx.lineWidth = 1.4;
    miniMapCtx.strokeRect(toM(base.x) - 4.5, toM(base.z) - 4.5, 9, 9);
  }

  // 🥛 空の世界：大きなビーカー＆コーヒー牛乳＆レアハンマーをミニマップに表示！
  if (milkState.active) {
    for (const bt of milkState.bottles) {
      miniMapCtx.fillStyle = "#c98b5b";
      miniMapCtx.fillRect(toM(bt.x) - 1.2, toM(bt.z) - 1.2, 2.4, 2.4);
    }
    for (const hm of milkState.hammers) {
      miniMapCtx.fillStyle = "#ffe866";
      miniMapCtx.beginPath(); miniMapCtx.arc(toM(hm.x), toM(hm.z), 3.6, 0, Math.PI * 2); miniMapCtx.fill();
    }
    for (const bk of milkState.beakers) {
      miniMapCtx.fillStyle = AXOLOTL_SKINS[bk.team].accent;
      miniMapCtx.strokeStyle = "#ffffff"; miniMapCtx.lineWidth = 1.5;
      miniMapCtx.beginPath(); miniMapCtx.arc(toM(bk.x), toM(bk.z), 5.2, 0, Math.PI * 2); miniMapCtx.fill(); miniMapCtx.stroke();
    }
  }

  // 🛤️ 最大18路線の超ロング線路＆トロッコ現在地をミニマップに表示！
  if (towerState.active) {
    for (const cart of towerState.carts) {
      miniMapCtx.strokeStyle = cart.hexStr;
      miniMapCtx.lineWidth = 1.3;
      miniMapCtx.beginPath();
      for (let i = 0; i <= 18; i++) {
        const p = cart.curve.getPoint(i / 18);
        if (i === 0) miniMapCtx.moveTo(toM(p.x), toM(p.z));
        else miniMapCtx.lineTo(toM(p.x), toM(p.z));
      }
      miniMapCtx.stroke();
      miniMapCtx.fillStyle = cart.completedBy !== -1 ? AXOLOTL_SKINS[cart.completedBy].accent : "#ffffff";
      miniMapCtx.beginPath();
      miniMapCtx.arc(toM(cart.x), toM(cart.z), 3.2, 0, Math.PI * 2);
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

  // 100人のファイター点（自分＝大黄・他は各ウーパー陣営カラー！）
  for (const f of fighters) {
    if (!f.alive) continue;
    miniMapCtx.fillStyle = f.isPlayer ? "#ffe866" : f.skin.accent;
    miniMapCtx.beginPath();
    miniMapCtx.arc(toM(f.pos.x), toM(f.pos.z), f.isPlayer ? 4.4 : 1.9, 0, Math.PI * 2);
    miniMapCtx.fill();
  }
}

function updateHud() {
  if (!fighters.length) return;
  const p1 = fighters[0];
  const playerTeam = p1.team;
  rosterT1.innerHTML = fighters.filter((f) => f.team === playerTeam).map((f) => `<div class="roster-chip ${f.alive ? "" : "dead"}" style="background:${f.skin.accent}">${f.shortTag}</div>`).join("");
  rosterT2.innerHTML = AXOLOTL_SKINS.map((sk, t) => {
    const sc = config.rule === "relic_hunt" ? relicState.teamPoints[t]
      : config.rule === "coffee_milk" ? Math.floor(milkState.teamMilk[t])
      : config.rule === "tower" ? towerState.teamScores[t]
      : fighters.filter((f) => f.team === t && f.alive).length;
    return `<div class="roster-chip" style="background:${sk.accent};width:auto;padding:0 6px;border-radius:10px;font-size:10px;">${sk.name.slice(0, 1)}:${sc}</div>`;
  }).join("");

  hudP1Name.textContent = `${p1.name} (${p1.weapon.name})`;

  hudP1Ammo.textContent = p1.reloading ? "RELOAD" : `${p1.ammo} / ${p1.weapon.magSize}`;
  hudP1Shield.style.width = `${(p1.shield / p1.maxShield) * 100}%`;
  hudP1Shield.classList.toggle("evo-purple", p1.maxShield >= 100 && p1.maxShield < 125);
  hudP1Shield.classList.toggle("evo-red", p1.maxShield >= 125);
  hudP1ShieldText.textContent = `${Math.ceil(p1.shield)} / ${p1.maxShield}`;
  hudP1Hp.style.width = `${(p1.hp / p1.maxHp) * 100}%`;
  hudP1HpText.textContent = p1.alive ? `${Math.ceil(p1.hp)} / ${p1.maxHp}` : (config.rule === "br" ? "ELIMINATED" : `復帰 ${p1.respawnTimer.toFixed(1)}s`);
  // 💀 やられたら画面の真ん中に「やられた！」と回復時間を大きく表示！
  if (state === "playing" && !p1.alive) {
    respawnOverlay.classList.remove("hidden");
    respawnBy.textContent = p1.killedByText || "敵にやられた！";
    respawnTimerText.textContent = config.rule === "br"
      ? "観戦中（バトロワは復帰なし）"
      : `回復まで あと ${Math.max(0, p1.respawnTimer).toFixed(1)} 秒`;
  } else {
    respawnOverlay.classList.add("hidden");
  }
  hudP1Sp.style.width = `${p1.special}%`;
  hudP1Sp.classList.toggle("ready", p1.special >= 100);
  const spMeta = SPECIALS[p1.weapon.specialId] || SPECIALS.fan;
  hudP1SpText.textContent = p1.special >= 100 ? `${spMeta.name} [Q]` : `${p1.spKills} / 6 キル`;

  const sec = Math.max(0, Math.ceil(matchTimer));
  hudTimer.textContent = `${Math.floor(sec / 60)}:${sec % 60 < 10 ? "0" : ""}${sec % 60}`;
  if (!customGLTFScene) hudStageName.textContent = getBiomeAt(p1.pos.x, p1.pos.z).name;

  if (config.rule === "br") {
    const a0 = fighters.filter((f) => f.team === playerTeam && f.alive).length;
    const aOther = fighters.filter((f) => f.team !== playerTeam && f.alive).length;
    const tot = Math.max(1, a0 + aOther);
    turfP1Bar.style.width = `${(a0 / tot) * 100}%`; turfP2Bar.style.width = `${(aOther / tot) * 100}%`;
    turfP1Text.textContent = `自陣営 ${a0}`; turfP2Text.textContent = `他4陣営 ${aOther}`;
    ringWarning.classList.toggle("hidden", !(p1.alive && Math.hypot(p1.pos.x, p1.pos.z) > ringState.radius));
  } else if (config.rule === "relic_hunt") {
    const myPt = relicState.teamPoints[playerTeam];
    const bestOther = Math.max(...relicState.teamPoints.filter((_, t) => t !== playerTeam));
    const tot = Math.max(1, myPt + bestOther);
    turfP1Bar.style.width = myPt + bestOther === 0 ? "50%" : `${(myPt / tot) * 100}%`;
    turfP2Bar.style.width = myPt + bestOther === 0 ? "50%" : `${(bestOther / tot) * 100}%`;
    turfP1Text.textContent = `自陣営 ${myPt} pt`;
    turfP2Text.textContent = `ライバル最大 ${bestOther} pt`;
    if (p1.carryingSpecialShard) hudModeTag.textContent = "✨ 特殊破片運搬中！光の泉へ(+10pt) ／ [G]で一旦落とす";
    else if (p1.carryingShard) hudModeTag.textContent = "🏺 破片運搬中！(撃てない) ／ [G]で一旦落とす";
    else if (p1.hasHammer) hudModeTag.textContent = "🔨 ハンマー所持！敵の台座から破片を盗め！";
    else hudModeTag.textContent = "🏺 遺跡の破片を集めて台座に置こう！";
    ringWarning.classList.add("hidden");
  } else if (config.rule === "coffee_milk") {
    const myMilk = Math.floor(milkState.teamMilk[playerTeam]);
    const bestOther = Math.floor(Math.max(...milkState.teamMilk.filter((_, t) => t !== playerTeam)));
    const tot = Math.max(1, myMilk + bestOther);
    turfP1Bar.style.width = myMilk + bestOther === 0 ? "50%" : `${(myMilk / tot) * 100}%`;
    turfP2Bar.style.width = myMilk + bestOther === 0 ? "50%" : `${(bestOther / tot) * 100}%`;
    turfP1Text.textContent = `自陣営 ${myMilk}本`;
    turfP2Text.textContent = `ライバル最大 ${bestOther}本`;
    if (p1.carryingMilk) hudModeTag.textContent = "🥛 牛乳運搬中！ビーカーへ ／ [G]で一旦落とす";
    else if (p1.hasHammer) hudModeTag.textContent = "🔨 ハンマー所持！敵のビーカーを壊せ！";
    else hudModeTag.textContent = "🥛 コーヒー牛乳を集めてビーカーへ！";
    ringWarning.classList.add("hidden");
  } else if (config.rule === "tower") {
    const myDone = towerState.teamScores[playerTeam];
    const bestOther = Math.max(...towerState.teamScores.filter((_, t) => t !== playerTeam));
    const tot = Math.max(1, myDone + bestOther);
    turfP1Bar.style.width = myDone + bestOther === 0 ? "50%" : `${(myDone / tot) * 100}%`;
    turfP2Bar.style.width = myDone + bestOther === 0 ? "50%" : `${(bestOther / tot) * 100}%`;
    turfP1Text.textContent = `自陣営 ${myDone}本`;
    turfP2Text.textContent = `ライバル最大 ${bestOther}本`;
    if (p1.pumpingCartIdx >= 0 && towerState.carts[p1.pumpingCartIdx]) {
      const c = towerState.carts[p1.pumpingCartIdx];
      hudModeTag.textContent = c.riderTeam === 99 ? "⚔️ 競合中！Spaceで降りて倒せ！" : `🚃 ${c.id + 1}号車 最遠ゴールへ！(Spaceで降りる)`;
    } else {
      const activeCount = towerState.carts.filter((c) => c.completedBy === -1).length;
      hudModeTag.textContent = `🚃 残りトロッコ ${activeCount}/${towerState.totalCarts}本`;
    }
    ringWarning.classList.add("hidden");
  } else {
    const k0 = fighters.filter((f) => f.team === playerTeam).reduce((s, f) => s + f.kills, 0);
    const kBest = Math.max(...[0, 1, 2, 3, 4].filter((t) => t !== playerTeam).map((t) => fighters.filter((f) => f.team === t).reduce((s, f) => s + f.kills, 0)));
    const tot = Math.max(1, k0 + kBest);
    turfP1Bar.style.width = `${(k0 / tot) * 100}%`; turfP2Bar.style.width = `${(kBest / tot) * 100}%`;
    turfP1Text.textContent = `自陣営 ${k0} キル`; turfP2Text.textContent = `ライバル最大 ${kBest} キル`;
    ringWarning.classList.add("hidden");
  }
  drawMiniMap();
}

// 🏔️ カメラが山・ピラミッド・トンネル石壁を絶対に貫通しないように押し出す！
function pushCameraOutOfMountains(pos, pad = 2.6) {
  if (pos.y < -8) return;
  const tun = getContainingTunnel(pos.x, pos.z, pos.y, 0.25);
  if (tun) {
    const safeLat = Math.max(1.0, tun.t.halfWidth - 1.5);
    if (tun.latDist > safeLat && tun.latDist > 0.001) {
      const ratio = safeLat / tun.latDist;
      pos.x = tun.px + (pos.x - tun.px) * ratio;
      pos.z = tun.pz + (pos.z - tun.pz) * ratio;
    }
    const clampedLat = Math.min(tun.latDist, safeLat);
    const maxCamY = 1.8 + Math.sqrt(Math.max(0, safeLat * safeLat - clampedLat * clampedLat)) - 0.9;
    if (pos.y > maxCamY) pos.y = maxCamY;
    return;
  }
  for (let pass = 0; pass < 2; pass++) {
    for (const m of mountainObstacles) {
      if (pos.y >= m.height + pad) continue;
      const dx = pos.x - m.x, dz = pos.z - m.z;
      const dist = Math.hypot(dx, dz);
      const baseR = m.radius * Math.max(0.18, 1 - Math.max(0, pos.y) / m.height);
      // 冠雪キャップの張り出しも含めて安全マージンを確保！
      const capBottom = m.height * 0.58;
      const capR = (pos.y >= capBottom && pos.y <= m.height)
        ? m.radius * 0.45 * (1 - (pos.y - capBottom) / Math.max(1, m.height * 0.42))
        : 0;
      const rAtY = Math.max(baseR, capR) + pad;
      if (dist < rAtY) {
        if (dist > 0.001) {
          pos.x = m.x + (dx / dist) * rAtY;
          pos.z = m.z + (dz / dist) * rAtY;
        } else {
          pos.y = m.height + pad;
        }
      }
    }
  }
}

// ===== 一人称（FPS）カメラ＆手元武器アニメ＆倒せる位置アイコン変化 =====
function updateCamera() {
  if (state === "title") {
    fpsRig.visible = false;
    const a = elapsed * 0.22;
    const isUgTitle = config.stageId === "underground_world";
    const isLandTitle = config.stageId === "land_world";
    const camR = isUgTitle ? 64 : isLandTitle ? 44 : 74;
    const camY = isUgTitle ? 13.5 + Math.sin(elapsed * 0.45) * 2.5 : isLandTitle ? 21 + Math.sin(elapsed * 0.45) * 4 : 26 + Math.sin(elapsed * 0.45) * 6;
    camera.position.set(Math.cos(a) * camR, camY, Math.sin(a) * camR);
    pushCameraOutOfMountains(camera.position, 4.5);
    camera.lookAt(0, isUgTitle ? 4.0 : 3.5, 0);
    return;
  }
  const p1 = fighters[0];
  if (!p1) return;

  p1.meshObj.root.visible = false;
  fpsRig.visible = p1.alive && p1.pumpingCartIdx < 0;
  if (fpsMilkMesh) fpsMilkMesh.visible = Boolean(p1.carryingMilk);
  if (fpsHammerMesh) fpsHammerMesh.visible = Boolean(p1.hasHammer);
  if (fpsShardMesh) fpsShardMesh.visible = Boolean(p1.carryingShard);
  if (fpsSpecialShardMesh) fpsSpecialShardMesh.visible = Boolean(p1.carryingSpecialShard);
  const holdingObj = p1.carryingMilk || p1.carryingShard || p1.carryingSpecialShard || p1.droneTimer > 0;
  for (const [wid, m] of Object.entries(fpsWeaponModels)) m.visible = !holdingObj && wid === p1.weapon.id;
  if (fpsWeaponModels.umbrella?.userData?.canopy) {
    fpsWeaponModels.umbrella.userData.canopy.visible = p1.umbrellaBrokenTimer <= 0;
  }

  const spd = Math.hypot(p1.vel.x, p1.vel.z);
  const walkBob = p1.onGround && spd > 0.6 && p1.slideTimer <= 0 ? Math.sin(elapsed * 12) * 0.08 : 0;
  const pumpBob = p1.pumpingCartIdx >= 0 && towerState.carts[p1.pumpingCartIdx]
    ? Math.sin(towerState.carts[p1.pumpingCartIdx].pumpPhase) * 0.16 : 0;
  const eyeH = (p1.slideTimer > 0 ? 1.15 : 1.98) + walkBob + pumpBob;

  camera.position.set(p1.pos.x, p1.pos.y + eyeH, p1.pos.z);
  pushCameraOutOfMountains(camera.position, 2.6);
  camera.rotation.y = p1.yaw;
  camera.rotation.x = p1.pitch;
  camera.rotation.z = 0;

  // Cキーで拡大ズーム（望遠3倍ズーム！）＆ライフル・散乱銃チャージ時にADSズーム！
  const isZooming = keys.has("KeyC");
  const targetFov = isZooming ? 24 : (p1.isCharging ? (p1.weapon.id === "sniper" ? 38 : 54) : 68);
  if (Math.abs(camera.fov - targetFov) > 0.1) {
    camera.fov += (targetFov - camera.fov) * 0.24;
    camera.updateProjectionMatrix();
  }

  // 手元武器の揺れ＆反動アニメ
  fpsRecoil *= 0.8;
  fpsRig.position.set(
    Math.cos(elapsed * 6) * (spd > 0.6 ? 0.015 : 0.003),
    Math.abs(Math.sin(elapsed * 6)) * (spd > 0.6 ? 0.018 : 0.003),
    fpsRecoil
  );
  fpsRig.rotation.x = fpsRecoil * 1.1;
  if (fpsDamageMarks.length === 2) {
    const r = p1.hp / Math.max(1, p1.maxHp);
    fpsDamageMarks[0].visible = r < 0.7;
    fpsDamageMarks[1].visible = r < 0.4;
  }

  crosshair.classList.toggle("ads", p1.isCharging);

  let inRange = false, canKill = false;
  if (state === "playing" && p1.alive) {
    const aimDir = new THREE.Vector3();
    camera.getWorldDirection(aimDir); aimDir.normalize();
    const origin = camera.position.clone();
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
    else if (e.code === "Digit5") fighters[0].switchWeapon("marker");
    else if (e.code === "Digit6") fighters[0].switchWeapon("umbrella");
    else if (e.code === "Digit7") fighters[0].switchWeapon("minigun");
    else if (e.code === "Digit8") fighters[0].switchWeapon("gluestick");
    else if (e.code === "KeyZ") useBattleItem("medkit");
    else if (e.code === "KeyX") useBattleItem("sp_charge");
    else if (e.code === "KeyV") useBattleItem("speed_soda");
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
    const sens = keys.has("KeyC") ? 0.4 : 1.0; // C拡大中はエイムしやすく感度を自動調整！
    fighters[0].yaw -= e.movementX * 0.0026 * sens;
    fighters[0].pitch = Math.max(-1.15, Math.min(1.15, fighters[0].pitch - e.movementY * 0.0022 * sens));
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
    if (config.stageId === "sky_world" && (config.rule === "tower" || config.rule === "relic_hunt")) {
      config.rule = "coffee_milk";
      document.querySelectorAll("#ruleGroup .choice-btn").forEach((x) => x.classList.toggle("active", x.dataset.rule === "coffee_milk"));
    } else if (config.stageId === "underground_world" && (config.rule === "tower" || config.rule === "coffee_milk")) {
      config.rule = "relic_hunt";
      document.querySelectorAll("#ruleGroup .choice-btn").forEach((x) => x.classList.toggle("active", x.dataset.rule === "relic_hunt"));
    } else if (config.stageId === "land_world" && (config.rule === "coffee_milk" || config.rule === "relic_hunt")) {
      config.rule = "tower";
      document.querySelectorAll("#ruleGroup .choice-btn").forEach((x) => x.classList.toggle("active", x.dataset.rule === "tower"));
    }
    buildOpenWorld();
    setupTitleDemo();
  }));

  document.querySelectorAll("#ruleGroup .choice-btn").forEach((b) => b.addEventListener("click", () => {
    config.rule = b.dataset.rule;
    document.querySelectorAll("#ruleGroup .choice-btn").forEach((x) => x.classList.toggle("active", x === b));
    if (config.rule === "coffee_milk" && config.stageId !== "sky_world") {
      config.stageId = "sky_world";
      stageDesc.textContent = MAP_META.sky_world.desc;
      document.querySelectorAll("#stageGroup .choice-btn").forEach((x) => x.classList.toggle("active", x.dataset.stage === "sky_world"));
      buildOpenWorld();
      setupTitleDemo();
    } else if (config.rule === "relic_hunt" && config.stageId !== "underground_world") {
      config.stageId = "underground_world";
      stageDesc.textContent = MAP_META.underground_world.desc;
      document.querySelectorAll("#stageGroup .choice-btn").forEach((x) => x.classList.toggle("active", x.dataset.stage === "underground_world"));
      buildOpenWorld();
      setupTitleDemo();
    } else if (config.rule === "tower" && config.stageId !== "land_world") {
      config.stageId = "land_world";
      stageDesc.textContent = MAP_META.land_world.desc;
      document.querySelectorAll("#stageGroup .choice-btn").forEach((x) => x.classList.toggle("active", x.dataset.stage === "land_world"));
      buildOpenWorld();
      setupTitleDemo();
    }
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
    const wid = b.dataset.w;
    if (!canUseWeapon(wid)) {
      window.soundFX?.uiClick();
      weaponSpec.textContent = `🔒 ${WEAPONS[wid].name} は未所持です！右下の「🛒 強化ショップ」から購入できます。`;
      return;
    }
    config.p1Weapon = wid;
    const w = WEAPONS[config.p1Weapon];
    weaponSpec.textContent = w.spec;
    const sp = SPECIALS[w.specialId] || SPECIALS.fan;
    specialSpec.textContent = `⚡ 選択中ブキのスペシャル：${sp.desc}`;
    refreshTitleWeaponButtons();
  }));
  refreshTitleWeaponButtons();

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
    state = "title"; document.exitPointerLock?.();
    [hud, killFeed, weaponBar, document.getElementById("battleItemBar"), crosshair, lockHint, miniMapCanvas, ringWarning, pauseOverlay, resultOverlay, respawnOverlay].forEach((e) => e?.classList.add("hidden"));
    hideBanner(); titleOverlay.classList.remove("hidden");
    refreshTitleWeaponButtons();
    setupTitleDemo();
    if (!window.soundFX?.muted) window.soundFX?.startTitleBgm();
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

  // 🛒 ショップ（上の5枠を削除し、購入した強化ギアはすべて戦いで自動発動！）
  const shopOverlay = document.getElementById("shopOverlay"), titlePoints = document.getElementById("titlePoints"), shopPoints = document.getElementById("shopPoints"), shopGrid = document.getElementById("shopGrid");
  function renderShop() {
    titlePoints.textContent = saveData.points;
    shopPoints.textContent = `${saveData.points} pt`;
    shopGrid.innerHTML = "";
    const addShopHeader = (text) => {
      const h = document.createElement("div");
      h.className = "shop-section-title";
      h.textContent = text;
      shopGrid.appendChild(h);
    };

    // ① 特殊ブキショップ（試合の2/3以上使用で消滅→ここで買い直し・ストック可能！）
    addShopHeader("🔫 特殊ブキ（試合時間の2/3以上使うと終了時に消滅・ここで買える！）");
    Object.values(WEAPONS).filter((w) => w.isSpecialWeapon).forEach((w) => {
      const stock = saveData.ownedWeapons?.[w.id] || 0;
      const price = w.shopPrice || 150;
      const card = document.createElement("div");
      card.className = "shop-item";
      card.innerHTML = `<div><div class="shop-item-title">${w.icon || "✨"} ${w.name} <span style="color:${stock > 0 ? "#85ffaa" : "#ff8fab"}">(所持${stock})</span></div><div class="shop-item-desc">${w.spec}</div></div><button class="mini-btn">購入 ${price}pt</button>`;
      card.querySelector("button").addEventListener("click", () => {
        if (saveData.points >= price) {
          saveData.points -= price;
          saveData.ownedWeapons[w.id] = stock + 1;
          persistSave();
          window.soundFX?.reloadDone();
          refreshTitleWeaponButtons();
          renderShop();
        } else {
          window.soundFX?.uiClick();
        }
      });
      shopGrid.appendChild(card);
    });

    // ② バトル用アイテム（戦い中に Z / X / V キーで使える！）
    addShopHeader("🎒 バトル用アイテム（戦い中に Z / X / V または画面クリックで使用！）");
    BATTLE_ITEM_CATALOG.forEach((it) => {
      const count = saveData.battleItems?.[it.id] || 0;
      const card = document.createElement("div");
      card.className = "shop-item";
      card.innerHTML = `<div><div class="shop-item-title">${it.icon} ${it.name} <span style="color:#8ae3ff">(所持${count})</span></div><div class="shop-item-desc">${it.desc}</div></div><button class="mini-btn">購入 ${it.price}pt</button>`;
      card.querySelector("button").addEventListener("click", () => {
        if (saveData.points >= it.price) {
          saveData.points -= it.price;
          saveData.battleItems[it.id] = count + 1;
          persistSave();
          window.soundFX?.reloadDone();
          renderShop();
        } else {
          window.soundFX?.uiClick();
        }
      });
      shopGrid.appendChild(card);
    });

    // ③ 強化ギア（購入するだけで戦いで自動的に発動！最大3段階まで重ね掛けOK）
    addShopHeader("⚙️ 強化ギア（買うだけで戦いで自動発動！）");
    UPGRADE_CATALOG.forEach((u) => {
      const owned = saveData.owned[u.id] || 0;
      const card = document.createElement("div");
      card.className = "shop-item";
      card.innerHTML = `<div><div class="shop-item-title">${u.name} ${owned > 0 ? `<span style="color:#85ffaa">(所持${owned}・発動中)</span>` : ""}</div><div class="shop-item-desc">${u.desc}</div></div><button class="mini-btn">購入 ${u.price}pt</button>`;
      card.querySelector("button").addEventListener("click", () => {
        if (saveData.points >= u.price) { saveData.points -= u.price; saveData.owned[u.id] = owned + 1; persistSave(); window.soundFX?.reloadDone(); renderShop(); }
        else { window.soundFX?.uiClick(); }
      });
      shopGrid.appendChild(card);
    });
  }
  document.getElementById("btnOpenShop").addEventListener("click", () => { renderShop(); shopOverlay.classList.remove("hidden"); });
  document.getElementById("btnCloseShop").addEventListener("click", () => shopOverlay.classList.add("hidden"));
  renderShop();

  // 📲 完全アプリ化（PWA Service Worker 登録 ＆ 1クリックアプリインストール！）
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  let deferredInstallPrompt = null;
  const btnInstallApp = document.getElementById("btnInstallApp");
  const isStandaloneApp = window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator.standalone === true || navigator.userAgent.includes("Electron");
  if (isStandaloneApp && btnInstallApp) btnInstallApp.classList.add("hidden");
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (btnInstallApp) {
      btnInstallApp.classList.remove("hidden");
      btnInstallApp.textContent = "📲 アプリとしてインストール";
    }
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (btnInstallApp) btnInstallApp.classList.add("hidden");
  });
  btnInstallApp?.addEventListener("click", async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const res = await deferredInstallPrompt.userChoice;
      if (res?.outcome === "accepted") btnInstallApp.classList.add("hidden");
      deferredInstallPrompt = null;
    } else {
      alert("ブラウザ右上のアドレスバーにある「インストール（＋／💻）」アイコン、またはメニューの「ホーム画面に追加／アプリとしてインストール」から単体アプリとして追加できます！");
    }
  });

  // 🌐 オンライン対戦ロビー（PeerJS WebRTC P2P）
  const onlineOverlay = document.getElementById("onlineOverlay");
  const hostRoomCode = document.getElementById("hostRoomCode");
  const btnCopyRoom = document.getElementById("btnCopyRoom");
  const joinRoomInput = document.getElementById("joinRoomInput");
  const onlineStatus = document.getElementById("onlineStatus");
  document.getElementById("btnOpenOnline")?.addEventListener("click", () => onlineOverlay?.classList.remove("hidden"));
  document.getElementById("btnCloseOnline")?.addEventListener("click", () => onlineOverlay?.classList.add("hidden"));
  document.getElementById("btnCreateRoom")?.addEventListener("click", () => createOnlineRoom(hostRoomCode, btnCopyRoom, onlineStatus));
  btnCopyRoom?.addEventListener("click", () => {
    navigator.clipboard?.writeText(hostRoomCode.textContent || "");
    onlineStatus.textContent = `📋 ルームID「${hostRoomCode.textContent}」をコピーしました！`;
  });
  document.getElementById("btnJoinRoom")?.addEventListener("click", () => joinOnlineRoom(joinRoomInput.value.trim().toUpperCase(), onlineStatus));
  document.getElementById("btnOnlineStart")?.addEventListener("click", () => {
    onlineOverlay?.classList.add("hidden");
    broadcastOnline({ type: "start", stageId: config.stageId, rule: config.rule, courseCount: config.courseCount });
    window.soundFX?.ensureContext();
    startMatch();
  });

  document.querySelectorAll("#titleOverlay button").forEach((btn) => btn.addEventListener("click", () => window.soundFX?.uiClick()));

  // 🔊 最初のクリック／キー入力で自動サウンド解禁＆タイトルBGM・バトロワ効果音スタート！
  let audioUnlocked = false;
  const btnTitleSound = document.getElementById("btnTitleSound");
  const syncSoundBtns = () => {
    const muted = Boolean(window.soundFX?.muted);
    if (btnTitleSound) btnTitleSound.textContent = muted ? "🔇 サウンド OFF" : "🔊 サウンド ON";
    document.getElementById("btnMute").textContent = muted ? "🔇" : "🔊";
  };
  const unlockAudioOnce = () => {
    if (audioUnlocked) return;
    audioUnlocked = true;
    window.soundFX?.ensureContext();
    if (!window.soundFX?.muted) {
      if (state === "title") window.soundFX?.startTitleBgm();
      else window.soundFX?.startBgm();
    }
    syncSoundBtns();
  };
  window.addEventListener("pointerdown", unlockAudioOnce, { once: true });
  window.addEventListener("keydown", unlockAudioOnce, { once: true });

  btnTitleSound?.addEventListener("click", () => {
    window.soundFX?.ensureContext();
    if (!audioUnlocked) {
      audioUnlocked = true;
      if (window.soundFX?.muted) window.soundFX.toggleMute();
      window.soundFX?.startTitleBgm();
    } else {
      const muted = window.soundFX?.toggleMute();
      if (!muted) window.soundFX?.startTitleBgm();
    }
    syncSoundBtns();
  });

  // 👁️ 背景のバトロワを全画面でじっくり観戦できる切替ボタン！
  const btnToggleBgView = document.getElementById("btnToggleBgView");
  const btnRestoreMenu = document.getElementById("btnRestoreMenu");
  btnToggleBgView?.addEventListener("click", () => {
    titleOverlay.classList.add("bg-preview");
    btnRestoreMenu?.classList.remove("hidden");
  });
  btnRestoreMenu?.addEventListener("click", () => {
    titleOverlay.classList.remove("bg-preview");
    btnRestoreMenu?.classList.add("hidden");
  });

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

// ===== 🌐 PeerJS WebRTC P2P オンライン対戦 =====
const onlineState = { peer: null, conns: new Map(), remotes: new Map(), roomId: null, syncCd: 0 };

function handleOnlineData(peerId, data) {
  if (!data || typeof data !== "object") return;
  if (data.type === "start") {
    config.stageId = data.stageId || config.stageId;
    config.rule = data.rule || config.rule;
    config.courseCount = data.courseCount || config.courseCount;
    document.getElementById("onlineOverlay")?.classList.add("hidden");
    startMatch();
  } else if (data.type === "state" && state === "playing") {
    let rm = onlineState.remotes.get(peerId);
    if (!rm) {
      const sk = AXOLOTL_SKINS[data.skinIdx % AXOLOTL_SKINS.length] || AXOLOTL_SKINS[0];
      const meshObj = createAxolotlMesh(sk, false, false);
      scene.add(meshObj.root);
      rm = { meshObj, skinIdx: data.skinIdx, team: data.team };
      onlineState.remotes.set(peerId, rm);
    }
    rm.meshObj.root.visible = Boolean(data.alive);
    rm.meshObj.root.position.set(data.x, data.y, data.z);
    rm.meshObj.root.rotation.y = data.yaw + Math.PI;
    for (const [k, m] of Object.entries(rm.meshObj.gunModels)) m.visible = k === data.wId;
  } else if (data.type === "shoot" && state === "playing") {
    const origin = new THREE.Vector3(data.ox, data.oy, data.oz);
    const dir = new THREE.Vector3(data.dx, data.dy, data.dz).normalize();
    const w = WEAPONS[data.wId] || WEAPONS.ar;
    const sk = AXOLOTL_SKINS[data.skinIdx % AXOLOTL_SKINS.length] || AXOLOTL_SKINS[0];
    const mesh = createBulletMesh(w.id, sk.accentHex);
    mesh.position.copy(origin);
    scene.add(mesh);
    bullets3D.push({
      owner: fighters[0], team: data.team, pos: origin, vel: dir.multiplyScalar(w.speed),
      traveled: 0, maxDist: w.maxDist, damage: w.damage, isCrit: false, gravity: w.gravity, mesh,
    });
  }
}

function attachOnlineConn(conn, statusEl) {
  conn.on("open", () => {
    onlineState.conns.set(conn.peer, conn);
    if (statusEl) statusEl.textContent = `✅ 接続中！（参加プレイヤー：${onlineState.conns.size + 1}人）`;
  });
  conn.on("data", (d) => handleOnlineData(conn.peer, d));
  conn.on("close", () => {
    onlineState.conns.delete(conn.peer);
    const rm = onlineState.remotes.get(conn.peer);
    if (rm) { scene.remove(rm.meshObj.root); onlineState.remotes.delete(conn.peer); }
    if (statusEl) statusEl.textContent = `🌐 接続中（${onlineState.conns.size + 1}人）`;
  });
}

function broadcastOnline(msg) {
  for (const conn of onlineState.conns.values()) {
    if (conn.open) try { conn.send(msg); } catch {}
  }
}

function createOnlineRoom(codeEl, copyBtn, statusEl) {
  if (typeof window.Peer !== "function") { statusEl.textContent = "❌ オンライン通信ライブラリ読込中…少し待って再試行してください"; return; }
  const code = `AXO-${Math.floor(1000 + Math.random() * 9000)}`;
  statusEl.textContent = "⏳ ルームを作成中...";
  if (onlineState.peer) try { onlineState.peer.destroy(); } catch {}
  const peer = new window.Peer(code);
  onlineState.peer = peer;
  peer.on("open", (id) => {
    onlineState.roomId = id;
    codeEl.textContent = id;
    copyBtn?.classList.remove("hidden");
    statusEl.textContent = `✅ ルーム「${id}」作成完了！友達の参加を待っています…`;
  });
  peer.on("connection", (conn) => attachOnlineConn(conn, statusEl));
  peer.on("error", (err) => { statusEl.textContent = `⚠️ 接続エラー: ${err.type || err.message}`; });
}

function joinOnlineRoom(roomCode, statusEl) {
  if (!roomCode) { statusEl.textContent = "⚠️ ルームID（例: AXO-1234）を入力してください"; return; }
  if (typeof window.Peer !== "function") { statusEl.textContent = "❌ オンライン通信ライブラリ読込中…"; return; }
  statusEl.textContent = `⏳ 「${roomCode}」へ接続中...`;
  if (onlineState.peer) try { onlineState.peer.destroy(); } catch {}
  const peer = new window.Peer();
  onlineState.peer = peer;
  peer.on("open", () => {
    const conn = peer.connect(roomCode, { reliable: false });
    attachOnlineConn(conn, statusEl);
  });
  peer.on("error", (err) => { statusEl.textContent = `⚠️ 参加エラー: ${err.type || err.message}`; });
}

// ===== 🎬 タイトル背景：ライブ・バトロワ観戦デモ（1チーム10人×5陣営＝合計50人！） =====
const titleDemoGroup = new THREE.Group();
scene.add(titleDemoGroup);
let demoFighters = [], demoBullets = [], demoBeams = [], demoRingMesh = null, demoRingRadius = 82, demoSfxCd = 0;

function clearTitleDemo() {
  while (titleDemoGroup.children.length > 0) titleDemoGroup.remove(titleDemoGroup.children[0]);
  demoFighters = []; demoBullets = []; demoBeams = []; demoRingMesh = null;
}

function getDemoGroundY(x, z) {
  let gy = 0;
  for (const sb of stageBoxes) {
    if (sb.walkable === false || sb.box.min.y < -4 || sb.topY > 14) continue;
    const b = sb.box;
    if (x >= b.min.x - 0.5 && x <= b.max.x + 0.5 && z >= b.min.z - 0.5 && z <= b.max.z + 0.5) {
      if (sb.topY > gy) gy = sb.topY;
    }
  }
  return gy;
}

function pushDemoOutOfObstacles(pos, prevX, prevZ) {
  // 🏔️ 山・ピラミッドに埋まらないように押し出す
  if (!isInsideTunnel(pos.x, pos.z, pos.y)) {
    for (const m of mountainObstacles) {
      const dx = pos.x - m.x, dz = pos.z - m.z;
      const dist = Math.hypot(dx, dz);
      const minR = m.radius + 1.8;
      if (dist < minR && dist > 0.001) {
        pos.x = m.x + (dx / dist) * minR;
        pos.z = m.z + (dz / dist) * minR;
      }
    }
  }
  // 🧱 壁・柱などの登れない障害物に埋まらないように戻す
  for (const sb of stageBoxes) {
    if (sb.walkable !== false || sb.box.min.y < -4) continue;
    const b = sb.box;
    if (pos.x > b.min.x - 0.8 && pos.x < b.max.x + 0.8 && pos.z > b.min.z - 0.8 && pos.z < b.max.z + 0.8) {
      pos.x = prevX;
      pos.z = prevZ;
      return true;
    }
  }
  return false;
}

function setupTitleDemo() {
  clearTitleDemo();
  const rGeo = new THREE.CylinderGeometry(1, 1, 24, 48, 1, true);
  const rMat = new THREE.MeshBasicMaterial({ color: 0xff2e55, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false });
  demoRingMesh = new THREE.Mesh(rGeo, rMat);
  demoRingMesh.position.y = 12;
  demoRingRadius = config.stageId === "land_world" ? 56 : 74;
  demoRingMesh.scale.set(demoRingRadius, 1, demoRingRadius);
  titleDemoGroup.add(demoRingMesh);

  // 1チーム10人 × 5種類 ＝ 合計50人のバトロワ！
  const wIds = ["ar", "shotgun", "sniper", "smg", "marker", "umbrella", "minigun", "gluestick"];
  const maxSpawnR = config.stageId === "land_world" ? 46 : 62;
  for (let i = 0; i < 50; i++) {
    const team = i % 5;
    const skin = AXOLOTL_SKINS[team];
    const m = createAxolotlMesh(skin, false, false);
    const wId = wIds[i % wIds.length];
    for (const [k, gm] of Object.entries(m.gunModels)) gm.visible = k === wId;
    const a = (i / 50) * Math.PI * 2;
    const r = 10 + (i % 6) * ((maxSpawnR - 10) / 5);
    const pos = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
    pushDemoOutOfObstacles(pos, 0, 0);
    pos.y = getDemoGroundY(pos.x, pos.z);
    m.root.position.copy(pos);
    titleDemoGroup.add(m.root);
    demoFighters.push({
      team, skin, wId, mesh: m, pos,
      yaw: a + Math.PI, velY: 0, strafe: i % 2 === 0 ? 1 : -1,
      fireCd: Math.random() * 1.1, jumpCd: 1 + Math.random() * 3,
    });
  }
}

function updateTitleDemo(dt) {
  if (!demoRingMesh) return;
  demoSfxCd = Math.max(0, demoSfxCd - dt);
  demoRingRadius -= 2.2 * dt;
  const maxR = config.stageId === "land_world" ? 56 : 74;
  if (demoRingRadius < 22) demoRingRadius = maxR;
  demoRingMesh.scale.set(demoRingRadius, 1, demoRingRadius);

  for (const df of demoFighters) {
    let target = null, bestD = Infinity;
    for (const o of demoFighters) {
      if (o.team === df.team) continue;
      const d = df.pos.distanceTo(o.pos);
      if (d < bestD) { bestD = d; target = o; }
    }
    const distC = Math.hypot(df.pos.x, df.pos.z);
    let mx = 0, mz = 0;
    if (distC > demoRingRadius - 5) {
      mx = -df.pos.x / distC; mz = -df.pos.z / distC;
    } else if (target) {
      const dx = target.pos.x - df.pos.x, dz = target.pos.z - df.pos.z;
      const d = Math.max(0.1, Math.hypot(dx, dz));
      df.yaw = Math.atan2(dx, dz);
      mx = (-dz / d) * df.strafe + (d > 22 ? dx / d * 0.6 : -dx / d * 0.4);
      mz = (dx / d) * df.strafe + (d > 22 ? dz / d * 0.6 : -dz / d * 0.4);
    }
    const prevX = df.pos.x, prevZ = df.pos.z;
    const ml = Math.hypot(mx, mz);
    if (ml > 0.01) { df.pos.x += (mx / ml) * 11 * dt; df.pos.z += (mz / ml) * 11 * dt; }
    if (pushDemoOutOfObstacles(df.pos, prevX, prevZ)) df.strafe *= -1;

    const groundY = getDemoGroundY(df.pos.x, df.pos.z);
    df.jumpCd -= dt;
    if (df.jumpCd <= 0 && df.pos.y <= groundY + 0.08) { df.velY = 8.5; df.jumpCd = 1.8 + Math.random() * 2.5; }
    df.velY -= 22 * dt;
    df.pos.y = Math.max(groundY, df.pos.y + df.velY * dt);
    if (df.pos.y <= groundY) df.velY = 0;

    df.mesh.root.position.copy(df.pos);
    df.mesh.root.rotation.y = df.yaw;
    const sq = Math.sin(elapsed * 11 + df.team) * 0.08;
    df.mesh.bodyGroup.scale.set(1 + sq, 1 - sq, 1 + sq);
    df.mesh.leftLeg.rotation.x = Math.sin(elapsed * 12) * 0.5;
    df.mesh.rightLeg.rotation.x = -Math.sin(elapsed * 12) * 0.5;

    df.fireCd -= dt;
    if (target && df.fireCd <= 0 && bestD < 58 && demoBullets.length < 70) {
      df.fireCd = df.wId === "sniper" ? 1.5 : df.wId === "shotgun" ? 0.95 : 0.35 + Math.random() * 0.25;
      const origin = df.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
      const dir = target.pos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(origin).normalize();
      if (df.wId === "sniper") {
        const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, bestD, 5), new THREE.MeshBasicMaterial({ color: df.skin.accentHex, transparent: true, opacity: 0.9 }));
        bm.position.copy(origin.clone().addScaledVector(dir, bestD / 2));
        bm.quaternion.setFromUnitVectors(UP_VEC, dir);
        titleDemoGroup.add(bm);
        demoBeams.push({ mesh: bm, life: 0.16 });
      } else {
        const bMesh = createBulletMesh(df.wId, df.skin.accentHex);
        bMesh.position.copy(origin);
        bMesh.quaternion.setFromUnitVectors(UP_VEC, dir);
        titleDemoGroup.add(bMesh);
        demoBullets.push({ pos: origin, vel: dir.multiplyScalar(55), life: 1.0, color: df.skin.accentHex, mesh: bMesh });
      }
    }
  }

  for (let i = demoBullets.length - 1; i >= 0; i--) {
    const b = demoBullets[i]; b.life -= dt;
    b.pos.addScaledVector(b.vel, dt); b.mesh.position.copy(b.pos);
    if (b.life <= 0) {
      spawn3DSplash(b.pos, b.color, 3);
      titleDemoGroup.remove(b.mesh); demoBullets.splice(i, 1);
    }
  }
  for (let i = demoBeams.length - 1; i >= 0; i--) {
    const l = demoBeams[i]; l.life -= dt; l.mesh.material.opacity = Math.max(0, l.life / 0.16);
    if (l.life <= 0) { titleDemoGroup.remove(l.mesh); demoBeams.splice(i, 1); }
  }
}

// ===== メインループ =====
buildOpenWorld();
setupUI();
setupTitleDemo();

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

  if (state === "title") {
    updateTitleDemo(dt);
    for (let i = splashes3D.length - 1; i >= 0; i--) {
      const s = splashes3D[i]; s.life -= dt; s.vel.y -= 22 * dt; s.mesh.position.addScaledVector(s.vel, dt);
      if (s.life <= 0) { scene.remove(s.mesh); splashes3D.splice(i, 1); }
    }
  } else if (state === "intro") {
    stateTimer -= dt;
    if (stateTimer <= 0.45 && bannerMain.textContent === "DROP IN!!") { showBanner("BATTLE START!", "GO!!"); window.soundFX?.countdown(true); }
    if (stateTimer <= 0) { state = "playing"; hideBanner(); }
  } else if (state === "playing") {
    matchTimer -= dt;
    matchElapsed += dt;
    if (fighters[0]) {
      const curW = fighters[0].weapon.id;
      playerWeaponUseTime[curW] = (playerWeaponUseTime[curW] || 0) + dt;
      if (config.stageId === "land_world") {
        const isUg = fighters[0].pos.y < -8;
        hemiLight.intensity = isUg ? 1.75 : 1.15;
      }
    }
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
        if (Math.hypot(f.pos.x - sb.x, f.pos.z - sb.z) < 2.6 && Math.abs(f.pos.y - (sb.y || 0)) < 4.0) {
          sb.cooldown = 18.0; sb.lid.visible = false;
          f.shield = f.maxShield; f.hp = Math.min(f.maxHp, f.hp + 45);
          if (f.isPlayer) { window.soundFX?.chargeReady(); showTempBanner("📦 サプライビン開封！", "シールド全回復 / HP+45"); }
          break;
        }
      }
    }

    // 🏰 自陣営のホーム拠点に入るとHP＆シールド＆弾薬が自動回復！
    for (const base of teamBases) {
      for (const f of fighters) {
        if (!f.alive || f.team !== base.team) continue;
        if (Math.hypot(f.pos.x - base.x, f.pos.z - base.z) < base.radius && Math.abs(f.pos.y - base.y) < 4.5) {
          f.hp = Math.min(f.maxHp, f.hp + 18 * dt);
          f.shield = Math.min(f.maxShield, f.shield + 22 * dt);
          if (!f.reloading && f.ammo < f.weapon.magSize) f.ammo = f.weapon.magSize;
        }
      }
    }

    for (const f of fighters) f.update(dt);
    updateTower(dt);
    updateCoffeeMilk(dt);
    updateRelicHunt(dt);
    if (onlineState.conns.size > 0 && fighters[0]) {
      onlineState.syncCd -= dt;
      if (onlineState.syncCd <= 0) {
        onlineState.syncCd = 0.05;
        const p1 = fighters[0];
        broadcastOnline({
          type: "state", x: p1.pos.x, y: p1.pos.y, z: p1.pos.z, yaw: p1.yaw,
          wId: p1.weapon.id, skinIdx: config.p1Skin, team: p1.team, alive: p1.alive, hp: p1.hp,
        });
      }
    }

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
        if (wHits.length > 0) { spawn3DSplash(wHits[0].point, b.isPermanentInk ? 0x11131c : 0xffe866, b.isPermanentInk ? 6 : 3); hit = true; }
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
            spawn3DSplash(closest, b.isPermanentInk ? 0x11131c : b.owner.skin.accentHex, b.isPermanentInk ? 8 : 6);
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
      // トロッコ乗車中 (pumpingCartIdx >= 0) は毒ガス弾の効果を受けない！
      for (const f of fighters) if (f.alive && f.team !== pp.team && f.pumpingCartIdx < 0 && Math.hypot(f.pos.x - pp.x, f.pos.z - pp.z) < pp.radius) { f.poisonedTimer = Math.max(f.poisonedTimer, 3.5); f.poisonAttacker = pp.owner; }
      if (pp.life <= 0) { scene.remove(pp.mesh); poisonPools3D.splice(i, 1); }
    }
    for (let i = gluePools3D.length - 1; i >= 0; i--) {
      const gp = gluePools3D[i]; gp.life -= dt;
      if (gp.life <= 0) { scene.remove(gp.mesh); gluePools3D.splice(i, 1); }
    }
    for (let i = sushis3D.length - 1; i >= 0; i--) {
      const su = sushis3D[i]; su.life -= dt; su.pos.addScaledVector(su.dir, su.speed * dt); su.mesh.position.copy(su.pos);
      let hitMountain = false;
      if (!isInsideTunnel(su.pos.x, su.pos.z, su.pos.y)) {
        for (const m of mountainObstacles) {
          if (Math.hypot(su.pos.x - m.x, su.pos.z - m.z) < m.radius) { hitMountain = true; break; }
        }
      }
      for (const f of fighters) {
        if (f.alive && f.team !== su.team && !su.hitIds.has(f.id) && Math.hypot(f.pos.x - su.pos.x, f.pos.z - su.pos.z) < 2.1) {
          su.hitIds.add(f.id); // 弱体化：1個のお寿司につき1回のみ28ダメージ！
          f.takeDamage(28, su.owner, false);
          f.pos.addScaledVector(su.dir, 1.8);
        }
      }
      if (hitMountain || su.life <= 0 || Math.abs(su.pos.x) > HALF_WORLD || Math.abs(su.pos.z) > HALF_WORLD) { scene.remove(su.mesh); sushis3D.splice(i, 1); }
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
