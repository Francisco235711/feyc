# Prompts para IA - Juego 1 de Fortaleza: El Ascenso del Fénix

Este documento contiene un conjunto optimizado de prompts para ser utilizados con diferentes inteligencias artificiales (Midjourney/DALL-E 3 para imágenes, Claude/ChatGPT para programación y diseño de juego, y modelos de lenguaje para narrativa) para el desarrollo del **Nivel 1: El Ascenso del Fénix (Eje 1: Resiliencia y Superación)**.

---

## 🎨 1. Prompts para Generación de Imágenes (Midjourney / DALL-E 3)

Para mantener coherencia con el estilo de la plataforma (ej. estilo pixel art o cartoon estilizado), se proponen prompts en **estilo Pixel Art de 16 bits**. Puedes ajustar el estilo final agregando o removiendo la coletilla de estilo recomendada.

> [!TIP]
> **Coletilla de Estilo Recomendada:** `16-bit pixel art style, crisp pixels, retro video game asset, isolated on white background` or `transparent background`

### A. Elemento Principal: El Núcleo de Energía (Fénix)
Este es el avatar controlado por el jugador. Debe pasar de ser una esfera a una estela o fuego cuando rebota.
* **Prompt para el Avatar Base:**
  > `A 16-bit pixel art sprite sheet of a glowing energy core, floating, celestial orb. Spherical energy sphere with internal fiery orange and gold plasma, pulsing glowing effect. Retro game asset, isolated on white background.`
* **Prompt para el Rebote Resiliente (Efecto de Explosión):**
  > `16-bit pixel art glowing orange and gold energy explosion, fenix wings shape splash effect, fiery blast, pixel perfect, retro vfx sprite, transparent background.`

### B. Obstáculos del Pozo Vertical
Piedras agrietadas y animales/insectos que se adhieren a las paredes.
* **Prompt 1: Vigas y Plataformas de Piedra:**
  > `16-bit pixel art stone beam obstacle, cracked grey granite block, side-scroller hazard, retro game asset, isolated on white background.`
* **Prompt 2: Piedra Agrietada (Rompible/Inestable):**
  > `16-bit pixel art cracked boulder, fragments flying off, unstable stone debris, retro game sprite, isolated on white background.`
* **Prompt 3: Insectos y Arañas de Abismo:**
  > `16-bit pixel art creepy glowing spider crawling, cave beetle, dark blue and toxic green neon colors, retro game enemy sprite, isolated on white background.`

### C. Fondos y Escenarios del Pozo
Un fondo vertical largo o en bucle (seamlees tile) que represente el abismo y el ascenso hacia la luz.
* **Prompt de Fondo (Seamless Vertical Tile):**
  > `A 16-bit pixel art seamless vertical scrolling background of a deep stone abyss. Dark rocky walls on the sides, gradient transition from deep purple cavern at the bottom to misty blue sky with light rays at the top, vertical tiling texture, retro video game background.`

### D. Checkpoints (Puntos de Control)
Plataformas seguras donde descansar y guardar el progreso.
* **Prompt de Checkpoint:**
  > `16-bit pixel art ancient stone pedestal with a glowing blue rune, active state, safe platform for retro game, isolated on white background.`

---

## 💻 2. Prompts de Programación y Mecánicas (para Claude / ChatGPT)

Usa este prompt en Claude-3.5-Sonnet (o similar) para generar la primera versión funcional del juego en React.

```markdown
Actúa como un Diseñador y Desarrollador Frontend experto en Videojuegos Educativos y React.
Quiero que implementes un componente de React llamado `Fortaleza1.jsx` que sea un nivel jugable usando HTML5 Canvas y hooks como `useRef`, `useEffect`, y `useState`.

El juego se titula "El Ascenso del Fénix" y enseña el concepto ético de la RESILIENCIA (aprender que caer no es el fin, sino la oportunidad de levantarse con más fuerza).

### DETALLES DE GAMEPLAY Y REGLAS DE NEGOCIO:
1. **Pantalla y Contenedor:**
   - La vista es vertical (el jugador asciende por un pozo infinito lleno de obstáculos que se mueven hacia abajo).
   - Debe ser responsive, con soporte tanto para controles de PC (Teclado: flechas o A/D, y Espacio para impulso) como para móviles (Táctil: zona inferior de la pantalla para el impulso, y giroscopio o botones táctiles en pantalla para movimiento lateral).
   - Usa `touch-action: none` en CSS para evitar scrolls accidentales en móviles.

2. **Movimiento del Núcleo (Fénix):**
   - El jugador es una esfera de energía. Por defecto, existe una gravedad que tira al jugador hacia abajo, pero se compensa con un ascenso automático o controlable.
   - El jugador debe poder esquivar obstáculos moviéndose lateralmente (X).

3. **La Caída y la Mecánica de Resiliencia (CLAVE):**
   - Si el jugador choca con un obstáculo (como una viga o piedra), pierde velocidad ascendente, la pantalla vibra y empieza a caer de manera acelerada.
   - **El Rebote Resiliente:** Si el jugador presiona "Espacio" o da "Tap" en la zona inferior en una ventana de tiempo exacta (300 ms) tras el impacto (o mientras está cayendo), el personaje realiza una explosión y es catapultado verticalmente con un impulso multiplicado por 1.5x, superando con creces su altura previa.
   - Debe haber un indicador visual dinámico en el HUD ("¡Impulso Resiliente!") que parpadee en verde/dorado cuando esté disponible esta ventana de oportunidad.

4. **Checkpoints (Puntos de Control):**
   - Cada 500 unidades de altura ascendidas, aparece una plataforma de checkpoint inactiva.
   - Para activarla, el jugador debe pasar sobre ella y presionar un botón de guardar (o pasar por encima y permanecer 1 segundo). 
   - Si cae sin activar el "Rebote Resiliente", el jugador desciende hasta el último checkpoint activado (o el inicio, si no tiene).

5. **Obstáculos y Enemigos interactivos:**
   - Hay vigas de piedra estáticas/móviles.
   - Hay insectos/arañas en las paredes. Si una araña salta sobre el núcleo, se adhiere reduciendo el impulso del salto. El jugador debe hacer "Taps" continuos (o pulsar rápidamente Espacio) para quitársela (mecánica de "desprenderse").
   - Piedras agrietadas que se rompen al chocar con ellas, ralentizando pero abriendo camino.

### REQUISITOS TÉCNICOS:
- Usa un Game Loop robusto con `requestAnimationFrame` y referencias `useRef` para los valores mutables (coordenadas, velocidad, estado del rebote, ticks).
- Mantén el código modular, limpio, y documenta las funciones.
- Utiliza colores CSS semánticos y elegantes (fondos oscuros, destellos dorados y anaranjados para el Fénix en Canvas) hasta que se carguen los assets reales.
- El HUD debe mostrar: Progreso de Altitud actual, Barra de Energía/Ventana de Rebote, Checkpoint actual, e indicaciones claras sobre qué hacer en cada choque.
```

---

## 📝 3. Prompts de Narrativa y Pedagogía (para ChatGPT / Claude)

Para redactar los textos introductorios, diálogos de retroalimentación pedagógica y reflexiones sobre la resiliencia que aparecerán en el nivel.

* **Prompt para Textos de Retroalimentación Emocional:**
  > `Escribe una serie de mensajes breves de aliento y reflexión (máximo 15 palabras por mensaje) para un juego sobre resiliencia. Necesito 5 variantes para cuando el jugador falla y empieza a caer (mensajes que inspiren a no rendirse y prepararse para el rebote) y 5 variantes para cuando logra con éxito el "Rebote Resiliente" (mensajes que resalten la fuerza de levantarse y transformarse).`
* **Prompt para el Mensaje de Introducción y Cierre Ético:**
  > `Como redactor de contenidos pedagógicos de ética para jóvenes de secundaria, escribe un texto introductorio de 3 párrafos cortos (máximo 150 palabras en total) para el nivel "El Ascenso del Fénix". Debe explicar por qué la resiliencia es clave en la vida, usando la metáfora del fénix y el pozo. También escribe una pantalla de victoria final (máximo 100 palabras) que consolide el aprendizaje y felicite al jugador por su perseverancia al levantarse después de cada tropiezo.`

---

## 🔊 4. Prompts de Audio y Efectos de Sonido (Sfx)

Si planeas generar sonidos o buscar assets de audio en bibliotecas libres, puedes usar estos descriptores:

* **Sonido de Choque (Caída):**
  > `Deep granite stone cracking impact, heavy thud with low-frequency rumble, retro 16-bit video game sound effect, muffled shock.`
* **Sonido de Explosión de Rebote Resiliente:**
  > `Retro arcade synth swell, ascending fire blast, magical plasma eruption, gold sparks sparkling sound, high energy, uplifting chord.`
* **Sonido de Activación de Checkpoint:**
  > `Celestial bell chime, resonant crystal ring, retro RPG save game success sound, satisfying clean harp arpeggio.`
