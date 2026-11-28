import React, { useRef, useEffect, useState, useCallback } from "react";

/* ============================================================
   CONFIGURACIÓN DEL JUEGO (Reglas de Negocio)
   ============================================================ */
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
  "El viento no decide tu destino. Tu constancia, sí. 🌬️",
  "Perseverar no es no caer: es dar un paso más cada vez.",
  "Descansa si lo necesitas, pero nunca sueltes el escudo.",
  "Los muros se cruzan paso a paso, no de un salto.",
];

/* ============================================================
   FÁBRICAS Y UTILIDADES
   ============================================================ */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

/** Escombro volador: nace por delante del jugador y viaja con el viento */
const makeDebris = (playerDist, viewMeters) => ({
  dist: playerDist + viewMeters * rand(0.8, 1.2), // metros por delante
  lane: Math.floor(Math.random() * 3),            // 0=arriba 1=centro 2=abajo
  kind: Math.random() < 0.5 ? "rock" : "plank",
  size: rand(14, 24),
  spin: rand(-0.15, 0.15),
  angle: 0,
  alive: true,
});

/* ============================================================
   COMPONENTE PRINCIPAL
   ============================================================ */
export default function Fortaleza2() {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const rafRef = useRef(0);

  /* ---------- Estado mutable de la simulación (sin re-renders) ---------- */
  const G = useRef({
    W: 800, H: 450, dpr: 1, lastTs: 0, hudAccum: 0,

    player: {
      dist: 0,               // Progreso en metros (0 → 4000)
      lane: 1,               // Altura del escudo: 0/1/2
      stamina: CFG.STAMINA_MAX,
      state: "idle",         // idle | walking | defending | stunned | exhausted | victory
      stunUntil: 0,
      bob: 0,                // animación de caminar
    },

    // 🌬️ Máquina de estados del viento
    wind: {
      force: CFG.WIND_BASE,
      phase: "calm",         // calm | warning | gust
      nextEventAt: 0,        // timestamp del próximo cambio de fase
    },

    debris: [],
    nextDebrisAt: 0,

    lastCheckpoint: 0,       // último arco alcanzado (metros)
    inSafeZone: false,

    input: { forward: false, defend: false },

    particles: [],           // hojas/polvo llevados por el viento
    shake: 0,
    msg: { text: "", until: 0, color: "#ffd166" },
    startedAt: 0,
    hits: 0, blocks: 0,
  });

  /* ---------- Estado React: SOLO HUD (throttled ~100ms) ---------- */
  const [hud, setHud] = useState({
    dist: 0, stamina: 100, lane: 1, state: "idle",
    windPhase: "calm", checkpoint: 0, safe: false,
    message: "", msgColor: "#ffd166",
    hits: 0, blocks: 0, victory: false, time: 0,
  });
  const [started, setStarted] = useState(false);

  const say = useCallback((text, ms = 2500, color = "#ffd166") => {
    G.current.msg = { text, until: performance.now() + ms, color };
  }, []);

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
    if (!started) return;
    const g = G.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    /* ---- Canvas responsive ---- */
    const resize = () => {
      const rect = containerRef.current.getBoundingClientRect();
      g.dpr = Math.min(window.devicePixelRatio || 1, 2);
      g.W = rect.width;
      g.H = rect.height;
      canvas.width = g.W * g.dpr;
      canvas.height = g.H * g.dpr;
      canvas.style.width = `${g.W}px`;
      canvas.style.height = `${g.H}px`;
      ctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    /* ---- Teclado ---- */
    const onKeyDown = (e) => {
      if (["ArrowRight", "d", "D"].includes(e.key)) g.input.forward = true;
      if (["ArrowLeft", "a", "A"].includes(e.key)) g.input.defend = true;
      if (["ArrowUp", "w", "W"].includes(e.key) && !e.repeat) moveLane(-1);
      if (["ArrowDown", "s", "S"].includes(e.key) && !e.repeat) moveLane(1);
    };
    const onKeyUp = (e) => {
      if (["ArrowRight", "d", "D"].includes(e.key)) g.input.forward = false;
      if (["ArrowLeft", "a", "A"].includes(e.key)) g.input.defend = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    /* ---- Táctil: derecha = avanzar (hold); izquierda = 3 sectores de escudo+defensa ---- */
    const touchZone = (t) => {
      const rect = canvas.getBoundingClientRect();
      const x = t.clientX - rect.left;
      const y = t.clientY - rect.top;
      if (x > rect.width * 0.5) return { zone: "forward" };
      return { zone: "defend", lane: Math.floor((y / rect.height) * 3) };
    };
    const activeTouches = new Map(); // id → zona asignada

    const syncTouchInput = () => {
      g.input.forward = false;
      g.input.defend = false;
      for (const info of activeTouches.values()) {
        if (info.zone === "forward") g.input.forward = true;
        if (info.zone === "defend") {
          g.input.defend = true;
          setLane(info.lane);
        }
      }
    };
    const onTouchStart = (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) activeTouches.set(t.identifier, touchZone(t));
      syncTouchInput();
    };
    const onTouchMove = (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) activeTouches.set(t.identifier, touchZone(t));
      syncTouchInput();
    };
    const onTouchEnd = (e) => {
      for (const t of e.changedTouches) activeTouches.delete(t.identifier);
      syncTouchInput();
    };
    canvas.addEventListener("touchstart", onTouchStart, { passive: false });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.addEventListener("touchend", onTouchEnd);
    canvas.addEventListener("touchcancel", onTouchEnd);

    /* ============================================================
       🌬️ MÁQUINA DE ESTADOS DEL VIENTO
       calm → warning (alerta visual) → gust → calm ...
       ============================================================ */
    const updateWind = (now) => {
      const w = g.wind;
      if (now >= w.nextEventAt) {
        if (w.phase === "calm") {
          w.phase = "warning";
          w.nextEventAt = now + CFG.GUST_WARN_MS;
          say("⚠️ ¡RÁFAGA ENTRANTE! ¡Resiste (A/◀) o cúbrete!", CFG.GUST_WARN_MS, "#ff9e3d");
        } else if (w.phase === "warning") {
          w.phase = "gust";
          w.nextEventAt = now + CFG.GUST_DURATION_MS;
          g.shake = 8;
        } else {
          w.phase = "calm";
          w.nextEventAt = now + rand(CFG.GUST_MIN_MS, CFG.GUST_MAX_MS);
        }
      }
      // Interpolación suave de la fuerza real
      const target = w.phase === "gust" ? CFG.WIND_GUST : CFG.WIND_BASE;
      w.force += (target - w.force) * 0.08;
    };

    /* ============================================================
       💥 IMPACTO DE ESCOMBRO
       ============================================================ */
    const onDebrisHit = (d, now) => {
      const p = g.player;
      const defending = g.input.defend && p.state !== "stunned" && p.state !== "exhausted";
      const blocked = defending && p.lane === d.lane;

      if (blocked) {
        // ✅ Bloqueo: retroceso mínimo + coste de stamina
        p.dist = Math.max(g.lastCheckpoint, p.dist - CFG.BLOCK_KNOCKBACK);
        p.stamina = Math.max(0, p.stamina - CFG.BLOCK_STAMINA_COST);
        g.blocks++;
        g.shake = Math.max(g.shake, 4);
        say(`🛡️ ¡Bloqueado ${LANE_LABEL[d.lane]}!`, 1000, "#8affc1");
      } else {
        // ❌ Golpe: aturdido 1s, -150m, stamina a 0
        p.state = "stunned";
        p.stunUntil = now + CFG.STUN_MS;
        p.dist = Math.max(g.lastCheckpoint, p.dist - CFG.HIT_KNOCKBACK);
        p.stamina = 0;
        g.hits++;
        g.shake = 14;
        say(`💥 ¡Golpe ${LANE_LABEL[d.lane]}! −150m. Escudo a la altura correcta la próxima.`, 2500, "#ff5e5e");
      }
      d.alive = false;
    };

    /* ============================================================
       UPDATE — simulación (dt normalizado a 60fps)
       ============================================================ */
    const update = (dt, now) => {
      const f = clamp(dt / 16.67, 0.3, 2.5);
      const dtSec = dt / 1000;
      const p = g.player;
      const viewMeters = g.W / CFG.PX_PER_M;

      if (p.state === "victory") return;

      updateWind(now);

      /* -- 🏛️ Zona segura: cerca de un arco no hay viento -- */
      const nearestArch = Math.round(p.dist / CFG.CHECKPOINT_EVERY) * CFG.CHECKPOINT_EVERY;
      g.inSafeZone =
        nearestArch > 0 &&
        nearestArch <= CFG.GOAL_DIST &&
        Math.abs(p.dist - nearestArch) < CFG.ARCH_SAFE_RADIUS;
      const effectiveWind = g.inSafeZone ? 0 : g.wind.force;

      // Registrar checkpoint alcanzado
      if (nearestArch > g.lastCheckpoint && p.dist >= nearestArch - CFG.ARCH_SAFE_RADIUS) {
        g.lastCheckpoint = nearestArch;
        say(`🏛️ Arco de los ${nearestArch}m alcanzado. Aquí el viento no entra: descansa.`, 3000, "#8affc1");
      }

      /* -- Salida del aturdimiento -- */
      if (p.state === "stunned" && now >= p.stunUntil) p.state = "idle";

      /* -- Agotamiento: recuperación mínima para reincorporarse -- */
      if (p.state === "exhausted" && p.stamina >= CFG.EXHAUST_RECOVER) {
        p.state = "idle";
        say("💪 Recuperaste el aliento. ¡Sigue adelante!", 2000, "#8affc1");
      }

      /* -- Lógica de movimiento según estado e input -- */
      if (p.state === "stunned") {
        // Aturdido: el viento lo arrastra sin resistencia
        p.dist -= effectiveWind * 0.6 * f;
      } else if (p.state === "exhausted") {
        // Exhausto: retrocede rápido con el viento, regenera lento
        p.dist -= effectiveWind * 0.8 * f;
        p.stamina = Math.min(CFG.STAMINA_MAX, p.stamina + CFG.STAMINA_IDLE_REGEN * 1.4 * dtSec);
      } else if (g.input.defend) {
        // 🛡️ Defensa: inmóvil, resiste el viento, regenera rápido
        p.state = "defending";
        p.stamina = Math.min(CFG.STAMINA_MAX, p.stamina + CFG.STAMINA_DEFEND_REGEN * dtSec);
      } else if (g.input.forward && p.stamina > 0) {
        // 🏃 Avance: empuja contra el viento consumiendo stamina
        p.state = "walking";
        const netSpeed = Math.max(0.4, CFG.WALK_SPEED - effectiveWind * 0.55);
        p.dist += netSpeed * f;
        p.stamina -= CFG.STAMINA_WALK_DRAIN * dtSec * (g.wind.phase === "gust" ? 1.5 : 1);
        p.bob += 0.25 * f;
        if (p.stamina <= 0) {
          p.stamina = 0;
          p.state = "exhausted";
          say("😮‍💨 ¡Exhausto! El viento te arrastra... Defiéndete (A/◀) para recuperarte.", 2800, "#ff9e3d");
        }
      } else {
        // De pie sin defender: el viento lo empuja lentamente
        p.state = "idle";
        p.dist -= effectiveWind * 0.35 * f;
        p.stamina = Math.min(CFG.STAMINA_MAX, p.stamina + CFG.STAMINA_IDLE_REGEN * dtSec);
      }

      // Nunca retroceder más allá del último checkpoint (ni del inicio)
      p.dist = clamp(p.dist, g.lastCheckpoint, CFG.GOAL_DIST);

      /* -- 🏆 Victoria -- */
      if (p.dist >= CFG.GOAL_DIST) {
        p.state = "victory";
        say("🏆 ¡CRUZASTE LA MURALLA! La perseverancia vence al vendaval.", 99999, "#ffd166");
      }

      /* -- 🪨 Escombros: spawn e impactos -- */
      if (now >= g.nextDebrisAt && !g.inSafeZone && p.state !== "victory") {
        g.debris.push(makeDebris(p.dist, viewMeters));
        const gustFactor = g.wind.phase === "gust" ? 0.55 : 1;
        g.nextDebrisAt = now + rand(CFG.DEBRIS_MIN_MS, CFG.DEBRIS_MAX_MS) * gustFactor;
      }
      for (const d of g.debris) {
        const speed = CFG.DEBRIS_SPEED + (g.wind.phase === "gust" ? CFG.DEBRIS_GUST_BONUS : 0);
        d.dist -= speed * f * 0.5; // los escombros viajan hacia el jugador
        d.angle += d.spin * f;
        // Colisión: mismo metro (±6m) — los arcos también bloquean escombros
        if (d.alive && Math.abs(d.dist - p.dist) < 6) {
          if (g.inSafeZone) { d.alive = false; }
          else onDebrisHit(d, now);
        }
        if (d.dist < p.dist - viewMeters * 0.4) d.alive = false;
      }
      g.debris = g.debris.filter((d) => d.alive);

      /* -- 🍃 Partículas ambientales (hojas/polvo con el viento) -- */
      if (Math.random() < (g.wind.phase === "gust" ? 0.9 : 0.25)) {
        g.particles.push({
          x: g.W + 10, y: rand(0, g.H * 0.75),
          vx: -(2 + g.wind.force * rand(1, 2)), vy: rand(-0.5, 0.8),
          life: 1, r: rand(1.5, 3.5),
        });
      }
      for (const pt of g.particles) {
        pt.x += pt.vx * f; pt.y += pt.vy * f; pt.life -= 0.006 * f;
      }
      g.particles = g.particles.filter((pt) => pt.life > 0 && pt.x > -20);

      g.shake *= Math.pow(0.88, f);

      /* -- HUD throttled -- */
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
          hits: g.hits, blocks: g.blocks,
          victory: p.state === "victory",
          time: Math.floor((now - g.startedAt) / 1000),
        });
      }
    };

    /* ============================================================
       RENDER
       ============================================================ */
    /** Metros del mundo → X de pantalla (jugador anclado a la izquierda) */
    const toX = (dist) => g.W * CFG.PLAYER_SCREEN_X + (dist - g.player.dist) * CFG.PX_PER_M;
    /** Altura de carril → Y de pantalla (sobre el puente) */
    const laneY = (lane) => {
      const bridgeY = g.H * 0.72;
      return [bridgeY - 78, bridgeY - 46, bridgeY - 16][lane];
    };

    const render = (now) => {
      const { W, H } = g;
      const p = g.player;
      const bridgeY = H * 0.72;

      // Cielo: cambia de tono según el estado del viento
      const gusting = g.wind.phase === "gust";
      const warning = g.wind.phase === "warning";
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, gusting ? "#2a2438" : warning ? "#26233a" : "#1c2138");
      bg.addColorStop(1, gusting ? "#3d3450" : "#2b3050");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      if (g.shake > 0.5) {
        ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
      }

      // Líneas de viento (intensidad según fuerza)
      ctx.strokeStyle = `rgba(180,200,255,${gusting ? 0.35 : 0.12})`;
      ctx.lineWidth = 1.5;
      const windOffset = (now * (0.15 + g.wind.force * 0.08)) % 160;
      for (let i = 0; i < 10; i++) {
        const y = (i / 10) * H * 0.65 + 20;
        const x = W - ((windOffset + i * 137) % (W + 160)) + 80;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 40 - g.wind.force * 12, y + 4);
        ctx.stroke();
      }

      // Puente de piedra con losas
      ctx.fillStyle = "#4a4458";
      ctx.fillRect(0, bridgeY, W, H - bridgeY);
      ctx.fillStyle = "#5a5468";
      ctx.fillRect(0, bridgeY, W, 8);
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.lineWidth = 2;
      const slabOffset = (p.dist * CFG.PX_PER_M) % 70;
      for (let x = -slabOffset; x < W; x += 70) {
        ctx.beginPath();
        ctx.moveTo(x, bridgeY);
        ctx.lineTo(x - 12, H);
        ctx.stroke();
      }

      // Marcadores de distancia cada 100m
      ctx.fillStyle = "rgba(255,255,255,0.4)";
      ctx.font = "10px monospace";
      const firstMark = Math.ceil((p.dist - W * CFG.PLAYER_SCREEN_X / CFG.PX_PER_M) / 100) * 100;
      for (let m = firstMark; m < p.dist + W / CFG.PX_PER_M; m += 100) {
        const x = toX(m);
        ctx.fillRect(x, bridgeY - 6, 2, 6);
        ctx.fillText(`${m}m`, x - 12, bridgeY + 20);
      }

      // 🏛️ Arcos de checkpoint
      for (let m = CFG.CHECKPOINT_EVERY; m <= CFG.GOAL_DIST; m += CFG.CHECKPOINT_EVERY) {
        const x = toX(m);
        if (x < -100 || x > W + 100) continue;
        const reached = m <= g.lastCheckpoint;
        ctx.fillStyle = reached ? "#6b8f7a" : "#6a6278";
        ctx.fillRect(x - 34, bridgeY - 150, 14, 150);
        ctx.fillRect(x + 20, bridgeY - 150, 14, 150);
        ctx.beginPath();
        ctx.arc(x, bridgeY - 150, 34, Math.PI, 0);
        ctx.fill();
        // Aura de zona segura
        ctx.fillStyle = reached ? "rgba(61,220,132,0.08)" : "rgba(122,200,255,0.06)";
        ctx.fillRect(x - CFG.ARCH_SAFE_RADIUS * CFG.PX_PER_M, 0, CFG.ARCH_SAFE_RADIUS * 2 * CFG.PX_PER_M, bridgeY);
        ctx.fillStyle = reached ? "#8affc1" : "#c9c4d8";
        ctx.font = "bold 12px monospace";
        ctx.textAlign = "center";
        ctx.fillText(`${m}m ${reached ? "✓" : ""}`, x, bridgeY - 195);
        ctx.textAlign = "left";
      }

      // 🏁 Meta
      const goalX = toX(CFG.GOAL_DIST);
      if (goalX < W + 60) {
        ctx.fillStyle = "#ffd166";
        ctx.fillRect(goalX, bridgeY - 170, 6, 170);
        ctx.font = "24px sans-serif";
        ctx.fillText("🏁", goalX + 10, bridgeY - 150);
      }

      // Guías de los 3 carriles (sutiles)
      for (let l = 0; l < 3; l++) {
        ctx.strokeStyle = l === p.lane ? "rgba(255,209,102,0.25)" : "rgba(255,255,255,0.05)";
        ctx.setLineDash([6, 10]);
        ctx.beginPath();
        ctx.moveTo(0, laneY(l));
        ctx.lineTo(W, laneY(l));
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 🪨 Escombros
      for (const d of g.debris) {
        const x = toX(d.dist);
        if (x < -40 || x > W + 40) continue;
        const y = laneY(d.lane);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(d.angle);
        if (d.kind === "rock") {
          ctx.fillStyle = "#8a7f70";
          ctx.beginPath();
          ctx.moveTo(-d.size * 0.6, 0);
          ctx.lineTo(-d.size * 0.2, -d.size * 0.5);
          ctx.lineTo(d.size * 0.5, -d.size * 0.3);
          ctx.lineTo(d.size * 0.6, d.size * 0.3);
          ctx.lineTo(0, d.size * 0.5);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = "#a5762f";
          ctx.fillRect(-d.size, -d.size * 0.22, d.size * 2, d.size * 0.44);
          ctx.fillStyle = "rgba(0,0,0,0.2)";
          ctx.fillRect(-d.size, -d.size * 0.22, d.size * 2, 3);
        }
        ctx.restore();
      }

      // 🍃 Partículas de viento
      for (const pt of g.particles) {
        ctx.globalAlpha = pt.life * 0.6;
        ctx.fillStyle = "#b8c8a8";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      /* === EL GUARDIÁN (jugador) === */
      const px = W * CFG.PLAYER_SCREEN_X;
      const py = bridgeY - 40;
      const stunned = p.state === "stunned";
      const exhausted = p.state === "exhausted";
      const defending = p.state === "defending";
      const walkBob = p.state === "walking" ? Math.sin(p.bob) * 3 : 0;
      // Inclinación contra el viento
      const lean = defending ? -0.18 : p.state === "walking" ? 0.14 : g.inSafeZone ? 0 : -0.06;

      ctx.save();
      ctx.translate(px, py + walkBob);
      ctx.rotate(lean);
      if (stunned && Math.floor(now / 100) % 2 === 0) ctx.globalAlpha = 0.45;

      // Cuerpo
      ctx.fillStyle = exhausted ? "#7a6a8f" : "#9d8fc4";
      ctx.beginPath();
      ctx.ellipse(0, 8, 12, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cabeza
      ctx.fillStyle = "#e8d5b5";
      ctx.beginPath();
      ctx.arc(0, -22, 9, 0, Math.PI * 2);
      ctx.fill();
      // Capa ondeando con el viento
      ctx.fillStyle = "#c94b4b";
      ctx.beginPath();
      ctx.moveTo(2, -14);
      const flap = Math.sin(now / 120) * 4 + g.wind.force * 5;
      ctx.quadraticCurveTo(18 + flap, 0, 14 + flap, 24);
      ctx.lineTo(4, 20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 🛡️ Escudo en su carril
      const shieldY = laneY(p.lane);
      ctx.save();
      ctx.translate(px + 20, shieldY);
      const shieldGlow = defending ? "#8affc1" : "#c9b458";
      ctx.strokeStyle = shieldGlow;
      ctx.fillStyle = defending ? "rgba(138,255,193,0.25)" : "rgba(201,180,88,0.18)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (defending) {
        ctx.strokeStyle = "rgba(138,255,193,0.35)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 26, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Iconos de estado sobre el jugador
      ctx.font = "18px sans-serif";
      ctx.textAlign = "center";
      if (stunned) ctx.fillText("💫", px, py - 48);
      else if (exhausted) ctx.fillText("😮‍💨", px, py - 48);
      else if (g.inSafeZone) ctx.fillText("🏛️", px, py - 48);
      ctx.textAlign = "left";

      // Overlay de alerta de ráfaga (viñeta pulsante)
      if (warning) {
        const pulse = 0.15 + Math.abs(Math.sin(now / 120)) * 0.2;
        ctx.fillStyle = `rgba(255,140,40,${pulse})`;
        ctx.fillRect(0, 0, W, 8);
        ctx.fillRect(0, H - 8, W, 8);
        ctx.fillRect(W - 8, 0, 8, H);
        ctx.fillRect(0, 0, 8, H);
      }
      if (gusting) {
        ctx.fillStyle = "rgba(150,170,255,0.06)";
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();
    };

    /* ---- Bucle principal ---- */
    const loop = (ts) => {
      const dt = g.lastTs ? Math.min(ts - g.lastTs, 50) : 16.67;
      g.lastTs = ts;
      update(dt, ts);
      render(ts);
      rafRef.current = requestAnimationFrame(loop);
    };
    g.startedAt = performance.now();
    g.wind.nextEventAt = g.startedAt + rand(CFG.GUST_MIN_MS, CFG.GUST_MAX_MS);
    g.nextDebrisAt = g.startedAt + 2500;
    rafRef.current = requestAnimationFrame(loop);
    say("Avanza (D/▶) contra el viento. Defiende (A/◀) para recuperar. 🛡️", 4000);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", onTouchEnd);
      canvas.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [started, moveLane, setLane, say]);

  /* ============================================================
     ESTILOS
     ============================================================ */
  const staminaColor = hud.stamina > 50 ? "#3ddc84" : hud.stamina > 20 ? "#ffd166" : "#ff5e5e";
  const S = {
    container: {
      position: "relative", width: "100%", height: "100dvh",
      maxWidth: 900, margin: "0 auto", overflow: "hidden",
      background: "#1c2138", touchAction: "none", userSelect: "none",
      fontFamily: "'Segoe UI', system-ui, sans-serif",
    },
    canvas: { display: "block", touchAction: "none" },
    hudTop: {
      position: "absolute", top: 10, left: 14, right: 14,
      display: "flex", justifyContent: "space-between", alignItems: "flex-start",
      color: "#e8e4f0", fontSize: 13, pointerEvents: "none",
      textShadow: "0 1px 4px #000",
    },
    progressWrap: {
      position: "absolute", top: 52, left: "8%", width: "84%",
      height: 8, background: "rgba(255,255,255,0.1)", borderRadius: 5,
      pointerEvents: "none",
    },
    staminaWrap: {
      position: "absolute", top: 68, left: "8%", width: "84%",
      height: 12, background: "rgba(0,0,0,0.4)", borderRadius: 7,
      border: "1px solid rgba(255,255,255,0.15)", pointerEvents: "none",
      overflow: "hidden",
    },
    gustAlert: (active) => ({
      position: "absolute", top: 96, width: "100%", textAlign: "center",
      fontWeight: 800, fontSize: 19, letterSpacing: 2, color: "#ff9e3d",
      textShadow: "0 0 14px #ff5e00", pointerEvents: "none",
      animation: "vendavalBlink 0.3s steps(2) infinite",
      opacity: active ? 1 : 0, transition: "opacity 0.15s",
    }),
    message: {
      position: "absolute", top: "30%", width: "100%", textAlign: "center",
      fontSize: 15, fontWeight: 600, pointerEvents: "none",
      textShadow: "0 1px 6px #000", padding: "0 24px", boxSizing: "border-box",
    },
    laneIndicator: {
      position: "absolute", bottom: 14, left: 14, display: "flex",
      flexDirection: "column", gap: 4, pointerEvents: "none",
    },
    lanePill: (active) => ({
      padding: "3px 12px", borderRadius: 10, fontSize: 11, fontWeight: 700,
      background: active ? "#ffd166" : "rgba(255,255,255,0.08)",
      color: active ? "#1c2138" : "rgba(255,255,255,0.5)",
      border: `1px solid ${active ? "#ffd166" : "rgba(255,255,255,0.15)"}`,
      transition: "all 0.12s",
    }),
    touchGuide: {
      position: "absolute", inset: 0, pointerEvents: "none",
      display: "flex", opacity: 0.18,
    },
    hint: {
      position: "absolute", bottom: 14, right: 14, textAlign: "right",
      color: "rgba(255,255,255,0.4)", fontSize: 11, pointerEvents: "none",
      lineHeight: 1.6,
    },
    startScreen: {
      position: "absolute", inset: 0, background: "rgba(20,24,44,0.95)",
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", color: "#eee", textAlign: "center",
      padding: 24, gap: 14, zIndex: 10,
    },
    victoryScreen: {
      position: "absolute", inset: 0, background: "rgba(20,24,44,0.88)",
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", color: "#ffd166", textAlign: "center",
      padding: 24, gap: 12, zIndex: 10,
    },
  };

  /* ============================================================
     JSX
     ============================================================ */
  return (
    <div ref={containerRef} style={S.container}>
      <style>{`@keyframes vendavalBlink { 50% { color: #ffd166; } }`}</style>
      <canvas ref={canvasRef} style={S.canvas} />

      {started && !hud.victory && (
        <>
          {/* HUD superior */}
          <div style={S.hudTop}>
            <div>
              🏔️ Distancia: <b>{hud.dist}m / {CFG.GOAL_DIST}m</b><br />
              🏛️ Checkpoint: {hud.checkpoint}m {hud.safe && <b style={{ color: "#8affc1" }}>· ZONA SEGURA</b>}
            </div>
            <div style={{ textAlign: "right" }}>
              🌬️ Viento: <b style={{ color: hud.windPhase === "gust" ? "#ff5e5e" : hud.windPhase === "warning" ? "#ff9e3d" : "#7ec8ff" }}>
                {hud.windPhase === "gust" ? "RÁFAGA 4.8" : hud.windPhase === "warning" ? "¡ALERTA!" : "constante 1.5"}
              </b><br />
              🛡️ Bloqueos: {hud.blocks} · 💥 Golpes: {hud.hits}
            </div>
          </div>

          {/* Barra de progreso del puente con marcas de arcos */}
          <div style={S.progressWrap}>
            <div style={{
              width: `${(hud.dist / CFG.GOAL_DIST) * 100}%`, height: "100%",
              background: "linear-gradient(90deg,#7ec8ff,#ffd166)", borderRadius: 5,
              transition: "width 0.15s linear",
            }} />
            {[1000, 2000, 3000].map((m) => (
              <div key={m} style={{
                position: "absolute", left: `${(m / CFG.GOAL_DIST) * 100}%`, top: -2,
                width: 3, height: 12, borderRadius: 2,
                background: m <= hud.checkpoint ? "#3ddc84" : "rgba(255,255,255,0.5)",
              }} />
            ))}
          </div>

          {/* Barra de Stamina */}
          <div style={S.staminaWrap}>
            <div style={{
              width: `${hud.stamina}%`, height: "100%", borderRadius: 6,
              background: staminaColor, transition: "width 0.12s linear, background 0.3s",
              boxShadow: hud.state === "defending" ? "0 0 10px #3ddc84" : "none",
            }} />
          </div>

          {/* Alerta de ráfaga */}
          <div style={S.gustAlert(hud.windPhase === "warning")}>
            ⚠️ RÁFAGA ENTRANTE ⚠️
          </div>

          {/* Mensajes contextuales */}
          {hud.message && (
            <div style={{ ...S.message, color: hud.msgColor }}>{hud.message}</div>
          )}

          {/* Indicador de altura del escudo */}
          <div style={S.laneIndicator}>
            {LANE_LABEL.map((label, i) => (
              <div key={label} style={S.lanePill(hud.lane === i)}>🛡️ {label}</div>
            ))}
          </div>

          {/* Guía visual de zonas táctiles (solo decorativa, la lógica está en el canvas) */}
          <div style={S.touchGuide}>
            <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              {["⬆️ Escudo Arriba", "➡️ Escudo Centro", "⬇️ Escudo Abajo"].map((t) => (
                <div key={t} style={{
                  flex: 1, display: "flex", alignItems: "center", justifyContent: "center",
                  borderBottom: "1px dashed rgba(255,255,255,0.5)", color: "#fff", fontSize: 12,
                }}>{t} + 🛡️</div>
              ))}
            </div>
            <div style={{
              flex: 1, display: "flex", alignItems: "center", justifyContent: "center",
              borderLeft: "1px dashed rgba(255,255,255,0.5)", color: "#fff", fontSize: 13,
            }}>🏃 Mantén para AVANZAR</div>
          </div>

          <div style={S.hint}>
            ⌨️ D/▶ avanzar · A/◀ defender<br />W·S / ⬆⬇ altura del escudo
          </div>
        </>
      )}

      {/* Pantalla de victoria */}
      {hud.victory && (
        <div style={S.victoryScreen}>
          <h1 style={{ margin: 0 }}>🏆 ¡Muralla Cruzada!</h1>
          <p style={{ color: "#eee", maxWidth: 360, lineHeight: 1.6, fontSize: 15 }}>
            El vendaval nunca dejó de soplar... pero tú nunca dejaste de avanzar.
            Eso es la <b style={{ color: "#3ddc84" }}>PERSEVERANCIA</b>.
          </p>
          <p style={{ color: "#aaa", fontSize: 13 }}>
            ⏱️ Tiempo: {hud.time}s · 🛡️ Bloqueos: {hud.blocks} · 💥 Golpes: {hud.hits}
          </p>
          <button onClick={() => window.location.reload()} style={{
            padding: "12px 32px", fontSize: 16, fontWeight: 700, borderRadius: 26,
            background: "linear-gradient(135deg,#7ec8ff,#ffd166)",
            border: "none", color: "#1c2138", cursor: "pointer",
          }}>🔄 Cruzar de nuevo</button>
        </div>
      )}

      {/* Pantalla de inicio */}
      {!started && (
        <div style={S.startScreen}>
          <h1 style={{ color: "#7ec8ff", margin: 0 }}>🌬️ La Muralla del Vendaval</h1>
          <p style={{ maxWidth: 380, lineHeight: 1.55, fontSize: 14 }}>
            Cruza el puente de <b>4000 metros</b> contra un viento implacable.
            Aprenderás <b style={{ color: "#3ddc84" }}>PERSEVERANCIA</b>: saber cuándo
            <b> empujar hacia adelante</b> (cuesta energía) y cuándo <b>plantarte y resistir </b>
            (recupera energía).
          </p>
          <p style={{ fontSize: 12, opacity: 0.75, maxWidth: 360, lineHeight: 1.6 }}>
            🛡️ Coloca el escudo a la altura correcta (Arriba / Centro / Abajo) para bloquear escombros.<br />
            ⚠️ Las ráfagas se anuncian antes de llegar: ¡prepárate!<br />
            🏛️ Los arcos de piedra cada 1000m bloquean el viento: úsalos para descansar.
          </p>
          <button onClick={() => setStarted(true)} style={{
            padding: "14px 40px", fontSize: 18, fontWeight: 800, borderRadius: 30,
            background: "linear-gradient(135deg,#7ec8ff,#3ddc84)",
            border: "none", color: "#14182c", cursor: "pointer",
          }}>
            🛡️ Enfrentar el Vendaval
          </button>
        </div>
      )}
    </div>
  );
}

🧠 Notas de diseño


| Decisión | Justificación |
|---|---|
| Máquina de estados del viento (calm → warning → gust) | La alerta previa de 1.8s convierte la ráfaga en un desafío de anticipación, no de suerte. El HUD, la viñeta naranja y el mensaje refuerzan la señal por 3 canales visuales. |
| Jugador anclado en pantalla, mundo desplazándose | toX() traduce metros→píxeles con el jugador fijo al 32% del ancho, dando máxima visibilidad de escombros entrantes (vienen desde la derecha, contra tu avance). |
| Ciclo push/rest como núcleo pedagógico | El balance drain 9/s vs regen 22/s obliga a un ritmo de esfuerzo-descanso: la perseverancia como maratón, no sprint. Los arcos institucionalizan el descanso como estrategia válida. |
| Retroceso acotado al checkpoint | Los golpes duelen (−150m) pero nunca borran un hito conquistado, evitando frustración destructiva — el progreso real jamás se pierde. |
| Input táctil por mapa de toques (Map) | Soporta multitáctil real: avanzar con el pulgar derecho mientras se defiende con el izquierdo, igual que teclado. syncTouchInput() reconstruye el estado en cada evento. |

🔧 Cómo extenderlo

- Dificultad progresiva: aumenta WIND_GUST y reduce GUST_WARN_MS por cada checkpoint superado.
- Assets: reemplaza las formas procedurales por sprites en las secciones marcadas del render sin tocar update.
- Feedback háptico: navigator.vibrate(100) en onDebrisHit para móviles.
- Métricas educativas: el ratio blocks / (blocks + hits) es un buen indicador de aprendizaje anticipatorio para guardar en localStorage.


