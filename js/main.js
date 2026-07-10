(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const zoneLabel = document.getElementById('zone-label');
  const controlsHint = document.getElementById('controls-hint');

  let lastZone = '';
  let zoneLabelTimer = 0;
  let hintHidden = false;

  // Smooth camera
  let smoothCamX = 0;
  let smoothCamY = 0;
  const CAM_LERP = 0.12;

  Renderer.resize();

  // Try to load saved game
  const saved = localStorage.getItem('walker_save');
  if (saved) {
    try {
      const data = JSON.parse(saved);
      Player.setPosition(data.tileX, data.tileY);
      Player.state.dir = data.dir || 'down';
      if (data.zoom) Renderer.setZoom(data.zoom);
      if (data.invert !== undefined) Renderer.setInvert(data.invert);
      if (data.speed) Player.state.speed = data.speed;
      if (data.minimap !== undefined) Minimap.setVisible(data.minimap);
    } catch(e) {}
  }

  // Initialize camera to player position
  const vwInit = Renderer.viewW();
  const vhInit = Renderer.viewH();
  smoothCamX = Player.state.pixelX - vwInit / 2 + GameMap.TILE_SIZE / 2;
  smoothCamY = Player.state.pixelY - vhInit / 2 + GameMap.TILE_SIZE / 2;

  function gameLoop() {
    if (Input.wasPressed('x') || Input.wasPressed('X')) {
      if (Menu.isOpen()) {
        Menu.closeMenu();
      } else {
        Menu.toggle();
      }
    }

    if (Menu.isOpen()) {
      Menu.update();
    } else {
      Player.update();
    }

    // Camera with smooth follow
    const vw = Renderer.viewW();
    const vh = Renderer.viewH();
    let targetCamX = Player.state.pixelX - vw / 2 + GameMap.TILE_SIZE / 2;
    let targetCamY = Player.state.pixelY - vh / 2 + GameMap.TILE_SIZE / 2;

    const maxCamX = GameMap.COLS * GameMap.TILE_SIZE - vw;
    const maxCamY = GameMap.ROWS * GameMap.TILE_SIZE - vh;
    targetCamX = Math.max(0, Math.min(targetCamX, maxCamX));
    targetCamY = Math.max(0, Math.min(targetCamY, maxCamY));

    smoothCamX += (targetCamX - smoothCamX) * CAM_LERP;
    smoothCamY += (targetCamY - smoothCamY) * CAM_LERP;

    // Snap when very close to avoid sub-pixel drift
    if (Math.abs(targetCamX - smoothCamX) < 0.5) smoothCamX = targetCamX;
    if (Math.abs(targetCamY - smoothCamY) < 0.5) smoothCamY = targetCamY;

    Renderer.render(smoothCamX, smoothCamY);
    Menu.render(ctx, vw, vh);
    Minimap.render();

    // Zone label
    const currentZone = Player.getZone();
    if (currentZone !== lastZone) {
      lastZone = currentZone;
      const z = GameMap.ZONES[currentZone];
      zoneLabel.textContent = z.name;
      zoneLabel.style.color = GameMap.getPalette(currentZone).secondary;
      zoneLabel.classList.add('visible');
      zoneLabelTimer = 180;
    }
    if (zoneLabelTimer > 0) {
      zoneLabelTimer--;
      if (zoneLabelTimer === 0) {
        zoneLabel.classList.remove('visible');
      }
    }

    if (!hintHidden && Player.state.moving) {
      hintHidden = true;
      controlsHint.classList.add('hidden');
    }

    Input.clearFrame();
    requestAnimationFrame(gameLoop);
  }

  requestAnimationFrame(gameLoop);
})();
