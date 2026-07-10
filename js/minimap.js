const Minimap = (() => {
  const canvas = document.getElementById('minimap-canvas');
  const ctx = canvas.getContext('2d');
  const SIZE = 160;
  let visible = true;
  let blinkOn = true;
  let blinkTimer = 0;

  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.style.width  = SIZE + 'px';
  canvas.style.height = SIZE + 'px';

  const scale = SIZE / GameMap.COLS;

  let mapImage = null;

  function buildMapImage() {
    const off = new OffscreenCanvas(GameMap.COLS, GameMap.ROWS);
    const octx = off.getContext('2d');
    const imgData = octx.createImageData(GameMap.COLS, GameMap.ROWS);

    const parseColor = (hex) => {
      const v = parseInt(hex.slice(1), 16);
      return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    };

    for (let y = 0; y < GameMap.ROWS; y++) {
      for (let x = 0; x < GameMap.COLS; x++) {
        const zone = GameMap.getZone(x, y);
        const palette = GameMap.getPalette(zone);
        const tileId = GameMap.grid[y][x];
        const tileDef = Sprites.TILES[tileId];
        const isSolid = tileDef?.solid ?? false;
        const color = isSolid ? parseColor(palette.primary) : parseColor(palette.secondary);
        const idx = (y * GameMap.COLS + x) * 4;
        imgData.data[idx]     = color[0];
        imgData.data[idx + 1] = color[1];
        imgData.data[idx + 2] = color[2];
        imgData.data[idx + 3] = 255;
      }
    }

    octx.putImageData(imgData, 0, 0);
    mapImage = off;
  }

  function setVisible(v) {
    visible = v;
    canvas.style.display = visible ? 'block' : 'none';
  }

  function isVisible() { return visible; }

  function render() {
    if (!visible) return;
    if (!mapImage) buildMapImage();

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, SIZE, SIZE);

    ctx.drawImage(mapImage, 0, 0, SIZE, SIZE);

    // Camera viewport rectangle
    const vw = Renderer.viewW();
    const vh = Renderer.viewH();
    const camX = Player.state.pixelX - vw / 2;
    const camY = Player.state.pixelY - vh / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      camX / GameMap.TILE_SIZE * scale,
      camY / GameMap.TILE_SIZE * scale,
      vw / GameMap.TILE_SIZE * scale,
      vh / GameMap.TILE_SIZE * scale
    );

    // Player blinking dot
    blinkTimer++;
    if (blinkTimer > 15) {
      blinkOn = !blinkOn;
      blinkTimer = 0;
    }

    if (blinkOn) {
      const px = Player.state.tileX * scale + scale / 2;
      const py = Player.state.tileY * scale + scale / 2;
      ctx.fillStyle = '#ff3333';
      ctx.fillRect(Math.round(px) - 2, Math.round(py) - 2, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
    }
  }

  return { render, setVisible, isVisible, buildMapImage };
})();
