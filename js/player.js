const Player = (() => {
  const SPAWN_X = 10;
  const SPAWN_Y = 10;

  const state = {
    tileX: SPAWN_X,
    tileY: SPAWN_Y,
    pixelX: SPAWN_X * GameMap.TILE_SIZE,
    pixelY: SPAWN_Y * GameMap.TILE_SIZE,
    dir: 'up',
    frame: 0,
    moving: false,
    moveProgress: 0,
    targetTileX: SPAWN_X,
    targetTileY: SPAWN_Y,
    startPixelX: 0,
    startPixelY: 0,
    speed: 1,
    stepTimer: 0,
    alive: true,
    highestRow: SPAWN_Y,
  };

  const MOVE_DURATION = 10;

  function update() {
    if (!state.alive) return;

    if (state.moving) {
      state.moveProgress += state.speed;
      const t = Math.min(state.moveProgress / MOVE_DURATION, 1);
      state.pixelX = state.startPixelX + (state.targetTileX * GameMap.TILE_SIZE - state.startPixelX) * t;
      state.pixelY = state.startPixelY + (state.targetTileY * GameMap.TILE_SIZE - state.startPixelY) * t;

      state.stepTimer += state.speed;
      if (state.stepTimer >= 3) {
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

        if (state.tileY < state.highestRow) {
          state.highestRow = state.tileY;
        }
      }
      return;
    }

    let dx = 0, dy = 0, dir = state.dir;
    if (Input.isDown('ArrowUp'))         { dy = -1; dir = 'up'; }
    else if (Input.isDown('ArrowDown'))   { dy =  1; dir = 'down'; }
    else if (Input.isDown('ArrowLeft'))   { dx = -1; dir = 'left'; }
    else if (Input.isDown('ArrowRight'))  { dx =  1; dir = 'right'; }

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

  function getScore() {
    return Math.max(0, SPAWN_Y - state.highestRow);
  }

  function reset() {
    state.tileX = SPAWN_X;
    state.tileY = SPAWN_Y;
    state.pixelX = SPAWN_X * GameMap.TILE_SIZE;
    state.pixelY = SPAWN_Y * GameMap.TILE_SIZE;
    state.targetTileX = SPAWN_X;
    state.targetTileY = SPAWN_Y;
    state.dir = 'up';
    state.frame = 0;
    state.moving = false;
    state.moveProgress = 0;
    state.speed = 1;
    state.stepTimer = 0;
    state.alive = true;
    state.highestRow = SPAWN_Y;
  }

  return { state, update, getScore, reset, SPAWN_Y: SPAWN_Y };
})();
