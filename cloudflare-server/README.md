# Servidor de salas de Ars Anima — Cloudflare Workers + Durable Objects

Servidor autoritativo gratuito. Cada sala es una instancia `GameRoom` (Durable Object con SQLite) que
simula la expedición compartida con el mismo motor del juego (`src/game/net/sim.ts`). `RoomDirectory`
guarda la lista de salas públicas. Comunicación por WebSockets con la API de hibernación.

- 2–4 jugadores por sala · salas públicas/privadas · código de invitación
- Simulación 20 Hz, posiciones 10 Hz, instantáneas 10 Hz; el cliente envía entradas 15 veces/s
- El cliente sólo manda entradas; daño, botín, puntuación y resultados los decide el servidor
- Reconexión: 60 s con un token secreto por plaza; en el lobby la sala hiberna (sin bucles)

## Rutas
| Ruta | Uso |
|---|---|
| `GET /health` | `{ ok, kind: "cf" }` (el juego lo usa para detectar este servidor) |
| `GET /rooms` | salas públicas abiertas |
| `POST /create` | crea una sala → `{ code }` |
| `GET /ws/:code` | WebSocket (`?name=&token=&vaultId=` o `?reconnect=`) |

## Desplegar (una vez)
```bash
cd cloudflare-server
npm install
npx wrangler login          # abre el navegador con tu cuenta de Cloudflare
npx wrangler deploy         # publica en https://ars-anima-rooms.<tu-subdominio>.workers.dev
```
El juego ya apunta a `https://ars-anima-rooms.nightbhgs10.workers.dev`. Si tu dirección es otra,
pégala en el juego (Multijugador → dirección del servidor) o cambia `DEFAULT_SERVER` en `src/game/net/client.ts`.

### Opcional: guardar resultados en las cuentas
En `wrangler.jsonc → vars` completa `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (públicas) y `APP_URL`
(la dirección publicada del juego). Luego:
```bash
npx wrangler secret put MP_SERVER_SECRET   # el mismo valor que el secreto MP_SERVER_SECRET del juego
```
Sin esto se juega igual como invitado, pero no se guardan resultados ni el arcón.

## Desde GitHub
Cloudflare → Workers & Pages → Create → Import a repository → elige el repo, directorio raíz
`cloudflare-server`, comando de despliegue `npx wrangler deploy`. Cada push lo vuelve a publicar.

## Probar en local
```bash
npx wrangler dev --port 8787
```
Y en el juego usa `http://127.0.0.1:8787` como dirección del servidor.

## Cuotas gratuitas (orientativo)
Cada mensaje entrante cuenta 1/20 de petición. Con 4 jugadores (60 entradas/s) son ~3 peticiones/s:
el límite diario de 100 000 da ~9 h de partida de 4 jugadores al día. Una sala en partida permanece
despierta (duración), una sala en el lobby hiberna.

## Supervisión
- `GET /metrics` → salas abiertas y contadores diarios de 7 días (`joins`, `refused`, `reconnects`, `drops`, `leaves`, `matches_started`, `matches_finished`, `rooms_closed`, `tick_errors`, `results_saved`, `results_failed`).
- Cada evento se registra como JSON (`{"ev": "...", "room": "..."}`): Cloudflare → Workers → ars-anima-rooms → Logs, o `npx wrangler tail`.

## Prueba con dos navegadores
```bash
GAME_URL=https://<tu-juego-publicado> SERVER_URL=https://ars-anima-rooms.<sub>.workers.dev python3 e2e/two-browsers.py
```
