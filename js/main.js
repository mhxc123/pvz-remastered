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
    const scale = Math.min(vw / 1280, vh / 720, 1.15);
    outer.style.width = `${Math.floor(1280 * scale)}px`;
    outer.style.height = `${Math.floor(720 * scale)}px`;
    inner.style.transform = `scale(${scale})`;
  }

  window.addEventListener('resize', fitStage);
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
