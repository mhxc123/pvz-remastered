window.PVZ = window.PVZ || {};

(function () {
  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.debris = [];
      this.beams = [];
      this.lightnings = [];
      this.vortexes = [];
      this.popups = [];
      this.craters = [];
      this.shockwaves = [];
      this.ambient = [];
    }

    clear() {
      this.particles = [];
      this.debris = [];
      this.beams = [];
      this.lightnings = [];
      this.vortexes = [];
      this.popups = [];
      this.craters = [];
      this.shockwaves = [];
    }

    initAmbient(scene) {
      this.ambient = [];
      const lite = !!(window.PVZ.Perf && window.PVZ.Perf.liteMode);
      const count = lite ? 10 : (scene.isNight ? 32 : 24);
      for (let i = 0; i < count; i++) {
        this.ambient.push({
          x: Math.random() * 1450,
          y: 100 + Math.random() * 590,
          vx: scene.isNight ? (Math.random() - 0.5) * 18 : 11 + Math.random() * 16,
          vy: scene.isNight ? (Math.random() - 0.5) * 14 : -4 + Math.random() * 10,
          size: scene.isNight ? 2 + Math.random() * 2.5 : 2 + Math.random() * 2.2,
          phase: Math.random() * Math.PI * 2,
          isFirefly: scene.isNight
        });
      }
    }

    spawnBurst(x, y, color, count = 12, opts = {}) {
      // 跨设备 60FPS 粒子硬上限保护：手机/轻量模式自动减半发射量并压低上限，绝不掉帧
      const lite = !!(window.PVZ.Perf && window.PVZ.Perf.liteMode);
      const maxP = lite ? 140 : 420;
      if (lite) count = Math.max(2, Math.ceil(count * 0.45));
      if (this.particles.length > maxP) {
        count = Math.min(count, lite ? 1 : 3);
        if (this.particles.length > maxP + 30) this.particles.splice(0, this.particles.length - maxP);
      }
      for (let i = 0; i < count; i++) {
        const angle = (opts.angleMin !== undefined)
          ? opts.angleMin + Math.random() * (opts.angleMax - opts.angleMin)
          : Math.random() * Math.PI * 2;
        const speed = (opts.speedMin || 40) + Math.random() * ((opts.speedMax || 180) - (opts.speedMin || 40));
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (opts.lift || 45),
          gravity: opts.gravity !== undefined ? opts.gravity : 340,
          size: (opts.sizeMin || 3) + Math.random() * ((opts.sizeMax || 7) - (opts.sizeMin || 3)),
          color: Array.isArray(color) ? color[i % color.length] : color,
          life: (opts.lifeMin || 0.32) + Math.random() * ((opts.lifeMax || 0.72) - (opts.lifeMin || 0.32)),
          maxLife: opts.lifeMax || 0.72,
          shape: opts.shape || 'circle',
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10
        });
      }
    }

    // 弹跳翻转的物理部件（掉落的僵尸头、断臂、路障帽、铁桶、头盔、铁门）
    spawnDebris(x, y, groundY, kind) {
      const maxD = (window.PVZ.Perf && window.PVZ.Perf.liteMode) ? 18 : 48;
      if (this.debris.length > maxD) this.debris.shift();
      this.debris.push({
        x,
        y,
        groundY,
        vx: 45 + Math.random() * 75,
        vy: -175 - Math.random() * 70,
        rot: 0,
        vrot: (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 6),
        kind,
        bounces: 0,
        life: 1.85,
        maxLife: 1.85
      });
    }

    spawnBeam(x1, y1, x2, y2, color = '#74c0fc') {
      const maxB = (window.PVZ.Perf && window.PVZ.Perf.liteMode) ? 14 : 36;
      if (this.beams.length >= maxB) this.beams.shift();
      this.beams.push({ x1, y1, x2, y2, color, life: 0.38, maxLife: 0.38 });
    }

    // 锯齿链式闪电（含主电弧锯齿节点 + 分叉子电弧）
    spawnLightning(x1, y1, x2, y2, color = '#38bdf8', branches = 2) {
      const segs = 6;
      const pts = [{ x: x1, y: y1 }];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.max(20, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const jitter = Math.min(34, Math.max(12, len * 0.14));
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const off = (Math.random() - 0.5) * 2 * jitter;
        pts.push({ x: x1 + dx * t + nx * off, y: y1 + dy * t + ny * off });
      }
      pts.push({ x: x2, y: y2 });

      const subBranches = [];
      for (let b = 0; b < branches; b++) {
        const origin = pts[1 + Math.floor(Math.random() * (pts.length - 2))];
        const ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.4;
        const blen = 22 + Math.random() * 38;
        const midX = origin.x + Math.cos(ang) * blen * 0.5 + (Math.random() - 0.5) * 12;
        const midY = origin.y + Math.sin(ang) * blen * 0.5 + (Math.random() - 0.5) * 12;
        const endX = origin.x + Math.cos(ang) * blen;
        const endY = origin.y + Math.sin(ang) * blen;
        subBranches.push([origin, { x: midX, y: midY }, { x: endX, y: endY }]);
      }
      this.lightnings.push({ pts, subBranches, color, life: 0.24, maxLife: 0.24 });
    }

    // 黑洞引力吸积盘漩涡特效
    spawnVortex(x, y, radius = 210, duration = 0.95) {
      this.vortexes.push({ x, y, radius, life: duration, maxLife: duration, rot: Math.random() * 6.28 });
    }

    // 轻量暴击/伤害数字跳字（抛物散开防叠黑坨 + 弹性缩放）
    spawnDamageNum(x, y, dmg, color = '#ffe066') {
      if (this.popups.length > 42) return;
      const val = Math.round(dmg);
      if (val < 18) return;
      const big = val >= 300;
      const side = Math.random() > 0.5 ? 1 : -1;
      this.popups.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y + (Math.random() - 0.5) * 14,
        vx: side * (36 + Math.random() * 46),
        vy: big ? -135 : -105,
        gravity: 270,
        isDmg: true,
        text: big ? `💥${val}` : `-${val}`,
        color: big ? '#ff9e7d' : color,
        scale: big ? 1.02 : 0.72,
        life: 0.64,
        maxLife: 0.64
      });
    }

    // 高能星芒火花爆发（Additive 叠加提亮打击感！）
    spawnHitSparks(x, y, color = '#ffe066', count = 6) {
      this.particles.push({
        x, y, vx: 0, vy: 0, gravity: 0, size: 12, color: '#ffffff',
        life: 0.14, maxLife: 0.14, shape: 'star', rot: Math.random() * 1.5, vrot: 4, additive: true
      });
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 110 + Math.random() * 180;
        this.particles.push({
          x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          gravity: 160, size: 4 + Math.random() * 4, color,
          life: 0.22 + Math.random() * 0.14, maxLife: 0.36,
          shape: 'spark', rot: ang, vrot: 0, additive: true
        });
      }
    }

    spawnMuzzleFlash(x, y, color = '#d8ff85') {
      this.particles.push({
        x, y, vx: 22, vy: 0, gravity: 0, size: 13, color,
        life: 0.12, maxLife: 0.12, shape: 'star', rot: 0, vrot: 5, additive: true
      });
    }

    spawnRing(x, y, maxRadius, color = '#ff922b', lineWidth = 8) {
      this.shockwaves.push({
        x, y, radius: 10, maxRadius, color, lineWidth, life: 0.45, maxLife: 0.45
      });
    }

    spawnPopup(x, y, text, color = '#ffe066', scale = 1.0) {
      this.popups.push({
        x, y, vy: -54, text, color, scale, life: 1.1, maxLife: 1.1
      });
    }

    spawnCrater(x, y, radius = 36) {
      this.craters.push({ x, y, radius, life: 8.5, maxLife: 8.5 });
    }

    spawnFireLane(rowY, xStart, xEnd) {
      for (let x = xStart; x < xEnd; x += 24) {
        this.spawnBurst(x, rowY, ['#fff3bf', '#ff922b', '#ff4d2e', '#ffd43b'], 5, {
          speedMin: 30, speedMax: 165, lift: 135, gravity: 110, sizeMin: 6, sizeMax: 16, lifeMin: 0.35, lifeMax: 0.8
        });
      }
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
      }

      for (let i = this.debris.length - 1; i >= 0; i--) {
        const d = this.debris[i];
        d.life -= dt;
        if (d.life <= 0) {
          this.debris.splice(i, 1);
          continue;
        }
        d.vy += 640 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.rot += d.vrot * dt;
        if (d.y >= d.groundY) {
          d.y = d.groundY;
          if (d.bounces < 2) {
            if (d.bounces === 0) {
              this.spawnBurst(d.x, d.groundY + 2, ['#c9b99b', '#868e96'], 4, { speedMax: 55, lift: 25, sizeMin: 2, sizeMax: 4, lifeMax: 0.3 });
            }
            d.vy = -Math.abs(d.vy) * 0.42;
            d.vx *= 0.65;
            d.vrot *= 0.55;
            d.bounces++;
          } else {
            d.vy = 0;
            d.vx *= 0.85;
            d.vrot *= 0.82;
          }
        }
      }

      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) this.beams.splice(i, 1);
      }

      for (let i = this.lightnings.length - 1; i >= 0; i--) {
        this.lightnings[i].life -= dt;
        if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
      }

      for (let i = this.vortexes.length - 1; i >= 0; i--) {
        const v = this.vortexes[i];
        v.life -= dt;
        v.rot += dt * 7.5;
        if (v.life <= 0) this.vortexes.splice(i, 1);
      }

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const s = this.shockwaves[i];
        s.life -= dt;
        if (s.life <= 0) {
          this.shockwaves.splice(i, 1);
          continue;
        }
        const t = 1 - s.life / s.maxLife;
        s.radius = s.maxRadius * (1 - Math.pow(1 - t, 3));
      }

      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.life -= dt;
        if (pop.life <= 0) {
          this.popups.splice(i, 1);
          continue;
        }
        if (pop.vx) pop.x += pop.vx * dt;
        if (pop.gravity) pop.vy += pop.gravity * dt;
        pop.y += pop.vy * dt;
        if (!pop.gravity) pop.vy *= 0.94;
      }

      for (let i = this.craters.length - 1; i >= 0; i--) {
        this.craters[i].life -= dt;
        if (this.craters[i].life <= 0) this.craters.splice(i, 1);
      }

      for (const a of this.ambient) {
        a.phase += dt * (a.isFirefly ? 2.6 : 1.5);
        a.x += (a.vx + Math.sin(a.phase) * 8) * dt;
        a.y += (a.vy + Math.cos(a.phase * 0.8) * 6) * dt;
        if (a.x > 1500) a.x = -20;
        if (a.x < -30) a.x = 1480;
        if (a.y > 700) a.y = 95;
        if (a.y < 85) a.y = 690;
      }
    }

    drawCraters(ctx) {
      for (const c of this.craters) {
        const alpha = Math.min(1, c.life / 1.5) * 0.72;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#2b1b0e';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.radius, c.radius * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#5c3c22';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
    }

    drawDebris(ctx) {
      const wa = window.PVZ.WorldArt;
      const spriteMap = {
        head: { key: 'rig_head', w: 42, h: 44 },
        arm: { key: 'rig_forearm', w: 32, h: 32 },
        cone: { key: 'rig_cone', w: 36, h: 40 },
        bucket: { key: 'rig_bucket', w: 38, h: 42 },
        door: { key: 'rig_screendoor', w: 38, h: 62 },
        paper: { key: 'rig_newspaper', w: 36, h: 34 }
      };
      for (const d of this.debris) {
        const alpha = Math.min(1, d.life / 0.48);
        // 落地投影阴影（随高度缩放）
        const hAbove = Math.max(0, d.groundY - d.y);
        ctx.save();
        ctx.globalAlpha = alpha * Math.max(0.12, 0.34 - hAbove * 0.002);
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(d.x, d.groundY + 6, Math.max(8, 18 - hAbove * 0.06), 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        const cfg = spriteMap[d.kind];
        const sp = cfg && wa && wa.getSprite ? wa.getSprite(cfg.key) : null;
        if (sp) {
          ctx.drawImage(sp, -cfg.w * 0.5, -cfg.h * 0.5, cfg.w, cfg.h);
        } else if (d.kind === 'helmet') {
          ctx.fillStyle = '#c92a2a';
          ctx.strokeStyle = '#3b0808';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 2, 16, Math.PI * 0.9, Math.PI * 2.1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8f9fa';
          ctx.fillRect(-14, -2, 28, 4);
          ctx.strokeStyle = '#adb5bd';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-14, 2); ctx.lineTo(-18, 10); ctx.lineTo(-8, 12);
          ctx.stroke();
        } else if (d.kind === 'head') {
          ctx.fillStyle = '#97b07e';
          ctx.strokeStyle = '#293321';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, 13, 14, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (d.kind === 'arm') {
          ctx.fillStyle = '#5e4c3e';
          ctx.strokeStyle = '#221a14';
          ctx.lineWidth = 2;
          ctx.fillRect(-10, -4, 16, 8);
          ctx.strokeRect(-10, -4, 16, 8);
        } else if (d.kind === 'cone') {
          ctx.fillStyle = '#fd7e14';
          ctx.strokeStyle = '#7a3303';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-12, 10);
          ctx.lineTo(0, -14);
          ctx.lineTo(12, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (d.kind === 'bucket') {
          ctx.fillStyle = '#adb5bd';
          ctx.strokeStyle = '#212529';
          ctx.lineWidth = 2;
          ctx.fillRect(-11, -11, 22, 20);
          ctx.strokeRect(-11, -11, 22, 20);
        } else if (d.kind === 'door') {
          ctx.fillStyle = 'rgba(173, 181, 189, 0.9)';
          ctx.strokeStyle = '#343a40';
          ctx.lineWidth = 2.5;
          ctx.fillRect(-8, -22, 16, 44);
          ctx.strokeRect(-8, -22, 16, 44);
        } else if (d.kind === 'ladder') {
          ctx.strokeStyle = '#ced4da';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-8, -22); ctx.lineTo(-8, 22);
          ctx.moveTo(8, -22); ctx.lineTo(8, 22);
          for (let ry = -16; ry <= 16; ry += 8) {
            ctx.moveTo(-8, ry); ctx.lineTo(8, ry);
          }
          ctx.stroke();
        } else if (d.kind === 'vase_brown' || d.kind === 'vase_green') {
          const isG = d.kind === 'vase_green';
          ctx.fillStyle = isG ? '#40c057' : '#d27342';
          ctx.strokeStyle = isG ? '#1b5e20' : '#5e2c11';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-10, -6);
          ctx.lineTo(7, -9);
          ctx.lineTo(11, 5);
          ctx.lineTo(-4, 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isG ? 'rgba(211, 249, 216, 0.55)' : 'rgba(255, 228, 196, 0.45)';
          ctx.beginPath();
          ctx.moveTo(-6, -4); ctx.lineTo(4, -6); ctx.lineTo(1, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawEffects(ctx) {
      this.drawDebris(ctx);

      // 磁力菇与穿透激光光束
      for (const b of this.beams) {
        const alpha = b.life / b.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        const mx = (b.x1 + b.x2) * 0.5 + (Math.random() - 0.5) * 18;
        const my = (b.y1 + b.y2) * 0.5 - 16 + (Math.random() - 0.5) * 18;
        ctx.quadraticCurveTo(mx, my, b.x2, b.y2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      // 锯齿链式闪电（高能白芯 + 青蓝外发光 + 分叉电弧）
      for (const lt of this.lightnings) {
        const alpha = Math.max(0, lt.life / lt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = lt.color;
        ctx.shadowBlur = 14;
        ctx.strokeStyle = lt.color;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        lt.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.0;
        ctx.stroke();
        for (const br of lt.subBranches) {
          ctx.strokeStyle = lt.color;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          br.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.0;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 黑洞引力吸积盘漩涡
      for (const v of this.vortexes) {
        const t = 1 - v.life / v.maxLife;
        const alpha = t < 0.7 ? 0.92 : Math.max(0, (1 - t) / 0.3);
        const rad = v.radius * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5));
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.globalAlpha = alpha;
        // 暗紫引力光晕
        const g = ctx.createRadialGradient(0, 0, rad * 0.12, 0, 0, rad);
        g.addColorStop(0, 'rgba(8, 2, 18, 0.96)');
        g.addColorStop(0.28, 'rgba(76, 29, 149, 0.85)');
        g.addColorStop(0.62, 'rgba(174, 62, 201, 0.38)');
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        // 旋转吸积盘螺旋臂
        ctx.rotate(v.rot);
        for (let arm = 0; arm < 4; arm++) {
          ctx.save();
          ctx.rotate((arm * Math.PI) / 2);
          ctx.strokeStyle = arm % 2 === 0 ? 'rgba(229, 153, 247, 0.85)' : 'rgba(116, 192, 252, 0.85)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          for (let k = 0; k <= 14; k++) {
            const p = k / 14;
            const ang = p * 2.4;
            const rr = rad * (0.14 + p * 0.78);
            const px = Math.cos(ang) * rr;
            const py = Math.sin(ang) * rr * 0.68;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.restore();
        }
        // 漆黑事件视界内核 + 亮白边缘环
        ctx.fillStyle = '#07020f';
        ctx.strokeStyle = '#e599f7';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 贴地透视双环冲击波（外彩光 + 内亮白细环）
      for (const s of this.shockwaves) {
        const alpha = s.life / s.maxLife;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = Math.max(2, s.lineWidth * alpha);
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 8, s.radius, s.radius * 0.44, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, s.lineWidth * alpha * 0.35);
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 8, s.radius * 0.94, s.radius * 0.41, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        if (p.additive) ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        if (p.shape === 'spark') {
          const ang = Math.atan2(p.vy, p.vx);
          ctx.rotate(ang);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.5, p.size * 0.38);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-p.size * 1.8, 0);
          ctx.lineTo(p.size * 1.4, 0);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (p.shape === 'star') {
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const rad = k % 2 === 0 ? p.size * 1.45 : p.size * 0.35;
            const a = (k * Math.PI) / 4;
            if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          if (p.shape === 'rect') {
            ctx.fillRect(-p.size * 0.6, -p.size * 0.4, p.size * 1.2, p.size * 0.8);
          } else if (p.shape === 'leaf') {
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * 1.25, p.size * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      for (const pop of this.popups) {
        const t = 1 - pop.life / pop.maxLife;
        const alpha = Math.min(1, pop.life / 0.28);
        const popElastic = pop.isDmg && t < 0.18 ? (0.55 + (t / 0.18) * 0.65) : 1.0;
        const fs = Math.round(23 * pop.scale * popElastic);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `900 ${fs}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2.2, Math.round(3.6 * pop.scale));
        ctx.strokeStyle = 'rgba(28, 12, 4, 0.92)';
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }
    }

    drawAmbient(ctx) {
      for (const a of this.ambient) {
        const glow = 0.45 + 0.55 * Math.sin(a.phase * 1.6);
        ctx.save();
        if (a.isFirefly) {
          ctx.globalAlpha = glow * 0.88;
          const grad = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, a.size * 4.5);
          grad.addColorStop(0, '#e8ff85');
          grad.addColorStop(0.4, 'rgba(173, 255, 71, 0.45)');
          grad.addColorStop(1, 'rgba(173, 255, 71, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.size * 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = glow * 0.42;
          ctx.fillStyle = '#fff9d6';
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  window.PVZ.Particles = ParticleSystem;
})();
