window.PVZ = window.PVZ || {};

(function () {
  // 高清手绘原画地图与透明精灵图集管理器
  const WorldArt = {
    maps: {},
    sprites: {},
    critters: [],
    version: 'v63',
    _queue: [],
    _activeLoads: 0,
    _maxConcurrent: 12
  };

  const MAP_FILES = {
    day: 'assets/map_day.webp',
    night: 'assets/map_night.webp',
    pool: 'assets/map_pool.webp',
    roof: 'assets/map_roof.webp',
    fog: 'assets/map_fog.webp'
  };

  WorldArt.loadMap = function (key) {
    if (this.maps[key] || !MAP_FILES[key]) return;
    const img = new Image();
    img.src = `${MAP_FILES[key]}?v=${this.version}`;
    this.maps[key] = img;
  };

  WorldArt._pumpQueue = function () {
    while (this._activeLoads < this._maxConcurrent && this._queue.length > 0) {
      const item = this._queue.shift();
      if (this.sprites[item.key]) continue;
      this._activeLoads++;
      this._startLoadSprite(item.key, item.src, () => {
        this._activeLoads = Math.max(0, this._activeLoads - 1);
        this._pumpQueue();
      });
    }
  };

  WorldArt._startLoadSprite = function (key, src, onDone, highPriority = false) {
    const existing = this.sprites[key];
    if (existing && !existing._failed) {
      if (onDone) onDone();
      return;
    }
    const img = new Image();
    img._failed = false;
    img._retried = false;
    if (highPriority) {
      try { img.fetchPriority = 'high'; } catch (_) { /* ignore */ }
    }
    const finish = () => {
      if (onDone) { const fn = onDone; onDone = null; fn(); }
    };
    img.onload = () => {
      img._failed = false;
      finish();
    };
    img.onerror = () => {
      if (!img._retried) {
        img._retried = true;
        setTimeout(() => {
          img.src = `${src}?v=${this.version}&r=1`;
        }, 1200);
        return;
      }
      img._failed = true;
      finish();
    };
    img.src = `${src}?v=${this.version}`;
    this.sprites[key] = img;
  };

  WorldArt.prioritizeSprites = function (keys) {
    if (!Array.isArray(keys)) return;
    for (const key of keys) {
      if (this.sprites[key] && !this.sprites[key]._failed) continue;
      if (key.startsWith('plant_') || key.startsWith('zombie_') || key.startsWith('prop_') || key === 'boss_zomboss') {
        this._startLoadSprite(key, `assets/sprites/${key}.webp`, null, true);
      } else if (key.startsWith('rig_')) {
        this._startLoadSprite(key, `assets/sprites/rig/${key.slice(4)}.webp`, null, true);
      }
    }
  };

  WorldArt.preloadAssets = function () {
    // 1) 高优先级立即加载：白天地图 + 核心场地道具 + 昼/夜/泳池/浓雾/屋顶全部 22 种核心经典僵尸（仅 ~280KB，切换任意底图僵尸全高清！）
    this.loadMap('day');
    ['prop_tombstone', 'prop_lawnmower', 'prop_poolcleaner', 'prop_vase_brown', 'prop_vase_green', 'boss_zomboss'].forEach((k) => {
      this._startLoadSprite(k, `assets/sprites/${k}.webp`, null, true);
    });
    [
      'basic', 'conehead', 'buckethead', 'flag', 'polevaulter', 'newspaper', 'screendoor', 'football',
      'zomboni', 'gargantuar', 'dancing', 'backup', 'ducky', 'balloon', 'digger', 'jackbox',
      'ladder', 'bungee', 'catapult', 'imp', 'blindbox', 'peazombie'
    ].forEach((zid) => {
      this._startLoadSprite(`zombie_${zid}`, `assets/sprites/zombie_${zid}.webp`, null, true);
    });

    // 2) 后台高速队列（12 并发 HTTP/2）：剩余 18 种神改僵尸最优先 -> 其余 4 张底图 -> 磁力菇防具件 -> 植物精灵
    setTimeout(() => {
      const zombieIds = Object.keys(window.PVZ.Config.ZOMBIES || {});
      zombieIds.forEach((id) => {
        if (!this.sprites[`zombie_${id}`]) {
          this._queue.push({ key: `zombie_${id}`, src: `assets/sprites/zombie_${id}.webp` });
        }
      });
      ['night', 'pool', 'roof', 'fog'].forEach((k) => this.loadMap(k));
      ['cone', 'bucket', 'flag', 'screendoor', 'newspaper', 'head', 'forearm'].forEach((part) => {
        this._queue.push({ key: `rig_${part}`, src: `assets/sprites/rig/${part}.webp` });
      });
      const plantIds = window.PVZ.Config.PLANT_ORDER || [];
      plantIds.forEach((id) => this._queue.push({ key: `plant_${id}`, src: `assets/sprites/plant_${id}.webp` }));
      this._pumpQueue();
    }, 100);
  };

  WorldArt.loadSprite = function (key, src) {
    this._startLoadSprite(key, src);
  };

  WorldArt.getSprite = function (key) {
    let img = this.sprites[key];
    if (!img) {
      // 按需即时加载：场上或 UI 首次用到某精灵时直接插队优先加载！
      if (key.startsWith('plant_') || key.startsWith('zombie_') || key.startsWith('prop_') || key === 'boss_zomboss') {
        this._startLoadSprite(key, `assets/sprites/${key}.webp`);
      } else if (key.startsWith('rig_')) {
        this._startLoadSprite(key, `assets/sprites/rig/${key.slice(4)}.webp`);
      }
      return null;
    }
    if (!img._failed && img.complete && img.naturalWidth > 0) return img;
    return null;
  };

  WorldArt.getMap = function (sceneId) {
    if (!this.maps[sceneId]) this.loadMap(sceneId);
    const img = this.maps[sceneId];
    if (img && img.complete && img.naturalWidth > 0) return img;
    return null;
  };

  WorldArt.initCritters = function (scene) {
    this.critters = [];
    const count = scene.isNight ? 0 : scene.id === 'pool' ? 5 : 4;
    const colors = scene.id === 'pool'
      ? ['#74c0fc', '#63e6be', '#ffd43b']
      : ['#ffe066', '#ffa8a8', '#e599f7', '#ffffff'];
    for (let i = 0; i < count; i++) {
      this.critters.push({
        x: 260 + Math.random() * 820,
        y: 160 + Math.random() * 480,
        vx: (Math.random() > 0.5 ? 1 : -1) * (22 + Math.random() * 18),
        vy: (Math.random() - 0.5) * 16,
        phase: Math.random() * 6.28,
        color: colors[i % colors.length],
        isDragonfly: scene.id === 'pool' && i % 2 === 0
      });
    }
  };

  WorldArt.updateCritters = function (dt) {
    if (!dt) return;
    for (const cr of this.critters) {
      cr.phase += dt * 11;
      cr.x += cr.vx * dt;
      cr.y += (cr.vy + Math.sin(cr.phase * 0.25) * 18) * dt;
      if (cr.x < 220) cr.vx = Math.abs(cr.vx);
      if (cr.x > 1180) cr.vx = -Math.abs(cr.vx);
      if (cr.y < 140) cr.vy = Math.abs(cr.vy);
      if (cr.y > 660) cr.vy = -Math.abs(cr.vy);
    }
  };

  WorldArt.drawForegroundAtmosphere = function (ctx, scene, time) {
    const isNight = scene.isNight;
    const H = 720;

    // 飞舞的蝴蝶与泳池蜻蜓
    for (const cr of this.critters) {
      ctx.save();
      ctx.translate(cr.x, cr.y);
      const flap = Math.abs(Math.sin(cr.phase));
      ctx.fillStyle = cr.color;
      ctx.globalAlpha = 0.88;
      if (cr.isDragonfly) {
        ctx.fillStyle = '#38d9a9';
        ctx.fillRect(-7, -1, 14, 2.5);
        ctx.fillStyle = 'rgba(230, 250, 255, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, -4 * flap, 7, 2.2, 0.2, 0, Math.PI * 2);
        ctx.ellipse(0, 4 * flap, 7, 2.2, -0.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(-3, 0, 5.5, 4 * flap + 1.5, -0.3, 0, Math.PI * 2);
        ctx.ellipse(3, 0, 5.5, 4 * flap + 1.5, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 柔美动态阳光束（白天/泳池）或月夜低空飘雾
    if (!isNight) {
      ctx.save();
      for (let i = 0; i < 2; i++) {
        const bx = 220 + i * 380 + Math.sin(time * 0.4 + i) * 16;
        const ray = ctx.createLinearGradient(bx, 0, bx + 200, 500);
        ray.addColorStop(0, 'rgba(255, 252, 205, 0.1)');
        ray.addColorStop(0.55, 'rgba(255, 248, 185, 0.03)');
        ray.addColorStop(1, 'rgba(255, 248, 185, 0)');
        ctx.fillStyle = ray;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 120, 0);
        ctx.lineTo(bx + 320, H);
        ctx.lineTo(bx + 160, H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const mx = ((i * 520 + time * 14) % 1800) - 220;
        const my = 560 + i * 44;
        const fog = ctx.createRadialGradient(mx, my, 20, mx, my, 250);
        fog.addColorStop(0, 'rgba(150, 185, 235, 0.13)');
        fog.addColorStop(1, 'rgba(150, 185, 235, 0)');
        ctx.fillStyle = fog;
        ctx.beginPath();
        ctx.ellipse(mx, my, 250, 70, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  };

  window.PVZ.WorldArt = WorldArt;
})();
