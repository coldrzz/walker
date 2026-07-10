const Player = (() => {
  const state = {
    tileX: 20,
    tileY: 60,
    pixelX: 20 * GameMap.TILE_SIZE,
    pixelY: 60 * GameMap.TILE_SIZE,
    dir: 'down',
    frame: 0,
    moving: false,
    moveProgress: 0,
    targetTileX: 20,
    targetTileY: 60,
    startPixelX: 0,
    startPixelY: 0,
    speed: 1,       // 1 = normal, 2 = run
    stepTimer: 0,
  };

  const MOVE_DURATION = 8; // frames to cross one tile

  function update() {
    if (state.moving) {
      state.moveProgress += state.speed;
      const t = Math.min(state.moveProgress / MOVE_DURATION, 1);
      state.pixelX = state.startPixelX + (state.targetTileX * GameMap.TILE_SIZE - state.startPixelX) * t;
      state.pixelY = state.startPixelY + (state.targetTileY * GameMap.TILE_SIZE - state.startPixelY) * t;

      state.stepTimer += state.speed;
      if (state.stepTimer >= 4) {
        state.frame = state.frame === 0 ? 1 : 0;
        state.stepTimer = 0;
      }

      if (t >= 1) {
        state.tileX = state.targetTileX;
        state.tileY = state.targetTileY;
        state.pixelX = state.tileX * GameMap.TILE_SIZE;
        state.pixelY = state.tileY * GameMap.TILE_SIZE;
        state.moving = false;
        state.moveProgress = 0;
      }
      return;
    }

    // Try to start a new move
    let dx = 0, dy = 0, dir = state.dir;
    if (Input.isDown('ArrowUp'))    { dy = -1; dir = 'up'; }
    else if (Input.isDown('ArrowDown'))  { dy =  1; dir = 'down'; }
    else if (Input.isDown('ArrowLeft'))  { dx = -1; dir = 'left'; }
    else if (Input.isDown('ArrowRight')) { dx =  1; dir = 'right'; }

    state.dir = dir;

    if (dx !== 0 || dy !== 0) {
      const nx = state.tileX + dx;
      const ny = state.tileY + dy;
      if (!GameMap.isSolid(nx, ny)) {
        state.moving = true;
        state.moveProgress = 0;
        state.targetTileX = nx;
        state.targetTileY = ny;
        state.startPixelX = state.pixelX;
        state.startPixelY = state.pixelY;
        state.frame = state.frame === 0 ? 1 : 0;
      }
    } else {
      state.frame = 0;
    }
  }

  function getZone() {
    return GameMap.getZone(state.tileX, state.tileY);
  }

  function setPosition(tx, ty) {
    state.tileX = tx;
    state.tileY = ty;
    state.pixelX = tx * GameMap.TILE_SIZE;
    state.pixelY = ty * GameMap.TILE_SIZE;
    state.targetTileX = tx;
    state.targetTileY = ty;
    state.moving = false;
  }

  return { state, update, getZone, setPosition };
})();
