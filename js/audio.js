window.PVZ = window.PVZ || {};

(function () {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.bgmTimer = null;
      this.bgmStep = 0;
      this.currentTheme = null;
      this.masterGain = null;
      this.compressor = null;
      this.bgmGain = null;
      this.sfxGain = null;
      this.noiseBuffer = null;
      this._sfxLast = {};
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (!this.ctx) return;
          if (document.hidden) this.ctx.suspend().catch(() => {});
          else if (!this.muted) this.ctx.resume().catch(() => {});
        });
      }
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 8;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.14;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.72;
        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = 0.22;
        this.bgmGain.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.65;
        this.sfxGain.connect(this.masterGain);

        // 预分配 2 秒共享白噪声缓冲，彻底消灭高频音效 GC 抖动
        const len = Math.floor(this.ctx.sampleRate * 2.0);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    _canPlay(key, minGapMs) {
      const now = performance.now();
      if (now - (this._sfxLast[key] || 0) < minGapMs) return false;
      this._sfxLast[key] = now;
      return true;
    }

    toggleMute() {
      this.muted = !this.muted;
      if (!this.muted) this.ensureContext();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime);
      }
      return this.muted;
    }

    // 播放合成音符
    playTone(freq, duration, type = 'triangle', volume = 0.25, dest = 'sfx', slideTo = null, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx || !freq) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(dest === 'bgm' ? this.bgmGain : this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playNoise(duration, volume = 0.25, filterFreq = 800, filterType = 'lowpass', delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;
      const now = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      const offset = Math.random() * Math.max(0.1, 1.9 - duration);
      src.start(now, offset, Math.min(duration + 0.02, 1.95));
    }

    // ==================== 背景音乐序列器 ====================
    startBGM(theme = 'day') {
      if (this.currentTheme === theme && this.bgmTimer) return;
      this.stopBGM();
      this.currentTheme = theme;
      this.bgmStep = 0;

      // 原创俏皮花园风旋律（马林巴 + 拨弦贝斯）
      const themes = {
        menu: {
          tempo: 250,
          melody: [392, 0, 440, 494, 523, 0, 494, 440, 392, 0, 330, 392, 440, 0, 0, 0],
          bass: [196, 0, 147, 0, 131, 0, 147, 0, 196, 0, 165, 0, 147, 0, 196, 0]
        },
        day: {
          tempo: 220,
          melody: [
            330, 0, 392, 440, 494, 0, 440, 392,
            349, 0, 440, 523, 494, 0, 392, 0,
            330, 0, 392, 494, 587, 0, 523, 494,
            440, 392, 349, 330, 294, 0, 0, 0
          ],
          bass: [
            165, 0, 247, 0, 165, 0, 247, 0,
            175, 0, 262, 0, 196, 0, 247, 0,
            165, 0, 247, 0, 196, 0, 294, 0,
            175, 0, 147, 0, 165, 0, 196, 0
          ]
        },
        night: {
          tempo: 265,
          melody: [
            294, 0, 349, 0, 440, 415, 349, 0,
            262, 0, 330, 0, 392, 349, 330, 0,
            294, 349, 440, 523, 466, 0, 440, 349,
            330, 0, 277, 0, 294, 0, 0, 0
          ],
          bass: [
            147, 0, 220, 0, 147, 0, 220, 0,
            131, 0, 196, 0, 131, 0, 196, 0,
            117, 0, 175, 0, 117, 0, 175, 0,
            110, 0, 165, 0, 147, 0, 110, 0
          ]
        },
        pool: {
          tempo: 205,
          melody: [
            523, 0, 440, 523, 659, 0, 587, 523,
            440, 0, 392, 440, 523, 0, 0, 0,
            587, 0, 523, 587, 698, 0, 659, 587,
            523, 494, 440, 392, 523, 0, 0, 0
          ],
          bass: [
            131, 0, 196, 0, 262, 0, 196, 0,
            175, 0, 220, 0, 196, 0, 131, 0,
            147, 0, 220, 0, 175, 0, 262, 0,
            196, 0, 147, 0, 131, 0, 196, 0
          ]
        },
        roof: {
          tempo: 185,
          melody: [
            392, 440, 494, 0, 587, 0, 523, 494,
            440, 0, 392, 440, 494, 0, 392, 0,
            523, 587, 659, 0, 784, 0, 659, 587,
            523, 494, 440, 392, 440, 0, 0, 0
          ],
          bass: [
            196, 0, 247, 0, 294, 0, 247, 0,
            165, 0, 220, 0, 196, 0, 147, 0,
            131, 0, 196, 0, 262, 0, 196, 0,
            175, 0, 196, 0, 147, 0, 196, 0
          ]
        },
        fog: {
          tempo: 255,
          melody: [
            311, 0, 349, 0, 392, 370, 311, 0,
            262, 0, 311, 0, 349, 0, 294, 0,
            311, 349, 392, 466, 440, 0, 392, 349,
            311, 0, 277, 294, 311, 0, 0, 0
          ],
          bass: [
            131, 0, 196, 0, 155, 0, 196, 0,
            117, 0, 175, 0, 131, 0, 175, 0,
            123, 0, 185, 0, 131, 0, 196, 0,
            110, 0, 165, 0, 131, 0, 98, 0
          ]
        },
        whack: {
          tempo: 160,
          melody: [
            523, 0, 659, 587, 523, 0, 392, 440,
            494, 0, 587, 523, 494, 0, 392, 0,
            523, 659, 784, 0, 659, 587, 523, 440,
            587, 523, 494, 440, 523, 0, 0, 0
          ],
          bass: [
            131, 0, 196, 0, 131, 0, 196, 0,
            147, 0, 220, 0, 196, 0, 147, 0,
            131, 0, 196, 0, 175, 0, 262, 0,
            196, 0, 147, 0, 131, 0, 196, 0
          ]
        },
        boss: {
          tempo: 150,
          melody: [
            220, 0, 262, 247, 220, 0, 330, 0,
            311, 294, 262, 247, 220, 0, 196, 0,
            220, 262, 330, 392, 370, 0, 330, 294,
            262, 247, 220, 196, 220, 0, 0, 0
          ],
          bass: [
            110, 110, 0, 110, 131, 0, 123, 0,
            110, 110, 0, 110, 98, 0, 110, 0,
            110, 110, 0, 131, 147, 0, 131, 0,
            98, 0, 110, 0, 110, 0, 82, 0
          ]
        }
      };

      const data = themes[theme] || themes.day;
      this.bgmTimer = setInterval(() => {
        if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
        const i = this.bgmStep % data.melody.length;
        const m = data.melody[i];
        const b = data.bass[i];
        if (m) {
          const wave = theme === 'night' ? 'sine' : 'triangle';
          this.playTone(m, 0.22, wave, 0.22, 'bgm');
          if (theme === 'pool') this.playTone(m * 2, 0.1, 'sine', 0.06, 'bgm');
        }
        if (b) {
          this.playTone(b, 0.26, 'sine', 0.34, 'bgm');
        }
        this.bgmStep++;
      }, data.tempo);
    }

    stopBGM() {
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
      this.currentTheme = null;
    }

    // ==================== 游戏音效库 ====================
    sfxPlant(isWater = false) {
      const pitchVar = 0.92 + Math.random() * 0.16;
      if (isWater) {
        this.playTone(255 * pitchVar, 0.14, 'sine', 0.25, 'sfx', 530 * pitchVar);
        this.playNoise(0.15, 0.2, 1250 * pitchVar, 'bandpass');
      } else {
        this.playTone(152 * pitchVar, 0.11, 'triangle', 0.35, 'sfx', 78 * pitchVar);
        this.playNoise(0.095, 0.22, 480 * pitchVar, 'lowpass');
      }
    }

    sfxSeedLift() {
      if (!this._canPlay('seedlift', 40)) return;
      this.playTone(540, 0.055, 'triangle', 0.16, 'sfx', 760);
      this.playNoise(0.04, 0.09, 1900, 'bandpass');
    }

    sfxShovelPick() {
      if (!this._canPlay('shovelpick', 60)) return;
      this.playTone(920, 0.09, 'triangle', 0.16, 'sfx', 1320);
      this.playTone(1480, 0.08, 'sine', 0.1, 'sfx', 1120, 0.025);
      this.playNoise(0.06, 0.1, 2400, 'bandpass');
    }

    sfxShovel() {
      this.playNoise(0.12, 0.26, 860, 'bandpass');
      this.playTone(320, 0.1, 'sawtooth', 0.13, 'sfx', 165);
      this.playTone(185, 0.08, 'triangle', 0.14, 'sfx', 95, 0.03);
    }

    sfxSun() {
      if (!this._canPlay('sun', 38)) return;
      const now = performance.now();
      if (this._lastSunTime && now - this._lastSunTime < 1650) {
        this._sunCombo = Math.min(7, (this._sunCombo || 0) + 1);
      } else {
        this._sunCombo = 0;
      }
      this._lastSunTime = now;
      const scaleMult = Math.pow(1.06, this._sunCombo);
      this.playTone(660 * scaleMult, 0.1, 'sine', 0.23, 'sfx');
      this.playTone(880 * scaleMult, 0.15, 'sine', 0.25, 'sfx', null, 0.055);
      this.playTone(1175 * scaleMult, 0.18, 'triangle', 0.15, 'sfx', null, 0.11);
    }

    sfxShoot(kind = 'pea') {
      if (!this._canPlay('shoot', 45)) return;
      const v = 0.94 + Math.random() * 0.12;
      if (kind === 'ice') {
        this.playTone(740 * v, 0.09, 'sine', 0.18, 'sfx', 480 * v);
        this.playTone(1180 * v, 0.05, 'triangle', 0.06, 'sfx', 860 * v, 0.01);
      } else if (kind === 'spore') {
        this.playTone(520 * v, 0.07, 'triangle', 0.15, 'sfx', 320 * v);
      } else {
        this.playTone(435 * v, 0.075, 'triangle', 0.18, 'sfx', 210 * v);
      }
    }

    sfxIgnite() {
      if (!this._canPlay('ignite', 60)) return;
      this.playNoise(0.12, 0.18, 1450, 'bandpass');
      this.playTone(240, 0.1, 'sawtooth', 0.11, 'sfx', 450);
    }

    sfxHit(armor = null, element = null) {
      if (!this._canPlay('hit', 34)) return;
      const v = 0.9 + Math.random() * 0.2;
      if (armor === 'bucket' || armor === 'door' || armor === 'helmet' || armor === 'ladder' || armor === 'vehicle' || armor === 'metal') {
        // 金属铁桶/铁门/头盔/铁梯/载具清脆敲击（shieldhit）
        this.playTone(960 * v, 0.085, 'square', 0.11, 'sfx', 610 * v);
        this.playTone(1490 * v, 0.07, 'triangle', 0.1, 'sfx', 1180 * v, 0.008);
        this.playNoise(0.045, 0.1, 2800, 'highpass');
      } else if (armor === 'cone' || armor === 'plastic') {
        // 塑料路障空心闷脆敲击（plastichit）
        this.playTone(410 * v, 0.068, 'triangle', 0.17, 'sfx', 235 * v);
        this.playNoise(0.04, 0.11, 1350 * v, 'bandpass');
      } else if (armor === 'paper' || armor === 'newspaper') {
        // 报纸击中脆响
        this.playNoise(0.06, 0.16, 2200, 'bandpass');
        this.playTone(260 * v, 0.05, 'sine', 0.1, 'sfx', 150 * v);
      } else {
        // 原版肉体湿润噗嗤感（splat）
        this.playTone(225 * v, 0.065, 'sine', 0.16, 'sfx', 98 * v);
        this.playNoise(0.055, 0.13, 920 * v, 'bandpass');
      }
      if (element === 'ice') {
        this.playTone(1520 * v, 0.06, 'sine', 0.085, 'sfx', 960 * v, 0.005);
        this.playNoise(0.045, 0.07, 3200, 'highpass');
      } else if (element === 'fire') {
        this.playNoise(0.08, 0.12, 1650, 'bandpass', 0.008);
        this.playTone(310 * v, 0.06, 'sawtooth', 0.07, 'sfx', 140, 0.005);
      }
    }

    sfxArmorBreak(kind = 'cone') {
      if (!this._canPlay('armor_' + kind, 70)) return;
      if (kind === 'bucket' || kind === 'door' || kind === 'helmet' || kind === 'ladder') {
        // 经典铁桶/铁门/头盔/铁梯击落金属咣当声
        this.playTone(840, 0.19, 'square', 0.15, 'sfx', 410);
        this.playTone(1290, 0.15, 'triangle', 0.13, 'sfx', 740, 0.03);
        this.playNoise(0.15, 0.18, 2200, 'bandpass', 0.02);
      } else if (kind === 'paper') {
        // 报纸撕裂声
        this.playNoise(0.17, 0.25, 1850, 'highpass');
      } else if (kind === 'head') {
        // 经典僵尸掉头啵唧声
        this.playTone(340, 0.09, 'sine', 0.19, 'sfx', 135);
        this.playNoise(0.085, 0.15, 720, 'lowpass', 0.02);
      } else if (kind === 'arm') {
        this.playTone(230, 0.075, 'sine', 0.13, 'sfx', 110);
        this.playNoise(0.06, 0.1, 640, 'lowpass');
      } else {
        // 塑料路障飞落声
        this.playTone(465, 0.11, 'triangle', 0.18, 'sfx', 215);
        this.playTone(315, 0.085, 'sine', 0.13, 'sfx', 165, 0.07);
      }
    }

    sfxChomp() {
      if (!this._canPlay('chomp', 85)) return;
      const variant = Math.floor(Math.random() * 3);
      const v = 0.88 + Math.random() * 0.24;
      if (variant === 0) {
        this.playNoise(0.085, 0.22, 680 * v, 'lowpass');
        this.playTone(170 * v, 0.09, 'sawtooth', 0.12, 'sfx', 92 * v);
      } else if (variant === 1) {
        this.playNoise(0.075, 0.2, 920 * v, 'bandpass');
        this.playTone(195 * v, 0.08, 'triangle', 0.14, 'sfx', 105 * v);
      } else {
        this.playNoise(0.09, 0.18, 540 * v, 'lowpass');
        this.playTone(145 * v, 0.1, 'sawtooth', 0.11, 'sfx', 82 * v);
      }
    }

    sfxGulp() {
      if (!this._canPlay('gulp', 140)) return;
      this.playTone(220, 0.09, 'sine', 0.18, 'sfx', 390);
      this.playTone(370, 0.12, 'sine', 0.16, 'sfx', 160, 0.07);
    }

    sfxExplosion(heavy = true) {
      // 多层冲击波：超低音胸口重击 + 低通轰鸣 + 延迟碎屑爆裂尾音
      this.playTone(heavy ? 95 : 130, heavy ? 0.52 : 0.32, 'sine', heavy ? 0.44 : 0.32, 'sfx', 28);
      this.playTone(heavy ? 128 : 165, heavy ? 0.42 : 0.26, 'sawtooth', heavy ? 0.28 : 0.22, 'sfx', 34);
      this.playNoise(heavy ? 0.62 : 0.38, heavy ? 0.52 : 0.36, heavy ? 420 : 520, 'lowpass');
      this.playNoise(heavy ? 0.34 : 0.2, heavy ? 0.22 : 0.16, 1650, 'bandpass', 0.04);
    }

    sfxJalapeno() {
      if (!this._canPlay('jalapeno', 120)) return;
      // 经典火爆辣椒整行烈焰呼啸 + 炽热爆燃
      this.playTone(145, 0.44, 'sawtooth', 0.26, 'sfx', 48);
      this.playTone(320, 0.28, 'triangle', 0.16, 'sfx', 110, 0.04);
      this.playNoise(0.68, 0.46, 980, 'bandpass');
      this.playNoise(0.55, 0.36, 360, 'lowpass', 0.03);
      this.playNoise(0.32, 0.18, 2600, 'highpass', 0.08);
    }

    sfxVault() {
      this.playTone(280, 0.22, 'sine', 0.22, 'sfx', 620);
    }

    sfxEnrage() {
      this.playTone(220, 0.14, 'sawtooth', 0.24, 'sfx', 480);
      this.playTone(360, 0.2, 'sawtooth', 0.2, 'sfx', 190, 0.1);
    }

    sfxLawnmower() {
      this.playTone(95, 0.45, 'sawtooth', 0.26, 'sfx', 220);
      this.playNoise(0.45, 0.22, 700, 'bandpass');
    }

    sfxPlantFood() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.18, 'triangle', 0.24, 'sfx', null, idx * 0.06);
      });
    }

    sfxWaveHorn() {
      // 原版大波僵尸低沉预警号角 + 尸群低嚎叠加 + 紧张警报
      this.playTone(196, 0.48, 'sawtooth', 0.22, 'sfx', 182);
      this.playTone(147, 0.72, 'sawtooth', 0.25, 'sfx', 132, 0.26);
      this.playTone(98, 0.78, 'triangle', 0.22, 'sfx', 88, 0.26);
      // 尸群远处嘶吼共振层
      this.playNoise(0.58, 0.17, 520, 'bandpass', 0.16);
      this.playTone(118, 0.46, 'sawtooth', 0.11, 'sfx', 86, 0.22);
      this.playTone(142, 0.42, 'sawtooth', 0.09, 'sfx', 102, 0.34);
    }

    sfxZombieGroan() {
      if (!this._canPlay('groan', 750)) return;
      const base = 102 + Math.random() * 44;
      const dur = 0.28 + Math.random() * 0.18;
      this.playTone(base, dur, 'sawtooth', 0.095, 'sfx', base * (0.68 + Math.random() * 0.12));
      this.playNoise(dur * 0.9, 0.085, 420 + Math.random() * 240, 'bandpass', 0.02);
    }

    sfxReady(step = null) {
      // 支持逐段卡点（0=准备 / 1=安放 / 2=植物！），无参调用保持向后兼容
      if (step === 0) {
        this.playTone(392, 0.16, 'triangle', 0.22, 'sfx', 440);
        this.playTone(196, 0.14, 'sine', 0.14, 'sfx');
      } else if (step === 1) {
        this.playTone(494, 0.16, 'triangle', 0.24, 'sfx', 554);
        this.playTone(247, 0.14, 'sine', 0.15, 'sfx');
      } else if (step === 2) {
        this.playTone(659, 0.28, 'triangle', 0.28, 'sfx', 784);
        this.playTone(523, 0.24, 'sine', 0.2, 'sfx', null, 0.02);
        this.playTone(1046, 0.26, 'sine', 0.14, 'sfx', null, 0.04);
      } else {
        this.playTone(440, 0.14, 'triangle', 0.22, 'sfx');
        this.playTone(554, 0.14, 'triangle', 0.22, 'sfx', null, 0.22);
        this.playTone(659, 0.26, 'triangle', 0.28, 'sfx', null, 0.44);
      }
    }

    sfxWin() {
      const notes = [523, 659, 784, 1046, 988, 1046];
      notes.forEach((n, i) => {
        this.playTone(n, i === 5 ? 0.5 : 0.18, 'triangle', 0.28, 'sfx', null, i * 0.13);
      });
    }

    sfxLose() {
      const notes = [330, 311, 294, 247, 196];
      notes.forEach((n, i) => {
        this.playTone(n, 0.35, 'sawtooth', 0.24, 'sfx', n * 0.88, i * 0.22);
      });
    }

    sfxError() {
      if (!this._canPlay('error', 90)) return;
      this.playTone(152, 0.11, 'square', 0.15, 'sfx', 118);
      this.playTone(114, 0.14, 'sawtooth', 0.12, 'sfx', 92, 0.06);
    }

    sfxCoin(isDiamond = false) {
      if (isDiamond) {
        [987, 1318, 1568, 2093].forEach((n, i) => this.playTone(n, 0.16, 'sine', 0.22, 'sfx', null, i * 0.05));
      } else {
        this.playTone(988, 0.09, 'sine', 0.22, 'sfx');
        this.playTone(1319, 0.18, 'triangle', 0.24, 'sfx', null, 0.06);
      }
    }

    sfxMelonLob() {
      this.playTone(220, 0.16, 'sine', 0.24, 'sfx', 420);
    }

    sfxMelonSplash(isIce = false) {
      this.playNoise(0.18, 0.28, isIce ? 1800 : 620, isIce ? 'bandpass' : 'lowpass');
      this.playTone(isIce ? 620 : 190, 0.14, 'triangle', 0.22, 'sfx', isIce ? 260 : 85);
    }

    sfxSquash() {
      this.playTone(240, 0.18, 'sawtooth', 0.25, 'sfx', 55);
      this.playNoise(0.24, 0.36, 480, 'lowpass');
    }

    sfxShopBuy() {
      [523, 659, 784, 1046].forEach((n, i) => this.playTone(n, 0.16, 'triangle', 0.25, 'sfx', null, i * 0.065));
    }

    sfxFreeze() {
      this.playTone(1046, 0.35, 'sine', 0.28, 'sfx', 520);
      this.playNoise(0.32, 0.24, 2400, 'highpass');
    }

    sfxHypno() {
      [392, 466, 554, 659, 784].forEach((n, i) => this.playTone(n, 0.14, 'sine', 0.2, 'sfx', n * 1.15, i * 0.05));
    }

    sfxMagnet() {
      this.playTone(260, 0.24, 'sawtooth', 0.18, 'sfx', 680);
    }

    sfxStar() {
      this.playTone(880, 0.09, 'triangle', 0.16, 'sfx', 1320);
    }

    sfxCobLaunch() {
      this.playNoise(0.32, 0.34, 650, 'bandpass');
      this.playTone(180, 0.34, 'sawtooth', 0.26, 'sfx', 520);
    }

    sfxFume() {
      this.playNoise(0.16, 0.2, 950, 'bandpass');
      this.playTone(210, 0.14, 'sine', 0.14, 'sfx', 140);
    }

    sfxVaseBreak() {
      this.playNoise(0.2, 0.36, 1650, 'bandpass');
      this.playTone(540, 0.11, 'triangle', 0.24, 'sfx', 190);
      this.playTone(860, 0.085, 'sine', 0.16, 'sfx', 360, 0.03);
      this.playTone(1240, 0.06, 'triangle', 0.11, 'sfx', 680, 0.055);
    }

    sfxUmbrellaBounce() {
      this.playTone(240, 0.28, 'sine', 0.28, 'sfx', 860);
      this.playTone(520, 0.18, 'triangle', 0.2, 'sfx', 1040, 0.06);
    }

    sfxBungeeYell() {
      this.playTone(580, 0.24, 'sawtooth', 0.18, 'sfx', 240);
      this.playTone(420, 0.22, 'triangle', 0.15, 'sfx', 680, 0.14);
    }

    sfxBasketball() {
      this.playTone(210, 0.14, 'sine', 0.22, 'sfx', 110);
      this.playNoise(0.1, 0.14, 520, 'lowpass');
    }

    sfxBossStomp() {
      this.playNoise(0.45, 0.48, 260, 'lowpass');
      this.playTone(95, 0.42, 'sawtooth', 0.34, 'sfx', 34);
    }

    sfxBossBall(isIce = false) {
      if (isIce) {
        this.playTone(780, 0.42, 'sine', 0.26, 'sfx', 240);
        this.playNoise(0.35, 0.24, 2100, 'highpass');
      } else {
        this.playNoise(0.42, 0.38, 600, 'bandpass');
        this.playTone(170, 0.38, 'sawtooth', 0.28, 'sfx', 65);
      }
    }

    sfxBrainEat() {
      [440, 554, 659, 880].forEach((n, i) => this.playTone(n, 0.18, 'triangle', 0.25, 'sfx', null, i * 0.07));
    }

    sfxBloverWind() {
      this.playNoise(0.95, 0.38, 1200, 'bandpass');
      this.playTone(260, 0.85, 'sine', 0.18, 'sfx', 680);
    }

    sfxBalloonPop() {
      this.playNoise(0.11, 0.38, 1900, 'highpass');
      this.playTone(620, 0.08, 'triangle', 0.25, 'sfx', 140);
    }

    sfxDigTunnel() {
      this.playNoise(0.16, 0.2, 420, 'lowpass');
      this.playTone(130, 0.14, 'sawtooth', 0.12, 'sfx', 90);
    }

    sfxBowlingRoll() {
      this.playTone(135, 0.18, 'triangle', 0.22, 'sfx', 95);
      this.playNoise(0.16, 0.12, 360, 'lowpass');
    }

    sfxBowlingHit(combo = 1) {
      const pitch = 280 + Math.min(6, combo) * 85;
      this.playTone(pitch, 0.14, 'triangle', 0.3, 'sfx', pitch * 1.45);
      this.playNoise(0.1, 0.24, 900, 'bandpass');
    }

    sfxWhack(combo = 1) {
      const pitch = 190 + Math.min(8, combo) * 42;
      this.playNoise(0.11, 0.34, 650, 'lowpass');
      this.playTone(pitch, 0.12, 'triangle', 0.34, 'sfx', pitch * 0.45);
      this.playTone(pitch * 2.1, 0.09, 'sine', 0.18, 'sfx', pitch * 2.8, 0.03);
    }

    sfxWhackMiss() {
      if (!this._canPlay('whack_miss', 90)) return;
      this.playTone(120, 0.11, 'triangle', 0.26, 'sfx', 54);
      this.playNoise(0.1, 0.22, 340, 'lowpass');
    }

    sfxJackBoxTick(step = 0) {
      const notes = [392, 440, 494, 523, 587, 659, 784];
      const f = notes[step % notes.length];
      this.playTone(f, 0.12, 'square', 0.14, 'sfx', f * 1.04);
    }

    sfxLadderPlace() {
      this.playNoise(0.14, 0.28, 1300, 'bandpass');
      this.playTone(640, 0.09, 'square', 0.14, 'sfx', 380);
      this.playTone(880, 0.08, 'triangle', 0.12, 'sfx', 520, 0.06);
    }

    sfxRakeSnap() {
      this.playNoise(0.16, 0.34, 900, 'bandpass');
      this.playTone(540, 0.14, 'sawtooth', 0.22, 'sfx', 140);
      this.playTone(220, 0.16, 'triangle', 0.24, 'sfx', 80, 0.05);
    }

    sfxDaveTalk() {
      [280, 340, 240, 390].forEach((f, i) => {
        this.playTone(f, 0.08, 'sawtooth', 0.1, 'sfx', f * 0.85, i * 0.07);
      });
    }

    sfxFusion(isUltimate = false) {
      const notes = isUltimate ? [392, 523, 659, 784, 1046] : [330, 440, 554, 659];
      notes.forEach((f, i) => {
        this.playTone(f, 0.24, 'triangle', 0.28, 'sfx', f * 1.06, i * 0.055);
        this.playTone(f * 2, 0.14, 'sine', 0.12, 'sfx', null, i * 0.055);
      });
      this.playNoise(0.22, 0.2, 1800, 'bandpass');
    }

    sfxMysteryOpen(isJackpot = false) {
      const notes = isJackpot ? [523, 659, 784, 1046] : [392, 523, 659];
      notes.forEach((f, i) => this.playTone(f, 0.16, 'sine', 0.24, 'sfx', f * 1.08, i * 0.06));
    }

    sfxDoomNuke() {
      this.playNoise(0.85, 0.55, 220, 'lowpass');
      this.playTone(130, 0.72, 'sawtooth', 0.42, 'sfx', 32);
      this.playTone(260, 0.55, 'triangle', 0.26, 'sfx', 55, 0.08);
    }

    sfxVoidRift() {
      if (!this._canPlay('void_rift', 120)) return;
      this.playTone(145, 0.36, 'sawtooth', 0.24, 'sfx', 48);
      this.playTone(580, 0.28, 'sine', 0.16, 'sfx', 960, 0.04);
      this.playNoise(0.24, 0.18, 950, 'bandpass', 0.02);
    }

    sfxPrismBeam() {
      if (!this._canPlay('prism_beam', 75)) return;
      this.playTone(880, 0.16, 'triangle', 0.18, 'sfx', 1320);
      this.playTone(1174, 0.14, 'sine', 0.14, 'sfx', 1760, 0.02);
    }

    sfxFrostShatter() {
      if (!this._canPlay('frost_shatter', 90)) return;
      this.playNoise(0.18, 0.24, 2400, 'highpass');
      this.playTone(1240, 0.14, 'sine', 0.16, 'sfx', 640);
      this.playTone(1680, 0.11, 'triangle', 0.12, 'sfx', 920, 0.03);
    }

    sfxBowlingRicochet(bounce = 1) {
      if (!this._canPlay('bowling_ricochet', 65)) return;
      const base = 360 + Math.min(6, bounce) * 75;
      this.playTone(base, 0.12, 'triangle', 0.22, 'sfx', base * 1.32);
    }
  }

  window.PVZ.Audio = new SoundEngine();
})();
