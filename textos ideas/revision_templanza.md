# Código de la Isla de Templanza para Revisión

Este documento contiene el código fuente de los componentes, estilos y datos que conforman la **Isla de Templanza**.

## 1. Menú Principal (`src/components/Templanza.jsx`)

```javascript
import React from "react";
import { useNavigate } from "react-router-dom";
import "../design/templanza.css";

const NIVELES_TEMPLANZA = [
  {
    id: 1,
    titulo: "Semáforo de Impulsos",
    descripcion: "Aprende a frenar a tiempo y dominar tus reacciones inmediatas.",
    icono: "🚦",
    dificultad: "Fácil",
    ruta: "/templanza/1"
  },
  {
    id: 2,
    titulo: "Castillo de Concentración",
    descripcion: "Construye tu voluntad resistiendo las distracciones externas.",
    icono: "🏰",
    dificultad: "Media",
    ruta: "/templanza/2"
  },
  {
    id: 3,
    titulo: "El Bosque del Silencio",
    descripcion: "Próximamente: Escucha tu voz interior en medio del ruido.",
    icono: "🌲",
    dificultad: "Pro",
    bloqueado: true
  },
  {
    id: 4,
    titulo: "La Cima de la Calma",
    descripcion: "Próximamente: El dominio total de la mente sobre el deseo.",
    icono: "🏔️",
    dificultad: "Maestro",
    bloqueado: true
  }
];

export default function Templanza() {
  const navigate = useNavigate();

  return (
    <div className="tmp-menu-container">
      <div className="tmp-menu-header">
        <h1 className="tmp-menu-titulo">La Virtud de la Templanza</h1>
        <p className="tmp-menu-subtitulo">Domina tus impulsos, construye tu camino.</p>
      </div>

      <div className="tmp-niveles-grid">
        {NIVELES_TEMPLANZA.map((nivel) => (
          <div 
            key={nivel.id} 
            className={`tmp-nivel-card ${nivel.bloqueado ? 'bloqueado' : ''}`}
            onClick={() => !nivel.bloqueado && navigate(nivel.ruta)}
          >
            <div className="tmp-nivel-icono">{nivel.icono}</div>
            <div className="tmp-nivel-info">
              <h3>Nivel {nivel.id}: {nivel.titulo}</h3>
              <p>{nivel.descripcion}</p>
              <div className="tmp-nivel-footer">
                 <span className="tmp-nivel-diff">Dificultad: {nivel.dificultad}</span>
                 {nivel.bloqueado ? (
                   <span className="tmp-nivel-status">🔒 Bloqueado</span>
                 ) : (
                   <span className="tmp-nivel-status">▶️ Jugar</span>
                 )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <button className="tmp-btn-volver" onClick={() => navigate("/")}>
        🏠 Volver al Mapa
      </button>
    </div>
  );
}
```

---

## 2. Nivel 1: Semáforo de Impulsos (`src/components/Templanza1.jsx`)

```javascript
import React, { useState, useEffect, useRef, useCallback } from 'react';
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
const useGameLoop = (callback) => {
  const requestRef = useRef();
  const previousTimeRef = useRef();
  const animate = useCallback((time) => {
    if (previousTimeRef.current !== undefined) {
      callback(time - previousTimeRef.current);
    }
    previousTimeRef.current = time;
    requestRef.current = requestAnimationFrame(animate);
  }, [callback]);
  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(requestRef.current);
  }, [animate]);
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

const useTrafficLight = () => {
  const [lightState, setLightState] = useState(LIGHT_STATES.VERDE);
  const timerRef = useRef();
  const startTimeRef = useRef(Date.now());

  const scheduleNext = useCallback((currentState) => {
    clearTimeout(timerRef.current);

    // Aumentar dificultad con el tiempo: Cada 10s es más rápido (hasta un 40% del tiempo original)
    const elapsed = Date.now() - startTimeRef.current;
    const multiplier = Math.max(0.4, 1 - (elapsed / 120000)); // Alcanza 0.4 a los 2 minutos max

    let duration = 0;
    if (currentState === LIGHT_STATES.VERDE) {
      duration = (Math.floor(Math.random() * (CONFIG.VERDE_MAX - CONFIG.VERDE_MIN)) + CONFIG.VERDE_MIN) * multiplier;
    } else if (currentState === LIGHT_STATES.AMARILLO) {
      duration = CONFIG.AMARILLO_DURATION;
    } else {
      duration = (Math.floor(Math.random() * (CONFIG.ROJO_MAX - CONFIG.ROJO_MIN)) + CONFIG.ROJO_MIN) * multiplier;
    }

    timerRef.current = setTimeout(() => {
      const next = currentState === LIGHT_STATES.VERDE ? LIGHT_STATES.AMARILLO : currentState === LIGHT_STATES.AMARILLO ? LIGHT_STATES.ROJO : LIGHT_STATES.VERDE;
      setLightState(next);
      scheduleNext(next);
    }, duration);
  }, []);
  useEffect(() => { scheduleNext(LIGHT_STATES.VERDE); return () => clearTimeout(timerRef.current); }, [scheduleNext]);
  return { lightState };
};

// ============================================
// COMPONENTE PRINCIPAL
// ============================================
const Templanza1 = () => {
  const canvasRef = useRef(null);

  // Referencias a las imágenes
  const spritesRef = useRef(null);
  const cieloRef = useRef(null);
  const ciudadRef = useRef(null);
  const semaforoRef = useRef(null);

  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const keys = useKeyboard();
  const { lightState } = useTrafficLight();

  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [perfectCount, setPerfectCount] = useState(0);
  const [gamePhase, setGamePhase] = useState('playing');
  const [message, setMessage] = useState('');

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
    if (movedInRed || !hasFrozen) handleFail('¡Te moviste en rojo! 🔴');
    else if (reactionTime <= CONFIG.PERFECT_WINDOW) handlePerfect(reactionTime);
    else handleGood();
  };

  const handlePerfect = (time) => {
    setPerfectCount(p => p + 1); setScore(s => s + 100);
    setMessage(`⭐ ¡PERFECTO! ${time}ms`);
    playerRef.current.state = PLAYER_STATES.PERFECT_FREEZE;
    setTimeout(() => setMessage(''), 1500);
  };

  const handleGood = () => {
    setScore(s => s + 50); setMessage('✅ ¡Bien!');
    setTimeout(() => setMessage(''), 1000);
  };

  const handleFail = (msg) => {
    setLives(l => { if (l - 1 <= 0) setGamePhase('gameover'); return l - 1; });
    setMessage(msg); playerRef.current.state = PLAYER_STATES.FAILING;
    setTimeout(() => { setMessage(''); playerRef.current.state = PLAYER_STATES.IDLE; }, 1000);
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
        if (Date.now() - freezeDetect.current.redStartTime > CONFIG.PERFECT_WINDOW) {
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
      setTimeout(() => setGamePhase('win'), 0);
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
    if (light === 'amarillo') {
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
  }, [gamePhase, assetsLoaded]));

  return (
    <div style={styles.wrapper}>
      {/* Botón de salir y barra lateral izquierda */}
      <div style={styles.sidebar}>
        <button style={styles.exitBtn} onClick={() => window.location.href = '/feyc/#/templanza'}>
          ← Salir
        </button>
        <div style={styles.hudSide}>
          <div style={styles.hudBox}>
            <span style={styles.hudLabel}>VIDAS (LIFE)</span>
            <div style={styles.iconsRow}>
              {Array.from({ length: lives }).map((_, i) => (
                <div key={i} style={{ ...styles.iconBadge, backgroundImage: `url(${icono2Img})` }} /> // life
              ))}
            </div>
          </div>
          <div style={styles.hudBox}>
            <span style={styles.hudLabel}>PUNTAJE (BONUS)</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ ...styles.iconBadge, backgroundImage: `url(${icono1Img})` }} />
              <span style={styles.hudValue}>{score}</span>
            </div>
          </div>
          <div style={styles.hudBox}>
            <span style={styles.hudLabel}>PERFECTOS (NATURE)</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ ...styles.iconBadge, backgroundImage: `url(${icono3Img})` }} />
              <span style={styles.hudValue}>{perfectCount}</span>
            </div>
          </div>
          <div style={styles.hudBox}>
            <span style={styles.hudLabel}>BINGO (CAL)</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ ...styles.iconBadge, backgroundImage: `url(${icono4Img})` }} />
              <span style={styles.hudValue}>{Math.floor(score / 1000)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Contenedor del Canvas Principal */}
      <div style={styles.canvasContainer}>
        <canvas ref={canvasRef} width={CONFIG.CANVAS_WIDTH} height={CONFIG.CANVAS_HEIGHT} style={styles.canvas} />

        {/* BOTÓN MÓVIL / PANTALLA */}
        {gamePhase === 'playing' && (
          <button
            style={styles.actionBtn}
            onMouseDown={() => { keys.current['Button'] = true; }}
            onMouseUp={() => { keys.current['Button'] = false; }}
            onMouseLeave={() => { keys.current['Button'] = false; }}
            onTouchStart={(e) => { e.preventDefault(); keys.current['Button'] = true; }}
            onTouchEnd={(e) => { e.preventDefault(); keys.current['Button'] = false; }}
          >
            👣 AVANZAR (MANTENER ESPACIO)
          </button>
        )}

        {message && <div style={styles.msg}>{message}</div>}

        {gamePhase === 'gameover' && (
          <div style={styles.go}>
            <h2>GAME OVER</h2>
            <p>Puntaje Final: {score}</p>
            <button style={styles.reintentarBtn} onClick={() => window.location.reload()}>Reintentar</button>
          </div>
        )}

        {gamePhase === 'win' && (
          <div style={styles.go}>
            <h2 style={{ color: '#44FF44' }}>¡NIVEL SUPERADO!</h2>
            <p>Puntaje: {score} | Perfectos: {perfectCount}</p>
            <button style={styles.reintentarBtn} onClick={() => window.location.reload()}>Jugar de nuevo</button>
          </div>
        )}
      </div>
    </div>
  );
};

const styles = {
  wrapper: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    background: '#1a1a2e',
    minHeight: '100vh',
    padding: '20px',
    fontFamily: '"Press Start 2P", monospace',
    color: '#fff',
    gap: '20px',
    boxSizing: 'border-box'
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    gap: '30px',
    background: '#16213e',
    padding: '25px',
    borderRadius: '12px',
    border: '4px solid #0f3460',
    minWidth: '280px',
    height: '608px', // Para que coincida más o menos con la altura del canvas + border
    boxSizing: 'border-box'
  },
  exitBtn: {
    background: '#e94560',
    color: 'white',
    border: '2px solid #fff',
    padding: '10px 15px',
    borderRadius: '8px',
    fontWeight: 'bold',
    cursor: 'pointer',
    fontSize: '14px',
    fontFamily: 'inherit',
    transition: 'all 0.2s',
  },
  hudSide: {
    display: 'flex',
    flexDirection: 'column',
    gap: '25px',
  },
  hudBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    background: '#0f3460',
    padding: '15px',
    borderRadius: '8px',
    border: '2px solid #533483'
  },
  hudLabel: {
    fontSize: '10px',
    color: '#a8d8ea',
    marginBottom: '8px',
    letterSpacing: '1px'
  },
  hudValue: {
    fontSize: '22px',
    fontWeight: 'bold',
    color: '#FFD700',
    textShadow: '2px 2px 0px #000'
  },
  iconsRow: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap'
  },
  iconBadge: {
    width: '40px',
    height: '40px',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    borderRadius: '8px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.5)',
    border: '2px solid rgba(255,255,255,0.2)'
  },
  canvasContainer: {
    position: 'relative',
    border: '4px solid #533483',
    borderRadius: '12px',
    overflow: 'hidden',
    boxShadow: '0 10px 30px rgba(0,0,0,0.5)'
  },
  canvas: {
    display: 'block',
    background: '#000',
    imageRendering: 'pixelated', // Crucial para pixel art
  },
  actionBtn: {
    position: 'absolute',
    bottom: '20px',
    left: '50%',
    transform: 'translateX(-50%)',
    background: 'rgba(255, 255, 255, 0.85)',
    border: '4px solid #0f3460',
    borderRadius: '50px',
    padding: '15px 30px',
    fontSize: '20px',
    fontWeight: 'bold',
    fontFamily: 'inherit',
    color: '#0f3460',
    cursor: 'pointer',
    userSelect: 'none',
    boxShadow: '0 5px 0px #0f3460',
    zIndex: 10
  },
  msg: {
    position: 'absolute',
    top: '25%',
    width: '100%',
    textAlign: 'center',
    fontSize: '32px',
    color: '#FFD700',
    textShadow: '3px 3px 0px #000, -1px -1px 0px #000, 1px -1px 0px #000, -1px 1px 0px #000, 1px 1px 0px #000',
    animation: 'popIn 0.3s ease-out forwards'
  },
  go: {
    position: 'absolute',
    inset: 0,
    background: 'rgba(0,0,0,0.85)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '20px'
  },
  reintentarBtn: {
    background: '#44FF44',
    color: '#000',
    border: 'none',
    padding: '15px 30px',
    fontSize: '18px',
    fontWeight: 'bold',
    fontFamily: 'inherit',
    borderRadius: '8px',
    cursor: 'pointer',
    boxShadow: '0 4px 0px #0f3460'
  }
};

export default Templanza1;
```

---

## 3. Nivel 2: Castillo de Concentración (`src/components/Templanza2.jsx`)

```javascript
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import templanzaData from "../data/templanzaData";
import "../design/templanza.css";

import fondoCastilloImg from "../assets/templanza/fondocastillo.png";
import castilloSpritesImg from "../assets/templanza/castillo.png";
import anuncioDescansoImg from "../assets/templanza/anuncio_descanso.png";
import anuncioLadrillosImg from "../assets/templanza/anuncio_ladrillos.png";
import anuncioAmigosImg from "../assets/templanza/anuncio_amigos.png";
import anuncioSkinImg from "../assets/templanza/anuncio_skin.png";
import anuncioPremioImg from "../assets/templanza/anuncio_premio.png";
import anuncioVideoImg from "../assets/templanza/anuncio_video.png";
import anuncioRuletaImg from "../assets/templanza/anuncio_ruleta.png";

const ADS_IMAGES = {
  descanso: anuncioDescansoImg,
  ladrillos: anuncioLadrillosImg,
  chat: anuncioAmigosImg,
  skins: anuncioSkinImg,
  premio: anuncioPremioImg,
  video: anuncioVideoImg,
  ruleta: anuncioRuletaImg
};

/* ═══════════════ UTILIDADES ═══════════════ */
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Un tramo de enfoque equivale a una ronda. Duración: 15 segundos.
const RONDAS = 6;
const METODO_DURACION_SEG = 15;

/* ═══════════════ COMPONENTE PRINCIPAL ═══════════════ */
export default function Templanza2() {
  const navigate = useNavigate();

  /* ── Estado de Fase ── */
  const [fase, setFase] = useState("seleccion");
  const [fadeOut, setFadeOut] = useState(false);

  /* ── Selección ── */
  const [paginaIntro, setPaginaIntro] = useState(0);

  /* ── Preparación ── */
  const [escudo, setEscudo] = useState(null);
  const [nombreCastillo, setNombreCastillo] = useState("");

  /* ── Estado del Juego de Enfoque ── */
  const [ronda, setRonda] = useState(0); // Tramos completados
  const [ladrillos, setLadrillos] = useState(0); // Puntos base
  
  // Stats para resultado final
  const [resistidas, setResistidas] = useState(0);
  const [cedidas, setCedidas] = useState(0);
  const [mejorRacha, setMejorRacha] = useState(0);
  const [rachaActual, setRachaActual] = useState(0);

  /* ── Estado de la Ronda Actual (Timer y Popups) ── */
  const [tiempoRestante, setTiempoRestante] = useState(METODO_DURACION_SEG);
  const [jugando, setJugando] = useState(false);
  const [popupsActivos, setPopupsActivos] = useState([]); // Array de anuncios en pantalla
  const [mensajeFb, setMensajeFb] = useState(null); // Feedback temporal (+1, -1)
  const [mostrarLevelUp, setMostrarLevelUp] = useState(false);

  // Refs para intervalos
  const timerRef = useRef(null);
  const popupRef = useRef(null);
  const nivelPrevioRef = useRef(1);
  const [anunciosPool, setAnunciosPool] = useState([]);

  /* ── Resultado ── */
  const [reflexion, setReflexion] = useState("");

  /* ═══════════ INICIALIZACIÓN ═══════════ */
  useEffect(() => {
    setAnunciosPool(shuffle(templanzaData.anuncios));
  }, []);

  /* ═══════════ ESTADO DERIVADO ═══════════ */
  const nivelCastillo = useMemo(() => {
    const niveles = templanzaData.nivelesCastillo;
    let nivel = niveles[0];
    for (const n of niveles) {
      if (ladrillos >= n.ladrillosMin) nivel = n;
    }
    return nivel;
  }, [ladrillos]);

  const porcentajeNivel = useMemo(() => {
    const niveles = templanzaData.nivelesCastillo;
    const idx = niveles.findIndex((n) => n.nivel === nivelCastillo.nivel);
    const sig = niveles[idx + 1];
    if (!sig) return 100;
    const rango = sig.ladrillosMin - nivelCastillo.ladrillosMin;
    const progreso = ladrillos - nivelCastillo.ladrillosMin;
    return Math.min(100, Math.round((progreso / rango) * 100));
  }, [ladrillos, nivelCastillo]);

  /* ═══════════ TRANSICIONES DE FASE ═══════════ */
  const cambiarFase = useCallback((nueva) => {
    setFadeOut(true);
    setTimeout(() => {
      setFase(nueva);
      setFadeOut(false);
    }, 500);
  }, []);

  /* ═══════════ MOTOR DEL JUEGO (TIMERS Y POPUPS) ═══════════ */
  const iniciarRonda = () => {
    setTiempoRestante(METODO_DURACION_SEG);
    setPopupsActivos([]);
    setJugando(true);
    nivelPrevioRef.current = nivelCastillo.nivel;
  };

  useEffect(() => {
    if (fase === "aventura" && jugando) {
      // 1. Timer de cuenta regresiva
      timerRef.current = setInterval(() => {
        setTiempoRestante((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            resolverRondaExito();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      // 2. Generador aleatorio de popups (anuncios falsos)
      popupRef.current = setInterval(() => {
        // Probabilidad de que aparezca un anuncio nuevo cada segundo (ej: 40%)
        if (Math.random() < 0.4 && popupsActivos.length < 3) {
          crearPopup();
        }
      }, 1200);
    }

    return () => {
      clearInterval(timerRef.current);
      clearInterval(popupRef.current);
    };
  }, [fase, jugando]);

  const crearPopup = () => {
    const anuncioBase = pick(anunciosPool.length > 0 ? anunciosPool : templanzaData.anuncios);
    const top = Math.max(10, Math.floor(Math.random() * 60));
    const left = Math.max(5, Math.floor(Math.random() * 70));
    const duracionMs = 12000 + Math.floor(Math.random() * 8000);
    
    const nuevoPopup = {
      ...anuncioBase,
      instanciaId: Date.now() + Math.random(),
      style: { top: `${top}%`, left: `${left}%` },
      duracionMs
    };
    
    setPopupsActivos((prev) => [...prev, nuevoPopup]);

    setTimeout(() => {
      setPopupsActivos((prev) => prev.filter((p) => p.instanciaId !== nuevoPopup.instanciaId));
    }, duracionMs);
  };

  const mostrarFeedback = (tipo, mensaje, deltaLadrillos) => {
    setMensajeFb({ tipo, texto: mensaje, delta: deltaLadrillos });
    setTimeout(() => setMensajeFb(null), 2500);
  };

  const resolverRondaExito = () => {
    setJugando(false);
    setPopupsActivos([]);
    const ladrillosGanados = 3;
    setLadrillos((l) => l + ladrillosGanados);
    setRonda((r) => r + 1);
    const nuevaRacha = rachaActual + 1;
    setRachaActual(nuevaRacha);
    if (nuevaRacha > mejorRacha) setMejorRacha(nuevaRacha);
    mostrarFeedback("ok", pick(templanzaData.mensajesResistencia), ladrillosGanados);
    evaluarFinJuegoOLevelUp();
  };

  const handleTocarPopup = (id) => {
    setPopupsActivos([]);
    setLadrillos(0);
    setRonda(0);
    setCedidas((c) => c + 1);
    setRachaActual(0);
    nivelPrevioRef.current = 1;
    mostrarFeedback("ko", pick(templanzaData.mensajesCaida), -100);
  };

  const evaluarFinJuegoOLevelUp = () => {
    setTimeout(() => {
      if (nivelCastillo.nivel > nivelPrevioRef.current) {
        setMostrarLevelUp(true);
        setTimeout(() => {
          setMostrarLevelUp(false);
          avanzeGlobal();
        }, 2200);
      } else {
        avanzeGlobal();
      }
    }, 2500);
  };

  const avanzeGlobal = () => {
    if (ronda + 1 >= RONDAS) {
      guardarProgreso();
      setReflexion(pick(templanzaData.resultado.reflexiones));
      cambiarFase("resultado");
    } else {
      iniciarRonda();
    }
  };

  const guardarProgreso = () => {
    try {
      const raw = localStorage.getItem("virtudes-completadas") || "[]";
      const completadas = JSON.parse(raw);
      if (!completadas.includes("templanza")) {
        completadas.push("templanza");
        localStorage.setItem("virtudes-completadas", JSON.stringify(completadas));
        window.dispatchEvent(new Event("storage"));
      }
    } catch (e) {
      console.error("Error guardando progreso:", e);
    }
  };

  const getTier = () => {
    if (ladrillos >= 18) return "legendario";
    if (ladrillos >= 14) return "alto";
    if (ladrillos >= 8)  return "medio";
    return "bajo";
  };

  const reiniciar = () => {
    setRonda(0); setLadrillos(0); setResistidas(0); setCedidas(0);
    setRachaActual(0); setMejorRacha(0); setPaginaIntro(0);
    setEscudo(null); setNombreCastillo("");
    setAnunciosPool(shuffle(templanzaData.anuncios));
    nivelPrevioRef.current = 1;
    cambiarFase("seleccion");
  };

  useEffect(() => {
    if (fase === "aventura" && ronda === 0 && !jugando && !mensajeFb) {
      iniciarRonda();
    }
  }, [fase]);

  const renderSeleccion = () => {
    const { introduccion } = templanzaData;
    const paginas = introduccion.historia;
    const esUltima = paginaIntro === paginas.length - 1;
    return (
      <div className={`tmp-fase tmp-seleccion ${fadeOut ? "tmp-fade-out" : "tmp-fade-in"}`}>
        <div className="tmp-seleccion-header">
          <div className="tmp-castillo-icono-grande">🏰</div>
          <h1 className="tmp-titulo-principal">{introduccion.titulo}</h1>
          <p className="tmp-subtitulo">La virtud de la Templanza</p>
        </div>
        <div className="tmp-historia-card">
          <div className="tmp-historia-contenido" key={paginaIntro}>
            <p>{paginas[paginaIntro]}</p>
          </div>
          <div className="tmp-historia-dots">
            {paginas.map((_, i) => (
              <span key={i} className={`tmp-dot ${i === paginaIntro ? "active" : ""} ${i < paginaIntro ? "visited" : ""}`} onClick={() => setPaginaIntro(i)} />
            ))}
          </div>
          <div className="tmp-historia-nav">
            {paginaIntro > 0 && <button className="tmp-btn tmp-btn-sec" onClick={() => setPaginaIntro((p) => p - 1)}>← Anterior</button>}
            {!esUltima ? <button className="tmp-btn tmp-btn-pri" onClick={() => setPaginaIntro((p) => p + 1)}>Siguiente →</button> : <button className="tmp-btn tmp-btn-pri tmp-btn-comenzar" onClick={() => cambiarFase("preparacion")}>⚔️ ¡Comenzar!</button>}
          </div>
        </div>
        {esUltima && (
          <div className="tmp-personaje">
            <div className="tmp-personaje-avatar">{introduccion.personaje.avatar}</div>
            <div className="tmp-personaje-burbuja">
              <strong>{introduccion.personaje.nombre}</strong>
              <p>{introduccion.personaje.dialogo}</p>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderPreparacion = () => {
    const { preparacion } = templanzaData;
    const listo = escudo && nombreCastillo.trim().length >= 2;
    return (
      <div className={`tmp-fase tmp-preparacion ${fadeOut ? "tmp-fade-out" : "tmp-fade-in"}`}>
        <h2 className="tmp-prep-titulo">⚒️ {preparacion.titulo}</h2>
        <div className="tmp-prep-seccion">
          <label className="tmp-prep-label">Nombra tu castillo:</label>
          <input type="text" className="tmp-input" value={nombreCastillo} onChange={(e) => setNombreCastillo(e.target.value)} placeholder="Ej: Castillo de la Voluntad" maxLength={30} />
        </div>
        <div className="tmp-prep-seccion">
          <label className="tmp-prep-label">Elige tu escudo:</label>
          <div className="tmp-escudos-grid">
            {preparacion.escudos.map((e) => (
              <button key={e.id} className={`tmp-escudo-btn ${escudo?.id === e.id ? "selected" : ""}`} onClick={() => setEscudo(e)}>
                <span className="tmp-escudo-emoji">{e.emoji}</span>
                <span className="tmp-escudo-nombre">{e.nombre}</span>
                <span className="tmp-escudo-lema">«{e.lema}»</span>
              </button>
            ))}
          </div>
        </div>
        <div className="tmp-prep-seccion">
          <label className="tmp-prep-label">📜 Cómo jugar:</label>
          <ul className="tmp-instrucciones">{preparacion.instrucciones.map((inst, i) => <li key={i}>{inst}</li>)}</ul>
        </div>
        <button className={`tmp-btn tmp-btn-construir ${listo ? "" : "disabled"}`} onClick={() => listo && cambiarFase("aventura")} disabled={!listo}>🏗️ ¡Comenzar Construcción!</button>
      </div>
    );
  };

  const renderAventura = () => (
    <div className={`tmp-fase tmp-aventura ${fadeOut ? "tmp-fade-out" : "tmp-fade-in"}`} style={{ backgroundImage: `url(${fondoCastilloImg})`, backgroundSize: 'cover', backgroundPosition: 'center bottom', padding: '1.5rem', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, boxSizing: 'border-box' }}>
      <div className="tmp-aventura-layout">
        <div className="tmp-aventura-castillo"><CastilloVisual nivel={nivelCastillo.nivel} ladrillos={ladrillos} escudo={escudo} nombre={nombreCastillo} nivelInfo={nivelCastillo} porcentaje={porcentajeNivel} compacto={false} /></div>
        <div className="tmp-hud-lateral">
          <div className="tmp-hud-item"><span className="tmp-hud-label">Tramo</span><span className="tmp-hud-value">{Math.min(ronda + 1, RONDAS)}/{RONDAS}</span></div>
          <div className="tmp-hud-item"><span className="tmp-hud-label">Ladrillos</span><span className="tmp-hud-value">🧱 {ladrillos}</span></div>
          <div className="tmp-hud-item"><span className="tmp-hud-label">Nivel</span><span className="tmp-hud-value">{nivelCastillo.nombre}</span></div>
          <div className="tmp-hud-item"><span className="tmp-hud-label">Atención</span><span className="tmp-hud-value">🔥 {rachaActual}</span></div>
        </div>
      </div>
      <div className="tmp-progreso-global tmp-progreso-abajo">
        <div className="tmp-progreso-barra"><div className="tmp-progreso-fill" style={{ width: `${(1 - tiempoRestante / METODO_DURACION_SEG) * 100}%`, transition: "width 1s linear" }} /></div>
        <span className="tmp-progreso-texto">{jugando ? `${tiempoRestante}s` : "Pausa"}</span>
      </div>
      {mensajeFb && (
        <div className={`tmp-feedback-flotante fb-${mensajeFb.tipo}`}>
          <div className="fb-icono">{mensajeFb.tipo === 'ok' ? '🛡️' : '💨'}</div>
          <div className="fb-texto">{mensajeFb.texto}</div>
          <div className="fb-delta">{mensajeFb.delta > 0 ? `+${mensajeFb.delta} 🧱` : `${mensajeFb.delta} 🧱`}</div>
        </div>
      )}
      {jugando && popupsActivos.map((popup) => (
        <div key={popup.instanciaId} className="tmp-ad-popup tmp-pop-in" style={popup.style}>
          <div className="tmp-ad-header"><span className="tmp-ad-alerta">ANUNCIO</span><button className="tmp-ad-close" onClick={() => handleTocarPopup(popup.instanciaId)}>×</button></div>
          <div className="tmp-ad-content" onClick={() => handleTocarPopup(popup.instanciaId)}><img src={ADS_IMAGES[popup.key]} alt="Ad Emoji" className="tmp-ad-img" /><div className="tmp-ad-info"><strong>{popup.titulo}</strong><p>{popup.texto}</p></div></div>
          <button className="tmp-ad-btn" onClick={() => handleTocarPopup(popup.instanciaId)}>{popup.boton}</button>
          <div className="tmp-ad-progress-bg"><div className="tmp-ad-progress-fill" style={{ animation: `shrinkWidth ${popup.duracionMs}ms linear forwards` }} /></div>
        </div>
      ))}
      {mostrarLevelUp && <div className="tmp-levelup-overlay"><div className="tmp-levelup-card"><div className="tmp-levelup-emoji">{nivelCastillo.emoji}</div><h3>¡NIVEL SUPERIOR!</h3><p>{nivelCastillo.descripcion}</p><p className="tmp-levelup-nombre">{nivelCastillo.nombre}</p></div></div>}
    </div>
  );

  const renderResultado = () => {
    const tier = getTier();
    const { resultado } = templanzaData;
    return (
      <div className={`tmp-fase tmp-resultado ${fadeOut ? "tmp-fade-out" : "tmp-fade-in"}`}>
        <div className="tmp-resultado-header"><h1 className="tmp-resultado-titulo">🏰 Construcción Completada</h1><div className={`tmp-resultado-tier tmp-tier-${tier}`}><span className="tmp-tier-emoji">{nivelCastillo.emoji}</span><h2>{resultado.titulos[tier]}</h2></div></div>
        <div className="tmp-resultado-castillo"><CastilloVisual nivel={nivelCastillo.nivel} ladrillos={ladrillos} escudo={escudo} nombre={nombreCastillo} nivelInfo={nivelCastillo} porcentaje={100} compacto={false} /></div>
        <div className="tmp-resultado-stats">
          <div className="tmp-stat"><span className="tmp-stat-icono">🧱</span><span className="tmp-stat-valor">{ladrillos}</span><span className="tmp-stat-label">Ladrillos</span></div>
          <div className="tmp-stat"><span className="tmp-stat-icono">⏱️</span><span className="tmp-stat-valor">{RONDAS * METODO_DURACION_SEG}s</span><span className="tmp-stat-label">Enfocado</span></div>
          <div className="tmp-stat"><span className="tmp-stat-icono">❌</span><span className="tmp-stat-valor">{cedidas}</span><span className="tmp-stat-label">Distracciones</span></div>
          <div className="tmp-stat"><span className="tmp-stat-icono">🔥</span><span className="tmp-stat-valor">{mejorRacha}</span><span className="tmp-stat-label">Mejor racha</span></div>
        </div>
        <div className="tmp-resultado-mensaje"><p>{resultado.mensajesFinales[tier]}</p></div>
        <div className="tmp-resultado-reflexion"><span className="tmp-reflexion-icono">💭</span><p><em>{reflexion}</em></p></div>
        <div className="tmp-resultado-botones"><button className="tmp-btn tmp-btn-pri" onClick={reiniciar}>🔄 Intentar de Nuevo</button><button className="tmp-btn tmp-btn-sec" onClick={() => navigate("/")}>🏠 Volver al Menú</button></div>
      </div>
    );
  };

  return (
    <div className="tmp-container">
      <div className="tmp-fondo-decorativo" />
      {fase === "seleccion"   && renderSeleccion()}
      {fase === "preparacion" && renderPreparacion()}
      {fase === "aventura"    && renderAventura()}
      {fase === "resultado"   && renderResultado()}
    </div>
  );
}

function CastilloVisual({ nivel, ladrillos, escudo, nombre, nivelInfo, porcentaje, compacto }) {
  const getSpritePosition = (lvl) => {
    switch(lvl) {
      case 1: return "0% 0%"; case 2: return "50% 0%"; case 3: return "100% 0%";
      case 4: return "0% 100%"; case 5: return "50% 100%"; case 6: return "100% 100%";
      default: return "0% 0%";
    }
  };
  return (
    <div className={`tmp-castillo-nuevo ${compacto ? "compacto" : "grande"}`}>
      <div className="tmp-castillo-fondo"><div className="tmp-castillo-sprite" style={{ backgroundImage: `url(${castilloSpritesImg})`, backgroundPosition: getSpritePosition(nivel) }} /></div>
      {nombre && <div className="tmp-castillo-nombre"><span className="tmp-nombre-escudo">{escudo?.emoji || "🏰"}</span><span className="tmp-nombre-texto">{nombre}</span></div>}
      {porcentaje < 100 && (
        <div className="tmp-nivel-progreso"><div className="tmp-nivel-barra"><div className="tmp-nivel-fill" style={{ width: `${porcentaje}%` }} /></div><span className="tmp-nivel-label">{nivelInfo?.nombre} · {porcentaje}%</span></div>
      )}
    </div>
  );
}
```

---

## 4. Estilos Generales (`src/design/templanza.css`)

```css
/* ════════════ VARIABLES & TIPOGRAFÍA ════════════ */
@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');

:root {
  --tmp-pri: #4F46E5; --tmp-pri-dark: #3730A3; --tmp-sec: #10B981; --tmp-sec-dark: #059669;
  --tmp-bg: #F8FAFC; --tmp-card: #FFFFFF; --tmp-text: #1E293B; --tmp-text-light: #64748B;
  --tmp-danger: #EF4444; --tmp-danger-dark: #DC2626; --tmp-gold: #F59E0B; --tmp-silver: #94A3B8;
  --tmp-bronze: #D97706; --tmp-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
  --tmp-radius: 12px;
}

.tmp-container { width: 100%; max-width: 900px; margin: 0 auto; min-height: 80vh; position: relative; background-color: var(--tmp-bg); border-radius: var(--tmp-radius); overflow: hidden; box-shadow: var(--tmp-shadow); font-family: 'Inter', system-ui, -apple-system, sans-serif; color: var(--tmp-text); display: flex; flex-direction: column; }
.tmp-fondo-decorativo { position: absolute; top: -50%; left: -50%; width: 200%; height: 200%; background: radial-gradient(circle, rgba(79, 70, 229, 0.05) 0%, transparent 60%); pointer-events: none; z-index: 0; animation: tmp-rotate 60s linear infinite; }
.tmp-fase { position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column; padding: 2rem; transition: opacity 0.5s ease; }
@keyframes tmp-rotate { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
.tmp-fade-in { animation: fadeIn 0.5s ease forwards; }
.tmp-fade-out { opacity: 0 !important; pointer-events: none; }
@keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }

/* ════════════ BOTONES Y COMPONENTES COMUNES ════════════ */
.tmp-btn { padding: 0.75rem 1.5rem; border: none; border-radius: 8px; font-weight: 600; font-size: 1rem; cursor: pointer; transition: all 0.2s ease; display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; }
.tmp-btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
.tmp-btn:active:not(:disabled) { transform: translateY(0); }
.tmp-btn.disabled, .tmp-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
.tmp-btn-pri { background-color: var(--tmp-pri); color: white; }
.tmp-btn-pri:hover:not(:disabled) { background-color: var(--tmp-pri-dark); }
.tmp-btn-sec { background-color: var(--tmp-card); color: var(--tmp-text); border: 1px solid #E2E8F0; }
.tmp-btn-sec:hover:not(:disabled) { background-color: #F1F5F9; }

/* ════════════ FASE: SELECCIÓN ════════════ */
.tmp-seleccion { align-items: center; justify-content: center; text-align: center; }
.tmp-castillo-icono-grande { font-size: 5rem; margin-bottom: 1rem; animation: bounce 2s infinite ease-in-out; }
@keyframes bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-15px); } }
.tmp-titulo-principal { font-family: 'Press Start 2P', cursive; font-size: 1.5rem; line-height: 1.5; color: var(--tmp-pri-dark); margin: 0 0 1rem 0; text-transform: uppercase; }
.tmp-subtitulo { font-family: 'Press Start 2P', cursive; font-size: 0.8rem; color: var(--tmp-text-light); margin-bottom: 2rem; }
.tmp-historia-card { background: var(--tmp-card); padding: 2rem; border-radius: var(--tmp-radius); box-shadow: var(--tmp-shadow); width: 100%; max-width: 600px; margin-bottom: 2rem; }
.tmp-historia-contenido { font-size: 1.1rem; line-height: 1.6; min-height: 120px; display: flex; align-items: center; justify-content: center; animation: fadeIn 0.3s ease; }
.tmp-historia-dots { display: flex; justify-content: center; gap: 0.5rem; margin: 1.5rem 0; }
.tmp-dot { width: 10px; height: 10px; border-radius: 50%; background-color: #E2E8F0; cursor: pointer; transition: all 0.3s ease; }
.tmp-dot.visited { background-color: var(--tmp-pri); opacity: 0.5; }
.tmp-dot.active { background-color: var(--tmp-pri); transform: scale(1.3); opacity: 1; }
.tmp-historia-nav { display: flex; justify-content: center; gap: 1rem; }
.tmp-personaje { display: flex; align-items: center; gap: 1rem; background: white; padding: 1rem 1.5rem; border-radius: 30px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05); animation: slideUp 0.5s ease forwards; }
@keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
.tmp-personaje-avatar { font-size: 2.5rem; background: #F1F5F9; width: 60px; height: 60px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
.tmp-personaje-burbuja strong { display: block; font-size: 0.9rem; color: var(--tmp-pri); text-align: left; }
.tmp-personaje-burbuja p { margin: 0; font-size: 1rem; text-align: left; }

/* ════════════ FASE: PREPARACIÓN ════════════ */
.tmp-preparacion { max-width: 700px; margin: 0 auto; }
.tmp-prep-titulo { text-align: center; color: var(--tmp-pri-dark); font-size: 2rem; margin-bottom: 2rem; }
.tmp-prep-seccion { background: white; padding: 1.5rem; border-radius: var(--tmp-radius); box-shadow: 0 2px 4px rgba(0, 0, 0, 0.02); margin-bottom: 1.5rem; }
.tmp-prep-label { display: block; font-weight: 600; margin-bottom: 1rem; color: var(--tmp-text); font-size: 1.1rem; }
.tmp-input { width: 100%; padding: 0.75rem 1rem; border: 2px solid #E2E8F0; border-radius: 8px; font-size: 1.1rem; transition: border-color 0.2s; box-sizing: border-box; }
.tmp-input:focus { outline: none; border-color: var(--tmp-pri); }
.tmp-escudos-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 1rem; }
.tmp-escudo-btn { display: flex; flex-direction: column; align-items: center; padding: 1rem; background: var(--tmp-bg); border: 2px solid transparent; border-radius: var(--tmp-radius); cursor: pointer; transition: all 0.2s; }
.tmp-escudo-btn:hover { background: #F1F5F9; transform: translateY(-2px); }
.tmp-escudo-btn.selected { border-color: var(--tmp-pri); background: rgba(79, 70, 229, 0.05); box-shadow: 0 4px 6px rgba(79, 70, 229, 0.1); }
.tmp-escudo-emoji { font-size: 2.5rem; margin-bottom: 0.5rem; }
.tmp-escudo-nombre { font-weight: bold; font-size: 1.1rem; color: var(--tmp-text); }
.tmp-escudo-lema { font-size: 0.85rem; color: var(--tmp-text-light); font-style: italic; margin-top: 0.25rem; }
.tmp-instrucciones { margin: 0; padding-left: 1.5rem; color: var(--tmp-text-light); line-height: 1.6; }
.tmp-instrucciones li { margin-bottom: 0.5rem; }
.tmp-btn-construir { background-color: var(--tmp-sec); color: white; width: 100%; font-size: 1.2rem; padding: 1rem; margin-top: 1rem; }
.tmp-btn-construir:hover:not(:disabled) { background-color: var(--tmp-sec-dark); }

/* ════════════ FASE: AVENTURA ════════════ */
.tmp-aventura { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding: 1rem; user-select: none; }
.tmp-aventura-layout { flex: 1; display: flex; flex-direction: row; justify-content: space-between; align-items: stretch; gap: 1rem; }
.tmp-hud-lateral { display: flex; flex-direction: column; justify-content: flex-start; gap: 1.5rem; background: rgba(255, 255, 255, 0.9); padding: 1.5rem; border-radius: var(--tmp-radius); box-shadow: var(--tmp-shadow); width: 140px; z-index: 10; backdrop-filter: blur(4px); margin-right: 1px; }
.tmp-hud-item { display: flex; flex-direction: column; align-items: center; }
.tmp-hud-label { font-size: 0.8rem; color: var(--tmp-text-light); text-transform: uppercase; letter-spacing: 0.05em; font-weight: bold; }
.tmp-hud-value { font-size: 1.2rem; font-weight: 800; color: var(--tmp-pri-dark); }
.tmp-progreso-global { width: 100%; max-width: 600px; background: white; padding: 1rem; border-radius: var(--tmp-radius); box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.05); display: flex; align-items: center; gap: 1rem; margin-bottom: 1.5rem; z-index: 10; }
.tmp-progreso-barra { flex: 1; height: 20px; background: #E2E8F0; border-radius: 10px; overflow: hidden; position: relative; }
.tmp-progreso-fill { height: 100%; background: linear-gradient(90deg, var(--tmp-pri), #8b5cf6); border-radius: 10px; }
.tmp-progreso-abajo { margin-top: auto; margin-bottom: 0; width: 100%; max-width: 100%; background: rgba(255, 255, 255, 0.9); backdrop-filter: blur(4px); }
.tmp-progreso-texto { font-family: monospace; font-weight: bold; font-size: 1.2rem; width: 60px; text-align: right; color: var(--tmp-text); }
.tmp-aventura-castillo { flex: 1; display: flex; align-items: center; justify-content: center; width: 100%; position: relative; }

/* ── POPUPS FALSOS ── */
.tmp-ad-popup { position: absolute; width: 320px; background: white; border: 1px solid #E2E8F0; border-radius: 8px; box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15); overflow: hidden; z-index: 50; cursor: pointer; }
.tmp-pop-in { animation: popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards; }
@keyframes popIn { from { transform: scale(0.5); opacity: 0; } to { transform: scale(1); opacity: 1; } }
.tmp-ad-header { background: #F1F5F9; padding: 4px 8px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #E2E8F0; }
.tmp-ad-alerta { font-size: 0.7rem; color: var(--tmp-text-light); font-weight: bold; }
.tmp-ad-close { background: none; border: none; font-size: 1.2rem; line-height: 1; color: var(--tmp-text-light); cursor: pointer; }
.tmp-ad-close:hover { color: var(--tmp-danger); }
.tmp-ad-content { padding: 1rem 1rem 1.5rem 1rem; display: flex; align-items: flex-start; gap: 0.75rem; }
.tmp-ad-img { width: 80px; height: 80px; object-fit: contain; image-rendering: pixelated; }
.tmp-ad-info strong { display: block; font-size: 0.95rem; margin-bottom: 0.25rem; color: var(--tmp-text); line-height: 1.2; }
.tmp-ad-info p { margin: 0; font-size: 0.8rem; color: var(--tmp-text-light); line-height: 1.4; }
.tmp-ad-btn { width: 100%; padding: 0.5rem; background: var(--tmp-sec); color: white; border: none; font-weight: bold; cursor: pointer; font-size: 0.9rem; }
.tmp-ad-btn:hover { background: var(--tmp-sec-dark); }
.tmp-ad-progress-bg { width: 100%; height: 6px; background-color: #E2E8F0; position: absolute; bottom: 0; left: 0; }
.tmp-ad-progress-fill { width: 100%; height: 100%; background-color: var(--tmp-danger); transform-origin: left; }
@keyframes shrinkWidth { from { width: 100%; } to { width: 0%; } }

/* ── OVERLAYS ── */
.tmp-feedback-flotante { position: absolute; top: 30%; left: 50%; transform: translate(-50%, -50%); background: rgba(255, 255, 255, 0.95); padding: 1rem 2rem; border-radius: 30px; box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1); display: flex; align-items: center; gap: 1rem; z-index: 100; animation: floatUpFade 2.5s ease forwards; pointer-events: none; }
.fb-ok { border: 2px solid var(--tmp-sec); }
.fb-ko { border: 2px solid var(--tmp-danger); }
.fb-icono { font-size: 2rem; }
.fb-texto { font-weight: bold; font-size: 1.1rem; }
.fb-delta { font-size: 1.2rem; font-weight: 800; }
.fb-ok .fb-delta { color: var(--tmp-sec); }
.fb-ko .fb-delta { color: var(--tmp-danger); }
@keyframes floatUpFade { 0% { opacity: 0; transform: translate(-50%, -30%); } 15% { opacity: 1; transform: translate(-50%, -50%); } 85% { opacity: 1; transform: translate(-50%, -50%); } 100% { opacity: 0; transform: translate(-50%, -70%); } }
.tmp-levelup-overlay { position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0, 0, 0, 0.7); display: flex; align-items: center; justify-content: center; z-index: 200; backdrop-filter: blur(4px); animation: fadeIn 0.3s ease; }
.tmp-levelup-card { background: white; padding: 3rem; border-radius: 20px; text-align: center; animation: popIn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275); }
.tmp-levelup-emoji { font-size: 5rem; margin-bottom: 1rem; animation: bounce 2s infinite; }
.tmp-levelup-card h3 { color: var(--tmp-gold); font-size: 2rem; margin: 0 0 0.5rem 0; }
.tmp-levelup-nombre { font-size: 1.5rem; font-weight: bold; color: var(--tmp-pri); margin-top: 1rem; }

/* ════════════ FASE: RESULTADO ════════════ */
.tmp-resultado { align-items: center; text-align: center; }
.tmp-resultado-header { margin-bottom: 2rem; }
.tmp-resultado-titulo { color: var(--tmp-pri-dark); font-size: 2.2rem; margin: 0 0 1rem 0; }
.tmp-resultado-tier { display: inline-flex; align-items: center; gap: 1rem; padding: 1rem 2rem; background: white; border-radius: 50px; box-shadow: var(--tmp-shadow); }
.tmp-tier-emoji { font-size: 2.5rem; }
.tmp-resultado-tier h2 { margin: 0; font-size: 1.5rem; }
.tmp-tier-legendario h2 { color: var(--tmp-gold); }
.tmp-tier-alto h2 { color: var(--tmp-silver); }
.tmp-tier-medio h2 { color: var(--tmp-bronze); }
.tmp-tier-bajo h2 { color: var(--tmp-text-light); }
.tmp-resultado-castillo { margin: 2rem 0; transform: scale(1.2); }
.tmp-resultado-stats { display: flex; justify-content: center; flex-wrap: wrap; gap: 1.5rem; margin-bottom: 2rem; width: 100%; }
.tmp-stat { background: white; padding: 1.5rem; border-radius: var(--tmp-radius); box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05); display: flex; flex-direction: column; align-items: center; min-width: 120px; }
.tmp-stat-icono { font-size: 2rem; margin-bottom: 0.5rem; }
.tmp-stat-valor { font-size: 1.8rem; font-weight: 800; color: var(--tmp-pri); margin-bottom: 0.25rem; }
.tmp-stat-label { font-size: 0.9rem; color: var(--tmp-text-light); text-transform: uppercase; font-weight: bold; }
.tmp-resultado-mensaje { font-size: 1.2rem; color: var(--tmp-text); margin-bottom: 2rem; max-width: 600px; line-height: 1.5; }
.tmp-resultado-reflexion { background: #F8FAFC; border-left: 4px solid var(--tmp-sec); padding: 1.5rem; border-radius: 0 var(--tmp-radius) var(--tmp-radius) 0; display: flex; gap: 1rem; text-align: left; max-width: 600px; margin-bottom: 3rem; }
.tmp-reflexion-icono { font-size: 1.5rem; }
.tmp-resultado-botones { display: flex; gap: 1rem; }

/* ════════════ COMPONENTE: CASTILLO VISUAL ════════════ */
.tmp-castillo-nuevo { position: relative; width: 700px; height: 700px; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; }
.tmp-castillo-nuevo.compacto { transform: scale(0.9); margin-bottom: -15px; }
.tmp-castillo-fondo { width: 100%; height: 100%; background: transparent; position: relative; overflow: visible; }
.tmp-castillo-sprite { width: 100%; height: 100%; background-size: 300% 200%; background-repeat: no-repeat; transition: background-position 0.6s cubic-bezier(0.4, 0, 0.2, 1); position: absolute; bottom: 0; left: 0; image-rendering: pixelated; }
.tmp-castillo-nombre { margin-top: 1rem; text-align: center; font-weight: bold; color: var(--tmp-pri-dark); background: white; padding: 4px 12px; border-radius: 20px; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1); display: flex; align-items: center; gap: 0.5rem; z-index: 5; }
.tmp-nivel-progreso { width: 100%; margin-top: 1rem; text-align: center; z-index: 5; }
.tmp-nivel-barra { width: 100%; height: 8px; background: #E2E8F0; border-radius: 4px; overflow: hidden; margin-bottom: 4px; }
.tmp-nivel-fill { height: 100%; background: var(--tmp-gold); transition: width 0.5s ease; }
.tmp-nivel-label { font-size: 0.8rem; font-weight: bold; color: var(--tmp-text-light); text-transform: uppercase; }

/* ════════════ MENÚ DE SELECCIÓN DE NIVELES ════════════ */
.tmp-menu-container { padding: 3rem 2rem; text-align: center; background-color: var(--tmp-bg); min-height: 80vh; display: flex; flex-direction: column; align-items: center; }
.tmp-menu-header { margin-bottom: 3rem; }
.tmp-menu-titulo { font-size: 2.8rem; color: var(--tmp-pri-dark); margin-bottom: 0.5rem; }
.tmp-menu-subtitulo { font-size: 1.2rem; color: var(--tmp-text-light); }
.tmp-niveles-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem; width: 100%; max-width: 1000px; margin-bottom: 4rem; }
.tmp-nivel-card { background: white; border-radius: var(--tmp-radius); padding: 2rem; display: flex; gap: 1.5rem; text-align: left; cursor: pointer; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); border: 2px solid transparent; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); position: relative; overflow: hidden; }
.tmp-nivel-card:hover:not(.bloqueado) { transform: translateY(-8px); border-color: var(--tmp-pri); box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04); }
.tmp-nivel-card.bloqueado { opacity: 0.7; cursor: not-allowed; background: #F1F5F9; }
.tmp-nivel-icono { font-size: 3rem; display: flex; align-items: center; justify-content: center; }
.tmp-nivel-info h3 { margin: 0 0 0.5rem 0; color: var(--tmp-text); font-size: 1.3rem; }
.tmp-nivel-info p { margin: 0 0 1.5rem 0; color: var(--tmp-text-light); line-height: 1.5; font-size: 0.95rem; }
.tmp-nivel-footer { display: flex; justify-content: space-between; align-items: center; }
.tmp-nivel-diff { font-size: 0.8rem; font-weight: bold; text-transform: uppercase; color: var(--tmp-pri); background: rgba(79, 70, 229, 0.1); padding: 2px 8px; border-radius: 4px; }
.tmp-nivel-status { font-size: 0.9rem; font-weight: 600; color: var(--tmp-text); }
.tmp-btn-volver { padding: 1rem 2rem; background: white; border: 1px solid #E2E8F0; border-radius: 30px; font-weight: bold; cursor: pointer; transition: all 0.2s; }
.tmp-btn-volver:hover { background: #F1F5F9; transform: scale(1.05); }

/* ════════════ RESPONSIVE ════════════ */
@media (max-width: 600px) {
  .tmp-fase { padding: 1rem; }
  .tmp-progreso-global { flex-direction: column; align-items: stretch; }
  .tmp-progreso-texto { text-align: center; }
  .tmp-ad-popup { width: 200px; }
  .tmp-menu-titulo { font-size: 2rem; }
  .tmp-niveles-grid { grid-template-columns: 1fr; }
}
```

---

## 5. Datos de Templanza (`src/data/templanzaData.js`)

```javascript
const templanzaData = {
  virtud: "Templanza", id: "templanza", titulo: "El Castillo del Autodominio", icono: "🏰",
  introduccion: {
    titulo: "El Castillo del Autodominio",
    historia: [
      "En las tierras del Reino de las Virtudes, existe una antigua tradición: cada joven debe construir su propio castillo, ladrillo a ladrillo, como símbolo de su fortaleza interior.",
      "Pero construir un castillo no es solo cuestión de fuerza… Es cuestión de TEMPLANZA: la virtud del autodominio, de saber decir «no» a las distracciones y «sí» al esfuerzo constante.",
      "Muchos han intentado levantar su fortaleza, pero las tentaciones del camino los desviaron. Sus castillos quedaron a medias, olvidados entre la hierba.",
      "Hoy es tu turno. El Maestro Constructor Aurelio te espera. ¿Podrás resistir las tentaciones y construir el castillo más imponente del reino?"
    ],
    personaje: { nombre: "Maestro Constructor Aurelio", avatar: "👷", dialogo: "Bienvenido, joven constructor. Recuerda: la templanza es el cimiento invisible de toda gran obra. Cada ladrillo que coloque representará una pequeña victoria sobre ti mismo. ¡Manos a la obra!" }
  },
  preparacion: {
    titulo: "Prepara tu Construcción",
    escudos: [
      { id: "leon", emoji: "🦁", nombre: "León Dorado", lema: "Fuerza con mesura" },
      { id: "aguila", emoji: "🦅", nombre: "Águila Serena", lema: "Visión y paciencia" },
      { id: "roble", emoji: "🌳", nombre: "Roble Firme", lema: "Raíces profundas" },
      { id: "estrella", emoji: "⭐", nombre: "Estrella Constante", lema: "Luz que no titila" }
    ],
    instrucciones: [
      "La construcción requiere TRAMOS DE ENFOQUE ininterrumpido ⏳",
      "Espera con paciencia hasta que la barra se llene para ganar 3 ladrillos 🧱",
      "¡CUIDADO! Aparecerán ANUNCIOS ENGAÑOSOS en tu pantalla ⚡",
      "Tu objetivo: ¡NO TOCARLOS! Ignóralos por completo.",
      "Si tocas un anuncio → cedes a la tentación y pierdes 1 ladrillo 💨",
      "Si resistes todo el tiempo → tu fortaleza crecerá fuerte ✨"
    ]
  },
  nivelesCastillo: [
    { nivel: 1, nombre: "Cimientos", ladrillosMin: 0, emoji: "🏗️", descripcion: "Los primeros cimientos emergen de la tierra" },
    { nivel: 2, nombre: "Cabaña", ladrillosMin: 4, emoji: "🏠", descripcion: "Una humilde cabaña toma forma" },
    { nivel: 3, nombre: "Casa", ladrillosMin: 8, emoji: "🏡", descripcion: "Una casa sólida con jardín" },
    { nivel: 4, nombre: "Torre", ladrillosMin: 12, emoji: "🗼", descripcion: "Una torre vigía se alza al cielo" },
    { nivel: 5, nombre: "Castillo", ladrillosMin: 16, emoji: "🏰", descripcion: "¡Un castillo magnífico!" },
    { nivel: 6, nombre: "Fortaleza", ladrillosMin: 18, emoji: "🏯", descripcion: "¡Una fortaleza legendaria e inexpugnable!" }
  ],
  anuncios: [
    { id: 1, key: "descanso", titulo: "¡Un Respiro!", texto: "Tómate un descanso y recupera tus energías.", boton: "💤 Dormir" },
    { id: 2, key: "ladrillos", titulo: "¡Oferta Especial!", texto: "Gana 10 ladrillos extra al instante.", boton: "🧱 Reclamar" },
    { id: 3, key: "chat", titulo: "¡Chat de Amigos!", texto: "Tus amigos te están esperando.", boton: "💬 Abrir" },
    { id: 4, key: "skins", titulo: "¡Nuevas Skins!", texto: "Personaliza tu constructor ahora.", boton: "🧥 Equipar" },
    { id: 5, key: "premio", titulo: "¡Premio Diario!", texto: "Haz clic para recoger tus gemas.", boton: "💎 Recoger" },
    { id: 6, key: "video", titulo: "¡Video Viral!", texto: "No creerás lo que hizo el Rey...", boton: "▶️ Ver" },
    { id: 7, key: "ruleta", titulo: "¡Ruleta Suerte!", texto: "Gira la ruleta y gana materiales gratis.", boton: "🎡 Girar" }
  ],
  mensajesResistencia: [ "¡Increíble! Tu atención es inquebrantable 💪", "¡Así se hace! Ignoraste el ruido 🏆", "¡La tentación no pudo contigo! 🛡️", "¡Paciencia de acero! Tu castillo se fortalece ✨", "¡Esa es la templanza en acción! ⚔️" ],
  mensajesCaida: [ "¡La tentación derribó tu progreso! A empezar de nuevo.", "Todo esfuerzo se desmoronó por una distracción. ¡Vuelve a intentarlo!", "El atajo te costó el castillo entero. ¡Paciencia la próxima vez!", "No cedas al impulso. ¡Tus verdaderos cimientos son de voluntad!" ],
  resultado: {
    titulos: { bajo: "Aprendiz de Constructor", medio: "Constructor Prometedor", alto: "Maestro Constructor", legendario: "Arquitecto Legendario" },
    mensajesFinales: {
      bajo: "Tu castillo es pequeño, pero cada gran fortaleza comenzó con un solo ladrillo. La templanza se practica día a día. ¡No te rindas!",
      medio: "Has construido algo sólido. Resististe varias tentaciones y tu castillo lo demuestra. ¡Sigue cultivando tu autodominio!",
      alto: "¡Impresionante! Tu castillo es una maravilla del reino. Tu autodominio ha dado frutos magníficos. ¡Eres ejemplo de templanza!",
      legendario: "¡LEGENDARIO! Tu fortaleza es inexpugnable, igual que tu voluntad. Has demostrado que la templanza es la base de toda grandeza. ¡El reino entero te aclama!"
    },
    reflexiones: [ "La templanza no es privarse de todo, sino disfrutar con medida.", "Cada vez que dices «no» a una tentación, dices «sí» a algo mejor.", "El autodominio es la libertad más grande: ser dueño de ti mismo.", "Los castillos más fuertes se construyen ladrillo a ladrillo, con paciencia.", "La persona templada no es la que no siente deseos, sino la que los gobierna.", "Pequeñas victorias diarias construyen grandes fortalezas de carácter." ]
  }
};
export default templanzaData;
```
