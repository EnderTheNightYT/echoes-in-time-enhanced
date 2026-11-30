# Ars Anima — adaptación gráfica y comodidad

## Auditoría y alcance
- Primera persona: raycaster CPU en engine.ts, G-buffer de color/profundidad/materiales, iluminación diferida GLSL ES 3.00 en WebGL2. WebGPU usa su implementación WGSL de una sola pasada. Canvas2D sigue como respaldo.
- Vistas externas: escena Three.js WebGL2 con geometría instanciada, sprites, luces fijas, entorno generado localmente, mapa de sombras y compositor existente. No se ha sustituido la simulación.
- Fuente estudiada: ABERRANT-DREAMS_v0_3_1-beta_16_SOURCE.zip, particularmente final.fsh, composite2.fsh y atmo.glsl. El documento adjunto es un brief, no código de shader.
- El shader original depende de uniformes de Minecraft/Iris (hora, bioma, luz celestial, colortex, eyeBrightness). No se pueden copiar directamente al juego.

## Adaptación implementada
El hombro suave de altas luces (umbral 0.72, rango 0.28) y el tratamiento de sombras frías/luces cálidas de final.fsh se adaptaron a las pasadas existentes. dream-look.ts conserva versiones GLSL y WGSL equivalentes, sin nuevas lecturas de textura ni nuevas pasadas. Los tintes son más suaves para conservar los sprites y las paletas de cada región. Se activa con la gradación de color existente.

Se conservan la iluminación, entorno, sombras, niebla, bloom y reflejos originales del juego. No se han portado todos los efectos del pack: nubes/cielo de Minecraft, lluvia en lente, distorsión nocturna, VHS, CRT curvo y el sistema de biomas no se presentan como implementados. Distorsión, desenfoque y aberración no se añaden por defecto porque agravan el mareo.

## Comodidad
- Cámara externa inicial: 6.5 unidades, antes 5; límite ampliado de 9 a 12. Distancias ya guardadas se respetan.
- Campo de visión regulable entre 70° y 100°, inicial 85°. En primera persona regula la apertura horizontal del raycaster; en vistas externas la apertura vertical de Three.js.
- Reducir mareo activado por defecto, también para ajustes antiguos: sin balanceo/rotación CSS, desenfoque de movimiento, sacudidas aleatorias del raycaster, oscilación al caminar del arma ni grano aleatorio; se conservan las animaciones de ataque y la posición física de salto/agachado.
- Ajustes guardados en el menú de gráficos existente, sin cambiar combate ni hitboxes.

## Rendimiento
- Vistas externas ahora respetan escala de render y resolución dinámica, con el controlador existente e histéresis para evitar cambios constantes.
- Sombras externas actualizadas como máximo 10 veces/s en vez de cada fotograma; las luces permanecen fijas para evitar recompilaciones.
- preserveDrawingBuffer desactivado: el fotograma se copia al canvas visible inmediatamente después de dibujar.
- Bajo: sin bloom. Medio: sin reflejo de escena adicional ni pasada volumétrica. Alto/Ultra conservan opciones avanzadas.
- El HUD de rendimiento muestra también datos reales de las vistas externas. La cifra de memoria es una estimación, no una medición de VRAM.

## Verificación y límites
Las pruebas automatizadas cubren persistencia, selección/fallback gráfico, resolución dinámica y límites de cámara. La comprobación visual se hace con Chromium en el sandbox. Su renderizado por CPU no permite medir una mejora real de FPS, mareo o calidad en una GPU física. WebGPU necesita verificarse en una máquina con adaptador; no se presenta como probado aquí. Windows y Android reales requieren comprobación por el usuario. No se genera un APK en esta entrega.

## Referencias técnicas
- https://threejs.org/docs/pages/WebGLRenderer.html (buffer preservado y mapas de sombras)
- https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices (coste de píxeles, recursos y reducción de resolución)
- Shader original: ABERRANT DREAMS, pack/shaders/program/final.fsh.
