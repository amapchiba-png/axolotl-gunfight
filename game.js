(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const ARENA = { left: 26, top: 92, right: W - 26, bottom: H - 22 };

  // インク用オフスクリーンキャンバス＆グリッド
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

  // ===== ゆるキャラ・ウーパールーパー スキン（チームインク色つき） =====
  const AXOLOTL_SKINS = [
    {
      id: "mochi_pink",
      name: "もちピンク（ハチマキ）",
      body: "#ffe0ec",
      belly: "#fff5f9",
      gill: "#ff4f94",
      gillTip: "#ff8ab8",
      cheek: "#ff75a8",
      ink: "#ff3d8b",
      inkDark: "#c91e67",
      accessory: "headband",
    },
    {
      id: "lime_gold",
      name: "ぽてライム（ゴーグル）",
      body: "#fff0a6",
      belly: "#fffbe0",
      gill: "#ff9933",
      gillTip: "#ffc266",
      cheek: "#ffad5c",
      ink: "#38f06c",
      inkDark: "#19a843",
      accessory: "goggles",
    },
    {
      id: "soda_mint",
      name: "そーだミント（キャップ）",
      body: "#ccf7ff",
      belly: "#f0fdff",
      gill: "#00b4d8",
      gillTip: "#6be5ff",
      cheek: "#5ce1ff",
      ink: "#00d4ff",
      inkDark: "#008fb3",
      accessory: "cap",
    },
    {
      id: "berry_purple",
      name: "ゆめラベンダー（リボン）",
      body: "#ead9ff",
      belly: "#f8f0ff",
      gill: "#9b5de5",
      gillTip: "#c79bff",
      cheek: "#c77dff",
      ink: "#b55cff",
      inkDark: "#7b2cbf",
      accessory: "ribbon",
    },
    {
      id: "sunset_orange",
      name: "まろオレンジ（ヘッドホン）",
      body: "#ffe4c4",
      belly: "#fff6eb",
      gill: "#ff6b35",
      gillTip: "#ffa07a",
      cheek: "#ff8559",
      ink: "#ff7b1a",
      inkDark: "#cc5200",
      accessory: "headphones",
    },
  ];

  // ===== 本格武器クラス定義 =====
  const WEAPONS = {
    ar: {
      id: "ar",
      name: "AR-AXO",
      label: "アサルトライフル",
      fireRate: 0.125,
      damage: 14,
      speed: 880,
      radius: 4.8,
      spread: 0.055,
      adsSpread: 0.015,
      count: 1,
      magSize: 28,
      reloadTime: 1.35,
      inkRadius: 22,
      moveMult: 1.0,
      recoil: 5.5,
      range: 0.95,
      tracerLen: 26,
      pierce: false,
      laser: false,
    },
    shotgun: {
      id: "shotgun",
      name: "SP-SHOT",
      label: "ポンプショットガン",
      fireRate: 0.68,
      damage: 9.5,
      speed: 740,
      radius: 4.5,
      spread: 0.34,
      adsSpread: 0.21,
      count: 7,
      magSize: 6,
      reloadTime: 1.6,
      inkRadius: 26,
      moveMult: 0.96,
      recoil: 11,
      range: 0.45,
      tracerLen: 18,
      pierce: false,
      laser: false,
    },
    sniper: {
      id: "sniper",
      name: "LN-SNIPER",
      label: "スナイパーライフル",
      fireRate: 0.85,
      damage: 44,
      speed: 1380,
      radius: 5.5,
      spread: 0.025,
      adsSpread: 0.002,
      count: 1,
      magSize: 5,
      reloadTime: 1.75,
      inkRadius: 28,
      moveMult: 0.9,
      recoil: 13,
      range: 1.35,
      tracerLen: 54,
      pierce: false,
      laser: true,
    },
    smg: {
      id: "smg",
      name: "DUAL SMG",
      label: "デュアルSMG",
      fireRate: 0.075,
      damage: 8.5,
      speed: 790,
      radius: 4.2,
      spread: 0.13,
      adsSpread: 0.06,
      count: 1,
      magSize: 36,
      reloadTime: 1.15,
      inkRadius: 19,
      moveMult: 1.1,
      recoil: 3.5,
      range: 0.72,
      tracerLen: 18,
      pierce: false,
      laser: false,
    },
  };

  // ===== スプラトゥーン風3ステージ =====
  const STAGES = [
    {
      name: "BASS SKATEPARK",
      floorColor: "#2a3142",
      gridColor: "rgba(255, 255, 255, 0.045)",
      obstacles: [
        { x: 255, y: 185, w: 92, h: 120, style: "ramp", color: "#ff5e7e", tag: "BASS" },
        { x: 813, y: 465, w: 92, h: 120, style: "ramp", color: "#42d9c8", tag: "INK!" },
        { x: 255, y: 505, w: 135, h: 52, style: "block", color: "#ffb703", tag: ">>>" },
        { x: 770, y: 215, w: 135, h: 52, style: "block", color: "#8338ec", tag: "<<<" },
      ],
      highGrounds: [
        { x: 475, y: 295, w: 210, h: 175, label: "HIGH" },
      ],
      grates: [
        { x: 525, y: 150, w: 110, h: 75 },
        { x: 525, y: 535, w: 110, h: 75 },
      ],
      jumpPads: [
        { x: 145, y: 165, tx: 520, ty: 380 },
        { x: 1015, y: 595, tx: 640, ty: 380 },
      ],
    },
    {
      name: "PORT AXOLOTL",
      floorColor: "#26303d",
      gridColor: "rgba(255, 255, 255, 0.045)",
      obstacles: [
        { x: 325, y: 220, w: 155, h: 56, style: "container", color: "#e63946", tag: "AXO-01" },
        { x: 680, y: 495, w: 155, h: 56, style: "container", color: "#2a9d8f", tag: "AXO-02" },
        { x: 325, y: 495, w: 155, h: 56, style: "container", color: "#f4a261", tag: "CARGO" },
        { x: 680, y: 220, w: 155, h: 56, style: "container", color: "#457b9d", tag: "PORT" },
        { x: 552, y: 345, w: 56, h: 80, style: "block", color: "#e9c46a", tag: "!" },
      ],
      highGrounds: [
        { x: 150, y: 315, w: 96, h: 145, label: "DECK" },
        { x: 914, y: 315, w: 96, h: 145, label: "DECK" },
      ],
      grates: [
        { x: 495, y: 235, w: 170, h: 56 },
        { x: 495, y: 480, w: 170, h: 56 },
      ],
      jumpPads: [
        { x: 198, y: 585, tx: 580, ty: 508 },
        { x: 962, y: 185, tx: 580, ty: 262 },
      ],
    },
    {
      name: "INK MUSEUM",
      floorColor: "#2d2a3d",
      gridColor: "rgba(255, 255, 255, 0.05)",
      obstacles: [
        { x: 470, y: 195, w: 220, h: 40, style: "gallery", color: "#ff70a6", tag: "ART" },
        { x: 470, y: 535, w: 220, h: 40, style: "gallery", color: "#70d6ff", tag: "POP" },
        { x: 295, y: 325, w: 60, h: 120, style: "gallery", color: "#ffd670", tag: "MUSEUM" },
        { x: 805, y: 325, w: 60, h: 120, style: "gallery", color: "#b8f2e6", tag: "MUSEUM" },
      ],
      highGrounds: [
        { x: 165, y: 160, w: 105, h: 95, label: "STAGE" },
        { x: 890, y: 515, w: 105, h: 95, label: "STAGE" },
      ],
      grates: [
        { x: 485, y: 315, w: 190, h: 140 },
      ],
      jumpPads: [
        { x: 215, y: 575, tx: 580, ty: 385 },
        { x: 945, y: 195, tx: 580, ty: 385 },
      ],
    },
  ];

  // ===== 補給箱アイテム =====
  const SUPPLY_TYPES = [
    { id: "heal", label: "メディキット", icon: "🩹", color: "#5cff9d" },
    { id: "shield", label: "インクアーマー", icon: "🛡️", color: "#5ce1ff" },
    { id: "overdrive", label: "ラピッド強化", icon: "⚡", color: "#ffe866" },
  ];

  // ===== DOM参照 =====
  const hud = document.getElementById("hud");
  const weaponBar = document.getElementById("weaponBar");
  const titleOverlay = document.getElementById("titleOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const resultOverlay = document.getElementById("resultOverlay");
  const roundBanner = document.getElementById("roundBanner");
  const bannerSub = document.getElementById("bannerSub");
  const bannerMain = document.getElementById("bannerMain");

  const hudP1Avatar = document.getElementById("hudP1Avatar");
  const hudP2Avatar = document.getElementById("hudP2Avatar");
  const hudP1Name = document.getElementById("hudP1Name");
  const hudP2Name = document.getElementById("hudP2Name");
  const hudP1Weapon = document.getElementById("hudP1Weapon");
  const hudP2Weapon = document.getElementById("hudP2Weapon");
  const hudP1Hp = document.getElementById("hudP1Hp");
  const hudP2Hp = document.getElementById("hudP2Hp");
  const hudP1HpText = document.getElementById("hudP1HpText");
  const hudP2HpText = document.getElementById("hudP2HpText");
  const hudP1Ammo = document.getElementById("hudP1Ammo");
  const hudP2Ammo = document.getElementById("hudP2Ammo");
  const hudP1Dash = document.getElementById("hudP1Dash");
  const hudP2Dash = document.getElementById("hudP2Dash");
  const hudP1Skill = document.getElementById("hudP1Skill");
  const hudP2Skill = document.getElementById("hudP2Skill");

  const hudStageName = document.getElementById("hudStageName");
  const scoreP1 = document.getElementById("scoreP1");
  const scoreP2 = document.getElementById("scoreP2");
  const hudRoundInfo = document.getElementById("hudRoundInfo");
  const turfP1Bar = document.getElementById("turfP1Bar");
  const turfP2Bar = document.getElementById("turfP2Bar");
  const turfP1Text = document.getElementById("turfP1Text");
  const turfP2Text = document.getElementById("turfP2Text");

  const difficultySection = document.getElementById("difficultySection");
  const p2ColorLabel = document.getElementById("p2ColorLabel");
  const controlsGuide = document.getElementById("controlsGuide");
  const btnMute = document.getElementById("btnMute");
  const btnPause = document.getElementById("btnPause");

  // ===== ゲーム設定＆状態 =====
  const config = {
    mode: "cpu",
    difficulty: "normal",
    winRounds: 2,
    p1Skin: 0,
    p2Skin: 1,
    p1Weapon: "ar",
  };

  let state = "title";
  let time = 0;
  let roundNumber = 1;
  let stageIndex = 0;
  let scores = [0, 0];
  let players = [];
  let bullets = [];
  let bombs = [];
  let supplies = [];
  let shells = [];
  let particles = [];
  let floatingTexts = [];
  let damageFlash = 0;

  let supplySpawnTimer = 5.0;
  let stateTimer = 0;
  let slowMoTimer = 0;
  let screenShake = 0;
  let matchStats = [
    { hits: 0, damage: 0, painted: 0 },
    { hits: 0, damage: 0, painted: 0 },
  ];

  // ===== 入力状態 =====
  const keys = new Set();
  const mouse = { x: W / 2, y: H / 2, down: false, rightDown: false };

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  const rand = (min, max) => min + Math.random() * (max - min);
  const lerpAngle = (a, b, t) => {
    let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + diff * t;
  };

  // ===== インク塗りシステム =====
  function resetInkLayer() {
    inkCtx.clearRect(0, 0, W, H);
    inkGrid.fill(0);
    turfCounts = [0, 0];

    const st = STAGES[stageIndex];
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

  function pointInAnyRect(px, py, rects) {
    for (const r of rects) {
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return true;
    }
    return false;
  }

  function paintInk(x, y, radius, ownerIndex, color) {
    const st = STAGES[stageIndex];
    const teamVal = ownerIndex + 1;

    // オフスクリーンへスプラッシュ描画（障害物・金網外）
    inkCtx.save();
    inkCtx.beginPath();
    inkCtx.rect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
    inkCtx.clip();

    inkCtx.fillStyle = color;
    inkCtx.beginPath();
    inkCtx.arc(x, y, radius * 0.85, 0, Math.PI * 2);
    inkCtx.fill();

    // 飛沫（スプラトゥーンらしいインク飛び散り）
    const blobs = Math.min(8, Math.max(3, Math.floor(radius / 6)));
    for (let i = 0; i < blobs; i++) {
      const a = rand(0, Math.PI * 2);
      const d = rand(radius * 0.45, radius * 1.18);
      const br = rand(radius * 0.16, radius * 0.36);
      inkCtx.beginPath();
      inkCtx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, br, 0, Math.PI * 2);
      inkCtx.fill();
    }

    // 障害物と金網の上のインクを消去
    inkCtx.globalCompositeOperation = "destination-out";
    for (const ob of st.obstacles) {
      inkCtx.fillRect(ob.x, ob.y, ob.w, ob.h);
    }
    for (const gr of st.grates) {
      inkCtx.fillRect(gr.x, gr.y, gr.w, gr.h);
    }
    inkCtx.restore();

    // グリッド更新
    const minGx = clamp(Math.floor((x - radius) / CELL), 0, GRID_W - 1);
    const maxGx = clamp(Math.floor((x + radius) / CELL), 0, GRID_W - 1);
    const minGy = clamp(Math.floor((y - radius) / CELL), 0, GRID_H - 1);
    const maxGy = clamp(Math.floor((y + radius) / CELL), 0, GRID_H - 1);
    const r2 = radius * radius;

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
          turfCounts[ownerIndex]++;
          matchStats[ownerIndex].painted++;
        }
      }
    }
  }

  function getInkAt(x, y) {
    const gx = clamp(Math.floor(x / CELL), 0, GRID_W - 1);
    const gy = clamp(Math.floor(y / CELL), 0, GRID_H - 1);
    return inkGrid[gy * GRID_W + gx]; // 0:なし, 1:P1, 2:P2
  }

  // ===== ゆるキャラ・ウーパールーパー クラス =====
  class Axolotl {
    constructor(index, x, y, skin, isCPU, weaponId) {
      this.index = index;
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.radius = 22;
      this.skin = skin;
      this.isCPU = isCPU;
      this.name = index === 0 ? "P1 ウーパー" : isCPU ? "CPU ウーパー" : "P2 ウーパー";

      this.maxHp = 100;
      this.hp = 100;
      this.alive = true;
      this.angle = index === 0 ? 0 : Math.PI;
      this.swimPhase = rand(0, Math.PI * 2);

      this.weapon = WEAPONS[weaponId] || WEAPONS.ar;
      this.ammo = this.weapon.magSize;
      this.reloading = false;
      this.reloadTimer = 0;
      this.fireCooldown = 0;
      this.shootAnimTimer = 0;
      this.isADS = false;

      this.dashCooldown = 0;
      this.dashMaxCd = 2.4;
      this.dashTimer = 0;
      this.dashDirX = 1;
      this.dashDirY = 0;
      this.inInkDive = false;

      this.skillCooldown = 0;
      this.skillMaxCd = 6.0;

      // ジャンプパッド状態
      this.jumpTimer = 0;
      this.jumpDuration = 0.55;
      this.jumpStartX = x;
      this.jumpStartY = y;
      this.jumpTargetX = x;
      this.jumpTargetY = y;
      this.jumpPadCd = 0;

      this.shield = false;
      this.overdriveTimer = 0;
      this.hurtTimer = 0;
      this.timeSinceHit = 0;
      this.regenAccum = 0;
      this.enemyInkTick = 0;
      this.recoil = 0;
      this.afterimages = [];

      // AI用
      this.aiStrafeDir = Math.random() < 0.5 ? 1 : -1;
      this.aiStrafeTimer = rand(0.6, 1.5);
    }

    switchWeapon(weaponId) {
      const w = WEAPONS[weaponId];
      if (!w || w.id === this.weapon.id) return;
      this.weapon = w;
      this.ammo = w.magSize;
      this.reloading = false;
      this.reloadTimer = 0;
      this.fireCooldown = 0.15;
      addFloatingText(this.x, this.y - 30, w.name, "#ffe866");
      window.soundFX.reloadDone();
      if (this.index === 0) refreshWeaponBarUI();
    }

    startReload() {
      if (this.reloading || this.ammo >= this.weapon.magSize || !this.alive) return;
      this.reloading = true;
      this.reloadTimer = this.weapon.reloadTime;
      window.soundFX.reloadStart();
    }

    takeDamage(amount, knockX, knockY, attackerIndex, isCrit = false) {
      if (!this.alive || this.dashTimer > 0 || this.jumpTimer > 0) return false;

      if (this.shield) {
        this.shield = false;
        this.hurtTimer = 0.2;
        window.soundFX.shieldBreak();
        spawnBurst(this.x, this.y, "#5ce1ff", 18, 220);
        addFloatingText(this.x, this.y - 28, "ARMOR BREAK!", "#5ce1ff");
        return false;
      }

      this.hp = Math.max(0, this.hp - amount);
      this.hurtTimer = 0.26;
      this.timeSinceHit = 0;
      this.vx += knockX;
      this.vy += knockY;
      screenShake = Math.max(screenShake, Math.min(13, amount * 0.4));
      if (this.index === 0) damageFlash = Math.min(0.65, damageFlash + 0.35);

      if (attackerIndex !== undefined && attackerIndex !== this.index) {
        matchStats[attackerIndex].hits += 1;
        matchStats[attackerIndex].damage += Math.round(amount);
        // 被弾で相手のインクが少し飛び散る
        const attacker = players[attackerIndex];
        if (attacker) paintInk(this.x, this.y, 18, attackerIndex, attacker.skin.ink);
      }

      spawnBurst(this.x, this.y, this.skin.ink, 10, 200);
      addFloatingText(
        this.x,
        this.y - 26,
        isCrit ? `CRIT -${Math.round(amount)}!` : `-${Math.round(amount)}`,
        isCrit ? "#ffe866" : "#ff6b9e"
      );
      window.soundFX.hit(isCrit);

      if (this.hp <= 0) {
        this.alive = false;
        if (attackerIndex !== undefined && players[attackerIndex]) {
          // KO時にド派手なスプラッシュ塗り！
          paintInk(this.x, this.y, 72, attackerIndex, players[attackerIndex].skin.ink);
        }
        spawnBurst(this.x, this.y, this.skin.ink, 34, 320);
        spawnBurst(this.x, this.y, "#ffffff", 14, 220);
        window.soundFX.ko();
        screenShake = 18;
        slowMoTimer = 0.75;
        onPlayerKO(this.index);
      }
      return true;
    }

    tryDash(dirX, dirY) {
      if (this.dashCooldown > 0 || this.dashTimer > 0 || this.jumpTimer > 0 || !this.alive) return;
      let len = Math.hypot(dirX, dirY);
      if (len < 0.1) {
        dirX = Math.cos(this.angle);
        dirY = Math.sin(this.angle);
      } else {
        dirX /= len;
        dirY /= len;
      }
      const onOwnInk = getInkAt(this.x, this.y) === this.index + 1;
      this.dashDirX = dirX;
      this.dashDirY = dirY;
      this.dashTimer = onOwnInk ? 0.28 : 0.2;
      this.inInkDive = onOwnInk;
      this.dashCooldown = onOwnInk ? this.dashMaxCd * 0.75 : this.dashMaxCd;
      window.soundFX.dash(onOwnInk);
      spawnBurst(this.x, this.y, this.skin.ink, 12, 160);
      paintInk(this.x, this.y, 20, this.index, this.skin.ink);
    }

    tryShoot(stage) {
      if (this.fireCooldown > 0 || !this.alive || this.dashTimer > 0 || this.jumpTimer > 0 || this.reloading) return;
      if (this.ammo <= 0) {
        this.startReload();
        return;
      }

      const w = this.weapon;
      const rateMult = this.overdriveTimer > 0 ? 0.72 : 1.0;
      this.fireCooldown = w.fireRate * rateMult;
      this.shootAnimTimer = 0.22;
      this.recoil = w.recoil;
      this.ammo -= 1;

      const onHigh = pointInAnyRect(this.x, this.y, stage.highGrounds);
      const dmgMult = onHigh ? 1.12 : 1.0;
      const spreadBase = this.isADS ? w.adsSpread : w.spread;

      const muzzleDist = 30;
      const mx = this.x + Math.cos(this.angle) * muzzleDist;
      const my = this.y + Math.sin(this.angle) * muzzleDist;

      // マズルフラッシュ
      particles.push({
        x: mx,
        y: my,
        vx: 0,
        vy: 0,
        r: w.id === "shotgun" || w.id === "sniper" ? 15 : 10,
        color: "#fff3b0",
        life: 0.06,
        maxLife: 0.06,
        type: "flash",
      });

      // 薬莢（シェル）排出
      const ejectAng = this.angle + Math.PI / 2 + rand(-0.35, 0.35);
      shells.push({
        x: this.x + Math.cos(this.angle) * 8,
        y: this.y + Math.sin(this.angle) * 8,
        vx: Math.cos(ejectAng) * rand(90, 150),
        vy: Math.sin(ejectAng) * rand(90, 150),
        rot: rand(0, Math.PI * 2),
        vrot: rand(-14, 14),
        life: 2.2,
      });

      for (let i = 0; i < w.count; i++) {
        let offset = 0;
        if (w.count > 1) {
          offset = ((i / (w.count - 1)) - 0.5) * spreadBase + rand(-0.03, 0.03);
        } else {
          offset = rand(-spreadBase, spreadBase);
        }
        const a = this.angle + offset;
        bullets.push({
          owner: this.index,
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
          dropTimer: 0.05,
        });
      }

      // 発射反動＆足元ちょっと塗り
      this.vx -= Math.cos(this.angle) * w.recoil * 7;
      this.vy -= Math.sin(this.angle) * w.recoil * 7;
      paintInk(this.x, this.y, 12, this.index, this.skin.ink);
      window.soundFX.shoot(w.id);

      if (this.ammo <= 0) {
        this.startReload();
      }
    }

    tryBomb() {
      if (this.skillCooldown > 0 || !this.alive || this.jumpTimer > 0) return;
      this.skillCooldown = this.skillMaxCd;
      const mx = this.x + Math.cos(this.angle) * 28;
      const my = this.y + Math.sin(this.angle) * 28;
      bombs.push({
        owner: this.index,
        x: mx,
        y: my,
        vx: Math.cos(this.angle) * 390,
        vy: Math.sin(this.angle) * 390,
        radius: 13,
        color: this.skin.ink,
        life: 1.05,
        maxLife: 1.05,
      });
      window.soundFX.bombLaunch();
      spawnBurst(mx, my, this.skin.ink, 8, 120);
    }

    update(dt, enemy, stage) {
      if (!this.alive) return;

      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      this.skillCooldown = Math.max(0, this.skillCooldown - dt);
      this.hurtTimer = Math.max(0, this.hurtTimer - dt);
      this.shootAnimTimer = Math.max(0, this.shootAnimTimer - dt);
      this.recoil = Math.max(0, this.recoil - dt * 42);
      this.jumpPadCd = Math.max(0, this.jumpPadCd - dt);
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
      this.timeSinceHit += dt;

      const inkHere = getInkAt(this.x, this.y);
      const onOwnInk = inkHere === this.index + 1;
      const onEnemyInk = inkHere !== 0 && !onOwnInk;

      // リロード進行（自色インク上だと1.45倍速！）
      if (this.reloading) {
        this.reloadTimer -= dt * (onOwnInk ? 1.45 : 1.0);
        if (this.reloadTimer <= 0) {
          this.reloading = false;
          this.ammo = this.weapon.magSize;
          window.soundFX.reloadDone();
          addFloatingText(this.x, this.y - 28, "RELOADED!", "#ffe866");
        }
      }

      // ジャンプパッド飛行中
      if (this.jumpTimer > 0) {
        this.jumpTimer = Math.max(0, this.jumpTimer - dt);
        const t = 1 - this.jumpTimer / this.jumpDuration;
        this.x = this.jumpStartX + (this.jumpTargetX - this.jumpStartX) * t;
        this.y = this.jumpStartY + (this.jumpTargetY - this.jumpStartY) * t;
        if (this.jumpTimer <= 0) {
          paintInk(this.x, this.y, 34, this.index, this.skin.ink);
          spawnBurst(this.x, this.y, this.skin.ink, 14, 180);
        }
        return;
      }

      // 敵インク上のスリップダメージ（少量・HP 10以下にはしない）
      if (onEnemyInk && this.dashTimer <= 0) {
        this.enemyInkTick += dt;
        if (this.enemyInkTick >= 0.65) {
          this.enemyInkTick = 0;
          if (this.hp > 10) {
            this.hp = Math.max(10, this.hp - 2);
            this.timeSinceHit = Math.min(this.timeSinceHit, 2.0);
          }
        }
      } else {
        this.enemyInkTick = 0;
      }

      // 自然回復（自色インク上だと早い）
      if (this.timeSinceHit > 3.8 && this.hp < this.maxHp && !onEnemyInk) {
        this.regenAccum += dt * (onOwnInk ? 9.0 : 4.0);
        if (this.regenAccum >= 1) {
          const heal = Math.floor(this.regenAccum);
          this.regenAccum -= heal;
          this.hp = Math.min(this.maxHp, this.hp + heal);
        }
      }

      // 入力 / AI
      let moveX = 0;
      let moveY = 0;
      let wantShoot = false;
      let wantDash = false;
      let wantBomb = false;
      this.isADS = false;

      if (this.isCPU) {
        const ai = computeAI(this, enemy, stage, dt);
        moveX = ai.moveX;
        moveY = ai.moveY;
        this.angle = lerpAngle(this.angle, ai.targetAngle, clamp(dt * ai.turnSpeed, 0, 1));
        wantShoot = ai.shoot;
        wantDash = ai.dash;
        wantBomb = ai.bomb;
        this.isADS = ai.ads;
      } else if (this.index === 0) {
        if (keys.has("KeyW")) moveY -= 1;
        if (keys.has("KeyS")) moveY += 1;
        if (keys.has("KeyA")) moveX -= 1;
        if (keys.has("KeyD")) moveX += 1;
        if (keys.has("KeyR")) this.startReload();

        if (config.mode === "cpu") {
          this.angle = Math.atan2(mouse.y - this.y, mouse.x - this.x);
          wantShoot = mouse.down || keys.has("KeyF");
          this.isADS = mouse.rightDown;
          wantDash = keys.has("Space");
          wantBomb = keys.has("KeyE") || keys.has("ShiftLeft");
        } else {
          const toEnemy = Math.atan2(enemy.y - this.y, enemy.x - this.x);
          this.angle = lerpAngle(this.angle, toEnemy, clamp(dt * 14, 0, 1));
          wantShoot = keys.has("KeyF");
          wantDash = keys.has("KeyG") || keys.has("Space");
          wantBomb = keys.has("KeyH") || keys.has("KeyE");
        }
      } else {
        if (keys.has("ArrowUp")) moveY -= 1;
        if (keys.has("ArrowDown")) moveY += 1;
        if (keys.has("ArrowLeft")) moveX -= 1;
        if (keys.has("ArrowRight")) moveX += 1;

        const toEnemy = Math.atan2(enemy.y - this.y, enemy.x - this.x);
        this.angle = lerpAngle(this.angle, toEnemy, clamp(dt * 14, 0, 1));
        wantShoot = keys.has("Slash") || keys.has("KeyM") || keys.has("Enter");
        wantDash = keys.has("Period") || keys.has("KeyK") || keys.has("ShiftRight");
        wantBomb = keys.has("Comma") || keys.has("KeyL");
      }

      if (wantDash) this.tryDash(moveX, moveY);
      if (wantBomb) this.tryBomb();
      if (wantShoot) this.tryShoot(stage);

      // 移動物理
      if (this.dashTimer > 0) {
        this.dashTimer = Math.max(0, this.dashTimer - dt);
        const dashSpeed = this.inInkDive ? 740 : 620;
        this.vx = this.dashDirX * dashSpeed;
        this.vy = this.dashDirY * dashSpeed;
        this.afterimages.push({ x: this.x, y: this.y, angle: this.angle, alpha: 0.55 });
        if (this.inInkDive && Math.random() < 0.55) {
          paintInk(this.x, this.y, 16, this.index, this.skin.ink);
        }
      } else {
        this.inInkDive = false;
        const len = Math.hypot(moveX, moveY);
        let speedMult = this.weapon.moveMult;
        if (onOwnInk) speedMult *= 1.24;
        else if (onEnemyInk) speedMult *= 0.68;
        if (this.isADS) speedMult *= 0.72;
        if (this.overdriveTimer > 0) speedMult *= 1.15;

        const maxSpeed = 250 * speedMult;
        if (len > 0) {
          moveX /= len;
          moveY /= len;
          this.vx += moveX * 1650 * dt;
          this.vy += moveY * 1650 * dt;
        }
        const drag = Math.pow(0.0008, dt);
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

      for (const ob of stage.obstacles) {
        resolveCircleRect(this, ob);
      }

      // ジャンプパッド判定
      if (this.jumpPadCd <= 0) {
        for (const jp of stage.jumpPads) {
          if (dist(this.x, this.y, jp.x, jp.y) < 26) {
            this.jumpStartX = this.x;
            this.jumpStartY = this.y;
            this.jumpTargetX = jp.tx;
            this.jumpTargetY = jp.ty;
            this.jumpTimer = this.jumpDuration;
            this.jumpPadCd = 1.6;
            window.soundFX.jumpPad();
            addFloatingText(this.x, this.y - 24, "SUPER JUMP!", "#ffe866");
            spawnBurst(this.x, this.y, "#ffe866", 12, 160);
            break;
          }
        }
      }

      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].alpha -= dt * 3.5;
        if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
      }
    }
  }

  function resolveCircleRect(entity, rect) {
    const closestX = clamp(entity.x, rect.x, rect.x + rect.w);
    const closestY = clamp(entity.y, rect.y, rect.y + rect.h);
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const d2 = dx * dx + dy * dy;
    if (d2 < entity.radius * entity.radius) {
      const d = Math.sqrt(d2);
      if (d > 0.001) {
        const overlap = entity.radius - d;
        entity.x += (dx / d) * overlap;
        entity.y += (dy / d) * overlap;
      } else {
        const leftPen = Math.abs(entity.x - rect.x);
        const rightPen = Math.abs(rect.x + rect.w - entity.x);
        const topPen = Math.abs(entity.y - rect.y);
        const bottomPen = Math.abs(rect.y + rect.h - entity.y);
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
        if (minPen === leftPen) entity.x = rect.x - entity.radius;
        else if (minPen === rightPen) entity.x = rect.x + rect.w + entity.radius;
        else if (minPen === topPen) entity.y = rect.y - entity.radius;
        else entity.y = rect.y + rect.h + entity.radius;
      }
      return true;
    }
    return false;
  }

  function hasLineOfSight(x1, y1, x2, y2, obstacles) {
    const steps = 16;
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

  // ===== CPU AI =====
  function computeAI(me, enemy, stage, dt) {
    const params =
      config.difficulty === "easy"
        ? { aimError: 0.22, turnSpeed: 5.5, dodgeChance: 0.25, predict: 0.15, shootRate: 0.55 }
        : config.difficulty === "hard"
        ? { aimError: 0.035, turnSpeed: 13.5, dodgeChance: 0.85, predict: 0.72, shootRate: 0.95 }
        : { aimError: 0.1, turnSpeed: 9.0, dodgeChance: 0.55, predict: 0.45, shootRate: 0.78 };

    me.aiStrafeTimer -= dt;
    if (me.aiStrafeTimer <= 0) {
      me.aiStrafeDir *= -1;
      me.aiStrafeTimer = rand(0.55, 1.35);
    }

    const dToEnemy = dist(me.x, me.y, enemy.x, enemy.y);
    const los = hasLineOfSight(me.x, me.y, enemy.x, enemy.y, stage.obstacles);

    const bulletTime = clamp(dToEnemy / me.weapon.speed, 0, 0.7) * params.predict;
    const aimX = enemy.x + enemy.vx * bulletTime;
    const aimY = enemy.y + enemy.vy * bulletTime;
    const targetAngle = Math.atan2(aimY - me.y, aimX - me.x) + Math.sin(time * 4.5) * params.aimError;

    let moveX = 0;
    let moveY = 0;
    let targetSupply = null;
    for (const s of supplies) {
      const ds = dist(me.x, me.y, s.x, s.y);
      if (ds < 320 && (s.type.id !== "heal" || me.hp < 75)) {
        targetSupply = s;
        break;
      }
    }

    if (targetSupply) {
      const ang = Math.atan2(targetSupply.y - me.y, targetSupply.x - me.x);
      moveX += Math.cos(ang);
      moveY += Math.sin(ang);
    } else {
      const idealDist = me.weapon.id === "shotgun" ? 170 : me.weapon.id === "sniper" ? 410 : 280;
      const toEnemyAngle = Math.atan2(enemy.y - me.y, enemy.x - me.x);
      if (dToEnemy > idealDist + 50 || !los) {
        moveX += Math.cos(toEnemyAngle) * 0.9;
        moveY += Math.sin(toEnemyAngle) * 0.9;
      } else if (dToEnemy < idealDist - 55) {
        moveX -= Math.cos(toEnemyAngle) * 0.85;
        moveY -= Math.sin(toEnemyAngle) * 0.85;
      }
      moveX += Math.cos(toEnemyAngle + (Math.PI / 2) * me.aiStrafeDir) * 0.95;
      moveY += Math.sin(toEnemyAngle + (Math.PI / 2) * me.aiStrafeDir) * 0.95;
    }

    for (const ob of stage.obstacles) {
      const cx = ob.x + ob.w / 2;
      const cy = ob.y + ob.h / 2;
      const dx = me.x - cx;
      const dy = me.y - cy;
      const d = Math.hypot(dx, dy);
      const safeR = Math.max(ob.w, ob.h) * 0.62 + 46;
      if (d < safeR && d > 1) {
        const push = (safeR - d) / safeR;
        moveX += (dx / d) * push * 2.2;
        moveY += (dy / d) * push * 2.2;
      }
    }

    const margin = 72;
    if (me.x < ARENA.left + margin) moveX += 1.4;
    if (me.x > ARENA.right - margin) moveX -= 1.4;
    if (me.y < ARENA.top + margin) moveY += 1.4;
    if (me.y > ARENA.bottom - margin) moveY -= 1.4;

    let dash = false;
    for (const b of bullets) {
      if (b.owner === me.index) continue;
      const db = dist(me.x, me.y, b.x, b.y);
      if (db < 145) {
        const dot = (me.x - b.x) * b.vx + (me.y - b.y) * b.vy;
        if (dot > 0) {
          const bAng = Math.atan2(b.vy, b.vx);
          moveX += Math.cos(bAng + Math.PI / 2) * 2.4;
          moveY += Math.sin(bAng + Math.PI / 2) * 2.4;
          if (db < 90 && me.dashCooldown <= 0 && Math.random() < params.dodgeChance) {
            dash = true;
          }
        }
      }
    }

    const shoot = enemy.alive && los && dToEnemy < 720 && Math.random() < params.shootRate;
    const bomb = enemy.alive && los && dToEnemy < 430 && me.skillCooldown <= 0 && Math.random() < 0.025;
    const ads = me.weapon.id === "sniper" && los && dToEnemy > 240;

    return { moveX, moveY, targetAngle, shoot, dash, bomb, ads, turnSpeed: params.turnSpeed };
  }

  // ===== エフェクト＆ボム =====
  function spawnBurst(x, y, color, count, maxSpeed) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(maxSpeed * 0.2, maxSpeed);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: rand(2.5, 6.5),
        color,
        life: rand(0.24, 0.52),
        maxLife: 0.52,
        type: "splat",
      });
    }
  }

  function addFloatingText(x, y, text, color) {
    floatingTexts.push({ x, y, text, color, life: 0.88, maxLife: 0.88 });
  }

  function explodeBomb(bm) {
    window.soundFX.bombExplode();
    screenShake = Math.max(screenShake, 14);
    paintInk(bm.x, bm.y, 78, bm.owner, bm.color);
    spawnBurst(bm.x, bm.y, bm.color, 28, 300);
    spawnBurst(bm.x, bm.y, "#ffffff", 10, 200);

    particles.push({
      x: bm.x,
      y: bm.y,
      vx: 0,
      vy: 0,
      r: 18,
      maxR: 122,
      color: bm.color,
      life: 0.32,
      maxLife: 0.32,
      type: "ring",
    });

    for (const p of players) {
      if (!p.alive || p.index === bm.owner) continue;
      const d = dist(bm.x, bm.y, p.x, p.y);
      if (d < 120 + p.radius) {
        const ang = Math.atan2(p.y - bm.y, p.x - bm.x);
        const dmg = Math.round(34 * (1 - d / 165));
        p.takeDamage(Math.max(14, dmg), Math.cos(ang) * 340, Math.sin(ang) * 340, bm.owner, false);
      }
    }
  }

  function spawnSupply(stage) {
    if (supplies.length >= 2) return;
    for (let attempt = 0; attempt < 25; attempt++) {
      const x = rand(ARENA.left + 90, ARENA.right - 90);
      const y = rand(ARENA.top + 70, ARENA.bottom - 70);
      if (!pointInAnyRect(x, y, stage.obstacles)) {
        const type = SUPPLY_TYPES[Math.floor(Math.random() * SUPPLY_TYPES.length)];
        supplies.push({ x, y, radius: 19, type, bob: rand(0, Math.PI * 2), life: 16 });
        spawnBurst(x, y, type.color, 10, 110);
        return;
      }
    }
  }

  // ===== 試合進行 =====
  function startMatch() {
    scores = [0, 0];
    roundNumber = 1;
    stageIndex = Math.floor(Math.random() * STAGES.length);
    matchStats = [
      { hits: 0, damage: 0, painted: 0 },
      { hits: 0, damage: 0, painted: 0 },
    ];
    titleOverlay.classList.add("hidden");
    resultOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    weaponBar.classList.toggle("hidden", config.mode !== "cpu");
    startRound();
  }

  function startRound() {
    bullets = [];
    bombs = [];
    supplies = [];
    shells = [];
    particles = [];
    floatingTexts = [];
    supplySpawnTimer = 4.5;
    slowMoTimer = 0;
    damageFlash = 0;

    resetInkLayer();

    const p1Skin = AXOLOTL_SKINS[config.p1Skin];
    const p2Skin = AXOLOTL_SKINS[config.p2Skin];
    const cpuWeapons = ["ar", "shotgun", "sniper", "smg"];
    const p2W = config.mode === "cpu" ? cpuWeapons[(roundNumber - 1) % cpuWeapons.length] : config.p1Weapon;

    players = [
      new Axolotl(0, ARENA.left + 88, (ARENA.top + ARENA.bottom) / 2, p1Skin, false, config.p1Weapon),
      new Axolotl(1, ARENA.right - 88, (ARENA.top + ARENA.bottom) / 2, p2Skin, config.mode === "cpu", p2W),
    ];

    // 初期リスポーン地点に自色インクを塗る
    paintInk(players[0].x, players[0].y, 52, 0, p1Skin.ink);
    paintInk(players[1].x, players[1].y, 52, 1, p2Skin.ink);

    updateHudStatic();
    updateHudDynamic();
    refreshWeaponBarUI();

    state = "intro";
    stateTimer = 1.55;
    showBanner(`ROUND ${roundNumber} — ${STAGES[stageIndex].name}`, "READY...");
    window.soundFX.countdown(false);
  }

  function onPlayerKO(loserIndex) {
    if (state !== "playing") return;
    const winnerIndex = loserIndex === 0 ? 1 : 0;
    scores[winnerIndex] += 1;
    state = "roundEnd";
    stateTimer = 2.1;
    updateHudDynamic();
    showBanner("SPLATTED!", `${players[winnerIndex].name} WIN!`);
  }

  function finishMatch(winnerIndex) {
    state = "matchEnd";
    hideBanner();
    window.soundFX.win();

    const p1Pct = Math.round((turfCounts[0] / paintableCells) * 100);
    const p2Pct = Math.round((turfCounts[1] / paintableCells) * 100);
    document.getElementById("resultWinner").textContent = `${players[winnerIndex].name}の勝利！`;
    document.getElementById("resultScore").textContent = `${scores[0]} - ${scores[1]}`;
    document.getElementById("resultStats").innerHTML = `
      <div><b>${players[0].name}</b>：命中 ${matchStats[0].hits}回 ／ 与ダメージ ${matchStats[0].damage} ／ 最終塗り ${p1Pct}%</div>
      <div><b>${players[1].name}</b>：命中 ${matchStats[1].hits}回 ／ 与ダメージ ${matchStats[1].damage} ／ 最終塗り ${p2Pct}%</div>
    `;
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

  function updateHudStatic() {
    const st = STAGES[stageIndex];
    hudStageName.textContent = st.name;
    hudRoundInfo.textContent = `R${roundNumber} (${config.winRounds}本先取)`;

    hudP1Name.textContent = players[0].name;
    hudP2Name.textContent = players[1].name;
    hudP1Avatar.style.background = `radial-gradient(circle at 35% 35%, ${players[0].skin.belly}, ${players[0].skin.body})`;
    hudP1Avatar.style.borderColor = players[0].skin.ink;
    hudP2Avatar.style.background = `radial-gradient(circle at 35% 35%, ${players[1].skin.belly}, ${players[1].skin.body})`;
    hudP2Avatar.style.borderColor = players[1].skin.ink;
    turfP1Bar.style.background = players[0].skin.ink;
    turfP2Bar.style.background = players[1].skin.ink;
  }

  function updateHudDynamic() {
    if (players.length < 2) return;
    const p1 = players[0];
    const p2 = players[1];

    scoreP1.textContent = scores[0];
    scoreP2.textContent = scores[1];

    hudP1Hp.style.width = `${(p1.hp / p1.maxHp) * 100}%`;
    hudP1HpText.textContent = `${Math.ceil(p1.hp)} / ${p1.maxHp}`;
    hudP1Weapon.textContent = p1.weapon.name;
    hudP1Ammo.textContent = p1.reloading ? "RELOAD" : `${p1.ammo} / ${p1.weapon.magSize}`;
    hudP1Dash.style.width = `${(1 - p1.dashCooldown / p1.dashMaxCd) * 100}%`;
    hudP1Skill.style.width = `${(1 - p1.skillCooldown / p1.skillMaxCd) * 100}%`;

    hudP2Hp.style.width = `${(p2.hp / p2.maxHp) * 100}%`;
    hudP2HpText.textContent = `${Math.ceil(p2.hp)} / ${p2.maxHp}`;
    hudP2Weapon.textContent = p2.weapon.name;
    hudP2Ammo.textContent = p2.reloading ? "RELOAD" : `${p2.ammo} / ${p2.weapon.magSize}`;
    hudP2Dash.style.width = `${(1 - p2.dashCooldown / p2.dashMaxCd) * 100}%`;
    hudP2Skill.style.width = `${(1 - p2.skillCooldown / p2.skillMaxCd) * 100}%`;

    const totalPainted = Math.max(1, turfCounts[0] + turfCounts[1]);
    const p1Ratio = (turfCounts[0] / totalPainted) * 100;
    turfP1Bar.style.width = `${p1Ratio}%`;
    turfP2Bar.style.width = `${100 - p1Ratio}%`;
    turfP1Text.textContent = `${Math.round((turfCounts[0] / paintableCells) * 100)}%`;
    turfP2Text.textContent = `${Math.round((turfCounts[1] / paintableCells) * 100)}%`;
  }

  function refreshWeaponBarUI() {
    if (!players[0]) return;
    document.querySelectorAll("#weaponBar .wslot").forEach((el) => {
      el.classList.toggle("active", el.dataset.w === players[0].weapon.id);
    });
  }

  // ===== メイン更新 =====
  function update(rawDt) {
    const dt = Math.min(rawDt, 0.05);
    time += dt;
    damageFlash = Math.max(0, damageFlash - dt * 1.8);

    if (state === "paused" || state === "title" || state === "matchEnd") return;

    let simDt = dt;
    if (slowMoTimer > 0) {
      slowMoTimer = Math.max(0, slowMoTimer - dt);
      simDt = dt * 0.25;
    }
    screenShake = Math.max(0, screenShake - dt * 36);

    const stage = STAGES[stageIndex];

    if (state === "intro") {
      stateTimer -= dt;
      if (stateTimer <= 0.45 && bannerMain.textContent === "READY...") {
        showBanner(`ROUND ${roundNumber}`, "GO!!");
        window.soundFX.countdown(true);
      }
      if (stateTimer <= 0) {
        state = "playing";
        hideBanner();
      }
      return;
    }

    if (state === "roundEnd") {
      stateTimer -= dt;
      updateEffects(simDt);
      if (stateTimer <= 0) {
        if (scores[0] >= config.winRounds) finishMatch(0);
        else if (scores[1] >= config.winRounds) finishMatch(1);
        else {
          roundNumber += 1;
          stageIndex = (stageIndex + 1) % STAGES.length;
          startRound();
        }
      }
      return;
    }

    players[0].update(simDt, players[1], stage);
    players[1].update(simDt, players[0], stage);

    // プレイヤー同士押し出し
    if (players[0].alive && players[1].alive && players[0].jumpTimer <= 0 && players[1].jumpTimer <= 0) {
      const dx = players[1].x - players[0].x;
      const dy = players[1].y - players[0].y;
      const d = Math.hypot(dx, dy);
      const minD = players[0].radius + players[1].radius;
      if (d < minD && d > 0.01) {
        const push = (minD - d) * 0.5;
        players[0].x -= (dx / d) * push;
        players[0].y -= (dy / d) * push;
        players[1].x += (dx / d) * push;
        players[1].y += (dy / d) * push;
      }
    }

    // 弾更新
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * simDt;
      b.y += b.vy * simDt;
      b.life -= simDt;
      b.dropTimer -= simDt;

      // 飛翔中のインク滴り
      if (b.dropTimer <= 0) {
        b.dropTimer = 0.055;
        paintInk(b.x, b.y, b.inkRadius * 0.55, b.owner, b.color);
      }

      let remove = b.life <= 0;
      if (b.x < ARENA.left || b.x > ARENA.right || b.y < ARENA.top || b.y > ARENA.bottom) {
        remove = true;
      }

      if (!remove) {
        for (const ob of stage.obstacles) {
          if (b.x >= ob.x && b.x <= ob.x + ob.w && b.y >= ob.y && b.y <= ob.y + ob.h) {
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        for (const p of players) {
          if (p.index === b.owner || !p.alive || p.jumpTimer > 0) continue;
          if (dist(b.x, b.y, p.x, p.y) < b.radius + p.radius) {
            const ang = Math.atan2(b.vy, b.vx);
            p.takeDamage(b.damage, Math.cos(ang) * 145, Math.sin(ang) * 145, b.owner, b.isCrit);
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        paintInk(b.x, b.y, b.inkRadius, b.owner, b.color);
        spawnBurst(b.x, b.y, b.color, 4, 110);
        bullets.splice(i, 1);
      }
    }

    // ボム更新
    for (let i = bombs.length - 1; i >= 0; i--) {
      const bm = bombs[i];
      bm.x += bm.vx * simDt;
      bm.y += bm.vy * simDt;
      bm.vx *= Math.pow(0.28, simDt);
      bm.vy *= Math.pow(0.28, simDt);
      bm.life -= simDt;

      // 壁跳ね返り
      if (bm.x - bm.radius < ARENA.left || bm.x + bm.radius > ARENA.right) bm.vx *= -0.7;
      if (bm.y - bm.radius < ARENA.top || bm.y + bm.radius > ARENA.bottom) bm.vy *= -0.7;
      bm.x = clamp(bm.x, ARENA.left + bm.radius, ARENA.right - bm.radius);
      bm.y = clamp(bm.y, ARENA.top + bm.radius, ARENA.bottom - bm.radius);

      let detonate = bm.life <= 0;
      for (const p of players) {
        if (p.index === bm.owner || !p.alive) continue;
        if (dist(bm.x, bm.y, p.x, p.y) < bm.radius + p.radius) {
          detonate = true;
          break;
        }
      }
      if (detonate) {
        explodeBomb(bm);
        bombs.splice(i, 1);
      }
    }

    // 補給箱
    supplySpawnTimer -= simDt;
    if (supplySpawnTimer <= 0) {
      spawnSupply(stage);
      supplySpawnTimer = rand(6.0, 9.0);
    }

    for (let i = supplies.length - 1; i >= 0; i--) {
      const s = supplies[i];
      s.bob += simDt * 3.5;
      s.life -= simDt;
      if (s.life <= 0) {
        supplies.splice(i, 1);
        continue;
      }
      for (const p of players) {
        if (!p.alive || p.jumpTimer > 0) continue;
        if (dist(p.x, p.y, s.x, s.y) < p.radius + s.radius) {
          if (s.type.id === "heal") {
            p.hp = Math.min(p.maxHp, p.hp + 38);
            window.soundFX.heal();
            addFloatingText(p.x, p.y - 30, "HP +38!", "#5cff9d");
          } else if (s.type.id === "shield") {
            p.shield = true;
            window.soundFX.pickup();
            addFloatingText(p.x, p.y - 30, "INK ARMOR!", "#5ce1ff");
          } else if (s.type.id === "overdrive") {
            p.overdriveTimer = 7.0;
            window.soundFX.pickup();
            addFloatingText(p.x, p.y - 30, "RAPID FIRE!", "#ffe866");
          }
          spawnBurst(s.x, s.y, s.type.color, 14, 150);
          supplies.splice(i, 1);
          break;
        }
      }
    }

    updateEffects(simDt);
    updateHudDynamic();
  }

  function updateEffects(dt) {
    for (let i = shells.length - 1; i >= 0; i--) {
      const sh = shells[i];
      sh.life -= dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.vx *= Math.pow(0.015, dt);
      sh.vy *= Math.pow(0.015, dt);
      sh.rot += sh.vrot * dt;
      sh.vrot *= Math.pow(0.05, dt);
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
      ft.y -= 40 * dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
  }

  // ===== 描画 =====
  function render() {
    ctx.save();
    if (screenShake > 0.2) {
      ctx.translate(rand(-screenShake, screenShake), rand(-screenShake, screenShake));
    }

    const st = STAGES[stageIndex];

    // ストリート床ベース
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

    // センターライン装飾
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.setLineDash([12, 10]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2, ARENA.top);
    ctx.lineTo(W / 2, ARENA.bottom);
    ctx.stroke();
    ctx.setLineDash([]);

    // 高台ゾーン（床より一段高く見せる）
    for (const hg of st.highGrounds) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      roundRectPath(ctx, hg.x + 6, hg.y + 8, hg.w, hg.h, 12);
      ctx.fill();

      ctx.fillStyle = "#3a435c";
      roundRectPath(ctx, hg.x, hg.y, hg.w, hg.h, 12);
      ctx.fill();

      ctx.strokeStyle = "#ffe866";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = "rgba(255, 232, 102, 0.2)";
      ctx.font = "900 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`▲ ${hg.label} (+12% DMG)`, hg.x + hg.w / 2, hg.y + 18);
    }

    // オフスクリーン・インクレイヤーを合成！
    if (state !== "title") {
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.drawImage(inkCanvas, 0, 0);
      ctx.restore();
    }

    // 金網ゾーン（インク不可）
    for (const gr of st.grates) {
      ctx.save();
      ctx.fillStyle = "rgba(18, 22, 34, 0.55)";
      ctx.fillRect(gr.x, gr.y, gr.w, gr.h);
      ctx.strokeStyle = "rgba(210, 225, 255, 0.38)";
      ctx.lineWidth = 1.5;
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

      // 飛ぶ方向の矢印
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

    // アリーナ枠（スプラトゥーン風警戒枠）
    ctx.strokeStyle = "#4d597a";
    ctx.lineWidth = 4;
    roundRectPath(ctx, ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top, 12);
    ctx.stroke();

    if (state === "title") {
      drawTitleDemo();
      ctx.restore();
      return;
    }

    // 薬莢（シェル）
    for (const sh of shells) {
      ctx.save();
      ctx.globalAlpha = clamp(sh.life, 0, 1);
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = "#f2c94c";
      ctx.fillRect(-3.5, -1.5, 7, 3);
      ctx.restore();
    }

    // 障害物（コンテナ・グラフィティブロック）
    for (const ob of st.obstacles) {
      drawObstacle(ob);
    }

    // 補給箱
    for (const s of supplies) {
      drawSupply(s);
    }

    // プレイヤー（ジャンプ中のキャラは最後に上へ描画）
    const sortedPlayers = [...players].sort((a, b) => a.jumpTimer - b.jumpTimer);
    for (const p of sortedPlayers) {
      drawYuruAxolotl(p);
    }

    // 弾（弾道トレーサー付き）
    for (const b of bullets) {
      drawBullet(b);
    }

    // スプラッシュボム
    for (const bm of bombs) {
      drawBomb(bm);
    }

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
      } else if (pt.type === "flash") {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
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

    // ミニマップ（右下）
    drawMinimap(st);

    // 被弾ダメージフラッシュ
    if (damageFlash > 0) {
      const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.6);
      grad.addColorStop(0, "rgba(255,0,60,0)");
      grad.addColorStop(1, `rgba(255, 30, 85, ${damageFlash})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // レティクル（1P vs CPU）
    if (state === "playing" && config.mode === "cpu") {
      drawReticle(mouse.x, mouse.y, players[0]?.isADS);
    }

    ctx.restore();
  }

  function drawTitleDemo() {
    const d1 = new Axolotl(0, 190 + Math.sin(time) * 40, 310 + Math.cos(time * 1.2) * 30, AXOLOTL_SKINS[config.p1Skin], false, config.p1Weapon);
    d1.angle = Math.sin(time * 0.8) * 0.2;
    d1.swimPhase = time * 5;
    const d2 = new Axolotl(1, W - 190 + Math.cos(time * 0.9) * 40, 410 + Math.sin(time * 1.1) * 30, AXOLOTL_SKINS[config.p2Skin], true, "shotgun");
    d2.angle = Math.PI + Math.cos(time * 0.8) * 0.2;
    d2.swimPhase = time * 5 + 1.4;
    drawYuruAxolotl(d1);
    drawYuruAxolotl(d2);
  }

  function drawObstacle(ob) {
    ctx.save();
    // 立体影
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    roundRectPath(ctx, ob.x + 6, ob.y + 8, ob.w, ob.h, 10);
    ctx.fill();

    // 本体
    ctx.fillStyle = ob.color;
    roundRectPath(ctx, ob.x, ob.y, ob.w, ob.h, 10);
    ctx.fill();

    // コンテナのリブ線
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

    // 太めストリート枠線
    ctx.strokeStyle = "#141824";
    ctx.lineWidth = 3.5;
    roundRectPath(ctx, ob.x, ob.y, ob.w, ob.h, 10);
    ctx.stroke();

    // グラフィティタグ
    if (ob.tag) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      ctx.font = "900 italic 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ob.tag, ob.x + ob.w / 2, ob.y + ob.h / 2);
    }
    ctx.restore();
  }

  function drawSupply(s) {
    const by = s.y + Math.sin(s.bob) * 4;
    ctx.save();
    ctx.fillStyle = "#192030";
    ctx.strokeStyle = s.type.color;
    ctx.lineWidth = 3;
    roundRectPath(ctx, s.x - 18, by - 18, 36, 36, 9);
    ctx.fill();
    ctx.stroke();

    ctx.font = "19px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(s.type.icon, s.x, by + 1);
    ctx.restore();
  }

  function drawBullet(b) {
    ctx.save();
    const ang = Math.atan2(b.vy, b.vx);
    const tx = b.x - Math.cos(ang) * b.tracerLen;
    const ty = b.y - Math.sin(ang) * b.tracerLen;

    // 弾道トレーサー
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

    // 弾頭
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
    // 地面の影
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.beginPath();
    ctx.ellipse(bm.x, bm.y + 8, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 三角スプラッシュボム本体
    ctx.translate(bm.x, bm.y - arcLift);
    ctx.rotate(time * 8);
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
    // レーザーサイト（スナイパー or ADS中）
    if (p.alive && p.jumpTimer <= 0 && (p.weapon.laser || p.isADS)) {
      ctx.save();
      ctx.strokeStyle = p.index === 0 ? "rgba(255, 70, 140, 0.5)" : "rgba(70, 245, 120, 0.45)";
      ctx.lineWidth = p.weapon.laser ? 2 : 1.3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.angle) * 32, p.y + Math.sin(p.angle) * 32);
      ctx.lineTo(p.x + Math.cos(p.angle) * 520, p.y + Math.sin(p.angle) * 520);
      ctx.stroke();
      ctx.restore();
    }

    // 残像
    for (const ai of p.afterimages) {
      ctx.save();
      ctx.globalAlpha = ai.alpha * 0.45;
      ctx.translate(ai.x, ai.y);
      ctx.rotate(ai.angle);
      ctx.fillStyle = p.skin.ink;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // ジャンプ高さ演出
    let jumpLift = 0;
    let jumpScale = 1;
    if (p.jumpTimer > 0) {
      const jt = 1 - p.jumpTimer / p.jumpDuration;
      jumpLift = Math.sin(jt * Math.PI) * 65;
      jumpScale = 1 + Math.sin(jt * Math.PI) * 0.42;
    }

    ctx.save();
    // 足元の影
    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 16, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(p.x, p.y - jumpLift);
    ctx.scale(jumpScale, jumpScale);
    if (!p.alive) ctx.globalAlpha = 0.48;

    // インクダイブ潜伏中はインクの中からエラと目だけひょっこり！
    if (p.inInkDive && p.dashTimer > 0) {
      ctx.fillStyle = p.skin.ink;
      ctx.strokeStyle = "#181d2b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(5, -5, 3, 0, Math.PI * 2);
      ctx.arc(5, 5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.rotate(p.angle);

    const outline = "#261f30";
    const sway = Math.sin(p.swimPhase) * 4.5;
    const bounce = Math.sin(p.swimPhase * 2) * 0.04;
    ctx.scale(1 + bounce, 1 - bounce);

    const bodyCol = p.hurtTimer > 0 && Math.floor(p.hurtTimer * 24) % 2 === 0 ? "#ffffff" : p.skin.body;

    // 1. もちもち尻尾
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -7);
    ctx.quadraticCurveTo(-28, sway * 0.7 - 5, -34, sway);
    ctx.quadraticCurveTo(-28, sway * 0.7 + 5, -14, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. ぽてっとした短い手足
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.ellipse(-9, -17, 6.5, 4.5, -0.35, 0, Math.PI * 2);
    ctx.ellipse(-9, 17, 6.5, 4.5, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3. ゆるキャラ風ふっくら6本外鰓（エラ）
    const gillAngles = [-2.2, -1.8, -1.4, 1.4, 1.8, 2.2];
    for (let i = 0; i < gillAngles.length; i++) {
      const a = gillAngles[i] + Math.sin(p.swimPhase * 1.1 + i) * 0.12;
      const bx = 1 + Math.cos(a) * 13;
      const by = Math.sin(a) * 13;
      const ex = 1 + Math.cos(a) * 26;
      const ey = Math.sin(a) * 26;

      ctx.strokeStyle = outline;
      ctx.lineWidth = 8.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = p.skin.gill;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }

    // 4. 2頭身もちもち丸ボディ
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21.5, 18.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // お腹のハイライト
    ctx.fillStyle = p.skin.belly;
    ctx.beginPath();
    ctx.ellipse(-3, 0, 11, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // ぷにぷにほっぺ
    ctx.fillStyle = p.skin.cheek;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.ellipse(9, -11, 4.2, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(9, 11, 4.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = p.alive ? 1 : 0.48;

    // 5. ゆるキャラアクセサリー
    drawAccessory(p.skin);

    // 6. ゆるカワ表情
    ctx.strokeStyle = outline;
    ctx.fillStyle = outline;
    if (!p.alive) {
      ctx.lineWidth = 2.4;
      [-6.5, 6.5].forEach((ey) => {
        ctx.beginPath();
        ctx.moveTo(9, ey - 2.8);
        ctx.lineTo(14.5, ey + 2.8);
        ctx.moveTo(14.5, ey - 2.8);
        ctx.lineTo(9, ey + 2.8);
        ctx.stroke();
      });
    } else if (p.hurtTimer > 0) {
      // びっくり顔
      [-6.5, 6.5].forEach((ey) => {
        ctx.beginPath();
        ctx.arc(12, ey, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(12, ey, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = outline;
      });
    } else if (p.reloading) {
      // あわあわリロード顔（＞＜）
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(9, -9);
      ctx.lineTo(14, -6.5);
      ctx.lineTo(9, -4);
      ctx.moveTo(9, 4);
      ctx.lineTo(14, 6.5);
      ctx.lineTo(9, 9);
      ctx.stroke();
    } else {
      // つぶらなゆる目
      [-6.8, 6.8].forEach((ey) => {
        ctx.beginPath();
        ctx.arc(12, ey, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(13, ey - 1.1, 1.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = outline;
      });
      // 射撃中はちょっとキリッと眉
      if (p.shootAnimTimer > 0) {
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(7, -10.5);
        ctx.lineTo(12, -8.5);
        ctx.moveTo(7, 10.5);
        ctx.lineTo(12, 8.5);
        ctx.stroke();
      }
    }

    // ゆるい「ω」っぽいニコニコ口
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(14.5, -1.6, 2.2, -0.3, 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(14.5, 1.6, 2.2, -1.4, 0.3);
    ctx.stroke();

    // 7. 本格銃の描画（ゆるキャラとのギャップ！）
    drawWeaponModel(p, bodyCol, outline);

    ctx.restore();

    // リロード円形ゲージ（頭上）
    if (p.reloading && p.alive) {
      const prog = 1 - p.reloadTimer / p.weapon.reloadTime;
      ctx.save();
      ctx.strokeStyle = "rgba(0, 0, 0, 0.6)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 34, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#ffe866";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 34, 10, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // インクアーマー
    if (p.shield && p.alive) {
      ctx.save();
      ctx.strokeStyle = "#5ce1ff";
      ctx.fillStyle = "rgba(92, 225, 255, 0.14)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y - jumpLift, p.radius + 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawAccessory(skin) {
    ctx.save();
    if (skin.accessory === "headband") {
      ctx.strokeStyle = "#ff2e63";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(2, 0, 17, -1.1, 1.1);
      ctx.stroke();
    } else if (skin.accessory === "goggles") {
      ctx.fillStyle = "#2b334a";
      ctx.strokeStyle = "#ffe866";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(3, -6.5, 4.5, 0, Math.PI * 2);
      ctx.arc(3, 6.5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (skin.accessory === "cap") {
      ctx.fillStyle = "#0096c7";
      ctx.strokeStyle = "#261f30";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-5, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (skin.accessory === "ribbon") {
      ctx.fillStyle = "#ff5ca0";
      ctx.strokeStyle = "#261f30";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-4, -13, 6, 3.5, -0.4, 0, Math.PI * 2);
      ctx.ellipse(-4, -7, 6, 3.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (skin.accessory === "headphones") {
      ctx.strokeStyle = "#261f30";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(-2, 0, 18.5, -1.45, 1.45);
      ctx.stroke();
      ctx.fillStyle = "#ff7b1a";
      ctx.fillRect(-5, -21, 7, 5);
      ctx.fillRect(-5, 16, 7, 5);
    }
    ctx.restore();
  }

  function drawWeaponModel(p, bodyCol, outline) {
    const gx = 12 - p.recoil;
    const gy = 13;
    ctx.save();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;

    if (p.weapon.id === "sniper") {
      ctx.fillStyle = "#2d3548";
      roundRectPath(ctx, gx - 2, gy - 3, 36, 7, 3);
      ctx.fill();
      ctx.stroke();
      // スコープ
      ctx.fillStyle = p.skin.ink;
      roundRectPath(ctx, gx + 6, gy - 7, 13, 4.5, 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.weapon.id === "shotgun") {
      ctx.fillStyle = "#3b4254";
      roundRectPath(ctx, gx, gy - 4.5, 26, 9.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.skin.ink;
      ctx.fillRect(gx + 8, gy - 3.5, 9, 7.5);
    } else if (p.weapon.id === "smg") {
      // デュアルSMG（両手持ち！）
      [-13, 13].forEach((sy) => {
        ctx.fillStyle = "#2f384d";
        roundRectPath(ctx, gx, sy - 3.5, 18, 7, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = p.skin.ink;
        ctx.fillRect(gx + 4, sy - 2.5, 6, 5);
      });
    } else {
      // AR-AXO
      ctx.fillStyle = "#2d3548";
      roundRectPath(ctx, gx, gy - 4, 27, 8, 3);
      ctx.fill();
      ctx.stroke();
      // インクタンク
      ctx.fillStyle = p.skin.ink;
      ctx.beginPath();
      ctx.arc(gx + 10, gy - 4, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 銃を持つもちもち手
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.arc(gx + 5, gy + 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawMinimap(st) {
    const mw = 156;
    const mh = 90;
    const mx = W - mw - 18;
    const my = H - mh - 16;
    const sx = mw / (ARENA.right - ARENA.left);
    const sy = mh / (ARENA.bottom - ARENA.top);

    ctx.save();
    ctx.fillStyle = "rgba(14, 18, 28, 0.82)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 2;
    roundRectPath(ctx, mx, my, mw, mh, 10);
    ctx.fill();
    ctx.stroke();

    // インクの簡易プレビュー
    ctx.drawImage(
      inkCanvas,
      ARENA.left,
      ARENA.top,
      ARENA.right - ARENA.left,
      ARENA.bottom - ARENA.top,
      mx + 2,
      my + 2,
      mw - 4,
      mh - 4
    );

    // 障害物
    ctx.fillStyle = "#181d2b";
    for (const ob of st.obstacles) {
      ctx.fillRect(mx + (ob.x - ARENA.left) * sx, my + (ob.y - ARENA.top) * sy, ob.w * sx, ob.h * sy);
    }

    // プレイヤー点
    for (const p of players) {
      if (!p.alive) continue;
      ctx.fillStyle = p.skin.ink;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(mx + (p.x - ARENA.left) * sx, my + (p.y - ARENA.top) * sy, 4.2, 0, Math.PI * 2);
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
      s1.style.background = `radial-gradient(circle at 35% 35%, ${skin.belly}, ${skin.body} 55%, ${skin.ink})`;
      s1.title = skin.name;
      s1.addEventListener("click", () => {
        config.p1Skin = idx;
        refreshSwatches();
      });
      p1Swatches.appendChild(s1);

      const s2 = document.createElement("button");
      s2.className = "swatch" + (idx === config.p2Skin ? " selected" : "");
      s2.style.background = `radial-gradient(circle at 35% 35%, ${skin.belly}, ${skin.body} 55%, ${skin.ink})`;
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
      if (config.mode === "cpu") {
        difficultySection.classList.remove("hidden");
        p2ColorLabel.textContent = "CPU";
        controlsGuide.innerHTML = `
          <div><b>操作方法 (1P vs CPU)</b></div>
          <div>移動: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> ／ 射撃: <kbd>左クリック</kbd> ／ 精密ADS: <kbd>右クリック</kbd></div>
          <div>リロード: <kbd>R</kbd> ／ インクダイブ: <kbd>Space</kbd> ／ ボム: <kbd>E</kbd>(<kbd>Shift</kbd>) ／ 武器: <kbd>1</kbd>〜<kbd>4</kbd></div>
        `;
      } else {
        difficultySection.classList.add("hidden");
        p2ColorLabel.textContent = "P2";
        controlsGuide.innerHTML = `
          <div><b>操作方法 (2P ローカル対戦・自動照準)</b></div>
          <div><b>P1</b>：移動 <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> ／ 射撃 <kbd>F</kbd> ／ ダイブ <kbd>G</kbd> ／ ボム <kbd>H</kbd> ／ リロード <kbd>R</kbd></div>
          <div><b>P2</b>：移動 <kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> ／ 射撃 <kbd>/</kbd>(<kbd>M</kbd>) ／ ダイブ <kbd>.</kbd>(<kbd>K</kbd>) ／ ボム <kbd>,</kbd>(<kbd>L</kbd>)</div>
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

    document.querySelectorAll("#diffGroup .choice-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        config.difficulty = btn.dataset.diff;
        document.querySelectorAll("#diffGroup .choice-btn").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    document.querySelectorAll("#weaponGroup .choice-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        config.p1Weapon = btn.dataset.w;
        document.querySelectorAll("#weaponGroup .choice-btn").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    document.querySelectorAll("#roundsGroup .choice-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        config.winRounds = Number(btn.dataset.rounds);
        document.querySelectorAll("#roundsGroup .choice-btn").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    document.querySelectorAll("#weaponBar .wslot").forEach((slot) => {
      slot.addEventListener("click", () => {
        if (state === "playing" && players[0]) players[0].switchWeapon(slot.dataset.w);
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
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === "Escape" && (state === "playing" || state === "paused")) {
      togglePause();
      return;
    }
    if (state === "playing" && config.mode === "cpu" && players[0]) {
      if (e.code === "Digit1") players[0].switchWeapon("ar");
      else if (e.code === "Digit2") players[0].switchWeapon("shotgun");
      else if (e.code === "Digit3") players[0].switchWeapon("sniper");
      else if (e.code === "Digit4") players[0].switchWeapon("smg");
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

  // ===== ゲームループ =====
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
