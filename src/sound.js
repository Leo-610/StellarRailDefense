/**
 * 程序化音效引擎 (SoundManager)
 * 纯 Web Audio API 实时合成，无需外部音频文件
 */

const STORAGE_KEY = 'star_orbit_defense_audio_v1';

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.volume = 0.45;
    this.bgmMuted = false;
    this.bgmVolume = 0.28;
    this.bgmMode = 'prep'; // 'prep' | 'combat' | 'boss'
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.lastPlayed = new Map();
    this.loadSettings();
  }

  loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.muted === 'boolean') this.muted = parsed.muted;
        if (typeof parsed.volume === 'number') this.volume = Math.max(0, Math.min(1, parsed.volume));
        if (typeof parsed.bgmMuted === 'boolean') this.bgmMuted = parsed.bgmMuted;
        if (typeof parsed.bgmVolume === 'number') this.bgmVolume = Math.max(0, Math.min(1, parsed.bgmVolume));
      }
    } catch {
      // ignore storage errors
    }
  }

  saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        muted: this.muted,
        volume: this.volume,
        bgmMuted: this.bgmMuted,
        bgmVolume: this.bgmVolume,
      }));
    } catch {
      // ignore storage errors
    }
  }

  initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = (this.muted || this.bgmMuted) ? 0 : this.bgmVolume;
      this.bgmGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  ensureContext() {
    if (this.muted) return false;
    return this.initContext();
  }

  createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.0;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime((this.muted || this.bgmMuted) ? 0 : this.bgmVolume, this.ctx.currentTime, 0.04);
    }
    this.saveSettings();
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
    this.saveSettings();
  }

  setBgmMuted(muted) {
    this.bgmMuted = Boolean(muted);
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime((this.muted || this.bgmMuted) ? 0 : this.bgmVolume, this.ctx.currentTime, 0.04);
    }
    this.saveSettings();
  }

  setBgmVolume(vol) {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    if (this.bgmGain && this.ctx && !this.muted && !this.bgmMuted) {
      this.bgmGain.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.04);
    }
    this.saveSettings();
  }

  setBgmMode(mode) {
    this.bgmMode = mode;
  }

  /** 启动动态深空电子 BGM 合成循环 */
  startBgm() {
    if (!this.initContext()) return;
    if (this.bgmTimer !== null) return;
    this.bgmTimer = setInterval(() => this.tickBgm(), 260);
  }

  stopBgm() {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  tickBgm() {
    if (!this.ctx || !this.bgmGain || this.muted || this.bgmMuted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const step = this.bgmStep++;

    // 深空和弦进行 (Am - F - Dm - Em)
    const chords = [
      [110.0, 164.81, 220.0, 261.63],
      [87.31, 130.81, 174.61, 220.0],
      [73.42, 110.0, 146.83, 174.61],
      [82.41, 123.47, 164.81, 196.0],
    ];
    const bar = Math.floor(step / 8) % chords.length;
    const beat = step % 8;
    const chord = chords[bar];

    // 1. 每小节首拍：空灵氛围 Pad 垫底
    if (beat === 0) {
      [chord[1], chord[3]].forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(this.bgmMode === 'boss' ? 950 : 620, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.08, t + 0.4);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 2.0);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.bgmGain);
        osc.start(t);
        osc.stop(t + 2.05);
      });
    }

    // 2. 战斗 / BOSS 阶段：驱动感科幻低音脉冲
    if (this.bgmMode === 'combat' || this.bgmMode === 'boss') {
      const bassFreq = this.bgmMode === 'boss' && beat % 2 === 1 ? chord[0] * 1.5 : chord[0];
      const bass = this.ctx.createOscillator();
      const bFilter = this.ctx.createBiquadFilter();
      const bGain = this.ctx.createGain();
      bass.type = this.bgmMode === 'boss' ? 'sawtooth' : 'triangle';
      bass.frequency.setValueAtTime(bassFreq, t);
      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(this.bgmMode === 'boss' ? 540 : 360, t);
      bGain.gain.setValueAtTime(this.bgmMode === 'boss' ? 0.14 : 0.1, t);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      bass.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(this.bgmGain);
      bass.start(t);
      bass.stop(t + 0.22);

      // 细微电子踩镲节拍
      if (beat % 2 === 1 && this.noiseBuffer) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hFilter = this.ctx.createBiquadFilter();
        hFilter.type = 'highpass';
        hFilter.frequency.setValueAtTime(6500, t);
        const hGain = this.ctx.createGain();
        hGain.gain.setValueAtTime(this.bgmMode === 'boss' ? 0.035 : 0.022, t);
        hGain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        hat.connect(hFilter);
        hFilter.connect(hGain);
        hGain.connect(this.bgmGain);
        hat.start(t);
        hat.stop(t + 0.05);
      }
    }

    // 3. 轻柔科幻琶音点缀
    if (beat === 0 || beat === 3 || beat === 6 || (this.bgmMode === 'boss' && beat === 4)) {
      const note = chord[(beat + bar) % chord.length] * 2;
      const arp = this.ctx.createOscillator();
      const aGain = this.ctx.createGain();
      arp.type = 'sine';
      arp.frequency.setValueAtTime(note, t);
      aGain.gain.setValueAtTime(this.bgmMode === 'prep' ? 0.04 : 0.055, t);
      aGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      arp.connect(aGain);
      aGain.connect(this.bgmGain);
      arp.start(t);
      arp.stop(t + 0.24);
    }
  }

  /** 战役通关胜利号角 */
  playVictory() {
    if (!this.ensureContext()) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const start = t + idx * 0.12;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  }

  canPlay(key, minIntervalMs) {
    const now = performance.now();
    const prev = this.lastPlayed.get(key) || 0;
    if (now - prev < minIntervalMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  /** 建造：清脆机械咔哒 + 上行确认音 */
  playBuild() {
    if (!this.ensureContext()) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.08);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);

    const click = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(1100, t + 0.04);
    cGain.gain.setValueAtTime(0.08, t + 0.04);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    click.connect(cGain);
    cGain.connect(this.masterGain);
    click.start(t + 0.04);
    click.stop(t + 0.1);
  }

  /** 升级/改造：双音谐振升频 */
  playUpgrade() {
    if (!this.ensureContext()) return;
    const t = this.ctx.currentTime;
    const notes = [440, 660, 880];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const start = t + idx * 0.05;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  }

  /** 出售：回收提示音 */
  playSell() {
    if (!this.ensureContext()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.12);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  /** 禁止放置/报警：低沉双音提示 */
  playError() {
    if (!this.ensureContext() || !this.canPlay('error', 150)) return;
    const t = this.ctx.currentTime;
    [0, 0.11].forEach((offset) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, t + offset);
      osc.frequency.linearRampToValueAtTime(130, t + offset + 0.08);
      gain.gain.setValueAtTime(0.15, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.09);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.095);
    });
  }

  /** 机枪射击：低音量高频短促爆破 */
  playGatling() {
    if (!this.ensureContext() || !this.canPlay('gatling', 45)) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920 + Math.random() * 140, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.035);
    gain.gain.setValueAtTime(0.065, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  /** 电磁放电：锯齿波电流抖动 */
  playTesla() {
    if (!this.ensureContext() || !this.canPlay('tesla', 75)) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(680, t);
    osc.frequency.setValueAtTime(1240, t + 0.025);
    osc.frequency.setValueAtTime(480, t + 0.055);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.13);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, t);
    filter.Q.value = 2.4;

    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  /** 导弹发射：短促喷射声 */
  playMissileLaunch() {
    if (!this.ensureContext() || !this.canPlay('missileLaunch', 120)) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(2200, t + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.17);
  }

  /** 导弹爆炸：重型冲击爆裂（脆裂瞬态 + 低通白噪声轰鸣 + 超低频震荡） */
  playExplosion() {
    if (!this.ensureContext() || !this.canPlay('explosion', 80)) return;
    const t = this.ctx.currentTime;

    // 1. 瞬态爆裂冲击（带通噪声）
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(1400, t);
    crackFilter.Q.value = 1.2;
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.24, t);
    crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.masterGain);
    crack.start(t);
    crack.stop(t + 0.1);

    // 2. 低通轰鸣衰减
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(780, t);
    filter.frequency.exponentialRampToValueAtTime(85, t + 0.36);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.4);

    // 3. 超低频重击
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, t);
    sub.frequency.exponentialRampToValueAtTime(32, t + 0.28);
    subGain.gain.setValueAtTime(0.28, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.31);
  }

  /** 机枪命中打击音：区分无甲肉/轻甲闷击与重甲金属跳弹叮当声 */
  playBulletHit(isArmored = false) {
    const key = isArmored ? 'armorRicochet' : 'bulletHit';
    if (!this.ensureContext() || !this.canPlay(key, isArmored ? 60 : 48)) return;
    const t = this.ctx.currentTime;
    const jitter = 0.88 + Math.random() * 0.24;

    if (isArmored) {
      // 重甲金属跳弹叮当声（高频金属泛音）
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(1950 * jitter, t);
      osc1.frequency.exponentialRampToValueAtTime(1320 * jitter, t + 0.07);
      osc2.frequency.setValueAtTime(2890 * jitter, t);
      osc2.frequency.exponentialRampToValueAtTime(2200 * jitter, t + 0.06);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.masterGain);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 0.09);
      osc2.stop(t + 0.09);
    } else {
      // 轻甲实弹打击闷击（中频冲击 + 极短噪声）
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(115, t + 0.045);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.055);
    }
  }

  /** 电磁连锁电击命中音（每跳电弧音调递升，强化连锁电击打击感） */
  playTeslaHit(chainStep = 0) {
    if (!this.ensureContext() || !this.canPlay(`teslaHit_${chainStep}`, 55)) return;
    const t = this.ctx.currentTime + chainStep * 0.022;
    const baseFreq = 980 + chainStep * 220 + Math.random() * 90;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, t + 0.065);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2100 + chainStep * 250, t);
    filter.Q.value = 3.2;

    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  /** 棱镜激光持续灼烧打击音（随 heat 0->1 升温变尖锐炽热） */
  playLaserBurn(heat = 0) {
    if (!this.ensureContext() || !this.canPlay('laserBurn', 95)) return;
    const t = this.ctx.currentTime;
    const freq = 520 + heat * 620 + (Math.random() - 0.5) * 35;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.linearRampToValueAtTime(freq * 1.06, t + 0.085);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100 + heat * 1400, t);
    filter.Q.value = 4.0;

    gain.gain.setValueAtTime(0.055 + heat * 0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  /** 冰冻塔发射：清脆冰晶高频铃音 */
  playCryoFire() {
    if (!this.ensureContext() || !this.canPlay('cryoFire', 100)) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.11);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  /** 冰冻霜爆：冰晶碎裂 + 高通冷风噪声（深度冻结时叠加冰封脆裂和弦） */
  playCryoImpact(didFreeze = false) {
    if (!this.ensureContext() || !this.canPlay('cryoImpact', 90)) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2200, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.25);

    const notes = didFreeze ? [1760, 2349, 3136] : [1760, 2349];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const oGain = this.ctx.createGain();
      osc.type = didFreeze ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.025);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.78, t + 0.17 + i * 0.025);
      oGain.gain.setValueAtTime(didFreeze ? 0.095 : 0.08, t + i * 0.025);
      oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2 + i * 0.025);
      osc.connect(oGain);
      oGain.connect(this.masterGain);
      osc.start(t + i * 0.025);
      osc.stop(t + 0.21 + i * 0.025);
    });
  }

  /** 怪物被击杀：按敌军类型区分轻型机甲、重装坦克、战机坠毁与 BOSS 巨型殉爆 */
  playEnemyDeath(enemyType = 'walker') {
    const isBoss = enemyType === 'boss' || enemyType === 'airboss';
    if (!this.ensureContext() || (!isBoss && !this.canPlay(`death_${enemyType}`, 50))) return;
    const t = this.ctx.currentTime;

    if (isBoss) {
      // BOSS 巨型多段殉爆
      [0, 0.14, 0.3].forEach((offset, idx) => {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(900 - idx * 180, t + offset);
        filter.frequency.exponentialRampToValueAtTime(65, t + offset + 0.45);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.32 - idx * 0.04, t + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.48);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        src.start(t + offset);
        src.stop(t + offset + 0.5);
      });

      const sub = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(160, t);
      sub.frequency.exponentialRampToValueAtTime(28, t + 0.65);
      sGain.gain.setValueAtTime(0.24, t);
      sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
      sub.connect(sGain);
      sGain.connect(this.masterGain);
      sub.start(t);
      sub.stop(t + 0.7);
      return;
    }

    if (enemyType === 'tank') {
      // 重装坦克装甲爆裂（低沉金属闷爆）
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.22);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.25);
      return;
    }

    if (enemyType === 'fighter') {
      // 星际战机击落（涡轮下行啸叫 + 短促空爆）
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(860, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.18);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.2);
      return;
    }

    // 轻型步兵 / 疾行者：清脆几何碎裂音
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(enemyType === 'runner' ? 620 : 480, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.085);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  /** 波次开始 */
  playWaveStart(isBoss = false) {
    if (!this.ensureContext()) return;
    const t = this.ctx.currentTime;
    const freqs = isBoss ? [220, 185, 146] : [330, 440, 660];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isBoss ? 'sawtooth' : 'sine';
      const start = t + idx * 0.11;
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(isBoss ? 0.14 : 0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.26);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.28);
    });
  }

  /** 基地受损警报 */
  playLeak() {
    if (!this.ensureContext() || !this.canPlay('leak', 180)) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.linearRampToValueAtTime(110, t + 0.28);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  /** 指挥官技能：轨道离子炮轰击 */
  playIonCannon() {
    if (!this.ensureContext()) return;
    const t = this.ctx.currentTime;

    // 高能轨道激光下降啸叫
    const sweep = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sweep.type = 'sawtooth';
    sweep.frequency.setValueAtTime(1600, t);
    sweep.frequency.exponentialRampToValueAtTime(75, t + 0.55);
    sGain.gain.setValueAtTime(0.24, t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    sweep.connect(sGain);
    sGain.connect(this.masterGain);
    sweep.start(t);
    sweep.stop(t + 0.62);

    // 巨型冲击波爆破噪声
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, t + 0.04);
    filter.frequency.exponentialRampToValueAtTime(80, t + 0.65);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.36, t + 0.04);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(t + 0.04);
    src.stop(t + 0.7);
  }

  /** 指挥官技能：全图火力超频 */
  playOverdrive() {
    if (!this.ensureContext()) return;
    const t = this.ctx.currentTime;
    [330, 495, 660, 990].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const start = t + idx * 0.055;
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, start + 0.2);
      gain.gain.setValueAtTime(0.14, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }
}
