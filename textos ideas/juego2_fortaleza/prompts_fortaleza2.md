# Prompts para IAs: La Muralla del Vendaval (Fortaleza Juego 2)

Este documento contiene los prompts listos para copiar y pegar en diferentes inteligencias artificiales para generar los elementos visuales, mecánicas y audios de este nivel.

---

## 🎨 1. Prompts para Imágenes (Midjourney / DALL-E 3)

### Fondo del Puente
> **Prompt:** `A 2D side-scrolling pixel art background of a very long, ancient stone bridge under a dark, stormy sky. Thick rain clouds, fast-moving cian and white wind streaks sweeping from right to left, rain particles, moody atmospheric lighting, retro 16-bit arcade video game style, gloomy and cold color palette. --ar 16:9 --style raw`

### Caballero con Escudo (Spritesheet)
> **Prompt:** `Spritesheet of a 2D pixel art medieval knight, side view, 16-bit retro style. Rows showing: 1. knight leaning forward walking against heavy winds, 2. knight in defensive crouch holding a huge metal shield in front of chest (shield mid), 3. knight raising the shield diagonally above head (shield high), 4. knight crouching low behind shield covering legs (shield low), 5. knight falling backwards from impact. Transparent background, sharp borders, clean sprite sheets. --v 6.0`

### Escombros Voladores
> **Prompt:** `Pixel art game assets sprite sheet, side view, 16-bit style. Items: spinning sharp granite rocks, broken wooden planks flying horizontally, cracked terracotta roof tiles. Spinning frames, debris items, transparent background, clean sprites. --style raw`

---

## 💻 2. Prompt para Programación (Claude 3.5 Sonnet / GPT-4o)

Copia y pega este prompt si necesitas refinar el código del enrutador o construir el prototipo del juego en un archivo separado:

> **Prompt de Programación:**
> 
> Necesito crear un componente en React llamado `Fortaleza2.jsx` utilizando un lienzo HTML5 Canvas para el juego "La Muralla del Vendaval". 
> El concepto del juego gira en torno a la **Perseverancia**: el jugador debe cruzar un puente de piedra largo (4000 metros) de izquierda a derecha.
> 
> Requisitos clave:
> 1. **Física del Viento:** Existe un viento constante de derecha a izquierda (fuerza 1.5). De forma periódica (cada 7-12 segundos) ocurre una ráfaga fuerte (fuerza 4.8) precedida por una alerta visual en pantalla.
> 2. **Controles de Avance y Defensa:**
>    - Mantener presionado avanzar (D / Flecha Derecha) consume energía (Stamina) y mueve al jugador hacia adelante.
>    - Mantener presionado defensa (A / Flecha Izquierda) detiene al jugador, resiste el viento sin retroceder y recupera energía rápidamente.
> 3. **Mecánica del Escudo:** El jugador puede posicionar su escudo ARRIBA, AL CENTRO o ABAJO (W/S o flechas). Por el aire vuelan escombros (piedras, tablas) a tres alturas distintas. El jugador debe coincidir la altura del escudo con la del escombro para bloquearlo.
> 4. **Penalizaciones:**
>    - Si el escombro golpea al jugador (sin estar cubierto en la altura correcta), el jugador se aturde por 1s, es empujado hacia atrás 150m y su stamina baja a 0.
>    - Si bloquea con éxito, sufre un retroceso mínimo (2m) y consume 5% de stamina.
>    - Si la stamina llega a 0, el jugador queda exhausto y retrocede rápidamente con el viento.
> 5. **Checkpoints:** Cada 1000m hay un arco de piedra que bloquea el viento completamente para descansar de forma segura.
> 6. **Adaptación Móvil:** El canvas debe ser responsive. El lado derecho de la pantalla táctil sirve para avanzar (hold), y el lado izquierdo se divide horizontalmente en tres sectores táctiles (Superior, Central, Inferior) para apuntar el escudo y defenderse.
> 
> Proporciona un código completo, limpio y optimizado usando `useRef` para la simulación física en `requestAnimationFrame`, y `useState` solo para el HUD.

---

## 🔊 3. Prompts para Audio e Instrumentación (Suno / ElevenLabs / Stable Audio)

### Música de Fondo (Suno / Udio)
> **Prompt:** `Tense retro 16-bit arcade video game background music, fast tempo, heavy synthesized basslines, dramatic chip-tune strings, constant drums simulating a storm, dark epic atmosphere, pixel art sound.`

### Efectos de Sonido (ElevenLabs Sound Effects / Stable Audio)
* **Howling Wind (Bucle):**
  > `Low rumble storm wind howling constantly, retro 16-bit game environment background wind noise.`
* **Escudo bloqueando (Metal clang):**
  > `Solid retro metallic shield block, heavy clang sound effect, 16-bit video game impact.`
* **Impacto en el cuerpo (Stumble):**
  > `Heavy grunt of pain from a warrior, wet leather impact crash, 16-bit retro arcade damage hit.`
