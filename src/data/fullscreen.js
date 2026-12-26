/**
 * Utilidades seguras para activar/desactivar pantalla completa (Fullscreen API)
 * en juegos móviles, respetando la orientación requerida y sin lanzar errores
 * cuando el navegador exige un gesto de usuario o no soporta la API (ej. iOS Safari).
 */

/** Indica si el documento soporta Fullscreen API estándar o prefijada (WebKit). */
export function isFullscreenSupported(
  doc = typeof document !== "undefined" ? document : null
) {
  const el = doc?.documentElement;
  if (!el) return false;
  return (
    typeof el.requestFullscreen === "function" ||
    typeof el.webkitRequestFullscreen === "function"
  );
}

/** Indica si actualmente el documento se encuentra en modo pantalla completa. */
export function isDocumentFullscreen(
  doc = typeof document !== "undefined" ? document : null
) {
  if (!doc) return false;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

/** Decide si corresponde intentar entrar en pantalla completa móvil en el estado actual. */
export function shouldAttemptMobileFullscreen({
  isGameRoute,
  requiresLandscape,
  isTouchDevice,
  width,
  height,
  alreadyFullscreen,
}) {
  if (!isGameRoute || !isTouchDevice || alreadyFullscreen) return false;
  if (requiresLandscape) {
    return Number.isFinite(width) && Number.isFinite(height) && width > height;
  }
  return true;
}

/** Intenta activar pantalla completa ocultando UI de navegación en Android Chrome. */
export async function enterMobileFullscreen(
  doc = typeof document !== "undefined" ? document : null
) {
  const el = doc?.documentElement;
  if (!el || isDocumentFullscreen(doc)) return false;

  try {
    if (typeof el.requestFullscreen === "function") {
      try {
        await el.requestFullscreen({ navigationUI: "hide" });
        return true;
      } catch (err) {
        if (err?.name === "TypeError") {
          await el.requestFullscreen();
          return true;
        }
        return false;
      }
    }
    if (typeof el.webkitRequestFullscreen === "function") {
      await el.webkitRequestFullscreen();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Sale de pantalla completa de forma segura si el documento está en fullscreen. */
export async function exitMobileFullscreen(
  doc = typeof document !== "undefined" ? document : null
) {
  if (!doc || !isDocumentFullscreen(doc)) return false;

  try {
    if (typeof doc.exitFullscreen === "function") {
      await doc.exitFullscreen();
      return true;
    }
    if (typeof doc.webkitExitFullscreen === "function") {
      await doc.webkitExitFullscreen();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
