// Empaqueta el servidor: los recursos gráficos/sonoros que importa el motor se sustituyen por cadenas vacías
// (el servidor no dibuja), manteniendo el Worker muy por debajo del límite del plan gratuito.
import { build } from "esbuild";
import path from "node:path";
const stubAssets = { name: "stub-assets", setup(b) {
  b.onResolve({ filter: /\.(png|jpe?g|webp|mp3|ogg|wav|svg)(\?.*)?$/ }, a => ({ path: a.path, namespace: "stub" }));
  b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export default ''", loader: "js" }));
} };
await build({
  entryPoints: ["src/worker.ts"], outfile: "build/worker.js", bundle: true, format: "esm", platform: "neutral", target: "es2022",
  minify: true, conditions: ["workerd", "worker", "browser"], mainFields: ["module", "main"], external: ["cloudflare:*", "node:*"],
  alias: { "@": path.resolve("../src") }, plugins: [stubAssets], logLevel: "warning",
});
console.log("build/worker.js listo");
