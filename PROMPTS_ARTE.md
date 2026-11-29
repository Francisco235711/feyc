# Guía de Prompts de Arte — El Abismo de las Sombras (Vista 2D Lateral / Side-Scroller)

Colección de prompts optimizados para generadores de imágenes IA (Midjourney, DALL·E, Imagen, Gemini, Leonardo, etc.) diseñada para la **vista 2D lateral (Side-Scroller)** de múltiples pisos en estilo **Pixel Art 16-bit oscuro y atmosférico**, lista para integrarse en `src/fortaleza3/` (grilla de `48×48 px`, cámara con desplazamiento horizontal e iluminación dinámica 360° por raycasting).

---

## Guía de Estilo Global (Parámetros Compartidos)

- **Estilo:** 16-bit dark fantasy side-scroller pixel art (referencia visual: *Castlevania: Symphony of the Night* / *Blasphemous* / *Dead Cells* en pixel art sobrio).
- **Perspectiva:** Vista 2D lateral estrictamente ortográfica (perfil plano horizontal, sin perspectiva inclinada ni ángulo cenital).
- **Renderizado:** Bordes nítidos (`crisp pixel edges`), sin difuminado, sin anti-aliasing, fondo transparente para sprites y tilesets, sin texto ni interfaz incrustada.
- **Paleta Maestra:**
  - Oscuridad / Vacío: `#060711`, `#0c101d`
  - Paredes de fondo subterráneas: `#101423`, `#14192c`, `#1f2642`
  - Bloques sólidos / Suelos de piedra: `#191f34`, `#2c3554`, borde iluminable `#6274ab`
  - Madera / Escaleras / Plataformas: `#2e1f14`, `#5c4028`, `#996d46`
  - Luz cálida de lámpara: `#fff3c4`, `#ffd166`, `#ff7b00`
  - Espectros de sombra: `#080614`, `#1e1b4b`, `#4c1d95`, `#9333ea`, ojos `#ef4444`
  - Puerta de salida: `#3ddc84`, `#ffd166`

---

## 1. Tileset de Escenario 2D Lateral (Suelos, Fondos, Escaleras, Plataformas y Salida)

### 1.1. Tileset de Suelos, Techos y Muros de Piedra (Sección Lateral)
> **Prompt:** `2D side-scroller platformer dungeon stone tileset in dark 16-bit pixel art style, crisp pixel edges, no anti-aliasing. Modular 48x48 pixel tiles arranged cleanly on a transparent background: flat walkable stone floor top blocks with weathered slate highlights (#6274ab), solid subterranean stone fill blocks (#191f34, #2c3554), cracked ceiling underside blocks (#0b0e18), vertical stone wall pillars, and corner caps. Strictly flat side-view cross-section, even neutral lighting so an external dynamic lighting engine can project shadows. No characters, no text.`

### 1.2. Paredes de Fondo Subterráneas (Seamless Tileable)
> **Prompt:** `2D side-scroller dungeon background wall texture in dark 16-bit pixel art, seamless tileable both horizontally and vertically (48x48 or 192x192 pixel module). Ancient subterranean stone brick masonry, faint recessed Gothic arches, subtle moisture cracks, and dark weathered pilasters. Deep low-contrast midnight-indigo palette (#101423, #14192c, #1f2642) so foreground platforms, warm lantern light, and shadow creatures stand out crisply. Flat orthographic side view, no torches lit, no characters, no text.`

### 1.3. Escaleras de Madera y Hierro (Vertical Seamless)
> **Prompt:** `2D side-scroller 16-bit pixel art dungeon ladder tileset on a transparent background, 48x48 pixel modular vertical tiles: top ladder cap flush with stone floor opening, repeatable middle rungs section, and bottom resting feet. Aged dark oak wooden rails (#4a321f, #785334) reinforced with rusted iron rivets and sturdy horizontal rungs (#996d46). Crisp pixel outlines, flat front-facing side-scroller view, no background, no text.`

### 1.4. Plataformas Intermedias de Madera y Piedra
> **Prompt:** `2D side-scroller 16-bit pixel art one-way platform tileset on a transparent background, modular 48x24 pixel pieces (left endcap, repeatable middle beam, right endcap). Heavy weathered dark timber planks (#5c4028, #8c623d) supported by wrought-iron brackets and carved stone corbels underneath (#2c3554). Crisp pixel art, flat orthographic side view, no blur, no text.`

### 1.5. Puerta de Salida del Abismo (Vista Lateral)
> **Prompt:** `2D side-scroller 16-bit pixel art ancient stone sanctuary exit door, single centered 64x80 pixel sprite on a transparent background. Heavy carved Gothic stone archway (#3c486e, #191f34) framing an open doorway radiating soft mystical emerald (#3ddc84) and warm golden (#ffd166) pixel light with faint carved runes along the frame. Crisp dark outlines, flat side-scroller perspective, no characters, no text.`

---

## 2. Portador de la Lámpara / Guerrero (Sprites 2D Laterales)

### 2.1. Caminata Lateral con Lámpara (8 Frames)
> **Prompt:** `2D side-scroller 16-bit pixel art character spritesheet, 8 animation frames in a single horizontal row (8x1 grid, 48x48 pixels per frame) on a transparent background, facing right. Medieval armored warrior wearing dark slate plate armor (#4a5568) and a tattered crimson cloak (#9b2226), walking steadily forward while holding a glowing warm brass oil lantern (#ffd166, #ff9e3d) out in front. Crisp pixel outlines, consistent foot baseline across all 8 frames, no anti-aliasing, no text.`

### 2.2. Subir y Bajar Escaleras (4 Frames)
> **Prompt:** `2D side-scroller 16-bit pixel art character climbing spritesheet, 4 animation frames in a single horizontal row (4x1 grid, 48x48 pixels per frame) on a transparent background. Armored medieval warrior seen from behind/three-quarter back climbing a vertical dungeon ladder with alternating hands and feet, with a small glowing golden lantern (#ffd166) hooked securely to his belt/shoulder. Crisp dark pixel outlines, matching proportions with walking sprite, no ladder drawn, no text.`

### 2.3. Postura Firme / Apuntando Lámpara (4 Frames Idle)
> **Prompt:** `2D side-scroller 16-bit pixel art character idle spritesheet, 4 frames in a single horizontal row (4x1 grid, 48x48 pixels per frame) on a transparent background, facing right. Armored medieval warrior standing grounded in a calm, resolute stance holding a warm flickering brass lantern forward, subtle breathing motion and gentle cape sway across the 4 frames. Crisp pixel art, dark steel and crimson palette with warm golden highlights, no text.`

### 2.4. Caída / Derribo en la Oscuridad (6 Frames)
> **Prompt:** `2D side-scroller 16-bit pixel art character knockdown spritesheet, 6 frames in a single horizontal row (6x1 grid, 48x48 pixels per frame) on a transparent background, facing right. Armored medieval warrior knocked backward and collapsing onto the ground from frame 1 (impact) to frame 6 (fallen flat), brass lantern slipping from his hand and flickering out into red-gold embers. Crisp pixel outlines, consistent baseline, no text.`

---

## 3. Espectros / Criaturas de Sombra (Sprites 2D Laterales)

### 3.1. Espectro de Sombra — Flotando / Acechando Lentamente (6 Frames)
> **Prompt:** `2D side-scroller 16-bit pixel art floating enemy spritesheet, 6 animation frames in a single horizontal row (6x1 grid, 48x64 pixels per frame) on a transparent background, facing left. Silent ghostly shadow wraith composed of tattered black-indigo smoke wisps (#080614, #1e1b4b) and dark violet tendrils (#4c1d95), hovering silently with a hunched silhouette and two piercing glowing crimson pixel eyes (#ef4444). Slow eerie drifting animation across all 6 frames. Crisp pixel art, no background, no text.`

### 3.2. Espectro de Sombra — Congelado y Debilitándose Bajo la Luz (4 Frames)
> **Prompt:** `2D side-scroller 16-bit pixel art enemy reaction spritesheet, 4 frames in a single horizontal row (4x1 grid, 48x64 pixels per frame) on a transparent background, facing left. Floating shadow wraith frozen rigid under direct golden light, its dark violet smoky body fracturing into scattered pixels with glowing amber-gold edges (#ffd166, #a855f7) and pale startled eyes. Crisp pixel edges, same scale as stalking sprite, no text.`

### 3.3. Espectro de Sombra — Desvanecimiento Completo (6 Frames)
> **Prompt:** `2D side-scroller 16-bit pixel art enemy dissipation spritesheet, 6 frames in a single horizontal row (6x1 grid, 48x64 pixels per frame) on a transparent background. Floating dark shadow wraith gradually dissolving from frame 1 to frame 6 into drifting violet ash pixels and soft rising golden-white light embers until completely vanished in frame 6. Sharp 16-bit pixel art, no smooth blur, no text.`

---

## 4. Texturas de Lámpara y Efectos VFX

### 4.1. Farol y Llama Animada (4 Frames)
> **Prompt:** `16-bit pixel art medieval brass oil lantern spritesheet, 4 frames in a horizontal row (4x1 grid, 32x32 pixels per frame) on a transparent background. Ornate dark iron-and-brass cage housing a warm flickering flame cycling through pale yellow (#fff3c4), gold (#ffd166), and deep amber (#ff7b00). Crisp pixel outlines, side-scroller scale, no text.`

### 4.2. Partículas y Chispas de Luz sobre Sombra (6 Frames)
> **Prompt:** `16-bit pixel art VFX spritesheet, 6 frames in a horizontal row (6x1 grid, 48x48 pixels per frame) on a transparent background. Small burst of dark purple shadow motes (#4c1d95) transforming into crisp golden-white sparks (#ffffff, #ffd166, #ff9e3d) drifting upward. Retro 2D side-scroller game effect, sharp pixels, no text.`

---

## 5. Elementos de Entorno Lateral (Props de Catacumbas)

### 5.1. Hoja de Decoración Subterránea (Vista Lateral)
> **Prompt:** `2D side-scroller 16-bit pixel art dark dungeon environment props sheet arranged cleanly on a transparent background, matching 48x48 pixel tile scale: hanging rusted iron chains, cobwebs for ceiling corners, cracked stone archway pillars, unlit standing iron braziers, mossy stone rubble piles, and ancient carved floor grates. Muted slate and midnight-indigo palette (#181d30, #2c3554, #475569) so background props never distract from active enemies. Crisp pixel art, flat side view, no text.`

---

## 6. Pantallas de Inicio, Derrota y Victoria (16:9 Side-View)

### 6.1. Pantalla de Inicio (Catacumbas Multinivel 16:9)
> **Prompt:** `Atmospheric 16-bit dark fantasy 2D side-scroller pixel art illustration, 16:9 aspect ratio. Cross-section view of deep subterranean stone catacombs with multiple stacked corridor levels connected by wooden ladders. On the middle stone ledge stands a small armored warrior holding a warm glowing golden lantern (#ffd166, #ff7b00) casting a sharp cone of light into the dark tunnel, while faint pairs of crimson eyes (#ef4444) drift silently in the upper and lower corridors in deep shadow (#060711). Crisp pixel dithering, moody tension, clean dark upper-center space for a title overlay. No text, no HUD.`

### 6.2. Pantalla de Derrota (Lámpara Apagada 16:9)
> **Prompt:** `Moody 16-bit dark fantasy pixel art side-view scene, 16:9 aspect ratio. A fallen brass lantern resting on dark damp dungeon flagstones beside a wooden ladder, its final golden ember fading as silent indigo-black shadow wraiths (#1e1b4b, #4c1d95) with glowing red eyes drift close around the frame edges. Retro pixel dithering, clean dark center space for retry buttons. No text, no UI.`

### 6.3. Pantalla de Victoria (Salida a la Superficie 16:9)
> **Prompt:** `Triumphant 16-bit dark fantasy pixel art side-view scene, 16:9 aspect ratio. The armored warrior stepping out through a glowing emerald-and-gold ancient stone sanctuary doorway (#3ddc84, #ffd166) from dark underground catacombs into a tranquil starry night sky, while trailing shadow wisps dissolve into golden dust behind him. Crisp pixel art dithering, clear center space for UI summary. No text, no UI.`

---

## 7. Puntos de Integración en el Código Actual

El prototipo lateral ya expone hooks directos para sustituir las partículas y bloques provisionales sin reescribir físicas ni raycasting:

| Asset generado | Carpeta sugerida | Punto de conexión en el código |
|---|---|---|
| Bloques sólidos, muros de fondo, escaleras, plataformas | `src/assets/fortaleza/Fortaleza 3/tiles/` | `renderSideLevelToCanvas(level, tileSprites)` en `src/fortaleza3/level.js` (`solid`, `bgWall`, `ladder`, `platform`) |
| Guerrero lateral (`caminando`, `escalera`, `escudo`, `caida`) | `src/assets/fortaleza/Fortaleza 3/guerrero/` | `drawWarrior(ctx, warrior, time, spriteSet)` en `src/fortaleza3/entities.js` |
| Espectros de sombra laterales | `src/assets/fortaleza/Fortaleza 3/sombras/` | `drawShadows(ctx, shadows, time, spriteSet)` en `src/fortaleza3/entities.js` |
| Fondos de pantallas inicio / derrota / victoria | `src/assets/fortaleza/Fortaleza 3/ui/` | `.f3-overlay`, `.f3-overlay-defeat`, `.f3-overlay-victory` en `src/design/fortaleza3.css` |
