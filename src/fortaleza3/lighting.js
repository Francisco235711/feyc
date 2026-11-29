/**
 * Motor de iluminación dinámica 2D por raycasting adaptado a vista lateral con cámara scroll.
 * Proyecta sombras nítidas contra suelos, techos y muros sólidos del nivel.
 */

import { castLightCone, castAmbientPolygon } from "./geometry";

export const LIGHTING_CONFIG = {
  coneHalfFov: (27 * Math.PI) / 180, // 54° de apertura total
  coneRange: 300,
  penumbraRadius: 96,
  penumbraCut: 0.48,
  ambientDarkness: 0.96,
};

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

  // Origen de la lámpara a la altura del torso/mano del guerrero
  const ox = w.pos.x;
  const oy = w.pos.y - 4;

  const flicker = 1 + Math.sin(time * 12) * 0.016 + Math.sin(time * 27) * 0.011;
  const coneRange = LIGHTING_CONFIG.coneRange * flicker;
  const penumbraRadius = LIGHTING_CONFIG.penumbraRadius * (0.98 + flicker * 0.02);

  const { nearSegs, nearCorners } = filterNearbyGeometry(
    ox,
    coneRange,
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
  const ambPoly = castAmbientPolygon(ox, oy, penumbraRadius, nearSegs, 44);
  if (ambPoly.length > 2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ambPoly[0].x, ambPoly[0].y);
    for (let i = 1; i < ambPoly.length; i++) ctx.lineTo(ambPoly[i].x, ambPoly[i].y);
    ctx.closePath();
    ctx.clip();

    const gAmb = ctx.createRadialGradient(ox, oy, 6, ox, oy, penumbraRadius);
    gAmb.addColorStop(0, `rgba(0, 0, 0, ${w.status === "falling" ? 0.28 : 0.72})`);
    gAmb.addColorStop(0.55, `rgba(0, 0, 0, ${w.status === "falling" ? 0.14 : LIGHTING_CONFIG.penumbraCut})`);
    gAmb.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = gAmb;
    ctx.fillRect(ox - penumbraRadius, oy - penumbraRadius, penumbraRadius * 2, penumbraRadius * 2);
    ctx.restore();
  }

  // 3. Cono principal 360° de la lámpara con raycasting exacto
  let conePoly = [];
  if (w.status !== "falling") {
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

      const gCone = ctx.createRadialGradient(ox, oy, 8, ox, oy, coneRange);
      gCone.addColorStop(0, "rgba(0, 0, 0, 1)");
      gCone.addColorStop(0.65, "rgba(0, 0, 0, 0.94)");
      gCone.addColorStop(0.88, "rgba(0, 0, 0, 0.55)");
      gCone.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = gCone;
      ctx.fillRect(ox - coneRange, oy - coneRange, coneRange * 2, coneRange * 2);
      ctx.restore();
    }
  }

  // Halo tenue alrededor de la puerta de salida
  const ex = level.exitPos.x;
  const ey = level.exitPos.y - 26;
  const exitR = 64 + Math.sin(time * 3.2) * 6;
  const gExit = ctx.createRadialGradient(ex, ey, 6, ex, ey, exitR);
  gExit.addColorStop(0, "rgba(0, 0, 0, 0.72)");
  gExit.addColorStop(0.6, "rgba(0, 0, 0, 0.25)");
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
  if (conePoly.length > 1) {
    mainCtx.translate(-camera.x, -camera.y);
    mainCtx.globalCompositeOperation = "lighter";
    mainCtx.beginPath();
    mainCtx.moveTo(ox, oy);
    for (let i = 0; i < conePoly.length; i++) mainCtx.lineTo(conePoly[i].x, conePoly[i].y);
    mainCtx.closePath();

    const warm = mainCtx.createRadialGradient(ox, oy, 4, ox, oy, coneRange);
    warm.addColorStop(0, "rgba(255, 214, 118, 0.22)");
    warm.addColorStop(0.45, "rgba(255, 168, 76, 0.10)");
    warm.addColorStop(1, "rgba(255, 130, 40, 0)");
    mainCtx.fillStyle = warm;
    mainCtx.fill();
  }

  mainCtx.restore();
}
