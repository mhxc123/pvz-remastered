window.PVZ = window.PVZ || {};

(function () {
  const { Config, Audio, Renderer, Particles } = window.PVZ;
  const { Plant, Zombie, Projectile, Lawnmower, ZombossBoss } = window.PVZ.Entities;

  class GameEngine {
    constructor(canvas, ui) {
      this.canvas = canvas;
      // 不透明主画布启用 alpha:false，显著降低手机端/核显 GPU 合成开销
      this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true }) || canvas.getContext('2d');
      this.ui = ui;
      this.particles = new Particles();

      this.state = 'title';
      this.time = 0;
      this.lastDt = 0.016;
      this.cameraX = 0;
      this.targetCameraX = 0;
      this.cameraPan = 0;
      this.targetCameraPan = 0;
      this.speedMult = 1;
      this.autoCollectSun = false;

      this.shakeTimer = 0;
      this.shakeMaxDuration = 0;
      this.shakeAmp = 0;
      this.hitStopTimer = 0;
      this.lastPointerType = 'mouse';
      this.screenFlash = { color: '', alpha: 0, timer: 0, duration: 0.4 };

      // 游戏时间轴任务调度器 & 跨局定时器防护
      this.matchId = 0;
      this.scheduledTasks = [];
      this.uiTimers = [];
      this._saveDebounce = null;
      this.useConveyor = false;

      this.mode = 'adventure'; // adventure | endless | conveyor
      this.levelConfig = Config.LEVELS[0];
      this.scene = Config.SCENES.day;
      this.sun = 100;
      this.plantFood = 1;
      this.score = 0;
      this.kills = 0;
      this.coinsEarnedThisMatch = 0;
      this.elapsed = 0;

      this.grid = [];
      this.plants = [];
      this.zombies = [];
      this.projectiles = [];
      this.suns = [];
      this.coins = [];
      this.pfDrops = [];
      this.lawnmowers = [];
      this.graves = [];
      this.iceTrails = [];
      this.bowlingNuts = [];
      this.vases = [];
      this.brains = [];
      this.rakes = [];
      this.flyingVaseCards = [];
      this._vaseCardOverflowQueue = [];
      this._izWinScheduled = false;
      this.hitStopTimer = 0;
      this.zomboss = null;
      this.vaseStage = 1;
      this.izombieStage = 1;
      this.fogClearTimer = 0;
      this.malletSwingTimer = 0;
      this.whackCombo = 0;
      this.whackComboTimer = 0;
      this.mysteryOpened = 0;
      this.hoverFusion = null;
      this._roofSlopeWarned = false;
      this.previewZombies = [];

      // 实时 DPS 统计与伤害跳字状态
      this.showDpsHud = false;
      this.damageEvents = [];
      this.totalDamage = 0;
      this.currentDps = 0;
      this.peakDps = 0;

      // 自由沙盒实验场配置
      this.sandboxOpts = {
        infSun: true,
        noCooldown: true,
        graftEnabled: false,
        fusionEnabled: true,
        spawnCount: 1,
        spawnRow: -1,
        freezeZombies: false
      };

      // 传送带模式状态
      this.conveyorCards = [];
      this.conveyorTimer = 0;
      this.selectedConveyorUid = null;

      this.deck = [];
      this.cooldowns = {};
      this.selectedPlant = null;
      this.aimingCob = null;
      this.shovelActive = false;
      this.pfActive = false;
      this.mouse = { x: 0, y: 0, worldX: 0, worldY: 0, down: false };
      this.hoverCell = null;

      this.waveIndex = 0;
      this.totalWaves = 8;
      this.waveTimer = 14;
      this.skySunTimer = 5;
      this.endlessFlag = 0;

      this.save = this.loadSave();
      window.PVZ.WorldArt.preloadAssets();
      this.bindEvents();
      this.initTitleBackdrop();
    }

    loadSave() {
      const defaults = {
        maxLevel: 1,
        clearedLevels: [],
        bestEndlessWave: 0,
        unlockAll: true,
        infiniteCoins: false,
        coins: 150, // 初始赠送 150 金币鼓励探索戴夫商店与禅境花园
        totalKills: 0,
        achievements: [],
        customDecks: [null, null, null],
        shakeEnabled: true,
        upgrades: {
          extraSlot: 0,
          startSun: 0,
          extraPF: 0,
          shovelRefund: 0,
          goldenMower: 0,
          luckyCoins: 0
        }
      };
      try {
        const raw = localStorage.getItem('pvz_remastered_save_v2');
        if (raw) {
          const parsed = JSON.parse(raw);
          const merged = {
            ...defaults,
            ...parsed,
            upgrades: { ...defaults.upgrades, ...(parsed.upgrades || {}) }
          };
          merged.coins = Number.isFinite(merged.coins) ? Math.max(0, Math.floor(merged.coins)) : defaults.coins;
          merged.maxLevel = Number.isFinite(merged.maxLevel) ? Math.max(1, Math.floor(merged.maxLevel)) : defaults.maxLevel;
          merged.bestEndlessWave = Number.isFinite(merged.bestEndlessWave) ? Math.max(0, Math.floor(merged.bestEndlessWave)) : 0;
          merged.totalKills = Number.isFinite(merged.totalKills) ? Math.max(0, Math.floor(merged.totalKills)) : 0;
          merged.shakeEnabled = parsed.shakeEnabled !== false;
          return merged;
        }
      } catch (e) {}
      return defaults;
    }

    persistSave(immediate = false) {
      if (this._saveDebounce) {
        clearTimeout(this._saveDebounce);
        this._saveDebounce = null;
      }
      const flush = () => {
        try {
          localStorage.setItem('pvz_remastered_save_v2', JSON.stringify(this.save));
        } catch (e) {}
      };
      if (immediate) flush();
      else this._saveDebounce = setTimeout(flush, 550);
    }

    scheduleGameTask(delaySec, fn, owner = null) {
      this.scheduledTasks.push({ t: Math.max(0, delaySec), fn, owner, matchId: this.matchId });
    }

    scheduleUiTimer(delayMs, fn) {
      const mid = this.matchId;
      const tid = setTimeout(() => {
        const idx = this.uiTimers.indexOf(tid);
        if (idx >= 0) this.uiTimers.splice(idx, 1);
        if (mid !== this.matchId) return;
        fn();
      }, delayMs);
      this.uiTimers.push(tid);
      return tid;
    }

    clearAllTimersAndEntities() {
      this.matchId++;
      this.scheduledTasks = [];
      this.uiTimers.forEach(clearTimeout);
      this.uiTimers = [];
      if (this.plants) this.plants.forEach((p) => { p.dead = true; });
      if (this.zombies) this.zombies.forEach((z) => { z.dead = true; });
    }

    getTileTopPlant(tile, includeUntargetable = false) {
      if (!tile) return null;
      if (tile.armor && !tile.armor.dead) return tile.armor;
      if (tile.grafts && tile.grafts.length > 0) {
        for (let i = tile.grafts.length - 1; i >= 0; i--) {
          const gp = tile.grafts[i];
          if (gp && !gp.dead && !gp.def.instant && (includeUntargetable || !gp.def.untargetable)) return gp;
        }
      }
      if (tile.plant && !tile.plant.dead && !tile.plant.def.instant && (includeUntargetable || !tile.plant.def.untargetable)) return tile.plant;
      if (tile.carrier && !tile.carrier.dead && (includeUntargetable || !tile.carrier.def.untargetable)) return tile.carrier;
      return null;
    }

    repackTileGrafts(row, col) {
      const tile = this.getTile(row, col);
      if (!tile) return;
      if (tile.grafts) tile.grafts = tile.grafts.filter((gp) => gp && !gp.dead);
      const basePos = this.cellCenter(row, col);
      if ((!tile.plant || tile.plant.dead) && tile.grafts && tile.grafts.length > 0) {
        tile.plant = tile.grafts.shift();
        tile.plant.graftLayer = 0;
        tile.plant.y = basePos.y;
        tile.plant.homeY = basePos.y;
      }
      if (tile.grafts) {
        tile.grafts.forEach((gp, idx) => {
          gp.graftLayer = idx + 1;
          gp.y = basePos.y - (idx + 1) * 24;
          gp.homeY = gp.y;
        });
      }
    }

    getMaxSlots() {
      return Config.BASE_MAX_SLOTS + (this.save.upgrades.extraSlot || 0);
    }

    getMaxPlantFood() {
      return Config.BASE_MAX_PLANT_FOOD + (this.save.upgrades.extraPF || 0);
    }

    isPlantUnlocked(plantId) {
      if (this.save.unlockAll) return true;
      const base = ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cherrybomb', 'chomper', 'squash', 'tallnut', 'spikeweed', 'jalapeno', 'gravebuster', 'twinsunflower'];
      if (base.includes(plantId)) return true;
      for (const lv of Config.LEVELS) {
        if (lv.unlockPlant === plantId && this.save.clearedLevels.includes(lv.id)) return true;
      }
      return false;
    }

    initTitleBackdrop() {
      this.scene = Config.SCENES.day;
      this.iceTrails = [];
      this.particles.initAmbient(this.scene);
      window.PVZ.WorldArt.initCritters(this.scene);
      this.cameraX = 0;
      this.cameraPan = 0;
      this.targetCameraPan = 0;
      this.previewZombies = [];
      const types = ['basic', 'conehead', 'buckethead', 'football', 'dancing', 'zomboni'];
      for (let i = 0; i < types.length; i++) {
        const def = Config.ZOMBIES[types[i]];
        this.previewZombies.push({
          type: types[i],
          x: 890 + i * 58,
          y: 215 + (i % 4) * 114,
          animOffset: i * 1.1,
          armorHp: def.armorHp || 0,
          maxArmorHp: def.armorHp || 0,
          shieldHp: def.shieldHp || 0,
          hasPole: false,
          eating: false
        });
      }
    }

    getRowMetrics(row) {
      const r = Math.max(0, Math.min(this.scene.rows - 1, row));
      const rb = this.scene.rowBounds && this.scene.rowBounds[r];
      if (rb) {
        const cellW = (rb.xRight - rb.xLeft) / this.scene.cols;
        const cellH = rb.yBot - rb.yTop;
        const depthScale = 0.92 + (r / Math.max(1, this.scene.rows - 1)) * 0.14;
        return { yTop: rb.yTop, yBot: rb.yBot, yCenter: (rb.yTop + rb.yBot) * 0.5, xLeft: rb.xLeft, xRight: rb.xRight, cellW, cellH, depthScale };
      }
      const yTop = this.scene.gridTop + r * this.scene.cellH;
      return {
        yTop,
        yBot: yTop + this.scene.cellH,
        yCenter: yTop + this.scene.cellH * 0.5,
        xLeft: this.scene.gridLeft,
        xRight: this.scene.gridLeft + this.scene.cols * this.scene.cellW,
        cellW: this.scene.cellW,
        cellH: this.scene.cellH,
        depthScale: 1.0
      };
    }

    getRoofY(row, x) {
      const m = this.getRowMetrics(row);
      if (!this.scene.isRoof || !this.scene.colSlopeY) return m.yCenter;
      const colFloat = Math.max(0, Math.min(this.scene.cols - 1, (x - m.xLeft) / m.cellW - 0.5));
      const c0 = Math.floor(colFloat);
      const c1 = Math.min(this.scene.cols - 1, c0 + 1);
      const frac = colFloat - c0;
      const off = this.scene.colSlopeY(c0) * (1 - frac) + this.scene.colSlopeY(c1) * frac;
      return m.yCenter + off;
    }

    cellCenter(row, col) {
      const m = this.getRowMetrics(row);
      const slopeOff = (this.scene.isRoof && this.scene.colSlopeY) ? this.scene.colSlopeY(col) : 0;
      return {
        x: m.xLeft + (col + 0.5) * m.cellW,
        y: m.yCenter + slopeOff
      };
    }

    xToCol(row, x) {
      const m = this.getRowMetrics(row);
      return Math.floor((x - m.xLeft) / m.cellW);
    }

    worldToCell(wx, wy) {
      for (let r = 0; r < this.scene.rows; r++) {
        const m = this.getRowMetrics(r);
        const c = Math.floor((wx - m.xLeft) / m.cellW);
        if (c >= 0 && c < this.scene.cols) {
          const slopeOff = (this.scene.isRoof && this.scene.colSlopeY) ? this.scene.colSlopeY(c) : 0;
          if (wy >= m.yTop + slopeOff && wy <= m.yBot + slopeOff) {
            return { row: r, col: c };
          }
        }
      }
      return null;
    }

    findUmbrellaProtecting(row, col) {
      for (const p of this.plants) {
        if (!p.dead && (p.type === 'umbrellaleaf' || p.type === 'umbrella_nut') && Math.abs(p.row - row) <= 1 && Math.abs(p.col - col) <= 1) {
          return p;
        }
      }
      return null;
    }

    findLeftmostPlantInRow(row) {
      let best = null;
      for (const p of this.plants) {
        if (!p.dead && p.row === row && !p.def.instant && p.type !== 'flowerpot') {
          if (!best || p.col < best.col) best = p;
        }
      }
      return best;
    }

    spawnEnemyBasketball(startX, startY, targetX, row, targetCol) {
      this.projectiles.push(new Projectile(startX, startY, row, 'basketball', 95, this, {
        isLob: true,
        isEnemyProj: true,
        targetX,
        targetCol,
        lobDuration: 0.95
      }));
    }

    getTile(row, col) {
      return this.grid[row][col];
    }

    hasGraveAt(row, col) {
      return this.graves.some((gr) => gr.row === row && gr.col === col);
    }

    isIceAt(row, col) {
      const trail = this.iceTrails[row];
      if (!trail || trail.timer <= 0) return false;
      const cx = this.cellCenter(row, col).x;
      return cx >= trail.minX - 10;
    }

    shake(duration, amp) {
      if (this.save && this.save.shakeEnabled === false) return;
      // 平滑阻尼微震系统：随剩余时间自然衰减 + 2x/3x 倍速大幅收敛，彻底杜绝高倍速震糊画面！
      const speedDamp = this.speedMult >= 3 ? 0.15 : this.speedMult >= 2 ? 0.38 : 1.0;
      const maxCap = this.speedMult >= 3 ? 1.0 : this.speedMult >= 2 ? 2.4 : 5.5;
      const scaledAmp = Math.min(maxCap, amp * 0.38 * speedDamp);
      const scaledDur = Math.min(0.32, duration * (this.speedMult >= 2 ? 0.55 : 0.85));
      if (scaledAmp < 0.35 || scaledDur <= 0.02) return;
      // 先结算旧振幅的当前衰减残余，避免小震动把旧大震幅永久续命！
      const curEnv = this.shakeMaxDuration > 0 && this.shakeTimer > 0
        ? Math.pow(Math.max(0, this.shakeTimer / this.shakeMaxDuration), 2)
        : 0;
      const curEffectiveAmp = (this.shakeAmp || 0) * curEnv;
      if (scaledAmp >= curEffectiveAmp * 0.85) {
        this.shakeAmp = scaledAmp;
        this.shakeTimer = scaledDur;
        this.shakeMaxDuration = scaledDur;
      }
    }

    // ==================== 六大模式入口 ====================
    prepareAdventureLevel(levelId) {
      const cfg = Config.LEVELS.find((l) => l.id === levelId) || Config.LEVELS[0];
      this.levelConfig = cfg;
      if (cfg.isZombossBoss) {
        // 4-4 屋顶决战：保持 adventure 模式（打完正常解锁 5-1！），通过 useConveyor 开启传送带发牌！
        this.mode = 'adventure';
        this.useConveyor = true;
        this.setupStage(Config.SCENES.roof, 0, 99, cfg.pool, false);
        this.useConveyor = true;
        this.zomboss = new ZombossBoss(this);
        // 预铺前 3 列花盆让玩家立刻展开阵型！
        for (let r = 0; r < this.scene.rows; r++) {
          for (let c = 0; c < 3; c++) {
            const pot = new Plant('flowerpot', r, c, this);
            this.grid[r][c].carrier = pot;
            this.plants.push(pot);
          }
        }
        const starters = ['cabbagepult', 'kernelpult', 'melonpult', 'iceshroom', 'jalapeno'];
        starters.forEach((pid, i) => {
          this.conveyorCards.push({ uid: `boss_${Date.now()}_${i}`, plantId: pid, x: 10 + i * 64 });
        });
        this.conveyorTimer = 3.8;
        Audio.startBGM('boss');
        this.beginReadySequence();
        return;
      }
      this.mode = 'adventure';
      this.setupStage(Config.SCENES[cfg.scene], cfg.startSun, cfg.totalWaves, cfg.pool, true);
      if (cfg.scene === 'roof') {
        // 经典屋顶开局赠送前 2 列基础花盆
        for (let r = 0; r < this.scene.rows; r++) {
          for (let c = 0; c < 2; c++) {
            const pot = new Plant('flowerpot', r, c, this);
            this.grid[r][c].carrier = pot;
            this.plants.push(pot);
          }
        }
      }
    }

    prepareEndless(sceneId) {
      this.mode = 'endless';
      const scene = Config.SCENES[sceneId] || Config.SCENES.day;
      const pool = sceneId === 'pool'
        ? ['basic', 'conehead', 'buckethead', 'ducky', 'polevaulter', 'newspaper', 'screendoor', 'football', 'dancing', 'zomboni', 'gargantuar']
        : sceneId === 'fog'
          ? ['basic', 'conehead', 'buckethead', 'ducky', 'balloon', 'digger', 'screendoor', 'football', 'dancing', 'gargantuar']
          : sceneId === 'roof'
            ? ['basic', 'conehead', 'buckethead', 'bungee', 'catapult', 'screendoor', 'football', 'gargantuar']
            : ['basic', 'conehead', 'buckethead', 'polevaulter', 'newspaper', 'screendoor', 'football', 'dancing', 'zomboni', 'gargantuar'];
      this.levelConfig = {
        id: 99,
        code: '无尽',
        name: `无尽生存 · ${scene.name}`,
        scene: sceneId,
        startSun: 175,
        flags: 10,
        totalWaves: 999,
        recommended: sceneId === 'night'
          ? ['sunshroom', 'puffshroom', 'gravebuster', 'melonpult', 'wintermelon', 'tallnut', 'cherrybomb', 'jalapeno']
          : sceneId === 'pool'
            ? ['sunflower', 'lilypad', 'repeater', 'gatlingpea', 'torchwood', 'melonpult', 'wintermelon', 'jalapeno']
            : sceneId === 'fog'
              ? ['sunshroom', 'lilypad', 'plantern', 'cactus', 'blover', 'magnetshroom', 'starfruit', 'gloomshroom']
              : sceneId === 'roof'
                ? ['sunflower', 'flowerpot', 'cabbagepult', 'kernelpult', 'umbrellaleaf', 'melonpult', 'wintermelon', 'jalapeno']
                : ['sunflower', 'twinsunflower', 'repeater', 'gatlingpea', 'torchwood', 'tallnut', 'spikeweed', 'jalapeno'],
        intel: '无限尸潮！每坚持 2 面旗帜获得阳光与金币补给，挑战极限！',
        pool,
        waveScale: 1.25
      };
      this.setupStage(scene, 175, 999, pool, true);
      if (sceneId === 'roof') {
        for (let r = 0; r < this.scene.rows; r++) {
          for (let c = 0; c < 2; c++) {
            const pot = new Plant('flowerpot', r, c, this);
            this.grid[r][c].carrier = pot;
            this.plants.push(pot);
          }
        }
      }
    }

    prepareVasebreaker(stage = 1) {
      this.mode = 'vasebreaker';
      this.vaseStage = stage;
      const scene = Config.SCENES.day;
      this.levelConfig = {
        id: 90 + stage,
        code: `砸罐 ${stage}`,
        name: `经典迷你游戏 · 砸罐子 第 ${stage} 关`,
        scene: 'day',
        startSun: 0,
        flags: 1,
        totalWaves: 1,
        pool: ['basic', 'conehead', 'buckethead', 'football', 'gargantuar']
      };
      this.setupStage(scene, 0, 1, this.levelConfig.pool, false);
      // 布置神秘陶罐（约 40% 绿罐含必出 1 株路灯花照罐透视，第 2+ 关巨人封顶且不贴脸最左列！）
      const startCol = stage === 1 ? 4 : 3;
      const cells = [];
      for (let r = 0; r < scene.rows; r++) {
        for (let c = startCol; c < scene.cols; c++) cells.push({ row: r, col: c });
      }
      for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cells[i], cells[j]] = [cells[j], cells[i]];
      }
      const plantLoot = ['peashooter', 'repeater', 'snowpea', 'squash', 'wallnut', 'potatomine', 'threepeater', 'cherrybomb', 'chomper', 'kernelpult'];
      const plantCount = Math.ceil(cells.length * 0.48);
      const greenCount = Math.max(4, Math.round(plantCount * 0.42));
      const maxGargs = stage === 1 ? 0 : (stage === 2 ? 1 : 2);
      const baseZombiePool = stage === 1
        ? ['basic', 'basic', 'basic', 'conehead', 'conehead', 'buckethead', 'newspaper']
        : ['basic', 'conehead', 'conehead', 'buckethead', 'screendoor', 'football', 'newspaper'];
      let gargsPlaced = 0;

      cells.forEach((cell, idx) => {
        const pos = this.cellCenter(cell.row, cell.col);
        const isPlant = idx < plantCount;
        const isGreen = isPlant && idx < greenCount;
        let rewardId;
        if (isPlant) {
          // 绿罐 0 号固定保底给 1 株【路灯花】，完美还原原版 PvZ1 照罐透视核心策略！
          rewardId = idx === 0 ? 'plantern' : plantLoot[(idx - 1) % plantLoot.length];
        } else {
          if (gargsPlaced < maxGargs && cell.col > startCol) {
            rewardId = 'gargantuar';
            gargsPlaced++;
          } else {
            rewardId = baseZombiePool[Math.floor(Math.random() * baseZombiePool.length)];
          }
        }
        this.vases.push({
          id: `v_${idx}`,
          row: cell.row,
          col: cell.col,
          x: pos.x,
          y: pos.y,
          isGreen,
          phase: Math.random() * 6,
          rewardType: isPlant ? 'plant' : 'zombie',
          rewardId
        });
      });
      this.totalVasesInitial = this.vases.length;
      this.beginReadySequence();
    }

    prepareIZombie(stage = 1) {
      this.mode = 'izombie';
      const levels = Config.IZOMBIE_LEVELS;
      const idx = ((stage - 1) % levels.length);
      const lv = levels[idx];
      this.izombieStage = stage;
      const scene = Config.SCENES.night;
      this.levelConfig = {
        id: 95 + stage,
        code: `我是僵尸 ${stage}`,
        name: lv.name,
        scene: 'night',
        startSun: lv.startSun,
        flags: 1,
        totalWaves: 1,
        intel: lv.hint,
        pool: ['basic']
      };
      this.setupStage(scene, lv.startSun, 1, ['basic'], false);
      this.sun = lv.startSun;
      this.graves = [];
      this.lawnmowers = []; // 我是僵尸模式左侧摆 5 颗大脑，没有割草机！
      this.brains = [];
      for (let r = 0; r < scene.rows; r++) {
        const m = this.getRowMetrics(r);
        this.brains.push({ row: r, x: m.xLeft - 42, y: m.yCenter, eaten: false, hp: 100, bitePulse: 0 });
      }
      // 布置敌方植物防线
      lv.layout.forEach((rowItems, r) => {
        rowItems.forEach((item) => {
          const p = new Plant(item.type, r, item.col, this);
          p.asleep = false;
          p.armed = true; // 土豆雷直接就绪！
          this.grid[r][item.col].plant = p;
          this.plants.push(p);
        });
      });
      this.deck = Config.IZOMBIE_CARDS.map((c) => c.id);
      this.totalVasesInitial = this.vases.length;
      this.beginReadySequence();
    }

    eatBrain(row, x, y) {
      const br = this.brains[row];
      if (!br || br.eaten) return;
      br.eaten = true;
      br.hp = 0;
      Audio.sfxBrainEat();
      this.sun += 50;
      this.particles.spawnBurst(br.x, br.y, ['#ffc9de', '#f06595', '#ffe066'], 24, { speedMax: 230, lift: 80 });
      this.particles.spawnPopup(br.x + 42, br.y - 26, '🧠 吃掉大脑! +50☀️', '#f783ac', 1.35);
      this.ui.updateHUD(true);
      this.ui.updateProgress();
      if (this.brains.every((b) => b.eaten) && !this._izWinScheduled) {
        this._izWinScheduled = true;
        this.ui.showBanner('大 脑 全 灭 ！', 'gold', 1200);
        this.scheduleUiTimer(850, () => {
          if (this.state === 'playing') this.triggerVictory();
        });
      }
    }

    findVaseAtPos(worldX, worldY, touchBonus = 0) {
      let best = null;
      let bestD = 48 + touchBonus;
      for (const v of this.vases) {
        const d = Math.hypot(worldX - v.x, worldY - (v.y - 10));
        if (d < bestD) {
          bestD = d;
          best = v;
        }
      }
      return best;
    }

    trySmashVaseAt(row, col, directVase = null) {
      const idx = directVase
        ? this.vases.indexOf(directVase)
        : this.vases.findIndex((v) => v.row === row && v.col === col);
      if (idx === -1) return false;
      const v = this.vases[idx];

      // 传送带满 8 张防溢出保护：绿罐阻止误砸防吞卡，棕罐植物则自动进候补队列待空位立刻滑入！
      const usedBeltSlots = this.conveyorCards.length + (this.flyingVaseCards ? this.flyingVaseCards.length : 0);
      if (v.isGreen && usedBeltSlots >= 8) {
        Audio.sfxError();
        this.particles.spawnPopup(v.x, v.y - 34, '⚠️ 传送带已满(8/8)，先种下植物再砸绿罐！', '#ffd43b', 1.0);
        return true;
      }

      this.vases.splice(idx, 1);
      Audio.sfxVaseBreak();
      this.hitStopTimer = Math.max(this.hitStopTimer || 0, 0.042);
      this.shake(0.16, 5);
      const shardKind = v.isGreen ? 'vase_green' : 'vase_brown';
      for (let k = 0; k < 3; k++) {
        this.particles.spawnDebris(v.x + (Math.random() - 0.5) * 18, v.y - 16, v.y + 30, shardKind);
      }
      this.particles.spawnRing(v.x, v.y - 8, 56, v.isGreen ? '#69db7c' : '#e89b62', 5);
      this.particles.spawnBurst(
        v.x, v.y - 8,
        v.isGreen ? ['#51cf66', '#b2f2bb', '#2b8a3e'] : ['#cf6a3b', '#8d4a26', '#f3c69f'],
        20, { speedMax: 230, lift: 90, shape: 'rect' }
      );
      if (v.rewardType === 'plant') {
        const pDef = Config.PLANTS[v.rewardId];
        const targetSlot = Math.min(7, usedBeltSlots);
        const destX = 128 + targetSlot * 64;
        const destY = 48;
        this.flyingVaseCards.push({
          plantId: v.rewardId,
          startX: v.x,
          startY: v.y - 14,
          ctrlX: (v.x + destX) * 0.5,
          ctrlY: Math.min(v.y - 120, 120),
          destX,
          destY,
          x: v.x,
          y: v.y - 14,
          t: 0,
          dur: 0.36,
          scale: 1.0,
          rot: 0
        });
        this.particles.spawnPopup(v.x, v.y - 32, `🌱 获得【${pDef.name}】!`, '#8ce959', 1.1);
      } else {
        const z = new Zombie(v.rewardId, v.row, v.x, this);
        this.zombies.push(z);
        Audio.sfxZombieGroan();
        this.particles.spawnPopup(v.x, v.y - 34, `🧟 ${Config.ZOMBIES[v.rewardId].name}!`, '#ff8787', 1.05);
      }
      this.ui.updateHUD();
      this.ui.updateProgress();
      return true;
    }

    prepareConveyorBlitz() {
      this.mode = 'conveyor';
      const scene = Config.SCENES.day;
      const pool = ['basic', 'conehead', 'buckethead', 'polevaulter', 'newspaper', 'screendoor', 'football', 'dancing', 'zomboni', 'gargantuar'];
      this.levelConfig = {
        id: 88,
        code: '传送带',
        name: '传送带大乱斗 · 极速防卫',
        scene: 'day',
        startSun: 0,
        flags: 3,
        totalWaves: 16,
        pool,
        waveScale: 1.45
      };
      this.setupStage(scene, 0, 16, pool, false);
      const starters = ['peashooter', 'repeater', 'wallnut', 'squash'];
      starters.forEach((pid, i) => {
        this.conveyorCards.push({ uid: `cv_${Date.now()}_${i}`, plantId: pid, x: 10 + i * 64 });
      });
      this.conveyorTimer = 2.6;
      this.totalVasesInitial = this.vases.length;
      this.beginReadySequence();
    }

    prepareBowling() {
      this.mode = 'bowling';
      const scene = Config.SCENES.day;
      const pool = ['basic', 'conehead', 'buckethead', 'polevaulter', 'newspaper', 'football'];
      this.levelConfig = {
        id: 89,
        code: '保龄球',
        name: '经典迷你游戏 · 坚果保龄球',
        scene: 'day',
        startSun: 0,
        flags: 2,
        totalWaves: 12,
        pool,
        waveScale: 1.35
      };
      this.setupStage(scene, 0, 12, pool, false);
      this.waveTimer = 6.5;
      this._bowlingPlainStreak = 0;
      const starters = ['wallnut', 'wallnut', 'explodenut', 'wallnut'];
      starters.forEach((pid, i) => {
        this.conveyorCards.push({ uid: `bw_${Date.now()}_${i}`, plantId: pid, x: 10 + i * 64 });
      });
      this.conveyorTimer = 1.8;
      this.totalVasesInitial = this.vases.length;
      this.beginReadySequence();
    }

    prepareWhack() {
      this.mode = 'whack';
      const scene = Config.SCENES.night;
      const pool = ['basic', 'conehead', 'buckethead', 'newspaper', 'jackbox'];
      this.levelConfig = {
        id: 94,
        code: '锤僵尸',
        name: '经典迷你游戏 · 锤僵尸大乱斗',
        scene: 'night',
        startSun: 150,
        flags: 3,
        totalWaves: 26,
        pool,
        waveScale: 1.0
      };
      this.setupStage(scene, 150, 26, pool, false);
      // 铺设 9 座夜间墓碑，僵尸将不断从墓碑中破土冒头！
      this.graves = [];
      const graveCoords = [
        [0, 3], [0, 6], [1, 5], [1, 8], [2, 4], [2, 7], [3, 3], [3, 6], [4, 5], [4, 8]
      ];
      graveCoords.forEach(([r, c], idx) => {
        const pos = this.cellCenter(r, c);
        this.graves.push({ row: r, col: c, x: pos.x, y: pos.y, variant: idx });
      });
      this.deck = ['potatomine', 'iceshroom', 'cherrybomb', 'jalapeno'];
      this.cooldowns = { potatomine: 0, iceshroom: 0, cherrybomb: 0, jalapeno: 0 };
      this.whackSpawned = 0;
      this.whackTotal = 26;
      this.whackTimer = 1.6;
      this.whackCombo = 0;
      this.whackComboTimer = 0;
      this.malletSwingTimer = 0;
      Audio.startBGM('whack');
      this.beginReadySequence();
    }

    // ==================== B 站神改版四大模式入口 ====================
    prepareBModLevel(levelId) {
      const lv = (window.PVZ.Fusion.BMOD_LEVELS || []).find((l) => l.id === levelId) || window.PVZ.Fusion.BMOD_LEVELS[0];
      this.mode = lv.category === 'fusion' ? 'fusion' : 'hybrid';
      this.levelConfig = lv;
      const scene = Config.SCENES[lv.scene] || Config.SCENES.day;
      this.setupStage(scene, lv.startSun, lv.totalWaves, lv.pool, true);
    }

    prepareGraftMode(sceneId = 'day') {
      this.mode = 'graft';
      const scene = Config.SCENES[sceneId] || Config.SCENES.day;
      const pool = ['conehead', 'buckethead', 'football', 'peazombie', 'gatlingzombie', 'blindbox', 'mower_zombie', 'jalapenozombie', 'icecar_garg', 'gargantuar'];
      this.levelConfig = {
        id: 401,
        code: '嫁接版',
        name: `B站嫁接版 · ${scene.name}叠叠乐`,
        scene: sceneId,
        startSun: 350,
        flags: 3,
        totalWaves: 18,
        recommended: ['peasunflower', 'gatlingpea', 'torchwood', 'icecattail', 'cherrygatling', 'tallicefruit', 'wildgatling', 'obsidian_tallnut'],
        intel: '同一格草坪最多自由嫁接叠加 4 株植物同时开火！把向日葵、机枪、火炬与香蒲叠成通天防线吧！',
        pool,
        waveScale: 1.85
      };
      this.setupStage(scene, 350, 18, pool, true);
    }

    prepareMysteryMode(sceneId = 'day') {
      this.mode = 'mystery';
      const scene = Config.SCENES[sceneId] || Config.SCENES.day;
      const pool = ['basic', 'conehead', 'buckethead', 'blindbox', 'peazombie', 'gatlingzombie', 'mower_zombie', 'jalapenozombie', 'football', 'jackbox', 'icecar_garg'];
      this.levelConfig = {
        id: 402,
        code: '盲盒版',
        name: `随机植物盲盒 · ${scene.name}大乱斗`,
        scene: sceneId,
        startSun: 275,
        flags: 3,
        totalWaves: 16,
        pool,
        waveScale: 1.55
      };
      this.setupStage(scene, 275, 16, pool, false);
      this.deck = window.PVZ.Fusion.MYSTERY_CARDS.map((c) => c.id);
      this.cooldowns = { mystery_common: 0, mystery_hybrid: 0, mystery_ultimate: 0 };
      this.mysteryOpened = 0;
      this.beginReadySequence();
    }

    // ==================== 🧪 自由沙盒实验场模式 ====================
    prepareSandbox(sceneId = 'day') {
      this.mode = 'sandbox';
      const scene = Config.SCENES[sceneId] || Config.SCENES.day;
      const pool = ['basic', 'conehead', 'buckethead', 'football', 'gargantuar', 'red_gargantuar', 'golden_gargantuar', 'mecha_football'];
      this.levelConfig = {
        id: 501,
        code: '沙盒',
        name: `自由沙盒实验场 · ${scene.name}`,
        scene: sceneId,
        startSun: 99999,
        flags: 1,
        totalWaves: 999,
        recommended: ['astral_world_tree', 'heavenly_vine_armor', 'omniverse_prism_god', 'plasma_laser_bean', 'crimson_pokra_king', 'butter_titan_lettuce', 'void_rice_bomber', 'genesis_titan_cannon'],
        intel: '自由测试 152 株植物 vs 38 种僵尸 & 三大终极僵王！支持无限阳光、零冷却、4层嫁接、实时融合、阵型存档、热换卡与秒伤 DPS 实测！',
        pool,
        waveScale: 1.0
      };
      this.sandboxOpts = {
        infSun: true,
        noCooldown: true,
        graftEnabled: false,
        fusionEnabled: true,
        spawnCount: 1,
        spawnRow: -1,
        freezeZombies: false
      };
      this.showDpsHud = true;
      this.setupStage(scene, 99999, 999, pool, true);
      if (sceneId === 'roof') {
        for (let r = 0; r < scene.rows; r++) {
          for (let c = 0; c < scene.cols; c++) {
            const pot = new Plant('flowerpot', r, c, this);
            this.grid[r][c].carrier = pot;
            this.plants.push(pot);
          }
        }
      }
    }

    sandboxResetDps() {
      this.damageEvents = [];
      this.totalDamage = 0;
      this.currentDps = 0;
      this.peakDps = 0;
      if (this.ui && this.ui.updateDpsPanel) this.ui.updateDpsPanel();
      this.particles.spawnPopup(1120, 125, '🔄 DPS 统计已归零', '#74c0fc', 1.0);
    }

    sandboxFillPlantFood() {
      this.plantFood = this.getMaxPlantFood();
      this.ui.updateHUD();
      Audio.sfxPlantFood();
      this.particles.spawnPopup(640, 220, '⚡ 能量豆已补满!', '#a8ff47', 1.15);
    }

    sandboxSpawnZombie(zType, count = 1, row = -1) {
      if (this.state !== 'playing') return;
      const def = Config.ZOMBIES[zType];
      if (!def) return;
      const useRow = row >= 0 && row < this.scene.rows ? row : (this.sandboxOpts.spawnRow >= 0 && this.sandboxOpts.spawnRow < this.scene.rows ? this.sandboxOpts.spawnRow : -1);
      for (let i = 0; i < count; i++) {
        const r = useRow >= 0 ? useRow : this.pickValidRow(zType);
        const z = new Zombie(zType, r, 1140 + (i % 5) * 34 + Math.random() * 24, this);
        this.zombies.push(z);
      }
      Audio.sfxZombieGroan();
      this.particles.spawnPopup(1040, 170, `🧪 投放 ${def.name} ×${count}${useRow >= 0 ? ` (第${useRow + 1}路)` : ''}`, '#74c0fc', 1.15);
      this.ui.updateProgress();
      if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(this, 'sandbox_creator');
    }

    sandboxSpawnBoss(variant = 'hybrid') {
      if (this.state !== 'playing') return;
      const isVoid = variant === 'void';
      this.zomboss = new ZombossBoss(this, {
        variant: isVoid ? 'void' : 'hybrid',
        isHybrid: true,
        maxHp: isVoid ? 68000 : 38000
      });
      Audio.startBGM('boss');
      this.shake(0.55, 14);
      this.ui.showBanner(
        isVoid ? '🌌 沙盒召唤：68,000 HP 深渊虚空泰坦僵王降临！！' : '🔥❄️ 沙盒召唤：38,000 HP 究极冰火机甲僵王降临！',
        isVoid ? 'gold' : 'red',
        2600
      );
      this.ui.updateProgress();
      if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(this, 'sandbox_creator');
    }

    sandboxSaveBlueprint() {
      if (this.mode !== 'sandbox') return;
      const cells = [];
      for (let r = 0; r < this.scene.rows; r++) {
        for (let c = 0; c < this.scene.cols; c++) {
          const tile = this.grid[r][c];
          if (!tile) continue;
          const entry = { r, c };
          if (tile.carrier && !tile.carrier.dead) entry.carrier = tile.carrier.type;
          if (tile.plant && !tile.plant.dead) entry.plant = tile.plant.type;
          if (tile.armor && !tile.armor.dead) entry.armor = tile.armor.type;
          if (tile.grafts && tile.grafts.length > 0) {
            entry.grafts = tile.grafts.filter((gp) => !gp.dead).map((gp) => gp.type);
          }
          if (entry.carrier || entry.plant || entry.armor || (entry.grafts && entry.grafts.length)) {
            cells.push(entry);
          }
        }
      }
      const bp = { scene: this.scene.id, deck: this.deck.slice(), cells };
      try {
        localStorage.setItem('pvz_sandbox_blueprint_v1', JSON.stringify(bp));
        this.particles.spawnPopup(640, 220, `💾 已保存沙盒阵型（${cells.length} 格植物）!`, '#a8ff47', 1.3);
        Audio.sfxCoin(false);
      } catch (e) { /* ignore */ }
    }

    sandboxLoadBlueprint() {
      if (this.mode !== 'sandbox') return;
      try {
        const raw = localStorage.getItem('pvz_sandbox_blueprint_v1');
        if (!raw) {
          this.particles.spawnPopup(640, 220, '⚠️ 尚未保存过沙盒阵型，请先点击【存阵】!', '#ffd43b', 1.2);
          return;
        }
        const bp = JSON.parse(raw);
        if (!bp || !Array.isArray(bp.cells)) return;
        this.sandboxClearPlants();
        let restored = 0;
        for (const item of bp.cells) {
          if (item.r < 0 || item.r >= this.scene.rows || item.c < 0 || item.c >= this.scene.cols) continue;
          const tile = this.grid[item.r][item.c];
          const isWater = this.scene.waterRows.includes(item.r);
          if (item.carrier && Config.PLANTS[item.carrier]) {
            const p = new Plant(item.carrier, item.r, item.c, this);
            tile.carrier = p; this.plants.push(p); restored++;
          } else if (item.plant && Config.PLANTS[item.plant]) {
            const pDef = Config.PLANTS[item.plant];
            if (isWater && !pDef.aquatic && item.plant !== 'rotobaga' && item.plant !== 'cattail') {
              const pad = new Plant('lilypad', item.r, item.c, this);
              tile.carrier = pad; this.plants.push(pad);
            } else if (this.scene.isRoof && !pDef.isPot) {
              const pot = new Plant('flowerpot', item.r, item.c, this);
              tile.carrier = pot; this.plants.push(pot);
            }
          }
          if (item.plant && Config.PLANTS[item.plant]) {
            const p = new Plant(item.plant, item.r, item.c, this);
            tile.plant = p; this.plants.push(p); restored++;
          }
          if (item.armor && Config.PLANTS[item.armor]) {
            const p = new Plant(item.armor, item.r, item.c, this);
            tile.armor = p; this.plants.push(p); restored++;
          }
          if (Array.isArray(item.grafts)) {
            tile.grafts = [];
            for (const gt of item.grafts) {
              if (!Config.PLANTS[gt]) continue;
              const p = new Plant(gt, item.r, item.c, this);
              tile.grafts.push(p); this.plants.push(p); restored++;
            }
            this.repackTileGrafts(item.r, item.c);
          }
        }
        if (Array.isArray(bp.deck) && bp.deck.length > 0) {
          this.deck = bp.deck.filter((id) => !!Config.PLANTS[id]).slice(0, this.getMaxSlots());
          this.ui.renderSeedBank();
        }
        Audio.sfxPlantFood();
        this.particles.spawnPopup(640, 220, `📂 阵型已恢复（共 ${restored} 株植物）!`, '#74c0fc', 1.35);
      } catch (e) { /* ignore */ }
    }

    sandboxExportBlueprintCode() {
      if (this.mode !== 'sandbox') return '';
      this.sandboxSaveBlueprint();
      try {
        const raw = localStorage.getItem('pvz_sandbox_blueprint_v1');
        if (!raw) return '';
        const b64 = btoa(unescape(encodeURIComponent(raw)));
        const code = `PVZ32:${b64}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).catch(() => {});
        }
        this.particles.spawnPopup(640, 210, '📤 阵型分享码已生成并复制到剪贴板!', '#a8ff47', 1.28);
        return code;
      } catch (e) {
        return '';
      }
    }

    sandboxImportBlueprintCode(rawInput) {
      if (this.mode !== 'sandbox') return false;
      const trimmed = String(rawInput || '').trim();
      if (!trimmed) return false;
      try {
        let jsonStr = trimmed;
        if (trimmed.startsWith('PVZ32:')) {
          jsonStr = decodeURIComponent(escape(atob(trimmed.slice(6))));
        }
        const bp = JSON.parse(jsonStr);
        if (!bp || !Array.isArray(bp.cells)) {
          this.particles.spawnPopup(640, 210, '⚠️ 无效的阵型分享码格式!', '#ff6b6b', 1.25);
          Audio.sfxError();
          return false;
        }
        localStorage.setItem('pvz_sandbox_blueprint_v1', JSON.stringify(bp));
        this.sandboxLoadBlueprint();
        return true;
      } catch (e) {
        this.particles.spawnPopup(640, 210, '⚠️ 阵型分享码解析失败，请检查完整性!', '#ff6b6b', 1.25);
        Audio.sfxError();
        return false;
      }
    }

    // ==================== 🔥 究极 Boss 连战塔 (Boss Rush Tower: 3 连 Boss 殿堂) ====================
    prepareBossRush(sceneId = 'day') {
      this.mode = 'bossrush';
      this.bossRushStageIdx = 0;
      const stages = (window.PVZ.Fusion && window.PVZ.Fusion.BOSS_RUSH_STAGES) || [];
      const st0 = stages[0] || { variant: 'classic', hp: 28000, bossTitle: '🤖 经典末日机甲僵王', summonPool: ['buckethead', 'football', 'gargantuar'] };
      const scene = Config.SCENES[sceneId] || Config.SCENES.day;
      const pool = ['shield_mech', 'void_walker', 'frost_mage', 'necromancer', 'cyber_disco', 'red_gargantuar', 'obsidian_garg'];
      this.levelConfig = {
        id: 601,
        code: '连战塔',
        name: `🔥 究极 Boss 连战塔 · 第 1/3 层`,
        scene: sceneId,
        startSun: 1800,
        flags: 3,
        totalWaves: 99,
        isBossRush: true,
        recommended: ['astral_world_tree', 'heavenly_vine_armor', 'omniverse_prism_god', 'plasma_laser_bean', 'prism_sun_cannon', 'crimson_pokra_king', 'butter_titan_lettuce', 'genesis_titan_cannon'],
        intel: '史诗 3 层 Boss 连战！依次迎战【经典机甲 2.8万 → 冰火机甲 4.5万 → 🌌深渊虚空泰坦 6.8万】！层间保留全阵型并满额回血+补给阳光与能量豆！',
        pool,
        waveScale: 2.5
      };
      this.showDpsHud = true;
      this.setupStage(scene, 1800, 99, pool, true);
      this.plantFood = Math.min(this.getMaxPlantFood(), 3);
      if (sceneId === 'roof') {
        for (let r = 0; r < scene.rows; r++) {
          for (let c = 0; c < scene.cols; c++) {
            const pot = new Plant('flowerpot', r, c, this);
            this.grid[r][c].carrier = pot;
            this.plants.push(pot);
          }
        }
      }
      this._pendingBossRushStage = st0;
    }

    spawnBossRushStage(idx) {
      const stages = (window.PVZ.Fusion && window.PVZ.Fusion.BOSS_RUSH_STAGES) || [];
      const st = stages[idx];
      if (!st) {
        this.triggerVictory();
        return;
      }
      this.bossRushStageIdx = idx;
      this.levelConfig.name = `🔥 Boss 连战塔 · 第 ${idx + 1}/${stages.length} 层 · ${st.bossTitle}`;
      this.zomboss = new ZombossBoss(this, {
        variant: st.variant,
        isHybrid: st.variant !== 'classic' || true,
        maxHp: st.hp,
        bossTitle: st.bossTitle,
        summonPool: st.summonPool
      });
      // 第 1 层为经典机甲风格但允许所有植物集火
      if (st.variant === 'classic') {
        this.zomboss.variant = 'classic';
        this.zomboss.isVoid = false;
        this.zomboss.isHybrid = true;
      }
      Audio.startBGM('boss');
      this.shake(0.55, 14);
      this.ui.showBanner(`⚔️ 第 ${idx + 1}/${stages.length} 层 · ${st.bossTitle} (${st.hp.toLocaleString()} HP) 降临!!`, st.variant === 'void' ? 'gold' : 'red', 2800);
      this.ui.updateProgress();
      this.ui.updateHUD();
    }

    onBossRushStageCleared() {
      const stages = (window.PVZ.Fusion && window.PVZ.Fusion.BOSS_RUSH_STAGES) || [];
      const cur = stages[this.bossRushStageIdx];
      const nextIdx = this.bossRushStageIdx + 1;
      if (nextIdx >= stages.length) {
        if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(this, 'beat_boss_rush');
        this.triggerVictory();
        return;
      }
      // 层间中场休整：保留全阵型并全员回满血 + 补给阳光与能量豆！
      this.zomboss = null;
      const bonusSun = (cur && cur.rewardSun) || 1200;
      const bonusPf = (cur && cur.rewardPF) || 2;
      this.sun += bonusSun;
      this.plantFood = Math.min(this.getMaxPlantFood(), this.plantFood + bonusPf);
      for (const p of this.plants) {
        if (!p.dead) p.hp = p.maxHp;
      }
      Audio.sfxPlantFood();
      this.ui.updateHUD();
      this.ui.showBanner(`✨ 第 ${this.bossRushStageIdx + 1} 层突破！全场回满血 +${bonusSun}☀️ +${bonusPf}⚡，3 秒后迎战下一位 Boss!!`, 'green', 2900);
      this.scheduleGameTask(3.0, () => {
        if (this.state === 'playing' && this.mode === 'bossrush') {
          this.spawnBossRushStage(nextIdx);
        }
      });
    }

    sandboxClearZombies() {
      for (const z of this.zombies) {
        if (!z.dead) z.takeDamage(999999, { bypassShield: true, char: true, silent: true });
      }
      this.zombies = [];
      if (this.zomboss) {
        this.zomboss.dead = true;
        this.zomboss = null;
      }
      this.ui.updateProgress();
      this.particles.spawnPopup(640, 260, '🧹 全场僵尸已清空', '#a8ff47', 1.3);
    }

    sandboxClearPlants() {
      for (const p of this.plants) p.dead = true;
      this.plants = [];
      for (let r = 0; r < this.scene.rows; r++) {
        for (let c = 0; c < this.scene.cols; c++) {
          this.grid[r][c] = { plant: null, carrier: null, armor: null, grafts: [] };
          if (this.scene.isRoof) {
            const pot = new Plant('flowerpot', r, c, this);
            this.grid[r][c].carrier = pot;
            this.plants.push(pot);
          }
        }
      }
      this.particles.spawnPopup(640, 260, this.scene.isRoof ? '🌱 草坪植物已清空（保留屋顶花盆）' : '🌱 草坪植物已清空', '#ffe066', 1.3);
    }

    recordDamage(amount, x, y, isCrit = false) {
      if (!amount || amount <= 0) return;
      this.totalDamage += amount;
      this.damageEvents.push({ t: this.elapsed, dmg: amount });
      if (this.showDpsHud && amount >= 35) {
        this.particles.spawnDamageNum(x, y, amount, isCrit ? '#ff8787' : '#ffe066');
      }
    }

    updateDpsTelemetry() {
      const cutoff = this.elapsed - 2.0;
      while (this.damageEvents.length > 0 && this.damageEvents[0].t < cutoff) {
        this.damageEvents.shift();
      }
      let sum = 0;
      for (let i = 0; i < this.damageEvents.length; i++) sum += this.damageEvents[i].dmg;
      this.currentDps = Math.round(sum / 2.0);
      if (this.currentDps > this.peakDps) this.peakDps = this.currentDps;
      if (this.currentDps >= 10000 && window.PVZ.Achievements) {
        window.PVZ.Achievements.unlock(this, 'dps_10k');
      }
      if (this.currentDps >= 50000 && window.PVZ.Achievements) {
        window.PVZ.Achievements.unlock(this, 'dps_50k');
      }
    }

    tryWhackAt(worldX, worldY, touchBonus = 0) {
      this.malletSwingTimer = 0.22;
      const hitRadius = 68 + touchBonus;
      let hit = null;
      let bestScore = Infinity;
      // 多僵尸重叠时在命中半径内优先打击最靠左（最具威胁）的僵尸！
      for (const z of this.zombies) {
        if (z.dead || z.charred || z.dyingTimer > 0 || z.hypnotized) continue;
        const d = Math.hypot(worldX - z.x, worldY - (z.y - 16));
        if (d < hitRadius) {
          const score = z.x * 0.45 + d;
          if (score < bestScore) {
            bestScore = score;
            hit = z;
          }
        }
      }
      if (!hit) {
        Audio.sfxWhackMiss();
        this.particles.spawnCrater(worldX, worldY + 14, 18);
        this.particles.spawnBurst(worldX, worldY + 12, ['#7a5230', '#adb5bd', '#495057'], 8, { speedMax: 105, lift: 45 });
        return false;
      }
      // 命中顺手扫收周边 78px 内硬币/阳光，绝不被墓碑上的硬币吞掉锤击！
      for (const c of this.coins) {
        if (!c.collecting && Math.hypot(worldX - c.x, worldY - c.y) < 78) {
          c.collecting = true;
          Audio.sfxCoin(c.kind === 'diamond');
        }
      }
      this.whackCombo++;
      this.whackComboTimer = 2.4;
      Audio.sfxWhack(this.whackCombo);
      this.hitStopTimer = Math.max(this.hitStopTimer || 0, 0.032);
      this.shake(0.12, Math.min(8, 3.5 + this.whackCombo * 0.45));
      const dmg = 235 + Math.min(180, this.whackCombo * 18);
      // 过顶重锤无视正面报纸护盾，直接爆头重击！
      hit.takeDamage(dmg, { bypassShield: true });
      this.particles.spawnRing(hit.x, hit.y - 18, 50 + Math.min(24, this.whackCombo * 3), this.whackCombo >= 5 ? '#ff6b6b' : '#ffd43b', 5.5);
      this.particles.spawnBurst(hit.x, hit.y - 22, ['#ffe066', '#ff922b', '#ffffff'], 15, { speedMax: 215, lift: 75 });
      if (this.whackCombo >= 4) {
        this.particles.spawnCrater(hit.x, hit.y + 22, 24);
      }
      const tag = this.whackCombo >= 6 ? 'SMASH!!' : this.whackCombo >= 3 ? 'WHACK!' : 'BONK!';
      this.particles.spawnPopup(
        hit.x,
        hit.y - 56,
        this.whackCombo >= 3 ? `🔨 ${tag} -${dmg} (x${this.whackCombo})` : `🔨 ${tag} -${dmg}`,
        this.whackCombo >= 5 ? '#ff8787' : '#ffe066',
        this.whackCombo >= 5 ? 1.28 : 1.08
      );
      if (hit.dead || hit.dyingTimer > 0) {
        this.sun += 25;
        const coinBonus = this.whackCombo >= 5 ? 25 : 15;
        this.save.coins += coinBonus;
        this.coinsEarnedThisMatch += coinBonus;
        this.particles.spawnPopup(hit.x + 18, hit.y - 28, `+25☀️ +${coinBonus}🪙`, '#a8ff47', 0.9);
        this.ui.updateHUD(true);
      }
      this.ui.updateProgress();
      if (this.whackCombo >= 8 && window.PVZ.Achievements) {
        window.PVZ.Achievements.unlock(this, 'whack_king');
      }
      return true;
    }

    setupStage(scene, baseStartSun, totalWaves, zombiePool, openChooser) {
      this.clearAllTimersAndEntities();
      this.useConveyor = (this.mode === 'conveyor' || this.mode === 'bowling' || this.mode === 'vasebreaker');
      this.scene = scene;
      this.shakeTimer = 0;
      this.shakeMaxDuration = 0;
      this.shakeAmp = 0;
      this.hitStopTimer = 0;
      this.screenFlash = { color: '', alpha: 0, timer: 0, duration: 0.4 };
      this.cameraX = 0;
      this.targetCameraX = 0;
      this.cameraPan = 0;
      this.targetCameraPan = 0;
      const sunBonus = (this.save.upgrades.startSun || 0) * 50;
      this.sun = this.mode === 'conveyor' ? 0 : (baseStartSun + sunBonus);
      this.plantFood = Math.min(this.getMaxPlantFood(), 1 + (this.save.upgrades.extraPF || 0));
      this.score = 0;
      this.kills = 0;
      this.coinsEarnedThisMatch = 0;
      this.elapsed = 0;
      this.waveIndex = 0;
      this.totalWaves = totalWaves;
      this.endlessFlag = 0;
      this.currentWaveInitialHp = 0;
      this.currentWaveZombies = [];
      this.pendingHugeWave = false;
      this._lastSpawnRows = [];
      this.ambientGroanTimer = 14 + Math.random() * 8;
      // 舒缓从容的原版开局准备时间：普通模式 26 秒、传送带 14 秒后再出第一只僵尸
      this.waveTimer = (this.mode === 'conveyor' || this.mode === 'bowling') ? 14.0 : 26.0;
      this.skySunTimer = 4.2;
      this.skySunCount = 0;
      this.selectedPlant = null;
      this.aimingCob = null;
      this.selectedConveyorUid = null;
      this.shovelActive = false;
      this.pfActive = false;
      this.speedMult = 1;

      this.plants = [];
      this.zombies = [];
      this.projectiles = [];
      this.suns = [];
      this.coins = [];
      this.pfDrops = [];
      this.graves = [];
      this.bowlingNuts = [];
      this.vases = [];
      this.brains = [];
      this.rakes = [];
      this.flyingVaseCards = [];
      this._vaseCardOverflowQueue = [];
      this._izWinScheduled = false;
      this.hitStopTimer = 0;
      this.zomboss = null;
      this.fogClearTimer = 0;
      this.malletSwingTimer = 0;
      this.whackCombo = 0;
      this.whackComboTimer = 0;
      this.mysteryOpened = 0;
      this.hoverFusion = null;
      this._roofSlopeWarned = false;
      this.damageEvents = [];
      this.totalDamage = 0;
      this.currentDps = 0;
      this.peakDps = 0;
      this.conveyorCards = [];
      this.particles.clear();
      this.particles.initAmbient(scene);
      window.PVZ.WorldArt.initCritters(scene);

      this.grid = [];
      this.iceTrails = [];
      for (let r = 0; r < scene.rows; r++) {
        const rowArr = [];
        for (let c = 0; c < scene.cols; c++) rowArr.push({ plant: null, carrier: null, armor: null, grafts: [] });
        this.grid.push(rowArr);
        this.iceTrails.push({ minX: 9999, timer: 0 });
      }

      // 戴夫商店自动钉耙陷阱：每场常规战斗开局自动布设 1~2 把精钢钉耙！
      const rakeLvl = this.save.upgrades.rake || 0;
      if (rakeLvl > 0 && ['adventure', 'endless', 'conveyor', 'hybrid', 'fusion', 'graft', 'mystery'].includes(this.mode) && !this.zomboss) {
        const landRows = [];
        for (let r = 0; r < scene.rows; r++) {
          if (!scene.waterRows.includes(r)) landRows.push(r);
        }
        for (let i = 0; i < Math.min(rakeLvl, landRows.length); i++) {
          const pickIdx = Math.floor(Math.random() * landRows.length);
          const rr = landRows.splice(pickIdx, 1)[0];
          const rc = 6 + (i % 2);
          const rpos = this.cellCenter(rr, rc);
          this.rakes.push({ row: rr, col: rc, x: rpos.x, y: rpos.y, used: false });
        }
      }

      this.lawnmowers = [];
      for (let r = 0; r < scene.rows; r++) {
        this.lawnmowers.push(new Lawnmower(r, this));
      }

      if (scene.graves > 0) {
        const used = new Set();
        let tries = 0;
        while (this.graves.length < scene.graves && tries < 60) {
          tries++;
          const r = Math.floor(Math.random() * scene.rows);
          const c = 5 + Math.floor(Math.random() * 4);
          const key = `${r},${c}`;
          if (!used.has(key)) {
            used.add(key);
            const pos = this.cellCenter(r, c);
            this.graves.push({ row: r, col: c, x: pos.x, y: pos.y, variant: this.graves.length });
          }
        }
      }

      this.previewZombies = [];
      const uniqueTypes = [...new Set(zombiePool)];
      if (window.PVZ.WorldArt && window.PVZ.WorldArt.prioritizeSprites) {
        window.PVZ.WorldArt.prioritizeSprites(uniqueTypes.map((t) => `zombie_${t}`));
      }
      for (let i = 0; i < Math.max(7, uniqueTypes.length + 1); i++) {
        const zType = uniqueTypes[i % uniqueTypes.length];
        const zDef = Config.ZOMBIES[zType];
        this.previewZombies.push({
          type: zType,
          row: i % scene.rows,
          x: 1070 + (i % 3) * 58 + Math.random() * 18,
          y: 220 + ((i * 86) % 410),
          animOffset: Math.random() * 6,
          armorHp: zDef.armorHp || 0,
          maxArmorHp: zDef.armorHp || 0,
          shieldHp: zDef.shieldHp || 0,
          maxShieldHp: zDef.shieldHp || 0,
          hasPole: !!zDef.hasPole,
          eating: false
        });
      }

      Audio.startBGM(scene.theme);
      if (openChooser) {
        this.cameraX = 0;
        this.targetCameraX = 0;
        this.cameraPan = 0;
        this.targetCameraPan = 1;
        this.state = 'pan_out';
      } else {
        this.cameraX = 0;
        this.targetCameraX = 0;
        this.cameraPan = 0;
        this.targetCameraPan = 0;
      }
    }

    startBattleWithDeck(deckIds) {
      this.deck = deckIds.slice(0, this.getMaxSlots());
      this.cooldowns = {};
      const sbNoCd = this.mode === 'sandbox' && this.sandboxOpts && this.sandboxOpts.noCooldown;
      for (const id of this.deck) {
        const def = Config.PLANTS[id];
        if (sbNoCd || !def || def.cooldown <= 12) {
          this.cooldowns[id] = 0;
        } else if (def.cooldown >= 28) {
          // 极慢核爆/大招卡（樱桃/辣椒/寒冰菇/加农炮）：开局 60% 初始冷却
          this.cooldowns[id] = +(def.cooldown * 0.6).toFixed(1);
        } else {
          // 慢速防御/埋伏卡（坚果/土豆雷/窝瓜/高坚果/南瓜）：开局 50% 初始冷却，还原原版开局策略节奏
          this.cooldowns[id] = +(def.cooldown * 0.5).toFixed(1);
        }
      }
      this.targetCameraX = 0;
      this.targetCameraPan = 0;
      this.state = 'pan_in';
      this.ui.hideSeedChooser();
    }

    beginReadySequence() {
      this.state = 'ready';
      // H-10 / F-8 究极冰火机甲僵王 Boss 战 / 究极 Boss 连战塔：选卡完毕后正式召唤 Boss！
      if (this.mode === 'bossrush' && !this.zomboss) {
        this.spawnBossRushStage(0);
      } else if (this.levelConfig && this.levelConfig.isHybridBoss && !this.zomboss) {
        this.zomboss = new ZombossBoss(this, { isHybrid: true, maxHp: this.levelConfig.bossHp || 38000 });
        Audio.startBGM('boss');
      }
      this.ui.showBattleHUD();
      if (this.useConveyor) {
        this.ui.renderConveyorBelt();
      } else {
        this.ui.renderSeedBank();
      }
      this.ui.updateHUD();

      const words = this.mode === 'izombie'
        ? ['准 备 ...', '放 出 ...', '僵 尸 ！']
        : this.mode === 'vasebreaker'
          ? ['准 备 ...', '砸 碎 ...', '陶 罐 ！']
          : this.mode === 'whack'
            ? ['准 备 ...', '挥 舞 ...', '木 槌 ！']
            : this.mode === 'mystery'
              ? ['欧 皇 ...', '开 启 ...', '盲 盒 ！']
              : this.mode === 'sandbox'
                ? ['实 验 场', '全 开 启', '开 造 ！']
                : this.mode === 'fusion'
                  ? ['实 时 ...', '炼 金 ...', '融 合 ！']
                  : this.mode === 'graft'
                    ? ['叠 叠 ...', '通 天 ...', '嫁 接 ！']
                    : this.zomboss
                      ? (this.zomboss.isHybrid ? ['警 报 ...', '究 极 冰 火', '机 甲 降 临 ！'] : ['警 报 ...', '僵 王 博 士', '降 临 ！'])
                      : ['准 备 ...', '安 放 ...', '植 物 ！'];

      Audio.sfxReady(0);
      this.ui.showBanner(words[0], 'gold', 520);
      this.scheduleUiTimer(550, () => {
        if (this.state !== 'ready') return;
        Audio.sfxReady(1);
        this.ui.showBanner(words[1], this.zomboss ? 'red' : 'gold', 520);
      });
      this.scheduleUiTimer(1100, () => {
        if (this.state !== 'ready') return;
        Audio.sfxReady(2);
        this.ui.showBanner(words[2], this.zomboss || this.mode === 'izombie' ? 'red' : 'green', 720);
        this.state = 'playing';
        // 疯狂戴夫开场出镜吐槽！
        const quips = Config.DAVE_QUIPS || {};
        const qKey = this.mode === 'adventure' && this.levelConfig ? `level_${this.levelConfig.id}` : `mode_${this.mode}`;
        if (quips[qKey] && this.ui.showDaveQuip) {
          this.ui.showDaveQuip(quips[qKey]);
        }
      });
    }

    // ==================== 传送带发牌系统 ====================
    updateConveyor(dt) {
      if (this.mode === 'sandbox') {
        if (this.sandboxOpts.infSun && this.sun < 99999) this.sun = 99999;
        this.ui.updateCallWaveButton(false);
      } else if (this.mode === 'vasebreaker') {
        let dirty = false;
        while (this.conveyorCards.length < 8 && this._vaseCardOverflowQueue && this._vaseCardOverflowQueue.length > 0) {
          const nextPid = this._vaseCardOverflowQueue.shift();
          this.conveyorCards.push({
            uid: `vb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            plantId: nextPid,
            x: Math.max(460, 6 + this.conveyorCards.length * 64)
          });
          dirty = true;
        }
        const cardStride = 64;
        for (let i = 0; i < this.conveyorCards.length; i++) {
          const card = this.conveyorCards[i];
          const minX = 6 + i * cardStride;
          if (card.x > minX) {
            card.x = Math.max(minX, card.x - 140 * dt);
            dirty = true;
          }
        }
        if (dirty) this.ui.renderConveyorBelt();
        return;
      }
      this.conveyorTimer -= dt;
      const isBowling = this.mode === 'bowling';
      const isBoss = !!this.zomboss;
      // 保龄球防卡手提速：当传送带 <=2 张且场上有僵尸时加速补给！
      if (isBowling && this.conveyorCards.length <= 2 && this.zombies.some((z) => !z.dead && z.dyingTimer <= 0)) {
        this.conveyorTimer = Math.min(this.conveyorTimer, 1.35);
      }
      const pool = isBowling
        ? ['wallnut', 'wallnut', 'wallnut', 'explodenut']
        : isBoss
          ? ['flowerpot', 'flowerpot', 'flowerpot', 'cabbagepult', 'cabbagepult', 'kernelpult', 'kernelpult', 'melonpult', 'melonpult', 'umbrellaleaf', 'iceshroom', 'jalapeno']
          : [
            'peashooter', 'repeater', 'repeater', 'snowpea', 'torchwood',
            'wallnut', 'tallnut', 'squash', 'starfruit', 'kernelpult', 'melonpult',
            'spikeweed', 'cherrybomb', 'jalapeno', 'iceshroom', 'chomper',
            'threepeater', 'potatomine', 'gatlingpea', 'wintermelon', 'cobcannon'
          ];

      let beltDirty = false;
      // 屋顶 Boss 战防卡死保底：若屋顶花盆严重短缺且传送带满 8 张却一张花盆都没有，自动把最右侧冗余卡置换成花盆！
      if (isBoss && this.scene.isRoof && this.conveyorCards.length >= 8) {
        const potsOnRoof = this.plants.filter((p) => !p.dead && p.def.isPot).length;
        const potsOnBelt = this.conveyorCards.filter((c) => c.plantId === 'flowerpot').length;
        if (potsOnRoof < 6 && potsOnBelt === 0) {
          for (let ci = this.conveyorCards.length - 1; ci >= 0; ci--) {
            const c = this.conveyorCards[ci];
            if (c.plantId !== 'iceshroom' && c.plantId !== 'jalapeno') {
              c.plantId = 'flowerpot';
              beltDirty = true;
              break;
            }
          }
        }
      }

      if (this.conveyorTimer <= 0 && this.conveyorCards.length < 8) {
        // 对齐原版 PvZ1 舒缓发牌节奏（滚球 2.3~3.3 秒且空带急救，Boss 战约 4.0 秒一张，常规传送带 3.6~5.0 秒）
        this.conveyorTimer = isBowling
          ? Math.max(2.3, 3.3 - this.waveIndex * 0.06)
          : isBoss
            ? 4.0
            : Math.max(3.6, 5.0 - this.waveIndex * 0.06);
        let pid = pool[Math.floor(Math.random() * pool.length)];
        // 保龄球红坚果防非酋/防堵带均衡保底
        if (isBowling) {
          const explodeOnBelt = this.conveyorCards.filter((c) => c.plantId === 'explodenut').length;
          if (explodeOnBelt >= 2 && pid === 'explodenut') {
            pid = 'wallnut';
          } else if ((this._bowlingPlainStreak || 0) >= 5) {
            pid = 'explodenut';
          }
          this._bowlingPlainStreak = pid === 'explodenut' ? 0 : (this._bowlingPlainStreak || 0) + 1;
        }
        // 原版 PvZ1 4-4 智能传送带动态权重与保底系统：
        // 1) 僵王蓄力火球/冰球时必补对应冰菇/辣椒
        // 2) 屋顶花盆偏少或无空花盆时强力保底发花盆，绝不出现满传送带没花盆卡死！
        // 3) 保护伞在传送带上最多存 1 张，防止反复刷伞挤占卡槽
        if (isBoss) {
          const potsOnRoof = this.plants.filter((p) => !p.dead && p.def.isPot).length;
          const emptyPots = this.plants.filter((p) => {
            if (p.dead || !p.def.isPot) return false;
            const t = this.getTile(p.row, p.col);
            return t && (!t.plant || t.plant.dead);
          }).length;
          const potsOnBelt = this.conveyorCards.filter((c) => c.plantId === 'flowerpot').length;
          const umbrellasOnBelt = this.conveyorCards.filter((c) => c.plantId === 'umbrellaleaf').length;

          if (pid === 'umbrellaleaf' && umbrellasOnBelt >= 1) {
            pid = (potsOnRoof < 14 && potsOnBelt < 2) ? 'flowerpot' : 'melonpult';
          }
          if (this.zomboss.state === 'fireball' && !this.conveyorCards.some((c) => c.plantId === 'iceshroom')) {
            pid = 'iceshroom';
          } else if (this.zomboss.state === 'iceball' && !this.conveyorCards.some((c) => c.plantId === 'jalapeno')) {
            pid = 'jalapeno';
          } else if (this.scene.isRoof && ((potsOnRoof < 12 && potsOnBelt === 0) || (emptyPots === 0 && potsOnBelt === 0))) {
            pid = 'flowerpot';
          } else if (this.scene.isRoof && potsOnRoof < 10 && potsOnBelt < 2 && Math.random() < 0.55) {
            pid = 'flowerpot';
          }
        }
        this.conveyorCards.push({
          uid: `cv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          plantId: pid,
          x: 540
        });
        beltDirty = true;
      }
      const cardStride = 64;
      for (let i = 0; i < this.conveyorCards.length; i++) {
        const card = this.conveyorCards[i];
        const minX = 6 + i * cardStride;
        if (card.x > minX) {
          // 对齐原版 PvZ1 传送带平滑滑行速度（56px/s，方便从容点击拿牌）
          card.x = Math.max(minX, card.x - 56 * dt);
          beltDirty = true;
        }
      }
      if (beltDirty) this.ui.renderConveyorBelt();
    }

    updateBowlingNuts(dt) {
      for (let i = this.bowlingNuts.length - 1; i >= 0; i--) {
        const n = this.bowlingNuts[i];
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        n.rot += dt * (11 + Math.min(8, (n.combo || 0) * 1.5));

        // 滚球草坪尘土尾迹
        if (Math.random() < dt * 16) {
          this.particles.spawnBurst(n.x - 16, n.y + 20, n.explosive ? ['#ff922b', '#ffd43b'] : ['#c9b99b', '#8ce959'], 1, {
            speedMin: 10, speedMax: 42, gravity: 45, sizeMin: 2.5, sizeMax: 4.5, lifeMax: 0.28
          });
        }

        // 上下草坪边缘弹性反弹 + 弹射音效与火花！
        const topEdge = this.getRowMetrics(0).yTop + 26;
        const botEdge = this.getRowMetrics(this.scene.rows - 1).yBot - 26;
        if (n.y < topEdge) {
          n.y = topEdge;
          n.vy = Math.abs(n.vy);
          Audio.sfxBowlingRicochet(Math.max(1, n.combo));
          this.particles.spawnBurst(n.x, topEdge - 6, ['#ffe066', '#ffffff', '#8ce959'], 8, { speedMax: 120 });
        }
        if (n.y > botEdge) {
          n.y = botEdge;
          n.vy = -Math.abs(n.vy);
          Audio.sfxBowlingRicochet(Math.max(1, n.combo));
          this.particles.spawnBurst(n.x, botEdge + 6, ['#ffe066', '#ffffff', '#8ce959'], 8, { speedMax: 120 });
        }

        // 碰撞僵尸
        for (const z of this.zombies) {
          if (z.dead || z.charred || z.dyingTimer > 0 || n.hitIds.has(z.id)) continue;
          if (Math.hypot(n.x - z.x, n.y - z.y) < 50) {
            n.hitIds.add(z.id);
            if (n.explosive) {
              // 爆炸红坚果：3×3 巨型烈焰核爆 + 全屏火光 + 焦黑弹坑！
              window.PVZ.Audio.sfxExplosion(true);
              this.hitStopTimer = Math.max(this.hitStopTimer || 0, 0.045);
              this.shake(0.45, 13);
              if (this.triggerScreenFlash) this.triggerScreenFlash('#ff6b4a', 0.34, 0.34);
              this.particles.spawnCrater(n.x, n.y + 18, 46);
              this.particles.spawnRing(n.x, n.y, 175, '#ff4d2e', 14);
              this.particles.spawnRing(n.x, n.y, 115, '#ffe066', 8);
              this.particles.spawnBurst(n.x, n.y, ['#ff4d2e', '#ff922b', '#ffd43b', '#343a40'], 46, { speedMax: 340 });
              this.particles.spawnPopup(n.x, n.y - 28, '💥 红坚果核爆!!', '#ff6b6b', 1.55);
              for (const other of this.zombies) {
                if (!other.dead && !other.charred && !other.dyingTimer && Math.hypot(other.x - n.x, other.y - n.y) < 168) {
                  other.takeDamage(1800, { bypassShield: true, char: true, unfreeze: true });
                }
              }
              n.dead = true;
              break;
            } else {
              n.combo++;
              z.takeDamage(680, { bypassShield: true });
              window.PVZ.Audio.sfxBowlingHit(n.combo);
              if (n.combo >= 2) window.PVZ.Audio.sfxBowlingRicochet(n.combo);
              this.hitStopTimer = Math.max(this.hitStopTimer || 0, 0.032);
              this.shake(0.16, Math.min(9, 4.5 + n.combo * 0.9));
              this.particles.spawnRing(z.x, z.y - 10, 44 + n.combo * 8, '#ffe066', 5);
              this.particles.spawnBurst(z.x, z.y - 10, ['#e3b276', '#ffe066', '#ffffff'], 14, { speedMax: 210 });
              // 连撞提速 + 分级加分与掉币（2连银币 / 3连金币 / 4+连钻石！）
              n.vx = Math.min(510, n.vx * 1.06);
              if (n.combo >= 2) {
                const bonusScore = n.combo >= 4 ? 600 : n.combo === 3 ? 350 : 150;
                this.score += bonusScore;
                const label = n.combo >= 4 ? `🎳 STRIKE!! ${n.combo}连撞 +${bonusScore}!` : `🎳 ${n.combo}连撞! +${bonusScore}`;
                this.particles.spawnPopup(n.x, n.y - 38, label, n.combo >= 4 ? '#ff8787' : '#ffe066', 1.12 + Math.min(0.45, n.combo * 0.1));
                if (n.combo === 2) {
                  this.spawnCoin(z.x, z.y, 'silver');
                } else if (n.combo === 3) {
                  this.spawnCoin(z.x, z.y, 'gold');
                  if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(this, 'bowling_strike');
                } else if (n.combo >= 4) {
                  this.spawnCoin(z.x, z.y, 'diamond');
                  if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(this, 'bowling_strike');
                }
              }
              // 智能斜向弹射：优先锁向前方临近路线的下一只僵尸，否则按经典 40° 斜向交替弹射！
              let nextTarget = null;
              let bestDist = 420;
              for (const cand of this.zombies) {
                if (cand === z || cand.dead || cand.charred || cand.dyingTimer > 0 || n.hitIds.has(cand.id)) continue;
                if (cand.x < n.x - 12 || cand.x > n.x + 420) continue;
                if (Math.abs(cand.y - n.y) < 38) continue;
                const d = Math.hypot(cand.x - n.x, cand.y - n.y);
                if (d < bestDist) { bestDist = d; nextTarget = cand; }
              }
              const bounceVy = 295 + Math.min(60, n.combo * 14);
              if (nextTarget) {
                n.vy = nextTarget.y < n.y ? -bounceVy : bounceVy;
              } else {
                const midY = (topEdge + botEdge) * 0.5;
                if (n.vy === 0) n.vy = n.y > midY ? -bounceVy : bounceVy;
                else n.vy = n.vy > 0 ? -bounceVy : bounceVy;
              }
              break;
            }
          }
        }

        if (n.dead || n.x > 1280) {
          this.bowlingNuts.splice(i, 1);
        }
      }
    }

    callNextWaveEarly() {
      if (this.state !== 'playing') return;
      const hasMore = this.mode === 'endless' || this.waveIndex < this.totalWaves;
      if (!hasMore || this.waveTimer <= 1.2) return;
      if (this.mode !== 'conveyor' && this.mode !== 'bowling') {
        this.sun += 25;
        this.particles.spawnPopup(1040, 625, '⏩ 提前召怪 +25☀️', '#ffe066', 1.0);
        this.ui.updateHUD(true);
      }
      this.waveTimer = 0.05;
    }

    // ==================== 实体生成与拾取 ====================
    collectSun(s) {
      if (!s || s.collecting) return;
      s.collecting = true;
      s.startX = s.x;
      s.startY = s.y;
      const tx = 48;
      const ty = 44;
      const dist = Math.hypot(s.x - tx, s.y - ty);
      // 二次贝塞尔优雅弧线控制点（略向上拱起，贴合原版 PvZ1 飞光曲线）
      s.ctrlX = (s.x + tx) * 0.5 - Math.min(110, dist * 0.14);
      s.ctrlY = Math.min(s.y, ty) - Math.min(95, 28 + dist * 0.12);
      s.collectT = 0;
      s.collectDur = Math.max(0.28, Math.min(0.52, dist / 1180));
      Audio.sfxSun();
      this.particles.spawnBurst(s.x, s.y, ['#fff3bf', '#ffd43b'], 8, { speedMax: 110, gravity: 40 });
    }

    spawnSun(x, y, amount = 25, fromPlant = false, small = false) {
      if (fromPlant) {
        // 植物产出的阳光轻微偏向格子外侧散落，避免多颗阳光堆叠死压植物脸部过曝
        const sideX = (Math.random() > 0.35 ? 1 : -1) * (24 + Math.random() * 24);
        this.suns.push({
          x, y,
          vx: sideX * 2.1,
          vy: -165 - Math.random() * 45,
          targetY: Math.min(675, y + 26 + Math.random() * 18),
          amount, small, fromPlant: true, landed: false, bounced: false, collecting: false, life: 12.5, phase: Math.random() * 6
        });
      } else {
        const sx = this.scene.gridLeft + 65 + Math.random() * (this.scene.cols * this.scene.cellW - 130);
        this.suns.push({
          x: sx, baseX: sx, y: 80,
          vx: 0, vy: 58,
          swayAmp: 10 + Math.random() * 12,
          swayFreq: 1.4 + Math.random() * 0.7,
          targetY: this.scene.gridTop + 70 + Math.random() * (this.scene.rows * this.scene.cellH - 130),
          amount, small: false, fromPlant: false, landed: false, collecting: false, life: 13.5, phase: Math.random() * 6
        });
      }
    }

    spawnIZombieSun(x, y, amount = 25) {
      const ang = (Math.random() - 0.5) * 2.1;
      this.suns.push({
        x, y,
        vx: Math.sin(ang) * (70 + Math.random() * 85),
        vy: -175 - Math.random() * 75,
        targetY: Math.min(670, y + 22 + Math.random() * 28),
        amount, small: false, fromPlant: true, landed: false, bounced: false, collecting: false,
        autoSweepTimer: 0.42 + Math.random() * 0.35,
        life: 12.5, phase: Math.random() * 6
      });
    }

    spawnCoin(x, y, kind = 'silver') {
      const value = kind === 'diamond' ? 200 : kind === 'gold' ? 50 : 10;
      this.coins.push({
        x, y,
        vx: (Math.random() - 0.5) * 80,
        vy: -155 - Math.random() * 40,
        targetY: Math.min(675, y + 26),
        kind, value, landed: false, collecting: false, life: 13, phase: Math.random() * 6
      });
    }

    spawnPlantFoodDrop(x, y) {
      this.pfDrops.push({ x, y, life: 13, collecting: false });
    }

    spawnProjectile(x, y, row, kind, damage, opts = {}) {
      this.projectiles.push(new Projectile(x, y, row, kind, damage, this, opts));
    }

    spawnLobProjectile(startX, startY, targetX, row, kind, damage, splashDamage, chills, butters = false) {
      this.projectiles.push(new Projectile(startX, startY, row, kind, damage, this, {
        isLob: true,
        targetX,
        lobDuration: kind === 'cobmissile' ? 1.05 : 0.72,
        splashDamage,
        chills,
        butters,
        radius: kind === 'cobmissile' ? 22 : kind === 'butter' ? 11 : kind === 'kernel' ? 7 : 14
      }));
    }

    launchCobMissile(cobPlant, targetX, targetRow, isDoom = false, isCryo = false, isSolar = false) {
      const solar = isSolar || cobPlant.type === 'solar_cannon';
      const cryo = !solar && (isCryo || cobPlant.type === 'ultimate_winter_cob');
      const doom = !solar && !cryo && (isDoom || cobPlant.type === 'doomcannon');
      cobPlant.cobReady = false;
      cobPlant.cobReloadTimer = cobPlant.def.reloadTime;
      cobPlant.recoil = 1.0;
      window.PVZ.Audio.sfxCobLaunch();
      this.particles.spawnBurst(cobPlant.x + 12, cobPlant.y - 24, solar ? ['#fff3bf', '#ffd43b', '#ff922b'] : cryo ? ['#e7f5ff', '#74c0fc', '#38bdf8'] : doom ? ['#e599f7', '#ae3ec9', '#ffe066'] : ['#fff3bf', '#ff922b', '#dee2e6'], 18, { lift: 140 });
      this.spawnLobProjectile(cobPlant.x + 10, cobPlant.y - 26, targetX, targetRow, solar ? 'solar_missile' : cryo ? 'cryo_missile' : doom ? 'doom_missile' : 'cobmissile', cobPlant.def.damage, 0, cryo, false);
    }

    getLawnRightX(row = 0) {
      const r = Math.max(0, Math.min(this.scene.rows - 1, row || 0));
      const m = this.getRowMetrics(r);
      return m.xRight + 16;
    }

    isZombieOnLawn(z) {
      if (!z || z.dead || z.charred || z.dyingTimer > 0) return false;
      return z.x <= this.getLawnRightX(z.row);
    }

    findClosestZombieInRow(row, minX, maxX) {
      const effMaxX = Math.min(maxX, this.getLawnRightX(row));
      let best = null;
      let bestX = Infinity;
      for (const z of this.zombies) {
        if (z.isBungee && z.bungeeState !== 'hold') continue;
        if (z.jumpHeight > 45 && !z.hasBalloon) continue;
        if (!z.dead && !z.charred && z.dyingTimer <= 0 && !z.hypnotized && z.row === row && z.x >= minX && z.x <= effMaxX && z.x < bestX) {
          best = z;
          bestX = z.x;
        }
      }
      return best;
    }

    summonBackupDancers(dancer) {
      Audio.sfxZombieGroan();
      this.particles.spawnPopup(dancer.x, dancer.y - 62, '🕺 舞伴登场!', '#d0bfff', 1.15);
      const offsets = [
        { dr: -1, dx: 0 }, { dr: 1, dx: 0 },
        { dr: 0, dx: -this.scene.cellW * 0.85 }, { dr: 0, dx: this.scene.cellW * 0.85 }
      ];
      for (const off of offsets) {
        const nr = dancer.row + off.dr;
        const nx = Math.max(this.scene.gridLeft + 40, Math.min(1220, dancer.x + off.dx));
        if (nr >= 0 && nr < this.scene.rows && !this.scene.waterRows.includes(nr)) {
          const b = new Zombie('backup', nr, nx, this, { risingFromGrave: true });
          this.zombies.push(b);
          this.particles.spawnBurst(nx, b.y + 18, ['#ae3ec9', '#ffd43b', '#6e472b', '#5c3c22'], 16, { speedMax: 110, lift: 85 });
        }
      }
    }

    destroyGravesInRange(row, col, radius) {
      for (let i = this.graves.length - 1; i >= 0; i--) {
        const gr = this.graves[i];
        if (Math.abs(gr.row - row) <= radius && Math.abs(gr.col - col) <= radius) {
          this.particles.spawnBurst(gr.x, gr.y, ['#868e96', '#495057'], 16, { shape: 'rect' });
          this.graves.splice(i, 1);
        }
      }
    }

    destroyGravesInRow(row) {
      for (let i = this.graves.length - 1; i >= 0; i--) {
        if (this.graves[i].row === row) {
          this.particles.spawnBurst(this.graves[i].x, this.graves[i].y, ['#868e96', '#ff922b'], 16, { shape: 'rect' });
          this.graves.splice(i, 1);
        }
      }
    }

    // 严格的 5 阶僵尸强度分阶（确保每场战斗由浅入深、绝不开局直接刷高阶精英或巨人！）
    getZombieTier(id) {
      if (id === 'basic' || id === 'flag' || id === 'ducky') return 1;
      if (id === 'conehead' || id === 'newspaper' || id === 'polevaulter' || id === 'imp' || id === 'backup') return 2;
      if (id === 'buckethead' || id === 'screendoor' || id === 'peazombie' || id === 'icepea_zombie' || id === 'blindbox' || id === 'balloon' || id === 'digger' || id === 'ladder' || id === 'bungee' || id === 'tallnut_zombie') return 3;
      if (id === 'football' || id === 'dancing' || id === 'jackbox' || id === 'catapult' || id === 'gatlingzombie' || id === 'squash_zombie' || id === 'jalapenozombie' || id === 'cherry_zombie' || id === 'void_walker' || id === 'shield_mech' || id === 'frost_mage' || id === 'necromancer' || id === 'cyber_disco' || id === 'cattail_balloon') return 4;
      return 5; // T5 终极巨兽与重型载具（冰车/小推车/机甲橄榄球/巨人/冰车巨人/红眼/财神/黑曜石泰坦）
    }

    // ==================== 波次导演 ====================
    isFlagWave(waveIdx) {
      const cfg = this.levelConfig;
      const isEndless = this.mode === 'endless' || !!(cfg && cfg.isEndless);
      if (isEndless) return waveIdx > 0 && waveIdx % 5 === 0;
      const flags = Math.max(1, (cfg && cfg.flags) || 1);
      const total = Math.max(1, this.totalWaves || 1);
      for (let k = 1; k <= flags; k++) {
        if (Math.round((total * k) / flags) === waveIdx) return true;
      }
      return false;
    }

    spawnNextWave() {
      this.waveIndex++;
      const cfg = this.levelConfig;
      const isEndless = this.mode === 'endless' || !!cfg.isEndless;
      const isHugeWave = this.isFlagWave(this.waveIndex);

      const launchWaveEntities = () => {
        this.pendingHugeWave = false;
        const progress = isEndless
          ? Math.min(1.0, (this.waveIndex - 1) / 16)
          : (this.waveIndex / Math.max(1, this.totalWaves));
        const endlessScale = isEndless ? (1 + Math.max(0, this.waveIndex - 12) * 0.06) : 1.0;

        // 严格 S 型平滑出怪节奏：保龄球前期适度增怪方便开局连撞，其余模式前 3 波温和发育
        let count;
        if (this.mode === 'bowling' && this.waveIndex <= 3) {
          count = this.waveIndex + 1;
        } else if (this.waveIndex === 1) {
          count = 1;
        } else if (this.waveIndex === 2) {
          count = cfg.waveScale >= 1.6 ? 2 : 1;
        } else if (this.waveIndex === 3) {
          count = cfg.waveScale >= 1.7 ? 3 : 2;
        } else {
          const effScale = Math.min(1.9, cfg.waveScale * 0.85) * endlessScale;
          const baseCount = Math.round((1.4 + progress * 3.1) * effScale * (isHugeWave ? 1.65 : 1));
          const maxCap = isEndless ? 22 : (cfg.waveScale >= 1.8 ? 18 : 13);
          count = Math.max(2, Math.min(maxCap, baseCount));
        }
        const hpMult = isEndless ? (1 + Math.floor(this.waveIndex / 7) * 0.10) : 1;
        const spawnedWaveZ = [];

        if (isHugeWave) {
          const flagZ = new Zombie('flag', this.pickValidRow('flag'), 1192, this, { hpMult });
          this.zombies.push(flagZ);
          spawnedWaveZ.push(flagZ);

          if (this.graves.length > 0) {
            let graveAmbushCount = 0;
            for (const gr of this.graves) {
              if (Math.random() < 0.65) {
                graveAmbushCount++;
                gr.shakeTimer = 1.25;
                this.particles.spawnBurst(gr.x, gr.y + 18, ['#5c3c22', '#7a5230', '#868e96'], 16, { speedMax: 120, lift: 95 });
                const zt = Math.random() < 0.35 ? 'conehead' : 'basic';
                this.scheduleGameTask(0.45 + Math.random() * 0.25, () => {
                  if (!this.graves.includes(gr)) return;
                  this.zombies.push(new Zombie(zt, gr.row, gr.x, this, { risingFromGrave: true }));
                  this.particles.spawnBurst(gr.x, gr.y + 16, ['#5c3c22', '#7a5230', '#868e96'], 14, { speedMax: 110, lift: 85 });
                });
              }
            }
            if (graveAmbushCount > 0) {
              Audio.sfxDigTunnel();
              this.particles.spawnPopup(760, 320, '🪦 墓碑震动！僵尸破土而出！', '#ced4da', 1.25);
            }
          }
          // 原版 PvZ1 泳池/浓雾一大波经典彩蛋：泳池中段喷涌水柱钻出 2~3 只鸭子救生圈僵尸！
          if (this.scene.waterRows && this.scene.waterRows.length > 0) {
            const ambushCount = this.waveIndex >= this.totalWaves ? 3 : 2;
            for (let k = 0; k < ambushCount; k++) {
              const wr = this.scene.waterRows[k % this.scene.waterRows.length];
              const wc = 5 + Math.floor(Math.random() * 3);
              const wpos = this.cellCenter(wr, wc);
              const zt = k === 0 ? 'ducky' : (Math.random() < 0.5 ? 'conehead' : 'ducky');
              const amb = new Zombie(zt, wr, wpos.x + (Math.random() - 0.5) * 24, this);
              this.zombies.push(amb);
              spawnedWaveZ.push(amb);
              this.particles.spawnRing(wpos.x, wpos.y + 14, 52, '#a5f3fc', 5);
              this.particles.spawnBurst(wpos.x, wpos.y + 8, ['#e7f5ff', '#74c0fc', '#38bdf8'], 18, { speedMax: 180, lift: 120 });
            }
            Audio.sfxPlant(true);
            this.particles.spawnPopup(760, 360, '🌊 僵尸从泳池中钻出来了！', '#a5f3fc', 1.3);
          }
        }

        // 确定本波最高允许阶位 (T1 -> T2 -> T3 -> T4 -> T5)
        let maxTierAllowed = 1;
        if (this.waveIndex >= 2) maxTierAllowed = 2;
        if (this.waveIndex >= 4 && progress >= 0.24) maxTierAllowed = 3;
        if (this.waveIndex >= 6 && progress >= 0.46) maxTierAllowed = 4;
        if ((this.waveIndex >= 9 && progress >= 0.70) || (isHugeWave && this.waveIndex >= 8 && progress >= 0.56)) maxTierAllowed = 5;

        const poolWithWarmup = cfg.pool.slice();
        if (!poolWithWarmup.includes('basic')) poolWithWarmup.unshift('basic');
        if (this.waveIndex >= 2 && !poolWithWarmup.includes('conehead')) poolWithWarmup.push('conehead');

        const unlockedPool = poolWithWarmup.filter((id) => this.getZombieTier(id) <= maxTierAllowed);
        const safePool = unlockedPool.length > 0 ? unlockedPool : ['basic'];

        const pickWeightedZombie = (giantBudgetLeft) => {
          let totalW = 0;
          const weights = safePool.map((id) => {
            const t = this.getZombieTier(id);
            if (t === 5 && giantBudgetLeft <= 0) return 0;
            let w = 10;
            if (t === 1) w = progress < 0.35 ? 14 : progress < 0.65 ? 6 : 3;
            else if (t === 2) w = progress < 0.5 ? 12 : 7;
            else if (t === 3) w = progress < 0.4 ? 7 : 11;
            else if (t === 4) w = progress < 0.65 ? 5 : 8;
            else if (t === 5) w = isHugeWave ? 4.5 : 2.2;
            totalW += w;
            return w;
          });
          if (totalW <= 0) return 'basic';
          let r = Math.random() * totalW;
          for (let k = 0; k < safePool.length; k++) {
            r -= weights[k];
            if (r <= 0) return safePool[k];
          }
          return safePool[0];
        };

        let t5Budget = maxTierAllowed >= 5 ? (isHugeWave ? Math.min(3, 1 + Math.floor(progress * 2)) : 1) : 0;

        for (let i = 0; i < count; i++) {
          const zType = pickWeightedZombie(t5Budget);
          if (this.getZombieTier(zType) === 5) t5Budget--;
          const row = this.pickValidRow(zType);
          // 原版 PvZ1 紧凑尸潮队形：大波 34~54px 压境感，常规波 48~72px 错峰登场
          const stepX = isHugeWave ? 36 : 52;
          const offsetX = 1198 + i * stepX + Math.random() * 24;
          const carriesPF = Math.random() < 0.14 && this.plantFood < this.getMaxPlantFood();
          const nz = new Zombie(zType, row, offsetX, this, { hpMult, carriesPlantFood: carriesPF });
          this.zombies.push(nz);
          spawnedWaveZ.push(nz);
        }

        // 记录本波初始总血量，用于原版 PvZ1「削血 62% 自动提前刷新下一波」节奏引擎！
        this.currentWaveZombies = spawnedWaveZ;
        this.currentWaveInitialHp = spawnedWaveZ.reduce((sum, z) => sum + z.totalMaxHp, 0);
        this.waveTimer = isHugeWave ? 34 : Math.max(25.0, 32.0 - progress * 7.0);
        this.ui.updateProgress();
      };

      if (isHugeWave) {
        Audio.sfxWaveHorn();
        if (!isEndless && this.waveIndex === this.totalWaves) {
          this.ui.showBanner('最 后 一 波 ！', 'huge-wave', 2500);
        } else {
          this.ui.showBanner('一大波僵尸正在接近！', 'huge-wave', 2400);
        }
        if (isEndless) {
          this.endlessFlag++;
          if (this.endlessFlag > this.save.bestEndlessWave) {
            this.save.bestEndlessWave = this.endlessFlag;
            this.persistSave();
          }
          if (this.endlessFlag % 2 === 0) {
            this.sun += 150;
            this.save.coins += 100;
            this.coinsEarnedThisMatch += 100;
            this.persistSave();
            this.particles.spawnPopup(640, 260, '🎁 波次补给 +150阳光 & +100金币!', '#ffe066', 1.3);
          }
        }
        // 原版 PvZ1 大波僵尸 2.6 秒前置预警延迟：先响号角与红字横幅，再由旗帜僵尸率尸潮登场！
        this.pendingHugeWave = true;
        this.waveTimer = 36;
        this.ui.updateProgress();
        this.scheduleGameTask(2.6, launchWaveEntities);
      } else {
        if (this.waveIndex === 1) Audio.sfxZombieGroan();
        launchWaveEntities();
      }
    }

    pickValidRow(zType) {
      const def = Config.ZOMBIES[zType];
      const water = this.scene.waterRows;
      let candidates;
      if (def.aquaticOnly && water.length > 0) {
        candidates = water.slice();
      } else if (water.length > 0 && ['basic', 'conehead', 'buckethead', 'flag'].includes(zType)) {
        candidates = [];
        for (let r = 0; r < this.scene.rows; r++) candidates.push(r);
      } else {
        candidates = [];
        for (let r = 0; r < this.scene.rows; r++) {
          if (!water.includes(r)) candidates.push(r);
        }
      }
      if (candidates.length === 0) return 0;
      // 反连行平滑权重：降低连续刷在同一行的概率，让各路攻势更均衡自然
      const recent = this._lastSpawnRows || [];
      const last1 = recent[recent.length - 1];
      const last2 = recent[recent.length - 2];
      let totalW = 0;
      const ws = candidates.map((r) => {
        let w = 1.0;
        if (r === last1 && r === last2) w = 0.12;
        else if (r === last1) w = 0.42;
        else if (r === last2) w = 0.72;
        totalW += w;
        return w;
      });
      let roll = Math.random() * totalW;
      let chosen = candidates[0];
      for (let i = 0; i < candidates.length; i++) {
        roll -= ws[i];
        if (roll <= 0) { chosen = candidates[i]; break; }
      }
      recent.push(chosen);
      if (recent.length > 3) recent.shift();
      this._lastSpawnRows = recent;
      return chosen;
    }

    // ==================== 种植 / 升级 / 铲除 / 能量豆 ====================
    canPlantAt(plantId, row, col) {
      if (row < 0 || row >= this.scene.rows || col < 0 || col >= this.scene.cols) return false;
      if (this.mode === 'bowling') {
        return col <= 2; // 坚果保龄球需在红色犯规线左侧（0~2 列）滚出！
      }
      if (this.mode === 'izombie') {
        const card = Config.IZOMBIE_CARDS.find((c) => c.id === plantId);
        if (!card) return false;
        if (card.targetPlant) {
          const tile = this.getTile(row, col);
          return !!(tile && tile.plant && !tile.plant.dead);
        }
        return col >= 5;
      }
      if (this.mode === 'vasebreaker' && this.vases.some((v) => v.row === row && v.col === col)) {
        return false; // 砸罐子模式下不能把植物种在未砸碎的陶罐上！
      }
      const tile = this.getTile(row, col);
      const isWater = this.scene.waterRows.includes(row);

      // 随机植物盲盒模式：任意无植物的空地/水面均可放置盲盒！
      if (this.mode === 'mystery') {
        if (this.hasGraveAt(row, col) || this.isIceAt(row, col)) return false;
        return !tile.plant;
      }

      const def = Config.PLANTS[plantId];
      if (!def) return false;

      // B站融合版 / 杂交版 / 沙盒融合开启：实时检测是否能与该格现有植物触发二阶/三阶融合！
      const allowFusion = this.mode === 'fusion' || this.mode === 'hybrid' || this.mode === 'bossrush' || (this.mode === 'sandbox' && this.sandboxOpts.fusionEnabled);
      if (allowFusion && window.PVZ.Fusion) {
        const hit = window.PVZ.Fusion.findFusionForTile(tile, plantId);
        if (hit) return true;
      }

      // B站嫁接版 / 沙盒嫁接开启：同一格最多自由嫁接叠加 4 株植物！
      const allowGraft = this.mode === 'graft' || (this.mode === 'sandbox' && this.sandboxOpts.graftEnabled);
      if (allowGraft && !def.instant && !def.isArmor && !def.isCarrier && !def.isPot && !def.wakeOnly && !def.graveOnly) {
        if (this.hasGraveAt(row, col) || this.isIceAt(row, col)) return false;
        if (isWater && !tile.carrier && !def.aquatic) return false;
        if (this.scene.isRoof && !tile.carrier) return false;
        const count = (tile.plant && !tile.plant.dead ? 1 : 0) + (tile.grafts ? tile.grafts.filter((gp) => !gp.dead).length : 0);
        if (count < 4) return true;
      }

      // 寒冰香蒲 / 帝王玉米卷香蒲 / 究极凤凰香蒲 / 旋转芜菁：水陆双栖均可直接种植！
      if (plantId === 'icecattail' || plantId === 'taco_cattail' || plantId === 'phoenix_cattail' || plantId === 'rotobaga') {
        if (this.hasGraveAt(row, col) || this.isIceAt(row, col)) return false;
        return !tile.plant;
      }

      // 咖啡豆：专门唤醒沉睡中的夜间蘑菇
      if (def.wakeOnly) {
        return !!(tile.plant && !tile.plant.dead && tile.plant.asleep);
      }

      // 墓碑吞噬者：必须种在墓碑上
      if (def.graveOnly) {
        return this.hasGraveAt(row, col) && !tile.plant;
      }
      if (this.hasGraveAt(row, col)) return false;

      // 紫卡进阶：必须种在对应基础植物上！（香蒲可进阶在睡莲上！）
      if (def.upgradeFrom) {
        if (def.upgradeFrom === 'lilypad') {
          return !!(tile.carrier && !tile.carrier.dead && tile.carrier.type === 'lilypad' && !tile.plant);
        }
        return !!(tile.plant && !tile.plant.dead && tile.plant.type === def.upgradeFrom);
      }

      // 南瓜头套壳外甲：可套在任意非空、或空陆地/睡莲/花盆格上（只要该格尚未套南瓜！）
      if (def.isArmor) {
        if (tile.armor && !tile.armor.dead) return false;
        if (this.isIceAt(row, col)) return false;
        if (this.scene.isRoof) return !!tile.carrier;
        if (isWater) return !!(tile.carrier || (tile.plant && tile.plant.type === 'cattail'));
        return true;
      }

      // 冰车冰道阻挡（火爆辣椒/樱桃辣椒除外，可随时种下融冰！）
      if (this.isIceAt(row, col) && plantId !== 'jalapeno' && plantId !== 'cherry_jalapeno') return false;

      // 屋顶瓦片种植规则：裸瓦片需先种【花盆】（瞬发解场植物在 Boss 战可应急直放）
      const isGroundSpike = plantId === 'spikeweed' || plantId === 'spikerock' || plantId === 'ice_spikerock' || plantId === 'flame_spikerock' || plantId === 'abyss_spikerock' || plantId === 'lava_spikerock';
      if (this.scene.isRoof) {
        if (def.aquatic || isGroundSpike) return false;
        if (def.isPot) return !tile.carrier && !tile.plant;
        if (def.instant && this.zomboss) return !tile.plant;
        return !!tile.carrier && !tile.plant;
      }
      if (def.isPot) return false;

      if (def.aquatic) return isWater && !tile.carrier;
      if (isWater) {
        if (isGroundSpike) return false;
        if (plantId === 'rotobaga' || def.isRotobaga) return !tile.plant;
        return !!tile.carrier && !tile.plant;
      }
      return !tile.plant;
    }

    tryPlantAt(row, col) {
      const plantId = this.selectedPlant;
      if (!plantId) return false;

      // 我是僵尸模式：投放己方僵尸！
      if (this.mode === 'izombie') {
        const card = Config.IZOMBIE_CARDS.find((c) => c.id === plantId);
        if (!card || this.sun < card.cost || !this.canPlantAt(plantId, row, col)) {
          Audio.sfxError();
          return false;
        }
        this.sun -= card.cost;
        const pos = this.cellCenter(row, col);
        const z = new Zombie(plantId, row, pos.x, this, card.targetPlant ? { targetCol: col } : {});
        this.zombies.push(z);
        this.selectedPlant = null;
        Audio.sfxZombieGroan();
        this.particles.spawnBurst(pos.x, pos.y + 18, ['#ae3ec9', '#8fa876', '#dee2e6'], 12);
        this.ui.updateHUD();
        return true;
      }

      // 坚果保龄球发射滚球坚果！
      if (this.mode === 'bowling') {
        if (!this.canPlantAt(plantId, row, col)) {
          Audio.sfxError();
          return false;
        }
        const pos = this.cellCenter(row, col);
        this.bowlingNuts.push({
          x: pos.x,
          y: pos.y,
          vx: 375,
          vy: 0,
          rot: 0,
          explosive: plantId === 'explodenut',
          combo: 0,
          hitIds: new Set(),
          dead: false
        });
        this.conveyorCards = this.conveyorCards.filter((c) => c.uid !== this.selectedConveyorUid);
        this.selectedConveyorUid = null;
        this.selectedPlant = null;
        Audio.sfxBowlingRoll();
        this.ui.renderConveyorBelt();
        this.ui.updateHUD();
        return true;
      }

      // 随机植物盲盒模式：落地瞬间开盒抽卡！
      if (this.mode === 'mystery') {
        const mCard = window.PVZ.Fusion.MYSTERY_CARDS.find((c) => c.id === plantId);
        if (!mCard || this.sun < mCard.cost || !this.canPlantAt(plantId, row, col)) {
          Audio.sfxError();
          return false;
        }
        this.sun -= mCard.cost;
        this.selectedPlant = null;
        this.mysteryOpened = (this.mysteryOpened || 0) + 1;
        const pos = this.cellCenter(row, col);
        const roll = Math.random();
        if (roll < 0.08 && plantId === 'mystery_common') {
          // 8% 欧皇彩蛋：天降钻石 + 100阳光大奖！
          Audio.sfxMysteryOpen(true);
          this.spawnCoin(pos.x, pos.y - 12, 'diamond');
          for (let k = 0; k < 4; k++) this.spawnSun(pos.x + (Math.random() - 0.5) * 60, pos.y - 16, 25, true, false);
          this.particles.spawnPopup(pos.x, pos.y - 42, '💎 超级大奖 +100☀️ +钻石!!', '#ffe066', 1.4);
        } else {
          const picked = mCard.pool[Math.floor(Math.random() * mCard.pool.length)];
          const pDef = Config.PLANTS[picked];
          const tile = this.getTile(row, col);
          // 盲盒水陆自适应：水格自动垫睡莲、屋顶自动垫花盆，绝不悬空！
          if (this.scene.waterRows.includes(row) && !tile.carrier && !pDef.aquatic && picked !== 'rotobaga') {
            const pad = new Plant('lilypad', row, col, this);
            tile.carrier = pad;
            this.plants.push(pad);
          } else if (this.scene.isRoof && !tile.carrier && !pDef.isPot) {
            const pot = new Plant('flowerpot', row, col, this);
            tile.carrier = pot;
            this.plants.push(pot);
          }
          const pl = new Plant(picked, row, col, this);
          pl.asleep = false;
          if (pDef.isArmor) {
            if (tile.armor && !tile.armor.dead) tile.armor.dead = true;
            tile.armor = pl;
          } else if (pDef.isCarrier || pDef.isPot) {
            if (tile.carrier && !tile.carrier.dead) tile.carrier.dead = true;
            tile.carrier = pl;
          } else {
            tile.plant = pl;
          }
          this.plants.push(pl);
          Audio.sfxMysteryOpen(pDef.cardStyle === 'ultimate-card' || pDef.isHybrid);
          this.particles.spawnRing(pos.x, pos.y, 76, mCard.color, 7);
          this.particles.spawnBurst(pos.x, pos.y, [mCard.color, '#ffe066', '#ffffff'], 20, { speedMax: 220 });
          this.particles.spawnPopup(pos.x, pos.y - 44, `🎁 开出【${pDef.name}】!`, pDef.cardStyle === 'ultimate-card' ? '#ffe066' : '#a8ff47', 1.25);
        }
        if (this.mysteryOpened >= 5 && window.PVZ.Achievements) {
          window.PVZ.Achievements.unlock(this, 'mystery_gambler');
        }
        this.ui.updateHUD();
        return true;
      }

      const def = Config.PLANTS[plantId];

      const isSandboxInfSun = this.mode === 'sandbox' && this.sandboxOpts.infSun;
      const isSandboxNoCd = this.mode === 'sandbox' && this.sandboxOpts.noCooldown;
      if (!this.useConveyor) {
        if ((!isSandboxInfSun && this.sun < def.cost) || (!isSandboxNoCd && (this.cooldowns[plantId] || 0) > 0)) {
          Audio.sfxError();
          return false;
        }
      }
      if (!this.canPlantAt(plantId, row, col)) {
        Audio.sfxError();
        const tileChk = this.getTile(row, col);
        const posChk = this.cellCenter(row, col);
        const isGroundSpike = plantId === 'spikeweed' || plantId === 'spikerock' || plantId === 'ice_spikerock' || plantId === 'flame_spikerock' || plantId === 'abyss_spikerock' || plantId === 'lava_spikerock';
        if (this.isIceAt(row, col) && plantId !== 'jalapeno' && plantId !== 'cherry_jalapeno') {
          this.particles.spawnPopup(posChk.x, posChk.y - 24, '🧊 冰道无法种植！可用火爆辣椒融化！', '#a5f3fc', 0.95);
        } else if (this.hasGraveAt(row, col) && plantId !== 'gravebuster') {
          this.particles.spawnPopup(posChk.x, posChk.y - 24, '🪦 请先用墓碑吞噬者清除墓碑！', '#ced4da', 0.95);
        } else if (isGroundSpike && (this.scene.isRoof || this.scene.waterRows.includes(row))) {
          this.particles.spawnPopup(posChk.x, posChk.y - 24, '🚫 地刺只能种在泥土草坪上！', '#ff8787', 0.95);
        } else if (this.scene.isRoof && !def.isPot && !def.isFloating && !(tileChk && tileChk.carrier && tileChk.carrier.def.isPot)) {
          this.particles.spawnPopup(posChk.x, posChk.y - 24, '🪴 屋顶请先种植花盆！', '#ffe066', 0.95);
        } else if (this.scene.waterRows.includes(row) && !def.aquatic && !def.isFloating && !(tileChk && tileChk.carrier && !tileChk.carrier.dead)) {
          this.particles.spawnPopup(posChk.x, posChk.y - 24, '🪷 水面请先种植睡莲！', '#a5f3fc', 0.95);
        }
        return false;
      }

      const tile = this.getTile(row, col);

      // B站融合版 / 杂交版 / 沙盒融合开启：实时草坪融合进化！！
      const allowFusion = this.mode === 'fusion' || this.mode === 'hybrid' || this.mode === 'bossrush' || (this.mode === 'sandbox' && this.sandboxOpts.fusionEnabled);
      if (allowFusion && window.PVZ.Fusion) {
        const hit = window.PVZ.Fusion.findFusionForTile(tile, plantId);
        if (hit) {
          const resId = hit.recipe.result;
          const resDef = Config.PLANTS[resId];
          hit.targetPlant.dead = true;
          if (hit.targetSlot === 'plant') tile.plant = null;
          else if (hit.targetSlot === 'armor') tile.armor = null;
          else if (hit.targetSlot === 'carrier') tile.carrier = null;

          const fused = new Plant(resId, row, col, this);
          fused.asleep = false;
          if (resDef.isArmor) tile.armor = fused;
          else if (resDef.isPot || resDef.isCarrier) tile.carrier = fused;
          else tile.plant = fused;
          this.plants.push(fused);

          if (!isSandboxInfSun) this.sun -= def.cost;
          if (!isSandboxNoCd) this.cooldowns[plantId] = def.cooldown;
          this.selectedPlant = null;

          Audio.sfxFusion(hit.recipe.tier >= 3);
          this.shake(hit.recipe.tier >= 3 ? 0.34 : 0.2, hit.recipe.tier >= 3 ? 9 : 5);
          this.particles.spawnRing(fused.x, fused.y, hit.recipe.tier >= 3 ? 130 : 88, hit.recipe.tier >= 3 ? '#ffd43b' : '#38bdf8', 9);
          this.particles.spawnBurst(fused.x, fused.y - 10, ['#ffe066', '#38bdf8', '#da77f2', '#ffffff'], hit.recipe.tier >= 3 ? 38 : 24, { speedMax: 270 });
          this.particles.spawnPopup(
            fused.x,
            fused.y - 52,
            hit.recipe.tier >= 3 ? `🌟 究极融合 -> 【${resDef.name}】!!` : `⚡ 实时融合 -> 【${resDef.name}】!`,
            hit.recipe.tier >= 3 ? '#ffe066' : '#74c0fc',
            hit.recipe.tier >= 3 ? 1.42 : 1.24
          );
          if (window.PVZ.Achievements) {
            window.PVZ.Achievements.unlock(this, 'fusion_alchemist');
            if (resId === 'ultimate_cherry_nut') window.PVZ.Achievements.unlock(this, 'cherry_god');
            if (resId === 'ultimate_rainbow_pea') window.PVZ.Achievements.unlock(this, 'rainbow_storm');
            if (resId === 'gold_magnet') window.PVZ.Achievements.unlock(this, 'gold_vacuum');
            if (resId === 'genesis_god_flower') window.PVZ.Achievements.unlock(this, 'century_100');
            if (resId === 'twin_dragon_breath' || resId === 'frost_dragon_king') window.PVZ.Achievements.unlock(this, 'dragon_master');
            if (resId === 'ultimate_bonk_god') window.PVZ.Achievements.unlock(this, 'martial_god');
            if (resId === 'genesis_titan_cannon') window.PVZ.Achievements.unlock(this, 'titan_apocalypse');
            if (resId === 'omniverse_prism_god') window.PVZ.Achievements.unlock(this, 'prism_god_152');
          }
          this.ui.updateHUD();
          return true;
        }
      }

      // 咖啡豆特殊唤醒流程（不替换原植物，兼容沙盒无限阳光/零冷却）
      if (def.wakeOnly && tile.plant) {
        tile.plant.asleep = false;
        if (!this.useConveyor) {
          if (!isSandboxInfSun) this.sun -= def.cost;
          if (!isSandboxNoCd) this.cooldowns[plantId] = def.cooldown;
        }
        if (this.mode !== 'sandbox') this.selectedPlant = null;
        Audio.sfxPlantFood();
        this.particles.spawnBurst(tile.plant.x, tile.plant.y - 10, ['#c28551', '#ffe066', '#fff3bf'], 16);
        this.particles.spawnPopup(tile.plant.x, tile.plant.y - 38, '☕ 觉醒!', '#ffe066', 1.1);
        this.ui.updateHUD();
        return true;
      }

      const isUpgrade = !!def.upgradeFrom;
      const prevAwake = !!(isUpgrade && tile.plant && !tile.plant.asleep);
      if (isUpgrade) {
        if (def.upgradeFrom === 'lilypad' && tile.carrier) {
          tile.carrier.dead = true;
          tile.carrier = null;
        } else if (tile.plant) {
          tile.plant.dead = true;
        }
      }

      const plant = new Plant(plantId, row, col, this);
      if (prevAwake) plant.asleep = false;
      const allowGraft = this.mode === 'graft' || (this.mode === 'sandbox' && this.sandboxOpts.graftEnabled);
      if (allowGraft && tile.plant && !tile.plant.dead && !def.instant && !def.isArmor && !def.isCarrier && !def.isPot) {
        // 嫁接版 / 沙盒嫁接：把新植物优雅叠层嫁接到同一格上方！
        if (!tile.grafts) tile.grafts = [];
        const layerIdx = tile.grafts.filter((gp) => !gp.dead).length + 1;
        plant.graftLayer = layerIdx;
        plant.y -= layerIdx * 24;
        plant.homeY = plant.y;
        tile.grafts.push(plant);
        this.plants.push(plant);
        this.particles.spawnRing(plant.x, plant.y, 64, '#a8ff47', 6);
        this.particles.spawnPopup(plant.x, plant.y - 36, `🌿 第 ${layerIdx + 1} 层嫁接成功!`, '#a8ff47', 1.12);
        if (layerIdx + 1 >= 3 && window.PVZ.Achievements) window.PVZ.Achievements.unlock(this, 'graft_tower');
      } else {
        if (def.isArmor) tile.armor = plant;
        else if (def.isCarrier || def.isPot) tile.carrier = plant;
        else tile.plant = plant;
        this.plants.push(plant);
      }

      // 成就监测：香蒲 / 南瓜铁桶阵 / 究极樱桃战神 / 彩虹机枪 / 吸金磁 / 创世神 / 龙王 / 拳神 / 泰坦
      if (window.PVZ.Achievements) {
        if (plantId === 'cattail') window.PVZ.Achievements.unlock(this, 'cattail_ace');
        if (plantId === 'ultimate_cherry_nut') window.PVZ.Achievements.unlock(this, 'cherry_god');
        if (plantId === 'ultimate_rainbow_pea') window.PVZ.Achievements.unlock(this, 'rainbow_storm');
        if (plantId === 'gold_magnet') window.PVZ.Achievements.unlock(this, 'gold_vacuum');
        if (plantId === 'genesis_god_flower') window.PVZ.Achievements.unlock(this, 'century_100');
        if (plantId === 'twin_dragon_breath' || plantId === 'frost_dragon_king') window.PVZ.Achievements.unlock(this, 'dragon_master');
        if (plantId === 'ultimate_bonk_god') window.PVZ.Achievements.unlock(this, 'martial_god');
        if (plantId === 'genesis_titan_cannon') window.PVZ.Achievements.unlock(this, 'titan_apocalypse');
        if (plantId === 'omniverse_prism_god') window.PVZ.Achievements.unlock(this, 'prism_god_152');
        if (def.isArmor) {
          const pumpCount = this.plants.filter((pl) => !pl.dead && pl.def.isArmor).length;
          if (pumpCount >= 3) window.PVZ.Achievements.unlock(this, 'pumpkin_fort');
        }
      }

      if (this.useConveyor) {
        this.conveyorCards = this.conveyorCards.filter((c) => c.uid !== this.selectedConveyorUid);
        this.selectedConveyorUid = null;
        this.ui.renderConveyorBelt();
      } else {
        if (!isSandboxInfSun) this.sun -= def.cost;
        if (!isSandboxNoCd) this.cooldowns[plantId] = def.cooldown;
      }
      if (this.mode !== 'sandbox') this.selectedPlant = null;

      const isWater = this.scene.waterRows.includes(row);
      Audio.sfxPlant(isWater);
      if (isUpgrade) {
        this.particles.spawnRing(plant.x, plant.y, 68, '#da77f2', 7);
        this.particles.spawnPopup(plant.x, plant.y - 38, `✨ 进阶 ${def.name}!`, '#e599f7', 1.12);
      } else {
        this.particles.spawnBurst(
          plant.x, plant.y + 20,
          isWater ? ['#74c0fc', '#e7f5ff'] : ['#7a5230', '#51cf66'],
          10, { speedMax: 120, lift: 65 }
        );
      }
      this.ui.updateHUD();
      this.ui.updateProgress();
      return true;
    }

    tryShovelAt(row, col) {
      if (row < 0 || row >= this.scene.rows || col < 0 || col >= this.scene.cols) return false;
      const tile = this.getTile(row, col);
      // 从顶到底优先铲除：嫁接顶层 -> 主植物 -> 南瓜外甲 -> 睡莲/花盆底座
      const aliveGrafts = (tile.grafts || []).filter((gp) => gp && !gp.dead);
      const target = aliveGrafts.length > 0
        ? aliveGrafts[aliveGrafts.length - 1]
        : (tile.plant || tile.armor || tile.carrier);
      if (!target) return false;

      // 镀金生态铁铲：返还 50% 阳光
      if (!this.useConveyor && this.mode !== 'sandbox' && (this.save.upgrades.shovelRefund || 0) > 0 && target.def.cost > 0) {
        const refund = Math.floor(target.def.cost * 0.5);
        this.sun += refund;
        this.particles.spawnPopup(target.x, target.y - 26, `+${refund} 阳光返还`, '#ffe066', 0.95);
      }

      target.dead = true;
      if (tile.plant === target) tile.plant = null;
      else if (tile.armor === target) tile.armor = null;
      else if (tile.carrier === target) tile.carrier = null;
      this.repackTileGrafts(row, col);
      this.shovelActive = false;
      Audio.sfxShovel();
      this.particles.spawnBurst(target.x, target.y, ['#7a5230', '#69db2c'], 12);
      this.ui.updateHUD();
      this.ui.updateProgress();
      return true;
    }

    tryUsePlantFoodAt(row, col) {
      if (this.plantFood <= 0) return false;
      if (row < 0 || row >= this.scene.rows || col < 0 || col >= this.scene.cols) return false;
      const tile = this.getTile(row, col);
      const cands = [
        ...(tile.grafts ? tile.grafts.filter((p) => p && !p.dead).reverse() : []),
        tile.plant, tile.armor, tile.carrier
      ].filter((p) => p && !p.dead && !p.def.instant && p.type !== 'gravebuster');
      const target = cands[0];
      if (!target) {
        Audio.sfxError();
        return false;
      }
      if (target.triggerPlantFood()) {
        this.plantFood--;
        this.pfActive = false;
        this.ui.updateHUD();
        return true;
      }
      return false;
    }

    // ==================== 胜负结算 ====================
    triggerVictory() {
      if (this.state !== 'playing') return;
      this.state = 'victory';
      this.shakeTimer = 0;
      this.shakeMaxDuration = 0;
      this.shakeAmp = 0;
      this.hitStopTimer = 0;
      this.screenFlash = { color: '', alpha: 0, timer: 0, duration: 0.4 };
      Audio.sfxWin();

      let clearBonus = 180;
      if (this.mode === 'adventure') {
        const lid = Number(this.levelConfig && this.levelConfig.id);
        clearBonus = 80 + (Number.isFinite(lid) ? lid : 1) * 20;
      } else if (this.mode === 'bossrush') {
        clearBonus = 800;
      } else if (this.mode === 'hybrid' || this.mode === 'fusion') {
        clearBonus = 280;
      } else if (this.mode === 'graft' || this.mode === 'mystery') {
        clearBonus = 300;
      } else if (this.useConveyor) {
        clearBonus = 180;
      }
      this.save.coins = (Number.isFinite(this.save.coins) ? this.save.coins : 0) + clearBonus;
      this.coinsEarnedThisMatch += clearBonus;

      let unlockedName = null;
      if (this.mode === 'adventure') {
        const lv = this.levelConfig;
        if (!this.save.clearedLevels.includes(lv.id)) this.save.clearedLevels.push(lv.id);
        if (lv.id >= this.save.maxLevel && lv.id < Config.LEVELS.length) this.save.maxLevel = lv.id + 1;
        if (lv.unlockPlant) unlockedName = Config.PLANTS[lv.unlockPlant].name;
        if (window.PVZ.Achievements) {
          if (lv.id === 4) window.PVZ.Achievements.unlock(this, 'clear_day');
          if (lv.id === 7) window.PVZ.Achievements.unlock(this, 'clear_night');
          if (lv.id === 10) window.PVZ.Achievements.unlock(this, 'clear_pool');
          if (lv.id === 13) window.PVZ.Achievements.unlock(this, 'clear_roof');
          if (lv.id === 14) window.PVZ.Achievements.unlock(this, 'beat_zomboss');
          if (lv.id === 17) window.PVZ.Achievements.unlock(this, 'clear_fog');
        }
      } else if (this.mode === 'hybrid' && window.PVZ.Achievements) {
        window.PVZ.Achievements.unlock(this, 'hybrid_master');
      } else if (this.mode === 'vasebreaker' && window.PVZ.Achievements) {
        window.PVZ.Achievements.unlock(this, 'vase_master');
      } else if (this.mode === 'izombie' && window.PVZ.Achievements) {
        window.PVZ.Achievements.unlock(this, 'izombie_chef');
      }
      // 胜利概率赠送禅境花园神秘幼苗！
      if (window.PVZ.ZenGarden && Math.random() < 0.75) {
        const dropName = window.PVZ.ZenGarden.grantRandomDrop(this);
        if (dropName && !unlockedName) unlockedName = `🪴 禅境幼苗：${dropName}`;
      }
      if (window.PVZ.Achievements) window.PVZ.Achievements.checkMilestones(this);
      this.persistSave(true);
      this.ui.showResult(true, unlockedName);
    }

    triggerDefeat() {
      if (this.state !== 'playing') return;
      this.state = 'defeat';
      this.shakeTimer = 0;
      this.shakeMaxDuration = 0;
      this.shakeAmp = 0;
      this.hitStopTimer = 0;
      this.screenFlash = { color: '', alpha: 0, timer: 0, duration: 0.4 };
      Audio.sfxLose();
      this.ui.showBanner(this.mode === 'izombie' ? '阳光耗尽，未能吃光大脑！' : '僵尸吃掉了你的脑子！', 'red', 2400);
      this.scheduleUiTimer(1500, () => {
        if (this.state === 'defeat') this.ui.showResult(false, null);
      });
    }

    // ==================== 主循环 Update & Render ====================
    update(rawDt) {
      const dt = Math.min(0.05, rawDt);
      this.lastDt = dt;
      this.time += dt;

      if (this.state === 'pan_out') {
        this.cameraPan += (this.targetCameraPan - this.cameraPan) * Math.min(1, dt * 6.2);
        if (Math.abs(this.cameraPan - this.targetCameraPan) < 0.018) {
          this.cameraPan = this.targetCameraPan;
          this.state = 'chooser';
          this.ui.showSeedChooser(this.levelConfig);
        }
      } else if (this.state === 'pan_in') {
        this.cameraPan += (this.targetCameraPan - this.cameraPan) * Math.min(1, dt * 5.8);
        if (Math.abs(this.cameraPan - this.targetCameraPan) < 0.015) {
          this.cameraPan = 0;
          this.cameraX = 0;
          this.beginReadySequence();
        }
      }

      if (this.shakeTimer > 0) this.shakeTimer -= dt;
      this.particles.update(dt);

      if (this.state !== 'playing') return;

      // 桌面端锤僵尸模式隐藏系统默认箭头光标，让大木槌成为唯一精准准星
      const wantWhackCursor = this.mode === 'whack' && !this.selectedPlant && !this.shovelActive && !this.pfActive && this.lastPointerType !== 'touch';
      if (this._whackCursorOn !== wantWhackCursor) {
        this._whackCursorOn = wantWhackCursor;
        this.canvas.classList.toggle('whack-cursor', wantWhackCursor);
      }

      // 轻微打击顿帧（hit-stop）：仅短暂冻结实体步进 30~45ms，强化保龄球连撞/砸罐碎裂/重锤暴击打击质感！
      if ((this.hitStopTimer || 0) > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
        if (this.malletSwingTimer > 0) this.malletSwingTimer = Math.max(0, this.malletSwingTimer - dt * 0.35);
        return;
      }

      const gdt = dt * this.speedMult;
      this.elapsed += gdt;

      // 推进游戏时间轴调度任务（受暂停与 1x/2x/3x 倍速完美控制！）
      for (let i = this.scheduledTasks.length - 1; i >= 0; i--) {
        const task = this.scheduledTasks[i];
        if (task.matchId !== this.matchId || (task.owner && task.owner.dead)) {
          this.scheduledTasks.splice(i, 1);
          continue;
        }
        task.t -= gdt;
        if (task.t <= 0) {
          this.scheduledTasks.splice(i, 1);
          task.fn();
        }
      }
      if (this.fogClearTimer > 0) this.fogClearTimer = Math.max(0, this.fogClearTimer - gdt);
      if (this.malletSwingTimer > 0) this.malletSwingTimer = Math.max(0, this.malletSwingTimer - dt);
      if (this.whackComboTimer > 0) {
        this.whackComboTimer -= dt;
        if (this.whackComboTimer <= 0) {
          this.whackCombo = 0;
          this.ui.updateProgress();
        }
      }
      // 砸罐子飞行植物卡动画更新
      if (this.flyingVaseCards && this.flyingVaseCards.length > 0) {
        for (let i = this.flyingVaseCards.length - 1; i >= 0; i--) {
          const fc = this.flyingVaseCards[i];
          fc.t = Math.min(1, fc.t + dt / fc.dur);
          const u = 1 - Math.pow(1 - fc.t, 3);
          const omu = 1 - u;
          fc.x = omu * omu * fc.startX + 2 * omu * u * fc.ctrlX + u * u * fc.destX;
          fc.y = omu * omu * fc.startY + 2 * omu * u * fc.ctrlY + u * u * fc.destY;
          fc.scale = 1.05 - u * 0.22;
          fc.rot = Math.sin(u * Math.PI) * 0.18;
          if (Math.random() < dt * 24) {
            this.particles.spawnBurst(fc.x, fc.y, ['#b2f2bb', '#ffe066'], 1, { speedMax: 35, gravity: 15, sizeMin: 2, sizeMax: 4, lifeMax: 0.26 });
          }
          if (fc.t >= 1) {
            this.flyingVaseCards.splice(i, 1);
            if (this.conveyorCards.length < 8) {
              this.conveyorCards.push({
                uid: `vb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                plantId: fc.plantId,
                x: Math.max(6 + this.conveyorCards.length * 64, 6 + this.conveyorCards.length * 64 + 34)
              });
              Audio.sfxSeedLift();
              this.ui.renderConveyorBelt();
            } else {
              this._vaseCardOverflowQueue.push(fc.plantId);
            }
          }
        }
      }
      // 我是僵尸大脑被啃脉冲衰减
      for (const br of this.brains) {
        if ((br.bitePulse || 0) > 0) br.bitePulse = Math.max(0, br.bitePulse - dt);
      }

      // 冰道融化计时
      for (const tr of this.iceTrails) {
        if (tr.timer > 0) {
          tr.timer = Math.max(0, tr.timer - gdt);
          if (tr.timer === 0) tr.minX = 9999;
        }
      }

      if (this.useConveyor) {
        this.updateConveyor(gdt);
      } else if (this.mode !== 'izombie') {
        for (const id of this.deck) {
          if (this.cooldowns[id] > 0) {
            this.cooldowns[id] = Math.max(0, this.cooldowns[id] - gdt);
          }
        }
        const skipSkySun = this.mode === 'sandbox' && this.sandboxOpts.infSun;
        if (this.scene.skySunInterval > 0 && !skipSkySun) {
          this.skySunTimer -= gdt;
          if (this.skySunTimer <= 0) {
            // 原版 PvZ1 自然阳光渐进间隔公式：min(9.5, 4.25 + 0.1 * n) + rand(0..2.75)s
            this.skySunCount = (this.skySunCount || 0) + 1;
            this.skySunTimer = Math.min(9.5, 4.25 + 0.1 * this.skySunCount) + Math.random() * 2.75;
            this.spawnSun(0, 0, 25, false, false);
          }
        }
      }

      if (this.mode === 'bowling') this.updateBowlingNuts(gdt);
      const freezeSandboxZ = this.mode === 'sandbox' && this.sandboxOpts.freezeZombies;
      if (this.zomboss && !this.zomboss.dead && !freezeSandboxZ) this.zomboss.update(gdt);

      const aliveEnemies = this.zombies.filter((z) => !z.hypnotized && !z.dead && z.dyingTimer <= 0).length;
      if (this.mode === 'sandbox') {
        if (this.sandboxOpts.infSun && this.sun < 99999) this.sun = 99999;
        this.ui.updateCallWaveButton(false);
      } else if (this.mode === 'vasebreaker') {
        this.ui.updateCallWaveButton(false);
        if (this.vases.length === 0 && aliveEnemies === 0) {
          this.triggerVictory();
          return;
        }
      } else if (this.mode === 'izombie') {
        this.ui.updateCallWaveButton(false);
        // 必须场内无僵尸、无飞行/落地阳光、且阳光不足 50 仍有剩余大脑，才判失败（防止爆阳光雨途中误判！）
        if (this.zombies.length === 0 && this.suns.length === 0 && this.sun < 50 && this.brains.some((b) => !b.eaten) && !this._izWinScheduled) {
          this.triggerDefeat();
          return;
        }
      } else if (this.mode === 'whack') {
        this.ui.updateCallWaveButton(false);
        if (this.whackSpawned < this.whackTotal) {
          this.whackTimer -= gdt;
          if (this.whackTimer <= 0) {
            const batch = this.whackSpawned > 16 ? 2 : 1;
            const availGraves = this.graves.slice();
            for (let b = 0; b < batch && this.whackSpawned < this.whackTotal && availGraves.length > 0; b++) {
              const gIdx = Math.floor(Math.random() * availGraves.length);
              const gr = availGraves.splice(gIdx, 1)[0];
              const pool = this.whackSpawned < 6
                ? ['basic', 'conehead']
                : this.whackSpawned < 16
                  ? ['basic', 'conehead', 'buckethead', 'newspaper']
                  : ['conehead', 'buckethead', 'newspaper', 'jackbox'];
              const zt = pool[Math.floor(Math.random() * pool.length)];
              this.whackSpawned++;
              // 0.55s 墓碑震动+扬土前摇预警，让玩家预判落点爽快抢锤！
              gr.shakeTimer = 1.05;
              this.particles.spawnBurst(gr.x, gr.y + 18, ['#5c3c22', '#7a5230', '#868e96'], 10, { speedMax: 95, lift: 75 });
              this.scheduleGameTask(0.52, () => {
                if (!this.graves.includes(gr)) return;
                const nz = new Zombie(zt, gr.row, gr.x, this, { risingFromGrave: true });
                this.zombies.push(nz);
                this.particles.spawnBurst(gr.x, gr.y + 14, ['#5c3c22', '#7a5230', '#868e96'], 14, { speedMax: 115, lift: 90 });
              });
            }
            Audio.sfxZombieGroan();
            this.whackTimer = Math.max(1.15, 2.35 - (this.whackSpawned / this.whackTotal) * 1.1);
            this.ui.updateProgress();
          }
        } else if (aliveEnemies === 0 && !this.scheduledTasks.some((tk) => tk.matchId === this.matchId)) {
          this.triggerVictory();
          return;
        }
      } else if (this.zomboss) {
        this.ui.updateCallWaveButton(false);
      } else {
        const hasMoreWaves = this.mode === 'endless' || this.waveIndex < this.totalWaves;
        if (aliveEnemies > 0) {
          this.ambientGroanTimer -= gdt;
          if (this.ambientGroanTimer <= 0) {
            this.ambientGroanTimer = 14 + Math.random() * 9;
            Audio.sfxZombieGroan();
          }
        }
        if (hasMoreWaves) {
          if (!this.pendingHugeWave) {
            this.waveTimer -= gdt;
            // 原版 PvZ1 节奏刷新：清场后快速过渡（告别 10 秒空场冷场），或当前波血量削减 ≥62% 时自动提前刷新！
            if (this.waveIndex > 0) {
              if (aliveEnemies === 0) {
                const clearWait = this.waveIndex <= 2 ? 5.0 : 2.6;
                if (this.waveTimer > clearWait) this.waveTimer = clearWait;
              } else if (this.currentWaveInitialHp > 0 && this.currentWaveZombies.length > 0) {
                let remHp = 0;
                for (const wz of this.currentWaveZombies) {
                  if (!wz.dead && !wz.charred && !wz.hypnotized && wz.dyingTimer <= 0) {
                    remHp += Math.max(0, wz.hp) + Math.max(0, wz.armorHp) + Math.max(0, wz.shieldHp);
                  }
                }
                if (remHp <= this.currentWaveInitialHp * 0.38) {
                  const earlyWait = this.waveIndex <= 2 ? 7.5 : 4.5;
                  if (this.waveTimer > earlyWait) this.waveTimer = earlyWait;
                }
              }
            }
            if (this.waveTimer <= 0) this.spawnNextWave();
          }
        } else if (aliveEnemies === 0 && !this.pendingHugeWave) {
          this.triggerVictory();
          return;
        }
        this.ui.updateCallWaveButton(hasMoreWaves && !this.pendingHugeWave && aliveEnemies === 0 && this.waveTimer > 1.5);
      }

      // 墓碑震动计时衰减
      for (const gr of this.graves) {
        if ((gr.shakeTimer || 0) > 0) gr.shakeTimer = Math.max(0, gr.shakeTimer - gdt);
      }
      if (this.screenFlash && this.screenFlash.timer > 0) {
        this.screenFlash.timer = Math.max(0, this.screenFlash.timer - dt);
      }

      // 究极星辰圣树 & 月光花 & 万象创世光棱神：全图光环实时计算
      this._omniverseAura = !!this._omniverseAuraFrame;
      this._omniverseAuraFrame = false;
      const worldTrees = this.plants.filter((pl) => !pl.dead && pl.def.isWorldTree);
      const moonflowers = this.plants.filter((pl) => !pl.dead && pl.def.isMoonflower);
      const globalHaste = worldTrees.length > 0 ? 1.25 : 1.0;

      for (let i = this.plants.length - 1; i >= 0; i--) {
        const p = this.plants[i];
        if (worldTrees.length > 0 && p.hp < p.maxHp && !p.def.instant) {
          p.hp = Math.min(p.maxHp, p.hp + 24 * worldTrees.length * gdt);
        }
        let haste = globalHaste * ((p.hasteTimer || 0) > 0 ? 2.0 : 1.0);
        if ((p.hasteTimer || 0) > 0) p.hasteTimer = Math.max(0, p.hasteTimer - gdt);
        if (moonflowers.length > 0 && moonflowers.some((mf) => Math.abs(mf.row - p.row) <= 1 && Math.abs(mf.col - p.col) <= 1)) {
          haste *= 1.35;
          p.shadowBoosted = true;
        } else {
          p.shadowBoosted = false;
        }
        p.update(gdt * haste);
        if (p.dead) {
          const tile = this.getTile(p.row, p.col);
          if (tile.plant === p) tile.plant = null;
          if (tile.armor === p) tile.armor = null;
          if (tile.carrier === p) tile.carrier = null;
          if (tile.grafts) tile.grafts = tile.grafts.filter((gp) => gp !== p);
          this.repackTileGrafts(p.row, p.col);
          this.plants.splice(i, 1);
        }
      }

      // 戴夫自动钉耙陷阱触发判定！
      for (const rk of (this.rakes || [])) {
        if (rk.used) continue;
        for (const z of this.zombies) {
          if (z.dead || z.charred || z.dyingTimer > 0 || z.hypnotized || z.hasBalloon || z.digState === 'tunnel') continue;
          if (z.row === rk.row && Math.abs(z.x - rk.x) < 34) {
            rk.used = true;
            Audio.sfxRakeSnap();
            this.shake(0.2, 6);
            this.particles.spawnBurst(rk.x, rk.y, ['#dee2e6', '#ffd43b', '#8d5524'], 20, { speedMax: 220 });
            this.particles.spawnPopup(rk.x, rk.y - 44, '🔱 啪!! 钉耙绝杀!', '#ffe066', 1.35);
            if (z.isBoss || z.def.isVehicle) z.takeDamage(900, { bypassShield: true });
            else z.instantKill('squashed');
            if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(this, 'rake_trap');
            break;
          }
        }
      }

      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        if (!freezeSandboxZ) z.update(gdt);
        if (z.dead) this.zombies.splice(i, 1);
      }

      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.update(gdt);
        if (pr.dead) this.projectiles.splice(i, 1);
      }

      for (const m of this.lawnmowers) m.update(gdt);

      // 阳光更新（二次贝塞尔曲线吸光 + 植物落地轻弹 + 自然阳光微风飘移）
      for (let i = this.suns.length - 1; i >= 0; i--) {
        const s = this.suns[i];
        if (s.collecting) {
          const tx = 48;
          const ty = 44;
          if (s.collectDur) {
            s.collectT = Math.min(1, (s.collectT || 0) + dt / s.collectDur);
            // Smooth ease-in-out cubic
            const t = s.collectT < 0.5
              ? 4 * s.collectT * s.collectT * s.collectT
              : 1 - Math.pow(-2 * s.collectT + 2, 3) / 2;
            const omt = 1 - t;
            s.x = omt * omt * s.startX + 2 * omt * t * s.ctrlX + t * t * tx;
            s.y = omt * omt * s.startY + 2 * omt * t * s.ctrlY + t * t * ty;
          } else {
            s.x += (tx - s.x) * Math.min(1, dt * 11.5);
            s.y += (ty - s.y) * Math.min(1, dt * 11.5);
          }
          if (Math.random() < dt * 20) {
            this.particles.spawnBurst(s.x, s.y, ['#fff9db', '#ffe066'], 1, { speedMax: 35, gravity: 10, sizeMin: 2, sizeMax: 4, lifeMax: 0.28 });
          }
          if ((s.collectDur && s.collectT >= 1) || Math.hypot(s.x - tx, s.y - ty) < 18) {
            this.sun += s.amount;
            this.particles.spawnPopup(84, 62, `+${s.amount}`, '#ffe066', 0.8);
            this.suns.splice(i, 1);
            this.ui.updateHUD(true);
          }
          continue;
        }
        if (s.fromPlant && !s.landed) {
          s.vy += 480 * gdt;
          s.x += s.vx * gdt;
          s.y += s.vy * gdt;
          if (s.y >= s.targetY) {
            s.y = s.targetY;
            if (!s.bounced) {
              s.bounced = true;
              s.vy = -52;
              s.vx *= 0.35;
            } else {
              s.landed = true;
            }
          }
        } else if (!s.landed) {
          s.y += s.vy * gdt;
          if (s.baseX !== undefined && s.swayAmp) {
            s.x = s.baseX + Math.sin(this.time * s.swayFreq + s.phase) * s.swayAmp;
          }
          if (s.y >= s.targetY) { s.y = s.targetY; s.landed = true; }
        }
        if (s.autoSweepTimer !== undefined && !s.collecting) {
          s.autoSweepTimer -= dt;
          if (s.autoSweepTimer <= 0) {
            this.collectSun(s);
          }
        }
        if (this.autoCollectSun && s.landed) {
          this.collectSun(s);
        }
        s.life -= gdt;
        if (s.life <= 0) this.suns.splice(i, 1);
      }

      // 金币更新
      for (let i = this.coins.length - 1; i >= 0; i--) {
        const c = this.coins[i];
        if (c.collecting) {
          const tx = 960;
          const ty = 26;
          c.x += (tx - c.x) * Math.min(1, dt * 11);
          c.y += (ty - c.y) * Math.min(1, dt * 11);
          if (Math.hypot(c.x - tx, c.y - ty) < 22) {
            this.save.coins += c.value;
            this.coinsEarnedThisMatch += c.value;
            this.persistSave();
            this.coins.splice(i, 1);
            this.ui.updateHUD();
          }
          continue;
        }
        if (!c.landed) {
          c.vy += 520 * gdt;
          c.x += c.vx * gdt;
          c.y += c.vy * gdt;
          if (c.y >= c.targetY) { c.y = c.targetY; c.landed = true; }
        }
        if (this.autoCollectSun && c.landed) {
          c.collecting = true;
          Audio.sfxCoin(c.kind === 'diamond');
        }
        c.life -= gdt;
        if (c.life <= 0) this.coins.splice(i, 1);
      }

      // 能量豆掉落更新
      for (let i = this.pfDrops.length - 1; i >= 0; i--) {
        const d = this.pfDrops[i];
        if (d.collecting) {
          const tx = 720;
          const ty = 44;
          d.x += (tx - d.x) * Math.min(1, dt * 10);
          d.y += (ty - d.y) * Math.min(1, dt * 10);
          if (Math.hypot(d.x - tx, d.y - ty) < 22) {
            this.plantFood = Math.min(this.getMaxPlantFood(), this.plantFood + 1);
            this.pfDrops.splice(i, 1);
            this.ui.updateHUD();
          }
          continue;
        }
        d.life -= gdt;
        if (d.life <= 0) this.pfDrops.splice(i, 1);
      }

      this.updateDpsTelemetry();
      if (this.ui && this.ui.updateDpsPanel) this.ui.updateDpsPanel();
      if (this.mode === 'sandbox' && Math.floor(this.time * 4) !== Math.floor((this.time - dt) * 4)) {
        this.ui.updateProgress();
      }
      if (this.mode !== 'izombie' && !this.useConveyor) this.ui.updateCooldownUI();
    }

    render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.clearRect(0, 0, Config.CANVAS_W, Config.CANVAS_H);

      let sx = -this.cameraX;
      let sy = 0;
      if (this.shakeTimer > 0 && this.shakeAmp > 0) {
        // 平滑二次方衰减 + 低频柔和正弦阻尼震荡（彻底告别 60Hz 白噪声狂抖眼花！）
        const env = this.shakeMaxDuration > 0
          ? Math.pow(Math.max(0, this.shakeTimer / this.shakeMaxDuration), 2)
          : 0.5;
        const amp = this.shakeAmp * env;
        sx += Math.sin(this.time * 42) * amp;
        sy += Math.cos(this.time * 35) * amp * 0.65;
      }
      // 进关宽景虚拟运镜（pan: 0->1 平滑右扫聚焦街道尸群，回拉归位 1.0x，100% 零黑边零拉伸！）
      const pan = this.cameraPan || 0;
      if (pan > 0.001) {
        const panScale = 1 + pan * 0.085;
        ctx.translate(-pan * 108.8 + sx, -pan * 30.6 + sy);
        ctx.scale(panScale, panScale);
      } else {
        ctx.translate(sx, sy);
      }

      Renderer.drawEnvironment(
        ctx, this.scene, this.time,
        this.state === 'playing' ? this.hoverCell : null,
        this.selectedPlant, this.shovelActive, this
      );

      this.particles.drawCraters(ctx);

      for (const p of this.plants) {
        if (p.def.isCarrier || p.def.isPot) Renderer.drawPlant(ctx, p, this.time);
        if (p.def.isArmor) Renderer.drawPumpkinBack(ctx, p);
      }
      for (const rk of (this.rakes || [])) {
        if (!rk.used) Renderer.drawRake(ctx, rk, this.time);
      }

      const renderables = [];
      for (const gr of this.graves) {
        renderables.push({ y: gr.y - 4, draw: () => Renderer.drawTombstone(ctx, gr, this.time) });
      }
      for (const br of this.brains) {
        if (!br.eaten) renderables.push({ y: br.y, draw: () => Renderer.drawBrain(ctx, br, this.time) });
      }
      for (const m of this.lawnmowers) {
        if (!m.used) renderables.push({ y: m.y, draw: () => Renderer.drawLawnmower(ctx, m, this.time) });
      }
      const planterns = this.mode === 'vasebreaker'
        ? this.plants.filter((pl) => !pl.dead && pl.type === 'plantern')
        : null;
      const hoverVase = (this.mode === 'vasebreaker' && !this.selectedPlant && !this.shovelActive && !this.pfActive)
        ? this.findVaseAtPos(this.mouse.worldX, this.mouse.worldY, 0)
        : null;
      for (const v of this.vases) {
        const isHov = v === hoverVase;
        const isRev = !!(planterns && planterns.some((pl) => Math.abs(pl.row - v.row) <= 1 && Math.abs(pl.col - v.col) <= 1));
        renderables.push({ y: v.y + 1, draw: () => Renderer.drawVase(ctx, v, this.time, isHov, isRev) });
      }
      for (const p of this.plants) {
        if (!p.def.isCarrier && !p.def.isPot) {
          const yOff = p.type === 'spikeweed' ? -18 : p.def.isArmor ? 3.5 : 0;
          renderables.push({ y: p.y + yOff, draw: () => Renderer.drawPlant(ctx, p, this.time) });
        }
      }
      for (const z of this.zombies) {
        renderables.push({ y: z.y + 2, draw: () => Renderer.drawZombie(ctx, z, this.time) });
      }
      for (const bn of this.bowlingNuts) {
        renderables.push({ y: bn.y + 3, draw: () => Renderer.drawBowlingNut(ctx, bn) });
      }
      if (this.state === 'title' || this.state === 'pan_out' || this.state === 'chooser' || this.state === 'pan_in') {
        for (const pz of this.previewZombies) {
          renderables.push({ y: pz.y, draw: () => Renderer.drawZombie(ctx, pz, this.time) });
        }
      }

      renderables.sort((a, b) => a.y - b.y);
      for (const item of renderables) item.draw();

      if (this.zomboss && !this.zomboss.dead) {
        Renderer.drawZomboss(ctx, this.zomboss, this.time);
      }

      for (const pr of this.projectiles) Renderer.drawProjectile(ctx, pr, this.time);
      this.particles.drawEffects(ctx);
      if (this.scene.hasFog) Renderer.drawFogOverlay(ctx, this, this.time);
      this.particles.drawAmbient(ctx);
      window.PVZ.WorldArt.drawForegroundAtmosphere(ctx, this.scene, this.time);

      for (const c of this.coins) Renderer.drawCoin(ctx, c, this.time);
      for (const s of this.suns) Renderer.drawSun(ctx, s, this.time);
      for (const d of this.pfDrops) Renderer.drawPlantFoodDrop(ctx, d, this.time);
      if (this.flyingVaseCards) {
        for (const fc of this.flyingVaseCards) Renderer.drawFlyingVaseCard(ctx, fc);
      }
      if (this.mode === 'whack' && this.state === 'playing') {
        Renderer.drawWhackComboHUD(ctx, this, this.time);
      }

      if (this.state === 'playing') {
        if (this.aimingCob) {
          // 玉米加农炮红色战术瞄准准星！
          ctx.save();
          ctx.translate(this.mouse.worldX, this.mouse.worldY);
          const pulse = 1 + Math.sin(this.time * 10) * 0.08;
          ctx.scale(pulse, pulse);
          ctx.strokeStyle = '#ff3b30';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, 38, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 59, 48, 0.16)';
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-48, 0); ctx.lineTo(48, 0);
          ctx.moveTo(0, -48); ctx.lineTo(0, 48);
          ctx.stroke();
          ctx.restore();
        } else if (this.selectedPlant) {
          ctx.save();
          ctx.globalAlpha = 0.9;
          if (this.mode === 'izombie') {
            Renderer.drawZombiePortrait(ctx, this.selectedPlant, this.mouse.worldX, this.mouse.worldY, 0.85, this.time);
          } else if (this.mode === 'mystery') {
            ctx.font = '38px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('🎁', this.mouse.worldX, this.mouse.worldY + 12);
          } else if (this.selectedPlant === 'explodenut') {
            const wSp = window.PVZ.WorldArt && window.PVZ.WorldArt.getSprite('plant_wallnut');
            if (wSp) {
              Renderer.drawTintedSprite(ctx, wSp, 0, 0, wSp.naturalWidth || 256, wSp.naturalHeight || 256, this.mouse.worldX - 38, this.mouse.worldY - 38, 76, 76, '#ff3b30', 0.48);
            } else {
              Renderer.drawPlantPortrait(ctx, 'wallnut', this.mouse.worldX, this.mouse.worldY, 0.9, this.time);
            }
          } else {
            Renderer.drawPlantPortrait(ctx, this.selectedPlant, this.mouse.worldX, this.mouse.worldY, 0.9, this.time);
          }
          ctx.restore();
        } else if (this.shovelActive) {
          const hoverTile = this.hoverCell ? this.getTile(this.hoverCell.row, this.hoverCell.col) : null;
          const hasRemovable = !!(hoverTile && (hoverTile.plant || hoverTile.armor || hoverTile.carrier || (hoverTile.grafts && hoverTile.grafts.length > 0)));
          Renderer.drawShovelCursor(ctx, this.mouse.worldX, this.mouse.worldY, hasRemovable, this.time);
        } else if (this.pfActive) {
          Renderer.drawPlantFoodDrop(ctx, { x: this.mouse.worldX, y: this.mouse.worldY }, this.time);
        } else if (this.mode === 'whack') {
          // 移动端触屏仅在挥击瞬间于落点显示大木槌，彻底消除静止浮槌挡屏！
          if (this.lastPointerType !== 'touch' || this.malletSwingTimer > 0) {
            Renderer.drawMallet(ctx, this.mouse.worldX, this.mouse.worldY, this.malletSwingTimer, 0.22);
          }
        }
      }

      // 瞬爆/寒冰菇/毁灭菇全屏光效闪烁（原版 PvZ1 招牌视觉冲击）
      if (this.screenFlash && this.screenFlash.timer > 0) {
        const ratio = this.screenFlash.timer / Math.max(0.01, this.screenFlash.duration);
        ctx.save();
        ctx.globalAlpha = this.screenFlash.alpha * ratio * ratio;
        ctx.fillStyle = this.screenFlash.color;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.restore();
      }

      ctx.restore();
    }

    triggerScreenFlash(color = '#ffffff', alpha = 0.45, duration = 0.42) {
      this.screenFlash = { color, alpha, timer: duration, duration };
    }

    tryCollectAt(worldX, worldY, touchBonus = 0) {
      // 1. 能量豆（宽容半径 52px，触屏额外 +14px）
      for (const d of this.pfDrops) {
        if (!d.collecting && Math.hypot(worldX - d.x, worldY - d.y) < 52 + touchBonus) {
          d.collecting = true;
          Audio.sfxPlantFood();
          return true;
        }
      }
      // 2. 阳光（宽容半径 56px，触屏额外 +14px）
      for (const s of this.suns) {
        if (!s.collecting && Math.hypot(worldX - s.x, worldY - s.y) < 56 + touchBonus) {
          this.collectSun(s);
          return true;
        }
      }
      // 3. 金币与钻石（宽容半径 48px，触屏额外 +14px）
      for (const c of this.coins) {
        if (!c.collecting && Math.hypot(worldX - c.x, worldY - c.y) < 48 + touchBonus) {
          c.collecting = true;
          Audio.sfxCoin(c.kind === 'diamond');
          this.particles.spawnPopup(c.x, c.y - 16, `+${c.value}🪙`, '#ffe066', 0.85);
          return true;
        }
      }
      return false;
    }

    bindEvents() {
      const toCanvasPos = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * Config.CANVAS_W;
        const y = ((e.clientY - rect.top) / rect.height) * Config.CANVAS_H;
        return { x, y, worldX: x + this.cameraX, worldY: y };
      };

      // 移动端首次任意触摸立即解锁 WebAudio 音效上下文
      window.addEventListener('pointerdown', () => Audio.ensureContext(), { passive: true });

      const handlePointerMove = (e) => {
        const p = toCanvasPos(e);
        this.mouse.x = p.x;
        this.mouse.y = p.y;
        this.mouse.worldX = p.worldX;
        this.mouse.worldY = p.worldY;

        if (this.state !== 'playing') {
          this.hoverCell = null;
          return;
        }

        // 按住鼠标/手指滑过阳光/金币一键扫光！
        const touchBonus = e.pointerType === 'touch' ? 14 : 0;
        if (this.mouse.down && !this.selectedPlant && !this.shovelActive && !this.pfActive) {
          this.tryCollectAt(p.worldX, p.worldY, touchBonus);
        }

        const cell = this.worldToCell(p.worldX, p.worldY);
        if (cell) {
          const valid = this.selectedPlant ? this.canPlantAt(this.selectedPlant, cell.row, cell.col) : true;
          this.hoverCell = { row: cell.row, col: cell.col, valid };
        } else {
          this.hoverCell = null;
        }
      };

      // 监听 window pointermove 以支持从顶部卡槽直接单指拖拽植物到草坪实时预览！
      window.addEventListener('pointermove', (e) => {
        if (e.target === this.canvas || this.draggingFromCard || this.mouse.down) {
          handlePointerMove(e);
        }
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        Audio.ensureContext();
        this.mouse.down = true;
        if (e.button === 2) {
          this.cancelSelection();
          return;
        }
        if (this.state !== 'playing') return;
        const pos = toCanvasPos(e);
        this.mouse.x = pos.x;
        this.mouse.y = pos.y;
        this.mouse.worldX = pos.worldX;
        this.mouse.worldY = pos.worldY;
        this.lastPointerType = e.pointerType || 'mouse';
        const touchBonus = e.pointerType === 'touch' ? 16 : 0;
        const holdingAction = !!(this.aimingCob || this.pfActive || this.shovelActive || this.selectedPlant);
        // 锤僵尸模式空手点击优先判重锤（防止墓碑上的硬币吞掉锤击！），未命中僵尸再捡金币阳光
        if (!holdingAction && this.mode === 'whack') {
          if (this.tryWhackAt(pos.worldX, pos.worldY, e.pointerType === 'touch' ? 20 : 0)) return;
          this.tryCollectAt(pos.worldX, pos.worldY, touchBonus);
          return;
        }
        // 砸罐子模式空手点击先按罐子视觉中心精准命中（修复高罐顶缘点歪上一行）
        if (!holdingAction && this.mode === 'vasebreaker') {
          if (this.tryCollectAt(pos.worldX, pos.worldY, touchBonus)) return;
          const hitVase = this.findVaseAtPos(pos.worldX, pos.worldY, touchBonus);
          if (hitVase && this.trySmashVaseAt(hitVase.row, hitVase.col, hitVase)) return;
        }
        // 其余模式空手状态先捡阳光/金币/能量豆；持握植物/核弹准星/铲子/能量豆时绝不被银币阳光劫持救急操作！
        if (!holdingAction && this.tryCollectAt(pos.worldX, pos.worldY, touchBonus)) return;

        const cell = this.worldToCell(pos.worldX, pos.worldY);
        const row = cell ? cell.row : -1;
        const col = cell ? cell.col : -1;

        // 玉米加农炮定点发射模式
        if (this.aimingCob) {
          if (row >= 0 && row < this.scene.rows && col >= 0 && col < this.scene.cols && !this.aimingCob.dead && this.aimingCob.cobReady) {
            this.launchCobMissile(this.aimingCob, pos.worldX, row);
            this.aimingCob = null;
            this.ui.updateHUD();
          } else {
            this.aimingCob = null;
            this.ui.updateHUD();
          }
          return;
        }

        if (this.pfActive) {
          this.tryUsePlantFoodAt(row, col);
        } else if (this.shovelActive) {
          this.tryShovelAt(row, col);
        } else if (this.selectedPlant) {
          this.tryPlantAt(row, col);
        } else if (this.mode === 'whack') {
          this.tryWhackAt(pos.worldX, pos.worldY);
        } else if (row >= 0 && row < this.scene.rows && col >= 0 && col < this.scene.cols) {
          // 砸罐子模式：空手点击陶罐瞬间砸碎！
          if (this.mode === 'vasebreaker' && this.trySmashVaseAt(row, col)) return;
          // 空手点击已就绪的玉米加农炮 / 毁灭加农炮 / 究极冰核炮 / 究极太阳神核炮 -> 进入核弹准星瞄准！
          const clickedPlant = this.getTile(row, col).plant;
          if (clickedPlant && (clickedPlant.type === 'cobcannon' || clickedPlant.type === 'doomcannon' || clickedPlant.type === 'ultimate_winter_cob' || clickedPlant.type === 'solar_cannon') && clickedPlant.cobReady) {
            this.aimingCob = clickedPlant;
            this.ui.updateHUD();
          }
        }
      });

      const handlePointerUp = (e) => {
        this.mouse.down = false;
        // 支持从卡槽鼠标/单指拖拽至草坪松手即种植！
        if (this.state === 'playing' && this.draggingFromCard && this.selectedPlant) {
          this.draggingFromCard = false;
          const pos = toCanvasPos(e);
          const cell = this.worldToCell(pos.worldX, pos.worldY);
          if (cell) this.tryPlantAt(cell.row, cell.col);
        }
      };
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', () => {
        this.mouse.down = false;
        this.draggingFromCard = false;
      });
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      window.addEventListener('beforeunload', () => this.persistSave(true));

      window.addEventListener('keydown', (e) => {
        // 搜索框聚焦时不拦截键盘
        const tag = document.activeElement && document.activeElement.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;

        // 图鉴 / 配方表弹窗开启时，ESC 优先关闭弹窗而绝不解冻后台战斗！
        const alm = document.getElementById('almanac-modal');
        const rec = document.getElementById('recipe-modal');
        if (alm && !alm.classList.contains('hidden')) {
          if (e.key === 'Escape') {
            alm.classList.add('hidden');
            this.ui.stopAlmanacLoop();
          }
          return;
        }
        if (rec && !rec.classList.contains('hidden')) {
          if (e.key === 'Escape') {
            rec.classList.add('hidden');
            if (this.ui.fromBattleRecipe && this.state === 'paused') {
              this.state = 'playing';
              this.ui.fromBattleRecipe = false;
            }
          }
          return;
        }

        if (this.state !== 'playing' && this.state !== 'paused') return;
        if (e.key === ' ' || e.code === 'Space') {
          e.preventDefault();
          this.ui.togglePause();
        } else if (e.key === 'Escape') {
          if (this.selectedPlant || this.shovelActive || this.pfActive || this.aimingCob) this.cancelSelection();
          else this.ui.togglePause();
        } else if ((e.key >= '1' && e.key <= '9') || e.key === '0') {
          if (this.state !== 'playing') return;
          const idx = e.key === '0' ? 9 : parseInt(e.key, 10) - 1;
          if (this.useConveyor) {
            if (this.conveyorCards[idx]) this.ui.selectConveyorCard(this.conveyorCards[idx]);
          } else if (this.deck[idx]) {
            this.ui.selectDeckCard(this.deck[idx]);
          }
        } else if ((e.key === 's' || e.key === 'S') && this.state === 'playing') {
          this.ui.toggleShovel();
        } else if ((e.key === 'f' || e.key === 'F') && this.state === 'playing') {
          this.ui.togglePlantFood();
        } else if ((e.key === 'q' || e.key === 'Q') && this.state === 'playing') {
          this.ui.el['speed-btn'].click();
        } else if ((e.key === 'a' || e.key === 'A') && this.state === 'playing') {
          this.ui.el['auto-sun-btn'].click();
        }
      });
    }

    cancelSelection() {
      this.selectedPlant = null;
      this.aimingCob = null;
      this.selectedConveyorUid = null;
      this.shovelActive = false;
      this.pfActive = false;
      this.draggingFromCard = false;
      this.ui.updateHUD();
    }
  }

  window.PVZ.GameEngine = GameEngine;
})();
