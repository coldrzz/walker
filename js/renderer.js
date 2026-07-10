const Renderer = (() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  let viewW = 0, viewH = 0;
  let zoom = 4;
  let invertPalette = false;

  const MAX_VIEW_W_TILES = 20;

  const spriteCache = new Map();
  let spriteIdCounter = 0;
  const spriteIdMap = new WeakMap();

  function getSpriteId(spriteData) {
    if (!spriteIdMap.has(spriteData)) spriteIdMap.set(spriteData, spriteIdCounter++);
    return spriteIdMap.get(spriteData);
  }

  function isMobile() {
    return window.innerWidth <= 768 || matchMedia('(pointer:coarse)').matches;
  }

  function resize() {
    if (isMobile() && zoom > 3) zoom = 3;

    const maxPxW = MAX_VIEW_W_TILES * GameMap.TILE_SIZE;
    viewW = Math.min(Math.ceil(window.innerWidth / zoom), maxPxW);
    viewH = Math.ceil(window.innerHeight / zoom) + 24;
    canvas.width = viewW;
    canvas.height = viewH;
    canvas.style.width  = viewW * zoom + 'px';
    canvas.style.height = viewH * zoom + 'px';
    spriteCache.clear();
  }

  function setZoom(z) { zoom = z; resize(); }
  function getZoom() { return zoom; }
  function setInvert(v) { invertPalette = v; spriteCache.clear(); }
  function getInvert() { return invertPalette; }

  function getPaletteColors(row) {
    const p = GameMap.getPalette(row);
    if (invertPalette) return { c1: p.secondary, c2: p.primary };
    return { c1: p.primary, c2: p.secondary };
  }

  function getPlayerPaletteColors(row) {
    const biome = GameMap.getBiome(row);
    const shouldInvert = !!biome.invertPlayer;
    if (invertPalette !== shouldInvert) return { c1: biome.secondary, c2: biome.primary };
    return { c1: biome.primary, c2: biome.secondary };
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
        if (v === 0) { imgData.data[idx + 3] = 0; }
        else {
          const rgb = v === 1 ? rgb1 : rgb2;
          imgData.data[idx] = rgb[0]; imgData.data[idx+1] = rgb[1];
          imgData.data[idx+2] = rgb[2]; imgData.data[idx+3] = 255;
        }
      }
    }
    octx.putImageData(imgData, 0, 0);
    spriteCache.set(key, off);
    return off;
  }

  // ── Falling obstacles ──────────────────────
  let fallingObs = [];
  let obsTimer = 0;
  let difficultyLevel = 0;

  function resetFallingObs() { fallingObs = []; obsTimer = 0; difficultyLevel = 0; }

  function setDifficulty(level) { difficultyLevel = level; }

  function updateFallingObs(cameraY, playerRow) {
    obsTimer++;
    const TS = GameMap.TILE_SIZE;
    const baseInterval = Math.max(8, 28 - difficultyLevel * 3);
    const baseSpeed = 0.5 + difficultyLevel * 0.12;

    if (obsTimer % baseInterval === 0) {
      const col = 1 + Math.floor(Math.random() * (GameMap.COLS - 2));
      fallingObs.push({
        col, pixelY: cameraY - TS,
        speed: baseSpeed + Math.random() * 0.4,
        biomeRow: playerRow,
      });
    }

    for (let i = fallingObs.length - 1; i >= 0; i--) {
      fallingObs[i].pixelY += fallingObs[i].speed;
      if (fallingObs[i].pixelY > cameraY + viewH + TS) fallingObs.splice(i, 1);
    }
  }

  function checkFallingObsCollision(px, py) {
    const TS = GameMap.TILE_SIZE;
    const m = 4;
    for (const obs of fallingObs) {
      const ox = obs.col * TS, oy = obs.pixelY;
      if (px + m < ox + TS && px + TS - m > ox && py + m < oy + TS && py + TS - m > oy) return true;
    }
    return false;
  }

  // ── Death anim ─────────────────────────────
  let deathAnim = { active: false, timer: 0, x: 0, y: 0, phase: 'freeze' };
  function resetDeathAnim() { deathAnim = { active: false, timer: 0, x: 0, y: 0, phase: 'freeze' }; }
  function startDeathAnim(px, py) { deathAnim = { active: true, timer: 0, x: px, y: py, phase: 'freeze' }; }
  function isDeathAnimActive() { return deathAnim.active; }
  function updateDeathAnim() {
    if (!deathAnim.active) return false;
    deathAnim.timer++;
    if (deathAnim.phase === 'freeze' && deathAnim.timer > 20) { deathAnim.phase = 'explode'; deathAnim.timer = 0; }
    if (deathAnim.phase === 'explode' && deathAnim.timer > 30) { deathAnim.active = false; return true; }
    return false;
  }

  // ── Main render ────────────────────────────
  function render(cameraX, cameraY, voidY) {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, viewW, viewH);

    const TS = GameMap.TILE_SIZE;
    const startRow = Math.floor(cameraY / TS);
    const endRow = Math.ceil((cameraY + viewH) / TS);
    const startCol = Math.max(0, Math.floor(cameraX / TS));
    const endCol = Math.min(GameMap.COLS - 1, Math.ceil((cameraX + viewW) / TS));

    for (let row = startRow; row <= endRow; row++) {
      const screenY = Math.round(row * TS - cameraY);
      if (row * TS > voidY) continue;
      const rowData = GameMap.getRow(row);
      const { c1, c2 } = getPaletteColors(row);
      const biome = GameMap.getBiome(row);
      const groundDef = Sprites.TILES[biome.ground];

      for (let col = startCol; col <= endCol; col++) {
        const tileId = rowData[col];
        const tileDef = Sprites.TILES[tileId];
        if (!tileDef) continue;
        const sx = Math.round(col * TS - cameraX);
        if (tileDef.solid && groundDef) {
          ctx.drawImage(makeSpriteImage(groundDef.sprite, c1, c2), sx, screenY);
        }
        ctx.drawImage(makeSpriteImage(tileDef.sprite, c1, c2), sx, screenY);
      }
    }

    // Falling spikeballs -- color matches the biome they're currently passing through
    for (const obs of fallingObs) {
      const obsRow = Math.floor(obs.pixelY / TS);
      const { c1, c2 } = getPaletteColors(obsRow);
      const sx = Math.round(obs.col * TS - cameraX);
      const sy = Math.round(obs.pixelY - cameraY);
      ctx.drawImage(makeSpriteImage(Sprites.spikeball, c1, c2), sx, sy);
    }

    // Void
    const voidScreenY = Math.round(voidY - cameraY);
    if (voidScreenY < viewH) {
      const gradH = 32;
      const grad = ctx.createLinearGradient(0, voidScreenY - gradH, 0, voidScreenY);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, 'rgba(20,0,0,0.4)');
      grad.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, voidScreenY - gradH, viewW, gradH);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, voidScreenY, viewW, viewH - voidScreenY + 10);
    }

    // Player / death anim
    const pState = Player.state;
    if (deathAnim.active) {
      const dx = Math.round(deathAnim.x - cameraX);
      const dy = Math.round(deathAnim.y - cameraY);
      if (deathAnim.phase === 'freeze') {
        if (Math.floor(deathAnim.timer / 3) % 2 === 0) {
          const { c1, c2 } = getPlayerPaletteColors(pState.tileY);
          ctx.drawImage(makeSpriteImage(Sprites.player[pState.dir][0], c1, c2), dx, dy);
        }
      } else {
        const { c1, c2 } = getPlayerPaletteColors(pState.tileY);
        const scale = 1 + deathAnim.timer * 0.03;
        const sz = Math.round(TS * scale);
        const offset = Math.round((sz - TS) / 2);
        ctx.globalAlpha = Math.max(0, 1 - deathAnim.timer / 30);
        ctx.drawImage(makeSpriteImage(Sprites.explosion, c1, c2), dx - offset, dy - offset, sz, sz);
        ctx.globalAlpha = 1;
      }
    } else if (pState.alive) {
      const { c1, c2 } = getPlayerPaletteColors(pState.tileY);
      const frame = Sprites.player[pState.dir][pState.frame];
      ctx.drawImage(makeSpriteImage(frame, c1, c2), Math.round(pState.pixelX - cameraX), Math.round(pState.pixelY - cameraY));
    }
  }

  // ── Title screen ───────────────────────────
  function renderTitle() {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, viewW, viewH);

    const cx = Math.round(viewW / 2);
    const cy = Math.round(viewH / 2);
    const t = Date.now() / 1000;

    ctx.fillStyle = '#1a1a1a';
    for (let i = 0; i < 30; i++) {
      ctx.fillRect(Math.round((i * 37 + t * 8) % viewW), Math.round((i * 53 + t * (12 + i % 5)) % viewH), 2, 2);
    }

    ctx.fillStyle = '#222';
    ctx.font = '24px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WALKER', cx + 2, cy - 32 + 2);

    const pulse = 1 + Math.sin(t * 3) * 0.04;
    ctx.save();
    ctx.translate(cx, cy - 32);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#fff';
    ctx.font = '24px "Press Start 2P", monospace';
    ctx.fillText('WALKER', 0, 0);
    ctx.restore();

    ctx.fillStyle = '#444';
    ctx.fillRect(cx - 40, cy - 10, 80, 1);

    ctx.fillStyle = '#777';
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Sobrevive al vac\u00edo', cx, cy + 2);

    if (Math.sin(t * 5) > 0) {
      ctx.fillStyle = '#fff';
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.fillText('\u25B6  JUGAR', cx, cy + 24);
    }

    ctx.fillStyle = '#444';
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'left';
  }

  // ── Game Over screen ───────────────────────
  function renderGameOver(score, bestScore, leaderboard, goState) {
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(0, 0, viewW, viewH);

    const cx = Math.round(viewW / 2);
    let y = 16;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    ctx.fillStyle = '#ff3333';
    ctx.font = '16px "Press Start 2P", monospace';
    ctx.fillText('FIN DEL JUEGO', cx, y);
    y += 24;

    ctx.fillStyle = '#fff';
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillText('PUNTOS  ' + score, cx, y);
    y += 14;

    ctx.fillStyle = '#aaa';
    ctx.fillText('MEJOR  ' + bestScore, cx, y);
    y += 20;

    // Leaderboard
    if (leaderboard && leaderboard.length > 0) {
      ctx.fillStyle = '#888';
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.fillText('- TOP 10 -', cx, y);
      y += 14;

      const colL = cx - 70;
      const colR = cx + 70;
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textBaseline = 'top';

      for (let i = 0; i < Math.min(leaderboard.length, 10); i++) {
        const entry = leaderboard[i];
        const rank = (i + 1) + '.';
        ctx.fillStyle = i === 0 ? '#ffd700' : i === 1 ? '#c0c0c0' : i === 2 ? '#cd7f32' : '#777';
        ctx.textAlign = 'left';
        ctx.fillText(rank, colL, y);
        ctx.fillText(entry.name.substring(0, 8), colL + 24, y);
        ctx.textAlign = 'right';
        ctx.fillText('' + entry.score, colR, y);
        y += 12;
      }
      y += 6;
    }

    // Name input mode
    if (goState.inputMode) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.fillText('TU NOMBRE:', cx, y);
      y += 14;

      const blink = Math.sin(Date.now() / 300) > 0;
      const nameDisplay = goState.nameInput + (blink ? '_' : ' ');
      ctx.fillStyle = '#ffd700';
      ctx.fillText(nameDisplay, cx, y);
      y += 14;

      ctx.fillStyle = '#aaa';
      ctx.font = '8px "Press Start 2P", monospace';
      if (goState.saving) {
        ctx.fillText('GUARDANDO...', cx, y);
      } else {
        ctx.fillText('ENTER confirmar', cx, y);
      }
    } else {
      // Buttons
      ctx.textAlign = 'center';
      const blink = Math.sin(Date.now() / 300) > 0;
      const showSave = goState.canSave && !goState.saved;
      const btnY = Math.min(y + 4, viewH - (showSave ? 34 : 20));

      if (goState.cursor === 0) {
        ctx.fillStyle = blink ? '#fff' : '#aaa';
      } else {
        ctx.fillStyle = '#666';
      }
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.fillText('\u25B6 REINTENTAR', cx - 2, btnY);

      if (showSave) {
        if (goState.cursor === 1) {
          ctx.fillStyle = blink ? '#ffd700' : '#aa8800';
        } else {
          ctx.fillStyle = '#666';
        }
        ctx.fillText('\u25B6 GUARDAR RECORD', cx - 2, btnY + 14);
      } else if (goState.saved) {
        ctx.fillStyle = '#4a4';
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.fillText('RECORD GUARDADO', cx, btnY + 14);
      }
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // ── Difficulty flash ───────────────────────
  let diffFlash = { active: false, timer: 0, level: 0 };

  function triggerDiffFlash(level) {
    diffFlash = { active: true, timer: 90, level };
  }

  function renderDiffFlash() {
    if (!diffFlash.active) return;
    diffFlash.timer--;
    if (diffFlash.timer <= 0) { diffFlash.active = false; return; }

    const alpha = Math.min(1, diffFlash.timer / 30);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ff3333';
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('\u26A0 NIVEL ' + diffFlash.level + ' \u26A0', Math.round(viewW / 2), 20);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  window.addEventListener('resize', resize);

  return {
    resize, render, renderTitle, renderGameOver, renderDiffFlash, triggerDiffFlash,
    setZoom, getZoom, setInvert, getInvert, isMobile,
    viewW: () => viewW, viewH: () => viewH, getCtx: () => ctx, getCanvas: () => canvas,
    updateFallingObs, checkFallingObsCollision, resetFallingObs, setDifficulty,
    startDeathAnim, isDeathAnimActive, updateDeathAnim, resetDeathAnim,
  };
})();
