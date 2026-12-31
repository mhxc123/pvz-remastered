window.PVZ = window.PVZ || {};

(function () {
  const MAX_POTS = 12;
  const COLS = 4;

  class ZenGardenController {
    constructor() {
      this.game = null;
      this.canvas = null;
      this.ctx = null;
      this.tool = 'water'; // water | fertilizer | music | sell
      this.animId = null;
      this.coins = [];
      this.fx = [];
      this.hoveredIdx = -1;
      this.snail = { x: 160, y: 374, dir: 1, turboTimer: 0 };
    }

    ensureSave(save) {
      if (!save.zenGarden) {
        save.zenGarden = {
          fertilizer: 5,
          plants: [
            this.createSeedling('sunflower'),
            this.createSeedling('peashooter'),
            this.createSeedling('cabbagepult')
          ]
        };
      }
      if (!Array.isArray(save.zenGarden.plants)) save.zenGarden.plants = [];
      if (typeof save.zenGarden.fertilizer !== 'number') save.zenGarden.fertilizer = 5;
    }

    createSeedling(plantId) {
      return {
        uid: `zg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        plantId,
        stage: 0, // 0 幼苗, 1 成长, 2 满级绽放
        need: 'water', // water | fertilizer | music | happy
        happyTimer: 0,
        coinTick: 2.5,
        phase: Math.random() * 6.28
      };
    }

    grantRandomDrop(game) {
      this.ensureSave(game.save);
      const zg = game.save.zenGarden;
      if (zg.plants.length >= MAX_POTS) return null;
      const order = window.PVZ.Config.PLANT_ORDER || ['sunflower'];
      const pid = order[Math.floor(Math.random() * order.length)];
      const seedling = this.createSeedling(pid);
      zg.plants.push(seedling);
      game.persistSave();
      if (window.PVZ.Achievements) window.PVZ.Achievements.checkMilestones(game);
      return window.PVZ.Config.PLANTS[pid] ? window.PVZ.Config.PLANTS[pid].name : pid;
    }

    attach(game) {
      this.game = game;
      this.ensureSave(game.save);
      this.canvas = document.getElementById('zen-canvas');
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext('2d');

      document.querySelectorAll('.zen-tool-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.tool = btn.getAttribute('data-tool');
          this.syncUI();
        });
      });

      const buyPotBtn = document.getElementById('zen-buy-seed-btn');
      if (buyPotBtn) {
        buyPotBtn.addEventListener('click', () => this.buyMysterySeed());
      }
      const buyFertBtn = document.getElementById('zen-buy-fert-btn');
      if (buyFertBtn) {
        buyFertBtn.addEventListener('click', () => this.buyFertilizer());
      }
      const harvestBtn = document.getElementById('zen-harvest-btn');
      if (harvestBtn) {
        harvestBtn.addEventListener('click', () => this.harvestAllCoins());
      }

      this.canvas.addEventListener('mousemove', (e) => {
        const pos = this.toCanvasPos(e);
        this.hoveredIdx = this.hitPot(pos.x, pos.y);
      });
      this.canvas.addEventListener('mouseleave', () => { this.hoveredIdx = -1; });
      this.canvas.addEventListener('mousedown', (e) => {
        window.PVZ.Audio.ensureContext();
        const pos = this.toCanvasPos(e);
        if (this.tryCollectCoin(pos.x, pos.y)) return;
        // 点击蜗牛史丁基：喂巧克力进入 3 倍涡轮加速！
        if ((this.game.save.upgrades.snail || 0) > 0 && Math.hypot(pos.x - this.snail.x, pos.y - (this.snail.y - 10)) < 36) {
          this.snail.turboTimer = 18;
          window.PVZ.Audio.sfxPlantFood();
          this.spawnFx(this.snail.x, this.snail.y - 34, '🍫 史丁基吃巧克力 3x 涡轮加速!!', '#ffe066');
          return;
        }
        const idx = this.hitPot(pos.x, pos.y);
        if (idx >= 0) this.interactPot(idx);
      });
    }

    toCanvasPos(e) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * this.canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * this.canvas.height
      };
    }

    potCenter(idx) {
      const r = Math.floor(idx / COLS);
      const c = idx % COLS;
      return {
        x: 118 + c * 195,
        y: 112 + r * 116
      };
    }

    hitPot(x, y) {
      const plants = this.game.save.zenGarden.plants;
      for (let i = 0; i < plants.length; i++) {
        const p = this.potCenter(i);
        if (Math.hypot(x - p.x, y - (p.y - 12)) < 54) return i;
      }
      return -1;
    }

    open() {
      this.ensureSave(this.game.save);
      document.getElementById('zen-modal').classList.remove('hidden');
      this.syncUI();
      this.startLoop();
    }

    close() {
      document.getElementById('zen-modal').classList.add('hidden');
      this.stopLoop();
      this.harvestAllCoins(true);
      this.game.ui.refreshTitleStats();
    }

    syncUI() {
      const s = this.game.save;
      this.ensureSave(s);
      const zg = s.zenGarden;
      const coinEl = document.getElementById('zen-coins');
      const fertEl = document.getElementById('zen-fert-count');
      const capEl = document.getElementById('zen-cap-count');
      if (coinEl) coinEl.textContent = s.infiniteCoins ? '∞' : s.coins;
      if (fertEl) fertEl.textContent = zg.fertilizer;
      if (capEl) capEl.textContent = `${zg.plants.length} / ${MAX_POTS}`;

      document.querySelectorAll('.zen-tool-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-tool') === this.tool);
      });
    }

    buyMysterySeed() {
      const s = this.game.save;
      const zg = s.zenGarden;
      const isInf = !!s.infiniteCoins;
      if ((!isInf && s.coins < 120) || zg.plants.length >= MAX_POTS) {
        window.PVZ.Audio.sfxError();
        return;
      }
      if (!isInf) s.coins -= 120;
      const order = window.PVZ.Config.PLANT_ORDER;
      const pid = order[Math.floor(Math.random() * order.length)];
      zg.plants.push(this.createSeedling(pid));
      this.game.persistSave();
      window.PVZ.Audio.sfxShopBuy();
      const idx = zg.plants.length - 1;
      const pos = this.potCenter(idx);
      const name = window.PVZ.Config.PLANTS[pid] ? window.PVZ.Config.PLANTS[pid].name : pid;
      this.spawnFx(pos.x, pos.y - 26, `🌱 获得【${name}】幼苗!`, '#a8ff47');
      if (window.PVZ.Achievements) window.PVZ.Achievements.checkMilestones(this.game);
      this.syncUI();
    }

    buyFertilizer() {
      const s = this.game.save;
      const isInf = !!s.infiniteCoins;
      if (!isInf && s.coins < 100) {
        window.PVZ.Audio.sfxError();
        return;
      }
      if (!isInf) s.coins -= 100;
      s.zenGarden.fertilizer += 3;
      this.game.persistSave();
      window.PVZ.Audio.sfxShopBuy();
      this.spawnFx(410, 48, '🧪 购入 +3 包魔法花肥!', '#ffe066');
      this.syncUI();
    }

    spawnCoin(x, y, kind = 'silver') {
      const val = kind === 'diamond' ? 150 : kind === 'gold' ? 50 : 15;
      this.coins.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y - 16,
        vy: -115 - Math.random() * 40,
        targetY: y + 18 + Math.random() * 10,
        kind,
        val,
        phase: Math.random() * 6
      });
    }

    spawnFx(x, y, text, color = '#ffe066') {
      this.fx.push({ x, y, text, color, life: 1.35, maxLife: 1.35 });
    }

    tryCollectCoin(x, y) {
      for (let i = this.coins.length - 1; i >= 0; i--) {
        const c = this.coins[i];
        if (Math.hypot(x - c.x, y - c.y) < 32) {
          this.game.save.coins += c.val;
          this.game.persistSave();
          window.PVZ.Audio.sfxCoin(c.kind === 'diamond');
          this.spawnFx(c.x, c.y - 12, `+${c.val}🪙`, c.kind === 'diamond' ? '#74c0fc' : '#ffe066');
          this.coins.splice(i, 1);
          this.syncUI();
          return true;
        }
      }
      return false;
    }

    harvestAllCoins(silent = false) {
      if (this.coins.length === 0) return;
      let total = 0;
      for (const c of this.coins) total += c.val;
      this.coins = [];
      this.game.save.coins += total;
      this.game.persistSave();
      if (!silent) {
        window.PVZ.Audio.sfxCoin(total >= 150);
        this.spawnFx(410, 62, `💰 收获 +${total} 金币!!`, '#ffe066');
        this.syncUI();
      }
    }

    interactPot(idx) {
      const zg = this.game.save.zenGarden;
      const p = zg.plants[idx];
      if (!p) return;
      const pos = this.potCenter(idx);
      const def = window.PVZ.Config.PLANTS[p.plantId] || { name: '植物', upgradeFrom: false };

      if (this.tool === 'sell') {
        const price = p.stage === 2 ? (def.upgradeFrom ? 420 : 260) : p.stage === 1 ? 110 : 50;
        zg.plants.splice(idx, 1);
        this.game.save.coins += price;
        this.game.persistSave();
        window.PVZ.Audio.sfxCoin(price >= 260);
        this.spawnFx(pos.x, pos.y - 24, `🏷️ 出售【${def.name}】 +${price}🪙`, '#ffe066');
        this.syncUI();
        return;
      }

      if (this.tool === 'water') {
        window.PVZ.Audio.sfxPlant(true);
        this.spawnCoin(pos.x, pos.y, p.stage >= 2 ? 'gold' : 'silver');
        if (p.need === 'water') {
          p.need = p.stage < 2 ? 'fertilizer' : 'music';
          this.spawnFx(pos.x, pos.y - 34, '💧 喝饱水啦!', '#74c0fc');
        } else {
          this.spawnFx(pos.x, pos.y - 34, '💧 清爽润叶', '#a5f3fc');
        }
        this.game.persistSave();
        this.syncUI();
        return;
      }

      if (this.tool === 'fertilizer') {
        if (zg.fertilizer <= 0) {
          window.PVZ.Audio.sfxError();
          this.spawnFx(pos.x, pos.y - 34, '花肥不足！点击上方购买', '#ff8787');
          return;
        }
        if (p.stage >= 2) {
          window.PVZ.Audio.sfxError();
          this.spawnFx(pos.x, pos.y - 34, '已经满级绽放啦！', '#ffe066');
          return;
        }
        zg.fertilizer--;
        p.stage = Math.min(2, p.stage + 1);
        p.need = p.stage === 2 ? 'music' : 'water';
        window.PVZ.Audio.sfxPlantFood();
        this.spawnCoin(pos.x, pos.y, 'gold');
        if (p.stage === 2) {
          this.spawnCoin(pos.x + 18, pos.y, 'diamond');
          this.spawnFx(pos.x, pos.y - 38, `✨ 【${def.name}】满级绽放!!`, '#ffe066');
          if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(this.game, 'zen_bloom');
        } else {
          this.spawnFx(pos.x, pos.y - 36, '🌱 茁壮成长!', '#8ce959');
        }
        this.game.persistSave();
        this.syncUI();
        return;
      }

      if (this.tool === 'music') {
        window.PVZ.Audio.sfxPlantFood();
        p.need = 'happy';
        p.happyTimer = 36;
        p.coinTick = 1.6;
        this.spawnCoin(pos.x, pos.y, p.stage >= 2 ? 'gold' : 'silver');
        this.spawnFx(pos.x, pos.y - 38, '🎵 金光快乐产币中!!', '#ffd43b');
        this.game.persistSave();
        this.syncUI();
      }
    }

    startLoop() {
      this.stopLoop();
      let last = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        this.update(dt, now * 0.001);
        this.render(now * 0.001);
        this.animId = requestAnimationFrame(tick);
      };
      this.animId = requestAnimationFrame(tick);
    }

    stopLoop() {
      if (this.animId) {
        cancelAnimationFrame(this.animId);
        this.animId = null;
      }
    }

    update(dt) {
      const zg = this.game.save.zenGarden;
      for (let i = 0; i < zg.plants.length; i++) {
        const p = zg.plants[i];
        if (p.happyTimer > 0) {
          p.happyTimer -= dt;
          p.coinTick -= dt;
          if (p.coinTick <= 0 && this.coins.length < 24) {
            p.coinTick = p.stage >= 2 ? 3.2 : 5.2;
            const pos = this.potCenter(i);
            const kind = p.stage >= 2 && Math.random() < 0.22 ? 'diamond' : p.stage >= 2 ? 'gold' : 'silver';
            this.spawnCoin(pos.x, pos.y, kind);
          }
          if (p.happyTimer <= 0) {
            p.need = 'water';
          }
        }
      }
      for (const c of this.coins) {
        if (c.y < c.targetY) {
          c.vy += 420 * dt;
          c.y = Math.min(c.targetY, c.y + c.vy * dt);
        }
      }
      // 蜗牛史丁基自动爬行拾取温室掉落金币！
      if ((this.game.save.upgrades.snail || 0) > 0) {
        if (this.snail.turboTimer > 0) this.snail.turboTimer = Math.max(0, this.snail.turboTimer - dt);
        const spd = this.snail.turboTimer > 0 ? 185 : 64;
        let targetCoin = null;
        let bestD = Infinity;
        for (const c of this.coins) {
          const d = Math.hypot(c.x - this.snail.x, c.y - this.snail.y);
          if (d < bestD) { bestD = d; targetCoin = c; }
        }
        if (targetCoin) {
          const dx = targetCoin.x - this.snail.x;
          const dy = targetCoin.y - this.snail.y;
          const dist = Math.hypot(dx, dy) || 1;
          this.snail.dir = dx >= 0 ? 1 : -1;
          this.snail.x += (dx / dist) * spd * dt;
          this.snail.y += (dy / dist) * spd * dt;
          if (dist < 24) {
            const idx = this.coins.indexOf(targetCoin);
            if (idx >= 0) {
              this.game.save.coins += targetCoin.val;
              this.game.persistSave();
              window.PVZ.Audio.sfxCoin(targetCoin.kind === 'diamond');
              this.spawnFx(targetCoin.x, targetCoin.y - 16, `🐌 +${targetCoin.val}🪙`, '#ffe066');
              this.coins.splice(idx, 1);
              this.syncUI();
            }
          }
        } else {
          this.snail.x += this.snail.dir * spd * 0.45 * dt;
          this.snail.y += (364 - this.snail.y) * Math.min(1, dt * 3);
          if (this.snail.x > 760) this.snail.dir = -1;
          if (this.snail.x < 60) this.snail.dir = 1;
        }
      }
      for (let i = this.fx.length - 1; i >= 0; i--) {
        const f = this.fx[i];
        f.life -= dt;
        f.y -= 34 * dt;
        if (f.life <= 0) this.fx.splice(i, 1);
      }
    }

    render(t) {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      ctx.clearRect(0, 0, W, H);

      // 1. 温室玻璃花房阳光背景
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#c8f2ff');
      sky.addColorStop(0.55, '#eefbe2');
      sky.addColorStop(1, '#c3e5a8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // 玻璃窗格反光条纹
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 4;
      for (let x = 90; x < W; x += 140) {
        ctx.beginPath();
        ctx.moveTo(x, 0); ctx.lineTo(x - 30, H);
        ctx.stroke();
      }

      // 3 层实木展示花架
      for (let r = 0; r < 3; r++) {
        const sy = 128 + r * 116;
        const wood = ctx.createLinearGradient(0, sy, 0, sy + 20);
        wood.addColorStop(0, '#c78c4e');
        wood.addColorStop(0.5, '#965d28');
        wood.addColorStop(1, '#633913');
        ctx.fillStyle = wood;
        ctx.fillRect(22, sy, W - 44, 18);
        ctx.strokeStyle = '#3d2007';
        ctx.lineWidth = 2;
        ctx.strokeRect(22, sy, W - 44, 18);
      }

      // 2. 绘制 12 个花盆位与动态盆栽
      const potSp = window.PVZ.WorldArt.getSprite('plant_flowerpot');
      const plants = this.game.save.zenGarden.plants;

      for (let i = 0; i < MAX_POTS; i++) {
        const pos = this.potCenter(i);
        const p = plants[i];
        if (!p) {
          // 空位虚线框提示
          ctx.save();
          ctx.strokeStyle = 'rgba(110, 74, 38, 0.32)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 5]);
          ctx.strokeRect(pos.x - 36, pos.y - 44, 72, 62);
          ctx.restore();
          continue;
        }

        const isHover = this.hoveredIdx === i;
        ctx.save();
        ctx.translate(pos.x, pos.y);

        // 金光快乐光环
        if (p.happyTimer > 0) {
          const g = ctx.createRadialGradient(0, -26, 6, 0, -26, 56);
          g.addColorStop(0, 'rgba(255, 240, 130, 0.72)');
          g.addColorStop(1, 'rgba(255, 210, 40, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, -26, 56, 0, Math.PI * 2);
          ctx.fill();
        }

        if (isHover) {
          ctx.fillStyle = 'rgba(255, 255, 200, 0.35)';
          ctx.beginPath();
          ctx.ellipse(0, -20, 46, 42, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // 花盆底座
        if (potSp) {
          ctx.drawImage(potSp, -30, -28, 60, 60);
        }

        // 植物本体（按成长阶段缩放：0.58 -> 0.82 -> 1.08）
        const stageScale = p.stage === 0 ? 0.56 : p.stage === 1 ? 0.82 : 1.06;
        const sway = Math.sin(t * (p.happyTimer > 0 ? 5.5 : 2.8) + p.phase) * 0.08;
        ctx.save();
        ctx.translate(0, -16);
        ctx.rotate(sway);
        window.PVZ.Renderer.drawPlantPortrait(ctx, p.plantId, 0, -18 * stageScale, stageScale, t + p.phase);
        ctx.restore();

        // 阶段星级与需求气泡
        const def = window.PVZ.Config.PLANTS[p.plantId] || { name: '植物' };
        ctx.fillStyle = 'rgba(38, 22, 10, 0.78)';
        ctx.beginPath();
        ctx.roundRect(-42, 20, 84, 17, 6);
        ctx.fill();
        ctx.fillStyle = p.stage >= 2 ? '#ffe066' : '#fff';
        ctx.font = '800 10.5px sans-serif';
        ctx.textAlign = 'center';
        const stars = p.stage === 0 ? '🌱' : p.stage === 1 ? '🌿' : '⭐';
        ctx.fillText(`${stars} ${def.name}`, 0, 32);

        if (p.happyTimer <= 0) {
          const icon = p.need === 'water' ? '💧' : p.need === 'fertilizer' ? '🧪' : '🎵';
          const bob = Math.sin(t * 5 + p.phase) * 3;
          ctx.fillStyle = '#fff';
          ctx.strokeStyle = '#5a3214';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(34, -56 + bob, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = '15px sans-serif';
          ctx.fillText(icon, 34, -51 + bob);
        }
        ctx.restore();
      }

      // 3. 掉落的银币 / 金币 / 钻石
      for (const c of this.coins) {
        window.PVZ.Renderer.drawCoin(ctx, { x: c.x, y: c.y, kind: c.kind, life: 10, phase: c.phase }, t);
      }

      // 3.5 蜗牛史丁基（从戴夫商店解锁后在温室巡逻捡钱！）
      if ((this.game.save.upgrades.snail || 0) > 0) {
        ctx.save();
        ctx.translate(this.snail.x, this.snail.y);
        if (this.snail.turboTimer > 0) {
          const glow = ctx.createRadialGradient(0, -10, 4, 0, -10, 34);
          glow.addColorStop(0, 'rgba(255, 224, 102, 0.72)');
          glow.addColorStop(1, 'rgba(255, 224, 102, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, -10, 34, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.scale(this.snail.dir, 1);
        const bob = Math.sin(t * (this.snail.turboTimer > 0 ? 18 : 6)) * 1.5;
        // 柔软身体
        ctx.fillStyle = '#c5e88b';
        ctx.strokeStyle = '#3b5714';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(4, 2, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 蜗牛眼柄
        ctx.beginPath();
        ctx.moveTo(16, -2); ctx.lineTo(22, -16 + bob);
        ctx.moveTo(20, -1); ctx.lineTo(27, -14 - bob);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(22, -17 + bob, 4, 0, Math.PI * 2);
        ctx.arc(27, -15 - bob, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(23, -17 + bob, 1.8, 0, Math.PI * 2);
        ctx.arc(28, -15 - bob, 1.8, 0, Math.PI * 2);
        ctx.fill();
        // 金棕螺旋蜗牛壳
        const sg = ctx.createRadialGradient(-8, -14, 3, -5, -10, 17);
        sg.addColorStop(0, '#ffe066');
        sg.addColorStop(0.55, '#d97706');
        sg.addColorStop(1, '#7a3504');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(-5, -10, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#5c2602';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-5, -10, 9, 0, Math.PI * 1.6);
        ctx.stroke();
        ctx.restore();
      }

      // 4. 漂浮提示文字
      for (const f of this.fx) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, f.life / 0.4);
        ctx.font = '900 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#241205';
        ctx.lineWidth = 4;
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }
    }
  }

  window.PVZ.ZenGarden = new ZenGardenController();
})();
