import React, { useState, useEffect } from "react";
import "../design/rotate-overlay.css";

/**
 * Función pura que determina si se debe mostrar el aviso de rotación.
 * Nunca bloquea en PC (no táctil), aunque la ventana sea angosta.
 */
export function shouldShowRotateOverlay({
  isTouchDevice,
  width,
  height,
  orientation = "landscape",
}) {
  if (!isTouchDevice) return false;
  if (orientation === "landscape") return height > width;
  if (orientation === "portrait") return width > height;
  return false;
}

function detectNeedsLandscape() {
  if (typeof window === "undefined") return false;
  const isTouchDevice =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse), (hover: none)").matches;
  return shouldShowRotateOverlay({
    isTouchDevice,
    width: window.innerWidth,
    height: window.innerHeight,
    orientation: "landscape",
  });
}

/**
 * Hook que detecta si el dispositivo táctil actual está en vertical
 * y requiere girar la pantalla a horizontal para jugar.
 */
export function useRequiresLandscape(enabled = true) {
  const [needsLandscape, setNeedsLandscape] = useState(() =>
    enabled ? detectNeedsLandscape() : false
  );

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      setNeedsLandscape(false);
      return undefined;
    }

    const update = () => {
      setNeedsLandscape(detectNeedsLandscape());
    };

    update();

    const mqPortrait =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(orientation: portrait)")
        : null;
    const mqPointer =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(pointer: coarse), (hover: none)")
        : null;

    const addMqListener = (mq, fn) => {
      if (!mq) return;
      if (typeof mq.addEventListener === "function") mq.addEventListener("change", fn);
      else if (typeof mq.addListener === "function") mq.addListener(fn);
    };
    const removeMqListener = (mq, fn) => {
      if (!mq) return;
      if (typeof mq.removeEventListener === "function") mq.removeEventListener("change", fn);
      else if (typeof mq.removeListener === "function") mq.removeListener(fn);
    };

    addMqListener(mqPortrait, update);
    addMqListener(mqPointer, update);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);

    return () => {
      removeMqListener(mqPortrait, update);
      removeMqListener(mqPointer, update);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, [enabled]);

  return needsLandscape;
}

export default function RotateDeviceOverlay({ active, onExit = null }) {
  if (!active) return null;

  return (
    <div
      className="rotate-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Gira tu celular a horizontal"
    >
      <div className="rotate-overlay-card">
        <div className="rotate-phone-stage" aria-hidden="true">
          <div className="rotate-phone-frame">
            <div className="rotate-phone-screen" />
            <div className="rotate-phone-home" />
          </div>
        </div>
        <h2 className="rotate-overlay-title">GIRA TU CELULAR</h2>
        <p className="rotate-overlay-subtitle">
          Pon la pantalla en horizontal para jugar
        </p>
        {onExit && (
          <button
            type="button"
            className="rotate-overlay-btn"
            onClick={onExit}
          >
            ← VOLVER
          </button>
        )}
      </div>
    </div>
  );
}
