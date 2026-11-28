// Templanza4.jsx - Nivel 4: La Cima de la Calma
// Simulador de equilibrio 2D con física de péndulo invertido
import React, { useState, useEffect, useRef, useCallback } from 'react';

// ============================================
// CONFIGURACIÓN DE FÍSICA
// ============================================
const PHYSICS_CONFIG = {
  GRAVITY: 0.5,           // Multiplicador de gravedad (mayor ángulo => mayor fuerza de caída)
  MAX_WIND: 0.8,          // Fuerza máxima del viento
  INERTIA: 0.92,          // Fricción/inercia para suavizar el movimiento (0-1)
  MAX_ANGLE: 75,          // Ángulo máximo antes de perder (en grados)
  PLAYER_FORCE: 0.15,     // Fuerza aplicada por input del jugador
  INSTABILITY_PENALTY: 1.8, // Multiplicador cuando el jugador es brusco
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
          // Viento suave y variable, oscilación lenta
          force = Math.sin(t * 1.5) * PHYSICS_CONFIG.MAX_WIND * 0.3;
          break;
        case 'gust':
          // Ráfaga fuerte hacia un solo lado, sube y baja
          force = gustDirectionRef.current * PHYSICS_CONFIG.MAX_WIND * Math.min(1, t * 2);
          break;
        case 'whirlwind':
          // Viento circular simulado con seno/coseno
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
export default function CimaDeLaCalma({ onExit }) {
  const [gameState, setGameState] = useState('playing'); // 'playing' | 'lost' | 'won'
  const [angle, setAngle] = useState(0);
  const [timeLeft, setTimeLeft] = useState(PHYSICS_CONFIG.SURVIVAL_TIME);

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
  // INPUT: TECLADO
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

  // Detecta cambios bruscos de dirección o spam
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
      // Gravedad: proporcional al seno del ángulo (péndulo invertido)
      const gravityForce = Math.sin(currentAngle * Math.PI / 180) * PHYSICS_CONFIG.GRAVITY;
      // Viento
      const wind = windForceRef.current;
      // Input del jugador
      let playerInput = 0;
      if (keysRef.current.left) playerInput -= PHYSICS_CONFIG.PLAYER_FORCE;
      if (keysRef.current.right) playerInput += PHYSICS_CONFIG.PLAYER_FORCE;
      // Aplicar penalti de inestabilidad al input (reduce control) y a la gravedad (aumenta caída)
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
    setAngle(0);
    setTimeLeft(PHYSICS_CONFIG.SURVIVAL_TIME);
    setGameState('playing');
  }, []);

  // ============================================
  // RENDER
  // ============================================
  const stability = Math.max(0, 100 - (Math.abs(angle) / PHYSICS_CONFIG.MAX_ANGLE) * 100);
  const windPercent = (windForce / PHYSICS_CONFIG.MAX_WIND) * 100;

  return (
    <div style={styles.container}>
      {/* HUD */}
      <div style={styles.hud}>
        <div style={styles.hudItem}>
          <strong>⏱ Tiempo:</strong> {timeLeft.toFixed(1)}s
        </div>
        <div style={styles.hudItem}>
          <strong>🌬 Viento ({pattern}):</strong>
          <div style={styles.windBarContainer}>
            <div style={{
              ...styles.windBarFill,
              width: `${Math.abs(windPercent)}%`,
              marginLeft: windPercent < 0 ? `${50 - Math.abs(windPercent) / 2}%` : '50%',
              backgroundColor: Math.abs(windPercent) > 60 ? '#ff5e5e' : '#5ec8ff',
            }} />
            <div style={styles.windBarCenter} />
          </div>
        </div>
        <div style={styles.hudItem}>
          <strong>⚖ Estabilidad:</strong>
          <div style={styles.stabilityBar}>
            <div style={{
              ...styles.stabilityFill,
              width: `${stability}%`,
              backgroundColor: stability > 60 ? '#4ade80' : stability > 30 ? '#fbbf24' : '#ef4444',
            }} />
          </div>
        </div>
      </div>

      {/* Escena de equilibrio */}
      <div style={styles.scene}>
        {/* Fondo de montañas */}
        <div style={styles.sky} />
        <div style={styles.mountains} />

        {/* Pilar */}
        <div style={styles.pillar} />

        {/* Personaje/Barra inclinada */}
        <div style={{
          ...styles.characterPivot,
          transform: `translateX(-50%) rotate(${angle}deg)`,
        }}>
          <div style={styles.characterBody}>
            <div style={styles.characterHead} />
          </div>
        </div>
      </div>

      {/* Instrucciones */}
      <div style={styles.instructions}>
        Usa ← → para mantener el equilibrio. Modera tus movimientos.
      </div>

      {/* Overlay de fin */}
      {gameState !== 'playing' && (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <h2 style={styles.modalTitle}>
              {gameState === 'won' ? '🏔 Has Alcanzado la Cima' : '💨 Has caído'}
            </h2>
            <p style={styles.modalText}>
              {gameState === 'won'
                ? 'Tu templanza te llevó al equilibrio perfecto.'
                : 'La sobre-reacción rompe la calma. Inténtalo de nuevo.'}
            </p>
            <div style={styles.buttonGroup}>
              <button style={styles.btn} onClick={resetGame}>🔄 Reintentar</button>
              <button style={{ ...styles.btn, ...styles.btnSecondary }} onClick={() => onExit && onExit()}>
                🏠 Volver al menú
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================
// ESTILOS
// ============================================
const styles = {
  container: {
    position: 'relative',
    width: '100%',
    height: '100vh',
    overflow: 'hidden',
    background: 'linear-gradient(180deg, #1e3a5f 0%, #4a6fa5 50%, #8baed0 100%)',
    fontFamily: 'system-ui, sans-serif',
    color: '#fff',
    userSelect: 'none',
  },
  hud: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    display: 'flex',
    justifyContent: 'space-between',
    gap: 20,
    zIndex: 10,
    background: 'rgba(0,0,0,0.4)',
    padding: '12px 20px',
    borderRadius: 12,
    backdropFilter: 'blur(8px)',
  },
  hudItem: {
    flex: 1,
    fontSize: 14,
  },
  windBarContainer: {
    position: 'relative',
    height: 10,
    background: 'rgba(255,255,255,0.15)',
    borderRadius: 5,
    marginTop: 6,
    overflow: 'hidden',
  },
  windBarFill: {
    position: 'absolute',
    top: 0,
    height: '100%',
    transition: 'width 0.1s linear',
  },
  windBarCenter: {
    position: 'absolute',
    left: '50%',
    top: 0,
    width: 2,
    height: '100%',
    background: 'rgba(255,255,255,0.5)',
  },
  stabilityBar: {
    height: 10,
    background: 'rgba(255,255,255,0.15)',
    borderRadius: 5,
    marginTop: 6,
    overflow: 'hidden',
  },
  stabilityFill: {
    height: '100%',
    transition: 'width 0.1s linear, background-color 0.3s',
  },
  scene: {
    position: 'absolute',
    inset: 0,
  },
  sky: {
    position: 'absolute',
    inset: 0,
    background: 'radial-gradient(ellipse at top, rgba(255,255,255,0.2) 0%, transparent 60%)',
  },
  mountains: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '40%',
    background: 'linear-gradient(180deg, transparent 0%, #2d4a6e 100%)',
    clipPath: 'polygon(0 60%, 20% 30%, 40% 50%, 60% 20%, 80% 45%, 100% 35%, 100% 100%, 0 100%)',
  },
  pillar: {
    position: 'absolute',
    bottom: 0,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 60,
    height: '45%',
    background: 'linear-gradient(180deg, #6b5b47 0%, #3d3528 100%)',
    borderRadius: '4px 4px 0 0',
    boxShadow: '0 0 30px rgba(0,0,0,0.4)',
  },
  characterPivot: {
    position: 'absolute',
    bottom: '45%',
    left: '50%',
    width: 20,
    height: 140,
    transformOrigin: 'bottom center',
    transition: 'transform 0.05s linear',
  },
  characterBody: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
    background: 'linear-gradient(180deg, #f4a261 0%, #e76f51 100%)',
    borderRadius: 10,
    boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
  },
  characterHead: {
    position: 'absolute',
    top: -28,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 36,
    height: 36,
    borderRadius: '50%',
    background: '#ffd5b0',
    boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
  },
  instructions: {
    position: 'absolute',
    bottom: 20,
    left: '50%',
    transform: 'translateX(-50%)',
    background: 'rgba(0,0,0,0.5)',
    padding: '10px 20px',
    borderRadius: 8,
    fontSize: 14,
    zIndex: 10,
  },
  overlay: {
    position: 'absolute',
    inset: 0,
    background: 'rgba(0,0,0,0.75)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
    backdropFilter: 'blur(4px)',
  },
  modal: {
    background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
    padding: 40,
    borderRadius: 16,
    textAlign: 'center',
    maxWidth: 450,
    boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
    border: '1px solid rgba(255,255,255,0.1)',
  },
  modalTitle: {
    margin: '0 0 16px 0',
    fontSize: 28,
  },
  modalText: {
    margin: '0 0 24px 0',
    color: '#cbd5e1',
    fontSize: 16,
  },
  buttonGroup: {
    display: 'flex',
    gap: 12,
    justifyContent: 'center',
  },
  btn: {
    padding: '12px 24px',
    fontSize: 15,
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
    background: '#4ade80',
    color: '#0f172a',
    fontWeight: 600,
    transition: 'transform 0.1s',
  },
  btnSecondary: {
    background: '#64748b',
    color: '#fff',
  },
};


Notas de implementación
Arquitectura y prevención de memory leaks:

Todos los setInterval/requestAnimationFrame retornan función de cleanup en sus useEffect.
El game loop usa refs (angleRef, angularVelocityRef, windForceRef) para evitar re-renderizar 60 veces por segundo. Solo sincronizo a estado React (setAngle, setTimeLeft) para el render visual.
El hook useWindSystem se desactiva automáticamente cuando isActive es false (juego terminado).
Física del péndulo invertido:

La gravedad usa sin(angle) → cuanto más inclinado, más fuerza de caída (comportamiento real de un péndulo invertido).
La inercia (0.92) suaviza la velocidad angular evitando movimientos staccato.
El delta time normalizado a 60fps mantiene la física consistente entre dispositivos.
Penalti por sobre-reacción (la "regla de la moderación"):

registerInput detecta cambios bruscos de dirección (< 200ms) o spam (< 100ms).
La inestabilidad acumulada reduce el control del jugador y amplifica las fuerzas externas (instabilityMul).
Decae gradualmente si el jugador se calma → mensaje del nivel: templanza > reactividad.
Tres patrones de viento implementados con matemática pura (sin libs): senos compuestos para el torbellino, rampa lineal para la ráfaga, oscilación lenta para la calma.