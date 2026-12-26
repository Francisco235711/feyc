import React, { useRef, useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { clientToLogical } from "../fortaleza3/hooks";
import { markFortalezaLevelCompleted } from "../data/fortalezaProgress";
import RotateDeviceOverlay, { useRequiresLandscape } from "./RotateDeviceOverlay";
import "../design/fortaleza.css";
import "../design/fortaleza2.css";

// Importar las nuevas imágenes del Nivel 2 de Fortaleza
import fondoPuenteImg from "../assets/fortaleza/Fortaleza 2/fondo_juego2_fortaleza.jpg";
import arcoImg from "../assets/fortaleza/Fortaleza 2/Arco.png";
import castilloImg from "../assets/fortaleza/Fortaleza 2/castillo.png";

import roca1Img from "../assets/fortaleza/Fortaleza 2/rocas/roca 1.png";
import roca2Img from "../assets/fortaleza/Fortaleza 2/rocas/roca 2.png";
import roca3Img from "../assets/fortaleza/Fortaleza 2/rocas/roca 3.png";
import roca4Img from "../assets/fortaleza/Fortaleza 2/rocas/roca 4.png";
import roca5Img from "../assets/fortaleza/Fortaleza 2/rocas/roca 5.png";
import roca6Img from "../assets/fortaleza/Fortaleza 2/rocas/roca 6.png";
import roca7Img from "../assets/fortaleza/Fortaleza 2/rocas/roca 7.png";
import roca8Img from "../assets/fortaleza/Fortaleza 2/rocas/roca 8.png";

import caida1Img from "../assets/fortaleza/Fortaleza 2/caida/caida 1.png";
import caida2Img from "../assets/fortaleza/Fortaleza 2/caida/caida 2.png";
import caida3Img from "../assets/fortaleza/Fortaleza 2/caida/caida 3.png";
import caida4Img from "../assets/fortaleza/Fortaleza 2/caida/caida 4.png";
import caida5Img from "../assets/fortaleza/Fortaleza 2/caida/caida 5.png";
import caida6Img from "../assets/fortaleza/Fortaleza 2/caida/caida 6.png";
import caida7Img from "../assets/fortaleza/Fortaleza 2/caida/caida 7.png";
import caida8Img from "../assets/fortaleza/Fortaleza 2/caida/caida 8.png";

import caminando1Img from "../assets/fortaleza/Fortaleza 2/caminando/caminando 1.png";
import caminando2Img from "../assets/fortaleza/Fortaleza 2/caminando/caminando 2.png";
import caminando3Img from "../assets/fortaleza/Fortaleza 2/caminando/caminando 3.png";
import caminando4Img from "../assets/fortaleza/Fortaleza 2/caminando/caminando 4.png";
import caminando5Img from "../assets/fortaleza/Fortaleza 2/caminando/caminando 5.png";
import caminando6Img from "../assets/fortaleza/Fortaleza 2/caminando/caminando 6.png";
import caminando7Img from "../assets/fortaleza/Fortaleza 2/caminando/caminando 7.png";
import caminando8Img from "../assets/fortaleza/Fortaleza 2/caminando/caminando 8.png";

import escudoArribaImg from "../assets/fortaleza/Fortaleza 2/escudo/escudo arriba.png";
import escudoMedioImg from "../assets/fortaleza/Fortaleza 2/escudo/escudo medio.png";
import escudoAbajoImg from "../assets/fortaleza/Fortaleza 2/escudo/escudo abajo.png";

const ROCAS_SRCS = [roca1Img, roca2Img, roca3Img, roca4Img, roca5Img, roca6Img, roca7Img, roca8Img];
const CAIDA_SRCS = [caida1Img, caida2Img, caida3Img, caida4Img, caida5Img, caida6Img, caida7Img, caida8Img];
const CAMINANDO_SRCS = [
  caminando1Img, caminando2Img, caminando3Img, caminando4Img,
  caminando5Img, caminando6Img, caminando7Img, caminando8Img,
];
const ESCUDO_SRCS = [escudoArribaImg, escudoMedioImg, escudoAbajoImg];

/* ============================================================
   CONFIGURACIÓN DEL JUEGO (Reglas de Negocio)
   ============================================================ */
const LOGICAL_W = 960;
const LOGICAL_H = 540;

const CFG = {
  GOAL_DIST: 4000,          // Longitud total del puente (metros)

  // 🌬️ Física del Viento
  WIND_BASE: 1.5,           // Fuerza constante (derecha → izquierda)
  WIND_GUST: 4.8,           // Fuerza de la ráfaga
  GUST_MIN_MS: 7000,        // Intervalo mínimo entre ráfagas
  GUST_MAX_MS: 12000,       // Intervalo máximo entre ráfagas
  GUST_WARN_MS: 1800,       // Duración de la alerta previa
  GUST_DURATION_MS: 2500,   // Duración de la ráfaga

  // 🏃 Movimiento y Stamina
  WALK_SPEED: 4.2,          // Velocidad de avance (u/frame a 60fps)
  STAMINA_MAX: 100,
  STAMINA_WALK_DRAIN: 9,    // Consumo por segundo al avanzar
  STAMINA_DEFEND_REGEN: 22, // Regeneración por segundo en defensa
  STAMINA_IDLE_REGEN: 7,    // Regeneración pasiva (de pie, sin defender)
  EXHAUST_RECOVER: 30,      // Stamina mínima para salir del agotamiento

  // 💥 Penalizaciones
  STUN_MS: 1000,            // Aturdimiento por golpe
  HIT_KNOCKBACK: 150,       // Retroceso por golpe (metros)
  BLOCK_KNOCKBACK: 2,       // Retroceso por bloqueo exitoso
  BLOCK_STAMINA_COST: 5,    // % de stamina por bloqueo

  // 🪨 Escombros
  DEBRIS_MIN_MS: 1600,      // Intervalo mínimo de spawn
  DEBRIS_MAX_MS: 3400,      // Intervalo máximo de spawn
  DEBRIS_SPEED: 6.5,        // Velocidad base (viaja con el viento)
  DEBRIS_GUST_BONUS: 3.5,   // Velocidad extra durante ráfagas

  // 🏛️ Checkpoints
  CHECKPOINT_EVERY: 1000,   // Arcos cada 1000m
  ARCH_SAFE_RADIUS: 60,     // Radio de protección total del arco

  // 🎥 Render
  PX_PER_M: 2.2,            // Escala mundo → píxeles (se ajusta responsive)
  PLAYER_SCREEN_X: 0.32,    // Posición fija del jugador en pantalla (fracción)
};

const LANE_LABEL = ["ARRIBA", "CENTRO", "ABAJO"];

const QUOTES = [
  "La perseverancia consiste en avanzar paso a paso, incluso cuando el viento sopla en contra. 🚶",
  "El progreso lento sigue siendo progreso. No te desesperes si avanzas despacio. 🛡️",
  "Descansar para recuperar fuerzas es parte de la estrategia, no es rendirse. 🔋",
  "Cuando el vendaval sea demasiado fuerte, plégate y resiste. Volverás a avanzar.",
  "Cada roca desviada te hace más atento. ¡Sigue firme! 💪",
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

/** Genera una roca voladora en una altura aleatoria */
const makeDebris = (playerDist, viewMeters) => {
  return {
    dist: playerDist + viewMeters * rand(0.8, 1.2), // distancia delante del jugador
    lane: Math.floor(Math.random() * 3),            // 0=arriba 1=centro 2=abajo
    size: rand(34, 46),
    spin: rand(0.12, 0.22),
    angle: Math.random() * 8,
    alive: true,
  };
};

export default function Fortaleza2() {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const rafRef = useRef(0);

  /* --- Carga de Assets --- */
  const [assets, setAssets] = useState(null);
  const [assetsLoadingError, setAssetsLoadingError] = useState(false);

  /* --- Audio procedural (Web Audio API) --- */
  const audioCtxRef = useRef(null);
  const windSourceRef = useRef(null);
  const windGainRef = useRef(null);
  const windFilterRef = useRef(null);
  const [soundMuted, setSoundMuted] = useState(false);
  const soundMutedRef = useRef(false);

  /* --- Estados del Juego --- */
  const [started, setStarted] = useState(false);
  const [runId, setRunId] = useState(0);
  const [touchDetected, setTouchDetected] = useState(false);
  const needsLandscape = useRequiresLandscape();
  const pausedRef = useRef(false);
  const [hud, setHud] = useState({
    dist: 0,
    stamina: 100,
    lane: 1,
    state: "idle",
    windPhase: "calm",
    checkpoint: 0,
    safe: false,
    message: "",
    msgColor: "#ffd166",
    hits: 0,
    blocks: 0,
    victory: false,
    time: 0,
  });

  /* ---------- Estado mutable de la simulación (alto rendimiento) ---------- */
  const G = useRef({
    W: LOGICAL_W,
    H: LOGICAL_H,
    lastTs: 0,
    hudAccum: 0,

    player: {
      dist: 0,
      lane: 1,
      stamina: CFG.STAMINA_MAX,
      state: "idle", // idle | walking | defending | stunned | exhausted | victory
      stunUntil: 0,
      bob: 0,        // contador de animación de caminata
    },

    wind: {
      force: CFG.WIND_BASE,
      phase: "calm",         // calm | warning | gust
      nextEventAt: 0,        // timestamp del próximo evento de viento
    },

    debris: [],
    nextDebrisAt: 0,

    lastCheckpoint: 0,
    inSafeZone: false,

    input: { forward: false, defend: false },

    particles: [],           // polvo volando por el viento
    shake: 0,
    msg: { text: "", until: 0, color: "#ffd166" },
    startedAt: 0,
    victoryAt: 0,
    hits: 0,
    blocks: 0,
    exhaustsCount: 0,
    showGrid: false,         // Estado de la cuadrícula
  });

  const [showGridState, setShowGridState] = useState(false);

  /* --- Mensajes en pantalla --- */
  const say = useCallback((text, ms = 2500, color = "#ffd166") => {
    G.current.msg = { text, until: performance.now() + ms, color };
  }, []);

  const toggleGrid = () => {
    const next = !G.current.showGrid;
    G.current.showGrid = next;
    setShowGridState(next);
  };

  /* --- Cargar Imágenes --- */
  useEffect(() => {
    let cancelled = false;
    const loadOne = (src) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        let settled = false;
        const ok = () => {
          if (settled) return;
          settled = true;
          resolve(img);
        };
        const fail = () => {
          if (settled) return;
          settled = true;
          reject(new Error(`Error cargando ${src}`));
        };
        img.onload = ok;
        img.onerror = fail;
        img.src = src;
        if (img.complete && img.naturalWidth > 0) ok();
      });

    Promise.all([
      loadOne(fondoPuenteImg),
      loadOne(arcoImg),
      loadOne(castilloImg),
      Promise.all(ROCAS_SRCS.map(loadOne)),
      Promise.all(CAIDA_SRCS.map(loadOne)),
      Promise.all(CAMINANDO_SRCS.map(loadOne)),
      Promise.all(ESCUDO_SRCS.map(loadOne)),
    ])
      .then(([fondo, arco, castillo, rocas, caida, caminando, escudo]) => {
        if (!cancelled) {
          setAssets({ fondo, arco, castillo, rocas, caida, caminando, escudo });
        }
      })
      .catch(() => {
        if (!cancelled) setAssetsLoadingError(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  /* ============================================================
     SINTETIZADOR DE AUDIO (Web Audio API)
     ============================================================ */
  const initAudio = () => {
    if (audioCtxRef.current) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;

      // --- SINTETIZADOR DE VIENTO ---
      // Generar buffer de ruido marrón (frecuencias bajas y profundas)
      const bufferSize = 2 * ctx.sampleRate;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // Filtro de ruido marrón
        output[i] = (lastOut + (0.02 * white)) / 1.02;
        lastOut = output[i];
        output[i] *= 3.5; // amplificar
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;
      windSourceRef.current = noiseSource;

      // Filtro Pasa-Bajos con resonancia modulable
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(300, ctx.currentTime);
      filter.Q.setValueAtTime(2.0, ctx.currentTime);
      windFilterRef.current = filter;

      // Nodo de volumen (Gain)
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(soundMutedRef.current ? 0 : 0.25, ctx.currentTime);
      windGainRef.current = gain;

      // Conexión
      noiseSource.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      noiseSource.start();
    } catch (e) {
      console.warn("AudioContext no soportado o bloqueado", e);
    }
  };

  const disposeAudio = useCallback(() => {
    if (windSourceRef.current) {
      try { windSourceRef.current.stop(); } catch { /* ya detenido */ }
      try { windSourceRef.current.disconnect(); } catch { /* ignorar */ }
      windSourceRef.current = null;
    }
    if (windFilterRef.current) {
      try { windFilterRef.current.disconnect(); } catch { /* ignorar */ }
      windFilterRef.current = null;
    }
    if (windGainRef.current) {
      try { windGainRef.current.disconnect(); } catch { /* ignorar */ }
      windGainRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  useEffect(() => () => disposeAudio(), [disposeAudio]);

  useEffect(() => {
    pausedRef.current = needsLandscape;
    if (needsLandscape && windGainRef.current && audioCtxRef.current) {
      windGainRef.current.gain.setTargetAtTime(0, audioCtxRef.current.currentTime, 0.05);
    }
  }, [needsLandscape]);

  // Modula la intensidad del viento en base a la fuerza
  const updateWindSound = (force, isSafe) => {
    if (!audioCtxRef.current || soundMutedRef.current) return;
    const ctx = audioCtxRef.current;
    const filter = windFilterRef.current;
    const gain = windGainRef.current;

    if (filter && gain) {
      const targetVol = isSafe ? 0.05 : clamp(0.12 + (force / 10), 0.05, 0.6);
      const targetFreq = isSafe ? 150 : clamp(180 + force * 150, 150, 1200);
      const targetQ = isSafe ? 1.0 : clamp(1.0 + force * 0.8, 1.0, 6.0);

      // Interpolación suave de volumen y frecuencia de corte
      gain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.15);
      filter.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.2);
      filter.Q.setTargetAtTime(targetQ, ctx.currentTime, 0.25);
    }
  };

  // Efecto de sonido del escudo (Metal Clang)
  const playClang = () => {
    if (!audioCtxRef.current || soundMutedRef.current) return;
    const ctx = audioCtxRef.current;

    // Crear un sonido metálico sumando varios osciladores en armónicos no enteros
    const freqs = [840, 1050, 1220, 1450];
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      osc.connect(gain);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    });

    gain.connect(ctx.destination);
  };

  // Efecto de sonido de impacto físico (Thud / Grunt)
  const playHit = () => {
    if (!audioCtxRef.current || soundMutedRef.current) return;
    const ctx = audioCtxRef.current;

    // Caída rápida de oscilador de baja frecuencia + golpe sordo
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 0.28);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(250, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.6, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  };

  // Sonido de alerta de ráfaga
  const playWarningSynth = () => {
    if (!audioCtxRef.current || soundMutedRef.current) return;
    const ctx = audioCtxRef.current;

    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(240, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(580, ctx.currentTime + 0.6);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.7);
  };

  // Sonido de victoria (Fanfarria retro arpegiada)
  const playVictoryFanfare = () => {
    if (!audioCtxRef.current || soundMutedRef.current) return;
    const ctx = audioCtxRef.current;
    const now = ctx.currentTime;

    const playTone = (freq, start, duration) => {
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, start);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration - 0.02);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    // Arpegio de Do Mayor retro
    playTone(261.63, now, 0.12);       // C4
    playTone(329.63, now + 0.12, 0.12); // E4
    playTone(392.00, now + 0.24, 0.12); // G4
    playTone(523.25, now + 0.36, 0.45); // C5
  };

  // Silenciar / Activar sonido
  const toggleMute = () => {
    const nextState = !soundMuted;
    soundMutedRef.current = nextState;
    setSoundMuted(nextState);
    if (windGainRef.current && audioCtxRef.current) {
      windGainRef.current.gain.setValueAtTime(
        nextState ? 0 : (G.current.inSafeZone ? 0.05 : clamp(0.12 + (G.current.wind.force / 10), 0.05, 0.6)),
        audioCtxRef.current.currentTime
      );
    }
  };

  const handleStartGame = () => {
    initAudio();
    setStarted(true);
  };

  const handleRestartGame = () => {
    const g = G.current;
    g.W = LOGICAL_W;
    g.H = LOGICAL_H;
    g.lastTs = 0;
    g.hudAccum = 0;
    g.player = {
      dist: 0,
      lane: 1,
      stamina: CFG.STAMINA_MAX,
      state: "idle",
      stunUntil: 0,
      bob: 0,
    };
    g.wind = { force: CFG.WIND_BASE, phase: "calm", nextEventAt: 0 };
    g.debris = [];
    g.lastCheckpoint = 0;
    g.inSafeZone = false;
    g.input = { forward: false, defend: false };
    g.particles = [];
    g.shake = 0;
    g.hits = 0;
    g.blocks = 0;
    g.exhaustsCount = 0;
    setHud({
      dist: 0,
      stamina: CFG.STAMINA_MAX,
      lane: 1,
      state: "idle",
      windPhase: "calm",
      checkpoint: 0,
      safe: false,
      message: "",
      msgColor: "#ffd166",
      hits: 0,
      blocks: 0,
      victory: false,
      time: 0,
    });
    setRunId((id) => id + 1);
  };

  /* ============================================================
     CONTROL DEL ESCUDO (W/S, flechas o sectores táctiles)
     ============================================================ */
  const setLane = useCallback((lane) => {
    G.current.player.lane = clamp(lane, 0, 2);
  }, []);

  const moveLane = useCallback((delta) => {
    setLane(G.current.player.lane + delta);
  }, [setLane]);

  /* ============================================================
     GAME LOOP + LISTENERS
     ============================================================ */
  useEffect(() => {
    if (!started || !assets) return;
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

    /* ---- Entrada híbrida unificada (Teclado + Pointer Events táctil/mouse) ---- */
    const keyInput = { forward: false, defend: false };
    const activePointers = new Map();

    const syncCombinedInput = () => {
      let ptrForward = false;
      let ptrDefend = false;
      for (const info of activePointers.values()) {
        if (info.zone === "forward") ptrForward = true;
        if (info.zone === "defend") {
          ptrDefend = true;
          setLane(info.lane);
        }
      }
      g.input.forward = keyInput.forward || ptrForward;
      g.input.defend = keyInput.defend || ptrDefend;
    };

    const onKeyDown = (e) => {
      if (["ArrowRight", "d", "D"].includes(e.key)) { keyInput.forward = true; syncCombinedInput(); }
      if (["ArrowLeft", "a", "A"].includes(e.key)) { keyInput.defend = true; syncCombinedInput(); }
      if (["ArrowUp", "w", "W"].includes(e.key) && !e.repeat) { e.preventDefault(); moveLane(-1); }
      if (["ArrowDown", "s", "S"].includes(e.key) && !e.repeat) { e.preventDefault(); moveLane(1); }
    };
    const onKeyUp = (e) => {
      if (["ArrowRight", "d", "D"].includes(e.key)) { keyInput.forward = false; syncCombinedInput(); }
      if (["ArrowLeft", "a", "A"].includes(e.key)) { keyInput.defend = false; syncCombinedInput(); }
    };
    const onBlur = () => {
      keyInput.forward = false;
      keyInput.defend = false;
      activePointers.clear();
      syncCombinedInput();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    /* ---- Zonas de puntero traducidas dinámicamente a coordenadas lógicas ---- */
    const pointerZone = (e) => {
      const pt = clientToLogical(e.clientX, e.clientY, canvas);
      if (!pt) return null;
      // Mitad derecha = avanzar; mitad izquierda = 3 zonas de escudo
      if (pt.x > LOGICAL_W * 0.5) {
        return { zone: "forward" };
      }
      return { zone: "defend", lane: clamp(Math.floor((pt.y / LOGICAL_H) * 3), 0, 2) };
    };

    const onPointerDown = (e) => {
      if (e.pointerType === "touch") setTouchDetected(true);
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      const z = pointerZone(e);
      if (z) {
        activePointers.set(e.pointerId, z);
        syncCombinedInput();
      }
    };

    const onPointerMove = (e) => {
      if (!activePointers.has(e.pointerId)) return;
      e.preventDefault();
      const z = pointerZone(e);
      if (z) {
        activePointers.set(e.pointerId, z);
        syncCombinedInput();
      }
    };

    const onPointerUp = (e) => {
      if (activePointers.delete(e.pointerId)) {
        syncCombinedInput();
      }
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("lostpointercapture", onPointerUp);

    /* ============================================================
       🌬️ MÁQUINA DE ESTADOS DEL VIENTO
       ============================================================ */
    const updateWind = (now) => {
      const w = g.wind;
      if (now >= w.nextEventAt) {
        if (w.phase === "calm") {
          w.phase = "warning";
          w.nextEventAt = now + CFG.GUST_WARN_MS;
          playWarningSynth();
          say("⚠️ ¡RÁFAGA EN CAMINO! ¡Cúbrete (A/◀)! 🛡️", CFG.GUST_WARN_MS, "#ff9e3d");
        } else if (w.phase === "warning") {
          w.phase = "gust";
          w.nextEventAt = now + CFG.GUST_DURATION_MS;
          g.shake = 9;
        } else {
          w.phase = "calm";
          w.nextEventAt = now + rand(CFG.GUST_MIN_MS, CFG.GUST_MAX_MS);
        }
      }
      // Fuerza viento real
      const target = w.phase === "gust" ? CFG.WIND_GUST : CFG.WIND_BASE;
      w.force += (target - w.force) * 0.08;
      updateWindSound(w.force, g.inSafeZone);
    };

    /* ============================================================
       💥 COLISIONES DE ESCOMBROS
       ============================================================ */
    const onDebrisHit = (d, now) => {
      const p = g.player;
      const defending = g.input.defend && p.state !== "stunned" && p.state !== "exhausted";
      const blocked = defending && p.lane === d.lane;

      if (blocked) {
        // ✅ Bloqueo
        p.dist = Math.max(g.lastCheckpoint, p.dist - CFG.BLOCK_KNOCKBACK);
        p.stamina = Math.max(0, p.stamina - CFG.BLOCK_STAMINA_COST);
        g.blocks++;
        g.shake = Math.max(g.shake, 4);
        playClang();
        say(`🛡️ ¡Desviado ${LANE_LABEL[d.lane]}!`, 1000, "#8affc1");
      } else {
        // ❌ Golpe directo
        p.state = "stunned";
        p.stunUntil = now + CFG.STUN_MS;
        p.dist = Math.max(g.lastCheckpoint, p.dist - CFG.HIT_KNOCKBACK);
        p.stamina = 0;
        g.hits++;
        g.shake = 16;
        playHit();
        say(`💥 ¡Impacto ${LANE_LABEL[d.lane]}! −150m. ¡Usa el escudo!`, 2500, "#ff5e5e");
      }
      d.alive = false;
    };

    /* ============================================================
       UPDATE - Lógica Fïsica a 60 FPS
       ============================================================ */
    const update = (dt, now) => {
      const f = clamp(dt / 16.67, 0.3, 2.5);
      const dtSec = dt / 1000;
      const p = g.player;
      const viewMeters = g.W / CFG.PX_PER_M;

      if (p.state === "victory") return;

      /* -- Animación de entrada detrás del castillo antes del mensaje final -- */
      if (p.state === "entering") {
        p.dist += 2.2 * f;
        p.bob += 0.22 * f;
        updateWindSound(0, true);
        if (now >= g.victoryAt) {
          p.state = "victory";
          markFortalezaLevelCompleted(2);
          setHud({
            dist: CFG.GOAL_DIST,
            stamina: Math.round(p.stamina),
            lane: p.lane,
            state: "victory",
            windPhase: "calm",
            checkpoint: CFG.GOAL_DIST,
            safe: true,
            message: "🏰 ¡Llegaste al Castillo! La perseverancia es tu fortaleza.",
            msgColor: "#ffd166",
            hits: g.hits,
            blocks: g.blocks,
            victory: true,
            time: Math.floor((now - g.startedAt) / 1000),
          });
        }
        return;
      }

      updateWind(now);

      /* -- 🏛️ Checkpoint (Arco de Calma) -- */
      const nearestArch = Math.round(p.dist / CFG.CHECKPOINT_EVERY) * CFG.CHECKPOINT_EVERY;
      g.inSafeZone =
        nearestArch > 0 &&
        nearestArch <= CFG.GOAL_DIST &&
        Math.abs(p.dist - nearestArch) < CFG.ARCH_SAFE_RADIUS;

      const effectiveWind = g.inSafeZone ? 0 : g.wind.force;

      if (nearestArch > g.lastCheckpoint && p.dist >= nearestArch - CFG.ARCH_SAFE_RADIUS) {
        g.lastCheckpoint = nearestArch;
        say(`🏛️ Checkpoint ${nearestArch}m. Viento en calma para descansar.`, 3000, "#8affc1");
      }

      /* -- Recuperación del Aturdimiento -- */
      if (p.state === "stunned" && now >= p.stunUntil) {
        p.state = "idle";
      }

      /* -- Salida del Agotamiento -- */
      if (p.state === "exhausted" && p.stamina >= CFG.EXHAUST_RECOVER) {
        p.state = "idle";
        say("💪 ¡Volviste a tomar aliento! ¡Avanza!", 2000, "#8affc1");
      }

      /* -- Lógica de Estados y Aguante -- */
      if (p.state === "stunned") {
        p.dist -= effectiveWind * 0.65 * f; // arrastrado por viento sin control
      } else if (p.state === "exhausted") {
        p.dist -= effectiveWind * 0.85 * f; // arrastrado más rápido por fatiga
        p.stamina = Math.min(CFG.STAMINA_MAX, p.stamina + CFG.STAMINA_IDLE_REGEN * 1.5 * dtSec);
      } else if (g.input.defend) {
        p.state = "defending";
        p.stamina = Math.min(CFG.STAMINA_MAX, p.stamina + CFG.STAMINA_DEFEND_REGEN * dtSec);
      } else if (g.input.forward && p.stamina > 0) {
        p.state = "walking";
        const netSpeed = Math.max(0.3, CFG.WALK_SPEED - effectiveWind * 0.58);
        p.dist += netSpeed * f;
        p.stamina -= CFG.STAMINA_WALK_DRAIN * dtSec * (g.wind.phase === "gust" ? 1.6 : 1);
        p.bob += 0.2 * f;
        if (p.stamina <= 0) {
          p.stamina = 0;
          p.state = "exhausted";
          g.exhaustsCount++;
          say("😮‍💨 ¡Agotado! Quédate en guardia (A/◀) para recuperar fuerzas.", 2800, "#ff9e3d");
        }
      } else {
        p.state = "idle";
        p.dist -= effectiveWind * 0.38 * f;
        p.stamina = Math.min(CFG.STAMINA_MAX, p.stamina + (g.inSafeZone ? CFG.STAMINA_DEFEND_REGEN * 0.6 : CFG.STAMINA_IDLE_REGEN) * dtSec);
      }

      // Prevenir retroceso fuera de zona segura o inicio
      p.dist = clamp(p.dist, g.lastCheckpoint, CFG.GOAL_DIST);

      /* -- Victoria: entrar detrás del castillo y mostrar mensaje final -- */
      if (p.dist >= CFG.GOAL_DIST) {
        p.state = "entering";
        g.victoryAt = now + 750;
        g.debris = [];
        g.inSafeZone = true;
        playVictoryFanfare();
        say("🏰 ¡Llegaste al Castillo de la Fortaleza!", 2000, "#ffd166");
        setHud((prev) => ({
          ...prev,
          dist: CFG.GOAL_DIST,
          safe: true,
          message: "🏰 ¡Llegaste al Castillo de la Fortaleza!",
          msgColor: "#ffd166",
        }));
        return;
      }

      /* -- 🪨 Escombros (Spawn, Movimiento) -- */
      if (now >= g.nextDebrisAt && !g.inSafeZone && p.state !== "victory") {
        g.debris.push(makeDebris(p.dist, viewMeters));
        const spawnMultiplier = g.wind.phase === "gust" ? 0.55 : 1.0;
        g.nextDebrisAt = now + rand(CFG.DEBRIS_MIN_MS, CFG.DEBRIS_MAX_MS) * spawnMultiplier;
      }

      for (const d of g.debris) {
        const speed = CFG.DEBRIS_SPEED + (g.wind.phase === "gust" ? CFG.DEBRIS_GUST_BONUS : 0);
        d.dist -= speed * f * 0.55;
        d.angle += (d.spin + (g.wind.phase === "gust" ? d.spin * 0.5 : 0)) * f;

        // Colisión (rango de metros del mundo en escala x ~ 6m)
        if (d.alive && Math.abs(d.dist - p.dist) < 7) {
          if (g.inSafeZone) {
            d.alive = false; // arco absorbe el golpe
          } else {
            onDebrisHit(d, now);
          }
        }
        // Desaparecer si pasa de largo por detrás
        if (d.dist < p.dist - viewMeters * 0.35) {
          d.alive = false;
        }
      }
      g.debris = g.debris.filter((d) => d.alive);

      /* -- Partículas de aire -- */
      const pSpawnProb = g.wind.phase === "gust" ? 0.95 : 0.28;
      if (Math.random() < pSpawnProb) {
        g.particles.push({
          x: g.W + 10,
          y: rand(0, g.H * 0.72),
          vx: -(2.5 + g.wind.force * rand(1.2, 2.2)),
          vy: rand(-0.4, 0.6),
          life: 1.0,
          r: rand(1.5, 3.5),
        });
      }

      for (const pt of g.particles) {
        pt.x += pt.vx * f;
        pt.y += pt.vy * f;
        pt.life -= 0.007 * f;
      }
      g.particles = g.particles.filter((pt) => pt.life > 0 && pt.x > -20);

      g.shake *= Math.pow(0.88, f);

      /* -- HUD Throttled (~100ms) -- */
      g.hudAccum += dt;
      if (g.hudAccum > 100) {
        g.hudAccum = 0;
        setHud({
          dist: Math.floor(p.dist),
          stamina: Math.round(p.stamina),
          lane: p.lane,
          state: p.state,
          windPhase: g.wind.phase,
          checkpoint: g.lastCheckpoint,
          safe: g.inSafeZone,
          message: now < g.msg.until ? g.msg.text : "",
          msgColor: g.msg.color,
          hits: g.hits,
          blocks: g.blocks,
          victory: p.state === "victory",
          time: Math.floor((now - g.startedAt) / 1000),
        });
      }
    };

    /* ============================================================
       RENDERIZADO EN CANVAS
       ============================================================ */
    const toX = (dist) => g.W * CFG.PLAYER_SCREEN_X + (dist - g.player.dist) * CFG.PX_PER_M;
    const laneY = (lane) => {
      const bridgeY = g.H * 0.605;
      return [bridgeY - 82, bridgeY - 50, bridgeY - 20][lane];
    };

    const render = (now) => {
      const { W, H } = g;
      const p = g.player;
      const bridgeY = H * 0.605;

      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = false;

      // --- 1. Fondo del Puente (Parallax) ---
      const bgImg = assets.fondo;
      const bgWidth = W; // Escalar al ancho de pantalla
      const bgHeight = H;
      // Parallax lento del cielo/montaña/puente
      const bgOffset = ((p.dist * CFG.PX_PER_M * 0.22) % bgWidth + bgWidth) % bgWidth;

      ctx.save();
      if (g.shake > 0.5) {
        ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
      }

      ctx.drawImage(bgImg, -bgOffset, 0, bgWidth + 4, bgHeight);
      ctx.drawImage(bgImg, bgWidth - bgOffset, 0, bgWidth + 4, bgHeight);

      // --- 2. Líneas de viento visuales (cian translúcido) ---
      const gusting = g.wind.phase === "gust";
      const warning = g.wind.phase === "warning";
      ctx.strokeStyle = `rgba(180, 220, 255, ${gusting ? 0.45 : 0.16})`;
      ctx.lineWidth = 2;
      const windOffset = (now * (0.16 + g.wind.force * 0.09)) % 220;
      for (let i = 0; i < 12; i++) {
        const y = (i / 12) * H * 0.58 + 15;
        const x = W - ((windOffset + i * 145) % (W + 220)) + 100;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 50 - g.wind.force * 14, y + 2);
        ctx.stroke();
      }

      // --- 3. Marcadores de distancia y Arcos Checkpoint (Arco.png) ---
      const archImg = assets.arco;
      const archH = 185;
      const archW = archH * (archImg.naturalWidth / archImg.naturalHeight);
      for (let m = CFG.CHECKPOINT_EVERY; m < CFG.GOAL_DIST; m += CFG.CHECKPOINT_EVERY) {
        const x = toX(m);
        if (x < -archW || x > W + archW) continue;
        const reached = m <= g.lastCheckpoint;

        // Aura de seguridad
        ctx.fillStyle = reached ? "rgba(61, 220, 132, 0.09)" : "rgba(126, 200, 255, 0.06)";
        ctx.fillRect(x - CFG.ARCH_SAFE_RADIUS * CFG.PX_PER_M, 0, CFG.ARCH_SAFE_RADIUS * 2 * CFG.PX_PER_M, bridgeY);

        // Dibujar imagen del Arco apoyada sobre el puente
        ctx.drawImage(archImg, x - archW / 2, bridgeY - archH + 8, archW, archH);

        ctx.fillStyle = reached ? "#3ddc84" : "#c4c0d0";
        ctx.font = "bold 9px 'Press Start 2P', monospace";
        ctx.textAlign = "center";
        ctx.fillText(`🏛️ Checkpoint ${m}m`, x, bridgeY - archH - 8);
      }

      // --- 4. Guías visuales de los carriles ---
      for (let l = 0; l < 3; l++) {
        ctx.strokeStyle = l === p.lane ? "rgba(255, 209, 102, 0.35)" : "rgba(255, 255, 255, 0.06)";
        ctx.setLineDash([8, 12]);
        ctx.beginPath();
        ctx.moveTo(0, laneY(l));
        ctx.lineTo(W, laneY(l));
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // --- 5. Obstáculos: Rocas animadas (rocas/roca 1..8.png) ---
      for (const d of g.debris) {
        const x = toX(d.dist);
        if (x < -80 || x > W + 80) continue;
        const y = laneY(d.lane);

        const rockIdx = Math.floor(Math.abs(d.angle) * 2.2) % assets.rocas.length;
        const rockImg = assets.rocas[rockIdx];
        const rockH = d.size;
        const rockW = rockH * (rockImg.naturalWidth / rockImg.naturalHeight);

        ctx.drawImage(rockImg, x - rockW / 2, y - rockH / 2, rockW, rockH);
      }

      // --- 6. Partículas de aire de fondo ---
      for (const pt of g.particles) {
        ctx.globalAlpha = pt.life * 0.55;
        ctx.fillStyle = "#b8c8d8";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1.0;

      // --- 7. El Caballero (caminando 1..8, escudo arriba/medio/abajo, caida 1..8) ---
      const px = W * CFG.PLAYER_SCREEN_X;
      const stunned = p.state === "stunned";
      const exhausted = p.state === "exhausted";
      const defending = p.state === "defending";

      let knightFrame;
      if (defending) {
        knightFrame = assets.escudo[p.lane]; // 0=arriba, 1=medio, 2=abajo
      } else if (stunned) {
        const stunProgress = clamp(1 - (p.stunUntil - now) / CFG.STUN_MS, 0, 0.999);
        const fallIdx = Math.floor(stunProgress * assets.caida.length);
        knightFrame = assets.caida[fallIdx];
      } else if (exhausted) {
        const tiredIdx = 6 + (Math.floor(now / 260) % 2);
        knightFrame = assets.caida[tiredIdx];
      } else if (p.state === "walking" || p.state === "entering") {
        const walkIdx = Math.floor(p.bob) % assets.caminando.length;
        knightFrame = assets.caminando[walkIdx];
      } else {
        knightFrame = assets.caminando[0];
      }

      ctx.save();
      if (stunned && Math.floor(now / 80) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }

      const drawH = 124;
      const drawW = drawH * (knightFrame.naturalWidth / knightFrame.naturalHeight);
      const drawY = bridgeY - drawH + 8;
      ctx.drawImage(knightFrame, px - drawW / 2, drawY, drawW, drawH);

      ctx.restore();

      // --- 7b. Meta final: Castillo POR DELANTE del guerrero (para que pase por atrás) ---
      const castleImgAsset = assets.castillo;
      const castleH = 265;
      const castleW = castleH * (castleImgAsset.naturalWidth / castleImgAsset.naturalHeight);
      const goalX = toX(CFG.GOAL_DIST);
      if (goalX < W + castleW && goalX > -castleW) {
        ctx.drawImage(castleImgAsset, goalX - castleW / 2, bridgeY - castleH + 10, castleW, castleH);
        ctx.fillStyle = "#ffd166";
        ctx.font = "bold 10px 'Press Start 2P', monospace";
        ctx.textAlign = "center";
        ctx.fillText("🏰 CASTILLO DE META", goalX, bridgeY - castleH - 10);
        ctx.textAlign = "left";
      }

      // --- 8. Iconos flotantes de estado ---
      ctx.font = "20px Arial";
      ctx.textAlign = "center";
      const iconY = bridgeY - 122;
      if (stunned) {
        ctx.fillText("💫", px, iconY);
      } else if (exhausted) {
        ctx.fillText("😮‍💨", px, iconY);
      } else if (g.inSafeZone) {
        ctx.fillStyle = "#8affc1";
        ctx.font = "bold 9px 'Press Start 2P', monospace";
        ctx.fillText("🏛️ ZONA SEGURA", px, iconY);
      }
      ctx.textAlign = "left";

      // --- 9. Bordes/Filtro por Ráfagas de Viento ---
      if (warning) {
        const pulse = 0.15 + Math.abs(Math.sin(now / 100)) * 0.22;
        ctx.fillStyle = `rgba(255, 110, 30, ${pulse})`;
        // Marco de advertencia
        ctx.fillRect(0, 0, W, 8);
        ctx.fillRect(0, H - 8, W, 8);
        ctx.fillRect(W - 8, 0, 8, H);
        ctx.fillRect(0, 0, 8, H);
      }
      if (gusting) {
        ctx.fillStyle = "rgba(140, 175, 255, 0.05)";
        ctx.fillRect(0, 0, W, H);
      }

      // --- 10. Cuadrícula de Coordenadas para Ajuste (showGrid) ---
      if (g.showGrid) {
        ctx.strokeStyle = "rgba(255, 60, 60, 0.4)";
        ctx.lineWidth = 1;
        ctx.fillStyle = "rgba(255, 90, 90, 0.85)";
        ctx.font = "bold 8px 'Press Start 2P', monospace";

        // Líneas verticales
        for (let x = 50; x < W; x += 50) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
          ctx.fillText(`X:${x}`, x + 2, 10);
        }

        // Líneas horizontales
        for (let y = 50; y < H; y += 50) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
          ctx.fillText(`Y:${y}`, 2, y - 2);
        }
      }

      ctx.restore();
    };

    /* ---- Loop principal ---- */
    const loop = (ts) => {
      if (pausedRef.current) {
        g.lastTs = ts;
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      const dt = g.lastTs ? Math.min(ts - g.lastTs, 50) : 16.67;
      g.lastTs = ts;
      update(dt, ts);
      render(ts);
      rafRef.current = requestAnimationFrame(loop);
    };

    g.startedAt = performance.now();
    g.wind.nextEventAt = g.startedAt + rand(CFG.GUST_MIN_MS, CFG.GUST_MAX_MS);
    g.nextDebrisAt = g.startedAt + 2400;
    rafRef.current = requestAnimationFrame(loop);

    say("Usa D/▶ para avanzar y A/◀ para cubrirte. ¡Alinea el escudo! 🛡️", 4500);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("lostpointercapture", onPointerUp);
    };
  }, [started, assets, runId, moveLane, setLane, say]);

  /* ============================================================
     ESTILOS COMPONENTES
     ============================================================ */
  const staminaColor =
    hud.stamina > 55 ? "#3ddc84" : hud.stamina > 22 ? "#ffd166" : "#ff5e5e";

  return (
    <div
      className="f2-page"
      data-touch={touchDetected ? "true" : "false"}
      onPointerDown={(e) => {
        if (e.pointerType === "touch") setTouchDetected(true);
      }}
    >
      <div className="f2-shell">
        <div className="f2-topbar">
          {/* Botón de Salir */}
          <button
            type="button"
            className="f2-exit-btn"
            onClick={() => {
              disposeAudio();
              navigate("/fortaleza");
            }}
          >
            ← Menú
          </button>

          {/* Botón de Sonido y Cuadrícula */}
          {started && (
            <div className="f2-top-controls">
              <button type="button" className="f2-sound-toggle-btn" onClick={toggleMute}>
                {soundMuted ? "🔇 Mudo" : "🔊 Sonido"}
              </button>
              <button type="button" className="f2-grid-toggle-btn" onClick={toggleGrid}>
                {showGridState ? "📐 Red: ON" : "📐 Red: OFF"}
              </button>
            </div>
          )}
        </div>

        <div ref={containerRef} className="f2-container">
          {/* Canvas lógico fijo 960x540 escalado fluidamente */}
          <canvas ref={canvasRef} width={LOGICAL_W} height={LOGICAL_H} className="f2-canvas" />

          {/* Carga Fallida */}
          {assetsLoadingError && (
            <div className="f2-screen-overlay f2-start-screen">
              <h1 className="f2-title" style={{ color: "#ff5e5e" }}>Error de Recursos</h1>
              <p className="f2-desc">
                No se pudieron encontrar las imágenes necesarias para el nivel 2.
                Verifica que estén en: <br />
                <code>src/assets/fortaleza/Fortaleza 2/</code>
              </p>
              <button type="button" className="f2-btn f2-btn-start" style={{ background: "#ff5e5e", color: "#fff" }} onClick={() => window.location.reload()}>
                Reintentar Carga
              </button>
            </div>
          )}

          {/* Pantalla de Carga Inicial / Carga Completa */}
          {!started && !assetsLoadingError && (
            <div className="f2-screen-overlay f2-start-screen">
              <h1 className="f2-title">🌬️ La Muralla del Vendaval</h1>
              <p className="f2-desc">
                Nivel 2 de Fortaleza: <b className="f2-highlight-sec">Perseverancia y Resistencia</b>
              </p>

              <ul className="f2-rules-list">
                <li>🔋 <b style={{ color: "#ffd166" }}>Física de Energía:</b> Mantener <b>Avanzar</b> consume resistencia. Quédate en <b>Defensa</b> para recuperar fuerzas.</li>
                <li>🛡️ <b style={{ color: "#ffd166" }}>Mecánica de Escudo:</b> Mueve el escudo <b>Arriba, Centro o Abajo</b> para coincidir con la altura de los escombros voladores y bloquearlos.</li>
                <li>⚠️ <b style={{ color: "#ffd166" }}>Ráfagas fuertes:</b> Una ráfaga aumentará la fuerza del viento drásticamente. ¡Ponte en guardia para no retroceder!</li>
                <li>🏛️ <b style={{ color: "#ffd166" }}>Arcos de Checkpoint:</b> Cada 1000m los arcos bloquean el viento. Úsalos para descansar de forma segura.</li>
              </ul>

              <div className="f2-controls-hint">
                ⌨️ <b>Teclado PC:</b> D/▶ avanzar · A/◀ defender · W/S o ⬆/⬇ ajustar escudo <br />
                📱 <b>Pantalla Táctil:</b> Mitad derecha = avanzar · Mitad izquierda (3 bandas) = defender y escudo
              </div>

              <button
                type="button"
                className="f2-btn f2-btn-start"
                disabled={!assets}
                onClick={handleStartGame}
              >
                {assets ? "🛡️ Enfrentar el Vendaval" : "⌛ Cargando Texturas..."}
              </button>
            </div>
          )}

          {/* HUD de Partida */}
          {started && !hud.victory && (
            <>
              {/* HUD superior */}
              <div className="f2-hud-top">
                <div>
                  🏔️ Progreso: <b>{hud.dist}m / {CFG.GOAL_DIST}m</b><br />
                  🏛️ Checkpoint: {hud.checkpoint}m {hud.safe && <b style={{ color: "#8affc1" }}>· SEGURO</b>}
                </div>
                <div className="f2-hud-sec-right">
                  🌬️ Clima: <b style={{ color: hud.windPhase === "gust" ? "#ff5e5e" : hud.windPhase === "warning" ? "#ff9e3d" : "#7ec8ff" }}>
                    {hud.windPhase === "gust" ? "💥 RÁFAGA 4.8" : hud.windPhase === "warning" ? "⚠️ ¡PREPÁRATE!" : "constante 1.5"}
                  </b><br />
                  🛡️ Bloqueos: {hud.blocks} · 💥 Golpes: {hud.hits}
                </div>
              </div>

              {/* Barra de progreso de mapa */}
              <div className="f2-progress-wrap">
                <div
                  className="f2-progress-bar-fill"
                  style={{ width: `${(hud.dist / CFG.GOAL_DIST) * 100}%` }}
                />
                {[1000, 2000, 3000].map((m) => (
                  <div
                    key={m}
                    className="f2-progress-marker"
                    style={{
                      left: `${(m / CFG.GOAL_DIST) * 100}%`,
                      background: m <= hud.checkpoint ? "#3ddc84" : "rgba(255, 255, 255, 0.4)",
                    }}
                  />
                ))}
              </div>

              {/* Barra de Stamina */}
              <div className="f2-stamina-wrap">
                <div
                  className={`f2-stamina-bar ${hud.state === "defending" ? "f2-stamina-glow" : ""}`}
                  style={{
                    width: `${hud.stamina}%`,
                    backgroundColor: staminaColor,
                  }}
                />
              </div>

              {/* Alerta de ráfaga */}
              <div className={`f2-gust-alert ${hud.windPhase === "warning" ? "visible" : ""}`}>
                ⚠️ ¡SE ACERCA VENDAVAL FUERTE! ⚠️
              </div>

              {/* Mensajes contextuales pedagógicos */}
              {hud.message && (
                <div className="f2-message" style={{ color: hud.msgColor }}>
                  {hud.message}
                </div>
              )}

              {/* Indicador de altura de escudo */}
              <div className="f2-lane-indicator">
                {LANE_LABEL.map((label, i) => (
                  <div
                    key={label}
                    className={`f2-lane-pill ${hud.lane === i ? "active" : ""}`}
                  >
                    🛡️ {label}
                  </div>
                ))}
              </div>

              {/* Guías táctiles adaptativas (visibles solo en pantallas táctiles) */}
              <div className="f2-touch-guide">
                <div className="f2-touch-shield-sectors">
                  <div className="f2-touch-sector">🛡️ Arriba</div>
                  <div className="f2-touch-sector">🛡️ Centro</div>
                  <div className="f2-touch-sector">🛡️ Abajo</div>
                </div>
                <div className="f2-touch-advance-sector">🏃 Mantener para avanzar</div>
              </div>

              {/* Teclas ayuda */}
              <div className="f2-hint">
                ⌨️ D / ▶ avanzar · A / ◀ defender y recuperar<br />W·S / ⬆⬇ mover escudo
              </div>
            </>
          )}

          {/* Pantalla de Victoria */}
          {hud.victory && (
            <div className="f2-screen-overlay f2-victory-screen">
              <h1 className="f2-victory-title">🏰 ¡Llegaste al Castillo!</h1>
              <p className="f2-desc">
                El vendaval sopló con toda su fuerza para empujarte atrás, pero tu
                constancia resistió cada embestida hasta cruzar el puente y entrar a la fortaleza. ¡Eso es la <b className="f2-highlight-sec">PERSEVERANCIA</b>!
              </p>
              <p className="f2-desc f2-desc-quote">
                <i>"El progreso no radica en correr a ciegas, sino en tener la templanza de detenerse para recuperar fuerzas y defenderse en los momentos de crisis."</i>
              </p>

              <div className="f2-stats-container">
                <div className="f2-stat-row">
                  <span className="f2-stat-label">⏱️ Tiempo total:</span>
                  <span className="f2-stat-val">{hud.time}s</span>
                </div>
                <div className="f2-stat-row">
                  <span className="f2-stat-label">🛡️ Escombros desviados:</span>
                  <span className="f2-stat-val">{hud.blocks}</span>
                </div>
                <div className="f2-stat-row">
                  <span className="f2-stat-label">💥 Impactos recibidos:</span>
                  <span className="f2-stat-val">{hud.hits}</span>
                </div>
                <div className="f2-stat-row">
                  <span className="f2-stat-label">😮‍💨 Veces agotado:</span>
                  <span className="f2-stat-val">{G.current.exhaustsCount}</span>
                </div>
              </div>

              <div className="f2-victory-actions">
                <button
                  type="button"
                  className="f2-btn f2-btn-victory"
                  onClick={handleRestartGame}
                >
                  🔄 Jugar de Nuevo
                </button>
                <button
                  type="button"
                  className="f2-btn f2-btn-secondary"
                  onClick={() => {
                    disposeAudio();
                    navigate("/fortaleza");
                  }}
                >
                  🏠 Volver a Fortaleza
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <RotateDeviceOverlay
        active={needsLandscape}
        onExit={() => {
          disposeAudio();
          navigate("/fortaleza");
        }}
      />
    </div>
  );
}
