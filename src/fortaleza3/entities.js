/**
 * Entidades para 2D Side-Scroller (Fortaleza 3):
 * - Warrior con movimiento horizontal, gravedad, salto corto, escaleras y lámpara 360°.
 * - Sombras acechantes lentas y silenciosas que flotan entre desniveles:
 *   al iluminarlas directamente se frenan en seco, sus partículas se dispersan
 *   y terminan desvaneciéndose; si se aparta la luz, reanudan el acecho lento.
 * - Hooks listos (`spriteSet`) para reemplazar las partículas por sprites laterales reales.
 */

import { isPointInLightCone, hasLineOfSight } from "./geometry";
import { LIGHTING_CONFIG } from "./lighting";
import { TILE_SIZE, TILE_SOLID, TILE_LADDER } from "./level";

const MOVE_SPEED = 152;       // px/s horizontal
const CLIMB_SPEED = 122;      // px/s en escaleras
const GRAVITY = 820;          // px/s²
const MAX_FALL_SPEED = 420;   // px/s
const JUMP_VY = -275;         // salto moderado para alcanzar plataformas/escaleras
const FALL_DURATION = 1.05;   // s de caída tras ser tocado en la oscuridad

// Parámetros pausados y tensos de enemigos
const SHADOW_INITIAL_COUNT = 4;
const SHADOW_MAX_ACTIVE = 6;
const SHADOW_SPAWN_INTERVAL = 10.5; // segundos entre nuevas apariciones lejanas
const SHADOW_MIN_SPEED = 34;        // acecho lento y constante
const SHADOW_MAX_SPEED = 48;
const EXPOSURE_RATE = 0.88;         // ~1.15s de luz fija para desvanecerla por completo
const RECOVERY_RATE = 0.34;         // si apartas la lámpara, se recompone lentamente

const HALF_W = 9;
const HALF_H = 14;

/* ============================================================
   HELPERS DE GRILLA LATERAL
   ============================================================ */
function getTile(level, col, row) {
  if (col < 0 || col >= level.cols || row < 0 || row >= level.rows) return TILE_SOLID;
  return level.grid[row][col];
}

function isOnLadder(level, x, y) {
  const col = Math.floor(x / TILE_SIZE);
  const rowCenter = Math.floor(y / TILE_SIZE);
  const rowFeet = Math.floor((y + HALF_H - 2) / TILE_SIZE);
  return getTile(level, col, rowCenter) === TILE_LADDER || getTile(level, col, rowFeet) === TILE_LADDER;
}

function isLadderBelowFeet(level, x, y) {
  const col = Math.floor(x / TILE_SIZE);
  const rowBelow = Math.floor((y + HALF_H + 4) / TILE_SIZE);
  return getTile(level, col, rowBelow) === TILE_LADDER;
}

/* ============================================================
   WARRIOR (Físicas 2D Side-Scroller + Escaleras + Lámpara 360°)
   ============================================================ */
export function createWarrior(startPos) {
  return {
    pos: { x: startPos.x, y: startPos.y },
    vel: { x: 0, y: 0 },
    aim: 0,
    facingDir: 1, // 1 = derecha, -1 = izquierda (para sprites laterales)
    grounded: false,
    onLadder: false,
    dropTimer: 0,
    status: "idle", // "idle" | "walking" | "climbing" | "falling" | "victory"
    animTime: 0,
    fallTimer: 0,
    trailAccum: 0,
    radius: 11,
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
  const { level, keys, camera } = state;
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
        x: w.pos.x + (Math.random() - 0.5) * 18,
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

  // Entradas horizontales y verticales
  let moveX = 0;
  let moveY = 0;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) moveX -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) moveX += 1;
  if (keys.has("KeyW") || keys.has("ArrowUp")) moveY -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) moveY += 1;

  if (state.touchMove.active) {
    if (Math.abs(state.touchMove.dx) > 0.2) moveX = Math.sign(state.touchMove.dx);
    if (Math.abs(state.touchMove.dy) > 0.35) moveY = Math.sign(state.touchMove.dy);
  }

  const jumpPressed = keys.has("Space");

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
    // Centrado suave hacia el eje de la escalera cuando sube/baja sin moverse lateralmente
    if (moveX === 0 && moveY !== 0) {
      const ladderCenterX = (Math.floor(w.pos.x / TILE_SIZE) + 0.5) * TILE_SIZE;
      w.pos.x += (ladderCenterX - w.pos.x) * Math.min(1, dt * 10);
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
    if (w.trailAccum >= 0.055) {
      w.trailAccum = 0;
      particles.emit({
        x: w.pos.x + (Math.random() - 0.5) * 8,
        y: w.pos.y + 6 + (Math.random() - 0.5) * 6,
        vx: -w.vel.x * 0.1 + (Math.random() - 0.5) * 10,
        vy: -8 - Math.random() * 12,
        life: 0.34,
        size: 3,
        color: Math.random() < 0.6 ? "#ffd166" : "#ff9e3d",
        layer: "world",
      });
    }
  }

  // Apuntado 360° en coordenadas de mundo (cursor + cámara)
  if (state.mouse.active) {
    const worldMouseX = state.mouse.x + camera.x;
    const worldMouseY = state.mouse.y + camera.y;
    w.aim = Math.atan2(worldMouseY - (w.pos.y - 4), worldMouseX - w.pos.x);
    w.facingDir = Math.cos(w.aim) >= 0 ? 1 : -1;
  } else {
    w.aim = w.facingDir >= 0 ? 0 : Math.PI;
  }

  // Comprobar llegada a la puerta de salida
  const distToExit = Math.hypot(w.pos.x - level.exitPos.x, w.pos.y - (level.exitPos.y - 24));
  if (distToExit < 26) {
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
 * Si se inyecta `spriteSet`, usa los sprites PNG; en prototipo dibuja el núcleo cálido de partículas.
 */
export function drawWarrior(ctx, warrior, time, spriteSet = null) {
  const { pos, aim, status, animTime, facingDir, orbits } = warrior;

  if (spriteSet) {
    const frames =
      status === "falling"
        ? spriteSet.caida
        : status === "climbing" && spriteSet.escalera
        ? spriteSet.escalera
        : status === "walking"
        ? spriteSet.caminando
        : spriteSet.escudo;
    if (frames && frames.length > 0) {
      const idx = Math.floor(animTime * 10) % frames.length;
      const img = frames[idx];
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.translate(Math.round(pos.x), Math.round(pos.y));
        ctx.scale(facingDir, 1);
        ctx.drawImage(img, -20, -24, 40, 40);
        ctx.restore();
        return;
      }
    }
  }

  ctx.save();
  const px = Math.round(pos.x);
  const py = Math.round(pos.y);

  if (status === "falling") {
    const fade = Math.max(0.18, 1 - warrior.fallTimer / FALL_DURATION);
    ctx.globalAlpha = fade;
    ctx.fillStyle = "#e63946";
    ctx.fillRect(px - 10, py + 4, 20, 8);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(px - 3, py + 5, 6, 6);
    ctx.restore();
    return;
  }

  // Halo cálido alrededor del portador
  const halo = ctx.createRadialGradient(px, py - 2, 2, px, py - 2, 22);
  halo.addColorStop(0, "rgba(255, 224, 130, 0.7)");
  halo.addColorStop(0.5, "rgba(255, 158, 61, 0.25)");
  halo.addColorStop(1, "rgba(255, 123, 0, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(px, py - 2, 22, 0, Math.PI * 2);
  ctx.fill();

  // Partículas orbitales estilizadas (silueta vertical de guerrero)
  for (let i = 0; i < orbits.length; i++) {
    const o = orbits[i];
    const ang = o.phase + time * o.speed;
    const radX = (o.dist * 0.72) + Math.sin(time * 4 + o.phase) * 1.2;
    const radY = (o.dist * 1.25) + Math.cos(time * 4 + o.phase) * 1.4;
    const ox = Math.round(px + Math.cos(ang) * radX);
    const oy = Math.round(py - 2 + Math.sin(ang) * radY);
    ctx.fillStyle = o.color;
    ctx.fillRect(ox - Math.floor(o.size / 2), oy - Math.floor(o.size / 2), o.size, o.size);
  }

  // Silueta luminosa estilizada (cabeza + cuerpo)
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(px - 4, py - 12, 8, 8);
  ctx.fillRect(px - 5, py - 4, 10, 14);
  ctx.fillStyle = "#fff8dc";
  ctx.fillRect(px - 2, py - 10, 4, 4);
  ctx.fillRect(px - 3, py - 2, 6, 8);

  // Foco direccional de la lámpara (apunta 360° hacia el cursor)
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
    speed,
    radius: 13,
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
  const pool = [...level.spawnPoints];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const chosen = [];
  for (const pt of pool) {
    if (chosen.length >= SHADOW_INITIAL_COUNT) break;
    if (Math.hypot(pt.x - level.startPos.x, pt.y - level.startPos.y) < 340) continue;
    let tooClose = false;
    for (const c of chosen) {
      if (Math.hypot(pt.x - c.x, pt.y - c.y) < 260) {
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

  const candidates = level.spawnPoints.filter((pt) => {
    const d = Math.hypot(pt.x - w.pos.x, pt.y - w.pos.y);
    if (d < 340 || d > 760) return false;
    // Nunca aparecer dentro del haz de luz actual
    const inBeam = isPointInLightCone(
      w.pos.x,
      w.pos.y - 4,
      w.aim,
      LIGHTING_CONFIG.coneHalfFov,
      LIGHTING_CONFIG.coneRange + 30,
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

  const ox = w.pos.x;
  const oy = w.pos.y - 4;
  let maxBurn = 0;

  for (let i = shadows.length - 1; i >= 0; i--) {
    const b = shadows[i];
    if (!b.alive) continue;

    // 1. Verificar si la lámpara del jugador apunta directamente hacia la criatura (respetando muros)
    const lit = isPointInLightCone(
      ox,
      oy,
      w.aim,
      LIGHTING_CONFIG.coneHalfFov,
      LIGHTING_CONFIG.coneRange,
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
      const proximityBonus = 1 + Math.max(0, 1 - dist / LIGHTING_CONFIG.coneRange) * 0.45;
      b.lightExposure = Math.min(1, b.lightExposure + EXPOSURE_RATE * proximityBonus * dt);
      maxBurn = Math.max(maxBurn, 0.25 + b.lightExposure * 0.7);

      // Partículas oscuras y doradas desprendiéndose gradualmente
      if (Math.random() < 0.55) {
        const angleOut = Math.random() * Math.PI * 2;
        particles.emit({
          x: b.pos.x + (Math.random() - 0.5) * 14,
          y: b.pos.y + (Math.random() - 0.5) * 16,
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

      // Solo acecha si está dentro de un rango razonable (~650px)
      if (dist < 680) {
        const floatBob = Math.sin(time * 2.1 + b.floatPhase) * 10;
        b.vel.x = (dx / dist) * b.speed;
        b.vel.y = (dy / dist) * b.speed + floatBob;
      } else {
        b.vel.x = Math.cos(time * 0.6 + b.floatPhase) * 12;
        b.vel.y = Math.sin(time * 0.9 + b.floatPhase) * 10;
      }

      // Atraviesa desniveles y pasillos flotando silenciosamente, dentro de los bordes del mapa
      b.pos.x = Math.max(TILE_SIZE + 12, Math.min(level.width - TILE_SIZE - 12, b.pos.x + b.vel.x * dt));
      b.pos.y = Math.max(TILE_SIZE + 12, Math.min(level.height - TILE_SIZE - 12, b.pos.y + b.vel.y * dt));

      // Estela tenue y silenciosa en la penumbra
      if (Math.random() < 0.1) {
        particles.emit({
          x: b.pos.x + (Math.random() - 0.5) * 10,
          y: b.pos.y + (Math.random() - 0.5) * 12,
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
      if (sd > 0.01 && sd < 34) {
        const push = (34 - sd) * 0.08;
        b.pos.x += (sx / sd) * push;
        b.pos.y += (sy / sd) * push;
      }
    }

    // Derribo si alcanza al jugador mientras está en la oscuridad (no frenada por la luz)
    const hitDist = Math.hypot(w.pos.x - b.pos.x, (w.pos.y - 2) - b.pos.y);
    if (hitDist < w.radius + b.radius - 2 && !b.isLit) {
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
 * Render lateral de espectros de sombra (enjambre de partículas oscuras que se dispersa al iluminarlo).
 * Preparado para recibir sprites laterales en `spriteSet.shadow`.
 */
export function drawShadows(ctx, shadows, time, spriteSet = null) {
  for (let i = 0; i < shadows.length; i++) {
    const b = shadows[i];
    if (!b.alive) continue;

    const px = Math.round(b.pos.x);
    const py = Math.round(b.pos.y);
    const exp = b.lightExposure;

    if (spriteSet?.shadow && spriteSet.shadow.length > 0) {
      const idx = Math.floor(time * 8 + b.id) % spriteSet.shadow.length;
      const img = spriteSet.shadow[idx];
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.1, 1 - exp * 0.85);
        ctx.drawImage(img, px - 18, py - 22, 36, 44);
        ctx.restore();
        continue;
      }
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0.12, 1 - exp * 0.82);

    // Enjambre flotante que se expande y fragmenta al recibir luz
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

    // Silueta espectral vertical
    const coreW = Math.max(4, Math.round(12 * (1 - exp * 0.6)));
    const coreH = Math.max(6, Math.round(18 * (1 - exp * 0.6)));
    ctx.fillStyle = b.isLit ? "#581c87" : "#070410";
    ctx.fillRect(px - Math.floor(coreW / 2), py - Math.floor(coreH / 2), coreW, coreH);

    // Ojos rojos acechantes (se vuelven pálidos al congelarse bajo la lámpara)
    ctx.fillStyle = b.isLit ? "#fff1a8" : "#ef4444";
    ctx.fillRect(px - 5, py - 5, 3, 3);
    ctx.fillRect(px + 2, py - 5, 3, 3);

    // Barra mínima de desvanecimiento solo mientras recibe luz
    if (exp > 0.03) {
      const bw = 26;
      ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
      ctx.fillRect(px - bw / 2, py - 24, bw, 4);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(px - bw / 2, py - 24, Math.round(bw * exp), 4);
    }

    ctx.restore();
  }
}

/** Destellos tenues de ojos rojos cercanos en la penumbra (respetando muros sólidos). */
export function drawShadowGlints(ctx, state, time) {
  const { warrior: w, shadows, level } = state;
  const ox = w.pos.x;
  const oy = w.pos.y - 4;
  for (let i = 0; i < shadows.length; i++) {
    const b = shadows[i];
    if (!b.alive || b.isLit) continue;
    const dist = Math.hypot(b.pos.x - ox, b.pos.y - oy);
    if (dist > 185) continue;
    if (!hasLineOfSight(ox, oy, b.pos.x, b.pos.y, level.segments)) continue;

    const alpha = Math.max(0, (1 - dist / 185) * (0.55 + Math.sin(time * 7 + b.id) * 0.25));
    const px = Math.round(b.pos.x);
    const py = Math.round(b.pos.y);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#ff3b3b";
    ctx.fillRect(px - 5, py - 5, 3, 3);
    ctx.fillRect(px + 2, py - 5, 3, 3);
    ctx.restore();
  }
}

/** Puerta de salida luminosa en vista lateral al final del recorrido. */
export function drawExitDoor(ctx, exitPos, time, particles) {
  const ex = Math.round(exitPos.x);
  const floorY = Math.round(exitPos.y);
  const doorW = 34;
  const doorH = 44;

  if (Math.random() < 0.2) {
    particles.emit({
      x: ex + (Math.random() - 0.5) * 24,
      y: floorY - 6 - Math.random() * 34,
      vx: (Math.random() - 0.5) * 10,
      vy: -14 - Math.random() * 14,
      life: 0.6,
      size: 3,
      color: Math.random() < 0.5 ? "#3ddc84" : "#ffd166",
      layer: "world",
    });
  }

  ctx.save();
  // Marco de piedra lateral
  ctx.fillStyle = "#3c486e";
  ctx.fillRect(ex - doorW / 2 - 4, floorY - doorH - 4, doorW + 8, doorH + 4);
  // Interior luminoso
  const pulse = 0.72 + Math.sin(time * 3.5) * 0.22;
  ctx.fillStyle = `rgba(61, 220, 132, ${pulse * 0.45})`;
  ctx.fillRect(ex - doorW / 2, floorY - doorH, doorW, doorH);
  ctx.strokeStyle = "#3ddc84";
  ctx.lineWidth = 2;
  ctx.strokeRect(ex - doorW / 2 + 1, floorY - doorH + 1, doorW - 2, doorH - 2);
  // Runa central
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(ex - 3, floorY - doorH / 2 - 3, 6, 6);
  ctx.restore();
}
