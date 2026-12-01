process.env.SUPABASE_URL ??= "https://c--3c56e56b-d8d8-4d20-bbe1-739f31eb92f6-prod.lovable.cloud";
process.env.SUPABASE_PUBLISHABLE_KEY ??= "sb_publishable_dOLEPnR9PQuxrFwaepc_7w_jov7143Z";
const { app, BrowserWindow, dialog, net, shell, ipcMain } = require("electron");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { Readable, pipeline } = require("node:stream");
const { pathToFileURL } = require("node:url");

const PORT = 20000 + ([...app.getName()].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) % 12000);
const HOST = `127.0.0.1:${PORT}`;
const { publicOrigin, createAttempt, acceptSession } = require('./desktop-auth.cjs');
let mainWindow, authAttempt, pendingSession;
const configFile = () => path.join(app.getPath('userData'), 'online-origin.json');
function readOrigin() { try { return publicOrigin(JSON.parse(fs.readFileSync(configFile(), 'utf8')).origin); } catch { return ''; } }
function ownSender(event) { return !!mainWindow && event.sender === mainWindow.webContents && new URL(event.sender.getURL()).origin === `http://${HOST}`; }
ipcMain.handle('desktop:configuration', event => ownSender(event) ? { origin: readOrigin() } : { origin: '' });
ipcMain.handle('desktop:configure', (event, raw) => {
  if (!ownSender(event)) return { error: 'Solicitud inválida.' };
  try { const origin=publicOrigin(raw);fs.mkdirSync(app.getPath('userData'),{recursive:true});fs.writeFileSync(configFile(),JSON.stringify({origin}));return {}; } catch {return {error:'Usa la dirección HTTPS del juego publicado, sin rutas.'};}
});
ipcMain.handle('desktop:sign-in', async event => {
  if (!ownSender(event)) return { error: 'Solicitud inválida.' };
  const origin=readOrigin();if(!origin)return { error: 'Primero configura la dirección del juego publicado.' };
  try { authAttempt?.key.fill(0);authAttempt=createAttempt(origin,PORT);pendingSession=null;await shell.openExternal(authAttempt.url);return {}; } catch {return {error:'No se pudo abrir el navegador.'};}
});
ipcMain.handle('desktop:take-session', event => { if(!ownSender(event))return null;const session=pendingSession;pendingSession=null;return session; });
const DIST = path.join(__dirname, "dist");
const SERVER = ["index.mjs", "index.js"].map((f) => path.join(DIST, "server", f)).find((f) => fs.existsSync(f));
const CLIENT = SERVER ? path.join(DIST, "client") : DIST;

async function fileResponse(file, range) {
  const { size } = fs.statSync(file);
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(range ?? "") ?? [];
  const start = from ? Number(from) : Math.max(size - Number(to || size), 0);
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  const partial = Boolean(from || to) && start <= end;
  const response = await net.fetch(pathToFileURL(file).href, partial ? { headers: { range: `bytes=${start}-${end}` } } : undefined);
  const type = response.headers.get("content-type") ?? "application/octet-stream";
  const headers = { "content-type": type, "accept-ranges": "bytes", "content-length": String(partial ? end - start + 1 : size) };
  if (partial) headers["content-range"] = `bytes ${start}-${end}/${size}`;
  return new Response(response.body, { status: partial ? 206 : 200, headers });
}

let appServer;
async function respond(req) {
  const url = new URL(req.url, `http://${HOST}`);
  if(url.pathname==='/desktop-auth/callback') {
    if(req.method!=='GET')return new Response('Método inválido',{status:405});
    // The browser holds encrypted data in the fragment, which is never sent as a URL request.
    const html=`<!doctype html><meta charset="utf-8"><title>Ars Anima · Volver al juego</title><p id="status">Devolviendo la sesión al juego…</p><script>const payload=new URLSearchParams(location.hash.slice(1)).get('payload');history.replaceState(null,'',location.pathname+location.search);fetch('/desktop-auth/complete'+location.search,{method:'POST',headers:{'Content-Type':'application/json'},body:payload??''}).then(r=>{document.getElementById('status').textContent=r.ok?'Sesión devuelta. Puedes cerrar esta pestaña y volver al juego.':'La solicitud venció. Vuelve al juego e inicia sesión de nuevo.';});</script>`;
    return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer', 'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; connect-src 'self'"}});
  }
  if(url.pathname==='/desktop-auth/complete') {
    if(req.method!=='POST'||req.headers.origin!==`http://${HOST}`)return new Response('Solicitud inválida',{status:403});
    let body='';for await(const chunk of req){body+=chunk;if(body.length>16000)return new Response('Respuesta demasiado grande',{status:413});}
    try { pendingSession=acceptSession(authAttempt,url.searchParams.get('state'),body);mainWindow?.webContents.send('desktop:session-ready');mainWindow?.focus();return new Response('OK',{headers:{'Cache-Control':'no-store'}}); }catch{return new Response('Solicitud vencida o inválida',{status:403});}
  }
  const file = path.join(CLIENT, decodeURIComponent(url.pathname));
  if (file.startsWith(CLIENT + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    return fileResponse(file, req.headers.range);
  }
  if (!SERVER) return fileResponse(path.join(CLIENT, "index.html"));
  appServer ??= (await import(pathToFileURL(SERVER).href)).default;
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) headers.set(name, String(value));
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const request = new Request(url, { method: req.method, headers, body });
  const response = await appServer.fetch(request, {}, { waitUntil() {}, passThroughOnException() {} });
  const responseHeaders = new Headers(response.headers);
  for (const name of ["content-encoding", "content-length", "transfer-encoding"]) responseHeaders.delete(name);
  return new Response(response.body, { status: response.status, headers: responseHeaders });
}

const server = http.createServer(async (req, res) => {
  const site = req.headers["sec-fetch-site"];
  const navigation = req.method === "GET" && req.headers["sec-fetch-mode"] === "navigate" && req.headers["sec-fetch-dest"] === "document";
  if (req.headers.host !== HOST || (site && site !== "same-origin" && site !== "none" && !navigation)) return res.writeHead(403).end();
  try {
    const response = await respond(req);
    const headers = Object.fromEntries(response.headers);
    const cookies = response.headers.getSetCookie();
    if (cookies.length) headers["set-cookie"] = cookies;
    res.writeHead(response.status, headers);
    if (response.body) pipeline(Readable.fromWeb(response.body), res, () => {});
    else res.end();
  } catch (error) {
    console.error(error);
    res.writeHead(500).end(String(error));
  }
});

function createWindow() {
  const win = new BrowserWindow({ width: 1280, height: 800, autoHideMenuBar: true, backgroundColor: "#0b0710", webPreferences: { preload: path.join(__dirname,"preload.cjs"), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  mainWindow=win;
  win.loadURL(`http://${HOST}/`);
}

app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("ignore-gpu-blocklist");
app.on("web-contents-created", (_event, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    const own = `${URL.parse(contents.getURL())?.origin}/`;
    if (url === "about:blank" || url.startsWith(own) || url.startsWith(`blob:${own}`)) return { action: "allow" };
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
});

if (!app.requestSingleInstanceLock()) app.exit(0);
app.on("second-instance", () => {
  const [win] = BrowserWindow.getAllWindows();
  if (win?.isMinimized()) win.restore();
  win?.focus();
});
app.on("window-all-closed", () => app.quit());
app.whenReady().then(() => {
  server.once("error", (error) => {
    dialog.showErrorBox(app.getName(), `Could not start: port ${PORT} is in use (${error.code}).`);
    app.quit();
  });
  server.listen(PORT, "127.0.0.1", createWindow);
});
