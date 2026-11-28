# Textos y Pedagogía: El Ascenso del Fénix

The user wants me to implement a React component called Fortaleza1.jsx for an educational game about resilience called "El Ascenso del Fénix". It needs to be a playable level using HTML5 Canvas and ...

import React, { useRef, useEffect, useState, useCallback } from 'react';
/**
 * Fortaleza1.jsx - "El Ascenso del Fénix"
 * Nivel educativo jugable sobre RESILIENCIA.
 * HTML5 Canvas + React hooks (useRef / useEffect / useState).
 * Vista vertical de pozo infinito, controles PC + móvil.
 */
// ===================== CONSTANTES DE JUEGO =====================
const GRAVITY = 0.18;
const BASE_ASCENT = 0.22;
const LATERAL_ACCEL = 0.55;
const LATERAL_FRICTION = 0.88;
const MAX_LATERAL_SPEED = 7.5;
const RESILIENCE_WINDOW_MS = 300;
const RESILIENCE_MULT = 1.5;
const RESILIENCE_BOOST = 14;
const CHECKPOINT_INTERVAL = 500;
const PLAYER_RADIUS = 18;
const SHAKE_DURATION = 18;
const SPIDER_TAP_NEEDED = 6;
const WORLD_WIDTH = 360; // lógica interna (se escala)
// ===================== MENSAJES EMOCIONALES =====================
const FALL_MESSAGES = [
  "Caer no es el fin. Prepárate para el rebote resiliente.",
  "La caída te da impulso. ¡Espacio o tap para volar!",
  "No te rindas. Esta caída es tu oportunidad de fuerza.",
  "El fénix cae para renacer. ¡Impulso ahora!",
  "Tropiezo momentáneo. ¡Levanta con más poder!"
];
const BOUNCE_MESSAGES = [
  "¡Rebote resiliente! Te levantas más fuerte que nunca.",
  "De las cenizas, el fénix asciende con poder 1.5x.",
  "¡Transformación exitosa! La caída te hizo más alto.",
  "Resiliencia activada. Superaste tu altura previa.",
  "¡Levantarse es victoria! El impulso te catapulta."
];
const INTRO_TEXT = `En la vida, como en este pozo profundo, caemos a menudo. El fénix no teme la caída; la usa para renacer más fuerte.
La resiliencia es la capacidad de levantarse después de cada tropiezo, transformando el fracaso en impulso.
¿Listo para ascender? Cada choque es una lección. ¡Presiona para el rebote y alcanza la cima!`;
const VICTORY_TEXT = `¡Felicidades, Fénix Resiliente! Has ascendido superando cada caída. Aprendiste que no es el tropiezo lo que define, sino cómo te levantas con más fuerza. Lleva esta lección a tu vida: la resiliencia te hace invencible. ¡El pozo ya no te detiene!`;
// ===================== UTILIDADES =====================
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
// ===================== COMPONENTE PRINCIPAL =====================
export default function Fortaleza1() {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const rafRef = useRef(null);
  const lastTimeRef = useRef(0);
  // Estado UI (React)
  const [ui, setUi] = useState({
    altitude: 0,
    maxAltitude: 0,
    checkpoint: 0,
    resilienceReady: false,
    resiliencePct: 0,
    spiderAttached: false,
    spiderTaps: 0,
    message: '',
    instruction: 'Usa ← → o A/D para moverte. Espacio / Tap inferior = Impulso',
    showIntro: true,
    showVictory: false,
    energy: 100,
    shake: 0
  });
  // Estado mutable del juego (useRef para no re-renderizar cada frame)
  const G = useRef({
    running: false,
    player: {
      x: WORLD_WIDTH / 2,
      y: 80,
      vx: 0,
      vy: 4,
      radius: PLAYER_RADIUS,
      thrustMul: 1,
      lastHitTime: 0,
      canResilience: false,
      resilienceUsed: false,
      spider: null, // { tapsLeft }
      onCheckpoint: false,
      checkpointTimer: 0
    },
    cameraY: 0,
    obstacles: [],
    checkpoints: [],
    particles: [],
    nextObstacleY: 200,
    nextCheckpointY: CHECKPOINT_INTERVAL,
    keys: { left: false, right: false, space: false, spaceJust: false },
    touch: { left: false, right: false, impulse: false, impulseJust: false },
    shakeFrames: 0,
    lastMessageTime: 0,
    width: WORLD_WIDTH,
    height: 640,
    scale: 1,
    victoryTriggered: false
  });
  // -------------------- Generación de obstáculos --------------------
  const spawnObstacle = useCallback((baseY) => {
    const typeRoll = Math.random();
    let type = 'beam';
    if (typeRoll > 0.72) type = 'cracked';
    else if (typeRoll > 0.45) type = 'spider';
    const margin = 40;
    const w = type === 'beam' ? rand(70, 140) : type === 'cracked' ? rand(50, 90) : 36;
    const h = type === 'beam' ? 18 : type === 'cracked' ? 40 : 28;
    const x = rand(margin, WORLD_WIDTH - margin - w);
    // Algunas vigas se mueven horizontalmente
    const moving = type === 'beam' && Math.random() > 0.55;
    const speed = moving ? rand(1.2, 2.8) * (Math.random() > 0.5 ? 1 : -1) : 0;
    G.current.obstacles.push({
      id: Math.random().toString(36).slice(2),
      type,
      x,
      y: baseY,
      w,
      h,
      vx: speed,
      broken: false,
      spiderJumped: false,
      active: true
    });
  }, []);
  const ensureWorld = useCallback((playerY) => {
    // Generar obstáculos por delante
    while (G.current.nextObstacleY < playerY + 900) {
      spawnObstacle(G.current.nextObstacleY);
      G.current.nextObstacleY += rand(90, 170);
    }
    // Generar checkpoints
    while (G.current.nextCheckpointY < playerY + 1200) {
      G.current.checkpoints.push({
        y: G.current.nextCheckpointY,
        x: WORLD_WIDTH / 2 - 50,
        w: 100,
        h: 14,
        active: false,
        timer: 0
      });
      G.current.nextCheckpointY += CHECKPOINT_INTERVAL;
    }
    // Limpiar objetos lejanos abajo
    const minY = playerY - 400;
    G.current.obstacles = G.current.obstacles.filter(o => o.y > minY && o.active);
    G.current.checkpoints = G.current.checkpoints.filter(c => c.y > minY - 100);
    G.current.particles = G.current.particles.filter(p => p.life > 0);
  }, [spawnObstacle]);
  // -------------------- Partículas (explosión / chispas) --------------------
  const addExplosion = (x, y, color = '#f5a623', count = 18) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = rand(2, 8);
      G.current.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: rand(20, 40),
        maxLife: 40,
        color,
        size: rand(2, 5)
      });
    }
  };
  // -------------------- Colisiones --------------------
  const circleRect = (cx, cy, r, rx, ry, rw, rh) => {
    const nearestX = clamp(cx, rx, rx + rw);
    const nearestY = clamp(cy, ry, ry + rh);
    const dx = cx - nearestX;
    const dy = cy - nearestY;
    return dx * dx + dy * dy < r * r;
  };
  // -------------------- Lógica de impacto y resiliencia --------------------
  const applyHit = (obstacle) => {
    const p = G.current.player;
    const now = performance.now();
    // Piedra agrietada se rompe
    if (obstacle.type === 'cracked' && !obstacle.broken) {
      obstacle.broken = true;
      obstacle.active = false;
      p.vy *= 0.45;
      p.vy -= 2;
      addExplosion(obstacle.x + obstacle.w / 2, obstacle.y + obstacle.h / 2, '#a67c52', 12);
      setUi(u => ({ ...u, instruction: 'Piedra rota. Camino abierto, pero perdiste impulso.' }));
      return;
    }
    // Araña salta y se adhiere
    if (obstacle.type === 'spider' && !obstacle.spiderJumped) {
      obstacle.spiderJumped = true;
      obstacle.active = false;
      p.spider = { tapsLeft: SPIDER_TAP_NEEDED };
      p.thrustMul = 0.35;
      setUi(u => ({
        ...u,
        spiderAttached: true,
        spiderTaps: 0,
        instruction: '¡Araña adherida! Pulsa Espacio / Tap rápido para desprenderte.'
      }));
      return;
    }
    // Impacto normal (viga u otro)
    p.vy = Math.min(p.vy, -3) - 4; // caída acelerada
    p.lastHitTime = now;
    p.canResilience = true;
    p.resilienceUsed = false;
    G.current.shakeFrames = SHAKE_DURATION;
    const msg = pick(FALL_MESSAGES);
    setUi(u => ({
      ...u,
      resilienceReady: true,
      message: msg,
      instruction: '¡VENTANA DE RESILIENCIA! Espacio o Tap inferior en < 300 ms',
      energy: Math.max(20, u.energy - 15)
    }));
  };
  const tryResilience = () => {
    const p = G.current.player;
    const now = performance.now();
    if (!p.canResilience || p.resilienceUsed) return false;
    if (now - p.lastHitTime > RESILIENCE_WINDOW_MS) {
      p.canResilience = false;
      return false;
    }
    // ¡Éxito! Rebote 1.5x
    const boost = Math.max(Math.abs(p.vy) * RESILIENCE_MULT, RESILIENCE_BOOST);
    p.vy = boost + 6;
    p.canResilience = false;
    p.resilienceUsed = true;
    p.thrustMul = 1;
    addExplosion(p.x, p.y, '#ffd700', 28);
    addExplosion(p.x, p.y, '#ff6b35', 14);
    const msg = pick(BOUNCE_MESSAGES);
    setUi(u => ({
      ...u,
      resilienceReady: false,
      message: msg,
      instruction: '¡Impulso Resiliente activado! Ascendiendo con más fuerza.',
      energy: Math.min(100, u.energy + 25)
    }));
    return true;
  };
  const detachSpider = () => {
    const p = G.current.player;
    if (!p.spider) return;
    p.spider.tapsLeft -= 1;
    setUi(u => ({ ...u, spiderTaps: SPIDER_TAP_NEEDED - p.spider.tapsLeft }));
    if (p.spider.tapsLeft <= 0) {
      p.spider = null;
      p.thrustMul = 1;
      addExplosion(p.x, p.y, '#9b59b6', 10);
      setUi(u => ({
        ...u,
        spiderAttached: false,
        spiderTaps: 0,
        instruction: '¡Te desprendiste! Impulso restaurado.',
        message: 'Libre de nuevo. Sigue ascendiendo.'
      }));
    }
  };
  // -------------------- Actualización de física --------------------
  const update = (dt) => {
    if (!G.current.running) return;
    const p = G.current.player;
    const keys = G.current.keys;
    const touch = G.current.touch;
    // Input lateral
    let ax = 0;
    if (keys.left || touch.left) ax -= LATERAL_ACCEL;
    if (keys.right || touch.right) ax += LATERAL_ACCEL;
    p.vx += ax;
    p.vx *= LATERAL_FRICTION;
    p.vx = clamp(p.vx, -MAX_LATERAL_SPEED, MAX_LATERAL_SPEED);
    p.x += p.vx;
    p.x = clamp(p.x, p.radius + 8, WORLD_WIDTH - p.radius - 8);
    // Gravedad + ascenso base (modulado por thrustMul y araña)
    p.vy -= GRAVITY;
    p.vy += BASE_ASCENT * p.thrustMul;
    // Impulso manual continuo suave si se mantiene
    if ((keys.space || touch.impulse) && !p.canResilience) {
      p.vy += 0.12 * p.thrustMul;
    }
    // Detectar "just pressed" para resiliencia / spider
    if (keys.spaceJust || touch.impulseJust) {
      if (p.spider) {
        detachSpider();
      } else {
        tryResilience();
      }
      keys.spaceJust = false;
      touch.impulseJust = false;
    }
    p.y += p.vy;
    // No permitir bajar del checkpoint actual
    const minY = G.current.checkpoints
      .filter(c => c.active)
      .reduce((m, c) => Math.max(m, c.y + 30), 40);
    if (p.y < minY) {
      p.y = minY;
      p.vy = Math.max(p.vy, 2);
      // Si caía sin resiliencia, respawnear en checkpoint
      if (p.vy < 0) {
        p.vy = 5;
        p.canResilience = false;
        setUi(u => ({
          ...u,
          message: 'Has vuelto al último checkpoint. La resiliencia te espera.',
          instruction: 'Continúa. Cada caída es práctica para el rebote.'
        }));
      }
    }
    // Cámara sigue al jugador (offset hacia arriba)
    G.current.cameraY += (p.y - 220 - G.current.cameraY) * 0.12;
    // Mover obstáculos móviles
    G.current.obstacles.forEach(o => {
      if (o.vx) {
        o.x += o.vx;
        if (o.x < 10 || o.x + o.w > WORLD_WIDTH - 10) o.vx *= -1;
      }
    });
    // Colisiones
    G.current.obstacles.forEach(o => {
      if (!o.active) return;
      if (circleRect(p.x, p.y, p.radius, o.x, o.y, o.w, o.h)) {
        applyHit(o);
        // Separación simple
        if (o.type !== 'spider') {
          p.y = o.y - p.radius - 2;
        }
      }
    });
    // Checkpoints
    p.onCheckpoint = false;
    G.current.checkpoints.forEach(c => {
      if (circleRect(p.x, p.y, p.radius, c.x, c.y, c.w, c.h)) {
        p.onCheckpoint = true;
        if (!c.active) {
          c.timer += dt;
          if (c.timer > 1000) { // 1 segundo
            c.active = true;
            setUi(u => ({
              ...u,
              checkpoint: Math.floor(c.y / CHECKPOINT_INTERVAL),
              message: `Checkpoint ${Math.floor(c.y / CHECKPOINT_INTERVAL)} activado.`,
              instruction: 'Progreso guardado. ¡Sigue subiendo!'
            }));
            addExplosion(c.x + c.w / 2, c.y, '#2ecc71', 12);
          }
        }
      } else {
        c.timer = 0;
      }
    });
    // Ventana de resiliencia expira
    if (p.canResilience && performance.now() - p.lastHitTime > RESILIENCE_WINDOW_MS) {
      p.canResilience = false;
      setUi(u => ({ ...u, resilienceReady: false }));
    }
    // Partículas
    G.current.particles.forEach(pt => {
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy -= 0.05;
      pt.life -= 1;
    });
    ensureWorld(p.y);
    // Shake
    if (G.current.shakeFrames > 0) G.current.shakeFrames -= 1;
    // Victoria (altura simbólica)
    if (p.y > 5000 && !G.current.victoryTriggered) {
      G.current.victoryTriggered = true;
      G.current.running = false;
      setUi(u => ({ ...u, showVictory: true }));
    }
    // Actualizar UI cada ~6 frames
    if (Math.random() < 0.18) {
      const alt = Math.floor(p.y);
      const resPct = p.canResilience
        ? Math.max(0, 100 - ((performance.now() - p.lastHitTime) / RESILIENCE_WINDOW_MS) * 100)
        : 0;
      setUi(u => ({
        ...u,
        altitude: alt,
        maxAltitude: Math.max(u.maxAltitude, alt),
        resiliencePct: resPct,
        resilienceReady: p.canResilience,
        energy: clamp(u.energy + (p.vy > 0 ? 0.05 : -0.02), 0, 100)
      }));
    }
  };
  // -------------------- Renderizado Canvas --------------------
  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { width: W, height: H, scale, cameraY, player: p, obstacles, checkpoints, particles, shakeFrames } = G.current;
    // Ajustar tamaño real
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
    }
    const dispW = rect.width;
    const dispH = rect.height;
    const sx = dispW / WORLD_WIDTH;
    const sy = dispH / (WORLD_WIDTH * (dispH / dispW)); // mantener proporción vertical
    // Usamos escala uniforme basada en ancho
    const sc = dispW / WORLD_WIDTH;
    G.current.scale = sc;
    G.current.height = dispH / sc;
    ctx.save();
    ctx.scale(sc, sc);
    // Shake
    let ox = 0, oy = 0;
    if (shakeFrames > 0) {
      ox = rand(-4, 4);
      oy = rand(-4, 4);
    }
    ctx.translate(ox, oy);
    // Fondo pozo (gradiente oscuro + paredes)
    const cam = cameraY;
    const viewH = dispH / sc;
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, '#0d0b1a');
    grad.addColorStop(0.5, '#1a1028');
    grad.addColorStop(1, '#0a0814');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, viewH);
    // Paredes laterales con textura simple
    ctx.fillStyle = '#2c1e3a';
    ctx.fillRect(0, 0, 12, viewH);
    ctx.fillRect(WORLD_WIDTH - 12, 0, 12, viewH);
    // Marcas de altura
    ctx.strokeStyle = 'rgba(255,200,100,0.08)';
    ctx.lineWidth = 1;
    for (let y = Math.floor(cam / 100) * 100; y < cam + viewH + 100; y += 100) {
      const sy = viewH - (y - cam);
      ctx.beginPath();
      ctx.moveTo(12, sy);
      ctx.lineTo(WORLD_WIDTH - 12, sy);
      ctx.stroke();
    }
    // Función de proyección mundo → pantalla
    const toScreenY = (wy) => viewH - (wy - cam);
    // Checkpoints
    checkpoints.forEach(c => {
      const sy = toScreenY(c.y);
      if (sy < -40 || sy > viewH + 40) return;
      ctx.fillStyle = c.active ? 'rgba(46, 204, 113, 0.85)' : 'rgba(149, 165, 166, 0.5)';
      ctx.strokeStyle = c.active ? '#2ecc71' : '#7f8c8d';
      ctx.lineWidth = 2;
      // Plataforma
      ctx.beginPath();
      ctx.roundRect(c.x, sy - c.h / 2, c.w, c.h, 6);
      ctx.fill();
      ctx.stroke();
      // Icono
      ctx.fillStyle = '#fff';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.active ? '✓' : '○', c.x + c.w / 2, sy + 3);
    });
    // Obstáculos
    obstacles.forEach(o => {
      if (!o.active) return;
      const sy = toScreenY(o.y);
      if (sy < -60 || sy > viewH + 60) return;
      if (o.type === 'beam') {
        ctx.fillStyle = '#5d4e37';
        ctx.strokeStyle = '#3e3224';
        ctx.lineWidth = 2;
        ctx.fillRect(o.x, sy - o.h / 2, o.w, o.h);
        ctx.strokeRect(o.x, sy - o.h / 2, o.w, o.h);
        // Detalle
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(o.x + 4, sy - 2, o.w - 8, 4);
      } else if (o.type === 'cracked') {
        ctx.fillStyle = '#7f8c8d';
        ctx.strokeStyle = '#95a5a6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(o.x, sy + o.h / 2);
        ctx.lineTo(o.x + o.w * 0.3, sy - o.h / 2);
        ctx.lineTo(o.x + o.w * 0.7, sy - o.h / 2 + 8);
        ctx.lineTo(o.x + o.w, sy + o.h / 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Grietas
        ctx.strokeStyle = '#2c3e50';
        ctx.beginPath();
        ctx.moveTo(o.x + o.w * 0.4, sy - 5);
        ctx.lineTo(o.x + o.w * 0.55, sy + 10);
        ctx.stroke();
      } else if (o.type === 'spider') {
        // Cuerpo
        ctx.fillStyle = '#8e44ad';
        ctx.beginPath();
        ctx.arc(o.x + o.w / 2, sy, o.w / 2, 0, Math.PI * 2);
        ctx.fill();
        // Patas
        ctx.strokeStyle = '#9b59b6';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const a = -0.6 + i * 0.4;
          ctx.beginPath();
          ctx.moveTo(o.x + o.w / 2, sy);
          ctx.lineTo(o.x + o.w / 2 + Math.cos(a) * 22, sy + Math.sin(a) * 14);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(o.x + o.w / 2, sy);
          ctx.lineTo(o.x + o.w / 2 + Math.cos(Math.PI - a) * 22, sy + Math.sin(Math.PI - a) * 14);
          ctx.stroke();
        }
        // Ojos
        ctx.fillStyle = '#e74c3c';
        ctx.beginPath();
        ctx.arc(o.x + o.w / 2 - 5, sy - 3, 3, 0, Math.PI * 2);
        ctx.arc(o.x + o.w / 2 + 5, sy - 3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    // Partículas
    particles.forEach(pt => {
      const sy = toScreenY(pt.y);
      const alpha = pt.life / pt.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, sy, pt.size * alpha, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
    // Jugador (Fénix / Núcleo de energía)
    const psy = toScreenY(p.y);
    // Aura
    const auraGrad = ctx.createRadialGradient(p.x, psy, 4, p.x, psy, p.radius * 2.2);
    auraGrad.addColorStop(0, 'rgba(255, 180, 50, 0.7)');
    auraGrad.addColorStop(0.5, 'rgba(255, 100, 30, 0.3)');
    auraGrad.addColorStop(1, 'rgba(255, 50, 0, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(p.x, psy, p.radius * 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Núcleo
    const coreGrad = ctx.createRadialGradient(p.x - 4, psy - 4, 2, p.x, psy, p.radius);
    coreGrad.addColorStop(0, '#fff8e7');
    coreGrad.addColorStop(0.4, '#ffd700');
    coreGrad.addColorStop(0.8, '#ff6b35');
    coreGrad.addColorStop(1, '#c0392b');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(p.x, psy, p.radius, 0, Math.PI * 2);
    ctx.fill();
    // Destello
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(p.x - 5, psy - 6, 5, 0, Math.PI * 2);
    ctx.fill();
    // Araña adherida
    if (p.spider) {
      ctx.fillStyle = '#8e44ad';
      ctx.beginPath();
      ctx.arc(p.x + 10, psy - 12, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.spider.tapsLeft, p.x + 10, psy - 9);
    }
    // Indicador de ventana de resiliencia alrededor del jugador
    if (p.canResilience) {
      const pct = 1 - (performance.now() - p.lastHitTime) / RESILIENCE_WINDOW_MS;
      ctx.strokeStyle = `rgba(46, 204, 113, ${0.4 + pct * 0.6})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, psy, p.radius + 8 + Math.sin(performance.now() / 50) * 3, 0, Math.PI * 2 * pct);
      ctx.stroke();
    }
    ctx.restore();
  };
  // -------------------- Game Loop --------------------
  const loop = (time) => {
    if (!lastTimeRef.current) lastTimeRef.current = time;
    const dt = Math.min(32, time - lastTimeRef.current);
    lastTimeRef.current = time;
    update(dt);
    draw();
    rafRef.current = requestAnimationFrame(loop);
  };
  // -------------------- Controles --------------------
  useEffect(() => {
    const onKeyDown = (e) => {
      const k = G.current.keys;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') k.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') k.right = true;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!k.space) k.spaceJust = true;
        k.space = true;
      }
    };
    const onKeyUp = (e) => {
      const k = G.current.keys;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') k.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') k.right = false;
      if (e.code === 'Space') k.space = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);
  // Touch handlers
  const handleTouchStart = (zone) => (e) => {
    e.preventDefault();
    const t = G.current.touch;
    if (zone === 'left') t.left = true;
    if (zone === 'right') t.right = true;
    if (zone === 'impulse') {
      if (!t.impulse) t.impulseJust = true;
      t.impulse = true;
    }
  };
  const handleTouchEnd = (zone) => (e) => {
    e.preventDefault();
    const t = G.current.touch;
    if (zone === 'left') t.left = false;
    if (zone === 'right') t.right = false;
    if (zone === 'impulse') t.impulse = false;
  };
  // Iniciar / reiniciar
  const startGame = () => {
    const p = G.current.player;
    p.x = WORLD_WIDTH / 2;
    p.y = 80;
    p.vx = 0;
    p.vy = 5;
    p.thrustMul = 1;
    p.canResilience = false;
    p.spider = null;
    p.lastHitTime = 0;
    G.current.obstacles = [];
    G.current.checkpoints = [];
    G.current.particles = [];
    G.current.nextObstacleY = 200;
    G.current.nextCheckpointY = CHECKPOINT_INTERVAL;
    G.current.cameraY = 0;
    G.current.victoryTriggered = false;
    G.current.running = true;
    G.current.shakeFrames = 0;
    setUi(u => ({
      ...u,
      showIntro: false,
      showVictory: false,
      altitude: 0,
      maxAltitude: 0,
      checkpoint: 0,
      resilienceReady: false,
      spiderAttached: false,
      message: '¡El ascenso comienza!',
      instruction: 'Esquiva y usa el Rebote Resiliente tras cada choque.',
      energy: 100
    }));
    ensureWorld(80);
    lastTimeRef.current = 0;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(loop);
  };
  // Cleanup
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);
  // Resize observer simple
  useEffect(() => {
    const ro = new ResizeObserver(() => {
      // forzar redibujado
      if (G.current.running) draw();
    });
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);
  // -------------------- RENDER JSX --------------------
  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: 420,
        height: '100%',
        minHeight: 560,
        margin: '0 auto',
        background: '#0a0814',
        overflow: 'hidden',
        touchAction: 'none',
        userSelect: 'none',
        fontFamily: "'Segoe UI', system-ui, sans-serif",
        color: '#f0e6d3'
      }}
    >
      {/* Canvas */}
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          touchAction: 'none'
        }}
      />
      {/* ========== HUD ========== */}
      {!ui.showIntro && !ui.showVictory && (
        <div style={{
          position: 'absolute',
          top: 0, left: 0, right: 0,
          padding: '10px 12px',
          background: 'linear-gradient(to bottom, rgba(10,8,20,0.92), transparent)',
          pointerEvents: 'none',
          zIndex: 10
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <div>
              <div style={{ fontSize: 11, opacity: 0.7 }}>ALTITUD</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#ffd700' }}>{ui.altitude} m</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 11, opacity: 0.7 }}>CHECKPOINT</div>
              <div style={{ fontSize: 18, fontWeight: 600, color: '#2ecc71' }}>#{ui.checkpoint}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, opacity: 0.7 }}>MÁX</div>
              <div style={{ fontSize: 16, color: '#e67e22' }}>{ui.maxAltitude}</div>
            </div>
          </div>
          {/* Barra de energía / ventana de rebote */}
          <div style={{ marginBottom: 6 }}>
            <div style={{ fontSize: 10, marginBottom: 2, display: 'flex', justifyContent: 'space-between' }}>
              <span>Energía / Ventana de Rebote</span>
              {ui.resilienceReady && (
                <span style={{
                  color: '#2ecc71',
                  fontWeight: 700,
                  animation: 'pulse 0.4s infinite alternate'
                }}>
                  ¡IMPULSO RESILIENTE!
                </span>
              )}
            </div>
            <div style={{
              height: 8,
              background: 'rgba(255,255,255,0.1)',
              borderRadius: 4,
              overflow: 'hidden'
            }}>
              <div style={{
                height: '100%',
                width: `${ui.resilienceReady ? ui.resiliencePct : ui.energy}%`,
                background: ui.resilienceReady
                  ? 'linear-gradient(90deg, #2ecc71, #f1c40f)'
                  : 'linear-gradient(90deg, #e67e22, #f39c12)',
                borderRadius: 4,
                transition: 'width 0.08s linear'
              }} />
            </div>
          </div>
          {/* Mensaje emocional */}
          {ui.message && (
            <div style={{
              fontSize: 13,
              fontWeight: 600,
              textAlign: 'center',
              padding: '4px 8px',
              background: ui.resilienceReady ? 'rgba(46,204,113,0.2)' : 'rgba(231,76,60,0.15)',
              borderRadius: 6,
              border: `1px solid ${ui.resilienceReady ? '#2ecc71' : '#e74c3c'}`,
              marginTop: 4
            }}>
              {ui.message}
            </div>
          )}
          {/* Instrucción */}
          <div style={{
            fontSize: 11,
            textAlign: 'center',
            opacity: 0.85,
            marginTop: 4
          }}>
            {ui.instruction}
          </div>
          {ui.spiderAttached && (
            <div style={{
              marginTop: 6,
              textAlign: 'center',
              fontSize: 12,
              color: '#9b59b6',
              fontWeight: 700
            }}>
              Araña: {ui.spiderTaps}/{SPIDER_TAP_NEEDED} taps — ¡Pulsa rápido!
            </div>
          )}
        </div>
      )}
      {/* Controles táctiles móviles */}
      {!ui.showIntro && !ui.showVictory && (
        <>
          {/* Zona izquierda */}
          <div
            onTouchStart={handleTouchStart('left')}
            onTouchEnd={handleTouchEnd('left')}
            onTouchCancel={handleTouchEnd('left')}
            style={{
              position: 'absolute',
              left: 0, bottom: 70,
              width: '28%', height: 90,
              background: 'rgba(255,255,255,0.06)',
              borderRadius: '0 12px 0 0',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 28, opacity: 0.7, zIndex: 15,
              touchAction: 'none'
            }}
          >◀</div>
          {/* Zona derecha */}
          <div
            onTouchStart={handleTouchStart('right')}
            onTouchEnd={handleTouchEnd('right')}
            onTouchCancel={handleTouchEnd('right')}
            style={{
              position: 'absolute',
              right: 0, bottom: 70,
              width: '28%', height: 90,
              background: 'rgba(255,255,255,0.06)',
              borderRadius: '12px 0 0 0',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 28, opacity: 0.7, zIndex: 15,
              touchAction: 'none'
            }}
          >▶</div>
          {/* Zona inferior de impulso / resiliencia */}
          <div
            onTouchStart={handleTouchStart('impulse')}
            onTouchEnd={handleTouchEnd('impulse')}
            onTouchCancel={handleTouchEnd('impulse')}
            style={{
              position: 'absolute',
              left: '28%', right: '28%', bottom: 0,
              height: 70,
              background: ui.resilienceReady
                ? 'linear-gradient(to top, rgba(46,204,113,0.45), transparent)'
                : 'linear-gradient(to top, rgba(255,150,50,0.25), transparent)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 13, fontWeight: 700,
              color: ui.resilienceReady ? '#2ecc71' : '#f5a623',
              zIndex: 15,
              touchAction: 'none',
              borderTop: `2px solid ${ui.resilienceReady ? '#2ecc71' : 'rgba(255,150,50,0.4)'}`
            }}
          >
            {ui.resilienceReady ? '🔥 TAP = REBOTE RESILIENTE' : '▲ IMPULSO / TAP'}
          </div>
        </>
      )}
      {/* ========== INTRO ========== */}
      {ui.showIntro && (
        <div style={{
          position: 'absolute', inset: 0,
          background: 'radial-gradient(ellipse at center, #1a1028 0%, #0a0814 70%)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          padding: 24, zIndex: 30, textAlign: 'center'
        }}>
          <div style={{
            fontSize: 13, letterSpacing: 3, color: '#e67e22', marginBottom: 8
          }}>NIVEL ÉTICO · RESILIENCIA</div>
          <h1 style={{
            fontSize: 28, margin: '0 0 16px',
            background: 'linear-gradient(90deg, #ffd700, #ff6b35)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            fontWeight: 800
          }}>El Ascenso del Fénix</h1>
          <div style={{
            fontSize: 14, lineHeight: 1.55, opacity: 0.9,
            maxWidth: 340, whiteSpace: 'pre-line', marginBottom: 28
          }}>
            {INTRO_TEXT}
          </div>
          <button
            onClick={startGame}
            style={{
              padding: '14px 36px',
              fontSize: 16, fontWeight: 700,
              background: 'linear-gradient(135deg, #ff6b35, #f5a623)',
              color: '#1a1028', border: 'none', borderRadius: 30,
              cursor: 'pointer', boxShadow: '0 4px 20px rgba(255,107,53,0.4)'
            }}
          >
            Comenzar Ascenso
          </button>
          <div style={{ marginTop: 20, fontSize: 11, opacity: 0.55 }}>
            PC: ← → / A D · Espacio &nbsp;|&nbsp; Móvil: zonas táctiles
          </div>
        </div>
      )}
      {/* ========== VICTORIA ========== */}
      {ui.showVictory && (
        <div style={{
          position: 'absolute', inset: 0,
          background: 'radial-gradient(ellipse at center, #1a3a2a 0%, #0a0814 70%)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          padding: 24, zIndex: 30, textAlign: 'center'
        }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🔥</div>
          <h2 style={{
            fontSize: 24, margin: '0 0 12px', color: '#2ecc71'
          }}>¡Cima Alcanzada!</h2>
          <div style={{
            fontSize: 14, lineHeight: 1.55, opacity: 0.95,
            maxWidth: 340, marginBottom: 20
          }}>
            {VICTORY_TEXT}
          </div>
          <div style={{ fontSize: 13, color: '#f1c40f', marginBottom: 24 }}>
            Altitud máxima: {ui.maxAltitude} m · Checkpoints: {ui.checkpoint}
          </div>
          <button
            onClick={startGame}
            style={{
              padding: '12px 28px',
              fontSize: 15, fontWeight: 700,
              background: 'linear-gradient(135deg, #2ecc71, #27ae60)',
              color: '#fff', border: 'none', borderRadius: 30,
              cursor: 'pointer'
            }}
          >
            Volver a Ascender
          </button>
        </div>
      )}
      {/* CSS de animación embebido */}
      <style>{`
        @keyframes pulse {
          from { opacity: 0.6; transform: scale(1); }
          to { opacity: 1; transform: scale(1.05); }
        }
      `}</style>
    </div>
  );
}
Cómo usar
Guarda el archivo como Fortaleza1.jsx.
Impórtalo en tu app React:
import Fortaleza1 from './Fortaleza1';
// ...
<Fortaleza1 />
El contenedor padre debería tener altura definida (ej. height: 100vh o un panel de juego).
Características implementadas
Mecánica	Estado
Vista vertical + scroll de cámara	✅
Gravedad + ascenso base	✅
Controles teclado (←→/AD + Espacio)	✅
Controles táctiles (zonas L/R + impulso inferior)	✅
touch-action: none	✅
Colisión → caída + shake + ventana 300 ms	✅
Rebote Resiliente 1.5× con feedback visual/HUD	✅
Indicador parpadeante “¡Impulso Resiliente!”	✅
Checkpoints cada 500 u (activar 1 s encima)	✅
Respawning al último checkpoint	✅
Vigas estáticas/móviles	✅
Piedras agrietadas (se rompen)	✅
Arañas que se adhieren + taps para desprenderse	✅
Partículas de explosión	✅
HUD: altitud, checkpoint, barra, mensajes	✅
Mensajes de aliento (caída / rebote)	✅
Intro pedagógica + pantalla de victoria	✅
Game loop requestAnimationFrame + useRef	✅
El componente es autónomo, responsive y listo para integrarse en una plataforma de videojuegos educativos. Los colores semánticos (dorado/naranja del fénix, verde de resiliencia, púrpura de arañas) facilitan la posterior sustitución por assets reales.

## 📖 Introducción y Mensaje del Fénix

*(Mensaje de bienvenida al nivel 1 de Fortaleza)*

## 💬 Retroalimentación en Caídas y Rebotes Resilientes

*(Lista de mensajes cortos que aparecen cuando el jugador cae o logra el rebote)*

## 🏆 Pantalla de Victoria y Conclusión Ética

*(Texto de reflexión sobre la resiliencia al superar el nivel)*
