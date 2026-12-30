window.PVZ = window.PVZ || {};

(function () {
  /**
   * B站神改版核心引擎：实时融合配方库 (Fusion)、多株嫁接叠层 (Graft) 与随机植物盲盒 (Mystery Box)
   */

  // 16 组经典 B站融合版 / 杂交版双向配方（A+B 与 B+A 均可实时融合！）
  const RECIPES = [
    // ===== 二阶经典融合（10 组） =====
    { a: 'peashooter', b: 'sunflower', result: 'peasunflower', tier: 2, label: '产光+射击二合一' },
    { a: 'potatomine', b: 'sunflower', result: 'sunpotatomine', tier: 2, label: '3×3爆炸+爆100阳光' },
    { a: 'peashooter', b: 'cherrybomb', result: 'cherrypea', tier: 2, label: '发射3×3爆炸樱桃豆' },
    { a: 'wallnut', b: 'jalapeno', result: 'flamewallnut', tier: 2, label: '灼烧啃咬+亡语整行烈焰' },
    { a: 'wallnut', b: 'chomper', result: 'chompernut', tier: 2, label: '5000甲+极速吞噬回血' },
    { a: 'repeater', b: 'snowpea', result: 'icepea_double', tier: 2, label: '穿透双冰豆+概率冰封' },
    { a: 'cattail', b: 'snowpea', result: 'icecattail', tier: 2, label: '全屏追踪极寒冰刺' },
    { a: 'cattail', b: 'iceshroom', result: 'icecattail', tier: 2, label: '全屏追踪极寒冰刺' },
    { a: 'wallnut', b: 'iceshroom', result: 'tallicefruit', tier: 2, label: '8000甲寒冰反伤巨人盾' },
    { a: 'tallnut', b: 'iceshroom', result: 'tallicefruit', tier: 2, label: '8000甲寒冰反伤巨人盾' },
    { a: 'kernelpult', b: 'torchwood', result: 'firekernel', tier: 2, label: '爆燃爆米花+熔岩黄油' },
    { a: 'kernelpult', b: 'jalapeno', result: 'firekernel', tier: 2, label: '爆燃爆米花+熔岩黄油' },
    { a: 'hypnoshroom', b: 'cherrybomb', result: 'hypnodoom', tier: 2, label: '3×3群魅+召唤友军巨人' },
    { a: 'hypnoshroom', b: 'iceshroom', result: 'hypnodoom', tier: 2, label: '3×3群魅+召唤友军巨人' },

    // ===== 三阶究极神卡融合（6 组） =====
    { a: 'cherrypea', b: 'repeater', result: 'cherrygatling', tier: 3, label: '四连樱桃核爆机枪!' },
    { a: 'gatlingpea', b: 'cherrybomb', result: 'cherrygatling', tier: 3, label: '四连樱桃核爆机枪!' },
    { a: 'tallnut', b: 'spikeweed', result: 'obsidian_tallnut', tier: 3, label: '14000甲玄钢反伤碾冰车!' },
    { a: 'tallnut', b: 'pumpkin', result: 'obsidian_tallnut', tier: 3, label: '14000甲玄钢反伤碾冰车!' },
    { a: 'gloomshroom', b: 'sunflower', result: 'sun_gloom', tier: 3, label: '3×3金紫毒雾+疯狂产光!' },
    { a: 'fumeshroom', b: 'twinsunflower', result: 'sun_gloom', tier: 3, label: '3×3金紫毒雾+疯狂产光!' },
    { a: 'gatlingpea', b: 'threepeater', result: 'wildgatling', tier: 3, label: '五路8发狂野散射机枪!' },
    { a: 'repeater', b: 'kernelpult', result: 'burgerpea', tier: 3, label: '全元素汉堡弹幕+产光!' },
    { a: 'firekernel', b: 'snowpea', result: 'burgerpea', tier: 3, label: '全元素汉堡弹幕+产光!' },
    { a: 'cobcannon', b: 'cherrybomb', result: 'doomcannon', tier: 3, label: '5×5紫核毁灭加农炮!' },

    // ===== 第二弹新增 16 组爆款杂交 & 三阶终极幻神配方（共 32 组配方！） =====
    { a: 'pumpkin', b: 'sunflower', result: 'sun_pumpkin', tier: 2, label: '4500护甲+产光+防空尖刺!' },
    { a: 'pumpkin', b: 'cactus', result: 'sun_pumpkin', tier: 2, label: '4500护甲+产光+防空尖刺!' },
    { a: 'fumeshroom', b: 'wintermelon', result: 'ice_melon_fume', tier: 2, label: '穿透冰雾+附赠大冰瓜!' },
    { a: 'cherrybomb', b: 'jalapeno', result: 'cherry_jalapeno', tier: 2, label: '整行+整列十字核爆!' },
    { a: 'magnetshroom', b: 'sunflower', result: 'gold_magnet', tier: 2, label: '全屏自动吸金+吸阳光!' },
    { a: 'starfruit', b: 'snowpea', result: 'ice_starfruit', tier: 2, label: '五向极寒冰星减速!' },
    { a: 'starfruit', b: 'torchwood', result: 'fire_starfruit', tier: 2, label: '五向烈焰陨石星!' },
    { a: 'starfruit', b: 'jalapeno', result: 'fire_starfruit', tier: 2, label: '五向烈焰陨石星!' },
    { a: 'peashooter', b: 'fumeshroom', result: 'laser_bean', tier: 2, label: '整行瞬发穿透激光束!' },
    { a: 'torchwood', b: 'gloomshroom', result: 'plasma_torch', tier: 2, label: '豌豆升4倍紫色等离子火!' },
    { a: 'torchwood', b: 'jalapeno', result: 'plasma_torch', tier: 2, label: '豌豆升4倍紫色等离子火!' },
    { a: 'squash', b: 'cherrybomb', result: 'doom_squash', tier: 2, label: '飞跃落地3×3紫核压顶!' },
    { a: 'spikeweed', b: 'snowpea', result: 'ice_spikeweed', tier: 2, label: '寒冰玄钢连爆3辆冰车!' },
    { a: 'spikeweed', b: 'tallnut', result: 'ice_spikeweed', tier: 2, label: '寒冰玄钢连爆3辆冰车!' },
    { a: 'twinsunflower', b: 'sunflower', result: 'sun_bean_bomb', tier: 3, label: '3倍产光(75☀️)+黄金激光!' },
    { a: 'cattail', b: 'burgerpea', result: 'taco_cattail', tier: 3, label: '冰火黄油三连全屏追踪!' },
    { a: 'icecattail', b: 'firekernel', result: 'taco_cattail', tier: 3, label: '冰火黄油三连全屏追踪!' },
    { a: 'sun_gloom', b: 'cherrybomb', result: 'ultimate_gloom', tier: 3, label: '3×3四连毁灭虚空绞肉!' },
    { a: 'wintermelon', b: 'cobcannon', result: 'ultimate_winter_cob', tier: 3, label: '5×5冰核+全屏冻僵6秒!' },
    { a: 'doomcannon', b: 'iceshroom', result: 'ultimate_winter_cob', tier: 3, label: '5×5冰核+全屏冻僵6秒!' },
    { a: 'flamewallnut', b: 'chompernut', result: 'ultimate_cherry_nut', tier: 3, label: '融合第一幻神·不死樱桃战神!' },
    { a: 'obsidian_tallnut', b: 'cherrybomb', result: 'ultimate_cherry_nut', tier: 3, label: '融合第一幻神·不死樱桃战神!' },
    { a: 'wildgatling', b: 'icepea_double', result: 'ultimate_rainbow_pea', tier: 3, label: '七彩全元素超级彩虹弹幕!' },
    { a: 'burgerpea', b: 'cherrygatling', result: 'ultimate_rainbow_pea', tier: 3, label: '七彩全元素超级彩虹弹幕!' },

    // ===== 第三弹百株创世新增 28 组配方（全 60 株杂交/融合/创世神卡全部支持实战融合！！） =====
    { a: 'peashooter', b: 'plantern', result: 'lightning_reed', tier: 2, label: '五连跨路连锁闪电!' },
    { a: 'peashooter', b: 'hypnoshroom', result: 'hypno_peashooter', tier: 2, label: '18%概率远程策反!' },
    { a: 'peashooter', b: 'puffshroom', result: 'shadow_peashooter', tier: 2, label: '整行暗影穿透减速!' },
    { a: 'melonpult', b: 'sunflower', result: 'gold_melon', tier: 2, label: '110溅射+爆金币阳光!' },
    { a: 'pumpkin', b: 'snowpea', result: 'ice_pumpkin', tier: 2, label: '6000寒冰反伤套壳!' },
    { a: 'pumpkin', b: 'jalapeno', result: 'flame_pumpkin', tier: 2, label: '6000烈焰套壳+自带火炬!' },
    { a: 'umbrellaleaf', b: 'wallnut', result: 'umbrella_nut', tier: 2, label: '6500重甲3×3全防空!' },
    { a: 'flowerpot', b: 'sunflower', result: 'sun_pot', tier: 2, label: '会产阳光的屋顶花盆!' },
    { a: 'hypnodoom', b: 'magnetshroom', result: 'blackhole_shroom', tier: 3, label: '吸聚3路僵尸引力黑洞!' },
    { a: 'iceshroom', b: 'cherrybomb', result: 'blackhole_shroom', tier: 3, label: '吸聚3路僵尸引力黑洞!' },
    { a: 'jalapeno', b: 'iceshroom', result: 'frost_jalapeno', tier: 2, label: '整行1600冰焰+冻僵6秒!' },
    { a: 'fire_starfruit', b: 'melonpult', result: 'meteor_flower', tier: 3, label: '全图锁Boss天降陨石!' },
    { a: 'tallicefruit', b: 'plantern', result: 'time_clock_nut', tier: 3, label: '全屏周期性时间缓速!' },
    { a: 'chomper', b: 'cherrybomb', result: 'cherry_chomper', tier: 2, label: '吞噬触发3×3樱桃爆!' },
    { a: 'chomper', b: 'snowpea', result: 'ice_chomper', tier: 2, label: '吞噬吐出整行极寒冰息!' },
    { a: 'cabbagepult', b: 'torchwood', result: 'fire_cabbage', tier: 2, label: '高抛3×3烈焰卷心菜!' },
    { a: 'sun_bean_bomb', b: 'gold_magnet', result: 'diamond_sunflower', tier: 3, label: '产50☀️+直接吐钻石!' },
    { a: 'lightning_reed', b: 'gatlingpea', result: 'tesla_coil_pea', tier: 3, label: '三连6跳雷神机枪!' },
    { a: 'gatlingpea', b: 'plasma_torch', result: 'plasma_gatling', tier: 3, label: '原生4倍紫火四连机枪!' },
    { a: 'taco_cattail', b: 'fire_starfruit', result: 'phoenix_cattail', tier: 3, label: '全屏三连爆炎追踪凤羽!' },
    { a: 'ice_spikeweed', b: 'obsidian_tallnut', result: 'abyss_spikerock', tier: 3, label: '五防深渊玄钢地刺王!' },
    { a: 'doomcannon', b: 'sun_bean_bomb', result: 'solar_cannon', tier: 3, label: '5×5超新星核爆+200☀️!' },
    { a: 'ice_starfruit', b: 'fire_starfruit', result: 'galaxy_starfruit', tier: 3, label: '360°八向银河冰火星网!' },
    { a: 'sun_pumpkin', b: 'obsidian_tallnut', result: 'emperor_pumpkin', tier: 3, label: '10000血全能追踪帝王壳!' },
    { a: 'laser_bean', b: 'ultimate_rainbow_pea', result: 'omega_laser_pea', tier: 3, label: '165伤整行歼星轨道炮!' },
    { a: 'burgerpea', b: 'gold_magnet', result: 'chaos_blindbox_plant', tier: 3, label: '每8秒自动抽逆天创世神迹!' },
    { a: 'hypnodoom', b: 'ultimate_cherry_nut', result: 'titan_garg_summoner', tier: 3, label: '源源不断召唤友军巨人!' },
    { a: 'flamewallnut', b: 'meteor_flower', result: 'dragon_fire_king', tier: 3, label: '10000甲三路焚天龙炎!' },
    { a: 'ultimate_rainbow_pea', b: 'ultimate_cherry_nut', result: 'genesis_god_flower', tier: 3, label: '💯 第100株·创世百株花园之神!!' },
    { a: 'sun_bean_bomb', b: 'ultimate_winter_cob', result: 'genesis_god_flower', tier: 3, label: '💯 第100株·创世百株花园之神!!' },

    // ===== 第四弹新增 32 组全新配方（全 92 组独特配方！） =====
    { a: 'torchwood', b: 'chomper', result: 'snapdragon', tier: 2, label: '3×2炽焰龙息清杂霸主!' },
    { a: 'snapdragon', b: 'snowpea', result: 'cold_snapdragon', tier: 2, label: '3×2极寒龙息群体冰冻!' },
    { a: 'sunflower', b: 'wallnut', result: 'primal_sunflower', tier: 2, label: '单次直爆75☀️原始大阳光!' },
    { a: 'wallnut', b: 'squash', result: 'primal_wallnut', tier: 2, label: '6.5s快冷却+硬抗巨人3锤!' },
    { a: 'peashooter', b: 'squash', result: 'primal_peashooter', tier: 2, label: '重石豌豆38%大幅击退眩晕!' },
    { a: 'potatomine', b: 'cherrybomb', result: 'primal_potatomine', tier: 2, label: '3.2s极速出土3×3大核爆!' },
    { a: 'squash', b: 'tallnut', result: 'kiwi_beast', tier: 2, label: '越打越大3×3震撼砸地波!' },
    { a: 'cabbagepult', b: 'threepeater', result: 'apple_mortar', tier: 2, label: '三路同步抛射眩晕苹果核!' },
    { a: 'sunshroom', b: 'puffshroom', result: 'moonflower', tier: 2, label: '产50☀️+3×3暗影增伤光环!' },
    { a: 'cabbagepult', b: 'moonflower', result: 'dusk_lobber', tier: 2, label: '三路高抛暗影爆裂花苞!' },
    { a: 'cabbagepult', b: 'chomper', result: 'bonk_choy', tier: 2, label: '0.28s前后双面极速连拳!' },
    { a: 'lightning_reed', b: 'iceshroom', result: 'electric_blueberry', tier: 2, label: '全图召唤乌云3500伤天雷!' },
    { a: 'starfruit', b: 'lilypad', result: 'rotobaga', tier: 2, label: '水陆悬空四斜角45°弹幕!' },
    { a: 'melonpult', b: 'laser_bean', result: 'citron', tier: 2, label: '蓄力780伤穿甲等离子巨球!' },
    { a: 'gloomshroom', b: 'plantern', result: 'phat_beet', tier: 2, label: '3×3节奏声波每4拍3倍暴击!' },
    { a: 'puffshroom', b: 'hypnoshroom', result: 'shadow_shroom', tier: 2, label: '50☀️永久穿甲致命剧毒!' },
    { a: 'wallnut', b: 'cactus', result: 'endurian', tier: 2, label: '3600血荆棘高额反伤盾!' },
    { a: 'cactus', b: 'snowpea', result: 'ice_cactus', tier: 2, label: '整行穿透极寒冰刺+防空!' },
    { a: 'bonk_choy', b: 'jalapeno', result: 'flame_bonk_choy', tier: 2, label: '双面烈焰连拳+每4拳火浪!' },
    { a: 'citron', b: 'lightning_reed', result: 'tesla_citron', tier: 2, label: '穿甲电磁巨球+6跳闪电链!' },
    { a: 'primal_potatomine', b: 'sunpotatomine', result: 'nuke_potatomine', tier: 2, label: '2s武装5×5热核+返150☀️!' },
    { a: 'snapdragon', b: 'cold_snapdragon', result: 'twin_dragon_breath', tier: 2, label: '3×3冰火双龙息融化暴击!' },
    { a: 'gatlingpea', b: 'moonflower', result: 'shadow_gatling', tier: 2, label: '四连穿透暗影穿甲激光!' },
    { a: 'primal_sunflower', b: 'diamond_sunflower', result: 'gold_primal_sun', tier: 2, label: '100☀️巨阳+金币+1800金盾!' },
    { a: 'flame_bonk_choy', b: 'ultimate_cherry_nut', result: 'ultimate_bonk_god', tier: 3, label: '12000血吸血震爆近战拳神!' },
    { a: 'apple_mortar', b: 'meteor_flower', result: 'ultimate_meteor_mortar', tier: 3, label: '三路3×3末日熔岩陨石雨!' },
    { a: 'electric_blueberry', b: 'tesla_coil_pea', result: 'ultimate_zeus_berry', tier: 3, label: '3道2400伤红雷天劫锁Boss!' },
    { a: 'phat_beet', b: 'time_clock_nut', result: 'ultimate_chrono_beet', tier: 3, label: '3×3声波击退+群体时停!' },
    { a: 'cold_snapdragon', b: 'dragon_fire_king', result: 'frost_dragon_king', tier: 3, label: '10000甲三路绝对零度龙王!' },
    { a: 'blackhole_shroom', b: 'tesla_citron', result: 'quantum_singularity', tier: 3, label: '常驻量子黑洞奇点引力炮!' },
    { a: 'moonflower', b: 'genesis_god_flower', result: 'astral_world_tree', tier: 3, label: '全图回血+25%攻速+150☀️!' },
    { a: 'solar_cannon', b: 'ultimate_winter_cob', result: 'genesis_titan_cannon', tier: 3, label: '🚀 第132株·三色灭世泰坦神炮!!' },

    // ===== 第五弹新增 20 组全新融合配方（全 112 组独特配方！） =====
    { a: 'wallnut', b: 'threepeater', result: 'bowling_bulb', tier: 2, label: '三色保龄球斜向弹射4连撞!' },
    { a: 'plantern', b: 'laser_bean', result: 'magnifying_grass', tier: 2, label: '75费320真伤七彩聚焦激光!' },
    { a: 'bonk_choy', b: 'spikeweed', result: 'pokra', tier: 2, label: '0.36s穿刺减速+整行毒标枪!' },
    { a: 'bonk_choy', b: 'kernelpult', result: 'headbutter_lettuce', tier: 2, label: '双面重锤+45%黄油定身3秒!' },
    { a: 'kernelpult', b: 'chomper', result: 'turkey_pult', tier: 2, label: '抛射冲锋烤火鸡兵团狂咬!' },
    { a: 'melonpult', b: 'potatomine', result: 'stickybomb_rice', tier: 2, label: '定身1.8s定时3×3糯米炸弹!' },
    { a: 'sunflower', b: 'hypnoshroom', result: 'solar_sage', tier: 2, label: '产50☀️+圣光感化僵尸爆阳!' },
    { a: 'pumpkin', b: 'cherrybomb', result: 'explode_o_vine', tier: 2, label: '进场+破壳双3×3爆裂外壳!' },
    { a: 'hypnoshroom', b: 'cabbagepult', result: 'caulipower', tier: 2, label: '全图隔空念力催眠策反强敌!' },
    { a: 'squash', b: 'hypnoshroom', result: 'imp_pear', tier: 2, label: '50费把强敌巨人变成小鬼!' },
    { a: 'bowling_bulb', b: 'lightning_reed', result: 'thunder_bowling', tier: 3, label: '5连弹射雷暴保龄+连锁闪电!' },
    { a: 'magnifying_grass', b: 'diamond_sunflower', result: 'prism_sun_cannon', tier: 3, label: '产50☀️+全屏460七彩日曜炮!' },
    { a: 'pokra', b: 'jalapeno', result: 'crimson_pokra_king', tier: 3, label: '0.3s烈焰穿刺+焚行熔岩标枪!' },
    { a: 'headbutter_lettuce', b: 'primal_wallnut', result: 'butter_titan_lettuce', tier: 3, label: '7800甲3×3震荡+100%黄油!' },
    { a: 'turkey_pult', b: 'snapdragon', result: 'phoenix_turkey_pult', tier: 3, label: '抛射烈焰不死鸟火鸡焚尽整行!' },
    { a: 'stickybomb_rice', b: 'blackhole_shroom', result: 'void_rice_bomber', tier: 3, label: '三路黑洞引力黏弹吸附核爆!' },
    { a: 'explode_o_vine', b: 'emperor_pumpkin', result: 'heavenly_vine_armor', tier: 3, label: '9000血不死重生圣光爆裂神藤!' },
    { a: 'caulipower', b: 'hypnodoom', result: 'archon_caulipower', tier: 3, label: '双目标催眠+狂暴金盾+心灵炮!' },
    { a: 'laser_bean', b: 'tesla_coil_pea', result: 'plasma_laser_bean', tier: 3, label: '135整行穿透+分裂双倍电弧!' },
    { a: 'prism_sun_cannon', b: 'astral_world_tree', result: 'omniverse_prism_god', tier: 3, label: '🌈 第152株·万象创世光棱神!!' },
    { a: 'genesis_titan_cannon', b: 'magnifying_grass', result: 'omniverse_prism_god', tier: 3, label: '🌈 第152株·万象创世光棱神!!' }
  ];

  // 去重展示给图鉴/配方表（每种结果展示主推荐配方）
  const UNIQUE_RECIPES = [];
  const _seenRes = new Set();
  for (const r of RECIPES) {
    if (!_seenRes.has(r.result)) {
      _seenRes.add(r.result);
      UNIQUE_RECIPES.push(r);
    }
  }

  // 随机盲盒模式的 3 档盲盒卡牌
  const MYSTERY_CARDS = [
    {
      id: 'mystery_common',
      name: '普通盲盒',
      cost: 50,
      badge: '🎁 50☀️',
      color: '#51cf66',
      desc: '随机开出经典基础植物，小概率爆出杂交神卡或趣味僵尸！',
      pool: [
        'sunflower', 'peashooter', 'wallnut', 'potatomine', 'snowpea', 'repeater',
        'chomper', 'squash', 'torchwood', 'starfruit', 'kernelpult', 'cabbagepult',
        'puffshroom', 'fumeshroom', 'spikeweed', 'splitpea', 'pumpkin',
        'peasunflower', 'sunpotatomine'
      ]
    },
    {
      id: 'mystery_hybrid',
      name: '杂交盲盒',
      cost: 125,
      badge: '🌟 125☀️',
      color: '#ae3ec9',
      desc: '必出高阶植物或 B 站杂交/二阶融合神卡！超高性价比！',
      pool: [
        'peasunflower', 'sunpotatomine', 'cherrypea', 'flamewallnut', 'chompernut',
        'icepea_double', 'tallicefruit', 'firekernel', 'hypnodoom', 'icecattail',
        'melonpult', 'wintermelon', 'gatlingpea', 'gloomshroom', 'twinsunflower', 'threepeater'
      ]
    },
    {
      id: 'mystery_ultimate',
      name: '究极盲盒',
      cost: 250,
      badge: '💎 250☀️',
      color: '#f59f00',
      desc: '直出三阶究极神卡（樱桃机枪/汉堡/狂野机枪/玄钢高坚果/毁灭加农炮）！',
      pool: [
        'cherrygatling', 'burgerpea', 'wildgatling', 'obsidian_tallnut',
        'sun_gloom', 'doomcannon', 'icecattail', 'tallicefruit', 'hypnodoom', 'wintermelon',
        'taco_cattail', 'sun_bean_bomb', 'ultimate_gloom', 'ultimate_winter_cob',
        'ultimate_cherry_nut', 'ultimate_rainbow_pea', 'ice_melon_fume', 'laser_bean', 'plasma_torch',
        'tesla_coil_pea', 'plasma_gatling', 'phoenix_cattail', 'galaxy_starfruit',
        'emperor_pumpkin', 'omega_laser_pea', 'dragon_fire_king', 'titan_garg_summoner',
        'solar_cannon', 'diamond_sunflower', 'genesis_god_flower',
        'ultimate_bonk_god', 'ultimate_meteor_mortar', 'ultimate_zeus_berry', 'ultimate_chrono_beet',
        'frost_dragon_king', 'quantum_singularity', 'astral_world_tree', 'genesis_titan_cannon',
        'thunder_bowling', 'prism_sun_cannon', 'crimson_pokra_king', 'butter_titan_lettuce',
        'phoenix_turkey_pult', 'void_rice_bomber', 'heavenly_vine_armor', 'archon_caulipower',
        'plasma_laser_bean', 'omniverse_prism_god'
      ]
    }
  ];

  // B 站杂交版 6 关史诗战役 + 融合版 4 关实战融合战役
  const BMOD_LEVELS = [
    // ===== 杂交版战役 (H-1 ~ H-6) =====
    {
      id: 201,
      category: 'hybrid',
      code: 'H-1',
      name: '杂交前院 · 盲盒狂潮',
      scene: 'day',
      startSun: 200,
      flags: 2,
      totalWaves: 14,
      recommended: ['peasunflower', 'sunpotatomine', 'cherrypea', 'flamewallnut', 'burgerpea', 'tallicefruit', 'firekernel', 'wildgatling'],
      intel: 'B站杂交版初战！带上【豌豆向日葵】与【阳光土豆雷】极速发育，迎战【盲盒僵尸】与【豌豆头僵尸】！',
      pool: ['basic', 'conehead', 'buckethead', 'blindbox', 'peazombie', 'polevaulter'],
      waveScale: 1.45
    },
    {
      id: 202,
      category: 'hybrid',
      code: 'H-2',
      name: '杂交月夜 · 植物僵尸危机',
      scene: 'night',
      startSun: 225,
      flags: 3,
      totalWaves: 16,
      recommended: ['peasunflower', 'sun_gloom', 'tallicefruit', 'chompernut', 'hypnodoom', 'cherrygatling', 'obsidian_tallnut', 'magnetshroom'],
      intel: '【豌豆头僵尸】与【机枪头僵尸】疯狂对射！用【高冰果】【玄钢高坚果】顶住火力，【魅惑毁灭菇】反手召唤友军巨人！',
      pool: ['conehead', 'buckethead', 'peazombie', 'gatlingzombie', 'blindbox', 'jackbox', 'football'],
      waveScale: 1.62
    },
    {
      id: 203,
      category: 'hybrid',
      code: 'H-3',
      name: '杂交泳池 · 寒冰香蒲无双',
      scene: 'pool',
      startSun: 250,
      flags: 3,
      totalWaves: 18,
      recommended: ['peasunflower', 'lilypad', 'icecattail', 'burgerpea', 'flamewallnut', 'wildgatling', 'torchwood', 'doomcannon'],
      intel: '水路种【寒冰香蒲】全屏冰控，陆路【狂野机枪 + 火炬树桩】倾泻火墙，小心【小推车僵尸】冲锋！',
      pool: ['conehead', 'buckethead', 'ducky', 'mower_zombie', 'blindbox', 'jalapenozombie', 'zomboni', 'peazombie'],
      waveScale: 1.75
    },
    {
      id: 204,
      category: 'hybrid',
      code: 'H-4',
      name: '杂交浓雾 · 辣椒与冰车巨人',
      scene: 'fog',
      startSun: 275,
      flags: 3,
      totalWaves: 18,
      recommended: ['peasunflower', 'lilypad', 'icecattail', 'plantern', 'obsidian_tallnut', 'burgerpea', 'hypnodoom', 'cherrygatling'],
      intel: '【火爆辣椒僵尸】与【冰车巨人】现身浓雾！迅速用【寒冰香蒲】与【樱桃机枪】在迷雾中将其点杀！',
      pool: ['buckethead', 'balloon', 'digger', 'jalapenozombie', 'icecar_garg', 'blindbox', 'jackbox', 'gatlingzombie'],
      waveScale: 1.85
    },
    {
      id: 205,
      category: 'hybrid',
      code: 'H-5',
      name: '杂交屋顶 · 毁灭核爆终战',
      scene: 'roof',
      startSun: 300,
      flags: 3,
      totalWaves: 20,
      recommended: ['flowerpot', 'peasunflower', 'firekernel', 'umbrellaleaf', 'tallicefruit', 'burgerpea', 'doomcannon', 'cherrygatling'],
      intel: '全明星杂交尸潮总攻屋顶！用【毁灭加农炮】5×5 核平冰车巨人与机枪尸群！',
      pool: ['buckethead', 'bungee', 'catapult', 'ladder', 'mower_zombie', 'jalapenozombie', 'gatlingzombie', 'icecar_garg', 'blindbox'],
      waveScale: 2.0
    },
    {
      id: 206,
      category: 'hybrid',
      code: 'H-∞',
      name: '杂交版 · 无尽炼狱生存',
      scene: 'pool',
      startSun: 350,
      flags: 3,
      totalWaves: 999,
      isEndless: true,
      recommended: ['peasunflower', 'lilypad', 'icecattail', 'obsidian_tallnut', 'cherrygatling', 'wildgatling', 'sun_gloom', 'doomcannon'],
      intel: '全杂交植物 + 全杂交魔改僵尸无限波次大决战！还能在草坪上继续实时融合进阶！',
      pool: ['conehead', 'buckethead', 'ducky', 'blindbox', 'peazombie', 'gatlingzombie', 'mower_zombie', 'jalapenozombie', 'icecar_garg', 'gargantuar', 'jackbox', 'red_gargantuar', 'squash_zombie', 'tallnut_zombie', 'cattail_balloon', 'void_walker', 'shield_mech', 'frost_mage', 'necromancer', 'cyber_disco', 'obsidian_garg'],
      waveScale: 1.8
    },
    {
      id: 207,
      category: 'hybrid',
      code: 'H-7',
      name: '杂交地狱 · 红眼巨人降临',
      scene: 'night',
      startSun: 400,
      flags: 3,
      totalWaves: 20,
      recommended: ['sun_bean_bomb', 'sun_pumpkin', 'ultimate_cherry_nut', 'ice_melon_fume', 'laser_bean', 'plasma_torch', 'ultimate_rainbow_pea', 'cherry_jalapeno'],
      intel: '6000 血【红眼巨人】与【窝瓜头】【高坚果头】狂暴压境！摆出【究极樱桃战神】+【究极彩虹机枪】正面硬刚！',
      pool: ['buckethead', 'tallnut_zombie', 'squash_zombie', 'gatlingzombie', 'blindbox', 'cattail_balloon', 'red_gargantuar'],
      waveScale: 2.1
    },
    {
      id: 208,
      category: 'hybrid',
      code: 'H-8',
      name: '杂交终极 · 冰火双皇决战',
      scene: 'fog',
      startSun: 450,
      flags: 3,
      totalWaves: 22,
      recommended: ['sun_bean_bomb', 'gold_magnet', 'sun_pumpkin', 'taco_cattail', 'ultimate_cherry_nut', 'ultimate_gloom', 'ultimate_winter_cob', 'ultimate_rainbow_pea'],
      intel: '【红眼巨人 + 冰车巨人 + 武装飞艇】全明星终极联军！用【帝王玉米卷香蒲】【究极极寒冰核炮】与【究极彩虹机枪】爽快清屏！',
      pool: ['tallnut_zombie', 'squash_zombie', 'cattail_balloon', 'jalapenozombie', 'mower_zombie', 'icecar_garg', 'red_gargantuar', 'blindbox'],
      waveScale: 2.3
    },
    {
      id: 209,
      category: 'hybrid',
      code: 'H-9',
      name: '百株终焉 · 黄金财神巨人',
      scene: 'day',
      startSun: 650,
      flags: 3,
      totalWaves: 22,
      recommended: ['diamond_sunflower', 'emperor_pumpkin', 'dragon_fire_king', 'tesla_coil_pea', 'galaxy_starfruit', 'omega_laser_pea', 'blackhole_shroom', 'genesis_god_flower'],
      intel: '100 株里程碑终极决战！迎战 8000 血【黄金财神巨人】【机甲橄榄球】【樱桃炸弹头】，召唤第 100 株【创世百株花园之神】横扫千军！',
      pool: ['cherry_zombie', 'icepea_zombie', 'mecha_football', 'tallnut_zombie', 'cattail_balloon', 'red_gargantuar', 'golden_gargantuar', 'blindbox'],
      waveScale: 2.4
    },
    {
      id: 210,
      category: 'hybrid',
      code: 'H-10',
      name: '🔥 BOSS · 究极冰火机甲僵王',
      scene: 'day',
      startSun: 1600,
      flags: 3,
      totalWaves: 99,
      isHybridBoss: true,
      bossHp: 38000,
      recommended: ['diamond_sunflower', 'emperor_pumpkin', 'ultimate_cherry_nut', 'ultimate_rainbow_pea', 'tesla_coil_pea', 'omega_laser_pea', 'solar_cannon', 'genesis_god_flower'],
      intel: '38,000 HP 三阶段【究极冰火机甲僵王】降临！冰火双球连轰 + 电磁脉冲瘫痪 + 召唤红眼/财神巨人军团！带上你的最强神卡将其轰成废铁！',
      pool: ['cherry_zombie', 'icepea_zombie', 'mecha_football', 'cattail_balloon', 'icecar_garg', 'red_gargantuar', 'golden_gargantuar'],
      waveScale: 2.5
    },

    // ===== 融合版战役 (F-1 ~ F-4) =====
    {
      id: 301,
      category: 'fusion',
      code: 'F-1',
      name: '融合入门 · 樱桃与烈焰',
      scene: 'day',
      startSun: 225,
      flags: 2,
      totalWaves: 14,
      recommended: ['sunflower', 'peashooter', 'repeater', 'cherrybomb', 'wallnut', 'jalapeno', 'potatomine', 'chomper'],
      intel: '把【樱桃炸弹】种在【豌豆射手】上融合樱桃射手，再叠【双发射手】融出究极樱桃机枪！点顶部【配方表】随时查阅！',
      pool: ['basic', 'conehead', 'buckethead', 'screendoor', 'peazombie', 'blindbox'],
      waveScale: 1.4
    },
    {
      id: 302,
      category: 'fusion',
      code: 'F-2',
      name: '融合进阶 · 寒冰与玄钢',
      scene: 'night',
      startSun: 250,
      flags: 3,
      totalWaves: 16,
      recommended: ['sunflower', 'repeater', 'snowpea', 'tallnut', 'spikeweed', 'iceshroom', 'hypnoshroom', 'cherrybomb'],
      intel: '试试【高坚果+地刺】融合究极玄钢高坚果，【魅惑菇+樱桃】融合魅惑毁灭菇，轻松碾碎机枪尸群！',
      pool: ['conehead', 'buckethead', 'football', 'peazombie', 'gatlingzombie', 'mower_zombie', 'jackbox'],
      waveScale: 1.62
    },
    {
      id: 303,
      category: 'fusion',
      code: 'F-3',
      name: '融合水战 · 究极神卡盛宴',
      scene: 'pool',
      startSun: 300,
      flags: 3,
      totalWaves: 18,
      recommended: ['sunflower', 'lilypad', 'cattail', 'snowpea', 'gatlingpea', 'threepeater', 'kernelpult', 'torchwood'],
      intel: '把【寒冰射手】种在【香蒲】上融合寒冰香蒲！把【三线射手】种在【机枪射手】上融合狂野机枪！',
      pool: ['buckethead', 'ducky', 'zomboni', 'blindbox', 'jalapenozombie', 'icecar_garg', 'gatlingzombie'],
      waveScale: 1.82
    },
    {
      id: 304,
      category: 'fusion',
      code: 'F-∞',
      name: '融合版 · 自由炼金无尽',
      scene: 'day',
      startSun: 325,
      flags: 3,
      totalWaves: 999,
      isEndless: true,
      recommended: ['sunflower', 'peashooter', 'repeater', 'cherrybomb', 'tallnut', 'spikeweed', 'kernelpult', 'torchwood'],
      intel: '自由炼金无尽！16 组二阶/三阶融合配方全部开放，打造你的究极黄金阵型！',
      pool: ['conehead', 'buckethead', 'peazombie', 'gatlingzombie', 'blindbox', 'mower_zombie', 'jalapenozombie', 'icecar_garg', 'gargantuar'],
      waveScale: 1.72
    },
    {
      id: 305,
      category: 'fusion',
      code: 'F-5',
      name: '融合神殿 · 究极战神觉醒',
      scene: 'day',
      startSun: 450,
      flags: 3,
      totalWaves: 18,
      recommended: ['sunflower', 'twinsunflower', 'tallnut', 'spikeweed', 'cherrybomb', 'pumpkin', 'peashooter', 'fumeshroom'],
      intel: '用【高坚果+地刺→玄钢】再叠【樱桃炸弹】融出【究极樱桃战神】！用【豌豆+大喷菇】融出【穿透激光豆】！',
      pool: ['conehead', 'buckethead', 'tallnut_zombie', 'squash_zombie', 'gatlingzombie', 'red_gargantuar', 'blindbox'],
      waveScale: 1.9
    },
    {
      id: 306,
      category: 'fusion',
      code: 'F-6',
      name: '融合终局 · 彩虹激光狂欢',
      scene: 'pool',
      startSun: 600,
      flags: 3,
      totalWaves: 20,
      recommended: ['sunflower', 'lilypad', 'starfruit', 'snowpea', 'torchwood', 'jalapeno', 'wildgatling', 'icepea_double'],
      intel: '超高初始阳光融合狂欢！畅快合出【寒冰/火焰杨桃】【紫火树桩】【究极彩虹机枪】与【樱桃辣椒】清屏解压！',
      pool: ['buckethead', 'tallnut_zombie', 'cattail_balloon', 'mower_zombie', 'icecar_garg', 'red_gargantuar', 'blindbox'],
      waveScale: 2.1
    },
    {
      id: 307,
      category: 'fusion',
      code: 'F-7',
      name: '创世炼金 · 百株自由融合殿堂',
      scene: 'day',
      startSun: 1200,
      flags: 3,
      totalWaves: 22,
      recommended: ['ultimate_rainbow_pea', 'ultimate_cherry_nut', 'lightning_reed', 'gatlingpea', 'ice_starfruit', 'fire_starfruit', 'sun_bean_bomb', 'gold_magnet'],
      intel: '1200 超豪初始阳光！试试把【究极樱桃战神 + 究极彩虹机枪】当场融合成第 100 株【创世百株花园之神】，畅享 60 组全配方！',
      pool: ['cherry_zombie', 'icepea_zombie', 'mecha_football', 'red_gargantuar', 'golden_gargantuar', 'blindbox'],
      waveScale: 2.2
    },
    {
      id: 308,
      category: 'fusion',
      code: 'F-8',
      name: '👑 BOSS · 创世炼金弑神决战',
      scene: 'night',
      startSun: 2000,
      flags: 3,
      totalWaves: 99,
      isHybridBoss: true,
      bossHp: 46000,
      recommended: ['ultimate_rainbow_pea', 'ultimate_cherry_nut', 'sun_bean_bomb', 'ultimate_winter_cob', 'doomcannon', 'emperor_pumpkin', 'frost_jalapeno', 'cherry_jalapeno'],
      intel: '46,000 HP 终极炼金大决战！现场把【究极彩虹机枪+究极樱桃战神】融成【创世百株花园之神】，用寒冰辣椒/樱桃辣椒反制 Boss 冰火双球！',
      pool: ['cherry_zombie', 'icepea_zombie', 'mecha_football', 'cattail_balloon', 'red_gargantuar', 'golden_gargantuar'],
      waveScale: 2.6
    }
  ];

  // 🔥 究极 Boss 连战塔 (Boss Rush Tower) 三层史诗配置
  const BOSS_RUSH_STAGES = [
    {
      stage: 1,
      variant: 'classic',
      name: '第 1 层 · 经典末日机甲僵王',
      bossTitle: '🤖 经典末日机甲僵王',
      hp: 40000,
      summonPool: ['buckethead', 'football', 'catapult', 'peazombie', 'gatlingzombie', 'shield_mech', 'gargantuar'],
      rewardSun: 1200,
      rewardPF: 2
    },
    {
      stage: 2,
      variant: 'hybrid',
      name: '第 2 层 · 究极冰火机甲僵王',
      bossTitle: '🔥 究极冰火机甲僵王',
      hp: 45000,
      summonPool: ['cherry_zombie', 'icepea_zombie', 'mecha_football', 'frost_mage', 'cyber_disco', 'red_gargantuar', 'golden_gargantuar'],
      rewardSun: 1600,
      rewardPF: 2
    },
    {
      stage: 3,
      variant: 'void',
      name: '第 3 层 · 🌌 深渊虚空泰坦僵王',
      bossTitle: '🌌 深渊虚空泰坦僵王',
      hp: 68000,
      summonPool: ['void_walker', 'shield_mech', 'frost_mage', 'necromancer', 'cyber_disco', 'red_gargantuar', 'obsidian_garg'],
      rewardSun: 0,
      rewardPF: 0
    }
  ];

  // 官方 5 套精选神级卡组预设（供 152 株选卡器一键套用！）
  const PRESET_DECKS = [
    {
      id: 'omniverse',
      name: '🌈 万象光棱神',
      cards: ['astral_world_tree', 'heavenly_vine_armor', 'omniverse_prism_god', 'plasma_laser_bean', 'prism_sun_cannon', 'crimson_pokra_king', 'butter_titan_lettuce', 'void_rice_bomber', 'archon_caulipower', 'genesis_titan_cannon']
    },
    {
      id: 'genesis',
      name: '👑 创世神仙阵',
      cards: ['astral_world_tree', 'emperor_pumpkin', 'genesis_god_flower', 'genesis_titan_cannon', 'ultimate_zeus_berry', 'ultimate_bonk_god', 'frost_dragon_king', 'quantum_singularity', 'ultimate_rainbow_pea', 'ultimate_meteor_mortar']
    },
    {
      id: 'burst',
      name: '🔥 究极核爆流',
      cards: ['gold_primal_sun', 'explode_o_vine', 'dragon_fire_king', 'phoenix_turkey_pult', 'plasma_gatling', 'nuke_potatomine', 'solar_cannon', 'cherry_jalapeno', 'thunder_bowling', 'blackhole_shroom']
    },
    {
      id: 'frost',
      name: '❄️ 极寒控场流',
      cards: ['solar_sage', 'primal_wallnut', 'cold_snapdragon', 'frost_dragon_king', 'pokra', 'headbutter_lettuce', 'stickybomb_rice', 'ultimate_chrono_beet', 'ultimate_winter_cob', 'imp_pear']
    },
    {
      id: 'alchemy',
      name: '⚡ 实战融合套',
      cards: ['sunflower', 'peashooter', 'repeater', 'snowpea', 'cherrybomb', 'jalapeno', 'tallnut', 'spikeweed', 'pumpkin', 'moonflower']
    }
  ];

  const Fusion = {
    RECIPES,
    UNIQUE_RECIPES,
    MYSTERY_CARDS,
    BMOD_LEVELS,
    BOSS_RUSH_STAGES,
    PRESET_DECKS,

    findRecipe(existingId, incomingId) {
      if (!existingId || !incomingId) return null;
      for (const r of RECIPES) {
        if ((r.a === existingId && r.b === incomingId) || (r.b === existingId && r.a === incomingId)) {
          return r;
        }
      }
      return null;
    },

    findFusionForTile(tile, incomingId) {
      if (!tile || !incomingId) return null;
      if (tile.plant && !tile.plant.dead) {
        const r = this.findRecipe(tile.plant.type, incomingId);
        if (r) return { recipe: r, targetSlot: 'plant', targetPlant: tile.plant };
      }
      if (tile.armor && !tile.armor.dead) {
        const r = this.findRecipe(tile.armor.type, incomingId);
        if (r) return { recipe: r, targetSlot: 'armor', targetPlant: tile.armor };
      }
      if (tile.carrier && !tile.carrier.dead) {
        const r = this.findRecipe(tile.carrier.type, incomingId);
        if (r) return { recipe: r, targetSlot: 'carrier', targetPlant: tile.carrier };
      }
      return null;
    }
  };

  window.PVZ.Fusion = Fusion;
})();
