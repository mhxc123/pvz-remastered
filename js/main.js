(function () {
  window.PVZ = window.PVZ || {};
  // 跨设备自适应性能引擎：自动识别手机/iPad/Safari/低配核显，并结合实时帧率动态降载，确保所有设备流畅 60FPS！
  const ua = navigator.userAgent || '';
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (isTouch && Math.min(screen.width, screen.height) <= 960);
  const lowCores = (navigator.hardwareConcurrency || 8) <= 4;
  const lowMem = (navigator.deviceMemory || 8) <= 4;

  const Perf = {
    isMobile,
    isSafari,
    // 移动端 / Safari / 4核以下设备默认开启轻量 GPU 渲染（零 ctx.filter 卡顿 + 轻量粒子预算）
    liteMode: isMobile || isSafari || lowCores || lowMem,
    useCanvasFilter: !(isMobile || isSafari || lowCores || lowMem),
    emaFps: 60,
    lowFpsStreak: 0,
    sampleFrame(dt) {
      if (dt <= 0 || dt > 0.25) return;
      const fps = 1 / dt;
      this.emaFps = this.emaFps * 0.92 + fps * 0.08;
      if (!this.liteMode) {
        if (this.emaFps < 44) {
          this.lowFpsStreak += dt;
          if (this.lowFpsStreak > 1.2) {
            this.liteMode = true;
            this.useCanvasFilter = false;
          }
        } else {
          this.lowFpsStreak = Math.max(0, this.lowFpsStreak - dt);
        }
      }
    }
  };
  window.PVZ.Perf = Perf;

  function fitStage() {
    const outer = document.getElementById('stage-outer');
    const inner = document.getElementById('stage-inner');
    if (!outer || !inner) return;
    const vv = window.visualViewport;
    const docW = document.documentElement.clientWidth || window.innerWidth;
    const docH = document.documentElement.clientHeight || window.innerHeight;
    const vw = vv ? Math.min(vv.width, docW) : docW;
    const vh = vv ? Math.min(vv.height, docH) : docH;
    // 取消 1.15 倍缩放上限，1080p/2K/4K 与全屏模式下真正 100% 铺满视口！
    const scale = Math.min(vw / 1280, vh / 720);
    const outW = Math.round(1280 * scale);
    const outH = Math.round(720 * scale);
    outer.style.width = `${outW}px`;
    outer.style.height = `${outH}px`;
    inner.style.transform = `scale(${scale})`;
    const isEdgeToEdge = (vw - outW) <= 4 && (vh - outH) <= 4;
    outer.style.borderRadius = isEdgeToEdge ? '0' : '';
    outer.style.boxShadow = isEdgeToEdge ? 'none' : '';
  }

  window.addEventListener('resize', fitStage);
  document.addEventListener('fullscreenchange', () => setTimeout(fitStage, 50));
  document.addEventListener('webkitfullscreenchange', () => setTimeout(fitStage, 50));
  window.addEventListener('orientationchange', () => {
    setTimeout(fitStage, 80);
    setTimeout(fitStage, 300);
  });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitStage);
  window.addEventListener('DOMContentLoaded', () => {
    fitStage();
    const canvas = document.getElementById('game-canvas');
    const ui = new window.PVZ.UIController();
    const game = new window.PVZ.GameEngine(canvas, ui);
    ui.attachGame(game);
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'PVZ_READY' }, '*');
      }
    } catch (e) {}

    let lastTime = performance.now();
    function frame(now) {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      // 钳制单帧 dt <= 50ms，切后台或偶发卡顿绝不瞬移僵尸
      const dt = Math.min(0.05, Math.max(0, rawDt));
      if (game.state === 'playing') Perf.sampleFrame(rawDt);
      game.update(dt);
      game.render();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
})();
