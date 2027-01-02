window.PVZ = window.PVZ || {};

(function () {
  const { PLANTS, ZOMBIES } = window.PVZ.Config;

  class Plant {
    constructor(type, row, col, game) {
      const def = PLANTS[type];
      this.id = Math.random().toString(36).slice(2);
      this.type = type;
      this.def = def;
      this.row = row;
      this.col = col;
      this.game = game;

      const pos = game.cellCenter(row, col);
      this.x = pos.x;
      this.y = pos.y;
      this.homeX = pos.x;
      this.homeY = pos.y;
      this.hp = def.hp;
      this.maxHp = def.hp;
      this.animOffset = Math.random() * 6.28;
      this.hitFlash = 0;
      this.recoil = 0;
      this.dead = false;
      this.scale = 0.25;
      this.jumpHeight = 0;

      this.asleep = !!(def.nocturnal && !game.scene.isNight);

      this.timer = 0;
      this.sunTimer = def.sunInterval ? def.sunInterval * 0.65 : 0;
      this.sunCharge = 0;
      this.fireTimer = def.fireRate ? Math.random() * 0.4 : 0;
      this.burstRemaining = 0;
      this.burstDelay = 0;

      this.armed = !def.armTime;
      this.armTimer = def.armTime || 0;
      this.beatCount = 0;
      this.punchCount = 0;
      this.kiwiStage = 1;
      this.shadowBoosted = false;
      this.hasteTimer = 0;

      this.grown = type === 'sunshroom' ? false : true;
      this.growTimer = def.growTime || 0;

      this.chewing = false;
      this.chewTimer = 0;

      // 窝瓜状态
      this.squashState = 'idle'; // idle, windup, leap
      this.squashTimer = 0;
      this.squashStartX = this.x;
      this.squashTargetX = this.x;
      this.squashTargetRow = this.row;
      this.squashPfQueue = 0;

      // 墓碑吞噬者计时
      this.graveTimer = type === 'gravebuster' ? 3.8 : 0;

      // 磁力菇与玉米加农炮状态
      this.stolenItem = null;
      this.digestTimer = 0;
      this.cobReady = true;
      this.cobReloadTimer = 0;
      this.superHypno = false;
      this.gloomPulsesLeft = 0;
      this.gloomPulseDelay = 0;

      this.swell = 0;
      this.fuseTimer = def.instant ? 0.56 : 0;

      this.blueFire = false;
      this.armored = false;
      this.hasLadder = false;
      this.vehicleCharges = def.vehicleCharges || 1;
      this.fumeShotCount = 0;
      this.warGodTimer = 0;
      this.umbrellaBounce = 0;
      this.cactusTall = 0;
      this.bloverSpin = 0;

      this.pfTimer = 0;
      this.pfBurstLeft = 0;
      this.pfBurstInterval = 0;
      this.frozenTimer = 0;
      this.bowlingCycle = 0;
      this.pokraCount = 0;
      this.vineRevived = false;
      this.sageAuraTimer = 2.2;
      this.plantInitBurstDone = false;
    }

    takeDamage(amount, attacker = null, opts = null) {
      const stolenByBungee = !!(opts && opts.stolenByBungee);
      if (this.def.instant || (!stolenByBungee && this.squashState !== 'idle')) return;
      const g = this.game;
      // 魅惑菇被非Boss非载具僵尸啃咬时触发策反！
      if (this.type === 'hypnoshroom' && !this.asleep && attacker && !attacker.hypnotized && !attacker.isBoss && !attacker.def.isVehicle) {
        this.dead = true;
        attacker.hypnotize(this.superHypno);
        return;
      }
      // 魅惑毁灭菇：被啃食立刻爆发 3×3 群体魅惑 + 召唤友军巨人！
      if (this.type === 'hypnodoom' && attacker && !attacker.hypnotized) {
        this.dead = true;
        this.triggerHypnoDoomBlast(1);
        return;
      }
      // 毒影菇：普通形态被啃食永久穿甲剧毒单目标；月光花 3×3 暗影赋能态引爆 3×3 剧毒瘟疫！
      if (this.def.isPoisonShroom && attacker && !attacker.hypnotized) {
        this.dead = true;
        const powered = this.isShadowPowered();
        window.PVZ.Audio.sfxFume();
        g.particles.spawnRing(this.x, this.y, powered ? 175 : 70, '#9c36b5', powered ? 11 : 6);
        g.particles.spawnBurst(this.x, this.y, ['#ae3ec9', '#da77f2', '#5f3dc4'], powered ? 30 : 14, { speedMax: powered ? 240 : 140 });
        if (powered) {
          g.particles.spawnPopup(this.x, this.y - 44, '🌙 暗影赋能·3×3剧毒瘟疫!', '#da77f2', 1.3);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && !z.def.isVehicle && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 170) {
              z.poisonTimer = Math.max(z.poisonTimer || 0, 28);
              z.takeDamage(120, { bypassShield: true });
            }
          }
        } else {
          g.particles.spawnPopup(this.x, this.y - 38, '☠️ 穿甲剧毒!', '#da77f2', 1.1);
          if (!attacker.dead && !attacker.def.isVehicle) {
            attacker.poisonTimer = Math.max(attacker.poisonTimer || 0, 22);
          }
        }
        return;
      }
      // 小鬼梨：被任意非载具僵尸啃咬瞬间将其变成 120 血脆弱小鬼！
      if (this.def.isImpPear && attacker && !attacker.dead && !attacker.hypnotized && !attacker.def.isVehicle) {
        this.dead = true;
        attacker.transformToImp();
        if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'imp_alchemy');
        return;
      }
      // 原始坚果墙 / 雷锤黄油泰坦：单次所受巨人重锤/碾压伤害上限封顶，硬抗巨人多锤！
      if ((this.def.primalGargGuard || this.def.capsGargSmash) && amount > 1450) {
        amount = 1450;
        g.particles.spawnPopup(this.x, this.y - 42, this.def.capsGargSmash ? '🧈 泰坦金甲硬抗!' : '🪨 石甲硬抗重锤!', '#ffe066', 1.05);
      }
      // 反伤系神盾（独立 if 叠加，确保帝王南瓜等双特性全部生效！）
      if (attacker && !attacker.dead && !attacker.hypnotized) {
        if (this.def.frostReflect) {
          attacker.chillTimer = Math.max(attacker.chillTimer || 0, 6.5);
          attacker.takeDamage(amount * 0.45, { bypassShield: true, silent: true });
        }
        if (this.def.flameReflect) {
          attacker.takeDamage(amount * 0.58, { bypassShield: true, unfreeze: true, silent: true });
        }
        if (this.def.obsidianReflect) {
          attacker.takeDamage(amount * 1.15, { bypassShield: true, silent: true });
        }
      }
      this.hp -= amount;
      this.hitFlash = 0.12;
      // 我是僵尸：啃咬向日葵过半血先爆出 2 颗物理弹跳阳光，制造原版边啃边爆光的爽感！
      if (g.mode === 'izombie' && !stolenByBungee && (this.type === 'sunflower' || this.type === 'twinsunflower') && !this._izHalfBurst && this.hp > 0 && this.hp <= this.maxHp * 0.52) {
        this._izHalfBurst = true;
        for (let k = 0; k < 2; k++) g.spawnIZombieSun(this.x, this.y - 12, 25);
        g.particles.spawnBurst(this.x, this.y - 10, ['#ffe066', '#ffd43b', '#fff3bf'], 10, { speedMax: 160 });
      }
      if (this.hp <= 0) {
        // 圣光爆裂神藤：破壳触发 3×3 圣光核爆并在原地自动重生护盾一次！
        if (this.def.isExplodeVine) {
          const isHoly = !!this.def.isHeavenlyVine;
          const boomDmg = isHoly ? 2600 : 1800;
          window.PVZ.Audio.sfxExplosion(true);
          g.shake(0.42, 12);
          g.particles.spawnRing(this.x, this.y, isHoly ? 215 : 175, isHoly ? '#ffe066' : '#ff4d2e', 13);
          g.particles.spawnBurst(this.x, this.y, isHoly ? ['#ffffff', '#ffe066', '#ff922b'] : ['#ff4d2e', '#ff922b', '#ffd43b'], 42, { speedMax: 300 });
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 195) {
              z.takeDamage(boomDmg, { bypassShield: true, char: z.hp + z.armorHp <= boomDmg, unfreeze: true });
              if (!z.isBoss && !z.def.immuneKnockback) z.x = Math.min(1220, z.x + 75);
            }
          }
          if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(isHoly ? 900 : 450);
          if (isHoly && !this.vineRevived) {
            this.vineRevived = true;
            this.hp = this.maxHp;
            g.particles.spawnPopup(this.x, this.y - 46, '✨ 圣光神藤核爆复活!!', '#ffe066', 1.45);
            return;
          }
          g.particles.spawnPopup(this.x, this.y - 40, '💥 爆裂藤蔓二次核爆!!', '#ff922b', 1.35);
        }
        this.dead = true;
        if (attacker && !attacker.isBoss && !attacker.def.isVehicle && !this.def.instant) {
          window.PVZ.Audio.sfxGulp();
        }
        g.particles.spawnBurst(this.x, this.y, ['#7be240', '#4fa828', '#8d5524'], 10, { shape: 'leaf' });
        // 火爆坚果亡语：整行火爆辣椒烈焰清场！
        if (this.type === 'flamewallnut') {
          window.PVZ.Audio.sfxJalapeno();
          g.shake(0.38, 11);
          g.particles.spawnFireLane(this.y, g.scene.gridLeft, g.scene.gridLeft + g.scene.cols * g.scene.cellW);
          g.particles.spawnPopup(this.x, this.y - 34, '🔥 火爆坚果亡语烈焰!!', '#ff922b', 1.35);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row) {
              z.takeDamage(1800, { bypassShield: true, char: true, unfreeze: true });
            }
          }
        }
        // 高冰果 & 寒冰南瓜头亡语：极寒新星冻结周围 3×3 僵尸！
        if (this.type === 'tallicefruit' || this.type === 'ice_pumpkin') {
          window.PVZ.Audio.sfxFreeze();
          g.particles.spawnRing(this.x, this.y, 175, '#74c0fc', 9);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 185) {
              z.freezeTimer = Math.max(z.freezeTimer || 0, 4.0);
              z.chillTimer = 10.0;
              z.takeDamage(260, { bypassShield: true });
            }
          }
        }
        // 我是僵尸模式：啃光敌方向日葵爆出物理弹跳阳光雨（总计 8×25 = 200☀️，蹦极偷走不爆阳光！）
        if (g.mode === 'izombie' && !stolenByBungee && (this.type === 'sunflower' || this.type === 'twinsunflower')) {
          const burstCount = this._izHalfBurst ? 6 : 8;
          for (let k = 0; k < burstCount; k++) {
            g.spawnIZombieSun(this.x + (Math.random() - 0.5) * 18, this.y - 14, 25);
          }
          g.particles.spawnBurst(this.x, this.y - 12, ['#ffe066', '#ffd43b', '#fff3bf'], 22, { speedMax: 230, lift: 95 });
          g.particles.spawnPopup(this.x, this.y - 38, '☀️ 爆出阳光雨 +200!', '#ffe066', 1.3);
        }
      }
    }

    triggerHypnoDoomBlast(gargCount = 1) {
      const g = this.game;
      window.PVZ.Audio.sfxHypno();
      window.PVZ.Audio.sfxDoomNuke();
      g.shake(0.45, 13);
      g.particles.spawnRing(this.x, this.y, 210, '#da77f2', 14);
      g.particles.spawnBurst(this.x, this.y, ['#f783ac', '#ae3ec9', '#ffe066', '#e599f7'], 42, { speedMax: 300 });
      g.particles.spawnPopup(this.x, this.y - 48, '🍄 魅惑毁灭! 召唤友军巨人!!', '#f783ac', 1.45);
      for (const z of g.zombies) {
        if (!z.dead && !z.charred && !z.hypnotized && !z.def.isVehicle && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 185) {
          z.hypnotize(true);
        }
      }
      for (let i = 0; i < gargCount; i++) {
        const ally = new Zombie('gargantuar', this.row, this.x + 12 + i * 28, g);
        ally.hypnotize(true);
        ally.hp = 3600;
        ally.maxHp = 3600;
        ally.dps = 420;
        g.zombies.push(ally);
      }
    }

    triggerPlantFood() {
      const g = this.game;
      if (this.def.instant || this.type === 'gravebuster') return false;
      this.asleep = false;
      this.pfTimer = 1.9;
      window.PVZ.Audio.sfxPlantFood();
      g.particles.spawnRing(this.x, this.y, 72, '#8cff66', 6);
      g.particles.spawnBurst(this.x, this.y, ['#d8ff85', '#69db2c', '#ffffff'], 24, { speedMax: 240 });
      g.particles.spawnPopup(this.x, this.y - 40, '⚡ 能量爆发!', '#a8ff47', 1.18);

      switch (this.type) {
        case 'sunflower':
        case 'sunshroom':
        case 'twinsunflower': {
          if (this.type === 'sunshroom') this.grown = true;
          const cnt = this.type === 'twinsunflower' ? 10 : 6;
          for (let i = 0; i < cnt; i++) {
            g.spawnSun(this.x + (Math.random() - 0.5) * 42, this.y - 10, 25, true, false);
          }
          break;
        }
        case 'peashooter':
        case 'snowpea':
        case 'repeater':
        case 'gatlingpea':
        case 'threepeater':
          this.pfBurstLeft = this.type === 'gatlingpea' ? 72 : this.type === 'repeater' ? 46 : this.type === 'threepeater' ? 38 : 38;
          this.pfBurstInterval = 0.042;
          this.pfTimer = 2.6;
          break;
        case 'melonpult':
        case 'wintermelon': {
          const targets = g.zombies.filter((z) => !z.dead && !z.charred).slice(0, 8);
          const isIce = this.type === 'wintermelon';
          const list = targets.length > 0 ? targets : [{ x: 860, y: this.y, row: this.row }];
          list.forEach((z, idx) => {
            g.scheduleGameTask((idx * 90) / 1000, () => {
              if (g.state !== 'playing') return;
              g.spawnLobProjectile(this.x, this.y - 24, z.x, z.row, isIce ? 'wintermelon' : 'melon', 120, 50, isIce);
              window.PVZ.Audio.sfxMelonLob();
            }, this);
          });
          break;
        }
        case 'cabbagepult': {
          const targets = g.zombies.filter((z) => !z.dead && !z.charred).slice(0, 12);
          const list = targets.length > 0 ? targets : [{ x: 960, y: this.y, row: this.row }];
          list.forEach((z, idx) => {
            g.scheduleGameTask((idx * 70) / 1000, () => {
              if (g.state !== 'playing') return;
              g.spawnLobProjectile(this.x, this.y - 24, z.x, z.row, 'cabbage', 110, 0, false);
              window.PVZ.Audio.sfxMelonLob();
            }, this);
          });
          if (g.zomboss && !g.zomboss.dead) {
            for (let k = 0; k < 4; k++) {
              g.scheduleGameTask((k * 90) / 1000, () => {
                if (g.state !== 'playing') return;
                g.spawnLobProjectile(this.x, this.y - 24, g.zomboss.x - 40, this.row, 'cabbage', 130, 0, false);
                window.PVZ.Audio.sfxMelonLob();
              }, this);
            }
          }
          break;
        }
        case 'umbrellaleaf': {
          this.umbrellaBounce = 1.0;
          window.PVZ.Audio.sfxUmbrellaBounce();
          g.particles.spawnRing(this.x, this.y, 170, '#69db2c', 10);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 170) {
              z.x = Math.min(1220, z.x + 120);
              z.takeDamage(120, { bypassShield: true });
            }
          }
          break;
        }
        case 'flowerpot': {
          this.hp = this.maxHp;
          let added = 0;
          for (let dr = -1; dr <= 1 && added < 3; dr++) {
            for (let dc = -1; dc <= 1 && added < 3; dc++) {
              const nr = this.row + dr;
              const nc = this.col + dc;
              if (nr >= 0 && nr < g.scene.rows && nc >= 0 && nc < g.scene.cols && g.scene.isRoof) {
                const tile = g.getTile(nr, nc);
                if (!tile.carrier && !tile.plant) {
                  const np = new Plant('flowerpot', nr, nc, g);
                  tile.carrier = np;
                  g.plants.push(np);
                  added++;
                }
              }
            }
          }
          break;
        }
        case 'plantern': {
          g.fogClearTimer = Math.max(g.fogClearTimer || 0, 24);
          g.particles.spawnRing(this.x, this.y, 460, '#ffe066', 12);
          g.particles.spawnPopup(640, 270, '🏮 圣光破雾 24 秒!!', '#ffe066', 1.45);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && Math.hypot(z.x - this.x, z.y - this.y) < 260) {
              z.butterTimer = Math.max(z.butterTimer || 0, 2.8);
            }
          }
          break;
        }
        case 'cactus': {
          this.pfBurstLeft = 32;
          this.pfBurstInterval = 0.04;
          this.pfTimer = 2.0;
          break;
        }
        case 'splitpea': {
          this.pfBurstLeft = 35;
          this.pfBurstInterval = 0.045;
          this.pfTimer = 2.0;
          break;
        }
        case 'cattail': {
          for (let k = 0; k < 20; k++) {
            g.scheduleGameTask((k * 55) / 1000, () => {
              if (g.state !== 'playing' || this.dead) return;
              g.spawnProjectile(this.x + 8, this.y - 24, this.row, 'homing_spine', 42, {
                homing: true, antiAir: true, speed: 560, radius: 11, golden: true
              });
              window.PVZ.Audio.sfxShoot('pea');
            }, this);
          }
          g.particles.spawnPopup(this.x, this.y - 44, '🐱 全屏黄金猫尾齐射!!', '#ff8787', 1.25);
          break;
        }
        case 'wallnut':
        case 'tallnut':
        case 'pumpkin':
        case 'tallicefruit':
        case 'flamewallnut':
        case 'obsidian_tallnut':
        case 'ice_pumpkin':
        case 'flame_pumpkin':
        case 'umbrella_nut':
        case 'emperor_pumpkin': {
          this.armored = true;
          const bonus = (this.type === 'tallnut' || this.type === 'obsidian_tallnut' || this.type === 'emperor_pumpkin') ? 12000 : 10000;
          this.maxHp = Math.max(this.maxHp, this.def.hp + bonus);
          this.hp = Math.min(this.maxHp, this.hp + bonus);
          if (this.type === 'flamewallnut' || this.type === 'flame_pumpkin') {
            window.PVZ.Audio.sfxJalapeno();
            g.particles.spawnFireLane(this.y, g.scene.gridLeft, g.scene.gridLeft + g.scene.cols * g.scene.cellW);
            for (const z of g.zombies) {
              if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row) z.takeDamage(1200, { bypassShield: true, unfreeze: true });
            }
          } else if (this.type === 'tallicefruit' || this.type === 'ice_pumpkin') {
            window.PVZ.Audio.sfxFreeze();
            for (const z of g.zombies) {
              if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 20) {
                z.freezeTimer = 4.5; z.chillTimer = 10;
              }
            }
          }
          break;
        }
        case 'lightning_reed':
        case 'tesla_coil_pea': {
          const bolts = this.type === 'tesla_coil_pea' ? 14 : 8;
          for (let b = 0; b < bolts; b++) {
            g.scheduleGameTask((b * 95) / 1000, () => {
              if (g.state === 'playing' && !this.dead) this.fireChainLightning(6, 55);
            }, this);
          }
          break;
        }
        case 'hypno_peashooter':
        case 'plasma_gatling': {
          this.pfBurstLeft = this.type === 'plasma_gatling' ? 32 : 24;
          this.pfBurstInterval = 0.05;
          break;
        }
        case 'shadow_peashooter':
        case 'omega_laser_pea': {
          g.shake(0.38, 11);
          window.PVZ.Audio.sfxDoomNuke();
          g.particles.spawnBeam(this.x + 20, this.y - 16, 1260, this.y - 16, this.type === 'omega_laser_pea' ? '#ffd43b' : '#ae3ec9');
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 10) {
              z.chillTimer = 8;
              z.butterTimer = Math.max(z.butterTimer || 0, 2.0);
              z.takeDamage(this.type === 'omega_laser_pea' ? 1400 : 750, { bypassShield: true });
            }
          }
          break;
        }
        case 'gold_melon':
        case 'fire_cabbage':
        case 'meteor_flower': {
          const ems = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized).slice(0, 10);
          const list = ems.length > 0 ? ems : [{ x: 860, row: this.row }];
          list.forEach((z, idx) => g.scheduleGameTask((idx * 80) / 1000, () => {
            if (g.state !== 'playing') return;
            const kind = this.type === 'gold_melon' ? 'gold_melon' : 'molten_butter';
            g.spawnLobProjectile(this.x, this.y - 24, z.x, z.row, kind, 180, 80, false, false);
            window.PVZ.Audio.sfxMelonLob();
          }, this));
          break;
        }
        case 'diamond_sunflower': {
          for (let i = 0; i < 8; i++) g.spawnSun(this.x + (Math.random() - 0.5) * 95, this.y - 16, 25, true, false);
          for (let i = 0; i < 3; i++) g.spawnCoin(this.x + (i - 1) * 28, this.y - 12, 'diamond');
          break;
        }
        case 'phoenix_cattail': {
          for (let k = 0; k < 24; k++) {
            g.scheduleGameTask((k * 50) / 1000, () => {
              if (g.state === 'playing' && !this.dead) {
                g.spawnProjectile(this.x + 8, this.y - 22, this.row, 'phoenix_feather', 65, { homing: true, antiAir: true, golden: true, speed: 580, radius: 11 });
              }
            }, this);
          }
          break;
        }
        case 'galaxy_starfruit': {
          for (let i = 0; i < 16; i++) {
            const ang = (i * Math.PI * 2) / 16;
            g.spawnProjectile(this.x, this.y, this.row, i % 2 === 0 ? 'ice_star' : 'fire_star', 140, {
              vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440, radius: 14, piercing: true, chills: i % 2 === 0, antiAir: true
            });
          }
          window.PVZ.Audio.sfxStar();
          break;
        }
        case 'solar_cannon': {
          this.cobReady = true;
          this.cobReloadTimer = 0;
          const ems = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized);
          const picks = ems.length > 0 ? [ems[0], ems[Math.floor(ems.length / 2)]] : [{ x: 820, row: this.row }];
          picks.forEach((t, i) => g.scheduleGameTask((i * 380) / 1000, () => {
            if (g.state === 'playing') g.launchCobMissile(this, t.x, t.row, false, false, true);
          }, this));
          break;
        }
        case 'time_clock_nut': {
          window.PVZ.Audio.sfxFreeze();
          g.particles.spawnRing(this.x, this.y, 680, '#a5f3fc', 14);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized) { z.freezeTimer = Math.max(z.freezeTimer || 0, 6.0); z.chillTimer = 14; }
          }
          break;
        }
        case 'titan_garg_summoner': {
          for (let k = 0; k < 2; k++) {
            const ally = new Zombie('gargantuar', this.row, this.x + 18 + k * 28, g);
            ally.hypnotize(true); ally.hp = 4000; ally.maxHp = 4000; ally.dps = 450;
            g.zombies.push(ally);
          }
          g.particles.spawnPopup(this.x, this.y - 46, '👑 召唤双友军巨人!!', '#f783ac', 1.4);
          break;
        }
        case 'dragon_fire_king': {
          window.PVZ.Audio.sfxJalapeno();
          g.shake(0.45, 13);
          for (let dr = -1; dr <= 1; dr++) {
            const nr = this.row + dr;
            if (nr >= 0 && nr < g.scene.rows) g.particles.spawnFireLane(g.cellCenter(nr, 0).y, this.x, 1260);
          }
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && z.x >= this.x - 20) {
              z.takeDamage(1400, { bypassShield: true, unfreeze: true });
            }
          }
          break;
        }
        case 'chaos_blindbox_plant': {
          for (let k = 0; k < 4; k++) g.scheduleGameTask((k * 240) / 1000, () => { if (g.state === 'playing' && !this.dead) this.triggerChaosGift(); }, this);
          break;
        }
        case 'genesis_god_flower': {
          window.PVZ.Audio.sfxDoomNuke();
          window.PVZ.Audio.sfxFreeze();
          g.shake(0.65, 18);
          g.particles.spawnRing(640, 360, 720, '#ffe066', 18);
          g.particles.spawnPopup(640, 250, '💯 创世百株神罚!! 全图核爆+400☀️!!', '#ffe066', 1.85);
          for (let i = 0; i < 16; i++) g.spawnSun(280 + Math.random() * 720, 180 + Math.random() * 340, 25, true, false);
          for (const pl of g.plants) { if (!pl.dead) pl.hp = pl.maxHp; }
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized) {
              z.freezeTimer = Math.max(z.freezeTimer || 0, 5.0);
              z.takeDamage(1800, { bypassShield: true });
            }
          }
          break;
        }
        case 'peasunflower':
        case 'burgerpea': {
          for (let i = 0; i < 6; i++) g.spawnSun(this.x + (Math.random() - 0.5) * 80, this.y - 16, 25, true, false);
          this.pfBurstLeft = this.type === 'burgerpea' ? 36 : 30;
          this.pfBurstInterval = 0.05;
          this.pfTimer = 2.0;
          break;
        }
        case 'sunpotatomine': {
          this.armed = true;
          this.armTimer = 0;
          for (let i = 0; i < 4; i++) g.spawnSun(this.x + (Math.random() - 0.5) * 70, this.y - 16, 25, true, false);
          break;
        }
        case 'icecattail': {
          for (let k = 0; k < 24; k++) {
            g.scheduleGameTask((k * 50) / 1000, () => {
              if (g.state !== 'playing' || this.dead) return;
              g.spawnProjectile(this.x + 8, this.y - 24, this.row, 'ice_homing', 44, {
                homing: true, antiAir: true, chills: true, speed: 580, radius: 11, golden: true
              });
              window.PVZ.Audio.sfxShoot('ice');
            }, this);
          }
          break;
        }
        case 'firekernel': {
          const enemies = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized).slice(0, 14);
          enemies.forEach((z, idx) => {
            g.scheduleGameTask((idx * 65) / 1000, () => {
              if (g.state !== 'playing' || z.dead) return;
              g.spawnLobProjectile(this.x, this.y - 24, z.x, z.row, 'molten_butter', 120, 60, false, true);
              window.PVZ.Audio.sfxMelonLob();
            }, this);
          });
          break;
        }
        case 'hypnodoom': {
          this.triggerHypnoDoomBlast(2);
          break;
        }
        case 'doomcannon': {
          this.cobReady = true;
          this.cobReloadTimer = 0;
          const enemies = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized);
          const targets = enemies.length > 0 ? [enemies[0], enemies[Math.floor(enemies.length / 2)]] : [{ x: 800, row: this.row }];
          targets.forEach((t, idx) => {
            g.scheduleGameTask((idx * 380) / 1000, () => {
              if (g.state !== 'playing') return;
              g.launchCobMissile(this, t.x, t.row, true);
            }, this);
          });
          break;
        }
        case 'cherrypea':
        case 'cherrygatling':
        case 'icepea_double':
        case 'wildgatling': {
          this.pfBurstLeft = this.type === 'wildgatling' ? 48 : this.type === 'cherrygatling' ? 32 : 28;
          this.pfBurstInterval = 0.05;
          this.pfTimer = 2.0;
          break;
        }
        case 'chompernut': {
          this.chewing = false;
          this.hp = this.maxHp;
          let eaten = 0;
          for (const z of g.zombies) {
            if (z.dead || z.charred || z.hypnotized || z.row !== this.row || z.x < this.x - 15) continue;
            if (!z.isBoss && !z.def.isVehicle && eaten < 4) { z.instantKill('eaten'); eaten++; }
            else if (z.isBoss || z.def.isVehicle) z.takeDamage(900, { bypassShield: true });
          }
          g.particles.spawnPopup(this.x + 30, this.y - 34, `🛡️ 连吞 ${eaten} 只 + 回满血!`, '#ffe066', 1.2);
          break;
        }
        case 'sun_gloom': {
          for (let i = 0; i < 8; i++) g.spawnSun(this.x + (Math.random() - 0.5) * 90, this.y - 16, 25, true, false);
          g.shake(0.35, 9);
          window.PVZ.Audio.sfxFume();
          g.particles.spawnRing(this.x, this.y, 260, '#ffd43b', 12);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 2 && Math.abs(z.x - this.x) < 260) {
              z.takeDamage(620, { bypassShield: true });
            }
          }
          break;
        }
        case 'sun_pumpkin': {
          this.armored = true;
          this.maxHp = Math.max(this.maxHp, this.def.hp + 8000);
          this.hp = Math.min(this.maxHp, this.hp + 8000);
          for (let i = 0; i < 6; i++) g.spawnSun(this.x + (Math.random() - 0.5) * 80, this.y - 16, 25, true, false);
          this.pfBurstLeft = 24;
          this.pfBurstInterval = 0.045;
          break;
        }
        case 'ice_melon_fume': {
          window.PVZ.Audio.sfxFume();
          for (let fx = this.x + 30; fx < 1260; fx += 36) g.particles.spawnBurst(fx, this.y - 6, ['#a5f3fc', '#74c0fc', '#ffffff'], 4);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 10) {
              z.freezeTimer = Math.max(z.freezeTimer || 0, 3.5);
              z.chillTimer = 10;
              z.takeDamage(420, { bypassShield: true });
            }
          }
          const ems = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized).slice(0, 8);
          ems.forEach((z, i) => g.scheduleGameTask((i * 80) / 1000, () => {
            if (g.state === 'playing') g.spawnLobProjectile(this.x, this.y - 24, z.x, z.row, 'wintermelon', 120, 50, true);
          }, this));
          break;
        }
        case 'gold_magnet': {
          let stolen = 0;
          window.PVZ.Audio.sfxMagnet();
          for (const z of g.zombies) {
            if (stolen >= 6) break;
            if (z.dead || z.charred || z.hypnotized) continue;
            if (this.stripMetalFrom(z)) {
              stolen++;
              g.spawnCoin(z.x, z.y - 10, 'gold');
            }
          }
          g.particles.spawnPopup(this.x, this.y - 44, `🧲 招财磁暴! 炼金 ${stolen} 枚金币!`, '#ffe066', 1.25);
          break;
        }
        case 'ice_starfruit':
        case 'fire_starfruit': {
          const isIce = this.type === 'ice_starfruit';
          const dirs = [{ vx: 0, vy: -440 }, { vx: 0, vy: 440 }, { vx: -440, vy: 0 }, { vx: 380, vy: -220 }, { vx: 380, vy: 220 }];
          dirs.forEach((d) => {
            g.spawnProjectile(this.x, this.y, this.row, isIce ? 'ice_star' : 'fire_star', 160, {
              vx: d.vx, vy: d.vy, radius: 16, piercing: true, chills: isIce, antiAir: true
            });
          });
          window.PVZ.Audio.sfxStar();
          break;
        }
        case 'laser_bean':
        case 'sun_bean_bomb': {
          if (this.type === 'sun_bean_bomb') {
            for (let i = 0; i < 12; i++) g.spawnSun(this.x + (Math.random() - 0.5) * 110, this.y - 18, 25, true, false);
          }
          g.shake(0.32, 9);
          window.PVZ.Audio.sfxFume();
          g.particles.spawnBeam(this.x + 18, this.y - 16, 1260, this.y - 16, this.type === 'sun_bean_bomb' ? '#ffe066' : '#38bdf8');
          g.particles.spawnPopup(this.x + 90, this.y - 40, '⚡ 终极贯穿激光炮!!', '#74c0fc', 1.38);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 10) {
              z.takeDamage(900, { bypassShield: true });
            }
          }
          break;
        }
        case 'plasma_torch': {
          this.hp = this.maxHp;
          g.particles.spawnRing(this.x, this.y, 175, '#da77f2', 11);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 185) {
              z.takeDamage(600, { bypassShield: true, unfreeze: true });
            }
          }
          break;
        }
        case 'taco_cattail': {
          for (let k = 0; k < 27; k++) {
            g.scheduleGameTask((k * 45) / 1000, () => {
              if (g.state !== 'playing' || this.dead) return;
              const mode = k % 3;
              g.spawnProjectile(this.x + 8, this.y - 24, this.row, mode === 0 ? 'ice_homing' : 'homing_spine', 48, {
                homing: true, antiAir: true, chills: mode === 0, butters: mode === 2, golden: mode === 1, speed: 590, radius: 11
              });
              window.PVZ.Audio.sfxShoot(mode === 0 ? 'ice' : 'pea');
            }, this);
          }
          break;
        }
        case 'doom_squash': {
          const alive = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized).sort((a, b) => (b.hp + b.armorHp) - (a.hp + a.armorHp));
          alive.slice(0, 2).forEach((z, idx) => g.scheduleGameTask((idx * 360) / 1000, () => {
            if (g.state !== 'playing' || z.dead) return;
            window.PVZ.Audio.sfxDoomNuke();
            g.shake(0.45, 13);
            g.particles.spawnRing(z.x, z.y, 180, '#ae3ec9', 12);
            for (const o of g.zombies) {
              if (!o.dead && !o.charred && !o.hypnotized && Math.abs(o.row - z.row) <= 1 && Math.abs(o.x - z.x) < 165) {
                o.takeDamage(2800, { bypassShield: true, char: true });
              }
            }
          }, this));
          break;
        }
        case 'ice_spikeweed': {
          g.shake(0.28, 7);
          window.PVZ.Audio.sfxFreeze();
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row) {
              z.freezeTimer = Math.max(z.freezeTimer || 0, 3.5);
              z.chillTimer = 10;
              z.takeDamage(420, { bypassShield: true });
              z.x = Math.min(1220, z.x + 80);
            }
          }
          break;
        }
        case 'ultimate_gloom': {
          this.hp = this.maxHp;
          window.PVZ.Audio.sfxDoomNuke();
          g.shake(0.42, 12);
          g.particles.spawnRing(this.x, this.y, 280, '#ae3ec9', 15);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 2 && Math.abs(z.x - this.x) < 275) {
              z.chillTimer = 8;
              z.takeDamage(1200, { bypassShield: true });
            }
          }
          break;
        }
        case 'ultimate_winter_cob': {
          this.cobReady = true;
          this.cobReloadTimer = 0;
          const ems = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized);
          const targets = ems.length > 0 ? [ems[0], ems[Math.floor(ems.length / 2)]] : [{ x: 800, row: this.row }];
          targets.forEach((t, i) => g.scheduleGameTask((i * 380) / 1000, () => {
            if (g.state === 'playing') g.launchCobMissile(this, t.x, t.row, false, true);
          }, this));
          break;
        }
        case 'ultimate_cherry_nut': {
          this.armored = true;
          this.maxHp = Math.max(this.maxHp, this.def.hp + 12000);
          this.hp = this.maxHp;
          window.PVZ.Audio.sfxExplosion(true);
          g.shake(0.45, 13);
          g.particles.spawnRing(this.x, this.y, 260, '#ff4d2e', 14);
          g.particles.spawnPopup(this.x, this.y - 54, '⚔️ 樱桃战神无双神威!!', '#ffe066', 1.55);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 2 && Math.abs(z.x - this.x) < 260) {
              z.takeDamage(2200, { bypassShield: true, char: true });
            }
          }
          break;
        }
        case 'ultimate_rainbow_pea': {
          this.pfBurstLeft = 49;
          this.pfBurstInterval = 0.042;
          this.pfTimer = 2.4;
          break;
        }
        case 'squash': {
          // 连续砸扁场上最多 2 名最强僵尸并返回原位
          const alive = g.zombies.filter((z) => !z.dead && !z.charred).sort((a, b) => (b.hp + b.armorHp) - (a.hp + a.armorHp));
          const picks = alive.slice(0, 2);
          picks.forEach((z, idx) => {
            g.scheduleGameTask((idx * 320) / 1000, () => {
              if (g.state !== 'playing' || z.dead) return;
              g.shake(0.32, 10);
              window.PVZ.Audio.sfxSquash();
              g.particles.spawnRing(z.x, z.y, 85, '#94d82d', 9);
              g.particles.spawnPopup(z.x, z.y - 40, '泰山压顶!!', '#c0eb75', 1.3);
              for (const other of g.zombies) {
                if (!other.dead && !other.charred && other.row === z.row && Math.abs(other.x - z.x) < 76) {
                  other.takeDamage(1800, { bypassShield: true });
                }
              }
            }, this);
          });
          break;
        }
        case 'potatomine': {
          this.armed = true;
          this.armTimer = 0;
          let spawned = 0;
          const candidates = [];
          for (let r = 0; r < g.scene.rows; r++) {
            if (g.scene.waterRows.includes(r)) continue;
            for (let c = 2; c < g.scene.cols; c++) {
              if (!g.getTile(r, c).plant && !g.hasGraveAt(r, c) && !g.isIceAt(r, c)) candidates.push({ r, c });
            }
          }
          while (spawned < 2 && candidates.length > 0) {
            const idx = Math.floor(Math.random() * candidates.length);
            const pick = candidates.splice(idx, 1)[0];
            const clone = new Plant('potatomine', pick.r, pick.c, g);
            clone.armed = true;
            clone.armTimer = 0;
            g.getTile(pick.r, pick.c).plant = clone;
            g.plants.push(clone);
            g.particles.spawnBurst(clone.x, clone.y, ['#d9a466', '#6e472b', '#ff4d4d'], 14);
            spawned++;
          }
          break;
        }
        case 'chomper': {
          this.chewing = false;
          this.chewTimer = 0;
          let eaten = 0;
          for (const z of g.zombies) {
            if (z.dead || z.charred || z.row !== this.row || z.x < this.x - 15) continue;
            if (!z.isBoss && !z.def.isVehicle && eaten < 3) {
              z.instantKill('eaten');
              eaten++;
            } else if (z.isBoss || z.def.isVehicle) {
              z.takeDamage(650, { bypassShield: true });
            }
          }
          g.particles.spawnPopup(this.x + 40, this.y - 25, `连吞 ${eaten} 只!`, '#e599f7', 1.15);
          break;
        }
        case 'torchwood':
          this.blueFire = true;
          g.particles.spawnPopup(this.x, this.y - 48, '蓝火觉醒 3x伤害!', '#74c0fc', 1.15);
          break;
        case 'spikeweed':
          g.shake(0.28, 7);
          for (const z of g.zombies) {
            if (z.dead || z.charred || z.row !== this.row) continue;
            z.takeDamage(360, { bypassShield: true });
            z.x = Math.min(g.scene.gridLeft + g.scene.cols * g.scene.cellW, z.x + 30);
          }
          g.particles.spawnFireLane(this.y + 12, g.scene.gridLeft, g.scene.gridLeft + g.scene.cols * g.scene.cellW);
          break;
        case 'puffshroom':
          for (const p of g.plants) {
            if (p.type === 'puffshroom' && !p.dead) {
              p.asleep = false;
              p.pfBurstLeft = 22;
              p.pfBurstInterval = 0.05;
              p.pfTimer = 1.6;
            }
          }
          break;
        case 'lilypad': {
          const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          for (const [dr, dc] of dirs) {
            const nr = this.row + dr;
            const nc = this.col + dc;
            if (nr >= 0 && nr < g.scene.rows && nc >= 0 && nc < g.scene.cols && g.scene.waterRows.includes(nr)) {
              const t = g.getTile(nr, nc);
              if (!t.carrier) {
                const pad = new Plant('lilypad', nr, nc, g);
                t.carrier = pad;
                g.plants.push(pad);
                g.particles.spawnBurst(pad.x, pad.y, ['#74c0fc', '#8ce959'], 10);
              }
            }
          }
          break;
        }
        case 'starfruit': {
          const dirs = [
            { vx: 0, vy: -440 }, { vx: 0, vy: 440 }, { vx: -440, vy: 0 },
            { vx: 380, vy: -220 }, { vx: 380, vy: 220 }
          ];
          dirs.forEach((d) => {
            g.spawnProjectile(this.x, this.y, this.row, 'star', 140, {
              vx: d.vx, vy: d.vy, radius: 16, piercing: true
            });
          });
          window.PVZ.Audio.sfxStar();
          break;
        }
        case 'kernelpult': {
          const enemies = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized);
          enemies.forEach((z, idx) => {
            g.scheduleGameTask((idx * 55) / 1000, () => {
              if (g.state !== 'playing' || z.dead) return;
              g.spawnLobProjectile(this.x, this.y - 24, z.x, z.row, 'butter', 65, 0, false, true);
              window.PVZ.Audio.sfxMelonLob();
            }, this);
          });
          g.particles.spawnPopup(this.x, this.y - 45, '全屏黄油风暴!', '#ffe066', 1.25);
          break;
        }
        case 'fumeshroom': {
          g.shake(0.3, 8);
          window.PVZ.Audio.sfxFume();
          for (let fx = this.x + 30; fx < 1260; fx += 34) {
            g.particles.spawnBurst(fx, this.y - 6, ['#e599f7', '#ae3ec9', '#f3d9fa'], 4, { speedMax: 130, gravity: 20 });
          }
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 10) {
              z.takeDamage(450, { bypassShield: true });
              z.x = Math.min(1200, z.x + 110);
            }
          }
          break;
        }
        case 'gloomshroom': {
          g.shake(0.35, 9);
          window.PVZ.Audio.sfxFume();
          g.particles.spawnRing(this.x, this.y, 240, '#ae3ec9', 12);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 2 && Math.abs(z.x - this.x) < 250) {
              z.takeDamage(520, { bypassShield: true });
            }
          }
          break;
        }
        case 'hypnoshroom': {
          this.superHypno = true;
          g.particles.spawnPopup(this.x, this.y - 40, '超级魅惑就绪!', '#f783ac', 1.15);
          break;
        }
        case 'magnetshroom': {
          let stolen = 0;
          window.PVZ.Audio.sfxMagnet();
          for (const z of g.zombies) {
            if (stolen >= 6) break;
            if (z.dead || z.charred || z.hypnotized) continue;
            if (this.stripMetalFrom(z)) {
              stolen++;
              z.takeDamage(120, { bypassShield: true });
            }
          }
          g.particles.spawnPopup(this.x, this.y - 42, `🧲 强磁缴械 ${stolen} 件!`, '#74c0fc', 1.2);
          break;
        }
        case 'cobcannon': {
          this.cobReady = true;
          this.cobReloadTimer = 0;
          const enemies = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized);
          const targets = enemies.length > 0
            ? [enemies[0], enemies[Math.floor(enemies.length / 2)]]
            : [{ x: 780, row: this.row }];
          targets.forEach((t, idx) => {
            g.scheduleGameTask(idx * 0.35, () => g.launchCobMissile(this, t.x, t.row), this);
          });
          break;
        }
        case 'sun_pot':
        case 'primal_sunflower':
        case 'gold_primal_sun':
        case 'moonflower':
        case 'astral_world_tree': {
          const isTree = this.type === 'astral_world_tree';
          const burstCnt = isTree ? 4 : this.type === 'gold_primal_sun' ? 4 : 3;
          const amt = this.type === 'primal_sunflower' ? 40
            : this.type === 'moonflower' ? 35
            : this.type === 'sun_pot' ? 40
            : this.type === 'gold_primal_sun' ? 50
            : 75;
          for (let i = 0; i < burstCnt; i++) g.spawnSun(this.x + (i - 1) * 26, this.y - 16, amt, true, false);
          if (this.type === 'gold_primal_sun' || isTree) {
            g.spawnCoin(this.x - 16, this.y - 10, 'diamond');
            g.spawnCoin(this.x + 16, this.y - 10, 'diamond');
          }
          if (isTree) {
            for (const pl of g.plants) {
              if (!pl.dead) { pl.hp = pl.maxHp; pl.hasteTimer = Math.max(pl.hasteTimer || 0, 10); }
            }
            g.particles.spawnPopup(this.x, this.y - 50, '🌳 圣树祝福! 全图满血+双倍攻速!', '#a8ff47', 1.4);
          } else {
            this.hp = this.maxHp;
            g.particles.spawnPopup(this.x, this.y - 44, `☀️ 狂暴产光 +${burstCnt * amt}!`, '#ffe066', 1.25);
          }
          break;
        }
        case 'primal_wallnut':
        case 'endurian':
        case 'obsidian_tallnut':
        case 'emperor_pumpkin': {
          this.armored = true;
          this.maxHp += 5000;
          this.hp = this.maxHp;
          g.particles.spawnRing(this.x, this.y, 130, '#ffd43b', 9);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 155) {
              z.x = Math.min(1200, z.x + 95);
              z.takeDamage(320, { bypassShield: true });
            }
          }
          g.particles.spawnPopup(this.x, this.y - 46, '🛡️ 神盾震退 +5000甲!', '#ffe066', 1.3);
          break;
        }
        case 'cherry_chomper':
        case 'ice_chomper':
        case 'bonk_choy':
        case 'flame_bonk_choy':
        case 'ultimate_bonk_god':
        case 'kiwi_beast': {
          this.chewing = false;
          this.hp = this.maxHp;
          const isGod = this.type === 'ultimate_bonk_god';
          const dmg = isGod ? 3200 : this.type === 'flame_bonk_choy' ? 1800 : 1400;
          g.shake(0.38, 11);
          window.PVZ.Audio.sfxExplosion(true);
          g.particles.spawnRing(this.x, this.y, 185, this.type === 'ice_chomper' ? '#74c0fc' : '#ff922b', 12);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 210) {
              z.takeDamage(dmg, { bypassShield: true, chill: this.type === 'ice_chomper' });
              if (this.type === 'ice_chomper') z.freezeTimer = Math.max(z.freezeTimer || 0, 5);
            }
          }
          g.particles.spawnPopup(this.x, this.y - 48, isGod ? '🥊 创世破空拳 3200!!' : '💥 无影爆破大招!!', '#ffe066', 1.45);
          break;
        }
        case 'abyss_spikerock':
        case 'cold_snapdragon':
        case 'snapdragon':
        case 'twin_dragon_breath':
        case 'frost_dragon_king': {
          const isIce = this.type === 'cold_snapdragon' || this.type === 'frost_dragon_king' || this.type === 'abyss_spikerock';
          g.shake(0.42, 12);
          if (isIce) window.PVZ.Audio.sfxFreeze();
          else window.PVZ.Audio.sfxJalapeno();
          g.particles.spawnRing(this.x, this.y, 260, isIce ? '#74c0fc' : '#ff4d2e', 14);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 2 && z.x >= this.x - 40) {
              z.takeDamage(this.type === 'twin_dragon_breath' ? 2200 : 1300, { bypassShield: true, chill: isIce });
              if (isIce) z.freezeTimer = Math.max(z.freezeTimer || 0, 6);
            }
          }
          if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(1400);
          g.particles.spawnPopup(this.x, this.y - 48, isIce ? '❄️ 绝对零度龙息!!' : '🐉 焚天龙息爆发!!', isIce ? '#a5f3fc' : '#ff922b', 1.45);
          break;
        }
        case 'electric_blueberry':
        case 'ultimate_zeus_berry': {
          const strikes = this.type === 'ultimate_zeus_berry' ? 8 : 3;
          for (let i = 0; i < strikes; i++) {
            g.scheduleGameTask(i * 0.14, () => this.triggerSkyThunder(this.type === 'ultimate_zeus_berry' ? 2800 : 3500, this.type === 'ultimate_zeus_berry'), this);
          }
          g.particles.spawnPopup(this.x, this.y - 48, `🌩️ 诸神雷罚 ×${strikes}!!`, '#ffe066', 1.45);
          break;
        }
        case 'quantum_singularity': {
          window.PVZ.Audio.sfxDoomNuke();
          g.shake(0.55, 16);
          g.particles.spawnVortex(680, this.y, 280, 1.15);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized) {
              if (!z.isBoss) { z.x += (680 - z.x) * 0.65; z.y += (this.y - z.y) * 0.5; }
              z.takeDamage(2400, { bypassShield: true });
            }
          }
          if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(1800);
          g.particles.spawnPopup(680, this.y - 50, '🌌 量子奇点灭世坍缩!!', '#e599f7', 1.6);
          break;
        }
        case 'genesis_titan_cannon': {
          for (let i = 0; i < 5; i++) {
            g.scheduleGameTask(i * 0.25, () => {
              const alive = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized);
              const t = alive[i % Math.max(1, alive.length)];
              const tx = t ? t.x : (g.zomboss ? g.zomboss.x - 40 : 780);
              const tr = t ? t.row : Math.floor(Math.random() * g.scene.rows);
              g.spawnLobProjectile(this.x + 10, this.y - 26, tx, tr, 'solar_missile', 2400, 0, false, false);
            }, this);
          }
          g.particles.spawnPopup(this.x, this.y - 52, '🚀 终焉泰坦五连超新星!!', '#ffe066', 1.65);
          break;
        }
        case 'bowling_bulb':
        case 'thunder_bowling': {
          const isT = this.type === 'thunder_bowling';
          const cnt = isT ? 5 : 3;
          for (let i = 0; i < cnt; i++) {
            g.scheduleGameTask(i * 0.16, () => {
              g.spawnProjectile(this.x + 26, this.y - 12, this.row, isT ? 'thunder_bowling_orb' : 'bowling_orb', isT ? 420 : 320, {
                speed: 520, radius: 17, bouncesLeft: isT ? 7 : 5, isThunderBall: isT, ballTier: 2, startCol: this.col
              });
              window.PVZ.Audio.sfxShoot('ice');
            }, this);
          }
          g.particles.spawnPopup(this.x, this.y - 46, isT ? '⚡ 雷暴保龄全屏全中!!' : '🎳 巨型等离子保龄三连!!', '#74c0fc', 1.45);
          break;
        }
        case 'magnifying_grass':
        case 'prism_sun_cannon': {
          const isSun = this.type === 'prism_sun_cannon';
          if (isSun) {
            for (let i = 0; i < 5; i++) g.spawnSun(this.x + (Math.random() - 0.5) * 90, this.y - 20, 50, true, false);
          }
          const cols = ['#ff6b6b', '#ffd43b', '#69db7c', '#38bdf8', '#da77f2'];
          const shots = isSun ? 6 : 4;
          for (let i = 0; i < shots; i++) {
            g.scheduleGameTask(i * 0.18, () => {
              const alive = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized);
              const t = alive.sort((a, b) => (b.hp + b.armorHp) - (a.hp + a.armorHp))[0];
              const tx = t ? t.x : (g.zomboss ? g.zomboss.x - 45 : 1240);
              const ty = t ? t.y - 16 : (g.zomboss ? g.zomboss.y : this.y - 16);
              g.particles.spawnBeam(this.x + 18, this.y - 22, tx, ty, cols[i % cols.length]);
              g.particles.spawnRing(tx, ty, 110, cols[i % cols.length], 7);
              if (t) t.takeDamage(isSun ? 900 : 750, { bypassShield: true });
              if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(isSun ? 850 : 620);
              window.PVZ.Audio.sfxShoot('ice');
            }, this);
          }
          g.particles.spawnPopup(this.x, this.y - 46, '🌈 七彩棱镜圣光审判!!', '#a5f3fc', 1.45);
          break;
        }
        case 'pokra':
        case 'crimson_pokra_king': {
          const isFire = this.type === 'crimson_pokra_king';
          if (isFire) {
            g.particles.spawnFireLane(this.y, this.x, 1260);
            for (const z of g.zombies) {
              if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 20) {
                z.takeDamage(1800, { bypassShield: true, unfreeze: true });
              }
            }
          }
          for (let i = 0; i < 5; i++) {
            g.scheduleGameTask(i * 0.12, () => {
              g.spawnProjectile(this.x + 26, this.y - 12, this.row, isFire ? 'crimson_spear' : 'pokra_spear', isFire ? 340 : 240, {
                speed: 640, radius: 13, piercing: true, chills: !isFire, startCol: this.col
              });
              window.PVZ.Audio.sfxShoot(isFire ? 'pea' : 'ice');
            }, this);
          }
          g.particles.spawnPopup(this.x, this.y - 46, isFire ? '🔥 红莲标枪五连穿刺!!' : '🥊 剧毒标枪五连穿刺!!', isFire ? '#ff922b' : '#69db7c', 1.45);
          break;
        }
        case 'headbutter_lettuce':
        case 'butter_titan_lettuce': {
          const isTitan = this.type === 'butter_titan_lettuce';
          if (isTitan) { this.maxHp = Math.max(this.maxHp, 15800); this.hp = this.maxHp; }
          window.PVZ.Audio.sfxExplosion(true);
          g.shake(0.45, 13);
          g.particles.spawnRing(this.x, this.y, isTitan ? 320 : 185, '#ffe066', 14);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && (isTitan || (Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 190))) {
              z.takeDamage(isTitan ? 1600 : 1200, { bypassShield: true });
              if (!z.def.isVehicle) z.butterTimer = Math.max(z.butterTimer || 0, 6.0);
            }
          }
          if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(900);
          g.particles.spawnPopup(this.x, this.y - 48, '🧈 黄金黄油大地震!!', '#ffe066', 1.5);
          break;
        }
        case 'turkey_pult':
        case 'phoenix_turkey_pult': {
          const isPhx = this.type === 'phoenix_turkey_pult';
          const cnt = isPhx ? 10 : 6;
          for (let i = 0; i < cnt; i++) {
            const tr = i % g.scene.rows;
            g.scheduleGameTask(i * 0.14, () => {
              g.spawnLobProjectile(this.x, this.y - 24, Math.min(this.x + 170, 620), tr, isPhx ? 'phoenix_turkey_lob' : 'turkey_lob', isPhx ? 260 : 160, 0, false, false);
              window.PVZ.Audio.sfxMelonLob();
            }, this);
          }
          g.particles.spawnPopup(this.x, this.y - 48, isPhx ? '🔥 不死鸟火鸡大军出击!!' : '🍗 霸王烤火鸡团冲锋!!', '#ff922b', 1.45);
          break;
        }
        case 'stickybomb_rice':
        case 'void_rice_bomber': {
          const isVoid = this.type === 'void_rice_bomber';
          const alive = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized).slice(0, isVoid ? 12 : 10);
          alive.forEach((z, idx) => {
            g.scheduleGameTask(idx * 0.08, () => {
              if (!z.dead) g.spawnLobProjectile(this.x, this.y - 24, z.x, z.row, isVoid ? 'void_rice' : 'sticky_rice', isVoid ? 320 : 220, isVoid ? 220 : 150, false, false);
            }, this);
          });
          if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(isVoid ? 1200 : 700);
          g.particles.spawnPopup(this.x, this.y - 48, isVoid ? '🌌 全场虚空引力黏弹!!' : '🍙 超级定时糯米炸弹雨!!', isVoid ? '#e599f7' : '#fff3bf', 1.45);
          break;
        }
        case 'solar_sage': {
          for (let i = 0; i < 6; i++) g.spawnSun(this.x + (Math.random() - 0.5) * 120, this.y - 16, 25, true, false);
          g.particles.spawnRing(this.x, this.y, 420, '#ffe066', 12);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized) {
              z.chillTimer = Math.max(z.chillTimer || 0, 8);
              z.takeDamage(420, { bypassShield: true });
            }
          }
          g.particles.spawnPopup(this.x, this.y - 48, '☀️ 圣贤普照 +150阳光!!', '#ffe066', 1.45);
          break;
        }
        case 'explode_o_vine':
        case 'heavenly_vine_armor': {
          const isHoly = this.type === 'heavenly_vine_armor';
          this.maxHp += isHoly ? 10000 : 3500;
          this.hp = this.maxHp;
          this.vineRevived = false;
          window.PVZ.Audio.sfxExplosion(true);
          g.shake(0.45, 13);
          g.particles.spawnRing(this.x, this.y, isHoly ? 280 : 185, isHoly ? '#ffe066' : '#ff4d2e', 14);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && (isHoly || (Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 195))) {
              z.takeDamage(isHoly ? 2200 : 1400, { bypassShield: true, unfreeze: true });
            }
          }
          g.particles.spawnPopup(this.x, this.y - 48, isHoly ? '✨ 圣光爆裂神盾再生!!' : '💥 爆裂藤蔓火盾爆发!!', '#ffe066', 1.45);
          break;
        }
        case 'caulipower':
        case 'archon_caulipower': {
          const isArchon = this.type === 'archon_caulipower';
          const cands = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized && !z.def.isVehicle)
            .sort((a, b) => (b.hp + b.armorHp) - (a.hp + a.armorHp)).slice(0, isArchon ? 6 : 4);
          cands.forEach((z) => {
            g.particles.spawnBeam(this.x, this.y - 24, z.x, z.y - 16, '#da77f2');
            z.hypnotize(true);
          });
          if (isArchon) {
            const ally = new Zombie('red_gargantuar', this.row, this.x + 28, g);
            ally.hypnotize(true);
            ally.hp = 6000; ally.maxHp = 6000; ally.dps = 580;
            g.zombies.push(ally);
          }
          if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(isArchon ? 1600 : 900);
          if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'mind_control');
          g.particles.spawnPopup(this.x, this.y - 48, isArchon ? '🔮 群星洗脑 + 红眼友军!!' : '🔮 群体念力催眠!!', '#da77f2', 1.5);
          break;
        }
        case 'imp_pear': {
          const cands = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized && !z.def.isVehicle && z.type !== 'imp')
            .sort((a, b) => (b.hp + b.armorHp) - (a.hp + a.armorHp)).slice(0, 5);
          cands.forEach((z) => {
            g.particles.spawnBeam(this.x, this.y - 16, z.x, z.y - 16, '#a8ff47');
            z.transformToImp();
          });
          if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(750);
          if (cands.length > 0 && window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'imp_alchemy');
          g.particles.spawnPopup(this.x, this.y - 48, `🍐 变形咒! ${cands.length} 只强敌变小鬼!!`, '#a8ff47', 1.5);
          break;
        }
        case 'plasma_laser_bean': {
          for (let i = 0; i < 3; i++) {
            g.scheduleGameTask(i * 0.22, () => {
              g.particles.spawnBeam(this.x + 20, this.y - 16, 1260, this.y - 16, '#38bdf8');
              for (const z of g.zombies) {
                if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x) {
                  z.takeDamage(480, { bypassShield: true });
                }
              }
              this.fireChainLightning(7, 150);
              if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(560);
            }, this);
          }
          g.particles.spawnPopup(this.x, this.y - 48, '⚡ 等离子轨道雷暴三连发!!', '#38bdf8', 1.5);
          break;
        }
        case 'omniverse_prism_god': {
          for (let i = 0; i < 7; i++) g.spawnSun(this.x + (Math.random() - 0.5) * 140, this.y - 20, 50, true, false);
          const beams = ['#38bdf8', '#ff4d2e', '#ffe066', '#da77f2', '#69db7c', '#74c0fc', '#ff922b', '#e599f7', '#ffffff'];
          for (let i = 0; i < 9; i++) {
            g.scheduleGameTask(i * 0.14, () => {
              const row = i % g.scene.rows;
              const ry = g.cellCenter(row, 0).y - 14;
              g.particles.spawnBeam(this.x + 20, this.y - 22, 1260, ry, beams[i]);
              for (const z of g.zombies) {
                if (!z.dead && !z.charred && !z.hypnotized && z.row === row) {
                  z.takeDamage(950, { bypassShield: true, chill: i % 3 === 0 });
                }
              }
              if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(420);
              if (window.PVZ.Audio.sfxPrismBeam) window.PVZ.Audio.sfxPrismBeam();
              else window.PVZ.Audio.sfxShoot('ice');
            }, this);
          }
          g.shake(0.55, 14);
          g.particles.spawnPopup(640, 220, '🌈 万象创世审判 · 九重神光!!', '#ffe066', 1.75);
          break;
        }
        default: {
          // 通用兜底能量豆爆发：连发 5 次强化攻势 + 回满血，彻底杜绝吞豆！
          this.hp = this.maxHp;
          for (let i = 0; i < 5; i++) {
            g.scheduleGameTask(i * 0.14, () => {
              if (!this.dead && this.fireShot) this.fireShot();
            }, this);
          }
          g.particles.spawnPopup(this.x, this.y - 44, `⚡ ${this.def.name} 超载爆发!!`, '#a8ff47', 1.3);
          break;
        }
      }
      return true;
    }

    stripMetalFrom(z) {
      const g = this.game;
      if (z.hasJackBox) {
        z.hasJackBox = false;
        z.jackWinding = false;
        g.particles.spawnBeam(this.x, this.y - 18, z.x, z.y - 12, '#74c0fc');
        g.particles.spawnBurst(z.x, z.y - 12, ['#74c0fc', '#ff6b6b', '#ffd43b'], 16);
        g.particles.spawnPopup(z.x, z.y - 54, '🧲 吸走八音盒! 解除自爆!', '#74c0fc', 1.12);
        return 'jackbox';
      }
      if (z.hasLadder && z.shieldHp > 0) {
        z.hasLadder = false;
        z.shieldHp = 0;
        g.particles.spawnBeam(this.x, this.y - 18, z.x, z.y - 12, '#74c0fc');
        g.particles.spawnBurst(z.x, z.y - 12, ['#74c0fc', '#e9ecef'], 16);
        g.particles.spawnPopup(z.x, z.y - 52, '🧲 吸走金属梯!', '#74c0fc', 1.08);
        return 'ladder';
      }
      if (z.hasPickaxe) {
        z.hasPickaxe = false;
        if (z.digState === 'tunnel') {
          z.digState = 'dizzy';
          z.dizzyTimer = 1.4;
          z.walkRight = false;
        }
        g.particles.spawnBeam(this.x, this.y - 18, z.x, z.y - 10, '#74c0fc');
        g.particles.spawnBurst(z.x, z.y - 10, ['#74c0fc', '#ced4da', '#8d5524'], 16);
        g.particles.spawnPopup(z.x, z.y - 52, '🧲 吸走铁镐! 逼出地面!', '#74c0fc', 1.1);
        return 'pickaxe';
      }
      if (z.shieldHp > 0 && z.def.shieldType === 'door') {
        z.shieldHp = 0;
        g.particles.spawnBeam(this.x, this.y - 18, z.x, z.y - 10, '#74c0fc');
        g.particles.spawnBurst(z.x, z.y - 10, ['#74c0fc', '#adb5bd'], 14);
        g.particles.spawnPopup(z.x, z.y - 50, '🧲 吸走铁门!', '#74c0fc', 1.0);
        return 'door';
      }
      if (z.armorHp > 0 && (z.def.armorType === 'bucket' || z.def.armorType === 'helmet')) {
        const kind = z.def.armorType;
        z.armorHp = 0;
        g.particles.spawnBeam(this.x, this.y - 18, z.x, z.y - 32, '#74c0fc');
        g.particles.spawnBurst(z.x, z.y - 32, ['#74c0fc', '#dee2e6'], 14);
        g.particles.spawnPopup(z.x, z.y - 54, kind === 'bucket' ? '🧲 吸走铁桶!' : '🧲 吸走头盔!', '#74c0fc', 1.0);
        return kind;
      }
      return null;
    }

    update(dt) {
      if (this.dead) return;
      this.scale = Math.min(1, this.scale + dt * 5.2);
      if (this.jumpHeight > 0 && this.squashState !== 'leap') {
        this.jumpHeight = Math.max(0, this.jumpHeight - dt * 95);
      }
      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 5.5);
      if (this.umbrellaBounce > 0) this.umbrellaBounce = Math.max(0, this.umbrellaBounce - dt * 2.6);
      if (this.pfTimer > 0) this.pfTimer -= dt;

      const g = this.game;

      // 能量豆高速连射
      if (this.pfBurstLeft > 0) {
        this.pfBurstInterval -= dt;
        if (this.pfBurstInterval <= 0) {
          this.pfBurstInterval = 0.048;
          this.pfBurstLeft--;
          this.recoil = 0.65;
          const isLastBig = this.pfBurstLeft === 0 && (this.type === 'repeater' || this.type === 'gatlingpea');
          if (this.type === 'splitpea') {
            g.spawnProjectile(this.x + 24, this.y - 16, this.row, 'pea', 28, { speed: 540, startCol: this.col });
            g.spawnProjectile(this.x - 24, this.y - 14, this.row, 'pea', 28, { speed: -540, startCol: this.col });
            g.spawnProjectile(this.x - 32, this.y - 18, this.row, 'pea', 28, { speed: -540, startCol: this.col });
          } else if (this.type === 'wildgatling') {
            const angs = [-0.42, -0.25, -0.1, 0, 0.1, 0.25, 0.42];
            const ang = angs[this.pfBurstLeft % angs.length];
            g.spawnProjectile(this.x + 24, this.y - 14, this.row, 'pea', 30, { speed: 520, vy: Math.sin(ang) * 340, startCol: this.col });
          } else if (this.type === 'cherrypea' || this.type === 'cherrygatling') {
            g.spawnProjectile(this.x + 24, this.y - 16, this.row, 'cherry_pea', 55, { speed: 520, radius: 11, startCol: this.col });
          } else if (this.type === 'plasma_gatling') {
            g.spawnProjectile(this.x + 26, this.y - 16, this.row, 'plasma_fire', 85, { speed: 560, radius: 13, startCol: this.col });
          } else if (this.type === 'hypno_peashooter') {
            g.spawnProjectile(this.x + 26, this.y - 16, this.row, 'hypno_pea', 28, { speed: 520, radius: 10, hypnoChance: 0.45, startCol: this.col });
          } else if (this.type === 'ultimate_rainbow_pea') {
            const rainbow = ['pea', 'ice', 'fire', 'bluefire', 'plasma_fire', 'cherry_pea', 'ice_homing'];
            const k = rainbow[this.pfBurstLeft % rainbow.length];
            g.spawnProjectile(this.x + 26, this.y - 16 + (Math.random() - 0.5) * 14, this.row, k, 46, {
              speed: 560, radius: 11, homing: k === 'ice_homing', antiAir: k === 'ice_homing', chills: k === 'ice' || k === 'ice_homing', startCol: this.col
            });
          } else if (this.type === 'sun_pumpkin') {
            g.spawnProjectile(this.x + 24, this.y - 14, this.row, 'spine', 32, { antiAir: true, speed: 540, startCol: this.col });
          } else if (this.type === 'burgerpea') {
            const kinds = ['fire', 'ice', 'cherry_pea', 'meatball'];
            const k = kinds[this.pfBurstLeft % kinds.length];
            g.spawnProjectile(this.x + 24, this.y - 16 + (Math.random() - 0.5) * 10, this.row, k, 42, { speed: 520, radius: 11, startCol: this.col });
          } else if (this.type === 'threepeater') {
            const angles = [-0.26, -0.12, 0, 0.12, 0.26];
            const ang = angles[this.pfBurstLeft % angles.length];
            g.spawnProjectile(this.x + 22, this.y - 12, this.row, 'pea', 28, { vy: Math.sin(ang) * 260, startCol: this.col });
          } else {
            const kind = (this.type === 'snowpea' || this.type === 'icepea_double') ? 'ice' : this.type === 'puffshroom' ? 'spore' : 'pea';
            g.spawnProjectile(
              this.x + 26,
              this.y - 16 + (Math.random() - 0.5) * 9,
              this.row,
              kind,
              isLastBig ? 260 : 28,
              { radius: isLastBig ? 18 : 9, speed: 540, startCol: this.col }
            );
          }
          if (this.pfBurstLeft % 3 === 0) window.PVZ.Audio.sfxShoot(this.type === 'snowpea' ? 'ice' : 'pea');
        }
        return;
      }

      if (this.asleep) return;

      // 爆裂藤蔓 / 圣光爆裂神藤：进场瞬间引爆一次 3×3 烈焰护场！
      if (this.def.isExplodeVine && !this.plantInitBurstDone) {
        this.plantInitBurstDone = true;
        const isHoly = !!this.def.isHeavenlyVine;
        window.PVZ.Audio.sfxExplosion(false);
        g.shake(0.28, 8);
        g.particles.spawnRing(this.x, this.y, isHoly ? 185 : 155, isHoly ? '#ffe066' : '#ff6b6b', 10);
        g.particles.spawnBurst(this.x, this.y, isHoly ? ['#ffe066', '#ff922b', '#ffffff'] : ['#ff4d2e', '#ff922b', '#ffd43b'], 28, { speedMax: 240 });
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 175) {
            z.takeDamage(isHoly ? 1600 : 1200, { bypassShield: true, unfreeze: true });
          }
        }
        if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(isHoly ? 650 : 350);
      }

      // 寒冰法师冰封效果处理（附近有烈焰植物自动 3 倍速解冻！）
      if (this.frozenTimer > 0) {
        const nearFire = g.plants.some((pl) => !pl.dead && Math.abs(pl.row - this.row) <= 1 && Math.abs(pl.col - this.col) <= 1 &&
          (pl.type === 'torchwood' || pl.type === 'plasma_torch' || pl.type === 'snapdragon' || pl.type === 'flame_pumpkin' || pl.type === 'dragon_fire_king' || pl.type === 'twin_dragon_breath'));
        this.frozenTimer -= dt * (nearFire ? 3.2 : 1.0);
        if (this.frozenTimer > 0) return;
      }

      // 万象创世光棱神：全图光能祝福标记（+30% 暴击伤害增益）
      if (this.def.isOmniverseGod) {
        g._omniverseAuraFrame = true;
      }

      // 向日圣贤：周期圣光感化前方僵尸（减速+伤害+掉落25阳光！）
      if (this.def.isSolarSage) {
        this.sageAuraTimer -= dt;
        if (this.sageAuraTimer <= 0) {
          this.sageAuraTimer = 5.0;
          const victim = g.zombies.find((z) => !z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && z.x >= this.x - 20 && z.x <= this.x + 280);
          if (victim) {
            g.particles.spawnRing(victim.x, victim.y, 78, '#ffe066', 5);
            g.particles.spawnBeam(this.x, this.y - 20, victim.x, victim.y - 16, '#ffe066');
            victim.chillTimer = Math.max(victim.chillTimer || 0, 5.5);
            victim.takeDamage(140, { bypassShield: true });
            g.spawnSun(victim.x, victim.y - 18, 15, true, true);
            g.particles.spawnPopup(victim.x, victim.y - 46, '✨ 圣光感化 +15☀️', '#ffe066', 1.0);
          }
        }
      }

      // 火炬树桩持续升腾火星粒子
      if (this.type === 'torchwood' && Math.random() < dt * 8) {
        g.particles.spawnBurst(
          this.x + (Math.random() - 0.5) * 26,
          this.y - 26,
          this.blueFire ? ['#a5f3fc', '#38bdf8'] : ['#ffe066', '#ff922b', '#ff4d2e'],
          1,
          { speedMin: 15, speedMax: 55, lift: 105, gravity: -40, sizeMin: 2.5, sizeMax: 5, lifeMax: 0.55 }
        );
      }

      // 1. 墓碑吞噬者
      if (this.type === 'gravebuster') {
        this.graveTimer -= dt;
        const gr = g.graves.find((item) => item.row === this.row && item.col === this.col);
        if (gr) gr.shakeTimer = 0.22;
        if (Math.random() < dt * 8) {
          g.particles.spawnBurst(this.x + (Math.random() - 0.5) * 18, this.y + 10, ['#868e96', '#495057', '#5c3c22'], 2, { speedMax: 85, lift: 55 });
        }
        if (this.graveTimer <= 0) {
          this.dead = true;
          g.destroyGravesInRange(this.row, this.col, 0);
          g.spawnSun(this.x, this.y - 10, 25, true, false);
          g.spawnCoin(this.x + 14, this.y, 'gold');
          g.particles.spawnPopup(this.x, this.y - 30, '墓碑清除! +金币', '#ffd43b', 1.05);
          window.PVZ.Audio.sfxCoin(false);
        }
        return;
      }

      // 2. 产阳光类（我是僵尸模式下敌方向日葵不主动产光，必须啃食爆光！）
      if (this.def.sunInterval && g.mode !== 'izombie') {
        if (this.type === 'sunshroom' && !this.grown) {
          this.growTimer -= dt;
          if (this.growTimer <= 0) {
            this.grown = true;
            g.particles.spawnBurst(this.x, this.y, ['#ffe066', '#fab005'], 12);
            g.particles.spawnPopup(this.x, this.y - 28, '长大啦!', '#ffe066', 0.9);
          }
        }
        this.sunTimer += dt;
        this.sunCharge = this.sunTimer / this.def.sunInterval;
        if (this.sunTimer >= this.def.sunInterval) {
          this.sunTimer = 0;
          const count = this.def.sunCount || 1;
          let amt = this.type === 'sunshroom' ? (this.grown ? 25 : 15) : this.def.sunAmount;
          // 月光花暗影联动：周围 3×3 每多 1 株暗影家族植物，产光 +10☀️（最高 55☀️，还原 PvZ2 月光花联动！）
          if (this.type === 'moonflower') {
            const adjShadow = Math.min(3, this.getAdjacentShadowCount());
            amt = this.def.sunAmount + adjShadow * 10;
            if (adjShadow > 0) {
              g.particles.spawnPopup(this.x, this.y - 34, `🌙 暗影共鸣 +${amt}☀️`, '#da77f2', 0.95);
            }
          }
          for (let i = 0; i < count; i++) {
            g.spawnSun(this.x + (i - (count - 1) * 0.5) * 20, this.y - 14, amt, true, amt < 25);
          }
          if (this.def.dropsCoins || this.type === 'genesis_god_flower') {
            g.spawnCoin(this.x, this.y - 10, Math.random() < 0.32 ? 'diamond' : 'gold');
          }
        }
        if (this.type === 'sunflower' || this.type === 'twinsunflower' || this.type === 'sunshroom' || this.type === 'diamond_sunflower' || this.type === 'sun_pot' || this.type === 'primal_sunflower' || this.type === 'gold_primal_sun' || this.type === 'moonflower' || this.type === 'astral_world_tree') return;
      }

      // 玄钢高坚果 / 帝王南瓜 / 创世之神 / 圣光神藤 / 黄油泰坦 / 万象光棱神自动回血
      if ((this.type === 'obsidian_tallnut' || this.type === 'emperor_pumpkin' || this.type === 'genesis_god_flower' || this.type === 'heavenly_vine_armor' || this.type === 'butter_titan_lettuce' || this.type === 'omniverse_prism_god') && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + 70 * dt);
      }

      // 黑洞毁灭菇：引力坍缩蓄力牵引 + 把 3 路海量僵尸拉至奇点并 2200 伤害粉碎！
      if (this.type === 'blackhole_shroom') {
        this.fuseTimer -= dt;
        this.swell = 1 - Math.max(0, this.fuseTimer / 0.56);
        // 蓄力期实时引力牵引周围僵尸向奇点汇聚（Boss 拥有重甲抗性仅受 25% 牵引）！
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 2 && Math.abs(z.x - this.x) < 340) {
            const pull = z.isBoss ? 0.25 : 1.0;
            z.x += (this.x - z.x) * Math.min(1, dt * 4.2 * pull);
            z.y += (this.y - z.y) * Math.min(1, dt * 3.8 * pull);
          }
        }
        if (this.fuseTimer <= 0) {
          this.dead = true;
          window.PVZ.Audio.sfxDoomNuke();
          g.shake(0.6, 17);
          g.particles.spawnVortex(this.x, this.y, 235, 1.05);
          g.particles.spawnRing(this.x, this.y, 290, '#6741d9', 18);
          g.particles.spawnRing(this.x, this.y, 170, '#38bdf8', 10);
          g.particles.spawnBurst(this.x, this.y, ['#5f3dc4', '#ae3ec9', '#74c0fc', '#1a0b2e'], 65, { speedMin: 70, speedMax: 380, sizeMax: 18 });
          g.particles.spawnPopup(this.x, this.y - 46, '🕳️ 黑洞引力坍缩 2200!!', '#e599f7', 1.7);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 2 && Math.abs(z.x - this.x) < 340) {
              z.x = this.x + (Math.random() - 0.5) * 30;
              z.y = this.y + (Math.random() - 0.5) * 20;
              z.row = this.row;
              z.takeDamage(this.def.damage, { bypassShield: true, char: true });
            }
          }
          if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(1400);
          if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'blackhole_void');
        }
        return;
      }

      // 寒冰辣椒：整行 1600 冰焰波 + 冻僵 6 秒！
      if (this.type === 'frost_jalapeno') {
        this.fuseTimer -= dt;
        this.swell = 1 - Math.max(0, this.fuseTimer / 0.56);
        if (this.fuseTimer <= 0) {
          this.dead = true;
          window.PVZ.Audio.sfxJalapeno();
          window.PVZ.Audio.sfxFreeze();
          g.shake(0.42, 12);
          g.particles.spawnRing(this.x, this.y, 420, '#74c0fc', 12);
          for (let fx = 240; fx < 1200; fx += 70) g.particles.spawnBurst(fx, this.y, ['#a5f3fc', '#38bdf8', '#ffffff'], 6);
          g.particles.spawnPopup(640, this.y - 36, '❄️🌶️ 整行寒冰烈焰 + 冰封 6 秒!!', '#a5f3fc', 1.5);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row) {
              z.freezeTimer = Math.max(z.freezeTimer || 0, 6.0);
              z.chillTimer = 14;
              z.takeDamage(this.def.damage, { bypassShield: true });
            }
          }
          if (g.zomboss && !g.zomboss.dead) g.zomboss.counterWithIceShroom();
        }
        return;
      }

      // 时光寒冰沙漏：每 3.2 秒释放全屏时间缓速波！
      if (this.type === 'time_clock_nut') {
        this.timer += dt;
        if (this.timer >= 3.2) {
          this.timer = 0;
          g.particles.spawnRing(this.x, this.y, 380, '#a5f3fc', 5);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized) z.chillTimer = Math.max(z.chillTimer || 0, 5.5);
          }
        }
        return;
      }

      // 创世盲盒神树：每 8 秒抽一次创世神迹！
      if (this.type === 'chaos_blindbox_plant') {
        this.timer += dt;
        if (this.timer >= 8.0) {
          this.timer = 0;
          this.triggerChaosGift();
        }
        return;
      }

      // 创世巨人召唤莲：每 12 秒召唤友军铁桶/巨人反推！
      if (this.type === 'titan_garg_summoner') {
        this.timer += dt;
        if (this.timer >= 12.0) {
          this.timer = 0;
          const isGarg = Math.random() < 0.4;
          const ally = new Zombie(isGarg ? 'gargantuar' : 'buckethead', this.row, this.x + 22, g);
          ally.hypnotize(true);
          if (isGarg) { ally.hp = 3600; ally.maxHp = 3600; ally.dps = 420; }
          g.zombies.push(ally);
          g.particles.spawnRing(this.x + 20, this.y, 76, '#f783ac', 6);
          g.particles.spawnPopup(this.x, this.y - 44, isGarg ? '👑 召唤友军巨人!!' : '🛡️ 召唤友军铁桶!', '#f783ac', 1.2);
        }
        return;
      }

      // 3. 窝瓜 & 毁灭窝瓜
      if (this.type === 'squash' || this.type === 'doom_squash') {
        const isDoom = this.type === 'doom_squash';
        if (this.squashState === 'idle') {
          const target = g.findClosestZombieInRow(this.row, this.x - g.scene.cellW * 0.85, this.x + g.scene.cellW * 1.15);
          if (target) {
            this.squashState = 'windup';
            this.squashTimer = 0.34;
            this.squashStartX = this.x;
            this.squashTargetX = target.x;
            g.particles.spawnPopup(this.x, this.y - 40, isDoom ? '☢️ 毁灭锁定!' : '嗯?!', isDoom ? '#e599f7' : '#c0eb75', 1.05);
          }
        } else if (this.squashState === 'windup') {
          this.squashTimer -= dt;
          this.recoil = 0.5;
          if (this.squashTimer <= 0) {
            this.squashState = 'leap';
            this.squashTimer = 0;
          }
        } else if (this.squashState === 'leap') {
          this.squashTimer += dt * 2.5;
          const t = Math.min(1, this.squashTimer);
          this.x = this.squashStartX + (this.squashTargetX - this.squashStartX) * t;
          this.jumpHeight = Math.sin(t * Math.PI) * 116;
          if (t >= 1) {
            this.dead = true;
            this.jumpHeight = 0;
            if (isDoom) window.PVZ.Audio.sfxDoomNuke();
            else window.PVZ.Audio.sfxSquash();
            g.shake(isDoom ? 0.52 : 0.35, isDoom ? 15 : 11);
            g.particles.spawnRing(this.x, this.y + 10, isDoom ? 180 : 88, isDoom ? '#ae3ec9' : '#94d82d', isDoom ? 14 : 10);
            g.particles.spawnBurst(this.x, this.y + 10, isDoom ? ['#e599f7', '#ae3ec9', '#ffd43b', '#212529'] : ['#74b816', '#7a5230', '#ffd43b'], isDoom ? 45 : 26, { speedMax: isDoom ? 320 : 230 });
            g.particles.spawnPopup(this.x, this.y - 25, isDoom ? '☢️ 毁灭压顶 3×3!!' : '砸扁!!', isDoom ? '#e599f7' : '#c0eb75', 1.5);
            for (const z of g.zombies) {
              const rowOk = isDoom ? Math.abs(z.row - this.row) <= 1 : z.row === this.row;
              if (!z.dead && !z.charred && !z.hypnotized && rowOk && Math.abs(z.x - this.x) < (isDoom ? 175 : 76)) {
                z.takeDamage(this.def.damage, { bypassShield: true, char: isDoom });
              }
            }
          }
        }
        return;
      }

      // 樱桃辣椒：整行 + 整列 + 3×3 十字核爆！
      if (this.type === 'cherry_jalapeno') {
        this.fuseTimer -= dt;
        this.swell = 1 - Math.max(0, this.fuseTimer / 0.56);
        if (this.fuseTimer <= 0) {
          this.dead = true;
          window.PVZ.Audio.sfxExplosion(true);
          window.PVZ.Audio.sfxJalapeno();
          g.shake(0.55, 16);
          g.particles.spawnFireLane(this.y, g.scene.gridLeft, g.scene.gridLeft + g.scene.cols * g.scene.cellW);
          for (let ry = 140; ry < 660; ry += 40) {
            g.particles.spawnBurst(this.x, ry, ['#ff4d2e', '#ff922b', '#ffd43b'], 6, { speedMax: 160 });
          }
          g.particles.spawnRing(this.x, this.y, 200, '#ff4d2e', 14);
          g.particles.spawnPopup(this.x, this.y - 44, '🍒🌶️ 十字核爆!!', '#ffe066', 1.7);
          for (const z of g.zombies) {
            if (z.dead || z.charred || z.hypnotized) continue;
            const inRow = z.row === this.row;
            const inCol = Math.abs(z.x - this.x) < g.scene.cellW * 0.9;
            const inBox = Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 170;
            if (inRow || inCol || inBox) {
              z.takeDamage(this.def.damage, { bypassShield: true, char: true, unfreeze: true });
            }
          }
          g.destroyGravesInRow(this.row);
          if (g.iceTrails[this.row]) g.iceTrails[this.row].timer = 0;
          if (g.zomboss && !g.zomboss.dead) g.zomboss.counterWithJalapeno(this.row);
        }
        return;
      }

      // 究极樱桃战神：近战啃爆前方僵尸引发 3×3 樱桃爆炸并自回 +1500 HP！
      if (this.type === 'ultimate_cherry_nut') {
        this.warGodTimer += dt;
        if (this.warGodTimer >= 2.2) {
          const target = g.findClosestZombieInRow(this.row, this.x - 18, this.x + g.scene.cellW * 1.45);
          if (target) {
            this.warGodTimer = 0;
            this.recoil = 1.0;
            this.hp = Math.min(this.maxHp, this.hp + 1500);
            window.PVZ.Audio.sfxChomp();
            window.PVZ.Audio.sfxExplosion(false);
            g.shake(0.24, 7);
            g.particles.spawnRing(target.x, target.y, 130, '#ff4d2e', 9);
            g.particles.spawnBurst(target.x, target.y, ['#ff4d2e', '#ffd43b', '#ff8787'], 26, { speedMax: 240 });
            g.particles.spawnPopup(this.x, this.y - 46, '⚔️ 战神樱桃爆! +1500HP', '#ffe066', 1.25);
            for (const z of g.zombies) {
              if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - target.x) < 135) {
                z.takeDamage(560, { bypassShield: true, unfreeze: true });
              }
            }
          }
        }
        return;
      }

      // 紫火等离子树桩：持续升腾炫紫火星粒子
      if (this.type === 'plasma_torch') {
        if (Math.random() < dt * 10) {
          g.particles.spawnBurst(this.x + (Math.random() - 0.5) * 28, this.y - 28, ['#e599f7', '#ae3ec9', '#ffd43b'], 1, {
            speedMin: 20, speedMax: 65, lift: 115, gravity: -45, sizeMin: 3, sizeMax: 5.5, lifeMax: 0.55
          });
        }
        return;
      }

      // 4. 樱桃炸弹 & 火爆辣椒
      if (this.type === 'cherrybomb') {
        this.fuseTimer -= dt;
        this.swell = 1 - Math.max(0, this.fuseTimer / 0.6);
        if (this.fuseTimer <= 0) {
          this.dead = true;
          window.PVZ.Audio.sfxExplosion(true);
          g.shake(0.45, 13);
          if (g.triggerScreenFlash) g.triggerScreenFlash('#ffae42', 0.34, 0.34);
          g.particles.spawnRing(this.x, this.y, 175, '#ff5722', 14);
          g.particles.spawnBurst(this.x, this.y, ['#ff4d2e', '#ff922b', '#ffd43b', '#343a40'], 48, {
            speedMin: 60, speedMax: 340, sizeMin: 6, sizeMax: 16, lifeMax: 0.9
          });
          g.particles.spawnPopup(this.x, this.y - 22, 'BOOM!!', '#ff4d2e', 1.65);
          for (const z of g.zombies) {
            if (z.dead || z.charred) continue;
            if (Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) <= g.scene.cellW * 1.68) {
              z.takeDamage(this.def.damage, { bypassShield: true, char: true });
            }
          }
          g.destroyGravesInRange(this.row, this.col, 1);
        }
        return;
      }

      if (this.type === 'jalapeno') {
        this.fuseTimer -= dt;
        this.swell = 1 - Math.max(0, this.fuseTimer / 0.56);
        if (this.fuseTimer <= 0) {
          this.dead = true;
          window.PVZ.Audio.sfxJalapeno();
          g.shake(0.42, 11);
          if (g.triggerScreenFlash) g.triggerScreenFlash('#ff5722', 0.30, 0.38);
          const xStart = g.scene.gridLeft;
          const xEnd = g.scene.gridLeft + g.scene.cols * g.scene.cellW + 80;
          g.particles.spawnFireLane(this.y, xStart, xEnd);
          g.particles.spawnPopup(this.x, this.y - 25, '烈焰清场!!', '#ff922b', 1.45);
          for (const z of g.zombies) {
            if (z.dead || z.charred || z.hypnotized || !g.isZombieOnLawn(z)) continue;
            if (z.row === this.row) {
              z.takeDamage(this.def.damage, { bypassShield: true, char: true, unfreeze: true });
            }
          }
          g.destroyGravesInRow(this.row);
          if (g.iceTrails[this.row]) {
            g.iceTrails[this.row].timer = 0;
          }
          // 克制僵王博士冰球并重创低头的僵王！
          if (g.zomboss && !g.zomboss.dead) {
            g.zomboss.counterWithJalapeno(this.row);
          }
        }
        return;
      }

      if (this.type === 'blover') {
        this.fuseTimer -= dt;
        this.bloverSpin += dt * 28;
        if (this.fuseTimer <= 0) {
          this.dead = true;
          window.PVZ.Audio.sfxBloverWind();
          g.fogClearTimer = Math.max(g.fogClearTimer || 0, 22);
          g.particles.spawnRing(this.x, this.y, 480, '#a8ff47', 8);
          let blown = 0;
          for (let wx = 240; wx < 1200; wx += 95) {
            g.particles.spawnBurst(wx, 200 + Math.random() * 380, ['#e7f5ff', '#b2f2bb', '#ffffff'], 4, {
              angleMin: -0.25, angleMax: 0.25, speedMin: 260, speedMax: 420, gravity: 0
            });
          }
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && z.hasBalloon) {
              z.blownAway = true;
              z.onDeathDrop();
              z.dead = true;
              blown++;
              g.particles.spawnPopup(z.x, z.y - 50, '🌪️ 吹飞!!', '#a5f3fc', 1.2);
            }
          }
          g.particles.spawnPopup(640, 270, blown > 0 ? `🍀 飓风驱雾 + 吹飞 ${blown} 只气球僵尸!!` : '🍀 飓风驱散浓雾 22 秒!!', '#b2f2bb', 1.45);
          if (blown > 0 && window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'anti_air');
        }
        return;
      }

      // 寒冰菇：全屏冰封 4.5 秒 + 持续减速 + 熄灭僵王火球！
      if (this.type === 'iceshroom') {
        this.fuseTimer -= dt;
        this.swell = 1 - Math.max(0, this.fuseTimer / 0.56);
        if (this.fuseTimer <= 0) {
          this.dead = true;
          window.PVZ.Audio.sfxFreeze();
          g.shake(0.28, 7);
          if (g.triggerScreenFlash) g.triggerScreenFlash('#c5f1ff', 0.52, 0.56);
          for (let sx = 220; sx < 1180; sx += 120) {
            g.particles.spawnBurst(sx, 140 + Math.random() * 440, ['#ffffff', '#c5f1ff', '#74c0fc'], 3, { speedMax: 75, gravity: 45, lifeMax: 0.9 });
          }
          g.particles.spawnRing(this.x, this.y, 680, '#74c0fc', 14);
          g.particles.spawnPopup(640, 290, '❄️ 全屏冰封!!', '#a5f3fc', 1.6);
          for (const z of g.zombies) {
            if (z.dead || z.charred || z.hypnotized || !g.isZombieOnLawn(z)) continue;
            z.freezeTimer = z.def.isVehicle ? 1.5 : 4.5;
            z.chillTimer = Math.max(z.chillTimer || 0, 16.0);
            z.takeDamage(this.def.damage, { bypassShield: true, silent: true });
            g.particles.spawnBurst(z.x, z.y - 12, ['#e7f5ff', '#74c0fc', '#339af0'], 8, { speedMax: 120 });
          }
          if (g.zomboss && !g.zomboss.dead) {
            g.zomboss.counterWithIceShroom();
          }
        }
        return;
      }

      // 磁力菇 & 吸金磁：强磁缴械 + 吸金磁自动收光全屏阳光与金币！
      if (this.type === 'magnetshroom' || this.type === 'gold_magnet') {
        const isGold = this.type === 'gold_magnet';
        if (isGold) {
          for (const s of g.suns) { if (!s.collecting && s.landed) { s.collecting = true; window.PVZ.Audio.sfxSun(); } }
          for (const c of g.coins) { if (!c.collecting && c.landed) { c.collecting = true; window.PVZ.Audio.sfxCoin(c.kind === 'diamond'); } }
        }
        if (this.stolenItem) {
          this.digestTimer -= dt;
          if (this.digestTimer <= 0) {
            this.stolenItem = null;
          }
        } else {
          this.timer += dt;
          if (this.timer >= 0.45) {
            this.timer = 0;
            for (const z of g.zombies) {
              if (z.dead || z.charred || z.hypnotized) continue;
              if (Math.hypot(z.x - this.x, z.y - this.y) <= this.def.magnetRange) {
                const item = this.stripMetalFrom(z);
                if (item) {
                  this.stolenItem = item;
                  this.digestTimer = this.def.digestTime;
                  this.recoil = 0.8;
                  window.PVZ.Audio.sfxMagnet();
                  if (isGold) g.spawnCoin(this.x, this.y - 16, 'gold');
                  break;
                }
              }
            }
            if (!this.stolenItem) {
              // 也能把架在坚果/南瓜上的金属梯强行吸走！
              for (const pl of g.plants) {
                if (!pl.dead && pl.hasLadder && Math.hypot(pl.x - this.x, pl.y - this.y) <= this.def.magnetRange) {
                  pl.hasLadder = false;
                  this.stolenItem = 'ladder';
                  this.digestTimer = this.def.digestTime;
                  this.recoil = 0.8;
                  window.PVZ.Audio.sfxMagnet();
                  g.particles.spawnBeam(this.x, this.y - 18, pl.x, pl.y - 10, '#74c0fc');
                  g.particles.spawnPopup(pl.x, pl.y - 44, '🧲 拆掉铁梯!', '#74c0fc', 1.05);
                  if (isGold) g.spawnCoin(this.x, this.y - 16, 'gold');
                  break;
                }
              }
            }
          }
        }
        return;
      }

      // 玉米加农炮 / 毁灭加农炮 / 究极极寒冰核炮 / 究极太阳神核炮：装填计时
      if (this.type === 'cobcannon' || this.type === 'doomcannon' || this.type === 'ultimate_winter_cob' || this.type === 'solar_cannon') {
        const isDoom = this.type === 'doomcannon';
        const isCryo = this.type === 'ultimate_winter_cob';
        const isSolar = this.type === 'solar_cannon';
        if (!this.cobReady) {
          this.cobReloadTimer -= dt;
          if (this.cobReloadTimer <= 0) {
            this.cobReady = true;
            this.autoFireDelay = 4.0;
            g.particles.spawnBurst(this.x, this.y - 14, isSolar ? ['#ffe066', '#ff922b'] : isCryo ? ['#a5f3fc', '#38bdf8'] : isDoom ? ['#da77f2', '#ae3ec9'] : ['#ffe066', '#ff922b'], 14);
            g.particles.spawnPopup(this.x, this.y - 38, isSolar ? '☀️ 太阳超新星就绪!' : isCryo ? '❄️ 极寒冰核就绪!' : isDoom ? '☢️ 毁灭紫核就绪!' : '🌽 装填完毕!', isSolar ? '#ffe066' : isCryo ? '#74c0fc' : isDoom ? '#e599f7' : '#ffe066', 0.95);
          }
        } else if (isDoom || isCryo || isSolar) {
          this.autoFireDelay = (this.autoFireDelay || 4.0) - dt;
          if (this.autoFireDelay <= 0) {
            const target = g.zombies.find((z) => !z.dead && !z.charred && !z.hypnotized && z.x < 1120);
            if (target) {
              g.launchCobMissile(this, target.x, target.row, isDoom, isCryo, isSolar);
            } else {
              this.autoFireDelay = 1.2;
            }
          }
        }
        return;
      }

      // 忧郁菇 / 阳光忧郁菇 / 究极毁灭忧郁菇：3x3 四连穿透毒雾
      if (this.type === 'gloomshroom' || this.type === 'sun_gloom' || this.type === 'ultimate_gloom') {
        const isSun = this.type === 'sun_gloom';
        const isUlt = this.type === 'ultimate_gloom';
        if (isUlt && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 20 * dt);
        if (this.gloomPulsesLeft > 0) {
          this.gloomPulseDelay -= dt;
          if (this.gloomPulseDelay <= 0) {
            this.gloomPulsesLeft--;
            this.gloomPulseDelay = 0.14;
            this.recoil = 0.55;
            g.particles.spawnRing(this.x, this.y, isUlt ? 168 : 144, isUlt ? '#f03e3e' : isSun ? '#ffd43b' : '#ae3ec9', isUlt ? 8 : 6);
            g.particles.spawnBurst(this.x, this.y, isUlt ? ['#ff6b6b', '#ae3ec9', '#212529'] : isSun ? ['#ffe066', '#da77f2', '#fff3bf'] : ['#d0bfff', '#9c36b5', '#e599f7'], 10, { speedMax: 165, gravity: 20 });
            for (const z of g.zombies) {
              if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < (isUlt ? 195 : 175)) {
                z.takeDamage(this.def.damage, { bypassShield: true, chill: isUlt, silent: this.gloomPulsesLeft < 3 });
              }
            }
          }
        }
        this.fireTimer += dt;
        if (this.fireTimer >= this.def.fireRate) {
          const hasNear = g.zombies.some(
            (z) => !z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < (isUlt ? 195 : 175)
          );
          if (hasNear) {
            this.fireTimer = 0;
            this.gloomPulsesLeft = 4;
            this.gloomPulseDelay = 0;
            window.PVZ.Audio.sfxFume();
          }
        }
        return;
      }

      // 冰瓜大喷菇：5 格穿透极寒冰雾 + 每 2 次喷射附赠一颗大冰瓜！
      if (this.type === 'ice_melon_fume') {
        this.fireTimer += dt;
        if (this.fireTimer >= this.def.fireRate) {
          const maxX = this.x + this.def.rangeCols * g.scene.cellW;
          const hasTarget = g.zombies.some((z) => !z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 10 && z.x <= maxX);
          if (hasTarget) {
            this.fireTimer = 0;
            this.recoil = 0.7;
            this.fumeShotCount++;
            window.PVZ.Audio.sfxFume();
            for (let fx = this.x + 28; fx < maxX; fx += 34) {
              g.particles.spawnBurst(fx, this.y - 6, ['#e7f5ff', '#74c0fc', '#38bdf8'], 2, { speedMax: 85, gravity: 15 });
            }
            for (const z of g.zombies) {
              if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 10 && z.x <= maxX) {
                z.takeDamage(this.def.damage, { bypassShield: true, chill: true });
              }
            }
            if (this.fumeShotCount % 2 === 0) {
              const t = g.findClosestZombieInRow(this.row, this.x - 10, 1280);
              if (t) {
                g.spawnLobProjectile(this.x - 4, this.y - 24, Math.max(this.x + 40, t.x - t.speed * 0.4), this.row, 'wintermelon', 80, 35, true);
                window.PVZ.Audio.sfxMelonLob();
              }
            }
          }
        }
        return;
      }

      // 大喷菇：4.5格穿透紫色烟雾（无视铁栅门）
      if (this.type === 'fumeshroom') {
        this.fireTimer += dt;
        if (this.fireTimer >= this.def.fireRate) {
          const maxX = this.x + this.def.rangeCols * g.scene.cellW;
          const targets = g.zombies.filter(
            (z) => !z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 10 && z.x <= maxX
          );
          if (targets.length > 0) {
            this.fireTimer = 0;
            this.recoil = 0.72;
            window.PVZ.Audio.sfxFume();
            for (let fx = this.x + 28; fx < maxX; fx += 30) {
              const spread = 6 + ((fx - this.x) / Math.max(1, maxX - this.x)) * 18;
              g.particles.spawnBurst(fx, this.y - 6 + (Math.random() - 0.5) * spread, ['#e599f7', '#cc5de8', '#ae3ec9', '#f3d9fa'], 4, {
                angleMin: -0.35, angleMax: 0.35, speedMin: 55, speedMax: 145, gravity: -18, sizeMin: 4, sizeMax: 10, lifeMax: 0.42
              });
            }
            targets.forEach((z, idx) => z.takeDamage(this.def.damage, { bypassShield: true, silent: idx > 0 }));
          }
        }
        return;
      }

      // 杨桃 / 寒冰杨桃 / 火焰陨石杨桃 / 究极银河星神：五向/八向散射星镖
      if (this.type === 'starfruit' || this.type === 'ice_starfruit' || this.type === 'fire_starfruit' || this.type === 'galaxy_starfruit') {
        const isIce = this.type === 'ice_starfruit';
        const isFire = this.type === 'fire_starfruit';
        const isGalaxy = this.type === 'galaxy_starfruit';
        this.fireTimer += dt;
        if (this.fireTimer >= this.def.fireRate) {
          const canHitAir = isIce || isFire || isGalaxy;
          const hasAny = g.zombies.some((z) => !z.dead && !z.charred && !z.hypnotized && z.x < 1240 && (canHitAir || !z.hasBalloon));
          if (hasAny) {
            this.fireTimer = 0;
            this.recoil = 0.65;
            if (isGalaxy) {
              for (let i = 0; i < 8; i++) {
                const ang = (i * Math.PI * 2) / 8;
                g.spawnProjectile(this.x, this.y, this.row, i % 2 === 0 ? 'ice_star' : 'fire_star', this.def.damage, {
                  vx: Math.cos(ang) * 410, vy: Math.sin(ang) * 410, radius: 11, chills: i % 2 === 0, antiAir: true
                });
              }
            } else {
              const dirs = [
                { vx: 0, vy: -390 },
                { vx: 0, vy: 390 },
                { vx: -390, vy: 0 },
                { vx: 340, vy: -195 },
                { vx: 340, vy: 195 }
              ];
              dirs.forEach((d) => {
                g.spawnProjectile(this.x, this.y, this.row, isIce ? 'ice_star' : isFire ? 'fire_star' : 'star', this.def.damage, {
                  vx: d.vx, vy: d.vy, radius: isFire ? 11 : 9, chills: isIce, antiAir: isIce || isFire
                });
              });
            }
            window.PVZ.Audio.sfxStar();
          }
        }
        return;
      }

      // 5. 土豆雷 / 阳光土豆雷 / 原始土豆雷 / 核能土豆雷
      if (this.type === 'potatomine' || this.type === 'sunpotatomine' || this.type === 'primal_potatomine' || this.type === 'nuke_potatomine') {
        const isSunMine = this.type === 'sunpotatomine';
        const isPrimal = this.type === 'primal_potatomine';
        const isNuke = this.type === 'nuke_potatomine';
        if (!this.armed) {
          this.armTimer -= dt;
          if (this.armTimer <= 0) {
            this.armed = true;
            // 原版 PvZ1 土豆雷破土弹起动画 + 泥土喷泉
            this.scale = 0.48;
            this.jumpHeight = 16;
            window.PVZ.Audio.sfxPlant(false);
            g.particles.spawnBurst(this.x, this.y + 12, isNuke ? ['#ff4d2e', '#ffe066'] : isSunMine ? ['#ffe066', '#fab005'] : ['#7a5230', '#b5895a', '#e3b886'], 16, { speedMax: 130, lift: 90 });
            g.particles.spawnPopup(this.x, this.y - 28, isNuke ? '☢️ 热核雷就绪!' : isPrimal ? '🪨 原始雷就绪!' : isSunMine ? '☀️ 阳光雷就绪!' : '就绪!', isNuke ? '#ff6b6b' : '#ffe066', 0.9);
          }
        } else {
          const trigger = g.zombies.some(
            (z) => !z.dead && !z.charred && !z.hypnotized && !z.isBungee && z.row === this.row && z.jumpHeight < 12 && Math.abs(z.x - this.x) < 48
          );
          if (trigger) {
            this.dead = true;
            if (isNuke) window.PVZ.Audio.sfxDoomNuke();
            else window.PVZ.Audio.sfxExplosion(isSunMine || isPrimal);
            g.shake(isNuke ? 0.55 : 0.34, isNuke ? 16 : 10);
            if (g.triggerScreenFlash) g.triggerScreenFlash(isNuke ? '#ff4d2e' : '#ffd43b', isNuke ? 0.42 : 0.26, 0.30);
            g.particles.spawnCrater(this.x, this.y + 20, isNuke ? 54 : 38);
            g.particles.spawnRing(this.x, this.y, isNuke ? 245 : (isPrimal || isSunMine) ? 155 : 98, isNuke ? '#ff4d2e' : isSunMine ? '#ffe066' : '#ff922b', isNuke ? 16 : 10);
            g.particles.spawnBurst(this.x, this.y, ['#7a5230', '#ff6b6b', '#ffd43b', '#e3b886'], isNuke ? 64 : 32, {
              speedMin: 50, speedMax: isNuke ? 380 : 270, sizeMin: 5, sizeMax: isNuke ? 16 : 12
            });
            g.particles.spawnPopup(this.x, this.y - 24, isNuke ? '☢️ 5×5 热核雷 +150☀️!!' : isPrimal ? '🪨 原始3×3大核爆!!' : isSunMine ? '☀️ 阳光核爆 +100☀️!!' : 'SPUDOW!', '#ffd43b', isNuke ? 1.65 : 1.45);
            if (isSunMine || isNuke) {
              const cnt = isNuke ? 6 : 4;
              for (let k = 0; k < cnt; k++) g.spawnSun(this.x + (Math.random() - 0.5) * 80, this.y - 16, 25, true, false);
            }
            const rowSpan = isNuke ? 2 : (isSunMine || isPrimal) ? 1 : 0;
            const xSpan = isNuke ? 245 : (isSunMine || isPrimal) ? 145 : 80;
            for (const z of g.zombies) {
              if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= rowSpan && Math.abs(z.x - this.x) < xSpan) {
                z.takeDamage(this.def.damage, { bypassShield: true, char: true });
              }
            }
            if (g.zomboss && !g.zomboss.dead && Math.abs(g.zomboss.x - this.x) < xSpan + 120) {
              g.zomboss.takeDamage(isNuke ? 1800 : 800);
            }
          }
        }
        return;
      }

      // 6. 大嘴花 / 坚果大嘴花 / 樱桃大嘴花 / 寒冰大嘴花
      if (this.type === 'chomper' || this.type === 'chompernut' || this.type === 'cherry_chomper' || this.type === 'ice_chomper') {
        if (this.chewing) {
          this.chewTimer -= dt;
          if (this.chewTimer <= 0) {
            this.chewing = false;
            this.recoil = 0.65;
            g.particles.spawnBurst(this.x + 12, this.y - 16, ['#da77f2', '#e599f7', '#ffffff'], 8, { speedMax: 95, lift: 65 });
            g.particles.spawnPopup(this.x, this.y - 28, '消化完毕', '#da77f2', 0.85);
          }
        } else {
          const target = g.findClosestZombieInRow(this.row, this.x - 12, this.x + g.scene.cellW * 1.18);
          if (target) {
            this.recoil = 1.0;
            window.PVZ.Audio.sfxChomp();
            if (target.isBoss || target.def.isVehicle) {
              target.takeDamage(this.type === 'chompernut' ? 280 : 180, { bypassShield: true });
              this.chewing = true;
              this.chewTimer = 3.4;
              g.particles.spawnPopup(target.x, target.y - 45, '重咬!', '#da77f2', 1.0);
            } else {
              target.instantKill('eaten');
              this.chewing = true;
              this.chewTimer = this.def.chewTime;
              if (this.type === 'chompernut') {
                this.hp = Math.min(this.maxHp, this.hp + 600);
                g.particles.spawnPopup(this.x + 25, this.y - 34, '🛡️ 啊呜 +600HP!', '#ffe066', 1.18);
              } else if (this.type === 'cherry_chomper') {
                window.PVZ.Audio.sfxExplosion(false);
                g.particles.spawnRing(target.x, target.y, 130, '#ff4d2e', 8);
                for (const o of g.zombies) {
                  if (!o.dead && !o.charred && !o.hypnotized && Math.abs(o.row - this.row) <= 1 && Math.abs(o.x - target.x) < 130) o.takeDamage(420, { bypassShield: true });
                }
                g.particles.spawnPopup(this.x + 25, this.y - 34, '🍒 吞噬樱桃爆!', '#ff6b6b', 1.2);
              } else if (this.type === 'ice_chomper') {
                window.PVZ.Audio.sfxFreeze();
                for (const o of g.zombies) {
                  if (!o.dead && !o.charred && !o.hypnotized && o.row === this.row && o.x >= this.x) { o.chillTimer = 9; o.takeDamage(140, { bypassShield: true }); }
                }
                g.particles.spawnPopup(this.x + 25, this.y - 34, '❄️ 极寒冰息!', '#a5f3fc', 1.2);
              } else {
                g.particles.spawnPopup(this.x + 25, this.y - 32, '啊呜!', '#e599f7', 1.2);
              }
              g.particles.spawnBurst(target.x, target.y, ['#c77dff', '#8fa876'], 16);
            }
          }
        }
        return;
      }

      // 7. 地刺 / 寒冰玄钢地刺王 / 究极深渊玄钢刺
      if (this.type === 'spikeweed' || this.type === 'ice_spikeweed' || this.type === 'abyss_spikerock') {
        const isIceRock = this.type === 'ice_spikeweed' || this.type === 'abyss_spikerock';
        this.timer += dt;
        if (this.timer >= this.def.tickRate) {
          let hitAny = false;
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.jumpHeight < 10 && Math.abs(z.x - this.x) < 52) {
              if (z.def.isVehicle) {
                z.takeDamage(9999, { bypassShield: true, char: true });
                this.vehicleCharges--;
                if (this.vehicleCharges <= 0) this.dead = true;
                g.shake(0.35, 10);
                window.PVZ.Audio.sfxExplosion(false);
                g.particles.spawnRing(z.x, z.y, 85, '#74c0fc', 9);
                g.particles.spawnPopup(z.x, z.y - 45, isIceRock ? `❄️ 冰钢爆胎 (剩${this.vehicleCharges}次)!` : '爆胎秒杀!!', '#ffd43b', 1.35);
                return;
              }
              z.takeDamage(this.def.damage, { bypassShield: true, chill: isIceRock });
              hitAny = true;
            }
          }
          if (hitAny) {
            this.timer = 0;
            this.recoil = 0.4;
            window.PVZ.Audio.sfxHit();
          }
        }
        return;
      }

      // 8. 射手与抛物线投手类
      if (this.type === 'cactus') {
        const hasBalloon = g.zombies.some((z) => !z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.hasBalloon && z.x >= this.x - 10);
        const wantTall = hasBalloon ? 1 : 0;
        this.cactusTall += (wantTall - this.cactusTall) * Math.min(1, dt * 8);
      }
      // 暗影豌豆（月光花 3×3 暗影赋能态）：贴脸僵尸直接拖入暗影传送门秒杀！（还原 PvZ2 招牌技能，冷却 14 秒）
      if (this.type === 'shadow_peashooter') {
        if (this._shadowDragCd > 0) this._shadowDragCd -= dt;
        if (this.isShadowPowered() && (this._shadowDragCd || 0) <= 0) {
          const victim = g.zombies.find((z) => !z.dead && !z.charred && !z.hypnotized && !z.isBoss && !z.def.isVehicle && z.row === this.row && Math.abs(z.x - this.x) < 38);
          if (victim) {
            this._shadowDragCd = 14;
            victim.takeDamage(9999, { bypassShield: true });
            g.particles.spawnRing(victim.x, victim.y + 18, 68, '#7950f2', 9);
            g.particles.spawnBurst(victim.x, victim.y, ['#5f3dc4', '#ae3ec9', '#da77f2'], 22, { speedMax: 160 });
            g.particles.spawnPopup(victim.x, victim.y - 36, '🕳️ 暗影吞噬!', '#da77f2', 1.25);
            window.PVZ.Audio.sfxFume();
          }
        }
      }

      if (this.def.fireRate) {
        if (this.burstRemaining > 0) {
          this.burstDelay -= dt;
          if (this.burstDelay <= 0) {
            this.burstRemaining--;
            this.fireShot();
            if (this.burstRemaining > 0) this.burstDelay = 0.13;
          }
        }

        // 月光花 3×3 暗影光环为周围友军提供 +20% 攻速加成！
        const moonBoost = this.hasMoonflowerAura() ? 1.2 : 1.0;
        this.fireTimer += dt * moonBoost;
        if (this.fireTimer >= this.def.fireRate) {
          if (this.hasTarget()) {
            this.fireTimer = 0;
            this.fireShot();
            if (this.def.burstCount && this.def.burstCount > 1) {
              this.burstRemaining = this.def.burstCount - 1;
              this.burstDelay = 0.13;
            }
          }
        }
      }
    }

    isShadowPlant() {
      return this.type === 'moonflower' || this.type === 'dusk_lobber' || this.type === 'shadow_peashooter' || this.type === 'shadow_shroom' || this.type === 'shadow_gatling';
    }

    getAdjacentShadowCount() {
      const g = this.game;
      if (!g || !g.plants) return 0;
      let cnt = 0;
      for (const p of g.plants) {
        if (p !== this && !p.dead && p.isShadowPlant() && Math.abs(p.row - this.row) <= 1 && Math.abs(p.col - this.col) <= 1) {
          cnt++;
        }
      }
      return cnt;
    }

    hasMoonflowerAura() {
      const g = this.game;
      if (!g || !g.plants) return false;
      for (const p of g.plants) {
        if (!p.dead && p.type === 'moonflower' && Math.abs(p.row - this.row) <= 1 && Math.abs(p.col - this.col) <= 1) {
          return true;
        }
      }
      return false;
    }

    isShadowPowered() {
      if (!this.isShadowPlant()) return false;
      if (this.type === 'moonflower') return this.getAdjacentShadowCount() >= 1;
      return this.hasMoonflowerAura();
    }

    hasTarget() {
      const g = this.game;
      // 僵王博士 Boss 战：投手持续轰炸僵王；究极冰火机甲 Boss 战全图 100 株植物皆可集火轰击！
      if (g.zomboss && !g.zomboss.dead) {
        if (g.zomboss.isHybrid) return true;
        if (this.def.isLobber || this.type === 'kernelpult' || this.type === 'cabbagepult') return true;
        if (g.zomboss.headDown && Math.abs(g.zomboss.targetRow - this.row) <= 1) return true;
      }
      // 香蒲 / 追踪 / 闪电 / 陨石 / 创世 / 蓝莓 / 泰坦 / 量子黑洞 / 旋转芜菁 / 催眠花椰菜 / 光棱日曜炮 / 万象光棱神：全屏/多路锁敌（严格等待僵尸踏入草坪后才开火！）
      if (this.def.isHoming || this.def.isMeteorFlower || this.def.isGenesisGod || this.def.chainCount || this.def.isBlueberry || this.def.isZeusBerry || this.def.isQuantumBlackhole || this.def.isTitanCannon || this.def.isRotobaga || this.def.isAppleMortar || this.def.isMeteorMortar || this.def.isCaulipower || this.def.isPrismSun || this.def.isVoidRice || this.def.isOmniverseGod) {
        return g.zombies.some((z) => g.isZombieOnLawn(z) && !z.hypnotized && z.digState !== 'tunnel');
      }
      if (this.def.isDuskLobber) {
        // 幽暮投手：未赋能仅锁本行；月光花 3×3 暗影赋能态解锁三路高抛！
        const rowSpan = this.isShadowPowered() ? 1 : 0;
        return g.zombies.some((z) => g.isZombieOnLawn(z) && !z.hypnotized && z.digState !== 'tunnel' && Math.abs(z.row - this.row) <= rowSpan && z.x >= this.x - 20);
      }
      if (this.def.isPokra) {
        return g.zombies.some((z) => !z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 16 && z.x <= this.x + g.scene.cellW * (this.def.isCrimsonPokra ? 2.65 : 2.35));
      }
      if (this.def.isButterLettuce) {
        return g.zombies.some((z) => !z.dead && !z.charred && !z.hypnotized && (this.def.isButterTitan ? Math.abs(z.row - this.row) <= 1 : z.row === this.row) && Math.abs(z.x - this.x) <= g.scene.cellW * 1.65);
      }
      if (this.def.isDragonKing || this.def.isFrostDragonKing) {
        return g.zombies.some((z) => !z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && z.x >= this.x - 10 && z.x <= this.x + g.scene.cellW * 4.2);
      }
      if (this.def.isDragonBreath) {
        return g.zombies.some((z) => !z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && z.x >= this.x - 20 && z.x <= this.x + g.scene.cellW * 2.8);
      }
      if (this.def.isBonkChoy) {
        return g.zombies.some((z) => !z.dead && !z.charred && !z.hypnotized && z.row === this.row && Math.abs(z.x - this.x) <= g.scene.cellW * 1.65);
      }
      if (this.def.isKiwiBeast || this.def.isPhatBeet) {
        return g.zombies.some((z) => !z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) <= g.scene.cellW * 1.7);
      }
      if (this.def.isWildGatling) {
        return g.zombies.some((z) => g.isZombieOnLawn(z) && !z.hypnotized && z.digState !== 'tunnel' && z.x >= this.x - 10);
      }
      const maxDist = this.def.rangeCols ? this.def.rangeCols * g.scene.cellW : 1600;
      const rows = this.type === 'threepeater'
        ? [this.row - 1, this.row, this.row + 1].filter((r) => r >= 0 && r < g.scene.rows)
        : [this.row];
      return g.zombies.some((z) => {
        if (!g.isZombieOnLawn(z) || z.hypnotized || z.digState === 'tunnel') return false;
        if (z.hasBalloon && !this.def.antiAir && this.type !== 'starfruit') return false;
        if (!rows.includes(z.row)) return false;
        if (this.def.isSplitPea) {
          return z.x >= 165 && z.x <= this.x + maxDist;
        }
        if (this.def.isLobber || this.type === 'kernelpult' || this.type === 'cabbagepult') {
          return z.x >= 180 && z.x <= this.x + maxDist;
        }
        return z.x >= this.x - 10 && z.x <= this.x + maxDist;
      });
    }

    fireChainLightning(hops = 5, dmg = 24) {
      const g = this.game;
      const pool = g.zombies.filter((z) => g.isZombieOnLawn(z) && !z.hypnotized && z.digState !== 'tunnel');
      if (pool.length === 0) {
        if (g.zomboss && !g.zomboss.dead) {
          g.particles.spawnLightning(this.x + 12, this.y - 26, g.zomboss.x - 45, g.zomboss.y - 10, '#38bdf8', 3);
          g.particles.spawnBurst(g.zomboss.x - 45, g.zomboss.y - 10, ['#74c0fc', '#ffe066', '#ffffff'], 8, { speedMax: 150 });
          g.zomboss.takeDamage(dmg * 1.45);
          window.PVZ.Audio.sfxShoot('ice');
          if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'chain_lightning');
        }
        return;
      }
      pool.sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y));
      let curX = this.x + 12;
      let curY = this.y - 26;
      const hit = new Set();
      let curr = pool[0];
      for (let i = 0; i < hops && curr; i++) {
        hit.add(curr.id);
        g.particles.spawnLightning(curX, curY, curr.x, curr.y - 16, i % 2 === 0 ? '#38bdf8' : '#a5f3fc', i === 0 ? 2 : 1);
        g.particles.spawnBurst(curr.x, curr.y - 16, ['#74c0fc', '#ffe066', '#ffffff'], 6, { speedMax: 130 });
        if (curr.hasBalloon && curr.type !== 'cattail_balloon') curr.popBalloon();
        curr.takeDamage(dmg, { bypassShield: true });
        curX = curr.x; curY = curr.y - 16;
        let next = null; let bestD = 260;
        for (const z of pool) {
          if (hit.has(z.id) || z.dead) continue;
          const d = Math.hypot(z.x - curX, z.y - curY);
          if (d < bestD) { bestD = d; next = z; }
        }
        curr = next;
      }
      if (g.zomboss && !g.zomboss.dead && Math.hypot(g.zomboss.x - curX, g.zomboss.y - curY) < 420) {
        g.particles.spawnLightning(curX, curY, g.zomboss.x - 45, g.zomboss.y - 10, '#ffe066', 2);
        g.zomboss.takeDamage(dmg * 1.15);
      }
      window.PVZ.Audio.sfxShoot('ice');
      if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'chain_lightning');
    }

    triggerChaosGift() {
      const g = this.game;
      const roll = Math.random();
      window.PVZ.Audio.sfxMysteryOpen(true);
      g.particles.spawnRing(this.x, this.y, 92, '#ffd43b', 7);
      if (roll < 0.25) {
        for (let i = 0; i < 4; i++) g.spawnSun(this.x + (Math.random() - 0.5) * 70, this.y - 18, 25, true, false);
        g.particles.spawnPopup(this.x, this.y - 46, '🎁 盲盒神树 +100☀️!', '#ffe066', 1.2);
      } else if (roll < 0.48) {
        g.spawnCoin(this.x, this.y - 12, 'diamond');
        g.particles.spawnPopup(this.x, this.y - 46, '💎 盲盒神树爆大钻石!', '#74c0fc', 1.25);
      } else if (roll < 0.75) {
        this.fireChainLightning(6, 75);
        g.particles.spawnPopup(this.x, this.y - 46, '⚡ 盲盒神树降天雷!', '#74c0fc', 1.2);
      } else {
        const ally = new Zombie('conehead', this.row, this.x + 20, g);
        ally.hypnotize(true);
        g.zombies.push(ally);
        g.particles.spawnPopup(this.x, this.y - 46, '🧟 盲盒神树召友军!', '#f783ac', 1.2);
      }
    }

    triggerSkyThunder(dmg = 3500, isRedZeus = false) {
      const g = this.game;
      const alive = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized && z.x < 1260);
      if (alive.length > 0) {
        alive.sort((a, b) => (b.hp + b.armorHp) - (a.hp + a.armorHp));
        const target = isRedZeus ? alive[0] : alive[Math.floor(Math.random() * Math.min(alive.length, 6))];
        const col = isRedZeus ? '#ff6b6b' : '#38bdf8';
        g.particles.spawnLightning(target.x + (Math.random() - 0.5) * 30, 88, target.x, target.y - 16, col, 3);
        g.particles.spawnHitSparks(target.x, target.y - 16, isRedZeus ? '#ffe066' : '#74c0fc', 9);
        g.particles.spawnRing(target.x, target.y, isRedZeus ? 115 : 85, col, 7);
        target.takeDamage(dmg, { bypassShield: true, char: target.hp + target.armorHp <= dmg });
        if (isRedZeus) {
          for (const o of alive) {
            if (o !== target && !o.dead && Math.hypot(o.x - target.x, o.y - target.y) < 125) {
              o.takeDamage(Math.round(dmg * 0.35), { bypassShield: true, silent: true });
            }
          }
        }
        window.PVZ.Audio.sfxExplosion(false);
        if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'zeus_smite');
      } else if (g.zomboss && !g.zomboss.dead) {
        const col = isRedZeus ? '#ff6b6b' : '#38bdf8';
        g.particles.spawnLightning(g.zomboss.x - 45, 88, g.zomboss.x - 45, g.zomboss.y - 10, col, 3);
        g.particles.spawnHitSparks(g.zomboss.x - 45, g.zomboss.y - 10, '#ffe066', 10);
        g.zomboss.takeDamage(isRedZeus ? 920 : 650);
        window.PVZ.Audio.sfxExplosion(false);
      }
    }

    fireShot() {
      const g = this.game;
      this.recoil = 0.85;
      const omniMult = g._omniverseAura ? 1.3 : 1.0;

      // ===== 第五弹 20 株全新植物真独特战斗机制 (#133 ~ #152) =====
      if (this.def.isOmniverseGod) {
        // #152 万象创世光棱神：冰/火/雷三道全屏穿透创世光棱射线！
        const dmg = Math.round(this.def.damage * omniMult);
        const lanes = [Math.max(0, this.row - 1), this.row, Math.min(g.scene.rows - 1, this.row + 1)];
        const colors = ['#38bdf8', '#ff4d2e', '#e599f7'];
        lanes.forEach((lr, idx) => {
          const ry = g.cellCenter(lr, 0).y - 14;
          g.particles.spawnBeam(this.x + 22, this.y - 22, 1260, ry, colors[idx]);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && z.row === lr && z.x >= this.x - 10) {
              z.takeDamage(dmg, { bypassShield: true, chill: idx === 0, unfreeze: idx === 1 });
              g.particles.spawnHitSparks(z.x, z.y - 14, colors[idx], 4);
            }
          }
        });
        this.fireChainLightning(5, 110);
        if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(dmg * 2.1);
        window.PVZ.Audio.sfxShoot('ice');
        return;
      }
      if (this.def.isPlasmaLaser) {
        // #151 等离子光棱豆：整行穿透 135 + 每命中目标分裂 2 道闪电！
        const dmg = Math.round(this.def.damage * omniMult);
        g.particles.spawnBeam(this.x + 20, this.y - 16, 1260, this.y - 16, '#38bdf8');
        let arcs = 0;
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 10) {
            z.takeDamage(dmg, { bypassShield: true });
            g.particles.spawnHitSparks(z.x, z.y - 14, '#74c0fc', 4);
            if (arcs < 8) {
              const near = g.zombies.filter((o) => o !== z && !o.dead && !o.charred && !o.hypnotized && Math.hypot(o.x - z.x, o.y - z.y) < 230).slice(0, 2);
              near.forEach((o) => {
                arcs++;
                g.particles.spawnLightning(z.x, z.y - 16, o.x, o.y - 16, '#a5f3fc', 1);
                o.takeDamage(Math.round(dmg * 0.55), { bypassShield: true, silent: true });
              });
            }
          }
        }
        if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(dmg * 1.45);
        window.PVZ.Audio.sfxShoot('ice');
        return;
      }
      if (this.def.isBowlingBulb) {
        // 保龄泡泡 / 雷霆保龄球王：青/蓝/金橙三色斜向弹射保龄球！
        const isT = !!this.def.isThunderBowling;
        const tier = this.bowlingCycle % 3;
        this.bowlingCycle++;
        const tierMult = tier === 2 ? 1.55 : tier === 1 ? 1.15 : 0.82;
        const dmg = Math.round(this.def.damage * tierMult * omniMult);
        g.spawnProjectile(this.x + 26, this.y - 10, this.row, isT ? 'thunder_bowling_orb' : 'bowling_orb', dmg, {
          speed: 470, radius: 13 + tier * 2.5, bouncesLeft: isT ? 5 : 4, isThunderBall: isT, ballTier: tier, startCol: this.col
        });
        window.PVZ.Audio.sfxShoot(isT ? 'ice' : 'pea');
        if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'bowling_pro');
        return;
      }
      if (this.def.isPrismGrass) {
        // 棱镜草 / 光棱日曜炮：聚焦七彩高伤激光（日曜炮全屏锁最高血目标/Boss！）
        const isSun = !!this.def.isPrismSun;
        const dmg = Math.round(this.def.damage * omniMult);
        let target = null;
        if (isSun) {
          const alive = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized && z.x < 1260)
            .sort((a, b) => (b.hp + b.armorHp) - (a.hp + a.armorHp));
          target = alive[0] || null;
        } else {
          target = g.findClosestZombieInRow(this.row, this.x - 10, 1265);
        }
        const hueCols = ['#ff6b6b', '#ffd43b', '#69db7c', '#38bdf8', '#da77f2'];
        const col = hueCols[Math.floor(g.time * 4) % hueCols.length];
        if (target) {
          g.particles.spawnBeam(this.x + 16, this.y - 22, target.x, target.y - 16, col);
          g.particles.spawnHitSparks(target.x, target.y - 16, col, 7);
          target.takeDamage(dmg, { bypassShield: true });
          if (isSun) {
            g.particles.spawnRing(target.x, target.y, 92, col, 5);
            for (const o of g.zombies) {
              if (o !== target && !o.dead && !o.charred && !o.hypnotized && Math.hypot(o.x - target.x, o.y - target.y) < 105) {
                o.takeDamage(Math.round(dmg * 0.45), { bypassShield: true, silent: true });
              }
            }
          }
        } else if (g.zomboss && !g.zomboss.dead) {
          g.particles.spawnBeam(this.x + 16, this.y - 22, g.zomboss.x - 45, g.zomboss.y - 10, col);
          g.zomboss.takeDamage(dmg * 1.15);
        }
        window.PVZ.Audio.sfxShoot('ice');
        return;
      }
      if (this.def.isPokra) {
        // 刺藤拳王 / 烈焰刺藤战神：极速穿透连刺 + 第4/3击射出贯穿整行标枪！
        this.pokraCount++;
        const isFire = !!this.def.isCrimsonPokra;
        const dmg = Math.round(this.def.damage * omniMult);
        const reach = g.scene.cellW * (isFire ? 2.65 : 2.35);
        let hitAny = false;
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 16 && z.x <= this.x + reach) {
            z.takeDamage(dmg, { bypassShield: true, chill: !isFire, unfreeze: isFire });
            g.particles.spawnHitSparks(z.x, z.y - 14, isFire ? '#ff922b' : '#69db7c', 3);
            hitAny = true;
          }
        }
        if (hitAny) window.PVZ.Audio.sfxHit();
        if (this.pokraCount % (isFire ? 3 : 4) === 0) {
          g.spawnProjectile(this.x + 26, this.y - 12, this.row, isFire ? 'crimson_spear' : 'pokra_spear', Math.round(dmg * 2.2), {
            speed: 620, radius: 11, piercing: true, chills: !isFire, startCol: this.col
          });
          window.PVZ.Audio.sfxShoot(isFire ? 'pea' : 'ice');
        }
        return;
      }
      if (this.def.isButterLettuce) {
        // 奶油生菜 / 雷锤黄油泰坦：重锤头槌 + 45%/100% 黄油定身！
        const isTitan = !!this.def.isButterTitan;
        const dmg = Math.round(this.def.damage * omniMult);
        const reach = g.scene.cellW * 1.65;
        if (isTitan) g.particles.spawnRing(this.x + 20, this.y, 140, '#ffe066', 6);
        let hitAny = false;
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && (isTitan ? Math.abs(z.row - this.row) <= 1 : z.row === this.row) && Math.abs(z.x - this.x) <= reach) {
            z.takeDamage(dmg, { bypassShield: true });
            if (!z.def.isVehicle && (isTitan || Math.random() < 0.45)) {
              z.butterTimer = Math.max(z.butterTimer || 0, isTitan ? 3.2 : 2.8);
              g.particles.spawnBurst(z.x, z.y - 26, ['#ffe066', '#fff3bf'], 6);
            }
            hitAny = true;
          }
        }
        if (hitAny) window.PVZ.Audio.sfxHit('cone');
        return;
      }
      if (this.def.isTurkeyPult) {
        // 火鸡投手 / 不死鸟火鸡投手：抛射冲锋烤火鸡兵团！
        const isPhx = !!this.def.isPhoenixTurkey;
        const lanes = isPhx ? [this.row - 1, this.row, this.row + 1].filter((r) => r >= 0 && r < g.scene.rows) : [this.row];
        lanes.forEach((lr) => {
          const t = g.findClosestZombieInRow(lr, this.x - 10, 1280);
          if (!t && !(g.zomboss && !g.zomboss.dead) && lr !== this.row) return;
          const landX = t ? Math.max(this.x + 48, Math.min(t.x - 65, this.x + 220)) : Math.min(this.x + 170, 680);
          g.spawnLobProjectile(this.x - 4, this.y - 24, landX, lr, isPhx ? 'phoenix_turkey_lob' : 'turkey_lob', Math.round(this.def.damage * omniMult), 0, false, false);
        });
        window.PVZ.Audio.sfxMelonLob();
        return;
      }
      if (this.def.isStickyRice) {
        // 黏弹糯米 / 虚空黏弹迫击炮：定时定身 3×3 糯米炸弹！
        const isVoid = !!this.def.isVoidRice;
        const lanes = isVoid ? [this.row - 1, this.row, this.row + 1].filter((r) => r >= 0 && r < g.scene.rows) : [this.row];
        lanes.forEach((lr) => {
          const t = g.findClosestZombieInRow(lr, this.x - 10, 1280);
          if (!t && !(g.zomboss && !g.zomboss.dead)) return;
          const tx = t ? Math.max(this.x + 40, t.x - t.speed * 0.32) : (g.zomboss.x - 45);
          g.spawnLobProjectile(this.x - 4, this.y - 24, tx, lr, isVoid ? 'void_rice' : 'sticky_rice', Math.round(this.def.damage * omniMult), Math.round((this.def.splashDamage || 95) * omniMult), false, false);
        });
        window.PVZ.Audio.sfxMelonLob();
        return;
      }
      if (this.def.isCaulipower) {
        // 催眠花椰菜 / 圣殿魅惑大祭司：全图远程催眠强敌，或轰击僵王 Boss！
        const isArchon = !!this.def.isArchonCauli;
        const cands = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized && !z.def.isVehicle && z.x < 1240)
          .sort((a, b) => (b.hp + b.armorHp) - (a.hp + a.armorHp));
        const pick = cands.slice(0, isArchon ? 2 : 1);
        if (pick.length > 0) {
          pick.forEach((z) => {
            g.particles.spawnBeam(this.x, this.y - 24, z.x, z.y - 18, '#da77f2');
            z.hypnotize(isArchon);
            if (isArchon) { z.hp = Math.max(z.hp, z.maxHp); z.dps = Math.round(z.dps * 1.8); }
          });
          if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'mind_control');
        }
        if (g.zomboss && !g.zomboss.dead && (pick.length === 0 || isArchon)) {
          g.particles.spawnBeam(this.x, this.y - 24, g.zomboss.x - 45, g.zomboss.y - 10, '#da77f2');
          g.particles.spawnRing(g.zomboss.x - 45, g.zomboss.y - 10, 95, '#da77f2', 6);
          g.zomboss.takeDamage(Math.round((isArchon ? 650 : 420) * omniMult));
          window.PVZ.Audio.sfxHypno();
        }
        return;
      }

      // ===== 第四弹 32 株全新植物真独特战斗机制 =====
      if (this.def.isTitanCannon) {
        // #132 创世终焉泰坦神炮：自动三核齐射（冰核 + 紫核 + 太阳超新星）！
        const kinds = ['cryo_missile', 'doom_missile', 'solar_missile'];
        kinds.forEach((k, idx) => {
          g.scheduleGameTask(idx * 0.24, () => {
            const alive = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized).sort((a, b) => (b.hp + b.armorHp) - (a.hp + a.armorHp));
            const t = alive[idx % Math.max(1, alive.length)];
            const tx = t ? t.x : (g.zomboss && !g.zomboss.dead ? g.zomboss.x - 45 : 820);
            const tr = t ? t.row : this.row;
            g.spawnLobProjectile(this.x + 12, this.y - 26, tx, tr, k, 1800, 0, k === 'cryo_missile', false);
            window.PVZ.Audio.sfxCobLaunch();
          }, this);
        });
        return;
      }
      if (this.def.isQuantumBlackhole) {
        // #130 究极量子黑洞花：常驻引力奇点炮！
        const alive = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized && z.x < 1240);
        const anchor = alive[0] || (g.zomboss && !g.zomboss.dead ? { x: g.zomboss.x - 75, y: this.y, row: this.row } : null);
        if (!anchor) return;
        const cx = anchor.x;
        const cy = anchor.y;
        g.particles.spawnVortex(cx, cy, 165, 0.85);
        g.particles.spawnRing(cx, cy, 175, '#74c0fc', 8);
        window.PVZ.Audio.sfxFume();
        for (const z of alive) {
          if (Math.hypot(z.x - cx, z.y - cy) < 210) {
            if (!z.isBoss) { z.x += (cx - z.x) * 0.55; z.y += (cy - z.y) * 0.4; }
            z.takeDamage(this.def.damage, { bypassShield: true });
          }
        }
        if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(420);
        return;
      }
      if (this.def.isBlueberry || this.def.isZeusBerry) {
        const count = this.def.isZeusBerry ? 3 : 1;
        for (let i = 0; i < count; i++) {
          g.scheduleGameTask(i * 0.16, () => this.triggerSkyThunder(this.def.damage, !!this.def.isZeusBerry), this);
        }
        return;
      }
      if (this.def.isDragonBreath || this.def.isFrostDragonKing) {
        const mode = this.def.isFrostDragonKing ? 'frost_king' : this.def.isDragonBreath;
        const maxX = this.x + g.scene.cellW * (mode === 'frost_king' ? 4.2 : 2.8);
        if (mode === 'ice' || mode === 'frost_king') window.PVZ.Audio.sfxFreeze();
        else window.PVZ.Audio.sfxIgnite();
        for (let dr = -1; dr <= 1; dr++) {
          const nr = this.row + dr;
          if (nr < 0 || nr >= g.scene.rows) continue;
          const ry = g.cellCenter(nr, 0).y;
          const cols = mode === 'ice' || mode === 'frost_king'
            ? ['#e7f5ff', '#74c0fc', '#38bdf8']
            : mode === 'twin'
              ? ['#74c0fc', '#ff922b', '#ff4d2e', '#e599f7']
              : ['#fff3bf', '#ff922b', '#ff4d2e'];
          for (let fx = this.x + 36; fx < maxX; fx += 46) {
            g.particles.spawnBurst(fx, ry, cols, 3, { speedMax: 115, gravity: -15 });
          }
        }
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && z.x >= this.x - 16 && z.x <= maxX) {
            const dmg = mode === 'twin' && z.chillTimer > 0 ? Math.round(this.def.damage * 1.9) : this.def.damage;
            z.takeDamage(dmg, { bypassShield: true, chill: mode === 'ice' || mode === 'frost_king' || mode === 'twin', unfreeze: mode === 'fire' });
            if ((mode === 'ice' || mode === 'frost_king') && !z.def.isVehicle && Math.random() < (mode === 'frost_king' ? 0.35 : 0.18)) {
              z.freezeTimer = Math.max(z.freezeTimer || 0, 2.2);
            }
          }
        }
        if (g.zomboss && !g.zomboss.dead && maxX >= g.zomboss.x - 130) g.zomboss.takeDamage(this.def.damage * 1.35);
        return;
      }
      if (this.def.isBonkChoy) {
        this.punchCount++;
        const mode = this.def.isBonkChoy;
        const isBigPunch = this.punchCount % 4 === 0;
        const reach = g.scene.cellW * 1.65;
        let hitAny = false;
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && Math.abs(z.x - this.x) <= reach) {
            const dmg = isBigPunch ? Math.round(this.def.damage * 1.8) : this.def.damage;
            z.takeDamage(dmg, { bypassShield: true });
            g.particles.spawnHitSparks(z.x, z.y - 16, mode === 'god' ? '#ffe066' : mode === 'fire' ? '#ff922b' : '#a8ff47', 4);
            hitAny = true;
            if (mode === 'god') this.hp = Math.min(this.maxHp, this.hp + 160);
          }
        }
        if (isBigPunch && mode === 'fire') {
          g.particles.spawnFireLane(this.y, this.x, Math.min(1240, this.x + g.scene.cellW * 4.2));
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x && z.x <= this.x + g.scene.cellW * 4.2) {
              z.takeDamage(140, { bypassShield: true, unfreeze: true, silent: true });
            }
          }
        } else if (isBigPunch && mode === 'god') {
          g.particles.spawnRing(this.x + 48, this.y, 135, '#ff4d2e', 8);
          for (const z of g.zombies) {
            if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - (this.x + 48)) < 145) {
              z.takeDamage(320, { bypassShield: true, silent: true });
            }
          }
          if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(220);
        }
        if (hitAny) window.PVZ.Audio.sfxHit();
        return;
      }
      if (this.def.isKiwiBeast || this.def.isPhatBeet) {
        this.beatCount++;
        const isKiwi = !!this.def.isKiwiBeast;
        const isChrono = this.def.isPhatBeet === 'chrono';
        const isHeavyBeat = this.beatCount % 4 === 0;
        const hpRatio = this.hp / this.maxHp;
        const kiwiMult = isKiwi ? (hpRatio < 0.4 ? 2.2 : hpRatio < 0.75 ? 1.5 : 1.0) : (isHeavyBeat ? 2.8 : 1.0);
        const dmg = Math.round(this.def.damage * kiwiMult);
        g.particles.spawnRing(this.x, this.y, isHeavyBeat || isKiwi ? 165 : 128, isChrono ? '#74c0fc' : isKiwi ? '#a8ff47' : '#f783ac', isHeavyBeat ? 9 : 5);
        window.PVZ.Audio.sfxHit('cone');
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) <= g.scene.cellW * 1.75) {
            z.takeDamage(dmg, { bypassShield: true, chill: isChrono });
            if (isChrono && !z.isBoss) {
              z.x = Math.min(1210, z.x + (isHeavyBeat ? 36 : 16));
              if (isHeavyBeat && !z.def.isVehicle) z.freezeTimer = Math.max(z.freezeTimer || 0, 2.2);
            }
          }
        }
        return;
      }
      if (this.def.isAppleMortar || this.def.isDuskLobber || this.def.isMeteorMortar) {
        const isDusk = !!this.def.isDuskLobber;
        const duskPowered = isDusk && this.isShadowPowered();
        // 幽暮投手：常态单路投掷；月光花 3×3 暗影赋能后解锁三路高抛 + 35% 暗影增伤！
        const lanes = (isDusk && !duskPowered)
          ? [this.row]
          : [this.row - 1, this.row, this.row + 1].filter((r) => r >= 0 && r < g.scene.rows);
        const kind = this.def.isMeteorMortar ? 'molten_butter' : this.def.isAppleMortar ? 'butter' : 'melon';
        const dmgMult = duskPowered ? 1.35 : 1.0;
        lanes.forEach((lane) => {
          const target = g.findClosestZombieInRow(lane, this.x - 20, 1280);
          if (!target && !(g.zomboss && !g.zomboss.dead)) return;
          const tx = target ? Math.max(this.x + 35, target.x - target.speed * 0.36) : (g.zomboss.x - 45);
          g.spawnLobProjectile(this.x - 4, this.y - 24, tx, lane, kind, Math.round(this.def.damage * dmgMult), Math.round((this.def.splashDamage || 24) * dmgMult), false, !!this.def.isAppleMortar);
        });
        window.PVZ.Audio.sfxMelonLob();
        return;
      }
      if (this.def.isRotobaga) {
        const dirs = [{ vx: 330, vy: -240 }, { vx: 330, vy: 240 }, { vx: -330, vy: -240 }, { vx: -330, vy: 240 }];
        for (let b = 0; b < 3; b++) {
          g.scheduleGameTask(b * 0.11, () => {
            dirs.forEach((d) => {
              g.spawnProjectile(this.x, this.y - 6, this.row, 'star', this.def.damage, { vx: d.vx, vy: d.vy, radius: 8.5, antiAir: true });
            });
            window.PVZ.Audio.sfxStar();
          }, this);
        }
        return;
      }
      if (this.def.isCitron) {
        const isTesla = this.def.isCitron === 'tesla';
        g.spawnProjectile(this.x + 28, this.y - 16, this.row, isTesla ? 'bluefire' : 'plasma_fire', this.def.damage, {
          speed: 450, radius: 16, startCol: this.col, isTeslaOrb: isTesla
        });
        g.particles.spawnMuzzleFlash(this.x + 30, this.y - 16, '#74c0fc');
        window.PVZ.Audio.sfxShoot('ice');
        return;
      }
      if (this.def.isPrimalPea) {
        g.spawnProjectile(this.x + 26, this.y - 16, this.row, 'meatball', this.def.damage, {
          speed: 430, radius: 12, startCol: this.col, knockbackChance: 0.38
        });
        g.particles.spawnMuzzleFlash(this.x + 28, this.y - 16, '#d8ff85');
        window.PVZ.Audio.sfxShoot('pea');
        return;
      }
      if (this.def.isIceCactus || this.def.isShadowGatling) {
        const isIce = !!this.def.isIceCactus;
        const shadowBoost = (!isIce && this.isShadowPowered()) ? 1.4 : 1.0;
        const dmg = Math.round(this.def.damage * shadowBoost);
        g.particles.spawnBeam(this.x + 18, this.y - 16, 1260, this.y - 16, isIce ? '#74c0fc' : (shadowBoost > 1 ? '#da77f2' : '#ae3ec9'));
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 10) {
            if (isIce && z.hasBalloon && z.type !== 'cattail_balloon') z.popBalloon();
            z.takeDamage(dmg, { bypassShield: true, chill: isIce || shadowBoost > 1 });
          }
        }
        if (g.zomboss && !g.zomboss.dead && (g.zomboss.isHybrid || (g.zomboss.headDown && Math.abs(g.zomboss.targetRow - this.row) <= 1))) {
          g.zomboss.takeDamage(dmg * 1.15);
        }
        window.PVZ.Audio.sfxShoot(isIce ? 'ice' : 'spore');
        return;
      }
      if (this.type === 'genesis_god_flower') {
        // 第 100 株创世百株花园之神：齐射连锁闪电 + 黄金激光 + 七彩追踪刺 + 樱桃爆豆 + 治疗全图植物！
        this.fireChainLightning(6, 48);
        g.particles.spawnBeam(this.x + 20, this.y - 18, 1260, this.y - 18, '#ffe066');
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x) z.takeDamage(55, { bypassShield: true });
        }
        if (g.zomboss && !g.zomboss.dead && (g.zomboss.isHybrid || (g.zomboss.headDown && Math.abs(g.zomboss.targetRow - this.row) <= 1))) {
          g.zomboss.takeDamage(95);
        }
        g.spawnProjectile(this.x + 12, this.y - 24, this.row, 'phoenix_feather', 52, { homing: true, antiAir: true, golden: true, speed: 580, radius: 11 });
        g.spawnProjectile(this.x + 12, this.y - 16, this.row, 'ice_homing', 52, { homing: true, antiAir: true, chills: true, speed: 580, radius: 11 });
        g.spawnProjectile(this.x + 26, this.y - 14, this.row, 'cherry_pea', 65, { speed: 540, radius: 12, startCol: this.col });
        for (const pl of g.plants) { if (!pl.dead && pl.hp < pl.maxHp) pl.hp = Math.min(pl.maxHp, pl.hp + 90); }
        return;
      }
      if (this.type === 'lightning_reed' || this.type === 'tesla_coil_pea') {
        const burst = this.def.teslaBurst || 1;
        for (let b = 0; b < burst; b++) {
          g.scheduleGameTask(b * 0.11, () => this.fireChainLightning(this.def.chainCount || 5, this.def.damage), this);
        }
        return;
      }
      if (this.type === 'dragon_fire_king') {
        const maxX = this.x + g.scene.cellW * 4.2;
        window.PVZ.Audio.sfxIgnite();
        for (let dr = -1; dr <= 1; dr++) {
          const nr = this.row + dr;
          if (nr < 0 || nr >= g.scene.rows) continue;
          const ry = g.cellCenter(nr, 0).y;
          for (let fx = this.x + 40; fx < maxX; fx += 54) {
            g.particles.spawnBurst(fx, ry, ['#ff4d2e', '#ff922b', '#ffd43b'], 3, { speedMax: 110, gravity: -20 });
          }
        }
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && z.x >= this.x - 10 && z.x <= maxX) {
            z.takeDamage(this.def.damage, { bypassShield: true, unfreeze: true });
          }
        }
        if (g.zomboss && !g.zomboss.dead && maxX >= g.zomboss.x - 130) g.zomboss.takeDamage(this.def.damage * 1.4);
        return;
      }
      if (this.type === 'meteor_flower') {
        const alive = g.zombies.filter((z) => !z.dead && !z.charred && !z.hypnotized && z.x < 1240).sort((a, b) => (b.hp + b.armorHp) - (a.hp + a.armorHp));
        const t = alive[0];
        if (t) {
          g.spawnLobProjectile(this.x, this.y - 30, t.x, t.row, 'molten_butter', this.def.damage, this.def.splashDamage, false, false);
          window.PVZ.Audio.sfxMelonLob();
        } else if (g.zomboss && !g.zomboss.dead) {
          g.spawnLobProjectile(this.x, this.y - 30, g.zomboss.x - 45, this.row, 'molten_butter', this.def.damage, this.def.splashDamage, false, false);
          window.PVZ.Audio.sfxMelonLob();
        }
        return;
      }
      if (this.type === 'gold_melon') {
        const target = g.findClosestZombieInRow(this.row, this.x - 10, 1280);
        const tx = target ? Math.max(this.x + 35, target.x - target.speed * 0.42) : (g.zomboss && !g.zomboss.dead ? g.zomboss.x - 36 : this.x + 360);
        g.spawnLobProjectile(this.x - 6, this.y - 24, tx, this.row, 'gold_melon', this.def.damage, this.def.splashDamage, false, false);
        window.PVZ.Audio.sfxMelonLob();
        return;
      }
      if (this.type === 'phoenix_cattail' || this.type === 'emperor_pumpkin') {
        const count = this.type === 'phoenix_cattail' ? 3 : 2;
        for (let k = 0; k < count; k++) {
          g.scheduleGameTask(k * 0.12, () => {
            g.spawnProjectile(this.x + 8, this.y - 22, this.row, this.type === 'phoenix_cattail' ? 'phoenix_feather' : 'homing_spine', this.def.damage, {
              homing: true, antiAir: true, golden: true, speed: 540, radius: 10
            });
            window.PVZ.Audio.sfxShoot('pea');
          }, this);
        }
        return;
      }
      if (this.type === 'plasma_gatling') {
        g.spawnProjectile(this.x + 26, this.y - 16, this.row, 'plasma_fire', this.def.damage, { speed: 500, radius: 12.5, startCol: this.col });
        g.particles.spawnMuzzleFlash(this.x + 28, this.y - 16, '#da77f2');
        window.PVZ.Audio.sfxIgnite();
        return;
      }
      if (this.type === 'hypno_peashooter') {
        g.spawnProjectile(this.x + 26, this.y - 16, this.row, 'hypno_pea', this.def.damage, { speed: 460, radius: 9.5, hypnoChance: 0.18, startCol: this.col });
        g.particles.spawnMuzzleFlash(this.x + 28, this.y - 16, '#f783ac');
        window.PVZ.Audio.sfxShoot('spore');
        return;
      }
      if (this.type === 'shadow_peashooter' || this.type === 'omega_laser_pea') {
        const isOmega = this.type === 'omega_laser_pea';
        // 暗影豌豆：未赋能射出单体暗影豌豆；月光花 3×3 暗影赋能态觉醒整行穿透减速暗影射线（+35% 伤害）！
        if (!isOmega && !this.isShadowPowered()) {
          g.spawnProjectile(this.x + 22, this.y - 16, this.row, 'spore', this.def.damage);
          window.PVZ.Audio.sfxShoot('spore');
          return;
        }
        const beamDmg = isOmega ? this.def.damage : Math.round(this.def.damage * 1.35);
        window.PVZ.Audio.sfxShoot('ice');
        g.particles.spawnBeam(this.x + 18, this.y - 16, 1260, this.y - 16, isOmega ? '#ffd43b' : '#9c36b5');
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 10) {
            z.takeDamage(beamDmg, { bypassShield: true, chill: !isOmega });
            // 定身抗性保护：避免单株对巨人无限罚站（Boss 仅短晕 0.35s，同目标 4 秒内不重复定身）
            if (isOmega && !z.def.isVehicle && (z.stunImmuneTimer || 0) <= 0) {
              z.butterTimer = Math.max(z.butterTimer || 0, z.isBoss ? 0.35 : 0.85);
              z.stunImmuneTimer = 4.0;
            }
            g.particles.spawnHitSparks(z.x, z.y - 12, isOmega ? '#ffe066' : '#da77f2', 4);
          }
        }
        if (g.zomboss && !g.zomboss.dead && (g.zomboss.isHybrid || (g.zomboss.headDown && Math.abs(g.zomboss.targetRow - this.row) <= 1))) {
          g.zomboss.takeDamage(this.def.damage * 1.2);
        }
        return;
      }
      if (this.type === 'taco_cattail') {
        // 帝王玉米卷香蒲：冰/火/黄油三元素追踪连发！
        [0, 1, 2].forEach((m) => g.scheduleGameTask(m * 0.12, () => {
          g.spawnProjectile(this.x + 6, this.y - 22, this.row, m === 0 ? 'ice_homing' : 'homing_spine', this.def.damage, {
            homing: true, antiAir: true, chills: m === 0, butters: m === 2, golden: m === 1, speed: 540, radius: 10
          });
          window.PVZ.Audio.sfxShoot(m === 0 ? 'ice' : 'pea');
        }, this));
        g.particles.spawnMuzzleFlash(this.x + 8, this.y - 22, '#ffd43b');
        return;
      }
      if (this.type === 'laser_bean' || this.type === 'sun_bean_bomb') {
        // 穿透激光豆 / 黄金太阳神花：整行瞬发青金/黄金穿透激光！
        const isSun = this.type === 'sun_bean_bomb';
        window.PVZ.Audio.sfxShoot('ice');
        g.particles.spawnBeam(this.x + 18, this.y - 16, 1260, this.y - 16, isSun ? '#ffe066' : '#38bdf8');
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row && z.x >= this.x - 10) {
            z.takeDamage(this.def.damage, { bypassShield: true });
            g.particles.spawnHitSparks(z.x, z.y - 12, isSun ? '#ffe066' : '#74c0fc', 4);
          }
        }
        if (g.zomboss && !g.zomboss.dead && (g.zomboss.isHybrid || (g.zomboss.headDown && Math.abs(g.zomboss.targetRow - this.row) <= 1))) {
          g.zomboss.takeDamage(this.def.damage * 1.4);
        }
        return;
      }
      if (this.type === 'ultimate_rainbow_pea') {
        // 究极彩虹机枪：单轮七彩全元素风暴齐射！
        const rainbow = ['pea', 'ice', 'fire', 'bluefire', 'plasma_fire', 'cherry_pea', 'ice_homing'];
        rainbow.forEach((k, idx) => g.scheduleGameTask(idx * 0.055, () => {
          g.spawnProjectile(this.x + 26, this.y - 16 + (idx - 3) * 3, this.row, k, this.def.damage, {
            speed: 520, radius: 10.5, homing: k === 'ice_homing', antiAir: k === 'ice_homing', chills: k === 'ice' || k === 'ice_homing', startCol: this.col
          });
          if (idx % 2 === 0) window.PVZ.Audio.sfxShoot(k === 'ice' ? 'ice' : 'pea');
        }, this));
        g.particles.spawnMuzzleFlash(this.x + 28, this.y - 16, '#ffd43b');
        return;
      }
      if (this.type === 'sun_pumpkin') {
        g.spawnProjectile(this.x + 24, this.y - 16, this.row, 'spine', this.def.damage, {
          antiAir: true, startCol: this.col, speed: 520
        });
        window.PVZ.Audio.sfxShoot('pea');
        return;
      }
      if (this.type === 'cattail' || this.type === 'icecattail') {
        const isIce = this.type === 'icecattail';
        const kind = isIce ? 'ice_homing' : 'homing_spine';
        g.spawnProjectile(this.x + 6, this.y - 22, this.row, kind, this.def.damage, {
          homing: true, antiAir: true, chills: isIce, speed: 510, radius: 9
        });
        g.scheduleGameTask(0.15, () => {
          g.spawnProjectile(this.x + 6, this.y - 22, this.row, kind, this.def.damage, {
            homing: true, antiAir: true, chills: isIce, speed: 510, radius: 9
          });
          window.PVZ.Audio.sfxShoot(isIce ? 'ice' : 'pea');
        }, this);
        g.particles.spawnMuzzleFlash(this.x + 8, this.y - 22, isIce ? '#74c0fc' : '#ff8787');
        window.PVZ.Audio.sfxShoot(isIce ? 'ice' : 'pea');
        return;
      }
      if (this.type === 'wildgatling') {
        // 狂野机枪：8 颗扇形霰弹横扫五路（穿过火炬化作火墙！）
        const spreads = [-210, -145, -80, -25, 25, 80, 145, 210];
        spreads.forEach((vy) => {
          g.spawnProjectile(this.x + 26, this.y - 14, this.row, 'pea', this.def.damage, {
            speed: 470, vy, startCol: this.col
          });
        });
        g.particles.spawnMuzzleFlash(this.x + 28, this.y - 14, '#a8ff47');
        window.PVZ.Audio.sfxShoot('pea');
        return;
      }
      if (this.type === 'burgerpea') {
        // 汉堡射手：全元素三连弹幕（火球/冰豆/樱桃/肉丸）+ 概率抛黄油！
        const kinds = ['fire', 'ice', 'cherry_pea', 'meatball', 'pea'];
        for (let k = 0; k < 3; k++) {
          g.scheduleGameTask(k * 0.11, () => {
            const kind = kinds[Math.floor(Math.random() * kinds.length)];
            g.spawnProjectile(this.x + 24, this.y - 16 + (k - 1) * 5, this.row, kind, this.def.damage, {
              speed: 465, radius: kind === 'meatball' ? 12 : 10, startCol: this.col
            });
            window.PVZ.Audio.sfxShoot(kind === 'ice' ? 'ice' : 'pea');
          }, this);
        }
        g.particles.spawnMuzzleFlash(this.x + 26, this.y - 16, '#ffd43b');
        return;
      }
      if (this.type === 'firekernel' || this.type === 'fire_cabbage') {
        const target = g.findClosestZombieInRow(this.row, this.x - 10, 1280);
        const tx = target ? Math.max(this.x + 35, target.x - target.speed * 0.42) : (g.zomboss && !g.zomboss.dead ? g.zomboss.x - 36 : this.x + 360);
        const isButter = this.type === 'firekernel' && Math.random() < 0.35;
        g.spawnLobProjectile(
          this.x - 4, this.y - 24, tx, this.row,
          isButter ? 'molten_butter' : 'fire_corn',
          isButter ? 72 : this.def.damage, this.def.splashDamage || 28, false, isButter
        );
        window.PVZ.Audio.sfxMelonLob();
        return;
      }
      if (this.def.isCherryPea) {
        g.spawnProjectile(this.x + 26, this.y - 16, this.row, 'cherry_pea', this.def.damage, {
          speed: 460, radius: 10.5, startCol: this.col
        });
        g.particles.spawnMuzzleFlash(this.x + 28, this.y - 16, '#ff6b6b');
        window.PVZ.Audio.sfxShoot('pea');
        return;
      }
      if (this.type === 'icepea_double') {
        g.spawnProjectile(this.x + 26, this.y - 16, this.row, 'ice', this.def.damage, {
          startCol: this.col, freezeChance: 0.22
        });
        g.particles.spawnMuzzleFlash(this.x + 28, this.y - 16, '#74c0fc');
        window.PVZ.Audio.sfxShoot('ice');
        return;
      }
      if (this.type === 'splitpea') {
        const hasFront = g.zombies.some((z) => !z.dead && !z.charred && !z.hypnotized && !z.hasBalloon && z.digState !== 'tunnel' && z.row === this.row && z.x >= this.x - 10);
        const hasBack = g.zombies.some((z) => !z.dead && !z.charred && !z.hypnotized && !z.hasBalloon && z.digState !== 'tunnel' && z.row === this.row && z.x < this.x + 12);
        if (hasFront || (g.zomboss && !g.zomboss.dead)) {
          g.spawnProjectile(this.x + 26, this.y - 16, this.row, 'pea', this.def.damage, { startCol: this.col });
          g.particles.spawnMuzzleFlash(this.x + 28, this.y - 16, '#d8ff85');
        }
        if (hasBack) {
          g.spawnProjectile(this.x - 24, this.y - 14, this.row, 'pea', this.def.damage, { speed: -440, startCol: this.col });
          g.particles.spawnMuzzleFlash(this.x - 28, this.y - 14, '#d8ff85');
          g.scheduleGameTask((145) / 1000, () => {
            if (g.state !== 'playing' || this.dead) return;
            g.spawnProjectile(this.x - 24, this.y - 14, this.row, 'pea', this.def.damage, { speed: -440, startCol: this.col });
            window.PVZ.Audio.sfxShoot('pea');
          }, this);
        }
        window.PVZ.Audio.sfxShoot('pea');
        return;
      }
      if (this.type === 'cactus') {
        const isAir = this.cactusTall > 0.35;
        g.spawnProjectile(this.x + 24, this.y - (isAir ? 48 : 16), this.row, 'spine', this.def.damage, {
          antiAir: true,
          startCol: this.col,
          speed: 520
        });
        g.particles.spawnMuzzleFlash(this.x + 26, this.y - (isAir ? 48 : 16), '#b2f2bb');
        window.PVZ.Audio.sfxShoot('pea');
      } else if (this.type === 'cabbagepult') {
        const target = g.findClosestZombieInRow(this.row, this.x - 10, 1280);
        const tx = target ? Math.max(this.x + 35, target.x - target.speed * 0.42) : (g.zomboss && !g.zomboss.dead ? g.zomboss.x - 36 : this.x + 360);
        g.spawnLobProjectile(this.x - 6, this.y - 24, tx, this.row, 'cabbage', this.def.damage, 0, false);
        window.PVZ.Audio.sfxMelonLob();
      } else if (this.type === 'kernelpult') {
        const target = g.findClosestZombieInRow(this.row, this.x - 10, 1280);
        if (!target && !(g.zomboss && !g.zomboss.dead)) return;
        const tx = target ? Math.max(this.x + 35, target.x - target.speed * 0.42) : (g.zomboss.x - 36);
        const isButter = Math.random() < 0.28;
        g.spawnLobProjectile(
          this.x - 4,
          this.y - 24,
          tx,
          this.row,
          isButter ? 'butter' : 'kernel',
          isButter ? this.def.butterDamage : this.def.damage,
          0,
          false,
          isButter
        );
        window.PVZ.Audio.sfxMelonLob();
      } else if (this.def.isLobber) {
        const target = g.findClosestZombieInRow(this.row, this.x - 10, 1280);
        if (!target && !(g.zomboss && !g.zomboss.dead)) return;
        const tx = target ? Math.max(this.x + 35, target.x - target.speed * 0.45) : (g.zomboss.x - 36);
        const isIce = !!this.def.chills;
        g.spawnLobProjectile(
          this.x - 6,
          this.y - 24,
          tx,
          this.row,
          isIce ? 'wintermelon' : 'melon',
          this.def.damage,
          this.def.splashDamage,
          isIce
        );
        window.PVZ.Audio.sfxMelonLob();
      } else if (this.type === 'threepeater') {
        const lanes = [this.row - 1, this.row, this.row + 1].filter((r) => r >= 0 && r < g.scene.rows);
        lanes.forEach((lane) => {
          const targetY = g.cellCenter(lane, this.col).y - 16;
          g.spawnProjectile(this.x + 24, this.y - 16, lane, 'pea', this.def.damage, { targetY, startCol: this.col });
        });
        g.particles.spawnMuzzleFlash(this.x + 26, this.y - 16, '#d8ff85');
        window.PVZ.Audio.sfxShoot('pea');
      } else if (this.type === 'snowpea') {
        g.spawnProjectile(this.x + 26, this.y - 16, this.row, 'ice', this.def.damage, { startCol: this.col });
        g.particles.spawnMuzzleFlash(this.x + 28, this.y - 16, '#a5f3fc');
        window.PVZ.Audio.sfxShoot('ice');
      } else if (this.type === 'puffshroom') {
        g.spawnProjectile(this.x + 16, this.y + 8, this.row, 'spore', this.def.damage, {
          radius: 7,
          maxX: this.x + this.def.rangeCols * g.scene.cellW,
          startCol: this.col
        });
        g.particles.spawnMuzzleFlash(this.x + 20, this.y + 8, '#e599f7');
        window.PVZ.Audio.sfxShoot('spore');
      } else {
        g.spawnProjectile(this.x + 26, this.y - 16, this.row, 'pea', this.def.damage, { startCol: this.col });
        g.particles.spawnMuzzleFlash(this.x + 28, this.y - 16, '#d8ff85');
        window.PVZ.Audio.sfxShoot('pea');
      }
    }
  }

  class Zombie {
    constructor(type, row, x, game, opts = {}) {
      const def = ZOMBIES[type];
      this.id = Math.random().toString(36).slice(2);
      this.type = type;
      this.def = def;
      this.row = row;
      this.game = game;

      const center = game.cellCenter(row, 0);
      this.x = x;
      this.y = center.y + (Math.random() - 0.5) * 6;
      this.hp = def.hp * (opts.hpMult || 1);
      this.maxHp = this.hp;
      this.armorHp = (def.armorHp || 0) * (opts.hpMult || 1);
      this.maxArmorHp = this.armorHp;
      this.shieldHp = (def.shieldHp || 0) * (opts.hpMult || 1);
      this.maxShieldHp = this.shieldHp;
      this.totalMaxHp = this.maxHp + this.maxArmorHp + this.maxShieldHp;

      this.speed = def.speed * (0.94 + Math.random() * 0.12);
      this.dps = def.dps;
      this.isBoss = !!def.isBoss;
      this.inWater = game.scene.waterRows.includes(row);
      this.carriesPlantFood = !!opts.carriesPlantFood;

      this.hasPole = !!def.hasPole;
      this.vaulting = false;
      this.vaultProgress = 0;
      this.vaultStartX = 0;
      this.jumpHeight = 0;

      this.enraged = false;
      this.enragePause = 0;
      this.armLost = false;

      this.summonCooldown = type === 'dancing' ? 3.5 : 0;
      this.hasSummonedOnce = false;

      this.thrownImp = false;
      this.smashCooldown = 0;

      this.chillTimer = 0;
      this.freezeTimer = 0;
      this.butterTimer = 0;
      this.hypnotized = false;
      this.hitFlash = 0;
      this.hitRecoil = 0;
      this.stridePhase = Math.random() * Math.PI * 2;
      this.bitePhase = 0;
      this.prevStepSign = 1;
      this.eating = false;
      this.eatSoundTimer = 0;
      this.animOffset = Math.random() * 6.28;

      this.dead = false;
      this.dyingTimer = 0;
      this.dyingDuration = 0.85;
      this.headless = false;
      this.charred = false;
      this.charTimer = 0;
      // 原版 PvZ1 墓碑爬出动画：僵尸从泥土中缓缓升起，期间踢出泥块且不可移动
      this.risingDuration = opts.risingFromGrave ? 1.15 : 0;
      this.risingTimer = this.risingDuration;

      // 蹦极僵尸空降偷植物状态
      this.isBungee = !!def.isBungee;
      if (this.isBungee) {
        this.bungeeCol = opts.targetCol !== undefined ? opts.targetCol : Math.floor(Math.random() * 5);
        const tpos = game.cellCenter(row, this.bungeeCol);
        this.x = tpos.x;
        this.y = tpos.y;
        this.bungeeState = 'warning'; // warning -> drop -> hold -> ascend | bounced
        this.bungeeTimer = 1.25;
        this.jumpHeight = 460;
        this.bungeeVx = 0;
        this.bungeeVy = 0;
        this.stolenPlantType = null;
        window.PVZ.Audio.sfxBungeeYell();
      }

      // 投篮车僵尸状态
      this.isCatapult = !!def.isCatapult;
      this.basketballsLeft = this.isCatapult ? 16 : 0;
      this.catapultCooldown = 2.6;
      this.catapultRecoil = 0;

      // 气球僵尸飞行状态
      this.hasBalloon = !!def.hasBalloon;
      if (this.hasBalloon) {
        this.jumpHeight = 52;
      }

      // 矿工僵尸地下掘进与绕后状态
      this.isDigger = !!def.isDigger;
      this.hasPickaxe = !!def.hasPickaxe;
      this.digState = this.isDigger ? 'tunnel' : 'none'; // tunnel | dizzy | surface
      this.dizzyTimer = 0;
      this.walkRight = false;

      // 小丑僵尸发条八音盒自爆计时
      this.hasJackBox = !!def.hasJackBox;
      this.jackTimer = this.hasJackBox ? (4.6 + Math.random() * 5.8) : 0;
      this.jackWinding = false;
      this.jackTickAcc = 0;
      this.jackTickStep = 0;

      // 梯子僵尸金属梯盾牌状态
      this.hasLadder = !!def.hasLadder;
      this.climbedIds = new Set();

      // 杂交植物僵尸射击冷却 & 辣椒僵尸自爆开关
      this.shootCooldown = def.shootsPlants ? (1.8 + Math.random() * 1.1) : 0;
      this.jalapenoPopped = false;
      // 第五弹精英僵尸状态
      this.voidBlinked = false;
      this.frostCastTimer = def.isFrostMage ? (3.2 + Math.random() * 1.4) : 0;
      this.necroTimer = def.isNecromancer ? (4.5 + Math.random() * 1.8) : 0;
      this.discoPulseTimer = def.isCyberDisco ? 1.2 : 0;
      this.hasteBuffTimer = 0;
      this.stickyBombTimer = 0;
      this.stickyBombDamage = 0;
      this.stickyBombVoid = false;
    }

    transformToImp() {
      if (this.dead || this.def.isVehicle) return;
      const g = this.game;
      g.particles.spawnRing(this.x, this.y, 76, '#a8ff47', 6);
      g.particles.spawnBurst(this.x, this.y - 16, ['#a8ff47', '#da77f2', '#ffe066'], 20, { speedMax: 190 });
      g.particles.spawnPopup(this.x, this.y - 54, '🍐 变身脆弱小鬼!', '#a8ff47', 1.2);
      const impDef = ZOMBIES.imp;
      this.type = 'imp';
      this.def = impDef;
      this.hp = 120;
      this.maxHp = 120;
      this.armorHp = 0;
      this.maxArmorHp = 0;
      this.shieldHp = 0;
      this.maxShieldHp = 0;
      this.isBoss = false;
      this.hasBalloon = false;
      this.jumpHeight = 0;
      this.speed = impDef.speed;
      this.dps = impDef.dps;
      window.PVZ.Audio.sfxHypno();
    }

    popBalloon() {
      if (!this.hasBalloon) return;
      this.hasBalloon = false;
      this.jumpHeight = 0;
      window.PVZ.Audio.sfxBalloonPop();
      this.game.particles.spawnBurst(this.x, this.y - 68, ['#ff6b6b', '#e03131', '#ffa8a8', '#ffffff'], 16, { speedMax: 190 });
      this.game.particles.spawnPopup(this.x, this.y - 78, '🎈 啪! 扎爆气球!', '#ff8787', 1.15);
      if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(this.game, 'anti_air');
    }

    takeDamage(amount, opts = {}) {
      if (this.dead || this.charred || this.dyingTimer > 0) return;
      this.hitFlash = 0.1;
      // 受击轻微仰头反馈（绝不篡改 x 坐标，彻底消除高频射击下僵尸原地抽搐抖动！）
      if (!opts.silent && !this.def.isVehicle) {
        this.hitRecoil = Math.min(0.65, this.hitRecoil + 0.35);
      }
      const g = this.game;

      if (opts.unfreeze) {
        if (this.freezeTimer > 0) {
          g.particles.spawnBurst(this.x, this.y - 12, ['#ffffff', '#e7f5ff', '#dee2e6'], 8, { speedMax: 95, lift: 70, gravity: -40 });
        }
        this.chillTimer = 0;
        this.freezeTimer = 0;
      }

      let remaining = amount;
      let hitArmorType = null;
      let shieldBlocked = false;

      if (this.shieldHp > 0 && !opts.bypassShield) {
        const prevShieldRatio = this.maxShieldHp > 0 ? (this.shieldHp / this.maxShieldHp) : 1;
        hitArmorType = this.def.shieldType;
        // 激光护盾机甲：正面非穿透子弹受 50% 能量盾减伤！
        if (hitArmorType === 'energy') {
          remaining = Math.max(1, Math.round(remaining * 0.5));
          g.particles.spawnHitSparks(this.x - 16, this.y - 16, '#38bdf8', 3);
        }
        const absorbed = Math.min(this.shieldHp, remaining);
        this.shieldHp -= absorbed;
        remaining -= absorbed;
        if (remaining <= 0 && (hitArmorType === 'door' || hitArmorType === 'ladder' || hitArmorType === 'newspaper')) {
          shieldBlocked = true;
        }
        if (this.shieldHp > 0 && this.maxShieldHp > 0) {
          const newRatio = this.shieldHp / this.maxShieldHp;
          if ((prevShieldRatio >= 0.66 && newRatio < 0.66) || (prevShieldRatio >= 0.33 && newRatio < 0.33)) {
            const chipCols = hitArmorType === 'newspaper' ? ['#f8f9fa', '#dee2e6'] : ['#ced4da', '#868e96', '#ffe066'];
            g.particles.spawnBurst(this.x - 16, this.y - 12, chipCols, 7, { speedMax: 120, lift: 60, shape: 'rect' });
          }
        }

        if (this.shieldHp <= 0) {
          if (hitArmorType === 'energy') {
            g.particles.spawnRing(this.x, this.y - 14, 72, '#38bdf8', 6);
            g.particles.spawnPopup(this.x, this.y - 56, '🛡️ 能量盾击破!', '#74c0fc', 1.1);
          } else if (hitArmorType === 'door') {
            g.particles.spawnDebris(this.x - 16, this.y - 12, this.y + 32, 'door');
            window.PVZ.Audio.sfxArmorBreak('door');
          } else if (hitArmorType === 'ladder') {
            this.hasLadder = false;
            g.particles.spawnDebris(this.x - 16, this.y - 12, this.y + 32, 'ladder');
            window.PVZ.Audio.sfxArmorBreak('ladder');
          } else {
            g.particles.spawnDebris(this.x - 18, this.y - 14, this.y + 32, 'paper');
            g.particles.spawnBurst(this.x - 16, this.y - 10, ['#f8f9fa', '#dee2e6'], 14, { shape: 'rect' });
            window.PVZ.Audio.sfxArmorBreak('paper');
          }
          if (this.type === 'newspaper') {
            this.enraged = true;
            this.enragePause = 0.52;
            this.speed = this.def.enragedSpeed;
            this.dps = this.def.enragedDps;
            window.PVZ.Audio.sfxEnrage();
            g.particles.spawnPopup(this.x, this.y - 58, '?! 狂暴!', '#ff4d4d', 1.2);
          }
        }
      }

      // 原版 PvZ1 寒冰边界：完整铁门/铁梯/报纸挡住直射寒冰豌豆时不附加减速（穿透/抛投/寒冰菇可绕过）
      if (opts.chill && !opts.unfreeze && !this.def.isVehicle && !shieldBlocked) {
        this.chillTimer = Math.max(this.chillTimer || 0, 10.0);
      }

      if (remaining > 0 && this.armorHp > 0 && !opts.char) {
        const prevArmorRatio = this.maxArmorHp > 0 ? (this.armorHp / this.maxArmorHp) : 1;
        hitArmorType = this.def.armorType;
        const absorbed = Math.min(this.armorHp, remaining);
        this.armorHp -= absorbed;
        remaining -= absorbed;
        if (this.armorHp > 0 && this.maxArmorHp > 0) {
          const newRatio = this.armorHp / this.maxArmorHp;
          if ((prevArmorRatio >= 0.66 && newRatio < 0.66) || (prevArmorRatio >= 0.33 && newRatio < 0.33)) {
            const chipCols = hitArmorType === 'cone' ? ['#fd7e14', '#ffa94d'] : hitArmorType === 'helmet' ? ['#c92a2a', '#f8f9fa'] : ['#ced4da', '#868e96'];
            g.particles.spawnBurst(this.x, this.y - 38, chipCols, 7, { speedMax: 120, lift: 75, shape: 'rect' });
          }
        }
        if (this.armorHp <= 0) {
          g.particles.spawnDebris(this.x, this.y - 38, this.y + 32, this.def.armorType);
          window.PVZ.Audio.sfxArmorBreak(this.def.armorType || 'cone');
        }
      }

      if (remaining > 0) {
        this.hp -= remaining;
      }
      if (g && g.recordDamage) {
        g.recordDamage(Math.min(amount, 2500), this.x, this.y - 38, !!opts.char);
      }

      if (!opts.silent) {
        const sfxMaterial = hitArmorType || (this.def.isVehicle ? 'vehicle' : null);
        window.PVZ.Audio.sfxHit(sfxMaterial, opts.hitElement || null);
      }

      // 半血断臂物理掉落效果
      if (!this.armLost && !this.def.isVehicle && !this.isBoss && this.hp > 0 && this.hp < this.maxHp * 0.5) {
        this.armLost = true;
        g.particles.spawnDebris(this.x - 14, this.y - 10, this.y + 32, 'arm');
        g.particles.spawnBurst(this.x - 12, this.y - 8, ['#8fa876', '#5e4c3e', '#d8e2dc'], 6, { speedMax: 85, lift: 40 });
        window.PVZ.Audio.sfxArmorBreak('arm');
      }

      // 虚空行者僵尸：血量首次跌破 55% 瞬间向左侧虚空闪现 165px！
      if (this.def.isVoidWalker && !this.voidBlinked && !this.hypnotized && this.butterTimer <= 0 && this.freezeTimer <= 0 && this.hp > 0 && this.hp < this.maxHp * 0.55) {
        this.voidBlinked = true;
        const oldX = this.x;
        this.x = Math.max(g.scene.gridLeft + 50, this.x - 165);
        g.particles.spawnRing(oldX, this.y - 16, 68, '#ae3ec9', 6);
        g.particles.spawnRing(this.x, this.y - 16, 78, '#e599f7', 7);
        g.particles.spawnBeam(oldX, this.y - 18, this.x, this.y - 18, '#ae3ec9');
        g.particles.spawnPopup(this.x, this.y - 58, '🌌 虚空闪现!!', '#e599f7', 1.2);
        if (window.PVZ.Audio.sfxVoidRift) window.PVZ.Audio.sfxVoidRift();
        else window.PVZ.Audio.sfxHypno();
      }

      // 巨人僵尸半血投掷小鬼（红眼巨人 & 黄金财神巨人连扔 2 只高速小鬼！）
      if (this.isBoss && !this.thrownImp && this.hp > 0 && this.hp < this.maxHp * 0.52) {
        this.thrownImp = true;
        const impCount = (this.type === 'red_gargantuar' || this.type === 'golden_gargantuar') ? 2 : 1;
        for (let k = 0; k < impCount; k++) {
          const landX = Math.max(g.scene.gridLeft + g.scene.cellW * 1.4, this.x - g.scene.cellW * (3.2 + k * 0.65));
          const imp = new Zombie('imp', this.row, landX, g);
          imp.jumpHeight = 85;
          g.zombies.push(imp);
        }
        g.particles.spawnBurst(this.x, this.y - 45, ['#b5cc9b', '#ffd43b'], 14);
        g.particles.spawnPopup(this.x, this.y - 82, impCount > 1 ? '👹 红眼连扔双小鬼!!' : '投掷小鬼!!', '#ffa94d', 1.25);
        window.PVZ.Audio.sfxVault();
      }

      if (this.hp <= 0) {
        if (opts.char) {
          this.charred = true;
          this.charTimer = 1.05;
          this.onDeathDrop();
        } else {
          this.instantKill('normal');
        }
      }
    }

    instantKill(reason = 'normal') {
      if (this.dead || this.dyingTimer > 0) return;
      this.onDeathDrop();
      if (reason === 'eaten') {
        this.dead = true;
      } else if (reason === 'normal' && !this.def.isVehicle) {
        // 经典 PvZ 两段式死亡：掉头 -> 无头身躯踉跄走两步 -> 扑通倒地！
        this.dyingTimer = 0.88;
        this.dyingDuration = 0.88;
        this.headless = !this.isBoss;
        this.eating = false;
        if (this.freezeTimer > 0) {
          this.game.particles.spawnBurst(this.x, this.y - 18, ['#e7f5ff', '#74c0fc', '#339af0'], 22, { speedMax: 210, shape: 'rect' });
        }
        if (this.inWater && !this.hasBalloon) {
          this.game.particles.spawnRing(this.x, this.y + 18, 44, '#a5f3fc', 4);
          this.game.particles.spawnBurst(this.x, this.y + 14, ['#e7f5ff', '#74c0fc', '#38bdf8'], 14, { speedMax: 150, lift: 90 });
        }
        this.game.particles.spawnDebris(this.x, this.y - 44, this.y + 30, 'head');
        this.game.particles.spawnBurst(this.x, this.y - 24, ['#8fa876', '#5e4c3e', '#b5cc9b'], 10, { shape: 'rect' });
        window.PVZ.Audio.sfxArmorBreak('head');
      } else {
        this.dead = true;
        if (this.def.isVehicle) {
          this.game.particles.spawnBurst(this.x, this.y - 12, ['#ff922b', '#dee2e6', '#e03131', '#74c0fc'], 26, { speedMax: 240 });
        }
      }
    }

    onDeathDrop() {
      const g = this.game;
      g.kills++;
      g.score += this.def.score || 100;
      g.save.totalKills = (g.save.totalKills || 0) + 1;
      if (this.type === 'red_gargantuar' && window.PVZ.Achievements) {
        window.PVZ.Achievements.unlock(g, 'red_garg_slayer');
      }
      if (this.type === 'obsidian_garg') {
        for (let k = 0; k < 2; k++) g.spawnCoin(this.x + (k - 0.5) * 26, this.y - 12, 'diamond');
        g.particles.spawnPopup(this.x, this.y - 68, '🗿 击破黑曜石泰坦巨人! +2 钻石!!', '#e599f7', 1.5);
        if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'obsidian_slayer');
      }
      if (this.type === 'golden_gargantuar') {
        for (let k = 0; k < 3; k++) g.spawnCoin(this.x + (k - 1) * 26, this.y - 12, 'diamond');
        for (let k = 0; k < 8; k++) g.spawnSun(this.x + (Math.random() - 0.5) * 90, this.y - 18, 25, true, false);
        g.particles.spawnPopup(this.x, this.y - 68, '👑 击杀财神巨人! 狂爆 3 钻石 + 200☀️!!', '#ffe066', 1.55);
        if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'gold_garg_slayer');
      }
      if (window.PVZ.Achievements) window.PVZ.Achievements.checkMilestones(g);
      if (this.carriesPlantFood) {
        this.carriesPlantFood = false;
        g.spawnPlantFoodDrop(this.x, this.y - 10);
      }
      // 掉落银币 / 金币 / 钻石
      const luckyLvl = g.save.upgrades.luckyCoins || 0;
      const dropChance = this.isBoss || this.def.isVehicle || this.type === 'dancing'
        ? 1.0
        : (0.24 + luckyLvl * 0.14);
      if (Math.random() < dropChance) {
        const coinKind = this.isBoss
          ? 'diamond'
          : (this.def.isVehicle || this.type === 'football' || this.type === 'dancing' || Math.random() < 0.25 + luckyLvl * 0.1)
            ? 'gold'
            : 'silver';
        g.spawnCoin(this.x, this.y - 8, coinKind);
      }

      // 盲盒僵尸阵亡当场开盒：爆出随机僵尸惊喜 或 钻石阳光超级大奖！
      if (this.type === 'blindbox' && !this.blindBoxOpened) {
        this.blindBoxOpened = true;
        const roll = Math.random();
        window.PVZ.Audio.sfxMysteryOpen(roll < 0.28);
        g.particles.spawnRing(this.x, this.y - 12, 84, '#ffd43b', 7);
        g.particles.spawnBurst(this.x, this.y - 12, ['#ffd43b', '#ae3ec9', '#ffffff'], 22, { speedMax: 220 });
        if (roll < 0.28) {
          g.spawnCoin(this.x, this.y - 14, 'diamond');
          for (let k = 0; k < 4; k++) g.spawnSun(this.x + (Math.random() - 0.5) * 60, this.y - 16, 25, true, false);
          g.particles.spawnPopup(this.x, this.y - 54, '🎁 盲盒开出钻石 +100☀️大奖!!', '#ffe066', 1.35);
        } else if (roll < 0.55) {
          for (let k = 0; k < 2; k++) g.zombies.push(new Zombie('imp', this.row, this.x + k * 24, g));
          g.particles.spawnPopup(this.x, this.y - 54, '🎁 盲盒跳出双小鬼!', '#ff8787', 1.2);
        } else if (roll < 0.78) {
          g.zombies.push(new Zombie('jackbox', this.row, this.x, g));
          g.particles.spawnPopup(this.x, this.y - 54, '🎁 盲盒开出小丑僵尸!!', '#ff6b6b', 1.25);
        } else if (roll < 0.92) {
          g.zombies.push(new Zombie('football', this.row, this.x, g));
          g.particles.spawnPopup(this.x, this.y - 54, '🎁 盲盒开出橄榄球!!', '#ff8787', 1.25);
        } else {
          g.zombies.push(new Zombie('gargantuar', this.row, this.x, g));
          g.particles.spawnPopup(this.x, this.y - 54, '🎁 盲盒爆出巨人僵尸!!', '#ff4d2e', 1.4);
        }
      }
    }

    hypnotize(superBoost = false) {
      this.hypnotized = true;
      this.hasPole = false;
      this.eating = false;
      if (superBoost) {
        this.hp = Math.max(this.hp, 1200);
        this.maxHp = this.hp;
        this.dps = 240;
      }
      window.PVZ.Audio.sfxHypno();
      this.game.particles.spawnRing(this.x, this.y, 68, '#f783ac', 6);
      this.game.particles.spawnPopup(this.x, this.y - 54, '😵 策反倒戈!', '#f783ac', 1.2);
    }

    update(dt) {
      if (this.dead) return;
      const g = this.game;
      if (this.dyingTimer > 0) {
        this.dyingTimer -= dt;
        const progress = 1 - this.dyingTimer / (this.dyingDuration || 0.88);
        // 前 45% 无头踉跄走两步，随后扑通扑倒并激起尘土
        if (progress < 0.45) {
          this.stridePhase += dt * 5.2;
          this.x -= (this.hypnotized ? -1 : 1) * this.speed * 0.55 * dt;
        } else if (progress >= 0.45 && progress - dt / 0.88 < 0.45) {
          this.game.particles.spawnBurst(this.x - 14, this.y + 28, ['#c9b99b', '#73a848'], 8, { speedMax: 75, lift: 35 });
        }
        if (this.dyingTimer <= 0) this.dead = true;
        return;
      }
      if (this.charred) {
        this.charTimer -= dt;
        if (this.charTimer < 0.52 && Math.random() < dt * 16) {
          g.particles.spawnBurst(this.x + (Math.random() - 0.5) * 26, this.y - 10 + (Math.random() - 0.5) * 32, ['#212529', '#495057', '#868e96'], 1, {
            speedMin: 12, speedMax: 45, gravity: 55, sizeMin: 2.5, sizeMax: 5.5, shape: 'rect', lifeMax: 0.45
          });
        }
        if (this.charTimer <= 0) this.dead = true;
        return;
      }
      if (this.risingTimer > 0) {
        this.risingTimer = Math.max(0, this.risingTimer - dt);
        if (Math.random() < dt * 16) {
          g.particles.spawnBurst(this.x + (Math.random() - 0.5) * 26, this.y + 24, ['#5c3c22', '#7a5230', '#868e96'], 2, { speedMax: 75, lift: 70 });
        }
        return;
      }

      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.hitRecoil > 0) this.hitRecoil = Math.max(0, this.hitRecoil - dt * 5.2);
      if (this.chillTimer > 0) this.chillTimer -= dt;
      if (this.freezeTimer > 0) this.freezeTimer -= dt;
      if (this.butterTimer > 0) this.butterTimer -= dt;
      if (this.stunImmuneTimer > 0) this.stunImmuneTimer -= dt;
      if (this.smashCooldown > 0) this.smashCooldown -= dt;
      if (this.hasteBuffTimer > 0) this.hasteBuffTimer -= dt;
      // 黏弹糯米定时引爆倒计时！
      if (this.stickyBombTimer > 0) {
        this.stickyBombTimer -= dt;
        if (this.stickyBombTimer <= 0) {
          const isVoid = !!this.stickyBombVoid;
          const boom = this.stickyBombDamage || 160;
          window.PVZ.Audio.sfxExplosion(false);
          g.particles.spawnRing(this.x, this.y - 12, isVoid ? 145 : 108, isVoid ? '#ae3ec9' : '#fff3bf', isVoid ? 9 : 6);
          g.particles.spawnBurst(this.x, this.y - 12, isVoid ? ['#ae3ec9', '#e599f7', '#74c0fc'] : ['#fff3bf', '#ffd43b', '#ff922b'], 22, { speedMax: 230 });
          for (const o of g.zombies) {
            if (!o.dead && !o.charred && !o.hypnotized && Math.abs(o.row - this.row) <= 1 && Math.abs(o.x - this.x) < (isVoid ? 145 : 108)) {
              o.takeDamage(boom, { bypassShield: true, silent: o !== this });
            }
          }
          if (g.zomboss && !g.zomboss.dead && Math.abs(g.zomboss.x - this.x) < 180) g.zomboss.takeDamage(boom);
        }
      }
      // 毒影菇永久穿甲剧毒持续扣本体血！
      if ((this.poisonTimer || 0) > 0) {
        this.poisonTimer -= dt;
        this.hp -= 42 * dt;
        if (Math.random() < dt * 4) g.particles.spawnBurst(this.x, this.y - 24, ['#ae3ec9', '#da77f2'], 1, { speedMax: 45, lift: 40 });
        if (this.hp <= 0) { this.instantKill('normal'); return; }
      }

      if (!this.vaulting && !this.hasBalloon && this.jumpHeight > 0) {
        this.jumpHeight = Math.max(0, this.jumpHeight - dt * 190);
      }

      // 气球僵尸 & 武装飞艇低空飞行逻辑：飞艇悬高适中不挡上一路，沿途空投小鬼！
      if (this.hasBalloon) {
        const baseHover = this.type === 'cattail_balloon' ? 24 : 36;
        this.jumpHeight = baseHover + Math.sin(g.time * 3.4 + this.animOffset) * 4.5;
        const slow = this.chillTimer > 0 ? 0.5 : 1.0;
        this.x -= this.speed * slow * dt;
        if (this.type === 'cattail_balloon' && this.x < 1020 && this.x > 340) {
          this.airDropTimer = (this.airDropTimer || 4.8) - dt * slow;
          if (this.airDropTimer <= 0) {
            this.airDropTimer = 6.2;
            const imp = new Zombie('imp', this.row, this.x, g);
            imp.jumpHeight = 55;
            g.zombies.push(imp);
            g.particles.spawnPopup(this.x, this.y - 78, '🚁 飞艇空投小鬼!', '#ff8787', 1.05);
          }
        }
        this.checkMowerAndHouse();
        return;
      }

      // 矿工僵尸地下掘进 -> 左侧破土晕眩 -> 转身向右倒着啃后排！
      if (this.digState === 'tunnel') {
        const mBounds = g.getRowMetrics(this.row);
        this.x -= (this.def.digSpeed || 54) * dt;
        if (Math.random() < dt * 14) {
          g.particles.spawnBurst(this.x, this.y + 24, ['#7a5230', '#5c3c22', '#b5895a'], 2, { speedMax: 70, lift: 55 });
        }
        if (this.x <= mBounds.xLeft + mBounds.cellW * 0.42) {
          this.digState = 'dizzy';
          this.dizzyTimer = 1.25;
          this.walkRight = true;
          window.PVZ.Audio.sfxDigTunnel();
          g.particles.spawnBurst(this.x, this.y + 18, ['#7a5230', '#5c3c22', '#e3b886'], 20, { speedMax: 160, lift: 120 });
          g.particles.spawnPopup(this.x, this.y - 46, '⛏️ 矿工钻出绕后!', '#ffd43b', 1.15);
        }
        return;
      }
      if (this.digState === 'dizzy') {
        this.dizzyTimer -= dt;
        if (this.dizzyTimer <= 0) this.digState = 'surface';
        return;
      }
      if (this.walkRight) {
        const slowFactorR = (this.chillTimer > 0 ? (this.def.isObsidianGarg ? 0.82 : 0.5) : 1.0) * (this.hasteBuffTimer > 0 ? 1.28 : 1.0);
        const col = g.xToCol(this.row, this.x);
        let backTarget = null;
        if (col >= 0 && col < g.scene.cols) {
          const tile = g.getTile(this.row, col);
          const cand = (tile.armor && !tile.armor.dead) ? tile.armor : (tile.plant || tile.carrier);
          if (cand && !cand.dead && !cand.def.instant && !cand.def.untargetable && Math.abs(this.x - cand.x) < 46) {
            backTarget = cand;
          }
        }
        if (backTarget) {
          this.eating = true;
          this.bitePhase += dt * slowFactorR * 8.5;
          backTarget.takeDamage(this.dps * slowFactorR * dt, this);
          this.eatSoundTimer -= dt;
          if (this.eatSoundTimer <= 0) {
            this.eatSoundTimer = 0.52;
            window.PVZ.Audio.sfxChomp();
            g.particles.spawnBurst(backTarget.x - 8, backTarget.y - 6, ['#8ce959', '#4fa828'], 4, { shape: 'leaf' });
          }
        } else {
          this.eating = false;
          const rRate = Math.max(1.8, Math.min(6.8, this.speed * 0.185));
          this.stridePhase += dt * slowFactorR * rRate;
          const stepMult = 0.90 + 0.16 * Math.abs(Math.sin(this.stridePhase));
          this.x += this.speed * slowFactorR * stepMult * dt;
          if (this.x > 1250) this.dead = true;
        }
        return;
      }

      // 被寒冰菇冰封或黄油定身期间无法移动与啃咬
      if (this.freezeTimer > 0 || this.butterTimer > 0) {
        this.eating = false;
        return;
      }

      const slowFactor = (this.chillTimer > 0 ? (this.def.isObsidianGarg ? 0.82 : 0.5) : 1.0) * (this.hasteBuffTimer > 0 ? 1.28 : 1.0);

      // 被魅惑的友军僵尸：向右推进并撕咬同行的敌方僵尸！
      if (this.hypnotized) {
        let foe = null;
        for (const other of g.zombies) {
          if (other !== this && !other.dead && !other.charred && !other.hypnotized && other.row === this.row && Math.abs(other.x - this.x) < 42) {
            foe = other;
            break;
          }
        }
        if (foe) {
          this.eating = true;
          this.bitePhase += dt * slowFactor * 8.5;
          foe.takeDamage(this.dps * slowFactor * dt, { silent: true });
          this.takeDamage(foe.dps * 0.45 * dt, { silent: true });
        } else {
          this.eating = false;
          const hRate = Math.max(1.8, Math.min(6.8, this.speed * 0.185));
          this.stridePhase += dt * slowFactor * hRate;
          const stepMult = 0.90 + 0.16 * Math.abs(Math.sin(this.stridePhase));
          this.x += this.speed * slowFactor * stepMult * dt;
          if (this.x > 1300) this.dead = true;
        }
        return;
      }

      if (this.enragePause > 0) {
        this.enragePause -= dt;
        return;
      }

      // 我是僵尸模式：停在脑盘前咀嚼大脑（带节拍啃食反馈与大脑残缺动画！）
      if (this.eatingBrain && g.mode === 'izombie') {
        const br = g.brains[this.row];
        if (!br || br.eaten) {
          this.eatingBrain = false;
          this.dead = true;
          return;
        }
        this.eating = true;
        this.bitePhase += dt * slowFactor * 9.5;
        br.hp = Math.max(0, (br.hp !== undefined ? br.hp : 100) - 95 * slowFactor * dt);
        br.bitePulse = 0.22;
        this.eatSoundTimer -= dt;
        if (this.eatSoundTimer <= 0) {
          this.eatSoundTimer = 0.34;
          window.PVZ.Audio.sfxChomp();
          g.particles.spawnBurst(br.x + 4, br.y - 4, ['#ffc9de', '#f06595', '#f783ac'], 6, { speedMax: 115, lift: 55 });
        }
        if (br.hp <= 0) {
          this.eatingBrain = false;
          g.eatBrain(this.row, this.x, this.y);
          this.dead = true;
        }
        return;
      }

      // 蹦极僵尸独立状态机：预警红靶 -> 空降 -> 保护伞反制或抓植物升空！
      if (this.isBungee) {
        if (this.bungeeState === 'warning') {
          this.bungeeTimer -= dt;
          if (this.bungeeTimer <= 0) {
            this.bungeeState = 'drop';
          }
        } else if (this.bungeeState === 'drop') {
          this.jumpHeight = Math.max(0, this.jumpHeight - dt * 640);
          if (this.jumpHeight <= 0) {
            const umbrella = g.findUmbrellaProtecting ? g.findUmbrellaProtecting(this.row, this.bungeeCol) : null;
            if (umbrella && g.mode !== 'izombie') {
              umbrella.umbrellaBounce = 1.0;
              window.PVZ.Audio.sfxUmbrellaBounce();
              if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'anti_air');
              g.particles.spawnRing(umbrella.x, umbrella.y - 16, 110, '#8ce959', 8);
              g.particles.spawnPopup(this.x, this.y - 54, '☂️ BOING!! 弹飞!', '#a8ff47', 1.3);
              this.bungeeState = 'bounced';
              this.bungeeVx = 260;
              this.bungeeVy = 540;
              this.bungeeTimer = 0.85;
            } else {
              this.bungeeState = 'hold';
              this.bungeeTimer = 0.65;
              const tile = g.getTile(this.row, this.bungeeCol);
              const victim = tile && (tile.plant || tile.carrier);
              if (victim && !victim.dead && !victim.def.instant) {
                this.stolenPlantType = victim.type;
                victim.takeDamage(9999, null, { stolenByBungee: true });
                g.particles.spawnPopup(this.x, this.y - 46, '😱 植物被偷走!', '#ff6b6b', 1.15);
              }
            }
          }
        } else if (this.bungeeState === 'hold') {
          this.bungeeTimer -= dt;
          if (this.bungeeTimer <= 0) this.bungeeState = 'ascend';
        } else if (this.bungeeState === 'ascend') {
          this.jumpHeight += dt * 520;
          if (this.jumpHeight > 540) this.dead = true;
        } else if (this.bungeeState === 'bounced') {
          this.x += this.bungeeVx * dt;
          this.jumpHeight += this.bungeeVy * dt;
          this.bungeeTimer -= dt;
          if (this.bungeeTimer <= 0) {
            this.onDeathDrop();
            this.dead = true;
          }
        }
        return;
      }

      // 撑杆跳空中过程
      if (this.vaulting) {
        this.vaultProgress += dt * 1.45;
        const t = Math.min(1, this.vaultProgress);
        this.x = this.vaultStartX - t * (g.scene.cellW * 1.15);
        this.jumpHeight = Math.sin(t * Math.PI) * 88;
        if (t >= 1) {
          this.vaulting = false;
          this.hasPole = false;
          this.jumpHeight = 0;
          this.speed = this.def.walkSpeed || 20;
        }
        return;
      }

      // 冰车 / 投篮车载具逻辑
      if (this.def.isVehicle) {
        if (this.isCatapult) {
          if (this.catapultRecoil > 0) this.catapultRecoil = Math.max(0, this.catapultRecoil - dt * 3);
          const stopX = g.getRowMetrics(this.row).xRight - g.getRowMetrics(this.row).cellW * 1.1;
          const leftmost = g.findLeftmostPlantInRow ? g.findLeftmostPlantInRow(this.row) : null;
          if (this.x <= stopX && this.basketballsLeft > 0 && leftmost) {
            this.catapultCooldown -= dt * slowFactor;
            if (this.catapultCooldown <= 0) {
              this.catapultCooldown = 3.1;
              this.basketballsLeft--;
              this.catapultRecoil = 1.0;
              window.PVZ.Audio.sfxBasketball();
              g.spawnEnemyBasketball(this.x - 10, this.y - 36, leftmost.x, this.row, leftmost.col);
            }
            if (g.scene.isRoof) this.y = g.getRoofY(this.row, this.x);
            return;
          }
          // 篮球投光后向前碾压！
          const col = g.xToCol(this.row, this.x - 16);
          if (col >= 0 && col < g.scene.cols) {
            const tile = g.getTile(this.row, col);
            const target = tile.plant || tile.carrier;
            if (target && !target.dead && !target.def.instant && Math.abs(this.x - target.x) < 48) {
              if (target.def.popsZomboni) {
                this.takeDamage(9999, { bypassShield: true, char: true });
                target.dead = true;
                return;
              }
              target.takeDamage(9999);
              g.shake(0.18, 5);
            }
          }
          this.x -= this.speed * slowFactor * dt;
          if (g.scene.isRoof) this.y = g.getRoofY(this.row, this.x);
          this.checkMowerAndHouse();
          return;
        }
        const trail = g.iceTrails[this.row];
        if (trail) {
          trail.minX = Math.min(trail.minX, this.x + 12);
          trail.timer = 26;
        }
        if (Math.random() < dt * 8) {
          g.particles.spawnBurst(this.x + 30, this.y - 42, ['#dee2e6', '#adb5bd'], 1, { speedMax: 45, lift: 75, gravity: -30 });
        }
        const col = g.xToCol(this.row, this.x - 16);
        if (col >= 0 && col < g.scene.cols) {
          const tile = g.getTile(this.row, col);
          const target = g.getTileTopPlant(tile, true);
          if (target && !target.dead && !target.def.instant && Math.abs(this.x - target.x) < 48) {
            if (target.def.popsZomboni) {
              this.takeDamage(9999, { bypassShield: true, char: true });
              // 地刺类按 vehicleCharges 扣次数；万血玄钢坚果/究极战神仅受 1800 碰撞伤绝不自毁！
              if (target.def.untargetable) {
                target.vehicleCharges = (target.vehicleCharges || 1) - 1;
                if (target.vehicleCharges <= 0) target.dead = true;
              } else {
                target.takeDamage(1800, this);
              }
              g.shake(0.35, 10);
              window.PVZ.Audio.sfxExplosion(false);
              g.particles.spawnRing(this.x, this.y, 88, '#74c0fc', 9);
              g.particles.spawnPopup(this.x, this.y - 48, '💥 爆胎反杀冰车!!', '#ffd43b', 1.35);
              return;
            } else {
              target.takeDamage(9999);
              g.shake(0.18, 5);
            }
          }
        }
        this.x -= this.speed * slowFactor * dt;
        this.checkMowerAndHouse();
        return;
      }

      // 冰车巨人：边推冰车铺设寒冰道路边像巨人一样狂暴推进！
      if (this.type === 'icecar_garg') {
        const trail = g.iceTrails[this.row];
        if (trail) {
          trail.minX = Math.min(trail.minX, this.x + 14);
          trail.timer = 22;
        }
      }

      // 豌豆头/机枪头/寒冰射手头僵尸：周期性向左发射敌方子弹（寒冰头射冰豆！）
      if (this.def.shootsPlants && !this.hypnotized && this.x < 1140 && this.x > 260) {
        this.shootCooldown -= dt * slowFactor;
        if (this.shootCooldown <= 0) {
          const isIceZ = this.def.shootsPlants === 'ice';
          this.shootCooldown = this.def.shootsPlants === 'gatling' ? 2.4 : 2.2;
          const burst = this.def.shootsPlants === 'gatling' ? 4 : 1;
          for (let b = 0; b < burst; b++) {
            g.scheduleGameTask(b * 0.125, () => {
              if (this.dead || this.dyingTimer > 0 || this.freezeTimer > 0) return;
              g.spawnProjectile(this.x - 24, this.y - 26, this.row, isIceZ ? 'ice' : 'enemy_pea', isIceZ ? 24 : 22, {
                speed: -340, isEnemyProj: true, chills: isIceZ, radius: 8
              });
              window.PVZ.Audio.sfxShoot(isIceZ ? 'ice' : 'pea');
            }, this);
          }
        }
      }

      // 樱桃炸弹头僵尸：检测到周围 1.3 格有植物或残血 (<28%) 时才引爆，绝不原地空炸！
      if (this.type === 'cherry_zombie' && !this.jalapenoPopped && !this.hypnotized && this.x < 1050) {
        const hasNearPlant = g.plants.some((pl) => !pl.dead && !pl.def.instant && Math.abs(pl.row - this.row) <= 1 && Math.abs(pl.x - this.x) < 120);
        if (hasNearPlant || this.hp < this.maxHp * 0.28) {
          this.jalapenoPopped = true;
          this.dead = true;
          window.PVZ.Audio.sfxExplosion(true);
          g.shake(0.45, 13);
          g.particles.spawnRing(this.x, this.y, 170, '#ff4d2e', 12);
          g.particles.spawnBurst(this.x, this.y, ['#ff4d2e', '#ffd43b', '#ff8787'], 38, { speedMax: 290 });
          g.particles.spawnPopup(this.x, this.y - 46, '🍒 樱桃僵尸自爆 3×3!!', '#ff4d2e', 1.45);
          for (const pl of g.plants) {
            if (!pl.dead && !pl.def.instant && Math.abs(pl.row - this.row) <= 1 && Math.abs(pl.x - this.x) < 145) pl.takeDamage(900);
          }
          return;
        }
      }

      // 火爆辣椒僵尸：检测到同排前方有植物或残血 (<28%) 时引爆整行烈焰！
      if (this.type === 'jalapenozombie' && !this.jalapenoPopped && !this.hypnotized && this.x < 1050) {
        const hasFrontPlant = g.plants.some((pl) => !pl.dead && !pl.def.instant && pl.row === this.row && pl.x <= this.x + 25 && pl.x >= this.x - 135);
        if (hasFrontPlant || this.hp < this.maxHp * 0.28) {
          this.jalapenoPopped = true;
          this.dead = true;
          window.PVZ.Audio.sfxJalapeno();
          g.shake(0.42, 12);
          g.particles.spawnFireLane(this.y, g.scene.gridLeft, this.x + 60);
          g.particles.spawnPopup(this.x, this.y - 46, '🌶️ 辣椒僵尸自爆烧路!!', '#ff4d2e', 1.45);
          for (const pl of g.plants) {
            if (!pl.dead && !pl.def.instant && pl.row === this.row && pl.x <= this.x + 30) {
              pl.takeDamage(900);
            }
          }
          return;
        }
      }

      // 小丑僵尸八音盒倒计时与 3×3 惊吓自爆！
      if (this.hasJackBox && !this.hypnotized && this.x < 985) {
        this.jackTimer -= dt * slowFactor;
        if (this.jackTimer <= 2.3 && !this.jackWinding) {
          this.jackWinding = true;
          g.particles.spawnPopup(this.x, this.y - 68, '🤡 小丑即将自爆!!', '#ff6b6b', 1.15);
        }
        if (this.jackWinding) {
          this.jackTickAcc += dt;
          if (this.jackTickAcc >= 0.24) {
            this.jackTickAcc = 0;
            window.PVZ.Audio.sfxJackBoxTick(this.jackTickStep++);
          }
        }
        if (this.jackTimer <= 0) {
          this.hasJackBox = false;
          this.jackWinding = false;
          this.dead = true;
          window.PVZ.Audio.sfxExplosion(true);
          g.shake(0.45, 13);
          g.particles.spawnRing(this.x, this.y, 175, '#ff4d2e', 14);
          g.particles.spawnBurst(this.x, this.y - 10, ['#ff4d2e', '#ffd43b', '#e599f7', '#ffffff'], 46, {
            speedMin: 80, speedMax: 340, sizeMin: 6, sizeMax: 14
          });
          g.particles.spawnPopup(this.x, this.y - 52, '💥 惊吓大爆炸!!', '#ff6b6b', 1.55);
          const cCol = g.xToCol(this.row, this.x);
          for (const pl of g.plants) {
            if (!pl.dead && !pl.def.instant && Math.abs(pl.row - this.row) <= 1 && Math.abs(pl.col - cCol) <= 1) {
              pl.takeDamage(9999);
            }
          }
          return;
        }
      }

      // 舞王召唤伴舞
      if (this.type === 'dancing' && this.x < g.scene.gridLeft + g.scene.cellW * 6.8) {
        this.summonCooldown -= dt * slowFactor;
        if (!this.hasSummonedOnce) this.speed = this.def.walkSpeed;
        if (this.summonCooldown <= 0) {
          this.hasSummonedOnce = true;
          this.summonCooldown = 14;
          g.summonBackupDancers(this);
        }
      }

      // 寒冰法师僵尸：每 5.5 秒发射寒冰箭冰封前方植物 3.2 秒！
      if (this.def.isFrostMage && !this.hypnotized && this.x < 1120 && this.x > 260) {
        this.frostCastTimer -= dt * slowFactor;
        if (this.frostCastTimer <= 0) {
          this.frostCastTimer = 5.5;
          const frontP = g.plants.filter((pl) => !pl.dead && !pl.def.instant && !pl.def.untargetable && pl.row === this.row && pl.x < this.x)
            .sort((a, b) => b.x - a.x)[0];
          if (frontP) {
            frontP.frozenTimer = Math.max(frontP.frozenTimer || 0, 3.2);
            g.particles.spawnBeam(this.x - 16, this.y - 24, frontP.x, frontP.y - 12, '#74c0fc');
            g.particles.spawnBurst(frontP.x, frontP.y - 10, ['#e7f5ff', '#74c0fc', '#38bdf8'], 12);
            g.particles.spawnPopup(frontP.x, frontP.y - 40, '🧊 被冰封 3.2s!', '#a5f3fc', 0.95);
            if (window.PVZ.Audio.sfxFrostShatter) window.PVZ.Audio.sfxFrostShatter();
            else window.PVZ.Audio.sfxFreeze();
          }
        }
      }

      // 亡灵召唤师：每 7.5 秒裂开紫门召唤 2 只小鬼/路障！
      if (this.def.isNecromancer && !this.hypnotized && this.x < 1100 && this.x > 300) {
        this.necroTimer -= dt * slowFactor;
        if (this.necroTimer <= 0) {
          this.necroTimer = 7.5;
          const sx = Math.max(g.scene.gridLeft + 140, this.x - 95);
          g.particles.spawnRing(sx, this.y, 76, '#9c36b5', 7);
          g.particles.spawnBurst(sx, this.y - 10, ['#ae3ec9', '#e599f7', '#5f3dc4'], 18, { speedMax: 160 });
          g.particles.spawnPopup(sx, this.y - 50, '💀 亡灵次元召唤!!', '#e599f7', 1.1);
          for (let k = 0; k < 2; k++) {
            const zt = Math.random() < 0.55 ? 'imp' : 'conehead';
            const nz = new Zombie(zt, this.row, sx + (k - 0.5) * 38, g);
            nz.stridePhase += k * 2.1;
            g.zombies.push(nz);
          }
          window.PVZ.Audio.sfxZombieGroan();
        }
      }

      // 赛博电音领舞：周期性散发霓虹音浪光环加速周围僵尸 + 回血！
      if (this.def.isCyberDisco && !this.hypnotized) {
        this.discoPulseTimer -= dt;
        if (this.discoPulseTimer <= 0) {
          this.discoPulseTimer = 1.6;
          g.particles.spawnRing(this.x, this.y, 175, '#f06595', 4);
          for (const o of g.zombies) {
            if (!o.dead && !o.charred && !o.hypnotized && Math.hypot(o.x - this.x, o.y - this.y) < 220) {
              o.hasteBuffTimer = 2.4;
              if (o.hp < o.maxHp) o.hp = Math.min(o.maxHp, o.hp + 38);
            }
          }
        }
      }

      // 寻找当前格子可攻击的植物（统一走 getTileTopPlant：优先南瓜外甲 -> 嫁接顶层 -> 主植物 -> 底座！）
      const col = g.xToCol(this.row, this.x);
      let targetPlant = null;
      if (col >= 0 && col < g.scene.cols) {
        const tile = g.getTile(this.row, col);
        const candidate = g.getTileTopPlant(tile, this.isBoss);
        if (candidate && !candidate.dead && !candidate.def.instant && candidate.squashState === 'idle') {
          const canAttack = this.isBoss || !candidate.def.untargetable;
          if (canAttack && Math.abs(this.x - candidate.x) < 45) {
            // 梯子僵尸遇到坚果/高坚果/南瓜头时直接搭梯并翻墙！
            if (this.hasLadder && this.shieldHp > 0 && !candidate.hasLadder && (candidate.type === 'wallnut' || candidate.type === 'tallnut' || candidate.type === 'pumpkin')) {
              candidate.hasLadder = true;
              this.hasLadder = false;
              this.shieldHp = 0;
              this.climbedIds.add(candidate.id);
              this.jumpHeight = 46;
              this.x -= 28;
              window.PVZ.Audio.sfxLadderPlace();
              g.particles.spawnBurst(candidate.x + 12, candidate.y - 10, ['#e9ecef', '#ffe066'], 14);
              g.particles.spawnPopup(candidate.x, candidate.y - 58, '🪜 搭梯翻墙!', '#ffd43b', 1.2);
              return;
            }
            // 已搭梯的坚果/南瓜头：非 Boss 僵尸直接顺着梯子爬过去！
            if (candidate.hasLadder && !this.isBoss && !this.def.isVehicle) {
              if (!this.climbedIds.has(candidate.id)) {
                this.climbedIds.add(candidate.id);
                this.jumpHeight = Math.max(this.jumpHeight, 44);
                this.x -= 24;
              }
              targetPlant = null;
            } else {
              targetPlant = candidate;
            }
          }
        }
      }

      // 窝瓜头僵尸遇植物：直接高高跃起泰山压顶砸扁植物！
      if (targetPlant && this.type === 'squash_zombie' && !this.hypnotized && !targetPlant.def.untargetable) {
        this.dead = true;
        window.PVZ.Audio.sfxSquash();
        g.shake(0.32, 9);
        g.particles.spawnRing(targetPlant.x, targetPlant.y, 78, '#74b816', 8);
        g.particles.spawnPopup(targetPlant.x, targetPlant.y - 44, '💥 窝瓜僵尸砸扁!!', '#ff6b6b', 1.3);
        targetPlant.takeDamage(1800, this);
        return;
      }

      // 撑杆跳遇植物判定（高坚果直接拦停 + 原版撞头眩晕星芒！）
      if (targetPlant && this.hasPole && !targetPlant.def.untargetable) {
        if (targetPlant.def.blocksVault) {
          this.hasPole = false;
          this.speed = this.def.walkSpeed || 20;
          this.x += 18;
          this.hitRecoil = 0.85;
          this.enragePause = 0.36;
          window.PVZ.Audio.sfxHit('bucket');
          g.particles.spawnHitSparks(this.x - 10, this.y - 38, '#ffe066', 6);
          g.particles.spawnBurst(this.x - 8, this.y - 32, ['#ffe066', '#ffd43b', '#ffffff'], 8, { speedMax: 110, lift: 65 });
          g.particles.spawnPopup(this.x, this.y - 58, '💫 咚! 高坚果拦停!', '#ffe066', 1.15);
          return;
        }
        this.vaulting = true;
        this.vaultProgress = 0;
        this.vaultStartX = this.x;
        window.PVZ.Audio.sfxVault();
        g.particles.spawnPopup(this.x, this.y - 56, '飞跃!', '#ffd43b', 0.95);
        return;
      }

      if (targetPlant) {
        this.eating = true;
        this.bitePhase += dt * slowFactor * (this.enraged ? 13 : 8.2);
        if (this.isBoss) {
          if (this.smashCooldown <= 0) {
            this.smashCooldown = 1.65 / slowFactor;
            targetPlant.takeDamage(9999);
            g.shake(0.24, 9);
            window.PVZ.Audio.sfxExplosion(false);
            g.particles.spawnBurst(targetPlant.x, targetPlant.y, ['#7a5230', '#69db2c'], 18);
            // 黑曜石泰坦巨人：砸地爆发 2 格暗紫震荡波！
            if (this.def.isObsidianGarg) {
              g.particles.spawnRing(targetPlant.x - 45, targetPlant.y, 145, '#ae3ec9', 9);
              for (const pl of g.plants) {
                if (!pl.dead && pl !== targetPlant && !pl.def.instant && pl.row === this.row && pl.x >= targetPlant.x - g.scene.cellW * 2.1 && pl.x < targetPlant.x) {
                  pl.takeDamage(750);
                }
              }
            }
          }
        } else {
          targetPlant.takeDamage(this.dps * slowFactor * dt, this);
          this.eatSoundTimer -= dt;
          if (this.eatSoundTimer <= 0) {
            this.eatSoundTimer = this.enraged ? 0.34 : 0.55;
            window.PVZ.Audio.sfxChomp();
            // 啃咬瞬间按植物材质飞出碎叶或坚果碎屑，还原原版打击感！
            const isNutShell = targetPlant.type === 'wallnut' || targetPlant.type === 'tallnut' || targetPlant.type === 'primal_wallnut' || targetPlant.type === 'pumpkin' || targetPlant.type === 'sun_pumpkin' || targetPlant.type === 'emperor_pumpkin';
            const crumbColors = isNutShell ? ['#d99b52', '#a66d2e', '#ffe066'] : ['#8ce959', '#4fa828', '#d8ff85'];
            g.particles.spawnBurst(targetPlant.x + 8, targetPlant.y - 6, crumbColors, 4, {
              speedMin: 35, speedMax: 105, lift: 55, sizeMin: 2.5, sizeMax: 5, shape: isNutShell ? 'rect' : 'leaf', lifeMax: 0.45
            });
          }
        }
      } else {
        this.eating = false;
        // 严格复刻原版 PvZ1 _ground 轨道步态逻辑：
        // 1) 普通僵尸左右双脚交替蹬地（每周期两次平滑推进，均值严格=1.0，不顿挫、不蹦跳）
        // 2) 冰车原版特性：从右侧高速进场（~3.2s/格）随深入草坪逐步减速（~8s/格）
        // 3) 巨人沉重踏步，奔跑兵种流畅高速冲刺
        const isVeh = !!this.def.isVehicle || this.type === 'zomboni' || this.type === 'catapult' || this.type === 'mower_zombie';
        const isAir = !!(this.hasBalloon || this.type === 'cattail_balloon');
        const isSprint = !isVeh && !isAir && (this.enraged || this.type === 'football' || this.type === 'mecha_football' || this.type === 'imp' || (this.type === 'polevaulter' && this.hasPole));

        const strideRate = isVeh
          ? 2.0
          : isAir
            ? 2.6
            : this.isBoss
              ? Math.max(1.6, Math.min(2.3, this.speed * 0.14))
              : isSprint
                ? Math.max(4.8, Math.min(7.5, this.speed * 0.16))
                : Math.max(2.2, Math.min(3.8, this.speed * 0.165));
        this.stridePhase += dt * slowFactor * strideRate;

        const stepWave = Math.sin(this.stridePhase);
        let stepMult = 1.0;
        if (this.type === 'zomboni') {
          // 原版 PvZ1 冰车递减速度曲线（右端约 1.25x，推进至左侧逐步降至 0.55x）
          const lawnFrac = Math.max(0, Math.min(1, (this.x - g.scene.gridLeft) / (g.scene.cols * g.scene.cellW)));
          stepMult = 0.55 + 0.70 * lawnFrac;
        } else if (isVeh) {
          stepMult = 1.0;
        } else if (isAir) {
          stepMult = 0.96 + 0.08 * stepWave;
        } else if (this.inWater) {
          stepMult = 0.88 + 0.24 * Math.pow(stepWave, 2);
        } else if (this.isBoss) {
          stepMult = 0.90 + 0.20 * Math.pow(stepWave, 2);
        } else if (isSprint) {
          stepMult = 0.96 + 0.08 * Math.pow(stepWave, 2);
        } else {
          // 沉稳流畅的贴地行走推进（无顿挫、无滑步）
          stepMult = 0.94 + 0.12 * Math.pow(stepWave, 2);
        }

        this.x -= this.speed * slowFactor * stepMult * dt;
        if (g.scene.isRoof) {
          this.y = g.getRoofY(this.row, this.x);
        }

        // 落地瞬间脚底轻扬尘土（不再每走一步触发地震抖屏！）
        const curSign = stepWave >= 0 ? 1 : -1;
        if (curSign !== this.prevStepSign) {
          this.prevStepSign = curSign;
          if (!this.inWater && !isAir && !isVeh && this.jumpHeight <= 0) {
            if (this.isBoss) {
              g.particles.spawnBurst(this.x, this.y + 34, ['#b5a58a', '#7c6a52'], 5, { speedMax: 55, lift: 25, sizeMax: 5, lifeMax: 0.4 });
            } else if (isSprint) {
              g.particles.spawnBurst(this.x + 14, this.y + 30, ['#d8ceb8', '#9ec96b'], 3, { speedMax: 55, lift: 25, sizeMax: 4, lifeMax: 0.32 });
            }
          }
        }
      }

      this.checkMowerAndHouse();
    }

    checkMowerAndHouse() {
      const g = this.game;
      const mBounds = g.getRowMetrics(this.row);
      // 我是僵尸模式：冲到脑盘前停下张嘴啃食大脑！
      if (g.mode === 'izombie') {
        const br = g.brains[this.row];
        if (this.x <= mBounds.xLeft - 10) {
          if (br && !br.eaten) {
            this.x = mBounds.xLeft - 10;
            this.eatingBrain = true;
            this.eatSoundTimer = 0.05;
          } else if (this.x < mBounds.xLeft - 72) {
            this.dead = true;
          }
        }
        return;
      }
      const mower = g.lawnmowers[this.row];
      if (mower && !mower.used && !mower.active && this.x <= mBounds.xLeft - 4) {
        mower.activate();
      }
      if (this.x < mBounds.xLeft - 68) {
        g.triggerDefeat();
      }
    }
  }

  class Projectile {
    constructor(x, y, row, kind, damage, game, opts = {}) {
      this.x = x;
      this.y = y;
      this.row = row;
      this.kind = kind; // pea, ice, fire, bluefire, spore, melon, wintermelon, cabbage, kernel, butter, cobmissile, basketball
      this.damage = damage;
      this.game = game;
      this.speed = opts.speed || 440;
      this.vx = opts.vx !== undefined ? opts.vx : null;
      this.radius = opts.radius || (kind === 'melon' || kind === 'wintermelon' || kind === 'basketball' ? 14 : kind === 'cabbage' ? 11 : 9);
      this.targetY = opts.targetY !== undefined ? opts.targetY : y;
      this.vy = opts.vy || 0;
      this.maxX = opts.maxX || 1380;
      this.startCol = opts.startCol !== undefined ? opts.startCol : 5;
      this.antiAir = !!opts.antiAir;
      this.homing = !!opts.homing;
      this.golden = !!opts.golden;
      this.freezeChance = opts.freezeChance || 0;
      this.hypnoChance = opts.hypnoChance || 0;
      this.angle = 0;
      this.isEnemyProj = !!opts.isEnemyProj;
      this.targetCol = opts.targetCol !== undefined ? opts.targetCol : 0;
      this.ignitedBy = new Set();
      this.hitZombies = new Set();
      this.piercing = !!opts.piercing;
      this.bouncesLeft = opts.bouncesLeft || 0;
      this.isThunderBall = !!opts.isThunderBall;
      this.ballTier = opts.ballTier || 0;
      this.isTurkeyRunner = !!opts.isTurkeyRunner;
      this.turkeyHitsLeft = opts.turkeyHitsLeft || 4;
      this.knockbackChance = opts.knockbackChance || 0;
      this.isTeslaOrb = !!opts.isTeslaOrb;
      this.dead = false;

      // 抛物线投射参数
      this.isLob = !!opts.isLob;
      this.startX = x;
      this.startY = y;
      this.targetX = opts.targetX || x + 300;
      this.lobDuration = opts.lobDuration || 0.7;
      this.lobElapsed = 0;
      this.arcHeight = 0;
      this.splashDamage = opts.splashDamage || 0;
      this.chills = !!opts.chills;
      this.butters = !!opts.butters;
    }

    update(dt) {
      if (this.dead) return;
      const g = this.game;

      if (this.isLob) {
        this.lobElapsed += dt;
        const t = Math.min(1, this.lobElapsed / this.lobDuration);
        this.x = this.startX + (this.targetX - this.startX) * t;
        const destY = g.scene.isRoof ? g.getRoofY(this.row, this.targetX) - 6 : g.cellCenter(this.row, 0).y - 6;
        this.y = this.startY + (destY - this.startY) * t;
        this.arcHeight = Math.sin(t * Math.PI) * (this.kind === 'cobmissile' ? 240 : this.kind === 'basketball' ? 175 : 145);
        if (t >= 1) {
          this.dead = true;
          this.detonateLob();
        }
        return;
      }

      // 香蒲全屏追踪尖刺（优先锁定气球僵尸与最危险敌人，且仅锁定已踏入草坪的僵尸！）
      if (this.homing) {
        let best = null;
        let bestScore = Infinity;
        for (const z of g.zombies) {
          if (!g.isZombieOnLawn(z) || z.hypnotized || z.digState === 'tunnel') continue;
          const dist = Math.hypot(z.x - this.x, (z.y - z.jumpHeight * 0.8) - this.y);
          const prio = (z.hasBalloon ? -420 : 0) + z.x * 0.45 + dist * 0.35;
          if (prio < bestScore) {
            bestScore = prio;
            best = z;
          }
        }
        if (best) {
          const tx = best.x;
          const ty = best.y - (best.hasBalloon ? 66 : 16);
          const ang = Math.atan2(ty - this.y, tx - this.x);
          this.angle = ang;
          this.x += Math.cos(ang) * this.speed * dt;
          this.y += Math.sin(ang) * this.speed * dt;
          if (Math.hypot(tx - this.x, ty - this.y) < 34) {
            this.dead = true;
            if (best.hasBalloon && best.type !== 'cattail_balloon') best.popBalloon();
            best.takeDamage(this.damage, { chill: !!this.chills, unfreeze: this.kind === 'phoenix_feather' });
            if (this.kind === 'phoenix_feather') {
              g.particles.spawnRing(this.x, this.y, 64, '#ff922b', 4);
              for (const o of g.zombies) {
                if (o !== best && !o.dead && !o.charred && !o.hypnotized && Math.abs(o.row - best.row) <= 1 && Math.abs(o.x - best.x) < 76) {
                  o.takeDamage(Math.round(this.damage * 0.55), { bypassShield: true, silent: true });
                }
              }
            }
            if (this.butters && !best.def.isVehicle) best.butterTimer = Math.max(best.butterTimer || 0, 2.2);
            if (this.chills && this.golden && !best.def.isVehicle) best.freezeTimer = Math.max(best.freezeTimer || 0, 2.5);
            g.particles.spawnBurst(this.x, this.y, this.kind === 'phoenix_feather' ? ['#ff4d2e', '#ffd43b'] : this.chills ? ['#a5f3fc', '#74c0fc', '#ffffff'] : (this.golden ? ['#ffe066', '#ffffff'] : ['#ff8787', '#ffd43b']), 8);
          }
        } else if (g.zomboss && !g.zomboss.dead) {
          // 场上无普通僵尸时，全屏追踪刺自动转火锁定僵王 Boss！
          const tx = g.zomboss.x - 48;
          const ty = g.zomboss.y - 12;
          const ang = Math.atan2(ty - this.y, tx - this.x);
          this.angle = ang;
          this.x += Math.cos(ang) * this.speed * dt;
          this.y += Math.sin(ang) * this.speed * dt;
          if (Math.hypot(tx - this.x, ty - this.y) < 58) {
            this.dead = true;
            g.zomboss.takeDamage(this.damage * 1.15);
            g.particles.spawnHitSparks(this.x, this.y, '#ffe066', 5);
          }
        } else {
          this.x += this.speed * dt;
          if (this.x > 1340) this.dead = true;
        }
        return;
      }

      // 敌方直线子弹（豌豆头/机枪头/寒冰射手头僵尸发射！命中支持嫁接顶层！）
      if (this.isEnemyProj && !this.isLob) {
        this.x += this.speed * dt;
        if (this.x < 160) { this.dead = true; return; }
        const col = g.xToCol(this.row, this.x);
        if (col >= 0 && col < g.scene.cols) {
          const tile = g.getTile(this.row, col);
          const victim = g.getTileTopPlant(tile, false);
          if (victim && !victim.def.instant && !victim.def.untargetable && Math.abs(this.x - victim.x) < 28) {
            this.dead = true;
            victim.takeDamage(this.damage);
            if (this.chills) victim.hitFlash = 0.25;
            g.particles.spawnBurst(this.x, this.y, this.chills ? ['#74c0fc', '#e7f5ff'] : ['#8ce959', '#ff6b6b'], 6);
            window.PVZ.Audio.sfxHit();
          }
        }
        return;
      }

      // 屋顶斜坡平射阻挡机制：在左斜坡 (col <= 3) 发射的平射子弹飞过屋脊 (col 4) 时撞到瓦片溅裂！
      if (g.scene.isRoof && !this.isLob && this.vx === null && this.speed > 0 && this.startCol <= 3) {
        const ridgeX = g.cellCenter(this.row, 4).x + 12;
        if (this.x >= ridgeX) {
          this.dead = true;
          const splatColors = this.kind === 'ice' ? ['#df7e4d', '#74c0fc', '#e7f5ff']
            : (this.kind === 'fire' || this.kind === 'bluefire') ? ['#df7e4d', '#ff922b', '#ffd43b']
            : ['#df7e4d', '#8ce959', '#52b82a'];
          g.particles.spawnBurst(this.x, this.y + 4, splatColors, 6, { speedMax: 80, lift: 40 });
          window.PVZ.Audio.sfxHit('cone');
          if (!g._roofSlopeWarned) {
            g._roofSlopeWarned = true;
            g.particles.spawnPopup(ridgeX, this.y - 34, '⛰️ 斜坡挡住平射！用投手植物越坡！', '#ffe066', 1.05);
          }
          return;
        }
      }

      // 冲锋烤火鸡 / 不死鸟火鸡兵团：沿本行高速狂奔撞咬沿途僵尸并引爆！
      if (this.isTurkeyRunner) {
        const isPhx = this.kind === 'phoenix_runner';
        this.x += this.speed * dt;
        if (isPhx && Math.random() < dt * 16) {
          g.particles.spawnBurst(this.x - 10, this.y, ['#ff4d2e', '#ff922b', '#ffe066'], 1, { speedMax: 65 });
        }
        for (const z of g.zombies) {
          if (z.dead || z.charred || z.hypnotized || z.row !== this.row || this.hitZombies.has(z.id)) continue;
          if (Math.abs(this.x - z.x) < 38) {
            this.hitZombies.add(z.id);
            z.takeDamage(this.damage, { bypassShield: true, unfreeze: isPhx });
            g.particles.spawnHitSparks(z.x, z.y - 12, isPhx ? '#ff922b' : '#ffd43b', 4);
            this.turkeyHitsLeft--;
            if (this.turkeyHitsLeft <= 0) {
              this.dead = true;
              if (isPhx) {
                g.particles.spawnRing(this.x, this.y, 118, '#ff4d2e', 7);
                for (const o of g.zombies) {
                  if (!o.dead && !o.charred && !o.hypnotized && Math.abs(o.row - this.row) <= 1 && Math.abs(o.x - this.x) < 125) {
                    o.takeDamage(Math.round(this.damage * 0.9), { bypassShield: true, unfreeze: true, silent: true });
                  }
                }
              }
              break;
            }
          }
        }
        if (!this.dead && g.zomboss && !g.zomboss.dead && this.x >= g.zomboss.x - 105) {
          this.dead = true;
          g.zomboss.takeDamage(this.damage * 1.8);
          g.particles.spawnBurst(this.x, this.y, ['#ff922b', '#ffe066'], 14);
        }
        if (this.x > 1280) this.dead = true;
        return;
      }

      // 弹射保龄泡泡 / 雷霆保龄球王：斜向弹射连撞多个僵尸，雷球每次弹射劈连锁闪电！
      if (this.bouncesLeft > 0) {
        this.x += (this.vx !== null ? this.vx : this.speed) * dt;
        this.y += this.vy * dt;
        this.angle += dt * 14;
        if (this.y < g.scene.gridTop + 12) { this.y = g.scene.gridTop + 12; this.vy = Math.abs(this.vy); }
        const maxY = g.scene.gridTop + g.scene.rows * g.scene.cellH - 12;
        if (this.y > maxY) { this.y = maxY; this.vy = -Math.abs(this.vy); }
        const r = Math.floor((this.y - g.scene.gridTop) / g.scene.cellH);
        if (r >= 0 && r < g.scene.rows) this.row = r;
        if (this.x > 1300 || this.x < 160) { this.dead = true; return; }
        for (const z of g.zombies) {
          if (!g.isZombieOnLawn(z) || z.hypnotized || this.hitZombies.has(z.id)) continue;
          if (Math.hypot(this.x - z.x, this.y - z.y) < 38) {
            this.hitZombies.add(z.id);
            z.takeDamage(this.damage, { bypassShield: true });
            g.particles.spawnHitSparks(z.x, z.y - 12, this.isThunderBall ? '#38bdf8' : '#ffe066', 6);
            window.PVZ.Audio.sfxHit('cone');
            if (this.isThunderBall) {
              const near = g.zombies.filter((o) => o !== z && !o.dead && !o.charred && !o.hypnotized && Math.hypot(o.x - z.x, o.y - z.y) < 220).slice(0, 3);
              near.forEach((o) => {
                g.particles.spawnLightning(z.x, z.y - 16, o.x, o.y - 16, '#38bdf8', 1);
                o.takeDamage(Math.round(this.damage * 0.45), { bypassShield: true, silent: true });
              });
            }
            this.bouncesLeft--;
            if (this.bouncesLeft <= 0) { this.dead = true; break; }
            // 自动寻找下一个最近未命中的僵尸进行斜向精准弹射！
            const next = g.zombies.filter((o) => !o.dead && !o.charred && !o.hypnotized && !this.hitZombies.has(o.id))
              .sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))[0];
            if (next) {
              const ang = Math.atan2(next.y - this.y, next.x - this.x);
              this.vx = Math.cos(ang) * this.speed;
              this.vy = Math.sin(ang) * this.speed;
            } else {
              this.vx = this.speed * 0.85;
              this.vy = (this.vy >= 0 ? -1 : 1) * this.speed * 0.65;
            }
            break;
          }
        }
        if (!this.dead && g.zomboss && !g.zomboss.dead && this.x >= g.zomboss.x - 108) {
          g.zomboss.takeDamage(this.damage * 1.15);
          this.bouncesLeft--;
          if (this.bouncesLeft <= 0) this.dead = true;
          else { this.vx = -this.speed * 0.7; this.vy = (Math.random() > 0.5 ? 1 : -1) * 260; }
        }
        return;
      }

      // 全向自由向量子弹（杨桃星镖）
      if (this.vx !== null) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (this.x < 180 || this.x > 1340 || this.y < 70 || this.y > 715) {
          this.dead = true;
          return;
        }
        for (const z of g.zombies) {
          if (!g.isZombieOnLawn(z) || z.hypnotized || this.hitZombies.has(z.id)) continue;
          if (z.hasBalloon && !this.antiAir) continue;
          if (Math.hypot(this.x - z.x, this.y - (z.y - (z.hasBalloon ? 52 : 0))) < 38) {
            this.hitZombies.add(z.id);
            if (z.hasBalloon && z.type !== 'cattail_balloon') z.popBalloon();
            z.takeDamage(this.damage, { chill: !!this.chills, unfreeze: this.kind === 'fire_star' });
            if (this.kind === 'fire_star') {
              // 火焰杨桃真实 3×3 烈焰溅射！
              g.particles.spawnRing(this.x, this.y, 64, '#ff922b', 4);
              for (const o of g.zombies) {
                if (o !== z && !o.dead && !o.charred && !o.hypnotized && Math.hypot(o.x - z.x, o.y - z.y) < 88) {
                  o.takeDamage(Math.round(this.damage * 0.5), { bypassShield: true, unfreeze: true, silent: true });
                }
              }
            }
            g.particles.spawnHitSparks(this.x, this.y, this.kind === 'ice_star' ? '#74c0fc' : this.kind === 'fire_star' ? '#ff922b' : '#ffe066', 4);
            if (!this.piercing) {
              this.dead = true;
              break;
            }
          }
        }
        if (!this.dead && g.zomboss && !g.zomboss.dead && Math.hypot(this.x - (g.zomboss.x - 45), this.y - g.zomboss.y) < 115) {
          this.dead = true;
          g.zomboss.takeDamage(this.damage * 1.15);
          g.particles.spawnHitSparks(this.x, this.y, '#ffe066', 5);
        }
        return;
      }

      this.x += this.speed * dt;
      if (this.vy) {
        this.y += this.vy * dt;
        const r = Math.floor((this.y - g.scene.gridTop) / g.scene.cellH);
        if (r >= 0 && r < g.scene.rows) this.row = r;
      } else if (Math.abs(this.y - this.targetY) > 1) {
        this.y += (this.targetY - this.y) * Math.min(1, dt * 11);
      }

      // 寒冰豌豆霜雾尾迹 & 火焰豌豆火星尾迹（自动遵循 Perf.liteMode 粒子档位）
      const isLite = !!(window.PVZ.Perf && window.PVZ.Perf.liteMode);
      if (!isLite) {
        if (this.kind === 'ice' && Math.random() < dt * 18) {
          g.particles.spawnBurst(this.x - 6, this.y + (Math.random() - 0.5) * 6, ['#e7f5ff', '#a5f3fc'], 1, {
            speedMin: 8, speedMax: 28, gravity: 10, sizeMin: 2, sizeMax: 3.5, shape: 'rect', lifeMax: 0.24
          });
        } else if ((this.kind === 'fire' || this.kind === 'bluefire') && Math.random() < dt * 24) {
          g.particles.spawnBurst(this.x - 8, this.y + (Math.random() - 0.5) * 6, this.kind === 'bluefire' ? ['#74c0fc', '#e0f2fe'] : ['#ff922b', '#ffe066'], 1, {
            speedMin: 12, speedMax: 42, gravity: -28, sizeMin: 2, sizeMax: 4.2, lifeMax: 0.22
          });
        }
      }

      if (this.x > this.maxX || this.x < 160 || this.y < 60 || this.y > 710) {
        this.dead = true;
        return;
      }

      // 火炬树桩 & 紫火等离子树桩 & 烈焰南瓜头点燃联动
      if (this.kind === 'pea' || this.kind === 'ice' || this.kind === 'fire') {
        const col = g.xToCol(this.row, this.x);
        if (col >= 0 && col < g.scene.cols) {
          const tile = g.getTile(this.row, col);
          const p = (tile.plant && (tile.plant.type === 'torchwood' || tile.plant.type === 'plasma_torch') && !tile.plant.dead)
            ? tile.plant
            : (tile.armor && tile.armor.def.ignitesPeas && !tile.armor.dead ? tile.armor : null);
          if (p && !this.ignitedBy.has(p.id) && Math.abs(this.x - p.x) < 28) {
            this.ignitedBy.add(p.id);
            if (p.type === 'plasma_torch') {
              this.kind = 'plasma_fire';
              this.damage = Math.round(this.damage * 4);
              this.radius = 13;
              window.PVZ.Audio.sfxIgnite();
              g.particles.spawnBurst(this.x, this.y, ['#e599f7', '#ae3ec9', '#ffffff'], 8, { speedMax: 110 });
            } else if (this.kind === 'pea') {
              this.kind = p.blueFire ? 'bluefire' : 'fire';
              this.damage = Math.round(this.damage * (p.blueFire ? 3 : 2));
              this.radius = 11;
              window.PVZ.Audio.sfxIgnite();
              g.particles.spawnBurst(this.x, this.y, p.blueFire ? ['#38bdf8', '#e0f2fe'] : ['#ff922b', '#ffe066'], 6, { speedMax: 90 });
            } else if (this.kind === 'ice') {
              this.kind = 'pea';
              g.particles.spawnBurst(this.x, this.y, ['#d0ebff', '#ffffff'], 6, { speedMax: 80 });
            }
          }
        }
      }

      for (const z of g.zombies) {
        if (!g.isZombieOnLawn(z) || z.hypnotized || z.row !== this.row || z.digState === 'tunnel') continue;
        if (z.hasBalloon) {
          if (!this.antiAir) continue;
          if (Math.abs(this.x - z.x) < 38) {
            this.dead = true;
            z.popBalloon();
            z.takeDamage(this.damage);
            break;
          }
          continue;
        }
        if (z.jumpHeight > 38) continue;
        if (Math.abs(this.x - z.x) < 32) {
          if (this.piercing) {
            if (this.hitZombies.has(z.id)) continue;
            this.hitZombies.add(z.id);
          } else {
            this.dead = true;
          }
          const isFire = this.kind === 'fire' || this.kind === 'bluefire' || this.kind === 'plasma_fire' || this.kind === 'crimson_spear';
          const isPlasma = this.kind === 'plasma_fire';
          const isIce = this.kind === 'ice' || this.kind === 'pokra_spear';
          const isCherry = this.kind === 'cherry_pea';

          z.takeDamage(this.damage, { chill: isIce, unfreeze: isFire || isCherry, hitElement: isIce ? 'ice' : (isFire ? 'fire' : null) });
          // 原始豌豆重石击退 + 眩晕！
          if (this.knockbackChance > 0 && Math.random() < this.knockbackChance && !z.def.isVehicle && !z.def.immuneKnockback) {
            z.x = Math.min(1220, z.x + (z.isBoss ? 22 : 52));
            z.butterTimer = Math.max(z.butterTimer || 0, z.isBoss ? 0.45 : 1.15);
            g.particles.spawnPopup(z.x, z.y - 46, '🪨 击退眩晕!', '#ffe066', 0.9);
          }
          // 雷电电磁柚命中触发 6 跳锯齿闪电链！
          if (this.isTeslaOrb) {
            let cx = z.x, cy = z.y - 16;
            const seen = new Set([z.id]);
            const cands = g.zombies.filter((o) => !o.dead && !o.charred && !o.hypnotized && o.id !== z.id);
            for (let h = 0; h < 6; h++) {
              let best = null, bd = 260;
              for (const o of cands) { if (!seen.has(o.id) && !o.dead) { const d = Math.hypot(o.x - cx, o.y - cy); if (d < bd) { bd = d; best = o; } } }
              if (!best) break;
              seen.add(best.id);
              g.particles.spawnLightning(cx, cy, best.x, best.y - 16, '#38bdf8', 2);
              best.takeDamage(165, { bypassShield: true, silent: true });
              cx = best.x; cy = best.y - 16;
            }
          }
          g.particles.spawnHitSparks(this.x, this.y, isPlasma ? '#e599f7' : isFire ? '#ff922b' : isIce ? '#74c0fc' : '#a8ff47', 4);
          if (this.kind === 'hypno_pea' && this.hypnoChance > 0 && !z.isBoss && !z.def.isVehicle && !z.hypnotized && Math.random() < this.hypnoChance) {
            z.hypnotize(false);
          }
          if (isIce && this.freezeChance > 0 && !z.def.isVehicle && Math.random() < this.freezeChance) {
            z.freezeTimer = Math.max(z.freezeTimer || 0, 2.0);
          }

          if (isCherry || isPlasma) {
            window.PVZ.Audio.sfxExplosion(false);
            g.particles.spawnRing(this.x, this.y, isPlasma ? 96 : 72, isPlasma ? '#ae3ec9' : '#ff4d2e', 5);
            g.particles.spawnBurst(this.x, this.y, isPlasma ? ['#e599f7', '#ae3ec9', '#ffffff'] : ['#ff4d2e', '#ffd43b', '#ff8787'], 16, { speedMax: 210 });
            for (const other of g.zombies) {
              if (other !== z && !other.dead && !other.charred && !other.hypnotized && Math.abs(other.row - this.row) <= 1 && Math.abs(other.x - z.x) < (isPlasma ? 115 : 88)) {
                other.takeDamage(Math.round(this.damage * 0.65), { bypassShield: true, unfreeze: true, silent: true });
              }
            }
          } else if (isFire) {
            const splashDmg = Math.round(this.damage * 0.42);
            for (const other of g.zombies) {
              if (other !== z && !other.dead && !other.charred && other.row === this.row && Math.abs(other.x - z.x) < 66) {
                other.takeDamage(splashDmg, { bypassShield: true, unfreeze: true, silent: true });
              }
            }
            g.particles.spawnRing(this.x, this.y, 44, this.kind === 'bluefire' ? '#74c0fc' : '#ff922b', 3.5);
            g.particles.spawnBurst(this.x, this.y, this.kind === 'bluefire' ? ['#74c0fc', '#e0f2fe', '#ffffff'] : ['#ff922b', '#ff4d2e', '#ffd43b'], 11, { speedMax: 155, lift: 50 });
          } else if (isIce) {
            g.particles.spawnBurst(this.x, this.y, ['#e7f5ff', '#a5f3fc', '#38bdf8', '#ffffff'], 9, { shape: 'rect', speedMax: 145, lift: 55, sizeMin: 3, sizeMax: 6.5 });
          } else if (this.kind === 'meatball') {
            g.particles.spawnBurst(this.x, this.y, ['#c92a2a', '#d9480f', '#ffe066'], 10);
          } else if (this.kind === 'spore') {
            g.particles.spawnBurst(this.x, this.y, ['#da77f2', '#e5dbff'], 6);
          } else {
            g.particles.spawnBurst(this.x, this.y, ['#8ce959', '#40c057'], 6);
          }
          if (!this.piercing) break;
        }
      }

      // 平射命中僵王博士（经典低头态 OR 究极冰火机甲 Boss 全程可集火，低头时享 1.55× 弱点暴击！）
      if (!this.dead && g.zomboss && !g.zomboss.dead && this.x >= g.zomboss.x - 108) {
        if (g.zomboss.isHybrid || (g.zomboss.headDown && Math.abs(g.zomboss.targetRow - this.row) <= 1)) {
          this.dead = true;
          const mult = g.zomboss.headDown ? 1.55 : 1.0;
          g.zomboss.takeDamage(this.damage * mult);
          g.particles.spawnBurst(this.x, this.y, ['#ffe066', '#8ce959', '#ff922b'], 6);
        }
      }
    }

    detonateLob() {
      const g = this.game;

      // 投篮车敌方篮球命中植物（保护伞可弹反！）
      if (this.kind === 'basketball' || this.isEnemyProj) {
        const umbrella = g.findUmbrellaProtecting ? g.findUmbrellaProtecting(this.row, this.targetCol) : null;
        if (umbrella) {
          umbrella.umbrellaBounce = 1.0;
          window.PVZ.Audio.sfxUmbrellaBounce();
          if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(g, 'anti_air');
          g.particles.spawnRing(umbrella.x, umbrella.y - 16, 86, '#8ce959', 6);
          g.particles.spawnBurst(this.x, this.y - 12, ['#ff922b', '#8ce959'], 10);
          g.particles.spawnPopup(umbrella.x, umbrella.y - 42, '☂️ 弹飞篮球!', '#a8ff47', 0.95);
          return;
        }
        const tile = g.getTile(this.row, this.targetCol);
        const victim = tile && (tile.plant || tile.carrier);
        if (victim && !victim.dead) {
          victim.takeDamage(this.damage);
        }
        window.PVZ.Audio.sfxBasketball();
        g.particles.spawnBurst(this.x, this.y, ['#ff922b', '#d9480f', '#7a5230'], 10);
        return;
      }

      // 烤火鸡 / 不死鸟火鸡落地化作冲锋突击火鸡兵！
      if (this.kind === 'turkey_lob' || this.kind === 'phoenix_turkey_lob') {
        const isPhx = this.kind === 'phoenix_turkey_lob';
        g.particles.spawnBurst(this.x, this.y, isPhx ? ['#ff4d2e', '#ff922b', '#ffe066'] : ['#d9480f', '#ffd43b'], 10);
        g.spawnProjectile(this.x, this.y, this.row, isPhx ? 'phoenix_runner' : 'turkey_runner', this.damage, {
          speed: isPhx ? 255 : 210, radius: 15, isTurkeyRunner: true, turkeyHitsLeft: isPhx ? 6 : 4
        });
        return;
      }

      // 黏弹糯米 / 虚空黏弹迫击炮：定身 1.8s~2s + 定时引爆 3×3（虚空版附带黑洞吸附！）
      if (this.kind === 'sticky_rice' || this.kind === 'void_rice') {
        const isVoid = this.kind === 'void_rice';
        if (isVoid) g.particles.spawnVortex(this.x, this.y, 130, 0.75);
        g.particles.spawnRing(this.x, this.y, isVoid ? 125 : 78, isVoid ? '#ae3ec9' : '#fff3bf', 6);
        let hitBoss = false;
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= (isVoid ? 1 : 0) && Math.abs(z.x - this.x) < (isVoid ? 145 : 85)) {
            if (isVoid && !z.isBoss && !z.def.immuneKnockback) { z.x += (this.x - z.x) * 0.55; }
            if (!z.def.isVehicle) z.butterTimer = Math.max(z.butterTimer || 0, isVoid ? 2.1 : 1.8);
            z.stickyBombTimer = isVoid ? 1.55 : 1.7;
            z.stickyBombDamage = this.splashDamage || this.damage;
            z.stickyBombVoid = isVoid;
            z.takeDamage(Math.round(this.damage * 0.5), { bypassShield: true });
          }
        }
        if (g.zomboss && !g.zomboss.dead && this.x > g.zomboss.x - 165) {
          g.zomboss.takeDamage(this.damage * 1.35);
          hitBoss = true;
        }
        if (!hitBoss) window.PVZ.Audio.sfxHit('cone');
        return;
      }

      // 卷心菜命中僵尸或僵王
      if (this.kind === 'cabbage') {
        let target = null;
        let bestD = 75;
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row) {
            const d = Math.abs(z.x - this.x);
            if (d < bestD) { bestD = d; target = z; }
          }
        }
        if (target) {
          target.takeDamage(this.damage, { bypassShield: true });
        } else if (g.zomboss && !g.zomboss.dead && this.x > g.zomboss.x - 120) {
          g.zomboss.takeDamage(this.damage * (g.zomboss.headDown ? 1.8 : 0.85));
        }
        window.PVZ.Audio.sfxHit();
        g.particles.spawnBurst(this.x, this.y, ['#8ce959', '#51cf66', '#d8ff85'], 8);
        return;
      }

      // 究极太阳神核炮：5×5 金色超新星核爆 + 200 阳光雨！
      if (this.kind === 'solar_missile') {
        window.PVZ.Audio.sfxDoomNuke();
        g.shake(0.68, 18);
        g.particles.spawnRing(this.x, this.y, 310, '#ffd43b', 20);
        g.particles.spawnBurst(this.x, this.y, ['#ffffff', '#ffe066', '#ff922b', '#ff4d2e'], 85, { speedMin: 80, speedMax: 450, sizeMax: 22, lifeMax: 1.3 });
        g.particles.spawnPopup(this.x, this.y - 44, '☀️ 超新星太阳核爆 +200☀️!!', '#ffe066', 1.85);
        for (let i = 0; i < 8; i++) g.spawnSun(this.x + (Math.random() - 0.5) * 140, this.y + (Math.random() - 0.5) * 80, 25, true, false);
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 2 && Math.abs(z.x - this.x) < 275) {
            z.takeDamage(this.damage, { bypassShield: true, char: true });
          }
        }
        if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(700);
        return;
      }

      // 黄金西瓜落地溅射 + 爆金币！
      if (this.kind === 'gold_melon') {
        window.PVZ.Audio.sfxMelonSplash(false);
        g.particles.spawnRing(this.x, this.y, 92, '#ffd43b', 7);
        g.particles.spawnBurst(this.x, this.y, ['#fff3bf', '#ffd43b', '#f59f00'], 22, { speedMax: 220 });
        if (Math.random() < 0.65) g.spawnCoin(this.x, this.y - 10, Math.random() < 0.25 ? 'gold' : 'silver');
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 95) {
            z.takeDamage(z.row === this.row ? this.damage : this.splashDamage, { bypassShield: true });
          }
        }
        if (g.zomboss && !g.zomboss.dead && this.x > g.zomboss.x - 140) g.zomboss.takeDamage(this.damage * 1.15);
        return;
      }

      // 究极极寒冰核炮 5×5 绝对零度核爆 + 全屏冰封 6 秒！
      if (this.kind === 'cryo_missile') {
        window.PVZ.Audio.sfxDoomNuke();
        window.PVZ.Audio.sfxFreeze();
        g.shake(0.68, 18);
        g.particles.spawnRing(this.x, this.y, 320, '#74c0fc', 20);
        g.particles.spawnRing(this.x, this.y, 210, '#e7f5ff', 12);
        g.particles.spawnBurst(this.x, this.y, ['#ffffff', '#a5f3fc', '#74c0fc', '#1971c2'], 85, {
          speedMin: 80, speedMax: 450, sizeMin: 8, sizeMax: 22, lifeMax: 1.3
        });
        g.particles.spawnPopup(this.x, this.y - 44, '❄️ 绝对零度冰核 + 全屏冰封 6 秒!!', '#a5f3fc', 1.85);
        for (const z of g.zombies) {
          if (z.dead || z.charred || z.hypnotized) continue;
          z.freezeTimer = Math.max(z.freezeTimer || 0, z.def.isVehicle ? 3.0 : 6.0);
          z.chillTimer = 14.0;
          if (Math.abs(z.row - this.row) <= 2 && Math.abs(z.x - this.x) < 265) {
            z.takeDamage(this.damage, { bypassShield: true });
          }
        }
        if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(600);
        return;
      }

      // 毁灭加农炮 5×5 紫色毁灭核爆蘑菇云！
      if (this.kind === 'doom_missile') {
        window.PVZ.Audio.sfxDoomNuke();
        g.shake(0.7, 20);
        g.particles.spawnCrater(this.x, this.y + 18, 56);
        g.particles.spawnRing(this.x, this.y, 285, '#ae3ec9', 20);
        g.particles.spawnRing(this.x, this.y, 195, '#ff4d2e', 12);
        g.particles.spawnBurst(this.x, this.y, ['#e599f7', '#ae3ec9', '#5f3dc4', '#ffe066', '#212529'], 80, {
          speedMin: 80, speedMax: 440, sizeMin: 8, sizeMax: 22, lifeMax: 1.25
        });
        g.particles.spawnPopup(this.x, this.y - 40, '☢️ DOOM NUKE 5×5!!', '#e599f7', 1.9);
        for (const z of g.zombies) {
          if (z.dead || z.charred || z.hypnotized) continue;
          if (Math.abs(z.row - this.row) <= 2 && Math.abs(z.x - this.x) < 265) {
            z.takeDamage(this.damage, { bypassShield: true, char: true });
          }
        }
        if (g.zomboss && !g.zomboss.dead) g.zomboss.takeDamage(650);
        const col = Math.floor((this.x - g.scene.gridLeft) / g.scene.cellW);
        g.destroyGravesInRange(this.row, col, 2);
        return;
      }

      // 火焰玉米爆米花 / 熔岩黄油命中
      if (this.kind === 'fire_corn' || this.kind === 'molten_butter') {
        const isButter = this.kind === 'molten_butter';
        window.PVZ.Audio.sfxExplosion(false);
        g.particles.spawnRing(this.x, this.y, 82, '#ff922b', 6);
        g.particles.spawnBurst(this.x, this.y, ['#fff3bf', '#ff922b', '#ff4d2e'], 18, { speedMax: 210 });
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 92) {
            z.takeDamage(this.damage, { bypassShield: true, unfreeze: true });
            if (isButter && !z.def.isVehicle) z.butterTimer = Math.max(z.butterTimer || 0, 4.2);
          }
        }
        if (g.zomboss && !g.zomboss.dead && this.x > g.zomboss.x - 150) g.zomboss.takeDamage(this.damage * 1.25);
        return;
      }

      // 玉米加农炮核爆！
      if (this.kind === 'cobmissile') {
        window.PVZ.Audio.sfxExplosion(true);
        g.shake(0.55, 16);
        g.particles.spawnRing(this.x, this.y, 210, '#ffd43b', 16);
        g.particles.spawnRing(this.x, this.y, 150, '#ff4d2e', 10);
        g.particles.spawnBurst(this.x, this.y, ['#fff3bf', '#ffd43b', '#ff922b', '#ff4d2e', '#343a40'], 60, {
          speedMin: 70, speedMax: 380, sizeMin: 7, sizeMax: 18, lifeMax: 1.0
        });
        g.particles.spawnPopup(this.x, this.y - 30, '🌽 COB BOOM!!', '#ffe066', 1.75);
        for (const z of g.zombies) {
          if (z.dead || z.charred || z.hypnotized) continue;
          if (Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 185) {
            z.takeDamage(this.damage, { bypassShield: true, char: true });
          }
        }
        if (g.zomboss && !g.zomboss.dead && this.x > g.zomboss.x - 220) g.zomboss.takeDamage(550);
        const col = Math.floor((this.x - g.scene.gridLeft) / g.scene.cellW);
        g.destroyGravesInRange(this.row, col, 1);
        return;
      }

      // 玉米粒 / 黄油命中
      if (this.kind === 'kernel' || this.kind === 'butter') {
        const isButter = this.kind === 'butter' || this.butters;
        let target = null;
        let bestD = 75;
        for (const z of g.zombies) {
          if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row) {
            const d = Math.abs(z.x - this.x);
            if (d < bestD) { bestD = d; target = z; }
          }
        }
        if (target) {
          target.takeDamage(this.damage, { bypassShield: true });
          if (isButter && !target.def.isVehicle) {
            target.butterTimer = 4.2;
            g.particles.spawnPopup(target.x, target.y - 52, '🧈 定身!', '#ffe066', 0.95);
          }
        } else if (g.zomboss && !g.zomboss.dead && this.x > g.zomboss.x - 130) {
          g.zomboss.takeDamage(this.damage * (g.zomboss.headDown ? 1.85 : 0.9));
        }
        g.particles.spawnBurst(this.x, this.y, ['#fff3bf', '#ffd43b'], isButter ? 12 : 6);
        return;
      }

      const isIce = this.chills;
      window.PVZ.Audio.sfxMelonSplash(isIce);
      g.particles.spawnRing(this.x, this.y, 72, isIce ? '#74c0fc' : '#69db2c', 6);
      g.particles.spawnBurst(
        this.x,
        this.y,
        isIce ? ['#e7f5ff', '#74c0fc', '#228be6'] : ['#ff6b6b', '#51cf66', '#2b8a3e'],
        18,
        { speedMax: 210 }
      );

      let mainTarget = null;
      let bestDist = 75;
      for (const z of g.zombies) {
        if (!z.dead && !z.charred && !z.hypnotized && z.row === this.row) {
          const d = Math.abs(z.x - this.x);
          if (d < bestDist) {
            bestDist = d;
            mainTarget = z;
          }
        }
      }
      if (mainTarget) {
        mainTarget.takeDamage(this.damage, { bypassShield: true, chill: isIce });
      } else if (g.zomboss && !g.zomboss.dead && this.x > g.zomboss.x - 130) {
        g.zomboss.takeDamage(this.damage * (g.zomboss.headDown ? 1.85 : 0.9));
      }
      for (const z of g.zombies) {
        if (z === mainTarget || z.dead || z.charred || z.hypnotized) continue;
        if (Math.abs(z.row - this.row) <= 1 && Math.abs(z.x - this.x) < 105) {
          z.takeDamage(this.splashDamage, { bypassShield: true, chill: isIce, silent: true });
        }
      }
    }
  }

  // ==================== 僵王博士 · 经典机甲 / 究极冰火机甲 / 🌌深渊虚空泰坦僵王 (Dr. Zomboss) ====================
  class ZombossBoss {
    constructor(game, opts = {}) {
      this.game = game;
      this.variant = opts.variant || (opts.isHybrid ? 'hybrid' : 'classic'); // classic | hybrid | void
      this.isVoid = this.variant === 'void';
      this.isHybrid = this.variant === 'hybrid' || this.isVoid;
      this.bossTitle = opts.bossTitle || (this.isVoid ? '🌌 深渊虚空泰坦僵王' : this.isHybrid ? '🔥 究极冰火机甲僵王' : '🤖 僵王博士机甲');
      this.customPool = opts.summonPool || null;
      this.maxHp = opts.maxHp || (this.isVoid ? 80000 : this.isHybrid ? 55000 : 40000);
      this.hp = this.maxHp;
      this.displayHp = this.maxHp; // 白色延迟掉血槽（Ghost HP）！
      this.x = 1145;
      this.y = 370;
      this.state = 'idle'; // idle | fireball | iceball | dualball | voidball | emp | stunned | dying
      this.stateTimer = this.isVoid ? 7.5 : this.isHybrid ? 8.2 : 9.5;
      this.targetRow = 2;
      this.targetRow2 = 3;
      this.headDown = false;
      this.headDip = 0; // 0 = 站直高位, 1 = 低头张嘴放球
      this.hitFlash = 0;
      this.stunTimer = 0;
      this.dead = false;
      this.dyingTimer = 0;
      this.orbs = []; // 巨型滚球 { row, x, y, kind: 'fire'|'ice'|'void' }
      this.vans = []; // 房车空投预警 { row, col, x, y, timer }
      this.stomps = []; // 原版 PvZ1 机甲巨足踩踏 2×2 预警 { row, col, x, y, timer, maxTimer }
      this.meteors = []; // 星渊陨石预警圈 { row, col, x, y, timer, maxTimer }
      this.portals = []; // 次元召唤门 { row, x, y, timer }
      this.actionCount = 0;
      this.phase = 1; // 1 | 2 | 3
      this.phase2 = false;
      this.phase3 = false;
    }

    takeDamage(amount) {
      if (this.dead || this.state === 'dying') return;
      this.hp = Math.max(0, this.hp - amount);
      this.hitFlash = 0.14;
      if (this.game && this.game.recordDamage) {
        this.game.recordDamage(Math.min(amount, 3000), this.x - 50, this.y - 40, amount >= 350);
      }
      if (this.game && this.game.ui) this.game.ui.updateProgress();
      window.PVZ.Audio.sfxHit('bucket');
      if (this.isVoid) {
        if (!this.phase2 && this.hp > 0 && this.hp <= this.maxHp * 0.66) {
          this.phase = 2;
          this.phase2 = true;
          this.game.shake(0.65, 16);
          window.PVZ.Audio.sfxDoomNuke();
          this.game.particles.spawnVortex(this.x - 30, this.y, 260, 1.0);
          this.game.ui.showBanner('🌌 深渊虚空泰坦 · 二阶段虚空暴走！次元星门开启！', 'gold', 2800);
          this.spawnDimensionPortal();
          this.spawnMinions(5);
        }
        if (!this.phase3 && this.hp > 0 && this.hp <= this.maxHp * 0.33) {
          this.phase = 3;
          this.phase3 = true;
          this.game.shake(0.85, 20);
          window.PVZ.Audio.sfxDoomNuke();
          this.game.particles.spawnVortex(this.x - 30, this.y, 330, 1.2);
          this.game.ui.showBanner('👁️ 深渊虚空泰坦 · 三阶段创世坍缩！星渊陨石雨降临！', 'red', 3000);
          this.spawnAstralMeteors(4);
          this.spawnMinions(6);
        }
      } else if (this.isHybrid) {
        if (!this.phase2 && this.hp > 0 && this.hp <= this.maxHp * 0.66) {
          this.phase = 2;
          this.phase2 = true;
          this.game.shake(0.6, 14);
          window.PVZ.Audio.sfxWaveHorn();
          this.game.particles.spawnRing(this.x - 20, this.y, 260, '#ff4d2e', 14);
          this.game.ui.showBanner('🔥 究极冰火僵王 · 二阶段烈焰过载！召唤红眼巨人！', 'red', 2600);
          this.spawnMinions(4);
        }
        if (!this.phase3 && this.hp > 0 && this.hp <= this.maxHp * 0.33) {
          this.phase = 3;
          this.phase3 = true;
          this.game.shake(0.75, 18);
          window.PVZ.Audio.sfxDoomNuke();
          this.game.particles.spawnRing(this.x - 20, this.y, 320, '#ae3ec9', 16);
          this.game.ui.showBanner('👑 究极冰火僵王 · 三阶段终极形态！冰火双球连轰！', 'gold', 2800);
          this.spawnMinions(5);
        }
      } else if (!this.phase2 && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
        this.phase = 2;
        this.phase2 = true;
        this.game.shake(0.5, 11);
        window.PVZ.Audio.sfxWaveHorn();
        this.game.ui.showBanner('🔥 僵王机甲进入二阶段狂暴！火力全开！', 'red', 2400);
      }
      if (this.hp <= 0) {
        this.state = 'dying';
        this.dyingTimer = 2.6;
        this.orbs = [];
        this.vans = [];
        this.stomps = [];
        this.meteors = [];
        this.portals = [];
        window.PVZ.Audio.sfxExplosion(true);
        this.game.shake(0.85, 18);
        if (this.isVoid) {
          for (let k = 0; k < 8; k++) {
            this.game.spawnCoin(this.x - 80 + (Math.random() - 0.5) * 160, this.y + (Math.random() - 0.5) * 160, 'diamond');
          }
          if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(this.game, 'beat_void_boss');
          this.game.ui.showBanner('🌌 弑神传奇！！深渊虚空泰坦僵王彻底湮灭！！', 'gold', 3400);
        } else if (this.isHybrid) {
          for (let k = 0; k < 5; k++) {
            this.game.spawnCoin(this.x - 80 + (Math.random() - 0.5) * 140, this.y + (Math.random() - 0.5) * 140, 'diamond');
          }
          if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(this.game, 'beat_hybrid_boss');
          this.game.ui.showBanner('👑 弑神成功！究极冰火机甲僵王彻底崩毁！！', 'gold', 3200);
        } else {
          this.game.ui.showBanner('🏳️ 僵王机甲彻底瘫痪！！', 'gold', 3000);
        }
        for (const z of this.game.zombies) {
          if (!z.dead) z.takeDamage(99999, { bypassShield: true, char: true });
        }
      }
    }

    spawnAstralMeteors(count = 3) {
      const g = this.game;
      const targets = g.plants.filter((p) => !p.dead && !p.def.instant && !p.def.untargetable);
      for (let i = 0; i < count; i++) {
        let r, c;
        if (targets.length > 0 && Math.random() < 0.72) {
          const tp = targets[Math.floor(Math.random() * targets.length)];
          r = tp.row; c = tp.col;
        } else {
          r = Math.floor(Math.random() * g.scene.rows);
          c = 1 + Math.floor(Math.random() * (g.scene.cols - 2));
        }
        const p = g.cellCenter(r, c);
        this.meteors.push({ row: r, col: c, x: p.x, y: p.y, timer: 1.75, maxTimer: 1.75 });
      }
      window.PVZ.Audio.sfxWaveHorn();
    }

    spawnDimensionPortal() {
      const g = this.game;
      const r = Math.floor(Math.random() * g.scene.rows);
      const c = 4 + Math.floor(Math.random() * 3);
      const p = g.cellCenter(r, c);
      this.portals.push({ row: r, x: p.x, y: p.y, timer: 2.0, spawned: false });
      g.particles.spawnVortex(p.x, p.y, 110, 1.1);
      window.PVZ.Audio.sfxHypno();
    }

    counterWithIceShroom() {
      let countered = false;
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        if (this.orbs[i].kind === 'fire') {
          const o = this.orbs[i];
          this.game.particles.spawnBurst(o.x, o.y, ['#74c0fc', '#e7f5ff', '#ffffff'], 30, { speedMax: 240 });
          this.game.particles.spawnPopup(o.x, o.y - 30, '❄️ 灭火球成功!!', '#a5f3fc', 1.45);
          this.orbs.splice(i, 1);
          countered = true;
        }
      }
      if (this.state === 'fireball' || this.state === 'dualball' || this.headDown) {
        this.state = 'stunned';
        this.stunTimer = 5.2;
        this.headDown = true;
        this.takeDamage(this.isHybrid ? 1400 : 260);
        this.game.particles.spawnPopup(this.x - 40, this.y - 90, '❄️ 僵王冰封僵直 5 秒! 集火输出!', '#a5f3fc', 1.35);
        countered = true;
      }
      return countered;
    }

    counterWithJalapeno(row) {
      let countered = false;
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        if (this.orbs[i].kind === 'ice' && this.orbs[i].row === row) {
          const o = this.orbs[i];
          this.game.particles.spawnBurst(o.x, o.y, ['#ff922b', '#ffd43b', '#e7f5ff'], 30, { speedMax: 240 });
          this.game.particles.spawnPopup(o.x, o.y - 30, '🌶️ 融化冰球!!', '#ffd43b', 1.45);
          this.orbs.splice(i, 1);
          countered = true;
        }
      }
      if (this.headDown && (Math.abs(this.targetRow - row) <= 1 || this.isHybrid)) {
        const dmg = this.isHybrid ? 1800 : 450;
        this.takeDamage(dmg);
        this.game.particles.spawnPopup(this.x - 40, this.y - 90, `🌶️ 烈焰重创僵王 -${dmg}!!`, '#ff922b', 1.4);
        if (this.state === 'iceball' || this.state === 'dualball') {
          this.state = 'stunned';
          this.stunTimer = 4.2;
        }
        countered = true;
      }
      return countered;
    }

    update(dt) {
      const g = this.game;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.displayHp > this.hp) {
        this.displayHp = Math.max(this.hp, this.displayHp - (this.displayHp - this.hp) * Math.min(1, dt * 4.2) - this.maxHp * 0.02 * dt);
      }

      if (this.state === 'dying') {
        this.dyingTimer -= dt;
        this.headDip = Math.min(1, this.headDip + dt * 1.4);
        if (Math.random() < dt * 10) {
          g.particles.spawnBurst(this.x - 30 + (Math.random() - 0.5) * 140, this.y + (Math.random() - 0.5) * 140, ['#ff922b', '#ffd43b', '#ff4d2e', '#dee2e6'], 16, { speedMax: 240 });
          window.PVZ.Audio.sfxExplosion(false);
        }
        if (this.dyingTimer <= 0) {
          this.dead = true;
          if (g.mode === 'sandbox') {
            g.zomboss = null;
            g.particles.spawnPopup(640, 260, `🏆 ${this.bossTitle} 已被击破!`, '#ffe066', 1.6);
          } else if (g.mode === 'bossrush' && g.onBossRushStageCleared) {
            g.onBossRushStageCleared();
          } else {
            g.triggerVictory();
          }
        }
        return;
      }

      // 星渊陨石雨预警结算
      for (let i = this.meteors.length - 1; i >= 0; i--) {
        const m = this.meteors[i];
        m.timer -= dt;
        if (m.timer <= 0) {
          g.shake(0.38, 12);
          window.PVZ.Audio.sfxExplosion(true);
          g.particles.spawnVortex(m.x, m.y, 125, 0.7);
          g.particles.spawnRing(m.x, m.y, 130, '#ae3ec9', 10);
          g.particles.spawnBurst(m.x, m.y, ['#ae3ec9', '#e599f7', '#ff6b6b', '#ffe066'], 28, { speedMax: 240 });
          const tile = g.getTile(m.row, m.col);
          const victim = g.getTileTopPlant(tile, false);
          if (victim && !victim.dead) victim.takeDamage(3200);
          this.meteors.splice(i, 1);
        }
      }

      // 次元召唤门结算
      for (let i = this.portals.length - 1; i >= 0; i--) {
        const pt = this.portals[i];
        pt.timer -= dt;
        if (!pt.spawned && pt.timer <= 1.0) {
          pt.spawned = true;
          const pool = ['void_walker', 'shield_mech', 'frost_mage', 'cyber_disco', 'necromancer'];
          for (let k = 0; k < 2; k++) {
            const zt = pool[Math.floor(Math.random() * pool.length)];
            g.zombies.push(new Zombie(zt, pt.row, pt.x + (k - 0.5) * 32, g));
          }
          g.particles.spawnPopup(pt.x, pt.y - 48, '🌌 次元星门空降精英!!', '#e599f7', 1.25);
        }
        if (pt.timer <= 0) this.portals.splice(i, 1);
      }

      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        // 对齐原版 PvZ1 滚球速度（约 120px/s，横穿屋顶需 7.5~8 秒，留足寒冰菇/火爆辣椒反制时间！）
        o.x -= (this.isHybrid ? 135 : 120) * dt;
        o.y = g.getRoofY(o.row, o.x) - 10;
        if (Math.random() < dt * 18) {
          g.particles.spawnBurst(o.x + 24, o.y, o.kind === 'fire' ? ['#ff4d2e', '#ff922b', '#ffd43b'] : ['#74c0fc', '#e7f5ff'], 2, { speedMax: 75 });
        }
        const col = g.xToCol(o.row, o.x);
        if (col >= 0 && col < g.scene.cols) {
          if (!o.hitPlantIds) o.hitPlantIds = new Set();
          const tile = g.getTile(o.row, col);
          // 同一滚球对同一株植物仅结算 1 次伤害，彻底修复每帧 60FPS 秒杀万血神盾！
          const hitDmg = this.isHybrid ? 3200 : 9999;
          const victim = g.getTileTopPlant(tile, false);
          if (victim && !victim.dead && !o.hitPlantIds.has(victim.id)) {
            o.hitPlantIds.add(victim.id);
            victim.takeDamage(hitDmg);
          }
          if (!this.isHybrid && tile.carrier && !tile.carrier.dead && !o.hitPlantIds.has(tile.carrier.id)) {
            o.hitPlantIds.add(tile.carrier.id);
            tile.carrier.takeDamage(9999);
          }
        }
        if (o.x < 120) this.orbs.splice(i, 1);
      }

      for (let i = this.vans.length - 1; i >= 0; i--) {
        const v = this.vans[i];
        if (!v.impacted) {
          v.timer -= dt;
          if (v.timer <= 0) {
            v.impacted = true;
            v.impactTimer = 0.85;
            v.maxImpact = 0.85;
            g.shake(0.48, 14);
            if (g.triggerScreenFlash) g.triggerScreenFlash('#ffae42', 0.28, 0.30);
            window.PVZ.Audio.sfxBossStomp();
            window.PVZ.Audio.sfxExplosion(false);
            g.particles.spawnRing(v.x, v.y + 18, 150, '#ff922b', 12);
            g.particles.spawnBurst(v.x, v.y + 12, ['#df7e4d', '#b85327', '#adb5bd', '#ff922b', '#ffe066'], 36, { speedMax: 280, lift: 120 });
            g.particles.spawnPopup(v.x, v.y - 42, '🚐 轰隆!! 房车砸落!', '#ff6b6b', 1.35);
            for (let dr = 0; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                const nr = v.row + dr;
                const nc = v.col + dc;
                if (nr >= 0 && nr < g.scene.rows && nc >= 0 && nc < g.scene.cols) {
                  const tile = g.getTile(nr, nc);
                  const dmg = this.isHybrid ? 4500 : 9999;
                  if (tile.armor && !tile.armor.dead) tile.armor.takeDamage(dmg);
                  else if (tile.plant && !tile.plant.dead) tile.plant.takeDamage(dmg);
                  if (!this.isHybrid && tile.carrier && !tile.carrier.dead) tile.carrier.takeDamage(9999);
                }
              }
            }
          }
        } else {
          v.impactTimer -= dt;
          if (v.impactTimer <= 0) {
            this.vans.splice(i, 1);
          }
        }
      }

      // 原版 PvZ1 僵王机甲巨足踩踏结算（2×2 区域重击 + 巨脚驻地升起演出！）
      for (let i = this.stomps.length - 1; i >= 0; i--) {
        const st = this.stomps[i];
        if (!st.impacted) {
          st.timer -= dt;
          if (st.timer <= 0) {
            st.impacted = true;
            st.impactTimer = 0.92;
            st.maxImpact = 0.92;
            g.shake(0.45, 13);
            if (g.triggerScreenFlash) g.triggerScreenFlash('#ffd43b', 0.24, 0.26);
            window.PVZ.Audio.sfxBossStomp();
            g.particles.spawnRing(st.x, st.y + 24, 145, '#ffd43b', 11);
            g.particles.spawnBurst(st.x, st.y + 24, ['#df7e4d', '#b85327', '#868e96', '#ff922b', '#ffe066'], 32, { speedMax: 260, lift: 110 });
            g.particles.spawnPopup(st.x, st.y - 36, '🦶 砰!! 巨足重踏!', '#ffd43b', 1.35);
            for (let dr = 0; dr <= 1; dr++) {
              for (let dc = 0; dc <= 1; dc++) {
                const nr = st.row + dr;
                const nc = st.col + dc;
                if (nr >= 0 && nr < g.scene.rows && nc >= 0 && nc < g.scene.cols) {
                  const tile = g.getTile(nr, nc);
                  const dmg = this.isHybrid ? 3600 : 9999;
                  if (tile.armor && !tile.armor.dead) tile.armor.takeDamage(dmg);
                  else if (tile.plant && !tile.plant.dead) tile.plant.takeDamage(dmg);
                  if (!this.isHybrid && tile.carrier && !tile.carrier.dead) tile.carrier.takeDamage(9999);
                }
              }
            }
          }
        } else {
          st.impactTimer -= dt;
          if (st.impactTimer <= 0) {
            this.stomps.splice(i, 1);
          }
        }
      }

      const wantDip = this.headDown ? 1 : 0;
      this.headDip += (wantDip - this.headDip) * Math.min(1, dt * 4.5);

      if (this.state === 'stunned') {
        this.stunTimer -= dt;
        if (this.stunTimer <= 0) {
          this.state = 'idle';
          this.headDown = false;
          this.stateTimer = 7.2;
        }
        return;
      }

      // 二/三阶段冰火蒸汽喷射特效
      if (this.phase2 && Math.random() < dt * 8) {
        g.particles.spawnBurst(
          this.x - 10, this.y - 70,
          this.phase3 ? ['#74c0fc', '#ae3ec9', '#ff4d2e', '#ffe066'] : ['#dee2e6', '#ff922b', '#ff4d2e'],
          2, { speedMax: 95, lift: 115, gravity: -40 }
        );
      }

      const paceMult = this.phase3 ? 0.78 : this.phase2 ? 0.88 : 1.0;
      this.stateTimer -= dt;
      if (this.state === 'idle') {
        if (this.stateTimer <= 0) {
          this.actionCount++;
          if (this.isVoid) {
            const r = this.actionCount % 5;
            if (r === 1) {
              this.state = 'voidball';
              this.targetRow = Math.floor(Math.random() * g.scene.rows);
              this.targetRow2 = (this.targetRow + 2) % g.scene.rows;
              this.headDown = true;
              this.stateTimer = 4.4 * paceMult;
              window.PVZ.Audio.sfxBossBall(false);
              g.ui.showBanner(`🌌 深渊虚空裂隙炮蓄力第 ${this.targetRow + 1} 路!!`, 'gold', 2200);
            } else if (r === 2) {
              this.spawnAstralMeteors(this.phase3 ? 4 : 3);
              g.ui.showBanner('☄️ 星渊陨石雨锁敌！注意护甲！', 'red', 2100);
              this.stateTimer = 7.2 * paceMult;
            } else if (r === 3) {
              this.spawnDimensionPortal();
              this.spawnMinions(this.phase3 ? 3 : 2);
              this.stateTimer = 7.8 * paceMult;
            } else if (r === 4) {
              this.state = 'dualball';
              this.targetRow = Math.floor(Math.random() * g.scene.rows);
              this.targetRow2 = (this.targetRow + 2) % g.scene.rows;
              this.headDown = true;
              this.stateTimer = 4.5 * paceMult;
              window.PVZ.Audio.sfxBossBall(true);
              g.ui.showBanner(`🌌❄️🔥 虚空冰火双球齐发!!`, 'gold', 2200);
            } else {
              const frontPlants = g.plants.filter((p) => !p.dead && !p.def.instant).sort((a, b) => b.col - a.col).slice(0, 4);
              frontPlants.forEach((fp) => {
                g.particles.spawnLightning(this.x - 65, this.y - 30, fp.x, fp.y - 10, '#ae3ec9', 3);
                fp.takeDamage(680);
              });
              window.PVZ.Audio.sfxShoot('ice');
              g.shake(0.38, 11);
              this.spawnMinions(3);
              this.stateTimer = 7.6 * paceMult;
            }
          } else if (this.isHybrid) {
            const r = this.actionCount % 5;
            if (r === 1 && !this.phase3) {
              this.state = 'iceball';
              this.targetRow = Math.floor(Math.random() * g.scene.rows);
              this.headDown = true;
              this.stateTimer = 4.6 * paceMult;
              window.PVZ.Audio.sfxBossBall(true);
              g.ui.showBanner(`❄️ 究极冰球蓄力第 ${this.targetRow + 1} 路！辣椒/高甲防御！`, 'green', 2200);
            } else if (r === 2 && !this.phase3) {
              this.state = 'fireball';
              this.targetRow = Math.floor(Math.random() * g.scene.rows);
              this.headDown = true;
              this.stateTimer = 4.6 * paceMult;
              window.PVZ.Audio.sfxBossBall(false);
              g.ui.showBanner(`🔥 究极火球蓄力第 ${this.targetRow + 1} 路！寒冰反制！`, 'red', 2200);
            } else if (r === 1 || r === 2) {
              // 三阶段专属：冰火双球同时蓄力！
              this.state = 'dualball';
              this.targetRow = Math.floor(Math.random() * g.scene.rows);
              this.targetRow2 = (this.targetRow + 2) % g.scene.rows;
              this.headDown = true;
              this.stateTimer = 4.8 * paceMult;
              window.PVZ.Audio.sfxBossBall(false);
              g.ui.showBanner(`🔥❄️ 终极冰火双球齐发（第 ${this.targetRow + 1} & ${this.targetRow2 + 1} 路）!!`, 'gold', 2400);
            } else if (r === 3) {
              // 电磁脉冲冲击：闪电劈击前排植物造成 450 伤害 + 召唤精锐军团！
              const frontPlants = g.plants.filter((p) => !p.dead && !p.def.instant).sort((a, b) => b.col - a.col).slice(0, 3);
              frontPlants.forEach((fp) => {
                g.particles.spawnLightning(this.x - 65, this.y - 30, fp.x, fp.y - 10, '#ae3ec9', 3);
                g.particles.spawnBurst(fp.x, fp.y, ['#e599f7', '#74c0fc', '#ffe066'], 12);
                fp.takeDamage(550);
              });
              window.PVZ.Audio.sfxShoot('ice');
              g.shake(0.32, 9);
              g.particles.spawnPopup(this.x - 100, this.y - 100, '⚡ 机甲电磁脉冲冲击!!', '#e599f7', 1.45);
              this.spawnMinions(this.phase3 ? 3 : 2);
              this.stateTimer = 8.0 * paceMult;
            } else {
              const vr = Math.floor(Math.random() * (g.scene.rows - 1));
              const vc = 2 + Math.floor(Math.random() * 4);
              const vp = g.cellCenter(vr, vc);
              this.vans.push({ row: vr, col: vc, x: vp.x, y: vp.y, timer: 2.8 });
              window.PVZ.Audio.sfxWaveHorn();
              this.spawnMinions(this.phase3 ? 3 : 2);
              this.stateTimer = 8.4 * paceMult;
            }
          } else {
            const r = this.actionCount % 5;
            if (r === 1) {
              this.state = 'fireball';
              this.targetRow = Math.floor(Math.random() * g.scene.rows);
              this.headDown = true;
              this.stateTimer = 5.0 * paceMult;
              window.PVZ.Audio.sfxBossBall(false);
              g.ui.showBanner(`🔥 第 ${this.targetRow + 1} 路火球蓄力！快种【寒冰菇】灭火！`, 'red', 2400);
            } else if (r === 2) {
              this.state = 'iceball';
              this.targetRow = Math.floor(Math.random() * g.scene.rows);
              this.headDown = true;
              this.stateTimer = 5.0 * paceMult;
              window.PVZ.Audio.sfxBossBall(true);
              g.ui.showBanner(`❄️ 第 ${this.targetRow + 1} 路冰球蓄力！快种【火爆辣椒】融冰！`, 'green', 2400);
            } else if (r === 3) {
              const vr = Math.floor(Math.random() * (g.scene.rows - 1));
              const vc = 1 + Math.floor(Math.random() * 4);
              const vp = g.cellCenter(vr, vc);
              this.vans.push({ row: vr, col: vc, x: vp.x, y: vp.y, timer: 2.8 });
              window.PVZ.Audio.sfxWaveHorn();
              this.spawnMinions(this.phase2 ? 2 : 1);
              this.stateTimer = 9.2 * paceMult;
            } else if (r === 4) {
              // 原版 PvZ1 机甲巨足踩踏前排 2×2 区域
              const sr = Math.floor(Math.random() * (g.scene.rows - 1));
              const sc = 4 + Math.floor(Math.random() * 3);
              const sp = g.cellCenter(sr, sc);
              this.stomps.push({ row: sr, col: sc, x: sp.x + 36, y: sp.y + 10, timer: 2.4, maxTimer: 2.4 });
              window.PVZ.Audio.sfxBossStomp();
              g.ui.showBanner('🦶 僵王抬起巨足！注意前排踩踏预警！', 'gold', 2100);
              this.stateTimer = 8.4 * paceMult;
            } else {
              this.spawnMinions(this.phase2 ? 3 : 2);
              this.stateTimer = 8.6 * paceMult;
            }
          }
        }
      } else if (this.state === 'fireball' || this.state === 'iceball' || this.state === 'dualball' || this.state === 'voidball') {
        if (this.stateTimer <= 0) {
          if (this.state === 'voidball') {
            this.orbs.push({ row: this.targetRow, x: this.x - 75, y: g.getRoofY(this.targetRow, this.x - 75), kind: 'void' });
            if (this.phase2) {
              this.orbs.push({ row: this.targetRow2, x: this.x - 75, y: g.getRoofY(this.targetRow2, this.x - 75), kind: 'void' });
            }
            window.PVZ.Audio.sfxDoomNuke();
          } else if (this.state === 'dualball') {
            this.orbs.push({ row: this.targetRow, x: this.x - 75, y: g.getRoofY(this.targetRow, this.x - 75), kind: 'fire' });
            this.orbs.push({ row: this.targetRow2, x: this.x - 75, y: g.getRoofY(this.targetRow2, this.x - 75), kind: 'ice' });
            window.PVZ.Audio.sfxBossBall(false);
          } else {
            const kind = this.state === 'fireball' ? 'fire' : 'ice';
            this.orbs.push({
              row: this.targetRow,
              x: this.x - 75,
              y: g.getRoofY(this.targetRow, this.x - 75),
              kind
            });
            window.PVZ.Audio.sfxBossBall(kind === 'ice');
          }
          g.shake(0.32, 9);
          this.headDown = false;
          this.state = 'idle';
          this.stateTimer = (this.isHybrid ? 7.4 : 8.8) * paceMult;
        }
      }
    }

    spawnMinions(count) {
      const g = this.game;
      const pool = this.customPool || (this.isVoid
        ? ['void_walker', 'shield_mech', 'frost_mage', 'necromancer', 'cyber_disco', 'red_gargantuar', 'obsidian_garg']
        : this.isHybrid
          ? (this.phase3
            ? ['mecha_football', 'cherry_zombie', 'icepea_zombie', 'cattail_balloon', 'red_gargantuar', 'golden_gargantuar']
            : this.phase2
              ? ['tallnut_zombie', 'squash_zombie', 'gatlingzombie', 'cattail_balloon', 'icecar_garg', 'red_gargantuar']
              : ['buckethead', 'peazombie', 'gatlingzombie', 'blindbox', 'tallnut_zombie', 'icecar_garg'])
          : ['basic', 'conehead', 'buckethead', 'football', 'bungee', 'catapult']);
      for (let i = 0; i < count; i++) {
        const zt = pool[Math.floor(Math.random() * pool.length)];
        const row = Math.floor(Math.random() * g.scene.rows);
        // 拉开错峰入场间距，避免多只僵尸挤成一团瞬间压境
        const z = new Zombie(zt, row, 1045 + i * 72, g, { carriesPlantFood: i === 0 && Math.random() < 0.42 });
        g.zombies.push(z);
      }
      window.PVZ.Audio.sfxZombieGroan();
    }
  }

  class Lawnmower {
    constructor(row, game) {
      this.row = row;
      this.game = game;
      this.isWater = game.scene.waterRows.includes(row);
      this.isRoof = !!game.scene.isRoof;
      this.golden = (game.save.upgrades.goldenMower || 0) > 0;
      const m = game.getRowMetrics(row);
      this.x = m.xLeft - 40;
      this.y = game.scene.isRoof ? game.getRoofY(row, this.x) + 6 : (m.yCenter + 6);
      this.active = false;
      this.used = false;
      this.speed = 0;
      this.tilt = this.isRoof ? -0.15 : 0;
      this.coinsDropped = 0;
    }

    activate() {
      if (this.active || this.used) return;
      this.active = true;
      this.speed = 240;
      window.PVZ.Audio.sfxLawnmower();
      this.game.shake(0.25, 6);
      this.game.particles.spawnBurst(this.x - 22, this.y + 8, this.isWater ? ['#e7f5ff', '#74c0fc'] : ['#dee2e6', '#adb5bd', '#ffe066'], 10, { speedMax: 110, lift: 55 });
    }

    update(dt) {
      if (!this.active || this.used) return;
      // 原版 PvZ1 割草机引擎启动加速曲线（240 -> 640 px/s）
      this.speed = Math.min(640, this.speed + 1450 * dt);
      this.x += this.speed * dt;
      if (this.isRoof) {
        this.y = this.game.getRoofY(this.row, this.x) + 6;
        const mCol = this.game.xToCol(this.row, this.x);
        const targetTilt = mCol < 4 ? -0.15 : (mCol === 4 ? -0.02 : 0.03);
        this.tilt += (targetTilt - this.tilt) * Math.min(1, dt * 10);
      }
      // 尾气白烟 / 泳池水花 / 屋顶瓦尘
      if (Math.random() < dt * 26) {
        const colors = this.isWater ? ['#e7f5ff', '#74c0fc', '#a5f3fc']
          : this.isRoof ? ['#e9ecef', '#df7e4d', '#ced4da']
          : ['#f8f9fa', '#ced4da', '#8ce959'];
        this.game.particles.spawnBurst(this.x - 28, this.y + 10, colors, 2, { speedMax: 75, lift: 45, sizeMin: 3, sizeMax: 7, lifeMax: 0.42 });
      }
      if (this.golden && this.coinsDropped < 3 && this.x > this.game.scene.gridLeft + (this.coinsDropped + 1) * 230) {
        this.coinsDropped++;
        this.game.spawnCoin(this.x, this.y - 12, 'gold');
      }
      for (const z of this.game.zombies) {
        if (!z.dead && !z.charred && z.row === this.row && Math.abs(z.x - this.x) < 48) {
          this.game.particles.spawnDebris(z.x, z.y - 38, z.y + 30, 'head');
          this.game.particles.spawnBurst(z.x, z.y - 10, ['#b5cc9b', '#ff922b', '#e9ecef'], 10, { speedMax: 180, lift: 90 });
          z.instantKill('mower');
        }
      }
      if (this.x > 1340) {
        this.active = false;
        this.used = true;
      }
    }
  }

  window.PVZ.Entities = { Plant, Zombie, Projectile, Lawnmower, ZombossBoss };
})();
