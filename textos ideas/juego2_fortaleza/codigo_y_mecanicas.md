# Código y Mecánicas: La Muralla del Vendaval (Perseverancia)

Este documento describe la arquitectura de software, las variables de estado y la lógica de simulación para el segundo nivel de Fortaleza.

---

## 🛠️ Arquitectura de Código (React + HTML5 Canvas)

El juego utiliza el mismo patrón de bucle de simulación con alto rendimiento:
* **`requestAnimationFrame`** controla el ciclo de actualización física (sesenta cuadros por segundo).
* **`useRef`** almacena todo el estado físico mutable (posición del jugador, proyectiles, viento, partículas) para evitar re-renders costosos.
* **`useState`** se usa exclusivamente para transferir datos al HUD (aguante, distancia, impulsos, advertencias).

---

## 📏 Variables de Configuración (Reglas de Juego)

```javascript
const CFG = {
  BRIDGE_LENGTH: 4000,     // Meta del puente (4000 metros)
  BASE_WIND_FORCE: 1.5,    // Fuerza constante del viento hacia la izquierda
  ADVANCE_SPEED: 3.5,      // Velocidad base de avance
  STUMBLE_PUSHBACK: 150,   // Penalización por golpe (retroceso de metros)
  STUMBLE_DURATION: 1000,  // Segundos inmovilizado tras golpe
  
  // Aguante (Stamina)
  MAX_STAMINA: 100,
  STAMINA_DECAY: 0.18,     // Consumo de aguante por frame al avanzar
  STAMINA_RECOVER_GUARD: 0.4, // Recuperación rápida de aguante en guardia
  STAMINA_RECOVER_WALK: 0.05,  // Recuperación lenta si camina sin viento
  
  // Ráfagas
  GUST_INTERVAL_MIN: 7000, // Intervalo mínimo entre ráfagas (ms)
  GUST_INTERVAL_MAX: 12000,// Intervalo máximo entre ráfagas
  GUST_WARN_DURATION: 2000,// Alerta antes de la ráfaga (ms)
  GUST_DURATION: 3000,     // Duración de la ráfaga fuerte (ms)
  GUST_WIND_FORCE: 4.8,    // Viento extremo durante la ráfaga

  // Proyectiles (Escombros)
  DEBRIS_SPAWN_RATE: 1200, // Cada cuántos ms aparece escombro
  DEBRIS_SPEED_BASE: 5.5,  // Velocidad de escombros
};
```

---

## 🛡️ Estados del Jugador y Posición de Escudo

* **`player.state`:**
  - `'advancing'`: Avanzando contra el viento (consume aguante).
  - `'defending'`: Guardia estática (bloquea viento y recupera aguante).
  - `'stumbling'`: Trompicando (aturdido por impacto de escombro).
* **`player.shieldHeight`:**
  - `0` (`'LOW'`): Cubre piernas (escombros bajos).
  - `1` (`'MID'`): Cubre pecho (escombros medios).
  - `2` (`'HIGH'`): Cubre cabeza (escombros altos).

---

## 🔄 Lógica del Bucle Físico (`update`)

### 1. Simulación del Clima (Viento y Ráfagas)
* El viento base es `CFG.BASE_WIND_FORCE`.
* Un temporizador cicla el viento. Cuando se programa una ráfaga:
  1. Se activa la alerta en el HUD (`showWarning: true`).
  2. Tras 2 segundos, la fuerza del viento aumenta a `CFG.GUST_WIND_FORCE` por 3 segundos.
  3. Durante la ráfaga, si el jugador avanza (`'advancing'`), es empujado hacia atrás a gran velocidad. Debe ponerse en guardia (`'defending'`) para resistir la embestida sin retroceder.

### 2. Consumo y Recuperación de Aguante
* Si `stamina` llega a `0`, el jugador entra en estado de fatiga forzada, impidiéndole avanzar por 2 segundos y reduciendo el escudo a la altura media de forma automática.
* Al defenderse (`'defending'`), el aguante se recupera rápidamente.

### 3. Movimiento de Escombros y Colisiones
* Cada escombro se genera en la coordenada derecha (`x = canvasWidth`) en una de las tres alturas predefinidas (Baja, Media, Alta).
* Viajan hacia la izquierda a velocidad constante.
* Al cruzar la posición del jugador:
  - **Bloqueo exitoso:** Si el jugador está cubriéndose (`'defending'`) y `player.shieldHeight` coincide con la altura del escombro, se desvía. El jugador retrocede levemente (2m) y el aguante disminuye un 5%.
  - **Impacto recibido (Choque):** Si el jugador está avanzando (`'advancing'`) o si su escudo está en una altura diferente, recibe el golpe. Entra en estado `'stumbling'` por 1 segundo, retrocede 150m de golpe y el aguante baja a 0.

### 4. Checkpoints (Arcos de Piedra)
* Cada 1000m hay un arco de piedra (zona de calma).
* Mientras el jugador se encuentra bajo el arco, el viento se reduce a 0 de forma automática, permitiendo avanzar sin esfuerzo y recuperar aguante.

---

## 📱 Controles Táctiles (Móvil)

La pantalla se divide verticalmente en dos áreas:
1. **Mitad Derecha (Avanzar):** Mantener presionada esta zona activa el avance (`'advancing'`).
2. **Mitad Izquierda (Escudo):** Dividida en tres sectores horizontales (Superior, Central, Inferior).
   * Tocar/Mantener sector superior: Activa guardia `'HIGH'`.
   * Tocar/Mantener sector central: Activa guardia `'MID'`.
   * Tocar/Mantener sector inferior: Activa guardia `'LOW'`.
* Esta disposición permite controlar el escudo con el pulgar izquierdo y el avance con el pulgar derecho en posición horizontal.
