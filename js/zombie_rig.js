window.PVZ = window.PVZ || {};

(function () {
  /**
   * 真正的 PopCap .reanim 风格 15 骨骼前向运动学 (FK) 僵尸动画引擎 v2
   * 覆盖全部 11 种人形僵尸：
   *   basic, flag, conehead, buckethead, screendoor, ducky,
   *   newspaper (读报+狂暴冲刺), football (橄榄球冲刺+可掉头盔),
   *   polevaulter (撑杆冲刺+腾空翻越), dancing & backup (迪斯科摇摆+爆炸头+墨镜)
   */

  const RIG_TYPES = new Set([
    'basic', 'flag', 'conehead', 'buckethead', 'screendoor', 'ducky',
    'newspaper', 'football', 'polevaulter', 'dancing', 'backup',
    'balloon', 'digger', 'jackbox', 'ladder',
    'blindbox', 'jalapenozombie', 'peazombie', 'gatlingzombie', 'mower_zombie', 'icecar_garg',
    'red_gargantuar', 'squash_zombie', 'tallnut_zombie', 'cattail_balloon',
    'cherry_zombie', 'icepea_zombie', 'mecha_football', 'golden_gargantuar',
    'void_walker', 'shield_mech', 'frost_mage', 'necromancer', 'obsidian_garg', 'cyber_disco'
  ]);

  function getPart(name) {
    const wa = window.PVZ.WorldArt;
    return wa && wa.getSprite ? wa.getSprite(`rig_${name}`) : null;
  }

  function isRigReady() {
    return !!(getPart('head') && getPart('torso') && getPart('thigh') && getPart('shin_foot') && getPart('forearm'));
  }

  // 根据僵尸类型获取服装色彩滤镜（保留高清手绘纹理细节同时区分睡衣/球衣/迪斯科服！）
  function getCostumeFilter(type, partKind) {
    if (type === 'newspaper' && (partKind === 'torso' || partKind === 'uarm' || partKind === 'thigh')) {
      return 'hue-rotate(175deg) saturate(1.15) brightness(1.32)'; // 浅蓝条纹睡衣
    }
    if (type === 'football') {
      if (partKind === 'torso' || partKind === 'uarm') return 'hue-rotate(-28deg) saturate(2.5) brightness(0.95)'; // 深红橄榄球衣
      if (partKind === 'thigh') return 'saturate(0.15) brightness(1.65)'; // 白色运动短裤
    }
    if (type === 'polevaulter') {
      if (partKind === 'torso' || partKind === 'uarm') return 'hue-rotate(-32deg) saturate(2.4) brightness(1.05)'; // 红运动背心
      if (partKind === 'thigh') return 'hue-rotate(-25deg) saturate(2.1) brightness(0.95)'; // 红运动短裤
    }
    if (type === 'dancing') {
      if (partKind === 'torso' || partKind === 'uarm' || partKind === 'thigh') {
        return 'hue-rotate(255deg) saturate(1.9) brightness(1.12)'; // 炫紫迪斯科礼服
      }
    }
    if (type === 'backup') {
      if (partKind === 'torso' || partKind === 'uarm' || partKind === 'thigh') {
        return 'hue-rotate(285deg) saturate(1.7) brightness(1.16)'; // 粉紫伴舞服
      }
    }
    if (type === 'balloon') {
      if (partKind === 'torso' || partKind === 'uarm') return 'hue-rotate(195deg) saturate(1.6) brightness(1.08)'; // 蓝白海员条纹衫
    }
    if (type === 'digger') {
      if (partKind === 'torso' || partKind === 'uarm' || partKind === 'thigh') {
        return 'hue-rotate(185deg) saturate(1.35) brightness(0.82)'; // 深蓝工装矿工背带裤
      }
    }
    if (type === 'jackbox') {
      if (partKind === 'torso' || partKind === 'uarm' || partKind === 'thigh') {
        return 'saturate(0.08) brightness(1.62)'; // 白色小丑拘束服
      }
    }
    if (type === 'ladder') {
      if (partKind === 'torso' || partKind === 'uarm') {
        return 'hue-rotate(192deg) saturate(1.25) brightness(0.95)'; // 蓝色工装衬衫
      }
    }
    if (type === 'blindbox') {
      if (partKind === 'torso' || partKind === 'uarm' || partKind === 'thigh') {
        return 'hue-rotate(275deg) saturate(2.1) brightness(1.08)'; // 神秘紫金盲盒礼服
      }
    }
    if (type === 'jalapenozombie') {
      if (partKind === 'torso' || partKind === 'uarm') {
        return 'hue-rotate(-34deg) saturate(2.8) brightness(1.02)'; // 焦红辣椒战衣
      }
    }
    if (type === 'peazombie' || type === 'gatlingzombie') {
      if (partKind === 'torso' || partKind === 'uarm') {
        return 'hue-rotate(75deg) saturate(1.7) brightness(0.95)'; // 植物伪装军绿服
      }
    }
    if (type === 'icecar_garg') {
      return 'hue-rotate(165deg) saturate(1.9) brightness(1.15)'; // 极寒冰霜巨兽
    }
    if (type === 'red_gargantuar') {
      return 'hue-rotate(-36deg) saturate(2.4) brightness(0.84)'; // 猩红地狱红眼巨人
    }
    if (type === 'golden_gargantuar') {
      return 'sepia(0.95) saturate(3.2) hue-rotate(-10deg) brightness(1.18)'; // 纯金财神巨人
    }
    if (type === 'mecha_football') {
      return 'hue-rotate(255deg) saturate(2.2) brightness(0.95)'; // 未来炫紫机甲橄榄球
    }
    if (type === 'icepea_zombie') {
      if (partKind === 'torso' || partKind === 'uarm') return 'hue-rotate(175deg) saturate(1.7) brightness(1.15)';
    }
    if (type === 'cattail_balloon') {
      if (partKind === 'torso' || partKind === 'uarm') return 'hue-rotate(-25deg) saturate(1.8) brightness(0.95)';
    }
    if (type === 'void_walker') return 'hue-rotate(250deg) saturate(2.1) brightness(0.75)';
    if (type === 'shield_mech') return 'hue-rotate(175deg) saturate(1.7) brightness(1.08)';
    if (type === 'frost_mage') return 'hue-rotate(162deg) saturate(1.8) brightness(1.22)';
    if (type === 'necromancer') return 'hue-rotate(270deg) saturate(1.6) brightness(0.72)';
    if (type === 'obsidian_garg') return 'hue-rotate(252deg) saturate(1.65) brightness(0.62) contrast(1.25)';
    if (type === 'cyber_disco') return 'hue-rotate(295deg) saturate(2.4) brightness(1.18)';
    return 'none';
  }

  function drawPart(ctx, img, w, h, ax, ay, darken = 0, filter = 'none') {
    if (!img) return;
    if (filter !== 'none') ctx.filter = filter;
    ctx.drawImage(img, -w * ax, -h * ay, w, h);
    if (filter !== 'none') ctx.filter = 'none';
    if (darken > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = `rgba(18, 28, 22, ${darken})`;
      ctx.fillRect(-w * ax, -h * ay, w, h);
      ctx.restore();
    }
  }

  // 计算步态的髋关节、膝关节角度（区分经典拖沓跛行 vs 橄榄球/撑杆/狂暴冲刺 vs 迪斯科律动）
  function solveLegPose(phase, isLimpLeg, paceScale, isSprint = false) {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    const swing = Math.max(0, s);

    if (isSprint) {
      const hipAngle = -c * 0.68 * paceScale;
      const kneeBend = 0.14 + Math.pow(swing, 0.78) * 0.88 * paceScale;
      return { hipAngle, kneeBend, footLift: swing * 12 };
    }

    const strideAmp = isLimpLeg ? 0.27 : 0.35;
    const hipAngle = -c * strideAmp * paceScale - (isLimpLeg ? 0.03 : 0);
    const kneeBend = 0.05 + Math.pow(swing, 0.85) * (isLimpLeg ? 0.38 : 0.50) * paceScale;
    const footLift = swing * (isLimpLeg ? 4.2 : 6.5) * paceScale;
    return { hipAngle, kneeBend, footLift };
  }

  let _offCanvas = null;
  let _offCtx = null;
  function getOffscreen() {
    if (!_offCanvas) {
      _offCanvas = document.createElement('canvas');
      _offCanvas.width = 260;
      _offCanvas.height = 260;
      _offCtx = _offCanvas.getContext('2d');
    }
    return { canvas: _offCanvas, ctx: _offCtx };
  }

  function renderSkeleton(ctx, type, state, t) {
    const headImg = getPart('head');
    const jawImg = getPart('jaw');
    const torsoImg = getPart('torso');
    const uArmImg = getPart('upper_arm');
    const fArmImg = getPart('forearm');
    const thighImg = getPart('thigh');
    const shinImg = getPart('shin_foot');
    const coneImg = getPart('cone');
    const bucketImg = getPart('bucket');
    const flagImg = getPart('flag');
    const doorImg = getPart('screendoor');
    const paperImg = getPart('newspaper');

    const eating = !!state.eating;
    const dying = !!state.dying;
    const armLost = !!state.armLost;
    const headLost = !!state.headLost || dying;
    const frozen = (state.freezeTimer || 0) > 0;
    const chilled = (state.chillTimer || 0) > 0;
    const inWater = !!state.inWater;
    const enraged = !!state.enraged;
    const hasPole = type === 'polevaulter' && !!state.hasPole;
    const vaulting = type === 'polevaulter' && !!state.vaulting;
    const isDisco = type === 'dancing' || type === 'backup';
    const isFlyingBalloon = type === 'balloon' && !!state.hasBalloon;
    const isDigger = type === 'digger';
    const isSprint = enraged || type === 'football' || hasPole;
    const recoil = Math.max(0, Math.min(1, state.hitRecoil || 0));
    const walkPhase = state.walkPhase != null ? state.walkPhase : (t * 4.2 + (state.animOffset || 0));
    const eatPhase = state.eatPhase != null ? state.eatPhase : (t * 7.8 + (state.animOffset || 0));
    const dp = dying ? Math.max(0, Math.min(1, state.deathProgress || 0)) : 0;

    // ============ 1. 解算全身骨骼关键帧姿态 ============
    let pelvisY = -44;
    let pelvisX = 0;
    let bodyTilt = -0.08;
    let torsoHunch = -0.06;
    let headBob = 0;
    let jawOpen = 0.06;

    let backLeg = { hipAngle: 0.18, kneeBend: 0.14, footLift: 0 };
    let frontLeg = { hipAngle: -0.22, kneeBend: 0.12, footLift: 0 };

    let backShoulder = 0.95;
    let backElbow = 0.25;
    let frontShoulder = 1.12;
    let frontElbow = 0.20;

    let fallAngle = 0;
    let fallDropY = 0;

    if (dying) {
      if (dp < 0.42) {
        const p1 = dp / 0.42;
        const stPhase = walkPhase + p1 * 5.2;
        backLeg = solveLegPose(stPhase + Math.PI, false, 0.9, false);
        frontLeg = solveLegPose(stPhase, true, 0.9, false);
        pelvisY = -43 + Math.sin(stPhase * 2) * 3.5 + p1 * 4;
        bodyTilt = -0.16 - p1 * 0.24 + Math.sin(p1 * 10) * 0.09;
        torsoHunch = -0.12 - p1 * 0.12;
        backShoulder = 1.35 + Math.sin(p1 * 12) * 0.45;
        backElbow = 0.35 + Math.cos(p1 * 10) * 0.3;
        frontShoulder = 0.75 - Math.sin(p1 * 12) * 0.45;
        frontElbow = 0.35;
      } else {
        const p2 = (dp - 0.42) / 0.58;
        const easeIn = Math.min(1, p2 * 1.45);
        const eased = easeIn < 0.82
          ? Math.pow(easeIn / 0.82, 2.2)
          : 1 - Math.sin(((easeIn - 0.82) / 0.18) * Math.PI) * 0.06;
        fallAngle = -eased * 1.46;
        fallDropY = eased * 8;
        pelvisY = -41 + eased * 6;
        backLeg = { hipAngle: 0.15 + eased * 0.45, kneeBend: 0.35 + eased * 0.65, footLift: 0 };
        frontLeg = { hipAngle: -0.1 + eased * 0.35, kneeBend: 0.45 + eased * 0.55, footLift: 0 };
        backShoulder = 1.45 - eased * 0.55;
        backElbow = 0.2;
        frontShoulder = 1.2 - eased * 0.45;
        frontElbow = 0.15;
      }
    } else if (vaulting) {
      // 撑杆跳空中腾跃大翻身！
      const vp = state.vaultProgress || 0;
      pelvisY = -44;
      fallAngle = -0.45 + vp * 1.15;
      bodyTilt = -0.25;
      backLeg = { hipAngle: -0.65 + vp * 0.9, kneeBend: 0.85, footLift: 0 };
      frontLeg = { hipAngle: 0.45 - vp * 0.8, kneeBend: 0.72, footLift: 0 };
      backShoulder = 1.75 - vp * 0.5;
      backElbow = 0.45;
      frontShoulder = 1.95 - vp * 0.6;
      frontElbow = 0.35;
      jawOpen = 0.32;
    } else if (isFlyingBalloon) {
      // 气球僵尸空中悬垂漂浮：右臂高举紧抓气球绳，双腿在半空轻快晃荡！
      const floatBob = Math.sin(t * 3.4 + (state.animOffset || 0));
      pelvisY = -44 + floatBob * 4;
      bodyTilt = -0.05 + Math.cos(t * 2.5 + (state.animOffset || 0)) * 0.08;
      torsoHunch = -0.04;
      headBob = Math.sin(t * 2.8) * 0.1;
      jawOpen = 0.12;
      backLeg = { hipAngle: 0.25 + Math.sin(t * 5.2) * 0.22, kneeBend: 0.45 + Math.cos(t * 5.2) * 0.15, footLift: 0 };
      frontLeg = { hipAngle: -0.18 + Math.sin(t * 5.2 + Math.PI) * 0.22, kneeBend: 0.42, footLift: 0 };
      backShoulder = 0.65 + Math.sin(t * 3.2) * 0.18;
      backElbow = 0.25;
      frontShoulder = 2.65; // 高举过头顶抓红气球！
      frontElbow = 0.18;
    } else if (inWater) {
      const bob = Math.sin(t * 3.2 + (state.animOffset || 0));
      pelvisY = -28 + bob * 3.5;
      bodyTilt = -0.06 + Math.sin(t * 2.1 + (state.animOffset || 0)) * 0.06;
      if (eating) {
        const chomp = Math.sin(eatPhase);
        torsoHunch = -0.18 + chomp * 0.1;
        headBob = chomp * 0.14;
        jawOpen = Math.max(0.04, (chomp * 0.5 + 0.5) * 0.48);
        backShoulder = 1.05 + Math.sin(eatPhase) * 0.42;
        backElbow = 0.35 - Math.sin(eatPhase) * 0.28;
        frontShoulder = 1.15 - Math.sin(eatPhase) * 0.42;
        frontElbow = 0.32 + Math.sin(eatPhase) * 0.25;
      } else {
        torsoHunch = -0.05 + bob * 0.04;
        headBob = Math.sin(t * 2.4 - 0.6 + (state.animOffset || 0)) * 0.11;
        jawOpen = 0.08 + Math.sin(t * 1.8) * 0.04;
        backShoulder = 0.85 + Math.sin(walkPhase) * 0.28;
        backElbow = 0.32 + Math.cos(walkPhase) * 0.16;
        frontShoulder = 1.05 + Math.sin(walkPhase + Math.PI) * 0.28;
        frontElbow = 0.28 + Math.cos(walkPhase + Math.PI) * 0.16;
      }
    } else if (eating) {
      const chomp = Math.sin(eatPhase);
      const biteSnap = Math.pow(Math.max(0, chomp), 1.4);
      pelvisY = -42.5 + Math.abs(chomp) * 2.2;
      pelvisX = -3 - biteSnap * 3.5;
      bodyTilt = -0.14 - biteSnap * 0.08;
      torsoHunch = -0.12 - biteSnap * 0.11;
      headBob = -0.06 - biteSnap * 0.14;
      jawOpen = 0.03 + (1 - biteSnap) * (enraged ? 0.56 : 0.44);
      backLeg = { hipAngle: 0.26, kneeBend: 0.22, footLift: 0 };
      frontLeg = { hipAngle: -0.24, kneeBend: 0.18, footLift: 0 };
      backShoulder = 1.02 + Math.sin(eatPhase) * 0.42;
      backElbow = 0.35 + Math.cos(eatPhase) * 0.25;
      frontShoulder = 1.15 + Math.sin(eatPhase + Math.PI) * 0.44;
      frontElbow = 0.30 + Math.cos(eatPhase + Math.PI) * 0.25;
    } else if (isDisco) {
      // ============ 迪斯科舞王 & 伴舞：太空步滑行 + 经典迪斯科指天摆臂！ ============
      const pace = chilled ? 0.72 : 1.0;
      backLeg = solveLegPose(walkPhase + Math.PI, false, pace * 1.05, false);
      frontLeg = solveLegPose(walkPhase, false, pace * 1.05, false);
      const groove = Math.sin(walkPhase * 2);
      pelvisY = -44.5 - Math.abs(Math.sin(walkPhase)) * 5.2;
      pelvisX = groove * 3.5;
      bodyTilt = 0.06 + Math.sin(walkPhase) * 0.11; // 潇洒微后仰太空步
      torsoHunch = -0.04 + groove * 0.07;
      headBob = Math.sin(walkPhase * 2 - 0.5) * 0.16;
      jawOpen = 0.12 + Math.max(0, groove) * 0.14;
      // 招牌迪斯科双臂高指斜摆！
      backShoulder = 1.95 + Math.sin(walkPhase) * 0.45;
      backElbow = 0.22 + Math.cos(walkPhase) * 0.25;
      frontShoulder = 0.72 + Math.sin(walkPhase + Math.PI) * 0.55;
      frontElbow = 0.45 + Math.sin(walkPhase) * 0.3;
    } else if (isSprint) {
      // ============ 橄榄球 / 撑杆助跑 / 读报狂暴：爆发前冲高抬腿冲刺！ ============
      const pace = chilled ? 0.75 : 1.0;
      backLeg = solveLegPose(walkPhase + Math.PI, false, pace, true);
      frontLeg = solveLegPose(walkPhase, false, pace, true);
      const stepBob = Math.abs(Math.sin(walkPhase)) * 6.5;
      pelvisY = -43 - stepBob * 0.65;
      pelvisX = -3.5;
      bodyTilt = -0.22 - Math.sin(walkPhase) * 0.08;
      torsoHunch = -0.14 + Math.sin(walkPhase * 2) * 0.05;
      headBob = -0.08 + Math.sin(walkPhase - 0.4) * 0.10;
      jawOpen = enraged ? (0.36 + Math.sin(t * 22) * 0.12) : 0.16;
      // 剧烈摆臂冲刺
      backShoulder = 0.55 + Math.sin(walkPhase) * 0.85;
      backElbow = 0.75;
      frontShoulder = 0.65 + Math.sin(walkPhase + Math.PI) * 0.85;
      frontElbow = 0.78;
    } else {
      // ============ 经典 PvZ 稳健自然步态 ============
      const pace = chilled ? 0.78 : 1.0;
      backLeg = solveLegPose(walkPhase + Math.PI, false, pace, false);
      frontLeg = solveLegPose(walkPhase, true, pace, false);
      const stepBob = Math.abs(Math.sin(walkPhase)) * 2.6;
      const limpDrop = Math.max(0, Math.sin(walkPhase)) * 1.6;
      pelvisY = -44.5 - stepBob * 0.4 + limpDrop;
      pelvisX = 0;
      bodyTilt = -0.07 - Math.sin(walkPhase) * 0.045;
      torsoHunch = -0.04 + Math.sin(walkPhase - 0.5) * 0.035;
      headBob = Math.sin(walkPhase - 0.65) * 0.075 - 0.03;
      jawOpen = 0.08 + Math.max(0, Math.sin(walkPhase * 0.5)) * 0.08;
      backShoulder = 0.96 + Math.sin(walkPhase + 0.4) * 0.14;
      backElbow = 0.24 + Math.sin(walkPhase - 0.3) * 0.10;
      frontShoulder = 1.15 + Math.sin(walkPhase + Math.PI + 0.2) * 0.16;
      frontElbow = 0.22 + Math.sin(walkPhase + Math.PI - 0.4) * 0.10;
    }

    // 持盾 / 持旗 / 读报 / 持杆 / 八音盒 / 铁梯手臂专属姿势微调
    const hasDoor = type === 'screendoor' && (state.shieldHp || 0) > 0;
    const hasPaper = type === 'newspaper' && (state.shieldHp || 0) > 0;
    const hasFlag = type === 'flag';
    const hasJackBox = type === 'jackbox' && !!state.hasJackBox;
    const hasLadder = type === 'ladder' && !!state.hasLadder && (state.shieldHp || 0) > 0;
    if ((hasDoor || hasLadder) && !dying) {
      frontShoulder = 0.92 + Math.sin(walkPhase) * 0.06;
      frontElbow = 0.42;
      backShoulder = 0.98 + Math.sin(walkPhase + 0.5) * 0.06;
      backElbow = 0.38;
    } else if (hasJackBox && !dying) {
      const windShake = state.jackWinding ? Math.sin(t * 42) * 0.22 : 0;
      frontShoulder = 1.08 + windShake;
      frontElbow = 0.56 + Math.sin(t * (state.jackWinding ? 26 : 8)) * 0.14;
      backShoulder = 0.88;
      backElbow = 0.52;
      if (state.jackWinding) {
        bodyTilt += Math.sin(t * 48) * 0.09;
        headBob += Math.cos(t * 40) * 0.12;
      }
    } else if (hasPaper && !dying) {
      frontShoulder = 0.85 + Math.sin(walkPhase) * 0.05;
      frontElbow = 0.58;
      backShoulder = 0.92 + Math.sin(walkPhase + 0.4) * 0.05;
      backElbow = 0.54;
      headBob = -0.14 + Math.sin(walkPhase) * 0.05; // 低头专心看报纸！
    } else if (hasPole && !dying && !vaulting) {
      frontShoulder = 0.76 + Math.sin(walkPhase) * 0.10;
      frontElbow = 0.48;
      backShoulder = 1.05 + Math.sin(walkPhase + 0.3) * 0.10;
      backElbow = 0.36;
    } else if (hasFlag && !dying) {
      frontShoulder = 1.12 + Math.sin(walkPhase) * 0.12;
      frontElbow = 0.48 + Math.sin(walkPhase - 0.4) * 0.08;
    }

    // 受击瞬间鞭甩反馈
    if (recoil > 0 && !dying) {
      torsoHunch += recoil * 0.17;
      headBob += recoil * 0.28;
      jawOpen = Math.min(0.55, jawOpen + recoil * 0.22);
      frontShoulder += recoil * 0.18;
      pelvisX += recoil * 3.8;
    }

    const thighFilter = getCostumeFilter(type, 'thigh');
    const torsoFilter = getCostumeFilter(type, 'torso');
    const uarmFilter = getCostumeFilter(type, 'uarm');

    ctx.save();
    ctx.translate(0, fallDropY);
    if (fallAngle !== 0) ctx.rotate(fallAngle);

    // ====== A. 远侧后腿 ======
    if (!inWater) {
      ctx.save();
      ctx.translate(pelvisX - 4, pelvisY + 4);
      ctx.rotate(backLeg.hipAngle);
      drawPart(ctx, thighImg, 17, 30, 0.5, 0.12, 0.22, thighFilter);
      ctx.translate(0, 23);
      ctx.rotate(backLeg.kneeBend);
      drawPart(ctx, shinImg, 27, 34, 0.62, 0.12, 0.22, 'none');
      ctx.restore();
    }

    // ====== B. 远侧后臂 ======
    ctx.save();
    ctx.translate(pelvisX, pelvisY);
    ctx.rotate(bodyTilt + torsoHunch);
    ctx.translate(-9, -31);
    ctx.rotate(backShoulder);
    ctx.save();
    ctx.rotate(0.46);
    drawPart(ctx, uArmImg, 18, 24, 0.34, 0.18, 0.24, uarmFilter);
    ctx.restore();
    ctx.translate(0, 17);
    ctx.rotate(backElbow);
    ctx.save();
    ctx.rotate(-0.76);
    drawPart(ctx, fArmImg, 29, 29, 0.80, 0.20, 0.24, 'none');
    ctx.restore();
    ctx.restore();

    // ====== C. 近侧前腿 ======
    if (!inWater) {
      ctx.save();
      ctx.translate(pelvisX + 5, pelvisY + 5);
      ctx.rotate(frontLeg.hipAngle);
      drawPart(ctx, thighImg, 18, 31, 0.5, 0.12, 0, thighFilter);
      ctx.translate(0, 23);
      ctx.rotate(frontLeg.kneeBend);
      drawPart(ctx, shinImg, 28, 35, 0.62, 0.12, 0, 'none');
      ctx.restore();
    }

    // ====== D. 鸭子救生圈后环 ======
    const isDucky = type === 'ducky' || inWater;
    if (isDucky) {
      ctx.save();
      ctx.translate(pelvisX, pelvisY - 3);
      ctx.fillStyle = '#e09f00';
      ctx.strokeStyle = '#5c3b04';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(2, 0, 25, 11, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // ====== E. 躯干 ======
    ctx.save();
    ctx.translate(pelvisX, pelvisY);
    ctx.rotate(bodyTilt + torsoHunch);
    const torsoW = type === 'football' ? 50 : 44;
    drawPart(ctx, torsoImg, torsoW, 48, 0.52, 0.86, 0, torsoFilter);

    // 橄榄球白色球衣肩甲条纹与 8 号球衣徽章
    if (type === 'football') {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#6b0f0f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-10, -34, 11, 7, -0.2, 0, Math.PI * 2);
      ctx.ellipse(10, -34, 11, 7, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('8', -4, -18);
    }

    // ====== F. 颈部 -> 头部组合 ======
    if (!headLost) {
      ctx.save();
      ctx.translate(-3, -41);
      ctx.rotate(headBob);

      // F1. 下巴
      if (jawImg) {
        ctx.save();
        ctx.translate(4, -5);
        ctx.rotate(-jawOpen);
        drawPart(ctx, jawImg, 26, 17, 0.78, 0.30, 0);
        ctx.restore();
      }

      // F2. 头骨本体
      drawPart(ctx, headImg, 41, 43, 0.56, 0.84, 0);

      // 表情细节：眨眼 / 狂暴红眼 / 啃咬凶眉
      const blink = !enraged && !dying && !frozen && (((t + (state.animOffset || 0)) % 4.6) > 4.46);
      if (enraged) {
        // 读报撕碎后的血红狂暴眼 + 愤怒倒八字眉！
        ctx.fillStyle = '#ff2b2b';
        ctx.beginPath();
        ctx.arc(-13, -19, 3.6, 0, Math.PI * 2);
        ctx.arc(-3, -18, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#3b0505';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-18, -26); ctx.lineTo(-9, -23);
        ctx.moveTo(4, -26); ctx.lineTo(-6, -22);
        ctx.stroke();
      } else if (eating) {
        ctx.strokeStyle = '#253322';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-17, -25); ctx.lineTo(-9, -22);
        ctx.moveTo(3, -25); ctx.lineTo(-6, -22);
        ctx.stroke();
      } else if (blink) {
        ctx.fillStyle = '#7e9977';
        ctx.fillRect(-18, -23, 21, 7);
        ctx.strokeStyle = '#293326';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-17, -19); ctx.lineTo(-9, -19);
        ctx.moveTo(-6, -18); ctx.lineTo(3, -18);
        ctx.stroke();
      }

      // F3. 各职业头饰与可掉落防具
      const armorHp = state.armorHp || 0;
      const maxArmor = state.maxArmorHp || 1;
      const armorRatio = armorHp / maxArmor;

      if (type === 'conehead' && armorHp > 0 && coneImg) {
        ctx.save();
        const dentTilt = -0.18 + (1 - armorRatio) * 0.24 + recoil * 0.14;
        ctx.translate(-2, -31);
        ctx.rotate(dentTilt);
        drawPart(ctx, coneImg, 35, 39, 0.52, 0.88, 0);
        if (armorRatio < 0.66) {
          ctx.strokeStyle = 'rgba(55, 25, 6, 0.75)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-6, -24); ctx.lineTo(1, -15); ctx.lineTo(-4, -8);
          if (armorRatio < 0.34) {
            ctx.moveTo(5, -22); ctx.lineTo(1, -13); ctx.lineTo(8, -6);
          }
          ctx.stroke();
        }
        ctx.restore();
      } else if (type === 'buckethead' && armorHp > 0 && bucketImg) {
        ctx.save();
        const dentTilt = -0.08 + (1 - armorRatio) * 0.22 + recoil * 0.16;
        ctx.translate(-1, -24);
        ctx.rotate(dentTilt);
        drawPart(ctx, bucketImg, 39, 43, 0.52, 0.72, 0);
        if (armorRatio < 0.66) {
          ctx.strokeStyle = 'rgba(35, 42, 50, 0.8)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-10, -18); ctx.lineTo(-2, -10); ctx.lineTo(-7, -3);
          if (armorRatio < 0.34) {
            ctx.moveTo(7, -20); ctx.lineTo(2, -11); ctx.lineTo(9, -4);
          }
          ctx.stroke();
        }
        ctx.restore();
      } else if (type === 'football' && armorHp > 0) {
        // 橄榄球猩红头盔 + 银色面罩（破甲/磁力菇吸走即真实消失！）
        ctx.save();
        ctx.translate(-1, -20);
        ctx.rotate((1 - armorRatio) * 0.16 + recoil * 0.14);
        const hg = ctx.createRadialGradient(-6, -12, 3, 0, -4, 24);
        hg.addColorStop(0, '#ff6b6b');
        hg.addColorStop(0.55, '#c92a2a');
        hg.addColorStop(1, '#5c0b0b');
        ctx.fillStyle = hg;
        ctx.strokeStyle = '#2b0505';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(1, -2, 21, Math.PI * 0.88, Math.PI * 2.15);
        ctx.lineTo(18, 8);
        ctx.quadraticCurveTo(2, 12, -8, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 白色中线
        ctx.fillStyle = '#f8f9fa';
        ctx.beginPath();
        ctx.arc(1, -2, 20.5, -Math.PI * 0.62, -Math.PI * 0.36);
        ctx.lineTo(1, -4);
        ctx.closePath();
        ctx.fill();
        // 金属护脸栏杆
        ctx.strokeStyle = '#dee2e6';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-14, 1); ctx.lineTo(-23, 4); ctx.lineTo(-20, 14); ctx.lineTo(-7, 13);
        ctx.moveTo(-22, 9); ctx.lineTo(-10, 8);
        ctx.stroke();
        ctx.restore();
      } else if (type === 'newspaper') {
        // 老花眼镜 + 两侧花白碎发
        ctx.strokeStyle = '#dee2e6';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(-13, -19, 6, 0, Math.PI * 2);
        ctx.arc(-2, -18, 6.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ced4da';
        ctx.beginPath();
        ctx.arc(12, -24, 5.5, 0, Math.PI * 2);
        ctx.arc(14, -18, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'polevaulter') {
        // 红白运动发带 + 飘逸棕发
        ctx.fillStyle = '#7a4419';
        ctx.strokeStyle = '#2b1505';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-16, -32);
        ctx.lineTo(-8, -42);
        ctx.lineTo(2, -37);
        ctx.lineTo(12, -41);
        ctx.lineTo(16, -28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8f9fa';
        ctx.strokeStyle = '#c92a2a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-18, -33, 34, 7, 3);
        ctx.fill();
        ctx.stroke();
      } else if (isDigger) {
        // 矿工亮黄安全头盔 + 发光矿灯！
        ctx.fillStyle = '#fcc419';
        ctx.strokeStyle = '#5c3b04';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(0, -24, 21, Math.PI * 0.94, Math.PI * 2.06);
        ctx.lineTo(23, -22);
        ctx.lineTo(-24, -22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 发光矿灯与光束
        ctx.fillStyle = '#fff3bf';
        ctx.strokeStyle = '#495057';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(-18, -28, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const beam = ctx.createRadialGradient(-22, -28, 2, -38, -28, 28);
        beam.addColorStop(0, 'rgba(255, 243, 191, 0.72)');
        beam.addColorStop(1, 'rgba(255, 243, 191, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.arc(-34, -28, 26, 0, Math.PI * 2);
        ctx.fill();
        // 钻出地面晕头转向金星！
        if ((state.dizzyTimer || 0) > 0) {
          for (let s = 0; s < 3; s++) {
            const ang = t * 7 + (s * Math.PI * 2) / 3;
            ctx.fillStyle = '#ffe066';
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 18, -48 + Math.sin(ang) * 5, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (type === 'jackbox') {
        // 小丑爆炸卷发 + 疯狂小丑红鼻子！
        ctx.fillStyle = '#e8590c';
        ctx.strokeStyle = '#5c1a04';
        ctx.lineWidth = 1.8;
        [[-16, -28, 7.5], [14, -27, 8], [17, -18, 6.5], [-12, -35, 6]].forEach(([px, py, pr]) => {
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        ctx.fillStyle = '#ff2a2a';
        ctx.strokeStyle = '#5c0707';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(-11, -13, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (type === 'jalapenozombie') {
        // 燃烧的火爆辣椒头 + 跃动火焰！
        const fl = Math.sin(t * 18) * 3;
        const jg = ctx.createRadialGradient(-4, -24, 3, 0, -20, 24);
        jg.addColorStop(0, '#ff8787');
        jg.addColorStop(0.55, '#e03131');
        jg.addColorStop(1, '#7a0a0a');
        ctx.fillStyle = jg;
        ctx.strokeStyle = '#3b0404';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(-2, -20, 17, 22, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 辣椒绿蒂与跳动火舌
        ctx.fillStyle = '#ff922b';
        ctx.beginPath();
        ctx.moveTo(-12, -38); ctx.lineTo(-4, -54 + fl); ctx.lineTo(4, -39);
        ctx.lineTo(12, -51 - fl); ctx.lineTo(16, -34);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(-10, -22, 4, 0, Math.PI * 2);
        ctx.arc(1, -22, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'peazombie' || type === 'gatlingzombie') {
        // 植物僵尸经典：整颗头替换为面朝左发射豌豆的射手头！
        const pg = ctx.createRadialGradient(-4, -24, 3, 0, -18, 22);
        pg.addColorStop(0, '#b2f2bb');
        pg.addColorStop(0.55, '#51cf66');
        pg.addColorStop(1, '#2b8a3e');
        ctx.fillStyle = pg;
        ctx.strokeStyle = '#143d1a';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, -20, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 朝左炮口
        ctx.fillStyle = '#2b8a3e';
        ctx.beginPath();
        ctx.ellipse(-22, -18, 8, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0d2611';
        ctx.beginPath();
        ctx.ellipse(-24, -18, 4.5, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // 凶狠红瞳植物眼
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-8, -24, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e03131';
        ctx.beginPath();
        ctx.arc(-9.5, -24, 2.2, 0, Math.PI * 2);
        ctx.fill();
        if (type === 'gatlingzombie' && armorHp > 0) {
          // 机枪头钢盔 + 四管炮口
          ctx.fillStyle = '#2f5e24';
          ctx.strokeStyle = '#14290e';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(1, -24, 21, Math.PI * 0.96, Math.PI * 2.04);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#495057';
          ctx.fillRect(-31, -24, 10, 12);
          ctx.strokeRect(-31, -24, 10, 12);
        }
      } else if (type === 'blindbox') {
        // 金色问号小丑帽
        ctx.fillStyle = '#ffd43b';
        ctx.strokeStyle = '#5c3b04';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, -28); ctx.lineTo(0, -48); ctx.lineTo(16, -28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ae3ec9';
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('?', 0, -32);
      } else if (type === 'icecar_garg') {
        // 冰霜巨人头顶冰晶王冠！
        ctx.fillStyle = '#a5f3fc';
        ctx.strokeStyle = '#1971c2';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, -28); ctx.lineTo(-10, -46); ctx.lineTo(-2, -33);
        ctx.lineTo(4, -50); ctx.lineTo(11, -33); ctx.lineTo(18, -42); ctx.lineTo(16, -26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (type === 'red_gargantuar') {
        // 红眼巨人：燃血猩红双目 + 霸王铁角！
        ctx.fillStyle = '#ff2a2a';
        ctx.shadowColor = '#ff2a2a';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(-11, -18, 4.4, 0, Math.PI * 2);
        ctx.arc(0, -18, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        // 曲面熔岩暗铁恶魔角（金属立体渐变 + 熔红脊线）
        const hg = ctx.createLinearGradient(0, -44, 0, -28);
        hg.addColorStop(0, '#ff6b6b');
        hg.addColorStop(0.38, '#5c1414');
        hg.addColorStop(1, '#212529');
        ctx.fillStyle = hg;
        ctx.strokeStyle = '#180606';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-12, -29); ctx.quadraticCurveTo(-22, -37, -18, -44); ctx.quadraticCurveTo(-11, -39, -6, -32);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(11, -29); ctx.quadraticCurveTo(21, -37, 17, -44); ctx.quadraticCurveTo(10, -39, 5, -32);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (type === 'squash_zombie') {
        // 窝瓜头僵尸：愤怒翠绿大窝瓜头！
        const sg = ctx.createRadialGradient(-4, -26, 3, 0, -22, 24);
        sg.addColorStop(0, '#c0eb75');
        sg.addColorStop(0.6, '#74b816');
        sg.addColorStop(1, '#2b5e08');
        ctx.fillStyle = sg;
        ctx.strokeStyle = '#183604';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-16, -4);
        ctx.quadraticCurveTo(-22, -24, -10, -40);
        ctx.quadraticCurveTo(0, -46, 12, -38);
        ctx.quadraticCurveTo(22, -22, 16, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 愤怒锁眉眼
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-9, -20, 4.2, 0, Math.PI * 2);
        ctx.arc(2, -20, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(-10, -20, 2, 0, Math.PI * 2);
        ctx.arc(1, -20, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#183604';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-15, -26); ctx.lineTo(-4, -22);
        ctx.moveTo(8, -26); ctx.lineTo(-3, -22);
        ctx.stroke();
      } else if (type === 'golden_gargantuar') {
        // 黄金财神巨人：3段金属立体渐变宝石王冠（贴额透视，告别扁平纸板冠！）
        const cg = ctx.createLinearGradient(-14, -46, 14, -27);
        cg.addColorStop(0, '#fff3bf');
        cg.addColorStop(0.42, '#fab005');
        cg.addColorStop(0.78, '#b86200');
        cg.addColorStop(1, '#ffe066');
        ctx.fillStyle = cg;
        ctx.strokeStyle = '#5c2c02';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-14, -27); ctx.lineTo(-15, -41); ctx.lineTo(-6, -34); ctx.lineTo(0, -45);
        ctx.lineTo(6, -34); ctx.lineTo(15, -41); ctx.lineTo(14, -27);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 冠底暗影金箍 + 镶嵌红蓝宝石高光
        ctx.fillStyle = 'rgba(92, 44, 2, 0.45)';
        ctx.fillRect(-13.5, -31, 27, 3.5);
        ctx.fillStyle = '#ff2a2a';
        ctx.beginPath(); ctx.arc(0, -34.5, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#74c0fc';
        ctx.beginPath(); ctx.arc(-8.5, -33.5, 1.9, 0, Math.PI * 2); ctx.arc(8.5, -33.5, 1.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(-0.8, -35.4, 0.9, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'cherry_zombie') {
        // 樱桃炸弹头僵尸：双爆裂红樱桃头 + 燃烧导火索！
        ctx.fillStyle = '#e03131';
        ctx.strokeStyle = '#4a0606';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(-9, -18, 15, 0, Math.PI * 2);
        ctx.arc(10, -20, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(0, -44, 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'icepea_zombie') {
        // 寒冰射手头僵尸：冰晶蓝射手头朝左！
        ctx.fillStyle = '#74c0fc';
        ctx.strokeStyle = '#1864ab';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, -20, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(-22, -18, 8, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (type === 'mecha_football' && armorHp > 0) {
        // 机甲橄榄球：未来发光紫金头盔
        ctx.fillStyle = '#5f3dc4';
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(1, -22, 22, Math.PI * 0.85, Math.PI * 2.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-18, -24, 22, 7);
      } else if (type === 'tallnut_zombie') {
        // 高坚果头僵尸：2200血巨型棕甲高坚果头！
        const tg = ctx.createRadialGradient(-4, -28, 3, 0, -24, 28);
        tg.addColorStop(0, '#e3b886');
        tg.addColorStop(0.55, '#a86b32');
        tg.addColorStop(1, '#522e0c');
        ctx.fillStyle = tg;
        ctx.strokeStyle = '#291504';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, -26, 20, 27, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-8, -26, 4.4, 0, Math.PI * 2);
        ctx.arc(4, -26, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(-9, -26, 2.1, 0, Math.PI * 2);
        ctx.arc(3, -26, 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (isDisco) {
        // 巨型爆炸头 + 炫酷星形墨镜！
        ctx.fillStyle = '#2b1810';
        ctx.strokeStyle = '#120905';
        ctx.lineWidth = 2;
        const puffs = [[-14, -34, 10], [-2, -41, 13], [11, -35, 11], [16, -24, 9], [-18, -24, 8]];
        puffs.forEach(([px, py, pr]) => {
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        if (type === 'dancing') {
          ctx.fillStyle = '#ffd43b';
          ctx.strokeStyle = '#7a3b00';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(-13, -19, 6.2, 0, Math.PI * 2);
          ctx.arc(-2, -18, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // F4. 玉米黄油糊头
      if ((state.butterTimer || 0) > 0) {
        ctx.save();
        ctx.translate(-3, -34);
        ctx.fillStyle = '#ffe066';
        ctx.strokeStyle = '#c98a00';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-12, -10, 24, 14, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff3bf';
        ctx.fillRect(-8, -7, 10, 4);
        ctx.restore();
      }

      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = '#3a4a38';
      ctx.strokeStyle = '#1d241c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-2, -41, 7.5, 4, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // ====== G. 近侧前臂 ======
    ctx.save();
    ctx.translate(7, -31);
    ctx.rotate(frontShoulder);
    ctx.save();
    ctx.rotate(0.46);
    drawPart(ctx, uArmImg, 19, 25, 0.34, 0.18, 0, uarmFilter);
    ctx.restore();

    if (!armLost) {
      ctx.translate(0, 18);
      ctx.rotate(frontElbow);

      const armWorldRot = bodyTilt + torsoHunch + frontShoulder + frontElbow;

      if (hasFlag && flagImg) {
        ctx.save();
        ctx.translate(0, 21);
        ctx.rotate(-armWorldRot - 0.08 + Math.sin(t * 5.5 + (state.animOffset || 0)) * 0.08);
        drawPart(ctx, flagImg, 46, 56, 0.34, 0.72, 0);
        ctx.restore();
      }

      // 气球僵尸头顶飘浮大红氦气球！
      if (isFlyingBalloon) {
        ctx.save();
        ctx.translate(0, 20);
        ctx.rotate(-armWorldRot);
        const swayB = Math.sin(t * 4.2 + (state.animOffset || 0)) * 4;
        ctx.strokeStyle = '#f8f9fa';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(swayB * 0.5, -24, swayB, -48);
        ctx.stroke();
        const bg = ctx.createRadialGradient(swayB - 6, -70, 3, swayB, -64, 22);
        bg.addColorStop(0, '#ffa8a8');
        bg.addColorStop(0.45, '#e03131');
        bg.addColorStop(1, '#861111');
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#4a0606';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(swayB, -66, 18, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 气球高光
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.ellipse(swayB - 6, -74, 4.5, 7.5, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 矿工铁镐（磁力菇吸走即消失！）
      if (isDigger && state.hasPickaxe) {
        ctx.save();
        ctx.translate(0, 21);
        ctx.rotate(-armWorldRot - 0.35);
        ctx.fillStyle = '#8d5524';
        ctx.strokeStyle = '#3b1e08';
        ctx.lineWidth = 1.8;
        ctx.fillRect(-3, -28, 6, 40);
        ctx.strokeRect(-3, -28, 6, 40);
        ctx.strokeStyle = '#ced4da';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, -14, 18, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.restore();
      }

      // 小丑僵尸发光发条八音盒（即将自爆时剧烈闪烁红金警报！）
      if (hasJackBox) {
        ctx.save();
        ctx.translate(0, 22);
        ctx.rotate(-armWorldRot + (state.jackWinding ? Math.sin(t * 46) * 0.2 : 0));
        const pulse = state.jackWinding ? (0.55 + 0.45 * Math.sin(t * 28)) : 0;
        if (state.jackWinding) {
          const glow = ctx.createRadialGradient(0, -2, 4, 0, -2, 34);
          glow.addColorStop(0, `rgba(255, 77, 46, ${0.72 * pulse})`);
          glow.addColorStop(1, 'rgba(255, 77, 46, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, -2, 34, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = state.jackWinding && pulse > 0.55 ? '#ff6b6b' : '#f03e3e';
        ctx.strokeStyle = '#3b0b0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-14, -14, 28, 26, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(-14, -4, 28, 6);
        ctx.beginPath();
        ctx.arc(0, -1, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const crankAng = t * (state.jackWinding ? 24 : 7);
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(14, -1);
        ctx.lineTo(14 + Math.cos(crankAng) * 9, -1 + Math.sin(crankAng) * 9);
        ctx.stroke();
        ctx.restore();
      }

      // 武装飞艇僵尸头顶巨型装甲红钢齐柏林飞艇！
      if (type === 'cattail_balloon' && state.hasBalloon) {
        ctx.save();
        ctx.translate(0, 20);
        ctx.rotate(-armWorldRot);
        const swayA = Math.sin(t * 3.4) * 3;
        ctx.strokeStyle = '#adb5bd';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-8, 0); ctx.lineTo(swayA - 14, -44);
        ctx.moveTo(8, 0); ctx.lineTo(swayA + 14, -44);
        ctx.stroke();
        const ag = ctx.createLinearGradient(swayA - 36, -84, swayA + 36, -42);
        ag.addColorStop(0, '#ff8787');
        ag.addColorStop(0.5, '#c92a2a');
        ag.addColorStop(1, '#343a40');
        ctx.fillStyle = ag;
        ctx.strokeStyle = '#212529';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(swayA, -64, 38, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(swayA - 34, -67, 68, 6);
        // 尾翼与铁铆钉
        ctx.fillStyle = '#495057';
        ctx.fillRect(swayA + 32, -74, 12, 20);
        ctx.strokeRect(swayA + 32, -74, 12, 20);
        ctx.restore();
      }

      // 盲盒僵尸手中闪耀的金色问号盲盒！
      if (type === 'blindbox') {
        ctx.save();
        ctx.translate(0, 22);
        ctx.rotate(-armWorldRot + Math.sin(t * 6) * 0.08);
        const bg = ctx.createLinearGradient(-16, -16, 16, 16);
        bg.addColorStop(0, '#fff3bf');
        bg.addColorStop(0.5, '#fcc419');
        bg.addColorStop(1, '#d97706');
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#5c2c02';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-16, -16, 32, 32, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ae3ec9';
        ctx.fillRect(-16, -3, 32, 6);
        ctx.fillRect(-3, -16, 6, 32);
        ctx.fillStyle = '#fff';
        ctx.font = '900 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('?', 0, 7);
        ctx.restore();
      }

      // 激光护盾机甲：前方青色等离子力场盾牌！
      if (type === 'shield_mech' && (state.shieldHp || 0) > 0) {
        ctx.save();
        ctx.translate(-14, 18);
        ctx.rotate(-armWorldRot);
        const sg = ctx.createLinearGradient(-10, -40, 12, 40);
        sg.addColorStop(0, 'rgba(165, 243, 252, 0.78)');
        sg.addColorStop(0.5, 'rgba(56, 189, 248, 0.45)');
        sg.addColorStop(1, 'rgba(14, 116, 144, 0.75)');
        ctx.fillStyle = sg;
        ctx.strokeStyle = '#74c0fc';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-9, -40, 18, 78, 8);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 寒冰法师 / 亡灵召唤师手持发光法杖！
      if (type === 'frost_mage' || type === 'necromancer') {
        const isIce = type === 'frost_mage';
        ctx.save();
        ctx.translate(-6, 18);
        ctx.rotate(-armWorldRot - 0.15);
        ctx.strokeStyle = isIce ? '#74c0fc' : '#5f3dc4';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, 34); ctx.lineTo(0, -46);
        ctx.stroke();
        ctx.fillStyle = isIce ? '#e7f5ff' : '#e599f7';
        ctx.shadowColor = isIce ? '#38bdf8' : '#ae3ec9';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, -50, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 赛博电音领舞 / 虚空行者 / 黑曜石泰坦 专属脚底光环！
      if (type === 'cyber_disco' || type === 'void_walker' || type === 'obsidian_garg') {
        ctx.save();
        ctx.translate(0, 20);
        ctx.rotate(-armWorldRot);
        ctx.strokeStyle = type === 'cyber_disco' ? 'rgba(240, 101, 149, 0.85)' : type === 'obsidian_garg' ? 'rgba(218, 119, 242, 0.82)' : 'rgba(174, 62, 201, 0.78)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(-8, -32, 16 + Math.sin(t * 8) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 梯子僵尸高大金属铝梯盾牌（500 HP，可挡直击并在遇坚果时搭梯！）
      if (hasLadder) {
        const lRatio = (state.shieldHp || 0) / (state.maxShieldHp || 500);
        ctx.save();
        ctx.translate(-2, 22);
        ctx.rotate(-armWorldRot - 0.14 + recoil * 0.14);
        ctx.strokeStyle = '#495057';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-11, -36); ctx.lineTo(-11, 34);
        ctx.moveTo(11, -36); ctx.lineTo(11, 34);
        ctx.stroke();
        ctx.strokeStyle = '#e9ecef';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-11, -36); ctx.lineTo(-11, 34);
        ctx.moveTo(11, -36); ctx.lineTo(11, 34);
        ctx.stroke();
        for (let ry = -28; ry <= 26; ry += 10.5) {
          ctx.strokeStyle = lRatio < 0.5 && ry === 3.5 ? '#868e96' : '#ced4da';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(-10, ry);
          ctx.lineTo(10, ry);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.rotate(-0.76);
      drawPart(ctx, fArmImg, 30, 30, 0.80, 0.20, 0);
      ctx.restore();

      // 撑杆跳长木杆（横握于双手）
      if (hasPole && !vaulting) {
        ctx.save();
        ctx.translate(0, 19);
        ctx.rotate(-armWorldRot + 0.16);
        ctx.fillStyle = '#d4a359';
        ctx.strokeStyle = '#4a2c0a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-62, -3.5, 118, 7, 3);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 读报僵尸报纸（双手捧在胸前阅读！）
      if (hasPaper && paperImg) {
        const pRatio = (state.shieldHp || 0) / (state.maxShieldHp || 150);
        ctx.save();
        ctx.translate(0, 21);
        ctx.rotate(-armWorldRot + recoil * 0.16);
        drawPart(ctx, paperImg, 38, 36, 0.55, 0.50, 0);
        if (pRatio < 0.55) {
          ctx.strokeStyle = '#495057';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-8, -12); ctx.lineTo(4, 2); ctx.lineTo(-3, 12);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 铁栅门护盾
      if (hasDoor && doorImg) {
        const sRatio = (state.shieldHp || 0) / (state.maxShieldHp || 1100);
        ctx.save();
        ctx.translate(0, 23);
        ctx.rotate(-armWorldRot + recoil * 0.14);
        drawPart(ctx, doorImg, 38, 62, 0.56, 0.46, 0);
        if (sRatio < 0.66) {
          ctx.strokeStyle = 'rgba(30, 38, 45, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-10, -14); ctx.lineTo(6, 2); ctx.lineTo(-4, 15);
          if (sRatio < 0.34) {
            ctx.moveTo(8, -16); ctx.lineTo(-6, 4); ctx.lineTo(10, 18);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    } else {
      ctx.save();
      ctx.translate(0, 18);
      ctx.fillStyle = '#e9ecef';
      ctx.strokeStyle = '#3a3a3a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-2.5, -2, 5, 9, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    ctx.restore(); // 结束躯干

    // ====== G.5 小推车僵尸（骑乘抢来的红色割草机！） / 冰车巨人（极寒雪橇！） ======
    if (type === 'mower_zombie') {
      ctx.save();
      ctx.translate(-14, -14);
      const vib = Math.sin(t * 36) * 1.6;
      ctx.translate(0, vib);
      ctx.fillStyle = '#e03131';
      ctx.strokeStyle = '#4a0707';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-34, -8, 56, 22, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(-26, -16, 24, 10);
      ctx.strokeRect(-26, -16, 24, 10);
      [-22, 10].forEach((wx) => {
        ctx.fillStyle = '#212529';
        ctx.beginPath();
        ctx.arc(wx, 14, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dee2e6';
        ctx.beginPath();
        ctx.arc(wx, 14, 4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    } else if (type === 'icecar_garg') {
      ctx.save();
      ctx.translate(-22, -16);
      const ig = ctx.createLinearGradient(-34, -22, 26, 22);
      ig.addColorStop(0, '#e7f5ff');
      ig.addColorStop(0.5, '#74c0fc');
      ig.addColorStop(1, '#1971c2');
      ctx.fillStyle = ig;
      ctx.strokeStyle = '#0b3d70';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(-36, -18, 52, 32, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ICE BOSS', -10, 2);
      ctx.restore();
    }

    // ====== H. 鸭子救生圈前半部 ======
    if (isDucky) {
      ctx.save();
      ctx.translate(pelvisX, pelvisY - 1);
      const duckBob = Math.sin(t * 3.8 + (state.animOffset || 0)) * 1.5;
      ctx.translate(0, duckBob);
      const dg = ctx.createLinearGradient(-22, -6, 22, 12);
      dg.addColorStop(0, '#fff3bf');
      dg.addColorStop(0.5, '#ffd43b');
      dg.addColorStop(1, '#f08c00');
      ctx.fillStyle = dg;
      ctx.strokeStyle = '#5c3b04';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(2, 3, 27, 11.5, 0, -0.05 * Math.PI, 1.05 * Math.PI);
      ctx.quadraticCurveTo(2, 6, 29, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.arc(-21, -7, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff6b00';
      ctx.beginPath();
      ctx.ellipse(-31, -5, 6.5, 3.6, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-24, -9, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(-25, -9, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  const ZombieRig = {
    supports(type) {
      // 优先使用全 40 种大师级高清手绘独立原画 zombie_<id>.png；仅当高清图尚未就绪时降级回退
      const wa = window.PVZ.WorldArt;
      if (wa && wa.getSprite && wa.getSprite(`zombie_${type}`)) return false;
      return RIG_TYPES.has(type) && isRigReady();
    },

    draw(ctx, type, state, t, scale = 1) {
      const { canvas: off, ctx: octx } = getOffscreen();
      octx.clearRect(0, 0, off.width, off.height);

      octx.save();
      octx.translate(135, 206);
      octx.scale(1.18, 1.18);
      renderSkeleton(octx, type, state, t);

      if (state.charred) {
        octx.globalCompositeOperation = 'source-atop';
        octx.fillStyle = 'rgba(22, 18, 22, 0.92)';
        octx.fillRect(-140, -215, 280, 280);
      } else if ((state.hitFlash || 0) > 0) {
        octx.globalCompositeOperation = 'source-atop';
        octx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.62, state.hitFlash * 5.2)})`;
        octx.fillRect(-140, -215, 280, 280);
      } else if ((state.freezeTimer || 0) > 0) {
        octx.globalCompositeOperation = 'source-atop';
        octx.fillStyle = 'rgba(116, 192, 252, 0.45)';
        octx.fillRect(-140, -215, 280, 280);
      } else if ((state.chillTimer || 0) > 0) {
        octx.globalCompositeOperation = 'source-atop';
        octx.fillStyle = 'rgba(51, 154, 240, 0.30)';
        octx.fillRect(-140, -215, 280, 280);
      } else if (state.hypnotized) {
        octx.globalCompositeOperation = 'source-atop';
        octx.fillStyle = 'rgba(229, 153, 247, 0.36)';
        octx.fillRect(-140, -215, 280, 280);
      }
      octx.restore();

      ctx.save();
      const s = scale * (type === 'obsidian_garg' ? 1.58 : type === 'golden_gargantuar' ? 1.54 : type === 'red_gargantuar' ? 1.48 : type === 'icecar_garg' ? 1.38 : (type === 'mecha_football' || type === 'shield_mech') ? 1.18 : 1.0);
      ctx.drawImage(off, -135 * s, (-206 + 28) * s, off.width * s, off.height * s);

      if ((state.freezeTimer || 0) > 0) {
        ctx.fillStyle = 'rgba(165, 243, 252, 0.26)';
        ctx.strokeStyle = 'rgba(231, 245, 255, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-28 * s, -74 * s, 56 * s, 102 * s, 8 * s);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  window.PVZ.ZombieRig = ZombieRig;
})();
