1️⃣ MECÁNICAS DE JUEGO: Mejoras y Curvas de Dificultad
🔴 Problema Detectado en Nivel 1 (Semáforo)
La curva de dificultad es lineal y predecible:

javascript

// Código actual - Línea ~85
const multiplier = Math.max(0.4, 1 - (elapsed / 120000));
Problema: El jugador siempre sabe que será más rápido. No hay sorpresa ni adaptación al skill.

✅ Propuesta: Sistema de Dificultad Dinámica
javascript

// ============================================
// NUEVO: Sistema de Dificultad Adaptativa
// ============================================
const useAdaptiveDifficulty = () => {
  const [difficultyLevel, setDifficultyLevel] = useState(1);
  const performanceHistory = useRef([]);
  
  const updateDifficulty = useCallback((performance) => {
    // performance: { perfects, goods, fails, avgReactionTime }
    performanceHistory.current.push(performance);
    
    // Mantener solo últimas 5 rondas
    if (performanceHistory.current.length > 5) {
      performanceHistory.current.shift();
    }
    
    // Calcular score reciente (0-100)
    const recent = performanceHistory.current.slice(-3);
    const avgScore = recent.reduce((acc, r) => {
      return acc + (r.perfects * 100 + r.goods * 50 - r.fails * 200);
    }, 0) / Math.max(recent.length, 1);
    
    // Ajustar dificultad cada 3 rondas
    if (recent.length >= 3) {
      if (avgScore > 80 && difficultyLevel < 5) {
        setDifficultyLevel(prev => prev + 1);
      } else if (avgScore < 30 && difficultyLevel > 1) {
        setDifficultyLevel(prev => prev - 1);
      }
    }
  }, [difficultyLevel]);
  
  // Configuración por nivel de dificultad
  const getConfig = useCallback(() => {
    const configs = {
      1: { // Fácil - Principiante
        verdeRange: [3000, 5000],
        amarilloDuration: 1500,
        rojoRange: [2000, 3500],
        perfectWindow: 400,
        speedVariation: false,
        fakeOutChance: 0,
      },
      2: { // Normal
        verdeRange: [2000, 4000],
        amarilloDuration: 1000,
        rojoRange: [1500, 2500],
        perfectWindow: 300,
        speedVariation: true,
        fakeOutChance: 0.1,
      },
      3: { // Difícil
        verdeRange: [1500, 3500],
        amarilloDuration: 800,
        rojoRange: [1000, 2000],
        perfectWindow: 250,
        speedVariation: true,
        fakeOutChance: 0.2,
      },
      4: { // Experto
        verdeRange: [1000, 2500],
        amarilloDuration: 600,
        rojoRange: [800, 1800],
        perfectWindow: 200,
        speedVariation: true,
        fakeOutChance: 0.3,
      },
      5: { // Maestro
        verdeRange: [800, 2000],
        amarilloDuration: 500,
        rojoRange: [600, 1500],
        perfectWindow: 150,
        speedVariation: true,
        fakeOutChance: 0.4,
        doubleTapRequired: true,
      }
    };
    return configs[difficultyLevel];
  }, [difficultyLevel]);
  
  return { difficultyLevel, updateDifficulty, getConfig };
};
🎮 Nuevas Mecánicas Propuestas
Mecánica 1: "Fake-Out" del Semáforo
javascript

// En useTrafficLight - Añadir señuelos
const useTrafficLightWithFakes = (fakeOutChance = 0.2) => {
  const [lightState, setLightState] = useState(LIGHT_STATES.VERDE);
  const [isFakeOut, setIsFakeOut] = useState(false); // NUEVO
  const timerRef = useRef();
  
  const scheduleNext = useCallback((currentState) => {
    clearTimeout(timerRef.current);
    
    // ¿Es un señuelo? (Parpadea rápido y vuelve al mismo estado)
    if (Math.random() < fakeOutChance && currentState === LIGHT_STATES.VERDE) {
      timerRef.current = setTimeout(() => {
        setIsFakeOut(true); // Marcar como fake
        setLightState(LIGHT_STATES.AMARILLO); // Flash amarillo
      
        // Volver a verde después de 200ms
        setTimeout(() => {
          setLightState(LIGHT_STATES.VERDE);
          setIsFakeOut(false);
          scheduleNext(LIGHT_STATES.VERDE); // Continuar normalmente
        }, 200);
      }, getRandomDuration(currentState));
      return;
    }
    
    // Lógica normal...
  }, [fakeOutChance]);
  
  return { lightState, isFakeOut };
};
Mecánica 2: Sistema de Combos para Nivel 1
javascript

// En componente principal - Añadir sistema de combos
const [combo, setCombo] = useState(0);
const [comboMultiplier, setComboMultiplier] = useState(1);

const handlePerfect = (time) => {
  const newCombo = combo + 1;
  setCombo(newCombo);
  
  // Multiplicador: 1x, 1.5x, 2x, 3x, 5x
  const multipliers = [1, 1.5, 2, 3, 5];
  const newMult = multipliers[Math.min(newCombo, 4)];
  setComboMultiplier(newMult);
  
  const points = Math.floor(100 * newMult);
  setScore(s => s + points);
  
  setMessage(`🔥 COMBO x${newCombo}! +${points}`);
  
  // Feedback visual del combo
  if (newCombo >= 3) {
    showComboEffect(newCombo);
  }
};

const handleFail = () => {
  setCombo(0); // Resetear combo
  setComboMultiplier(1);
  // ... lógica existente
};
Mecánica 3: Power-Ups para Nivel 2 (Castillo)
javascript

// NUEVO: Sistema de power-ups que aparecen ocasionalmente
const POWER_UPS = [
  {
    id: 'shield',
    icon: '🛡️',
    nombre: 'Escudo de Voluntad',
    descripcion: 'Bloquea el próximo popup por 5 segundos',
    duration: 5000,
    effect: 'blockOnePopup'
  },
  {
    id: 'focus',
    icon: '🎯',
    nombre: 'Enfoque Zen',
    descripcion: 'Reduce tamaño de popups un 50%',
    duration: 8000,
    effect: 'shrinkPopups'
  },
  {
    id: 'time',
    icon: '⏰',
    nombre: 'Reloj del Tiempo',
    descripcion: '+3 segundos extra en esta ronda',
    duration: 0,
    effect: 'addTime'
  }
];

// En Templanza2.jsx - Añadir al estado
const [activePowerUp, setActivePowerUp] = useState(null);
const [powerUpQueue, setPowerUpQueue] = useState([]);

// Generar power-up aleatorio cada 2 rondas
useEffect(() => {
  if (ronda > 0 && ronda % 2 === 0 && Math.random() < 0.6) {
    const powerUp = POWER_UPS[Math.floor(Math.random() * POWER_UPS.length)];
    setPowerUpQueue(prev => [...prev, powerUp]);
    mostrarFeedback('ok', `¡Power-up: ${powerUp.nombre}!`, 0);
  }
}, [ronda]);
2️⃣ UX/UI: Inmersión y Feedback Visual/Sonoro
🔴 Problemas Actuales Detectados
Feedback visual pobre: Solo mensajes de texto simples
Sin sonido: Cero feedback auditivo
Sin transiciones suaves: Cambios bruscos de estado
Accesibilidad: Falta soporte para lectores de pantalla
✅ Sistema de Feedback Mejorado
javascript

    gainNode.gain.linearRampToValueAtTime(0.3, ctx.currentTime + sound.attack);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + sound.duration);
    
    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + sound.duration);
  }, []);
  
  // Mostrar feedback visual con animaciones
  const showFeedback = useCallback((type, message, options = {}) => {
    const id = Date.now() + Math.random();
    
    const feedbackConfig = {
      perfect: {
        color: '#FFD700',
        icon: '⭐',
        animation: 'perfectPop',
        size: 'large',
        particles: true
      },
      good: {
        color: '#44FF44',
        icon: '✅',
        animation: 'slideIn',
        size: 'medium',
        particles: false
      },
      fail: {
        color: '#FF4444',
        icon: '❌',
        animation: 'shake',
        size: 'large',
        particles: true,
        screenShake: true
      },
      combo: {
        color: '#FF6600',
        icon: '🔥',
        animation: 'comboRise',
        size: 'xlarge',
        particles: true
      },
      info: {
        color: '#4488FF',
        icon: 'ℹ️',
        animation: 'fadeIn',
        size: 'medium',
        particles: false
      }
    };
    
    const config = feedbackConfig[type] || feedbackConfig.info;
    
    setFeedbacks(prev => [...prev, {
      id,
      type,
      message,
      ...config,
      ...options,
      createdAt: Date.now()
    }]);
    
    // Reproducir sonido
    playSound(type);
    
    // Auto-remover después de la duración
    const duration = options.duration || (type === 'fail' ? 2000 : 1500);
    setTimeout(() => {
      setFeedbacks(prev => prev.filter(f => f.id !== id));
    }, duration);
    
    // Efecto de screen shake si es fallo
    if (config.screenShake && options.onScreenShake) {
      options.onScreenShake();
    }
  }, [playSound]);
  
  return { feedbacks, showFeedback, playSound };
};
🎨 Componente de Feedback Visual Mejorado
jsx

            `,
          }}
        >
          <span style={{ fontSize: '1.5em' }}>{fb.icon}</span>
          <span>{fb.message}</span>
          
          {/* Partículas para eventos importantes */}
          {fb.particles && <Particles count={fb.size === 'xlarge' ? 20 : 10} color={fb.color} />}
        </div>
      ))}
      
      <style>{`
        @keyframes perfectPop {
          0% { transform: translateX(-50%) scale(0) rotate(-10deg); opacity: 0; }
          50% { transform: translateX(-50%) scale(1.3) rotate(5deg); opacity: 1; }
          100% { transform: translateX(-50%) scale(1) translateY(-30px); opacity: 0; }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(-50%); }
          10%, 30%, 50%, 70%, 90% { transform: translateX(calc(-50% + 10px)); }
          20%, 40%, 60%, 80% { transform: translateX(calc(-50% - 10px)); }
        }
        @keyframes comboRise {
          0% { transform: translateX(-50%) scale(0.5) translateY(20px); opacity: 0; }
          20% { transform: translateX(-50%) scale(1.5) translateY(0); opacity: 1; }
          80% { transform: translateX(-50%) scale(1.2) translateY(-20px); opacity: 1; }
          100% { transform: translateX(-50%) scale(1) translateY(-50px); opacity: 0; }
        }
        @keyframes slideIn {
          from { transform: translateX(-50%) translateX(-100px); opacity: 0; }
          to { transform: translateX(-50%) translateX(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
};

// Componente de partículas simple
const Particles = ({ count = 10, color = '#FFD700' }) => {
  const particles = useMemo(() => 
    Array.from({ length: count }, (_, i) => ({
      id: i,
      x: (Math.random() - 0.5) * 200,
      y: (Math.random() - 0.5) * 200,
      delay: Math.random() * 0.3,
      size: 4 + Math.random() * 8
    })), [count]
  );
  
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      {particles.map(p => (
        <div
          key={p.id}
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: p.size,
            height: p.size,
            backgroundColor: color,
            borderRadius: '50%',
            animation: `particleExplode 0.8s ease-out ${p.delay}s forwards`,
            '--tx': `${p.x}px`,
            '--ty': `${p.y}px`
          }}
        />
      ))}
      <style>{`
        @keyframes particleExplode {
          to {
            transform: translate(var(--tx), var(--ty)) scale(0);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
};
📱 Mejoras de Accesibilidad (A11y)
javascript

// NUEVO: Hook de accesibilidad para juegos
const useGameAccessibility = () => {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  
  useEffect(() => {
    // Detectar preferencias del usuario
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const contrastQuery = window.matchMedia('(prefers-contrast: high)');
    
    setReducedMotion(motionQuery.matches);
    setHighContrast(contrastQuery.matches);
    
    const handleMotionChange = (e) => setReducedMotion(e.matches);
    const handleContrastChange = (e) => setHighContrast(e.matches);
    
    motionQuery.addEventListener('change', handleMotionChange);
    contrastQuery.addEventListener('change', handleContrastChange);
    
    return () => {
      motionQuery.removeEventListener('change', handleMotionChange);
      contrastQuery.removeEventListener('change', handleContrastChange);
    };
  }, []);
  
  // Anunciar cambios a lectores de pantalla
  const announceToScreenReader = useCallback((message, priority = 'polite') => {
    const announcement = document.createElement('div');
    announcement.setAttribute('aria-live', priority);
    announcement.setAttribute('aria-atomic', 'true');
    announcement.style.position = 'absolute';
    announcement.style.left = '-9999px';
    announcement.textContent = message;
    document.body.appendChild(announcement);
    
    setTimeout(() => document.body.removeChild(announcement), 1000);
  }, []);
  
  return { reducedMotion, highContrast, announceToScreenReader };
};
3️⃣ CALIDAD DE CÓDIGO Y RENDIMIENTO: Análisis Crítico
🔴 CRÍTICO: Memory Leaks Detectados
Problema 1: useGameLoop sin limpieza condicional
javascript

// ❌ CÓDIGO ACTUAL PROBLEMÁTICO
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
  }, [animate]); // ← Se recrea cada vez que callback cambia
};
Problemas:

Si callback cambia frecuentemente, se crean/destruen loops constantemente
No hay forma de pausar/detener el loop explícitamente
El callback puede ser llamado después de desmontar si no se limpia bien
✅ SOLUCIÓN: useGameLoop Robusto
javascript

// ============================================
// MEJORADO: useGameLoop v2 - Sin memory leaks
// ============================================
const useGameLoop = (callback, { isRunning = true, fps = 60 } = {}) => {
  const requestRef = useRef();
  const previousTimeRef = useRef();
  const callbackRef = useRef(callback);
  const fpsIntervalRef = useRef(1000 / fps);
  
  // Mantener referencia actualizada del callback sin recrear animate
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);
  
  const animate = useCallback((time) => {
    if (!isRunning) return;
    
    if (previousTimeRef.current !== undefined) {
      const deltaTime = time - previousTimeRef.current;
      
      // Limitar delta máximo para evitar saltos enormes al volver de background
      const clampedDelta = Math.min(deltaTime, 100); // Max 100ms
      
      callbackRef.current(clampedDelta);
    }
    
    previousTimeRef.current = time;
    requestRef.current = requestAnimationFrame(animate);
  }, [isRunning]); // Solo depende de isRunning
  
  useEffect(() => {
    if (!isRunning) {
      // Limpiar cuando está pausado
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
        requestRef.current = null;
      }
      previousTimeRef.current = undefined;
      return;
    }
    
    previousTimeRef.current = undefined; // Resetear al iniciar
    requestRef.current = requestAnimationFrame(animate);
    
    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
        requestRef.current = null;
      }
    };
  }, [isRunning, animate]);
  
  // Método forzado de limpieza (para usar en unmount)
  const forceStop = useCallback(() => {
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
      requestRef.current = null;
    }
  }, []);
  
  return forceStop;
};
Problema 2: Timers no limpiados en Templanza2
javascript

// ❌ CÓDIGO ACTUAL - Timer leak potencial
useEffect(() => {
  if (fase === "aventura" && jugando) {
    timerRef.current = setInterval(() => {
      // ...
    }, 1000);
    
    popupRef.current = setInterval(() => {
      // ...
    }, 1200);
  }
  
  return () => {
    clearInterval(timerRef.current);
    clearInterval(popupRef.current);
  };
}, [fase, jugando]); // Dependencias pueden causar re-creación
Problema: Los intervals pueden acumularse si las dependencias cambian rápidamente.

✅ SOLUCIÓN: Gestión robusta de timers
javascript

// ============================================
// MEJORADO: Hook personalizado para intervalos seguros
// ============================================
const useSafeInterval = (callback, delay, { enabled = true } = {}) => {
  const callbackRef = useRef(callback);
  const intervalRef = useRef(null);
  
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);
  
  useEffect(() => {
    if (!enabled || delay === null) {
      // Limpiar si está deshabilitado
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }
    
    // Limpiar interval anterior antes de crear uno nuevo
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    
    intervalRef.current = setInterval(() => {
      callbackRef.current();
    }, delay);
    
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [delay, enabled]);
  
  return intervalRef;
};

// USO EN TEMPLANZA2:
const timerRef = useSafeInterval(() => {
  setTiempoRestante((prev) => {
    if (prev <= 1) {
      resolverRondaExito();
      return 0;
    }
    return prev - 1;
  });
}, 1000, { enabled: fase === "aventura" && jugando });

const popupRef = useSafeInterval(() => {
  if (Math.random() < 0.4 && popupsActivos.length < 3) {
    crearPopup();
  }
}, 1200, { enabled: fase === "aventura" && jugando });
Problema 3: Crear Popup con setTimeout no gestionado
javascript

// ❌ CÓDIGO ACTUAL - setTimeout huérfano
const crearPopup = () => {
  // ...
  setPopupsActivos((prev) => [...prev, nuevoPopup]);
  
  setTimeout(() => {
    setPopupsActivos((prev) => prev.filter((p) => p.instanciaId !== nuevoPopup.instanciaId));
  }, duracionMs); // ← Este timeout no se limpia nunca
};
✅ SOLUCIÓN: Gestionar lifecycle de popups
javascript

// MEJORADO: Usar refs para tracking de timeouts activos
const activePopupTimers = useRef(new Map());

const crearPopup = () => {
  const anuncioBase = pick(anunciosPool.length > 0 ? anunciosPool : templanzaData.anuncios);
  const instanciaId = Date.now() + Math.random();
  const duracionMs = 12000 + Math.floor(Math.random() * 8000);
  
  const nuevoPopup = {
    ...anuncioBase,
    instanciaId,
    style: { 
      top: `${Math.max(10, Math.floor(Math.random() * 60))}%`,
      left: `${Math.max(5, Math.floor(Math.random() * 70))}%`
    },
    duracionMs
  };
  
  setPopupsActivos((prev) => [...prev, nuevoPopup]);
  
  // Guardar referencia al timeout
  const timerId = setTimeout(() => {
    setPopupsActivos((prev) => prev.filter((p) => p.instanciaId !== instanciaId));
    activePopupTimers.current.delete(instanciaId);
  }, duracionMs);
  
  activePopupTimers.current.set(instanciaId, timerId);
};

// Limpiar todos los popups al desmontar o cambiar de fase
useEffect(() => {
  return () => {
    // Limpiar todos los timeouts activos
    activePopupTimers.current.forEach((timerId) => {
      clearTimeout(timerId);
    });
    activePopupTimers.current.clear();
  };
}, []);
⚡ Optimizaciones de Rendimiento
javascript

// ============================================
// NUEVO: Memoización agresiva para Canvas
// ============================================

// 1. Separar lógica de renderizado del componente
const useRenderer = (canvasRef, assetsLoaded) => {
  const renderFnRef = useRef(null);
  
  const setRenderFunction = useCallback((fn) => {
    renderFnRef.current = fn;
  }, []);
  
  // Render loop optimizado
  useGameLoop(useCallback((dt) => {
    if (!assetsLoaded || !renderFnRef.current || !canvasRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { 
      alpha: false, // Optimización: no necesitamos transparencia
      desynchronized: true // Para pantallas de alta tasa de refresco
    });
    
    renderFnRef.current(ctx, dt);
  }, [assetsLoaded, canvasRef]));
  
  return setRenderFunction;
};

// 2. Cache de sprites ya recortados
const useSpriteCache = (spriteSheet) => {
  const cacheRef = useRef(new Map());
  
  const getSprite = useCallback((x, y, width, height) => {
    const key = `${x}-${y}-${width}-${height}`;
    
    if (!cacheRef.current.has(key)) {
      // Crear offscreen canvas para este sprite
      const offscreen = document.createElement('canvas');
      offscreen.width = width;
      offscreen.height = height;
      const ctx = offscreen.getContext('2d');
      ctx.drawImage(spriteSheet, x, y, width, height, 0, 0, width, height);
      cacheRef.current.set(key, offscreen);
    }
    
    return cacheRef.current.get(key);
  }, [spriteSheet]);
  
  return getSprite;
};
4️⃣ ESCALABILIDAD: Arquitectura Mejorada
🔄 Patrón Strategy para Niveles
javascript

  // BaseLevel.create({
  //   id: 3,
  //   name: 'Bosque del Silencio',
  //   component: BosqueDelSilencio,
  //   requirements: [(p) => p.completedLevels?.includes(2)]
  // })
];

// src/data/templanzaData.js mejorado
export const templanzaData = {
  // ... contenido actual
  
  // NUEVO: Sistema de logros
  achievements: [
    {
      id: 'first_perfect',
      name: '¡Perfecto!',
      description: 'Consigue tu primer PERFECTO en el semáforo',
      icon: '⭐',
      condition: (stats) => stats.totalPerfects >= 1
    },
    {
      id: 'combo_master',
      name: 'Maestro del Combo',
      description: 'Alcanza un combo de x5',
      icon: '🔥',
      condition: (stats) => stats.maxCombo >= 5
    },
    {
      id: 'castle_builder',
      name: 'Constructor Legendario',
      description: 'Completa el castillo sin errores',
      icon: '🏯',
      condition: (stats) => stats.castilloCompletado && stats.distracciones === 0
    }
  ],
  
  // NUEVO: Sistema de progreso persistente
  defaultProgress: {
    completedLevels: [],
    highScores: {},
    totalPlayTime: 0,
    achievements: [],
    statistics: {
      totalPerfects: 0,
      maxCombo: 0,
      gamesPlayed: 0,
      castillosConstruidos: 0
    }
  }
};
📦 Sistema de Plugins para Contenido
javascript

// ============================================
// NUEVO: Content Plugin System
// ============================================

// src/plugins/contentLoader.js
class ContentPlugin {
  constructor(name, loader) {
    this.name = name;
    this.loader = loader;
    this.cache = new Map();
  }
  
  async load(key) {
    if (this.cache.has(key)) {
      return this.cache.get(key);
    }
    
    const content = await this.loader(key);
    this.cache.set(key, content);
    return content;
  }
  
  clearCache() {
    this.cache.clear();
  }
}

// Ejemplo de uso para cargar niveles dinámicamente
const levelPlugin = new ContentPlugin('levels', async (levelId) => {
  const module = await import(`../levels/${levelId}/index.js`);
  return module.default;
});

// Cargar nivel bajo demanda
async function loadLevel(levelId) {
  const LevelComponent = await levelPlugin.load(levelId);
  return LevelComponent;
}







🎮 Nuevas Propuestas: Niveles 3 y 4 (Sin Decisiones)
Entendido. Vamos a mecánicas puras de gameplay basadas en reflejo, precisión y control físico — consistentes con Nivel 1 (timing/reacción) y Nivel 2 (resistencia a distracción).

🌲 NIVEL 3: El Bosque del Silencio
Concepto
"El bosque no se atraviesa corriendo. Se atraviesa respirando."

Mecánica Principal: "Caminata Serena" (Endless Runner con Física de Suavidad)
Tipo: Navegación 2D con restricción de movimiento forzada
Virtud trabajada: Paciencia + Suavidad (no reaccionar bruscamente)

Reglas Core:
text

🚶 El personaje avanza SOLO (automático) hacia la derecha
🎮 Controlas solo el eje Y (arriba/abajo) con suavidad OBLIGATORIA
⚠️ Si mueves el stick/ratón MUY RÁPIDO → penalización ("movimiento brusco")
⚠️ Si chocas con obstáculo → penalización
✅ Si pasas entre obstáculos con movimiento SUAVE → recompensa
🌫️ La pantalla tiene "niebla": ves solo un poco adelante
🦋 Aparecen "mariposas luminosas" (distracciones visuales)
   → Si las sigues con la mirada (cursor cerca) → te desvías
Sistemas Únicos:
1. Medidor de "Serenidad" (0-100%)

javascript

const SERENIDAD_CONFIG = {
  MAX: 100,
  START: 80,
  PENALTY_BRUSCO: -15,    // Movimiento rápido
  PENALITY_CHOQUE: -25,    // Chocar con obstáculo
  BONUS_PASO_SUAVE: +5,    // Pasar bien entre obstáculos
  REGEN_PASSIVE: +2,       // Recuperación lenta si no haces nada malo
  UMBRAL_PELIGRO: 30,      // Bajo esto, empieza a temblar la pantalla
  UMBRAL_FALLO: 0,         // Game over
};
2. Detector de "Brusquedad" (Lo innovador)

javascript

// Hook que mide qué TAN RÁPIDO mueves el input
const useSmoothnessDetector = () => {
  const lastInputRef = useRef({ y: 0, time: Date.now() });
  const [smoothness, setSmoothness] = useState(100); // 0-100
  
  const checkMovement = useCallback((currentY) => {
    const now = Date.now();
    const deltaT = now - lastInputRef.current.time; // ms desde último input
    const deltaY = Math.abs(currentY - lastInputRef.current.y);
    
    // Velocidad del input (px/ms)
    const velocity = deltaY / deltaT;
    
    // Umbral: si te mueves más rápido que esto → brusco
    const BRUSQUEDAD_THRESHOLD = 1.5; // Ajustable
    
    if (deltaT < 50 && velocity > BRUSQUEDAD_THRESHOLD) {
      // Movimiento demasiado rápido
      setSmoothness(prev => Math.max(0, prev - 20));
      return { isBrusco: true, velocity };
    }
    
    // Movimiento normal o suave
    if (velocity < BRUSQUEDAD_THRESHOLD * 0.5) {
      setSmoothness(prev => Math.min(100, prev + 2));
    }
    
    lastInputRef.current = { y: currentY, time: now };
    return { isBrusco: false, velocity };
  }, []);
  
  return { smoothness, checkMovement };
};
3. Generador Procedural de Obstáculos

javascript

// Obstáculos que requieren PASAR POR EL LUGAR CORRECTO
const OBSTACULO_TYPES = {
  ARBOLES_GRUESOS: {
    gapSize: 120,        // Espacio para pasar
    speed: 3,            // Velocidad de scroll
    pattern: 'vertical', // Dos troncos, uno arriba otro abajo
    difficulty: 1
  },
  RAMAS_BAJAS: {
    gapSize: 100,
    speed: 3.5,
    pattern: 'bottom_only',
    difficulty: 2
  },
  ROCAS_Y_RAICES: {
    gapSize: 90,
    speed: 4,
    pattern: 'scattered',
    difficulty: 3
  },
  MARIPOSCAS_DISTRACCION: {
    isDistraction: true, // No choca, pero atrae visualmente
    behavior: 'follow_cursor_lightly',
    difficulty: 2
  },
  VIENTO_EMPUJON: {
    isEnvironmental: true,
    forceDirection: 'random',
    duration: 2000,
    requiresCounterbalance: true,
    difficulty: 4
  }
};

const generateObstacleSection = (difficulty, distanceTraveled) => {
  // Según dificultad, combinar obstáculos
  const pool = Object.entries(OBSTACULO_TYPES)
    .filter(([_, cfg]) => cfg.difficulty <= difficulty)
    .map(([type, cfg]) => ({ type, ...cfg }));
  
  return pick(pool); // Selección aleatoria ponderada
};
Visual del Gameplay:
text

┌─────────────────────────────────────┐
│  ☁️☁️☁️  Niebla (no ves lejos)     │
│                                     │
│        🌳                          │ ← Árbol (evitar)
│             ┃                      │
│    [JUGADOR]──┃──────→              │ ← Pasas por el hueco
│             ┃         🦋           │ ← Mariposa distractora
│        🌳                          │ ← Tronco abajo
│                                     │
│  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓     │ Suelo
│                                     │
│  🧘 Serenidad: ████████░░ 82%      │
│  🌿 Distancia: 340m                │
│  ⚡ Suavidad: ██████████ 100%      │
└─────────────────────────────────────┘
Código del Componente Principal:
jsx

// src/components/Templanza3.jsx
        .bosque-canvas { image-rendering: pixelated; }
        .feedback-overlay {
          position: absolute;
          top: 30%;
          left: 50%;
          transform: translateX(-50%);
          font-size: 24px;
          font-weight: bold;
          animation: fadeUp 1.5s forwards;
          pointer-events: none;
          z-index: 100;
        }
        .feedback-warn { color: #FF9800; text-shadow: 0 0 10px #FF9800; }
        .feedback-fail { color: #f44336; text-shadow: 0 0 10px #f44336; }
        @keyframes fadeUp { from { opacity: 1; transform: translateX(-50%) translateY(0); } to { opacity: 0; transform: translateX(-50%) translateY(-30px); } }
        .overlay-intro, .overlay-win, .overlay-gameover {
          position: absolute;
          inset: 0;
          background: rgba(0,0,0,0.85);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 20px;
          z-index: 200;
          text-align: center;
          padding: 40px;
        }
        .overlay-intro h1, .overlay-win h1 { color: #81C784; font-size: 32px; }
        .overlay-gameover h1 { color: #E57373; font-size: 32px; }
        .instrucciones { line-height: 1.8; color: #A5D6A7; font-size: 14px; }
        button {
          padding: 15px 30px;
          font-family: inherit;
          font-size: 16px;
          background: #4CAF50;
          color: white;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          transition: transform 0.2s;
        }
        button:hover { transform: scale(1.05); }
      `}</style>
    </div>
  );
};

export default BosqueDelSilencio;
⛰️ NIVEL 4: La Cima de la Calma
Concepto
"En la cumbre, el viento no te derriba si sabes cuándo resistir y cuándo ceder."

Mecánica Principal: "Equilibrista de la Cumbre" (Balance Physics)
Tipo: Simulación de equilibrio 2D con perturbaciones constantes
Virtud trabajada: Moderación en las respuestas (ni demasiado, ni demasiado poco)

Reglas Core:
text

⚖️ Estás sobre un PILAR/Piedra estrecha en la cima
🌬️ El viento empuja CONSTANTemente en direcciones variables
🎮 Inclinas tu cuerpo (left/right) para contrarrestar
⚠️ Si te inclinas DEMASIADO → te caes (sobre-reacción)
⚠️ Si NO te inclinas suficiente → te caes (falta de reacción)
⚠️ Si haces movimientos BRUSCOS → pierdes estabilidad extra
✅ Mantener el ángulo cerca de 0° = perfecto equilibrio
🧘 Aparecen "tentaciones visuales" (aves, nubes con formas) que intentan hacerte mirar
   → Si miras (mueves el input hacia ellas) → pierdes foco del equilibrio
Sistema de Física Simplificado:
javascript

// Física del péndulo invertido (como equilibrar un palo en la mano)
const PHYSICS_CONFIG = {
  GRAVEDAD: 0.5,           // Fuerza de gravedad
  VIENTO_MAX: 0.8,         // Máxima fuerza del viento
  VIENTO_CAMBIO: 2000,     // Cada cuánto ms cambia dirección del viento
  INERCIA_CUERPO: 0.92,    // Cuánto se preserva el movimiento (fricción)
  ANGULO_MAXIMO: 75,       // Grados máximos antes de caer (0=perfecto)
  FUERZA_JUGADOR: 0.15,    // Cuánto afecta el input del jugador
  PENALTY_BRUSCO: 3,       // Ángulo extra si mueve bruscamente
};

// Estado del jugador
const playerState = {
  angle: 0,          // Ángulo actual (-75 a 75, 0 = vertical)
  angularVelocity: 0, // Velocidad de rotación
  positionX: 400,    // Posición X en el pilar (centrado)
  stability: 100,    // Estabilidad restante (vida)
};
Sistema de Viento Dinámico:
javascript

const useWindSystem = () => {
  const [windForce, setWindForce] = useState({ x: 0, y: 0 });
  const windPatternRef = useRef('calm'); // calm | gust | whirlwind
  
  useEffect(() => {
    const interval = setInterval(() => {
      // Patrón de viento según tiempo transcurrido
      const patterns = ['calm', 'gust', 'gust', 'whirlwind'];
      windPatternRef.current = patterns[Math.floor(Math.random() * patterns.length)];
      
      let newWind = { x: 0, y: 0 };
      
      switch(windPatternRef.current) {
        case 'calm':
          // Viento ligero variable
          newWind = {
            x: (Math.random() - 0.5) * 0.3,
            y: (Math.random() - 0.5) * 0.1
          };
          break;
          
        case 'gust':
          // Rafaga fuerte en una dirección
          const dir = Math.random() > 0.5 ? 1 : -1;
          newWind = {
            x: dir * (0.5 + Math.random() * 0.3),
            y: (Math.random() - 0.5) * 0.2
          };
          break;
          
        case 'whirlwind':
          // Viento circular (cambia con el tiempo)
          const t = Date.now() / 1000;
          newWind = {
            x: Math.sin(t * 2) * 0.7,
            y: Math.cos(t * 3) * 0.4
          };
          break;
      }
      
      setWindForce(newWind);
    }, PHYSICS_CONFIG.VIENTO_CAMBIO);
    
    return () => clearInterval(interval);
  }, []);
  
  return { windForce, windPattern: windPatternRef };
};
Componente Principal:
jsx

          display: flex;
          justify-content: space-around;
          width: 800px;
          background: rgba(0,0,0,0.6);
          padding: 12px;
          border-radius: 8px;
          margin-bottom: 10px;
          font-size: 11px;
        }
        .hud-item { display: flex; flex-direction: column; align-items: center; gap: 4px; }
        .mini-bar { width: 80px; height: 8px; background: #333; border-radius: 4px; overflow: hidden; }
        .mini-bar div { height: 100%; transition: width 0.2s; }
        .wind-calm { color: #0f0; }
        .wind-gust { color: #fa0; }
        .wind-whirlwind { color: #f00; animation: pulse 0.5s infinite; }
        @keyframes pulse { 50% { opacity: 0.5; } }
        .cima-canvas {
          border: 3px solid #fff3;
          border-radius: 8px;
          image-rendering: auto;
        }
        .touch-controls {
          position: fixed;
          bottom: 30px;
          display: flex;
          justify-content: space-between;
          width: 300px;
          z-index: 100;
        }
        .touch-btn {
          width: 80px; height: 80px;
          border-radius: 50%;
          background: rgba(255,255,255,0.3);
          border: 2px solid white;
          color: white;
          font-size: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          user-select: none;
          touch-action: manipulation;
        }
        .overlay {
          position: absolute;
          inset: 0;
          background: rgba(0,0,0,0.9);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 20px;
          z-index: 200;
          text-align: center;
          padding: 40px;
        }
        .intro-overlay h1 { color: #ffd700; font-size: 28px; }
        .win-overlay h1 { color: #4CAF50; font-size: 32px; }
        .gameover-overlay h1 { color: #f44336; font-size: 32px; }
        .instructions { line-height: 2; color: #bbb; font-size: 12px; margin: 20px 0; }
        button {
          padding: 15px 35px;
          font-family: inherit;
          font-size: 16px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s;
        }
        button:hover { transform: scale(1.05); box-shadow: 0 5px 20px rgba(102,126,234,0.4); }
      `}</style>
    </div>
  );
};

export default CimaDeLaCalma;
📊 Comparativa de las 4 Mecánicas
Nivel
Nombre
Tipo de Gameplay
Habilidad Principal
Input
1	Semáforo	Timing / Reacción	Freno inhibitorio	1 botón (hold/release)
2	Castillo	Resistencia	Ignorar distracciones	No tocar popups
3	Bosque	Navegación con inercia	Suavidad de movimiento	Eje Y (ratón/touch)
4	Cima	Física de equilibrio	Moderación de respuesta	Eje X (left/right)

Progresión Pedagógica:
text

Nivel 1: "DETENTE a tiempo"          → Control de impulso (STOP)
Nivel 2: "RESISTE la tentación"      → Control de atención (IGNORE)  
Nivel 3: "AVANZA con suavidad"       → Control de intensidad (SMOOTH)
Nivel 4: "EQUILIBRA tu respuesta"    → Control de proporción (MODERATE)
                                                    ↓
                                            TEMPLANZA COMPLETA
