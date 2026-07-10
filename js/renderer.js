const Renderer = (() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  let viewW = 0, viewH = 0;
  let zoom = 2;
  let invertPalette = false;

  const spriteCache = new Map();
  let spriteIdCounter = 0;
  const spriteIdMap = new WeakMap();

  function getSpriteId(spriteData) {
    if (!spriteIdMap.has(spriteData)) {
      spriteIdMap.set(spriteData, spriteIdCounter++);
    }
    return spriteIdMap.get(spriteData);
  }

  function resize() {
    viewW = Math.ceil(window.innerWidth / zoom);
    viewH = Math.ceil(window.innerHeight / zoom);
    canvas.width = viewW;
    canvas.height = viewH;
    canvas.style.width  = viewW * zoom + 'px';
    canvas.style.height = viewH * zoom + 'px';
    spriteCache.clear();
  }

  function setZoom(z) {
    zoom = z;
    resize();
  }

  function getZoom() { return zoom; }

  function setInvert(v) {
    invertPalette = v;
    spriteCache.clear();
  }

  function getInvert() { return invertPalette; }

  function getPaletteColors(zone) {
    const p = GameMap.getPalette(zone);
    if (invertPalette) {
      return { c1: p.secondary, c2: p.primary };
    }
    return { c1: p.primary, c2: p.secondary };
  }

  const colorCache = {};
  function parseColor(hex) {
    if (colorCache[hex]) return colorCache[hex];
    const v = parseInt(hex.slice(1), 16);
    const result = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    colorCache[hex] = result;
    return result;
  }

  function makeSpriteImage(spriteData, c1, c2) {
    const id = getSpriteId(spriteData);
    const key = id + '|' + c1 + '|' + c2;
    if (spriteCache.has(key)) return spriteCache.get(key);

    const h = spriteData.length;
    const w = spriteData[0].length;
    const off = new OffscreenCanvas(w, h);
    const octx = off.getContext('2d');
    const imgData = octx.createImageData(w, h);

    const rgb1 = parseColor(c1);
    const rgb2 = parseColor(c2);

    for (let y = 0; y < h; y++) {
      const row = spriteData[y];
      for (let x = 0; x < w; x++) {
        const v = row[x];
        const idx = (y * w + x) * 4;
        if (v === 0) {
          imgData.data[idx + 3] = 0;
        } else {
          const rgb = v === 1 ? rgb1 : rgb2;
          imgData.data[idx]     = rgb[0];
          imgData.data[idx + 1] = rgb[1];
          imgData.data[idx + 2] = rgb[2];
          imgData.data[idx + 3] = 255;
        }
      }
    }

    octx.putImageData(imgData, 0, 0);
    spriteCache.set(key, off);
    return off;
  }

  // Ground tile IDs per zone (used to fill behind overlay tiles)
  const zoneGround = {
    forest: 0,  // grass
    snow:   6,  // snow
    desert: 5,  // sand
    lobby:  4,  // path
  };

  function render(cameraX, cameraY) {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, viewW, viewH);

    const TS = GameMap.TILE_SIZE;
    const startCol = Math.max(0, Math.floor(cameraX / TS));
    const startRow = Math.max(0, Math.floor(cameraY / TS));
    const endCol = Math.min(GameMap.COLS - 1, Math.ceil((cameraX + viewW) / TS));
    const endRow = Math.min(GameMap.ROWS - 1, Math.ceil((cameraY + viewH) / TS));

    for (let row = startRow; row <= endRow; row++) {
      for (let col = startCol; col <= endCol; col++) {
        const tileId = GameMap.grid[row][col];
        const tileDef = Sprites.TILES[tileId];
        if (!tileDef) continue;

        const zone = GameMap.getZone(col, row);
        const { c1, c2 } = getPaletteColors(zone);
        const sx = Math.round(col * TS - cameraX);
        const sy = Math.round(row * TS - cameraY);

        if (tileDef.solid) {
          const groundId = zoneGround[zone];
          const groundDef = Sprites.TILES[groundId];
          if (groundDef) {
            const groundImg = makeSpriteImage(groundDef.sprite, c1, c2);
            ctx.drawImage(groundImg, sx, sy);
          }
        }

        const img = makeSpriteImage(tileDef.sprite, c1, c2);
        ctx.drawImage(img, sx, sy);
      }
    }

    // Draw player
    const pState = Player.state;
    const playerZone = Player.getZone();
    const { c1: pc1, c2: pc2 } = getPaletteColors(playerZone);
    const frames = Sprites.player[pState.dir];
    const frame = frames[pState.frame];
    const playerImg = makeSpriteImage(frame, pc1, pc2);

    const px = Math.round(pState.pixelX - cameraX);
    const py = Math.round(pState.pixelY - cameraY);
    ctx.drawImage(playerImg, px, py);
  }

  window.addEventListener('resize', resize);

  return { resize, render, setZoom, getZoom, setInvert, getInvert, viewW: () => viewW, viewH: () => viewH };
})();
