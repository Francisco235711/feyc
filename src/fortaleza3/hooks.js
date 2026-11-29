/**
 * Controlador unificado de entrada (Teclado/Mouse + Táctil) y conversión exacta
 * de coordenadas de pantalla a coordenadas lógicas internas del canvas (`object-fit: contain`).
 */

import { useEffect } from "react";

export function createUnifiedInput(initialAimX = 240, initialAimY = 360) {
  return {
    keys: new Set(),
    pad: { x: 0, y: 0, jump: false },
    // Salida unificada que consumen las físicas del jugador
    moveX: 0,
    moveY: 0,
    jump: false,
    aimX: initialAimX,
    aimY: initialAimY,
    aimActive: false,
    // Rastreo de puntero táctil para apuntar 360° en el canvas sin interferir con el pad
    aimPointerId: null,
  };
}

/** Recalcula moveX/moveY/jump unificados a partir de teclado + pad táctil. */
export function syncUnifiedInput(input) {
  const k = input.keys;
  let kx = 0;
  let ky = 0;
  if (k.has("KeyA") || k.has("ArrowLeft")) kx -= 1;
  if (k.has("KeyD") || k.has("ArrowRight")) kx += 1;
  if (k.has("KeyW") || k.has("ArrowUp")) ky -= 1;
  if (k.has("KeyS") || k.has("ArrowDown")) ky += 1;

  const mx = kx !== 0 ? kx : input.pad.x;
  const my = ky !== 0 ? ky : input.pad.y;

  input.moveX = Math.max(-1, Math.min(1, mx));
  input.moveY = Math.max(-1, Math.min(1, my));
  input.jump = k.has("Space") || input.pad.jump;
}

/**
 * Traduce coordenadas de cliente (mouse/touch) a coordenadas lógicas internas del canvas,
 * contemplando redimensionamiento dinámico y posible letterboxing de `object-fit: contain`.
 */
export function clientToLogical(clientX, clientY, canvas) {
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  const logicalAspect = canvas.width / canvas.height;
  const visualAspect = rect.width / rect.height;

  let renderW = rect.width;
  let renderH = rect.height;
  let offsetX = 0;
  let offsetY = 0;

  if (visualAspect > logicalAspect) {
    renderW = rect.height * logicalAspect;
    offsetX = (rect.width - renderW) / 2;
  } else if (visualAspect < logicalAspect) {
    renderH = rect.width / logicalAspect;
    offsetY = (rect.height - renderH) / 2;
  }

  const nx = (clientX - rect.left - offsetX) / renderW;
  const ny = (clientY - rect.top - offsetY) / renderH;

  return {
    x: Math.max(0, Math.min(canvas.width, nx * canvas.width)),
    y: Math.max(0, Math.min(canvas.height, ny * canvas.height)),
  };
}

/**
 * Hook de bucle rAF estable con clamp de delta time (60 FPS sin re-renders de React).
 */
export function useGameLoop(active, onTick) {
  useEffect(() => {
    if (!active) return undefined;
    let raf = 0;
    let last = performance.now();

    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      onTick(dt, now / 1000);
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active, onTick]);
}

/**
 * Hook unificado de entradas:
 * - Teclado (WASD / Flechas / Espacio)
 * - Mouse 360° con recálculo dinámico ante resize / orientationchange
 * - Detección de interacción táctil híbrida
 */
export function useUnifiedInput(stateRef, canvasRef, onTouchDetected) {
  useEffect(() => {
    let lastClient = null;

    const updateMouseLogical = (clientX, clientY) => {
      const canvas = canvasRef.current;
      const st = stateRef.current;
      if (!canvas || !st) return;
      const pt = clientToLogical(clientX, clientY, canvas);
      if (!pt) return;
      st.input.aimX = pt.x;
      st.input.aimY = pt.y;
      st.input.aimActive = true;
    };

    const onKeyDown = (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      const st = stateRef.current;
      if (!st) return;
      st.input.keys.add(e.code);
      syncUnifiedInput(st.input);
    };

    const onKeyUp = (e) => {
      const st = stateRef.current;
      if (!st) return;
      st.input.keys.delete(e.code);
      syncUnifiedInput(st.input);
    };

    const onBlur = () => {
      const st = stateRef.current;
      if (!st) return;
      st.input.keys.clear();
      st.input.pad.x = 0;
      st.input.pad.y = 0;
      st.input.pad.jump = false;
      st.input.aimPointerId = null;
      syncUnifiedInput(st.input);
    };

    const onPointerMove = (e) => {
      if (e.pointerType === "touch") {
        onTouchDetected?.();
        return;
      }
      lastClient = { x: e.clientX, y: e.clientY };
      updateMouseLogical(e.clientX, e.clientY);
    };

    const onPointerDown = (e) => {
      if (e.pointerType === "touch") {
        onTouchDetected?.();
      }
    };

    // Recalcular posición lógica del puntero si la ventana cambia de tamaño o rota
    const onViewportChange = () => {
      if (lastClient) {
        updateMouseLogical(lastClient.x, lastClient.y);
      }
    };

    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined" && canvasRef.current) {
      resizeObserver = new ResizeObserver(onViewportChange);
      resizeObserver.observe(canvasRef.current);
    }

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("orientationchange", onViewportChange);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("orientationchange", onViewportChange);
    };
  }, [stateRef, canvasRef, onTouchDetected]);
}
