(function () {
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
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      game.update(dt);
      game.render();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
})();
