// MapLibre GL 6 calcule l'adresse de son worker à partir du fichier empaqueté par Next.js,
// et ce fichier n'y est pas copié : la carte échoue avec « Worker failed to load ».
// On copie donc le worker dans public/ (servi tel quel) et LiveMap.tsx le déclare via setWorkerUrl().
// Lancé automatiquement : postinstall, predev, prebuild. Le fichier généré n'est pas versionné.
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs");
const targetDir = join(root, "public", "maplibre");

if (!existsSync(source)) {
  console.error("maplibre-gl n'est pas installé : lancer `npm install` d'abord.");
  process.exit(1);
}
mkdirSync(targetDir, { recursive: true });
copyFileSync(source, join(targetDir, "maplibre-gl-worker.mjs"));
console.log("Worker MapLibre copié dans public/maplibre/");
