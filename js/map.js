const GameMap = (() => {
  const COLS = 20;
  const TILE_SIZE = 16;
  const BIOME_HEIGHT = 250;

  const BIOMES = [
    { name: 'INICIO',  primary: '#111111', secondary: '#eeeeee', ground: 4, obstacles: [2, 11, 13], obsDensity: 0.08 },
    { name: 'BOSQUE',  primary: '#1a472a', secondary: '#d4eacc', ground: 0, obstacles: [1, 2, 12],  obsDensity: 0.13 },
    { name: 'DESIERTO',primary: '#8b6914', secondary: '#f5e6c8', ground: 5, obstacles: [7, 2],      obsDensity: 0.10 },
    { name: 'NIEVE',   primary: '#1a3a5c', secondary: '#dce8f0', ground: 6, obstacles: [9, 2, 10],  obsDensity: 0.11 },
    { name: 'VOLC\u00c1N', primary: '#9e2a0a', secondary: '#f5d6c0', ground: 5, obstacles: [2, 3],      obsDensity: 0.12 },
    { name: 'OC\u00c9ANO',  primary: '#2878a8', secondary: '#d8f0ff', ground: 10,obstacles: [14, 2],     obsDensity: 0.10, invertPlayer: true },
  ];

  const rows = {};
  let biomeMap = {};
  let rngState = 12345;

  function seededRandom() {
    rngState = (rngState * 1664525 + 1013904223) & 0xFFFFFFFF;
    return (rngState >>> 0) / 4294967296;
  }

  function seedForRow(y) {
    // Offset to avoid sign issues; each row gets a unique seed
    rngState = ((y + 1000000) * 2654435761) & 0xFFFFFFFF;
  }

  function getBiome(row) {
    // Biome index: rows 0..249 = index 0 (lobby), rows -250..-1 = index -1, etc.
    const biomeIndex = row >= 0 ? Math.floor(row / BIOME_HEIGHT) : -Math.ceil((-row) / BIOME_HEIGHT);
    if (biomeMap[biomeIndex] !== undefined) return BIOMES[biomeMap[biomeIndex]];
    if (biomeIndex === 0) {
      biomeMap[biomeIndex] = 0;
    } else {
      // Use absolute value for hashing to get deterministic biome
      const absIdx = Math.abs(biomeIndex);
      const s = (absIdx * 7919 + 31) & 0xFFFFFFFF;
      biomeMap[biomeIndex] = 1 + (s >>> 0) % (BIOMES.length - 1);
    }
    return BIOMES[biomeMap[biomeIndex]];
  }

  function getBiomeName(row) {
    return getBiome(row).name;
  }

  function getPalette(row) {
    return getBiome(row);
  }

  function getRow(y) {
    if (rows[y]) return rows[y];

    const biome = getBiome(y);
    const row = new Array(COLS);
    seedForRow(y);

    for (let x = 0; x < COLS; x++) {
      const r = seededRandom();
      // Walls on left/right edges
      if (x === 0 || x === COLS - 1) {
        row[x] = biome.obstacles[0];
      } else if (r < biome.obsDensity) {
        const oi = Math.floor(seededRandom() * biome.obstacles.length);
        row[x] = biome.obstacles[oi];
      } else {
        row[x] = biome.ground;
      }
    }

    // Ensure at least one walkable path through each row
    let hasPath = false;
    for (let x = 1; x < COLS - 1; x++) {
      const tile = Sprites.TILES[row[x]];
      if (!tile || !tile.solid) { hasPath = true; break; }
    }
    if (!hasPath) {
      const clearX = 1 + Math.floor(seededRandom() * (COLS - 4)) + 1;
      for (let dx = 0; dx < 3; dx++) {
        if (clearX + dx < COLS - 1) row[clearX + dx] = biome.ground;
      }
    }

    rows[y] = row;
    return row;
  }

  function isSolid(tx, ty) {
    if (tx < 0 || tx >= COLS) return true;
    const row = getRow(ty);
    const tileId = row[tx];
    return Sprites.TILES[tileId]?.solid ?? true;
  }

  function reset() {
    for (const k in rows) delete rows[k];
    for (const k in biomeMap) delete biomeMap[k];
  }

  function pruneRows(playerY, buffer) {
    for (const k in rows) {
      const y = parseInt(k);
      if (y > playerY + buffer || y < playerY - buffer) {
        delete rows[k];
      }
    }
  }

  return {
    COLS, TILE_SIZE, BIOME_HEIGHT, BIOMES,
    getRow, getBiome, getBiomeName, getPalette, isSolid,
    reset, pruneRows,
  };
})();
