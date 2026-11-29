/**
 * Geometría 2D, raycasting exacto contra segmentos de muro y colisiones círculo-AABB.
 * Pensado para ejecutarse a 60 FPS sin asignaciones innecesarias.
 */

/** Intersección rayo (origen o, dirección unitaria d) contra segmento (a, b). */
export function raySegment(ox, oy, dx, dy, ax, ay, bx, by) {
  const sx = bx - ax;
  const sy = by - ay;
  const den = dx * sy - dy * sx;
  if (Math.abs(den) < 1e-9) return Infinity;
  const qx = ax - ox;
  const qy = ay - oy;
  const t = (qx * sy - qy * sx) / den;
  if (t < 0) return Infinity;
  const u = (qx * dy - qy * dx) / den;
  return u >= 0 && u <= 1 ? t : Infinity;
}

/** Lanza un rayo contra una lista precalculada de segmentos [ax, ay, bx, by]. */
export function castRay(ox, oy, angle, segments, maxDist) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let best = maxDist;
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    const t = raySegment(ox, oy, dx, dy, s[0], s[1], s[2], s[3]);
    if (t < best) best = t;
  }
  return {
    x: ox + dx * best,
    y: oy + dy * best,
    dist: best,
    angle,
  };
}

/** Normaliza diferencia angular a [-PI, PI]. */
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Calcula el polígono exacto del cono de luz proyectado contra los muros del laberinto.
 * Combina barrido uniforme + rayos exactos hacia esquinas de muros dentro del FOV.
 */
export function castLightCone(ox, oy, aim, halfFov, range, segments, corners, uniformRays = 38) {
  const angles = [];
  const start = aim - halfFov;
  const span = halfFov * 2;

  for (let i = 0; i <= uniformRays; i++) {
    angles.push(start + (span * i) / uniformRays);
  }

  const r2 = (range + 8) * (range + 8);
  const eps = 0.0006;
  for (let i = 0; i < corners.length; i++) {
    const c = corners[i];
    const dx = c[0] - ox;
    const dy = c[1] - oy;
    if (dx * dx + dy * dy > r2) continue;
    const ang = Math.atan2(dy, dx);
    const diff = angleDiff(ang, aim);
    if (Math.abs(diff) <= halfFov) {
      const a = aim + diff;
      if (a - eps >= start && a - eps <= start + span) angles.push(a - eps);
      angles.push(a);
      if (a + eps >= start && a + eps <= start + span) angles.push(a + eps);
    }
  }

  angles.sort((a, b) => a - b);

  const pts = [];
  let prev = -999;
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i];
    if (a - prev < 0.00025) continue;
    prev = a;
    pts.push(castRay(ox, oy, a, segments, range));
  }
  return pts;
}

/**
 * Calcula un polígono radial 360° de penumbra cercana bloqueada por muros,
 * evitando que el jugador vea a través de paredes sólidas.
 */
export function castAmbientPolygon(ox, oy, radius, segments, rayCount = 48) {
  const pts = [];
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * Math.PI * 2;
    pts.push(castRay(ox, oy, a, segments, radius));
  }
  return pts;
}

/** Comprueba si el punto (tx, ty) está dentro del cono angular y con línea de visión despejada. */
export function isPointInLightCone(ox, oy, aim, halfFov, range, tx, ty, segments) {
  const dx = tx - ox;
  const dy = ty - oy;
  const dist = Math.hypot(dx, dy);
  if (dist > range) return false;
  if (dist < 4) return true;
  const ang = Math.atan2(dy, dx);
  if (Math.abs(angleDiff(ang, aim)) > halfFov) return false;
  const hit = castRay(ox, oy, ang, segments, dist);
  return hit.dist >= dist - 3;
}

/** Línea de visión directa entre dos puntos contra los segmentos de muro. */
export function hasLineOfSight(ox, oy, tx, ty, segments) {
  const dx = tx - ox;
  const dy = ty - oy;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return true;
  const hit = castRay(ox, oy, Math.atan2(dy, dx), segments, dist);
  return hit.dist >= dist - 2;
}

/** Resolución de colisión círculo contra rectángulo AABB con deslizamiento suave. */
export function resolveCircleWall(pos, r, wall) {
  const cx = Math.max(wall.x, Math.min(pos.x, wall.x + wall.w));
  const cy = Math.max(wall.y, Math.min(pos.y, wall.y + wall.h));
  const dx = pos.x - cx;
  const dy = pos.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return false;

  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    pos.x = cx + (dx / d) * r;
    pos.y = cy + (dy / d) * r;
  } else {
    const left = pos.x - wall.x;
    const right = wall.x + wall.w - pos.x;
    const top = pos.y - wall.y;
    const bottom = wall.y + wall.h - pos.y;
    const m = Math.min(left, right, top, bottom);
    if (m === left) pos.x = wall.x - r;
    else if (m === right) pos.x = wall.x + wall.w + r;
    else if (m === top) pos.y = wall.y - r;
    else pos.y = wall.y + wall.h + r;
  }
  return true;
}
