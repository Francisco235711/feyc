Clase Butterfly — Mariposa flotante del Bosque
A continuación tienes una implementación limpia y reutilizable de la clase. Está pensada para integrarse en un motor 2D tipo pygame, phaser o cualquier loop que llame a update(dt) y draw() por frame. La adapto a Python con Pygame , pero la lógica es portable.

Concepto
La mariposa flota con un movimiento senoidal suave (efecto aleteo).
Si la distancia al jugador es menor a 150 px , ejerce una fuerza de atracción en el eje Y sobre el jugador.
La fuerza es suave (pequeña magnitud) y decae con la distancia, para que el jugador deba corregir manualmente y evitar los árboles.
La fuerza usada es proporcional a:

F
y
=
k
⋅
(
y
b
−
y
p
)
d
⋅
(
1
−
d
R
)
F 
y
​
 =k⋅ 
d
(y 
b
​
 −y 
p
​
 )
​
 ⋅(1− 
R
d
​
 )

donde 
d
d es la distancia jugador-mariposa, 
R
=
150
R=150 y 
k
k es una constante pequeña.

Código
python
Copy
Integración esperada con el jugador
Tu clase Player debe exponer al menos x, y y vy (velocidad vertical), porque la mariposa modifica la velocidad, no la posición directamente. Esto permite que el jugador sienta una inercia que tiene que contrarrestar:

python
Copy
class Player:
    def __init__(self, x, y):
        self.x, self.y = x, y
        self.vx, self.vy = 0.0, 0.0

    def update(self, dt, input_y):
        # input_y ∈ [-1, 1] desde el teclado
        self.vy += input_y * 600 * dt          # control del jugador
        self.vy *= 0.90                         # amortiguación (movimientos suaves)
        self.y  += self.vy * dt
Uso en el loop principal
python
Copy
butterflies = [Butterfly(random.randint(200, 800),
                         random.randint(100, 500)) for _ in range(8)]

while running:
    dt = clock.tick(60) / 1000.0
    player.update(dt, input_y)
    for b in butterflies:
        b.update(dt, player)
    # ... colisiones con árboles, render, etc.
Parámetros recomendados para ajustar la dificultad
Parámetro	Efecto	Valor sugerido
INFLUENCE_RADIUS	Qué tan cerca debe estar para afectar	120–180 px
PULL_STRENGTH	Qué tan fuerte desvía	30–60
Amortiguación vy *= 0.90	Suavidad del control	0.85–0.95
Con estos valores, la mariposa no empuja violentamente al jugador, sino que crea una desviación sutil que el jugador siente como una corriente — perfecta para un nivel de bosque donde los árboles castigan los movimientos bruscos.




Crea un componente funcional de React llamado Templanza3.jsx. El componente debe usar un canvas de HTML5 y los hooks useRef, useEffect y useState. Lógica del Juego: Es un side-scroller donde un personaje avanza automáticamente. El usuario controla la posición vertical (Y) con el mouse o touch. Mecánica de Suavidad (JSX): Implementa un detector que calcule la velocidad de movimiento del mouse. Si la velocidad ($\Delta y / \Delta t$) supera los 1.5 pixeles por milisegundo, reduce un estado llamado serenidad. Obstáculos: Genera de forma procedural árboles y ramas que se muevan de derecha a izquierda. IMPORTANTE: No proporciones código en Python ni Pygame; el código debe ser JavaScript (ES6+) con JSX listo para ser usado en un proyecto de Vite/React."


Claude Opus 4.7
Premium
Thought for 45s
Aquí tienes un componente React funcional (Templanza3.jsx) listo para usar en un proyecto Vite/React. Usa canvas y los hooks useRef, useEffect y useState. Comentarios en español para explicar la lógica.

Copia este archivo tal cual en tu proyecto:

jsx
Copy
import React, { useRef, useEffect, useState } from "react";

/**
 * Templanza3.jsx
 *
 * Side-scroller simple con canvas:
 * - El personaje avanza automáticamente (en realidad el mundo se mueve a la izquierda).
 * - El usuario controla la Y del personaje con mouse / touch (pointer).
 * - Detector de "suavidad": si la velocidad vertical del pointer (Δy/Δt) > 1.5 px/ms,
 *   se reduce el estado `serenidad`.
 * - Obstáculos (árboles y ramas) generados proceduralmente que se mueven de derecha a izquierda.
 *
 * Notas:
 * - No usa librerías externas.
 * - Mantiene casi toda la mutabilidad en refs para minimizar renders; solo `serenidad`
 *   es un state (para que React re-renderice la UI cuando cambie).
 */

export default function Templanza3() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);

  // jugador y objetivo de Y (target controlado por pointer)
  const playerRef = useRef({ x: 120, y: 200, radius: 12 });
  const targetYRef = useRef(playerRef.current.y);

  // obstaculos
  const obstaclesRef = useRef([]); // cada obstáculo: { type: 'tree'|'branch', x, ... }
  const spawnAccumulatorRef = useRef(0);
  const nextSpawnRef = useRef(randomBetween(700, 1400)); // ms

  // tamaño canvas
  const sizeRef = useRef({ w: 800, h: 450 });

  // loop
  const animRef = useRef(null);
  const lastTimeRef = useRef(null);

  // pointer speed detector
  const lastPointerRef = useRef({ y: null, t: null });
  const lastSerenidadHitRef = useRef(0);

  // serenidad (estado visible)
  const [serenidad, setSerenidad] = useState(100);

  // settings
  const SPEED_THRESHOLD = 1.5; // px / ms -> si se supera reduce serenidad
  const SERENIDAD_REDUCTION = 8;
  const SERENIDAD_COOLDOWN = 500; // ms entre reducciones
  const BASE_SCROLL_SPEED = 200; // px/s del mundo (obstáculos se desplazan a la izquierda)

  // --- utilidad ---
  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }
  function randomBetween(a, b) {
    return a + Math.random() * (b - a);
  }

  // Ajusta canvas a contenedor (hi-dpi friendly)
  function fitCanvasToContainer() {
    const canvas = canvasRef.current;
    const container = containerRef.current || canvas.parentElement;
    if (!canvas || !container) return;
    const w = Math.max(300, container.clientWidth);
    const h = Math.max(240, container.clientHeight || 450);
    const ratio = window.devicePixelRatio || 1;

    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    canvas.width = Math.floor(w * ratio);
    canvas.height = Math.floor(h * ratio);

    const ctx = canvas.getContext("2d");
    // Set transform so we can keep drawing using CSS pixels
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctxRef.current = ctx;

    sizeRef.current.w = w;
    sizeRef.current.h = h;

    // Keep player y in bounds
    playerRef.current.y = clamp(playerRef.current.y, 20, h - 20);
    targetYRef.current = clamp(targetYRef.current, 20, h - 20);
  }

  // --- spawn obstáculo procedural ---
  function spawnObstacle() {
    const { w, h } = sizeRef.current;
    const type = Math.random() < 0.6 ? "tree" : "branch"; // más árboles
    const baseX = w + 80;

    if (type === "tree") {
      const trunkW = Math.round(randomBetween(18, 36));
      const trunkH = Math.round(randomBetween(120, Math.max(140, h * 0.6)));
      const foliageRadius = Math.round(trunkH * 0.45 + randomBetween(-10, 30));
      const colorLeaves = `hsl(${randomBetween(90, 140)}, 35%, ${randomBetween(30, 55)}%)`;
      const colorTrunk = `hsl(${randomBetween(20, 30)}, 40%, ${randomBetween(18, 28)}%)`;
      obstaclesRef.current.push({
        type: "tree",
        x: baseX,
        trunkW,
        trunkH,
        foliageRadius,
        colorLeaves,
        colorTrunk,
        passed: false,
      });
    } else {
      // branch
      const length = Math.round(randomBetween(60, 170));
      const thickness = Math.round(randomBetween(8, 16));
      const y = Math.round(randomBetween(80, h - 120));
      const color = `hsl(${randomBetween(20, 30)}, 40%, ${randomBetween(18, 28)}%)`;
      obstaclesRef.current.push({
        type: "branch",
        x: baseX,
        y,
        length,
        thickness,
        color,
        passed: false,
      });
    }
  }

  // --- pointer move handler (mouse / touch / pen unified by pointer events) ---
  function handlePointerMove(e) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const y = clamp(e.clientY - rect.top, 0, sizeRef.current.h);

    const now = performance.now();
    const last = lastPointerRef.current;

    if (last.y !== null && last.t !== null) {
      const dy = y - last.y;
      const dt = now - last.t; // ms
      if (dt > 0) {
        const speed = Math.abs(dy) / dt; // px / ms
        if (speed > SPEED_THRESHOLD) {
          if (now - lastSerenidadHitRef.current > SERENIDAD_COOLDOWN) {
            setSerenidad((s) => clamp(s - SERENIDAD_REDUCTION, 0, 100));
            lastSerenidadHitRef.current = now;
          }
        }
      }
    }

    lastPointerRef.current = { y, t: now };
    targetYRef.current = y;
  }

  // --- main update & draw loop ---
  useEffect(() => {
    let mounted = true;
    const canvas = canvasRef.current;
    if (!canvas) return;

    fitCanvasToContainer();

    function updateAndDraw(time) {
      if (!mounted) return;
      if (!lastTimeRef.current) lastTimeRef.current = time;
      const dt = Math.min(0.05, (time - lastTimeRef.current) / 1000); // clamp dt a 50ms
      lastTimeRef.current = time;

      const ctx = ctxRef.current;
      const { w, h } = sizeRef.current;

      // --- update player (suavizado) ---
      const player = playerRef.current;
      const targetY = targetYRef.current;
      // Suavizado tipo "lerp" con coef dependiente de dt
      const smoothing = 8; // mayor -> respuesta más rápida
      player.y += (targetY - player.y) * clamp(smoothing * dt, 0, 1);
      player.y = clamp(player.y, player.radius, h - player.radius);

      // --- spawn obstaculos ---
      spawnAccumulatorRef.current += dt * 1000;
      if (spawnAccumulatorRef.current >= nextSpawnRef.current) {
        spawnObstacle();
        spawnAccumulatorRef.current = 0;
        nextSpawnRef.current = randomBetween(700, 1500);
      }

      // --- update obstacles (mover a la izquierda) ---
      const speedModifier = 1 + Math.max(0, (100 - serenidad) / 300); // si baja serenidad, ligera aceleración
      const scrollSpeed = BASE_SCROLL_SPEED * speedModifier;
      const obs = obstaclesRef.current;
      for (let i = obs.length - 1; i >= 0; i--) {
        obs[i].x -= scrollSpeed * dt;
        // eliminar fuera de pantalla
        if (obs[i].x + 300 < -100) {
          obs.splice(i, 1);
        }
      }

      // --- dibujado ---
      // Fondo simple
      ctx.clearRect(0, 0, w, h);
      // cielo
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#8cd0ff");
      g.addColorStop(0.6, "#bfefff");
      g.addColorStop(1, "#d7f7ff");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // suelo
      ctx.fillStyle = "#2e8b57";
      const groundH = Math.max(40, h * 0.08);
      ctx.fillRect(0, h - groundH, w, groundH);

      // dibujar obstáculos (árboles y ramas)
      for (let o of obs) {
        if (o.type === "tree") {
          // tronco
          const trunkX = o.x;
          const trunkY = h - groundH - o.trunkH;
          ctx.fillStyle = o.colorTrunk;
          ctx.fillRect(trunkX, trunkY, o.trunkW, o.trunkH);

          // follaje: varios círculos
          ctx.fillStyle = o.colorLeaves;
          const cx = trunkX + o.trunkW / 2;
          const cy = trunkY - o.foliageRadius * 0.2;
          // varias bolitas para dar forma de arbusto
          ctx.beginPath();
          ctx.arc(cx, cy, o.foliageRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(cx - o.foliageRadius * 0.6, cy + 6, o.foliageRadius * 0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(cx + o.foliageRadius * 0.6, cy + 8, o.foliageRadius * 0.65, 0, Math.PI * 2);
          ctx.fill();
        } else if (o.type === "branch") {
          ctx.fillStyle = o.color;
          const by = o.y;
          const bx = o.x;
          // rama principal
          ctx.fillRect(bx, by - o.thickness / 2, o.length, o.thickness);
          // pequeña unión al tronco virtual
          ctx.beginPath();
          ctx.fillStyle = "#2b2b2b20";
          ctx.ellipse(bx + 6, by, o.thickness * 0.9, o.thickness * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // dibujar jugador (círculo simple con "ala" para efecto)
      ctx.save();
      ctx.translate(player.x, player.y);

      // sombra
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.beginPath();
      ctx.ellipse(6, 14, player.radius * 0.9, player.radius * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // cuerpo
      ctx.fillStyle = "#FFD166";
      ctx.beginPath();
      ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
      ctx.fill();

      // ala (sutil)
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.beginPath();
      ctx.ellipse(-8, -6, player.radius * 0.9, player.radius * 0.55, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // UI: serenidad barra
      const pad = 12;
      const barW = 160;
      const barH = 12;
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(pad - 3, pad - 3, barW + 6, barH + 6);
      // fondo barra
      ctx.fillStyle = "#333";
      ctx.fillRect(pad, pad, barW, barH);
      // nivel
      const perc = serenidad / 100;
      const grad = ctx.createLinearGradient(pad, pad, pad + barW, pad);
      grad.addColorStop(0, "#2ee6b6");
      grad.addColorStop(1, "#2ec0ff");
      ctx.fillStyle = grad;
      ctx.fillRect(pad, pad, barW * perc, barH);

      // texto
      ctx.fillStyle = "#fff";
      ctx.font = "12px sans-serif";
      ctx.textBaseline = "middle";
      ctx.fillText("Serenidad", pad + barW + 10, pad + barH / 2);

      // small hint
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = "11px sans-serif";
      ctx.fillText(
        "Controla la altura con el mouse / touch. Evita movimientos bruscos.",
        12,
        h - 18
      );

      // siguiente frame
      animRef.current = requestAnimationFrame(updateAndDraw);
    }

    // start loop
    animRef.current = requestAnimationFrame(updateAndDraw);

    // cleanup
    return () => {
      mounted = false;
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serenidad]); // serenidad en deps solo para usar su valor en speedModifier en el loop

  // --- set up event listeners y resize ---
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;

    if (!canvas) return;

    fitCanvasToContainer();

    // pointer events (mouse + touch)
    canvas.addEventListener("pointermove", handlePointerMove);
    // también queremos capturar toques, pointermove cubre touch si el navegador soporta pointer events
    // en caso que no, añadir touchmove:
    canvas.addEventListener("touchmove", (ev) => {
      // touchmove puede dispararse con varios touches; tomamos el primero
      if (!ev.touches || ev.touches.length === 0) return;
      const touch = ev.touches[0];
      // crear evento-like con clientY para reusar handler
      handlePointerMove({ clientY: touch.clientY });
    }, { passive: true });

    // resize
    function onResize() {
      fitCanvasToContainer();
    }
    window.addEventListener("resize", onResize);

    return () => {
      canvas.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("resize", onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // una vez al montar

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: "500px",
        maxWidth: "1200px",
        margin: "0 auto",
        position: "relative",
        userSelect: "none",
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          background: "#88d0ff",
          touchAction: "none", // evitar scroll en touch vertical dentro del canvas
        }}
      />
      {/* Pequeña UI HTML superpuesta (opcional). Serenidad también se pinta en canvas. */}
      <div
        style={{
          position: "absolute",
          left: 12,
          top: 8,
          color: "#fff",
          fontFamily: "sans-serif",
          fontSize: 13,
          textShadow: "0 1px 2px rgba(0,0,0,0.6)",
          pointerEvents: "none",
        }}
      >
        Serenidad: <strong>{serenidad}</strong>
      </div>
    </div>
  );
}
Notas / recomendaciones:

Ajusta constantes (BASE_SCROLL_SPEED, SPEED_THRESHOLD, SERENIDAD_REDUCTION, smoothing) para afinar la sensación del control y la penalización.
La detección de velocidad usa px/ms (tal y como pediste). Si deseas un umbral más estricto/relajado, modifica SPEED_THRESHOLD.
Para integrarlo en tu juego puedes añadir detección de colisión entre player y obstáculos y reducir serenidad o vida al chocar.
El componente usa pointer events; si prefieres separar mouse/touch puedes adaptar los handlers.