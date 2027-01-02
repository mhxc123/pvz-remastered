window.PVZ = window.PVZ || {};

(function () {
  const Renderer = {};

  // 跨端零 ctx.filter 离屏着色缓冲（桌面/Android/iOS Safari 100% 一致的受击闪白、冰冻蓝、魅惑紫、炭化焦黑与防具光泽）
  let _tintCanvas = null;
  let _tintCtx = null;

  function drawTintedSprite(ctx, img, sx, sy, sw, sh, dx, dy, dw, dh, tintColor, tintAlpha) {
    if (!img) return;
    if (!tintColor || !tintAlpha || tintAlpha <= 0) {
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
      return;
    }
    const cw = Math.max(16, Math.min(420, Math.ceil(Math.abs(dw))));
    const ch = Math.max(16, Math.min(420, Math.ceil(Math.abs(dh))));
    if (!_tintCanvas) {
      _tintCanvas = document.createElement('canvas');
      _tintCanvas.width = 256;
      _tintCanvas.height = 256;
      _tintCtx = _tintCanvas.getContext('2d');
    }
    if (cw > _tintCanvas.width || ch > _tintCanvas.height) {
      _tintCanvas.width = Math.max(_tintCanvas.width, cw);
      _tintCanvas.height = Math.max(_tintCanvas.height, ch);
    }
    const tc = _tintCtx;
    tc.clearRect(0, 0, cw, ch);
    tc.globalCompositeOperation = 'source-over';
    tc.globalAlpha = 1;
    tc.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
    tc.globalCompositeOperation = 'source-atop';
    tc.globalAlpha = Math.min(1, tintAlpha);
    tc.fillStyle = tintColor;
    tc.fillRect(0, 0, cw, ch);
    tc.globalCompositeOperation = 'source-over';
    tc.globalAlpha = 1;
    ctx.drawImage(_tintCanvas, 0, 0, cw, ch, dx, dy, dw, dh);
  }
  Renderer.drawTintedSprite = drawTintedSprite;

  // 原版 PvZ1 僵尸防具/护盾三阶段破损裂纹与半血断臂肩伤叠层（在精灵变换坐标系内绘制）
  function drawArmorDamageOverlay(ctx, zombie, sz, footPadComp) {
    if (!zombie || zombie.charred || zombie.dyingTimer > 0) return;
    const topY = -sz + footPadComp;

    // 1) 头戴护甲三阶段破损（路障 / 铁桶 / 橄榄球头盔）
    if (zombie.armorHp > 0 && zombie.maxArmorHp > 0) {
      const ratio = zombie.armorHp / zombie.maxArmorHp;
      if (ratio < 0.66) {
        const heavy = ratio < 0.33;
        const aType = zombie.def && zombie.def.armorType;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (aType === 'cone') {
          ctx.strokeStyle = heavy ? '#4a1b02' : '#7a3303';
          ctx.lineWidth = heavy ? 2.6 : 2.0;
          ctx.beginPath();
          ctx.moveTo(-sz * 0.08, topY + sz * 0.16);
          ctx.lineTo(sz * 0.02, topY + sz * 0.24);
          ctx.lineTo(-sz * 0.05, topY + sz * 0.30);
          ctx.stroke();
          if (heavy) {
            ctx.beginPath();
            ctx.moveTo(sz * 0.07, topY + sz * 0.19);
            ctx.lineTo(-sz * 0.02, topY + sz * 0.26);
            ctx.lineTo(sz * 0.09, topY + sz * 0.31);
            ctx.stroke();
            ctx.fillStyle = 'rgba(42, 16, 2, 0.72)';
            ctx.beginPath();
            ctx.moveTo(sz * 0.02, topY + sz * 0.12);
            ctx.lineTo(sz * 0.09, topY + sz * 0.18);
            ctx.lineTo(sz * 0.03, topY + sz * 0.21);
            ctx.closePath();
            ctx.fill();
          }
        } else if (aType === 'bucket') {
          ctx.strokeStyle = heavy ? '#212529' : '#495057';
          ctx.lineWidth = heavy ? 2.8 : 2.1;
          ctx.beginPath();
          ctx.moveTo(-sz * 0.12, topY + sz * 0.22);
          ctx.lineTo(0, topY + sz * 0.28);
          ctx.lineTo(-sz * 0.06, topY + sz * 0.35);
          ctx.stroke();
          // 凹痕高光折线
          ctx.strokeStyle = 'rgba(248, 249, 250, 0.7)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-sz * 0.11, topY + sz * 0.205);
          ctx.lineTo(sz * 0.01, topY + sz * 0.265);
          ctx.stroke();
          if (heavy) {
            ctx.strokeStyle = '#212529';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(sz * 0.10, topY + sz * 0.19);
            ctx.lineTo(sz * 0.02, topY + sz * 0.27);
            ctx.lineTo(sz * 0.11, topY + sz * 0.34);
            ctx.stroke();
          }
        } else if (aType === 'helmet') {
          ctx.strokeStyle = heavy ? '#2b0606' : '#590d0d';
          ctx.lineWidth = heavy ? 2.6 : 2.0;
          ctx.beginPath();
          ctx.moveTo(-sz * 0.10, topY + sz * 0.20);
          ctx.lineTo(sz * 0.03, topY + sz * 0.27);
          ctx.lineTo(-sz * 0.03, topY + sz * 0.34);
          ctx.stroke();
          if (heavy) {
            ctx.strokeStyle = '#f8f9fa';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(sz * 0.09, topY + sz * 0.22);
            ctx.lineTo(0, topY + sz * 0.30);
            ctx.lineTo(sz * 0.08, topY + sz * 0.36);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // 2) 手持护盾三阶段破损（铁栅门 / 铁梯 / 报纸）
    if (zombie.shieldHp > 0 && zombie.maxShieldHp > 0) {
      const ratio = zombie.shieldHp / zombie.maxShieldHp;
      if (ratio < 0.66) {
        const heavy = ratio < 0.33;
        const sType = zombie.def && zombie.def.shieldType;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = sType === 'newspaper' ? '#343a40' : '#1f2328';
        ctx.lineWidth = heavy ? 2.7 : 2.0;
        ctx.beginPath();
        ctx.moveTo(-sz * 0.26, topY + sz * 0.44);
        ctx.lineTo(-sz * 0.14, topY + sz * 0.54);
        ctx.lineTo(-sz * 0.22, topY + sz * 0.63);
        ctx.stroke();
        if (heavy) {
          ctx.beginPath();
          ctx.moveTo(-sz * 0.10, topY + sz * 0.42);
          ctx.lineTo(-sz * 0.24, topY + sz * 0.58);
          ctx.lineTo(-sz * 0.12, topY + sz * 0.72);
          ctx.stroke();
          if (sType !== 'newspaper') {
            ctx.strokeStyle = 'rgba(255, 224, 102, 0.72)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-sz * 0.25, topY + sz * 0.46);
            ctx.lineTo(-sz * 0.13, topY + sz * 0.56);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // 3) 半血断臂视觉标识：肩袖破损裂口与白骨小断茬
    if (zombie.armLost && !zombie.isBoss && !(zombie.def && zombie.def.isVehicle) && !zombie.headless) {
      ctx.save();
      ctx.translate(-sz * 0.14, topY + sz * 0.55);
      ctx.fillStyle = '#4a3a2d';
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.042, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f1f3f5';
      ctx.strokeStyle = '#495057';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(-sz * 0.025, sz * 0.01, sz * 0.032, sz * 0.018, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // 自定义斜角钢制园艺铁铲光标（取代通用矿镐 Emoji）
  Renderer.drawShovelCursor = function (ctx, x, y, hoveringPlant, time) {
    ctx.save();
    ctx.translate(x + 8, y + 6);
    const wiggle = hoveringPlant ? Math.sin(time * 20) * 0.14 : 0;
    ctx.rotate(-0.58 + wiggle);
    // 投影
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(2, 18, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // 木质长柄
    ctx.fillStyle = '#a46434';
    ctx.strokeStyle = '#4a2910';
    ctx.lineWidth = 2;
    roundedRect(ctx, -3.5, -28, 7, 30, 3);
    ctx.fill();
    ctx.stroke();
    // D 形握把
    ctx.strokeStyle = '#5c3415';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, -32, 6.5, Math.PI, 0);
    ctx.stroke();
    // 金属铁铲头
    const bladeGrad = ctx.createLinearGradient(-11, 2, 11, 22);
    bladeGrad.addColorStop(0, '#f1f3f5');
    bladeGrad.addColorStop(0.5, '#adb5bd');
    bladeGrad.addColorStop(1, '#495057');
    ctx.fillStyle = bladeGrad;
    ctx.strokeStyle = '#212529';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(11, 0);
    ctx.lineTo(9, 13);
    ctx.quadraticCurveTo(0, 24, -9, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 铲面高光
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-5, 3);
    ctx.lineTo(-4, 13);
    ctx.stroke();
    ctx.restore();
  };

  function roundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // ==================== 1. 场景环境绘制（高清手绘原画地图 + 透视精准棋盘高亮 + 动态水光/冰道） ====================
  Renderer.drawEnvironment = function (ctx, scene, time, hoverCell, selectedPlant, shovelActive, game) {
    const W = 1280;
    const H = 720;
    const { rows, cols, waterRows } = scene;

    // 1) 直接铺设高清手绘原画战场地图！
    const mapImg = window.PVZ.WorldArt.getMap(scene.id);
    if (mapImg) {
      ctx.drawImage(mapImg, 0, 0, W, H);
    } else {
      ctx.fillStyle = scene.isNight ? '#162b1c' : '#5bb630';
      ctx.fillRect(0, 0, W, H);
    }

    window.PVZ.WorldArt.updateCritters(game ? game.lastDt : 0);

    // 1.5) 场景动态氛围光粒：昼/泳池/屋顶柔和金色日光尘，夜/浓雾灵动萤火虫微光
    if (game) {
      ctx.save();
      const isNightEnv = scene.isNight || scene.id === 'fog';
      const moteCount = isNightEnv ? 18 : 14;
      for (let i = 0; i < moteCount; i++) {
        const seed = i * 97.3;
        if (isNightEnv) {
          const fx = 160 + ((seed * 19 + Math.sin(time * 0.6 + i) * 62 + time * (10 + (i % 4) * 4)) % 1040);
          const fy = 120 + ((seed * 13 + Math.cos(time * 0.85 + i * 1.4) * 44) % 540);
          const pulse = 0.25 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(time * 2.8 + i * 1.9), 2);
          const gGlow = ctx.createRadialGradient(fx, fy, 1, fx, fy, 9);
          gGlow.addColorStop(0, `rgba(226, 255, 130, ${pulse})`);
          gGlow.addColorStop(0.5, `rgba(168, 255, 71, ${pulse * 0.42})`);
          gGlow.addColorStop(1, 'rgba(168, 255, 71, 0)');
          ctx.fillStyle = gGlow;
          ctx.beginPath();
          ctx.arc(fx, fy, 9, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const sx = 120 + ((seed * 23 + time * (12 + (i % 3) * 5)) % 1120);
          const sy = 90 + ((seed * 11 + time * 6 + Math.sin(time * 1.1 + i) * 18) % 560);
          const alpha = 0.14 + 0.16 * (0.5 + 0.5 * Math.sin(time * 1.7 + i));
          ctx.fillStyle = `rgba(255, 248, 200, ${alpha})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.2 + (i % 3) * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 2) 泳池与浓雾水路动态双层波光高光（保留原画质感同时让池水活起来）
    if (waterRows.length > 0 && game) {
      const isNightWater = scene.isNight || scene.id === 'fog';
      ctx.save();
      for (const r of waterRows) {
        const m = game.getRowMetrics(r);
        const span = Math.max(100, m.xRight - m.xLeft - 44);
        // 柔和水底焦散光斑
        for (let k = 0; k < 5; k++) {
          const cx = m.xLeft + 30 + ((k * 165 + time * 16 + r * 72) % span);
          const cy = m.yTop + m.cellH * (0.35 + (k % 2) * 0.3) + Math.sin(time * 2.1 + k + r) * 4;
          const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
          cg.addColorStop(0, isNightWater ? 'rgba(145, 220, 255, 0.16)' : 'rgba(215, 252, 255, 0.24)');
          cg.addColorStop(1, 'rgba(215, 252, 255, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 34, 11, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // 表层波纹高光线
        ctx.strokeStyle = isNightWater ? 'rgba(185, 232, 255, 0.28)' : 'rgba(220, 252, 255, 0.38)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const wx = m.xLeft + ((i * 104 + time * 24 + r * 45) % span);
          const wy = m.yTop + 14 + (i % 3) * 20 + Math.sin(time * 2.8 + i) * 3;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx + 18, wy - 4, wx + 36, wy);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3) 冰车寒冰赛道（原版圆角冰层 + 流动晶面反光 + 霜白边缘）
    if (game && game.iceTrails) {
      for (let r = 0; r < rows; r++) {
        const trail = game.iceTrails[r];
        if (trail && trail.timer > 0) {
          const m = game.getRowMetrics(r);
          const xStart = Math.max(m.xLeft, trail.minX);
          const w = m.xRight - xStart;
          if (w > 4) {
            ctx.save();
            ctx.globalAlpha = Math.min(0.84, trail.timer / 2.0);
            const ig = ctx.createLinearGradient(0, m.yTop, 0, m.yBot);
            ig.addColorStop(0, '#e0faff');
            ig.addColorStop(0.45, '#74c0fc');
            ig.addColorStop(1, '#bae6fd');
            ctx.fillStyle = ig;
            roundedRect(ctx, xStart, m.yTop + 6, w, m.cellH - 12, 12);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
            ctx.lineWidth = 2.2;
            ctx.stroke();
            // 流动斜向冰面高光纹路
            const shimmerShift = (time * 18) % 48;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
            ctx.lineWidth = 2.8;
            for (let ix = xStart + 14 + shimmerShift; ix < m.xRight - 14; ix += 48) {
              ctx.beginPath();
              ctx.moveTo(ix, m.yTop + 12);
              ctx.lineTo(ix + 16, m.yBot - 14);
              ctx.stroke();
            }
            ctx.restore();
          }
        }
      }
    }

    // 3.5) 坚果保龄球红色犯规投放线（第 3 列左边界，清晰标出左侧绿色可投放区）
    if (game && game.mode === 'bowling') {
      ctx.save();
      const topM = game.getRowMetrics(0);
      const botM = game.getRowMetrics(rows - 1);
      const xTop = topM.xLeft + 3 * topM.cellW;
      const xBot = botM.xLeft + 3 * botM.cellW;
      ctx.fillStyle = 'rgba(150, 242, 100, 0.08)';
      ctx.beginPath();
      ctx.moveTo(topM.xLeft, topM.yTop);
      ctx.lineTo(xTop, topM.yTop);
      ctx.lineTo(xBot, botM.yBot);
      ctx.lineTo(botM.xLeft, botM.yBot);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 9;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.moveTo(xTop, topM.yTop);
      ctx.lineTo(xBot, botM.yBot);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 59, 48, 0.92)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(xTop, topM.yTop);
      ctx.lineTo(xBot, botM.yBot);
      ctx.stroke();
      ctx.setLineDash([]);
      // 左侧投放区引导标签
      ctx.fillStyle = 'rgba(22, 18, 12, 0.74)';
      roundedRect(ctx, xTop - 98, topM.yTop - 28, 92, 22, 11);
      ctx.fill();
      ctx.fillStyle = '#d8ff85';
      ctx.font = '800 12px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◀ 投放滚球区', xTop - 52, topM.yTop - 13);
      ctx.restore();
    }

    // 3.6) 我是僵尸模式红色投放分界线（第 5 列右侧投放僵尸）
    if (game && game.mode === 'izombie') {
      ctx.save();
      const topM = game.getRowMetrics(0);
      const botM = game.getRowMetrics(rows - 1);
      const xTop = topM.xLeft + 5 * topM.cellW;
      const xBot = botM.xLeft + 5 * botM.cellW;
      ctx.fillStyle = 'rgba(180, 90, 255, 0.13)';
      ctx.beginPath();
      ctx.moveTo(xTop, topM.yTop);
      ctx.lineTo(topM.xRight, topM.yTop);
      ctx.lineTo(botM.xRight, botM.yBot);
      ctx.lineTo(xBot, botM.yBot);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 8;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(xTop, topM.yTop);
      ctx.lineTo(xBot, botM.yBot);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 65, 65, 0.94)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(xTop, topM.yTop);
      ctx.lineTo(xBot, botM.yBot);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(30, 12, 38, 0.8)';
      roundedRect(ctx, xTop + 8, topM.yTop - 28, 102, 22, 11);
      ctx.fill();
      ctx.fillStyle = '#f3d9fa';
      ctx.font = '800 12px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('僵尸投放区 ▶', xTop + 59, topM.yTop - 13);
      ctx.restore();
    }

    // 4) 战术高亮：紫卡可升级目标 / 墓碑 / 沉睡蘑菇 / 我是僵尸蹦极目标
    if (selectedPlant && game) {
      const def = window.PVZ.Config.PLANTS[selectedPlant];
      const pulse = 0.45 + 0.35 * Math.sin(time * 7);

      const highlightTile = (r, c, fill, stroke) => {
        const m = game.getRowMetrics(r);
        const hx = m.xLeft + c * m.cellW;
        const sy = (scene.isRoof && scene.colSlopeY) ? scene.colSlopeY(c) : 0;
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 3.2;
        ctx.fillRect(hx + 3, m.yTop + sy + 3, m.cellW - 6, m.cellH - 6);
        ctx.strokeRect(hx + 3, m.yTop + sy + 3, m.cellW - 6, m.cellH - 6);
      };

      if (game.mode === 'izombie' && selectedPlant === 'bungee') {
        for (const p of game.plants) {
          if (!p.dead) {
            highlightTile(p.row, p.col, `rgba(174, 62, 201, ${0.22 + pulse * 0.14})`, `rgba(218, 119, 242, ${0.65 + pulse * 0.35})`);
          }
        }
      } else if (def && def.upgradeFrom) {
        for (const p of game.plants) {
          if (p.type === def.upgradeFrom && !p.dead) {
            highlightTile(p.row, p.col, `rgba(174, 62, 201, ${0.2 + pulse * 0.14})`, `rgba(218, 119, 242, ${0.65 + pulse * 0.35})`);
          }
        }
      } else if (def && def.graveOnly) {
        for (const gr of game.graves) {
          highlightTile(gr.row, gr.col, `rgba(100, 220, 60, ${0.2 + pulse * 0.14})`, `rgba(140, 255, 90, ${0.65 + pulse * 0.35})`);
        }
      } else if (def && def.wakeOnly) {
        for (const p of game.plants) {
          if (p.asleep && !p.dead) {
            highlightTile(p.row, p.col, `rgba(255, 196, 0, ${0.2 + pulse * 0.12})`, `rgba(255, 212, 59, ${0.65 + pulse * 0.35})`);
          }
        }
      }

      // B站融合版 / 杂交版：实时高亮草坪上可与当前手牌融合的目标植物！
      if ((game.mode === 'fusion' || game.mode === 'hybrid') && window.PVZ.Fusion && def) {
        for (let r = 0; r < scene.rows; r++) {
          for (let c = 0; c < scene.cols; c++) {
            const tile = game.getTile(r, c);
            const hit = window.PVZ.Fusion.findFusionForTile(tile, selectedPlant);
            if (hit) {
              highlightTile(r, c, `rgba(255, 212, 59, ${0.24 + pulse * 0.16})`, `rgba(56, 189, 248, ${0.75 + pulse * 0.25})`);
            }
          }
        }
      }
    }

    if (hoverCell && game && (selectedPlant || shovelActive)) {
      const { row, col, valid } = hoverCell;
      const m = game.getRowMetrics(row);
      const hx = m.xLeft + col * m.cellW;
      const sy = (scene.isRoof && scene.colSlopeY) ? scene.colSlopeY(col) : 0;

      if (selectedPlant) {
        // 原版 PvZ1 纵横十字行列微亮参考带（适配屋顶斜坡与草坪梯形透视！）
        ctx.fillStyle = 'rgba(255, 255, 215, 0.11)';
        if (scene.isRoof && scene.colSlopeY) {
          for (let cc = 0; cc < cols; cc++) {
            ctx.fillRect(m.xLeft + cc * m.cellW, m.yTop + scene.colSlopeY(cc), m.cellW, m.cellH);
          }
        } else {
          ctx.fillRect(m.xLeft, m.yTop, m.xRight - m.xLeft, m.cellH);
        }
        ctx.fillStyle = 'rgba(255, 255, 215, 0.08)';
        for (let rr = 0; rr < rows; rr++) {
          if (rr === row) continue;
          const rm = game.getRowMetrics(rr);
          const rsy = (scene.isRoof && scene.colSlopeY) ? scene.colSlopeY(col) : 0;
          ctx.fillRect(rm.xLeft + col * rm.cellW, rm.yTop + rsy, rm.cellW, rm.cellH);
        }

        if (valid && (selectedPlant === 'cherrybomb' || selectedPlant === 'explodenut' || selectedPlant === 'gloomshroom' || selectedPlant === 'umbrellaleaf')) {
          const isBomb = selectedPlant === 'cherrybomb' || selectedPlant === 'explodenut';
          const isUmb = selectedPlant === 'umbrellaleaf';
          for (let rr = Math.max(0, row - 1); rr <= Math.min(rows - 1, row + 1); rr++) {
            const rm = game.getRowMetrics(rr);
            const c0 = Math.max(0, col - 1);
            const c1 = Math.min(cols - 1, col + 1);
            ctx.fillStyle = isBomb ? 'rgba(255, 65, 45, 0.26)' : isUmb ? 'rgba(110, 235, 90, 0.22)' : 'rgba(156, 54, 181, 0.24)';
            for (let cc = c0; cc <= c1; cc++) {
              const rsy = (scene.isRoof && scene.colSlopeY) ? scene.colSlopeY(cc) : 0;
              ctx.fillRect(rm.xLeft + cc * rm.cellW, rm.yTop + rsy, rm.cellW, rm.cellH);
            }
          }
        } else if (valid && selectedPlant === 'jalapeno') {
          ctx.fillStyle = 'rgba(255, 110, 30, 0.3)';
          for (let cc = 0; cc < cols; cc++) {
            const rsy = (scene.isRoof && scene.colSlopeY) ? scene.colSlopeY(cc) : 0;
            ctx.fillRect(m.xLeft + cc * m.cellW, m.yTop + rsy, m.cellW, m.cellH);
          }
        } else if (valid && (selectedPlant === 'puffshroom' || selectedPlant === 'fumeshroom')) {
          const span = selectedPlant === 'puffshroom' ? 3.6 : 4.5;
          ctx.fillStyle = 'rgba(174, 110, 255, 0.24)';
          ctx.fillRect(hx, m.yTop + sy, Math.min(m.cellW * span, m.xRight - hx), m.cellH);
        }
      }

      // 战术圆角四角呼吸括号选框（取代生硬 CAD 直角绿框）
      const bx = hx + 3;
      const by = m.yTop + sy + 3;
      const bw = m.cellW - 6;
      const bh = m.cellH - 6;
      const pulse = 0.78 + 0.22 * Math.sin(time * 7);
      const gradFill = ctx.createRadialGradient(bx + bw * 0.5, by + bh * 0.5, 4, bx + bw * 0.5, by + bh * 0.5, bw * 0.72);
      if (shovelActive) {
        gradFill.addColorStop(0, 'rgba(255, 95, 65, 0.34)');
        gradFill.addColorStop(1, 'rgba(255, 60, 40, 0.08)');
      } else if (valid) {
        gradFill.addColorStop(0, 'rgba(190, 255, 115, 0.28)');
        gradFill.addColorStop(1, 'rgba(140, 235, 80, 0.04)');
      } else {
        gradFill.addColorStop(0, 'rgba(255, 75, 75, 0.34)');
        gradFill.addColorStop(1, 'rgba(220, 40, 40, 0.08)');
      }
      ctx.save();
      ctx.fillStyle = gradFill;
      roundedRect(ctx, bx, by, bw, bh, 8);
      ctx.fill();
      ctx.strokeStyle = shovelActive ? '#ff6b4a' : valid ? `rgba(226, 255, 117, ${pulse})` : '#ff5959';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      const cl = 14;
      ctx.beginPath();
      // 左上
      ctx.moveTo(bx, by + cl); ctx.lineTo(bx, by + 3); ctx.quadraticCurveTo(bx, by, bx + 3, by); ctx.lineTo(bx + cl, by);
      // 右上
      ctx.moveTo(bx + bw - cl, by); ctx.lineTo(bx + bw - 3, by); ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + 3); ctx.lineTo(bx + bw, by + cl);
      // 右下
      ctx.moveTo(bx + bw, by + bh - cl); ctx.lineTo(bx + bw, by + bh - 3); ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - 3, by + bh); ctx.lineTo(bx + bw - cl, by + bh);
      // 左下
      ctx.moveTo(bx + cl, by + bh); ctx.lineTo(bx + 3, by + bh); ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - 3); ctx.lineTo(bx, by + bh - cl);
      ctx.stroke();

      // 无效格清晰红叉禁止提示（未铺睡莲/未放花盆/墓碑/冰道）
      if (!valid && !shovelActive && selectedPlant) {
        const cxm = bx + bw * 0.5;
        const cym = by + bh * 0.5;
        ctx.strokeStyle = 'rgba(255, 95, 95, 0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cxm, cym, 14, 0, Math.PI * 2);
        ctx.moveTo(cxm - 9, cym - 9);
        ctx.lineTo(cxm + 9, cym + 9);
        ctx.stroke();
      }
      ctx.restore();

      // 原版 PvZ1 单次清晰半透明幽灵植物预览（屋顶自动嵌套进花盆泥土，支持实时融合/我是僵尸/盲盒，彻底消除重影！）
      if (selectedPlant && valid && !shovelActive && window.PVZ.WorldArt) {
        const depthScale = m.depthScale || 1.0;
        const cx = hx + m.cellW * 0.5;
        const cy = m.yCenter + sy;
        ctx.save();
        ctx.globalAlpha = 0.5;
        if (game.mode === 'izombie') {
          Renderer.drawZombiePortrait(ctx, selectedPlant, cx, cy - 10, 0.95 * depthScale, time);
        } else if (game.mode === 'mystery') {
          ctx.font = '44px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('🎁', cx, cy + 12);
        } else {
          const tile = game.getTile(row, col);
          const allowFusion = game.mode === 'fusion' || game.mode === 'hybrid' || game.mode === 'bossrush' || (game.mode === 'sandbox' && game.sandboxOpts && game.sandboxOpts.fusionEnabled);
          const fHit = allowFusion && window.PVZ.Fusion ? window.PVZ.Fusion.findFusionForTile(tile, selectedPlant) : null;
          const previewId = fHit ? fHit.recipe.result : (selectedPlant === 'explodenut' ? 'wallnut' : selectedPlant);
          const gSprite = window.PVZ.WorldArt.getSprite(`plant_${previewId}`);
          const gDef = window.PVZ.Config.PLANTS[previewId];
          if (gSprite && gDef) {
            const isRoofPotPreview = !!(scene.isRoof && !gDef.isPot && !gDef.isArmor);
            const baseSz = gDef.isPot ? 74 : 90;
            const gSz = baseSz * (isRoofPotPreview ? 0.84 : 1.0) * depthScale * (fHit ? 1.08 : 1.0);
            const potBaseShift = (scene.isRoof && gDef.isPot) ? 7 * depthScale : 0;
            const potLift = (scene.isRoof && !gDef.isPot) ? (gDef.isArmor ? -2 * depthScale : -38 * depthScale) : 0;
            ctx.translate(cx, cy + 34 * depthScale + potBaseShift + potLift);
            if (selectedPlant === 'explodenut') {
              drawTintedSprite(ctx, gSprite, 0, 0, gSprite.naturalWidth || 256, gSprite.naturalHeight || 256, -gSz * 0.5, -gSz, gSz, gSz, '#ff3b30', 0.48);
            } else {
              ctx.drawImage(gSprite, -gSz * 0.5, -gSz, gSz, gSz);
            }
            if (fHit) {
              ctx.globalAlpha = 1;
              ctx.fillStyle = 'rgba(20, 12, 4, 0.9)';
              roundedRect(ctx, -74, -gSz - 28, 148, 24, 8);
              ctx.fill();
              ctx.fillStyle = fHit.recipe.tier >= 3 ? '#ffe066' : '#74c0fc';
              ctx.font = '900 12px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(`⚡ 融合 -> ${gDef.name}`, 0, -gSz - 12);
            }
          }
        }
        ctx.restore();
      }
    }
  };

  Renderer.drawFenceAndHedge = function (ctx, worldW, isNight) {
    ctx.fillStyle = isNight ? '#14291a' : '#286416';
    for (let x = 220; x < worldW; x += 50) {
      ctx.beginPath();
      ctx.arc(x, 96, 37, Math.PI, 0);
      ctx.fill();
    }
    ctx.fillStyle = isNight ? '#1f3e28' : '#3d8822';
    for (let x = 240; x < worldW; x += 62) {
      ctx.beginPath();
      ctx.arc(x, 102, 29, Math.PI, 0);
      ctx.fill();
    }
    ctx.fillStyle = isNight ? '#6e768c' : '#f5f1e6';
    ctx.strokeStyle = isNight ? '#363b4f' : '#c4b89f';
    ctx.lineWidth = 1.5;
    ctx.fillRect(225, 88, worldW - 225, 6);
    ctx.fillRect(225, 104, worldW - 225, 6);
    for (let x = 235; x < worldW; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, 116);
      ctx.lineTo(x, 80);
      ctx.lineTo(x + 7, 72);
      ctx.lineTo(x + 14, 80);
      ctx.lineTo(x + 14, 116);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  };

  Renderer.drawHousePorch = function (ctx, isNight, H) {
    // 庭院石砖步道
    ctx.fillStyle = isNight ? '#444654' : '#bfb096';
    ctx.fillRect(150, 96, 98, H - 96);
    ctx.strokeStyle = isNight ? '#2e303c' : '#94866e';
    ctx.lineWidth = 2;
    for (let y = 114; y < H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(150, y);
      ctx.lineTo(248, y);
      ctx.stroke();
    }

    // 房屋木墙横条板
    const wallGrad = ctx.createLinearGradient(0, 0, 155, 0);
    if (isNight) {
      wallGrad.addColorStop(0, '#2a222b');
      wallGrad.addColorStop(1, '#4c3e45');
    } else {
      wallGrad.addColorStop(0, '#7d4b28');
      wallGrad.addColorStop(1, '#ba7e4d');
    }
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 82, 152, H - 82);
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 1.5;
    for (let y = 104; y < H; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(148, y);
      ctx.stroke();
    }

    // 红瓦屋檐投影
    ctx.fillStyle = isNight ? '#4a1d1d' : '#a63429';
    ctx.fillRect(0, 74, 174, 30);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 104, 172, 12);

    // 客厅窗户 + 窗帘
    ctx.fillStyle = isNight ? '#ffd970' : '#a8e2ff';
    ctx.strokeStyle = '#3b210e';
    ctx.lineWidth = 4;
    roundedRect(ctx, 22, 165, 78, 96, 8);
    ctx.fill();
    ctx.stroke();
    // 窗帘角
    ctx.fillStyle = isNight ? '#b54a4a' : '#f2ede1';
    ctx.beginPath();
    ctx.moveTo(24, 167);
    ctx.lineTo(48, 167);
    ctx.quadraticCurveTo(38, 195, 24, 210);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(98, 167);
    ctx.lineTo(74, 167);
    ctx.quadraticCurveTo(84, 195, 98, 210);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(61, 165);
    ctx.lineTo(61, 261);
    ctx.moveTo(22, 213);
    ctx.lineTo(100, 213);
    ctx.stroke();

    // 欢迎地垫与木门
    ctx.fillStyle = '#8b4513';
    roundedRect(ctx, 134, 345, 40, 92, 6);
    ctx.fill();
    ctx.strokeStyle = '#d9a466';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = isNight ? '#3c2418' : '#6e3a1a';
    roundedRect(ctx, 24, 330, 86, 154, 6);
    ctx.fill();
    ctx.strokeStyle = '#29150a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 210, 150, 0.22)';
    ctx.strokeRect(34, 344, 66, 54);
    ctx.strokeRect(34, 412, 66, 56);
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.arc(96, 408, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // 红色复古信箱（置于门廊台阶旁，避开第 4 路割草机拉杆）
    ctx.fillStyle = '#6c757d';
    ctx.fillRect(104, 578, 8, 46);
    ctx.fillStyle = '#d62828';
    ctx.strokeStyle = '#4a0b0b';
    ctx.lineWidth = 2;
    roundedRect(ctx, 90, 560, 36, 20, 7);
    ctx.fill();
    ctx.stroke();

    // 门廊白柱
    ctx.fillStyle = isNight ? '#878b9c' : '#f4eee1';
    ctx.fillRect(138, 102, 16, H - 102);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(154, 102, 12, H - 102);
  };

  Renderer.drawStreet = function (ctx, scene, isNight, H) {
    const startX = scene.gridLeft + scene.cols * scene.cellW;
    ctx.fillStyle = isNight ? '#565969' : '#d4cab5';
    ctx.fillRect(startX, 98, 72, H - 98);
    ctx.strokeStyle = isNight ? '#3c3f4d' : '#a89c84';
    ctx.lineWidth = 2;
    for (let y = 112; y < H; y += 54) {
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(startX + 72, y);
      ctx.stroke();
    }
    ctx.fillStyle = isNight ? '#444652' : '#b2a791';
    ctx.fillRect(startX + 72, 98, 12, H - 98);
    ctx.fillStyle = isNight ? '#272936' : '#4a4e57';
    ctx.fillRect(startX + 84, 98, 520, H - 98);
    ctx.fillStyle = isNight ? '#7c7651' : '#e6c84c';
    for (let y = 130; y < H - 20; y += 64) {
      ctx.fillRect(startX + 215, y, 8, 34);
    }
  };

  Renderer.drawPoolRow = function (ctx, x, y, w, h, time, rowIdx) {
    const waterGrad = ctx.createLinearGradient(0, y, 0, y + h);
    waterGrad.addColorStop(0, '#22b2e3');
    waterGrad.addColorStop(0.5, '#1998c9');
    waterGrad.addColorStop(1, '#117aa6');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(x, y, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.strokeStyle = 'rgba(205, 248, 255, 0.38)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 12; i++) {
      const wx = x + ((i * 90 + time * 26 + rowIdx * 42) % (w + 80)) - 40;
      const wy = y + 16 + (i % 3) * 26 + Math.sin(time * 2.6 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 22, wy - 5, wx + 44, wy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1;
    for (let c = 1; c < 9; c++) {
      ctx.beginPath();
      ctx.moveTo(x + c * (w / 9), y);
      ctx.lineTo(x + c * (w / 9), y + h);
      ctx.stroke();
    }
    ctx.restore();
  };

  // ==================== 2. 墓碑与割草机 ====================
  Renderer.drawTombstone = function (ctx, grave, time = 0) {
    const { x, y, variant } = grave;
    const shakeX = (grave.shakeTimer || 0) > 0 ? Math.sin(time * 58 + variant * 2.1) * 3.2 : 0;
    const shakeY = (grave.shakeTimer || 0) > 0 ? Math.abs(Math.cos(time * 42 + variant)) * -1.6 : 0;
    const sp = window.PVZ.WorldArt.getSprite('prop_tombstone');
    if (sp) {
      ctx.save();
      ctx.translate(x + shakeX, y + shakeY);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 30, 36, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(sp, -48, -64, 96, 96);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(x + shakeX, y + shakeY);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 30, 38, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(-28, -36, 28, 28);
    grad.addColorStop(0, '#868e96');
    grad.addColorStop(1, '#495057');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#212529';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-28, 26);
    ctx.lineTo(-26, -15);
    ctx.quadraticCurveTo(-24, -42, 0, -42);
    ctx.quadraticCurveTo(24, -42, 26, -15);
    ctx.lineTo(28, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2b3035';
    ctx.font = '900 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(variant % 2 === 0 ? 'R.I.P.' : '☠', 0, -6);

    ctx.fillStyle = '#3b6e38';
    ctx.beginPath();
    ctx.arc(-16, -26, 6.5, 0, Math.PI * 2);
    ctx.arc(-9, -30, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4e3524';
    ctx.beginPath();
    ctx.ellipse(0, 26, 32, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Renderer.drawLawnmower = function (ctx, mower, time) {
    const { x, y, isWater, active, golden } = mower;
    const tilt = mower.tilt || 0;
    const sp = window.PVZ.WorldArt.getSprite(isWater ? 'prop_poolcleaner' : 'prop_lawnmower');
    if (sp) {
      ctx.save();
      ctx.translate(x, y + (active ? Math.sin(time * 48) * 1.8 : 0));
      if (tilt !== 0) ctx.rotate(tilt);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(0, 22, 30, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      if (golden) {
        drawTintedSprite(ctx, sp, 0, 0, sp.naturalWidth || 256, sp.naturalHeight || 256, -44, -46, 88, 72, '#ffd43b', 0.42);
      } else {
        ctx.drawImage(sp, -44, -46, 88, 72);
      }
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    if (tilt !== 0) ctx.rotate(tilt);
    if (active) ctx.translate(0, Math.sin(time * 48) * 1.8);
    ctx.scale(1.12, 1.12);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 22, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isWater) {
      ctx.fillStyle = golden ? '#ffe066' : '#f8f9fa';
      ctx.strokeStyle = '#2b4559';
      ctx.lineWidth = 2.5;
      roundedRect(ctx, -28, -8, 56, 26, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff6b35';
      ctx.fillRect(-16, -15, 24, 12);
      ctx.strokeRect(-16, -15, 24, 12);
      ctx.fillStyle = '#74c0fc';
      ctx.beginPath();
      ctx.arc(-30, 10, 6 + (active ? Math.sin(time * 30) * 3 : 0), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#ced4da';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-18, 2);
      ctx.lineTo(-34, -26);
      ctx.lineTo(-24, -28);
      ctx.stroke();

      const bodyGrad = ctx.createLinearGradient(0, -10, 0, 18);
      if (golden) {
        bodyGrad.addColorStop(0, '#ffe066');
        bodyGrad.addColorStop(1, '#d97706');
      } else {
        bodyGrad.addColorStop(0, '#fa5252');
        bodyGrad.addColorStop(1, '#b81d1d');
      }
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#3d0c0c';
      ctx.lineWidth = 2.5;
      roundedRect(ctx, -24, -4, 48, 20, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#495057';
      roundedRect(ctx, -10, -14, 24, 13, 4);
      ctx.fill();
      ctx.stroke();

      const wheelSpin = active ? time * 24 : 0;
      [-15, 15].forEach((wx) => {
        ctx.save();
        ctx.translate(wx, 15);
        ctx.rotate(wheelSpin);
        ctx.fillStyle = '#212529';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dee2e6';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }
    ctx.restore();
  };

  // ==================== 3. 31 种高清手绘精灵 / 精致矢量混合动画植物 ====================
  Renderer.drawPlant = function (ctx, plant, time) {
    const x = plant.x;
    const y = plant.y - (plant.jumpHeight || 0);
    const depthScale = plant.game ? plant.game.getRowMetrics(plant.row).depthScale : 1.0;
    const sprite = window.PVZ.WorldArt.getSprite(`plant_${plant.type}`);

    ctx.save();
    ctx.translate(x, y);

    // 月光花 3×3 暗影领域地面光环 + 暗影家族赋能态紫色月辉光环！
    if (plant.type === 'moonflower' && plant.game && plant.game.scene) {
      const cw = plant.game.scene.cellW || 86;
      const ch = plant.game.scene.cellH || 96;
      const pulse = 0.88 + Math.sin(time * 2.8 + plant.animOffset) * 0.12;
      ctx.save();
      const fieldGrad = ctx.createRadialGradient(0, 8, 12, 0, 8, cw * 1.65);
      fieldGrad.addColorStop(0, `rgba(147, 51, 234, ${0.22 * pulse})`);
      fieldGrad.addColorStop(0.65, `rgba(99, 102, 241, ${0.14 * pulse})`);
      fieldGrad.addColorStop(1, 'rgba(79, 70, 229, 0)');
      ctx.fillStyle = fieldGrad;
      ctx.beginPath();
      ctx.roundRect(-cw * 1.48, -ch * 1.45 + 10, cw * 2.96, ch * 2.9, 18);
      ctx.fill();
      ctx.strokeStyle = `rgba(192, 132, 252, ${0.34 * pulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.restore();
    }
    if (plant.isShadowPowered && plant.isShadowPowered()) {
      const spPulse = 0.8 + Math.sin(time * 5.2 + plant.animOffset) * 0.2;
      ctx.save();
      const spGlow = ctx.createRadialGradient(0, 6, 6, 0, 6, 46 * depthScale);
      spGlow.addColorStop(0, `rgba(168, 85, 247, ${0.42 * spPulse})`);
      spGlow.addColorStop(0.7, `rgba(91, 33, 182, ${0.22 * spPulse})`);
      spGlow.addColorStop(1, 'rgba(76, 29, 149, 0)');
      ctx.fillStyle = spGlow;
      ctx.beginPath();
      ctx.arc(0, 6, 46 * depthScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(216, 180, 254, ${0.72 * spPulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 26 * depthScale, 32 * depthScale, 11 * depthScale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (plant.pfTimer > 0) {
      const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
      glow.addColorStop(0, 'rgba(170, 255, 110, 0.72)');
      glow.addColorStop(1, 'rgba(110, 255, 70, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fill();
    }

    const isRoofPottedShadow = !!(plant.game && plant.game.scene.isRoof && !plant.def.isPot && !plant.def.isArmor);
    if (plant.type !== 'lilypad' && !isRoofPottedShadow) {
      ctx.save();
      ctx.translate(0, plant.jumpHeight || 0);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      const shY = (plant.game && plant.game.scene.isRoof && plant.def.isPot) ? 38 * depthScale : 32 * depthScale;
      ctx.beginPath();
      ctx.ellipse(0, shY, 28 * (plant.scale || 1) * depthScale, 9 * depthScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const isRigidPlant = plant.def.isPot || plant.def.isCarrier || plant.def.isArmor || plant.def.untargetable ||
      plant.type === 'wallnut' || plant.type === 'tallnut' || plant.type === 'primal_wallnut' ||
      plant.type === 'obsidian_tallnut' || plant.type === 'endurian' || plant.type === 'torchwood' ||
      plant.type === 'potatomine' || plant.type === 'sunpotatomine' || plant.type === 'primal_potatomine' || plant.type === 'nuke_potatomine';
    const swayMult = isRigidPlant ? 0.25 : 1.0;
    const breathe = 1 + Math.sin(time * 3.4 + plant.animOffset) * (0.036 * swayMult);
    const swayRot = Math.sin(time * 2.5 + plant.animOffset) * (0.045 * swayMult);
    const recoil = plant.recoil || 0;

    const isUnarmedMine = !plant.armed && (plant.type === 'potatomine' || plant.type === 'sunpotatomine' || plant.type === 'primal_potatomine' || plant.type === 'nuke_potatomine');
    if (sprite && !isUnarmedMine) {
      const isRoofPotted = !!(plant.game && plant.game.scene.isRoof && !plant.def.isPot && !plant.def.isArmor);
      const basePlantSz = plant.type === 'tallnut' || plant.type === 'tallicefruit' || plant.type === 'obsidian_tallnut' || plant.type === 'ultimate_cherry_nut' || plant.type === 'dragon_fire_king' || plant.type === 'genesis_god_flower'
        ? 104
        : plant.type === 'cobcannon' || plant.type === 'doomcannon' || plant.type === 'ultimate_winter_cob' || plant.type === 'solar_cannon'
          ? 106
          : plant.type === 'flowerpot' || plant.type === 'sun_pot'
            ? 74
            : 90;
      // 屋顶盆栽内植物按原版比例微缩至 0.84，使其根茎稳稳扎入褐色泥土且完整露出花盆笑脸！
      const sz = basePlantSz * (isRoofPotted ? 0.84 : 1.0) * depthScale * (plant.scale || 1);
      const swell = 1 + (plant.swell || 0) * 0.35;
      const isLob = !!(plant.def.isLobber || plant.type === 'kernelpult' || plant.type === 'cabbagepult');
      const isShooter = !!(plant.def.fireRate && !isLob);
      const uBounce = plant.umbrellaBounce || 0;
      const sunPulse = (plant.sunCharge > 0.85) ? (1 + Math.sin(time * 16) * 0.06) : 1;

      // 升级版植物攻击弹性动画：射手鼓腮前冲、投手甩臂抛射、大嘴花扑咬、保护伞弹簧爆开！
      let atkShiftX = 0;
      let atkShiftY = 0;
      let atkRot = 0;
      let atkSx = 1;
      let atkSy = 1;
      if (recoil > 0) {
        if (plant.type === 'chomper') {
          atkShiftX = recoil * 18;
          atkShiftY = -recoil * 6;
          atkRot = recoil * 0.16;
          atkSx = 1 + recoil * 0.24;
          atkSy = 1 + recoil * 0.08;
        } else if (isLob) {
          atkRot = recoil * 0.28;
          atkSx = 1 + recoil * 0.14;
          atkSy = 1 - recoil * 0.12;
        } else if (isShooter) {
          atkShiftX = recoil * 8;
          atkShiftY = -recoil * 2.5;
          atkRot = recoil * 0.11;
          atkSx = 1 + recoil * 0.20;
          atkSy = 1 - recoil * 0.13;
        } else {
          atkSx = 1 - recoil * 0.14;
          atkSy = 1 + recoil * 0.12;
        }
      }
      if (uBounce > 0) {
        atkShiftY -= uBounce * 14;
        atkSx *= (1 + uBounce * 0.38);
        atkSy *= (1 + uBounce * 0.34);
      }
      const chewSq = plant.chewing ? Math.sin(time * 10) * 0.075 : 0;
      const squashWind = (plant.squashState === 'windup') ? 1 : 0;
      const squashDir = squashWind ? (plant.squashTargetX >= plant.x ? 1 : -1) : 0;
      const cactusStretch = (plant.type === 'cactus' && plant.cactusTall > 0) ? (1 + plant.cactusTall * 0.45) : 1;
      const sx = (1 / breathe) * atkSx * swell * sunPulse * (1 + chewSq) * (1 + squashWind * 0.14) * (plant.type === 'sunshroom' && !plant.grown ? 0.72 : 1) * (1 / Math.sqrt(cactusStretch));
      const sy = breathe * atkSy * swell * sunPulse * (1 - chewSq) * (1 - squashWind * 0.14) * (plant.type === 'sunshroom' && !plant.grown ? 0.72 : 1) * cactusStretch;
      // 像素级校准屋顶花盆泥土锚点：
      // 花盆本体底部微沉至 +41（笑脸占 +3..+38，褐色泥土占 -26..+3），盆内植物根部精准落于 y = -4（即 potLift = -38），完整露出花盆笑脸且绝不悬空！
      const potBaseShift = (plant.game && plant.game.scene.isRoof && plant.def.isPot) ? 7 * depthScale : 0;
      const potLift = (plant.game && plant.game.scene.isRoof && !plant.def.isPot)
        ? (plant.def.isArmor ? -2 * depthScale : -38 * depthScale)
        : 0;

      const isShovelTarget = !!(plant.game && plant.game.shovelActive && plant.game.hoverCell &&
        plant.game.hoverCell.row === plant.row && plant.game.hoverCell.col === plant.col);
      // 樱桃炸弹/火爆辣椒/寒冰菇引爆前膨胀震颤 + 铁铲悬停微抖提示
      const swellShakeX = (plant.swell || 0) > 0.12 ? Math.sin(time * 62) * (plant.swell * 4.2) : 0;
      const shovelShakeX = isShovelTarget ? Math.sin(time * 28) * 2.2 : 0;
      const shovelShakeRot = isShovelTarget ? Math.sin(time * 24) * 0.045 : 0;

      ctx.save();
      // 以脚底为支点摇摆与弹跳
      ctx.translate(atkShiftX + swellShakeX + shovelShakeX, 34 * depthScale + potBaseShift + atkShiftY + potLift);
      ctx.rotate(swayRot + atkRot + shovelShakeRot + squashDir * 0.18 + (plant.chewing ? Math.sin(time * 10) * 0.065 : 0) + (plant.type === 'blover' ? Math.sin(plant.bloverSpin || 0) * 0.25 : 0));
      ctx.scale(sx, sy);

      // 路灯花温暖驱雾金光光晕！
      if (plant.type === 'plantern') {
        const flicker = 0.9 + Math.sin(time * 8 + plant.animOffset) * 0.1;
        const lg = ctx.createRadialGradient(0, -sz * 0.55, 10, 0, -sz * 0.55, sz * 1.15 * flicker);
        lg.addColorStop(0, 'rgba(255, 240, 150, 0.72)');
        lg.addColorStop(0.5, 'rgba(255, 200, 70, 0.28)');
        lg.addColorStop(1, 'rgba(255, 180, 40, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(0, -sz * 0.55, sz * 1.15 * flicker, 0, Math.PI * 2);
        ctx.fill();
      }

      // 向日葵即将产光时的金色暖光晕
      if (plant.sunCharge > 0.85 && !plant.asleep) {
        const sg = ctx.createRadialGradient(0, -sz * 0.55, 4, 0, -sz * 0.55, sz * 0.58);
        sg.addColorStop(0, 'rgba(255, 240, 120, 0.58)');
        sg.addColorStop(1, 'rgba(255, 210, 40, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, -sz * 0.55, sz * 0.58, 0, Math.PI * 2);
        ctx.fill();
      }

      // 保护伞弹反瞬间的翠绿防空护罩波纹
      if (uBounce > 0) {
        ctx.strokeStyle = `rgba(140, 255, 110, ${uBounce * 0.85})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -sz * 0.65, sz * (0.55 + (1 - uBounce) * 0.5), Math.PI, 0);
        ctx.stroke();
      }

      // 究极/创世级植物（ultimate-card）专属脚底旋转星金光环魔法阵！
      if (plant.def.cardStyle === 'ultimate-card') {
        const isGod = plant.type === 'genesis_god_flower' || plant.type === 'omniverse_prism_god' || plant.type === 'genesis_titan_cannon';
        ctx.save();
        ctx.translate(0, -4);
        ctx.scale(1, 0.38);
        ctx.rotate(time * (isGod ? 1.8 : 1.1) + plant.animOffset);
        const ringRad = isGod ? sz * 0.56 : sz * 0.44;
        ctx.strokeStyle = plant.type === 'omniverse_prism_god' ? 'rgba(116, 192, 252, 0.92)' : isGod ? 'rgba(255, 224, 102, 0.88)' : 'rgba(255, 212, 59, 0.58)';
        ctx.lineWidth = isGod ? 3.2 : 2.2;
        ctx.setLineDash(isGod ? [10, 6] : [8, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, ringRad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (isGod) {
          ctx.rotate(-time * 3.1);
          ctx.strokeStyle = 'rgba(174, 62, 201, 0.78)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, ringRad * 0.76, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 寒冰法师冰封效果：植物裹上晶莹冰块！
      if ((plant.frozenTimer || 0) > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(165, 243, 252, 0.36)';
        ctx.strokeStyle = '#e7f5ff';
        ctx.lineWidth = 2.5;
        roundedRect(ctx, -sz * 0.38, -sz * 0.88, sz * 0.76, sz * 0.82, 10);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 火炬树桩实时火焰暖光光晕
      if (plant.type === 'torchwood') {
        const flicker = 0.85 + Math.sin(time * 15 + plant.animOffset) * 0.15;
        const fg = ctx.createRadialGradient(0, -sz * 0.68, 6, 0, -sz * 0.68, sz * 0.62 * flicker);
        if (plant.blueFire) {
          fg.addColorStop(0, 'rgba(135, 224, 255, 0.65)');
          fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        } else {
          fg.addColorStop(0, 'rgba(255, 195, 70, 0.62)');
          fg.addColorStop(1, 'rgba(255, 90, 20, 0)');
        }
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(0, -sz * 0.68, sz * 0.62 * flicker, 0, Math.PI * 2);
        ctx.fill();
      }

      // 零 ctx.filter 跨端统一植物着色：铁铲高亮闪白 / 受击闪白 / 沉睡暗淡 / 蓝火火炬
      let pTintColor = null;
      let pTintAlpha = 0;
      if (isShovelTarget) {
        pTintColor = '#ffffff';
        pTintAlpha = 0.36 + 0.18 * Math.abs(Math.sin(time * 12));
      } else if (plant.hitFlash > 0) {
        pTintColor = '#ffffff';
        pTintAlpha = 0.52;
      } else if (plant.blueFire) {
        pTintColor = '#38bdf8';
        pTintAlpha = 0.45;
      } else if (plant.asleep) {
        pTintColor = '#1e293b';
        pTintAlpha = 0.34;
      }
      const pSw = sprite.naturalWidth || 256;
      const pSh = sprite.naturalHeight || 256;
      if (plant.def.isArmor && plant.game) {
        // 南瓜头套在植物外围时：下沉贴地并仅在前层绘制下半笑脸护壳，让内部植物探出南瓜口清晰可见！
        const tile = plant.game.getTile(plant.row, plant.col);
        const hasInner = !!(tile && tile.plant && !tile.plant.dead);
        if (hasInner) {
          const cutTop = Math.floor(pSh * 0.40);
          drawTintedSprite(ctx, sprite, 0, cutTop, pSw, pSh - cutTop, -sz * 0.56, -sz * 0.50 + 10, sz * 1.12, sz * 0.60, pTintColor, pTintAlpha);
        } else {
          drawTintedSprite(ctx, sprite, 0, 0, pSw, pSh, -sz * 0.54, -sz * 0.90 + 10, sz * 1.08, sz * 0.90, pTintColor, pTintAlpha);
        }
      } else {
        drawTintedSprite(ctx, sprite, 0, 0, pSw, pSh, -sz * 0.5, -sz, sz, sz, pTintColor, pTintAlpha);
      }

      // 向日葵产光前花盘柔和金光提亮（原版 PvZ1 脸部泛金预告）
      if (plant.sunCharge > 0.85 && !plant.asleep) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fgSun = ctx.createRadialGradient(0, -sz * 0.62, 2, 0, -sz * 0.62, sz * 0.34);
        fgSun.addColorStop(0, 'rgba(255, 245, 160, 0.42)');
        fgSun.addColorStop(1, 'rgba(255, 220, 60, 0)');
        ctx.fillStyle = fgSun;
        ctx.beginPath();
        ctx.arc(0, -sz * 0.62, sz * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 射手开火瞬间炮口柔和气环（强化射击弹性反馈）
      if (isShooter && recoil > 0.28) {
        ctx.save();
        ctx.strokeStyle = plant.type === 'snowpea' ? `rgba(165, 243, 252, ${recoil * 0.65})` : `rgba(216, 255, 133, ${recoil * 0.65})`;
        ctx.lineWidth = 2.4;
        const puffR = 6 + (1 - recoil) * 10;
        ctx.beginPath();
        ctx.ellipse(sz * 0.34, -sz * 0.6, puffR * 0.48, puffR, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 大嘴花咀嚼态闭嘴鼓腮叠层（一眼区分「张嘴待机」与「鼓腮咀嚼」！）
      if (plant.chewing && (plant.type === 'chomper' || plant.type === 'chompernut' || plant.type === 'cherry_chomper' || plant.type === 'ice_chomper')) {
        const bulge = 1 + Math.sin(time * 11 + plant.animOffset) * 0.11;
        ctx.save();
        ctx.translate(sz * 0.14, -sz * 0.58);
        ctx.scale(bulge, 1 / Math.sqrt(bulge));
        const jawCol = plant.type === 'ice_chomper' ? '#74c0fc' : plant.type === 'cherry_chomper' ? '#e03131' : '#8e24aa';
        const jawDark = plant.type === 'ice_chomper' ? '#1971c2' : plant.type === 'cherry_chomper' ? '#7a1111' : '#4a148c';
        ctx.fillStyle = jawCol;
        ctx.strokeStyle = jawDark;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, sz * 0.26, sz * 0.20, -0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 紧闭锯齿唇缝
        ctx.strokeStyle = '#fff0f6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-sz * 0.18, 1);
        ctx.lineTo(-sz * 0.09, -3.5);
        ctx.lineTo(0, 2.5);
        ctx.lineTo(sz * 0.10, -3);
        ctx.lineTo(sz * 0.19, 1);
        ctx.stroke();
        // 高光
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.ellipse(-sz * 0.05, -sz * 0.08, sz * 0.10, sz * 0.045, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 原版 PvZ1 坚果/高坚果/南瓜头/护盾藤蔓 3 阶段破损裂纹与委屈泪滴贴花
      const isDegradeWall = plant.type === 'wallnut' || plant.type === 'tallnut' || plant.type === 'primal_wallnut' ||
        plant.type === 'endurian' || plant.type === 'obsidian_tallnut' || plant.type === 'pumpkin' ||
        plant.type === 'sun_pumpkin' || plant.type === 'emperor_pumpkin' || plant.type === 'explode_o_vine';
      if (isDegradeWall) {
        const hpRatio = plant.hp / plant.maxHp;
        if (hpRatio < 0.66) {
          ctx.strokeStyle = '#361a06';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-sz * 0.18, -sz * 0.72);
          ctx.lineTo(-sz * 0.06, -sz * 0.58);
          ctx.lineTo(-sz * 0.12, -sz * 0.44);
          ctx.stroke();
        }
        if (hpRatio < 0.33) {
          ctx.strokeStyle = '#291203';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(sz * 0.18, -sz * 0.68);
          ctx.lineTo(sz * 0.06, -sz * 0.52);
          ctx.lineTo(sz * 0.14, -sz * 0.36);
          ctx.moveTo(-sz * 0.06, -sz * 0.58);
          ctx.lineTo(sz * 0.02, -sz * 0.48);
          ctx.stroke();
          if (!plant.def.isArmor) {
            // 原版坚果/高坚果濒死八字委屈眉 + 晶莹泪滴
            const browY = (plant.type === 'tallnut' || plant.type === 'obsidian_tallnut') ? -sz * 0.68 : -sz * 0.60;
            ctx.strokeStyle = '#3b1c07';
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-sz * 0.17, browY + 3);
            ctx.lineTo(-sz * 0.06, browY - 3);
            ctx.moveTo(sz * 0.17, browY + 3);
            ctx.lineTo(sz * 0.06, browY - 3);
            ctx.stroke();

            const tearDrop = ((time * 1.4 + plant.animOffset) % 1) * sz * 0.12;
            ctx.fillStyle = '#74c0fc';
            ctx.beginPath();
            ctx.arc(-sz * 0.13, -sz * 0.48 + tearDrop, 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(231, 245, 255, 0.85)';
            ctx.beginPath();
            ctx.arc(sz * 0.11, browY + 12, 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 能量豆坚果/南瓜精钢护甲光环
      if (plant.armored) {
        ctx.strokeStyle = 'rgba(200, 245, 255, 0.88)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, -sz * 0.45, sz * 0.38, sz * 0.44, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 原版 PvZ1 土豆雷就绪红色呼吸信号灯（附近有僵尸靠近时闪烁加速！）
      if ((plant.type === 'potatomine' || plant.type === 'sunpotatomine' || plant.type === 'primal_potatomine' || plant.type === 'nuke_potatomine') && plant.armed) {
        const nearZ = plant.game && plant.game.zombies.some((z) => !z.dead && !z.charred && !z.hypnotized && z.row === plant.row && Math.abs(z.x - plant.x) < 220);
        const blinkFreq = nearZ ? 16 : 5.5;
        const glowOn = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * blinkFreq + plant.animOffset));
        const lampY = -sz * 0.86;
        const lampColor = plant.type === 'sunpotatomine' ? 'rgba(255, 224, 102,' : 'rgba(255, 65, 54,';
        const lg = ctx.createRadialGradient(0, lampY, 1, 0, lampY, 14 * glowOn);
        lg.addColorStop(0, `${lampColor} ${glowOn.toFixed(2)})`);
        lg.addColorStop(1, `${lampColor} 0)`);
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(0, lampY, 14 * glowOn, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = plant.type === 'sunpotatomine' ? '#fff3bf' : '#ff6b6b';
        ctx.beginPath();
        ctx.arc(0, lampY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 梯子僵尸架在坚果/高坚果/南瓜头右侧的银色金属爬梯！
      if (plant.hasLadder) {
        ctx.save();
        ctx.translate(sz * 0.24, -sz * 0.38);
        ctx.rotate(-0.42);
        ctx.strokeStyle = '#495057';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-9, -34); ctx.lineTo(-9, 32);
        ctx.moveTo(9, -34); ctx.lineTo(9, 32);
        ctx.stroke();
        ctx.strokeStyle = '#f1f3f5';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-9, -34); ctx.lineTo(-9, 32);
        ctx.moveTo(9, -34); ctx.lineTo(9, 32);
        ctx.stroke();
        for (let ry = -26; ry <= 24; ry += 10) {
          ctx.strokeStyle = '#dee2e6';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(-8, ry); ctx.lineTo(8, ry);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();

      // 大嘴花咀嚼倒计时圆环 / 磁力菇浮空吸取金属 + 消化圆环 / 玉米加农炮装填进度环与就绪徽章
      if (plant.type === 'chomper' && plant.chewing) {
        drawRadialProgress(ctx, 22, -26, 12, 1 - plant.chewTimer / plant.def.chewTime, '#da77f2');
      } else if ((plant.type === 'magnetshroom' || plant.type === 'gold_magnet') && plant.stolenItem) {
        drawRadialProgress(ctx, 22, -28, 12, 1 - plant.digestTimer / plant.def.digestTime, '#74c0fc');
        // 原版 PvZ1 磁力菇浮空吸附金属物 + 电磁光环！
        ctx.save();
        const floatY = -56 * depthScale + Math.sin(time * 6.5 + plant.animOffset) * 4;
        const mPulse = 0.55 + 0.45 * Math.sin(time * 10);
        ctx.strokeStyle = `rgba(116, 192, 252, ${mPulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, floatY, 22, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.translate(0, floatY);
        ctx.rotate(Math.sin(time * 3.5) * 0.16);
        const item = plant.stolenItem;
        const spBucket = window.PVZ.WorldArt.getSprite('rig_bucket');
        const spDoor = window.PVZ.WorldArt.getSprite('rig_screendoor');
        if (item === 'bucket' && spBucket) {
          ctx.drawImage(spBucket, -16, -18, 32, 36);
        } else if (item === 'door' && spDoor) {
          ctx.drawImage(spDoor, -13, -22, 26, 44);
        } else if (item === 'helmet') {
          ctx.fillStyle = '#c92a2a';
          ctx.strokeStyle = '#3b0808';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 2, 13, Math.PI * 0.9, Math.PI * 2.1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8f9fa';
          ctx.fillRect(-11, -2, 22, 3.5);
        } else if (item === 'ladder') {
          ctx.strokeStyle = '#adb5bd';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-7, -14); ctx.lineTo(-7, 14);
          ctx.moveTo(7, -14); ctx.lineTo(7, 14);
          for (let ry = -10; ry <= 10; ry += 6) {
            ctx.moveTo(-7, ry); ctx.lineTo(7, ry);
          }
          ctx.stroke();
        } else {
          // 矿工十字镐或其他金属物件
          ctx.strokeStyle = '#8d5524';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-10, 10); ctx.lineTo(8, -8);
          ctx.stroke();
          ctx.strokeStyle = '#ced4da';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(6, -6, 10, -Math.PI * 0.9, Math.PI * 0.1);
          ctx.stroke();
        }
        ctx.restore();
      } else if (plant.type === 'cobcannon') {
        if (!plant.cobReady) {
          drawRadialProgress(ctx, 0, -40, 15, 1 - plant.cobReloadTimer / plant.def.reloadTime, '#ffd43b');
        } else {
          const bob = Math.sin(time * 6) * 3;
          ctx.fillStyle = 'rgba(224, 49, 49, 0.92)';
          ctx.strokeStyle = '#ffe066';
          ctx.lineWidth = 2;
          roundedRect(ctx, -28, -56 + bob, 56, 20, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fff9db';
          ctx.font = '900 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('🎯 可发射', 0, -42 + bob);
        }
      }
    } else {
      const baseFieldScale = 1.12 * depthScale;
      const scale = (plant.scale || 1) * baseFieldScale;
      ctx.save();
      ctx.scale((scale / breathe) * (1 - recoil * 0.14), scale * breathe * (1 + recoil * 0.08));
      this.drawPlantBody(ctx, plant.type, time + plant.animOffset, plant);
      if (plant.hitFlash > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath();
        ctx.arc(0, -10, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (plant.asleep) {
      // 原版 PvZ1 日间沉睡蘑菇三段错峰飘浮 z-Z-Z 气泡轨迹
      ctx.save();
      ctx.textAlign = 'center';
      for (let zi = 0; zi < 3; zi++) {
        const prog = ((time * 0.58 + zi * 0.33 + plant.animOffset * 0.1) % 1);
        const alpha = prog < 0.2 ? (prog / 0.2) : (1 - (prog - 0.2) / 0.8);
        const zx = 12 + prog * 18 + Math.sin(prog * 6 + zi) * 3.5;
        const zy = -16 - prog * 36;
        const fontSize = Math.round(10 + prog * 8);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.font = `900 ${fontSize}px sans-serif`;
        ctx.fillStyle = '#e7f5ff';
        ctx.strokeStyle = '#364fc7';
        ctx.lineWidth = 2.8;
        const ch = prog < 0.35 ? 'z' : 'Z';
        ctx.strokeText(ch, zx, zy);
        ctx.fillText(ch, zx, zy);
      }
      ctx.restore();
    }

    if (plant.hp < plant.maxHp && !plant.def.instant && plant.type !== 'gravebuster') {
      const pct = Math.max(0, plant.hp / plant.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.62)';
      ctx.fillRect(-24, 34, 48, 5.5);
      ctx.fillStyle = pct > 0.5 ? '#74d62e' : pct > 0.25 ? '#fcc419' : '#fa5252';
      ctx.fillRect(-23, 35, 46 * pct, 3.5);
    }
    ctx.restore();
  };

  Renderer.drawPlantPortrait = function (ctx, type, x, y, scale, time) {
    const sprite = window.PVZ.WorldArt.getSprite(`plant_${type}`);
    if (sprite) {
      const sz = 78 * scale;
      ctx.save();
      ctx.translate(x, y);
      ctx.drawImage(sprite, -sz * 0.5, -sz * 0.54, sz, sz);
      ctx.restore();
      return;
    }
    ctx.save();
    const yOff = type === 'spikeweed' ? -12 * scale : type === 'lilypad' ? -10 * scale : type === 'tallnut' ? 4 * scale : 0;
    ctx.translate(x, y + yOff);
    ctx.scale(scale, scale);
    this.drawPlantBody(ctx, type, time, {
      armed: true, grown: true, hp: 1000, maxHp: 1000,
      blueFire: false, armored: false, chewing: false, asleep: false, swell: 0
    });
    ctx.restore();
  };

  Renderer.drawPlantBody = function (ctx, type, t, state = {}) {
    const sway = Math.sin(t * 2.8) * 3.2;
    const blink = (t % 4.2) > 4.02;

    switch (type) {
      case 'sunflower':
      case 'twinsunflower': {
        const isTwin = type === 'twinsunflower';
        drawBaseLeaves(ctx, '#3b941e', '#245e10');
        const heads = isTwin
          ? [{ x: -12 + sway * 0.7, y: -15, sc: 0.78 }, { x: 12 + sway * 0.8, y: -11, sc: 0.78 }]
          : [{ x: sway, y: -14, sc: 1.0 }];

        heads.forEach((h, idx) => {
          ctx.strokeStyle = '#2d7a16';
          ctx.lineWidth = isTwin ? 6 : 8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 24);
          ctx.quadraticCurveTo(h.x * 0.5, 6, h.x, h.y + 4);
          ctx.stroke();

          ctx.save();
          ctx.translate(h.x, h.y);
          const glowBoost = (state.sunCharge > 0.85 ? 1.1 : 1) * h.sc;
          ctx.scale(glowBoost, glowBoost);
          // 双层立体花瓣（后层暖橙金 + 前层亮日光黄）
          for (let i = 0; i < 12; i++) {
            ctx.save();
            ctx.rotate((i * Math.PI * 2) / 12 + 0.26 + Math.sin(t * 2 + idx) * 0.05);
            ctx.fillStyle = '#e67700';
            ctx.strokeStyle = '#7a3b03';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.ellipse(0, -21, 7.2, 10.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          for (let i = 0; i < 12; i++) {
            ctx.save();
            ctx.rotate((i * Math.PI * 2) / 12 + Math.sin(t * 2 + idx) * 0.06);
            const pg = ctx.createLinearGradient(0, -32, 0, -10);
            pg.addColorStop(0, '#fff3bf');
            pg.addColorStop(0.45, '#ffd43b');
            pg.addColorStop(1, '#f08c00');
            ctx.fillStyle = pg;
            ctx.strokeStyle = '#9c5a04';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(0, -20.5, 7.6, 11.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          const faceGrad = ctx.createRadialGradient(-5, -6, 2, 0, 0, 17.5);
          faceGrad.addColorStop(0, '#b86d28');
          faceGrad.addColorStop(0.55, '#8a4814');
          faceGrad.addColorStop(1, '#4f2406');
          ctx.fillStyle = faceGrad;
          ctx.strokeStyle = '#361904';
          ctx.lineWidth = 2.3;
          ctx.beginPath();
          ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // 花盘高光
          ctx.fillStyle = 'rgba(255, 228, 170, 0.25)';
          ctx.beginPath();
          ctx.ellipse(-5, -8, 6.5, 3, -0.4, 0, Math.PI * 2);
          ctx.fill();
          drawCuteFace(ctx, 0, 0, blink, true);
          ctx.restore();
        });
        break;
      }

      case 'peashooter':
      case 'snowpea':
      case 'repeater':
      case 'gatlingpea': {
        const isSnow = type === 'snowpea';
        const isRep = type === 'repeater';
        const isGat = type === 'gatlingpea';
        const bodyLight = isSnow ? '#9be8ff' : isGat ? '#86e840' : isRep ? '#7be33b' : '#94eb49';
        const bodyDark = isSnow ? '#2d93c4' : isGat ? '#347d12' : isRep ? '#3b8c14' : '#4ca61b';
        const strokeCol = isSnow ? '#144c6b' : '#1e4d09';

        drawBaseLeaves(ctx, bodyDark, strokeCol);
        ctx.strokeStyle = bodyDark;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 24);
        ctx.quadraticCurveTo(sway * 0.6, 5, sway, -12);
        ctx.stroke();

        ctx.save();
        ctx.translate(sway, -15);
        if (isSnow) {
          ctx.fillStyle = '#d0f5ff';
          ctx.strokeStyle = '#247ba0';
          ctx.lineWidth = 1.8;
          for (let i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.moveTo(-14, i * 6);
            ctx.lineTo(-27, i * 11 - 4);
            ctx.lineTo(-17, i * 6 + 6);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        } else if (isRep || isGat) {
          ctx.fillStyle = '#4fa81e';
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 1.8;
          for (let i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.ellipse(-20, i * 8, 9, 4, i * 0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = '#5ab825';
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(-18, -4, 9, 5, -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        const hGrad = ctx.createRadialGradient(-5, -8, 2, 0, 0, 20);
        hGrad.addColorStop(0, '#f2ffba');
        hGrad.addColorStop(0.28, bodyLight);
        hGrad.addColorStop(0.75, bodyDark);
        hGrad.addColorStop(1, strokeCol);
        ctx.fillStyle = hGrad;
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.arc(0, 0, 17.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 顶部清透反光月牙
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.beginPath();
        ctx.ellipse(-6, -9, 6.5, 3.2, -0.45, 0, Math.PI * 2);
        ctx.fill();

        // 炮口（机枪射手为四管重炮！）
        if (isGat) {
          ctx.fillStyle = '#495057';
          ctx.strokeStyle = '#212529';
          roundedRect(ctx, 10, -10, 20, 20, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#14171a';
          [-5, 5].forEach((by) => {
            ctx.beginPath();
            ctx.arc(26, by, 3.2, 0, Math.PI * 2);
            ctx.fill();
          });
        } else {
          ctx.fillStyle = hGrad;
          roundedRect(ctx, 10, -8, 17, 16, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isSnow ? '#13425c' : '#1b3d08';
          ctx.beginPath();
          ctx.ellipse(25, 0, 3.8, 6.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // 机枪射手军绿色头盔
        if (isGat) {
          ctx.fillStyle = '#4f6d2f';
          ctx.strokeStyle = '#213310';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, -5, 18.5, Math.PI * 0.92, Math.PI * 2.08);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#d9a441';
          ctx.fillRect(-15, -7, 30, 4);
        }

        // 眼睛与凶眉
        ctx.fillStyle = '#111';
        if (blink) {
          ctx.fillRect(2, -5, 6, 2);
        } else {
          ctx.beginPath();
          ctx.arc(5, -4, 3.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(6.2, -5.2, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
        if (isRep || isGat) {
          ctx.strokeStyle = '#193d07';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(10, -7);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }

      case 'wallnut':
      case 'tallnut': {
        const isTall = type === 'tallnut';
        const hpRatio = state.maxHp ? state.hp / state.maxHp : 1;
        const grad = ctx.createRadialGradient(-8, -14, 4, 0, 0, isTall ? 38 : 30);
        grad.addColorStop(0, '#e3b276');
        grad.addColorStop(0.65, '#b87c3e');
        grad.addColorStop(1, '#7a4b1e');

        ctx.fillStyle = grad;
        ctx.strokeStyle = '#47280d';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(0, isTall ? -6 : 2, isTall ? 23 : 24, isTall ? 36 : 28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 坚果表皮光泽与木纹斑点
        ctx.fillStyle = 'rgba(255, 236, 200, 0.28)';
        ctx.beginPath();
        ctx.ellipse(-9, isTall ? -22 : -11, 6.5, 11, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(72, 38, 12, 0.16)';
        ctx.beginPath();
        ctx.arc(12, 12, 4.5, 0, Math.PI * 2);
        ctx.arc(-13, 14, 3.2, 0, Math.PI * 2);
        ctx.fill();

        if (state.armored) {
          ctx.strokeStyle = isTall ? '#a5f3fc' : '#e9ecef';
          ctx.fillStyle = isTall ? 'rgba(125, 211, 252, 0.42)' : 'rgba(173, 181, 189, 0.5)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse(0, isTall ? -6 : 2, isTall ? 25 : 26, isTall ? 38 : 30, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        if (hpRatio < 0.66) {
          ctx.strokeStyle = '#3d220a';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-14, -22);
          ctx.lineTo(-6, -12);
          ctx.lineTo(-10, -3);
          ctx.stroke();
        }
        if (hpRatio < 0.33) {
          ctx.beginPath();
          ctx.moveTo(14, -18);
          ctx.lineTo(7, -6);
          ctx.lineTo(12, 6);
          ctx.moveTo(-16, 10);
          ctx.lineTo(-6, 15);
          ctx.stroke();
        }

        const eyeY = isTall ? -14 : -3;
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#2b1606';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(-7, eyeY, 5, 6, 0, 0, Math.PI * 2);
        ctx.ellipse(7, eyeY, 5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1b1109';
        ctx.beginPath();
        ctx.arc(-6, eyeY, 2.5, 0, Math.PI * 2);
        ctx.arc(8, eyeY, 2.5, 0, Math.PI * 2);
        ctx.fill();

        if (isTall) {
          // 坚毅粗眉
          ctx.strokeStyle = '#3b1f09';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(-13, eyeY - 7);
          ctx.lineTo(-1, eyeY - 5);
          ctx.moveTo(13, eyeY - 7);
          ctx.lineTo(1, eyeY - 5);
          ctx.stroke();
        }

        const mouthY = isTall ? 2 : 9;
        ctx.strokeStyle = '#3b1f09';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        if (hpRatio > 0.66) {
          if (isTall) {
            ctx.moveTo(-7, mouthY);
            ctx.lineTo(7, mouthY);
          } else {
            ctx.arc(0, mouthY, 7, 0.15 * Math.PI, 0.85 * Math.PI);
          }
        } else if (hpRatio > 0.33) {
          ctx.moveTo(-7, mouthY + 2);
          ctx.lineTo(7, mouthY + 2);
        } else {
          ctx.arc(0, mouthY + 7, 6, 1.15 * Math.PI, 1.85 * Math.PI);
          ctx.fillStyle = '#74c0fc';
          ctx.fillRect(-10, eyeY + 5, 3, 7);
        }
        ctx.stroke();
        break;
      }

      case 'squash': {
        // 怒气冲天绿色窝瓜
        const sg = ctx.createRadialGradient(-6, -8, 3, 0, 4, 28);
        sg.addColorStop(0, '#c0eb75');
        sg.addColorStop(0.6, '#74b816');
        sg.addColorStop(1, '#376b0a');
        ctx.fillStyle = sg;
        ctx.strokeStyle = '#1e3f05';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -25);
        ctx.bezierCurveTo(16, -24, 24, 2, 22, 19);
        ctx.quadraticCurveTo(0, 29, -22, 19);
        ctx.bezierCurveTo(-24, 2, -16, -24, 0, -25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 瓜蒂
        ctx.strokeStyle = '#4d2c0b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.quadraticCurveTo(3, -32, 9, -30);
        ctx.stroke();

        // 凶狠斜眼与怒眉
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-6, 0, 4.5, 0, Math.PI * 2);
        ctx.arc(7, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(-4.5, 0, 2.2, 0, Math.PI * 2);
        ctx.arc(8.5, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1a3304';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-13, -7);
        ctx.lineTo(-1, -3);
        ctx.moveTo(14, -7);
        ctx.lineTo(2, -3);
        ctx.stroke();
        // 紧抿怒嘴
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-7, 11);
        ctx.lineTo(7, 9);
        ctx.stroke();
        break;
      }

      case 'melonpult':
      case 'wintermelon': {
        const isIce = type === 'wintermelon';
        // 底座宽叶片
        drawBaseLeaves(ctx, isIce ? '#339af0' : '#37b24d', isIce ? '#1864ab' : '#1b5e20');
        // 投石机木/藤臂
        ctx.strokeStyle = isIce ? '#74c0fc' : '#5c940d';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-14, 14);
        ctx.quadraticCurveTo(-24, -10, -10, -22);
        ctx.stroke();

        // 篮筐里的大西瓜/冰瓜
        const mg = ctx.createRadialGradient(-12, -26, 2, -9, -22, 15);
        if (isIce) {
          mg.addColorStop(0, '#e7f5ff');
          mg.addColorStop(0.55, '#4dabf7');
          mg.addColorStop(1, '#1971c2');
        } else {
          mg.addColorStop(0, '#a9e34b');
          mg.addColorStop(0.6, '#2f9e44');
          mg.addColorStop(1, '#14521f');
        }
        ctx.fillStyle = mg;
        ctx.strokeStyle = isIce ? '#1864ab' : '#103b17';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(-9, -22, 13, 10, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 植物本体底座脸
        const bg = ctx.createRadialGradient(2, 2, 3, 4, 8, 22);
        bg.addColorStop(0, isIce ? '#a5d8ff' : '#8ce959');
        bg.addColorStop(1, isIce ? '#228be6' : '#2b8a3e');
        ctx.fillStyle = bg;
        ctx.strokeStyle = isIce ? '#1864ab' : '#144d1f';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(4, 10, 21, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 冰晶王冠（冰瓜专属）
        if (isIce) {
          ctx.fillStyle = '#e7f5ff';
          ctx.beginPath();
          ctx.moveTo(0, -5);
          ctx.lineTo(5, -16);
          ctx.lineTo(10, -5);
          ctx.lineTo(15, -14);
          ctx.lineTo(18, -3);
          ctx.closePath();
          ctx.fill();
        }
        drawCuteFace(ctx, 8, 10, blink, true, 0.9);
        break;
      }

      case 'gravebuster': {
        // 岩石树皮状暗黑吞噬者
        const gg = ctx.createRadialGradient(-6, -8, 4, 0, 0, 28);
        gg.addColorStop(0, '#5c546e');
        gg.addColorStop(0.65, '#3b3547');
        gg.addColorStop(1, '#1e1b26');
        ctx.fillStyle = gg;
        ctx.strokeStyle = '#110f17';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-24, 22);
        ctx.lineTo(-22, -14);
        ctx.lineTo(-12, -26);
        ctx.lineTo(0, -18);
        ctx.lineTo(12, -28);
        ctx.lineTo(22, -14);
        ctx.lineTo(24, 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 发光绿眼与锯齿嘴
        ctx.fillStyle = '#94d82d';
        ctx.beginPath();
        ctx.arc(-8, -4, 4.2, 0, Math.PI * 2);
        ctx.arc(8, -4, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d8f5a2';
        ctx.fillRect(-13, 8, 26, 6);
        break;
      }

      case 'potatomine': {
        const armed = state.armed !== false;
        ctx.fillStyle = '#6e472b';
        ctx.strokeStyle = '#3d2412';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 22, 26, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (!armed) {
          ctx.fillStyle = '#b5895a';
          ctx.beginPath();
          ctx.arc(0, 16, 12, Math.PI, 0);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#3d2412';
          ctx.beginPath();
          ctx.moveTo(0, 4);
          ctx.lineTo(0, -6);
          ctx.stroke();
          ctx.fillStyle = '#868e96';
          ctx.beginPath();
          ctx.arc(0, -8, 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const grad = ctx.createRadialGradient(-5, 0, 3, 0, 8, 22);
          grad.addColorStop(0, '#e3b886');
          grad.addColorStop(1, '#9c6a38');
          ctx.fillStyle = grad;
          ctx.strokeStyle = '#4a2b10';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(0, 8, 20, 17, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = '#4a2b10';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(0, -9);
          ctx.lineTo(0, -21);
          ctx.stroke();
          const flash = Math.sin(t * 10) > 0;
          ctx.fillStyle = flash ? '#ff2a2a' : '#8a1111';
          ctx.beginPath();
          ctx.arc(0, -23, 5.5, 0, Math.PI * 2);
          ctx.fill();
          if (flash) {
            ctx.fillStyle = 'rgba(255, 60, 40, 0.35)';
            ctx.beginPath();
            ctx.arc(0, -23, 12, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(-6, 5, 4.2, 0, Math.PI * 2);
          ctx.arc(6, 5, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#111';
          ctx.beginPath();
          ctx.arc(-5.5, 5, 2, 0, Math.PI * 2);
          ctx.arc(6.5, 5, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillRect(-3, 12, 6, 4);
        }
        break;
      }

      case 'cherrybomb': {
        const swell = 1 + (state.swell || 0) * 0.45;
        ctx.scale(swell, swell);
        ctx.strokeStyle = '#2f7a18';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.quadraticCurveTo(-2, -28, 2, -26);
        ctx.quadraticCurveTo(10, -24, 15, 2);
        ctx.stroke();
        ctx.fillStyle = '#51cf66';
        ctx.beginPath();
        ctx.ellipse(8, -24, 11, 5, -0.4, 0, Math.PI * 2);
        ctx.fill();
        [-13, 13].forEach((cx, idx) => {
          const cy = idx === 0 ? 8 : 11;
          const cg = ctx.createRadialGradient(cx - 4, cy - 5, 2, cx, cy, 16);
          cg.addColorStop(0, '#ff6b6b');
          cg.addColorStop(0.6, '#d62828');
          cg.addColorStop(1, '#7a0c0c');
          ctx.fillStyle = cg;
          ctx.strokeStyle = '#400606';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(cx, cy, 14.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#1a0202';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(cx - 7, cy - 5);
          ctx.lineTo(cx - 1, cy - 2);
          ctx.moveTo(cx + 7, cy - 5);
          ctx.lineTo(cx + 1, cy - 2);
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.fillRect(cx - 6, cy + 4, 12, 4);
        });
        break;
      }

      case 'chomper': {
        drawBaseLeaves(ctx, '#388c1a', '#1b4a0a');
        ctx.strokeStyle = '#2e7a14';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(0, 24);
        ctx.quadraticCurveTo(-6, 4, sway * 0.6, -12);
        ctx.stroke();
        ctx.save();
        ctx.translate(sway * 0.6, -14);
        const chewing = state.chewing;
        const chewScale = chewing ? 1 + Math.sin(t * 9) * 0.1 : 1;
        ctx.scale(chewScale, 2 - chewScale);
        const pg = ctx.createRadialGradient(-4, -6, 3, 0, 0, 24);
        pg.addColorStop(0, '#c77dff');
        pg.addColorStop(0.6, '#7b2cbf');
        pg.addColorStop(1, '#3c096c');
        ctx.fillStyle = pg;
        ctx.strokeStyle = '#240046';
        ctx.lineWidth = 2.4;
        if (chewing) {
          ctx.beginPath();
          ctx.ellipse(2, 0, 22, 18, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#ff9ebb';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(8, 2);
          ctx.lineTo(22, 0);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, 21, 0.25 * Math.PI, 1.75 * Math.PI);
          ctx.lineTo(4, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fff';
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(7 + i * 5, -12 + i * 2);
            ctx.lineTo(10 + i * 5, -4 + i * 2);
            ctx.lineTo(13 + i * 5, -11 + i * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(7 + i * 5, 12 - i * 2);
            ctx.lineTo(10 + i * 5, 4 - i * 2);
            ctx.lineTo(13 + i * 5, 11 - i * 2);
            ctx.fill();
          }
        }
        ctx.fillStyle = '#f3d9fa';
        [-14, -4, 6].forEach((sy) => {
          ctx.beginPath();
          ctx.moveTo(-18, sy);
          ctx.lineTo(-28, sy - 3);
          ctx.lineTo(-19, sy + 5);
          ctx.fill();
        });
        ctx.restore();
        break;
      }

      case 'torchwood': {
        const blue = state.blueFire;
        const tg = ctx.createLinearGradient(-20, 0, 20, 0);
        tg.addColorStop(0, '#8d5524');
        tg.addColorStop(0.5, '#6b3e19');
        tg.addColorStop(1, '#47260d');
        ctx.fillStyle = tg;
        ctx.strokeStyle = '#2b1506';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-22, 24);
        ctx.lineTo(-18, -10);
        ctx.lineTo(18, -10);
        ctx.lineTo(22, 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        const flicker = Math.sin(t * 14) * 4;
        const fColors = blue ? ['#a5f3fc', '#38bdf8', '#1d4ed8'] : ['#fff3bf', '#ff922b', '#e03131'];
        for (let layer = 2; layer >= 0; layer--) {
          const s = 1 - layer * 0.24;
          ctx.fillStyle = fColors[2 - layer];
          ctx.beginPath();
          ctx.moveTo(-18 * s, -8);
          ctx.quadraticCurveTo(-16 * s, -32 * s, flicker * 0.6, -42 * s - layer * 2);
          ctx.quadraticCurveTo(16 * s, -32 * s, 18 * s, -8);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = blue ? '#e0f2fe' : '#ffe066';
        ctx.beginPath();
        ctx.ellipse(-7, 2, 4, 3, 0.2, 0, Math.PI * 2);
        ctx.ellipse(7, 2, 4, 3, -0.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'threepeater': {
        drawBaseLeaves(ctx, '#3b941e', '#1f4f0e');
        const heads = [
          { dx: -4, dy: -26, ang: -0.22 },
          { dx: 4, dy: -11, ang: 0 },
          { dx: -2, dy: 5, ang: 0.2 }
        ];
        heads.forEach((h, idx) => {
          const hs = Math.sin(t * 3 + idx * 1.4) * 2.5;
          ctx.strokeStyle = '#388e1b';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(0, 22);
          ctx.quadraticCurveTo(h.dx - 8, (22 + h.dy) * 0.5, h.dx + hs, h.dy);
          ctx.stroke();
          ctx.save();
          ctx.translate(h.dx + hs, h.dy);
          ctx.rotate(h.ang);
          ctx.fillStyle = '#82e03c';
          ctx.strokeStyle = '#1f4f0e';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillRect(8, -5, 11, 10);
          ctx.strokeRect(8, -5, 11, 10);
          ctx.fillStyle = '#111';
          ctx.beginPath();
          ctx.arc(3, -3, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        break;
      }

      case 'spikeweed': {
        ctx.fillStyle = '#5c6b49';
        ctx.strokeStyle = '#2a331f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 18, 30, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        [-20, -10, 0, 10, 20].forEach((sx, idx) => {
          const sh = idx % 2 === 0 ? 15 : 20;
          ctx.fillStyle = '#ced4da';
          ctx.strokeStyle = '#2b3035';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(sx - 5, 18);
          ctx.lineTo(sx, 18 - sh);
          ctx.lineTo(sx + 5, 18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
        ctx.fillStyle = '#fff';
        ctx.fillRect(-9, 14, 5, 4);
        ctx.fillRect(4, 14, 5, 4);
        ctx.fillStyle = '#111';
        ctx.fillRect(-7, 15, 2.5, 2.5);
        ctx.fillRect(6, 15, 2.5, 2.5);
        break;
      }

      case 'jalapeno': {
        const swell = 1 + (state.swell || 0) * 0.35;
        ctx.scale(swell, swell);
        const jg = ctx.createLinearGradient(-12, -24, 12, 24);
        jg.addColorStop(0, '#ff6b6b');
        jg.addColorStop(0.5, '#e03131');
        jg.addColorStop(1, '#9c1212');
        ctx.fillStyle = jg;
        ctx.strokeStyle = '#4a0606';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-4, -22);
        ctx.quadraticCurveTo(16, -20, 14, 4);
        ctx.quadraticCurveTo(10, 26, -6, 26);
        ctx.quadraticCurveTo(-18, 12, -12, -16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#2f9e44';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-2, -21);
        ctx.quadraticCurveTo(2, -32, 10, -30);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-4, -4, 4, 0, Math.PI * 2);
        ctx.arc(6, -4, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(-3, -4, 1.8, 0, Math.PI * 2);
        ctx.arc(7, -4, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(-6, 6, 13, 6);
        ctx.strokeStyle = '#330505';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-6, 6, 13, 6);
        break;
      }

      case 'puffshroom': {
        ctx.fillStyle = '#e5dbff';
        ctx.strokeStyle = '#49307a';
        ctx.lineWidth = 2;
        roundedRect(ctx, -10, 0, 20, 22, 7);
        ctx.fill();
        ctx.stroke();
        const mg = ctx.createRadialGradient(-4, -10, 2, 0, -4, 22);
        mg.addColorStop(0, '#d0bfff');
        mg.addColorStop(1, '#7950f2');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.ellipse(0, -4, 20, 13, 0, Math.PI, 0);
        ctx.quadraticCurveTo(0, 4, -20, -4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f3f0ff';
        ctx.beginPath();
        ctx.arc(-9, -9, 3, 0, Math.PI * 2);
        ctx.arc(8, -10, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5f3dc4';
        ctx.beginPath();
        ctx.arc(10, 11, 4.5, 0, Math.PI * 2);
        ctx.fill();
        if (state.asleep) {
          ctx.strokeStyle = '#2b1b4d';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-6, 9);
          ctx.lineTo(-1, 9);
          ctx.moveTo(2, 9);
          ctx.lineTo(7, 9);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#111';
          ctx.beginPath();
          ctx.arc(-3, 8, 2.3, 0, Math.PI * 2);
          ctx.arc(4, 8, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'sunshroom': {
        const grown = state.grown !== false;
        const sc = grown ? 1.08 : 0.72;
        ctx.scale(sc, sc);
        ctx.fillStyle = '#fff3bf';
        ctx.strokeStyle = '#8c5a08';
        ctx.lineWidth = 2;
        roundedRect(ctx, -11, 0, 22, 22, 7);
        ctx.fill();
        ctx.stroke();
        const sg = ctx.createRadialGradient(-4, -10, 2, 0, -4, 23);
        sg.addColorStop(0, '#fff08a');
        sg.addColorStop(1, '#f08c00');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.ellipse(0, -4, 22, 15, 0, Math.PI, 0);
        ctx.quadraticCurveTo(0, 4, -22, -4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff9db';
        ctx.beginPath();
        ctx.arc(-8, -10, 3.5, 0, Math.PI * 2);
        ctx.arc(8, -10, 3, 0, Math.PI * 2);
        ctx.fill();
        if (state.asleep) {
          ctx.strokeStyle = '#5c3804';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-6, 10);
          ctx.lineTo(-1, 10);
          ctx.moveTo(2, 10);
          ctx.lineTo(7, 10);
          ctx.stroke();
        } else {
          drawCuteFace(ctx, 0, 10, blink, true, 0.72);
        }
        break;
      }

      case 'lilypad': {
        const bob = Math.sin(t * 2.5) * 2;
        ctx.translate(0, 14 + bob);
        ctx.strokeStyle = 'rgba(210, 250, 255, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 4, 34, 15, 0, 0, Math.PI * 2);
        ctx.stroke();
        const lg = ctx.createRadialGradient(-6, -4, 3, 0, 0, 32);
        lg.addColorStop(0, '#8ce959');
        lg.addColorStop(1, '#2b8a3e');
        ctx.fillStyle = lg;
        ctx.strokeStyle = '#185424';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 30, 13, 0, 0.12 * Math.PI, 1.88 * Math.PI);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(-7, -2, 2.2, 0, Math.PI * 2);
        ctx.arc(3, -2, 2.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'iceshroom': {
        const swell = 1 + (state.swell || 0) * 0.35;
        ctx.scale(swell, swell);
        // 冰霜菇菌柄
        ctx.fillStyle = '#d0ebff';
        ctx.strokeStyle = '#1864ab';
        ctx.lineWidth = 2.2;
        roundedRect(ctx, -12, 0, 24, 22, 8);
        ctx.fill();
        ctx.stroke();
        // 冰蓝菌盖与冰凌
        const ig = ctx.createRadialGradient(-6, -12, 3, 0, -4, 26);
        ig.addColorStop(0, '#e7f5ff');
        ig.addColorStop(0.55, '#4dabf7');
        ig.addColorStop(1, '#1971c2');
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.ellipse(0, -4, 25, 17, 0, Math.PI, 0);
        ctx.quadraticCurveTo(0, 7, -25, -4);
        ctx.fill();
        ctx.stroke();
        // 严肃皱眉表情
        ctx.strokeStyle = '#0b3d73';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-10, 5);
        ctx.lineTo(-3, 8);
        ctx.moveTo(10, 5);
        ctx.lineTo(3, 8);
        ctx.moveTo(-6, 15);
        ctx.lineTo(6, 15);
        ctx.stroke();
        break;
      }

      case 'fumeshroom': {
        // 大喷菇宽大菌柄
        ctx.fillStyle = '#f3d9fa';
        ctx.strokeStyle = '#5f3dc4';
        ctx.lineWidth = 2.2;
        roundedRect(ctx, -16, 2, 32, 22, 9);
        ctx.fill();
        ctx.stroke();
        // 巨型紫色气囊伞盖
        const fg = ctx.createRadialGradient(-6, -12, 4, 0, -6, 28);
        fg.addColorStop(0, '#e599f7');
        fg.addColorStop(0.6, '#9c36b5');
        fg.addColorStop(1, '#5f1975');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(-2, -6, 24, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 喷嘴喇叭口
        ctx.fillStyle = '#ae3ec9';
        ctx.beginPath();
        ctx.moveTo(14, -12);
        ctx.lineTo(28, -16);
        ctx.lineTo(28, 2);
        ctx.lineTo(14, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#3b0b4a';
        ctx.beginPath();
        ctx.ellipse(27, -7, 3.5, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // 眼睛
        if (state.asleep) {
          ctx.strokeStyle = '#3b0b4a';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-10, 11); ctx.lineTo(-3, 11);
          ctx.moveTo(2, 11); ctx.lineTo(9, 11);
          ctx.stroke();
        } else {
          drawCuteFace(ctx, -1, 11, blink, false, 0.9);
        }
        break;
      }

      case 'gloomshroom': {
        // 紫卡忧郁菇：八方喷管毒雾球！
        ctx.fillStyle = '#d0bfff';
        ctx.strokeStyle = '#3b1566';
        ctx.lineWidth = 2.2;
        roundedRect(ctx, -15, 6, 30, 18, 7);
        ctx.fill();
        ctx.stroke();

        const gg = ctx.createRadialGradient(-4, -8, 3, 0, -6, 26);
        gg.addColorStop(0, '#c084fc');
        gg.addColorStop(0.55, '#6b21a8');
        gg.addColorStop(1, '#3b0764');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(0, -6, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 四个方向喷口
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI * 2) / 6 + 0.3;
          const nx = Math.cos(ang) * 21;
          const ny = -6 + Math.sin(ang) * 19;
          ctx.fillStyle = '#2e064d';
          ctx.strokeStyle = '#d8b4fe';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(nx, ny, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // 忧郁眼神
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-6, 13, 3.4, 0, Math.PI * 2);
        ctx.arc(6, 13, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(-6, 14, 1.7, 0, Math.PI * 2);
        ctx.arc(6, 14, 1.7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'hypnoshroom': {
        // 迷幻彩虹菌柄与炫彩螺旋菌盖
        ctx.fillStyle = '#fcc2d7';
        ctx.strokeStyle = '#862e9c';
        ctx.lineWidth = 2.2;
        roundedRect(ctx, -11, 2, 22, 22, 8);
        ctx.fill();
        ctx.stroke();

        const hue = (t * 95) % 360;
        const hg = ctx.createRadialGradient(-4, -10, 3, 0, -6, 25);
        hg.addColorStop(0, `hsl(${hue}, 95%, 78%)`);
        hg.addColorStop(0.55, `hsl(${(hue + 90) % 360}, 85%, 62%)`);
        hg.addColorStop(1, `hsl(${(hue + 200) % 360}, 78%, 45%)`);
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.ellipse(0, -6, 23, 16, 0, Math.PI, 0);
        ctx.quadraticCurveTo(0, 5, -23, -6);
        ctx.fill();
        ctx.stroke();

        // 迷幻圈纹
        ctx.fillStyle = '#fff0f6';
        ctx.beginPath();
        ctx.arc(-9, -11, 4, 0, Math.PI * 2);
        ctx.arc(7, -13, 3.5, 0, Math.PI * 2);
        ctx.arc(0, -5, 3, 0, Math.PI * 2);
        ctx.fill();

        if (state.asleep) {
          ctx.strokeStyle = '#5f1975';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-6, 12); ctx.lineTo(-1, 12);
          ctx.moveTo(2, 12); ctx.lineTo(7, 12);
          ctx.stroke();
        } else {
          drawCuteFace(ctx, 0, 12, blink, true, 0.82);
        }
        break;
      }

      case 'starfruit': {
        // 金灿灿五角杨桃
        ctx.save();
        ctx.rotate(Math.sin(t * 2.5) * 0.08);
        const sg = ctx.createRadialGradient(-5, -5, 3, 0, 0, 28);
        sg.addColorStop(0, '#fff9db');
        sg.addColorStop(0.55, '#ffd43b');
        sg.addColorStop(1, '#e67700');
        ctx.fillStyle = sg;
        ctx.strokeStyle = '#7a3e02';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 27 : 12.5;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        drawCuteFace(ctx, 0, 2, blink, true, 0.92);
        ctx.restore();
        break;
      }

      case 'magnetshroom': {
        // 磁力菇：红白 U 形强磁铁菌盖
        ctx.fillStyle = '#e9d8fd';
        ctx.strokeStyle = '#3b285c';
        ctx.lineWidth = 2.2;
        roundedRect(ctx, -10, 4, 20, 20, 7);
        ctx.fill();
        ctx.stroke();

        // U 形大磁铁
        ctx.save();
        ctx.translate(0, -10);
        ctx.rotate(Math.sin(t * 3) * 0.09);
        ctx.strokeStyle = '#e03131';
        ctx.lineWidth = 10;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.arc(0, 2, 16, Math.PI, 0, false);
        ctx.lineTo(16, 12);
        ctx.moveTo(-16, 2);
        ctx.lineTo(-16, 12);
        ctx.stroke();
        // 银色磁极头
        ctx.fillStyle = '#dee2e6';
        ctx.strokeStyle = '#343a40';
        ctx.lineWidth = 1.8;
        ctx.fillRect(-21, 7, 10, 8);
        ctx.strokeRect(-21, 7, 10, 8);
        ctx.fillRect(11, 7, 10, 8);
        ctx.strokeRect(11, 7, 10, 8);
        // 如果正在消化吸来的铁器，显示磁环闪烁
        if (state.stolenItem) {
          ctx.strokeStyle = '#74c0fc';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, -12, 10 + Math.sin(t * 14) * 3, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        if (!state.asleep) drawCuteFace(ctx, 0, 14, blink, false, 0.72);
        break;
      }

      case 'coffeebean': {
        // 活力满满的烘烤咖啡豆
        const bounce = Math.abs(Math.sin(t * 7)) * 4;
        ctx.translate(0, -bounce);
        const cg = ctx.createRadialGradient(-5, -6, 2, 0, 0, 22);
        cg.addColorStop(0, '#c28551');
        cg.addColorStop(0.65, '#7a451c');
        cg.addColorStop(1, '#452208');
        ctx.fillStyle = cg;
        ctx.strokeStyle = '#261103';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 21, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 咖啡豆中缝
        ctx.strokeStyle = '#2b1404';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(2, -18);
        ctx.quadraticCurveTo(-4, 0, 2, 18);
        ctx.stroke();
        drawCuteFace(ctx, 0, 1, false, true, 0.85);
        break;
      }

      case 'kernelpult': {
        // 玉米投手：带黄油托盘的投石玉米
        drawBaseLeaves(ctx, '#4ca61b', '#22590a');
        // 投掷臂
        ctx.strokeStyle = '#74b816';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-12, 12);
        ctx.quadraticCurveTo(-24, -10, -10, -24);
        ctx.stroke();
        // 托盘与黄油块
        ctx.fillStyle = '#ffe066';
        ctx.strokeStyle = '#b87a00';
        ctx.lineWidth = 1.8;
        roundedRect(ctx, -18, -32, 16, 12, 3);
        ctx.fill();
        ctx.stroke();

        // 玉米棒身体
        const kg = ctx.createRadialGradient(-2, 0, 3, 2, 6, 22);
        kg.addColorStop(0, '#fff3bf');
        kg.addColorStop(0.55, '#ffd43b');
        kg.addColorStop(1, '#e67700');
        ctx.fillStyle = kg;
        ctx.strokeStyle = '#7a4104';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(4, 7, 17, 21, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawCuteFace(ctx, 6, 6, blink, true, 0.85);
        break;
      }

      case 'cobcannon': {
        // 紫卡传奇玉米加农炮：木轮支架 + 巨型金色玉米导弹！
        const ready = state.cobReady !== false;
        // 木质炮架与轮子
        ctx.fillStyle = '#8d5524';
        ctx.strokeStyle = '#3b1e08';
        ctx.lineWidth = 2.4;
        roundedRect(ctx, -26, 8, 52, 15, 5);
        ctx.fill();
        ctx.stroke();
        [-16, 16].forEach((wx) => {
          ctx.fillStyle = '#5c3310';
          ctx.beginPath();
          ctx.arc(wx, 23, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // 炮管底座叶
        ctx.fillStyle = '#37b24d';
        ctx.strokeStyle = '#185424';
        ctx.beginPath();
        ctx.ellipse(0, 6, 26, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 巨型玉米核弹（装填就绪时闪耀金光！）
        ctx.save();
        ctx.rotate(-0.42);
        if (ready) {
          const cg = ctx.createLinearGradient(-22, -16, 24, 10);
          cg.addColorStop(0, '#fff3bf');
          cg.addColorStop(0.5, '#ffd43b');
          cg.addColorStop(1, '#e67700');
          ctx.fillStyle = cg;
          ctx.strokeStyle = '#6b3803';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(4, -6, 24, 13, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // 红色核弹头尖端
          ctx.fillStyle = '#e03131';
          ctx.beginPath();
          ctx.arc(22, -6, 7, -Math.PI * 0.5, Math.PI * 0.5);
          ctx.fill();
          // 就绪脉冲光环
          if (Math.sin(t * 7) > 0) {
            ctx.strokeStyle = '#ffe066';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(4, -6, 28, 16, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          // 装填中空炮管
          ctx.fillStyle = '#495057';
          ctx.strokeStyle = '#212529';
          roundedRect(ctx, -18, -14, 36, 16, 5);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
    }
  };

  function drawRadialProgress(ctx, cx, cy, r, pct, color) {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 12, 8, 0.72)';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, pct)));
    ctx.stroke();
    ctx.restore();
  }

  function drawBaseLeaves(ctx, fill, stroke) {
    // 四片叠层叶片 + 叶脉高光，立体感大幅提升
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    [-1, 1].forEach((dir) => {
      // 后排深叶
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.ellipse(dir * 10, 21, 13, 5.5, dir * -0.25, 0, Math.PI * 2);
      ctx.fill();
      // 前排亮叶
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(dir * 14, 24, 15.5, 6.5, dir * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 叶脉亮纹
      ctx.strokeStyle = 'rgba(220, 255, 160, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(dir * 4, 22);
      ctx.lineTo(dir * 22, 26);
      ctx.stroke();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
    });
  }

  function drawCuteFace(ctx, x, y, blink, smile, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    // 软萌腮红
    ctx.fillStyle = 'rgba(255, 115, 115, 0.36)';
    ctx.beginPath();
    ctx.ellipse(-9.5, 2, 3.6, 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(9.5, 2, 3.6, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1b1109';
    if (blink) {
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#1b1109';
      ctx.beginPath();
      ctx.arc(-5.5, -2, 3, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5.5, -2, 3, Math.PI, 0);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-5.5, -2.5, 3.1, 0, Math.PI * 2);
      ctx.arc(5.5, -2.5, 3.1, 0, Math.PI * 2);
      ctx.fill();
      // 双层眼神高光
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-4.5, -3.7, 1.3, 0, Math.PI * 2);
      ctx.arc(6.5, -3.7, 1.3, 0, Math.PI * 2);
      ctx.arc(-6.4, -1.6, 0.65, 0, Math.PI * 2);
      ctx.arc(4.6, -1.6, 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    if (smile) {
      ctx.strokeStyle = '#241206';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 1.8, 5.8, 0.14 * Math.PI, 0.86 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ==================== 4. 14 种僵尸（含断臂、冰车与烧焦炭化） ====================
  Renderer.drawZombie = function (ctx, zombie, time) {
    ctx.save();
    ctx.translate(zombie.x, zombie.y - (zombie.jumpHeight || 0));
    const fieldScale = 1.18;

    const isSwimmingZombie = (zombie.type === 'ducky' || zombie.inWater) && !zombie.hasBalloon && zombie.type !== 'cattail_balloon';
    const depthScale = (zombie.game && zombie.row !== undefined) ? zombie.game.getRowMetrics(zombie.row).depthScale : 1.0;
    const groundY = 36 * depthScale;
    const shadowScale = Math.max(0.45, 1 - (zombie.jumpHeight || 0) / 140);
    ctx.save();
    ctx.translate(0, (zombie.jumpHeight || 0));
    const sw = zombie.type === 'zomboni' || zombie.type === 'catapult' ? 50 : zombie.isBoss ? 46 : zombie.type === 'imp' ? 18 : 26;
    const shY = isSwimmingZombie ? (groundY - 8 * depthScale) : groundY;
    const shGrad = ctx.createRadialGradient(0, shY, 2, 0, shY, sw * shadowScale);
    if (isSwimmingZombie) {
      shGrad.addColorStop(0, 'rgba(8, 52, 72, 0.34)');
      shGrad.addColorStop(0.65, 'rgba(18, 92, 118, 0.16)');
      shGrad.addColorStop(1, 'rgba(18, 92, 118, 0)');
    } else {
      shGrad.addColorStop(0, 'rgba(10, 14, 8, 0.50)');
      shGrad.addColorStop(0.58, 'rgba(10, 14, 8, 0.26)');
      shGrad.addColorStop(1, 'rgba(10, 14, 8, 0)');
    }
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(0, shY, sw * shadowScale * 1.12, 9.5 * shadowScale * depthScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (zombie.carriesPlantFood && !zombie.charred) {
      const aura = ctx.createRadialGradient(0, -10, 6, 0, -10, 52);
      aura.addColorStop(0, 'rgba(130, 255, 70, 0.48)');
      aura.addColorStop(1, 'rgba(130, 255, 70, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -10, 52, 0, Math.PI * 2);
      ctx.fill();
    }

    // 蹦极僵尸空降预警红靶 + 绷直弹力绳索
    if (zombie.isBungee && zombie.bungeeState !== 'bounced') {
      ctx.save();
      ctx.translate(0, zombie.jumpHeight || 0);
      if (zombie.bungeeState === 'warning' || zombie.bungeeState === 'drop') {
        const pulse = 0.65 + 0.35 * Math.sin(time * 16);
        ctx.strokeStyle = `rgba(255, 45, 45, ${pulse})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-36, 0); ctx.lineTo(36, 0);
        ctx.moveTo(0, -36); ctx.lineTo(0, 36);
        ctx.stroke();
      }
      ctx.restore();
      if (zombie.bungeeState !== 'warning') {
        ctx.strokeStyle = '#a67c52';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, -32);
        ctx.lineTo(0, -680);
        ctx.stroke();
      }
    }

    // 矿工僵尸地下掘进土堆渲染（未破土前仅露出翻滚泥土包）
    if (zombie.digState === 'tunnel') {
      ctx.save();
      const bob = Math.sin(time * 24) * 2.5;
      ctx.fillStyle = '#5c3c22';
      ctx.strokeStyle = '#2b1a0e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 26 + bob, 32, 16, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8c5e38';
      ctx.beginPath();
      ctx.ellipse(-10, 20 + bob, 12, 8, -0.2, 0, Math.PI * 2);
      ctx.ellipse(11, 21 - bob, 11, 7, 0.2, 0, Math.PI * 2);
      ctx.fill();
      // 露出一角小矿灯微光提示
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(-18, 16 + bob, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      return;
    }

    // 优先使用 PopCap .reanim 风格 15 骨骼前向运动学 (FK) 切分动画引擎！
    const useReanimRig = !!(window.PVZ.ZombieRig && window.PVZ.ZombieRig.supports(zombie.type));

    if (useReanimRig) {
      const isPreview = !zombie.game;
      const dp = zombie.dyingTimer > 0 ? (1 - zombie.dyingTimer / (zombie.dyingDuration || 0.88)) : 0;
      const fadeAlpha = zombie.charred
        ? Math.max(0, zombie.charTimer / 0.85)
        : (zombie.dyingTimer > 0 && dp > 0.78 ? Math.max(0, 1 - (dp - 0.78) / 0.22) : 1);
      ctx.save();
      ctx.globalAlpha *= fadeAlpha;
      if (zombie.hypnotized || zombie.walkRight) ctx.scale(-1, 1);
      window.PVZ.ZombieRig.draw(ctx, zombie.type, {
        eating: zombie.eating,
        dying: zombie.dyingTimer > 0,
        deathProgress: dp,
        armLost: zombie.armLost,
        headLost: zombie.headless,
        enraged: zombie.enraged,
        hasPole: zombie.hasPole,
        vaulting: zombie.vaulting,
        vaultProgress: zombie.vaultProgress || 0,
        hasBalloon: zombie.hasBalloon,
        hasPickaxe: zombie.hasPickaxe,
        hasJackBox: zombie.hasJackBox,
        jackWinding: zombie.jackWinding,
        hasLadder: zombie.hasLadder,
        dizzyTimer: zombie.dizzyTimer || 0,
        freezeTimer: zombie.freezeTimer,
        chillTimer: zombie.chillTimer,
        butterTimer: zombie.butterTimer,
        hitFlash: zombie.hitFlash,
        hitRecoil: zombie.hitRecoil,
        hypnotized: zombie.hypnotized,
        charred: zombie.charred,
        inWater: zombie.inWater,
        walkPhase: isPreview ? (time * 3.0 + (zombie.animOffset || 0)) : (zombie.stridePhase || 0),
        eatPhase: zombie.bitePhase || (time * 8.0),
        armorHp: zombie.armorHp,
        maxArmorHp: zombie.maxArmorHp,
        shieldHp: zombie.shieldHp,
        maxShieldHp: zombie.maxShieldHp,
        animOffset: zombie.animOffset || 0
      }, time, depthScale);
      ctx.restore();
      // 血条绘制（绑定巨人缩放系数彻底告别穿胸错位！）+ 黏弹糯米定时炸弹标记！
      if (!zombie.charred && !zombie.dead && !zombie.dyingTimer && (zombie.stickyBombTimer || 0) > 0) {
        ctx.save();
        const pulse = 0.7 + 0.3 * Math.sin(time * 24);
        ctx.fillStyle = zombie.stickyBombVoid ? `rgba(174, 62, 201, ${pulse})` : `rgba(255, 243, 191, ${pulse})`;
        ctx.strokeStyle = zombie.stickyBombVoid ? '#e599f7' : '#e67700';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, -24, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ff4d2e';
        ctx.beginPath();
        ctx.arc(6, -32, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (!zombie.charred && !zombie.dead && !zombie.dyingTimer && (zombie.hp + zombie.armorHp + zombie.shieldHp < zombie.totalMaxHp)) {
        const pct = Math.max(0, (zombie.hp + zombie.armorHp + zombie.shieldHp) / zombie.totalMaxHp);
        const isGiantRig = zombie.isBoss || zombie.type === 'red_gargantuar' || zombie.type === 'golden_gargantuar' || zombie.type === 'icecar_garg' || zombie.type === 'obsidian_garg';
        const rigScale = zombie.type === 'obsidian_garg' ? 1.58 : zombie.type === 'golden_gargantuar' ? 1.54 : zombie.type === 'red_gargantuar' ? 1.48 : zombie.type === 'icecar_garg' ? 1.38 : 1.0;
        const bw = isGiantRig ? 68 : 44;
        const bh = isGiantRig ? 7 : 5.5;
        const by = Math.round(-76 * rigScale * depthScale - (isGiantRig ? 18 : 6));
        ctx.fillStyle = 'rgba(15, 10, 8, 0.78)';
        roundedRect(ctx, -bw / 2 - 1, by - 1, bw + 2, bh + 2, 3);
        ctx.fill();
        ctx.fillStyle = isGiantRig ? (pct > 0.5 ? '#ffd43b' : '#ff4d2e') : (pct > 0.5 ? '#ff922b' : '#ff3b30');
        roundedRect(ctx, -bw / 2, by, Math.max(3, bw * pct), bh, 2.5);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // 跨端统一零 ctx.filter 状态着色（受击亮白 / 寒冰冰蓝 / 魅惑粉紫 / 焦炭黑灰）
    let zTintColor = null;
    let zTintAlpha = 0;
    if (zombie.charred) {
      ctx.globalAlpha = Math.max(0, Math.min(1, zombie.charTimer / 0.55));
      zTintColor = '#141418';
      zTintAlpha = 0.93;
    } else if (zombie.hitFlash > 0) {
      zTintColor = '#ffffff';
      zTintAlpha = 0.56;
    } else if (zombie.hypnotized) {
      zTintColor = '#e599f7';
      zTintAlpha = 0.46;
    } else if (zombie.freezeTimer > 0 || zombie.chillTimer > 0) {
      zTintColor = '#38bdf8';
      zTintAlpha = zombie.freezeTimer > 0 ? 0.46 : 0.36;
    }

    // 舞王僵尸脚底炫彩迪斯科舞台灯光
    if (zombie.type === 'dancing' && !zombie.charred && !zombie.dyingTimer) {
      ctx.save();
      const colors = ['rgba(174, 62, 201, 0.35)', 'rgba(255, 212, 59, 0.32)', 'rgba(56, 189, 248, 0.32)'];
      for (let i = 0; i < 3; i++) {
        const ang = time * 3.2 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.ellipse(Math.cos(ang) * 20, 34 + Math.sin(ang) * 6, 18, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 鸭子救生圈 / 泳池下水僵尸脚底动态水波涟漪
    if ((zombie.type === 'ducky' || zombie.inWater) && !zombie.charred && !zombie.dyingTimer) {
      ctx.save();
      const r1 = (time * 24) % 28;
      const r2 = (time * 24 + 14) % 28;
      [r1, r2].forEach((rad) => {
        ctx.globalAlpha = Math.max(0, 1 - rad / 28) * 0.55;
        ctx.strokeStyle = '#e7f5ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 26, 22 + rad, 8 + rad * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    }

    // 读报僵尸狂暴红气场
    if (zombie.enraged && !zombie.charred && !zombie.dyingTimer) {
      const rg = ctx.createRadialGradient(0, -16, 8, 0, -16, 54);
      rg.addColorStop(0, 'rgba(255, 60, 40, 0.45)');
      rg.addColorStop(1, 'rgba(255, 60, 40, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, -16, 54, 0, Math.PI * 2);
      ctx.fill();
    }

    // 选用高清手绘精灵图（护甲/头盔/护盾/梯子/气球掉落后无缝切回普通本体精灵）
    const useBasicFallback =
      ((zombie.type === 'conehead' || zombie.type === 'buckethead' || zombie.type === 'football' || zombie.type === 'mecha_football') && zombie.armorHp <= 0) ||
      ((zombie.type === 'screendoor' || zombie.type === 'newspaper' || zombie.type === 'ladder') && zombie.shieldHp <= 0) ||
      (zombie.type === 'balloon' && !zombie.hasBalloon);
    const spriteKey = useBasicFallback ? 'zombie_basic' : `zombie_${zombie.type}`;
    // 若该特殊僵尸原画仍在最后几十毫秒下载中，先临时用高清普通僵尸占位，绝不闪现旧版简陋几何火柴人！
    const zSprite = window.PVZ.WorldArt.getSprite(spriteKey) || window.PVZ.WorldArt.getSprite('zombie_basic');

    if (zSprite) {
      const szMap = {
        gargantuar: 168,
        red_gargantuar: 172,
        golden_gargantuar: 176,
        obsidian_garg: 178,
        icecar_garg: 166,
        zomboni: 148,
        catapult: 146,
        mower_zombie: 138,
        cattail_balloon: 134,
        balloon: 130,
        bungee: 120,
        imp: 80,
        conehead: 134,
        flag: 136,
        buckethead: 128,
        dancing: 130,
        cyber_disco: 132,
        screendoor: 128,
        ladder: 134,
        blindbox: 138,
        jackbox: 134,
        digger: 130,
        frost_mage: 132,
        necromancer: 134,
        void_walker: 132,
        mecha_football: 134,
        shield_mech: 136,
        peazombie: 136,
        gatlingzombie: 136,
        icepea_zombie: 136,
        jalapenozombie: 136,
        cherry_zombie: 136,
        squash_zombie: 136,
        tallnut_zombie: 138,
        newspaper: 124,
        football: 128,
        polevaulter: 130
      };
      const baseSz = useBasicFallback ? 118 : (szMap[zombie.type] || 118);
      const sz = baseSz * depthScale;
      const isFrozen = (zombie.freezeTimer > 0) || (zombie.butterTimer > 0);
      const isPreview = !zombie.game;
      const ph = isPreview ? (time * 2.2 + (zombie.animOffset || 0)) : (zombie.stridePhase || 0);
      const recoil = zombie.hitRecoil || 0;

      // 读报僵尸狂暴红色残影拖尾（零 ctx.filter 离屏着色）
      if (zombie.enraged && !zombie.eating && !zombie.dyingTimer && !isFrozen) {
        ctx.save();
        ctx.translate(16, 36 * depthScale);
        ctx.globalAlpha = 0.26;
        drawTintedSprite(ctx, zSprite, 0, 0, zSprite.naturalWidth || 256, zSprite.naturalHeight || 256, -sz * 0.5, -sz, sz, sz, '#ff3b30', 0.65);
        ctx.restore();
      }

      ctx.save();
      // 脚底锚点 + 两段式无头踉跄倒地动画
      let fallRot = 0;
      let fallAlpha = 1;
      let fallDropY = 0;
      if (zombie.dyingTimer > 0) {
        const dur = zombie.dyingDuration || 0.88;
        const p = 1 - zombie.dyingTimer / dur;
        if (p < 0.45) {
          // 无头踉跄摇晃
          fallRot = Math.sin(p * 18) * 0.14;
        } else {
          // 重力加速前扑倒地 + 尾段渐隐
          const fp = (p - 0.45) / 0.55;
          const easeFall = Math.min(1, fp * fp * 1.45);
          fallRot = -easeFall * 1.45;
          fallDropY = easeFall * 12;
          if (fp > 0.65) fallAlpha = Math.max(0, 1 - (fp - 0.65) / 0.35);
        }
      }

      ctx.globalAlpha *= fallAlpha;
      // 墓碑破土爬出裁切：地面线以下裁切隐藏，僵尸垂直向上缓缓钻出泥土！
      const isRising = (zombie.risingTimer || 0) > 0;
      if (isRising) {
        ctx.beginPath();
        ctx.rect(-140, -280, 280, 280 + 38 * depthScale);
        ctx.clip();
      }
      const riseOffsetY = isRising ? (zombie.risingTimer / (zombie.risingDuration || 1.15)) * 88 * depthScale : 0;
      ctx.translate(0, 36 * depthScale + fallDropY + riseOffsetY);
      if (zombie.hypnotized || zombie.walkRight) ctx.scale(-1, 1);

      // 1) 冰车 / 投篮车 / 割草机载具：屋顶坡度贴合 + 轮子紧贴阴影 + 引擎微震与发射后坐力
      if (zombie.type === 'zomboni' || zombie.type === 'catapult' || zombie.type === 'mower_zombie') {
        const rumble = isFrozen ? 0 : Math.sin(time * 28) * 1.1;
        const cRec = zombie.catapultRecoil || 0;
        const squash = isFrozen ? 1 : 1 + Math.sin(time * 14) * 0.012;
        let vehTilt = 0;
        if (zombie.game && zombie.game.scene && zombie.game.scene.isRoof) {
          const vCol = zombie.game.xToCol(zombie.row, zombie.x);
          vehTilt = vCol < 4 ? -0.10 : (vCol === 4 ? 0 : 0.025);
        }
        ctx.translate(cRec * 5, sz * 0.06 + rumble);
        ctx.rotate(vehTilt + cRec * 0.14);
        ctx.scale(1 / squash, squash);
        drawTintedSprite(ctx, zSprite, 0, 0, zSprite.naturalWidth || 256, zSprite.naturalHeight || 256, -sz * 0.5, -sz, sz, sz, zTintColor, zTintAlpha);
      }
      // 1.5) 蹦极僵尸：空降晃动、抓走植物升空（手上清晰抱着被偷植物！）或被保护伞弹飞旋转
      else if (zombie.type === 'bungee') {
        if (zombie.bungeeState === 'warning') {
          // 预警期还在高空，不绘制本体
        } else {
          const spin = zombie.bungeeState === 'bounced' ? time * 18 : Math.sin(time * 6) * 0.12;
          ctx.translate(0, -sz * 0.5);
          ctx.rotate(spin);
          drawTintedSprite(ctx, zSprite, 0, 0, zSprite.naturalWidth || 256, zSprite.naturalHeight || 256, -sz * 0.5, -sz * 0.5, sz, sz, zTintColor, zTintAlpha);
          if (zombie.stolenPlantType && (zombie.bungeeState === 'hold' || zombie.bungeeState === 'ascend')) {
            const pSp = window.PVZ.WorldArt.getSprite(`plant_${zombie.stolenPlantType}`);
            if (pSp) {
              ctx.drawImage(pSp, -28, 12, 56, 56);
            }
          }
        }
      }
      // 2) 泳池游泳/鸭子圈僵尸：真实水面涉水裁切（隐藏腿脚在水下 + 水线白沫环 + 浮沉摇摆）
      else if (isSwimmingZombie) {
        const bob = isFrozen ? 0 : Math.sin(time * 3.8 + (zombie.animOffset || 0)) * 3.8;
        const rock = isFrozen ? 0 : Math.cos(time * 3.2 + (zombie.animOffset || 0)) * 0.068;
        const bite = zombie.eating ? Math.pow(Math.max(0, Math.sin(zombie.bitePhase || 0)), 2) : 0;
        const swImg = zSprite.naturalWidth || 256;
        const shImg = zSprite.naturalHeight || 256;
        const waterCut = zombie.type === 'ducky' ? 0.72 : 0.65;
        const drawH = sz * waterCut;
        const waterLineY = -6 * depthScale;
        ctx.save();
        ctx.translate(-bite * 8, bob);
        ctx.rotate(rock - bite * 0.16 + recoil * 0.16 + fallRot);
        if (zombie.headless) {
          const topCut = Math.floor(shImg * 0.34);
          const srcH = Math.max(8, Math.floor(shImg * waterCut) - topCut);
          const dstH = drawH * (srcH / (shImg * waterCut));
          drawTintedSprite(ctx, zSprite, 0, topCut, swImg, srcH, -sz * 0.5, waterLineY - dstH, sz, dstH, zTintColor, zTintAlpha);
        } else {
          drawTintedSprite(ctx, zSprite, 0, 0, swImg, Math.floor(shImg * waterCut), -sz * 0.5, waterLineY - drawH, sz, drawH, zTintColor, zTintAlpha);
          drawArmorDamageOverlay(ctx, zombie, sz, waterLineY + (sz - drawH));
        }
        ctx.restore();
        // 水线漫反射白沫环，自然融合上半身与池水
        ctx.save();
        ctx.translate(0, waterLineY + bob * 0.35);
        ctx.strokeStyle = 'rgba(225, 250, 255, 0.72)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(0, 1, sz * 0.27, 6.5 * depthScale, 0, 0.12 * Math.PI, 0.88 * Math.PI);
        ctx.stroke();
        ctx.fillStyle = 'rgba(120, 224, 245, 0.26)';
        ctx.beginPath();
        ctx.ellipse(0, 2, sz * 0.29, 7.5 * depthScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // 2.5 & 3) 全体直立僵尸完整精灵贴地步态（零切分、零裂腿、脚底严丝合缝踩在阴影与草坪上！）
      else {
        const stepSin = isFrozen ? 0 : Math.sin(ph);
        const biteWave = (zombie.eating && !isFrozen) ? Math.pow(Math.max(0, Math.sin(zombie.bitePhase || 0)), 2) : 0;
        const vaultRot = zombie.vaulting ? (-0.36 + zombie.vaultProgress * 0.82) : 0;
        const isAir = !!(zombie.hasBalloon || zombie.type === 'cattail_balloon');
        const isSprint = !isAir && (zombie.enraged || zombie.type === 'football' || zombie.type === 'mecha_football' || zombie.type === 'imp' || (zombie.type === 'polevaulter' && zombie.hasPole));
        const isGiant = !!zombie.isBoss;
        const walking = !isAir && !isPreview && !isFrozen && !zombie.eating && !zombie.vaulting && zombie.dyingTimer <= 0 && !(zombie.enragePause > 0);

        // 屋顶坡度自适应微倾：让僵尸顺着瓦片坡度自然站立行走
        let roofSlopeTilt = 0;
        if (zombie.game && zombie.game.scene && zombie.game.scene.isRoof && !isAir) {
          const zCol = zombie.game.xToCol(zombie.row, zombie.x);
          roofSlopeTilt = zCol < 4 ? -0.10 : (zCol === 4 ? 0 : 0.025);
        }

        // 脚底始终稳稳踩实地面（绝不浮空蹦跳！），仅气球飞行僵尸有轻柔悬浮起伏
        const floatY = isAir ? Math.sin(time * 3.4 + (zombie.animOffset || 0)) * 4.5 : 0;
        const rageTremble = (zombie.enragePause || 0) > 0 ? Math.sin(time * 68) * 3.2 : 0;

        // 极克制的自然重心摆动与迈步微压（无斜切、无裂腿、无纸板摇晃）
        const smashSwing = (isGiant && zombie.eating && !isFrozen)
          ? Math.sin((zombie.smashCooldown || 0) * 3.8) * 0.22
          : 0;
        const walkTilt = walking
          ? ((isSprint ? -0.055 : isGiant ? -0.018 : -0.026) + stepSin * (isSprint ? 0.024 : isGiant ? 0.012 : 0.016))
          : zombie.eating
            ? (-0.035 - biteWave * 0.11 + smashSwing)
            : (isAir ? Math.cos(time * 2.5 + (zombie.animOffset || 0)) * 0.035 : 0);

        const stepPress = walking ? Math.abs(stepSin) : 0;
        const breathe = Math.sin(time * 3.0 + (zombie.animOffset || 0)) * 0.008;
        const sx = (1 + stepPress * (isGiant ? 0.014 : 0.010) + biteWave * 0.035) * (1 - recoil * 0.035);
        const sy = (1 - stepPress * (isGiant ? 0.016 : 0.014) - biteWave * 0.028 + breathe);

        // 补偿 PNG 底部约 4.5% 透明留白，使鞋底像素 100% 精准踩在地面接触阴影中心！
        const footPadComp = sz * 0.048;
        const swImg = zSprite.naturalWidth || 256;
        const shImg = zSprite.naturalHeight || 256;

        ctx.translate(-biteWave * 5.0 + recoil * 2.5 + rageTremble, -floatY);
        ctx.rotate(fallRot + vaultRot + roofSlopeTilt + walkTilt + recoil * 0.08);
        ctx.scale(sx, sy);

        if (zombie.headless) {
          const cutY = Math.floor(shImg * 0.34);
          drawTintedSprite(ctx, zSprite, 0, cutY, swImg, shImg - cutY, -sz * 0.5, -sz * 0.66 + footPadComp, sz, sz * 0.66, zTintColor, zTintAlpha);
        } else {
          drawTintedSprite(ctx, zSprite, 0, 0, swImg, shImg, -sz * 0.5, -sz + footPadComp, sz, sz, zTintColor, zTintAlpha);
          drawArmorDamageOverlay(ctx, zombie, sz, footPadComp);
          // 原版 PvZ1 焦炭灰烬剪影眨白眼细节（樱桃/辣椒轰炸瞬间呆滞眨眼后散作飞灰！）
          if (zombie.charred && zombie.charTimer > 0.45 && !zombie.def.isVehicle) {
            const blink = Math.abs(Math.sin(zombie.charTimer * 18)) > 0.25;
            if (blink) {
              const eyeY = -sz * 0.69 + footPadComp;
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(-sz * 0.09, eyeY, sz * 0.036, 0, Math.PI * 2);
              ctx.arc(sz * 0.01, eyeY - sz * 0.008, sz * 0.03, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#111114';
              ctx.beginPath();
              ctx.arc(-sz * 0.095, eyeY, sz * 0.014, 0, Math.PI * 2);
              ctx.arc(sz * 0.006, eyeY - sz * 0.008, sz * 0.012, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.scale((zombie.hypnotized ? -fieldScale : fieldScale) * depthScale, fieldScale * depthScale);
      this.drawZombieBody(ctx, zombie.type, time + zombie.animOffset, zombie);
      ctx.restore();
    }

    // 原版 PvZ1 寒冰菇脚底晶莹冰块封冻效果（多面切角冰晶 + 寒气反光，不遮挡僵尸表情！）
    if (zombie.freezeTimer > 0 && !zombie.charred) {
      ctx.save();
      const iceY = 34 * depthScale;
      const iceW = zombie.isBoss ? 44 : 28;
      const iceH = zombie.isBoss ? 36 : 26;
      const iceGrad = ctx.createLinearGradient(-iceW, iceY - iceH, iceW, iceY + 6);
      iceGrad.addColorStop(0, 'rgba(218, 248, 255, 0.82)');
      iceGrad.addColorStop(0.5, 'rgba(116, 192, 252, 0.64)');
      iceGrad.addColorStop(1, 'rgba(51, 154, 240, 0.72)');
      ctx.fillStyle = iceGrad;
      ctx.strokeStyle = '#e7f5ff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-iceW, iceY + 4);
      ctx.lineTo(-iceW + 4, iceY - iceH + 5);
      ctx.lineTo(-iceW * 0.35, iceY - iceH - 3);
      ctx.lineTo(iceW * 0.42, iceY - iceH);
      ctx.lineTo(iceW, iceY - iceH + 7);
      ctx.lineTo(iceW - 3, iceY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 冰块棱面白色高光
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-iceW * 0.6, iceY - iceH + 7);
      ctx.lineTo(-iceW * 0.1, iceY - iceH * 0.25);
      ctx.moveTo(iceW * 0.15, iceY - iceH + 3);
      ctx.lineTo(iceW * 0.48, iceY - iceH * 0.35);
      ctx.stroke();
      ctx.restore();
    }

    // 原版 PvZ1 玉米黄油糊头定身效果（金黄融化黄油块扣在头顶 + 流淌滴珠！）
    if (zombie.butterTimer > 0 && !zombie.charred) {
      ctx.save();
      const headTopY = zombie.isBoss ? -112 * depthScale : -64 * depthScale;
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = '#b06500';
      ctx.lineWidth = 2.2;
      roundedRect(ctx, -18, headTopY, 36, 20, 6);
      ctx.fill();
      ctx.stroke();
      // 融化下垂黄油滴
      ctx.beginPath();
      ctx.arc(-8, headTopY + 20, 4.5, 0, Math.PI * 2);
      ctx.arc(10, headTopY + 21, 3.8, 0, Math.PI * 2);
      ctx.fill();
      // 顶部奶黄高光
      ctx.fillStyle = '#fff9db';
      roundedRect(ctx, -12, headTopY + 3, 18, 5, 2.5);
      ctx.fill();
      ctx.restore();
    }

    if (zombie.chillTimer > 0 && !zombie.charred) {
      ctx.fillStyle = 'rgba(150, 235, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(-12, -32 + Math.sin(time * 5) * 4, 3.2, 0, Math.PI * 2);
      ctx.arc(14, -10 + Math.cos(time * 6) * 4, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 黏弹糯米定时炸弹标记
    if (!zombie.charred && !zombie.dead && !zombie.dyingTimer && (zombie.stickyBombTimer || 0) > 0) {
      ctx.save();
      const pulse = 0.72 + 0.28 * Math.sin(time * 24);
      ctx.fillStyle = zombie.stickyBombVoid ? `rgba(174, 62, 201, ${pulse})` : `rgba(255, 243, 191, ${pulse})`;
      ctx.strokeStyle = zombie.stickyBombVoid ? '#e599f7' : '#e67700';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -26, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff4d2e';
      ctx.beginPath();
      ctx.arc(6, -34, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (!zombie.charred && !zombie.dead && (zombie.hp + zombie.armorHp + zombie.shieldHp < zombie.totalMaxHp)) {
      const pct = Math.max(0, (zombie.hp + zombie.armorHp + zombie.shieldHp) / zombie.totalMaxHp);
      const isHeavy = zombie.isBoss || zombie.type === 'zomboni' || zombie.type === 'obsidian_garg' || zombie.type === 'golden_gargantuar' || zombie.type === 'red_gargantuar' || zombie.type === 'icecar_garg';
      const bw = isHeavy ? 72 : 46;
      const bh = isHeavy ? 7 : 5.5;
      const by = zombie.isBoss ? Math.round(-134 * depthScale) : zombie.type === 'zomboni' ? -78 : Math.round(-88 * depthScale);
      ctx.fillStyle = 'rgba(15, 10, 8, 0.78)';
      roundedRect(ctx, -bw / 2 - 1, by - 1, bw + 2, bh + 2, 3);
      ctx.fill();
      ctx.fillStyle = isHeavy ? (pct > 0.5 ? '#ffd43b' : '#ff4d2e') : (pct > 0.5 ? '#ff922b' : '#ff3b30');
      roundedRect(ctx, -bw / 2, by, Math.max(3, bw * pct), bh, 2.5);
      ctx.fill();
    }

    ctx.restore();
  };

  Renderer.drawZombiePortrait = function (ctx, type, x, y, scale, time, demoMode = null) {
    // 图鉴实时 15 骨骼交互演示模式（含无静态图的新骨骼僵尸缩略图！）
    const zSprite = window.PVZ.WorldArt.getSprite(`zombie_${type}`);
    if ((demoMode || !zSprite) && window.PVZ.ZombieRig && window.PVZ.ZombieRig.supports(type)) {
      const def = window.PVZ.Config.ZOMBIES[type] || {};
      const broken = demoMode === 'damaged';
      const isDying = demoMode === 'dying';
      const state = {
        eating: demoMode === 'eat',
        dying: isDying,
        deathProgress: isDying ? ((time * 0.65) % 1) : 0,
        armLost: broken,
        headLost: isDying,
        enraged: broken && type === 'newspaper',
        hasPole: !broken && !!def.hasPole,
        hasBalloon: !broken && !!def.hasBalloon,
        hasPickaxe: !broken && !!def.hasPickaxe,
        hasJackBox: !broken && !!def.hasJackBox,
        jackWinding: !broken && demoMode === 'eat' && !!def.hasJackBox,
        hasLadder: !broken && !!def.hasLadder,
        dizzyTimer: broken && type === 'digger' ? 1 : 0,
        vaulting: false,
        inWater: type === 'ducky',
        walkPhase: time * 4.4,
        eatPhase: time * 8.8,
        armorHp: broken ? 0 : (def.armorHp || 0),
        maxArmorHp: def.armorHp || 1,
        shieldHp: broken ? 0 : (def.shieldHp || 0),
        maxShieldHp: def.shieldHp || 1,
        animOffset: 0
      };
      ctx.save();
      ctx.translate(x, y + 12 * scale);
      window.PVZ.ZombieRig.draw(ctx, type, state, time, scale * 0.78);
      ctx.restore();
      return;
    }
    if (zSprite) {
      const isGarg = type === 'gargantuar' || type === 'red_gargantuar' || type === 'golden_gargantuar' || type === 'obsidian_garg' || type === 'icecar_garg';
      const isVeh = type === 'zomboni' || type === 'catapult' || type === 'mower_zombie';
      const baseSz = isGarg ? 114 : isVeh ? 108 : 94;
      const sz = baseSz * scale;
      const isBrokenArmor = demoMode === 'damaged' && (
        type === 'conehead' || type === 'buckethead' || type === 'screendoor' ||
        type === 'newspaper' || type === 'ladder' || type === 'balloon'
      );
      const drawSprite = (isBrokenArmor && window.PVZ.WorldArt.getSprite('zombie_basic')) || zSprite;
      ctx.save();
      ctx.translate(x, y + sz * 0.45);
      let portraitFlash = false;
      if (demoMode === 'eat') {
        const bite = Math.pow(Math.max(0, Math.sin(time * 8.2)), 2);
        ctx.translate(-bite * 8 * scale, 0);
        ctx.rotate(-0.06 - bite * 0.18);
        ctx.scale(1 + bite * 0.08, 1 - bite * 0.06);
      } else if (demoMode === 'damaged') {
        const wob = Math.sin(time * 13) * 0.10;
        ctx.translate(Math.sin(time * 22) * 2.5 * scale, 0);
        ctx.rotate(wob);
        portraitFlash = Math.sin(time * 10) > 0.55;
      } else if (demoMode === 'dying') {
        const p = (time * 0.55) % 1;
        let rot = 0;
        let alpha = 1;
        let dropY = 0;
        if (p < 0.42) {
          rot = Math.sin(p * 20) * 0.15;
        } else {
          const fp = (p - 0.42) / 0.58;
          const ease = Math.min(1, fp * fp * 1.45);
          rot = -ease * 1.42;
          dropY = ease * 10 * scale;
          if (fp > 0.68) alpha = Math.max(0.15, 1 - (fp - 0.68) / 0.32);
        }
        ctx.globalAlpha *= alpha;
        ctx.translate(0, dropY);
        ctx.rotate(rot);
      } else if (demoMode === 'walk') {
        const step = Math.sin(time * 4.6);
        const hop = Math.abs(step) * 4.2 * scale;
        ctx.translate(0, -hop);
        ctx.rotate(Math.cos(time * 4.6) * 0.055);
        ctx.scale(1 + Math.abs(step) * 0.025, 1 - Math.abs(step) * 0.025);
      }
      if (portraitFlash) {
        drawTintedSprite(ctx, drawSprite, 0, 0, drawSprite.naturalWidth || 256, drawSprite.naturalHeight || 256, -sz * 0.5, -sz, sz, sz, '#ffffff', 0.5);
      } else {
        ctx.drawImage(drawSprite, -sz * 0.5, -sz, sz, sz);
      }
      ctx.restore();
      return;
    }
    const def = window.PVZ.Config.ZOMBIES[type];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    this.drawZombieBody(ctx, type, time, {
      hp: def.hp,
      maxHp: def.hp,
      armorHp: def.armorHp || 0,
      maxArmorHp: def.armorHp || 0,
      shieldHp: def.shieldHp || 0,
      maxShieldHp: def.shieldHp || 0,
      hasPole: !!def.hasPole,
      enraged: false,
      eating: false,
      inWater: type === 'ducky',
      isBoss: !!def.isBoss,
      armLost: false
    });
    ctx.restore();
  };

  Renderer.drawZombieBody = function (ctx, type, t, state = {}) {
    // 冰车僵尸（独立载具建模）
    if (type === 'zomboni') {
      const rumble = Math.sin(t * 28) * 1.3;
      ctx.translate(0, rumble);
      // 车体阴影与后轮
      ctx.fillStyle = '#212529';
      ctx.beginPath();
      ctx.arc(-20, 22, 13, 0, Math.PI * 2);
      ctx.arc(20, 22, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#adb5bd';
      ctx.beginPath();
      ctx.arc(-20, 22, 6, 0, Math.PI * 2);
      ctx.arc(20, 22, 6, 0, Math.PI * 2);
      ctx.fill();

      // 驾驶僵尸（戴雪地棉帽）
      ctx.fillStyle = '#8fa876';
      ctx.strokeStyle = '#293321';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(10, -28, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1971c2';
      ctx.beginPath();
      ctx.arc(10, -34, 13, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(6, -28, 3, 0, Math.PI * 2);
      ctx.fill();

      // 制冰车车身
      const cg = ctx.createLinearGradient(0, -24, 0, 20);
      cg.addColorStop(0, '#f8f9fa');
      cg.addColorStop(0.55, '#dee2e6');
      cg.addColorStop(1, '#adb5bd');
      ctx.fillStyle = cg;
      ctx.strokeStyle = '#212529';
      ctx.lineWidth = 2.6;
      roundedRect(ctx, -36, -16, 72, 34, 8);
      ctx.fill();
      ctx.stroke();

      // 红色赛车条纹与标志 "Z"
      ctx.fillStyle = '#e03131';
      ctx.fillRect(-35, -3, 70, 9);
      ctx.fillStyle = '#fff';
      ctx.font = '900 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Z', -10, 6);

      // 排气管
      ctx.fillStyle = '#495057';
      ctx.fillRect(26, -34, 7, 20);
      ctx.strokeRect(26, -34, 7, 20);
      // 车头铲雪板
      ctx.fillStyle = '#74c0fc';
      ctx.beginPath();
      ctx.moveTo(-36, -6);
      ctx.lineTo(-46, 16);
      ctx.lineTo(-34, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      return;
    }

    const isBoss = type === 'gargantuar';
    const isImp = type === 'imp';
    const isFootball = type === 'football';
    const isDancer = type === 'dancing' || type === 'backup';
    const isDucky = type === 'ducky' || state.inWater;

    const baseScale = isBoss ? 1.45 : isImp ? 0.68 : 1.0;
    ctx.scale(baseScale, baseScale);

    const stride = state.eating ? Math.sin(t * 10) * 0.14 : Math.sin(t * (state.enraged ? 11 : 5.2));
    const bob = Math.abs(stride) * 2.5;

    if (!isDucky) {
      ctx.strokeStyle = isFootball ? '#e9ecef' : isDancer ? '#212529' : '#3a4654';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, 8 - bob);
      ctx.lineTo(-9 + stride * 9, 31);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(6, 8 - bob);
      ctx.lineTo(10 - stride * 9, 31);
      ctx.stroke();
      ctx.fillStyle = '#2b221c';
      ctx.beginPath();
      ctx.ellipse(-12 + stride * 9, 32, 7, 3.8, 0, 0, Math.PI * 2);
      ctx.ellipse(7 - stride * 9, 32, 7, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(0, -6 - bob);
    ctx.rotate(-0.07 + stride * 0.05);

    let coatColor = '#5e4c3e';
    if (isFootball) coatColor = '#c92a2a';
    else if (type === 'dancing') coatColor = '#7048e8';
    else if (type === 'backup') coatColor = '#ae3ec9';
    else if (type === 'polevaulter') coatColor = '#e8590c';
    else if (isBoss) coatColor = '#5c4b3b';

    const coatGrad = ctx.createLinearGradient(-14, -14, 14, 16);
    coatGrad.addColorStop(0, coatColor);
    coatGrad.addColorStop(1, '#261e19');
    ctx.fillStyle = coatGrad;
    ctx.strokeStyle = '#1b1510';
    ctx.lineWidth = 2.3;
    roundedRect(ctx, -14, -14, 28, 30, 8);
    ctx.fill();
    ctx.stroke();
    // 西装翻领与破损补丁细节
    ctx.strokeStyle = 'rgba(255, 240, 220, 0.16)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, -13); ctx.lineTo(-3, 2);
    ctx.moveTo(7, -13); ctx.lineTo(3, 2);
    ctx.stroke();

    if (!isFootball && !isDancer && !isBoss) {
      ctx.fillStyle = '#e6e1d3';
      ctx.beginPath();
      ctx.moveTo(-6, -14);
      ctx.lineTo(0, -2);
      ctx.lineTo(4, -14);
      ctx.fill();
      ctx.fillStyle = '#c92a2a';
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.lineTo(-5, 3);
      ctx.lineTo(-1, 6);
      ctx.lineTo(2, 2);
      ctx.closePath();
      ctx.fill();
    } else if (isFootball) {
      ctx.fillStyle = '#fff';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('88', 0, 5);
    }

    // 手臂（半血断臂后只剩残袖！）
    if (!state.armLost) {
      const armSwing = state.eating ? Math.sin(t * 14) * 5 : Math.sin(t * 5.2) * 4;
      ctx.strokeStyle = coatColor;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -7);
      ctx.lineTo(-24, -4 + armSwing);
      ctx.stroke();
      ctx.fillStyle = '#8fa876';
      ctx.beginPath();
      ctx.arc(-25, -4 + armSwing, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 头部
    ctx.save();
    ctx.translate(-3, -28);
    ctx.rotate(Math.sin(t * 4) * 0.06);

    const skinGrad = ctx.createRadialGradient(-5, -7, 2, 0, 0, 18);
    skinGrad.addColorStop(0, '#c8deaf');
    skinGrad.addColorStop(0.55, '#95ad7c');
    skinGrad.addColorStop(1, '#5d704a');
    ctx.fillStyle = skinGrad;
    ctx.strokeStyle = '#242e1c';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 16.5, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 额头反光与深邃眼窝影
    ctx.fillStyle = 'rgba(235, 255, 210, 0.25)';
    ctx.beginPath();
    ctx.ellipse(-4, -9, 6.5, 3, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(42, 54, 34, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-2, -3, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = state.enraged ? '#ff4d4d' : '#fff9db';
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-6, -3, 4.2, 0, Math.PI * 2);
    ctx.arc(3, -3.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(-7, -3, 1.8, 0, Math.PI * 2);
    ctx.arc(2, -3.5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3b1518';
    ctx.beginPath();
    ctx.ellipse(-3, 7, 7, state.eating ? 5.5 : 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(-6, 4.5, 3, 3);
    ctx.fillRect(0, 4.5, 3, 3);

    if (isDancer) {
      ctx.fillStyle = type === 'dancing' ? '#2b1b12' : '#59331c';
      ctx.beginPath();
      ctx.arc(2, -14, 15, 0, Math.PI * 2);
      ctx.arc(-10, -10, 10, 0, Math.PI * 2);
      ctx.arc(12, -9, 10, 0, Math.PI * 2);
      ctx.fill();
      if (type === 'dancing') {
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(-12, -6, 18, 5);
      }
    }

    if (state.armorHp > 0) {
      const aRatio = state.maxArmorHp ? state.armorHp / state.maxArmorHp : 1;
      if (type === 'conehead' || type === 'ducky') {
        ctx.fillStyle = '#fd7e14';
        ctx.strokeStyle = '#7a3303';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, -9);
        ctx.lineTo(-1, -36);
        ctx.lineTo(15, -9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.fillRect(-7, -21, 13, 4);
        if (aRatio < 0.55) {
          ctx.strokeStyle = '#3d1902';
          ctx.beginPath();
          ctx.moveTo(-4, -28);
          ctx.lineTo(3, -17);
          ctx.stroke();
        }
      } else if (type === 'buckethead') {
        const bg = ctx.createLinearGradient(-15, -34, 15, -8);
        bg.addColorStop(0, '#dee2e6');
        bg.addColorStop(0.5, '#adb5bd');
        bg.addColorStop(1, '#495057');
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#212529';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-15, -8);
        ctx.lineTo(-12, -33);
        ctx.lineTo(14, -31);
        ctx.lineTo(15, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e03131';
        ctx.fillRect(-9, -31, 6, 12);
        if (aRatio < 0.5) {
          ctx.strokeStyle = '#212529';
          ctx.beginPath();
          ctx.moveTo(-8, -22);
          ctx.lineTo(6, -15);
          ctx.stroke();
        }
      } else if (isFootball) {
        ctx.fillStyle = '#d92626';
        ctx.strokeStyle = '#4a0808';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, -5, 17, Math.PI * 0.9, Math.PI * 2.1);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#dee2e6';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-15, -2);
        ctx.lineTo(-15, 7);
        ctx.lineTo(-6, 7);
        ctx.stroke();
      }
    }
    ctx.restore();

    if (type === 'flag') {
      ctx.strokeStyle = '#6b4226';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-22, 6);
      ctx.lineTo(-22, -52);
      ctx.stroke();
      ctx.fillStyle = '#e03131';
      ctx.beginPath();
      ctx.moveTo(-22, -50);
      ctx.lineTo(6, -42 + Math.sin(t * 7) * 3);
      ctx.lineTo(-22, -30);
      ctx.closePath();
      ctx.fill();
    }

    if (type === 'polevaulter' && state.hasPole) {
      ctx.strokeStyle = '#dee2e6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-48, -14);
      ctx.lineTo(24, 14);
      ctx.stroke();
      ctx.strokeStyle = '#e03131';
      ctx.beginPath();
      ctx.moveTo(-48, -14);
      ctx.lineTo(-34, -9);
      ctx.stroke();
    }

    if (type === 'newspaper' && state.shieldHp > 0) {
      ctx.fillStyle = '#f1f3f5';
      ctx.strokeStyle = '#495057';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-30, -18, 17, 24);
      ctx.strokeRect(-30, -18, 17, 24);
      ctx.fillStyle = '#868e96';
      ctx.fillRect(-27, -14, 11, 3);
      ctx.fillRect(-27, -8, 11, 2);
      ctx.fillRect(-27, -3, 8, 2);
    }

    if (type === 'screendoor' && state.shieldHp > 0) {
      ctx.fillStyle = 'rgba(173, 181, 189, 0.85)';
      ctx.strokeStyle = '#343a40';
      ctx.lineWidth = 3;
      ctx.fillRect(-28, -32, 16, 54);
      ctx.strokeRect(-28, -32, 16, 54);
      ctx.strokeStyle = '#495057';
      ctx.lineWidth = 1;
      for (let gy = -26; gy < 20; gy += 7) {
        ctx.beginPath();
        ctx.moveTo(-28, gy);
        ctx.lineTo(-12, gy);
        ctx.stroke();
      }
    }

    if (isBoss) {
      ctx.save();
      ctx.rotate(state.eating ? -0.9 + Math.sin(t * 10) * 0.5 : 0.2);
      ctx.fillStyle = '#7a5230';
      ctx.strokeStyle = '#2b190a';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-4, -46, 10, 56);
      ctx.strokeRect(-4, -46, 10, 56);
      ctx.fillStyle = '#868e96';
      ctx.fillRect(-16, -42, 34, 6);
      ctx.restore();
    }
    ctx.restore();

    if (isDucky) {
      ctx.save();
      ctx.translate(0, 12);
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = '#b87a00';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 4, 24, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-20, -4, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f76707';
      ctx.beginPath();
      ctx.moveTo(-27, -4);
      ctx.lineTo(-34, -2);
      ctx.lineTo(-27, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(-22, -6, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  // ==================== 5. 子弹（含抛物线西瓜/冰瓜）、阳光、金币与能量豆 ====================
  Renderer.drawProjectile = function (ctx, p, time) {
    ctx.save();
    const arcY = p.arcHeight || 0;
    ctx.translate(p.x, p.y - arcY);

    // 原版 PvZ1 真实透视地面投影（随抛物线高度自动缩放淡化，屋顶精准贴合坡面瓦片）
    ctx.save();
    const groundY = (p.game && p.game.scene && p.game.scene.isRoof)
      ? (p.game.getRoofY(p.row, p.x) - (p.y - arcY) + 26)
      : (arcY + 30);
    const shScale = Math.max(0.42, 1 - arcY / 240);
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.24 * shScale).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, groundY, Math.max(4, p.radius * 0.95 * shScale), Math.max(2.2, 4.8 * shScale), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (p.kind === 'cobmissile' || p.kind === 'doom_missile' || p.kind === 'cryo_missile' || p.kind === 'solar_missile') {
      const isDoom = p.kind === 'doom_missile';
      const isCryo = p.kind === 'cryo_missile';
      const isSolar = p.kind === 'solar_missile';
      // 巨型核弹玉米导弹 / 紫色毁灭核弹 / 绝对零度冰核 / 太阳超新星核弹
      ctx.rotate(p.lobElapsed < p.lobDuration * 0.5 ? -0.55 : 0.65);
      const cg = ctx.createLinearGradient(-26, -12, 26, 12);
      if (isSolar) {
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.5, '#ffe066');
        cg.addColorStop(1, '#ff4d2e');
      } else if (isCryo) {
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.5, '#74c0fc');
        cg.addColorStop(1, '#1864ab');
      } else if (isDoom) {
        cg.addColorStop(0, '#f3d9fa');
        cg.addColorStop(0.5, '#ae3ec9');
        cg.addColorStop(1, '#2b1240');
      } else {
        cg.addColorStop(0, '#fff3bf');
        cg.addColorStop(0.55, '#ffd43b');
        cg.addColorStop(1, '#e67700');
      }
      ctx.fillStyle = cg;
      ctx.strokeStyle = isSolar ? '#7a2500' : isCryo ? '#0b3d70' : isDoom ? '#1a0629' : '#5c2c02';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, (isDoom || isCryo || isSolar) ? 32 : 28, (isDoom || isCryo || isSolar) ? 16 : 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isSolar ? '#fff3bf' : isCryo ? '#a5f3fc' : isDoom ? '#da77f2' : '#e03131';
      ctx.beginPath();
      ctx.arc((isDoom || isCryo || isSolar) ? 24 : 21, 0, (isDoom || isCryo || isSolar) ? 9 : 8, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.fill();
      ctx.fillStyle = isSolar ? '#ffd43b' : isCryo ? '#74c0fc' : isDoom ? '#e599f7' : '#ff922b';
      ctx.beginPath();
      ctx.moveTo(-26, -7);
      ctx.lineTo(-48, 0);
      ctx.lineTo(-26, 7);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'bowling_orb' || p.kind === 'thunder_bowling_orb') {
      const isT = p.kind === 'thunder_bowling_orb';
      ctx.rotate(p.angle || time * 12);
      const pal = isT
        ? ['#e0f7ff', '#38bdf8', '#1d4ed8']
        : p.ballTier === 2 ? ['#fff3bf', '#ff922b', '#c92a2a'] : p.ballTier === 1 ? ['#d0ebff', '#339af0', '#1864ab'] : ['#c3fae8', '#20c997', '#087f5b'];
      const bg = ctx.createRadialGradient(-4, -4, 2, 0, 0, p.radius);
      bg.addColorStop(0, pal[0]); bg.addColorStop(0.55, pal[1]); bg.addColorStop(1, pal[2]);
      ctx.fillStyle = bg;
      ctx.strokeStyle = isT ? '#ffe066' : '#1b1b22';
      ctx.lineWidth = isT ? 2.8 : 2.2;
      ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(-4, -4, 2.4, 0, Math.PI * 2); ctx.arc(4, -3, 2.4, 0, Math.PI * 2); ctx.arc(0, 4, 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'turkey_lob' || p.kind === 'phoenix_turkey_lob' || p.kind === 'turkey_runner' || p.kind === 'phoenix_runner') {
      const isPhx = p.kind === 'phoenix_turkey_lob' || p.kind === 'phoenix_runner';
      const bob = Math.abs(Math.sin(time * 18)) * 5;
      ctx.translate(0, -bob);
      if (isPhx) {
        const fg = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
        fg.addColorStop(0, 'rgba(255, 224, 102, 0.85)'); fg.addColorStop(1, 'rgba(255, 77, 46, 0)');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = isPhx ? '#e8590c' : '#b85d19';
      ctx.strokeStyle = '#4a1d04'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, 0, 15, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = isPhx ? '#ffe066' : '#f8f0dc';
      ctx.beginPath(); ctx.arc(13, -3, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff4d2e';
      ctx.beginPath(); ctx.moveTo(18, -3); ctx.lineTo(24, -1); ctx.lineTo(18, 2); ctx.closePath(); ctx.fill();
    } else if (p.kind === 'sticky_rice' || p.kind === 'void_rice') {
      const isVoid = p.kind === 'void_rice';
      const rg = ctx.createRadialGradient(-3, -3, 2, 0, 0, p.radius);
      rg.addColorStop(0, isVoid ? '#f3d9fa' : '#ffffff');
      rg.addColorStop(0.55, isVoid ? '#ae3ec9' : '#fff3bf');
      rg.addColorStop(1, isVoid ? '#2b0a4d' : '#d4a359');
      ctx.fillStyle = rg;
      ctx.strokeStyle = isVoid ? '#e599f7' : '#8d6e3f';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath(); ctx.arc(4, -p.radius, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'pokra_spear' || p.kind === 'crimson_spear') {
      const isFire = p.kind === 'crimson_spear';
      ctx.fillStyle = isFire ? '#ff6b35' : '#51cf66';
      ctx.strokeStyle = isFire ? '#ffe066' : '#1b4332';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, 0); ctx.lineTo(-14, -7); ctx.lineTo(-8, 0); ctx.lineTo(-14, 7); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (p.kind === 'gold_melon') {
      ctx.rotate(time * 9);
      const gm = ctx.createRadialGradient(-4, -4, 2, 0, 0, p.radius);
      gm.addColorStop(0, '#fffce0');
      gm.addColorStop(0.5, '#ffd43b');
      gm.addColorStop(1, '#b86800');
      ctx.fillStyle = gm;
      ctx.strokeStyle = '#5c3102';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'hypno_pea') {
      const hp = ctx.createRadialGradient(-3, -3, 1, 0, 0, p.radius);
      hp.addColorStop(0, '#ffdeeb');
      hp.addColorStop(0.5, '#f06595');
      hp.addColorStop(1, '#ae3ec9');
      ctx.fillStyle = hp;
      ctx.strokeStyle = '#5c104a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'plasma_fire') {
      // 4倍紫色等离子火球！
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius * 2.5);
      glow.addColorStop(0, 'rgba(243, 217, 250, 0.95)');
      glow.addColorStop(0.5, 'rgba(174, 62, 201, 0.65)');
      glow.addColorStop(1, 'rgba(174, 62, 201, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ae3ec9';
      ctx.beginPath();
      ctx.moveTo(p.radius, 0);
      ctx.lineTo(-p.radius * 2.4, -p.radius * 0.9);
      ctx.lineTo(-p.radius * 1.4, 0);
      ctx.lineTo(-p.radius * 2.4, p.radius * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f3d9fa';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'cherry_pea') {
      // 爆炸樱桃弹：气动拉伸 + 炽红尾焰 + 火星芯
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const tail = ctx.createLinearGradient(-p.radius * 2.8, 0, p.radius, 0);
      tail.addColorStop(0, 'rgba(255, 77, 46, 0)');
      tail.addColorStop(1, 'rgba(255, 140, 40, 0.72)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(0, -p.radius * 0.75); ctx.lineTo(-p.radius * 2.8, 0); ctx.lineTo(0, p.radius * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.scale(1.22, 0.9);
      const cg = ctx.createRadialGradient(-3, -3, 1, 0, 0, p.radius);
      cg.addColorStop(0, '#fff5f5');
      cg.addColorStop(0.45, '#ff4d4d');
      cg.addColorStop(1, '#8a0a0a');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(-p.radius * 0.65, -p.radius * 0.55, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'meatball') {
      // 汉堡多汁肉丸
      const mg = ctx.createRadialGradient(-3, -3, 1, 0, 0, p.radius);
      mg.addColorStop(0, '#e8985a');
      mg.addColorStop(0.6, '#9c4215');
      mg.addColorStop(1, '#4d1e07');
      ctx.fillStyle = mg;
      ctx.strokeStyle = '#2e1003';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'fire_corn' || p.kind === 'molten_butter') {
      ctx.rotate(time * 9);
      const isB = p.kind === 'molten_butter';
      ctx.fillStyle = isB ? '#ff922b' : '#ffd43b';
      ctx.strokeStyle = '#c92a2a';
      ctx.lineWidth = 2.2;
      if (isB) {
        roundedRect(ctx, -13, -10, 26, 20, 5);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255, 77, 46, 0.55)';
      ctx.beginPath();
      ctx.arc(-4, -4, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'enemy_pea') {
      // 植物僵尸射出的红圈敌方豌豆
      ctx.fillStyle = '#51cf66';
      ctx.strokeStyle = '#e03131';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'star' || p.kind === 'ice_star' || p.kind === 'fire_star') {
      ctx.rotate(time * 12);
      ctx.fillStyle = p.kind === 'ice_star' ? '#74c0fc' : p.kind === 'fire_star' ? '#ff922b' : '#ffe066';
      ctx.strokeStyle = p.kind === 'ice_star' ? '#1864ab' : p.kind === 'fire_star' ? '#c92a2a' : '#a65c00';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? p.radius * 1.35 : p.radius * 0.6;
        const a = (i * Math.PI) / 5;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'butter') {
      ctx.rotate(time * 7);
      ctx.fillStyle = '#ffe066';
      ctx.strokeStyle = '#b87a00';
      ctx.lineWidth = 2;
      roundedRect(ctx, -12, -9, 24, 18, 4);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'cabbage') {
      ctx.rotate(time * 10);
      const cg = ctx.createRadialGradient(-3, -3, 1, 0, 0, p.radius);
      cg.addColorStop(0, '#d8ff99');
      cg.addColorStop(0.55, '#69db2c');
      cg.addColorStop(1, '#2b8a3e');
      ctx.fillStyle = cg;
      ctx.strokeStyle = '#14521f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(235, 255, 200, 0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.55, 0.2, 2.4);
      ctx.stroke();
    } else if (p.kind === 'basketball') {
      ctx.rotate(time * 11);
      const bg = ctx.createRadialGradient(-4, -4, 2, 0, 0, p.radius);
      bg.addColorStop(0, '#ffa94d');
      bg.addColorStop(0.6, '#e8590c');
      bg.addColorStop(1, '#8c2d04');
      ctx.fillStyle = bg;
      ctx.strokeStyle = '#2b1003';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#2b1003';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-p.radius, 0); ctx.lineTo(p.radius, 0);
      ctx.moveTo(0, -p.radius); ctx.lineTo(0, p.radius);
      ctx.stroke();
    } else if (p.kind === 'kernel') {
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = '#9c5a04';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'melon' || p.kind === 'wintermelon') {
      const isIce = p.kind === 'wintermelon';
      ctx.rotate(time * 9);
      const mg = ctx.createRadialGradient(-4, -4, 2, 0, 0, p.radius);
      if (isIce) {
        mg.addColorStop(0, '#e7f5ff');
        mg.addColorStop(0.55, '#4dabf7');
        mg.addColorStop(1, '#1864ab');
      } else {
        mg.addColorStop(0, '#b2f252');
        mg.addColorStop(0.6, '#2f9e44');
        mg.addColorStop(1, '#14521f');
      }
      ctx.fillStyle = mg;
      ctx.strokeStyle = isIce ? '#1864ab' : '#0f3d16';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.15, p.radius * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 条纹
      ctx.strokeStyle = isIce ? 'rgba(255,255,255,0.65)' : '#14521f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-p.radius * 0.6, -p.radius * 0.7);
      ctx.quadraticCurveTo(0, 0, -p.radius * 0.6, p.radius * 0.7);
      ctx.moveTo(p.radius * 0.4, -p.radius * 0.7);
      ctx.quadraticCurveTo(0, 0, p.radius * 0.4, p.radius * 0.7);
      ctx.stroke();
    } else if (p.kind === 'fire' || p.kind === 'bluefire') {
      const isBlue = p.kind === 'bluefire';
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius * 2.4);
      glow.addColorStop(0, isBlue ? '#e0f7ff' : '#fff3bf');
      glow.addColorStop(0.45, isBlue ? '#38bdf8' : '#ff7b00');
      glow.addColorStop(1, 'rgba(255, 80, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isBlue ? '#0284c7' : '#ff4d2e';
      ctx.beginPath();
      ctx.moveTo(p.radius, 0);
      ctx.lineTo(-p.radius * 2.3, -p.radius * 0.85);
      ctx.lineTo(-p.radius * 1.4, 0);
      ctx.lineTo(-p.radius * 2.3, p.radius * 0.85);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isBlue ? '#bae6fd' : '#ffe066';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.95, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ice') {
      const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, p.radius);
      g.addColorStop(0, '#e8fbff');
      g.addColorStop(0.6, '#5cd6ff');
      g.addColorStop(1, '#1c7ed6');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#1864ab';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'homing_spine' || p.kind === 'ice_homing' || p.kind === 'phoenix_feather') {
      // 香蒲 / 寒冰香蒲 / 凤凰火羽全屏追踪刺
      const isIce = p.kind === 'ice_homing';
      const isPhx = p.kind === 'phoenix_feather';
      ctx.rotate(p.angle || 0);
      ctx.fillStyle = isPhx ? 'rgba(255, 90, 20, 0.45)' : isIce ? 'rgba(116, 192, 252, 0.45)' : (p.golden ? 'rgba(255, 224, 102, 0.4)' : 'rgba(255, 135, 135, 0.35)');
      ctx.beginPath();
      ctx.ellipse(-10, 0, 14, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isPhx ? '#ff6b6b' : isIce ? '#74c0fc' : (p.golden ? '#ffd43b' : '#f06595');
      ctx.strokeStyle = isPhx ? '#7a1600' : isIce ? '#1864ab' : (p.golden ? '#7a4100' : '#6e0d2e');
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-10, -5);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'spine') {
      // 仙人掌高速尖刺
      ctx.fillStyle = '#37b24d';
      ctx.strokeStyle = '#143d1a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, -4.5);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-10, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d8ff85';
      ctx.fillRect(-5, -1.5, 12, 2.5);
    } else if (p.kind === 'spore') {
      const g = ctx.createRadialGradient(-2, -2, 1, 0, 0, p.radius);
      g.addColorStop(0, '#f3d9fa');
      g.addColorStop(1, '#9c36b5');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 豌豆气动拉伸 + 翠绿流光尾焰 + 清透高光球体（去死黑边串珠感）
      const tail = ctx.createLinearGradient(-p.radius * 2.5, 0, 0, 0);
      tail.addColorStop(0, 'rgba(140, 233, 89, 0)');
      tail.addColorStop(1, 'rgba(168, 255, 71, 0.52)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(0, -p.radius * 0.68); ctx.lineTo(-p.radius * 2.5, 0); ctx.lineTo(0, p.radius * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.scale(1.18, 0.92);
      const g = ctx.createRadialGradient(-3, -3.5, 1, 0, 0, p.radius);
      g.addColorStop(0, '#f8ffd6');
      g.addColorStop(0.42, '#7ee83a');
      g.addColorStop(1, '#267d12');
      ctx.fillStyle = g;
      ctx.strokeStyle = 'rgba(20, 68, 8, 0.78)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(-p.radius * 0.3, -p.radius * 0.32, p.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  Renderer.drawSun = function (ctx, sun, time) {
    // 原版 PvZ1 阳光着陆接触阴影（随高度柔和变化，吸取时消失）
    const fadeAlpha = Math.min(1, sun.life / 1.4);
    const expireBlink = (!sun.collecting && sun.life < 2.8) ? (0.45 + 0.55 * Math.abs(Math.sin(time * 13))) : 1;
    if (!sun.collecting && sun.targetY) {
      const hAbove = Math.max(0, sun.targetY - sun.y);
      if (hAbove < 140) {
        ctx.save();
        const proximity = Math.max(0, 1 - hAbove / 140);
        ctx.globalAlpha = fadeAlpha * expireBlink * (0.08 + proximity * 0.2);
        ctx.fillStyle = '#000';
        const rx = (sun.small ? 14 : 19) * (0.55 + proximity * 0.45);
        ctx.beginPath();
        ctx.ellipse(sun.x, sun.targetY + 18, rx, rx * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(sun.x, sun.y);
    const pulse = 1 + Math.sin(time * 5 + sun.phase) * 0.05;
    const collectShrink = sun.collecting ? Math.max(0.55, Math.min(1, Math.hypot(sun.x - 48, sun.y - 44) / 140)) : 1;
    const sc = (sun.small ? 0.76 : 0.96) * pulse * collectShrink;
    ctx.scale(sc, sc);
    // 原版 PvZ1 阳光即将消失前闪烁提示
    ctx.globalAlpha = fadeAlpha * expireBlink;

    // 柔和低过曝日光外晕（与 Boss 深红烈焰火球彻底拉开色相）
    const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 32);
    halo.addColorStop(0, 'rgba(255, 250, 185, 0.56)');
    halo.addColorStop(0.55, 'rgba(255, 220, 80, 0.22)');
    halo.addColorStop(1, 'rgba(255, 220, 80, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(time * 1.15 + sun.phase);
    ctx.fillStyle = '#fcc419';
    for (let i = 0; i < 10; i++) {
      ctx.rotate(Math.PI / 5);
      ctx.beginPath();
      ctx.moveTo(-4, -18);
      ctx.lineTo(0, -29);
      ctx.lineTo(4, -18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const core = ctx.createRadialGradient(-5, -5, 2, 0, 0, 19);
    core.addColorStop(0, '#fffce0');
    core.addColorStop(0.6, '#ffd43b');
    core.addColorStop(1, '#f08c00');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Renderer.drawCoin = function (ctx, coin, time) {
    if (!coin.collecting && coin.targetY) {
      const hAbove = Math.max(0, coin.targetY - coin.y);
      ctx.save();
      ctx.globalAlpha = Math.min(1, coin.life / 1.4) * Math.max(0.08, 0.28 - hAbove * 0.002);
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(coin.x, coin.targetY + 14, Math.max(6, 13 - hAbove * 0.05), 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(coin.x, coin.y);
    ctx.globalAlpha = Math.min(1, coin.life / 1.4);
    const spin = 0.72 + 0.28 * Math.abs(Math.sin(time * 5 + coin.phase));

    if (coin.kind === 'diamond') {
      const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
      g.addColorStop(0, 'rgba(180, 245, 255, 0.9)');
      g.addColorStop(1, 'rgba(80, 210, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#74c0fc';
      ctx.strokeStyle = '#1864ab';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(14, -3);
      ctx.lineTo(0, 15);
      ctx.lineTo(-14, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e7f5ff';
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(6, -3);
      ctx.lineTo(0, 4);
      ctx.lineTo(-6, -3);
      ctx.closePath();
      ctx.fill();
    } else {
      const isGold = coin.kind === 'gold';
      ctx.scale(spin, 1);
      ctx.fillStyle = isGold ? '#ffd43b' : '#dee2e6';
      ctx.strokeStyle = isGold ? '#a66200' : '#495057';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, isGold ? 15 : 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isGold ? '#fff3bf' : '#f8f9fa';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('$', 0, 4.5);
    }
    ctx.restore();
  };

  Renderer.drawBowlingNut = function (ctx, nut) {
    const sp = window.PVZ.WorldArt.getSprite('plant_wallnut');
    ctx.save();
    ctx.translate(nut.x, nut.y);
    // 地面滚动阴影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 高速滚球风压速度线 + 多连撞金色光晕
    const moveAng = Math.atan2(nut.vy || 0, nut.vx || 380);
    ctx.save();
    ctx.rotate(moveAng);
    ctx.strokeStyle = nut.explosive
      ? 'rgba(255, 135, 75, 0.55)'
      : (nut.combo >= 2 ? 'rgba(255, 224, 102, 0.65)' : 'rgba(255, 255, 255, 0.42)');
    ctx.lineWidth = nut.combo >= 2 ? 3 : 2.2;
    ctx.lineCap = 'round';
    const tailLen = 22 + Math.min(26, (nut.combo || 0) * 6);
    ctx.beginPath();
    ctx.moveTo(-24, -10); ctx.lineTo(-24 - tailLen * 0.8, -10);
    ctx.moveTo(-28, 0); ctx.lineTo(-28 - tailLen, 0);
    ctx.moveTo(-24, 10); ctx.lineTo(-24 - tailLen * 0.75, 10);
    ctx.stroke();
    ctx.restore();

    if (nut.explosive || (nut.combo || 0) >= 2) {
      const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, nut.explosive ? 46 : 42);
      if (nut.explosive) {
        glow.addColorStop(0, 'rgba(255, 80, 40, 0.7)');
        glow.addColorStop(1, 'rgba(255, 80, 40, 0)');
      } else {
        glow.addColorStop(0, 'rgba(255, 224, 102, 0.52)');
        glow.addColorStop(1, 'rgba(255, 212, 59, 0)');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, nut.explosive ? 46 : 42, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(nut.rot);
    if (sp) {
      if (nut.explosive) {
        drawTintedSprite(ctx, sp, 0, 0, sp.naturalWidth || 256, sp.naturalHeight || 256, -36, -38, 72, 72, '#ff3b30', 0.48);
      } else {
        ctx.drawImage(sp, -36, -38, 72, 72);
      }
    } else {
      ctx.fillStyle = nut.explosive ? '#e03131' : '#b87c3e';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  Renderer.drawPlantFoodDrop = function (ctx, drop, time) {
    ctx.save();
    ctx.translate(drop.x, drop.y + Math.sin(time * 6) * 5);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
    glow.addColorStop(0, 'rgba(190, 255, 130, 0.95)');
    glow.addColorStop(0.5, 'rgba(80, 230, 40, 0.45)');
    glow.addColorStop(1, 'rgba(80, 230, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#51cf66';
    ctx.strokeStyle = '#1b5e12';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 11.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e9ffbe';
    ctx.beginPath();
    ctx.ellipse(-4, -3, 5.5, 3, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Renderer.drawVase = function (ctx, vase, time, isHovered = false, isRevealed = false) {
    const key = vase.isGreen ? 'prop_vase_green' : 'prop_vase_brown';
    const sp = window.PVZ.WorldArt.getSprite(key);
    ctx.save();
    ctx.translate(vase.x, vase.y);
    // 阴影
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 30, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 悬停金色呼吸选框提示
    if (isHovered) {
      const hp = 0.65 + 0.35 * Math.sin(time * 12);
      ctx.strokeStyle = `rgba(255, 224, 102, ${hp})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 26, 32, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (vase.isGreen || isRevealed) {
      const pulse = 0.55 + 0.35 * Math.sin(time * 5);
      const glow = ctx.createRadialGradient(0, -6, 8, 0, -6, 46);
      if (isRevealed) {
        glow.addColorStop(0, `rgba(255, 232, 120, ${0.45 + pulse * 0.25})`);
        glow.addColorStop(1, 'rgba(255, 196, 64, 0)');
      } else {
        glow.addColorStop(0, `rgba(110, 255, 130, ${pulse * 0.65})`);
        glow.addColorStop(1, 'rgba(60, 220, 90, 0)');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -6, 46, 0, Math.PI * 2);
      ctx.fill();
    }

    const wob = isHovered ? Math.sin(time * 22) * 0.09 : Math.sin(time * 2.2 + vase.phase) * 0.015;
    const sc = isHovered ? 1.12 : 1.0;
    ctx.translate(0, 32);
    ctx.rotate(wob);
    ctx.scale(sc, sc);
    ctx.save();
    if (isRevealed) ctx.globalAlpha = 0.56;
    if (sp) {
      if (isHovered) {
        drawTintedSprite(ctx, sp, 0, 0, sp.naturalWidth || 256, sp.naturalHeight || 256, -42, -84, 84, 84, '#fff9db', 0.22);
      } else {
        ctx.drawImage(sp, -42, -84, 84, 84);
      }
    } else {
      ctx.fillStyle = vase.isGreen ? '#2f9e44' : '#b86b3a';
      ctx.beginPath();
      ctx.ellipse(0, -34, 24, 34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 原版 PvZ1 路灯花 3×3 X光透视罐内神秘内容！
    if (isRevealed) {
      const innerKey = vase.rewardType === 'plant' ? `plant_${vase.rewardId}` : `zombie_${vase.rewardId}`;
      const innerSp = window.PVZ.WorldArt.getSprite(innerKey);
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = vase.rewardType === 'plant' ? 'rgba(43, 138, 62, 0.32)' : 'rgba(201, 42, 42, 0.32)';
      ctx.strokeStyle = vase.rewardType === 'plant' ? '#b2f2bb' : '#ffa8a8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -36, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (innerSp) {
        ctx.drawImage(innerSp, -20, -56, 40, 40);
      }
      ctx.restore();
    }
    ctx.restore();
  };

  // 砸罐子绿罐/植物罐卡片飞入顶部传送带动效
  Renderer.drawFlyingVaseCard = function (ctx, fc) {
    const sp = window.PVZ.WorldArt && window.PVZ.WorldArt.getSprite(`plant_${fc.plantId}`);
    ctx.save();
    ctx.translate(fc.x, fc.y);
    const sc = fc.scale || 1;
    ctx.scale(sc, sc);
    ctx.rotate(fc.rot || 0);
    ctx.fillStyle = '#e8f7d6';
    ctx.strokeStyle = '#3c7a1f';
    ctx.lineWidth = 2.5;
    roundedRect(ctx, -26, -32, 52, 64, 7);
    ctx.fill();
    ctx.stroke();
    if (sp) {
      ctx.drawImage(sp, -22, -26, 44, 44);
    }
    ctx.fillStyle = '#2b5816';
    ctx.font = '800 9px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('免费', 0, 26);
    ctx.restore();
  };

  Renderer.drawBrain = function (ctx, brain, time) {
    if (brain.eaten) return;
    const hpRatio = Math.max(0.22, (brain.hp !== undefined ? brain.hp : 100) / 100);
    const chewShake = (brain.bitePulse || 0) > 0 ? Math.sin(time * 55) * 2.6 : 0;
    ctx.save();
    ctx.translate(brain.x + chewShake, brain.y + Math.sin(time * 4 + brain.row) * 2.5);
    // 托盘
    ctx.fillStyle = '#dee2e6';
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 14, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 粉红大脑（随僵尸啃咬实时缩小抖动！）
    ctx.save();
    ctx.translate(0, 8 * (1 - hpRatio));
    ctx.scale(0.45 + 0.55 * hpRatio, 0.45 + 0.55 * hpRatio);
    const bg = ctx.createRadialGradient(-4, -4, 2, 0, 0, 20);
    bg.addColorStop(0, '#ffc9de');
    bg.addColorStop(0.65, '#f06595');
    bg.addColorStop(1, '#a61e4d');
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#5c102a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(-6, 0, 13, 12, -0.15, 0, Math.PI * 2);
    ctx.ellipse(7, 1, 12, 11, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 脑回纹路
    ctx.strokeStyle = '#861942';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-5, -2, 5, 0.4, 2.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6, 0, 4.5, 3.2, 5.8);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  };

  Renderer.drawZomboss = function (ctx, boss, time) {
    if (!boss || boss.dead) return;
    const sp = window.PVZ.WorldArt.getSprite('boss_zomboss');

    // 0. 蓄力阶段整行危险激光预警带！
    if (boss.state === 'fireball' || boss.state === 'iceball' || boss.state === 'voidball' || boss.state === 'dualball') {
      const isIce = boss.state === 'iceball';
      const isVoidBall = boss.state === 'voidball';
      const rm = boss.game.getRowMetrics(boss.targetRow);
      const pulse = 0.45 + 0.45 * Math.sin(time * 16);
      ctx.save();
      for (let cc = 0; cc < boss.game.scene.cols; cc++) {
        const sy = boss.game.scene.colSlopeY ? boss.game.scene.colSlopeY(cc) : 0;
        ctx.fillStyle = isVoidBall
          ? `rgba(174, 62, 201, ${0.18 + pulse * 0.2})`
          : isIce ? `rgba(56, 189, 248, ${0.14 + pulse * 0.16})` : `rgba(255, 77, 46, ${0.14 + pulse * 0.18})`;
        ctx.fillRect(rm.xLeft + cc * rm.cellW, rm.yTop + sy + 4, rm.cellW, rm.cellH - 8);
      }
      ctx.fillStyle = isVoidBall ? '#f3d9fa' : isIce ? '#e7f5ff' : '#fff3bf';
      ctx.strokeStyle = isVoidBall ? '#3b0a66' : isIce ? '#1864ab' : '#a61e1e';
      ctx.lineWidth = 4;
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      const warnTxt = isVoidBall ? '🌌 虚空裂隙炮预警！快用高甲护盾或集火打断！' : isIce ? '❄️ 冰球预警！快种【火爆辣椒】融化！' : '🔥 火球预警！快种【寒冰菇】熄灭！';
      ctx.strokeText(warnTxt, 640, rm.yCenter + 6);
      ctx.fillText(warnTxt, 640, rm.yCenter + 6);
      ctx.restore();
    }

    // 1. 房车空投红色预警阴影 + 深渊星渊陨石红紫倒计时预警圈 + 次元召唤星门！
    for (const m of (boss.meteors || [])) {
      ctx.save();
      const prog = 1 - Math.max(0, m.timer / (m.maxTimer || 1.75));
      ctx.strokeStyle = '#e599f7';
      ctx.lineWidth = 3.5;
      ctx.fillStyle = `rgba(174, 62, 201, ${0.16 + prog * 0.28})`;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y + 8, 48, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y + 8, 48 * prog, 28 * prog, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`☄️ ${m.timer.toFixed(1)}s`, m.x, m.y + 12);
      ctx.restore();
    }
    for (const pt of (boss.portals || [])) {
      ctx.save();
      ctx.translate(pt.x, pt.y - 6);
      ctx.rotate(time * 4.5);
      const pg = ctx.createRadialGradient(0, 0, 6, 0, 0, 44);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.35, 'rgba(218, 119, 242, 0.92)');
      pg.addColorStop(0.75, 'rgba(95, 61, 196, 0.65)');
      pg.addColorStop(1, 'rgba(20, 8, 40, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 44, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const v of boss.vans) {
      ctx.save();
      if (!v.impacted) {
        const warnPulse = 0.45 + 0.45 * Math.sin(time * 18);
        const dropProg = Math.max(0, 1 - v.timer / 2.8);
        // 地面随高度扩大的黑色压迫投影 + 红色预警框
        ctx.fillStyle = `rgba(15, 8, 6, ${0.18 + dropProg * 0.45})`;
        ctx.beginPath();
        ctx.ellipse(v.x, v.y + 32, 62 + dropProg * 48, 22 + dropProg * 20, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 45, 45, ${warnPulse * 0.34})`;
        ctx.strokeStyle = '#ff4d4d';
        ctx.lineWidth = 3.5;
        roundedRect(ctx, v.x - 105, v.y - 44, 210, 148, 14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#4a0c0c';
        ctx.lineWidth = 3.5;
        ctx.font = '900 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText(`🚐 房车空投 ${v.timer.toFixed(1)}s`, v.x, v.y + 30);
        ctx.fillText(`🚐 房车空投 ${v.timer.toFixed(1)}s`, v.x, v.y + 30);

        // 最后 0.85 秒：真实复古房车从高空呼啸砸落！
        if (v.timer < 0.85) {
          const f = Math.max(0, v.timer / 0.85);
          const vanY = v.y - 540 * f * f;
          const vanRot = -0.18 * f;
          ctx.save();
          ctx.translate(v.x, vanY);
          ctx.rotate(vanRot);
          // 高空下坠气流速度线
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.lineWidth = 3;
          for (let li = -2; li <= 2; li++) {
            ctx.beginPath();
            ctx.moveTo(li * 32, -62);
            ctx.lineTo(li * 32, -135 - Math.abs(li) * 12);
            ctx.stroke();
          }
          // 复古米白蓝条纹房车本体
          ctx.fillStyle = '#f1f3f5';
          ctx.strokeStyle = '#2b3035';
          ctx.lineWidth = 3.2;
          roundedRect(ctx, -84, -46, 168, 76, 14);
          ctx.fill();
          ctx.stroke();
          // 车顶行李架 + 车身经典水鸭蓝条纹
          ctx.fillStyle = '#15aabf';
          ctx.fillRect(-82, -2, 164, 18);
          ctx.fillStyle = '#74c0fc';
          ctx.strokeStyle = '#1c3d52';
          ctx.lineWidth = 2.4;
          roundedRect(ctx, -68, -34, 42, 26, 5);
          ctx.fill(); ctx.stroke();
          roundedRect(ctx, -16, -34, 44, 24, 5);
          ctx.fill(); ctx.stroke();
          roundedRect(ctx, 38, -34, 34, 24, 5);
          ctx.fill(); ctx.stroke();
          // 车轮
          [-48, 48].forEach((wx) => {
            ctx.fillStyle = '#212529';
            ctx.beginPath();
            ctx.arc(wx, 30, 17, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ced4da';
            ctx.beginPath();
            ctx.arc(wx, 30, 8, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
        }
      } else {
        // 砸地瞬间：裂纹冲击 + 压扁弹起渐隐的房车残骸！
        const ip = 1 - Math.max(0, v.impactTimer / (v.maxImpact || 0.85));
        const alpha = ip > 0.48 ? Math.max(0, 1 - (ip - 0.48) / 0.52) : 1;
        ctx.globalAlpha = alpha;
        // 屋顶瓦片放射状裂痕
        ctx.strokeStyle = 'rgba(42, 16, 6, 0.78)';
        ctx.lineWidth = 3.2;
        for (let k = 0; k < 7; k++) {
          const ang = (k / 7) * Math.PI * 2 + 0.2;
          ctx.beginPath();
          ctx.moveTo(v.x, v.y + 20);
          ctx.lineTo(v.x + Math.cos(ang) * (75 + (k % 2) * 28), v.y + 20 + Math.sin(ang) * 42);
          ctx.stroke();
        }
        const bounceY = ip < 0.25 ? Math.sin(ip * Math.PI * 4) * -10 : 0;
        const squashX = ip < 0.18 ? 1.14 : 1.0;
        const squashY = ip < 0.18 ? 0.82 : 0.92;
        ctx.save();
        ctx.translate(v.x, v.y + 8 + bounceY);
        ctx.scale(squashX, squashY);
        ctx.fillStyle = '#e9ecef';
        ctx.strokeStyle = '#2b3035';
        ctx.lineWidth = 3.2;
        roundedRect(ctx, -84, -46, 168, 76, 14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#15aabf';
        ctx.fillRect(-82, -2, 164, 18);
        ctx.fillStyle = '#495057';
        roundedRect(ctx, -68, -34, 42, 26, 5); ctx.fill();
        roundedRect(ctx, -16, -34, 44, 24, 5); ctx.fill();
        [-48, 48].forEach((wx) => {
          ctx.fillStyle = '#212529';
          ctx.beginPath();
          ctx.arc(wx, 30, 17, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }
      ctx.restore();
    }

    // 原版 PvZ1 僵王机甲巨足踩踏 2×2 预警阴影 + 巨型铆钉钢铁机甲大脚砸地动画！
    for (const st of (boss.stomps || [])) {
      ctx.save();
      const drawMechaFoot = (fx, fy, squashX = 1, squashY = 1) => {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(squashX, squashY);
        // 粗壮钢铁液压小腿柱（向上延伸至屏幕外）
        const legGrad = ctx.createLinearGradient(-44, 0, 44, 0);
        legGrad.addColorStop(0, '#4a554c');
        legGrad.addColorStop(0.45, '#7e8f7f');
        legGrad.addColorStop(1, '#323a33');
        ctx.fillStyle = legGrad;
        ctx.strokeStyle = '#1d221e';
        ctx.lineWidth = 3.5;
        ctx.fillRect(-40, -520, 80, 470);
        ctx.strokeRect(-40, -520, 80, 470);
        // 侧面液压活塞杆
        ctx.fillStyle = '#adb5bd';
        ctx.fillRect(-52, -320, 12, 250);
        ctx.strokeRect(-52, -320, 12, 250);
        ctx.fillRect(40, -320, 12, 250);
        ctx.strokeRect(40, -320, 12, 250);
        // 发光橙红踝关节护环
        ctx.fillStyle = '#5c665d';
        roundedRect(ctx, -56, -78, 112, 34, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ff6b35';
        ctx.beginPath();
        ctx.arc(-28, -61, 6, 0, Math.PI * 2);
        ctx.arc(28, -61, 6, 0, Math.PI * 2);
        ctx.fill();
        // 巨型三趾铆钉钢铁大脚掌
        const footGrad = ctx.createLinearGradient(0, -52, 0, 34);
        footGrad.addColorStop(0, '#6e7c70');
        footGrad.addColorStop(0.6, '#485249');
        footGrad.addColorStop(1, '#262b27');
        ctx.fillStyle = footGrad;
        roundedRect(ctx, -78, -48, 156, 76, 18);
        ctx.fill();
        ctx.stroke();
        // 脚底重装金属趾甲块 + 铆钉
        ctx.fillStyle = '#343c35';
        [-50, 0, 50].forEach((tx) => {
          roundedRect(ctx, tx - 20, 6, 40, 26, 7);
          ctx.fill();
          ctx.stroke();
        });
        ctx.fillStyle = '#ced4da';
        [-56, -24, 24, 56].forEach((rx) => {
          ctx.beginPath();
          ctx.arc(rx, -26, 3.8, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      };

      if (!st.impacted) {
        const prog = 1 - Math.max(0, st.timer / (st.maxTimer || 2.4));
        const pulse = 0.55 + 0.45 * Math.sin(time * 16);
        // 随巨脚逼近而不断变大变黑的地面阴影
        ctx.fillStyle = `rgba(12, 10, 8, ${0.22 + prog * 0.48})`;
        ctx.beginPath();
        ctx.ellipse(st.x, st.y + 32, 46 + prog * 48, 18 + prog * 24, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(25, 18, 15, ${0.18 + prog * 0.22})`;
        ctx.strokeStyle = `rgba(255, 146, 43, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 3.5;
        roundedRect(ctx, st.x - 86, st.y - 42, 172, 142, 16);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe066';
        ctx.strokeStyle = '#2a1204';
        ctx.lineWidth = 3.5;
        ctx.font = '900 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText(`🦶 巨足踩踏 ${st.timer.toFixed(1)}s`, st.x, st.y + 30);
        ctx.fillText(`🦶 巨足踩踏 ${st.timer.toFixed(1)}s`, st.x, st.y + 30);

        // 最后 0.75 秒：巨型铆钉钢铁机甲大脚轰然压顶坠落！
        if (st.timer < 0.75) {
          const f = Math.max(0, st.timer / 0.75);
          const footY = st.y + 18 - 520 * f * f;
          drawMechaFoot(st.x, footY, 1, 1);
        }
      } else {
        // 巨足重重踩实屋顶（裂痕+压扁冲击），驻留 0.45s 后再缓缓抬回高空！
        const ip = 1 - Math.max(0, st.impactTimer / (st.maxImpact || 0.92));
        // 屋顶放射状砸裂纹
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - ip * 0.85);
        ctx.strokeStyle = 'rgba(38, 14, 5, 0.82)';
        ctx.lineWidth = 3.5;
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(st.x, st.y + 30);
          ctx.lineTo(st.x + Math.cos(ang) * (72 + (k % 2) * 26), st.y + 30 + Math.sin(ang) * 40);
          ctx.stroke();
        }
        ctx.restore();

        let liftY = 0;
        let sqX = 1;
        let sqY = 1;
        if (ip < 0.16) {
          sqX = 1.12;
          sqY = 0.88;
        } else if (ip > 0.5) {
          const lp = (ip - 0.5) / 0.5;
          liftY = -520 * lp * lp;
        }
        drawMechaFoot(st.x, st.y + 18 + liftY, sqX, sqY);
      }
      ctx.restore();
    }

    // 2. 巨型滚球（火球 / 冰球 / 虚空裂隙球 — 柔光羽化 + 旋转旋涡弧线 + 地面光斑！）
    for (const o of boss.orbs) {
      const isIce = o.kind === 'ice';
      const isVoidOrb = o.kind === 'void';
      // 贴地热浪/寒霜/虚空反射光斑
      ctx.save();
      const gRef = ctx.createRadialGradient(o.x, o.y + 38, 4, o.x, o.y + 38, 52);
      gRef.addColorStop(0, isVoidOrb ? 'rgba(174, 62, 201, 0.52)' : isIce ? 'rgba(116, 192, 252, 0.45)' : 'rgba(255, 77, 46, 0.48)');
      gRef.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gRef;
      ctx.beginPath();
      ctx.ellipse(o.x, o.y + 38, 52, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(o.x, o.y);
      // 外圈 Additive 柔光羽化
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const outerGlow = ctx.createRadialGradient(0, 0, 22, 0, 0, 64);
      outerGlow.addColorStop(0, isVoidOrb ? 'rgba(218, 119, 242, 0.72)' : isIce ? 'rgba(165, 243, 252, 0.62)' : 'rgba(255, 160, 50, 0.65)');
      outerGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 64, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.rotate(-time * 3.8);
      const grad = ctx.createRadialGradient(-10, -10, 6, 0, 0, 44);
      if (isVoidOrb) {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.35, '#da77f2');
        grad.addColorStop(0.75, '#5f3dc4');
        grad.addColorStop(1, '#120426');
      } else if (isIce) {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, '#74c0fc');
        grad.addColorStop(0.85, '#1971c2');
        grad.addColorStop(1, '#0b3d75');
      } else {
        grad.addColorStop(0, '#fff9db');
        grad.addColorStop(0.38, '#ff922b');
        grad.addColorStop(0.8, '#e03131');
        grad.addColorStop(1, '#6b0f0f');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 43, 0, Math.PI * 2);
      ctx.fill();
      // 内部 3 条旋转烈焰/冰裂旋涡弧线
      ctx.strokeStyle = isIce ? 'rgba(231, 245, 255, 0.8)' : 'rgba(255, 232, 120, 0.78)';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      for (let a = 0; a < 3; a++) {
        const ang = (a * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, 26, ang, ang + 1.15);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. 僵王博士全身高清手绘巨型机甲本体（脚底锚点 + 液压呼吸 + 低头蓄力俯冲 + 排气管蒸汽！）
    const rowY = boss.game.getRowMetrics(boss.targetRow).yCenter;
    const baseFootY = 532 + Math.sin(time * 2.2) * 4;
    const targetFootY = Math.min(625, Math.max(430, rowY + 185));
    const curY = baseFootY + (targetFootY - baseFootY) * boss.headDip;
    const curX = boss.x - boss.headDip * 48;

    ctx.save();
    ctx.translate(curX, curY);

    // 机甲双层柔化接地接触阴影（AO）
    const shGrad = ctx.createRadialGradient(-8, -8, 18, -8, -8, 148);
    shGrad.addColorStop(0, 'rgba(8, 10, 8, 0.56)');
    shGrad.addColorStop(0.58, 'rgba(8, 10, 8, 0.26)');
    shGrad.addColorStop(1, 'rgba(8, 10, 8, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(-8, -8, 148, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    // 究极冰火 / 虚空泰坦机甲专属能量场（置于机甲背后增强轮廓层次）
    if (boss.isVoid && boss.state !== 'dying') {
      ctx.save();
      const vPulse = 0.88 + 0.12 * Math.sin(time * 5.2);
      const vGlow = ctx.createRadialGradient(-10, -210, 20, -10, -210, 195 * vPulse);
      vGlow.addColorStop(0, 'rgba(174, 62, 201, 0.42)');
      vGlow.addColorStop(0.6, 'rgba(95, 61, 196, 0.18)');
      vGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = vGlow;
      ctx.beginPath();
      ctx.arc(-10, -210, 195 * vPulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 119, 242, 0.72)';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([16, 10]);
      ctx.beginPath();
      ctx.arc(-10, -210, 178, -time * 1.4, -time * 1.4 + Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (boss.isHybrid && boss.state !== 'dying') {
      const hPulse = 0.88 + 0.12 * Math.sin(time * 5.5);
      const auraH = ctx.createRadialGradient(-14, -210, 16, -14, -210, 185 * hPulse);
      auraH.addColorStop(0, boss.phase >= 2 ? 'rgba(255, 110, 40, 0.36)' : 'rgba(56, 189, 248, 0.36)');
      auraH.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = auraH;
      ctx.beginPath();
      ctx.arc(-14, -210, 185 * hPulse, 0, Math.PI * 2);
      ctx.fill();
      if (boss.phase >= 3) {
        ctx.save();
        ctx.strokeStyle = 'rgba(229, 153, 247, 0.72)';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.arc(-14, -210, 175, time * 1.3, time * 1.3 + Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 背后排气管动态蒸汽/烟雾
    if (boss.state !== 'dying') {
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const p = (time * 0.75 + i * 0.25) % 1;
        const px = 42 + i * 16 + p * 22;
        const py = -318 - p * 62;
        const rad = 8 + p * 18;
        ctx.globalAlpha = (1 - p) * 0.36;
        ctx.fillStyle = boss.isVoid ? '#d0bfff' : boss.phase >= 3 ? '#ffa8a8' : '#dee2e6';
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const shakeX = boss.hitFlash > 0 ? (Math.random() - 0.5) * 9 : 0;
    const mechBreath = Math.sin(time * 2.5) * 0.014;
    const crouchY = 1 - boss.headDip * 0.075 + mechBreath;
    const crouchX = 1 + boss.headDip * 0.045 - mechBreath * 0.7;

    ctx.translate(shakeX, 0);
    ctx.rotate(-boss.headDip * 0.16);
    ctx.scale(crouchX, crouchY);

    let bossTintColor = null;
    let bossTintAlpha = 0;
    if (boss.hitFlash > 0) { bossTintColor = '#ffffff'; bossTintAlpha = 0.52; }
    else if (boss.state === 'stunned') { bossTintColor = '#38bdf8'; bossTintAlpha = 0.42; }
    else if (boss.isVoid) { bossTintColor = boss.phase >= 3 ? '#ae3ec9' : '#7950f2'; bossTintAlpha = boss.phase >= 3 ? 0.42 : 0.30; }
    else if (boss.isHybrid && boss.phase >= 3) { bossTintColor = '#ff4d2e'; bossTintAlpha = 0.34; }
    else if (boss.isHybrid && boss.phase === 2) { bossTintColor = '#ff922b'; bossTintAlpha = 0.22; }

    if (sp) {
      drawTintedSprite(ctx, sp, 0, 0, sp.naturalWidth || 512, sp.naturalHeight || 512, -205, -392, 396, 396, bossTintColor, bossTintAlpha);
    }

    // 原版 PvZ1 僵王多阶段战损反馈：血量 <66% 冒黑烟，<33% 爆出电弧火花！
    const bossHpRatio = boss.hp / Math.max(1, boss.maxHp);
    if (boss.state !== 'dying' && bossHpRatio < 0.66) {
      ctx.save();
      const smokeCnt = bossHpRatio < 0.33 ? 6 : 3;
      for (let s = 0; s < smokeCnt; s++) {
        const spT = (time * 0.9 + s * (1 / smokeCnt)) % 1;
        const sx = -45 + (s % 3) * 42 + Math.sin(time * 2 + s) * 10;
        const sy = -220 - spT * 95;
        ctx.globalAlpha = (1 - spT) * 0.44;
        ctx.fillStyle = '#2b2d30';
        ctx.beginPath();
        ctx.arc(sx, sy, 10 + spT * 20, 0, Math.PI * 2);
        ctx.fill();
      }
      if (bossHpRatio < 0.33 && Math.sin(time * 26) > 0.25) {
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = Math.sin(time * 40) > 0 ? '#74c0fc' : '#ffd43b';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-24, -205);
        ctx.lineTo(-42, -188);
        ctx.lineTo(-18, -176);
        ctx.lineTo(-34, -158);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 原版 PvZ1 僵王博士战败举小白旗投降彩蛋！
    if (boss.state === 'dying') {
      ctx.save();
      const wave = Math.sin(time * 14) * 0.24;
      ctx.translate(-34, -372);
      ctx.rotate(-0.18 + wave);
      ctx.strokeStyle = '#e9ecef';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -64);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#adb5bd';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.quadraticCurveTo(22, -68 + Math.sin(time * 18) * 5, 44, -58);
      ctx.lineTo(44, -34);
      ctx.quadraticCurveTo(22, -40 + Math.sin(time * 18) * 5, 0, -36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 低头/冰封僵直时的弱点暴露提示
    if ((boss.headDown || boss.state === 'stunned') && boss.state !== 'dying') {
      ctx.save();
      const vp = 0.65 + 0.35 * Math.sin(time * 10);
      ctx.globalAlpha = vp;
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#2a1204';
      ctx.lineWidth = 3.5;
      const tip = boss.state === 'stunned' ? '❄️ 冰封僵直 · 全力集火!' : '⚡ 弱点暴露 · 集火攻击!';
      ctx.strokeText(tip, -45, -402);
      ctx.fillStyle = boss.state === 'stunned' ? '#a5f3fc' : '#ffe066';
      ctx.fillText(tip, -45, -402);
      ctx.restore();
    }

    // 蓄力火球/冰球/虚空裂隙炮：精准对齐机甲金属大嘴的能量蓄力光核！
    if (boss.state === 'fireball' || boss.state === 'iceball' || boss.state === 'dualball' || boss.state === 'voidball') {
      const isIce = boss.state === 'iceball';
      const isDual = boss.state === 'dualball';
      const isVoidB = boss.state === 'voidball';
      const pulse = 0.78 + 0.22 * Math.sin(time * 18);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const aura = ctx.createRadialGradient(-74, -242, 6, -74, -242, 72 * pulse);
      aura.addColorStop(0, isVoidB ? 'rgba(243, 217, 250, 0.96)' : isDual ? 'rgba(255, 224, 102, 0.96)' : isIce ? 'rgba(205, 248, 255, 0.96)' : 'rgba(255, 240, 140, 0.96)');
      aura.addColorStop(0.5, isVoidB ? 'rgba(174, 62, 201, 0.68)' : isDual ? 'rgba(174, 62, 201, 0.62)' : isIce ? 'rgba(56, 189, 248, 0.58)' : 'rgba(255, 90, 20, 0.58)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(-74, -242, 72 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 投降白旗（击败瞬间从玻璃舱顶升起！）
    if (boss.state === 'dying') {
      ctx.strokeStyle = '#dee2e6';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-48, -372); ctx.lineTo(-48, -448);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#adb5bd';
      ctx.lineWidth = 2;
      ctx.fillRect(-46, -445, 68, 40);
      ctx.strokeRect(-46, -445, 68, 40);
    }

    ctx.restore();

    // 4. 顶部居中 Boss 巨型血条（上移至 by=98 避开顶排僵尸头 + 白色延迟掉血条 + 阶段刻度钉 + 深棕描边字！）
    ctx.save();
    const bw = boss.isHybrid ? 460 : 400;
    const bx = 640 - bw * 0.5;
    const by = 98;
    const pct = Math.max(0, boss.hp / boss.maxHp);
    const ghostPct = Math.max(pct, (boss.displayHp || boss.hp) / boss.maxHp);
    ctx.fillStyle = 'rgba(20, 12, 8, 0.90)';
    ctx.strokeStyle = boss.isHybrid ? (boss.phase >= 3 ? '#e599f7' : boss.phase === 2 ? '#ff6b6b' : '#74c0fc') : '#ffd43b';
    ctx.lineWidth = 2.8;
    roundedRect(ctx, bx - 5, by - 4, bw + 10, 28, 10);
    ctx.fill();
    ctx.stroke();

    // 白色缓动延迟掉血槽（Ghost HP）
    if (ghostPct > pct + 0.002) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      roundedRect(ctx, bx, by, Math.max(6, bw * ghostPct), 20, 7);
      ctx.fill();
    }

    const hpGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
    if (boss.isVoid) {
      hpGrad.addColorStop(0, '#5f3dc4');
      hpGrad.addColorStop(0.45, '#ae3ec9');
      hpGrad.addColorStop(0.8, '#f06595');
      hpGrad.addColorStop(1, '#ffe066');
    } else if (boss.isHybrid) {
      hpGrad.addColorStop(0, '#38bdf8');
      hpGrad.addColorStop(0.45, '#ae3ec9');
      hpGrad.addColorStop(0.8, '#ff4d2e');
      hpGrad.addColorStop(1, '#ffd43b');
    } else {
      hpGrad.addColorStop(0, '#ff4d2e');
      hpGrad.addColorStop(0.5, '#ff922b');
      hpGrad.addColorStop(1, '#ffd43b');
    }
    ctx.fillStyle = hpGrad;
    roundedRect(ctx, bx, by, Math.max(6, bw * pct), 20, 7);
    ctx.fill();

    // 阶段锁血刻度钉（三阶段 33%/66% 或 二阶段 50%）
    const ticks = boss.isHybrid ? [0.33, 0.66] : [0.5];
    ctx.strokeStyle = 'rgba(255, 250, 220, 0.85)';
    ctx.lineWidth = 2;
    ticks.forEach((tk) => {
      const tx = bx + bw * tk;
      ctx.beginPath();
      ctx.moveTo(tx, by - 2);
      ctx.lineTo(tx, by + 22);
      ctx.stroke();
    });

    ctx.font = '900 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = 'rgba(26, 12, 4, 0.92)';
    const rushPrefix = boss.game && boss.game.mode === 'bossrush' ? `[连战塔 ${(boss.game.bossRushStageIdx || 0) + 1}/3] ` : '';
    const bossTitle = boss.isVoid
      ? `${rushPrefix}🌌 深渊虚空泰坦僵王 [P${boss.phase}]  ${Math.ceil(boss.hp).toLocaleString()} / ${boss.maxHp.toLocaleString()}`
      : boss.isHybrid
        ? `${rushPrefix}${boss.bossTitle || '🔥❄️ 究极冰火机甲僵王'} [P${boss.phase}]  ${Math.ceil(boss.hp).toLocaleString()} / ${boss.maxHp.toLocaleString()}`
        : `🤖 僵王博士 · 僵尸机器人  ${Math.ceil(boss.hp)} / ${boss.maxHp}`;
    ctx.strokeText(bossTitle, 640, by + 10.5);
    ctx.fillStyle = '#fffdf5';
    ctx.fillText(bossTitle, 640, by + 10.5);
    ctx.restore();
  };

  // ==================== 浓雾遮罩层（路灯花照亮 + 三叶草吹散 + 轻量模式降分辨率节流） ====================
  let _fogCanvas = null;
  let _fogCtx = null;
  let _fogLastTime = -99;
  let _fogLastLightSig = '';
  let _fogScale = 1;
  Renderer.drawFogOverlay = function (ctx, game, time) {
    if (!game || !game.scene || !game.scene.hasFog) return;
    const clearAlpha = (game.fogClearTimer || 0) > 0
      ? Math.max(0, 1 - Math.min(1, game.fogClearTimer / 2.2))
      : 1.0;
    if (clearAlpha <= 0.02) return;

    const isLite = !!(window.PVZ.Perf && window.PVZ.Perf.liteMode);
    const targetScale = isLite ? 0.5 : 1.0;
    const fw = Math.round(1280 * targetScale);
    const fh = Math.round(720 * targetScale);
    if (!_fogCanvas || _fogScale !== targetScale) {
      _fogCanvas = document.createElement('canvas');
      _fogCanvas.width = fw;
      _fogCanvas.height = fh;
      _fogCtx = _fogCanvas.getContext('2d');
      _fogScale = targetScale;
      _fogLastTime = -99;
    }

    const getFogLightRadius = (p) => {
      if (p.type === 'plantern') return 250;
      if (p.type === 'omniverse_prism_god' || p.type === 'genesis_god_flower' || p.type === 'solar_cannon') return 210;
      if (p.type === 'solar_sage' || p.type === 'sun_torchwood' || p.type === 'inferno_torch' || p.type === 'plasma_torch' || p.type === 'dragon_fire_king' || p.type === 'twin_dragon_breath') return 165;
      if (p.type === 'torchwood' || p.type === 'torch_nut' || (p.def && p.def.igniteFire)) return 128;
      return 0;
    };

    const lightPlants = [];
    let lightSig = '';
    for (const p of game.plants) {
      if (p.dead) continue;
      const rad = getFogLightRadius(p);
      if (rad > 0) {
        lightPlants.push({ x: p.x, y: p.y, rad });
        lightSig += `${p.row},${p.col},${rad};`;
      }
    }

    const minInterval = isLite ? 0.055 : 0.032;
    if (Math.abs(time - _fogLastTime) >= minInterval || lightSig !== _fogLastLightSig) {
      _fogLastTime = time;
      _fogLastLightSig = lightSig;
      const fctx = _fogCtx;
      fctx.save();
      fctx.setTransform(1, 0, 0, 1, 0, 0);
      fctx.clearRect(0, 0, fw, fh);
      fctx.scale(targetScale, targetScale);

      // 1. 右半场流动的厚重银蓝夜雾（全屏纵向平滑羽化，彻底消除顶部硬边裁切）
      const fogLeft = game.scene.gridLeft + (game.scene.fogStartCol || 4) * game.scene.cellW - 36;
      const fg = fctx.createLinearGradient(fogLeft - 70, 0, fogLeft + 165, 0);
      fg.addColorStop(0, 'rgba(178, 208, 232, 0)');
      fg.addColorStop(0.45, 'rgba(192, 218, 238, 0.78)');
      fg.addColorStop(1, 'rgba(205, 226, 244, 0.92)');
      fctx.fillStyle = fg;
      fctx.fillRect(fogLeft - 70, 0, 1280 - fogLeft + 70, 720);

      // 翻涌云雾球增加立体雾气流动感（轻量模式减半云团数大幅降载）
      const puffCount = isLite ? 14 : 24;
      for (let i = 0; i < puffCount; i++) {
        const fx = fogLeft - 18 + ((i * (isLite ? 145 : 88) + Math.sin(time * 0.65 + i) * 36) % (1290 - fogLeft));
        const fy = 48 + (i % 7) * 96 + Math.cos(time * 0.85 + i * 1.3) * 20;
        const rad = (isLite ? 108 : 88) + (i % 3) * 32;
        const puff = fctx.createRadialGradient(fx, fy, 14, fx, fy, rad);
        puff.addColorStop(0, 'rgba(228, 243, 255, 0.52)');
        puff.addColorStop(0.65, 'rgba(196, 222, 242, 0.25)');
        puff.addColorStop(1, 'rgba(190, 216, 238, 0)');
        fctx.fillStyle = puff;
        fctx.beginPath();
        fctx.arc(fx, fy, rad, 0, Math.PI * 2);
        fctx.fill();
      }

      // 上下边缘柔和羽化，彻底消除硬矩形边界
      fctx.save();
      fctx.globalCompositeOperation = 'destination-in';
      const vFade = fctx.createLinearGradient(0, 0, 0, 720);
      vFade.addColorStop(0, 'rgba(0,0,0,0.35)');
      vFade.addColorStop(0.14, 'rgba(0,0,0,1)');
      vFade.addColorStop(0.92, 'rgba(0,0,0,1)');
      vFade.addColorStop(1, 'rgba(0,0,0,0.4)');
      fctx.fillStyle = vFade;
      fctx.fillRect(0, 0, 1280, 720);
      fctx.restore();

      // 2. 用 destination-out 在【路灯花】及各类火系/圣光/神级发光植物周围挖出明亮柔和的驱雾光圈！
      fctx.save();
      fctx.globalCompositeOperation = 'destination-out';
      for (const lp of lightPlants) {
        const hole = fctx.createRadialGradient(lp.x, lp.y, lp.rad * 0.34, lp.x, lp.y, lp.rad);
        hole.addColorStop(0, 'rgba(0,0,0,1)');
        hole.addColorStop(0.68, 'rgba(0,0,0,0.92)');
        hole.addColorStop(1, 'rgba(0,0,0,0)');
        fctx.fillStyle = hole;
        fctx.beginPath();
        fctx.arc(lp.x, lp.y, lp.rad, 0, Math.PI * 2);
        fctx.fill();
      }
      fctx.restore();
      fctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = clearAlpha;
    ctx.drawImage(_fogCanvas, 0, 0, 1280, 720);
    // 给路灯花与发光植物叠加暖金灯光晕，让驱雾光圈充满夜间温暖氛围
    for (const lp of lightPlants) {
      const haloR = Math.round(lp.rad * 0.6);
      const warm = ctx.createRadialGradient(lp.x, lp.y - 8, 12, lp.x, lp.y - 8, haloR);
      warm.addColorStop(0, 'rgba(255, 224, 102, 0.22)');
      warm.addColorStop(0.55, 'rgba(255, 196, 64, 0.08)');
      warm.addColorStop(1, 'rgba(255, 196, 64, 0)');
      ctx.fillStyle = warm;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y - 8, haloR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  // ==================== 戴夫自动钉耙陷阱 & 锤僵尸木槌绘制 ====================
  Renderer.drawPumpkinBack = function (ctx, plant) {
    ctx.save();
    ctx.translate(plant.x, plant.y + 8);
    const depthScale = plant.game ? plant.game.getRowMetrics(plant.row).depthScale : 1.0;
    ctx.scale(depthScale, depthScale);
    ctx.fillStyle = '#8a3405';
    ctx.strokeStyle = '#3b1502';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 6, 36, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4a1b02';
    ctx.beginPath();
    ctx.ellipse(0, 5, 28, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Renderer.drawRake = function (ctx, rake, time) {
    if (rake.used) return;
    ctx.save();
    ctx.translate(rake.x, rake.y + 18);
    const glint = 0.65 + 0.35 * Math.sin(time * 5 + rake.row);
    // 地面阴影
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 28, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // 木柄
    ctx.strokeStyle = '#6e3f19';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, 5);
    ctx.lineTo(14, -4);
    ctx.stroke();
    // 精钢铁齿头
    ctx.strokeStyle = '#dee2e6';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(10, -14);
    ctx.lineTo(18, 6);
    ctx.stroke();
    for (let i = -12; i <= 4; i += 5.5) {
      ctx.beginPath();
      ctx.moveTo(13 + i * 0.2, i);
      ctx.lineTo(24 + i * 0.2, i - 7);
      ctx.stroke();
    }
    // 金属反光提示星点
    ctx.fillStyle = `rgba(255, 243, 191, ${glint})`;
    ctx.beginPath();
    ctx.arc(19, -9, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Renderer.drawMallet = function (ctx, x, y, swingTimer, swingDur = 0.22) {
    ctx.save();
    ctx.translate(x + 20, y + 10);
    // 非线性挥击曲线：0~18% 高举蓄力 -> 18~48% 极速猛砸 -> 48~100% 弹性回弹！
    let swingAng = 0.24;
    let scaleX = 1;
    let scaleY = 1;
    let showArc = false;
    if (swingTimer > 0) {
      const p = 1 - Math.max(0, swingTimer / swingDur);
      if (p < 0.18) {
        const k = p / 0.18;
        swingAng = 0.24 + k * 0.48;
      } else if (p < 0.48) {
        const k = (p - 0.18) / 0.30;
        const ease = k * k;
        swingAng = 0.72 - ease * 1.98;
        scaleX = 1 + ease * 0.14;
        scaleY = 1 - ease * 0.1;
        showArc = k > 0.35;
      } else {
        const k = (p - 0.48) / 0.52;
        const ease = 1 - Math.pow(1 - k, 2);
        swingAng = -1.26 + ease * 1.5;
        showArc = k < 0.22;
      }
    }
    // 挥击金色残影弧
    if (showArc) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.72)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 14, 46, -2.25, -0.75);
      ctx.stroke();
      ctx.restore();
    }
    ctx.rotate(swingAng);
    ctx.scale(scaleX, scaleY);
    // 粗木柄
    ctx.fillStyle = '#b06d33';
    ctx.strokeStyle = '#3d1f07';
    ctx.lineWidth = 2.6;
    roundedRect(ctx, -5, -8, 10, 56, 4);
    ctx.fill();
    ctx.stroke();
    // 巨型红棕锤头
    const hg = ctx.createLinearGradient(-26, -30, 26, 2);
    hg.addColorStop(0, '#e8590c');
    hg.addColorStop(0.5, '#d9480f');
    hg.addColorStop(1, '#7a2505');
    ctx.fillStyle = hg;
    roundedRect(ctx, -28, -32, 56, 30, 8);
    ctx.fill();
    ctx.stroke();
    // 金箍圈
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(-10, -32, 20, 30);
    ctx.strokeRect(-10, -32, 20, 30);
    ctx.restore();
  };

  // 锤僵尸实时连击倍率徽章与倒计时能量条
  Renderer.drawWhackComboHUD = function (ctx, game, time) {
    if (!game || game.mode !== 'whack' || (game.whackCombo || 0) < 2 || (game.whackComboTimer || 0) <= 0) return;
    const ratio = Math.max(0, Math.min(1, game.whackComboTimer / 2.4));
    const combo = game.whackCombo;
    const bonusDmg = Math.min(180, combo * 18);
    const pulse = 1 + Math.max(0, (ratio - 0.82) * 0.65) + Math.sin(time * 12) * 0.025;
    ctx.save();
    ctx.translate(640, 118);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(26, 12, 8, 0.86)';
    ctx.strokeStyle = combo >= 5 ? '#ff6b6b' : '#ffd43b';
    ctx.lineWidth = 2.6;
    roundedRect(ctx, -112, -22, 224, 44, 12);
    ctx.fill();
    ctx.stroke();
    ctx.font = '900 18px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = combo >= 5 ? '#ff8787' : '#ffe066';
    ctx.fillText(`🔥 ${combo} 连击 · 锤伤 +${bonusDmg}`, 0, -1);
    // 衰减倒计时槽
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    roundedRect(ctx, -96, 8, 192, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = combo >= 5 ? '#ff4d2e' : '#ffd43b';
    roundedRect(ctx, -96, 8, Math.max(4, 192 * ratio), 7, 3.5);
    ctx.fill();
    ctx.restore();
  };

  window.PVZ.Renderer = Renderer;
})();
