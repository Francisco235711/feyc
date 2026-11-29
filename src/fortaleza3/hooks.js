/**
 * Hooks reutilizables del motor de Fortaleza 3:
 * - useGameLoop: bucle requestAnimationFrame estable con clamp de delta time.
 * - useMazeInput: captura teclado (WASD / Flechas) y cursor 360° en coordenadas del canvas.
 */

import { useEffect } from "react";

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

export function useMazeInput(stateRef, canvasRef) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      stateRef.current.keys.add(e.code);
    };

    const onKeyUp = (e) => {
      stateRef.current.keys.delete(e.code);
    };

    const onBlur = () => {
      stateRef.current.keys.clear();
    };

    const onPointerMove = (e) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      stateRef.current.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      stateRef.current.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
      stateRef.current.mouse.active = true;
    };

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pointermove", onPointerMove);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [stateRef, canvasRef]);
}
