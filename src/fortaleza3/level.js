/**
 * Nivel 2D lateral (Side-Scroller) tipo laberinto de 3 pisos.
 * Cuenta con una única ruta válida desde el inicio hasta la salida,
 * 11 escaleras obligatorias, 3 extensiones horizontales sin salida y
 * 5 cámaras trampa con escaleras falsas que llevan a muros cerrados.
 *
 * Dimensiones: 160 cols x 12 rows, TILE_SIZE = 48 -> 7680 x 576 px.
 */

export const TILE_SIZE = 48;
export const VIEW_WIDTH = 912;  // 19 tiles visibles
export const VIEW_HEIGHT = 576; // 12 tiles visibles en vertical

export const CORRIDOR_COLS = 160;
export const CORRIDOR_ROWS = 12;
export const CHUNK_COLS = 32; // 32 * 48 = 1536px por chunk (seguro para GPU móvil)

export const TILE_EMPTY = 0;
export const TILE_SOLID = 1;
export const TILE_LADDER = 2;
export const TILE_PLATFORM = 3;

const FLOOR_BANDS = {
  TOP: { rows: [1, 2, 3], floorRow: 4, balconyRow: 2 },
  MID: { rows: [5, 6, 7], floorRow: 8, balconyRow: 6 },
  BOT: { rows: [9, 10],   floorRow: 11, balconyRow: 10 },
};

// 12 cámaras principales en serie (3 con extensiones horizontales engañosas sin salida)
const PATH_SEGMENTS = [
  { floor: "MID", startCol: 1,   endCol: 15,  balconies: [[6, 8]] },
  { floor: "TOP", startCol: 11,  endCol: 29,  balconies: [[18, 21]] },
  { floor: "MID", startCol: 25,  endCol: 41,  balconies: [[31, 33]] },
  { floor: "BOT", startCol: 37,  endCol: 71,  balconies: [[43, 45], [61, 63]] },   // ext. falsa 56..71
  { floor: "TOP", startCol: 51,  endCol: 69,  balconies: [[58, 61]] },
  { floor: "MID", startCol: 65,  endCol: 81,  balconies: [[71, 73]] },
  { floor: "BOT", startCol: 77,  endCol: 94,  balconies: [[83, 85]] },
  { floor: "MID", startCol: 90,  endCol: 107, balconies: [[96, 99]] },
  { floor: "TOP", startCol: 103, endCol: 136, balconies: [[109, 112], [126, 129]] }, // ext. falsa 122..136 (>60%)
  { floor: "BOT", startCol: 117, endCol: 156, balconies: [[123, 125], [143, 146]] }, // ext. falsa 135..156 (>60%)
  { floor: "MID", startCol: 130, endCol: 145, balconies: [[136, 138]] },
  { floor: "TOP", startCol: 141, endCol: 158, balconies: [[147, 149]] },
];

// 11 columnas de escalera obligatorias que conectan seg[i] -> seg[i+1] (pozos de 2 pisos en cols 53 y 119)
export const MAIN_LADDER_COLS = [13, 27, 39, 53, 67, 79, 92, 105, 119, 132, 143];
export const LADDER_COLS = MAIN_LADDER_COLS;

// 5 cámaras trampa cerradas (aisladas en su propio piso con al menos 3 cols de roca sólida)
const DEAD_END_CHAMBERS = [
  { floor: "BOT", startCol: 8,   endCol: 28,  balconies: [[16, 18]] },   // Trampa 1 (inicio)
  { floor: "TOP", startCol: 33,  endCol: 47,  balconies: [[39, 41]] },   // Trampa 2 (zona media)
  { floor: "TOP", startCol: 73,  endCol: 96,  balconies: [[82, 85]] },   // Trampa 3 (gran ala superior falsa)
  { floor: "BOT", startCol: 98,  endCol: 113, balconies: [[104, 106]] }, // Trampa 4 (zona >60% bajo drenaje)
  { floor: "MID", startCol: 149, endCol: 157, balconies: [[154, 155]] }, // Trampa 5 (cripta cerrada bajo la salida)
];

// 5 escaleras falsas que conducen desde el camino principal hacia las cámaras trampa sin salida
const DEAD_END_LADDERS = [
  { col: 10,  fromFloor: "MID", toFloor: "BOT" },
  { col: 35,  fromFloor: "MID", toFloor: "TOP" },
  { col: 75,  fromFloor: "MID", toFloor: "TOP" },
  { col: 100, fromFloor: "MID", toFloor: "BOT" },
  { col: 152, fromFloor: "BOT", toFloor: "MID" },
];

export const DEAD_END_LADDER_COLS = DEAD_END_LADDERS.map((l) => l.col);

function carveChamber(grid, chamber) {
  const band = FLOOR_BANDS[chamber.floor];
  for (let ri = 0; ri < band.rows.length; ri++) {
    const r = band.rows[ri];
    for (let c = chamber.startCol; c <= chamber.endCol; c++) {
      grid[r][c] = TILE_EMPTY;
    }
  }
  const balconies = chamber.balconies || [];
  for (let i = 0; i < balconies.length; i++) {
    const [bStart, bEnd] = balconies[i];
    for (let c = bStart; c <= bEnd; c++) {
      grid[band.balconyRow][c] = TILE_PLATFORM;
    }
  }
}

function carveLadder(grid, ladders, col, fromFloorKey, toFloorKey) {
  const fromFloor = FLOOR_BANDS[fromFloorKey].floorRow;
  const toFloor = FLOOR_BANDS[toFloorKey].floorRow;
  const topRow = Math.min(fromFloor, toFloor);
  const botRow = Math.max(fromFloor, toFloor) - 1;

  for (let r = topRow; r <= botRow; r++) {
    grid[r][col] = TILE_LADDER;
    ladders.push({
      col,
      row: r,
      x: col * TILE_SIZE,
      y: r * TILE_SIZE,
      w: TILE_SIZE,
      h: TILE_SIZE,
    });
  }
}

export function buildSideLevel() {
  const rows = CORRIDOR_ROWS;
  const cols = CORRIDOR_COLS;
  const width = cols * TILE_SIZE;
  const height = rows * TILE_SIZE;

  // Todo inicia como roca sólida sellada: solo se tallan el camino correcto y sus callejones sin salida
  const grid = Array.from({ length: rows }, () => Array(cols).fill(TILE_SOLID));
  const ladders = [];
  const platforms = [];
  const spawnPoints = [];

  // 1. Tallar cámaras principales y cámaras trampa cerradas
  for (let i = 0; i < PATH_SEGMENTS.length; i++) {
    carveChamber(grid, PATH_SEGMENTS[i]);
  }
  for (let i = 0; i < DEAD_END_CHAMBERS.length; i++) {
    carveChamber(grid, DEAD_END_CHAMBERS[i]);
  }

  // 2. Tallar las 11 escaleras obligatorias del camino correcto y las 5 escaleras falsas
  for (let i = 0; i < MAIN_LADDER_COLS.length; i++) {
    carveLadder(
      grid,
      ladders,
      MAIN_LADDER_COLS[i],
      PATH_SEGMENTS[i].floor,
      PATH_SEGMENTS[i + 1].floor
    );
  }
  for (let i = 0; i < DEAD_END_LADDERS.length; i++) {
    const dl = DEAD_END_LADDERS[i];
    carveLadder(grid, ladders, dl.col, dl.fromFloor, dl.toFloor);
  }

  // 3. Fusionar celdas de plataforma adyacentes por fila para balcones continuos y colisión rápida
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      if (grid[r][c] === TILE_PLATFORM) {
        const startC = c;
        while (c < cols && grid[r][c] === TILE_PLATFORM) c++;
        const count = c - startC;
        platforms.push({
          col: startC,
          endCol: c - 1,
          count,
          row: r,
          x: startC * TILE_SIZE,
          y: r * TILE_SIZE + 26,
          w: count * TILE_SIZE,
          h: 12,
        });
      } else {
        c++;
      }
    }
  }

  const startPos = { x: (2 + 0.5) * TILE_SIZE, y: 8 * TILE_SIZE - 22 };
  const exitPos = { x: (155 + 0.5) * TILE_SIZE, y: 4 * TILE_SIZE };

  // 4. Puntos de aparición de sombras en los 3 pisos (incluye callejones y cámaras trampa)
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 10; c <= cols - 3; c++) {
      if (grid[r][c] === TILE_EMPTY) {
        const x = (c + 0.5) * TILE_SIZE;
        const y = (r + 0.5) * TILE_SIZE;
        if (Math.hypot(x - exitPos.x, y - (exitPos.y - 46)) > 140) {
          spawnPoints.push({ x, y });
        }
      }
    }
  }

  // 5. Fusionar bloques sólidos adyacentes por fila para colisiones AABB rápidas
  const walls = [];
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      if (grid[r][c] === TILE_SOLID) {
        const startC = c;
        while (c < cols && grid[r][c] === TILE_SOLID) c++;
        walls.push({
          x: startC * TILE_SIZE,
          y: r * TILE_SIZE,
          w: (c - startC) * TILE_SIZE,
          h: TILE_SIZE,
        });
      } else {
        c++;
      }
    }
  }

  const segments = extractExposedSegments(grid, cols, rows);
  const corners = extractExposedCorners(segments);

  return {
    variantIndex: 0,
    totalVariants: 1,
    cols,
    rows,
    width,
    height,
    grid,
    walls,
    ladders,
    platforms,
    ladderCols: MAIN_LADDER_COLS,
    mainLadderCols: MAIN_LADDER_COLS,
    deadEndLadderCols: DEAD_END_LADDER_COLS,
    segments,
    corners,
    startPos,
    exitPos,
    spawnPoints,
  };
}

function extractExposedSegments(grid, cols, rows) {
  const segs = [];

  for (let r = 0; r < rows; r++) {
    if (r > 0) {
      let c = 0;
      while (c < cols) {
        if (grid[r][c] === TILE_SOLID && grid[r - 1][c] !== TILE_SOLID) {
          const s = c;
          while (c < cols && grid[r][c] === TILE_SOLID && grid[r - 1][c] !== TILE_SOLID) c++;
          segs.push([s * TILE_SIZE, r * TILE_SIZE, c * TILE_SIZE, r * TILE_SIZE]);
        } else {
          c++;
        }
      }
    }
    if (r < rows - 1) {
      let c = 0;
      while (c < cols) {
        if (grid[r][c] === TILE_SOLID && grid[r + 1][c] !== TILE_SOLID) {
          const s = c;
          while (c < cols && grid[r][c] === TILE_SOLID && grid[r + 1][c] !== TILE_SOLID) c++;
          segs.push([s * TILE_SIZE, (r + 1) * TILE_SIZE, c * TILE_SIZE, (r + 1) * TILE_SIZE]);
        } else {
          c++;
        }
      }
    }
  }

  for (let c = 0; c < cols; c++) {
    if (c > 0) {
      let r = 0;
      while (r < rows) {
        if (grid[r][c] === TILE_SOLID && grid[r][c - 1] !== TILE_SOLID) {
          const s = r;
          while (r < rows && grid[r][c] === TILE_SOLID && grid[r][c - 1] !== TILE_SOLID) r++;
          segs.push([c * TILE_SIZE, s * TILE_SIZE, c * TILE_SIZE, r * TILE_SIZE]);
        } else {
          r++;
        }
      }
    }
    if (c < cols - 1) {
      let r = 0;
      while (r < rows) {
        if (grid[r][c] === TILE_SOLID && grid[r][c + 1] !== TILE_SOLID) {
          const s = r;
          while (r < rows && grid[r][c] === TILE_SOLID && grid[r][c + 1] !== TILE_SOLID) r++;
          segs.push([(c + 1) * TILE_SIZE, s * TILE_SIZE, (c + 1) * TILE_SIZE, r * TILE_SIZE]);
        } else {
          r++;
        }
      }
    }
  }

  return segs;
}

function extractExposedCorners(segments) {
  const seen = new Set();
  const corners = [];
  for (const s of segments) {
    const k1 = `${s[0]},${s[1]}`;
    if (!seen.has(k1)) {
      seen.add(k1);
      corners.push([s[0], s[1]]);
    }
    const k2 = `${s[2]},${s[3]}`;
    if (!seen.has(k2)) {
      seen.add(k2);
      corners.push([s[2], s[3]]);
    }
  }
  return corners;
}

/**
 * Pre-renderiza el laberinto de 3 pisos en chunks horizontales
 * (<= 1536 px por textura) para evitar exceder límites de GPU en dispositivos móviles.
 */
export function renderSideLevelToCanvas(level, assets = null) {
  const bgWall = assets?.bgWall || null;
  const tiles = assets?.tiles || null;
  const floorImgs = tiles?.floors?.filter(Boolean) || [];
  const wallImgs = tiles?.walls?.filter(Boolean) || [];
  const chunkWidth = CHUNK_COLS * TILE_SIZE;
  const chunks = [];

  for (let startCol = 0; startCol < level.cols; startCol += CHUNK_COLS) {
    const endCol = Math.min(level.cols, startCol + CHUNK_COLS);
    const chunkX = startCol * TILE_SIZE;
    const chunkW = (endCol - startCol) * TILE_SIZE;

    const off = document.createElement("canvas");
    off.width = chunkW;
    off.height = level.height;
    const ctx = off.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = "#0b0e1a";
    ctx.fillRect(0, 0, chunkW, level.height);

    ctx.save();
    ctx.translate(-chunkX, 0);

    // 1. Paredes de fondo subterráneas alineadas a coordenadas de mundo (sin cortes entre chunks)
    if (bgWall && bgWall.naturalWidth > 0) {
      const tileW = 688;
      const tileH = 384;
      const firstBgX = Math.floor(chunkX / tileW) * tileW;
      for (let y = TILE_SIZE - tileH; y < level.height; y += tileH) {
        for (let x = firstBgX; x < chunkX + chunkW; x += tileW) {
          ctx.drawImage(bgWall, x, y, tileW, tileH);
        }
      }
      ctx.fillStyle = "rgba(5, 7, 16, 0.30)";
      ctx.fillRect(chunkX, 0, chunkW, level.height);
    } else {
      for (let r = 0; r < level.rows; r++) {
        for (let c = startCol; c < endCol; c++) {
          if (level.grid[r][c] === TILE_SOLID) continue;
          const x = c * TILE_SIZE;
          const y = r * TILE_SIZE;
          ctx.fillStyle = (r + c) % 2 === 0 ? "#14192c" : "#121728";
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = "#0c101d";
          ctx.fillRect(x, y + 23, TILE_SIZE, 2);
          ctx.fillRect(x, y + 46, TILE_SIZE, 2);
          const offX = (r % 2) * 16;
          ctx.fillRect(x + ((offX + 12) % TILE_SIZE), y, 2, 23);
          ctx.fillRect(x + ((offX + 36) % TILE_SIZE), y + 24, 2, 22);

          if (c % 4 === 2) {
            ctx.fillStyle = "rgba(44, 53, 84, 0.25)";
            ctx.fillRect(x + 18, y, 12, TILE_SIZE);
          }
        }
      }
    }

    // 2. Bloques sólidos (suelos con losa superior, muros y techos de piedra)
    for (let r = 0; r < level.rows; r++) {
      for (let c = startCol; c < endCol; c++) {
        if (level.grid[r][c] !== TILE_SOLID) continue;
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;

        const openTop = r > 0 && level.grid[r - 1][c] !== TILE_SOLID;
        const openBottom = r < level.rows - 1 && level.grid[r + 1][c] !== TILE_SOLID;
        const openLeft = c > 0 && level.grid[r][c - 1] !== TILE_SOLID;
        const openRight = c < level.cols - 1 && level.grid[r][c + 1] !== TILE_SOLID;

        if (openTop && floorImgs.length > 0) {
          const img = floorImgs[(r * 31 + c * 17) % floorImgs.length];
          ctx.drawImage(img, x, y, TILE_SIZE, TILE_SIZE);
        } else if (wallImgs.length > 0) {
          const img = wallImgs[(r * 19 + c * 29) % wallImgs.length];
          ctx.drawImage(img, x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = "#222942";
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = "#191f34";
          ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          ctx.fillStyle = "#2c3554";
          ctx.fillRect(x + 4, y + 6, 18, 12);
          ctx.fillRect(x + 26, y + 6, 18, 12);
          ctx.fillRect(x + 4, y + 24, 12, 16);
          ctx.fillRect(x + 20, y + 24, 24, 16);
          if (openTop) {
            ctx.fillStyle = "#4b5a87";
            ctx.fillRect(x, y, TILE_SIZE, 5);
            ctx.fillStyle = "#6274ab";
            ctx.fillRect(x + 2, y, TILE_SIZE - 4, 2);
          }
        }

        // Sombras arquitectónicas sutiles en bordes expuestos para contraste
        ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
        if (openBottom) ctx.fillRect(x, y + TILE_SIZE - 4, TILE_SIZE, 4);
        if (openLeft) ctx.fillRect(x, y, 3, TILE_SIZE);
        if (openRight) ctx.fillRect(x + TILE_SIZE - 3, y, 3, TILE_SIZE);
      }
    }

    // 3. Plataformas intermedias (balcón de madera con ménsulas de hierro)
    for (let i = 0; i < level.platforms.length; i++) {
      const p = level.platforms[i];
      if (p.x + p.w <= chunkX || p.x >= chunkX + chunkW) continue;

      if (tiles?.balconLeft && tiles?.balconMid && tiles?.balconRight) {
        for (let k = 0; k < p.count; k++) {
          let img = tiles.balconMid;
          if (p.count > 1 && k === 0) img = tiles.balconLeft;
          else if (p.count > 1 && k === p.count - 1) img = tiles.balconRight;
          ctx.drawImage(img, p.x + k * TILE_SIZE, p.y - 1, TILE_SIZE, 37);
        }
        continue;
      }

      ctx.fillStyle = "#5c4028";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "#8c623d";
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.fillStyle = "#2e1f14";
      ctx.fillRect(p.x, p.y + p.h - 2, p.w, 2);
      ctx.fillStyle = "#3c291a";
      ctx.fillRect(p.x + 6, p.y + p.h, 4, 6);
      ctx.fillRect(p.x + p.w - 10, p.y + p.h, 4, 6);
    }

    // 4. Escaleras verticales (base con botas de hierro sobre suelo sólido)
    for (let i = 0; i < level.ladders.length; i++) {
      const l = level.ladders[i];
      if (l.col < startCol || l.col >= endCol) continue;

      if (tiles?.ladderMid && tiles?.ladderBot) {
        const restsOnSolid = l.row < level.rows - 1 && level.grid[l.row + 1][l.col] === TILE_SOLID;
        const img = restsOnSolid ? tiles.ladderBot : tiles.ladderMid;
        ctx.drawImage(img, l.x + 2, l.y, 44, TILE_SIZE);
        continue;
      }

      const leftRail = l.x + 11;
      const rightRail = l.x + l.w - 15;

      ctx.fillStyle = "#4a321f";
      ctx.fillRect(leftRail, l.y, 4, l.h);
      ctx.fillRect(rightRail, l.y, 4, l.h);
      ctx.fillStyle = "#785334";
      ctx.fillRect(leftRail, l.y, 2, l.h);
      ctx.fillRect(rightRail, l.y, 2, l.h);

      for (let k = 0; k < 4; k++) {
        const ry = l.y + 5 + k * 12;
        ctx.fillStyle = "#6b4a2e";
        ctx.fillRect(leftRail + 3, ry, rightRail - leftRail - 2, 4);
        ctx.fillStyle = "#996d46";
        ctx.fillRect(leftRail + 3, ry, rightRail - leftRail - 2, 2);
      }
    }

    ctx.restore();

    chunks.push({
      canvas: off,
      x: chunkX,
      width: chunkW,
    });
  }

  return {
    chunks,
    chunkWidth,
    width: level.width,
    height: level.height,
  };
}

/** Dibuja solo los chunks visibles en cámara (compatible con un canvas único si se pasa directamente). */
export function drawSideLevel(ctx, levelCache, cameraX, viewWidth) {
  if (!levelCache) return;
  if (!Array.isArray(levelCache.chunks)) {
    ctx.drawImage(levelCache, 0, 0);
    return;
  }

  const minX = cameraX - TILE_SIZE;
  const maxX = cameraX + viewWidth + TILE_SIZE;
  for (let i = 0; i < levelCache.chunks.length; i++) {
    const chunk = levelCache.chunks[i];
    if (chunk.x + chunk.width < minX || chunk.x > maxX) continue;
    ctx.drawImage(chunk.canvas, chunk.x, 0);
  }
}
