(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const ARENA = { left: 24, top: 102, right: W - 24, bottom: H - 22 };

  // オフスクリーン・インクレイヤー＆塗り判定グリッド
  const inkCanvas = document.createElement("canvas");
  inkCanvas.width = W;
  inkCanvas.height = H;
  const inkCtx = inkCanvas.getContext("2d");
  const CELL = 16;
  const GRID_W = Math.ceil(W / CELL);
  const GRID_H = Math.ceil(H / CELL);
  let inkGrid = new Uint8Array(GRID_W * GRID_H);
  let turfCounts = [0, 0];
  let paintableCells = 1;

  // ===== ゆるキャラ・ウーパールーパー スキン（チームカラー） =====
  const AXOLOTL_SKINS = [
    {
      id: "mochi_pink",
      name: "ネオンピンク",
      body: "#ffe0ec",
      belly: "#fff5f9",
      gill: "#ff4f94",
      cheek: "#ff75a8",
      ink: "#ff3385",
      inkLight: "#ff7eb3",
      accessory: "headband",
    },
    {
      id: "lime_gold",
      name: "ライムグリーン",
      body: "#fff2a8",
      belly: "#fffbe0",
      gill: "#ff9933",
      cheek: "#ffad5c",
      ink: "#32eb68",
      inkLight: "#85ffaa",
      accessory: "goggles",
    },
    {
      id: "soda_cyan",
      name: "サイバーシアン",
      body: "#ccf7ff",
      belly: "#f0fdff",
      gill: "#00b4d8",
      cheek: "#5ce1ff",
      ink: "#00ccff",
      inkLight: "#7ee8ff",
      accessory: "cap",
    },
    {
      id: "berry_purple",
      name: "バイオレット",
      body: "#ead9ff",
      belly: "#f8f0ff",
      gill: "#9b5de5",
      cheek: "#c77dff",
      ink: "#b347ff",
      inkLight: "#d99bff",
      accessory: "ribbon",
    },
    {
      id: "sunset_orange",
      name: "サンセットオレンジ",
      body: "#ffe4c4",
      belly: "#fff6eb",
      gill: "#ff6b35",
      cheek: "#ff8559",
      ink: "#ff7714",
      inkLight: "#ffb273",
      accessory: "headphones",
    },
  ];

  // ===== 4種の本格ブキ =====
  const WEAPONS = {
    ar: {
      id: "ar",
      name: "シューターAR",
      fireRate: 0.12,
      damage: 15,
      speed: 890,
      radius: 4.8,
      spread: 0.055,
      adsSpread: 0.015,
      count: 1,
      magSize: 28,
      reloadTime: 1.25,
      inkCost: 1.9,
      inkRadius: 23,
      moveMult: 1.0,
      recoil: 5,
      range: 0.85,
      tracerLen: 26,
      laser: false,
    },
    shotgun: {
      id: "shotgun",
      name: "スプラ散弾",
      fireRate: 0.65,
      damage: 10,
      speed: 750,
      radius: 4.6,
      spread: 0.36,
      adsSpread: 0.22,
      count: 7,
      magSize: 6,
      reloadTime: 1.5,
      inkCost: 9.5,
      inkRadius: 27,
      moveMult: 0.96,
      recoil: 10,
      range: 0.44,
      tracerLen: 18,
      laser: false,
    },
    sniper: {
      id: "sniper",
      name: "チャージャー狙撃",
      fireRate: 0.82,
      damage: 48,
      speed: 1420,
      radius: 5.4,
      spread: 0.02,
      adsSpread: 0.002,
      count: 1,
      magSize: 5,
      reloadTime: 1.65,
      inkCost: 12,
      inkRadius: 30,
      moveMult: 0.92,
      recoil: 12,
      range: 1.25,
      tracerLen: 56,
      laser: true,
    },
    smg: {
      id: "smg",
      name: "マニューバーSMG",
      fireRate: 0.072,
      damage: 9,
      speed: 800,
      radius: 4.2,
      spread: 0.13,
      adsSpread: 0.055,
      count: 1,
      magSize: 36,
      reloadTime: 1.1,
      inkCost: 1.35,
      inkRadius: 20,
      moveMult: 1.1,
      recoil: 3.5,
      range: 0.68,
      tracerLen: 18,
      laser: false,
    },
  };

  // ===== スプラトゥーン風3ステージ =====
  const STAGES = [
    {
      name: "BASS SKATEPARK",
      floorColor: "#282f40",
      gridColor: "rgba(255, 255, 255, 0.045)",
      spawns: [
        { x: 92, y: 395 },
        { x: W - 92, y: 395 },
      ],
      obstacles: [
        { x: 265, y: 190, w: 92, h: 120, style: "ramp", color: "#ff5e7e", tag: "BASS" },
        { x: W - 357, y: 470, w: 92, h: 120, style: "ramp", color: "#42d9c8", tag: "INK!" },
        { x: 265, y: 515, w: 140, h: 50, style: "block", color: "#ffb703", tag: ">>>" },
        { x: W - 405, y: 220, w: 140, h: 50, style: "block", color: "#8338ec", tag: "<<<" },
      ],
      highGrounds: [{ x: 495, y: 305, w: 210, h: 180, label: "CENTER HIGH" }],
      grates: [
        { x: 545, y: 150, w: 110, h: 80 },
        { x: 545, y: 550, w: 110, h: 80 },
      ],
      jumpPads: [
        { x: 165, y: 175, tx: 540, ty: 395 },
        { x: W - 165, y: 605, tx: 660, ty: 395 },
      ],
    },
    {
      name: "PORT AXOLOTL",
      floorColor: "#242e3b",
      gridColor: "rgba(255, 255, 255, 0.045)",
      spawns: [
        { x: 92, y: 395 },
        { x: W - 92, y: 395 },
      ],
      obstacles: [
        { x: 335, y: 225, w: 155, h: 56, style: "container", color: "#e63946", tag: "AXO-01" },
        { x: W - 490, y: 505, w: 155, h: 56, style: "container", color: "#2a9d8f", tag: "AXO-02" },
        { x: 335, y: 505, w: 155, h: 56, style: "container", color: "#f4a261", tag: "CARGO" },
        { x: W - 490, y: 225, w: 155, h: 56, style: "container", color: "#457b9d", tag: "PORT" },
        { x: W / 2 - 28, y: 355, w: 56, h: 84, style: "block", color: "#e9c46a", tag: "!" },
      ],
      highGrounds: [
        { x: 160, y: 325, w: 96, h: 145, label: "DECK" },
        { x: W - 256, y: 325, w: 96, h: 145, label: "DECK" },
      ],
      grates: [
        { x: 515, y: 235, w: 170, h: 56 },
        { x: 515, y: 495, w: 170, h: 56 },
      ],
      jumpPads: [
        { x: 205, y: 600, tx: 600, ty: 520 },
        { x: W - 205, y: 185, tx: 600, ty: 262 },
      ],
    },
    {
      name: "INK MUSEUM",
      floorColor: "#2b283b",
      gridColor: "rgba(255, 255, 255, 0.05)",
      spawns: [
        { x: 92, y: 395 },
        { x: W - 92, y: 395 },
      ],
      obstacles: [
        { x: 490, y: 195, w: 220, h: 40, style: "gallery", color: "#ff70a6", tag: "ART" },
        { x: 490, y: 555, w: 220, h: 40, style: "gallery", color: "#70d6ff", tag: "POP" },
        { x: 305, y: 335, w: 60, h: 120, style: "gallery", color: "#ffd670", tag: "MUSEUM" },
        { x: W - 365, y: 335, w: 60, h: 120, style: "gallery", color: "#b8f2e6", tag: "MUSEUM" },
      ],
      highGrounds: [
        { x: 170, y: 165, w: 105, h: 95, label: "STAGE" },
        { x: W - 275, y: 530, w: 105, h: 95, label: "STAGE" },
      ],
      grates: [{ x: 505, y: 325, w: 190, h: 140 }],
      jumpPads: [
        { x: 215, y: 590, tx: 600, ty: 395 },
        { x: W - 215, y: 195, tx: 600, ty: 395 },
      ],
    },
  ];

  // ===== DOM参照 =====
  const hud = document.getElementById("hud");
  const weaponBar = document.getElementById("weaponBar");
  const killFeed = document.getElementById("killFeed");
  const titleOverlay = document.getElementById("titleOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const resultOverlay = document.getElementById("resultOverlay");
  const roundBanner = document.getElementById("roundBanner");
  const bannerSub = document.getElementById("bannerSub");
  const bannerMain = document.getElementById("bannerMain");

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

  const difficultySection = document.getElementById("difficultySection");
  const controlsGuide = document.getElementById("controlsGuide");
  const btnMute = document.getElementById("btnMute");
  const btnPause = document.getElementById("btnPause");

  // ===== ゲーム設定＆状態 =====
  const config = {
    mode: "turf3v3", // 'turf3v3' | 'duel1v1' | 'pvp'
    difficulty: "normal",
    p1Skin: 0,
    p2Skin: 1,
    p1Weapon: "ar",
    stageIndex: 0,
  };

  let state = "title"; // 'title' | 'intro' | 'playing' | 'paused' | 'finish' | 'result'
  let time = 0;
  let matchTimer = 90;
  let urgentTriggered = false;
  let stateTimer = 0;
  let screenShake = 0;
  let damageFlash = 0;
  let hitMarkerTimer = 0;
  let hitMarkerCrit = false;

  let fighters = [];
  let bullets = [];
  let bombs = [];
  let beams = [];
  let shells = [];
  let particles = [];
  let floatingTexts = [];
  let killFeedItems = [];

  const keys = new Set();
  const mouse = { x: W / 2, y: H / 2, down: false, rightDown: false };

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  const rand = (min, max) => min + Math.random() * (max - min);
  const lerpAngle = (a, b, t) => {
    let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + diff * t;
  };

  function pointInAnyRect(px, py, rects) {
    for (const r of rects) {
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return true;
    }
    return false;
  }

  // ===== インク塗りシステム =====
  function resetInkLayer() {
    inkCtx.clearRect(0, 0, W, H);
    inkGrid.fill(0);
    turfCounts = [0, 0];

    const st = STAGES[config.stageIndex];
    paintableCells = 0;
    for (let gy = 0; gy < GRID_H; gy++) {
      for (let gx = 0; gx < GRID_W; gx++) {
        const px = gx * CELL + CELL * 0.5;
        const py = gy * CELL + CELL * 0.5;
        if (px < ARENA.left || px > ARENA.right || py < ARENA.top || py > ARENA.bottom) continue;
        if (pointInAnyRect(px, py, st.obstacles) || pointInAnyRect(px, py, st.grates)) continue;
        paintableCells++;
      }
    }
    paintableCells = Math.max(1, paintableCells);
  }

  function paintInk(x, y, radius, teamIndex, color, painter = null) {
    const st = STAGES[config.stageIndex];
    const teamVal = teamIndex + 1;

    inkCtx.save();
    inkCtx.beginPath();
    inkCtx.rect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
    inkCtx.clip();

    inkCtx.fillStyle = color;
    inkCtx.beginPath();
    inkCtx.arc(x, y, radius * 0.86, 0, Math.PI * 2);
    inkCtx.fill();

    // スプラトゥーン風ランダム飛沫
    const blobs = Math.min(8, Math.max(3, Math.floor(radius / 6)));
    for (let i = 0; i < blobs; i++) {
      const a = rand(0, Math.PI * 2);
      const d = rand(radius * 0.45, radius * 1.2);
      const br = rand(radius * 0.16, radius * 0.36);
      inkCtx.beginPath();
      inkCtx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, br, 0, Math.PI * 2);
      inkCtx.fill();
    }

    inkCtx.globalCompositeOperation = "destination-out";
    for (const ob of st.obstacles) inkCtx.fillRect(ob.x, ob.y, ob.w, ob.h);
    for (const gr of st.grates) inkCtx.fillRect(gr.x, gr.y, gr.w, gr.h);
    inkCtx.restore();

    // グリッド塗り判定＆スペシャルゲージ加算
    const minGx = clamp(Math.floor((x - radius) / CELL), 0, GRID_W - 1);
    const maxGx = clamp(Math.floor((x + radius) / CELL), 0, GRID_W - 1);
    const minGy = clamp(Math.floor((y - radius) / CELL), 0, GRID_H - 1);
    const maxGy = clamp(Math.floor((y + radius) / CELL), 0, GRID_H - 1);
    const r2 = radius * radius;
    let newlyPainted = 0;

    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        const px = gx * CELL + CELL * 0.5;
        const py = gy * CELL + CELL * 0.5;
        if (px < ARENA.left || px > ARENA.right || py < ARENA.top || py > ARENA.bottom) continue;
        if ((px - x) * (px - x) + (py - y) * (py - y) > r2) continue;
        if (pointInAnyRect(px, py, st.obstacles) || pointInAnyRect(px, py, st.grates)) continue;

        const idx = gy * GRID_W + gx;
        const prev = inkGrid[idx];
        if (prev !== teamVal) {
          if (prev === 1) turfCounts[0]--;
          else if (prev === 2) turfCounts[1]--;
          inkGrid[idx] = teamVal;
          turfCounts[teamIndex]++;
          newlyPainted++;
        }
      }
    }

    if (painter && newlyPainted > 0) {
      painter.painted += newlyPainted;
      painter.special = Math.min(100, painter.special + newlyPainted * 0.42);
    }
  }

  function getInkAt(x, y) {
    const gx = clamp(Math.floor(x / CELL), 0, GRID_W - 1);
    const gy = clamp(Math.floor(y / CELL), 0, GRID_H - 1);
    return inkGrid[gy * GRID_W + gx]; // 0:なし, 1:Team0, 2:Team1
  }

  // ===== ファイター（ゆるキャラ・ウーパールーパー）クラス =====
  class Axolotl {
    constructor({ id, team, name, shortTag, control, skin, weaponId, spawnX, spawnY }) {
      this.id = id;
      this.team = team; // 0 or 1
      this.name = name;
      this.shortTag = shortTag;
      this.control = control; // 'p1' | 'p2' | 'ai'
      this.skin = skin;
      this.spawnX = spawnX;
      this.spawnY = spawnY;

      this.x = spawnX;
      this.y = spawnY;
      this.vx = 0;
      this.vy = 0;
      this.radius = 20;
      this.angle = team === 0 ? 0 : Math.PI;
      this.swimPhase = rand(0, Math.PI * 2);

      this.maxHp = 100;
      this.hp = 100;
      this.ink = 100;
      this.special = 0;
      this.alive = true;
      this.respawnTimer = 0;
      this.invulnTimer = 1.2;

      this.weapon = WEAPONS[weaponId] || WEAPONS.ar;
      this.ammo = this.weapon.magSize;
      this.reloading = false;
      this.reloadTimer = 0;
      this.fireCooldown = 0;
      this.shootAnimTimer = 0;
      this.isADS = false;

      // スプラトゥーン風：インク潜伏泳ぎ＆スライド回避
      this.isSubmerged = false;
      this.rollCooldown = 0;
      this.rollTimer = 0;
      this.rollDirX = 1;
      this.rollDirY = 0;
      this.bombCooldown = 0;

      // ジャンプパッド
      this.jumpTimer = 0;
      this.jumpDuration = 0.52;
      this.jumpStartX = spawnX;
      this.jumpStartY = spawnY;
      this.jumpTargetX = spawnX;
      this.jumpTargetY = spawnY;
      this.jumpPadCd = 0;

      this.hurtTimer = 0;
      this.timeSinceHit = 0;
      this.enemyInkTick = 0;
      this.recoil = 0;
      this.afterimages = [];

      // 統計
      this.kills = 0;
      this.deaths = 0;
      this.painted = 0;

      // AI用
      this.aiStrafeDir = Math.random() < 0.5 ? 1 : -1;
      this.aiStrafeTimer = rand(0.6, 1.5);
      this.aiGoalX = W / 2 + rand(-220, 220);
      this.aiGoalY = H / 2 + rand(-160, 160);
      this.aiGoalTimer = rand(1.5, 3.5);
    }

    respawn() {
      this.x = this.spawnX + rand(-18, 18);
      this.y = this.spawnY + rand(-30, 30);
      this.vx = 0;
      this.vy = 0;
      this.hp = this.maxHp;
      this.ink = 100;
      this.ammo = this.weapon.magSize;
      this.reloading = false;
      this.alive = true;
      this.invulnTimer = 1.6;
      this.isSubmerged = false;
      this.angle = this.team === 0 ? 0 : Math.PI;
      paintInk(this.x, this.y, 44, this.team, this.skin.ink, this);
      spawnBurst(this.x, this.y, this.skin.ink, 14, 150);
    }

    switchWeapon(weaponId) {
      const w = WEAPONS[weaponId];
      if (!w || w.id === this.weapon.id) return;
      this.weapon = w;
      this.ammo = w.magSize;
      this.reloading = false;
      this.fireCooldown = 0.14;
      if (this.control === "p1") {
        window.soundFX.reloadDone();
        addFloatingText(this.x, this.y - 28, w.name, "#ffe866");
        refreshWeaponBarUI();
      }
    }

    startReload() {
      if (this.reloading || this.ammo >= this.weapon.magSize || !this.alive) return;
      this.reloading = true;
      this.reloadTimer = this.weapon.reloadTime;
      if (this.control === "p1") window.soundFX.reloadStart();
    }

    takeDamage(amount, knockX, knockY, attacker, isCrit = false) {
      if (!this.alive || this.invulnTimer > 0 || this.rollTimer > 0 || this.jumpTimer > 0) return false;

      this.hp = Math.max(0, this.hp - amount);
      this.hurtTimer = 0.22;
      this.timeSinceHit = 0;
      this.vx += knockX;
      this.vy += knockY;

      if (attacker) {
        paintInk(this.x, this.y, 18, attacker.team, attacker.skin.ink, attacker);
        if (attacker.control === "p1") {
          hitMarkerTimer = 0.14;
          hitMarkerCrit = isCrit;
          window.soundFX.hitMarker();
        }
      }

      if (this.control === "p1") {
        screenShake = Math.max(screenShake, Math.min(11, amount * 0.35));
        damageFlash = Math.min(0.6, damageFlash + 0.32);
        window.soundFX.hit(isCrit);
      }

      spawnBurst(this.x, this.y, this.skin.ink, 7, 170);

      if (this.hp <= 0) {
        this.alive = false;
        this.deaths += 1;
        this.respawnTimer = 3.2;
        this.isSubmerged = false;

        if (attacker) {
          attacker.kills += 1;
          attacker.special = Math.min(100, attacker.special + 18);
          // 敵を倒すと周囲に大爆発インク！（スプラトゥーンの醍醐味！）
          paintInk(this.x, this.y, 68, attacker.team, attacker.skin.ink, attacker);
          pushKillFeed(attacker, this);
          if (attacker.control === "p1") {
            screenShake = Math.max(screenShake, 12);
            window.soundFX.ko();
            addFloatingText(this.x, this.y - 26, "SPLAT!!", "#ffe866");
          }
        }
        spawnBurst(this.x, this.y, attacker ? attacker.skin.ink : this.skin.ink, 28, 290);
        spawnBurst(this.x, this.y, "#ffffff", 10, 200);
        if (this.control === "p1") {
          window.soundFX.ko();
          addFloatingText(this.x, this.y - 26, "やられた… (3秒で復帰)", "#ff6b9e");
        }
      }
      return true;
    }

    tryShoot(stage) {
      if (this.fireCooldown > 0 || !this.alive || this.isSubmerged || this.rollTimer > 0 || this.jumpTimer > 0 || this.reloading) return;
      if (this.ammo <= 0) {
        this.startReload();
        return;
      }
      if (this.ink < this.weapon.inkCost) {
        if (this.control === "p1" && Math.random() < 0.25) {
          addFloatingText(this.x, this.y - 28, "インク不足！潜伏で回復", "#7ef6ff");
        }
        return;
      }

      const w = this.weapon;
      this.fireCooldown = w.fireRate;
      this.shootAnimTimer = 0.2;
      this.recoil = w.recoil;
      this.ammo -= 1;
      this.ink = Math.max(0, this.ink - w.inkCost);

      const onHigh = pointInAnyRect(this.x, this.y, stage.highGrounds);
      const dmgMult = onHigh ? 1.12 : 1.0;
      const spreadBase = this.isADS ? w.adsSpread : w.spread;

      const mx = this.x + Math.cos(this.angle) * 28;
      const my = this.y + Math.sin(this.angle) * 28;

      particles.push({
        x: mx,
        y: my,
        vx: 0,
        vy: 0,
        r: w.id === "shotgun" || w.id === "sniper" ? 13 : 9,
        color: "#fff3b0",
        life: 0.055,
        maxLife: 0.055,
        type: "flash",
      });

      // 薬莢排出（負荷を抑えるため上限40）
      if (shells.length < 40) {
        const ejectAng = this.angle + Math.PI / 2 + rand(-0.35, 0.35);
        shells.push({
          x: this.x + Math.cos(this.angle) * 6,
          y: this.y + Math.sin(this.angle) * 6,
          vx: Math.cos(ejectAng) * rand(85, 140),
          vy: Math.sin(ejectAng) * rand(85, 140),
          rot: rand(0, Math.PI * 2),
          vrot: rand(-14, 14),
          life: 1.6,
        });
      }

      for (let i = 0; i < w.count; i++) {
        let offset = w.count > 1 ? ((i / (w.count - 1)) - 0.5) * spreadBase + rand(-0.025, 0.025) : rand(-spreadBase, spreadBase);
        const a = this.angle + offset;
        bullets.push({
          owner: this,
          team: this.team,
          x: mx,
          y: my,
          vx: Math.cos(a) * w.speed,
          vy: Math.sin(a) * w.speed,
          radius: w.radius,
          damage: w.damage * dmgMult,
          isCrit: w.id === "sniper" || onHigh,
          color: this.skin.ink,
          life: w.range,
          inkRadius: w.inkRadius,
          tracerLen: w.tracerLen,
          dropTimer: 0.055,
        });
      }

      paintInk(this.x, this.y, 12, this.team, this.skin.ink, this);
      if (this.control === "p1" || this.control === "p2") {
        window.soundFX.shoot(w.id);
      }

      if (this.ammo <= 0) this.startReload();
    }

    tryBomb() {
      if (this.bombCooldown > 0 || !this.alive || this.jumpTimer > 0) return;
      if (this.ink < 45) {
        if (this.control === "p1") addFloatingText(this.x, this.y - 28, "ボムにはインク45%必要", "#7ef6ff");
        return;
      }
      this.ink -= 45;
      this.bombCooldown = 2.8;
      const mx = this.x + Math.cos(this.angle) * 26;
      const my = this.y + Math.sin(this.angle) * 26;
      bombs.push({
        owner: this,
        team: this.team,
        x: mx,
        y: my,
        vx: Math.cos(this.angle) * 410,
        vy: Math.sin(this.angle) * 410,
        radius: 13,
        color: this.skin.ink,
        life: 0.95,
        maxLife: 0.95,
      });
      if (this.control === "p1" || this.control === "p2") window.soundFX.bombLaunch();
    }

    trySpecial() {
      if (this.special < 100 || !this.alive || this.jumpTimer > 0) return;
      this.special = 0;
      this.ink = 100;
      this.ammo = this.weapon.magSize;
      this.reloading = false;

      // スペシャル「メガ・インクバズーカ」：極太貫通インクビーム！
      const beamLen = 620;
      const sx = this.x + Math.cos(this.angle) * 24;
      const sy = this.y + Math.sin(this.angle) * 24;
      const ex = sx + Math.cos(this.angle) * beamLen;
      const ey = sy + Math.sin(this.angle) * beamLen;

      beams.push({
        sx,
        sy,
        ex,
        ey,
        color: this.skin.ink,
        life: 0.48,
        maxLife: 0.48,
      });

      // ビーム軌道に沿って広範囲を自色インクで塗りつぶし＋敵に大ダメージ！
      const steps = 14;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const px = sx + (ex - sx) * t;
        const py = sy + (ey - sy) * t;
        paintInk(px, py, 44, this.team, this.skin.ink, null);
        spawnBurst(px, py, this.skin.ink, 4, 180);
      }

      for (const f of fighters) {
        if (!f.alive || f.team === this.team) continue;
        const d = pointToSegmentDist(f.x, f.y, sx, sy, ex, ey);
        if (d < 46 + f.radius) {
          f.takeDamage(78, Math.cos(this.angle) * 400, Math.sin(this.angle) * 400, this, true);
        }
      }

      screenShake = Math.max(screenShake, 16);
      window.soundFX.specialBazooka();
      addFloatingText(this.x, this.y - 34, "MEGA INK BAZOOKA!!", "#ffe866");
    }

    update(dt, stage) {
      if (!this.alive) {
        this.respawnTimer -= dt;
        if (this.respawnTimer <= 0) this.respawn();
        return;
      }

      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      this.rollCooldown = Math.max(0, this.rollCooldown - dt);
      this.bombCooldown = Math.max(0, this.bombCooldown - dt);
      this.hurtTimer = Math.max(0, this.hurtTimer - dt);
      this.shootAnimTimer = Math.max(0, this.shootAnimTimer - dt);
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.recoil = Math.max(0, this.recoil - dt * 42);
      this.jumpPadCd = Math.max(0, this.jumpPadCd - dt);
      this.timeSinceHit += dt;

      // ジャンプパッド飛行中
      if (this.jumpTimer > 0) {
        this.jumpTimer = Math.max(0, this.jumpTimer - dt);
        const t = 1 - this.jumpTimer / this.jumpDuration;
        this.x = this.jumpStartX + (this.jumpTargetX - this.jumpStartX) * t;
        this.y = this.jumpStartY + (this.jumpTargetY - this.jumpStartY) * t;
        if (this.jumpTimer <= 0) {
          paintInk(this.x, this.y, 38, this.team, this.skin.ink, this);
          spawnBurst(this.x, this.y, this.skin.ink, 14, 180);
        }
        return;
      }

      const inkHere = getInkAt(this.x, this.y);
      const onOwnInk = inkHere === this.team + 1;
      const onEnemyInk = inkHere !== 0 && !onOwnInk;

      // 入力取得
      let moveX = 0;
      let moveY = 0;
      let wantShoot = false;
      let wantSwim = false;
      let wantBomb = false;
      let wantSpecial = false;
      this.isADS = false;

      if (this.control === "ai") {
        const ai = computeAI(this, stage, dt);
        moveX = ai.moveX;
        moveY = ai.moveY;
        this.angle = lerpAngle(this.angle, ai.targetAngle, clamp(dt * ai.turnSpeed, 0, 1));
        wantShoot = ai.shoot;
        wantSwim = ai.swim;
        wantBomb = ai.bomb;
        wantSpecial = ai.special;
        this.isADS = ai.ads;
      } else if (this.control === "p1") {
        if (keys.has("KeyW")) moveY -= 1;
        if (keys.has("KeyS")) moveY += 1;
        if (keys.has("KeyA")) moveX -= 1;
        if (keys.has("KeyD")) moveX += 1;
        if (keys.has("KeyR")) this.startReload();

        if (config.mode !== "pvp") {
          this.angle = Math.atan2(mouse.y - this.y, mouse.x - this.x);
          wantShoot = mouse.down || keys.has("KeyF");
          this.isADS = mouse.rightDown;
          wantSwim = keys.has("ShiftLeft") || keys.has("Space");
          wantBomb = keys.has("KeyE");
          wantSpecial = keys.has("KeyQ");
        } else {
          const enemy = findNearestEnemy(this);
          if (enemy) this.angle = lerpAngle(this.angle, Math.atan2(enemy.y - this.y, enemy.x - this.x), clamp(dt * 14, 0, 1));
          wantShoot = keys.has("KeyF");
          wantSwim = keys.has("KeyG") || keys.has("Space");
          wantBomb = keys.has("KeyH");
          wantSpecial = keys.has("KeyQ");
        }
      } else if (this.control === "p2") {
        if (keys.has("ArrowUp")) moveY -= 1;
        if (keys.has("ArrowDown")) moveY += 1;
        if (keys.has("ArrowLeft")) moveX -= 1;
        if (keys.has("ArrowRight")) moveX += 1;
        const enemy = findNearestEnemy(this);
        if (enemy) this.angle = lerpAngle(this.angle, Math.atan2(enemy.y - this.y, enemy.x - this.x), clamp(dt * 14, 0, 1));
        wantShoot = keys.has("Slash") || keys.has("KeyM") || keys.has("Enter");
        wantSwim = keys.has("Period") || keys.has("KeyK") || keys.has("ShiftRight");
        wantBomb = keys.has("Comma") || keys.has("KeyL");
        wantSpecial = keys.has("KeyP") || keys.has("Quote");
      }

      // インク潜伏泳ぎ（スプラトゥーンの核心！）
      const wasSubmerged = this.isSubmerged;
      if (wantSwim && onOwnInk && !wantShoot) {
        this.isSubmerged = true;
        if (!wasSubmerged && this.control === "p1") window.soundFX.swimDip();
      } else {
        this.isSubmerged = false;
        // 自色インク外でSpace/Shiftを押した場合は回避ロール
        if (wantSwim && !onOwnInk && this.rollCooldown <= 0 && this.rollTimer <= 0 && (moveX !== 0 || moveY !== 0)) {
          const len = Math.hypot(moveX, moveY);
          this.rollDirX = moveX / len;
          this.rollDirY = moveY / len;
          this.rollTimer = 0.18;
          this.rollCooldown = 1.9;
          if (this.control === "p1") window.soundFX.dash(false);
        }
      }

      // インク回復＆HP回復（潜伏中は超高速！）
      const inkRegen = this.isSubmerged ? 42 : onOwnInk ? 11 : 6;
      this.ink = Math.min(100, this.ink + inkRegen * dt);

      if (this.isSubmerged && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + 26 * dt);
      } else if (this.timeSinceHit > 3.5 && this.hp < this.maxHp && !onEnemyInk) {
        this.hp = Math.min(this.maxHp, this.hp + 7 * dt);
      }

      // 敵インク上のスリップダメージ
      if (onEnemyInk && this.rollTimer <= 0) {
        this.enemyInkTick += dt;
        if (this.enemyInkTick >= 0.65) {
          this.enemyInkTick = 0;
          if (this.hp > 15) this.hp = Math.max(15, this.hp - 2.5);
        }
      } else {
        this.enemyInkTick = 0;
      }

      // リロード進行（潜伏中または自色インク上だと早い！）
      if (this.reloading) {
        this.reloadTimer -= dt * (this.isSubmerged ? 1.7 : onOwnInk ? 1.3 : 1.0);
        if (this.reloadTimer <= 0) {
          this.reloading = false;
          this.ammo = this.weapon.magSize;
          if (this.control === "p1") window.soundFX.reloadDone();
        }
      }

      if (wantSpecial) this.trySpecial();
      if (wantBomb) this.tryBomb();
      if (wantShoot) this.tryShoot(stage);

      // 移動物理
      if (this.rollTimer > 0) {
        this.rollTimer = Math.max(0, this.rollTimer - dt);
        this.vx = this.rollDirX * 580;
        this.vy = this.rollDirY * 580;
        this.afterimages.push({ x: this.x, y: this.y, angle: this.angle, alpha: 0.5 });
      } else {
        const len = Math.hypot(moveX, moveY);
        let speedMult = this.weapon.moveMult;
        if (this.isSubmerged) speedMult = 1.52;
        else if (onOwnInk) speedMult *= 1.12;
        else if (onEnemyInk) speedMult *= 0.62;
        if (this.isADS) speedMult *= 0.72;

        const maxSpeed = 245 * speedMult;
        if (len > 0) {
          moveX /= len;
          moveY /= len;
          this.vx += moveX * 1750 * dt;
          this.vy += moveY * 1750 * dt;
          if (this.isSubmerged && Math.random() < 0.35) {
            spawnBurst(this.x, this.y, this.skin.inkLight, 1, 70);
          }
        }
        const drag = Math.pow(0.0007, dt);
        this.vx *= drag;
        this.vy *= drag;
        const spd = Math.hypot(this.vx, this.vy);
        if (spd > maxSpeed) {
          this.vx = (this.vx / spd) * maxSpeed;
          this.vy = (this.vy / spd) * maxSpeed;
        }
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.swimPhase += dt * (4.5 + Math.hypot(this.vx, this.vy) * 0.03);

      this.x = clamp(this.x, ARENA.left + this.radius, ARENA.right - this.radius);
      this.y = clamp(this.y, ARENA.top + this.radius, ARENA.bottom - this.radius);

      for (const ob of stage.obstacles) resolveCircleRect(this, ob);

      // ジャンプパッド
      if (this.jumpPadCd <= 0) {
        for (const jp of stage.jumpPads) {
          if (dist(this.x, this.y, jp.x, jp.y) < 26) {
            this.jumpStartX = this.x;
            this.jumpStartY = this.y;
            this.jumpTargetX = jp.tx;
            this.jumpTargetY = jp.ty;
            this.jumpTimer = this.jumpDuration;
            this.jumpPadCd = 1.8;
            if (this.control === "p1") {
              window.soundFX.jumpPad();
              addFloatingText(this.x, this.y - 24, "SUPER JUMP!", "#ffe866");
            }
            break;
          }
        }
      }

      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].alpha -= dt * 3.8;
        if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
      }
    }
  }

  function findNearestEnemy(me) {
    let best = null;
    let bestD = Infinity;
    for (const f of fighters) {
      if (!f.alive || f.team === me.team) continue;
      const d = dist(me.x, me.y, f.x, f.y);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return best;
  }

  // ===== チームAI（塗り＆銃撃戦＆潜伏回復＆スペシャル） =====
  function computeAI(me, stage, dt) {
    const params =
      config.difficulty === "easy"
        ? { aimError: 0.24, turnSpeed: 5.5, shootRate: 0.55 }
        : config.difficulty === "hard"
        ? { aimError: 0.045, turnSpeed: 13.0, shootRate: 0.94 }
        : { aimError: 0.11, turnSpeed: 8.5, shootRate: 0.78 };

    me.aiStrafeTimer -= dt;
    if (me.aiStrafeTimer <= 0) {
      me.aiStrafeDir *= -1;
      me.aiStrafeTimer = rand(0.6, 1.5);
    }
    me.aiGoalTimer -= dt;
    if (me.aiGoalTimer <= 0 || dist(me.x, me.y, me.aiGoalX, me.aiGoalY) < 60) {
      me.aiGoalX = rand(ARENA.left + 120, ARENA.right - 120);
      me.aiGoalY = rand(ARENA.top + 80, ARENA.bottom - 80);
      me.aiGoalTimer = rand(2.2, 4.5);
    }

    const enemy = findNearestEnemy(me);
    const onOwnInk = getInkAt(me.x, me.y) === me.team + 1;

    // インクが少ないまたはHPが低いときは自色インクに潜伏して急回復！
    if (onOwnInk && (me.ink < 24 || me.hp < 35)) {
      const retreatAng = Math.atan2(me.spawnY - me.y, me.spawnX - me.x);
      return {
        moveX: Math.cos(retreatAng),
        moveY: Math.sin(retreatAng),
        targetAngle: retreatAng,
        shoot: false,
        swim: true,
        bomb: false,
        special: false,
        ads: false,
        turnSpeed: params.turnSpeed,
      };
    }

    let moveX = 0;
    let moveY = 0;
    let targetAngle = me.angle;
    let shoot = false;
    let bomb = false;
    let special = false;
    let swim = false;
    let ads = false;

    const dEnemy = enemy ? dist(me.x, me.y, enemy.x, enemy.y) : Infinity;
    const los = enemy ? hasLineOfSight(me.x, me.y, enemy.x, enemy.y, stage.obstacles) : false;

    if (enemy && dEnemy < 460 && los) {
      // 敵と交戦！
      const angToEnemy = Math.atan2(enemy.y - me.y, enemy.x - me.x);
      targetAngle = angToEnemy + Math.sin(time * 4 + me.id) * params.aimError;
      const ideal = me.weapon.id === "shotgun" ? 160 : me.weapon.id === "sniper" ? 390 : 250;
      if (dEnemy > ideal + 45) {
        moveX += Math.cos(angToEnemy) * 0.85;
        moveY += Math.sin(angToEnemy) * 0.85;
      } else if (dEnemy < ideal - 50) {
        moveX -= Math.cos(angToEnemy) * 0.8;
        moveY -= Math.sin(angToEnemy) * 0.8;
      }
      moveX += Math.cos(angToEnemy + (Math.PI / 2) * me.aiStrafeDir) * 0.95;
      moveY += Math.sin(angToEnemy + (Math.PI / 2) * me.aiStrafeDir) * 0.95;

      shoot = Math.random() < params.shootRate;
      bomb = me.ink >= 55 && me.bombCooldown <= 0 && dEnemy < 380 && Math.random() < 0.018;
      special = me.special >= 100 && dEnemy < 520;
      ads = me.weapon.id === "sniper" && dEnemy > 220;
    } else {
      // ナワバリを塗りながら前線へ移動！
      const angGoal = Math.atan2(me.aiGoalY - me.y, me.aiGoalX - me.x);
      moveX += Math.cos(angGoal);
      moveY += Math.sin(angGoal);
      targetAngle = angGoal + Math.sin(time * 5 + me.id) * 0.35;
      if (onOwnInk && me.ink > 65 && Math.random() < 0.35) {
        swim = true;
      } else {
        shoot = me.ink > 35 && Math.random() < 0.45;
      }
    }

    // 障害物＆壁回避
    for (const ob of stage.obstacles) {
      const cx = ob.x + ob.w / 2;
      const cy = ob.y + ob.h / 2;
      const dx = me.x - cx;
      const dy = me.y - cy;
      const d = Math.hypot(dx, dy);
      const safeR = Math.max(ob.w, ob.h) * 0.62 + 44;
      if (d < safeR && d > 1) {
        const push = (safeR - d) / safeR;
        moveX += (dx / d) * push * 2.2;
        moveY += (dy / d) * push * 2.2;
      }
    }
    if (me.x < ARENA.left + 68) moveX += 1.4;
    if (me.x > ARENA.right - 68) moveX -= 1.4;
    if (me.y < ARENA.top + 68) moveY += 1.4;
    if (me.y > ARENA.bottom - 68) moveY -= 1.4;

    return { moveX, moveY, targetAngle, shoot, swim, bomb, special, ads, turnSpeed: params.turnSpeed };
  }

  function resolveCircleRect(entity, rect) {
    const cx = clamp(entity.x, rect.x, rect.x + rect.w);
    const cy = clamp(entity.y, rect.y, rect.y + rect.h);
    const dx = entity.x - cx;
    const dy = entity.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < entity.radius * entity.radius) {
      const d = Math.sqrt(d2);
      if (d > 0.001) {
        entity.x += (dx / d) * (entity.radius - d);
        entity.y += (dy / d) * (entity.radius - d);
      }
    }
  }

  function hasLineOfSight(x1, y1, x2, y2, obstacles) {
    const steps = 14;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      for (const ob of obstacles) {
        if (px >= ob.x && px <= ob.x + ob.w && py >= ob.y && py <= ob.y + ob.h) return false;
      }
    }
    return true;
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return dist(px, py, x1, y1);
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
    return dist(px, py, x1 + t * dx, y1 + t * dy);
  }

  // ===== エフェクト＆キルフィード =====
  function spawnBurst(x, y, color, count, maxSpeed) {
    if (particles.length > 220) return;
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(maxSpeed * 0.2, maxSpeed);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: rand(2.5, 6),
        color,
        life: rand(0.22, 0.48),
        maxLife: 0.48,
        type: "splat",
      });
    }
  }

  function addFloatingText(x, y, text, color) {
    floatingTexts.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  function pushKillFeed(attacker, victim) {
    killFeedItems.unshift({
      text: `${attacker.name} [${attacker.weapon.name}] ▶ ${victim.name}`,
      color: attacker.skin.ink,
      life: 4.0,
    });
    if (killFeedItems.length > 4) killFeedItems.pop();
    renderKillFeedDOM();
  }

  function renderKillFeedDOM() {
    killFeed.innerHTML = killFeedItems
      .map((k) => `<div class="kill-item" style="border-left-color:${k.color}">${k.text}</div>`)
      .join("");
  }

  function explodeBomb(bm) {
    if (bm.owner.control === "p1" || bm.owner.control === "p2") window.soundFX.bombExplode();
    screenShake = Math.max(screenShake, 10);
    paintInk(bm.x, bm.y, 76, bm.team, bm.color, bm.owner);
    spawnBurst(bm.x, bm.y, bm.color, 24, 280);

    particles.push({
      x: bm.x,
      y: bm.y,
      vx: 0,
      vy: 0,
      r: 18,
      maxR: 118,
      color: bm.color,
      life: 0.3,
      maxLife: 0.3,
      type: "ring",
    });

    for (const f of fighters) {
      if (!f.alive || f.team === bm.team) continue;
      const d = dist(bm.x, bm.y, f.x, f.y);
      if (d < 115 + f.radius) {
        const ang = Math.atan2(f.y - bm.y, f.x - bm.x);
        const dmg = Math.round(45 * (1 - d / 160));
        f.takeDamage(Math.max(18, dmg), Math.cos(ang) * 320, Math.sin(ang) * 320, bm.owner, false);
      }
    }
  }

  // ===== 試合開始＆終了 =====
  function startMatch() {
    bullets = [];
    bombs = [];
    beams = [];
    shells = [];
    particles = [];
    floatingTexts = [];
    killFeedItems = [];
    renderKillFeedDOM();

    resetInkLayer();

    const st = STAGES[config.stageIndex];
    const s1 = AXOLOTL_SKINS[config.p1Skin];
    const s2 = AXOLOTL_SKINS[config.p2Skin];
    const weaponPool = ["ar", "shotgun", "sniper", "smg"];

    fighters = [];
    if (config.mode === "turf3v3") {
      matchTimer = 90;
      hudModeTag.textContent = "TURF WAR 3v3";
      fighters.push(
        new Axolotl({ id: 0, team: 0, name: "YOU", shortTag: "YOU", control: "p1", skin: s1, weaponId: config.p1Weapon, spawnX: st.spawns[0].x, spawnY: st.spawns[0].y }),
        new Axolotl({ id: 1, team: 0, name: "ALLY-1", shortTag: "A1", control: "ai", skin: s1, weaponId: "shotgun", spawnX: st.spawns[0].x, spawnY: st.spawns[0].y - 70 }),
        new Axolotl({ id: 2, team: 0, name: "ALLY-2", shortTag: "A2", control: "ai", skin: s1, weaponId: "smg", spawnX: st.spawns[0].x, spawnY: st.spawns[0].y + 70 }),
        new Axolotl({ id: 3, team: 1, name: "ENEMY-1", shortTag: "E1", control: "ai", skin: s2, weaponId: "ar", spawnX: st.spawns[1].x, spawnY: st.spawns[1].y }),
        new Axolotl({ id: 4, team: 1, name: "ENEMY-2", shortTag: "E2", control: "ai", skin: s2, weaponId: "sniper", spawnX: st.spawns[1].x, spawnY: st.spawns[1].y - 70 }),
        new Axolotl({ id: 5, team: 1, name: "ENEMY-3", shortTag: "E3", control: "ai", skin: s2, weaponId: weaponPool[Math.floor(Math.random() * 4)], spawnX: st.spawns[1].x, spawnY: st.spawns[1].y + 70 })
      );
    } else if (config.mode === "duel1v1") {
      matchTimer = 60;
      hudModeTag.textContent = "1v1 DUEL";
      fighters.push(
        new Axolotl({ id: 0, team: 0, name: "YOU", shortTag: "YOU", control: "p1", skin: s1, weaponId: config.p1Weapon, spawnX: st.spawns[0].x, spawnY: st.spawns[0].y }),
        new Axolotl({ id: 1, team: 1, name: "RIVAL", shortTag: "CPU", control: "ai", skin: s2, weaponId: weaponPool[Math.floor(Math.random() * 4)], spawnX: st.spawns[1].x, spawnY: st.spawns[1].y })
      );
    } else {
      matchTimer = 60;
      hudModeTag.textContent = "2P VERSUS";
      fighters.push(
        new Axolotl({ id: 0, team: 0, name: "P1", shortTag: "P1", control: "p1", skin: s1, weaponId: config.p1Weapon, spawnX: st.spawns[0].x, spawnY: st.spawns[0].y }),
        new Axolotl({ id: 1, team: 1, name: "P2", shortTag: "P2", control: "p2", skin: s2, weaponId: config.p1Weapon, spawnX: st.spawns[1].x, spawnY: st.spawns[1].y })
      );
    }

    // 初期リスポーン地点の塗り
    paintInk(st.spawns[0].x, st.spawns[0].y, 68, 0, s1.ink);
    paintInk(st.spawns[1].x, st.spawns[1].y, 68, 1, s2.ink);

    urgentTriggered = false;
    damageFlash = 0;
    hudStageName.textContent = st.name;
    turfP1Bar.style.background = s1.ink;
    turfP2Bar.style.background = s2.ink;
    hudTimer.classList.remove("urgent");

    titleOverlay.classList.add("hidden");
    resultOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    killFeed.classList.remove("hidden");
    weaponBar.classList.toggle("hidden", config.mode === "pvp");

    refreshWeaponBarUI();
    updateHud();

    state = "intro";
    stateTimer = 1.6;
    showBanner(`${st.name}`, "READY...");
    window.soundFX.countdown(false);
  }

  function finishMatch() {
    state = "finish";
    stateTimer = 1.8;
    showBanner("TIME UP!", "FINISH!!");
    window.soundFX.ko();
  }

  function showJudgeResult() {
    state = "result";
    hideBanner();
    window.soundFX.win();

    const p1Pct = (turfCounts[0] / paintableCells) * 100;
    const p2Pct = (turfCounts[1] / paintableCells) * 100;
    const total = Math.max(0.1, p1Pct + p2Pct);
    const bar1 = (p1Pct / total) * 100;

    const s1 = AXOLOTL_SKINS[config.p1Skin];
    const s2 = AXOLOTL_SKINS[config.p2Skin];
    const winTeam = p1Pct >= p2Pct ? 0 : 1;

    document.getElementById("resultWinner").textContent =
      winTeam === 0 ? "YOUR TEAM WIN!!" : "ENEMY TEAM WIN...";
    document.getElementById("resultTrophy").textContent = winTeam === 0 ? "🏆" : "🎨";
    const jb1 = document.getElementById("judgeBar1");
    const jb2 = document.getElementById("judgeBar2");
    jb1.style.background = s1.ink;
    jb2.style.background = s2.ink;
    jb1.style.width = `${bar1.toFixed(1)}%`;
    jb2.style.width = `${(100 - bar1).toFixed(1)}%`;
    document.getElementById("judgePct1").textContent = `${p1Pct.toFixed(1)}%`;
    document.getElementById("judgePct1").style.color = s1.inkLight;
    document.getElementById("judgePct2").textContent = `${p2Pct.toFixed(1)}%`;
    document.getElementById("judgePct2").style.color = s2.inkLight;

    const rows = fighters
      .map(
        (f) =>
          `<div style="display:flex;justify-content:space-between;color:${f.team === 0 ? s1.inkLight : s2.inkLight}">
            <span><b>${f.name}</b> (${f.weapon.name})</span>
            <span>${f.kills} キル / ${f.deaths} デス / 塗り ${f.painted}p</span>
          </div>`
      )
      .join("");
    document.getElementById("resultStats").innerHTML = rows;
    resultOverlay.classList.remove("hidden");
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

  function updateHud() {
    if (!fighters.length) return;
    const p1 = fighters[0];

    // ロスター更新
    const t0 = fighters.filter((f) => f.team === 0);
    const t1 = fighters.filter((f) => f.team === 1);
    rosterT1.innerHTML = t0
      .map((f) => `<div class="roster-chip ${f.alive ? "" : "dead"}" style="background:${f.skin.ink}">${f.shortTag}</div>`)
      .join("");
    rosterT2.innerHTML = t1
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

    // タイマー＆塗り率
    const sec = Math.max(0, Math.ceil(matchTimer));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    hudTimer.textContent = `${m}:${s < 10 ? "0" : ""}${s}`;

    const totalPainted = Math.max(1, turfCounts[0] + turfCounts[1]);
    const r1 = (turfCounts[0] / totalPainted) * 100;
    turfP1Bar.style.width = `${r1}%`;
    turfP2Bar.style.width = `${100 - r1}%`;
    turfP1Text.textContent = `${((turfCounts[0] / paintableCells) * 100).toFixed(1)}%`;
    turfP2Text.textContent = `${((turfCounts[1] / paintableCells) * 100).toFixed(1)}%`;
  }

  // ===== メイン更新ループ =====
  function update(rawDt) {
    const dt = Math.min(rawDt, 0.05);
    time += dt;
    damageFlash = Math.max(0, damageFlash - dt * 1.8);
    hitMarkerTimer = Math.max(0, hitMarkerTimer - dt);
    screenShake = Math.max(0, screenShake - dt * 36);

    if (state === "paused" || state === "title" || state === "result") return;

    if (state === "intro") {
      stateTimer -= dt;
      if (stateTimer <= 0.45 && bannerMain.textContent === "READY...") {
        showBanner("PAINT & SPLAT!", "GO!!");
        window.soundFX.countdown(true);
      }
      if (stateTimer <= 0) {
        state = "playing";
        hideBanner();
      }
      return;
    }

    if (state === "finish") {
      stateTimer -= dt;
      updateEffects(dt);
      if (stateTimer <= 0) showJudgeResult();
      return;
    }

    // 試合タイマー
    matchTimer -= dt;
    if (matchTimer <= 30 && !urgentTriggered) {
      urgentTriggered = true;
      hudTimer.classList.add("urgent");
      window.soundFX.urgentBell();
      showBanner("NOW OR NEVER!", "残り 30 秒!!");
      setTimeout(() => {
        if (state === "playing") hideBanner();
      }, 1500);
    }
    if (matchTimer <= 0) {
      matchTimer = 0;
      finishMatch();
      return;
    }

    const stage = STAGES[config.stageIndex];

    // ファイター更新
    for (const f of fighters) f.update(dt, stage);

    // ファイター同士の軽い押し出し
    for (let i = 0; i < fighters.length; i++) {
      const a = fighters[i];
      if (!a.alive || a.jumpTimer > 0) continue;
      for (let j = i + 1; j < fighters.length; j++) {
        const b = fighters[j];
        if (!b.alive || b.jumpTimer > 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = a.radius + b.radius;
        if (d < minD && d > 0.01) {
          const push = (minD - d) * 0.45;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        }
      }
    }

    // 弾更新
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      b.dropTimer -= dt;

      if (b.dropTimer <= 0) {
        b.dropTimer = 0.06;
        paintInk(b.x, b.y, b.inkRadius * 0.56, b.team, b.color, b.owner);
      }

      let remove = b.life <= 0;
      if (b.x < ARENA.left || b.x > ARENA.right || b.y < ARENA.top || b.y > ARENA.bottom) remove = true;

      if (!remove) {
        for (const ob of stage.obstacles) {
          if (b.x >= ob.x && b.x <= ob.x + ob.w && b.y >= ob.y && b.y <= ob.y + ob.h) {
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        for (const f of fighters) {
          if (f.team === b.team || !f.alive || f.jumpTimer > 0) continue;
          if (dist(b.x, b.y, f.x, f.y) < b.radius + f.radius) {
            const ang = Math.atan2(b.vy, b.vx);
            f.takeDamage(b.damage, Math.cos(ang) * 135, Math.sin(ang) * 135, b.owner, b.isCrit);
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        paintInk(b.x, b.y, b.inkRadius, b.team, b.color, b.owner);
        spawnBurst(b.x, b.y, b.color, 3, 100);
        bullets.splice(i, 1);
      }
    }

    // ボム更新
    for (let i = bombs.length - 1; i >= 0; i--) {
      const bm = bombs[i];
      bm.x += bm.vx * dt;
      bm.y += bm.vy * dt;
      bm.vx *= Math.pow(0.25, dt);
      bm.vy *= Math.pow(0.25, dt);
      bm.life -= dt;

      if (bm.x - bm.radius < ARENA.left || bm.x + bm.radius > ARENA.right) bm.vx *= -0.7;
      if (bm.y - bm.radius < ARENA.top || bm.y + bm.radius > ARENA.bottom) bm.vy *= -0.7;
      bm.x = clamp(bm.x, ARENA.left + bm.radius, ARENA.right - bm.radius);
      bm.y = clamp(bm.y, ARENA.top + bm.radius, ARENA.bottom - bm.radius);

      let detonate = bm.life <= 0;
      for (const f of fighters) {
        if (f.team === bm.team || !f.alive) continue;
        if (dist(bm.x, bm.y, f.x, f.y) < bm.radius + f.radius) {
          detonate = true;
          break;
        }
      }
      if (detonate) {
        explodeBomb(bm);
        bombs.splice(i, 1);
      }
    }

    // キルフィード寿命
    let feedChanged = false;
    for (let i = killFeedItems.length - 1; i >= 0; i--) {
      killFeedItems[i].life -= dt;
      if (killFeedItems[i].life <= 0) {
        killFeedItems.splice(i, 1);
        feedChanged = true;
      }
    }
    if (feedChanged) renderKillFeedDOM();

    updateEffects(dt);
    updateHud();
  }

  function updateEffects(dt) {
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= dt;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }
    for (let i = shells.length - 1; i >= 0; i--) {
      const sh = shells[i];
      sh.life -= dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.vx *= Math.pow(0.015, dt);
      sh.vy *= Math.pow(0.015, dt);
      sh.rot += sh.vrot * dt;
      if (sh.life <= 0) shells.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      if (pt.type === "ring") {
        pt.r = 18 + (pt.maxR - 18) * (1 - pt.life / pt.maxLife);
      } else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.06, dt);
        pt.vy *= Math.pow(0.06, dt);
      }
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life -= dt;
      ft.y -= 38 * dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
  }

  // ===== 描画 =====
  function render() {
    ctx.save();
    if (screenShake > 0.2) ctx.translate(rand(-screenShake, screenShake), rand(-screenShake, screenShake));

    const st = STAGES[config.stageIndex];
    ctx.fillStyle = st.floorColor;
    ctx.fillRect(0, 0, W, H);

    // タイルグリッド
    ctx.strokeStyle = st.gridColor;
    ctx.lineWidth = 1;
    for (let x = ARENA.left; x <= ARENA.right; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA.top);
      ctx.lineTo(x, ARENA.bottom);
      ctx.stroke();
    }
    for (let y = ARENA.top; y <= ARENA.bottom; y += 40) {
      ctx.beginPath();
      ctx.moveTo(ARENA.left, y);
      ctx.lineTo(ARENA.right, y);
      ctx.stroke();
    }

    // リスポーン台
    const s1 = AXOLOTL_SKINS[config.p1Skin];
    const s2 = AXOLOTL_SKINS[config.p2Skin];
    [
      { sp: st.spawns[0], col: s1.ink, label: "SPAWN" },
      { sp: st.spawns[1], col: s2.ink, label: "SPAWN" },
    ].forEach(({ sp, col, label }) => {
      ctx.save();
      ctx.fillStyle = "#171c29";
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.font = "900 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(label, sp.x, sp.y + 4);
      ctx.restore();
    });

    // 高台ゾーン
    for (const hg of st.highGrounds) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
      roundRectPath(ctx, hg.x + 6, hg.y + 8, hg.w, hg.h, 12);
      ctx.fill();
      ctx.fillStyle = "#3a435c";
      roundRectPath(ctx, hg.x, hg.y, hg.w, hg.h, 12);
      ctx.fill();
      ctx.strokeStyle = "#ffe866";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 232, 102, 0.24)";
      ctx.font = "900 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`▲ ${hg.label} (+12%)`, hg.x + hg.w / 2, hg.y + 18);
    }

    // インクレイヤー合成
    if (state !== "title") {
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.drawImage(inkCanvas, 0, 0);
      ctx.restore();
    }

    // 金網ゾーン
    for (const gr of st.grates) {
      ctx.save();
      ctx.fillStyle = "rgba(18, 22, 34, 0.55)";
      ctx.fillRect(gr.x, gr.y, gr.w, gr.h);
      ctx.strokeStyle = "rgba(210, 225, 255, 0.36)";
      ctx.lineWidth = 1.4;
      for (let gx = gr.x; gx <= gr.x + gr.w; gx += 12) {
        ctx.beginPath();
        ctx.moveTo(gx, gr.y);
        ctx.lineTo(gx, gr.y + gr.h);
        ctx.stroke();
      }
      for (let gy = gr.y; gy <= gr.y + gr.h; gy += 12) {
        ctx.beginPath();
        ctx.moveTo(gr.x, gy);
        ctx.lineTo(gr.x + gr.w, gy);
        ctx.stroke();
      }
      ctx.strokeStyle = "#9aa8c7";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(gr.x, gr.y, gr.w, gr.h);
      ctx.restore();
    }

    // ジャンプパッド
    for (const jp of st.jumpPads) {
      const pulse = Math.sin(time * 7) * 3;
      ctx.save();
      ctx.fillStyle = "#192030";
      ctx.strokeStyle = "#ffe866";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(jp.x, jp.y, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#4ff27c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(jp.x, jp.y, 13 + pulse * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      const ang = Math.atan2(jp.ty - jp.y, jp.tx - jp.x);
      ctx.translate(jp.x, jp.y);
      ctx.rotate(ang);
      ctx.fillStyle = "#ffe866";
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-6, -8);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-6, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // アリーナ枠
    ctx.strokeStyle = "#4d597a";
    ctx.lineWidth = 4;
    roundRectPath(ctx, ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top, 12);
    ctx.stroke();

    if (state === "title") {
      drawTitleDemo();
      ctx.restore();
      return;
    }

    // 薬莢
    for (const sh of shells) {
      ctx.save();
      ctx.globalAlpha = clamp(sh.life, 0, 1);
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = "#f2c94c";
      ctx.fillRect(-3.5, -1.5, 7, 3);
      ctx.restore();
    }

    // 障害物
    for (const ob of st.obstacles) drawObstacle(ob);

    // ファイター
    const sorted = [...fighters].sort((a, b) => a.jumpTimer - b.jumpTimer);
    for (const f of sorted) {
      if (f.alive) drawYuruAxolotl(f);
    }

    // メガ・インクバズーカ ビーム
    for (const bm of beams) {
      const a = clamp(bm.life / bm.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = 54 * a;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(bm.sx, bm.sy);
      ctx.lineTo(bm.ex, bm.ey);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 22 * a;
      ctx.beginPath();
      ctx.moveTo(bm.sx, bm.sy);
      ctx.lineTo(bm.ex, bm.ey);
      ctx.stroke();
      ctx.restore();
    }

    // 弾
    for (const b of bullets) drawBullet(b);
    // ボム
    for (const bm of bombs) drawBomb(bm);

    // パーティクル
    for (const pt of particles) {
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.type === "ring") {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 6 * alpha;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // フローティングテキスト
    for (const ft of floatingTexts) {
      const alpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "900 14px 'Meiryo', sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#121622";
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // ミニマップ
    drawMinimap(st);

    // 被弾フラッシュ
    if (damageFlash > 0) {
      const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.6);
      grad.addColorStop(0, "rgba(255,0,60,0)");
      grad.addColorStop(1, `rgba(255, 30, 85, ${damageFlash})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // レティクル＋ヒットマーカー
    if (state === "playing" && config.mode !== "pvp") {
      drawReticle(mouse.x, mouse.y, fighters[0]?.isADS);
    }

    ctx.restore();
  }

  function drawTitleDemo() {
    const d1 = new Axolotl({ id: 0, team: 0, name: "", shortTag: "", control: "p1", skin: AXOLOTL_SKINS[config.p1Skin], weaponId: config.p1Weapon, spawnX: 200, spawnY: 320 });
    d1.x = 185 + Math.sin(time) * 35;
    d1.y = 330 + Math.cos(time * 1.2) * 28;
    d1.angle = Math.sin(time * 0.8) * 0.2;
    d1.swimPhase = time * 5;
    const d2 = new Axolotl({ id: 1, team: 1, name: "", shortTag: "", control: "ai", skin: AXOLOTL_SKINS[config.p2Skin], weaponId: "shotgun", spawnX: W - 200, spawnY: 420 });
    d2.x = W - 185 + Math.cos(time * 0.9) * 35;
    d2.y = 420 + Math.sin(time * 1.1) * 28;
    d2.angle = Math.PI + Math.cos(time * 0.8) * 0.2;
    d2.swimPhase = time * 5 + 1.4;
    drawYuruAxolotl(d1);
    drawYuruAxolotl(d2);
  }

  function drawObstacle(ob) {
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    roundRectPath(ctx, ob.x + 6, ob.y + 8, ob.w, ob.h, 10);
    ctx.fill();
    ctx.fillStyle = ob.color;
    roundRectPath(ctx, ob.x, ob.y, ob.w, ob.h, 10);
    ctx.fill();
    if (ob.style === "container") {
      ctx.strokeStyle = "rgba(0, 0, 0, 0.22)";
      ctx.lineWidth = 3;
      for (let x = ob.x + 14; x < ob.x + ob.w - 10; x += 18) {
        ctx.beginPath();
        ctx.moveTo(x, ob.y + 4);
        ctx.lineTo(x, ob.y + ob.h - 4);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = "#141824";
    ctx.lineWidth = 3.5;
    roundRectPath(ctx, ob.x, ob.y, ob.w, ob.h, 10);
    ctx.stroke();
    if (ob.tag) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      ctx.font = "900 italic 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ob.tag, ob.x + ob.w / 2, ob.y + ob.h / 2);
    }
    ctx.restore();
  }

  function drawBullet(b) {
    ctx.save();
    const ang = Math.atan2(b.vy, b.vx);
    const tx = b.x - Math.cos(ang) * b.tracerLen;
    const ty = b.y - Math.sin(ang) * b.tracerLen;
    const grad = ctx.createLinearGradient(tx, ty, b.x, b.y);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(1, b.color);
    ctx.strokeStyle = grad;
    ctx.lineWidth = b.radius * 1.45;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBomb(bm) {
    const t = 1 - bm.life / bm.maxLife;
    const arcLift = Math.sin(t * Math.PI) * 26;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.beginPath();
    ctx.ellipse(bm.x, bm.y + 8, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(bm.x, bm.y - arcLift);
    ctx.rotate(time * 9);
    ctx.fillStyle = bm.color;
    ctx.strokeStyle = "#141824";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(13, 10);
    ctx.lineTo(-13, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 1, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ===== ゆるキャラ・ウーパールーパー描画 =====
  function drawYuruAxolotl(p) {
    // レーザーサイト
    if (!p.isSubmerged && p.jumpTimer <= 0 && (p.weapon.laser || p.isADS)) {
      ctx.save();
      ctx.strokeStyle = p.skin.ink;
      ctx.globalAlpha = p.weapon.laser ? 0.55 : 0.35;
      ctx.lineWidth = p.weapon.laser ? 2 : 1.3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.angle) * 28, p.y + Math.sin(p.angle) * 28);
      ctx.lineTo(p.x + Math.cos(p.angle) * 520, p.y + Math.sin(p.angle) * 520);
      ctx.stroke();
      ctx.restore();
    }

    // 残像
    for (const ai of p.afterimages) {
      ctx.save();
      ctx.globalAlpha = ai.alpha * 0.45;
      ctx.translate(ai.x, ai.y);
      ctx.fillStyle = p.skin.ink;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    let jumpLift = 0;
    let jumpScale = 1;
    if (p.jumpTimer > 0) {
      const jt = 1 - p.jumpTimer / p.jumpDuration;
      jumpLift = Math.sin(jt * Math.PI) * 65;
      jumpScale = 1 + Math.sin(jt * Math.PI) * 0.4;
    }

    ctx.save();
    // インク潜伏泳ぎ中！（波紋＋頭だけひょっこり！）
    if (p.isSubmerged) {
      const ripple = 14 + Math.sin(time * 14) * 3;
      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, ripple, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.skin.ink;
      ctx.strokeStyle = "#181d2b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(5, -4, 2.5, 0, Math.PI * 2);
      ctx.arc(5, 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // 影
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 15, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // スペシャル満タン時のキラキラオーラ
    if (p.special >= 100) {
      ctx.strokeStyle = "#ffe866";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y - jumpLift, p.radius + 7 + Math.sin(time * 10) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(p.x, p.y - jumpLift);
    ctx.scale(jumpScale, jumpScale);
    if (p.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0) ctx.globalAlpha = 0.6;

    ctx.rotate(p.angle);

    const outline = "#261f30";
    const sway = Math.sin(p.swimPhase) * 4;
    const bodyCol = p.hurtTimer > 0 && Math.floor(p.hurtTimer * 24) % 2 === 0 ? "#ffffff" : p.skin.body;

    // 尻尾
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.quadraticCurveTo(-26, sway * 0.7 - 4, -31, sway);
    ctx.quadraticCurveTo(-26, sway * 0.7 + 4, -13, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 背中のインクタンク（残量がリアルタイムに見える！）
    ctx.fillStyle = "#181d2b";
    roundRectPath(ctx, -17, -7, 10, 14, 4);
    ctx.fill();
    ctx.stroke();
    const tankH = (p.ink / 100) * 10;
    ctx.fillStyle = p.skin.ink;
    ctx.fillRect(-15, 5 - tankH, 6, tankH);

    // 6本外鰓（エラ）
    const gillAngles = [-2.2, -1.8, -1.4, 1.4, 1.8, 2.2];
    for (let i = 0; i < gillAngles.length; i++) {
      const a = gillAngles[i] + Math.sin(p.swimPhase * 1.1 + i) * 0.12;
      const bx = 2 + Math.cos(a) * 12;
      const by = Math.sin(a) * 12;
      const ex = 2 + Math.cos(a) * 24;
      const ey = Math.sin(a) * 24;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 7.8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.strokeStyle = p.skin.gill;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }

    // もちもち2頭身ボディ
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19.5, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // ほっぺ
    ctx.fillStyle = p.skin.cheek;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.ellipse(8, -10, 3.8, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(8, 10, 3.8, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // ゆるカワ表情
    ctx.strokeStyle = outline;
    ctx.fillStyle = outline;
    if (p.reloading) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, -8);
      ctx.lineTo(13, -6);
      ctx.lineTo(8, -4);
      ctx.moveTo(8, 4);
      ctx.lineTo(13, 6);
      ctx.lineTo(8, 8);
      ctx.stroke();
    } else {
      [-6.2, 6.2].forEach((ey) => {
        ctx.beginPath();
        ctx.arc(11, ey, 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(12, ey - 1, 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = outline;
      });
    }

    // ω口
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(13.5, -1.5, 2, -0.3, 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(13.5, 1.5, 2, -1.4, 0.3);
    ctx.stroke();

    // 本格ブキ描画
    drawWeaponModel(p, bodyCol, outline);

    ctx.restore();

    // 頭上ネーム＆ミニHPバー（自分以外またはリロード中）
    if (p.name) {
      ctx.save();
      ctx.font = "900 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = p.control === "p1" ? "#ffe866" : p.skin.inkLight;
      ctx.fillText(p.name, p.x, p.y - 29 - jumpLift);
      if (p.hp < p.maxHp) {
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(p.x - 18, p.y - 25 - jumpLift, 36, 4);
        ctx.fillStyle = p.skin.ink;
        ctx.fillRect(p.x - 18, p.y - 25 - jumpLift, 36 * (p.hp / p.maxHp), 4);
      }
      ctx.restore();
    }

    if (p.reloading) {
      const prog = 1 - p.reloadTimer / p.weapon.reloadTime;
      ctx.save();
      ctx.strokeStyle = "#ffe866";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 40, 8, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawWeaponModel(p, bodyCol, outline) {
    const gx = 11 - p.recoil;
    const gy = 12;
    ctx.save();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    if (p.weapon.id === "sniper") {
      ctx.fillStyle = "#2d3548";
      roundRectPath(ctx, gx - 2, gy - 3, 34, 6.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.skin.ink;
      roundRectPath(ctx, gx + 6, gy - 6.5, 12, 4, 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.weapon.id === "shotgun") {
      ctx.fillStyle = "#3b4254";
      roundRectPath(ctx, gx, gy - 4, 24, 8.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.skin.ink;
      ctx.fillRect(gx + 7, gy - 3, 8, 6.5);
    } else if (p.weapon.id === "smg") {
      [-12, 12].forEach((sy) => {
        ctx.fillStyle = "#2f384d";
        roundRectPath(ctx, gx, sy - 3, 17, 6.5, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = p.skin.ink;
        ctx.fillRect(gx + 4, sy - 2, 5.5, 4.5);
      });
    } else {
      ctx.fillStyle = "#2d3548";
      roundRectPath(ctx, gx, gy - 3.5, 25, 7.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.skin.ink;
      ctx.beginPath();
      ctx.arc(gx + 9, gy - 3.5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.arc(gx + 4, gy + 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawMinimap(st) {
    const mw = 160;
    const mh = 92;
    const mx = W - mw - 18;
    const my = H - mh - 16;
    const sx = mw / (ARENA.right - ARENA.left);
    const sy = mh / (ARENA.bottom - ARENA.top);

    ctx.save();
    ctx.fillStyle = "rgba(14, 18, 28, 0.84)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 2;
    roundRectPath(ctx, mx, my, mw, mh, 10);
    ctx.fill();
    ctx.stroke();

    ctx.drawImage(inkCanvas, ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top, mx + 2, my + 2, mw - 4, mh - 4);
    ctx.fillStyle = "#181d2b";
    for (const ob of st.obstacles) {
      ctx.fillRect(mx + (ob.x - ARENA.left) * sx, my + (ob.y - ARENA.top) * sy, ob.w * sx, ob.h * sy);
    }
    for (const f of fighters) {
      if (!f.alive) continue;
      ctx.fillStyle = f.control === "p1" ? "#ffe866" : f.skin.ink;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mx + (f.x - ARENA.left) * sx, my + (f.y - ARENA.top) * sy, f.control === "p1" ? 4.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawReticle(x, y, isADS) {
    ctx.save();
    ctx.translate(x, y);
    const r = isADS ? 7 : 12;
    ctx.strokeStyle = isADS ? "#ffe866" : "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r - 6, 0);
    ctx.lineTo(-r + 3, 0);
    ctx.moveTo(r - 3, 0);
    ctx.lineTo(r + 6, 0);
    ctx.moveTo(0, -r - 6);
    ctx.lineTo(0, -r + 3);
    ctx.moveTo(0, r - 3);
    ctx.lineTo(0, r + 6);
    ctx.stroke();

    // ヒットマーカー（×）
    if (hitMarkerTimer > 0) {
      ctx.strokeStyle = hitMarkerCrit ? "#ffe866" : "#ffffff";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-9, -9);
      ctx.lineTo(-4, -4);
      ctx.moveTo(9, -9);
      ctx.lineTo(4, -4);
      ctx.moveTo(-9, 9);
      ctx.lineTo(-4, 4);
      ctx.moveTo(9, 9);
      ctx.lineTo(4, 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // ===== UIセットアップ =====
  function setupUI() {
    const p1Swatches = document.getElementById("p1Colors");
    const p2Swatches = document.getElementById("p2Colors");

    AXOLOTL_SKINS.forEach((skin, idx) => {
      const s1 = document.createElement("button");
      s1.className = "swatch" + (idx === config.p1Skin ? " selected" : "");
      s1.style.background = `radial-gradient(circle at 35% 35%, ${skin.belly}, ${skin.ink})`;
      s1.title = skin.name;
      s1.addEventListener("click", () => {
        config.p1Skin = idx;
        refreshSwatches();
      });
      p1Swatches.appendChild(s1);

      const s2 = document.createElement("button");
      s2.className = "swatch" + (idx === config.p2Skin ? " selected" : "");
      s2.style.background = `radial-gradient(circle at 35% 35%, ${skin.belly}, ${skin.ink})`;
      s2.title = skin.name;
      s2.addEventListener("click", () => {
        config.p2Skin = idx;
        refreshSwatches();
      });
      p2Swatches.appendChild(s2);
    });

    function refreshSwatches() {
      [...p1Swatches.children].forEach((el, i) => el.classList.toggle("selected", i === config.p1Skin));
      [...p2Swatches.children].forEach((el, i) => el.classList.toggle("selected", i === config.p2Skin));
    }

    function refreshControlsGuide() {
      if (config.mode !== "pvp") {
        difficultySection.classList.remove("hidden");
        controlsGuide.innerHTML = `
          <div><b>操作方法</b></div>
          <div>移動: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> ／ 射撃: <kbd>左クリック</kbd> ／ 精密ADS: <kbd>右クリック</kbd></div>
          <div>インク潜伏＆高速泳ぎ: <kbd>Shift</kbd> / <kbd>Space</kbd>長押し ／ リロード: <kbd>R</kbd></div>
          <div>ボム: <kbd>E</kbd> ／ スペシャル(100%): <kbd>Q</kbd> ／ ブキ切替: <kbd>1</kbd>〜<kbd>4</kbd></div>
        `;
      } else {
        difficultySection.classList.add("hidden");
        controlsGuide.innerHTML = `
          <div><b>2P ローカル対戦（自動照準）</b></div>
          <div><b>P1</b>：移動 <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> ／ 射撃 <kbd>F</kbd> ／ 潜伏 <kbd>G</kbd> ／ ボム <kbd>H</kbd> ／ SP <kbd>Q</kbd></div>
          <div><b>P2</b>：移動 <kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> ／ 射撃 <kbd>/</kbd>(<kbd>M</kbd>) ／ 潜伏 <kbd>.</kbd>(<kbd>K</kbd>) ／ ボム <kbd>,</kbd>(<kbd>L</kbd>) ／ SP <kbd>P</kbd></div>
        `;
      }
    }

    document.querySelectorAll("#modeGroup .choice-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        config.mode = btn.dataset.mode;
        document.querySelectorAll("#modeGroup .choice-btn").forEach((b) => b.classList.toggle("active", b === btn));
        refreshControlsGuide();
      });
    });

    document.querySelectorAll("#weaponGroup .choice-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        config.p1Weapon = btn.dataset.w;
        document.querySelectorAll("#weaponGroup .choice-btn").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    document.querySelectorAll("#stageGroup .choice-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        config.stageIndex = Number(btn.dataset.stage);
        document.querySelectorAll("#stageGroup .choice-btn").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    document.querySelectorAll("#diffGroup .choice-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        config.difficulty = btn.dataset.diff;
        document.querySelectorAll("#diffGroup .choice-btn").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    document.querySelectorAll("#weaponBar .wslot").forEach((slot) => {
      slot.addEventListener("click", () => {
        if (state === "playing" && fighters[0]) fighters[0].switchWeapon(slot.dataset.w);
      });
    });

    document.getElementById("btnStart").addEventListener("click", () => {
      window.soundFX.ensureContext();
      startMatch();
    });
    document.getElementById("btnRematch").addEventListener("click", startMatch);

    const backToTitle = () => {
      state = "title";
      hud.classList.add("hidden");
      killFeed.classList.add("hidden");
      weaponBar.classList.add("hidden");
      pauseOverlay.classList.add("hidden");
      resultOverlay.classList.add("hidden");
      hideBanner();
      titleOverlay.classList.remove("hidden");
    };

    document.getElementById("btnBackTitlePause").addEventListener("click", backToTitle);
    document.getElementById("btnBackTitleResult").addEventListener("click", backToTitle);
    document.getElementById("btnResume").addEventListener("click", () => {
      if (state === "paused") {
        state = "playing";
        pauseOverlay.classList.add("hidden");
      }
    });

    btnPause.addEventListener("click", togglePause);
    btnMute.addEventListener("click", () => {
      const muted = window.soundFX.toggleMute();
      btnMute.textContent = muted ? "🔇" : "🔊";
    });

    refreshControlsGuide();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      pauseOverlay.classList.remove("hidden");
    } else if (state === "paused") {
      state = "playing";
      pauseOverlay.classList.add("hidden");
    }
  }

  // ===== 入力イベント =====
  window.addEventListener("keydown", (e) => {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    if (e.code === "Escape" && (state === "playing" || state === "paused")) {
      togglePause();
      return;
    }
    if (state === "playing" && config.mode !== "pvp" && fighters[0]) {
      if (e.code === "Digit1") fighters[0].switchWeapon("ar");
      else if (e.code === "Digit2") fighters[0].switchWeapon("shotgun");
      else if (e.code === "Digit3") fighters[0].switchWeapon("sniper");
      else if (e.code === "Digit4") fighters[0].switchWeapon("smg");
    }
    keys.add(e.code);
  });

  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => {
    keys.clear();
    mouse.down = false;
    mouse.rightDown = false;
  });

  function updateMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * W;
    mouse.y = ((e.clientY - rect.top) / rect.height) * H;
  }

  canvas.addEventListener("mousemove", updateMousePos);
  canvas.addEventListener("mousedown", (e) => {
    updateMousePos(e);
    window.soundFX.ensureContext();
    if (e.button === 0) mouse.down = true;
    if (e.button === 2) mouse.rightDown = true;
  });
  window.addEventListener("mouseup", (e) => {
    if (e.button === 0) mouse.down = false;
    if (e.button === 2) mouse.rightDown = false;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // ===== ループ開始 =====
  setupUI();
  let lastTime = performance.now();
  function loop(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
