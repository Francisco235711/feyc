# Arquitectura del Prototipo: Guerrero y la Linterna (React + Canvas 2D)

## 1. Justificación del Stack

| Opción | Veredicto | Motivo |
|---|---|---|
| `@pixi/react` | Descartada para prototipo | Excelente rendimiento WebGL, pero el pipeline de sombras 2D con raycasting exige escribir shaders/máscaras custom; la capa declarativa de React añade overhead de reconciliación por frame |
| `react-konva` | Descartada | Optimizada para formas estáticas/interactivas, no para cientos de segmentos de raycasting a 60 FPS |
| **Canvas 2D + `requestAnimationFrame` encapsulado en React** | **Elegida** | `globalCompositeOperation` (`destination-out`, `lighter`) resuelve nativamente la mezcla de luz/oscuridad; el raycasting de segmentos es matemática pura sin dependencias; control total del game loop fuera del ciclo de render de React (React solo monta, nunca re-renderiza por frame) |

**Instalación:**

```bash
npm create vite@latest guerrero-linterna -- --template react-ts
cd guerrero-linterna
npm install
# Sin dependencias de juego: colisiones AABB/Círculo y raycasting son custom (~150 líneas).
# Opcional para futuras físicas complejas:
npm install matter-js @types/matter-js
```

**Decisiones clave de arquitectura:**

- **Un solo `<canvas>` por capa** (suelo, entidades, iluminación) apilados con `position: absolute`. La capa de luz es un canvas superior donde se pinta oscuridad total y se "recorta" con `destination-out`.
- **Estado del juego en un `useRef` mutable** (patrón *externally managed store*): React nunca ve las coordenadas por frame; los componentes hijos exponen sus *refs* de entidad y el loop las lee. Esto garantiza 60 FPS sin reconciliación.
- **Raycasting por segmentos:** las paredes son rectángulos → se extraen sus 4 segmentos; para cada borde del cono se lanza un rayo hacia cada vértice (+3 rayos de margen angular) y se calcula la intersección más cercana. Con pocas paredes es trivialmente 60 FPS.
- **Sprites:** el componente `Warrior` carga hojas PNG desde `/public/assets/` con rutas ya preparadas; mientras no existan, dibuja un placeholder geométrico pixelado.

## 2. Estructura de Carpetas

```
src/
├── components/
│   ├── GameRoom.tsx          # Contenedor, game loop, límites, suelo
│   ├── Warrior.tsx           # Jugador: movimiento, estados, sprites
│   ├── FlashlightLighting.tsx# Capa de luz: cono + penumbra + oscuridad
│   └── ShadowBug.tsx         # Enemigos: IA, daño, disipación
├── engine/
│   ├── types.ts              # Entidades compartidas
│   ├── geometry.ts           # Raycast, intersecciones, sector angular
│   └── useGameLoop.ts        # Hook del bucle rAF con delta time
├── hooks/
│   ├── useInput.ts           # Teclado (8 direcciones) + mouse
└── App.tsx
public/assets/
├── caminando/caminando1..8.png
├── escudo/escudo1..8.png
└── caida/caida1..8.png
```

## 3. Código Completo

### `src/engine/types.ts`

```ts
export interface Vec2 { x: number; y: number; }

export interface Wall { x: number; y: number; w: number; h: number; }

export interface WarriorState {
  pos: Vec2;
  vel: Vec2;
  aim: number;            // ángulo de la lámpara (rad)
  facing: number;         // 0..7 para sprites direccionales
  hp: number;
  status: 'idle' | 'walking' | 'falling';
  animTime: number;
  radius: number;
}

export interface Bug {
  id: number;
  pos: Vec2;
  vel: Vec2;
  lightExposure: number;  // 0..1 acumulado bajo el haz
  radius: number;
  alive: boolean;
  wobble: number;
}

export interface GameState {
  warrior: WarriorState;
  bugs: Bug[];
  walls: Wall[];
  mouse: Vec2;
  keys: Set<string>;
  time: number;
  spawnTimer: number;
  nextBugId: number;
  gameOver: boolean;
}
```

### `src/engine/geometry.ts`

```ts
import { Vec2, Wall } from './types';

/** Intersección rayo (origen o, dirección d) contra segmento (a,b). Devuelve t del rayo o Infinity. */
export function raySegment(o: Vec2, d: Vec2, a: Vec2, b: Vec2): number {
  const sX = b.x - a.x, sY = b.y - a.y;
  const den = d.x * sY - d.y * sX;
  if (Math.abs(den) < 1e-9) return Infinity;
  const t = ((a.x - o.x) * sY - (a.y - o.y) * sX) / den;      // distancia along ray
  const u = ((a.x - o.x) * d.y - (a.y - o.y) * d.x) / den;    // posición en el segmento
  return t >= 0 && u >= 0 && u <= 1 ? t : Infinity;
}

/** Raycast contra todas las paredes. Devuelve el punto de impacto más cercano. */
export function castRay(o: Vec2, d: Vec2, walls: Wall[], maxDist: number): { point: Vec2; dist: number } {
  let best = maxDist;
  const segs: [Vec2, Vec2][] = [];
  for (const w of walls) {
    const p1 = { x: w.x, y: w.y }, p2 = { x: w.x + w.w, y: w.y };
    const p3 = { x: w.x + w.w, y: w.y + w.h }, p4 = { x: w.x, y: w.y + w.h };
    segs.push([p1, p2], [p2, p3], [p3, p4], [p4, p1]);
  }
  for (const [a, b] of segs) best = Math.min(best, raySegment(o, d, a, b));
  return { point: { x: o.x + d.x * best, y: o.y + d.y * best }, dist: best };
}

/** ¿Está el punto dentro del sector angular (cono) desde origin? */
export function inCone(origin: Vec2, aim: number, halfFov: number, range: number, p: Vec2): boolean {
  const dx = p.x - origin.x, dy = p.y - origin.y;
  const dist = Math.hypot(dx, dy);
  if (dist > range || dist < 1e-3) return false;
  let diff = Math.atan2(dy, dx) - aim;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) <= halfFov;
}

/** Colisión círculo-rectángulo y resolución por eje (AABB). */
export function resolveCircleWall(pos: Vec2, r: number, w: Wall) {
  const cx = Math.max(w.x, Math.min(pos.x, w.x + w.w));
  const cy = Math.max(w.y, Math.min(pos.y, w.y + w.h));
  const dx = pos.x - cx, dy = pos.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return false;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    pos.x = cx + (dx / d) * r;
    pos.y = cy + (dy / d) * r;
  } else {
    pos.y = w.y - r; // centro dentro del muro: empujar arriba (caso raro)
  }
  return true;
}
```

### `src/hooks/useInput.ts`

```ts
import { useEffect, useRef } from 'react';

export function useInput(keys: Set<string>, mouse: { x: number; y: number }, canvasRef: React.RefObject<HTMLCanvasElement>) {
  useEffect(() => {
    const down = (e: KeyboardEvent) => keys.add(e.code);
    const up = (e: KeyboardEvent) => keys.delete(e.code);
    const move = (e: MouseEvent) => {
      const c = canvasRef.current;
      if (!c) return;
      const r = c.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * c.width;
      mouse.y = ((e.clientY - r.top) / r.height) * c.height;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('mousemove', move);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('mousemove', move);
    };
  }, [keys, mouse, canvasRef]);
}
```

### `src/engine/useGameLoop.ts`

```ts
import { useEffect } from 'react';

/** Bucle rAF estable: el callback muta refs, React no re-renderiza. */
export function useGameLoop(update: (dt: number) => void) {
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30); // clamp anti-spiral
      last = now;
      update(dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [update]);
}
```

### `src/components/Warrior.tsx`

```tsx
import { useEffect, useRef } from 'react';
import { GameState } from '../engine/types';
import { resolveCircleWall } from '../engine/geometry';

const SPEED = 190;           // px/s
const FALL_DURATION = 1.6;   // s de animación de caída
const DIRS = [
  [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1],
]; // facing 0..7: N, NE, E, SE, S, SW, W, NW

/** Carga de hojas de sprites (rutas listas para conectar PNG reales). */
function loadFrames(folder: string, count: number): HTMLImageElement[] {
  return Array.from({ length: count }, (_, i) => {
    const img = new Image();
    img.src = `/assets/${folder}/${folder}${i + 1}.png`; // ej: /assets/caminando/caminando1.png
    return img;
  });
}

export function useWarrior(state: React.MutableRefObject<GameState>) {
  const walkFrames = useRef(loadFrames('caminando', 8));
  const shieldFrames = useRef(loadFrames('escudo', 8));
  const fallFrames = useRef(loadFrames('caida', 8));

  useEffect(() => {
    Object.assign(window as any, { __warriorFrames: { walkFrames, shieldFrames, fallFrames } });
  }, []);

  const update = (dt: number) => {
    const w = state.current.warrior;
    w.animTime += dt;

    if (w.status === 'falling') {
      if (w.animTime > FALL_DURATION) { state.current.gameOver = true; }
      return;
    }

    // Movimiento 8 direcciones
    const k = state.current.keys;
    let vx = 0, vy = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) vy -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) vy += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) vx -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) vx += 1;
    const len = Math.hypot(vx, vy);
    if (len > 0) {
      w.pos.x += (vx / len) * SPEED * dt;
      w.pos.y += (vy / len) * SPEED * dt;
      w.status = 'walking';
      // facing: índice direccional para elegir frame del sprite
      w.facing = DIRS.findIndex(([dx, dy]) => dx === Math.sign(vx) && dy === Math.sign(vy));
      if (w.facing < 0) w.facing = 0;
    } else {
      w.status = 'idle';
    }

    // Lámpara apunta al cursor
    w.aim = Math.atan2(state.current.mouse.y - w.pos.y, state.current.mouse.x - w.pos.x);

    // Colisiones contra muros
    for (const wall of state.current.walls) resolveCircleWall(w.pos, w.radius, wall);
  };

  /** Render del guerrero en el canvas de entidades (placeholder o sprite). */
  const draw = (ctx: CanvasRenderingContext2D) => {
    const w = state.current.warrior;
    const frames = w.status === 'falling' ? fallFrames.current
      : w.status === 'walking' ? walkFrames.current : shieldFrames.current;
    const frameIdx = Math.floor(w.animTime * 10) % 8;
    const img = frames.current?.[frameIdx];

    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, w.pos.x - 16, w.pos.y - 16, 32, 32);
      return;
    }
    // Placeholder pixelado
    ctx.fillStyle = w.status === 'falling' ? '#5a3a3a' : '#c8b48a';
    ctx.fillRect(w.pos.x - 8, w.pos.y - 10, 16, 20);
    ctx.fillStyle = '#7a8ca8'; // escudo en el lado del cursor
    const sx = w.pos.x + Math.cos(w.aim) * 12 - 4;
    const sy = w.pos.y + Math.sin(w.aim) * 12 - 4;
    ctx.fillRect(sx, sy, 8, 8);
  };

  return { update, draw };
}
```

### `src/components/FlashlightLighting.tsx`

```tsx
import { GameState, Vec2 } from '../engine/types';
import { castRay } from '../engine/geometry';

const CONE_HALF_FOV = Math.PI / 5;   // ~36° total
const CONE_RANGE = 260;
const PENUMBRA_RADIUS = 90;          // luz tenue alrededor del guerrero
const AMBIENT_DARKNESS = 0.96;       // oscuridad base (0 = día, 1 = negro total)

/**
 * Capa de iluminación:
 * 1. Rellena todo el canvas con oscuridad casi total.
 * 2. Recorta con 'destination-out' un gradiente radial (penumbra) alrededor del jugador.
 * 3. Recorta el polígono del cono proyectado con raycasting, con gradiente de falloff.
 */
export function drawLighting(ctx: CanvasRenderingContext2D, state: React.MutableRefObject<GameState>) {
  const { warrior: w, walls, mouse } = state.current;
  const canvas = ctx.canvas;

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(2, 2, 8, ${AMBIENT_DARKNESS})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.globalCompositeOperation = 'destination-out';

  // --- 2. Penumbra cercana: gradiente radial (nunca oscuridad total junto al jugador) ---
  const g = ctx.createRadialGradient(w.pos.x, w.pos.y, 0, w.pos.x, w.pos.y, PENUMBRA_RADIUS);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');   // borra 55% de la oscuridad en el centro
  g.addColorStop(1, 'rgba(0,0,0,0)');      // falloff gradual hasta 0
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(w.pos.x, w.pos.y, PENUMBRA_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  // --- 3. Cono principal con raycasting contra muros ---
  const aim = w.aim;
  const rays: { point: Vec2; dist: number; angle: number }[] = [];
  const RAY_COUNT = 48;
  // Ángulos objetivo: vértices de muros cercanos + barrido uniforme del cono
  const targetAngles: number[] = [];
  for (let i = 0; i <= RAY_COUNT; i++) targetAngles.push(aim - CONE_HALF_FOV + (i / RAY_COUNT) * CONE_HALF_FOV * 2);
  for (const wall of walls) {
    for (const [cx, cy] of [[wall.x, wall.y], [wall.x + wall.w, wall.y], [wall.x +

---
*This answer is long, so it stops here. Tap **Continue** or type "continue" to get the rest.*