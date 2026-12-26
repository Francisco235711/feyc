/**
 * Entidades para 2D Side-Scroller (Fortaleza 3):
 * - Guerrero con movimiento horizontal, gravedad, salto, escaleras y lámpara 360°.
 * - Sombras acechantes lentas y silenciosas que flotan entre desniveles:
 *   al iluminarlas directamente se frenan en seco, muestran su animación de
 *   desvanecimiento y se disipan; si se aparta la luz, reanudan el acecho lento.
 * - Normalización exacta de escala y pivotes por estado para evitar saltos o deformaciones.
 */

import { isPointInLightCone, hasLineOfSight, castRay } from "./geometry";
import { LIGHTING_CONFIG, getEffectiveLighting } from "./lighting";
import { TILE_SIZE, TILE_SOLID, TILE_LADDER } from "./level";

const MOVE_SPEED = 152;       // px/s horizontal
const CLIMB_SPEED = 122;      // px/s en escaleras
const GRAVITY = 880;          // px/s²
const MAX_FALL_SPEED = 420;   // px/s
const JUMP_VY = -365;         // salto calibrado (~75.7px -> alcanza balcones a 70px)
export const FALL_DURATION = 1.05; // s de caída tras ser tocado en la oscuridad

// Parámetros pausados y tensos de enemigos
const SHADOW_INITIAL_COUNT = 3;
const SHADOW_MAX_ACTIVE = 5;
const SHADOW_SPAWN_INTERVAL = 8.5; // segundos entre nuevas apariciones lejanas
const SHADOW_DESPAWN_DIST = 1050;  // reciclar sombras dejadas muy atrás en el corredor extenso
const SHADOW_MIN_SPEED = 34;       // acecho lento y constante
const SHADOW_MAX_SPEED = 48;
const EXPOSURE_RATE = 0.88;         // ~1.15s de luz fija para desvanecerla por completo
const RECOVERY_RATE = 0.34;         // si apartas la lámpara, se recompone lentamente

const HALF_W = 11;
const HALF_H = 22;

// Dimensiones visuales objetivo (proporción real preservada en cada frame)
export const WARRIOR_DRAW_H = 62;
export const SHADOW_DRAW_H = 60;
export const PORTAL_DRAW_H = 96;

export const WARRIOR_METRICS = {
  idle: { bodyH: 646, anchorX: 0.45, footRatio: 688 / 702, fps: 6, flip: true },
  walk: { bodyH: 383, anchorX: 0.46, footRatio: 405 / 418, fps: 11, flip: true },
  climb: { bodyH: 555, anchorX: 0.5, footRatio: 636 / 650, fps: 7, flip: false },
  fall: { bodyH: 372, anchorX: 0.45, footRatio: 427 / 440, fps: 6, flip: true },
};

export const SHADOW_METRICS = {
  stalk: { bodyH: 315, anchorX: 0.54, anchorY: 0.6, fps: 7 },
  vanish: { bodyH: 695, anchorX: 265 / 865, anchorY: 748 / 1116 },
};

/* ============================================================
   HELPERS DE GRILLA LATERAL Y ORIGEN DE LA LINTERNA
   ============================================================ */
function getTile(level, col, row) {
  if (col < 0 || col >= level.cols || row < 0 || row >= level.rows) return TILE_SOLID;
  return level.grid[row][col];
}

function isOnLadder(level, x, y) {
  const col = Math.floor(x / TILE_SIZE);
  const rowTop = Math.floor((y - HALF_H + 8) / TILE_SIZE);
  const rowMid = Math.floor(y / TILE_SIZE);
  const rowFeet = Math.floor((y + HALF_H - 2) / TILE_SIZE);
  return (
    getTile(level, col, rowTop) === TILE_LADDER ||
    getTile(level, col, rowMid) === TILE_LADDER ||
    getTile(level, col, rowFeet) === TILE_LADDER
  );
}

function isLadderBelowFeet(level, x, y) {
  const col = Math.floor(x / TILE_SIZE);
  const rowBelow = Math.floor((y + HALF_H + 4) / TILE_SIZE);
  return getTile(level, col, rowBelow) === TILE_LADDER;
}

/**
 * Calcula el origen exacto de la lámpara en el mundo (coincide con el sprite y nunca atraviesa muros).
 */
export function getLanternOrigin(warrior, level) {
  if (warrior.status === "climbing") {
    return { x: warrior.pos.x - 3, y: warrior.pos.y + 4 };
  }
  if (warrior.status === "falling") {
    return { x: warrior.pos.x + warrior.facingDir * 10, y: warrior.pos.y + 10 };
  }
  const baseX = warrior.pos.x;
  const baseY = warrior.pos.y - 6;
  const dirAngle = warrior.facingDir >= 0 ? 0 : Math.PI;
  const maxOffset = 18;
  const hit = level?.segments
    ? castRay(baseX, baseY, dirAngle, level.segments, maxOffset)
    : { dist: maxOffset };
  const safeOffset = Math.max(0, Math.min(maxOffset, hit.dist - 2));
  return {
    x: baseX + (warrior.facingDir >= 0 ? safeOffset : -safeOffset),
    y: baseY,
  };
}

/* ============================================================
   WARRIOR (Físicas 2D Side-Scroller + Escaleras + Lámpara 360°)
   ============================================================ */
export function createWarrior(startPos) {
  return {
    pos: { x: startPos.x, y: startPos.y },
    vel: { x: 0, y: 0 },
    aim: 0,
    facingDir: 1, // 1 = derecha, -1 = izquierda
    grounded: false,
    onLadder: false,
    dropTimer: 0,
    status: "idle", // "idle" | "walking" | "climbing" | "falling" | "victory"
    animTime: 0,
    climbAnimTime: 0,
    fallTimer: 0,
    trailAccum: 0,
    radius: 15,
    orbits: Array.from({ length: 10 }, (_, i) => ({
      phase: (i / 10) * Math.PI * 2,
      speed: 2.4 + (i % 3) * 1.0,
      dist: 4 + (i % 4) * 2.2,
      size: i % 3 === 0 ? 4 : 3,
      color: i % 3 === 0 ? "#fff3c4" : i % 2 === 0 ? "#ffd166" : "#ff9e3d",
    })),
  };
}

export function updateWarrior(state, dt, particles) {
  const w = state.warrior;
  const { level, input, camera } = state;
  w.animTime += dt;
  if (w.dropTimer > 0) w.dropTimer -= dt;

  if (w.status === "victory") return;

  // Animación de derribo con gravedad
  if (w.status === "falling") {
    w.fallTimer += dt;
    w.vel.y = Math.min(MAX_FALL_SPEED, w.vel.y + GRAVITY * dt);
    w.pos.y += w.vel.y * dt;
    resolveSolidVertical(w, level);
    if (Math.random() < 0.35) {
      particles.emit({
        x: w.pos.x + (Math.random() - 0.5) * 20,
        y: w.pos.y + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 32,
        vy: -20 - Math.random() * 25,
        life: 0.38,
        size: 3,
        color: Math.random() < 0.5 ? "#ff5e5e" : "#ffd166",
        layer: "glow",
      });
    }
    if (w.fallTimer >= FALL_DURATION) {
      state.phase = "defeat";
    }
    return;
  }

  // Controlador híbrido unificado (teclado + joystick/cruceta táctil)
  const moveX = Math.abs(input.moveX) > 0.14 ? input.moveX : 0;
  const moveY = Math.abs(input.moveY) > 0.25 ? input.moveY : 0;
  const jumpPressed = Boolean(input.jump);

  const touchingLadder = isOnLadder(level, w.pos.x, w.pos.y);
  const ladderBelow = isLadderBelowFeet(level, w.pos.x, w.pos.y);

  // Enganche a escalera al presionar arriba/abajo
  if (!w.onLadder) {
    if (moveY < 0 && touchingLadder) {
      w.onLadder = true;
      w.vel.y = 0;
    } else if (moveY > 0 && (touchingLadder || ladderBelow)) {
      w.onLadder = true;
      w.vel.y = 0;
      if (ladderBelow && !touchingLadder) {
        const col = Math.floor(w.pos.x / TILE_SIZE);
        w.pos.x = Math.max(col * TILE_SIZE + HALF_W + 2, Math.min((col + 1) * TILE_SIZE - HALF_W - 2, w.pos.x));
        w.pos.y += 6; // bajar suavemente al hueco de la escalera
      }
    }
  } else {
    // Soltar escalera si salimos de su columna o si saltamos
    if (!touchingLadder && !(moveY > 0 && ladderBelow)) {
      w.onLadder = false;
    } else if (jumpPressed) {
      w.onLadder = false;
      w.vel.y = JUMP_VY * 0.85;
    }
  }

  // Bajar a través de plataforma intermedia con S/↓ sin escalera
  if (!w.onLadder && moveY > 0 && w.grounded && !ladderBelow) {
    w.dropTimer = 0.22;
  }

  // Movimiento horizontal
  w.vel.x = moveX * (w.onLadder ? MOVE_SPEED * 0.72 : MOVE_SPEED);
  if (moveX !== 0) w.facingDir = moveX > 0 ? 1 : -1;

  // Movimiento vertical (escalera vs gravedad)
  if (w.onLadder) {
    w.vel.y = moveY * CLIMB_SPEED;
    if (Math.abs(w.vel.y) > 4) {
      w.climbAnimTime += dt;
    }
    // Centrado suave hacia el eje de la escalera y despeje del hueco si hay muros laterales
    if (moveY !== 0) {
      const col = Math.floor(w.pos.x / TILE_SIZE);
      const ladderCenterX = (col + 0.5) * TILE_SIZE;
      if (moveX === 0) {
        w.pos.x += (ladderCenterX - w.pos.x) * Math.min(1, dt * 14);
      }
      const checkRow = Math.floor((w.pos.y + (moveY < 0 ? -HALF_H : HALF_H)) / TILE_SIZE);
      if (
        getTile(level, col - 1, checkRow) === TILE_SOLID ||
        getTile(level, col + 1, checkRow) === TILE_SOLID
      ) {
        w.pos.x = Math.max(col * TILE_SIZE + HALF_W + 1, Math.min((col + 1) * TILE_SIZE - HALF_W - 1, w.pos.x));
      }
    }
  } else {
    if (jumpPressed && w.grounded) {
      w.vel.y = JUMP_VY;
      w.grounded = false;
    }
    w.vel.y = Math.min(MAX_FALL_SPEED, w.vel.y + GRAVITY * dt);
  }

  // 1) Integrar X y resolver muros sólidos
  w.pos.x += w.vel.x * dt;
  resolveSolidHorizontal(w, level);

  // 2) Integrar Y y resolver suelos, techos, plataformas y tope superior de escaleras
  const prevBottom = w.pos.y + HALF_H;
  w.pos.y += w.vel.y * dt;
  w.grounded = false;

  resolveSolidVertical(w, level);

  // Aterrizaje limpio al coronar una escalera subiendo
  if (w.onLadder && moveY < 0) {
    const col = Math.floor(w.pos.x / TILE_SIZE);
    const footRow = Math.floor((w.pos.y + HALF_H) / TILE_SIZE);
    if (
      getTile(level, col, footRow) === TILE_LADDER &&
      getTile(level, col, footRow - 1) !== TILE_LADDER
    ) {
      const ladderTop = footRow * TILE_SIZE;
      if (w.pos.y + HALF_H <= ladderTop + 6) {
        w.pos.y = ladderTop - HALF_H;
        w.vel.y = 0;
        w.onLadder = false;
        w.grounded = true;
      }
    }
  }

  // Colisión one-way con plataformas intermedias y topes de escalera al caminar sobre ellos
  if (!w.onLadder && w.vel.y >= 0 && w.dropTimer <= 0) {
    const newBottom = w.pos.y + HALF_H;

    for (let i = 0; i < level.platforms.length; i++) {
      const p = level.platforms[i];
      if (w.pos.x + HALF_W > p.x + 2 && w.pos.x - HALF_W < p.x + p.w - 2) {
        if (prevBottom <= p.y + 4 && newBottom >= p.y) {
          w.pos.y = p.y - HALF_H;
          w.vel.y = 0;
          w.grounded = true;
          break;
        }
      }
    }

    // Permitir caminar sobre el hueco de una escalera si no se pulsa bajar
    if (!w.grounded && moveY <= 0) {
      const col = Math.floor(w.pos.x / TILE_SIZE);
      const footRow = Math.floor(newBottom / TILE_SIZE);
      if (
        getTile(level, col, footRow) === TILE_LADDER &&
        getTile(level, col, footRow - 1) !== TILE_LADDER
      ) {
        const ladderTop = footRow * TILE_SIZE;
        if (prevBottom <= ladderTop + 6 && newBottom >= ladderTop) {
          w.pos.y = ladderTop - HALF_H;
          w.vel.y = 0;
          w.grounded = true;
        }
      }
    }
  }

  // Si tocó suelo bajando por una escalera, bajar de la escalera suavemente
  if (w.onLadder && w.grounded && moveY > 0) {
    w.onLadder = false;
  }

  // Estado visual
  if (w.onLadder) {
    w.status = "climbing";
  } else if (Math.abs(w.vel.x) > 5) {
    w.status = "walking";
  } else {
    w.status = "idle";
  }

  // Estela sutil de partículas cálidas al desplazarse
  if (Math.hypot(w.vel.x, w.vel.y) > 25) {
    w.trailAccum += dt;
    if (w.trailAccum >= 0.065) {
      w.trailAccum = 0;
      particles.emit({
        x: w.pos.x + (Math.random() - 0.5) * 10,
        y: w.pos.y + HALF_H - 4,
        vx: -w.vel.x * 0.08 + (Math.random() - 0.5) * 10,
        vy: -8 - Math.random() * 12,
        life: 0.34,
        size: 3,
        color: Math.random() < 0.6 ? "#ffd166" : "#ff9e3d",
        layer: "world",
      });
    }
  }

  // Apuntado 360° (joystick táctil derecho en móvil o cursor + cámara en PC)
  const origin = getLanternOrigin(w, level);
  if (typeof input.aimAngle === "number") {
    w.aim = input.aimAngle;
    if (Math.abs(Math.cos(w.aim)) > 0.15) {
      w.facingDir = Math.cos(w.aim) >= 0 ? 1 : -1;
    }
  } else if (input.aimActive) {
    const worldAimX = input.aimX + camera.x;
    const worldAimY = input.aimY + camera.y;
    w.aim = Math.atan2(worldAimY - origin.y, worldAimX - origin.x);
    w.facingDir = worldAimX >= w.pos.x ? 1 : -1;
  } else {
    w.aim = w.facingDir >= 0 ? 0 : Math.PI;
  }

  // Comprobar llegada al portal de salida (96px de alto)
  if (
    Math.abs(w.pos.x - level.exitPos.x) < 30 &&
    Math.abs(w.pos.y - (level.exitPos.y - 44)) < 48
  ) {
    w.status = "victory";
    state.phase = "victory";
    particles.burst(w.pos.x, w.pos.y, 44, {
      minSpeed: 40,
      maxSpeed: 180,
      colors: ["#3ddc84", "#ffd166", "#ffffff", "#7ec8ff"],
      lifeMin: 0.4,
      lifeMax: 1.0,
      sizeMin: 3,
      sizeMax: 6,
      layer: "glow",
    });
  }
}

function resolveSolidHorizontal(w, level) {
  const top = w.pos.y - HALF_H + 2;
  const bottom = w.pos.y + HALF_H - 2;
  const rStart = Math.max(0, Math.floor(top / TILE_SIZE));
  const rEnd = Math.min(level.rows - 1, Math.floor(bottom / TILE_SIZE));

  if (w.vel.x > 0) {
    const col = Math.floor((w.pos.x + HALF_W) / TILE_SIZE);
    for (let r = rStart; r <= rEnd; r++) {
      if (getTile(level, col, r) === TILE_SOLID) {
        w.pos.x = col * TILE_SIZE - HALF_W - 0.01;
        w.vel.x = 0;
        break;
      }
    }
  } else if (w.vel.x < 0) {
    const col = Math.floor((w.pos.x - HALF_W) / TILE_SIZE);
    for (let r = rStart; r <= rEnd; r++) {
      if (getTile(level, col, r) === TILE_SOLID) {
        w.pos.x = (col + 1) * TILE_SIZE + HALF_W + 0.01;
        w.vel.x = 0;
        break;
      }
    }
  }
}

function resolveSolidVertical(w, level) {
  const left = w.pos.x - HALF_W + 2;
  const right = w.pos.x + HALF_W - 2;
  const cStart = Math.max(0, Math.floor(left / TILE_SIZE));
  const cEnd = Math.min(level.cols - 1, Math.floor(right / TILE_SIZE));

  if (w.vel.y > 0) {
    const row = Math.floor((w.pos.y + HALF_H) / TILE_SIZE);
    for (let c = cStart; c <= cEnd; c++) {
      if (getTile(level, c, row) === TILE_SOLID) {
        w.pos.y = row * TILE_SIZE - HALF_H - 0.01;
        w.vel.y = 0;
        w.grounded = true;
        break;
      }
    }
  } else if (w.vel.y < 0) {
    const row = Math.floor((w.pos.y - HALF_H) / TILE_SIZE);
    for (let c = cStart; c <= cEnd; c++) {
      if (getTile(level, c, row) === TILE_SOLID) {
        w.pos.y = (row + 1) * TILE_SIZE + HALF_H + 0.01;
        w.vel.y = 0;
        break;
      }
    }
  }
}

/**
 * Render lateral del guerrero / portador de la lámpara.
 * Usa sprites normalizados por `WARRIOR_METRICS` con fallback de partículas si aún no cargaron.
 */
export function drawWarrior(ctx, warrior, time, assets = null, level = null, lightFactor = 1) {
  const { pos, aim, status, animTime, climbAnimTime, fallTimer, facingDir, orbits } = warrior;
  const spriteSet = assets?.warrior || null;
  const clampedLight = Math.max(0, Math.min(1, lightFactor));

  if (spriteSet) {
    let key = "idle";
    if (status === "falling") key = "fall";
    else if (status === "climbing") key = "climb";
    else if (status === "walking") key = "walk";

    const frames = spriteSet[key];
    const cfg = WARRIOR_METRICS[key];
    if (frames && frames.length > 0 && cfg) {
      let idx = 0;
      if (key === "fall") {
        idx = Math.min(frames.length - 1, Math.floor((fallTimer / FALL_DURATION) * frames.length));
      } else if (key === "climb") {
        idx = Math.floor(climbAnimTime * cfg.fps) % frames.length;
      } else {
        idx = Math.floor(animTime * cfg.fps) % frames.length;
      }

      const img = frames[idx];
      if (img && img.complete && img.naturalWidth > 0) {
        const scale = WARRIOR_DRAW_H / cfg.bodyH;
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        const footY = Math.round(pos.y + HALF_H);

        // Halo cálido sutil sobre la lámpara (se apaga cuando cae al suelo o se agota la luz)
        const lampAlpha =
          (status === "falling" ? Math.max(0, 1 - fallTimer / (FALL_DURATION * 0.85)) : 1) *
          clampedLight;
        if (lampAlpha > 0.05) {
          const origin = getLanternOrigin(warrior, level);
          const halo = ctx.createRadialGradient(origin.x, origin.y, 1, origin.x, origin.y, 20);
          halo.addColorStop(0, `rgba(255, 240, 170, ${0.55 * lampAlpha})`);
          halo.addColorStop(0.5, `rgba(255, 165, 60, ${0.2 * lampAlpha})`);
          halo.addColorStop(1, "rgba(255, 120, 0, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, 20, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(Math.round(pos.x), footY);
        if (cfg.flip) ctx.scale(facingDir, 1);
        ctx.drawImage(
          img,
          Math.round(-dw * cfg.anchorX),
          Math.round(-dh * cfg.footRatio),
          Math.round(dw),
          Math.round(dh)
        );
        ctx.restore();
        return;
      }
    }
  }

  // Fallback de partículas mientras cargan los sprites
  ctx.save();
  const px = Math.round(pos.x);
  const py = Math.round(pos.y);

  if (status === "falling") {
    const fade = Math.max(0.18, 1 - fallTimer / FALL_DURATION);
    ctx.globalAlpha = fade;
    ctx.fillStyle = "#e63946";
    ctx.fillRect(px - 10, py + 4, 20, 8);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(px - 3, py + 5, 6, 6);
    ctx.restore();
    return;
  }

  const halo = ctx.createRadialGradient(px, py - 2, 2, px, py - 2, 22);
  halo.addColorStop(0, "rgba(255, 224, 130, 0.7)");
  halo.addColorStop(0.5, "rgba(255, 158, 61, 0.25)");
  halo.addColorStop(1, "rgba(255, 123, 0, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(px, py - 2, 22, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < orbits.length; i++) {
    const o = orbits[i];
    const ang = o.phase + time * o.speed;
    const radX = o.dist * 0.72 + Math.sin(time * 4 + o.phase) * 1.2;
    const radY = o.dist * 1.25 + Math.cos(time * 4 + o.phase) * 1.4;
    const ox = Math.round(px + Math.cos(ang) * radX);
    const oy = Math.round(py - 2 + Math.sin(ang) * radY);
    ctx.fillStyle = o.color;
    ctx.fillRect(ox - Math.floor(o.size / 2), oy - Math.floor(o.size / 2), o.size, o.size);
  }

  ctx.fillStyle = "#ffd166";
  ctx.fillRect(px - 4, py - 12, 8, 8);
  ctx.fillRect(px - 5, py - 4, 10, 14);
  ctx.fillStyle = "#fff8dc";
  ctx.fillRect(px - 2, py - 10, 4, 4);
  ctx.fillRect(px - 3, py - 2, 6, 8);

  const lx = Math.round(px + Math.cos(aim) * 14);
  const ly = Math.round(py - 4 + Math.sin(aim) * 14);
  ctx.fillStyle = "#ff9e3d";
  ctx.fillRect(lx - 3, ly - 3, 6, 6);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(lx - 2, ly - 2, 4, 4);

  ctx.restore();
}

/* ============================================================
   SOMBRAS ACECHANTES (Lentas, silenciosas, se congelan y desvanecen al mirarlas)
   ============================================================ */
function makeShadow(id, x, y) {
  const speed = SHADOW_MIN_SPEED + Math.random() * (SHADOW_MAX_SPEED - SHADOW_MIN_SPEED);
  return {
    id,
    pos: { x, y },
    vel: { x: 0, y: 0 },
    facingDir: -1, // 1 = derecha, -1 = izquierda (siempre orienta hacia el jugador)
    speed,
    radius: 18,
    lightExposure: 0, // 0..1 (al llegar a 1 se desvanece por completo)
    isLit: false,
    alive: true,
    floatPhase: Math.random() * Math.PI * 2,
    swarm: Array.from({ length: 14 }, (_, i) => ({
      phase: (i / 14) * Math.PI * 2 + Math.random(),
      speed: 2.0 + Math.random() * 2.4,
      distX: 4 + (i % 4) * 3.0,
      distY: 5 + (i % 5) * 3.2,
      size: i % 3 === 0 ? 4 : 3,
      color: i % 4 === 0 ? "#4c1d95" : i % 2 === 0 ? "#1e1b4b" : "#080614",
    })),
  };
}

export function createInitialShadows(level) {
  const pool = level.spawnPoints.filter((pt) => {
    const dx = pt.x - level.startPos.x;
    return dx >= 420 && dx <= 1850;
  });
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const chosen = [];
  for (const pt of pool) {
    if (chosen.length >= SHADOW_INITIAL_COUNT) break;
    let tooClose = false;
    for (const c of chosen) {
      if (Math.hypot(pt.x - c.x, pt.y - c.y) < 300) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) chosen.push(pt);
  }

  return chosen.map((pt, i) => makeShadow(i + 1, pt.x, pt.y));
}

function trySpawnDistantShadow(state) {
  const { level, warrior: w, shadows } = state;
  if (shadows.length >= SHADOW_MAX_ACTIVE) return;

  const origin = getLanternOrigin(w, level);
  const effective = getEffectiveLighting(state);
  const candidates = level.spawnPoints.filter((pt) => {
    const d = Math.abs(pt.x - w.pos.x);
    if (d < 340 || d > 780) return false;
    const inBeam =
      effective.coneRange > 4 &&
      isPointInLightCone(
        origin.x,
        origin.y,
        w.aim,
        LIGHTING_CONFIG.coneHalfFov,
        effective.coneRange + 30,
        pt.x,
        pt.y,
        level.segments
      );
    return !inBeam;
  });

  if (candidates.length === 0) return;
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  state.nextShadowId += 1;
  shadows.push(makeShadow(state.nextShadowId, pick.x, pick.y));
}

export function updateShadows(state, dt, time, particles, audio) {
  const { warrior: w, shadows, level } = state;
  if (w.status === "falling" || w.status === "victory") {
    audio.setBurnIntensity(0);
    return;
  }

  // Aparición pausada y espaciada para mantener tensión sin frenetismo
  state.spawnTimer += dt;
  if (state.spawnTimer >= SHADOW_SPAWN_INTERVAL) {
    state.spawnTimer = 0;
    trySpawnDistantShadow(state);
  }

  const origin = getLanternOrigin(w, level);
  const ox = origin.x;
  const oy = origin.y;
  const effective = getEffectiveLighting(state);
  const minY = TILE_SIZE + 28;
  const maxY = level.height - TILE_SIZE - 28;
  let maxBurn = 0;

  for (let i = shadows.length - 1; i >= 0; i--) {
    const b = shadows[i];
    if (!b.alive) continue;

    // Reciclar sombras que quedaron muy atrás en el corredor extenso
    if (Math.abs(b.pos.x - w.pos.x) > SHADOW_DESPAWN_DIST) {
      shadows.splice(i, 1);
      continue;
    }

    // Orientar el espectro siempre hacia el guerrero
    b.facingDir = w.pos.x >= b.pos.x ? 1 : -1;

    // 1. Verificar si la lámpara del jugador apunta directamente hacia la criatura (respetando muros)
    const lit =
      effective.coneRange > 4 &&
      isPointInLightCone(
        ox,
        oy,
        w.aim,
        LIGHTING_CONFIG.coneHalfFov,
        effective.coneRange,
        b.pos.x,
        b.pos.y,
        level.segments
      );
    b.isLit = lit;

    const dx = w.pos.x - b.pos.x;
    const dy = (w.pos.y - 4) - b.pos.y;
    const dist = Math.hypot(dx, dy) || 1;

    if (lit) {
      // FRENO EN SECO: al ser mirada e iluminada, deja de avanzar por completo
      b.vel.x = 0;
      b.vel.y = 0;

      // Debilitamiento progresivo mientras se sostiene la luz sobre ella
      const proximityBonus =
        effective.coneRange > 0 ? 1 + Math.max(0, 1 - dist / effective.coneRange) * 0.45 : 1;
      b.lightExposure = Math.min(1, b.lightExposure + EXPOSURE_RATE * proximityBonus * dt);
      maxBurn = Math.max(maxBurn, 0.25 + b.lightExposure * 0.7);

      // Partículas oscuras y doradas desprendiéndose gradualmente
      if (Math.random() < 0.55) {
        const angleOut = Math.random() * Math.PI * 2;
        particles.emit({
          x: b.pos.x + (Math.random() - 0.5) * 18,
          y: b.pos.y + (Math.random() - 0.5) * 24,
          vx: Math.cos(angleOut) * (18 + Math.random() * 42),
          vy: Math.sin(angleOut) * (18 + Math.random() * 35) - 14,
          life: 0.35 + Math.random() * 0.3,
          size: Math.random() < 0.5 ? 3 : 4,
          color: Math.random() < 0.55 ? "#ffd166" : "#a855f7",
          layer: "glow",
        });
      }

      // Desvanecimiento completo
      if (b.lightExposure >= 1) {
        b.alive = false;
        state.dissipatedCount += 1;
        state.shake = Math.max(state.shake, 3.5);
        audio.playDissipate();
        particles.burst(b.pos.x, b.pos.y, 26, {
          minSpeed: 28,
          maxSpeed: 120,
          colors: ["#ffffff", "#ffd166", "#c084fc", "#ff9e3d"],
          lifeMin: 0.3,
          lifeMax: 0.75,
          sizeMin: 2,
          sizeMax: 5,
          layer: "glow",
        });
        shadows.splice(i, 1);
        continue;
      }
    } else {
      // Sin luz directa: se recompone poco a poco y vuelve a acechar lentamente
      b.lightExposure = Math.max(0, b.lightExposure - RECOVERY_RATE * dt);

      if (dist < 680) {
        const floatBob = Math.sin(time * 2.1 + b.floatPhase) * 10;
        b.vel.x = (dx / dist) * b.speed;
        b.vel.y = (dy / dist) * b.speed + floatBob;
      } else {
        b.vel.x = Math.cos(time * 0.6 + b.floatPhase) * 12;
        b.vel.y = Math.sin(time * 0.9 + b.floatPhase) * 10;
      }

      // Atraviesa el corredor flotando silenciosamente, dentro del espacio libre
      b.pos.x = Math.max(TILE_SIZE + 20, Math.min(level.width - TILE_SIZE - 20, b.pos.x + b.vel.x * dt));
      b.pos.y = Math.max(minY, Math.min(maxY, b.pos.y + b.vel.y * dt));

      // Estela tenue y silenciosa en la penumbra
      if (Math.random() < 0.1) {
        particles.emit({
          x: b.pos.x + (Math.random() - 0.5) * 12,
          y: b.pos.y + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 8,
          vy: -4 - Math.random() * 8,
          life: 0.45,
          size: 3,
          color: "#2e1065",
          layer: "world",
        });
      }
    }

    // Separación suave entre espectros
    for (let j = 0; j < shadows.length; j++) {
      if (i === j) continue;
      const other = shadows[j];
      const sx = b.pos.x - other.pos.x;
      const sy = b.pos.y - other.pos.y;
      const sd = Math.hypot(sx, sy);
      if (sd > 0.01 && sd < 38) {
        const push = (38 - sd) * 0.08;
        b.pos.x += (sx / sd) * push;
        b.pos.y += (sy / sd) * push;
      }
    }

    // Derribo si alcanza al jugador mientras está en la oscuridad (no frenada por la luz)
    const hitDist = Math.hypot(w.pos.x - b.pos.x, (w.pos.y - 2) - b.pos.y);
    if (hitDist < w.radius + b.radius - 4 && !b.isLit) {
      w.status = "falling";
      w.fallTimer = 0;
      w.onLadder = false;
      w.vel.x = 0;
      w.vel.y = -80;
      state.shake = 12;
      audio.setBurnIntensity(0);
      audio.playKnockdown();
      particles.burst(w.pos.x, w.pos.y, 32, {
        minSpeed: 40,
        maxSpeed: 165,
        colors: ["#e63946", "#ff9e3d", "#ffd166", "#3b0764"],
        lifeMin: 0.3,
        lifeMax: 0.8,
        sizeMin: 3,
        sizeMax: 6,
        layer: "glow",
      });
      return;
    }
  }

  audio.setBurnIntensity(maxBurn);
}

/**
 * Render lateral de espectros de sombra (sprites reales normalizados con anclaje al cuerpo).
 */
export function drawShadows(ctx, shadows, time, assets = null) {
  const shadowSet = assets?.shadow || null;

  for (let i = 0; i < shadows.length; i++) {
    const b = shadows[i];
    if (!b.alive) continue;

    const px = Math.round(b.pos.x);
    const py = Math.round(b.pos.y);
    const exp = b.lightExposure;
    const isVanishing = b.isLit || exp > 0.04;

    if (shadowSet) {
      const frames = isVanishing ? shadowSet.vanish : shadowSet.stalk;
      if (frames && frames.length > 0) {
        const idx = isVanishing
          ? Math.min(frames.length - 1, Math.floor(exp * frames.length))
          : Math.floor(time * SHADOW_METRICS.stalk.fps + b.id * 1.7) % frames.length;
        const img = frames[idx];

        if (img && img.complete && img.naturalWidth > 0) {
          const cfg = isVanishing ? SHADOW_METRICS.vanish : SHADOW_METRICS.stalk;
          const scale = SHADOW_DRAW_H / cfg.bodyH;
          const dw = img.naturalWidth * scale;
          const dh = img.naturalHeight * scale;
          const bob = isVanishing ? 0 : Math.sin(time * 2.2 + b.floatPhase) * 2;

          ctx.save();
          ctx.globalAlpha = isVanishing
            ? Math.max(0.2, 1 - Math.max(0, exp - 0.65) * 1.8)
            : 0.96;
          ctx.translate(px, Math.round(py + bob));
          ctx.scale(b.facingDir || -1, 1);
          ctx.drawImage(
            img,
            Math.round(-dw * cfg.anchorX),
            Math.round(-dh * cfg.anchorY),
            Math.round(dw),
            Math.round(dh)
          );
          ctx.restore();

          if (exp > 0.03) {
            const bw = 28;
            ctx.save();
            ctx.fillStyle = "rgba(0, 0, 0, 0.78)";
            ctx.fillRect(px - bw / 2, py - 38, bw, 4);
            ctx.fillStyle = "#ffd166";
            ctx.fillRect(px - bw / 2, py - 38, Math.round(bw * exp), 4);
            ctx.restore();
          }
          continue;
        }
      }
    }

    // Fallback de partículas mientras cargan los sprites
    ctx.save();
    ctx.globalAlpha = Math.max(0.12, 1 - exp * 0.82);

    const disperse = 1 + exp * 2.1;
    for (let k = 0; k < b.swarm.length; k++) {
      const s = b.swarm[k];
      const ang = s.phase + time * s.speed * (b.isLit ? 1.8 : 0.85);
      const radX = (s.distX + Math.sin(time * 4 + s.phase) * 2) * disperse;
      const radY = (s.distY + Math.cos(time * 4 + s.phase) * 2) * disperse;
      const sx = Math.round(px + Math.cos(ang) * radX);
      const sy = Math.round(py + Math.sin(ang) * radY);
      ctx.fillStyle = b.isLit && k % 3 === 0 ? "#ffd166" : b.isLit && k % 2 === 0 ? "#9333ea" : s.color;
      ctx.fillRect(sx - Math.floor(s.size / 2), sy - Math.floor(s.size / 2), s.size, s.size);
    }

    const coreW = Math.max(4, Math.round(12 * (1 - exp * 0.6)));
    const coreH = Math.max(6, Math.round(18 * (1 - exp * 0.6)));
    ctx.fillStyle = b.isLit ? "#581c87" : "#070410";
    ctx.fillRect(px - Math.floor(coreW / 2), py - Math.floor(coreH / 2), coreW, coreH);

    ctx.fillStyle = b.isLit ? "#fff1a8" : "#ef4444";
    ctx.fillRect(px - 5, py - 5, 3, 3);
    ctx.fillRect(px + 2, py - 5, 3, 3);

    if (exp > 0.03) {
      const bw = 26;
      ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
      ctx.fillRect(px - bw / 2, py - 36, bw, 4);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(px - bw / 2, py - 36, Math.round(bw * exp), 4);
    }

    ctx.restore();
  }
}

/** Destellos tenues de ojos rojos cercanos en la penumbra (alineados a la capucha real). */
export function drawShadowGlints(ctx, state, time) {
  const { warrior: w, shadows, level } = state;
  const origin = getLanternOrigin(w, level);
  const ox = origin.x;
  const oy = origin.y;
  const effective = getEffectiveLighting(state);
  const glintMaxDist = 205 * (0.65 + 0.35 * effective.factor);

  for (let i = 0; i < shadows.length; i++) {
    const b = shadows[i];
    if (!b.alive || b.isLit) continue;
    const dist = Math.hypot(b.pos.x - ox, b.pos.y - oy);
    if (dist > glintMaxDist) continue;
    if (!hasLineOfSight(ox, oy, b.pos.x, b.pos.y, level.segments)) continue;

    const alpha = Math.max(0, (1 - dist / glintMaxDist) * (0.55 + Math.sin(time * 7 + b.id) * 0.25));
    const px = Math.round(b.pos.x);
    const py = Math.round(b.pos.y);
    const dir = b.facingDir || -1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#ff3b3b";
    ctx.fillRect(px + 9 * dir - 1, py - 14, 3, 3);
    ctx.fillRect(px + 15 * dir - 1, py - 14, 3, 3);
    ctx.restore();
  }
}

/** Portal de salida luminoso en vista lateral al final del recorrido. */
export function drawExitDoor(ctx, exitPos, time, particles, assets = null) {
  const ex = Math.round(exitPos.x);
  const floorY = Math.round(exitPos.y);
  const portalImg = assets?.portal || null;

  if (Math.random() < 0.22) {
    particles.emit({
      x: ex + (Math.random() - 0.5) * 32,
      y: floorY - 12 - Math.random() * 60,
      vx: (Math.random() - 0.5) * 10,
      vy: -14 - Math.random() * 14,
      life: 0.65,
      size: 3,
      color: Math.random() < 0.5 ? "#3ddc84" : "#ffd166",
      layer: "world",
    });
  }

  ctx.save();
  if (portalImg && portalImg.complete && portalImg.naturalWidth > 0) {
    const doorH = PORTAL_DRAW_H;
    const doorW = Math.round(doorH * (portalImg.naturalWidth / portalImg.naturalHeight));
    const pulse = 0.25 + Math.sin(time * 3.2) * 0.08;
    const glow = ctx.createRadialGradient(ex, floorY - doorH * 0.45, 6, ex, floorY - doorH * 0.45, 58);
    glow.addColorStop(0, `rgba(120, 255, 190, ${pulse})`);
    glow.addColorStop(0.55, `rgba(255, 220, 120, ${pulse * 0.45})`);
    glow.addColorStop(1, "rgba(61, 220, 132, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ex, floorY - doorH * 0.45, 58, 0, Math.PI * 2);
    ctx.fill();

    ctx.drawImage(portalImg, Math.round(ex - doorW / 2), floorY - doorH, doorW, doorH);
    ctx.restore();
    return;
  }

  // Fallback procedural
  const doorW = 34;
  const doorH = 44;
  ctx.fillStyle = "#3c486e";
  ctx.fillRect(ex - doorW / 2 - 4, floorY - doorH - 4, doorW + 8, doorH + 4);
  const pulse = 0.72 + Math.sin(time * 3.5) * 0.22;
  ctx.fillStyle = `rgba(61, 220, 132, ${pulse * 0.45})`;
  ctx.fillRect(ex - doorW / 2, floorY - doorH, doorW, doorH);
  ctx.strokeStyle = "#3ddc84";
  ctx.lineWidth = 2;
  ctx.strokeRect(ex - doorW / 2 + 1, floorY - doorH + 1, doorW - 2, doorH - 2);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(ex - 3, floorY - doorH / 2 - 3, 6, 6);
  ctx.restore();
}