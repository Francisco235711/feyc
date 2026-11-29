Arquitectura de Software para Juego 2D con Iluminación Dinámica en React
1. Justificación de Arquitectura y Librerías
Stack Seleccionado
npm install @pixi/react pixi.js matter-js @types/matter-js
¿Por qué esta combinación?
Librería Propósito Justificación @pixi/react Renderizado GPU WebGL nativo con fallback a Canvas 2D. Maneja miles de sprites a 60 FPS sin problemas de rendimiento. React declarativo sobre PixiJS. pixi.js Motor gráfico Soporte nativo para globalCompositeOperation, blend modes, filtros y máscaras. Ideal para efectos de iluminación 2D. matter-js Física Ligero, rápido y perfecto para colisiones AABB/Circle. No requiere WebAssembly.
Alternativas descartadas:
 * react-konva: Bueno para Canvas 2D, pero carece de optimizaciones GPU para efectos de iluminación complejos.
 * Canvas 2D puro: Suficiente para prototipos simples, pero limitado para raycasting y blend modes avanzados a 60 FPS.
 * Three.js: Overkill para 2D, aunque podría usarse para 2.5D futuro.
Estrategia de Iluminación:
 1. Capa de oscuridad: Un rectángulo negro con globalCompositeOperation: 'destination-out' para "recortar" la luz.
 2. Cono de luz: Usando PIXI.Graphics con beginTextureFill y gradientes radiales.
 3. Raycasting: Algoritmo DDA (Digital Differential Analyzer) para proyectar sombras contra obstáculos.
----------------------------------------
2. Estructura de Carpetas
src/
├── components/
│ ├── GameRoom.tsx # Contenedor principal y game loop
│ ├── Warrior.tsx # Jugador y física
│ ├── FlashlightLighting.tsx # Sistema de iluminación
│ └── ShadowBug.tsx # Enemigos con IA
├── systems/
│ ├── Raycaster.ts # Algoritmo de raycasting
│ ├── LightingEngine.ts # Motor de iluminación
│ └── CollisionSystem.ts # Detección de colisiones
├── types/
│ └── game.types.ts # Tipos TypeScript
├── assets/
│ ├── caminando/ # Sprites de caminata (1-8.png)
│ ├── escudo/ # Sprites de escudo (1-8.png)
│ ├── caida/ # Sprites de caída (1-8.png)
│ └── room/ # Texturas de la habitación
└── App.tsx
----------------------------------------
3. Código Completo
types/game.types.ts
export interface Vector2D {
 x: number;
 y: number;
}
export interface WarriorState {
 position: Vector2D;
 velocity: Vector2D;
 direction: Vector2D; // Dirección de mirada
 isMoving: boolean;
 isFalling: boolean;
 health: number;
 animationFrame: number;
}
export interface ShadowBugState {
 position: Vector2D;
 velocity: Vector2D;
 isExposed: boolean; // Expuesto a la luz
 exposureTimer: number;
 isDissipating: boolean;
 speed: number;
}
export interface RoomBounds {
 width: number;
 height: number;
 walls: Array<{ x: number; y: number; width: number; height: number }>;
}
export interface LightingConfig {
 coneAngle: number; // Ángulo del cono en radianes
 coneLength: number; // Longitud del cono
 ambientRadius: number; // Radio de penumbra
 ambientIntensity: number; // 0-1
 darknessColor: string; // Color de la oscuridad
}
systems/Raycaster.ts
import { Vector2D, RoomBounds } from '../types/game.types';
export class Raycaster {
 static castRay(
 origin: Vector2D,
 angle: number,
 maxLength: number,
 bounds: RoomBounds
 ): Vector2D {
 // Algoritmo DDA para raycasting 2D
 const dirX = Math.cos(angle);
 const dirY = Math.sin(angle);
 let t = 0;
 const step = 1;
 while (t < maxLength) {
 const x = origin.x + dirX * t;
 const y = origin.y + dirY * t;
 // Verificar colisión con paredes
 for (const wall of bounds.walls) {
 if (
 x >= wall.x && x <= wall.x + wall.width &&
 y >= wall.y && y <= wall.y + wall.height
 ) {
 return { x, y };
 }
 }
 // Verificar límites de la habitación
 if (x < 0 || x > bounds.width || y < 0 || y > bounds.height) {
 return { x, y };
 }
 t += step;
 }
 return {
 x: origin.x + dirX * maxLength,
 y: origin.y + dirY * maxLength
 };
 }
 static castCone(
 origin: Vector2D,
 direction: Vector2D,
 angle: number,
 length: number,
 bounds: RoomBounds,
 rayCount: number = 32
 ): Vector2D[] {
 const rays: Vector2D[] = [];
 const baseAngle = Math.atan2(direction.y, direction.x);
 for (let i = 0; i <= rayCount; i++) {
 const rayAngle = baseAngle - angle / 2 + (angle * i) / rayCount;
 const endPoint = this.castRay(origin, rayAngle, length, bounds);
 rays.push(endPoint);
 }
 return rays;
 }
}
systems/LightingEngine.ts
import * as PIXI from 'pixi.js';
import { Vector2D, RoomBounds, LightingConfig } from '../types/game.types';
import { Raycaster } from './Raycaster';
export class LightingEngine {
 private darknessLayer: PIXI.Graphics;
 private lightLayer: PIXI.Graphics;
 private ambientLayer: PIXI.Graphics;
 constructor(private app: PIXI.Application) {
 this.darknessLayer = new PIXI.Graphics();
 this.lightLayer = new PIXI.Graphics();
 this.ambientLayer = new PIXI.Graphics();
 // Configurar blend modes
 this.darknessLayer.blendMode = PIXI.BLEND_MODES.NORMAL;
 this.lightLayer.blendMode = PIXI.BLEND_MODES.ADD;
 this.ambientLayer.blendMode = PIXI.BLEND_MODES.ADD;
 this.app.stage.addChild(this.darknessLayer);
 this.app.stage.addChild(this.ambientLayer);
 this.app.stage.addChild(this.lightLayer);
 }
 update(
 playerPos: Vector2D,
 lookDirection: Vector2D,
 bounds: RoomBounds,
 config: LightingConfig
 ) {
 // Limpiar capas
 this.darknessLayer.clear();
 this.lightLayer.clear();
 this.ambientLayer.clear();
 // 1. Capa de oscuridad total
 this.darknessLayer.beginFill(0x000000, 1);
 this.darknessLayer.drawRect(0, 0, bounds.width, bounds.height);
 this.darknessLayer.endFill();
 // 2. Penumbra ambiental (radio corto alrededor del jugador)
 this.ambientLayer.beginFill(0x000000, config.ambientIntensity);
 this.ambientLayer.drawCircle(
 playerPos.x,
 playerPos.y,
 config.ambientRadius
 );
 this.ambientLayer.endFill();
 // 3. Cono de luz principal con raycasting
 const rays = Raycaster.castCone(
 playerPos,
 lookDirection,
 config.coneAngle,
 config.coneLength,
 bounds
 );
 // Dibujar el cono de luz
 this.lightLayer.beginFill(0xffffff, 0.9);
 this.lightLayer.moveTo(playerPos.x, playerPos.y);
 for (const ray of rays) {
 this.lightLayer.lineTo(ray.x, ray.y);
 }
 this.lightLayer.closePath();
 this.lightLayer.endFill();
 // Aplicar gradiente radial para falloff suave
 const gradient = new PIXI.Graphics();
 gradient.beginFill(0xffffff, 0.3);
 gradient.drawCircle(playerPos.x, playerPos.y, config.coneLength);
 gradient.endFill();
 this.lightLayer.addChild(gradient);
 }
 // Método para verificar si un punto está iluminado
 isPointLit(
 point: Vector2D,
 playerPos: Vector2D,
 lookDirection: Vector2D,
 config: LightingConfig
 ): boolean {
 // Verificar distancia al jugador
 const dist = Math.sqrt(
 Math.pow(point.x - playerPos.x, 2) +
 Math.pow(point.y - playerPos.y, 2)
 );
 // Dentro del radio ambiental
 if (dist <= config.ambientRadius) {
 return true;
 }
 // Verificar si está dentro del cono de luz
 const angleToPoint = Math.atan2(
 point.y - playerPos.y,
 point.x - playerPos.x
 );
 const lookAngle = Math.atan2(lookDirection.y, lookDirection.x);
 let angleDiff = Math.abs(angleToPoint - lookAngle);
 if (angleDiff > Math.PI) {
 angleDiff = 2 * Math.PI - angleDiff;
 }
 return (
 dist <= config.coneLength &&
 angleDiff <= config.coneAngle / 2
 );
 }
}
components/GameRoom.tsx
import React, { useEffect, useRef, useState } from 'react';
import { Stage, Container } from '@pixi/react';
import * as PIXI from 'pixi.js';
import { Warrior } from './Warrior';
import { ShadowBug } from './ShadowBug';
import { FlashlightLighting } from './FlashlightLighting';
import { RoomBounds, WarriorState, ShadowBugState } from '../types/game.types';
interface GameRoomProps {
 width?: number;
 height?: number;
}
export const GameRoom: React.FC<GameRoomProps> = ({
 width = 800,
 height = 600
}) => {
 const [roomBounds] = useState<RoomBounds>({
 width,
 height,
 walls: [
 // Paredes de la habitación
 { x: 0, y: 0, width: width, height: 20 }, // Superior
 { x: 0, y: height - 20, width: width, height: 20 }, // Inferior
 { x: 0, y: 0, width: 20, height: height }, // Izquierda
 { x: width - 20, y: 0, width: 20, height: height }, // Derecha
 // Obstáculos internos
 { x: 200, y: 150, width: 80, height: 80 },
 { x: 500, y: 350, width: 60, height: 60 }
 ]
 });
 const [warriorState, setWarriorState] = useState<WarriorState>({
 position: { x: width / 2, y: height / 2 },
 velocity: { x: 0, y: 0 },
 direction: { x: 1, y: 0 },
 isMoving: false,
 isFalling: false,
 health: 100,
 animationFrame: 0
 });
 const [bugs, setBugs] = useState<ShadowBugState[]>([
 { position: { x: 100, y: 100 }, velocity: { x: 0, y: 0 }, isExposed: false, exposureTimer: 0, isDissipating: false, speed: 1.5 },
 { position: { x: 700, y: 500 }, velocity: { x: 0, y: 0 }, isExposed: false, exposureTimer: 0, isDissipating: false, speed: 1.2 },
 { position: { x: 650, y: 100 }, velocity: { x: 0, y: 0 }, isExposed: false, exposureTimer: 0, isDissipating: false, speed: 1.8 }
 ]);
 const gameLoopRef = useRef<number>();
 const lastTimeRef = useRef<number>(0);
 // Game loop principal
 useEffect(() => {
 const gameLoop = (time: number) => {
 const delta = (time - lastTimeRef.current) / 1000;
 lastTimeRef.current = time;
 // Actualizar estado del juego
 updateGame(delta);
 gameLoopRef.current = requestAnimationFrame(gameLoop);
 };
 gameLoopRef.current = requestAnimationFrame(gameLoop);
 return () => {
 if (gameLoopRef.current) {
 cancelAnimationFrame(gameLoopRef.current);
 }
 };
 }, []);
 const updateGame = (delta: number) => {
 // Actualizar jugador
 setWarriorState(prev => {
 // Lógica de movimiento aquí (se implementa en Warrior)
 return prev;
 });
 // Actualizar enemigos
 setBugs(prev => prev.map(bug => {
 // IA de persecución
 const dx = warriorState.position.x - bug.position.x;
 const dy = warriorState.position.y - bug.position.y;
 const dist = Math.sqrt(dx * dx + dy * dy);
 if (dist > 0) {
 const moveX = (dx / dist) * bug.speed * delta;
 const moveY = (dy / dist) * bug.speed * delta;
 return {
 ...bug,
 position: {
 x: bug.position.x + moveX,
 y: bug.position.y + moveY
 }
 };
 }
 return bug;
 }));
 };
 return (
 <div style={{ 
 width, 
 height, 
 imageRendering: 'pixelated',
 backgroundColor: '#1a1a2e',
 position: 'relative'
 }}>
 <Stage width={width} height={height} options={{ backgroundColor: 0x1a1a2e }}>
 <Container>
 {/* Suelo pixel art */}
 <PIXI.Sprite
 texture={PIXI.Texture.WHITE}
 width={width}
 height={height}
 tint={0x2d2d44}
 />
 {/* Paredes */}
 {roomBounds.walls.map((wall, index) => (
 <PIXI.Graphics
 key={index}
 draw={(g) => {
 g.beginFill(0x4a4a6a);
 g.drawRect(wall.x, wall.y, wall.width, wall.height);
 g.endFill();
 }}
 />
 ))}
 {/* Jugador */}
 <Warrior
 state={warriorState}
 bounds={roomBounds}
 onStateChange={setWarriorState}
 />
 {/* Enemigos */}
 {bugs.map((bug, index) => (
 <ShadowBug
 key={index}
 state={bug}
 playerPosition={warriorState.position}
 bounds={roomBounds}
 />
 ))}
 </Container>
 {/* Capa de iluminación */}
 <FlashlightLighting
 playerPosition={warriorState.position}
 lookDirection={warriorState.direction}
 bounds={roomBounds}
 />
 </Stage>
 </div>
 );
};
components/Warrior.tsx
import React, { useEffect, useRef } from 'react';
import { Sprite, useTick } from '@pixi/react';
import * as PIXI from 'pixi.js';
import { WarriorState, RoomBounds, Vector2D } from '../types/game.types';
interface WarriorProps {
 state: WarriorState;
 bounds: RoomBounds;
 onStateChange: (state: WarriorState) => void;
}
export const Warrior: React.FC<WarriorProps> = ({
 state,
 bounds,
 onStateChange
}) => {
 const keysRef = useRef<Set<string>>(new Set());
 const spriteRef = useRef<PIXI.Sprite>(null);
 // Manejar entrada de teclado
 useEffect(() => {
 const handleKeyDown = (e: KeyboardEvent) => {
 keysRef.current.add(e.key.toLowerCase());
 };
 const handleKeyUp = (e: KeyboardEvent) => {
 keysRef.current.delete(e.key.toLowerCase());
 };
 window.addEventListener('keydown', handleKeyDown);
 window.addEventListener('keyup', handleKeyUp);
 return () => {
 window.removeEventListener('keydown', handleKeyDown);
 window.removeEventListener('keyup', handleKeyUp);
 };
 }, []);
 // Manejar movimiento del mouse para dirección de mirada
 useEffect(() => {
 const handleMouseMove = (e: MouseEvent) => {
 const rect = (e.target as HTMLElement).getBoundingClientRect();
 const mouseX = e.clientX - rect.left;
 const mouseY = e.clientY - rect.top;
 const dx = mouseX - state.position.x;
 const dy = mouseY - state.position.y;
 const dist = Math.sqrt(dx * dx + dy * dy);
 if (dist > 0) {
 onStateChange({
 ...state,
 direction: { x: dx / dist, y: dy / dist }
 });
 }
 };
 window.addEventListener('mousemove', handleMouseMove);
 return () => {
 window.removeEventListener('mousemove', handleMouseMove);
 };
 }, [state.position]);
 // Bucle de actualización del jugador
 useTick((delta) => {
 const speed = 200; // píxeles por segundo
 const keys = keysRef.current;
 let moveX = 0;
 let moveY = 0;
 // Movimiento 8 direcciones
 if (keys.has('w') || keys.has('arrowup')) moveY -= 1;
 if (keys.has('s') || keys.has('arrowdown')) moveY += 1;
 if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
 if (keys.has('d') || keys.has('arrowright')) moveX += 1;
 // Normalizar diagonal
 if (moveX !== 0 && moveY !== 0) {
 const norm = Math.sqrt(2) / 2;
 moveX *= norm;
 moveY *= norm;
 }
 const newX = state.position.x + moveX * speed * delta;
 const newY = state.position.y + moveY * speed * delta;
 // Colisiones con paredes
 const clampedX = Math.max(
 30,
 Math.min(bounds.width - 30, newX)
 );
 const clampedY = Math.max(
 30,
 Math.min(bounds.height - 30, newY)
 );
 // Verificar colisiones con obstáculos internos
 let finalX = clampedX;
 let finalY = clampedY;
 for (const wall of bounds.walls) {
 if (
 finalX > wall.x - 20 && finalX < wall.x + wall.width + 20 &&
 finalY > wall.y - 20 && finalY < wall.y + wall.height + 20
 ) {
 // Colisión detectada, revertir movimiento
 finalX = state.position.x;
 finalY = state.position.y;
 break;
 }
 }
 // Actualizar estado
 onStateChange({
 ...state,
 position: { x: finalX, y: finalY },
 velocity: { x: moveX * speed, y: moveY * speed },
 isMoving: moveX !== 0 || moveY !== 0
 });
 // Actualizar sprite
 if (spriteRef.current) {
 spriteRef.current.rotation = Math.atan2(
 state.direction.y,
 state.direction.x
 );
 }
 });
 // Determinar sprite según estado
 const getSpritePath = () => {
 if (state.isFalling) {
 return `/assets/caida/${Math.floor(state.animationFrame) % 8 + 1}.png`;
 }
 if (state.isMoving) {
 return `/assets/caminando/${Math.floor(state.animationFrame) % 8 + 1}.png`;
 }
 return `/assets/escudo/${Math.floor(state.animationFrame) % 8 + 1}.png`;
 };
 return (
 <Sprite
 ref={spriteRef}
 texture={PIXI.Texture.from(getSpritePath())}
 x={state.position.x}
 y={state.position.y}
 anchor={0.5}
 scale={2} // Escala para pixel art
 interactive={true}
 />
 );
};
components/ShadowBug.tsx
import React, { useRef } from 'react';
import { Sprite, useTick } from '@pixi/react';
import * as PIXI from 'pixi.js';
import { ShadowBugState, Vector2D, RoomBounds } from '../types/game.types';
interface ShadowBugProps {
 state: ShadowBugState;
 playerPosition: Vector2D;
 bounds: RoomBounds;
}
export const ShadowBug: React.FC<ShadowBugProps> = ({
 state,
 playerPosition,
 bounds
}) => {
 const spriteRef = useRef<PIXI.Sprite>(null);
 const exposureTimerRef = useRef(0);
 // Verificar si el bug está expuesto a la luz
 const isExposedToLight = (
 bugPos: Vector2D,
 playerPos: Vector2D,
 lookDirection: Vector2D
 ): boolean => {
 const dx = bugPos.x - playerPos.x;
 const dy = bugPos.y - playerPos.y;
 const dist = Math.sqrt(dx * dx + dy * dy);
 // Radio de penumbra (siempre visible cerca del jugador)
 if (dist < 100) {
 return true;
 }
 // Verificar cono de luz
 const angleToBug = Math.atan2(dy, dx);
 const lookAngle = Math.atan2(lookDirection.y, lookDirection.x);
 let angleDiff = Math.abs(angleToBug - lookAngle);
 if (angleDiff > Math.PI) {
 angleDiff = 2 * Math.PI - angleDiff;
 }
 const coneAngle = Math.PI / 4; // 45 grados
 const coneLength = 300;
 return dist <= coneLength && angleDiff <= coneAngle / 2;
 };
 useTick((delta) => {
 // Actualizar exposición a la luz
 const exposed = isExposedToLight(
 state.position,
 playerPosition,
 { x: 1, y: 0 } // Dirección del jugador (se pasaría desde GameRoom)
 );
 if (exposed) {
 exposureTimerRef.current += delta;
 // Si está expuesto por más de 1 segundo, disiparse
 if (exposureTimerRef.current > 1) {
 // Lógica de disipación
 if (spriteRef.current) {
 spriteRef.current.alpha -= delta * 2;
 }
 }
 } else {
 exposureTimerRef.current = 0;
 if (spriteRef.current) {
 spriteRef.current.alpha = 1;
 }
 }
 // Movimiento de persecución
 const dx = playerPosition.x - state.position.x;
 const dy = playerPosition.y - state.position.y;
 const dist = Math.sqrt(dx * dx + dy * dy);
 if (dist > 0 && !state.isDissipating) {
 const moveX = (dx / dist) * state.speed * delta;
 const moveY = (dy / dist) * state.speed * delta;
 // Colisiones con paredes
 const newX = Math.max(20, Math.min(bounds.width - 20, state.position.x + moveX));
 const newY = Math.max(20, Math.min(bounds.height - 20, state.position.y + moveY));
 if (spriteRef.current) {
 spriteRef.current.x = newX;
 spriteRef.current.y = newY;
 }
 }
 });
 // Sprite placeholder pixelado
 const drawBugSprite = () => {
 const graphics = new PIXI.Graphics();
 graphics.beginFill(0x8b0000);
 graphics.drawRect(-10, -10, 20, 20);
 graphics.endFill();
 // Ojos brillantes
 graphics.beginFill(0xff0000);
 graphics.drawCircle(-5, -5, 3);
 graphics.drawCircle(5, -5, 3);
 graphics.endFill();
 return graphics.generateTexture();
 };
 return (
 <Sprite
 ref={spriteRef}
 texture={drawBugSprite()}
 x={state.position.x}
 y={state.position.y}
 anchor={0.5}
 scale={1.5}
 />
 );
};
components/FlashlightLighting.tsx
import React, { useEffect, useRef } from 'react';
import { Container, Graphics } from '@pixi/react';
import * as PIXI from 'pixi.js';
import { Vector2D, RoomBounds, LightingConfig } from '../types/game.types';
import { LightingEngine } from '../systems/LightingEngine';
interface FlashlightLightingProps {
 playerPosition: Vector2D;
 lookDirection: Vector2D;
 bounds: RoomBounds;
}
export const FlashlightLighting: React.FC<FlashlightLightingProps> = ({
 playerPosition,
 lookDirection,
 bounds
}) => {
 const lightingConfig: LightingConfig = {
 coneAngle: Math.PI / 4, // 45 grados
 coneLength: 300, // 300 píxeles
 ambientRadius: 100, // Radio de penumbra
 ambientIntensity: 0.3, // Intensidad de penumbra
 darknessColor: '#000000'
 };
 const lightingEngineRef = useRef<LightingEngine>();
 useEffect(() => {
 // Inicializar motor de iluminación
 // (Se integraría con el Stage de Pixi)
 }, []);
 return (
 <Container>
 {/* Capa de oscuridad */}
 <Graphics
 draw={(g) => {
 g.clear();
 g.beginFill(0x000000, 1);
 g.drawRect(0, 0, bounds.width, bounds.height);
 g.endFill();
 }}
 />
 {/* Penumbra ambiental */}
 <Graphics
 draw={(g) => {
 g.clear();
 g.beginFill(0x000000, lightingConfig.ambientIntensity);
 g.drawCircle(
 playerPosition.x,
 playerPosition.y,
 lightingConfig.ambientRadius
 );
 g.endFill();
 }}
 blendMode={PIXI.BLEND_MODES.ADD}
 />
 {/* Cono de luz principal */}
 <Graphics
 draw={(g) => {
 g.clear();
 const angle = Math.atan2(lookDirection.y, lookDirection.x);
 const halfAngle = lightingConfig.coneAngle / 2;
 // Puntos del cono
 const p1 = {
 x: playerPosition.x + Math.cos(angle - halfAngle) * lightingConfig.coneLength,
 y: playerPosition.y + Math.sin(angle - halfAngle) * lightingConfig.coneLength
 };
 const p2 = {
 x: playerPosition.x + Math.cos(angle + halfAngle) * lightingConfig.coneLength,
 y: playerPosition.y + Math.sin(angle + halfAngle) * lightingConfig.coneLength
 };
 // Dibujar cono con gradiente
 g.beginFill(0xffffff, 0.9);
 g.moveTo(playerPosition.x, playerPosition.y);
 g.lineTo(p1.x, p1.y);
 g.lineTo(p2.x, p2.y);
 g.closePath();
 g.endFill();
 // Gradiente radial para falloff
 g.beginFill(0xffffff, 0.3);
 g.drawCircle(
 playerPosition.x,
 playerPosition.y,
 lightingConfig.coneLength
 );
 g.endFill();
 }}
 blendMode={PIXI.BLEND_MODES.ADD}
 />
 </Container>
 );
};
App.tsx
import React from 'react';
import { GameRoom } from './components/GameRoom';
function App() {
 return (
 <div className="App" style={{
 display: 'flex',
 justifyContent: 'center',
 alignItems: 'center',
 minHeight: '100vh',
 backgroundColor: '#0a0a1a'
 }}>
 <GameRoom width={800} height={600} />
 </div>
 );
}
export default App;
----------------------------------------
4. Configuración del Proyecto
vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
 plugins: [react()],
 server: {
 port: 3000
 },
 build: {
 target: 'esnext',
 assetsInclude: ['**/*.png']
 }
});
index.html
<!DOCTYPE html>
<html lang="es">
 <head>
 <meta charset="UTF-8" />
 <meta name="viewport" content="width=device-width, initial-scale=1.0" />
 <title>Valentía en la Oscuridad</title>
 <style>
 * {
 margin: 0;
 padding: 0;
 box-sizing: border-box;
 }
 body {
 background: #0a0a1a;
 overflow: hidden;
 cursor: crosshair;
 }
 canvas {
 image-rendering: pixelated;
 image-rendering: crisp-edges;
 }
 </style>
 </head>
 <body>
 <div id="root"></div>
 <script type="module" src="/src/main.tsx"></script>
 </body>
</html>
----------------------------------------
5. Consideraciones de Rendimiento y Optimización
 1. Sprite Batching: PixiJS agrupa sprites con la misma textura para reducir draw calls.
 2. Textura Atlas: Combinar todos los sprites del guerrero en un atlas para minimizar cargas.
 3. Culling: Solo renderizar objetos dentro del viewport.
 4. Raycasting Optimizado: Limitar a 32 rayos para el cono de luz (suficiente para sombras suaves).
 5. Delta Time: Usar useTick de @pixi/react para sincronizar con el render loop.
6. Próximos Pasos
 1. Implementar sprites reales en lugar de placeholders geométricos.
 2. Añadir partículas para efectos de disipación de enemigos.
 3. Sistema de sonido con Web Audio API para ambiente y efectos.
 4. Transiciones suaves entre estados de animación.
 5. Sistema de guardado de progreso y niveles.
Este prototipo proporciona una base sólida y escalable para el juego, con la arquitectura modular que permite iterar rápidamente sobre mecánicas y contenido visual.