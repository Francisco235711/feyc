/**
 * Utilidades puras para lectura y normalización del giroscopio (DeviceOrientationEvent)
 * adaptadas a orientación vertical (0°/180°) y horizontal (90°/270°).
 */

/** Normaliza un ángulo de pantalla al múltiplo de 90° más cercano dentro de [0, 360). */
export function normalizeScreenAngle(angle) {
  if (typeof angle !== "number" || !Number.isFinite(angle)) return 0;
  const mod = ((angle % 360) + 360) % 360;
  return (Math.round(mod / 90) * 90) % 360;
}

/** Obtiene el ángulo actual de orientación de la pantalla de forma compatible entre navegadores. */
export function getScreenOrientationAngle(
  win = typeof window !== "undefined" ? window : null
) {
  if (Number.isFinite(win?.screen?.orientation?.angle)) {
    return normalizeScreenAngle(win.screen.orientation.angle);
  }
  if (typeof win?.orientation === "number" && Number.isFinite(win.orientation)) {
    return normalizeScreenAngle(win.orientation);
  }
  if (win && win.innerWidth > win.innerHeight) {
    return 90;
  }
  return 0;
}

/**
 * Extrae los grados de inclinación lateral respecto a la orientación actual de pantalla.
 * Negativo = inclinar a la izquierda, positivo = inclinar a la derecha.
 */
export function extractLateralTiltDegrees(event, screenAngle) {
  const angle = normalizeScreenAngle(screenAngle);
  if (angle === 90) {
    return Number.isFinite(event?.beta) ? event.beta : null;
  }
  if (angle === 270) {
    return Number.isFinite(event?.beta) ? -event.beta : null;
  }
  if (angle === 180) {
    return Number.isFinite(event?.gamma) ? -event.gamma : null;
  }
  return Number.isFinite(event?.gamma) ? event.gamma : null;
}

/**
 * Normaliza la inclinación lateral en grados a una fuerza continua en [-1, 1]
 * aplicando zona muerta suave (sin salto al salir de deadzoneDegrees).
 */
export function normalizeTiltForce(
  tiltDegrees,
  { maxDegrees = 25, deadzoneDegrees = 2.5 } = {}
) {
  if (tiltDegrees === null || !Number.isFinite(tiltDegrees)) return 0;
  const abs = Math.abs(tiltDegrees);
  if (abs <= deadzoneDegrees) return 0;
  const span = Math.max(1, maxDegrees - deadzoneDegrees);
  return Math.sign(tiltDegrees) * Math.min(1, (abs - deadzoneDegrees) / span);
}

/** Filtro pasa-bajos para suavizar lecturas de inclinación en [-1, 1]. */
export function smoothTilt(prev, target, alpha = 0.35) {
  const p = Number.isFinite(prev) ? prev : 0;
  const t = Number.isFinite(target) ? target : 0;
  const next = p + (t - p) * alpha;
  return Math.max(-1, Math.min(1, next));
}

/**
 * Calcula los grados de inclinación lateral a partir del acelerómetro
 * (DeviceMotionEvent.accelerationIncludingGravity) como respaldo en dispositivos
 * sin giroscopio físico (ej. Samsung Galaxy A06).
 * Negativo = inclinar a la izquierda, positivo = inclinar a la derecha.
 */
export function extractAccelerometerTiltDegrees(accel, screenAngle) {
  const x = accel?.x;
  const y = accel?.y;
  const z = accel?.z;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  if (Math.hypot(x, y, z) < 0.5) return null;

  const angle = normalizeScreenAngle(screenAngle);
  if (angle === 90) {
    const polarity = (x + z) >= 0 ? 1 : -1;
    return polarity * Math.atan2(y, Math.hypot(x, z)) * (180 / Math.PI);
  }
  if (angle === 270) {
    const polarity = (-x + z) >= 0 ? 1 : -1;
    return (-polarity) * Math.atan2(y, Math.hypot(x, z)) * (180 / Math.PI);
  }
  if (angle === 180) {
    const polarity = (-y + z) >= 0 ? 1 : -1;
    return polarity * Math.atan2(x, Math.hypot(y, z)) * (180 / Math.PI);
  }
  const polarity = (y + z) >= 0 ? 1 : -1;
  return (-polarity) * Math.atan2(x, Math.hypot(y, z)) * (180 / Math.PI);
}
