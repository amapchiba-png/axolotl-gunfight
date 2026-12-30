// Web Audio API を使った本格銃撃戦＋スプラッシュ効果音シンセサイザー
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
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
    return this.muted;
  }

  playTone({ freqStart, freqEnd, duration, type = "sine", gain = 0.14, delay = 0 }) {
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

  playNoise({ duration = 0.1, gain = 0.14, filterFreq = 1000, filterType = "bandpass", delay = 0 }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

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

  shoot(weaponId) {
    if (weaponId === "shotgun") {
      this.playNoise({ duration: 0.18, gain: 0.24, filterFreq: 520, filterType: "lowpass" });
      this.playTone({ freqStart: 190, freqEnd: 55, duration: 0.16, type: "sawtooth", gain: 0.16 });
      this.playTone({ freqStart: 420, freqEnd: 260, duration: 0.07, type: "triangle", gain: 0.08, delay: 0.1 });
    } else if (weaponId === "sniper") {
      this.playNoise({ duration: 0.22, gain: 0.22, filterFreq: 1800, filterType: "bandpass" });
      this.playTone({ freqStart: 920, freqEnd: 110, duration: 0.2, type: "sawtooth", gain: 0.18 });
    } else if (weaponId === "smg") {
      this.playNoise({ duration: 0.055, gain: 0.12, filterFreq: 1700 });
      this.playTone({ freqStart: 440, freqEnd: 210, duration: 0.05, type: "square", gain: 0.07 });
    } else {
      // AR-AXO
      this.playNoise({ duration: 0.08, gain: 0.16, filterFreq: 1300 });
      this.playTone({ freqStart: 320, freqEnd: 120, duration: 0.075, type: "sawtooth", gain: 0.1 });
    }
  }

  reloadStart() {
    this.playTone({ freqStart: 280, freqEnd: 190, duration: 0.07, type: "square", gain: 0.08 });
    this.playTone({ freqStart: 360, freqEnd: 460, duration: 0.06, type: "triangle", gain: 0.08, delay: 0.08 });
  }

  reloadDone() {
    this.playTone({ freqStart: 520, freqEnd: 780, duration: 0.08, type: "triangle", gain: 0.11 });
    this.playTone({ freqStart: 880, freqEnd: 1080, duration: 0.07, type: "sine", gain: 0.09, delay: 0.06 });
  }

  hit(isCrit = false) {
    if (isCrit) {
      this.playTone({ freqStart: 880, freqEnd: 1320, duration: 0.1, type: "triangle", gain: 0.16 });
    }
    this.playTone({ freqStart: 240, freqEnd: 90, duration: 0.09, type: "square", gain: 0.12 });
    this.playNoise({ duration: 0.07, gain: 0.12, filterFreq: 1100 });
  }

  shieldBreak() {
    this.playTone({ freqStart: 980, freqEnd: 400, duration: 0.18, type: "sine", gain: 0.16 });
    this.playTone({ freqStart: 1380, freqEnd: 620, duration: 0.14, type: "triangle", gain: 0.12, delay: 0.03 });
  }

  dash(onInk = false) {
    this.playNoise({ duration: 0.15, gain: 0.14, filterFreq: onInk ? 850 : 1500 });
    this.playTone({ freqStart: onInk ? 210 : 320, freqEnd: onInk ? 560 : 620, duration: 0.14, type: "sine", gain: 0.12 });
  }

  jumpPad() {
    this.playTone({ freqStart: 240, freqEnd: 980, duration: 0.24, type: "sine", gain: 0.16 });
    this.playTone({ freqStart: 360, freqEnd: 1200, duration: 0.2, type: "triangle", gain: 0.1, delay: 0.05 });
  }

  bombLaunch() {
    this.playTone({ freqStart: 210, freqEnd: 480, duration: 0.14, type: "sine", gain: 0.14 });
  }

  bombExplode() {
    this.playNoise({ duration: 0.3, gain: 0.26, filterFreq: 420, filterType: "lowpass" });
    this.playTone({ freqStart: 170, freqEnd: 40, duration: 0.28, type: "sawtooth", gain: 0.18 });
  }

  pickup() {
    this.playTone({ freqStart: 523, freqEnd: 659, duration: 0.08, type: "triangle", gain: 0.13 });
    this.playTone({ freqStart: 659, freqEnd: 1046, duration: 0.12, type: "triangle", gain: 0.14, delay: 0.07 });
  }

  heal() {
    this.playTone({ freqStart: 440, freqEnd: 660, duration: 0.1, type: "sine", gain: 0.1 });
    this.playTone({ freqStart: 660, freqEnd: 880, duration: 0.12, type: "sine", gain: 0.1, delay: 0.08 });
  }

  ko() {
    this.playNoise({ duration: 0.38, gain: 0.26, filterFreq: 520, filterType: "lowpass" });
    this.playTone({ freqStart: 360, freqEnd: 65, duration: 0.4, type: "sawtooth", gain: 0.18 });
  }

  countdown(isGo = false) {
    if (isGo) {
      this.playTone({ freqStart: 784, freqEnd: 1046, duration: 0.22, type: "triangle", gain: 0.18 });
    } else {
      this.playTone({ freqStart: 523, freqEnd: 523, duration: 0.12, type: "triangle", gain: 0.14 });
    }
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone({
        freqStart: n,
        freqEnd: n * 1.02,
        duration: idx === notes.length - 1 ? 0.4 : 0.14,
        type: "triangle",
        gain: 0.16,
        delay: idx * 0.11,
      });
    });
  }

  specialBazooka() {
    this.playTone({ freqStart: 180, freqEnd: 920, duration: 0.25, type: "sawtooth", gain: 0.18 });
    this.playNoise({ duration: 0.45, gain: 0.26, filterFreq: 680, filterType: "lowpass", delay: 0.08 });
    this.playTone({ freqStart: 110, freqEnd: 55, duration: 0.48, type: "sawtooth", gain: 0.2, delay: 0.08 });
  }

  swimDip() {
    this.playTone({ freqStart: 380, freqEnd: 200, duration: 0.09, type: "sine", gain: 0.1 });
  }

  hitMarker() {
    this.playTone({ freqStart: 1450, freqEnd: 1100, duration: 0.045, type: "triangle", gain: 0.12 });
  }

  urgentBell() {
    this.playTone({ freqStart: 880, freqEnd: 880, duration: 0.1, type: "square", gain: 0.12 });
    this.playTone({ freqStart: 1174, freqEnd: 1174, duration: 0.18, type: "square", gain: 0.14, delay: 0.12 });
  }
}

window.soundFX = new SoundFX();
