// Lantern Terraces — hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ to /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json with the
// kit's buildDossier, byte-identical on every run: sorted copies, no clocks,
// no randomness, no network.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";
import type { DossierCaps } from "./vendor/makefun-game.ts";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const lanternTerracesCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryTree(name: string): void {
  const source = join(repoRoot, name);
  const destination = join(outputDir, name);
  mkdirSync(destination, { recursive: true });
  if (existsSync(source)) {
    cpSync(source, destination, { recursive: true, force: true });
  }
}

function handInLanternTerraces(): void {
  mkdirSync(outputDir, { recursive: true });
  copyEntryTree("game");
  copyEntryTree("screenshots");
  const dossier = buildDossier(outputDir, lanternTerracesCaps);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(`Lantern Terraces handed in: dossier.json ${dossier.length} bytes`);
}

handInLanternTerraces();
