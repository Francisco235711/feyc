/**
 * Niveles 2D laterales (Side-Scroller) de múltiples pisos con bifurcaciones,
 * plataformas, pasillos superiores/medios/inferiores, escaleras y puerta de salida.
 *
 * Leyenda ASCII (48 cols x 12 rows, TILE_SIZE = 48 -> 2304 x 576):
 *  '#' = Muro / suelo / techo sólido (bloquea paso y proyecta sombras)
 *  'H' = Escalera vertical (subir/bajar con W/S o ↑/↓; deja pasar la luz por el hueco)
 *  '-' = Plataforma intermedia (se puede subir desde abajo o bajar con S/↓)
 *  '.' = Pasillo / aire
 *  'S' = Inicio del guerrero
 *  'E' = Puerta de salida
 */

export const TILE_SIZE = 48;
export const VIEW_WIDTH = 912;  // 19 tiles visibles
export const VIEW_HEIGHT = 576; // 12 tiles (todos los pisos visibles en vertical)

const LAYOUTS = [
  // Recorrido A: bifurcaciones superior/media/inferior con salida en piso medio derecho
  [
    "################################################",
    "#........................#.....................#",
    "#.........---............#.......---...........#",
    "#........................#.....................#",
    "#####H############H#########H##########H########",
    "#....H........#...H......#..H........#.H.......#",
    "#....H...---..#...H......#..H..---...#.H.......#",
    "#.S..H........#...H.........H........#.H....E..#",
    "##########H###########H###########H####H########",
    "#.........H...........H.......#...H....H.......#",
    "#...---...H....---....H.......#...H....H..---..#",
    "################################################",
  ],
  // Recorrido B: cámaras alternas y salida en el piso superior derecho
  [
    "################################################",
    "#..............#...................#...........#",
    "#.....---......#......---..........#...........#",
    "#..............#...................#........E..#",
    "######H#############H##########H##########H#####",
    "#.....H....#........H..........H....#.....H....#",
    "#.....H....#..---...H...###....H....#..--.H....#",
    "#.S...H....#........H..........H....#.....H....#",
    "###########H#############H##########H###########",
    "#..........H.............H..........H..........#",
    "#....---...H.............H....---...H..........#",
    "################################################",
  ],
];

export const TILE_EMPTY = 0;
export const TILE_SOLID = 1;
export const TILE_LADDER = 2;
export const TILE_PLATFORM = 3;

export function buildSideLevel(variantIndex = 0) {
  const raw = LAYOUTS[variantIndex % LAYOUTS.length];
  const rows = raw.length;
  const cols = raw[0].length;
  const width = cols * TILE_SIZE;
  const height = rows * TILE_SIZE;

  const grid = Array.from({ length: rows }, () => Array(cols).fill(TILE_EMPTY));
  let startPos = { x: 2.5 * TILE_SIZE, y: 7.5 * TILE_SIZE };
  let exitPos = { x: (cols - 4) * TILE_SIZE, y: 8 * TILE_SIZE };
  const ladders = [];
  const platforms = [];
  const spawnPoints = [];

  for (let r = 0; r < rows; r++) {
    const line = raw[r];
    for (let c = 0; c < cols; c++) {
      const ch = line[c];
      if (ch === "#") {
        grid[r][c] = TILE_SOLID;
      } else if (ch === "H") {
        grid[r][c] = TILE_LADDER;
        ladders.push({
          col: c,
          row: r,
          x: c * TILE_SIZE,
          y: r * TILE_SIZE,
          w: TILE_SIZE,
          h: TILE_SIZE,
        });
      } else if (ch === "-") {
        grid[r][c] = TILE_PLATFORM;
        platforms.push({
          col: c,
          row: r,
          x: c * TILE_SIZE,
          y: r * TILE_SIZE + 8,
          w: TILE_SIZE,
          h: 10,
        });
      } else if (ch === "S") {
        startPos = { x: (c + 0.5) * TILE_SIZE, y: (r + 1) * TILE_SIZE - 16 };
      } else if (ch === "E") {
        exitPos = { x: (c + 0.5) * TILE_SIZE, y: (r + 1) * TILE_SIZE };
      }
    }
  }

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 8; c < cols - 2; c++) {
      if (grid[r][c] !== TILE_SOLID) {
        const x = (c + 0.5) * TILE_SIZE;
        const y = (r + 0.5) * TILE_SIZE;
        if (Math.hypot(x - exitPos.x, y - (exitPos.y - 24)) > 96) {
          spawnPoints.push({ x, y });
        }
      }
    }
  }

  // Fusionar bloques sólidos adyacentes por fila para colisiones AABB rápidas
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
    variantIndex: variantIndex % LAYOUTS.length,
    totalVariants: LAYOUTS.length,
    cols,
    rows,
    width,
    height,
    grid,
    walls,
    ladders,
    platforms,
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
 * Pre-renderiza el escenario lateral completo (muro de fondo, bloques sólidos,
 * plataformas y escaleras) en un canvas caché. Preparado para `tileSprites` PNG.
 */
export function renderSideLevelToCanvas(level, tileSprites = null) {
  const off = document.createElement("canvas");
  off.width = level.width;
  off.height = level.height;
  const ctx = off.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = "#101423";
  ctx.fillRect(0, 0, level.width, level.height);

  // 1. Paredes de fondo subterráneas
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      if (level.grid[r][c] === TILE_SOLID) continue;
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;

      if (tileSprites?.bgWall) {
        ctx.drawImage(tileSprites.bgWall, x, y, TILE_SIZE, TILE_SIZE);
      } else {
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

  // 2. Bloques sólidos (suelos, techos y tabiques)
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      if (level.grid[r][c] !== TILE_SOLID) continue;
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;

      if (tileSprites?.solid) {
        ctx.drawImage(tileSprites.solid, x, y, TILE_SIZE, TILE_SIZE);
        continue;
      }

      const openTop = r > 0 && level.grid[r - 1][c] !== TILE_SOLID;
      const openBottom = r < level.rows - 1 && level.grid[r + 1][c] !== TILE_SOLID;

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
      if (openBottom) {
        ctx.fillStyle = "#0b0e18";
        ctx.fillRect(x, y + TILE_SIZE - 4, TILE_SIZE, 4);
      }

      ctx.strokeStyle = "#0a0d17";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
    }
  }

  // 3. Plataformas intermedias
  for (const p of level.platforms) {
    if (tileSprites?.platform) {
      ctx.drawImage(tileSprites.platform, p.x, p.y, p.w, p.h);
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

  // 4. Escaleras verticales
  for (const l of level.ladders) {
    if (tileSprites?.ladder) {
      ctx.drawImage(tileSprites.ladder, l.x, l.y, l.w, l.h);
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

    for (let i = 0; i < 4; i++) {
      const ry = l.y + 5 + i * 12;
      ctx.fillStyle = "#6b4a2e";
      ctx.fillRect(leftRail + 3, ry, rightRail - leftRail - 2, 4);
      ctx.fillStyle = "#996d46";
      ctx.fillRect(leftRail + 3, ry, rightRail - leftRail - 2, 2);
    }
  }

  return off;
}
