// CINDER CLASH entry builder (Node 22+, standard library only).
//
// The game is the plain static game/ folder beside this file — no bundler, no runtime
// network requests. This script copies game/ and screenshots/ into the output directory
// (MAKEFUN_OUTPUT_DIR locally, /output in the grader) and asks the vendored make.fun library
// to write dossier.json, the summary the judge reads.
//
//   node serve.ts                      # play it at http://localhost:8080
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });

// game/: every static file the browser loads.
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

// screenshots/: four JPEGs captured from the live game; the first by name is the cover.
const shotsOut = join(out, 'screenshots');
mkdirSync(shotsOut, { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), shotsOut, { recursive: true });
}

// The scorer's caps, repeated here so a local run refuses what the grader would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countFiles(dir) {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) total += countFiles(path);
    else total += 1;
  }
  return total;
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const bytes = Buffer.byteLength(dossier);
  const shown = readdirSync(shotsOut).filter((name) => !name.startsWith('.')).sort();
  console.log(`CINDER CLASH: dossier.json written (${bytes} bytes)`);
  console.log(`  game files: ${countFiles(join(out, 'game'))}`);
  console.log(`  screenshots: ${shown.length} (${shown.join(', ')})`);
  for (const name of shown) {
    const size = statSync(join(shotsOut, name)).size;
    console.log(`    ${name}: ${size} bytes`);
  }
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`main.ts: buildDossier refused this entry: ${error.message}`);
  console.error(`  cap check: ${DOSSIER_MAX_IMAGES} images, ${DOSSIER_MAX_BYTES} bytes each`);
  process.exitCode = 1;
}
