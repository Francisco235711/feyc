import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { markTemplanzaLevelCompleted } from '../data/templanzaProgress';
import RotateDeviceOverlay, { useRequiresLandscape } from './RotateDeviceOverlay';
import '../design/templanza.css';
import ninoSprites from "../assets/templanza/niño_sprites.png";
import cieloImg from "../assets/templanza/cielo.png";
import ciudadImg from "../assets/templanza/ciudad.png";
import semaforoImg from "../assets/templanza/semáforo.png";
import icono1Img from "../assets/templanza/icono1.png";
import icono2Img from "../assets/templanza/icono2.png";
import icono3Img from "../assets/templanza/icono3.png";
import icono4Img from "../assets/templanza/icono4.png";

// ============================================
// CONSTANTES DE CONFIGURACIÓN
// ============================================
const CONFIG = {
  CANVAS_WIDTH: 1000,
  CANVAS_HEIGHT: 600,
  TILE_SIZE: 32,
  PLAYER_SPEED: 1.5,
  FPS: 60,

  // Tiempos de semáforo
  VERDE_MIN: 2000,
  VERDE_MAX: 4000,
  AMARILLO_DURATION: 1000,
  ROJO_MIN: 1500,
  ROJO_MAX: 2500,

  // Detección de freeze
  PERFECT_WINDOW: 300,

  // Pixel Art
  SPRITE_SIZE: 32, // Tamaño base del frame en la cuadrícula
  RENDER_SIZE: 160, // Aumentado aún más
};

// ============================================
// ESTADOS
// ============================================
const LIGHT_STATES = { VERDE: 'verde', AMARILLO: 'amarillo', ROJO: 'rojo' };
const PLAYER_STATES = {
  IDLE: 'idle',
  WALKING: 'walking',
  FROZEN: 'frozen',
  PERFECT_FREEZE: 'perfect_freeze',
  FAILING: 'failing',
  CELEBRATING: 'celebrating',
};

// ============================================
// HOOKS AUXILIARES
// ============================================
const useGameLoop = (callback, { isRunning = true, fps = 60 } = {}) => {
  const requestRef = useRef();
  const previousTimeRef = useRef();
  const callbackRef = useRef(callback);
  
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);
  
  const animate = useCallback((time) => {
    if (!isRunning) return;
    
    if (previousTimeRef.current !== undefined) {
      const deltaTime = time - previousTimeRef.current;
      const clampedDelta = Math.min(deltaTime, 100);
      callbackRef.current(clampedDelta);
    }
    
    previousTimeRef.current = time;
    requestRef.current = requestAnimationFrame(animate);
  }, [isRunning]);
  
  useEffect(() => {
    if (!isRunning) {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
        requestRef.current = null;
      }
      previousTimeRef.current = undefined;
      return;
    }
    
    previousTimeRef.current = undefined;
    requestRef.current = requestAnimationFrame(animate);
    
    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
        requestRef.current = null;
      }
    };
  }, [isRunning, animate]);
  
  const forceStop = useCallback(() => {
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
      requestRef.current = null;
    }
  }, []);
  
  return forceStop;
};

const useAdaptiveDifficulty = () => {
  const [difficultyLevel, setDifficultyLevel] = useState(1);
  
  const configs = useRef({
    1: { verdeRange: [3000, 5000], amarilloDuration: 1500, rojoRange: [2000, 3500], perfectWindow: 400, fakeOutChance: 0 },
    2: { verdeRange: [2000, 4000], amarilloDuration: 1000, rojoRange: [1500, 2500], perfectWindow: 300, fakeOutChance: 0.1 },
    3: { verdeRange: [1500, 3500], amarilloDuration: 800, rojoRange: [1000, 2000], perfectWindow: 250, fakeOutChance: 0.2 },
    4: { verdeRange: [1000, 2500], amarilloDuration: 600, rojoRange: [800, 1800], perfectWindow: 200, fakeOutChance: 0.3 },
    5: { verdeRange: [800, 2000], amarilloDuration: 500, rojoRange: [600, 1500], perfectWindow: 150, fakeOutChance: 0.4 }
  });
  const getConfig = useCallback(() => configs.current[difficultyLevel], [difficultyLevel]);
  
  return { difficultyLevel, setDifficultyLevel, getConfig };
};

const useKeyboard = () => {
  const keys = useRef({});
  useEffect(() => {
    const handleDown = (e) => {
      if (e.key === ' ' || e.code === 'Space') {
        keys.current[' '] = true;
        e.preventDefault();
      }
    };
    const handleUp = (e) => {
      if (e.key === ' ' || e.code === 'Space') {
        keys.current[' '] = false;
      }
    };
    window.addEventListener('keydown', handleDown);
    window.addEventListener('keyup', handleUp);
    return () => { window.removeEventListener('keydown', handleDown); window.removeEventListener('keyup', handleUp); };
  }, []);
  return keys;
};

const useTrafficLight = (difficultyConfig, isRunning = true) => {
  const [lightState, setLightState] = useState(LIGHT_STATES.VERDE);
  const [isFakeOut, setIsFakeOut] = useState(false);
  const timerRef = useRef();
  const fakeTimerRef = useRef();

  const scheduleNext = useCallback((currentState) => {
    clearTimeout(timerRef.current);
    clearTimeout(fakeTimerRef.current);

    const config = difficultyConfig || { verdeRange: [2000, 4000], amarilloDuration: 1000, rojoRange: [1500, 2500], fakeOutChance: 0 };
    
    if (Math.random() < config.fakeOutChance && currentState === LIGHT_STATES.VERDE) {
      const duration = Math.floor(Math.random() * (config.verdeRange[1] - config.verdeRange[0])) + config.verdeRange[0];
      timerRef.current = setTimeout(() => {
        setIsFakeOut(true);
        setLightState(LIGHT_STATES.AMARILLO);
        fakeTimerRef.current = setTimeout(() => {
          setLightState(LIGHT_STATES.VERDE);
          setIsFakeOut(false);
          scheduleNext(LIGHT_STATES.VERDE);
        }, 200);
      }, duration / 2);
      return;
    }

    let duration = 0;
    if (currentState === LIGHT_STATES.VERDE) {
      duration = Math.floor(Math.random() * (config.verdeRange[1] - config.verdeRange[0])) + config.verdeRange[0];
    } else if (currentState === LIGHT_STATES.AMARILLO) {
      duration = config.amarilloDuration;
    } else {
      duration = Math.floor(Math.random() * (config.rojoRange[1] - config.rojoRange[0])) + config.rojoRange[0];
    }

    timerRef.current = setTimeout(() => {
      const next = currentState === LIGHT_STATES.VERDE ? LIGHT_STATES.AMARILLO : currentState === LIGHT_STATES.AMARILLO ? LIGHT_STATES.ROJO : LIGHT_STATES.VERDE;
      setLightState(next);
      scheduleNext(next);
    }, duration);
  }, [difficultyConfig]);

  useEffect(() => {
    if (!isRunning) {
      clearTimeout(timerRef.current);
      clearTimeout(fakeTimerRef.current);
      return undefined;
    }
    if (difficultyConfig) {
      scheduleNext(LIGHT_STATES.VERDE);
    }
    return () => {
      clearTimeout(timerRef.current);
      clearTimeout(fakeTimerRef.current);
    };
  }, [scheduleNext, difficultyConfig, isRunning]);

  return { lightState, isFakeOut };
};

// ============================================
// COMPONENTE PRINCIPAL
// ============================================
const Templanza1 = () => {
  const navigate = useNavigate();
  const needsLandscape = useRequiresLandscape();
  const canvasRef = useRef(null);

  // Referencias a las imágenes
  const spritesRef = useRef(null);
  const cieloRef = useRef(null);
  const ciudadRef = useRef(null);
  const semaforoRef = useRef(null);

  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const keys = useKeyboard();
  const { difficultyLevel, setDifficultyLevel, getConfig } = useAdaptiveDifficulty();
  const difficultyRef = useRef(difficultyLevel);
  useEffect(() => { difficultyRef.current = difficultyLevel; }, [difficultyLevel]);
  const currentConfig = useMemo(() => getConfig(), [getConfig]);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [perfectCount, setPerfectCount] = useState(0);
  const [gamePhase, setGamePhase] = useState('playing');
  const { lightState, isFakeOut } = useTrafficLight(currentConfig, !needsLandscape && gamePhase === 'playing');
  const isFakeOutRef = useRef(false);
  useEffect(() => { isFakeOutRef.current = isFakeOut; }, [isFakeOut]);
  const [message, setMessage] = useState('');
  const [combo, setCombo] = useState(0);
  const comboRef = useRef(0);
  const [comboMultiplier, setComboMultiplier] = useState(1);
  const currentConfigRef = useRef(currentConfig);
  useEffect(() => { currentConfigRef.current = currentConfig; }, [currentConfig]);

  const playerRef = useRef({
    x: 50, y: 420,
    state: PLAYER_STATES.IDLE,
    direction: 'right',
    animFrame: 0,
    animTimer: 0,
    wasMoving: false,
    hasWon: false
  });

  const freezeDetect = useRef({ redStartTime: null, frozeAtTime: null, hasFrozen: false, movedInRed: false });
  const lightRef = useRef(lightState);

  // Carga de todos los assets
  useEffect(() => {
    let imagesLoaded = 0;
    const totalImages = 4;

    const checkLoad = () => {
      imagesLoaded++;
      if (imagesLoaded === totalImages) {
        setAssetsLoaded(true);
      }
    };

    const imgSprites = new Image();
    imgSprites.src = ninoSprites;
    imgSprites.onload = () => { spritesRef.current = imgSprites; checkLoad(); };

    const imgCielo = new Image();
    imgCielo.src = cieloImg;
    imgCielo.onload = () => { cieloRef.current = imgCielo; checkLoad(); };

    const imgCiudad = new Image();
    imgCiudad.src = ciudadImg;
    imgCiudad.onload = () => { ciudadRef.current = imgCiudad; checkLoad(); };

    const imgSemaforo = new Image();
    imgSemaforo.src = semaforoImg;
    imgSemaforo.onload = () => { semaforoRef.current = imgSemaforo; checkLoad(); };
  }, []);

  useEffect(() => {
    lightRef.current = lightState;
    if (lightState === LIGHT_STATES.ROJO) {
      const isMovingNow = keys.current[' '] || keys.current['Button'];
      freezeDetect.current = {
        redStartTime: Date.now(),
        frozeAtTime: isMovingNow ? null : Date.now(),
        hasFrozen: !isMovingNow,
        movedInRed: false
      };
    }
    if (lightState === LIGHT_STATES.VERDE) evaluateFreeze();
  }, [lightState]);

  const evaluateFreeze = () => {
    const { redStartTime, frozeAtTime, hasFrozen, movedInRed } = freezeDetect.current;
    if (!redStartTime) return;
    const reactionTime = frozeAtTime - redStartTime;
    const cfg = currentConfigRef.current;
    
    if (movedInRed || !hasFrozen) {
      handleFail('¡Te moviste en rojo! 🔴');
    } else if (reactionTime <= cfg.perfectWindow) {
      handlePerfect(reactionTime);
    } else {
      handleGood();
    }
  };

  const handlePerfect = (time) => {
    const newCombo = comboRef.current + 1;
    comboRef.current = newCombo;
    setCombo(newCombo);
    
    const multipliers = [1, 1.5, 2, 3, 5];
    const newMult = multipliers[Math.min(newCombo, 4)];
    setComboMultiplier(newMult);
    
    setPerfectCount(p => p + 1); 
    
    setMessage(`⭐ ¡PERFECTO! ${time}ms ${newCombo > 1 ? `(Combo x${newCombo})` : ''}`);
    playerRef.current.state = PLAYER_STATES.PERFECT_FREEZE;
    setTimeout(() => setMessage(''), 1500);
  };

  const handleGood = () => {
    comboRef.current = 0;
    setCombo(0);
    setComboMultiplier(1);
    setMessage('✅ ¡Bien!');
    setTimeout(() => setMessage(''), 1000);
  };

  const handleFail = (msg) => {
    comboRef.current = 0;
    setCombo(0);
    setComboMultiplier(1);
    setDifficultyLevel(1); // Reiniciar al fallar
    setLives(l => { if (l - 1 <= 0) setGamePhase('gameover'); return l - 1; });
    setMessage(msg); playerRef.current.state = PLAYER_STATES.FAILING;
    setTimeout(() => { 
      setMessage(''); 
      playerRef.current.state = PLAYER_STATES.IDLE; 
      playerRef.current.x = 50; // Volver al principio
    }, 1000);
  };

  useGameLoop(useCallback((dt) => {
    if (gamePhase !== 'playing' || !assetsLoaded) return;
    const p = playerRef.current;
    const light = lightRef.current;
    const moving = (keys.current[' '] || keys.current['Button']);

    if (light === LIGHT_STATES.VERDE && p.state !== PLAYER_STATES.FAILING && !p.hasWon) {
      if (moving) {
        p.x += CONFIG.PLAYER_SPEED;
        p.direction = 'right';
      }
    }

    if (light === LIGHT_STATES.ROJO) {
      if (moving) {
        if (Date.now() - freezeDetect.current.redStartTime > (currentConfigRef.current?.perfectWindow || CONFIG.PERFECT_WINDOW)) {
          freezeDetect.current.movedInRed = true;
        }
      } else if (!freezeDetect.current.hasFrozen && !freezeDetect.current.movedInRed) {
        freezeDetect.current.frozeAtTime = Date.now();
        freezeDetect.current.hasFrozen = true;
      }
    } else if (light === LIGHT_STATES.AMARILLO) {
      if (!moving && p.wasMoving && !freezeDetect.current.hasFrozen) {
        freezeDetect.current.frozeAtTime = Date.now();
        freezeDetect.current.hasFrozen = true;
      }
    }

    if (p.state !== PLAYER_STATES.FAILING && !p.hasWon) {
      if (moving) {
        p.state = PLAYER_STATES.WALKING;
      } else {
        if (p.state !== PLAYER_STATES.PERFECT_FREEZE || light !== LIGHT_STATES.ROJO) {
          p.state = light === LIGHT_STATES.ROJO ? PLAYER_STATES.FROZEN : PLAYER_STATES.IDLE;
        }
      }
    }

    p.wasMoving = moving;
    p.animTimer += dt;
    if (p.animTimer > 150) { p.animFrame = (p.animFrame + 1) % 4; p.animTimer = 0; }

    if (p.x > CONFIG.CANVAS_WIDTH - 120 && !p.hasWon) {
      p.hasWon = true;
      p.state = PLAYER_STATES.CELEBRATING;
      const lvl = difficultyRef.current;

      setTimeout(() => {
        setScore(s => s + 500 * lvl);
        if (lvl >= 5) {
          markTemplanzaLevelCompleted(1);
          setGamePhase('win');
          return;
        }
        const nextLevel = lvl + 1;
        setDifficultyLevel(nextLevel);
        setMessage(`¡NIVEL ${nextLevel}!`);
        setTimeout(() => setMessage(''), 1500);

        // Reset player
        p.x = 50;
        p.state = PLAYER_STATES.IDLE;
        p.hasWon = false;
      }, 1500);
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    // 1. Dibujar Cielo
    if (cieloRef.current) {
      ctx.drawImage(cieloRef.current, 0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
    } else {
      ctx.fillStyle = light === 'verde' ? '#87CEEB' : light === 'amarillo' ? '#FFE87A' : '#FFB3B3';
      ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
    }

    // Filtro de color para el ambiente según semáforo
    if (isFakeOutRef.current) {
      ctx.fillStyle = 'rgba(255, 204, 0, 0.4)';
      ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
    } else if (light === 'amarillo') {
      ctx.fillStyle = 'rgba(255, 204, 0, 0.2)';
      ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
    } else if (light === 'rojo') {
      ctx.fillStyle = 'rgba(255, 68, 68, 0.2)';
      ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
    }

    // 2. Dibujar Ciudad (Fondo)
    if (ciudadRef.current) {
      ctx.drawImage(ciudadRef.current, 0, 200, CONFIG.CANVAS_WIDTH, 300);
    }

    // 3. Suelo / Calle
    ctx.fillStyle = '#7EC8A0'; ctx.fillRect(0, 500, CONFIG.CANVAS_WIDTH, 100);

    // 4. Semáforo
    if (semaforoRef.current) {
      const sWidth = Math.floor(semaforoRef.current.width / 3);
      const sHeight = semaforoRef.current.height;

      let spriteX = 0;
      if (light === 'rojo') spriteX = 0;
      if (light === 'amarillo') spriteX = sWidth;
      if (light === 'verde') spriteX = sWidth * 2;

      ctx.drawImage(
        semaforoRef.current,
        spriteX, 0, sWidth, sHeight,
        850, 70, 90, 200 // Semáforo más grande a la derecha
      );
    } else {
      // Semáforo fallback
      ctx.fillStyle = '#222'; ctx.fillRect(540, 40, 50, 120);
      const colors = { verde: '#44FF44', amarillo: '#FFCC00', rojo: '#FF4444' };
      ['rojo', 'amarillo', 'verde'].forEach((c, i) => {
        ctx.fillStyle = light === c ? colors[c] : '#444';
        ctx.beginPath(); ctx.arc(565, 65 + i * 35, 12, 0, Math.PI * 2); ctx.fill();
      });
    }

    // 5. Dibujar Jugador
    if (spritesRef.current) {
      const sw = spritesRef.current.width / 4;
      const sh = spritesRef.current.height / 2;

      let col = 0, row = 0;
      switch (p.state) {
        case PLAYER_STATES.WALKING: col = (p.animFrame % 3) + 1; row = 0; break;
        case PLAYER_STATES.FROZEN:
        case PLAYER_STATES.PERFECT_FREEZE: col = 0; row = 1; break;
        case PLAYER_STATES.FAILING: col = 1; row = 1; break;
        case PLAYER_STATES.CELEBRATING: col = 2; row = 1; break;
        default: col = 0; row = 0; // IDLE
      }

      ctx.save();
      const drawX = p.x - CONFIG.RENDER_SIZE / 2;
      const drawY = p.y - CONFIG.RENDER_SIZE / 2;

      if (p.direction === 'left') {
        ctx.translate(p.x, 0); ctx.scale(-1, 1); ctx.translate(-p.x, 0);
      }

      ctx.drawImage(
        spritesRef.current,
        col * sw, row * sh,
        sw, sh,
        drawX, drawY,
        CONFIG.RENDER_SIZE, CONFIG.RENDER_SIZE
      );
      ctx.restore();
    }
  }, [gamePhase, assetsLoaded]), { isRunning: !needsLandscape });

  return (
    <div className="tmp1-wrapper">
      {/* Botón de salir y barra lateral izquierda */}
      <div className="tmp1-sidebar">
        <button className="tmp1-exit-btn" onClick={() => navigate('/templanza')}>
          ← Salir
        </button>
        <div className="tmp1-hud-side">
          <div className="tmp1-hud-box">
            <span className="tmp1-hud-label">DIFICULTAD</span>
            <div className="tmp1-hud-value">LVL {difficultyLevel}</div>
          </div>
          <div className="tmp1-hud-box">
            <span className="tmp1-hud-label">VIDAS (LIFE)</span>
            <div className="tmp1-icons-row">
              {Array.from({ length: lives }).map((_, i) => (
                <div key={i} className="tmp1-icon-badge" style={{ backgroundImage: `url(${icono2Img})` }} /> // life
              ))}
            </div>
          </div>
          <div className="tmp1-hud-box">
            <span className="tmp1-hud-label">PUNTAJE (BONUS)</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="tmp1-icon-badge" style={{ backgroundImage: `url(${icono1Img})` }} />
              <span className="tmp1-hud-value">{score}</span>
            </div>
          </div>
          <div className="tmp1-hud-box">
            <span className="tmp1-hud-label">PERFECTOS (NATURE)</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="tmp1-icon-badge" style={{ backgroundImage: `url(${icono3Img})` }} />
              <span className="tmp1-hud-value">{perfectCount}</span>
            </div>
          </div>
          <div className="tmp1-hud-box">
            <span className="tmp1-hud-label">BINGO (CAL)</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="tmp1-icon-badge" style={{ backgroundImage: `url(${icono4Img})` }} />
              <span className="tmp1-hud-value">{Math.floor(score / 1000)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Contenedor del Canvas Principal */}
      <div className="tmp1-canvas-container">
        <canvas ref={canvasRef} width={CONFIG.CANVAS_WIDTH} height={CONFIG.CANVAS_HEIGHT} className="tmp1-canvas" />

        {/* BOTÓN HÍBRIDO (MOUSE / TÁCTIL / ESPACIO) */}
        {gamePhase === 'playing' && (
          <button
            type="button"
            className="tmp1-action-btn"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              keys.current['Button'] = true;
            }}
            onPointerUp={() => { keys.current['Button'] = false; }}
            onPointerCancel={() => { keys.current['Button'] = false; }}
          >
            👣 AVANZAR (ESPACIO / MANTENER)
          </button>
        )}

        {message && <div className="tmp1-msg">{message}</div>}

        {gamePhase === 'gameover' && (
          <div className="tmp1-go">
            <h2>GAME OVER</h2>
            <p>Puntaje Final: {score}</p>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button className="tmp1-reintentar-btn" onClick={() => window.location.reload()}>Reintentar</button>
              <button className="tmp1-exit-btn" onClick={() => navigate('/templanza')}>Volver al Menú</button>
            </div>
          </div>
        )}

        {gamePhase === 'win' && (
          <div className="tmp1-go">
            <h2 style={{ color: '#44FF44' }}>¡NIVEL SUPERADO!</h2>
            <p>Puntaje: {score} | Perfectos: {perfectCount}</p>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button className="tmp1-reintentar-btn" onClick={() => window.location.reload()}>Jugar de nuevo</button>
              <button className="tmp1-exit-btn" onClick={() => navigate('/templanza')}>Volver al Menú</button>
            </div>
          </div>
        )}
      </div>
      <RotateDeviceOverlay active={needsLandscape} onExit={() => navigate('/templanza')} />
    </div>
  );
};

// Eliminado styles object

export default Templanza1;
