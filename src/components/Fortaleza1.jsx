import React, { useRef, useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { clientToLogical } from "../fortaleza3/hooks";
import { markFortalezaLevelCompleted } from "../data/fortalezaProgress";
import {
  getScreenOrientationAngle,
  extractLateralTiltDegrees,
  extractAccelerometerTiltDegrees,
  normalizeTiltForce,
  smoothTilt,
} from "../data/gyroscope";
import "../design/fortaleza.css";

// Importar las nuevas imágenes de la Esfera y Fénix
import fenixParte1Img from "../assets/fortaleza/fenix_parte_1.png";
import fenixParte2Img from "../assets/fortaleza/fenix_parte_2.png";
import fenixParte3Img from "../assets/fortaleza/fenix_parte_3.png";

import aveFenix1Img from "../assets/fortaleza/ave_fenix_1.png";
import aveFenix2Img from "../assets/fortaleza/ave_fenix_2.png";
import aveFenix3Img from "../assets/fortaleza/ave_fenix_3.png";
import aveFenix4Img from "../assets/fortaleza/ave_fenix_4.png";
import aveFenix5Img from "../assets/fortaleza/ave_fenix_5.png";

// Importar las imágenes de Fondo y Obstáculos
import fondoParedImg from "../assets/fortaleza/fondo_pared.png";
import insecto1Img from "../assets/fortaleza/insecto_1.png";
import insecto2Img from "../assets/fortaleza/insecto_2.png";
import insectoSalta1Img from "../assets/fortaleza/insecto_salta_1.png";
import insectoSalta2Img from "../assets/fortaleza/insecto_salta_2.png";
import rocaObstaculoImg from "../assets/fortaleza/roca_obstaculo.png";

/* ============================================================
   CONFIGURACIÓN DEL JUEGO (Reglas de Negocio)
   ============================================================ */
const GOAL_ALTITUDE = 50000; // Meta: Cima a los 50,000 metros (Muchísimo más largo)
const LOGICAL_W = 450;
const LOGICAL_H = 800;

const CFG = {
  // Física del Fénix
  CRUISE_VY: 3.2,          // Velocidad de ascenso automático
  MAX_VY: 7,               // Techo de velocidad ascendente normal
  IMPULSE: 5.5,            // Impulso manual (Espacio/Tap) en ascenso
  FALL_GRAVITY: 0.5,       // Gravedad acelerada tras un impacto
  MAX_FALL: -13,           // Velocidad terminal de caída
  LATERAL_MAX: 6.5,        // Velocidad lateral máxima
  LATERAL_LERP: 0.18,      // Suavizado del movimiento lateral

  // ⭐ Mecánica de Resiliencia (CLAVE)
  RES_WINDOW_MS: 300,      // Ventana exacta para el Rebote Resiliente
  RES_MULTIPLIER: 1.5,     // Multiplicador del impulso resiliente
  RES_BASE_IMPULSE: 10,    // Impulso base del rebote (x1.5 = catapulta)

  // Checkpoints
  CHECKPOINT_EVERY: 500,   // Cada 500 unidades de altitud
  CHECKPOINT_HOLD_MS: 1000,// Permanecer 1s sobre él para activarlo

  // Obstáculos
  SPAWN_GAP: 170,          // Distancia vertical media entre obstáculos
  SPIDER_TAPS: 5,          // Taps necesarios para desprenderse de una araña
  SPIDER_PENALTY: 0.5,     // Reducción de impulso por araña adherida
  CRACK_SLOWDOWN: 0.35,    // Factor de ralentización al romper piedra agrietada

  PLAYER_R: 15,            // Radio del núcleo
  WALL_W: 26,              // Grosor visual de las paredes del pozo
  INVULN_MS: 900,          // Invulnerabilidad tras impacto/rebote
};

const QUOTES = [
  "Caer no es el fin: es el impulso para subir más alto. 🔥",
  "El fénix renace de sus cenizas. Tú también.",
  "La fuerza no está en no caer, sino en levantarse.",
  "Cada caída te enseña dónde estaba el obstáculo.",
];

/* ============================================================
   FÁBRICAS DE ENTIDADES (funciones puras y modulares)
   ============================================================ */
const makeBeam = (alt, fieldW, climbProgress) => {
  // Aumentar velocidad y movilidad lateral a mayor altura
  const speedFactor = 1 + climbProgress * 1.2; // Hasta 2.2x velocidad cerca de la cima
  const isMoving = Math.random() < (0.3 + climbProgress * 0.45); // De 30% a 75% vigas móviles

  return {
    type: "beam",
    alt,
    w: 90 + Math.random() * 100,
    h: 22,
    baseX: CFG.WALL_W + Math.random() * (fieldW - 200),
    x: 0,
    moving: isMoving,
    phase: Math.random() * Math.PI * 2,
    speed: (0.6 + Math.random() * 0.9) * speedFactor,
    range: 40 + Math.random() * 70,
    hitAt: 0,
  };
};

const makeCrack = (alt, fieldW) => ({
  type: "crack",
  alt,
  w: 70 + Math.random() * 60,
  h: 46,
  x: CFG.WALL_W + Math.random() * (fieldW - 160),
  broken: false,
});

const makeSpider = (alt, canvasW) => ({
  type: "spider",
  alt,
  side: Math.random() < 0.5 ? "left" : "right",
  x: 0, // se calcula al renderizar según la pared
  state: "wall", // wall -> jumping -> attached
  vx: 0,
  vy: 0,
  jumpAlt: 0,
  r: 11,
});

const makeCheckpoint = (alt, canvasW) => ({
  type: "checkpoint",
  alt,
  w: canvasW * 0.5,
  x: canvasW * 0.25,
  active: false,
  holdMs: 0,
});

/* ============================================================
   UTILIDADES
   ============================================================ */
const circleRect = (cx, cy, r, rx, ry, rw, rh) => {
  const nx = Math.max(rx, Math.min(cx, rx + rw));
  const ny = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ============================================================
   COMPONENTE PRINCIPAL
   ============================================================ */
export default function Fortaleza1() {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const rafRef = useRef(0);

  // Referencias de las nuevas imágenes precargadas
  const imgFenixParte1Ref = useRef(null);
  const imgFenixParte2Ref = useRef(null);
  const imgFenixParte3Ref = useRef(null);
  
  const imgAveFenixRefs = [
    useRef(null),
    useRef(null),
    useRef(null),
    useRef(null),
    useRef(null)
  ];

  const imgFondoParedRef = useRef(null);
  const imgInsecto1Ref = useRef(null);
  const imgInsecto2Ref = useRef(null);
  const imgInsectoSalta1Ref = useRef(null);
  const imgInsectoSalta2Ref = useRef(null);
  const imgRocaObstaculoRef = useRef(null);
  
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [started, setStarted] = useState(false);
  const [won, setWon] = useState(false);
  const [gyro, setGyro] = useState(false);
  const [sensorSource, setSensorSource] = useState(null); // null | 'waiting' | 'gyro' | 'accel' | 'denied' | 'unsupported'
  const [touchDetected, setTouchDetected] = useState(false);

  /* ---------- Precarga de las Nuevas Imágenes ---------- */
  useEffect(() => {
    let cancelled = false;
    let loaded = 0;
    const total = 14; // 3 esferas + 5 fénix + 6 otros assets
    const checkLoad = () => {
      loaded++;
      if (!cancelled && loaded >= total) setAssetsLoaded(true);
    };

    const loadImg = (src, ref) => {
      let settled = false;
      const img = new Image();
      const handleSuccess = () => {
        if (settled) return;
        settled = true;
        if (!cancelled && img.naturalWidth > 0) {
          ref.current = img;
        }
        checkLoad();
      };
      const handleError = () => {
        if (settled) return;
        settled = true;
        console.warn("No se pudo cargar la imagen: " + src + ". Usando fallback.");
        checkLoad();
      };
      img.onload = handleSuccess;
      img.onerror = handleError;
      img.src = src;
      if (img.complete && img.naturalWidth > 0) {
        handleSuccess();
      }
    };

    // Esferas progresivas
    loadImg(fenixParte1Img, imgFenixParte1Ref);
    loadImg(fenixParte2Img, imgFenixParte2Ref);
    loadImg(fenixParte3Img, imgFenixParte3Ref);
    
    // Aves fénix
    loadImg(aveFenix1Img, imgAveFenixRefs[0]);
    loadImg(aveFenix2Img, imgAveFenixRefs[1]);
    loadImg(aveFenix3Img, imgAveFenixRefs[2]);
    loadImg(aveFenix4Img, imgAveFenixRefs[3]);
    loadImg(aveFenix5Img, imgAveFenixRefs[4]);

    // Fondos y obstáculos
    loadImg(fondoParedImg, imgFondoParedRef);
    loadImg(insecto1Img, imgInsecto1Ref);
    loadImg(insecto2Img, imgInsecto2Ref);
    loadImg(insectoSalta1Img, imgInsectoSalta1Ref);
    loadImg(insectoSalta2Img, imgInsectoSalta2Ref);
    loadImg(rocaObstaculoImg, imgRocaObstaculoRef);

    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------- Estado mutable del juego (NO provoca re-renders) ---------- */
  const G = useRef({
    W: LOGICAL_W, H: LOGICAL_H,
    running: false,
    lastTs: 0,
    hudAccum: 0,

    player: {
      x: LOGICAL_W / 2, alt: 20, vx: 0, vy: CFG.CRUISE_VY,
      state: "ascending", // ascending | falling
      invulnUntil: 0,
      lastReboundTime: 0, // Timestamp del último rebote exitoso
    },
    cameraAlt: 0,
    shake: 0,

    // ⭐ Resiliencia
    impactAt: 0,          // timestamp del último impacto
    resWindowOpen: false, // ¿ventana de 300ms activa?
    resBounces: 0,
    falls: 0,
    bestAlt: 0,
    impulsesLeft: 5,      // Limitar el impulso manual en ascenso a 5 intentos

    // Mundo
    obstacles: [],
    checkpoints: [],
    nextSpawnAlt: 300,
    nextCheckpointAlt: CFG.CHECKPOINT_EVERY,
    lastCheckpointAlt: 0,
    wonTriggered: false,

    // Arañas adheridas
    attached: [],
    detachTaps: 0,

    // Entrada
    input: { left: false, right: false, tilt: 0 },

    // Efectos
    particles: [],
    msg: { text: "", until: 0, color: "#ffd166" },
  });

  /* ---------- Estado de React SOLO para el HUD (throttled) ---------- */
  const [hud, setHud] = useState({
    alt: 0, best: 0, checkpoint: 0, falls: 0, bounces: 0,
    resWindow: 0, spiders: 0, taps: 0,
    overCheckpoint: false, message: "", msgColor: "#ffd166",
    state: "ascending", impulsesLeft: 5,
  });

  /* ============================================================
     MENSAJES DEL HUD
     ============================================================ */
  const say = useCallback((text, ms = 2500, color = "#ffd166") => {
    G.current.msg = { text, until: performance.now() + ms, color };
  }, []);

  /* ============================================================
     ⭐ ACCIÓN DE IMPULSO (Espacio / Tap zona inferior)
     ============================================================ */
  const handleImpulse = useCallback(() => {
    const g = G.current;
    const p = g.player;
    const now = performance.now();

    // 1) Desprenderse de arañas (taps continuos)
    if (g.attached.length > 0) {
      g.detachTaps++;
      g.shake = Math.max(g.shake, 3);
      if (g.detachTaps >= CFG.SPIDER_TAPS) {
        g.attached.pop();
        g.detachTaps = 0;
        emitBurst(g, p.x, 0, "#8affc1", 14);
        say("¡Araña desprendida! 💪", 1500, "#8affc1");
      }
      if (g.attached.length > 0) return; // Sigue atrapado, el tap no impulsa
    }

    const penalty = Math.pow(CFG.SPIDER_PENALTY, g.attached.length);

    if (p.state === "falling") {
      const inWindow = now - g.impactAt <= CFG.RES_WINDOW_MS;
      if (inWindow) {
        // 2) ⭐ REBOTE RESILIENTE: catapulta x1.5 y transformación (NO consume impulsos manuales limitados)
        p.vy = CFG.RES_BASE_IMPULSE * CFG.RES_MULTIPLIER * penalty;
        p.state = "ascending";
        p.invulnUntil = now + CFG.INVULN_MS;
        p.lastReboundTime = now; // Guardar tiempo del rebote para animación
        g.resWindowOpen = false;
        g.resBounces++;
        g.shake = 10;
        emitBurst(g, p.x, 0, "#ffd166", 40);
        emitBurst(g, p.x, 0, "#ff7b00", 25);
        say("🔥 ¡REBOTE RESILIENTE! ¡Más alto que antes!", 2200, "#ffd166");
      } else {
        // 3) Recuperación tardía: te salva, pero sin multiplicador
        p.vy = CFG.CRUISE_VY;
        p.state = "ascending";
        p.invulnUntil = now + CFG.INVULN_MS;
        emitBurst(g, p.x, 0, "#7ec8ff", 12);
        say("Te recuperaste... el rebote perfecto es en 300ms ⏱️", 2000, "#7ec8ff");
      }
      return;
    }

    // 4) Impulso normal en ascenso (Consumir de los 5 intentos)
    if (g.impulsesLeft > 0) {
      g.impulsesLeft--;
      p.vy = Math.min(p.vy + CFG.IMPULSE * penalty, CFG.MAX_VY);
      emitBurst(g, p.x, 0, "#ffb347", 6);
      say(`🚀 Impulso manual usado. Te quedan ${g.impulsesLeft} intentos.`, 1500, "#ffd166");
    } else {
      say("❌ Sin impulsos manuales. ¡Usa la Resiliencia si caes!", 2000, "#ff5e5e");
    }
  }, [say]);

  /* ============================================================
     IMPACTO CONTRA VIGA: abre la ventana de resiliencia
     ============================================================ */
  const triggerImpact = (g, now) => {
    const p = g.player;
    if (now < p.invulnUntil) return;
    p.state = "falling";
    p.vy = -2;
    g.impactAt = now;
    g.resWindowOpen = true;
    g.shake = 12;
    emitBurst(g, p.x, 0, "#ff5e5e", 18);
    say("💥 ¡Impacto! ¡Presiona AHORA para el Rebote Resiliente!", 1500, "#ff5e5e");
  };

  /* ============================================================
     PARTÍCULAS
     ============================================================ */
  const emitBurst = (g, x, dyAlt, color, n) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 1 + Math.random() * 4;
      g.particles.push({
        x, alt: g.player.alt + dyAlt,
        vx: Math.cos(a) * s, vAlt: Math.sin(a) * s,
        life: 1, decay: 0.02 + Math.random() * 0.03,
        r: 2 + Math.random() * 3, color,
      });
    }
  };

  /* ============================================================
     ACTIVAR CHECKPOINT
     ============================================================ */
  const activateCheckpoint = useCallback(() => {
    const g = G.current;
    const cp = g.checkpoints.find(
      (c) => !c.active && Math.abs(g.player.alt - c.alt) < 50 &&
        g.player.x > c.x && g.player.x < c.x + c.w
    );
    if (cp) {
      cp.active = true;
      g.lastCheckpointAlt = cp.alt;
      emitBurst(G.current, g.player.x, 0, "#8affc1", 24);
      say(`✅ Checkpoint guardado en ${Math.round(cp.alt)}m`, 2200, "#8affc1");
    }
  }, [say]);

  /* ============================================================
     GYRO + RESPALDO ACELERÓMETRO (para celulares sin giroscopio)
     ============================================================ */
  const gyroHandlerRef = useRef(null);
  const motionHandlerRef = useRef(null);
  const hasOrientationDataRef = useRef(false);

  const enableGyro = useCallback(async () => {
    try {
      if (gyroHandlerRef.current || motionHandlerRef.current) {
        setGyro(true);
        return;
      }

      const hasOrientationApi = typeof DeviceOrientationEvent !== "undefined";
      const hasMotionApi = typeof DeviceMotionEvent !== "undefined";
      if (!hasOrientationApi && !hasMotionApi) {
        setSensorSource("unsupported");
        return;
      }

      let grantedAny = false;
      let askedAny = false;

      if (hasOrientationApi && typeof DeviceOrientationEvent.requestPermission === "function") {
        askedAny = true;
        try {
          const perm = await DeviceOrientationEvent.requestPermission();
          if (perm === "granted") grantedAny = true;
        } catch { /* permiso orientación no disponible */ }
      }

      if (hasMotionApi && typeof DeviceMotionEvent.requestPermission === "function") {
        askedAny = true;
        try {
          const perm = await DeviceMotionEvent.requestPermission();
          if (perm === "granted") grantedAny = true;
        } catch { /* permiso movimiento no disponible */ }
      }

      if (askedAny && !grantedAny) {
        setSensorSource("denied");
        return;
      }

      let reportedSource = null;

      if (hasOrientationApi) {
        const orientationHandler = (e) => {
          const deg = extractLateralTiltDegrees(e, getScreenOrientationAngle(window));
          if (deg === null) return;
          hasOrientationDataRef.current = true;
          if (reportedSource !== "gyro") {
            reportedSource = "gyro";
            setSensorSource("gyro");
          }
          const target = normalizeTiltForce(deg);
          G.current.input.tilt = smoothTilt(G.current.input.tilt, target, 0.35);
        };
        gyroHandlerRef.current = orientationHandler;
        window.addEventListener("deviceorientation", orientationHandler);
      }

      if (hasMotionApi) {
        const motionHandler = (e) => {
          if (hasOrientationDataRef.current) return;
          const deg = extractAccelerometerTiltDegrees(
            e.accelerationIncludingGravity,
            getScreenOrientationAngle(window)
          );
          if (deg === null) return;
          if (reportedSource !== "accel") {
            reportedSource = "accel";
            setSensorSource("accel");
          }
          const target = normalizeTiltForce(deg);
          G.current.input.tilt = smoothTilt(G.current.input.tilt, target, 0.35);
        };
        motionHandlerRef.current = motionHandler;
        window.addEventListener("devicemotion", motionHandler);
      }

      setGyro(true);
      setSensorSource("waiting");
    } catch {
      setSensorSource("unsupported");
    }
  }, []);

  useEffect(() => {
    return () => {
      if (gyroHandlerRef.current) {
        window.removeEventListener("deviceorientation", gyroHandlerRef.current);
        gyroHandlerRef.current = null;
      }
      if (motionHandlerRef.current) {
        window.removeEventListener("devicemotion", motionHandlerRef.current);
        motionHandlerRef.current = null;
      }
      hasOrientationDataRef.current = false;
      G.current.input.tilt = 0;
    };
  }, []);

  /* ============================================================
     INICIAR / REINICIAR JUEGO
     ============================================================ */
  const startOrResetGame = () => {
    const g = G.current;
    g.W = LOGICAL_W;
    g.H = LOGICAL_H;
    g.player = {
      x: LOGICAL_W / 2, alt: 20, vx: 0, vy: CFG.CRUISE_VY,
      state: "ascending",
      invulnUntil: 0,
      lastReboundTime: 0,
    };
    g.input.left = false;
    g.input.right = false;
    g.input.tilt = 0;
    g.cameraAlt = 0;
    g.shake = 0;
    g.resBounces = 0;
    g.falls = 0;
    g.bestAlt = 0;
    g.obstacles = [];
    g.checkpoints = [];
    g.nextSpawnAlt = 300;
    g.nextCheckpointAlt = CFG.CHECKPOINT_EVERY;
    g.lastCheckpointAlt = 0;
    g.wonTriggered = false;
    g.attached = [];
    g.detachTaps = 0;
    g.particles = [];
    g.lastTs = 0;
    g.impulsesLeft = 5; // Resetear impulsos manuales limitados
    
    setWon(false);
    setStarted(true);
  };

  /* ============================================================
     GAME LOOP + LISTENERS (setup principal)
     ============================================================ */
  useEffect(() => {
    if (!started || won) return;
    const g = G.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    /* ---- Resolución lógica fija (escalado visual fluido por CSS) ---- */
    g.W = LOGICAL_W;
    g.H = LOGICAL_H;
    canvas.width = LOGICAL_W;
    canvas.height = LOGICAL_H;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;

    /* ---- Teclado ---- */
    const onKeyDown = (e) => {
      if (["ArrowLeft", "a", "A"].includes(e.key)) g.input.left = true;
      if (["ArrowRight", "d", "D"].includes(e.key)) g.input.right = true;
      if (e.code === "Space" && !e.repeat) { e.preventDefault(); handleImpulse(); }
      if (e.key === "Enter") activateCheckpoint();
    };
    const onKeyUp = (e) => {
      if (["ArrowLeft", "a", "A"].includes(e.key)) g.input.left = false;
      if (["ArrowRight", "d", "D"].includes(e.key)) g.input.right = false;
    };
    const onBlur = () => {
      g.input.left = false;
      g.input.right = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    /* ---- Puntero unificado (mouse / táctil) con conversión lógica exacta ---- */
    const onPointerDown = (e) => {
      if (e.pointerType === "touch") setTouchDetected(true);
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const pt = clientToLogical(e.clientX, e.clientY, canvas);
      if (pt && pt.y > LOGICAL_H * 0.55) {
        handleImpulse();
      }
    };
    canvas.addEventListener("pointerdown", onPointerDown);

    /* ============================================================
       UPDATE — lógica de simulación
       ============================================================ */
    const update = (dt, now) => {
      const f = clamp(dt / 16.67, 0.3, 2.5); // factor de frame
      const p = g.player;
      const fieldW = g.W;

      // Condición de Victoria
      if (p.alt >= GOAL_ALTITUDE && !g.wonTriggered) {
        g.wonTriggered = true;
        g.running = false;
        markFortalezaLevelCompleted(1);
        setWon(true);
        return;
      }

      /* -- Cierre de la ventana de resiliencia -- */
      if (g.resWindowOpen && now - g.impactAt > CFG.RES_WINDOW_MS) {
        g.resWindowOpen = false;
      }

      /* -- Movimiento lateral -- */
      const dir = (g.input.right ? 1 : 0) - (g.input.left ? 1 : 0) + g.input.tilt;
      p.vx += (clamp(dir, -1, 1) * CFG.LATERAL_MAX - p.vx) * CFG.LATERAL_LERP * f;
      p.x = clamp(p.x + p.vx * f, CFG.WALL_W + CFG.PLAYER_R, fieldW - CFG.WALL_W - CFG.PLAYER_R);

      /* -- Física vertical -- */
      if (p.state === "ascending") {
        p.vy += (CFG.CRUISE_VY - p.vy) * 0.04 * f;
      } else {
        p.vy = Math.max(p.vy - CFG.FALL_GRAVITY * f, CFG.MAX_FALL);
      }
      const spiderDrag = 1 - g.attached.length * 0.18;
      p.alt += p.vy * f * (p.vy > 0 ? spiderDrag : 1);
      g.bestAlt = Math.max(g.bestAlt, p.alt);

      /* -- Caída sin rebote: volver al checkpoint -- */
      if (p.state === "falling" && p.alt <= g.lastCheckpointAlt) {
        p.alt = g.lastCheckpointAlt + 5;
        p.vy = CFG.CRUISE_VY;
        p.state = "ascending";
        p.invulnUntil = now + CFG.INVULN_MS * 1.5;
        g.falls++;
        g.attached = [];
        g.detachTaps = 0;
        g.shake = 8;
        say(QUOTES[g.falls % QUOTES.length], 3000, "#7ec8ff");
      }

      /* -- Cámara -- */
      const targetCam = p.alt - g.H * 0.35;
      g.cameraAlt += (targetCam - g.cameraAlt) * 0.1 * f;
      if (g.cameraAlt < 0) g.cameraAlt = 0;

      /* -- Spawning procedural con DIFICULTAD PROGRESIVA (Meta 50000m) -- */
      const climbProgress = clamp(p.alt / GOAL_ALTITUDE, 0, 1);
      const currentSpawnGap = clamp(CFG.SPAWN_GAP - climbProgress * 75, 95, CFG.SPAWN_GAP);

      while (g.nextSpawnAlt < g.cameraAlt + g.H + 200 && g.nextSpawnAlt < GOAL_ALTITUDE) {
        const roll = Math.random();
        
        // Más arañas y piedra inestable en la cima
        const crackProb = 0.5 + climbProgress * 0.1;     // de 0.5 a 0.6
        const spiderProb = 0.75 - climbProgress * 0.15;   // de 0.75 a 0.6

        if (roll < crackProb) {
          g.obstacles.push(makeBeam(g.nextSpawnAlt, fieldW, climbProgress));
        } else if (roll < spiderProb) {
          g.obstacles.push(makeCrack(g.nextSpawnAlt, fieldW));
        } else {
          g.obstacles.push(makeSpider(g.nextSpawnAlt, fieldW));
        }
        g.nextSpawnAlt += currentSpawnGap + Math.random() * 80;
      }
      
      while (g.nextCheckpointAlt < g.cameraAlt + g.H + 200 && g.nextCheckpointAlt < GOAL_ALTITUDE) {
        g.checkpoints.push(makeCheckpoint(g.nextCheckpointAlt, fieldW));
        g.nextCheckpointAlt += CFG.CHECKPOINT_EVERY;
      }
      
      // Limpieza de entidades
      g.obstacles = g.obstacles.filter((o) => o.alt > g.cameraAlt - 300);
      g.checkpoints = g.checkpoints.filter((c) => c.alt > g.cameraAlt - 300 || !c.active);

      /* -- Actualizar y colisionar obstáculos -- */
      for (const o of g.obstacles) {
        if (o.type === "beam") {
          o.x = o.moving
            ? o.baseX + Math.sin(now / 1000 * o.speed + o.phase) * o.range
            : o.baseX;
          if (!o.broken &&
              circleRect(p.x, p.alt, CFG.PLAYER_R, o.x, o.alt - o.h / 2, o.w, o.h) &&
              p.state === "ascending") {
            triggerImpact(g, now);
          }
        }
        else if (o.type === "crack" && !o.broken) {
          if (circleRect(p.x, p.alt, CFG.PLAYER_R, o.x, o.alt - o.h / 2, o.w, o.h)) {
            o.broken = true;
            p.vy *= CFG.CRACK_SLOWDOWN;
            g.shake = 5;
            emitBurst(g, p.x, 0, "#b0a08a", 20);
            say("🪨 Piedra rota: te frenó, pero abriste camino.", 1800, "#d9cbb3");
          }
        }
        else if (o.type === "spider") {
          const wallX = o.side === "left" ? CFG.WALL_W + o.r : fieldW - CFG.WALL_W - o.r;
          if (o.state === "wall") {
            o.x = wallX;
            if (Math.abs(p.alt - o.alt) < 55 && Math.abs(p.x - o.x) < 240) {
              o.state = "jumping";
              o.vx = (p.x - o.x) / 22;
              o.vy = 3;
            }
          } else if (o.state === "jumping") {
            o.x += o.vx * f;
            o.alt += o.vy * f;
            o.vy -= 0.25 * f;
            const dx = p.x - o.x, dy = p.alt - o.alt;
            if (dx * dx + dy * dy < (CFG.PLAYER_R + o.r) ** 2) {
              o.state = "attached";
              g.attached.push(o);
              g.detachTaps = 0;
              g.shake = 6;
              say("🕷️ ¡Araña adherida! ¡TAPS RÁPIDOS para quitártela!", 2500, "#ff9e9e");
            }
            if (o.alt < g.cameraAlt - 50) o.state = "dead";
          }
        }
      }
      g.obstacles = g.obstacles.filter(
        (o) => o.state !== "dead" && !g.attached.includes(o)
      );

      /* -- Checkpoints -- */
      let overCP = false;
      for (const c of g.checkpoints) {
        if (c.active) continue;
        const over = Math.abs(p.alt - c.alt) < 50 && p.x > c.x && p.x < c.x + c.w;
        if (over) {
          overCP = true;
          c.holdMs += dt;
          if (c.holdMs >= CFG.CHECKPOINT_HOLD_MS) {
            c.active = true;
            g.lastCheckpointAlt = c.alt;
            emitBurst(g, p.x, 0, "#8affc1", 24);
            say(`✅ Checkpoint activado: ${Math.round(c.alt)}m`, 2200, "#8affc1");
          }
        } else {
          c.holdMs = 0;
        }
      }

      /* -- Partículas -- */
      if (Math.random() < 0.6) {
        g.particles.push({
          x: p.x + (Math.random() - 0.5) * 10, alt: p.alt - 12,
          vx: (Math.random() - 0.5), vAlt: -1 - Math.random(),
          life: 1, decay: 0.03, r: 2 + Math.random() * 3,
          color: Math.random() < 0.5 ? "#ffd166" : "#ff7b00",
        });
      }
      for (const pt of g.particles) {
        pt.x += pt.vx * f; pt.alt += pt.vAlt * f; pt.life -= pt.decay * f;
      }
      g.particles = g.particles.filter((pt) => pt.life > 0);

      g.shake *= Math.pow(0.85, f);

      // Throttling del HUD a React
      g.hudAccum += dt;
      if (g.hudAccum > 100) {
        g.hudAccum = 0;
        const remaining = g.resWindowOpen
          ? clamp(1 - (now - g.impactAt) / CFG.RES_WINDOW_MS, 0, 1)
          : 0;
        setHud({
          alt: Math.floor(p.alt),
          best: Math.floor(g.bestAlt),
          checkpoint: Math.round(g.lastCheckpointAlt),
          falls: g.falls,
          bounces: g.resBounces,
          resWindow: remaining,
          spiders: g.attached.length,
          taps: g.detachTaps,
          overCheckpoint: overCP,
          message: now < g.msg.until ? g.msg.text : "",
          msgColor: g.msg.color,
          state: p.state,
          impulsesLeft: g.impulsesLeft,
        });
      }
    };

    /* ============================================================
       RENDER — dibujado
       ============================================================ */
    const toY = (alt) => g.H - (alt - g.cameraAlt);

    const render = (now) => {
      const { W, H } = g;
      const p = g.player;
      ctx.imageSmoothingEnabled = false;

      // 1. Fondo parallax con la imagen 'fondo_pared.png'
      if (imgFondoParedRef.current) {
        const bgH = H * 1.5;
        const bgY = ((g.cameraAlt * 0.18) % bgH + bgH) % bgH;
        ctx.drawImage(imgFondoParedRef.current, 0, -bgY, W, bgH);
        ctx.drawImage(imgFondoParedRef.current, 0, bgH - bgY, W, bgH);
      } else {
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#0b0d1a");
        bg.addColorStop(1, "#1a1226");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.save();
      if (g.shake > 0.5) {
        ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
      }

      // Paredes laterales
      ctx.fillStyle = "#241d33";
      ctx.fillRect(0, 0, CFG.WALL_W, H);
      ctx.fillRect(W - CFG.WALL_W, 0, CFG.WALL_W, H);
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      const brickOffset = (g.cameraAlt % 60);
      for (let y = -brickOffset; y < H; y += 60) {
        ctx.fillRect(4, y, CFG.WALL_W - 8, 3);
        ctx.fillRect(W - CFG.WALL_W + 4, y + 30, CFG.WALL_W - 8, 3);
      }

      // Dibujar la Meta / Cima
      const goalY = toY(GOAL_ALTITUDE);
      if (goalY > -200 && goalY < H + 200) {
        // Aura celestial de victoria
        const skyGlow = ctx.createRadialGradient(W / 2, goalY, 10, W / 2, goalY, W * 0.8);
        skyGlow.addColorStop(0, "#8affc1");
        skyGlow.addColorStop(0.3, "rgba(255, 255, 255, 0.9)");
        skyGlow.addColorStop(0.6, "rgba(61, 220, 132, 0.3)");
        skyGlow.addColorStop(1, "rgba(11, 13, 26, 0)");
        ctx.fillStyle = skyGlow;
        ctx.beginPath();
        ctx.arc(W / 2, goalY, W * 0.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#fff";
        ctx.font = "bold 9px 'Press Start 2P', monospace";
        ctx.textAlign = "center";
        ctx.fillText("✨ CIMA DEL POZO ✨", W / 2, goalY - 20);
      }

      // Checkpoints (Líneas de altitud de neón, sin imagen)
      for (const c of g.checkpoints) {
        const y = toY(c.alt);
        if (y < -60 || y > H + 60) continue;

        ctx.strokeStyle = c.active ? "#3ddc84" : "rgba(122,200,255,0.4)";
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(CFG.WALL_W, y);
        ctx.lineTo(W - CFG.WALL_W, y);
        ctx.stroke();
        ctx.setLineDash([]);

        if (c.active) {
          ctx.fillStyle = "rgba(61, 220, 132, 0.15)";
          ctx.fillRect(CFG.WALL_W, y - 2, W - CFG.WALL_W * 2, 4);
        }

        // Barra de progreso de activación
        if (!c.active && c.holdMs > 0) {
          ctx.fillStyle = "#8affc1";
          ctx.fillRect(c.x, y + 6, c.w * (c.holdMs / CFG.CHECKPOINT_HOLD_MS), 4);
        }
        ctx.fillStyle = c.active ? "#3ddc84" : "#7ec8ff";
        ctx.font = "bold 8px 'Press Start 2P', monospace";
        ctx.textAlign = "center";
        ctx.fillText(`🚩 CHECKPOINT ${Math.round(c.alt)}m ${c.active ? "✓" : ""}`, W / 2, y - 10);
      }

      // Obstáculos y rocas obstáculo
      for (const o of g.obstacles) {
        const y = toY(o.alt);
        if (y < -80 || y > H + 80) continue;
        
        if (o.type === "beam" || o.type === "crack") {
          if (imgRocaObstaculoRef.current) {
            ctx.drawImage(imgRocaObstaculoRef.current, o.x, y - o.h / 2, o.w, o.h);
          } else {
            ctx.fillStyle = "#5a5266";
            ctx.fillRect(o.x, y - o.h / 2, o.w, o.h);
          }
        } else if (o.type === "spider") {
          if (o.state === "wall") {
            // Araña en pared: alternar insecto 1 y 2
            const spiderFrame = Math.floor(now / 200) % 2 === 0 ? imgInsecto1Ref.current : imgInsecto2Ref.current;
            if (spiderFrame) {
              const flip = o.side === "right";
              ctx.save();
              if (flip) {
                ctx.translate(o.x, y);
                ctx.scale(-1, 1);
                ctx.drawImage(spiderFrame, -o.r * 1.5, -o.r * 1.5, o.r * 3, o.r * 3);
              } else {
                ctx.drawImage(spiderFrame, o.x - o.r * 1.5, y - o.r * 1.5, o.r * 3, o.r * 3);
              }
              ctx.restore();
            } else {
              ctx.fillStyle = "#c94b4b";
              ctx.beginPath();
              ctx.arc(o.x, y, o.r, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            // Araña saltando: alternar insecto salta 1 y 2
            const spiderJumpFrame = Math.floor(now / 150) % 2 === 0 ? imgInsectoSalta1Ref.current : imgInsectoSalta2Ref.current;
            if (spiderJumpFrame) {
              ctx.drawImage(spiderJumpFrame, o.x - o.r * 1.5, y - o.r * 1.5, o.r * 3, o.r * 3);
            } else {
              ctx.fillStyle = "#c94b4b";
              ctx.beginPath();
              ctx.arc(o.x, y, o.r, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      // Partículas
      for (const pt of g.particles) {
        ctx.globalAlpha = pt.life;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, toY(pt.alt), pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // === EL FÉNIX / ESFERA ===
      const py = toY(p.alt);
      const falling = p.state === "falling";
      
      // Determine what image of player renderizar
      let playerImg = null;
      let isFenix = false;
      
      // Activar transformación permanente de 45,000m a 50,000m
      const isPermanentlyFenix = p.alt >= 45000;

      if (!falling && (isPermanentlyFenix || now - p.lastReboundTime < 1400)) {
        isFenix = true;
        
        // Determinar base temporal para la animación de aleteo
        const animTime = isPermanentlyFenix ? now : (now - p.lastReboundTime);

        if (!isPermanentlyFenix && animTime < 120) {
          playerImg = imgFenixParte1Ref.current;
        } else if (!isPermanentlyFenix && animTime < 240) {
          playerImg = imgFenixParte2Ref.current;
        } else if (!isPermanentlyFenix && animTime < 360) {
          playerImg = imgFenixParte3Ref.current;
        } else {
          // --- Fénix en aleteo oscilante (1,2,3,4,5,4,3,2,1...) ---
          const wingSequence = [1, 2, 3, 4, 5, 4, 3, 2];
          const offsetTime = isPermanentlyFenix ? 0 : 360;
          const frameIndex = Math.floor((animTime - offsetTime) / 80) % wingSequence.length;
          const refIndex = wingSequence[frameIndex] - 1; // 0 a 4
          playerImg = imgAveFenixRefs[refIndex].current;
        }
      } else {
        // --- Dibujar Esfera según intervalo de altitud (escala a meta de 50000m) ---
        if (p.alt < 16666) {
          playerImg = imgFenixParte1Ref.current;
        } else if (p.alt < 33333) {
          playerImg = imgFenixParte2Ref.current;
        } else {
          playerImg = imgFenixParte3Ref.current;
        }
      }

      // Brillo / Aura radial del fénix o esfera
      const glow = ctx.createRadialGradient(p.x, py, 2, p.x, py, CFG.PLAYER_R * 2.6);
      if (falling) {
        glow.addColorStop(0, "#ffffff");
        glow.addColorStop(0.3, "#ff5e5e");
        glow.addColorStop(1, "rgba(255,94,94,0)");
      } else {
        glow.addColorStop(0, "#fff6d5");
        glow.addColorStop(0.3, "#ffd166");
        // Color verde/esmeralda si es fénix, o naranja si es esfera
        glow.addColorStop(0.65, isFenix ? "#8affc1" : "#ff7b00");
        glow.addColorStop(1, "rgba(255,123,0,0)");
      }
      
      if (now < p.invulnUntil && Math.floor(now / 90) % 2 === 0) ctx.globalAlpha = 0.4;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, py, CFG.PLAYER_R * 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Dibujar la imagen
      if (playerImg) {
        const renderW = CFG.PLAYER_R * 3.2;
        const renderH = CFG.PLAYER_R * 3.2;
        ctx.drawImage(playerImg, p.x - renderW / 2, py - renderH / 2, renderW, renderH);
      } else {
        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(p.x, py, CFG.PLAYER_R, 0, Math.PI * 2);
        ctx.fill();
      }

      // Arañas adheridas
      g.attached.forEach((s, i) => {
        const a = (i / Math.max(g.attached.length, 1)) * Math.PI * 2 + now / 400;
        const attachedFrame = Math.floor(now / 150) % 2 === 0 ? imgInsectoSalta1Ref.current : imgInsectoSalta2Ref.current;
        if (attachedFrame) {
          ctx.drawImage(attachedFrame, p.x + Math.cos(a) * CFG.PLAYER_R - 10, py + Math.sin(a) * CFG.PLAYER_R - 10, 20, 20);
        } else {
          ctx.fillStyle = "#c94b4b";
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(a) * CFG.PLAYER_R, py + Math.sin(a) * CFG.PLAYER_R, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      ctx.restore();
    };

    /* ---- Bucle principal ---- */
    const loop = (ts) => {
      const dt = g.lastTs ? Math.min(ts - g.lastTs, 50) : 16.67;
      g.lastTs = ts;
      update(dt, ts);
      if (!g.wonTriggered) {
        render(ts);
        rafRef.current = requestAnimationFrame(loop);
      }
    };
    g.running = true;
    rafRef.current = requestAnimationFrame(loop);
    say("Asciende, Fénix. Esquiva y no temas caer. Meta a los 50000m. 🔥", 3500);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      canvas.removeEventListener("pointerdown", onPointerDown);
    };
  }, [started, won, handleImpulse, activateCheckpoint, say]);

  /* ============================================================
     JSX — Contenedor + Canvas + HUD + Controles táctiles
     ============================================================ */
  const handleLateralDown = (side) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.pointerType === "touch") setTouchDetected(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    G.current.input[side] = true;
  };

  const handleLateralUp = (side) => (e) => {
    e.stopPropagation();
    G.current.input[side] = false;
  };

  return (
    <div
      className="fenix-page"
      data-touch={touchDetected ? "true" : "false"}
      onPointerDown={(e) => {
        if (e.pointerType === "touch") setTouchDetected(true);
      }}
    >
      <div ref={containerRef} className="fenix-container">
        <canvas ref={canvasRef} width={LOGICAL_W} height={LOGICAL_H} className="fenix-canvas" />

        {started && !won && (
          <>
            {/* Botón salir del juego */}
            <button type="button" className="fenix-exit-btn" onClick={() => navigate("/fortaleza")}>
              ← Salir
            </button>

            {/* HUD superior */}
            <div className="fenix-hud-top">
              <div>
                🔥 Alt: <b>{hud.alt}/{GOAL_ALTITUDE}m</b><br />
                🏆 {hud.best}m · ⚡ <b>{hud.impulsesLeft}/5</b>
              </div>
              <div className="fenix-hud-right">
                🚩 CP: <b>{hud.checkpoint}m</b><br />
                ⬆️ {hud.bounces} · 💧 {hud.falls}
              </div>
            </div>

            {/* Barra de la ventana de rebote (300ms) */}
            <div className="fenix-res-bar">
              <div
                className="fenix-res-bar-fill"
                style={{ width: `${hud.resWindow * 100}%` }}
              />
            </div>

            {/* ⭐ Indicador dinámico de Impulso Resiliente */}
            <div className={`fenix-res-indicator ${hud.resWindow > 0 ? "visible" : ""}`}>
              ⚡ ¡IMPULSO RESILIENTE! ⚡
            </div>

            {/* Alerta de araña adherida */}
            {hud.spiders > 0 && (
              <div className="fenix-message fenix-message-spider">
                🕷️ ¡TAPS RÁPIDOS! ({hud.taps}/{CFG.SPIDER_TAPS})
              </div>
            )}

            {/* Mensajes contextuales */}
            {hud.message && (
              <div className="fenix-message" style={{ color: hud.msgColor }}>{hud.message}</div>
            )}

            {/* Botón de guardar checkpoint */}
            {hud.overCheckpoint && (
              <button
                type="button"
                className="fenix-save-btn"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={activateCheckpoint}
              >
                💾 Guardar Checkpoint
              </button>
            )}

            {/* Controles adaptativos (visibles solo en pantallas táctiles) */}
            <div className="fenix-touch-layer">
              <button
                type="button"
                className="fenix-btn-lateral"
                aria-label="Mover a la izquierda"
                onPointerDown={handleLateralDown("left")}
                onPointerUp={handleLateralUp("left")}
                onPointerCancel={handleLateralUp("left")}
                onLostPointerCapture={handleLateralUp("left")}
              >
                ◀
              </button>
              <button
                type="button"
                className="fenix-btn-impulse"
                aria-label="Impulso resiliente"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.pointerType === "touch") setTouchDetected(true);
                  handleImpulse();
                }}
              >
                ⚡ IMPULSO
              </button>
              <button
                type="button"
                className="fenix-btn-lateral"
                aria-label="Mover a la derecha"
                onPointerDown={handleLateralDown("right")}
                onPointerUp={handleLateralUp("right")}
                onPointerCancel={handleLateralUp("right")}
                onLostPointerCapture={handleLateralUp("right")}
              >
                ▶
              </button>
            </div>

            <div className="fenix-tap-hint">
              ⌨️ A/D o ←/→ mover · ESPACIO impulso · ENTER checkpoint
            </div>
          </>
        )}

        {/* Pantalla de inicio con contexto educativo */}
        {!started && (
          <div className="fenix-start-screen">
            <h1 className="fenix-start-title">🔥 El Ascenso del Fénix</h1>
            <p className="fenix-start-p">
              En este pozo aprenderás <b style={{ color: "#3ddc84" }}>RESILIENCIA</b>:
              cuando choques y caigas, tendrás <b>300 milisegundos</b> para renacer.
              Presiona <b>ESPACIO</b> (o toca abajo) en el momento exacto y serás
              catapultado <b style={{ color: "#ffd166" }}>1.5x más alto</b> que antes.
            </p>
            <p className="fenix-start-sub">
              Llega a la cima en <b>{GOAL_ALTITUDE}m</b>. Activa checkpoints cada 500m.
              A mayor altura, ¡los obstáculos serán más densos y veloces!
            </p>
            <button type="button" onClick={startOrResetGame} disabled={!assetsLoaded} className="fenix-start-btn">
              {assetsLoaded ? "🕊️ Comenzar el Ascenso" : "Cargando imágenes..."}
            </button>
            {assetsLoaded && !gyro && sensorSource !== "denied" && sensorSource !== "unsupported" && (
              <button type="button" onClick={enableGyro} className="fenix-gyro-btn">
                📱 Activar Sensor de Inclinación (opcional)
              </button>
            )}
            {sensorSource === "accel" && (
              <p className="fenix-sensor-status fenix-sensor-status-active">
                ✅ Inclinación activa (Acelerómetro)
              </p>
            )}
            {sensorSource === "gyro" && (
              <p className="fenix-sensor-status fenix-sensor-status-active">
                ✅ Inclinación activa (Giroscopio)
              </p>
            )}
            {sensorSource === "waiting" && (
              <p className="fenix-sensor-status fenix-sensor-status-warn">
                ⏳ Esperando sensor... inclina el celular
              </p>
            )}
            {sensorSource === "denied" && (
              <p className="fenix-sensor-status fenix-sensor-status-warn">
                ⚠️ Permiso de sensor denegado (usa los botones)
              </p>
            )}
            {sensorSource === "unsupported" && (
              <p className="fenix-sensor-status fenix-sensor-status-warn">
                ⚠️ Sin sensor de inclinación (usa los botones)
              </p>
            )}
            <button type="button" onClick={() => navigate("/fortaleza")} className="fenix-gyro-btn fenix-gyro-btn-back">
              🏠 Volver a Fortaleza
            </button>
          </div>
        )}

        {/* Pantalla de Victoria */}
        {won && (
          <div className="fenix-win-screen">
            <h1 className="fenix-win-title">🎉 ¡Cima Alcanzada!</h1>
            <p className="fenix-win-p">
              ¡Felicidades, Fénix Resiliente! Has completado el ascenso de <b>{GOAL_ALTITUDE}m</b>.
              Aprendiste que las caídas son inevitables, pero que con perseverancia
              y levantándote a tiempo, te transformas y renaces con mucha más fuerza.
            </p>
            <div className="fenix-win-stats">
              <span className="fenix-stat-label">Altitud Alcanzada:</span>
              <span className="fenix-stat-val">{GOAL_ALTITUDE}m</span>
              <span className="fenix-stat-label">Rebotes Resilientes:</span>
              <span className="fenix-stat-val">{hud.bounces}</span>
              <span className="fenix-stat-label">Caídas Registradas:</span>
              <span className="fenix-stat-val">{hud.falls}</span>
            </div>
            <button type="button" onClick={startOrResetGame} className="fenix-win-btn">
              🔄 Volver a Intentarlo
            </button>
            <button type="button" onClick={() => navigate("/fortaleza")} className="fenix-win-btn-secondary">
              🏠 Menú de Fortaleza
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
