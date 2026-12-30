window.PVZ = window.PVZ || {};

(function () {
  // 高清手绘原画地图与透明精灵图集管理器
  const WorldArt = {
    maps: {},
    sprites: {},
    critters: [],
    version: 'v33'
  };

  WorldArt.preloadAssets = function () {
    const mapFiles = {
      day: 'assets/map_day.jpg',
      night: 'assets/map_night.jpg',
      pool: 'assets/map_pool.jpg',
      roof: 'assets/map_roof.jpg',
      fog: 'assets/map_fog.jpg'
    };
    Object.entries(mapFiles).forEach(([key, src]) => {
      const img = new Image();
      img.src = `${src}?${this.version}`;
      this.maps[key] = img;
    });

    // 预加载全部 152 株植物与全部 40 种僵尸大师级高清透明手绘精灵图（0 404！）
    const plantIds = window.PVZ.Config.PLANT_ORDER || [];
    const zombieIds = Object.keys(window.PVZ.Config.ZOMBIES || {});
    plantIds.forEach((id) => this.loadSprite(`plant_${id}`, `assets/sprites/plant_${id}.png`));
    zombieIds.forEach((id) => {
      this.loadSprite(`zombie_${id}`, `assets/sprites/zombie_${id}.png`);
    });
    ['prop_tombstone', 'prop_lawnmower', 'prop_poolcleaner', 'prop_vase_brown', 'prop_vase_green', 'boss_zomboss'].forEach((k) => {
      this.loadSprite(k, `assets/sprites/${k}.png`);
    });

    // 预加载 PopCap .reanim 风格 12 部件骨骼切分精灵
    ['head', 'jaw', 'torso', 'upper_arm', 'forearm', 'thigh', 'shin_foot', 'cone', 'bucket', 'flag', 'screendoor', 'newspaper'].forEach((part) => {
      this.loadSprite(`rig_${part}`, `assets/sprites/rig/${part}.png`);
    });
  };

  WorldArt.loadSprite = function (key, src) {
    const img = new Image();
    img._failed = false;
    img.onload = () => {
      if (this._notifyTimer) clearTimeout(this._notifyTimer);
      this._notifyTimer = setTimeout(() => {
        if (this.onSpritesReady) this.onSpritesReady();
      }, 100);
    };
    img.onerror = () => { img._failed = true; };
    img.src = `${src}?${this.version}`;
    this.sprites[key] = img;
  };

  WorldArt.getSprite = function (key) {
    const img = this.sprites[key];
    if (img && !img._failed && img.complete && img.naturalWidth > 0) return img;
    return null;
  };

  WorldArt.getMap = function (sceneId) {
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
