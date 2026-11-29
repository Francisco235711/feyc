import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import "../design/templanza.css";

// Imágenes
import montanaFondo from "../assets/templanza/montana.jpeg";
import monjeEquilibrado from "../assets/templanza/monjeequilibrado.png";
import monjeIzq1 from "../assets/templanza/monjedesequilibrio1izquierda.png";
import monjeIzq2 from "../assets/templanza/monjedesequilibrio2izquierda.png";
import monjeCaidaIzq from "../assets/templanza/monjecaida2izquierda.png";
import monjeDer1 from "../assets/templanza/monjedesequilibrio1derecha.png";
import monjeDer2 from "../assets/templanza/monjedesequilibrio2derecha.png";
import monjeCaidaDer from "../assets/templanza/monjecaida2derecha.png";

const WindParticles = ({ pattern }) => {
  return (
    <div className={`tmp4-wind-particles ${pattern}`}>
      {Array.from({ length: 15 }).map((_, i) => (
        <div key={i} className="tmp4-particle" style={{
          top: `${Math.random() * 100}%`,
          left: `${Math.random() * 100}%`,
          animationDelay: `${Math.random() * 2}s`,
          animationDuration: `${1 + Math.random() * 2}s`
        }} />
      ))}
    </div>
  );
};

// ============================================
// CONFIGURACIÓN DE FÍSICA
// ============================================
const PHYSICS_CONFIG = {
  GRAVITY: 0.25,          // Reducido a la mitad para que la caída sea más lenta
  MAX_WIND: 0.20,         // Reducido casi a la mitad para que no empuje tan violentamente
  INERTIA: 0.85,          // Fricción/inercia (lo dejamos igual)
  MAX_ANGLE: 75,          // Ángulo máximo antes de perder
  PLAYER_FORCE: 0.25,     // Aumentado para que el jugador tenga más control
  INSTABILITY_PENALTY: 1.5, // Penalti reducido (antes 1.8) para perdonar más los movimientos bruscos
  SURVIVAL_TIME: 30,      // Segundos para ganar
};

const WIND_PATTERNS = ['calm', 'gust', 'whirlwind'];

// ============================================
// CUSTOM HOOK: SISTEMA DE VIENTO DINÁMICO
// ============================================
function useWindSystem(isActive) {
  const [windForce, setWindForce] = useState(0);
  const [pattern, setPattern] = useState('calm');
  const patternRef = useRef('calm');
  const gustDirectionRef = useRef(1);
  const startTimeRef = useRef(performance.now());

  // Cambio de patrón cada 2 segundos
  useEffect(() => {
    if (!isActive) return;
    const intervalId = setInterval(() => {
      const newPattern = WIND_PATTERNS[Math.floor(Math.random() * WIND_PATTERNS.length)];
      patternRef.current = newPattern;
      setPattern(newPattern);
      gustDirectionRef.current = Math.random() < 0.5 ? -1 : 1;
      startTimeRef.current = performance.now();
    }, 2000);
    return () => clearInterval(intervalId);
  }, [isActive]);

  // Actualización continua del valor del viento (animación suave)
  useEffect(() => {
    if (!isActive) return;
    let rafId;
    const update = () => {
      const t = (performance.now() - startTimeRef.current) / 1000;
      let force = 0;
      switch (patternRef.current) {
        case 'calm':
          force = Math.sin(t * 1.5) * PHYSICS_CONFIG.MAX_WIND * 0.3;
          break;
        case 'gust':
          force = gustDirectionRef.current * PHYSICS_CONFIG.MAX_WIND * Math.min(1, t * 2);
          break;
        case 'whirlwind':
          force = (Math.sin(t * 4) + Math.cos(t * 2.7)) * 0.5 * PHYSICS_CONFIG.MAX_WIND;
          break;
        default:
          force = 0;
      }
      setWindForce(force);
      rafId = requestAnimationFrame(update);
    };
    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [isActive]);

  return { windForce, pattern };
}

// ============================================
// COMPONENTE PRINCIPAL
// ============================================
export default function Templanza4() {
  const navigate = useNavigate();
  const [gameState, setGameState] = useState('playing'); // 'playing' | 'lost' | 'won'
  const [angle, setAngle] = useState(0);
  const [timeLeft, setTimeLeft] = useState(PHYSICS_CONFIG.SURVIVAL_TIME);
  const [fallY, setFallY] = useState(0);

  // Animación de caída al perder
  useEffect(() => {
    if (gameState === 'lost') {
      let rafId;
      let currentY = 0;
      let velocityY = 0;
      const fallLoop = () => {
        velocityY += 1.5; // Fuerza de gravedad
        currentY += velocityY;
        setFallY(currentY);
        if (currentY < 1500) {
          rafId = requestAnimationFrame(fallLoop);
        }
      };
      rafId = requestAnimationFrame(fallLoop);
      return () => cancelAnimationFrame(rafId);
    } else {
      setFallY(0);
    }
  }, [gameState]);

  // Refs para el game loop (evitamos re-render por frame)
  const angleRef = useRef(0);
  const angularVelocityRef = useRef(0);
  const keysRef = useRef({ left: false, right: false });
  const lastInputRef = useRef({ dir: 0, time: 0, switches: 0 });
  const instabilityRef = useRef(0);
  const rafRef = useRef(null);
  const lastFrameRef = useRef(performance.now());
  const startGameRef = useRef(performance.now());

  const isActive = gameState === 'playing';
  const { windForce, pattern } = useWindSystem(isActive);
  const windForceRef = useRef(0);
  useEffect(() => { windForceRef.current = windForce; }, [windForce]);

  // ============================================
  // INPUT: TECLADO Y TOUCH
  // ============================================
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowLeft') {
        if (!keysRef.current.left) registerInput(-1);
        keysRef.current.left = true;
      }
      if (e.key === 'ArrowRight') {
        if (!keysRef.current.right) registerInput(1);
        keysRef.current.right = true;
      }
    };
    const handleKeyUp = (e) => {
      if (e.key === 'ArrowLeft') keysRef.current.left = false;
      if (e.key === 'ArrowRight') keysRef.current.right = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const registerInput = (dir) => {
    const now = performance.now();
    const last = lastInputRef.current;
    const dt = now - last.time;
    // Si cambia dirección en menos de 200ms => penalizar
    if (last.dir !== 0 && last.dir !== dir && dt < 200) {
      instabilityRef.current = Math.min(1, instabilityRef.current + 0.25);
    } else if (dt < 100) {
      // Spam de la misma tecla
      instabilityRef.current = Math.min(1, instabilityRef.current + 0.1);
    }
    lastInputRef.current = { dir, time: now, switches: last.switches + 1 };
  };

  const handleTouchStart = (dir) => {
    if (dir === -1) {
      if (!keysRef.current.left) registerInput(-1);
      keysRef.current.left = true;
    } else {
      if (!keysRef.current.right) registerInput(1);
      keysRef.current.right = true;
    }
  };

  const handleTouchEnd = (dir) => {
    if (dir === -1) keysRef.current.left = false;
    else keysRef.current.right = false;
  };

  // ============================================
  // GAME LOOP
  // ============================================
  useEffect(() => {
    if (!isActive) return;

    startGameRef.current = performance.now();
    lastFrameRef.current = performance.now();

    const loop = (now) => {
      const dt = Math.min(32, now - lastFrameRef.current) / 16.666; // delta normalizado a 60fps
      lastFrameRef.current = now;

      // 1. Decaer inestabilidad gradualmente
      instabilityRef.current = Math.max(0, instabilityRef.current - 0.005 * dt);
      const instabilityMul = 1 + instabilityRef.current * (PHYSICS_CONFIG.INSTABILITY_PENALTY - 1);

      // 2. Calcular fuerzas
      const currentAngle = angleRef.current;
      const gravityForce = Math.sin(currentAngle * Math.PI / 180) * PHYSICS_CONFIG.GRAVITY;
      const wind = windForceRef.current;
      let playerInput = 0;
      if (keysRef.current.left) playerInput -= PHYSICS_CONFIG.PLAYER_FORCE;
      if (keysRef.current.right) playerInput += PHYSICS_CONFIG.PLAYER_FORCE;

      playerInput /= instabilityMul;
      const totalForce = (gravityForce + wind + playerInput) * instabilityMul;

      // 3. Actualizar velocidad angular con inercia
      angularVelocityRef.current = (angularVelocityRef.current + totalForce * dt) * PHYSICS_CONFIG.INERTIA;
      angleRef.current += angularVelocityRef.current * dt;

      // 4. Sincronizar con estado React (para render)
      setAngle(angleRef.current);

      // 5. Tiempo restante
      const elapsed = (now - startGameRef.current) / 1000;
      const remaining = Math.max(0, PHYSICS_CONFIG.SURVIVAL_TIME - elapsed);
      setTimeLeft(remaining);

      // 6. Condiciones de fin
      if (Math.abs(angleRef.current) >= PHYSICS_CONFIG.MAX_ANGLE) {
        setGameState('lost');
        return;
      }
      if (remaining <= 0) {
        setGameState('won');
        return;
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isActive]);

  // ============================================
  // RESET
  // ============================================
  const resetGame = useCallback(() => {
    angleRef.current = 0;
    angularVelocityRef.current = 0;
    instabilityRef.current = 0;
    lastInputRef.current = { dir: 0, time: 0, switches: 0 };
    keysRef.current = { left: false, right: false };
    setAngle(0);
    setTimeLeft(PHYSICS_CONFIG.SURVIVAL_TIME);
    setGameState('playing');
  }, []);

  // ============================================
  // LÓGICA DEL MONJE (SELECCIÓN DEL FRAME)
  // ============================================
  const getMonjeImage = () => {
    if (angle <= -75) return monjeCaidaIzq;
    if (angle < -30) return monjeIzq2;
    if (angle < -10) return monjeIzq1;
    if (angle >= 75) return monjeCaidaDer;
    if (angle > 30) return monjeDer2;
    if (angle > 10) return monjeDer1;
    return monjeEquilibrado;
  };

  // ============================================
  // RENDER
  // ============================================
  const stability = Math.max(0, 100 - (Math.abs(angle) / PHYSICS_CONFIG.MAX_ANGLE) * 100);
  const windPercent = (windForce / PHYSICS_CONFIG.MAX_WIND) * 100;
  const windPatternName = pattern === 'calm' ? 'Calmo' : pattern === 'gust' ? 'Ráfaga' : 'Torbellino';

  const [touchDetected, setTouchDetected] = useState(false);

  return (
    <div
      className="tmp4-container"
      data-touch={touchDetected ? "true" : "false"}
      onPointerDown={(e) => {
        if (e.pointerType === "touch") setTouchDetected(true);
      }}
    >
      <div className="tmp4-bottom-actions">
        <button className="tmp1-exit-btn" onClick={() => navigate('/templanza')}>
          ← Salir
        </button>
      </div>

      {/* Fondo de montaña */}
      <div
        className="tmp4-background"
        style={{ backgroundImage: `url(${montanaFondo})` }}
      />
      <div className="tmp4-background-overlay" />

      {/* Partículas de viento */}
      <WindParticles pattern={pattern} />

      {/* HUD */}
      <div className="tmp4-hud">
        <div className="tmp4-hud-item">
          <strong>⏱ Tiempo:</strong> {timeLeft.toFixed(1)}s
        </div>
        <div className="tmp4-hud-item">
          <strong>🌬 Viento ({windPatternName}):</strong>
          <div className="tmp4-wind-bar-container">
            <div className="tmp4-wind-bar-fill" style={{
              width: `${Math.abs(windPercent)}%`,
              marginLeft: windPercent < 0 ? `${50 - Math.abs(windPercent) / 2}%` : '50%',
              backgroundColor: Math.abs(windPercent) > 60 ? '#EF4444' : '#38BDF8',
            }} />
            <div className="tmp4-wind-bar-center" />
          </div>
        </div>
        <div className="tmp4-hud-item">
          <strong>⚖ Estabilidad:</strong>
          <div className="tmp4-stability-bar">
            <div className="tmp4-stability-fill" style={{
              width: `${stability}%`,
              backgroundColor: stability > 60 ? '#4ADE80' : stability > 30 ? '#FBBF24' : '#EF4444',
            }} />
          </div>
        </div>
      </div>

      {/* Escena de equilibrio */}
      <div className="tmp4-scene">
        {/* Personaje */}
        <div
          className="tmp4-character-pivot"
          style={{ transform: `rotate(${angle}deg) translateY(${fallY}px)` }}
        >
          <img
            src={getMonjeImage()}
            alt="Monje"
            className="tmp4-monje-sprite"
          />
        </div>
      </div>

      {/* Controles táctiles en pantalla para móviles */}
      <div className="tmp4-touch-controls">
        <button
          className="tmp4-touch-btn"
          onPointerDown={() => handleTouchStart(-1)}
          onPointerUp={() => handleTouchEnd(-1)}
          onPointerLeave={() => handleTouchEnd(-1)}
        >
          ←
        </button>
        <button
          className="tmp4-touch-btn"
          onPointerDown={() => handleTouchStart(1)}
          onPointerUp={() => handleTouchEnd(1)}
          onPointerLeave={() => handleTouchEnd(1)}
        >
          →
        </button>
      </div>

      {/* Instrucciones */}
      <div className="tmp4-instructions">
        Usa ← → para mantener el equilibrio. ¡Modera tus movimientos, no seas brusco!
      </div>

      {/* Overlay de fin */}
      {gameState === 'lost' && (
        <div className="tmp4-win-screen tmp-fade-in">
          <div className="tmp4-win-content">
            <h1 className="tmp4-lose-title">
              💨 Has caído
            </h1>
            <p className="tmp4-lose-subtitle">
              La sobre-reacción rompe la calma. Inténtalo de nuevo.
            </p>
            <div className="tmp4-win-buttons">
              <button className="tmp4-win-btn" onClick={resetGame}>🔄 Reintentar</button>
              <button className="tmp4-win-btn" onClick={() => navigate('/templanza')}>
                🏠 Volver al menú
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pantalla de Victoria (Estilo Pixel Art Celeste/Blanco) */}
      {gameState === 'won' && (
        <div className="tmp4-win-screen tmp-fade-in">
          <div className="tmp4-win-content">
            <h1 className="tmp4-win-title">¡HAS ALCANZADO LA CIMA!</h1>
            <p className="tmp4-win-subtitle">Tu templanza te llevó al equilibrio perfecto.</p>

            <div className="tmp4-win-buttons">
              <button className="tmp4-win-btn" onClick={resetGame}>REINTENTAR</button>
              <button className="tmp4-win-btn" onClick={() => navigate('/templanza')}>SALIR</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
