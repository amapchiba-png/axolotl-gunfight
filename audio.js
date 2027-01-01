// Web Audio API を使った本格銃撃戦＋スプラトゥーン風効果音シンセサイザー
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastSplatTime = 0;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopBgm();
    return this.muted;
  }

  startBgm() {
    if (this.muted) return;
    this.stopBgm();
    const bass = [130.8, 130.8, 164.8, 196.0, 146.8, 146.8, 196.0, 220.0];
    const lead = [523.2, 659.2, 784.0, 659.2, 880.0, 784.0, 659.2, 587.3];
    this.bgmStep = 0;
    this.bgmTimer = setInterval(() => {
      if (this.muted) return;
      const idx = this.bgmStep % bass.length;
      this.playTone({ freqStart: bass[idx], freqEnd: bass[idx], duration: 0.14, type: "triangle", gain: 0.055 });
      if (this.bgmStep % 2 === 0) {
        const l = lead[(this.bgmStep / 2) % lead.length];
        this.playTone({ freqStart: l, freqEnd: l * 1.01, duration: 0.13, type: "sine", gain: 0.045 });
      }
      this.bgmStep++;
    }, 185);
  }

  // 🎵 タイトル画面用のゆるかわ＆のんびり癒しBGM（マリンバ＆オルゴール風！）
  startTitleBgm() {
    if (this.muted) return;
    this.stopBgm();
    // ゆるいテンポの可愛いペンタトニック＆メジャー7th進行
    const chords = [
      [174.6, 261.6, 329.6], // Fmaj
      [196.0, 293.7, 392.0], // G6
      [164.8, 246.9, 329.6], // Em
      [220.0, 261.6, 329.6], // Am
    ];
    const melody = [
      523.2, 0, 659.2, 587.3,  784.0, 0, 659.2, 0,
      659.2, 587.3, 523.2, 0,  440.0, 523.2, 587.3, 0,
      523.2, 0, 784.0, 880.0,  784.0, 0, 659.2, 587.3,
      523.2, 0, 659.2, 0,      523.2, 0, 0, 0,
    ];
    this.bgmStep = 0;
    this.bgmTimer = setInterval(() => {
      if (this.muted) return;
      const step = this.bgmStep % melody.length;
      if (step % 8 === 0) {
        const ch = chords[Math.floor(step / 8) % chords.length];
        ch.forEach((f, i) => {
          this.playTone({ freqStart: f, freqEnd: f, duration: 1.45, type: "sine", gain: 0.032, delay: i * 0.04 });
        });
      }
      const m = melody[step];
      if (m > 0) {
        // ぽよんと丸いマリンバ風の音色
        this.playTone({ freqStart: m, freqEnd: m * 1.004, duration: 0.36, type: "sine", gain: 0.065 });
        this.playTone({ freqStart: m * 2, freqEnd: m * 2, duration: 0.14, type: "triangle", gain: 0.015 });
      }
      this.bgmStep++;
    }, 340);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  awaken() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      this.playTone({ freqStart: f, freqEnd: f * 1.04, duration: 0.18, type: "triangle", gain: 0.2, delay: i * 0.06 });
    });
  }

  playTone({ freqStart, freqEnd, duration, type = "sine", gain = 0.2, delay = 0 }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise({ duration = 0.1, gain = 0.18, filterFreq = 1000, filterType = "bandpass", delay = 0 }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = 1.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  uiClick() {
    this.playTone({ freqStart: 560, freqEnd: 880, duration: 0.065, type: "sine", gain: 0.18 });
  }

  jump() {
    this.playTone({ freqStart: 260, freqEnd: 620, duration: 0.13, type: "sine", gain: 0.18 });
  }

  inkSplat() {
    const now = performance.now();
    if (now - this.lastSplatTime < 75) return;
    this.lastSplatTime = now;
    this.playTone({ freqStart: 420 + Math.random() * 140, freqEnd: 180, duration: 0.06, type: "sine", gain: 0.1 });
    this.playNoise({ duration: 0.045, gain: 0.09, filterFreq: 1600 });
  }

  chargeTick(ratio) {
    const f = 320 + ratio * 680;
    this.playTone({ freqStart: f, freqEnd: f + 80, duration: 0.05, type: "triangle", gain: 0.1 });
  }

  chargeReady() {
    this.playTone({ freqStart: 880, freqEnd: 1320, duration: 0.1, type: "triangle", gain: 0.22 });
    this.playTone({ freqStart: 1320, freqEnd: 1760, duration: 0.12, type: "sine", gain: 0.18, delay: 0.06 });
  }

  shoot(weaponId) {
    if (weaponId === "shotgun") {
      this.playNoise({ duration: 0.2, gain: 0.3, filterFreq: 560, filterType: "lowpass" });
      this.playTone({ freqStart: 210, freqEnd: 58, duration: 0.18, type: "sawtooth", gain: 0.22 });
      this.playTone({ freqStart: 440, freqEnd: 240, duration: 0.08, type: "triangle", gain: 0.12, delay: 0.09 });
    } else if (weaponId === "sniper") {
      this.playNoise({ duration: 0.24, gain: 0.28, filterFreq: 1900, filterType: "bandpass" });
      this.playTone({ freqStart: 1020, freqEnd: 115, duration: 0.22, type: "sawtooth", gain: 0.24 });
    } else if (weaponId === "smg") {
      this.playNoise({ duration: 0.06, gain: 0.16, filterFreq: 1800 });
      this.playTone({ freqStart: 500, freqEnd: 230, duration: 0.055, type: "square", gain: 0.11 });
    } else {
      // 銃 (AR)
      this.playNoise({ duration: 0.085, gain: 0.2, filterFreq: 1350 });
      this.playTone({ freqStart: 360, freqEnd: 140, duration: 0.08, type: "sawtooth", gain: 0.14 });
    }
  }

  reloadStart() {
    this.playTone({ freqStart: 300, freqEnd: 190, duration: 0.08, type: "square", gain: 0.13 });
    this.playTone({ freqStart: 380, freqEnd: 500, duration: 0.07, type: "triangle", gain: 0.13, delay: 0.08 });
  }

  reloadDone() {
    this.playTone({ freqStart: 560, freqEnd: 840, duration: 0.09, type: "triangle", gain: 0.16 });
    this.playTone({ freqStart: 920, freqEnd: 1160, duration: 0.08, type: "sine", gain: 0.14, delay: 0.06 });
  }

  hit(isCrit = false) {
    if (isCrit) {
      this.playTone({ freqStart: 920, freqEnd: 1400, duration: 0.12, type: "triangle", gain: 0.22 });
    }
    this.playTone({ freqStart: 250, freqEnd: 95, duration: 0.1, type: "square", gain: 0.16 });
    this.playNoise({ duration: 0.08, gain: 0.16, filterFreq: 1150 });
  }

  hitMarker() {
    this.playTone({ freqStart: 1520, freqEnd: 1120, duration: 0.05, type: "triangle", gain: 0.18 });
  }

  dash(onInk = false) {
    this.playNoise({ duration: 0.15, gain: 0.18, filterFreq: onInk ? 850 : 1500 });
    this.playTone({ freqStart: onInk ? 210 : 320, freqEnd: onInk ? 560 : 620, duration: 0.14, type: "sine", gain: 0.16 });
  }

  swimDip() {
    this.playTone({ freqStart: 420, freqEnd: 180, duration: 0.11, type: "sine", gain: 0.18 });
    this.playNoise({ duration: 0.08, gain: 0.12, filterFreq: 900 });
  }

  jumpPad() {
    this.playTone({ freqStart: 260, freqEnd: 1050, duration: 0.26, type: "sine", gain: 0.22 });
    this.playTone({ freqStart: 380, freqEnd: 1280, duration: 0.22, type: "triangle", gain: 0.14, delay: 0.05 });
  }

  bombLaunch() {
    this.playTone({ freqStart: 220, freqEnd: 520, duration: 0.15, type: "sine", gain: 0.2 });
  }

  bombExplode() {
    this.playNoise({ duration: 0.34, gain: 0.32, filterFreq: 420, filterType: "lowpass" });
    this.playTone({ freqStart: 180, freqEnd: 42, duration: 0.3, type: "sawtooth", gain: 0.24 });
  }

  ko() {
    this.playNoise({ duration: 0.4, gain: 0.32, filterFreq: 520, filterType: "lowpass" });
    this.playTone({ freqStart: 380, freqEnd: 65, duration: 0.42, type: "sawtooth", gain: 0.24 });
  }

  countdown(isGo = false) {
    if (isGo) {
      this.playTone({ freqStart: 784, freqEnd: 1046, duration: 0.24, type: "triangle", gain: 0.24 });
    } else {
      this.playTone({ freqStart: 523, freqEnd: 523, duration: 0.13, type: "triangle", gain: 0.18 });
    }
  }

  urgentBell() {
    this.playTone({ freqStart: 880, freqEnd: 880, duration: 0.11, type: "square", gain: 0.18 });
    this.playTone({ freqStart: 1174, freqEnd: 1174, duration: 0.2, type: "square", gain: 0.2, delay: 0.12 });
  }

  specialBazooka() {
    this.playTone({ freqStart: 180, freqEnd: 960, duration: 0.28, type: "sawtooth", gain: 0.24 });
    this.playNoise({ duration: 0.48, gain: 0.32, filterFreq: 680, filterType: "lowpass", delay: 0.08 });
    this.playTone({ freqStart: 115, freqEnd: 52, duration: 0.5, type: "sawtooth", gain: 0.25, delay: 0.08 });
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone({
        freqStart: n,
        freqEnd: n * 1.02,
        duration: idx === notes.length - 1 ? 0.45 : 0.15,
        type: "triangle",
        gain: 0.22,
        delay: idx * 0.11,
      });
    });
  }
}

window.soundFX = new SoundFX();
