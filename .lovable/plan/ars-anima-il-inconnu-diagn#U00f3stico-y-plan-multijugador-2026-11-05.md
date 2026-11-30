# Ars. Anima. : - "IL'INCONNU." — Diagnóstico y plan multijugador

## Estado actual (Fase 1 ya hecha)

- El juego completo está en este proyecto, con su cuenta Google, guardado en la nube, rankings, wiki y crónicas.
- **Música del piso 1**: la canción suena al 32 % del volumen (los efectos se siguen oyendo), entra subiendo 4 s y se apaga en los últimos 6 s antes de repetirse, hasta pasar de piso.
- **Ritmo**: detecta 250 golpes graves en los 3:22 de la canción. Si actúas dentro de ±0,16 s de un golpe: disparo y golpe ×1,35 (mini crítico), machacar ×1,5 con más radio, patada ×1,6 de daño y ×1,5 de empuje, parry devuelve ×1,6, dash ×1,35 de impulso.
- **Indicador**: pequeño aro + barra + "0 s 453 ms" pegado bajo la mira, aparece 1,2 s antes del golpe y dice "¡YA!" en el instante justo.
- **IA probada en vivo**: respuestas de enemigos, misiones, consejo de mando, encuentros, recomendación de armas y títulos por hazaña respondieron bien. Las 489 pruebas automáticas pasan.
- Pendiente: los rankings y cuentas del proyecto anterior no se copiaron (ver pregunta al final).

## Diagnóstico de la arquitectura

```text
Navegador (todo el juego)                      Lovable Cloud
┌──────────────────────────────────┐          ┌──────────────────────┐
│ GameView (React, HUD, menús)     │          │ Cuentas Google       │
│ engine.ts  Game: 1 jugador,      │ guardado │ cloud_saves, runs,   │
│   enemigos, botín, piso, update()│ ───────► │ live_runs, profiles  │
│ módulos puros probados: score,   │          │ funciones de IA      │
│   beat, combo, xp, balance…      │          └──────────────────────┘
└──────────────────────────────────┘
```

- `engine.ts` (3.500 líneas) es una simulación de **un solo jugador**: el jugador vive en los propios campos de `Game` y `update(dt, input)` mueve todo.
- Lo bueno: la simulación ya corre sin pantalla (la prueba del piso 1 la juega entera sin navegador) y las reglas están en módulos puros. Eso permite ejecutarla en un servidor.
- Lo que falta: varios jugadores dentro de una misma `Game`, y un servidor que mande.

## Decisión clave: dónde vive el servidor

El hosting de Lovable no mantiene salas abiertas por WebSocket. Para un servidor autoritativo de verdad (que valide movimiento, daño, botín y robos) hace falta un proceso aparte:

- **Servidor de salas**: Colyseus + Node.js en una carpeta propia del repositorio, que reutiliza `engine.ts` y los módulos puros (sin duplicar reglas).
- **Alojamiento**: Fly.io o Render (gratis o ~5 USD/mes). Tú creas la cuenta y yo dejo todo listo para desplegar con un comando. Hasta entonces lo pruebo aquí con dos navegadores reales conectados.
- **Lovable Cloud** sigue con cuentas, inventario, dinero, progreso e historial. El servidor de salas verifica la sesión de cada jugador y es el único que escribe recompensas.

```text
Jugador A ─┐  WebSocket (entradas)   ┌──────────────────────┐   resultados   ┌──────────────┐
Jugador B ─┼──────────────────────► │ Servidor de salas     │ ─────────────► │ Lovable Cloud│
 … hasta 8 ─┘ ◄── estado 20 Hz ──── │ 1 Game por sala       │                │ (persistente)│
                                    └──────────────────────┘                └──────────────┘
```

## Fases

**Fase 2 — Servidor y conexión**: crear el servidor de salas, ejecutar `Game` en modo servidor (sin dibujar), enviar entradas del cliente y recibir el estado. El cliente dibuja con el renderizador actual e interpola. El modo un jugador queda igual.

**Fase 3 — Salas y lobby** (con el estilo gótico actual): crear sala pública/privada, unirse por código o enlace, lista de jugadores con conexión/ping, elección de clase, "listo", regla de la sala (Cooperativa / Traicionera / Caótica) visible antes de empezar, reconexión de 60 s conservando al personaje.

**Fase 4 — Sincronizar jugadores, enemigos y piso**: el piso se genera con la misma semilla para todos; los enemigos eligen objetivo entre los jugadores cercanos; compañeros visibles con los sprites de El Desconocido en 8 direcciones, nombre y vida.

**Fase 5 — Combate cooperativo y roles**: roles libres combinables (Daño, Soporte, Tanque, Control, Exploración) apoyados en las clases y subclases actuales; curar, escudar, revivir aliados caídos. El ritmo de la canción también funciona por jugador.

**Fase 6 — Puntuación individual**: ampliar `score.ts` por jugador con puntos por bajas, daño útil, curación, daño absorbido, revividas, objetivos, secretos, recursos, eventos y tiempo, con pesos por rol para que el soporte no pierda. Marcador en vivo con tecla, y pantalla final con podio 1.º–3.º, todas las estadísticas, traiciones y título obtenido por acciones (con el sistema de títulos ya existente).

**Fase 7 — Botín y economía**: cofres y objetos visibles para todos; el servidor concede cada objeto a un solo jugador (el primero válido). Rarezas, legendarios, malditos, consumibles, dinero individual y fondo común del equipo.

**Fase 8 — PvP, fuego amigo, robos y traiciones**: según la regla de la sala. Robar dinero/objetos al derrotar o al tocar a alguien por la espalda, palancas-trampa, cofres de emboscada, contratos secretos, sacrificar el fondo común, extracción adelantada abandonando al grupo. Cada traición se anuncia y deja una marca de "traidor" con consecuencias.

**Fase 9 — Eventos dinámicos**: jefes especiales, emboscadas, cofres malditos, salas secretas, escasez, decisiones grupales votadas, extracción de emergencia y **Duelo por el legendario**: aparece en el spawn, los aspirantes pelean, el ganador se lo lleva y el perdedor pierde dinero.

**Fase 10 — Persistencia y pruebas**: historial de partidas, victorias/derrotas, inventario y dinero guardados en el servidor con protección contra duplicados; pruebas automáticas con 2 a 8 clientes reales; guía de despliegue.

Cada fase termina funcionando antes de pasar a la siguiente, empezando por una partida real de 2 jugadores.

## Detalles técnicos

- Nuevo `multiplayer-server/` (Node 22, Colyseus 0.16, `@colyseus/schema`), importa `src/game/*` puro; `Game` gana una lista `players[]` y un modo `headless`. El jugador actual pasa a ser `players[0]` para no romper el modo solo.
- Cliente: `colyseus.js` en `src/game/net/`, el URL del servidor llega como `VITE_MP_SERVER_URL`.
- Autenticación: el cliente envía su token de sesión; el servidor lo verifica con las claves públicas del backend.
- Nuevas tablas: `mp_matches`, `mp_results`, `player_wallets`, `player_items` (id único por objeto), `ledger` de movimientos de dinero/objetos. Solo el servidor escribe (rol de servicio); los jugadores leen lo suyo.
- Estado de la partida solo en memoria del servidor; las cuentas, en la base de datos.
- Necesitarás: cuenta en Fly.io o Render y pegar ahí 2 valores que yo te indicaré (dirección del backend y clave de servicio, mediante su panel de secretos).

## Preguntas

1. ¿Te parece bien un servidor aparte (Fly.io/Render) para que el servidor mande de verdad? La alternativa sin servidor extra (un jugador hace de anfitrión) es gratis pero permite trampas.
2. ¿Copio los rankings y partidas del proyecto anterior? Necesitaría exportarlos tabla por tabla.
