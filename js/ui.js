window.PVZ = window.PVZ || {};

(function () {
  const { Config, Audio, Renderer } = window.PVZ;

  class UIController {
    constructor() {
      this.game = null;
      this.pickedDeck = [];
      this.selectedEndlessScene = 'day';
      this.almanacTab = 'plants';
      this.almanacSelectedId = 'sunflower';
      this.almanacZombieDemo = 'walk';
      this.almanacAnimId = null;
      this.bannerTimeout = null;
      this.conveyorCanvasCache = {};
      this.portraitCache = new Map();
      this.seedCardEls = [];
      this.chooserFilter = 'all';
      this.chooserSearch = '';
      this.recipeFilter = 'all';
      this.recipeSearch = '';
      this.almanacSearch = '';
      this.sandboxDeckSwapping = false;
      this._searchDebounce = null;
      this.el = {};
    }

    attachGame(game) {
      this.game = game;
      this.cacheElements();
      this.bindUIEvents();
      this.syncStaticLabels();
      if (window.PVZ.ZenGarden) window.PVZ.ZenGarden.attach(game);
      this.refreshTitleStats();
      // 注意：选卡库/卡槽/图鉴均已改用原生 <img> 自动上屏，严禁在后台精灵加载回调里重建 innerHTML（否则会反复打断未下完的图片请求！）
    }

    shortPlantName(name) {
      if (!name || name.length <= 4) return name || '';
      const map = {
        '创世百株花园之神': '创世神花',
        '创世终焉泰坦神炮': '泰坦神炮',
        '究极黄金帝王南瓜': '帝王南瓜',
        '究极极寒冰核炮': '极寒冰炮',
        '究极太阳神核炮': '太阳核炮',
        '究极毁灭忧郁菇': '毁灭忧郁',
        '究极歼星轨道炮': '歼星轨炮',
        '究极量子黑洞花': '量子黑洞',
        '究极陨石迫击炮': '陨石迫炮',
        '究极玄钢高坚果': '玄钢坚果',
        '帝王玉米卷香蒲': '玉米香蒲',
        '紫火等离子树桩': '紫火树桩',
        '创世巨人召唤莲': '巨人召唤',
        '创世盲盒神树': '盲盒神树',
        '创世烈焰龙王': '烈焰龙王',
        '究极玄冰龙王': '玄冰龙王',
        '究极星辰圣树': '星辰圣树',
        '究极雷神蓝莓': '雷神蓝莓',
        '究极战神菜问': '战神菜问',
        '究极时空魔音': '时空魔音',
        '究极樱桃战神': '樱桃战神',
        '究极彩虹机枪': '彩虹机枪',
        '究极雷神机枪': '雷神机枪',
        '究极紫火机枪': '紫火机枪',
        '究极凤凰香蒲': '凤凰香蒲',
        '究极银河星神': '银河星神',
        '究极深渊玄钢刺': '深渊地刺',
        '寒冰玄钢地刺王': '冰钢地刺',
        '烈焰拳王菜问': '烈焰菜问',
        '蓝莓电击手': '电击蓝莓',
        '暗影机枪射手': '暗影机枪',
        '冰火双龙草': '冰火双龙',
        '黄金太阳神花': '太阳神花',
        '时光寒冰沙漏': '寒冰沙漏',
        '豌豆向日葵': '豌豆向葵',
        '阳光土豆雷': '阳光土雷',
        '原始土豆雷': '原始土雷',
        '核能土豆雷': '核能土雷',
        '原始向日葵': '原始向葵',
        '原始坚果墙': '原始坚果',
        '黄金原始葵': '黄金原葵',
        '钻石向日葵': '钻石向葵',
        '双子向日葵': '双子向葵',
        '黑洞毁灭菇': '黑洞毁灭',
        '魅惑毁灭菇': '魅惑毁灭',
        '樱桃机枪手': '樱桃机枪',
        '双发寒冰豆': '双发冰豆',
        '冰瓜大喷菇': '冰瓜喷菇',
        '阳光南瓜掌': '阳光南瓜',
        '寒冰南瓜头': '寒冰南瓜',
        '烈焰南瓜头': '烈焰南瓜',
        '火焰陨石杨桃': '火焰杨桃',
        '寒冰仙人掌': '寒冰仙掌',
        '穿透激光豆': '穿透激光',
        '暗影豌豆射手': '暗影豌豆',
        '魅惑豌豆射手': '魅惑豌豆',
        '毁灭加农炮': '毁灭核炮',
        '玉米加农炮': '玉米核炮',
        '苹果迫击炮': '苹果迫炮',
        '雷电电磁柚': '雷电柚子',
        '墓碑吞噬者': '墓碑吞噬',
        '火焰卷心菜': '火焰卷菜',
        '樱桃大嘴花': '樱桃嘴花',
        '寒冰大嘴花': '寒冰嘴花',
        '坚果大嘴花': '坚果嘴花',
        '天降陨石花': '天降陨石'
      };
      return map[name] || name.slice(0, 4);
    }

    shortZombieName(name) {
      const map = {
        '黄金财神巨人': '黄金巨人',
        '黑曜石泰坦巨人': '黑曜巨人',
        '激光护盾机甲': '护盾机甲',
        '赛博电音领舞': '赛博领舞',
        '小推车僵尸': '小推车',
        '红眼巨人僵尸': '红眼巨人',
        '机甲橄榄球巨人': '机甲橄榄',
        '冰车巨人僵尸': '冰车巨人',
        '武装香蒲飞艇': '武装飞艇',
        '樱桃炸弹头僵尸': '樱桃僵尸',
        '寒冰射手头僵尸': '寒冰僵尸',
        '机枪射手头僵尸': '机枪僵尸',
        '豌豆射手头僵尸': '豌豆僵尸',
        '火爆辣椒僵尸': '辣椒僵尸',
        '小推车僵尸': '小推车僵',
        '高坚果头僵尸': '坚果僵尸',
        '窝瓜头僵尸': '窝瓜僵尸',
        '铁栅门僵尸': '铁栅门僵',
        '橄榄球僵尸': '橄榄球僵',
        '撑杆跳僵尸': '撑杆跳僵',
        '鸭子救生圈': '鸭子泳僵',
        '盲盒僵尸': '盲盒僵尸'
      };
      return map[name] || name.replace(/僵尸$/, '');
    }

    cacheElements() {
      const ids = [
        'title-screen', 'title-subtitle', 'battle-hud', 'seed-bank', 'seed-slots', 'sun-value',
        'conveyor-belt', 'conveyor-track', 'battle-tip-pill',
        'shovel-btn', 'plant-food-rack', 'pf-slots', 'hud-coin-value',
        'speed-btn', 'dps-btn', 'dps-panel', 'dps-now', 'dps-peak', 'dps-total',
        'sandbox-dock', 'sandbox-toggle-btn', 'sb-inf-sun', 'sb-no-cd', 'sb-graft', 'sb-fusion',
        'sb-freeze-z', 'sb-fill-pf', 'sb-swap-deck', 'sb-reset-dps', 'sb-row-6',
        'sb-spawn-boss', 'sb-spawn-void', 'sb-save-bp', 'sb-load-bp', 'sb-export-bp', 'sb-import-bp', 'sb-clear-z', 'sb-clear-p', 'sandbox-zombie-grid',
        'auto-sun-btn', 'recipe-ingame-btn', 'almanac-ingame-btn', 'mute-btn', 'pause-btn',
        'level-title-badge', 'call-wave-btn', 'progress-fill', 'progress-flags', 'progress-zombie-head',
        'center-banner', 'dave-bubble', 'dave-bubble-text', 'seed-chooser-overlay', 'chosen-slots', 'selected-count',
        'max-slots', 'auto-pick-btn', 'clear-pick-btn', 'start-battle-btn',
        'level-intel-text', 'plant-warehouse', 'plant-hover-info', 'plant-search-input', 'chooser-preset-bar',
        'chooser-title-main', 'cf-tab-all',
        'recipe-search-input', 'rf-tab-deck', 'almanac-search-input',
        'stat-adventure', 'stat-endless', 'stat-plants', 'stat-coins',
        'btn-adventure', 'btn-bmod', 'btn-endless', 'btn-conveyor', 'btn-bowling', 'btn-vasebreaker', 'btn-izombie', 'btn-whack', 'btn-zen', 'btn-achievements', 'btn-shop', 'btn-almanac', 'btn-unlock-all', 'btn-inf-coins', 'btn-shop-inf-coins', 'btn-audio-title',
        'bmod-modal', 'bmod-content', 'bmod-open-recipes-btn', 'recipe-modal', 'recipe-grid',
        'level-select-modal', 'level-grid', 'endless-modal', 'start-endless-btn',
        'shop-modal', 'shop-coins', 'shop-grid',
        'achievements-modal', 'achievements-grid', 'ach-progress-badge',
        'almanac-modal', 'almanac-tab-plants', 'almanac-tab-zombies',
        'almanac-grid', 'almanac-canvas', 'almanac-demo-bar', 'almanac-name',
        'almanac-tags', 'almanac-stats', 'almanac-desc', 'almanac-flavor',
        'pause-modal', 'resume-btn', 'restart-level-btn', 'back-to-menu-btn',
        'result-modal', 'result-emblem', 'result-title', 'result-subtitle',
        'result-unlock-box', 'result-stats', 'result-primary-btn',
        'result-shop-btn', 'result-retry-btn', 'result-menu-btn'
      ];
      ids.forEach((id) => { this.el[id] = document.getElementById(id); });
    }

    syncStaticLabels() {
      const pCnt = Config.PLANT_ORDER.length;
      const zCnt = Config.ZOMBIE_ALMANAC_ORDER.length;
      const aCnt = window.PVZ.Achievements ? window.PVZ.Achievements.LIST.length : 48;
      const hCnt = Config.PLANT_ORDER.filter((id) => Config.PLANTS[id] && Config.PLANTS[id].isHybrid).length;
      this.el['title-subtitle'].textContent = `💯 ${pCnt} 株植物（含 ${hCnt} 株神改/PvZ2卡）· ${zCnt} 种僵尸 · 3连Boss塔 & ${aCnt} 成就`;
      this.el['almanac-tab-plants'].textContent = `🌻 植物图鉴 (${pCnt})`;
      this.el['almanac-tab-zombies'].textContent = `🧟 僵尸图鉴 (${zCnt})`;
      if (this.el['chooser-title-main']) this.el['chooser-title-main'].textContent = `🌻 ${pCnt} 株植物库`;
      if (this.el['cf-tab-all']) this.el['cf-tab-all'].textContent = `全部 (${pCnt})`;
    }

    bindUIEvents() {
      this.el['btn-adventure'].addEventListener('click', () => {
        Audio.ensureContext();
        this.openLevelSelect('all');
      });

      this.el['btn-bmod'].addEventListener('click', () => {
        Audio.ensureContext();
        this.openBModHub('hybrid');
      });

      if (this.el['bmod-open-recipes-btn']) {
        this.el['bmod-open-recipes-btn'].addEventListener('click', () => {
          Audio.ensureContext();
          this.openRecipeBook(false);
        });
      }

      if (this.el['recipe-ingame-btn']) {
        this.el['recipe-ingame-btn'].addEventListener('click', () => {
          if (this.game.state === 'playing') this.game.state = 'paused';
          this.openRecipeBook(true);
        });
      }

      document.querySelectorAll('.bmod-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          document.querySelectorAll('.bmod-tab').forEach((t) => t.classList.remove('active'));
          tab.classList.add('active');
          this.renderBModTab(tab.getAttribute('data-btab'));
        });
      });

      this.el['btn-endless'].addEventListener('click', () => {
        Audio.ensureContext();
        this.el['endless-modal'].classList.remove('hidden');
      });

      this.el['btn-conveyor'].addEventListener('click', () => {
        Audio.ensureContext();
        this.el['title-screen'].classList.add('hidden');
        this.game.prepareConveyorBlitz();
      });

      this.el['btn-bowling'].addEventListener('click', () => {
        Audio.ensureContext();
        this.el['title-screen'].classList.add('hidden');
        this.game.prepareBowling();
      });

      this.el['btn-vasebreaker'].addEventListener('click', () => {
        Audio.ensureContext();
        this.el['title-screen'].classList.add('hidden');
        this.game.prepareVasebreaker(1);
      });

      this.el['btn-izombie'].addEventListener('click', () => {
        Audio.ensureContext();
        this.el['title-screen'].classList.add('hidden');
        this.game.prepareIZombie(1);
      });

      this.el['btn-whack'].addEventListener('click', () => {
        Audio.ensureContext();
        this.el['title-screen'].classList.add('hidden');
        this.game.prepareWhack();
      });

      if (this.el['dave-bubble']) {
        this.el['dave-bubble'].addEventListener('click', () => {
          this.el['dave-bubble'].classList.add('hidden');
        });
      }

      this.el['btn-zen'].addEventListener('click', () => {
        Audio.ensureContext();
        if (window.PVZ.ZenGarden) window.PVZ.ZenGarden.open();
      });

      this.el['btn-achievements'].addEventListener('click', () => {
        Audio.ensureContext();
        this.openAchievements();
      });

      this.el['call-wave-btn'].addEventListener('click', () => {
        this.game.callNextWaveEarly();
      });

      this.el['btn-shop'].addEventListener('click', () => {
        Audio.ensureContext();
        this.openShop();
      });

      this.el['btn-almanac'].addEventListener('click', () => {
        Audio.ensureContext();
        this.openAlmanac();
      });

      this.el['btn-unlock-all'].addEventListener('click', () => {
        this.game.save.unlockAll = !this.game.save.unlockAll;
        this.game.persistSave();
        this.refreshTitleStats();
      });

      const toggleInfCoins = () => {
        Audio.ensureContext();
        this.game.save.infiniteCoins = !this.game.save.infiniteCoins;
        this.game.persistSave();
        if (this.game.save.infiniteCoins) Audio.sfxCoin(true);
        this.refreshTitleStats();
        if (!this.el['shop-modal'].classList.contains('hidden')) this.renderShop();
        if (this.game.state === 'playing' || this.game.state === 'paused') this.updateHUD();
        if (window.PVZ.ZenGarden && !document.getElementById('zen-modal').classList.contains('hidden')) {
          window.PVZ.ZenGarden.syncUI();
        }
      };
      if (this.el['btn-inf-coins']) this.el['btn-inf-coins'].addEventListener('click', toggleInfCoins);
      if (this.el['btn-shop-inf-coins']) this.el['btn-shop-inf-coins'].addEventListener('click', toggleInfCoins);

      this.el['btn-audio-title'].addEventListener('click', () => {
        this.syncAudioButtons(Audio.toggleMute());
      });

      document.querySelectorAll('.close-modal-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetId = btn.getAttribute('data-close');
          document.getElementById(targetId).classList.add('hidden');
          if (targetId === 'almanac-modal') this.stopAlmanacLoop();
          if (targetId === 'recipe-modal' && this.fromBattleRecipe && this.game.state === 'paused') {
            this.game.state = 'playing';
            this.fromBattleRecipe = false;
          }
          if (targetId === 'zen-modal' && window.PVZ.ZenGarden) window.PVZ.ZenGarden.close();
          if (targetId === 'shop-modal') this.refreshTitleStats();
        });
      });

      document.querySelectorAll('.world-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          document.querySelectorAll('.world-tab').forEach((t) => t.classList.remove('active'));
          tab.classList.add('active');
          this.renderLevelGrid(tab.getAttribute('data-world'));
        });
      });

      document.querySelectorAll('.scene-card').forEach((card) => {
        card.addEventListener('click', () => {
          document.querySelectorAll('.scene-card').forEach((c) => c.classList.remove('selected'));
          card.classList.add('selected');
          this.selectedEndlessScene = card.getAttribute('data-scene');
        });
      });

      this.el['start-endless-btn'].addEventListener('click', () => {
        this.el['endless-modal'].classList.add('hidden');
        this.el['title-screen'].classList.add('hidden');
        this.game.prepareEndless(this.selectedEndlessScene);
      });

      document.querySelectorAll('.almanac-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          document.querySelectorAll('.almanac-tab').forEach((t) => t.classList.remove('active'));
          tab.classList.add('active');
          this.almanacTab = tab.getAttribute('data-tab');
          this.almanacSelectedId = this.almanacTab === 'plants' ? 'sunflower' : 'basic';
          this.almanacZombieDemo = 'walk';
          this.syncAlmanacDemoButtons();
          this.renderAlmanacGrid();
          this.renderAlmanacDetail();
        });
      });

      document.querySelectorAll('.demo-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.almanacZombieDemo = btn.getAttribute('data-demo');
          this.syncAlmanacDemoButtons();
        });
      });

      this.el['auto-pick-btn'].addEventListener('click', () => {
        const rec = this.game.levelConfig.recommended || [];
        this.pickedDeck = rec.filter((id) => this.game.isPlantUnlocked(id)).slice(0, this.game.getMaxSlots());
        this.renderChooserUI();
      });

      this.el['clear-pick-btn'].addEventListener('click', () => {
        this.pickedDeck = [];
        this.renderChooserUI();
      });

      this.el['start-battle-btn'].addEventListener('click', () => {
        if (this.pickedDeck.length === 0) return;
        Audio.ensureContext();
        if (this.sandboxDeckSwapping) {
          this.sandboxDeckSwapping = false;
          this.game.deck = this.pickedDeck.slice(0, this.game.getMaxSlots());
          for (const id of this.game.deck) {
            if (this.game.cooldowns[id] === undefined) this.game.cooldowns[id] = 0;
          }
          this.hideSeedChooser();
          this.el['battle-hud'].classList.remove('hidden');
          this.renderSeedBank();
          this.updateHUD();
          this.game.state = 'playing';
          return;
        }
        this.game.startBattleWithDeck(this.pickedDeck);
      });

      this.el['shovel-btn'].addEventListener('click', () => this.toggleShovel());
      this.el['plant-food-rack'].addEventListener('click', () => this.togglePlantFood());

      this.el['speed-btn'].addEventListener('click', () => {
        this.game.speedMult = this.game.speedMult === 1 ? 2 : this.game.speedMult === 2 ? 3 : 1;
        this.el['speed-btn'].textContent = `${this.game.speedMult}x`;
        this.el['speed-btn'].classList.toggle('active-toggle', this.game.speedMult > 1);
      });

      if (this.el['dps-btn']) {
        this.el['dps-btn'].addEventListener('click', () => {
          this.game.showDpsHud = !this.game.showDpsHud;
          this.syncDpsUI();
        });
      }

      // 132株选卡器：流派筛选标签 + 防抖搜索框
      document.querySelectorAll('.cf-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.cf-tab').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.chooserFilter = btn.getAttribute('data-cfilter') || 'all';
          this.renderChooserUI(true);
        });
      });
      if (this.el['plant-search-input']) {
        this.el['plant-search-input'].addEventListener('input', (e) => {
          this.chooserSearch = (e.target.value || '').trim().toLowerCase();
          clearTimeout(this._searchDebounce);
          this._searchDebounce = setTimeout(() => this.renderChooserUI(true), 90);
        });
      }

      // 配方表搜索 & 阶位/卡组筛选
      document.querySelectorAll('.rf-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.rf-tab').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.recipeFilter = btn.getAttribute('data-rfilter') || 'all';
          this.renderRecipeGrid();
        });
      });
      if (this.el['recipe-search-input']) {
        this.el['recipe-search-input'].addEventListener('input', (e) => {
          this.recipeSearch = (e.target.value || '').trim().toLowerCase();
          this.renderRecipeGrid();
        });
      }
      if (this.el['almanac-search-input']) {
        this.el['almanac-search-input'].addEventListener('input', (e) => {
          this.almanacSearch = (e.target.value || '').trim().toLowerCase();
          this.renderAlmanacGrid();
        });
      }

      // 自由沙盒实验场控制台事件绑定
      if (this.el['sandbox-toggle-btn']) {
        this.el['sandbox-toggle-btn'].addEventListener('click', () => {
          const collapsed = this.el['sandbox-dock'].classList.toggle('collapsed');
          this.el['sandbox-toggle-btn'].textContent = collapsed ? '展开' : '收起';
        });
      }
      if (this.el['sb-inf-sun']) {
        this.el['sb-inf-sun'].addEventListener('click', () => {
          this.game.sandboxOpts.infSun = !this.game.sandboxOpts.infSun;
          if (this.game.sandboxOpts.infSun) this.game.sun = 99999;
          this.syncSandboxDockUI();
          this.updateHUD();
        });
      }
      if (this.el['sb-no-cd']) {
        this.el['sb-no-cd'].addEventListener('click', () => {
          this.game.sandboxOpts.noCooldown = !this.game.sandboxOpts.noCooldown;
          if (this.game.sandboxOpts.noCooldown) {
            for (const k of Object.keys(this.game.cooldowns)) this.game.cooldowns[k] = 0;
          }
          this.syncSandboxDockUI();
          this.updateCooldownUI();
        });
      }
      if (this.el['sb-graft']) {
        this.el['sb-graft'].addEventListener('click', () => {
          this.game.sandboxOpts.graftEnabled = !this.game.sandboxOpts.graftEnabled;
          this.syncSandboxDockUI();
        });
      }
      if (this.el['sb-fusion']) {
        this.el['sb-fusion'].addEventListener('click', () => {
          this.game.sandboxOpts.fusionEnabled = !this.game.sandboxOpts.fusionEnabled;
          this.syncSandboxDockUI();
        });
      }
      if (this.el['sb-freeze-z']) {
        this.el['sb-freeze-z'].addEventListener('click', () => {
          this.game.sandboxOpts.freezeZombies = !this.game.sandboxOpts.freezeZombies;
          this.syncSandboxDockUI();
        });
      }
      if (this.el['sb-fill-pf']) {
        this.el['sb-fill-pf'].addEventListener('click', () => this.game.sandboxFillPlantFood());
      }
      if (this.el['sb-swap-deck']) {
        this.el['sb-swap-deck'].addEventListener('click', () => {
          if (this.game.state !== 'playing') return;
          this.game.cancelSelection();
          this.game.state = 'paused';
          this.sandboxDeckSwapping = true;
          this.pickedDeck = [...this.game.deck];
          this.el['start-battle-btn'].textContent = '应用新卡组！';
          this.el['battle-hud'].classList.add('hidden');
          this.el['seed-chooser-overlay'].classList.remove('hidden');
          this.renderPresetBar();
          this.renderChooserUI(true);
        });
      }
      if (this.el['sb-reset-dps']) {
        this.el['sb-reset-dps'].addEventListener('click', () => this.game.sandboxResetDps());
      }
      if (this.el['sb-spawn-boss']) {
        this.el['sb-spawn-boss'].addEventListener('click', () => {
          this.game.cancelSelection();
          this.game.sandboxSpawnBoss('hybrid');
        });
      }
      if (this.el['sb-spawn-void']) {
        this.el['sb-spawn-void'].addEventListener('click', () => {
          this.game.cancelSelection();
          this.game.sandboxSpawnBoss('void');
        });
      }
      if (this.el['sb-save-bp']) {
        this.el['sb-save-bp'].addEventListener('click', () => this.game.sandboxSaveBlueprint());
      }
      if (this.el['sb-load-bp']) {
        this.el['sb-load-bp'].addEventListener('click', () => this.game.sandboxLoadBlueprint());
      }
      if (this.el['sb-export-bp']) {
        this.el['sb-export-bp'].addEventListener('click', () => {
          const code = this.game.sandboxExportBlueprintCode();
          if (code) window.prompt('📤 阵型分享码（已尝试自动复制，可 Ctrl+C 分享给好友）：', code);
        });
      }
      if (this.el['sb-import-bp']) {
        this.el['sb-import-bp'].addEventListener('click', () => {
          const code = window.prompt('📥 请粘贴 PVZ32 阵型分享码：', '');
          if (code) this.game.sandboxImportBlueprintCode(code);
        });
      }
      if (this.el['sb-clear-z']) {
        this.el['sb-clear-z'].addEventListener('click', () => {
          this.game.cancelSelection();
          this.game.sandboxClearZombies();
        });
      }
      if (this.el['sb-clear-p']) {
        this.el['sb-clear-p'].addEventListener('click', () => {
          this.game.cancelSelection();
          this.game.sandboxClearPlants();
        });
      }
      document.querySelectorAll('.sb-mult').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.sb-mult').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.game.sandboxOpts.spawnCount = parseInt(btn.getAttribute('data-mult'), 10) || 1;
        });
      });
      document.querySelectorAll('.sb-row').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.sb-row').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.game.sandboxOpts.spawnRow = parseInt(btn.getAttribute('data-row'), 10);
        });
      });

      this.el['auto-sun-btn'].addEventListener('click', () => {
        this.game.autoCollectSun = !this.game.autoCollectSun;
        this.el['auto-sun-btn'].textContent = this.game.autoCollectSun ? '🧲开' : '🧲关';
        this.el['auto-sun-btn'].classList.toggle('active-toggle', this.game.autoCollectSun);
      });

      this.el['almanac-ingame-btn'].addEventListener('click', () => {
        if (this.game.state === 'playing') this.game.state = 'paused';
        this.openAlmanac(true);
      });

      this.el['mute-btn'].addEventListener('click', () => this.syncAudioButtons(Audio.toggleMute()));
      this.el['pause-btn'].addEventListener('click', () => this.togglePause());

      this.el['resume-btn'].addEventListener('click', () => this.togglePause());
      const shakeBtn = document.getElementById('toggle-shake-btn');
      if (shakeBtn) {
        const syncShakeBtn = () => {
          const on = !this.game.save || this.game.save.shakeEnabled !== false;
          shakeBtn.textContent = on ? '📳 屏幕震动：开' : '📴 屏幕震动：关';
        };
        syncShakeBtn();
        shakeBtn.addEventListener('click', () => {
          this.game.save.shakeEnabled = this.game.save.shakeEnabled === false;
          if (!this.game.save.shakeEnabled) {
            this.game.shakeTimer = 0;
            this.game.shakeAmp = 0;
          }
          this.game.persistSave(true);
          syncShakeBtn();
        });
      }
      this.el['restart-level-btn'].addEventListener('click', () => {
        this.el['pause-modal'].classList.add('hidden');
        this.restartCurrent();
      });
      this.el['back-to-menu-btn'].addEventListener('click', () => this.returnToTitle());

      this.el['result-primary-btn'].addEventListener('click', () => {
        this.el['result-modal'].classList.add('hidden');
        if (!this.lastResultVictory) {
          this.restartCurrent();
          return;
        }
        if (this.game.mode === 'adventure' && this.game.levelConfig.id < Config.LEVELS.length) {
          this.game.prepareAdventureLevel(this.game.levelConfig.id + 1);
        } else if (this.game.mode === 'vasebreaker') {
          this.game.prepareVasebreaker(this.game.vaseStage + 1);
        } else if (this.game.mode === 'izombie') {
          this.game.prepareIZombie(this.game.izombieStage + 1);
        } else {
          this.restartCurrent();
        }
      });
      this.el['result-shop-btn'].addEventListener('click', () => {
        this.openShop();
      });
      this.el['result-retry-btn'].addEventListener('click', () => {
        this.el['result-modal'].classList.add('hidden');
        this.restartCurrent();
      });
      this.el['result-menu-btn'].addEventListener('click', () => {
        this.el['result-modal'].classList.add('hidden');
        this.returnToTitle();
      });
    }

    syncAudioButtons(muted) {
      this.el['mute-btn'].textContent = muted ? '🔇' : '🔊';
      this.el['btn-audio-title'].textContent = muted ? '🔇 音效: 关' : '🔊 音效: 开';
    }

    refreshTitleStats() {
      const s = this.game.save;
      const unlockedCount = Config.PLANT_ORDER.filter((id) => this.game.isPlantUnlocked(id)).length;
      this.el['stat-adventure'].textContent = `${s.clearedLevels.length} / ${Config.LEVELS.length}`;
      this.el['stat-endless'].textContent = `${s.bestEndlessWave} 旗`;
      this.el['stat-plants'].textContent = `${unlockedCount} / ${Config.PLANT_ORDER.length}`;
      this.el['stat-coins'].textContent = s.infiniteCoins ? '∞' : s.coins;
      this.el['btn-unlock-all'].textContent = s.unlockAll ? '🔓 全解锁: 开' : '🔒 渐进解锁中';
      if (this.el['btn-inf-coins']) {
        this.el['btn-inf-coins'].textContent = s.infiniteCoins ? '💰 无限金币: 开' : '💰 无限金币: 关';
        this.el['btn-inf-coins'].classList.toggle('active', !!s.infiniteCoins);
      }
      if (this.el['btn-shop-inf-coins']) {
        this.el['btn-shop-inf-coins'].textContent = s.infiniteCoins ? '💰 无限金币: 开' : '💰 无限金币: 关';
        this.el['btn-shop-inf-coins'].classList.toggle('active', !!s.infiniteCoins);
      }
    }

    // ==================== 戴夫商店 ====================
    openShop() {
      this.el['shop-modal'].classList.remove('hidden');
      this.renderShop();
    }

    renderShop() {
      const s = this.game.save;
      const isInf = !!s.infiniteCoins;
      this.el['shop-coins'].textContent = isInf ? '∞' : s.coins;
      if (this.el['btn-shop-inf-coins']) {
        this.el['btn-shop-inf-coins'].textContent = isInf ? '💰 无限金币: 开' : '💰 无限金币: 关';
        this.el['btn-shop-inf-coins'].classList.toggle('active', isInf);
      }
      const grid = this.el['shop-grid'];
      grid.innerHTML = '';

      Config.SHOP_ITEMS.forEach((item) => {
        const curLvl = s.upgrades[item.id] || 0;
        const isMax = curLvl >= item.maxLevel;
        const cost = isMax ? 0 : item.costs[curLvl];
        const canAfford = !isMax && (isInf || s.coins >= cost);

        const el = document.createElement('div');
        el.className = 'shop-item';
        el.innerHTML = `
          <div>
            <div class="shop-item-top">
              <div class="shop-item-icon">${item.icon}</div>
              <div>
                <h4>${item.name}</h4>
                <div class="shop-item-level">当前等级: ${curLvl} / ${item.maxLevel}</div>
              </div>
            </div>
            <p style="margin-top:8px">${item.desc}</p>
          </div>
        `;
        const btn = document.createElement('button');
        btn.className = 'shop-buy-btn';
        btn.disabled = !canAfford;
        btn.textContent = isMax ? '✅ 已满级' : (isInf ? '💰 免费升级 (无限币)' : `🪙 ${cost} 购买升级`);
        btn.addEventListener('click', () => {
          if ((!isInf && s.coins < cost) || isMax) return;
          if (!isInf) s.coins -= cost;
          s.upgrades[item.id] = curLvl + 1;
          this.game.persistSave();
          Audio.sfxShopBuy();
          if (window.PVZ.Achievements) window.PVZ.Achievements.checkMilestones(this.game);
          this.renderShop();
          this.refreshTitleStats();
          if (this.game.state === 'playing' || this.game.state === 'paused') this.updateHUD();
        });
        el.appendChild(btn);
        grid.appendChild(el);
      });
    }

    // ==================== 成就奖杯馆 ====================
    openAchievements() {
      this.el['achievements-modal'].classList.remove('hidden');
      this.renderAchievements();
    }

    renderAchievements() {
      const ach = window.PVZ.Achievements;
      if (!ach) return;
      ach.ensureSave(this.game.save);
      const unlocked = this.game.save.achievements;
      if (this.el['ach-progress-badge']) {
        this.el['ach-progress-badge'].textContent = `🏆 已解锁 ${unlocked.length} / ${ach.LIST.length}`;
      }
      const grid = this.el['achievements-grid'];
      grid.innerHTML = '';
      ach.LIST.forEach((item) => {
        const done = unlocked.includes(item.id);
        const card = document.createElement('div');
        card.className = `ach-card${done ? ' unlocked' : ''}`;
        card.innerHTML = `
          <div class="ach-icon">${item.icon}</div>
          <div class="ach-info">
            <div class="ach-title">${item.name} <span>${done ? '✅' : `+${item.rewardCoins}🪙`}</span></div>
            <p>${item.desc}</p>
          </div>
        `;
        grid.appendChild(card);
      });
    }

    // ==================== 选关与选卡 ====================
    openLevelSelect(world) {
      this.el['level-select-modal'].classList.remove('hidden');
      this.renderLevelGrid(world);
    }

    // ==================== B站神改版大厅 & 实时融合配方图鉴 ====================
    openBModHub(tab = 'hybrid') {
      this.el['bmod-modal'].classList.remove('hidden');
      document.querySelectorAll('.bmod-tab').forEach((t) => {
        t.classList.toggle('active', t.getAttribute('data-btab') === tab);
      });
      this.renderBModTab(tab);
    }

    renderBModTab(tab) {
      const box = this.el['bmod-content'];
      if (!box || !window.PVZ.Fusion) return;
      box.innerHTML = '';

      if (tab === 'hybrid' || tab === 'fusion') {
        const list = window.PVZ.Fusion.BMOD_LEVELS.filter((l) => l.category === tab);
        const grid = document.createElement('div');
        grid.className = 'bmod-level-grid';
        list.forEach((lv) => {
          const card = document.createElement('div');
          card.className = `level-card bmod-card ${tab}`;
          card.innerHTML = `
            <div class="level-card-banner ${lv.scene}">
              <span>${lv.code}</span>
              <span>${lv.isEndless ? '♾️ 无尽' : `${lv.flags} 面旗`}</span>
            </div>
            <h4>${lv.name}</h4>
            <p>${lv.intel}</p>
          `;
          card.addEventListener('click', () => {
            this.el['bmod-modal'].classList.add('hidden');
            this.el['title-screen'].classList.add('hidden');
            this.game.prepareBModLevel(lv.id);
          });
          grid.appendChild(card);
        });
        box.appendChild(grid);
        return;
      }

      if (tab === 'bossrush') {
        const stages = window.PVZ.Fusion.BOSS_RUSH_STAGES || [];
        const wrap = document.createElement('div');
        wrap.className = 'bmod-special-wrap';
        wrap.innerHTML = `
          <div class="bmod-special-hero">
            <div class="bmod-hero-icon">🔥</div>
            <div>
              <h3>🔥 究极 Boss 连战塔 · 三大终极僵王弑神殿堂</h3>
              <p>开局自带 <strong>1,800 ☀️ 阳光 + 3 颗能量豆 + 实时融合全开</strong>！一口气连战三大僵王：<strong>${stages.map((s) => `${s.bossTitle} (${s.hp.toLocaleString()} HP)`).join(' ➔ ')}</strong>！每过一层保留全草坪阵型、全员回满血并补给海量阳光与能量豆！</p>
            </div>
          </div>
          <div class="bmod-scene-pick-5">
            <button class="gold-btn bmod-launch-btn" data-sc="day">☀️ 阳光前院登塔</button>
            <button class="wood-btn bmod-launch-btn" data-sc="night">🌙 月夜草坪登塔</button>
            <button class="wood-btn bmod-launch-btn" data-sc="pool">🌊 后院泳池登塔</button>
            <button class="wood-btn bmod-launch-btn" data-sc="roof">🏠 阳光屋顶登塔</button>
            <button class="wood-btn bmod-launch-btn" data-sc="fog">🌫️ 浓雾泳池登塔</button>
          </div>
        `;
        wrap.querySelectorAll('.bmod-launch-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const sc = btn.getAttribute('data-sc');
            this.el['bmod-modal'].classList.add('hidden');
            this.el['title-screen'].classList.add('hidden');
            this.game.prepareBossRush(sc);
          });
        });
        box.appendChild(wrap);
        return;
      }

      if (tab === 'sandbox') {
        const wrap = document.createElement('div');
        wrap.className = 'bmod-special-wrap';
        wrap.innerHTML = `
          <div class="bmod-special-hero">
            <div class="bmod-hero-icon">🧪</div>
            <div>
              <h3>自由沙盒实验场 · 152 株神仙大乱斗</h3>
              <p>自带 <strong>99,999 无限阳光 + 零冷却 + 实时 DPS 秒伤统计 + 阵型一键存档读档</strong>！随意摆放 152 株经典/PvZ2/创世植物，支持 4 层嫁接与 112 组实时融合，一键投放 ×1/×5/×10 任意 38 种僵尸（含黑曜石泰坦巨人、虚空行者），甚至召唤 68,000 HP 🌌深渊虚空泰坦僵王！</p>
            </div>
          </div>
          <div class="bmod-scene-pick-5">
            <button class="gold-btn bmod-launch-btn" data-sc="day">☀️ 阳光前院</button>
            <button class="wood-btn bmod-launch-btn" data-sc="night">🌙 月夜草坪</button>
            <button class="wood-btn bmod-launch-btn" data-sc="pool">🌊 后院泳池</button>
            <button class="wood-btn bmod-launch-btn" data-sc="roof">🏠 阳光屋顶</button>
            <button class="wood-btn bmod-launch-btn" data-sc="fog">🌫️ 浓雾泳池</button>
          </div>
        `;
        wrap.querySelectorAll('.bmod-launch-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const sc = btn.getAttribute('data-sc');
            this.el['bmod-modal'].classList.add('hidden');
            this.el['title-screen'].classList.add('hidden');
            this.game.prepareSandbox(sc);
          });
        });
        box.appendChild(wrap);
        return;
      }

      const isGraft = tab === 'graft';
      const wrap = document.createElement('div');
      wrap.className = 'bmod-special-wrap';
      wrap.innerHTML = `
        <div class="bmod-special-hero">
          <div class="bmod-hero-icon">${isGraft ? '🌿' : '🎁'}</div>
          <div>
            <h3>${isGraft ? 'B站嫁接版 · 自由四层叠叠乐' : 'B站随机盲盒版 · 全凭欧气大乱斗'}</h3>
            <p>${isGraft
              ? '打破每格只能种一株植物的限制！同一格草坪最多自由叠种 4 株植物（向日葵 + 机枪 + 火炬 + 寒冰香蒲），全部同时开火迎战双倍魔改杂交尸潮！'
              : '顶部卡槽变为三档神秘盲盒（🎁 50☀️ 普通盲盒 / 🌟 125☀️ 杂交盲盒 / 💎 250☀️ 究极神卡盲盒），落地瞬间开出随机植物或超级大奖！'}</p>
          </div>
        </div>
        <div class="bmod-scene-pick">
          <button class="gold-btn bmod-launch-btn" data-sc="day">☀️ 阳光前院开战</button>
          <button class="wood-btn bmod-launch-btn" data-sc="night">🌙 月夜草坪开战</button>
          <button class="wood-btn bmod-launch-btn" data-sc="pool">🌊 后院泳池开战</button>
          <button class="wood-btn bmod-launch-btn" data-sc="fog">🌫️ 浓雾泳池开战</button>
        </div>
      `;
      wrap.querySelectorAll('.bmod-launch-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sc = btn.getAttribute('data-sc');
          this.el['bmod-modal'].classList.add('hidden');
          this.el['title-screen'].classList.add('hidden');
          if (isGraft) this.game.prepareGraftMode(sc);
          else this.game.prepareMysteryMode(sc);
        });
      });
      box.appendChild(wrap);
    }

    openRecipeBook(fromBattle = false) {
      this.fromBattleRecipe = fromBattle;
      this.recipeFilter = fromBattle && this.game.deck && this.game.deck.length ? 'deck' : 'all';
      this.recipeSearch = '';
      if (this.el['recipe-search-input']) this.el['recipe-search-input'].value = '';
      if (this.el['rf-tab-deck']) this.el['rf-tab-deck'].classList.toggle('hidden', !fromBattle);
      document.querySelectorAll('.rf-tab').forEach((b) => b.classList.toggle('active', b.getAttribute('data-rfilter') === this.recipeFilter));
      this.el['recipe-modal'].classList.remove('hidden');
      this.renderRecipeGrid();
    }

    renderRecipeGrid() {
      const grid = this.el['recipe-grid'];
      grid.innerHTML = '';
      if (!window.PVZ.Fusion) return;
      const deckSet = new Set(this.game.deck || []);
      const list = window.PVZ.Fusion.UNIQUE_RECIPES.filter((r) => {
        const dA = Config.PLANTS[r.a], dB = Config.PLANTS[r.b], dR = Config.PLANTS[r.result];
        if (!dA || !dB || !dR) return false;
        if (this.recipeFilter === 'tier2' && r.tier >= 3) return false;
        if (this.recipeFilter === 'tier3' && r.tier < 3) return false;
        if (this.recipeFilter === 'deck' && !(deckSet.has(r.a) || deckSet.has(r.b))) return false;
        if (this.recipeSearch) {
          const hay = `${dA.name} ${dB.name} ${dR.name} ${r.label}`.toLowerCase();
          if (!hay.includes(this.recipeSearch)) return false;
        }
        return true;
      });
      if (list.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:28px;color:#6d4b29;font-weight:800;">暂无匹配配方，可切换“全部配方”查看全 ${window.PVZ.Fusion.UNIQUE_RECIPES.length} 组！</div>`;
        return;
      }
      list.forEach((r) => {
        const dA = Config.PLANTS[r.a], dB = Config.PLANTS[r.b], dR = Config.PLANTS[r.result];
        const bothInDeck = deckSet.has(r.a) && deckSet.has(r.b);
        const row = document.createElement('div');
        row.className = `recipe-card ${r.tier >= 3 ? 'tier3' : ''}`;
        if (bothInDeck && this.fromBattleRecipe) row.style.boxShadow = '0 0 0 2.5px #40c057';

        const mkCell = (pid, name) => {
          const w = document.createElement('div');
          w.className = 'recipe-plant';
          w.appendChild(this.createPlantCardCanvas(pid, 46, 40));
          const s = document.createElement('span');
          s.textContent = this.shortPlantName(name);
          s.title = name;
          w.appendChild(s);
          return w;
        };
        const plus = document.createElement('div'); plus.className = 'recipe-op'; plus.textContent = '+';
        const eq = document.createElement('div'); eq.className = 'recipe-op'; eq.textContent = '➔';
        const top = document.createElement('div');
        top.className = 'recipe-formula';
        top.append(mkCell(r.a, dA.name), plus, mkCell(r.b, dB.name), eq, mkCell(r.result, dR.name));
        const foot = document.createElement('div');
        foot.className = 'recipe-label';
        foot.innerHTML = `<span class="recipe-tier">${r.tier >= 3 ? '🌟 三阶究极' : '⚡ 二阶融合'}</span> ${bothInDeck && this.fromBattleRecipe ? '✅可合! ' : ''}${r.label}`;
        row.append(top, foot);
        grid.appendChild(row);
      });
    }

    renderLevelGrid(world = 'all') {
      const container = this.el['level-grid'];
      container.innerHTML = '';
      const levels = world === 'all' ? Config.LEVELS : Config.LEVELS.filter((l) => l.scene === world);

      levels.forEach((lv) => {
        const unlocked = this.game.save.unlockAll || lv.id <= this.game.save.maxLevel;
        const cleared = this.game.save.clearedLevels.includes(lv.id);
        const card = document.createElement('div');
        card.className = `level-card${unlocked ? '' : ' locked'}${cleared ? ' cleared' : ''}`;
        card.innerHTML = `
          <div class="level-card-banner ${lv.scene}">
            <span>${lv.code}</span>
            <span>${cleared ? '⭐ 已通关' : unlocked ? '可挑战' : '🔒'}</span>
          </div>
          <h4>${lv.name}</h4>
          <p>${lv.flags} 面旗帜 · ${lv.totalWaves} 波</p>
        `;
        if (unlocked) {
          card.addEventListener('click', () => {
            this.el['level-select-modal'].classList.add('hidden');
            this.el['title-screen'].classList.add('hidden');
            this.game.prepareAdventureLevel(lv.id);
          });
        }
        container.appendChild(card);
      });
    }

    showSeedChooser(levelConfig) {
      this.sandboxDeckSwapping = false;
      this.el['start-battle-btn'].textContent = '开始战斗！';
      this.el['battle-hud'].classList.add('hidden');
      this.el['seed-chooser-overlay'].classList.remove('hidden');
      this.el['level-intel-text'].textContent = `情报：${levelConfig.intel}`;
      this.el['max-slots'].textContent = this.game.getMaxSlots();
      this.chooserFilter = 'all';
      this.chooserSearch = '';
      if (this.el['plant-search-input']) this.el['plant-search-input'].value = '';
      document.querySelectorAll('.cf-tab').forEach((b) => b.classList.toggle('active', b.getAttribute('data-cfilter') === 'all'));
      this.pickedDeck = (levelConfig.recommended || [])
        .filter((id) => this.game.isPlantUnlocked(id))
        .slice(0, this.game.getMaxSlots());
      this.renderPresetBar();
      this.renderChooserUI(true);
    }

    renderPresetBar() {
      const bar = this.el['chooser-preset-bar'];
      if (!bar) return;
      bar.innerHTML = '';
      const maxSlots = this.game.getMaxSlots();

      // 官方 4 套神级推荐预设
      const presets = (window.PVZ.Fusion && window.PVZ.Fusion.PRESET_DECKS) || [];
      presets.forEach((p) => {
        const btn = document.createElement('button');
        btn.className = 'preset-pill';
        btn.textContent = p.name;
        btn.title = `一键套用【${p.name}】推荐卡组`;
        btn.addEventListener('click', () => {
          this.pickedDeck = p.cards.filter((id) => Config.PLANTS[id] && this.game.isPlantUnlocked(id)).slice(0, maxSlots);
          this.renderChooserUI();
        });
        bar.appendChild(btn);
      });

      // 3 个玩家自定义本地卡组存档槽
      if (!Array.isArray(this.game.save.customDecks)) this.game.save.customDecks = [null, null, null];
      for (let i = 0; i < 3; i++) {
        const saved = this.game.save.customDecks[i];
        const grp = document.createElement('div');
        grp.className = 'preset-slot-group';

        const loadBtn = document.createElement('button');
        loadBtn.className = `preset-load-btn${saved && saved.length ? ' has-data' : ''}`;
        loadBtn.textContent = saved && saved.length ? `⭐卡组${i + 1}(${saved.length})` : `空槽${i + 1}`;
        loadBtn.title = saved && saved.length ? `点击载入自定义卡组 ${i + 1}` : '尚未保存卡组，点右侧💾保存当前已选卡组';
        loadBtn.addEventListener('click', () => {
          const cur = this.game.save.customDecks[i];
          if (!cur || !cur.length) return;
          this.pickedDeck = cur.filter((id) => Config.PLANTS[id] && this.game.isPlantUnlocked(id)).slice(0, maxSlots);
          this.renderChooserUI();
        });

        const saveBtn = document.createElement('button');
        saveBtn.className = 'preset-save-btn';
        saveBtn.textContent = '💾';
        saveBtn.title = `将当前已选卡组保存到槽位 ${i + 1}`;
        saveBtn.addEventListener('click', () => {
          if (this.pickedDeck.length === 0) return;
          this.game.save.customDecks[i] = [...this.pickedDeck];
          this.game.persistSave();
          Audio.sfxCoin(false);
          if (window.PVZ.Achievements) window.PVZ.Achievements.unlock(this.game, 'deck_architect');
          this.renderPresetBar();
        });

        grp.append(loadBtn, saveBtn);
        bar.appendChild(grp);
      }
    }

    matchesChooserFilter(pid, def) {
      if (this.chooserFilter === 'classic' && def.isHybrid) return false;
      if (this.chooserFilter === 'hybrid' && (!def.isHybrid || def.cardStyle === 'ultimate-card')) return false;
      if (this.chooserFilter === 'ultimate' && def.cardStyle !== 'ultimate-card') return false;
      if (this.chooserFilter === 'defense' && !(def.isArmor || def.hp >= 1500 || def.sunInterval || def.isCarrier || def.isPot || def.magnetRange)) return false;
      if (this.chooserSearch) {
        const hay = `${def.name} ${def.en || ''} ${def.role || ''} ${def.desc || ''} ${(def.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(this.chooserSearch)) return false;
      }
      return true;
    }

    hideSeedChooser() {
      this.el['seed-chooser-overlay'].classList.add('hidden');
    }

    // 离屏肖像缓存池：把 132 张卡片从重复创建 Canvas 降为轻量复用 <img>，性能提升 95%！
    createPlantCardCanvas(plantId, w = 58, h = 48) {
      const img = document.createElement('img');
      img.className = 'card-portrait';
      img.width = w;
      img.height = h;
      img.style.objectFit = 'contain';
      img.decoding = 'async';
      img.draggable = false;
      const ver = (window.PVZ.WorldArt && window.PVZ.WorldArt.version) || 'v64';
      // 注意：绝不能在 transform:scale 容器内使用 loading="lazy"（iOS Safari WebKit 已知 Bug 会导致卡片图片永远不触发加载！）
      // 且与 WorldArt 统一使用 ?v=${ver} 共享 100% 浏览器缓存，杜绝重复下载！
      img.onerror = () => {
        if (!img.dataset.retried) {
          img.dataset.retried = '1';
          setTimeout(() => {
            img.src = `assets/sprites/plant_${plantId}.webp?v=${ver}&r=1`;
          }, 1000);
          return;
        }
        img.onerror = null;
        let dataUrl = this.portraitCache.get(plantId);
        if (!dataUrl) {
          const c = document.createElement('canvas');
          c.width = 64;
          c.height = 54;
          const ctx = c.getContext('2d');
          Renderer.drawPlantPortrait(ctx, plantId, 32, 30, 0.78, 0.6);
          dataUrl = c.toDataURL();
          this.portraitCache.set(plantId, dataUrl);
        }
        img.src = dataUrl;
      };
      img.src = `assets/sprites/plant_${plantId}.webp?v=${ver}`;
      return img;
    }

    animateCardFly(fromRect, targetEl) {
      if (!fromRect || !targetEl || fromRect.width <= 0) return;
      const toRect = targetEl.getBoundingClientRect();
      if (toRect.width <= 0) return;
      const clone = targetEl.cloneNode(true);
      clone.classList.add('flying-seed-card');
      clone.style.left = `${fromRect.left}px`;
      clone.style.top = `${fromRect.top}px`;
      clone.style.width = `${fromRect.width}px`;
      clone.style.height = `${fromRect.height}px`;
      document.body.appendChild(clone);
      const dx = toRect.left - fromRect.left;
      const dy = toRect.top - fromRect.top;
      const sx = toRect.width / Math.max(1, fromRect.width);
      const sy = toRect.height / Math.max(1, fromRect.height);
      requestAnimationFrame(() => {
        clone.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
        clone.style.opacity = '0.96';
      });
      setTimeout(() => clone.remove(), 250);
    }

    renderChooserUI(rebuildWarehouse = false) {
      const maxSlots = this.game.getMaxSlots();
      this.el['selected-count'].textContent = this.pickedDeck.length;
      this.el['max-slots'].textContent = maxSlots;
      this.el['start-battle-btn'].disabled = this.pickedDeck.length === 0;

      const chosenWrap = this.el['chosen-slots'];
      chosenWrap.innerHTML = '';
      for (let i = 0; i < maxSlots; i++) {
        const pid = this.pickedDeck[i];
        if (!pid) {
          const ph = document.createElement('div');
          ph.className = 'chosen-placeholder';
          chosenWrap.appendChild(ph);
        } else {
          const def = Config.PLANTS[pid];
          const card = document.createElement('div');
          card.className = `seed-card ${def.cardStyle || ''}`;
          card.dataset.pid = pid;
          card.title = `${def.name} (${def.cost}☀️)`;
          card.appendChild(this.createPlantCardCanvas(pid, 52, 42));
          const n = document.createElement('div');
          n.className = 'seed-card-name';
          n.textContent = this.shortPlantName(def.name);
          const cost = document.createElement('div');
          cost.className = 'seed-card-cost';
          cost.textContent = def.cost;
          card.append(n, cost);
          card.addEventListener('click', () => {
            const fromRect = card.getBoundingClientRect();
            Audio.sfxSeedLift();
            this.pickedDeck = this.pickedDeck.filter((id) => id !== pid);
            this.renderChooserUI(false);
            const whTarget = this.el['plant-warehouse'].querySelector(`.seed-card[data-pid="${pid}"]`);
            if (whTarget) this.animateCardFly(fromRect, whTarget);
          });
          chosenWrap.appendChild(card);
        }
      }

      const wh = this.el['plant-warehouse'];
      // 计算与已选卡组存在实时融合配方的植物集合（高亮 ⚡ 角标！）
      const fusableSet = new Set();
      if ((this.game.mode === 'fusion' || this.game.mode === 'hybrid' || this.game.mode === 'bossrush' || this.game.mode === 'sandbox') && window.PVZ.Fusion) {
        const pSet = new Set(this.pickedDeck);
        for (const r of window.PVZ.Fusion.RECIPES) {
          if (pSet.has(r.a)) fusableSet.add(r.b);
          if (pSet.has(r.b)) fusableSet.add(r.a);
        }
      }

      if (!rebuildWarehouse && wh.childElementCount > 0) {
        // 原地更新选中态与融合角标，彻底保住滚动条不跳顶！
        wh.querySelectorAll('.seed-card').forEach((card) => {
          const pid = card.dataset.pid;
          const isPicked = this.pickedDeck.includes(pid);
          card.classList.toggle('picked', isPicked);
          const oldDot = card.querySelector('.seed-fusion-dot');
          const showDot = !isPicked && fusableSet.has(pid);
          if (showDot && !oldDot) {
            const dot = document.createElement('span');
            dot.className = 'seed-fusion-dot';
            dot.textContent = '⚡';
            card.appendChild(dot);
          } else if (!showDot && oldDot) {
            oldDot.remove();
          }
        });
        return;
      }

      wh.innerHTML = '';
      Config.PLANT_ORDER.forEach((pid) => {
        const def = Config.PLANTS[pid];
        if (!this.matchesChooserFilter(pid, def)) return;
        const unlocked = this.game.isPlantUnlocked(pid);
        const picked = this.pickedDeck.includes(pid);
        const card = document.createElement('div');
        card.className = `seed-card ${def.cardStyle || ''}${picked ? ' picked' : ''}${unlocked ? '' : ' locked'}`;
        card.dataset.pid = pid;
        card.title = `${def.name} (${def.cost}☀️)`;
        if (!picked && fusableSet.has(pid)) {
          const dot = document.createElement('span');
          dot.className = 'seed-fusion-dot';
          dot.textContent = '⚡';
          card.appendChild(dot);
        }
        card.appendChild(this.createPlantCardCanvas(pid, 56, 46));
        const n = document.createElement('div');
        n.className = 'seed-card-name';
        n.textContent = this.shortPlantName(def.name);
        const cost = document.createElement('div');
        cost.className = 'seed-card-cost';
        cost.textContent = unlocked ? def.cost : '🔒';
        card.append(n, cost);

        card.addEventListener('mouseenter', () => {
          const preTip = def.upgradeFrom && !this.pickedDeck.includes(def.upgradeFrom)
            ? ` ⚠️需搭配【${Config.PLANTS[def.upgradeFrom].name}】！` : '';
          this.el['plant-hover-info'].textContent =
            `【${def.name} · ${def.role}】阳光 ${def.cost}${preTip} | ${def.desc}`;
        });
        card.addEventListener('click', () => {
          if (!unlocked) return;
          const fromRect = card.getBoundingClientRect();
          const nowPicked = this.pickedDeck.includes(pid);
          if (nowPicked) {
            const slotEl = this.el['chosen-slots'].querySelector(`.seed-card[data-pid="${pid}"]`);
            const slotRect = slotEl ? slotEl.getBoundingClientRect() : null;
            Audio.sfxSeedLift();
            this.pickedDeck = this.pickedDeck.filter((id) => id !== pid);
            this.renderChooserUI(false);
            if (slotRect) this.animateCardFly(slotRect, card);
          } else if (this.pickedDeck.length < maxSlots) {
            Audio.sfxSeedLift();
            this.pickedDeck.push(pid);
            this.renderChooserUI(false);
            const targetSlot = this.el['chosen-slots'].querySelector(`.seed-card[data-pid="${pid}"]`);
            if (targetSlot) this.animateCardFly(fromRect, targetSlot);
          } else {
            Audio.sfxError();
          }
        });
        wh.appendChild(card);
      });
    }

    // ==================== 战斗 HUD（阳光卡槽 / 传送带 / 砸罐 / 我是僵尸自动切换） ====================
    showBattleHUD() {
      this.el['battle-hud'].classList.remove('hidden');
      const isBeltMode = !!this.game.useConveyor;
      this.el['seed-bank'].classList.toggle('hidden', isBeltMode);
      this.el['conveyor-belt'].classList.toggle('hidden', !isBeltMode);
      const beltBadge = this.el['conveyor-belt'].querySelector('.conveyor-badge');
      if (beltBadge) {
        beltBadge.textContent = this.game.mode === 'vasebreaker' ? '🏺 罐中卡' : this.game.mode === 'bowling' ? '🎳 保龄球' : '⚙️ 传送带';
      }
      const toolRack = document.getElementById('tool-rack');
      if (toolRack) {
        toolRack.classList.toggle('hidden', this.game.mode === 'izombie' || this.game.mode === 'bowling');
      }
      this.el['call-wave-btn'].classList.add('hidden');
      this.el['level-title-badge'].textContent = `${this.game.levelConfig.code} · ${this.game.levelConfig.name}`;
      this.el['speed-btn'].textContent = `${this.game.speedMult}x`;
      this.el['speed-btn'].classList.toggle('active-toggle', this.game.speedMult > 1);
      this.syncDpsUI();

      // 沙盒控制台显隐与僵尸投放按钮网格初始化
      if (this.el['sandbox-dock']) {
        const isSb = this.game.mode === 'sandbox';
        this.el['sandbox-dock'].classList.toggle('hidden', !isSb);
        if (isSb) {
          this.el['sandbox-dock'].classList.remove('collapsed');
          if (this.el['sandbox-toggle-btn']) this.el['sandbox-toggle-btn'].textContent = '收起';
          if (this.el['sb-row-6']) this.el['sb-row-6'].classList.toggle('hidden', this.game.scene.rows < 6);
          this.syncSandboxDockUI();
          this.renderSandboxZombieGrid();
        }
      }

      // 重建动态能量豆槽位
      const pfWrap = this.el['pf-slots'];
      pfWrap.innerHTML = '';
      for (let i = 0; i < this.game.getMaxPlantFood(); i++) {
        const orb = document.createElement('div');
        orb.className = 'pf-orb';
        pfWrap.appendChild(orb);
      }

      this.renderProgressFlags();
      this.updateProgress();
    }

    syncDpsUI() {
      const on = !!this.game.showDpsHud;
      if (this.el['dps-btn']) this.el['dps-btn'].classList.toggle('active-toggle', on);
      if (this.el['dps-panel']) this.el['dps-panel'].classList.toggle('hidden', !on);
      this.updateDpsPanel();
    }

    updateDpsPanel() {
      if (!this.game.showDpsHud || !this.el['dps-now']) return;
      const fmt = (n) => (n >= 100000 ? `${(n / 1000).toFixed(1)}k` : Math.round(n).toLocaleString());
      this.el['dps-now'].textContent = fmt(this.game.currentDps);
      this.el['dps-peak'].textContent = fmt(this.game.peakDps);
      this.el['dps-total'].textContent = fmt(this.game.totalDamage);
    }

    syncSandboxDockUI() {
      const o = this.game.sandboxOpts;
      if (this.el['sb-inf-sun']) this.el['sb-inf-sun'].classList.toggle('active', o.infSun);
      if (this.el['sb-no-cd']) this.el['sb-no-cd'].classList.toggle('active', o.noCooldown);
      if (this.el['sb-graft']) this.el['sb-graft'].classList.toggle('active', o.graftEnabled);
      if (this.el['sb-fusion']) this.el['sb-fusion'].classList.toggle('active', o.fusionEnabled);
      if (this.el['sb-freeze-z']) this.el['sb-freeze-z'].classList.toggle('active', o.freezeZombies);
    }

    renderSandboxZombieGrid() {
      const grid = this.el['sandbox-zombie-grid'];
      if (!grid || grid.childElementCount > 0) return;
      const eliteIds = new Set(['gargantuar', 'red_gargantuar', 'golden_gargantuar', 'obsidian_garg', 'icecar_garg', 'mecha_football', 'shield_mech', 'void_walker', 'cattail_balloon', 'zomboni']);
      const topIds = [
        'obsidian_garg', 'golden_gargantuar', 'red_gargantuar', 'void_walker',
        'shield_mech', 'frost_mage', 'necromancer', 'cyber_disco',
        'mecha_football', 'icecar_garg', 'cattail_balloon', 'cherry_zombie'
      ];
      const order = [
        ...topIds,
        ...Config.ZOMBIE_ALMANAC_ORDER.filter((id) => !topIds.includes(id))
      ];
      order.forEach((zid) => {
        const zdef = Config.ZOMBIES[zid];
        if (!zdef) return;
        const btn = document.createElement('button');
        btn.className = `sb-zombie-btn${eliteIds.has(zid) ? ' boss-z' : ''}`;
        btn.textContent = `${eliteIds.has(zid) ? '👹' : '🧟'}${this.shortZombieName(zdef.name)}`;
        btn.title = `点击投放 ${zdef.name} (HP ${zdef.hp + (zdef.armorHp || 0) + (zdef.shieldHp || 0)})`;
        btn.addEventListener('click', () => {
          this.game.cancelSelection();
          this.game.sandboxSpawnZombie(zid, this.game.sandboxOpts.spawnCount || 1);
        });
        grid.appendChild(btn);
      });
    }

    renderSeedBank() {
      const slots = this.el['seed-slots'];
      slots.innerHTML = '';

      // 我是僵尸模式：顶部卡槽渲染 7 张可派出的僵尸卡牌！
      if (this.game.mode === 'mystery' && window.PVZ.Fusion) {
        window.PVZ.Fusion.MYSTERY_CARDS.forEach((mCard, idx) => {
          const card = document.createElement('div');
          card.className = 'seed-card mystery-card';
          card.dataset.plant = mCard.id;
          card.style.borderColor = mCard.color;

          const key = document.createElement('span');
          key.className = 'seed-hotkey';
          key.textContent = idx + 1;

          const icon = document.createElement('div');
          icon.className = 'mystery-card-icon';
          icon.textContent = idx === 0 ? '🎁' : idx === 1 ? '🌟' : '💎';

          const name = document.createElement('div');
          name.className = 'seed-card-name';
          name.textContent = mCard.name;

          const cost = document.createElement('div');
          cost.className = 'seed-card-cost';
          cost.textContent = mCard.cost;

          const mask = document.createElement('div');
          mask.className = 'seed-cooldown-mask';
          mask.style.height = '0%';

          card.append(key, icon, name, cost, mask);
          card.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            this.selectDeckCard(mCard.id);
            if (this.game.selectedPlant === mCard.id) this.game.draggingFromCard = true;
          });
          slots.appendChild(card);
        });
        return;
      }

      if (this.game.mode === 'izombie') {
        Config.IZOMBIE_CARDS.forEach((zCard, idx) => {
          const card = document.createElement('div');
          card.className = 'seed-card izombie-card';
          card.dataset.plant = zCard.id;

          const key = document.createElement('span');
          key.className = 'seed-hotkey';
          key.textContent = idx + 1;

          const c = document.createElement('canvas');
          c.width = 52;
          c.height = 44;
          const ctx = c.getContext('2d');
          Renderer.drawZombiePortrait(ctx, zCard.id, 26, 27, 0.45, 0.4);

          const name = document.createElement('div');
          name.className = 'seed-card-name';
          name.textContent = zCard.name;

          const cost = document.createElement('div');
          cost.className = 'seed-card-cost';
          cost.textContent = zCard.cost;

          const mask = document.createElement('div');
          mask.className = 'seed-cooldown-mask';
          mask.style.height = '0%';

          card.append(key, c, name, cost, mask);
          card.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            this.selectDeckCard(zCard.id);
            if (this.game.selectedPlant === zCard.id) this.game.draggingFromCard = true;
          });
          slots.appendChild(card);
        });
        return;
      }

      this.seedCardEls = [];
      this.game.deck.forEach((pid, idx) => {
        const def = Config.PLANTS[pid];
        if (!def) return;
        const card = document.createElement('div');
        card.className = `seed-card ${def.cardStyle || ''}`;
        card.dataset.plant = pid;
        card.title = `${def.name} (${def.cost}☀️) — ${def.role}`;

        const key = document.createElement('span');
        key.className = 'seed-hotkey';
        key.textContent = idx === 9 ? '0' : (idx + 1);

        const portrait = this.createPlantCardCanvas(pid, 50, 42);
        const name = document.createElement('div');
        name.className = 'seed-card-name';
        name.textContent = this.shortPlantName(def.name);

        const cost = document.createElement('div');
        cost.className = 'seed-card-cost';
        cost.textContent = def.cost;

        const mask = document.createElement('div');
        mask.className = 'seed-cooldown-mask';
        mask.style.height = '0%';

        card.append(key, portrait, name, cost, mask);
        card.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          this.selectDeckCard(pid);
          if (this.game.selectedPlant === pid) this.game.draggingFromCard = true;
        });
        slots.appendChild(card);
        this.seedCardEls.push({ pid, card, mask, lastPct: -1, lastDisabled: null, lastSelected: null });
      });
    }

    renderConveyorBelt() {
      const track = this.el['conveyor-track'];
      // 同步 DOM 节点避免每帧销毁重绘闪烁
      const activeUids = new Set(this.game.conveyorCards.map((c) => c.uid));
      Array.from(track.children).forEach((child) => {
        if (!activeUids.has(child.dataset.uid)) child.remove();
      });

      this.game.conveyorCards.forEach((c) => {
        let wrap = track.querySelector(`[data-uid="${c.uid}"]`);
        if (!wrap) {
          const isExplode = c.plantId === 'explodenut';
          const def = isExplode
            ? { name: '爆炸坚果', cardStyle: 'explodenut-card' }
            : Config.PLANTS[c.plantId];
          wrap = document.createElement('div');
          wrap.className = 'conveyor-card-wrap';
          wrap.dataset.uid = c.uid;
          const card = document.createElement('div');
          card.className = `seed-card ${def.cardStyle || ''}`;
          const canvas = this.createPlantCardCanvas(isExplode ? 'wallnut' : c.plantId, 52, 44);
          if (isExplode) canvas.style.filter = 'hue-rotate(-32deg) saturate(2.5)';
          card.appendChild(canvas);
          const name = document.createElement('div');
          name.className = 'seed-card-name';
          name.textContent = def.name;
          const free = document.createElement('div');
          free.className = 'seed-card-cost';
          free.textContent = isExplode ? '核爆' : '免费';
          card.append(name, free);
          card.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            this.selectConveyorCard(c);
            if (this.game.selectedPlant === c.plantId) this.game.draggingFromCard = true;
          });
          wrap.appendChild(card);
          track.appendChild(wrap);
        }
        wrap.style.left = `${c.x}px`;
        const cardEl = wrap.firstElementChild;
        cardEl.classList.toggle('selected', this.game.selectedConveyorUid === c.uid);
      });
    }

    selectConveyorCard(cardObj) {
      if (this.game.state !== 'playing') return;
      this.game.shovelActive = false;
      this.game.pfActive = false;
      if (this.game.selectedConveyorUid === cardObj.uid) {
        this.game.selectedConveyorUid = null;
        this.game.selectedPlant = null;
      } else {
        this.game.selectedConveyorUid = cardObj.uid;
        this.game.selectedPlant = cardObj.plantId;
        Audio.sfxSeedLift();
      }
      this.updateHUD();
      this.renderConveyorBelt();
    }

    flashSunError() {
      Audio.sfxError();
      const sc = document.getElementById('sun-counter');
      if (sc) {
        sc.classList.remove('sun-error');
        void sc.offsetWidth;
        sc.classList.add('sun-error');
      }
    }

    selectDeckCard(pid) {
      if (this.game.state !== 'playing') return;
      if (this.game.mode === 'mystery' && window.PVZ.Fusion) {
        const mc = window.PVZ.Fusion.MYSTERY_CARDS.find((c) => c.id === pid);
        if (!mc || this.game.sun < mc.cost) {
          this.flashSunError();
          return;
        }
        this.game.shovelActive = false;
        this.game.pfActive = false;
        this.game.selectedPlant = this.game.selectedPlant === pid ? null : pid;
        if (this.game.selectedPlant) Audio.sfxSeedLift();
        this.updateHUD();
        return;
      }
      if (this.game.mode === 'izombie') {
        const zc = Config.IZOMBIE_CARDS.find((c) => c.id === pid);
        if (!zc || this.game.sun < zc.cost) {
          this.flashSunError();
          return;
        }
        this.game.shovelActive = false;
        this.game.pfActive = false;
        this.game.selectedPlant = this.game.selectedPlant === pid ? null : pid;
        if (this.game.selectedPlant) Audio.sfxSeedLift();
        this.updateHUD();
        return;
      }
      const def = Config.PLANTS[pid];
      const sbInf = this.game.mode === 'sandbox' && this.game.sandboxOpts.infSun;
      const sbNoCd = this.game.mode === 'sandbox' && this.game.sandboxOpts.noCooldown;
      if (!sbInf && this.game.sun < def.cost) {
        this.flashSunError();
        return;
      }
      if (!sbNoCd && (this.game.cooldowns[pid] || 0) > 0) {
        Audio.sfxError();
        return;
      }
      this.game.shovelActive = false;
      this.game.pfActive = false;
      this.game.selectedPlant = this.game.selectedPlant === pid ? null : pid;
      if (this.game.selectedPlant) Audio.sfxSeedLift();
      this.updateHUD();
    }

    toggleShovel() {
      if (this.game.state !== 'playing') return;
      this.game.selectedPlant = null;
      this.game.selectedConveyorUid = null;
      this.game.pfActive = false;
      this.game.shovelActive = !this.game.shovelActive;
      if (this.game.shovelActive) Audio.sfxShovelPick();
      this.updateHUD();
    }

    togglePlantFood() {
      if (this.game.state !== 'playing') return;
      if (this.game.plantFood <= 0) {
        Audio.sfxError();
        return;
      }
      this.game.selectedPlant = null;
      this.game.selectedConveyorUid = null;
      this.game.shovelActive = false;
      this.game.pfActive = !this.game.pfActive;
      this.updateHUD();
    }

    updateHUD(popSun = false) {
      const isInfSun = this.game.mode === 'sandbox' && this.game.sandboxOpts && this.game.sandboxOpts.infSun;
      const sunTxt = isInfSun ? '∞' : String(this.game.sun);
      if (this._lastSunTxt !== sunTxt) {
        this._lastSunTxt = sunTxt;
        this.el['sun-value'].textContent = sunTxt;
      }
      if (popSun) {
        this.el['sun-value'].classList.remove('pop');
        void this.el['sun-value'].offsetWidth;
        this.el['sun-value'].classList.add('pop');
      }
      const coinTxt = this.game.save.infiniteCoins ? '∞' : String(this.game.save.coins);
      if (this._lastCoinTxt !== coinTxt) {
        this._lastCoinTxt = coinTxt;
        this.el['hud-coin-value'].textContent = coinTxt;
      }
      this.el['shovel-btn'].classList.toggle('active', this.game.shovelActive);
      this.el['plant-food-rack'].classList.toggle('active', this.game.pfActive);

      if (this._lastPfCount !== this.game.plantFood) {
        this._lastPfCount = this.game.plantFood;
        const orbs = this.el['pf-slots'].querySelectorAll('.pf-orb');
        orbs.forEach((orb, idx) => orb.classList.toggle('filled', idx < this.game.plantFood));
      }

      if (this.el['recipe-ingame-btn']) {
        this.el['recipe-ingame-btn'].classList.toggle('hidden', this.game.mode !== 'fusion' && this.game.mode !== 'hybrid' && this.game.mode !== 'bossrush' && this.game.mode !== 'sandbox');
      }

      // 底部动态提示当前选中植物/僵尸/玩法特性
      const tip = this.el['battle-tip-pill'];
      if (this.game.aimingCob) {
        tip.textContent = '🎯 玉米加农炮已锁定！点击草坪任意位置发射核弹级玉米导弹（右键取消）';
        tip.classList.remove('hidden');
      } else if (this.game.mode === 'izombie') {
        if (this.game.selectedPlant) {
          const zc = Config.IZOMBIE_CARDS.find((c) => c.id === this.game.selectedPlant);
          tip.textContent = zc && zc.targetPlant
            ? `🪂 ${zc.name}：直接点击左半场任意敌方植物空降偷走它！`
            : `🧟 ${zc ? zc.name : ''}：点击红线右侧草坪投放！吃掉向日葵 +200☀️！`;
        } else {
          tip.textContent = '🧠 我是僵尸：选上方僵尸卡点红线右侧投放，吃光左侧 5 颗大脑过关！';
        }
        tip.classList.remove('hidden');
      } else if (this.game.mode === 'mystery') {
        const mc = this.game.selectedPlant && window.PVZ.Fusion.MYSTERY_CARDS.find((c) => c.id === this.game.selectedPlant);
        tip.textContent = mc
          ? `${mc.badge} ${mc.name}：${mc.desc}`
          : `🎁 随机植物盲盒（已开 ${this.game.mysteryOpened || 0} 盒）：选上方盲盒往草坪一放，全凭欧气出神卡！`;
        tip.classList.remove('hidden');
      } else if (this.game.mode === 'whack' && !this.game.selectedPlant) {
        tip.textContent = this.game.whackCombo >= 2
          ? `🔨 锤僵尸连击 x${this.game.whackCombo}！直接点击冒头僵尸猛锤，或用上方应急植物清场！`
          : '🔨 锤僵尸：直接点击冒头僵尸猛锤（连击越高伤害与金币越高），阳光可放应急植物！';
        tip.classList.remove('hidden');
      } else if (this.game.mode === 'vasebreaker' && !this.game.selectedPlant) {
        tip.textContent = `🏺 砸罐子：直接点击陶罐砸碎（剩余 ${this.game.vases.length} 个），绿罐必出植物卡！`;
        tip.classList.remove('hidden');
      } else if (this.game.selectedPlant === 'explodenut') {
        tip.textContent = '💥 爆炸红坚果：在红线左侧点击滚动，撞到僵尸立刻引爆 3×3 范围！';
        tip.classList.remove('hidden');
      } else if (this.game.selectedPlant) {
        const d = Config.PLANTS[this.game.selectedPlant];
        tip.textContent = this.game.mode === 'bowling'
          ? '🎳 保龄球坚果：在红线左侧点击滚出，撞击僵尸并斜向弹射连击！'
          : `🌱 ${d.name}：${d.desc}`;
        tip.classList.remove('hidden');
      } else if (this.game.pfActive) {
        tip.textContent = '⚡ 点击场上任意非瞬发植物，触发华丽能量豆终极技！';
        tip.classList.remove('hidden');
      } else if (this.game.shovelActive) {
        tip.textContent = (this.game.save.upgrades.shovelRefund || 0) > 0
          ? '⛏️ 点击植物铲除（已装备镀金铁铲，返还 50% 阳光）'
          : '⛏️ 点击草坪上的植物将其铲除（右键取消）';
        tip.classList.remove('hidden');
      } else if (this.game.zomboss) {
        tip.textContent = '🤖 僵王决战：寒冰菇灭【火球】、火爆辣椒融【冰球】，在僵王低头时全力集火！';
        tip.classList.remove('hidden');
      } else {
        tip.classList.add('hidden');
      }

      if (this.game.mode !== 'conveyor' && this.game.mode !== 'bowling' && this.game.mode !== 'vasebreaker') this.updateCooldownUI();
    }

    flashCardReady(plantId) {
      const card = this.el['seed-slots'].querySelector(`.seed-card[data-plant="${plantId}"]`);
      if (!card) return;
      card.classList.remove('ready-flash');
      void card.offsetWidth;
      card.classList.add('ready-flash');
    }

    updateCallWaveButton(visible) {
      if (!this.el['call-wave-btn']) return;
      this.el['call-wave-btn'].classList.toggle('hidden', !visible);
      if (visible) {
        this.el['call-wave-btn'].textContent = (this.game.mode === 'conveyor' || this.game.mode === 'bowling')
          ? '⏩ 提前召唤下一波'
          : '⏩ 提前召怪 (+25☀️)';
      }
    }

    updateCooldownUI() {
      if (this.game.mode !== 'mystery' && this.game.mode !== 'izombie' && this.seedCardEls && this.seedCardEls.length > 0) {
        const sbInf = this.game.mode === 'sandbox' && this.game.sandboxOpts.infSun;
        const sbNoCd = this.game.mode === 'sandbox' && this.game.sandboxOpts.noCooldown;
        for (const entry of this.seedCardEls) {
          const def = Config.PLANTS[entry.pid];
          if (!def) continue;
          const cd = sbNoCd ? 0 : (this.game.cooldowns[entry.pid] || 0);
          const pct = def.cooldown > 0 ? Math.round(Math.min(100, (cd / def.cooldown) * 100)) : 0;
          if (pct !== entry.lastPct) {
            const prevPct = entry.lastPct;
            entry.lastPct = pct;
            entry.mask.style.height = `${pct}%`;
            if (prevPct > 0 && pct === 0) this.flashCardReady(entry.pid);
          }
          const disabled = (!sbInf && this.game.sun < def.cost) || cd > 0;
          if (disabled !== entry.lastDisabled) {
            entry.lastDisabled = disabled;
            entry.card.classList.toggle('disabled', disabled);
          }
          const selected = this.game.selectedPlant === entry.pid;
          if (selected !== entry.lastSelected) {
            entry.lastSelected = selected;
            entry.card.classList.toggle('selected', selected);
          }
        }
        return;
      }
      const cards = this.el['seed-slots'].querySelectorAll('.seed-card');
      cards.forEach((card) => {
        const pid = card.dataset.plant;
        if (this.game.mode === 'mystery' && window.PVZ.Fusion) {
          const mc = window.PVZ.Fusion.MYSTERY_CARDS.find((c) => c.id === pid);
          if (!mc) return;
          card.classList.toggle('disabled', this.game.sun < mc.cost);
          card.classList.toggle('selected', this.game.selectedPlant === pid);
          return;
        }
        if (this.game.mode === 'izombie') {
          const zc = Config.IZOMBIE_CARDS.find((c) => c.id === pid);
          if (!zc) return;
          card.classList.toggle('disabled', this.game.sun < zc.cost);
          card.classList.toggle('selected', this.game.selectedPlant === pid);
          return;
        }
        const def = Config.PLANTS[pid];
        if (!def) return;
        const sbInf = this.game.mode === 'sandbox' && this.game.sandboxOpts.infSun;
        const sbNoCd = this.game.mode === 'sandbox' && this.game.sandboxOpts.noCooldown;
        const cd = sbNoCd ? 0 : (this.game.cooldowns[pid] || 0);
        const pct = def.cooldown > 0 ? Math.min(100, (cd / def.cooldown) * 100) : 0;
        card.querySelector('.seed-cooldown-mask').style.height = `${pct}%`;

        const disabled = (!sbInf && this.game.sun < def.cost) || cd > 0;
        card.classList.toggle('disabled', disabled);
        card.classList.toggle('selected', this.game.selectedPlant === pid);
      });
    }

    renderProgressFlags() {
      const wrap = this.el['progress-flags'];
      wrap.innerHTML = '';
      const flags = this.game.mode === 'endless' ? 3 : this.game.levelConfig.flags;
      for (let i = 1; i <= flags; i++) {
        const f = document.createElement('div');
        f.className = 'progress-flag';
        f.style.right = `${(i / flags) * 94}%`;
        wrap.appendChild(f);
      }
    }

    updateProgress() {
      let pct = 0;
      if (this.game.mode === 'vasebreaker') {
        const total = Math.max(1, this.game.totalVasesInitial || 25);
        pct = Math.min(100, ((total - this.game.vases.length) / total) * 100);
        this.el['level-title-badge'].textContent = `🏺 砸罐子 第 ${this.game.vaseStage} 关 · 剩余 ${this.game.vases.length} 罐`;
      } else if (this.game.mode === 'izombie') {
        const eaten = this.game.brains.filter((b) => b.eaten).length;
        pct = Math.min(100, (eaten / Math.max(1, this.game.brains.length)) * 100);
        this.el['level-title-badge'].textContent = `🧠 我是僵尸 第 ${this.game.izombieStage} 关 · 大脑 ${eaten}/${this.game.brains.length}`;
      } else if (this.game.mode === 'whack') {
        const total = Math.max(1, this.game.whackTotal || 26);
        pct = Math.min(100, ((this.game.whackSpawned || 0) / total) * 100);
        this.el['level-title-badge'].textContent = `🔨 锤僵尸 · 进度 ${this.game.whackSpawned || 0}/${total} · 连击 x${this.game.whackCombo || 0}`;
      } else if (this.game.mode === 'sandbox') {
        const zCount = this.game.zombies.filter((z) => !z.dead && !z.hypnotized).length + (this.game.zomboss && !this.game.zomboss.dead ? 1 : 0);
        pct = this.game.zomboss && !this.game.zomboss.dead
          ? Math.min(100, ((this.game.zomboss.maxHp - this.game.zomboss.hp) / this.game.zomboss.maxHp) * 100)
          : 100;
        this.el['level-title-badge'].textContent = this.game.zomboss && !this.game.zomboss.dead
          ? `🧪 沙盒 · ${this.game.zomboss.isVoid ? '🌌虚空泰坦' : '🔥冰火僵王'} P${this.game.zomboss.phase} (${Math.ceil(100 - pct)}%) · 敌军 ${zCount}`
          : `🧪 自由沙盒实验场 · ${this.game.scene.name} · 敌军 ${zCount}`;
      } else if (this.game.mode === 'bossrush') {
        const stIdx = (this.game.bossRushStageIdx || 0) + 1;
        const b = this.game.zomboss;
        pct = b && !b.dead ? Math.min(100, ((b.maxHp - b.hp) / b.maxHp) * 100) : 100;
        this.el['level-title-badge'].textContent = b && !b.dead
          ? `🔥 连战塔 ${stIdx}/3 · ${b.bossTitle} (${Math.ceil(100 - pct)}%)`
          : `🔥 连战塔 ${stIdx}/3 · 下一位 Boss 即将降临...`;
      } else if (this.game.zomboss) {
        pct = Math.min(100, ((this.game.zomboss.maxHp - this.game.zomboss.hp) / this.game.zomboss.maxHp) * 100);
        this.el['level-title-badge'].textContent = this.game.zomboss.isHybrid
          ? `🔥❄️ 究极冰火僵王 P${this.game.zomboss.phase} · ${Math.ceil(100 - pct)}% HP`
          : `🤖 4-4 僵王博士决战 · ${Math.ceil(100 - pct)}% HP`;
      } else {
        pct = this.game.mode === 'endless'
          ? Math.min(100, ((this.game.waveIndex % 15) / 15) * 100)
          : Math.min(100, (this.game.waveIndex / this.game.totalWaves) * 100);
        if (this.game.mode === 'endless') {
          this.el['level-title-badge'].textContent = `无尽生存 · 第 ${this.game.waveIndex} 波 (旗帜 ${this.game.endlessFlag})`;
        }
      }
      this.el['progress-fill'].style.width = `${pct}%`;
      this.el['progress-zombie-head'].style.right = `${pct}%`;
      // 原版 PvZ1 旗帜升起效果：进度条越过某面旗帜时红旗高高升起
      const flagEls = this.el['progress-flags'] ? this.el['progress-flags'].children : null;
      if (flagEls && flagEls.length > 0) {
        const totalFlags = flagEls.length;
        for (let i = 0; i < totalFlags; i++) {
          const threshold = ((i + 1) / totalFlags) * 94 - 1;
          flagEls[i].classList.toggle('raised', pct >= threshold);
        }
      }
    }

    showBanner(text, colorClass = 'red', durationMs = 1500) {
      const b = this.el['center-banner'];
      b.className = colorClass;
      b.textContent = text;
      b.style.animation = 'none';
      void b.offsetWidth;
      b.style.animation = '';
      b.classList.remove('hidden');
      clearTimeout(this.bannerTimeout);
      this.bannerTimeout = setTimeout(() => b.classList.add('hidden'), durationMs);
    }

    showDaveQuip(text) {
      const box = this.el['dave-bubble'];
      const txt = this.el['dave-bubble-text'];
      if (!box || !txt) return;
      txt.textContent = text;
      box.classList.remove('hidden');
      Audio.sfxDaveTalk();
      clearTimeout(this.daveTimeout);
      this.daveTimeout = setTimeout(() => box.classList.add('hidden'), 5200);
    }

    // ==================== 图鉴 ====================
    openAlmanac(fromBattle = false) {
      this.fromBattleAlmanac = fromBattle;
      this.el['almanac-modal'].classList.remove('hidden');
      this.renderAlmanacGrid();
      this.renderAlmanacDetail();
      this.startAlmanacLoop();
    }

    renderAlmanacGrid() {
      const grid = this.el['almanac-grid'];
      grid.innerHTML = '';
      const rawList = this.almanacTab === 'plants' ? Config.PLANT_ORDER : Config.ZOMBIE_ALMANAC_ORDER;
      const list = rawList.filter((id) => {
        if (!this.almanacSearch) return true;
        const d = this.almanacTab === 'plants' ? Config.PLANTS[id] : Config.ZOMBIES[id];
        const hay = `${d.name} ${d.en || ''} ${d.role || ''} ${d.desc || ''} ${(d.tags || []).join(' ')}`.toLowerCase();
        return hay.includes(this.almanacSearch);
      });
      list.forEach((id) => {
        const def = this.almanacTab === 'plants' ? Config.PLANTS[id] : Config.ZOMBIES[id];
        const item = document.createElement('div');
        item.className = `almanac-item${def.upgradeFrom ? ' upgrade-item' : ''}${this.almanacSelectedId === id ? ' selected' : ''}`;
        item.dataset.aid = id;
        if (this.almanacTab === 'plants') {
          item.appendChild(this.createPlantCardCanvas(id, 66, 54));
        } else {
          const zImg = document.createElement('img');
          zImg.className = 'card-portrait';
          zImg.width = 66;
          zImg.height = 56;
          zImg.style.objectFit = 'contain';
          zImg.decoding = 'async';
          zImg.draggable = false;
          const ver = (window.PVZ.WorldArt && window.PVZ.WorldArt.version) || 'v55';
          zImg.onerror = () => {
            zImg.onerror = null;
            const c = document.createElement('canvas');
            c.width = 72;
            c.height = 58;
            const ctx = c.getContext('2d');
            const isGargThumb = id === 'gargantuar' || id === 'red_gargantuar' || id === 'golden_gargantuar' || id === 'obsidian_garg' || id === 'icecar_garg';
            const isVehThumb = id === 'zomboni' || id === 'catapult' || id === 'mower_zombie';
            const zScale = isGargThumb ? 0.44 : isVehThumb ? 0.48 : 0.56;
            Renderer.drawZombiePortrait(ctx, id, 36, 31, zScale, 0.4);
            zImg.src = c.toDataURL();
          };
          zImg.src = `assets/sprites/zombie_${id}.webp?v=${ver}`;
          item.appendChild(zImg);
        }
        const label = document.createElement('span');
        label.textContent = def.name;
        item.appendChild(label);
        item.addEventListener('click', () => {
          this.almanacSelectedId = id;
          // 原地切选中态，彻底消灭点击图鉴滚动条跳回顶部！
          const prev = grid.querySelector('.almanac-item.selected');
          if (prev) prev.classList.remove('selected');
          item.classList.add('selected');
          this.renderAlmanacDetail();
        });
        grid.appendChild(item);
      });
    }

    syncAlmanacDemoButtons() {
      if (!this.el['almanac-demo-bar']) return;
      const show = this.almanacTab === 'zombies';
      this.el['almanac-demo-bar'].classList.toggle('hidden', !show);
      document.querySelectorAll('.demo-btn').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-demo') === this.almanacZombieDemo);
      });
    }

    renderAlmanacDetail() {
      const isPlant = this.almanacTab === 'plants';
      const def = isPlant ? Config.PLANTS[this.almanacSelectedId] : Config.ZOMBIES[this.almanacSelectedId];
      if (!def) return;
      this.syncAlmanacDemoButtons();

      this.el['almanac-name'].textContent = `${def.name} (${def.en})`;
      this.el['almanac-tags'].innerHTML = (def.tags || []).map((t) => `<span class="almanac-tag">${t}</span>`).join('');
      if (isPlant) {
        let relHtml = '';
        if (window.PVZ.Fusion) {
          const rel = window.PVZ.Fusion.UNIQUE_RECIPES.filter((r) => r.result === def.id || r.a === def.id || r.b === def.id).slice(0, 4);
          if (rel.length > 0) {
            relHtml = `<div class="almanac-recipes-box"><strong>⚡ 关联融合：</strong>${rel.map((r) => {
              const pA = Config.PLANTS[r.a], pB = Config.PLANTS[r.b], pR = Config.PLANTS[r.result];
              const targetJump = r.result === def.id ? r.a : r.result;
              return `<span class="almanac-recipe-chip" data-jump="${targetJump}">${pA.name}+${pB.name}→${pR.name}</span>`;
            }).join('')}</div>`;
          }
        }
        this.el['almanac-stats'].innerHTML = `
          <div><strong>阳光消耗：</strong>${def.cost}</div>
          <div><strong>冷却时间：</strong>${def.cooldown} 秒</div>
          <div><strong>耐久度：</strong>${def.hp}</div>
          <div><strong>战术定位：</strong>${def.role}</div>
          <div style="grid-column:1/-1"><strong>能量豆大招：</strong>${def.pfDesc}${relHtml}</div>
        `;
        this.el['almanac-stats'].querySelectorAll('.almanac-recipe-chip').forEach((chip) => {
          chip.addEventListener('click', () => {
            const jid = chip.getAttribute('data-jump');
            if (Config.PLANTS[jid]) {
              this.almanacSelectedId = jid;
              const prev = this.el['almanac-grid'].querySelector('.almanac-item.selected');
              if (prev) prev.classList.remove('selected');
              const nxt = this.el['almanac-grid'].querySelector(`[data-aid="${jid}"]`);
              if (nxt) { nxt.classList.add('selected'); nxt.scrollIntoView({ block: 'nearest' }); }
              this.renderAlmanacDetail();
            }
          });
        });
      } else {
        this.el['almanac-stats'].innerHTML = `
          <div><strong>本体生命：</strong>${def.hp}</div>
          <div><strong>护甲/护盾：</strong>${(def.armorHp || 0) + (def.shieldHp || 0)}</div>
          <div><strong>移动速度：</strong>${def.speed}</div>
          <div><strong>击败积分：</strong>${def.score}</div>
        `;
      }
      this.el['almanac-desc'].textContent = def.desc;
      this.el['almanac-flavor'].textContent = def.flavor;
    }

    startAlmanacLoop() {
      this.stopAlmanacLoop();
      const canvas = this.el['almanac-canvas'];
      const ctx = canvas.getContext('2d');
      const loop = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const t = performance.now() * 0.001;
        if (this.almanacTab === 'plants') {
          Renderer.drawPlantPortrait(ctx, this.almanacSelectedId, 120, 84, 1.55, t);
        } else {
          const zid = this.almanacSelectedId;
          const isGarg = zid === 'gargantuar' || zid === 'red_gargantuar' || zid === 'golden_gargantuar' || zid === 'obsidian_garg' || zid === 'icecar_garg';
          const isVeh = zid === 'zomboni' || zid === 'catapult' || zid === 'mower_zombie';
          const sc = isGarg ? 1.04 : isVeh ? 1.1 : 1.24;
          Renderer.drawZombiePortrait(ctx, zid, 122, 76, sc, t, this.almanacZombieDemo || 'walk');
        }
        this.almanacAnimId = requestAnimationFrame(loop);
      };
      loop();
    }

    stopAlmanacLoop() {
      if (this.almanacAnimId) {
        cancelAnimationFrame(this.almanacAnimId);
        this.almanacAnimId = null;
      }
      if (this.fromBattleAlmanac && this.game.state === 'paused') {
        this.game.state = 'playing';
        this.fromBattleAlmanac = false;
      }
    }

    // ==================== 暂停与结算 ====================
    togglePause() {
      if (this.game.state === 'playing') {
        this.game.state = 'paused';
        this.el['pause-modal'].classList.remove('hidden');
      } else if (this.game.state === 'paused') {
        this.game.state = 'playing';
        this.el['pause-modal'].classList.add('hidden');
      }
    }

    restartCurrent() {
      if (this.game.mode === 'endless') this.game.prepareEndless(this.game.scene.id);
      else if (this.game.mode === 'conveyor' && !this.game.zomboss) this.game.prepareConveyorBlitz();
      else if (this.game.mode === 'bowling') this.game.prepareBowling();
      else if (this.game.mode === 'vasebreaker') this.game.prepareVasebreaker(this.game.vaseStage);
      else if (this.game.mode === 'izombie') this.game.prepareIZombie(this.game.izombieStage);
      else if (this.game.mode === 'whack') this.game.prepareWhack();
      else if (this.game.mode === 'hybrid' || this.game.mode === 'fusion') this.game.prepareBModLevel(this.game.levelConfig.id);
      else if (this.game.mode === 'graft') this.game.prepareGraftMode(this.game.scene.id);
      else if (this.game.mode === 'mystery') this.game.prepareMysteryMode(this.game.scene.id);
      else if (this.game.mode === 'sandbox') this.game.prepareSandbox(this.game.scene.id);
      else if (this.game.mode === 'bossrush') this.game.prepareBossRush(this.game.scene.id);
      else this.game.prepareAdventureLevel(this.game.levelConfig.id);
    }

    returnToTitle() {
      clearTimeout(this.bannerTimeout);
      clearTimeout(this.daveTimeout);
      this.stopAlmanacLoop();
      this.sandboxDeckSwapping = false;
      this.game.clearAllTimersAndEntities();
      this.el['pause-modal'].classList.add('hidden');
      this.el['result-modal'].classList.add('hidden');
      this.el['battle-hud'].classList.add('hidden');
      this.el['seed-chooser-overlay'].classList.add('hidden');
      if (this.el['almanac-modal']) this.el['almanac-modal'].classList.add('hidden');
      if (this.el['recipe-modal']) this.el['recipe-modal'].classList.add('hidden');
      if (this.el['shop-modal']) this.el['shop-modal'].classList.add('hidden');
      if (this.el['center-banner']) this.el['center-banner'].classList.add('hidden');
      if (this.el['dps-panel']) this.el['dps-panel'].classList.add('hidden');
      if (this.el['sandbox-dock']) this.el['sandbox-dock'].classList.add('hidden');
      if (this.el['dave-bubble']) this.el['dave-bubble'].classList.add('hidden');
      this.el['title-screen'].classList.remove('hidden');
      this.game.state = 'title';
      this.game.shakeTimer = 0;
      this.game.shakeAmp = 0;
      this.game.cameraX = 0;
      this.game.targetCameraX = 0;
      this.game.zomboss = null;
      this.game.vases = [];
      this.game.brains = [];
      this.game._whackCursorOn = false;
      if (this.game.canvas) this.game.canvas.classList.remove('whack-cursor');
      this.game.initTitleBackdrop();
      this.refreshTitleStats();
      Audio.startBGM('menu');
    }

    showResult(victory, unlockedPlantName) {
      this.lastResultVictory = !!victory;
      if (this.game.canvas) this.game.canvas.classList.remove('whack-cursor');
      this.game._whackCursorOn = false;
      const isIZ = this.game.mode === 'izombie';
      this.el['result-emblem'].textContent = victory ? (isIZ ? '🧠' : '🏆') : (isIZ ? '☀️' : '🧟');
      this.el['result-title'].textContent = isIZ
        ? (victory ? '僵尸狂欢大胜利！' : '阳光耗尽！')
        : (victory ? '花园守卫成功！' : '防线失守！');
      this.el['result-subtitle'].textContent = isIZ
        ? (victory
          ? `你的僵尸军团成功吃光了【${this.game.levelConfig.name}】的全部大脑！`
          : '未能吃光全部大脑，调整兵种搭配与投放路线再试一次！')
        : (victory
          ? `你成功击退了【${this.game.levelConfig.name}】的全部僵尸！`
          : '别灰心，去戴夫商店强化或调整卡组后再战！');

      if (victory && unlockedPlantName) {
        this.el['result-unlock-box'].textContent = `🌟 解锁新植物伙伴：【${unlockedPlantName}】！`;
        this.el['result-unlock-box'].classList.remove('hidden');
      } else {
        this.el['result-unlock-box'].classList.add('hidden');
      }

      this.el['result-stats'].innerHTML = `
        <div class="result-stat-item"><strong>${this.game.kills}</strong><span>消灭僵尸</span></div>
        <div class="result-stat-item"><strong>${this.game.score}</strong><span>战斗积分</span></div>
        <div class="result-stat-item"><strong>+${this.game.coinsEarnedThisMatch}🪙</strong><span>获得金币</span></div>
      `;

      const hasNext = victory && (
        (this.game.mode === 'adventure' && this.game.levelConfig.id < Config.LEVELS.length) ||
        this.game.mode === 'vasebreaker' ||
        this.game.mode === 'izombie'
      );
      this.el['result-primary-btn'].textContent = hasNext ? '挑战下一关' : '再战一局';
      this.el['result-retry-btn'].classList.toggle('hidden', !hasNext);
      this.el['result-modal'].classList.remove('hidden');
    }
  }

  window.PVZ.UIController = UIController;
})();
