const GameMap = (() => {
  const COLS = 80;
  const ROWS = 80;
  const TILE_SIZE = 16;
  const HALF = 40; // zone boundary

  // Zone palettes: [primary, secondary]
  const ZONES = {
    lobby:  { name: 'LOBBY',  primary: '#111111', secondary: '#eeeeee' },
    forest: { name: 'FOREST', primary: '#1a472a', secondary: '#d4eacc' },
    desert: { name: 'DESERT', primary: '#8b6914', secondary: '#f5e6c8' },
    snow:   { name: 'SNOW',   primary: '#1a3a5c', secondary: '#dce8f0' },
  };

  function getZone(tx, ty) {
    if (tx < HALF && ty < HALF) return 'forest';
    if (tx >= HALF && ty < HALF) return 'snow';
    if (tx < HALF && ty >= HALF) return 'lobby';
    return 'desert';
  }

  function getPalette(zone) {
    return ZONES[zone];
  }

  // Seeded PRNG for reproducible map
  function mulberry32(a) {
    return function() {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function buildMap() {
    const rng = mulberry32(42);
    const grid = [];
    for (let y = 0; y < ROWS; y++) {
      grid[y] = [];
      for (let x = 0; x < COLS; x++) {
        grid[y][x] = generateTile(x, y, rng);
      }
    }
    carvePaths(grid);
    placeStructures(grid);
    return grid;
  }

  function generateTile(x, y, rng) {
    const zone = getZone(x, y);
    const r = rng();

    // Border walls
    if (x === 0 || x === COLS - 1 || y === 0 || y === ROWS - 1) {
      if (zone === 'forest') return 1;  // tree border
      if (zone === 'snow')   return 9;  // snow tree border
      if (zone === 'desert') return 2;  // rock border
      return 11; // fence border for lobby
    }

    switch (zone) {
      case 'forest':
        if (r < 0.15) return 1;   // tree
        if (r < 0.18) return 12;  // flower grass
        if (r < 0.20) return 2;   // rock
        return 0; // grass

      case 'snow':
        if (r < 0.12) return 9;   // snow tree
        if (r < 0.15) return 2;   // rock
        if (r < 0.18) return 10;  // ice patch
        return 6; // snow ground

      case 'desert':
        if (r < 0.08) return 7;   // cactus
        if (r < 0.12) return 2;   // rock
        return 5; // sand

      case 'lobby':
        if (r < 0.05) return 11;  // fence
        if (r < 0.07) return 2;   // rock
        return 4; // path/floor
    }
    return 0;
  }

  function carvePaths(grid) {
    // Horizontal corridor at y=HALF (zone boundary)
    for (let x = 1; x < COLS - 1; x++) {
      const ty = HALF;
      const zone = getZone(x, ty);
      const base = (zone === 'desert' || zone === 'lobby') ? 4 : 0;
      grid[ty - 1][x] = zone === 'snow' || zone === 'forest' ? 0 : base;
      grid[ty][x]     = 4;
      grid[ty + 1][x] = getZone(x, ty + 1) === 'desert' ? 5 : 4;
    }

    // Vertical corridor at x=HALF (zone boundary)
    for (let y = 1; y < ROWS - 1; y++) {
      const tx = HALF;
      const zone = getZone(tx, y);
      const base = zone === 'snow' ? 6 : zone === 'desert' ? 5 : 4;
      grid[y][tx - 1] = getZone(tx - 1, y) === 'forest' ? 0 : 4;
      grid[y][tx]     = 4;
      grid[y][tx + 1] = base;
    }

    // Cross-roads clearing at center
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        grid[HALF + dy][HALF + dx] = 4;
      }
    }

    // Paths radiating into each zone
    // Forest: path from center going NW
    for (let i = 3; i < 20; i++) {
      const px = HALF - i;
      const py = HALF - i;
      if (px > 0 && py > 0) {
        grid[py][px] = 0;
        grid[py][px + 1] = 0;
        grid[py + 1][px] = 0;
      }
    }

    // Lobby: clear area around spawn
    const spawnX = 20, spawnY = 60;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        if (spawnY + dy > 0 && spawnY + dy < ROWS - 1 &&
            spawnX + dx > 0 && spawnX + dx < COLS - 1) {
          grid[spawnY + dy][spawnX + dx] = 4;
        }
      }
    }

    // Lobby path from spawn to center
    for (let x = 24; x < HALF; x++) {
      grid[60][x] = 4;
      grid[59][x] = 4;
    }
    for (let y = 42; y < 60; y++) {
      grid[y][HALF - 1] = 4;
      grid[y][HALF - 2] = 4;
    }

    // Desert: path from center going SE
    for (let i = 3; i < 18; i++) {
      const px = HALF + i;
      const py = HALF + i;
      if (px < COLS - 1 && py < ROWS - 1) {
        grid[py][px] = 5;
        grid[py][px + 1] = 5;
      }
    }

    // Snow: path from center going NE
    for (let i = 3; i < 18; i++) {
      const px = HALF + i;
      const py = HALF - i;
      if (px < COLS - 1 && py > 0) {
        grid[py][px] = 6;
        grid[py][px + 1] = 6;
      }
    }
  }

  function placeStructures(grid) {
    // Lobby houses
    grid[55][10] = 8;
    grid[55][14] = 8;
    grid[50][10] = 8;
    grid[50][14] = 8;
    grid[62][30] = 13; // sign

    // Forest water pond
    for (let dy = 0; dy < 4; dy++) {
      for (let dx = 0; dx < 5; dx++) {
        grid[15 + dy][10 + dx] = 3;
      }
    }

    // Snow frozen lake
    for (let dy = 0; dy < 5; dy++) {
      for (let dx = 0; dx < 6; dx++) {
        grid[12 + dy][55 + dx] = 10;
      }
    }
    // Surround lake with rocks
    for (let dx = -1; dx <= 6; dx++) {
      if (55 + dx > 0 && 55 + dx < COLS - 1) {
        grid[11][55 + dx] = 2;
        grid[17][55 + dx] = 2;
      }
    }

    // Desert oasis (small water)
    grid[65][60] = 3;
    grid[65][61] = 3;
    grid[66][60] = 3;
    grid[66][61] = 3;

    // Signs at zone entrances
    grid[HALF + 1][HALF - 5] = 13;
    grid[HALF - 1][HALF + 5] = 13;
  }

  function isSolid(tx, ty) {
    if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return true;
    const tileId = grid[ty][tx];
    return Sprites.TILES[tileId]?.solid ?? true;
  }

  const grid = buildMap();

  return {
    COLS, ROWS, TILE_SIZE, HALF,
    ZONES, grid,
    getZone, getPalette, isSolid,
  };
})();
