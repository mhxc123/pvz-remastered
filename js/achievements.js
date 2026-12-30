window.PVZ = window.PVZ || {};

(function () {
  const LIST = [
    { id: 'clear_day', icon: '🌻', name: '庭院卫士', desc: '通关阳光前院最终关 (1-4)', rewardCoins: 100 },
    { id: 'clear_night', icon: '🌙', name: '月夜猎手', desc: '通关月夜草坪最终关 (2-3)', rewardCoins: 120 },
    { id: 'clear_pool', icon: '🌊', name: '泳池霸主', desc: '通关后院泳池最终关 (3-3)', rewardCoins: 150 },
    { id: 'clear_roof', icon: '🏠', name: '屋顶英雄', desc: '通关阳光屋顶战役 (4-3)', rewardCoins: 180 },
    { id: 'beat_zomboss', icon: '🤖', name: '僵王终结者', desc: '在 4-4 屋顶决战中击败僵王博士机甲', rewardCoins: 350 },
    { id: 'clear_fog', icon: '🌫️', name: '驱雾先锋', desc: '通关浓雾黑夜泳池最终关 (5-3)', rewardCoins: 250 },
    { id: 'bowling_strike', icon: '🎳', name: '保龄球大师', desc: '坚果保龄球单球达成 3 连撞', rewardCoins: 120 },
    { id: 'vase_master', icon: '🏺', name: '罐子破坏王', desc: '在砸罐子模式中通关任意 1 关', rewardCoins: 120 },
    { id: 'izombie_chef', icon: '🧠', name: '大脑美食家', desc: '在我是僵尸模式中通关任意 1 关', rewardCoins: 120 },
    { id: 'endless_3', icon: '🔥', name: '无尽传奇', desc: '无尽生存模式坚持达到 3 面旗帜', rewardCoins: 200 },
    { id: 'kills_100', icon: '⚔️', name: '百人斩', desc: '累计消灭 100 只僵尸', rewardCoins: 100 },
    { id: 'kills_500', icon: '💀', name: '僵尸克星', desc: '累计消灭 500 只僵尸', rewardCoins: 280 },
    { id: 'anti_air', icon: '☂️', name: '防空专家', desc: '使用保护伞、三叶草或仙人掌成功拦截空军', rewardCoins: 100 },
    { id: 'shopaholic', icon: '🛒', name: '戴夫大客户', desc: '在戴夫商店累计购买 3 次永久强化', rewardCoins: 150 },
    { id: 'zen_bloom', icon: '🪴', name: '绿手指园丁', desc: '在禅境花园培育出 1 株满级金光绽放植物', rewardCoins: 150 },
    { id: 'zen_collector', icon: '🌺', name: '温室收藏家', desc: '禅境花园同时拥有至少 6 株盆栽植物', rewardCoins: 200 },
    { id: 'whack_king', icon: '🔨', name: '锤王之王', desc: '在锤僵尸模式中达成 8 连击以上暴击连锤', rewardCoins: 150 },
    { id: 'cattail_ace', icon: '🐱', name: '追踪猫尾王', desc: '在泳池睡莲上成功进阶召唤 1 株紫卡香蒲', rewardCoins: 150 },
    { id: 'pumpkin_fort', icon: '🎃', name: '南瓜铁桶阵', desc: '单场战斗中同时部署至少 3 颗南瓜头护甲', rewardCoins: 120 },
    { id: 'rake_trap', icon: '🔱', name: '钉耙绝杀', desc: '用戴夫商店购入的自动钉耙秒杀进场僵尸', rewardCoins: 100 },
    { id: 'hybrid_master', icon: '🧬', name: '杂交博士', desc: '在 B 站杂交版战役中赢得任意 1 场胜利', rewardCoins: 180 },
    { id: 'fusion_alchemist', icon: '⚡', name: '究极融合大师', desc: '在草坪实战中完成一次实时植物融合进化', rewardCoins: 180 },
    { id: 'graft_tower', icon: '🌿', name: '通天嫁接塔', desc: '在嫁接版中将 3 株以上植物叠加在同一格上', rewardCoins: 150 },
    { id: 'mystery_gambler', icon: '🎁', name: '盲盒欧皇', desc: '在随机植物盲盒模式中连续开启 5 个盲盒', rewardCoins: 150 },
    { id: 'cherry_god', icon: '⚔️', name: '究极樱桃战神', desc: '在战场上部署或融合出传奇第一幻神【究极樱桃战神】', rewardCoins: 220 },
    { id: 'rainbow_storm', icon: '🌈', name: '彩虹弹幕之王', desc: '在战场上部署或融合出【究极彩虹机枪】', rewardCoins: 220 },
    { id: 'red_garg_slayer', icon: '👹', name: '红眼屠龙者', desc: '在杂交/融合战役中亲手击杀 1 只 6000 血红眼巨人', rewardCoins: 280 },
    { id: 'gold_vacuum', icon: '🧲', name: '全屏吸金大亨', desc: '部署【吸金磁】开启全屏自动收阳光与金币', rewardCoins: 150 },
    { id: 'century_100', icon: '💯', name: '百株创世神', desc: '在战场上部署或融合出第 100 株【创世百株花园之神】', rewardCoins: 500 },
    { id: 'chain_lightning', icon: '⚡', name: '雷神五连劈', desc: '使用闪电芦苇或究极雷神机枪劈出连锁闪电', rewardCoins: 150 },
    { id: 'blackhole_void', icon: '🕳️', name: '黑洞吞噬者', desc: '引爆【黑洞毁灭菇】将多路僵尸吸入奇点碾碎', rewardCoins: 180 },
    { id: 'gold_garg_slayer', icon: '👑', name: '财神巨人终结者', desc: '击败 8000 血终极【黄金财神巨人】赢取钻石宝藏', rewardCoins: 400 },
    { id: 'beat_hybrid_boss', icon: '🔥', name: '弑神机甲者', desc: '在 H-10 或 F-8 终局中击败究极冰火机甲僵王', rewardCoins: 600 },
    { id: 'sandbox_creator', icon: '🧪', name: '沙盒造物主', desc: '在自由沙盒实验场中召唤尸潮进行神仙对决', rewardCoins: 150 },
    { id: 'dps_10k', icon: '💥', name: '万伤毁灭者', desc: '在战斗中达成实时 10,000+ 瞬时秒伤 DPS', rewardCoins: 250 },
    { id: 'deck_architect', icon: '🃏', name: '卡组建筑师', desc: '在百株选卡器中保存一套自定义专属卡组', rewardCoins: 100 },
    { id: 'dragon_master', icon: '🐉', name: '冰火龙息宗师', desc: '部署或融合出【冰火双龙草】或【究极玄冰龙王】', rewardCoins: 260 },
    { id: 'zeus_smite', icon: '🌩️', name: '天劫雷霆制裁', desc: '使用【蓝莓电击手】或【究极雷神蓝莓】降下天劫秒杀强敌', rewardCoins: 220 },
    { id: 'martial_god', icon: '🥊', name: '近战拳皇', desc: '部署或融合出【究极战神菜问】近战横扫尸潮', rewardCoins: 260 },
    { id: 'titan_apocalypse', icon: '🚀', name: '终焉泰坦降世', desc: '部署或融合出第 132 株【创世终焉泰坦神炮】', rewardCoins: 550 },
    { id: 'beat_boss_rush', icon: '🏆', name: '弑神登顶之王', desc: '一口气打通 3 层【究极 Boss 连战塔】击败全部三大僵王', rewardCoins: 800 },
    { id: 'beat_void_boss', icon: '🌌', name: '深渊泰坦终结者', desc: '击败 68,000 HP 终极形态【深渊虚空泰坦僵王】', rewardCoins: 600 },
    { id: 'prism_god_152', icon: '🌈', name: '万象光棱降临', desc: '部署或融合出第 152 株【万象创世光棱神】', rewardCoins: 600 },
    { id: 'bowling_pro', icon: '🎳', name: '雷霆全中王', desc: '使用【保龄泡泡】或【雷霆保龄球王】弹射连撞僵尸群', rewardCoins: 200 },
    { id: 'mind_control', icon: '🔮', name: '心灵支配大师', desc: '使用【催眠花椰菜】或【圣殿魅惑大祭司】远程策反强敌', rewardCoins: 220 },
    { id: 'imp_alchemy', icon: '🍐', name: '小鬼变形术士', desc: '使用【小鬼梨】将精英僵尸当场变成小鬼', rewardCoins: 180 },
    { id: 'obsidian_slayer', icon: '🗿', name: '破岩屠巨者', desc: '亲手击杀 11,500 血万血重甲【黑曜石泰坦巨人】', rewardCoins: 420 },
    { id: 'dps_50k', icon: '⚡', name: '五万神伤风暴', desc: '在战斗中达成实时 50,000+ 瞬时秒伤 DPS 峰值', rewardCoins: 450 }
  ];

  const toastQueue = [];
  let toastShowing = false;

  function showNextToast() {
    if (toastShowing || toastQueue.length === 0) return;
    const item = toastQueue.shift();
    const el = document.getElementById('achievement-toast');
    if (!el) return;
    toastShowing = true;
    el.innerHTML = `
      <div class="ach-toast-icon">${item.icon}</div>
      <div class="ach-toast-body">
        <div class="ach-toast-kicker">🏆 成就解锁！+${item.rewardCoins}🪙</div>
        <div class="ach-toast-title">${item.name}</div>
        <div class="ach-toast-desc">${item.desc}</div>
      </div>
    `;
    el.classList.remove('hidden');
    el.classList.add('show');
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => {
        el.classList.add('hidden');
        toastShowing = false;
        showNextToast();
      }, 320);
    }, 3100);
  }

  const Achievements = {
    LIST,

    ensureSave(save) {
      if (!Array.isArray(save.achievements)) save.achievements = [];
      if (typeof save.totalKills !== 'number') save.totalKills = 0;
    },

    isUnlocked(save, id) {
      this.ensureSave(save);
      return save.achievements.includes(id);
    },

    unlock(game, id) {
      if (!game || !game.save) return false;
      this.ensureSave(game.save);
      if (game.save.achievements.includes(id)) return false;
      const item = LIST.find((a) => a.id === id);
      if (!item) return false;

      game.save.achievements.push(id);
      game.save.coins += item.rewardCoins;
      game.persistSave();
      if (window.PVZ.Audio) window.PVZ.Audio.sfxCoin(true);
      toastQueue.push(item);
      showNextToast();
      if (game.ui) {
        game.ui.refreshTitleStats();
        if (game.state === 'playing' || game.state === 'paused') game.ui.updateHUD();
      }
      return true;
    },

    checkMilestones(game) {
      if (!game || !game.save) return;
      const s = game.save;
      this.ensureSave(s);
      if (s.totalKills >= 100) this.unlock(game, 'kills_100');
      if (s.totalKills >= 500) this.unlock(game, 'kills_500');
      if (s.bestEndlessWave >= 3) this.unlock(game, 'endless_3');
      const totalUpgrades = Object.values(s.upgrades || {}).reduce((a, b) => a + (b || 0), 0);
      if (totalUpgrades >= 3) this.unlock(game, 'shopaholic');
      if (s.zenGarden && Array.isArray(s.zenGarden.plants)) {
        if (s.zenGarden.plants.length >= 6) this.unlock(game, 'zen_collector');
        if (s.zenGarden.plants.some((p) => p.stage >= 2)) this.unlock(game, 'zen_bloom');
      }
    }
  };

  window.PVZ.Achievements = Achievements;
})();
