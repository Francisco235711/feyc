import React, { useRef, useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "../design/fortaleza3.css";
import {
  VIEW_WIDTH,
  VIEW_HEIGHT,
  buildSideLevel,
  renderSideLevelToCanvas,
} from "../fortaleza3/level";
import { ParticleSystem } from "../fortaleza3/particles";
import { createLightingBuffer, drawLightingOverlay } from "../fortaleza3/lighting";
import {
  createWarrior,
  updateWarrior,
  drawWarrior,
  createInitialShadows,
  updateShadows,
  drawShadows,
  drawShadowGlints,
  drawExitDoor,
} from "../fortaleza3/entities";
import { AbyssAudio } from "../fortaleza3/audio";
import {
  createUnifiedInput,
  clientToLogical,
  useGameLoop,
  useUnifiedInput,
} from "../fortaleza3/hooks";
import TouchControls from "../fortaleza3/TouchControls";

function buildSessionState(variantIndex = 0) {
  const level = buildSideLevel(variantIndex);
  const warrior = createWarrior(level.startPos);
  const shadows = createInitialShadows(level);

  return {
    level,
    levelCanvas: renderSideLevelToCanvas(level, null),
    warrior,
    shadows,
    nextShadowId: shadows.length + 1,
    dissipatedCount: 0,
    spawnTimer: 3.5,
    camera: { x: 0, y: 0 },
    input: createUnifiedInput(warrior.pos.x + 120, warrior.pos.y - 4),
    shake: 0,
    elapsed: 0,
    hudAccum: 0,
    phase: "playing", // "playing" | "defeat" | "victory"
    victorySoundPlayed: false,
  };
}

export default function Fortaleza3() {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const lightBufferRef = useRef(null);
  const particlesRef = useRef(new ParticleSystem(450));
  const audioRef = useRef(null);
  const stateRef = useRef(null);
  const variantRef = useRef(0);

  if (!stateRef.current) {
    stateRef.current = buildSessionState(0);
  }

  const [uiPhase, setUiPhase] = useState("start"); // "start" | "playing" | "defeat" | "victory"
  const [muted, setMuted] = useState(false);
  const [touchDetected, setTouchDetected] = useState(false);
  const [hud, setHud] = useState({
    dissipated: 0,
    elapsed: 0,
  });

  useEffect(() => {
    lightBufferRef.current = createLightingBuffer(VIEW_WIDTH, VIEW_HEIGHT);
    audioRef.current = new AbyssAudio();
    return () => {
      audioRef.current?.dispose();
    };
  }, []);

  const handleTouchDetected = useCallback(() => {
    setTouchDetected((prev) => (prev ? prev : true));
  }, []);

  // Controlador híbrido unificado (teclado + mouse con recálculo dinámico ante resize)
  useUnifiedInput(stateRef, canvasRef, handleTouchDetected);

  const launchGame = useCallback(
    (switchVariant = false) => {
      if (switchVariant) {
        variantRef.current = (variantRef.current + 1) % stateRef.current.level.totalVariants;
      }
      particlesRef.current.clear();
      const next = buildSessionState(variantRef.current);
      stateRef.current = next;
      audioRef.current?.init();
      audioRef.current?.setMuted(muted);
      setHud({ dissipated: 0, elapsed: 0 });
      setUiPhase("playing");
    },
    [muted]
  );

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioRef.current?.setMuted(next);
  };

  // Bucle principal 60 FPS (resolución lógica fija VIEW_WIDTH x VIEW_HEIGHT)
  const onTick = useCallback((dt, time) => {
    const st = stateRef.current;
    const canvas = canvasRef.current;
    const lightBuf = lightBufferRef.current;
    const particles = particlesRef.current;
    const audio = audioRef.current;
    if (!st || !canvas || !lightBuf || !audio) return;

    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    if (st.phase === "playing") {
      st.elapsed += dt;
      updateWarrior(st, dt, particles);
      updateShadows(st, dt, time, particles, audio);
      particles.update(dt);
      st.shake *= Math.pow(0.86, dt * 60);

      // Seguimiento suave de cámara horizontal con adelanto hacia donde apunta la lámpara
      const lookAhead = Math.cos(st.warrior.aim) * 55;
      const targetCamX = Math.max(
        0,
        Math.min(st.level.width - VIEW_WIDTH, st.warrior.pos.x - VIEW_WIDTH * 0.45 + lookAhead)
      );
      st.camera.x += (targetCamX - st.camera.x) * Math.min(1, dt * 6.5);
      st.camera.y = 0;

      if (st.phase === "victory" && !st.victorySoundPlayed) {
        st.victorySoundPlayed = true;
        audio.setBurnIntensity(0);
        audio.playVictory();
        setHud({ dissipated: st.dissipatedCount, elapsed: Math.floor(st.elapsed) });
        setUiPhase("victory");
      } else if (st.phase === "defeat") {
        audio.setBurnIntensity(0);
        setHud({ dissipated: st.dissipatedCount, elapsed: Math.floor(st.elapsed) });
        setUiPhase("defeat");
      } else {
        st.hudAccum += dt;
        if (st.hudAccum >= 0.15) {
          st.hudAccum = 0;
          setHud({ dissipated: st.dissipatedCount, elapsed: Math.floor(st.elapsed) });
        }
      }
    } else {
      particles.update(dt);
    }

    /* ==================== RENDERIZADO LATERAL PIXEL-PERFECT ==================== */
    ctx.save();
    ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

    const shakeX = st.shake > 0.4 ? Math.round((Math.random() - 0.5) * st.shake) : 0;
    const shakeY = st.shake > 0.4 ? Math.round((Math.random() - 0.5) * st.shake) : 0;
    const camX = Math.round(st.camera.x);
    const camY = Math.round(st.camera.y);

    // 1..5. Mundo desplazado por cámara
    ctx.save();
    ctx.translate(-camX + shakeX, -camY + shakeY);
    ctx.drawImage(st.levelCanvas, 0, 0);
    drawExitDoor(ctx, st.level.exitPos, time, particles);
    particles.draw(ctx, "world");
    drawShadows(ctx, st.shadows, time, null);
    drawWarrior(ctx, st.warrior, time, null);
    ctx.restore();

    // 6. Iluminación dinámica 360° con raycasting contra suelos, techos y muros
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawLightingOverlay(ctx, lightBuf, st, time);
    ctx.restore();

    // 7. Destellos cercanos en penumbra + partículas luminosas por encima
    ctx.save();
    ctx.translate(-camX + shakeX, -camY + shakeY);
    drawShadowGlints(ctx, st, time);
    particles.draw(ctx, "glow");
    ctx.restore();

    ctx.restore();
  }, []);

  useGameLoop(uiPhase !== "start", onTick);

  // Apuntado 360° directo mediante toque/drag sobre cualquier punto del lienzo
  const updateTouchAim = (e) => {
    const canvas = canvasRef.current;
    const st = stateRef.current;
    if (!canvas || !st) return;
    const pt = clientToLogical(e.clientX, e.clientY, canvas);
    if (!pt) return;
    st.input.aimX = pt.x;
    st.input.aimY = pt.y;
    st.input.aimActive = true;
  };

  const onCanvasPointerDown = (e) => {
    if (e.pointerType !== "touch" || uiPhase !== "playing") return;
    handleTouchDetected();
    const st = stateRef.current;
    if (!st) return;
    st.input.aimPointerId = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateTouchAim(e);
  };

  const onCanvasPointerMove = (e) => {
    const st = stateRef.current;
    if (!st || e.pointerType !== "touch" || e.pointerId !== st.input.aimPointerId) return;
    updateTouchAim(e);
  };

  const onCanvasPointerUp = (e) => {
    const st = stateRef.current;
    if (!st || e.pointerId !== st.input.aimPointerId) return;
    st.input.aimPointerId = null;
  };

  return (
    <div className="f3-page" data-touch={touchDetected ? "true" : "false"}>
      <div className="f3-shell">
        {/* Barra superior intrínseca autoajustable */}
        <header className="f3-topbar">
          <div className="f3-topbar-group">
            <button type="button" className="f3-mini-btn" onClick={() => navigate("/fortaleza")}>
              ← MENÚ
            </button>
            <button type="button" className="f3-mini-btn" onClick={toggleMute} aria-label="Sonido">
              {muted ? "🔇" : "🔊"}
            </button>
          </div>

          <div className="f3-topbar-group">
            <span className="f3-stat-pill">👁️ {hud.dissipated}</span>
            <span className="f3-stat-pill">⏱️ {hud.elapsed}s</span>
          </div>
        </header>

        {/* Contenedor proporcional fluido del lienzo (resolución lógica fija) */}
        <main className="f3-stage-wrap">
          <canvas
            ref={canvasRef}
            width={VIEW_WIDTH}
            height={VIEW_HEIGHT}
            className="f3-canvas"
            onPointerDown={onCanvasPointerDown}
            onPointerMove={onCanvasPointerMove}
            onPointerUp={onCanvasPointerUp}
            onPointerCancel={onCanvasPointerUp}
          />

          {/* Controles táctiles adaptativos (solo visibles en pointer: coarse o tras toque) */}
          <TouchControls stateRef={stateRef} visible={uiPhase === "playing"} />

          {/* Pantalla Inicial (sin textos motivacionales ni diálogos) */}
          {uiPhase === "start" && (
            <div className="f3-overlay">
              <div className="f3-emblem">🕯️</div>
              <h1 className="f3-title">EL ABISMO DE LAS SOMBRAS</h1>
              <div className="f3-controls-grid">
                <div className="f3-control-badge">A / D · ⬅ ➡</div>
                <div className="f3-control-badge">W / S · 🪜</div>
                <div className="f3-control-badge">ESPACIO · ⬆</div>
                <div className="f3-control-badge">🖱️ / 👆 360°</div>
              </div>
              <div className="f3-actions">
                <button type="button" className="f3-btn f3-btn-primary" onClick={() => launchGame(false)}>
                  ▶ ENTRAR
                </button>
                <button type="button" className="f3-btn f3-btn-ghost" onClick={() => navigate("/fortaleza")}>
                  ← VOLVER
                </button>
              </div>
            </div>
          )}

          {/* Pantalla de Derrota */}
          {uiPhase === "defeat" && (
            <div className="f3-overlay f3-overlay-defeat">
              <h2 className="f3-title f3-title-danger">CAÍSTE EN LA OSCURIDAD</h2>
              <div className="f3-result-row">
                <span>👁️ {hud.dissipated}</span>
                <span>⏱️ {hud.elapsed}s</span>
              </div>
              <div className="f3-actions">
                <button type="button" className="f3-btn f3-btn-primary" onClick={() => launchGame(false)}>
                  ↻ REINTENTAR
                </button>
                <button type="button" className="f3-btn f3-btn-secondary" onClick={() => launchGame(true)}>
                  🗺️ OTRA RUTA
                </button>
                <button type="button" className="f3-btn f3-btn-ghost" onClick={() => navigate("/fortaleza")}>
                  ← SALIR
                </button>
              </div>
            </div>
          )}

          {/* Pantalla de Victoria */}
          {uiPhase === "victory" && (
            <div className="f3-overlay f3-overlay-victory">
              <h2 className="f3-title f3-title-win">SALIDA ALCANZADA</h2>
              <div className="f3-result-row">
                <span>👁️ {hud.dissipated}</span>
                <span>⏱️ {hud.elapsed}s</span>
              </div>
              <div className="f3-actions">
                <button type="button" className="f3-btn f3-btn-win" onClick={() => launchGame(true)}>
                  🗺️ OTRA RUTA
                </button>
                <button type="button" className="f3-btn f3-btn-ghost" onClick={() => navigate("/fortaleza")}>
                  ← FORTALEZA
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
