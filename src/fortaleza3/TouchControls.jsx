import React, { useRef } from "react";
import { syncUnifiedInput } from "./hooks";

/**
 * Controles táctiles adaptativos y minimalistas (joystick virtual + botón de salto).
 * Se muestran automáticamente en dispositivos con `pointer: coarse` / `hover: none`
 * o tras detectar entrada táctil, compartiendo el mismo `stateRef.current.input`.
 */
export default function TouchControls({ stateRef, visible }) {
  const padRef = useRef(null);
  const knobRef = useRef(null);
  const padPointerIdRef = useRef(null);
  const jumpPointerIdRef = useRef(null);

  const updateStickFromEvent = (e) => {
    const padEl = padRef.current;
    const st = stateRef.current;
    if (!padEl || !st) return;

    const rect = padEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;

    const rawDx = e.clientX - cx;
    const rawDy = e.clientY - cy;
    const dist = Math.hypot(rawDx, rawDy);
    const clamped = Math.min(dist, maxR);
    const ang = Math.atan2(rawDy, rawDx);

    const nx = maxR > 0 ? (Math.cos(ang) * clamped) / maxR : 0;
    const ny = maxR > 0 ? (Math.sin(ang) * clamped) / maxR : 0;

    if (knobRef.current) {
      knobRef.current.style.transform = `translate(${Math.cos(ang) * clamped}px, ${Math.sin(ang) * clamped}px)`;
    }

    st.input.pad.x = Math.abs(nx) > 0.18 ? nx : 0;
    st.input.pad.y = Math.abs(ny) > 0.25 ? ny : 0;
    syncUnifiedInput(st.input);
  };

  const resetStick = () => {
    padPointerIdRef.current = null;
    if (knobRef.current) {
      knobRef.current.style.transform = "translate(0px, 0px)";
    }
    const st = stateRef.current;
    if (!st) return;
    st.input.pad.x = 0;
    st.input.pad.y = 0;
    syncUnifiedInput(st.input);
  };

  const onPadDown = (e) => {
    e.stopPropagation();
    if (padPointerIdRef.current !== null) return;
    padPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateStickFromEvent(e);
  };

  const onPadMove = (e) => {
    if (e.pointerId !== padPointerIdRef.current) return;
    e.stopPropagation();
    updateStickFromEvent(e);
  };

  const onPadUp = (e) => {
    if (e.pointerId !== padPointerIdRef.current) return;
    e.stopPropagation();
    resetStick();
  };

  const onJumpDown = (e) => {
    e.stopPropagation();
    jumpPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const st = stateRef.current;
    if (!st) return;
    st.input.pad.jump = true;
    syncUnifiedInput(st.input);
  };

  const onJumpUp = (e) => {
    if (e.pointerId !== jumpPointerIdRef.current) return;
    e.stopPropagation();
    jumpPointerIdRef.current = null;
    const st = stateRef.current;
    if (!st) return;
    st.input.pad.jump = false;
    syncUnifiedInput(st.input);
  };

  if (!visible) return null;

  return (
    <div className="f3-touch-layer" aria-hidden="true">
      {/* Cruceta / Joystick virtual izquierdo (izquierda/derecha + subir/bajar escaleras) */}
      <div
        ref={padRef}
        className="f3-touch-pad"
        onPointerDown={onPadDown}
        onPointerMove={onPadMove}
        onPointerUp={onPadUp}
        onPointerCancel={onPadUp}
      >
        <span className="f3-pad-arrow f3-pad-up">▲</span>
        <span className="f3-pad-arrow f3-pad-down">▼</span>
        <span className="f3-pad-arrow f3-pad-left">◀</span>
        <span className="f3-pad-arrow f3-pad-right">▶</span>
        <div ref={knobRef} className="f3-touch-knob" />
      </div>

      {/* Botón compacto de salto (el resto de la pantalla permite arrastrar para apuntar 360°) */}
      <button
        type="button"
        className="f3-touch-jump"
        onPointerDown={onJumpDown}
        onPointerUp={onJumpUp}
        onPointerCancel={onJumpUp}
      >
        ⬆
      </button>
    </div>
  );
}
