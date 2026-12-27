// MapLibre GL 6 calcule l'adresse de son worker à partir du fichier empaqueté par Next.js,
// et ce fichier n'y est pas copié : la carte échoue avec « Worker failed to load ».
// On copie donc le worker dans public/ (servi tel quel) et LiveMap.tsx le déclare via setWorkerUrl().
// Lancé automatiquement : postinstall, predev, prebuild. Le fichier généré n'est pas versionné.
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const candidates = [
  join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs"),
  join(root, "..", "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs"),
];

try {
  const pkgPath = require.resolve("maplibre-gl/package.json");
  candidates.unshift(join(dirname(pkgPath), "dist", "maplibre-gl-worker.mjs"));
} catch {
  // Fallback to explicit candidate paths below.
}

const source = candidates.find((candidate) => existsSync(candidate));
const targetDir = join(root, "public", "maplibre");

if (!source) {
  console.warn("maplibre-gl worker introuvable : lancer `npm install` si nécessaire.");
  process.exit(0);
}
mkdirSync(targetDir, { recursive: true });
copyFileSync(source, join(targetDir, "maplibre-gl-worker.mjs"));
console.log("Worker MapLibre copié dans public/maplibre/");
