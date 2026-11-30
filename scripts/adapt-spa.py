"""Adapta el proyecto (TanStack Start/Lovable) para empaquetarlo como SPA local: Windows (Tauri) o Android (Capacitor).
Uso: python scripts/adapt-spa.py   (idempotente)"""
import re

REMOTE = "https://ars-anima-project-beta.lovable.app"
BRIDGE = f'''const REMOTE = "{REMOTE}";
declare global {{ interface Window {{ Capacitor?: {{ isNativePlatform?: () => boolean }}; __TAURI_INTERNALS__?: unknown }} }}
// App nativa (Android/Windows): las funciones de servidor se piden al sitio publicado; sin red el juego sigue en local.
if (typeof window !== "undefined" && (window.Capacitor?.isNativePlatform?.() || window.__TAURI_INTERNALS__)) {{
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {{
    try {{
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const path = raw.startsWith(location.origin) ? raw.slice(location.origin.length) : raw;
      if (path.startsWith("/_serverFn") || path.startsWith("/api/")) {{
        if (!navigator.onLine) return Promise.reject(new TypeError("offline"));
        return original(typeof input === "string" || input instanceof URL ? REMOTE + path : new Request(REMOTE + path, input), init);
      }}
    }} catch {{ /* fetch normal */ }}
    return original(input, init);
  }};
}}
export {{}};
'''
open("src/mobile-bridge.ts", "w").write(BRIDGE)

p = "vite.config.ts"; s = open(p).read()
if "spa:" not in s:
    s = s.replace("  tanstackStart: {\n", "  tanstackStart: {\n    spa: { enabled: true, prerender: { outputPath: \"/index.html\" } },\n", 1)
    open(p, "w").write(s)
p = "src/routes/__root.tsx"; s = open(p).read()
if "mobile-bridge" not in s:
    s = s.replace('import appCss from "../styles.css?url";', 'import "../mobile-bridge";\nimport appCss from "../styles.css?url";', 1)
    open(p, "w").write(s)
print("ok")
