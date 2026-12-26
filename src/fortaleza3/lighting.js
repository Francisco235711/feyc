/**
 * Motor de iluminación dinámica 2D por raycasting adaptado a vista lateral con cámara scroll.
 * Proyecta sombras nítidas contra suelos, techos y muros sólidos del nivel.
 * Pasado el 60% de la distancia hacia la salida, la luz se drena gradualmente hasta 0%.
 */

import { castLightCone, castAmbientPolygon } from "./geometry";
import { getLanternOrigin, FALL_DURATION } from "./entities";

export const LIGHTING_CONFIG = {
  coneHalfFov: (27 * Math.PI) / 180, // 54° de apertura total
  coneRange: 300,
  penumbraRadius: 96,
  penumbraCut: 0.48,
  ambientDarkness: 0.96,
  drainTriggerRatio: 0.6, // Al superar el 60% de la distancia hacia la salida comienza el drenaje
  drainDurationSec: 55,   // Drenaje lento y gradual de 100% a 0% en 55 segundos (límite de tiempo)
};

/** Distancia horizontal a partir de la cual se activa el drenaje gradual de luz. */
export function getDrainTriggerDist(level) {
  return (level.exitPos.x - level.startPos.x) * LIGHTING_CONFIG.drainTriggerRatio;
}

/** Activa y avanza el drenaje temporal de luz hasta 0 una vez superado el 60% del recorrido. */
export function updateLightDrain(state, dt) {
  const traveled = Math.max(0, state.warrior.pos.x - state.level.startPos.x);
  if (!state.drainActive && traveled >= getDrainTriggerDist(state.level)) {
    state.drainActive = true;
  }
  if (state.drainActive) {
    state.lightFactor = Math.max(0, state.lightFactor - dt / LIGHTING_CONFIG.drainDurationSec);
  }
  return state.lightFactor;
}

/** Devuelve el alcance efectivo actual de cono y penumbra compartido por iluminación y entidades. */
export function getEffectiveLighting(state) {
  const raw = typeof state?.lightFactor === "number" ? state.lightFactor : 1;
  const factor = Math.max(0, Math.min(1, raw));
  return {
    factor,
    coneRange: LIGHTING_CONFIG.coneRange * factor,
    penumbraRadius: LIGHTING_CONFIG.penumbraRadius * factor,
  };
}

export function createLightingBuffer(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

/** Filtra segmentos y esquinas cercanos al origen de la luz para mantener 60 FPS en mapas anchos. */
function filterNearbyGeometry(ox, range, segments, corners) {
  const pad = range + 40;
  const minX = ox - pad;
  const maxX = ox + pad;
  const nearSegs = [];
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if ((s[0] < minX && s[2] < minX) || (s[0] > maxX && s[2] > maxX)) continue;
    nearSegs.push(s);
  }
  const nearCorners = [];
  for (let i = 0; i < corners.length; i++) {
    const c = corners[i];
    if (c[0] < minX || c[0] > maxX) continue;
    nearCorners.push(c);
  }
  return { nearSegs, nearCorners };
}

export function drawLightingOverlay(mainCtx, buffer, state, time) {
  const { warrior: w, level, camera } = state;
  const { canvas: lightCanvas, ctx } = buffer;
  const W = lightCanvas.width;
  const H = lightCanvas.height;

  // Origen exacto de la lámpara en la mano del guerrero (sin atravesar muros)
  const origin = getLanternOrigin(w, level);
  const ox = origin.x;
  const oy = origin.y;

  const fallingFade =
    w.status === "falling" ? Math.max(0.1, 1 - (w.fallTimer || 0) / FALL_DURATION) : 1;

  const effective = getEffectiveLighting(state);
  const dimFade = effective.factor < 0.15 ? effective.factor / 0.15 : 1;
  const flicker = 1 + Math.sin(time * 12) * 0.016 + Math.sin(time * 27) * 0.011;
  const coneRange = effective.coneRange * flicker;
  const penumbraRadius =
    effective.penumbraRadius *
    (0.98 + flicker * 0.02) *
    (w.status === "falling" ? 0.55 + 0.45 * fallingFade : 1);

  const { nearSegs, nearCorners } = filterNearbyGeometry(
    ox,
    Math.max(coneRange, penumbraRadius),
    level.segments,
    level.corners
  );

  // 1. Capa de oscuridad total en coordenadas de pantalla
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = `rgba(3, 4, 12, ${LIGHTING_CONFIG.ambientDarkness})`;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  ctx.globalCompositeOperation = "destination-out";

  // 2. Penumbra cercana al jugador (ocluida por pisos, techos y muros)
  if (penumbraRadius > 3) {
    const ambPoly = castAmbientPolygon(ox, oy, penumbraRadius, nearSegs, 44);
    if (ambPoly.length > 2) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ambPoly[0].x, ambPoly[0].y);
      for (let i = 1; i < ambPoly.length; i++) ctx.lineTo(ambPoly[i].x, ambPoly[i].y);
      ctx.closePath();
      ctx.clip();

      const innerAmb = Math.min(6, penumbraRadius * 0.2);
      const gAmb = ctx.createRadialGradient(ox, oy, innerAmb, ox, oy, penumbraRadius);
      gAmb.addColorStop(
        0,
        `rgba(0, 0, 0, ${(w.status === "falling" ? 0.6 * fallingFade : 0.78) * dimFade})`
      );
      gAmb.addColorStop(
        0.55,
        `rgba(0, 0, 0, ${(w.status === "falling" ? 0.3 * fallingFade : LIGHTING_CONFIG.penumbraCut) * dimFade})`
      );
      gAmb.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = gAmb;
      ctx.fillRect(ox - penumbraRadius, oy - penumbraRadius, penumbraRadius * 2, penumbraRadius * 2);
      ctx.restore();
    }
  }

  // 3. Cono principal 360° de la lámpara con raycasting exacto
  let conePoly = [];
  if (w.status !== "falling" && coneRange > 4) {
    conePoly = castLightCone(
      ox,
      oy,
      w.aim,
      LIGHTING_CONFIG.coneHalfFov,
      coneRange,
      nearSegs,
      nearCorners,
      40
    );

    if (conePoly.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      for (let i = 0; i < conePoly.length; i++) ctx.lineTo(conePoly[i].x, conePoly[i].y);
      ctx.closePath();
      ctx.clip();

      const innerCone = Math.min(8, coneRange * 0.15);
      const gCone = ctx.createRadialGradient(ox, oy, innerCone, ox, oy, coneRange);
      gCone.addColorStop(0, `rgba(0, 0, 0, ${dimFade})`);
      gCone.addColorStop(0.65, `rgba(0, 0, 0, ${0.94 * dimFade})`);
      gCone.addColorStop(0.88, `rgba(0, 0, 0, ${0.55 * dimFade})`);
      gCone.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = gCone;
      ctx.fillRect(ox - coneRange, oy - coneRange, coneRange * 2, coneRange * 2);
      ctx.restore();
    }
  }

  // Halo tenue alrededor del portal de salida (96px de alto)
  const ex = level.exitPos.x;
  const ey = level.exitPos.y - 46;
  const exitR = 78 + Math.sin(time * 3.2) * 6;
  const gExit = ctx.createRadialGradient(ex, ey, 8, ex, ey, exitR);
  gExit.addColorStop(0, "rgba(0, 0, 0, 0.85)");
  gExit.addColorStop(0.6, "rgba(0, 0, 0, 0.34)");
  gExit.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = gExit;
  ctx.beginPath();
  ctx.arc(ex, ey, exitR, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Componer oscuridad en el canvas principal (espacio de pantalla)
  mainCtx.save();
  mainCtx.drawImage(lightCanvas, 0, 0);

  // 4. Tinte cálido aditivo del haz de la lámpara
  if (conePoly.length > 1 && coneRange > 4) {
    mainCtx.translate(-camera.x, -camera.y);
    mainCtx.globalCompositeOperation = "lighter";
    mainCtx.beginPath();
    mainCtx.moveTo(ox, oy);
    for (let i = 0; i < conePoly.length; i++) mainCtx.lineTo(conePoly[i].x, conePoly[i].y);
    mainCtx.closePath();

    const innerWarm = Math.min(4, coneRange * 0.12);
    const warm = mainCtx.createRadialGradient(ox, oy, innerWarm, ox, oy, coneRange);
    warm.addColorStop(0, `rgba(255, 214, 118, ${0.22 * dimFade})`);
    warm.addColorStop(0.45, `rgba(255, 168, 76, ${0.10 * dimFade})`);
    warm.addColorStop(1, "rgba(255, 130, 40, 0)");
    mainCtx.fillStyle = warm;
    mainCtx.fill();
  }

  mainCtx.restore();
}
