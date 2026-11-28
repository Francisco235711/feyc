¡Hola! Como Diseñador de Videojuegos Educativos y desarrollador React, me entusiasma enormemente este proyecto. La "Isla de la Templanza" suena como un trabajo técnico y pedagógico excelente. Para "La Isla de la FORTALEZA", vamos a diseñar mecánicas que transmitan el peso emocional y físico de la virtud a través de la interacción pura. No le diremos al estudiante "sé persistente"; se lo haremos *sentir* a través de la resistencia de los controles y la física del juego.

Aquí tienes el diseño de los 4 niveles para la Isla de la Fortaleza, optimizados para React (Canvas/DOM) y Vanilla CSS responsivo.

---

### NIVEL 1: El Ascenso del Fénix (Eje 1: Resiliencia y Superación)

1. **NOMBRE DEL NIVEL:** El Ascenso del Fénix
2. **CONCEPTO ÉTICO:** Resiliencia. Aprender que caer no es el fin, sino el impulso. Cuantas más veces te levantes, más fuerte serás.
3. **MECÁNICA PRINCIPAL DEL GAMEPLAY:**
   - El jugador controla un "núcleo de energía" (un personaje o esfera) que debe ascender por un pozo vertical infinito lleno de obstáculos laterales que se mueven hacia abajo.
   - **La caída:** Al chocar con un obstáculo, el jugador no muere ni reinicia el nivel, sino que *cae* distancia hacia abajo (retrocede en su progreso).
   - **El rebote resiliente:** En el momento exacto del impacto (o durante la caída), si el jugador presiona la tecla de "impulso" (Espacio) o toca la pantalla, el núcleo genera una explosión de energía que lo catapulta hacia arriba **más rápido y más alto** de lo que había llegado antes.
   - **Lógica de React:** Usamos un `useRef` para la posición Y y la velocidad (vy). Si ocurre un choque, `vy` se invierte a positivo (cae). Si el usuario pulsa dentro de los 300ms posteriores al choque, aplicamos una fuerza negativa (hacia arriba) multiplicada por 1.5 (bonus de resiliencia).
   - **Condición de victoria:** Alcanzar la cima del pozo (meta dinámica).
4. **DISEÑO VISUAL Y MAQUETACIÓN:**
   - **Visual:** Fondo oscuro (abismo). El jugador es una esfera brillante. Los obstáculos son vigas de piedra. Cuando el jugador "rebrota" tras una caída, se envuelve en llamas anaranjadas (estela en Canvas) que se desvanecen.
   - **HUD:** Una barra vertical a la izquierda que muestra el progreso (Altitud). Un indicador sutil de "¡Impulso Disponible!" que parpadea brevemente tras un choque.
5. **ADAPTACIÓN MÓVIL:**
   - **Táctil:** Toda la mitad inferior de la pantalla es la zona de "impulso". Un simple toque (tap) rápido en cualquier parte de la pantalla inferior hace reaccionar al núcleo. Es ideal para pulgares porque no requiere precisión espacial, sino precisión temporal.
6. **Adiciones del Usuario:**
    Podría ser como diferentes checkpoints: paradas donde el usuario debe apretar un botón como que guarda el checkpoint y sigue subiendo, si no aprieta alguno y pierde, va abajo hasta el ultimo checkpoint o hasta el inicio. Y que sean obstáculos como piedras que están agrietadas, o animales/insectos que tenga que soltarse

---

### NIVEL 2: La Muralla del Vendaval (Eje 2: Perseverancia / Resistencia)

1. **NOMBRE DEL NIVEL:** La Muralla del Vendaval
2. **CONCEPTO ÉTICO:** Perseverancia. Mantener el avance constante y firme frente a fuerzas que intentan empujarte atrás, understanding que el progreso es lento y requiere aguante.
3. **MECÁNICA PRINCIPAL DEL GAMEPLAY:**
   - Vista lateral. El jugador es un personaje con un escudo que debe cruzar un puente de izquierda a derecha.
   - Constantemente sopla un "vendaval" (fuerza física) de derecha a izquierda que empuja al jugador hacia atrás.
   - Para avanzar, el jugador debe mantener presionado el botón de "Avanzar" (Fuerza constante). Al soltarlo, el viento lo empuja atrás inmediatamente.
   - **Fatiga del escudo:** El viento lleva partículas (escombros). Si el jugador suelta el botón de avanzar, levanta el escudo (no retrocede tan rápido, pero no avanza). Si avanza sin parar, acumula "carga de viento" y el escudo se tambalea, reduciendo su velocidad de avance a un ritmo mínimo (caminata forzada).
   - **Lógica de React:** Intervalos de tiempo (`requestAnimationFrame`) que restan posición X si no hay input. Un estado de `stamina` que decrece al avanzar y sube lentamente al estar a la defensiva, afectando el multiplicador de velocidad.
   - **Victoria:** Llegar al final del puente.
4. **DISEÑO VISUAL Y MAQUETACIÓN:**
   - **Visual:** Puente de piedra largo. Líneas de viento blanco/cian que cruzan la pantalla rápidamente. El personaje inclinándose hacia adelante cuanto más fuerte es el viento.
   - **HUD:** Barra de "Aguante" en la esquina superior izquierda. Una flecha de progreso en la parte superior central.
5. **ADAPTACIÓN MÓVIL:**
   - **Táctil:** La pantalla se divide en dos zonas verticales a lo largo (mitad izquierda y mitad derecha). 
     - *Pulsar y mantener la zona izquierda:* Postura defensiva (soporta el viento, no avanza, recupera aguante).
     - *Pulsar y mantener la zona derecha:* Avanzar (gasta aguante, avanza contra el viento).
   - Esto permite jugar cómodamente con los dos pulgares en posición horizontal (landscape).
6. **Adiciones del Usuario:**
   El viento puede ser por ráfagas, que va y vuelve, no siempre sopla, aunque siempre existe la fuerza del viento. Los escombros que el viento ueve pueden hacer que se caiga el jugador, por lo que debe mover el escudo para esquivar los escombros, y no solo para avanzar, como de arriba a abajo

---

### NIVEL 3: El Abismo de las Sombras (Eje 3: Valentía / Afrontamiento)

1. **NOMBRE DEL NIVEL:** El Abismo de las Sombras
2. **CONCEPTO ÉTICO:** Valentía. El instinto natural es huir del peligro, pero la fortaleza exige enfrentar el miedo de frente para que se disipe.
3. **MECÁNICA PRINCIPAL DEL GAMEPLAY:**
   - El jugador está en un pasillo estrecho. De la derecha vienen "Sombras" (formaciones de humo oscuro) que avanzan hacia él.
   - **Mecánica de retroceso (Miedo):** Si el jugador no hace nada, la sombra lo empuja hacia la izquierda (retrocede). La pantalla tiembla (CSS shake) y la sombra se hace más grande.
   - **Mecánica de confrontación (Valentía):** Para detener la sombra, el jugador debe *mantener presionado* el botón de "Enfrentar" (caminar hacia la derecha, hacia la sombra). Mientras mantiene la presión, el personaje avanza paso a paso. 
   - Al llegar al centro de la sombra, esta se "rompe" y desaparece. Si el jugador suelta el botón antes de tiempo, la sombra lo empuja el doble de rápido hacia atrás.
   - **Lógica de React:** Las sombras son divs o objetos en Canvas con posición X. Al detectar colisión, si `isFacingForward === true`, la sombra reduce su `opacidad`/`escala` y retrocede. Si es `false`, el jugador retrocede.
4. **DISEÑO VISUAL Y MAQUETACIÓN:**
   - **Visual:** Pasillo oscuro tipo cueva. El jugador es una silueta con una antorcha tenue. Las sombras tienen ojos rojos que parpadean. Al romperse, sueltan partículas de luz.
   - **HUD:** No hay barras. La retroalimentación es puramente visual y de movimiento de cámara (cuando hay miedo, la cámara se aleja; cuando hay valentía, hace zoom in).
5. **ADAPTACIÓN MÓVIL:**
   - **Táctil:** Un solo botón grande en la parte inferior central de la pantalla: "Afrontar" (Hold). Al soltarlo, el personaje retrocede automáticamente. Es una tensión táctil: el pulgar se cansa de mantenerlo presionado, lo que simula el esfuerzo psicológico de enfrentar el miedo.
6. **Adiciones del Usuario:**
   - Pueden aparecer como diferentes tipos de sombras, unas más rápidas, otras que lanzan cosas, etc. Por ejemplo hay sombras que son como murcielagos que salen de los lados y hay que darles tap.

---

### NIVEL 4: La Marcha del Centinela (Eje 4: Auto-disciplina frente a la Fatiga)

1. **NOMBRE DEL NIVEL:** La Marcha del Centinela
2. **CONCEPTO ÉTICO:** Auto-disciplina. La fortaleza no es solo fuerza bruta; es saber administrar la energía, entender cuándo acelerar hacia la meta y cuándo recuperar el aliento para no colapsar antes de llegar.
3. **MECÁNICA PRINCIPAL DEL GAMEPLAY:**
   - Escenario de desplazamiento lateral continuo (Runner). El personaje corre automáticamente hacia la derecha huyendo de una tormenta que avanza desde la izquierda.
   - **Sprint (Acelerar):** El jugador puede pulsar para correr más rápido y alejarse de la tormenta.
   - **La trampa de la fatiga:** La barra de "Energía" se agota rápidamente al usar Sprint. Si llega a 0, el personaje entra en "Colapso" (se mueve a un 20% de velocidad por 3 segundos), permitiendo que la tormenta lo alcance.
   - **Zonas de Resto (Sendas de Paz):** A lo largo del camino hay zonas iluminadas. Al entrar en ellas, si el jugador *deja de pulsar* (Sprint off), la energía se recarga muy rápido. El desafío es tener la disciplina de dejar de acelerar (aunque la tormenta asuste) para descansar en las zonas seguras y poder acelerar en las zonas peligrosas.
   - **Lógica de React:** `useEffect` con un game loop. Estado de `stamina` y `speed`. Si `stamina` > 0 y `isSprinting`, `x += speed * 2` y `stamina -= 0.5`. Si no, `x += speed * 1` y si está en zona segura, `stamina += 1`.
4. **DISEÑO VISUAL Y MAQUETACIÓN:**
   - **Visual:** Llanura árida. A la izquierda, un muro de nubes oscuras y rayos persiguiendo al jugador. A la derecha, la meta (una fortaleza lejana). Las "Zonas de Resto" son círculos de luz dorada en el suelo.
   - **HUD:** Una barra de "Energía" (Aguante) muy grande y prominente debajo del personaje. Un indicador de proximidad de la tormenta en el borde izquierdo de la pantalla.
5. **ADAPTACIÓN MÓVIL:**
   - **Táctil:** Toda la mitad derecha de la pantalla es el botón de "Sprint" (mantener presionado). Al soltar, el personaje corre a velocidad normal. El jugador debe levantar el pulgar estratégicamente al pasar por encima de los círculos de luz en el suelo para recuperar energía. Muy intuitivo y exigente a nivel táctil.
6. **Adiciones del Usuario:**
   - Habra zonas donde habra una tormenta mas fuerte, y zonas donde habra otra tormenta mas débil. Dependiendo de la tormenta, variara la cantidad de energia que se pierde por segundo que se corre, por lo que se debe tener en cuenta, ademas del clima, la cantidad de zonas de descanso que hay en el camino.

---

### Notas de Implementación para React y CSS:
Para todos estos niveles, te recomiendo usar un patrón similar:
- Un componente `GameLoop` que use `useRef` para guardar el estado mutable del juego (posiciones, velocidades) actualizado dentro de un `requestAnimationFrame`.
- Usar `useState` solo para forzar re-renders cuando sea estrictamente necesario (ej. actualizar el ancho de una barra de HUD) o dejar que el Canvas se encargue de todo el dibujado.
- En CSS, para PC y Móvil, usa `touch-action: none;` en los contenedores de juego para evitar que el celular haga scroll o zoom cuando el jugador presione rápidamente la pantalla. Utiliza `pointer-events` y media queries para ocultar los botones de PC en móvil y activar las zonas táctiles invisibles en su lugar.