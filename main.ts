// ASHBOUND — a roguelike deckbuilder where every card you play burns to ash
// (Node 22, standard library only).
//
// The game itself is this directory's game/ folder: plain static files a
// desktop browser loads offline (game/index.html plus its ES modules, no
// library and no network request). This program hands it in: it copies
// game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Play: climb 12 floors of node map (battles, elites, rests, events, the
// Ashen Sovereign). Played cards burn into the ash pile instead of a
// discard pile; spend 5 ash to forge a powerful card into your hand.
// Enemy intent is always shown. 18 core cards, 6 forged cards, 6 enemy
// kinds plus an elite and a two-phase boss, 6 relics, attract mode behind
// the title, synthesized WebAudio sound.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Validate the hand-in before writing it: the game entry point must exist
// and reference only files that ship beside it, the game tree must fit the
// dossier caps, screenshots must be 3-4 real JPEG/PNG images within the
// size cap, and the dossier the library builds must parse as JSON. Fail
// loudly rather than hand in a broken bundle.
function validateOutput(dossier: Uint8Array): string[] {
  const problems: string[] = [];
  const indexPath = join(out, 'game', 'index.html');
  if (!existsSync(indexPath)) {
    problems.push('game/index.html missing');
  } else {
    const html = readFileSync(indexPath, 'utf8');
    for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const ref = m[1];
      if (/^(https?:|data:|#)/.test(ref)) {
        problems.push(`game/index.html references external resource: ${ref}`);
      } else if (!existsSync(join(out, 'game', ref))) {
        problems.push(`game/index.html references missing file: ${ref}`);
      }
    }
  }
  let gameFiles = 0, gameBytes = 0;
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else { gameFiles++; gameBytes += statSync(p).size; }
    }
  };
  if (existsSync(join(out, 'game'))) walk(join(out, 'game'));
  if (gameFiles > caps.game_max_files) problems.push(`game/: ${gameFiles} files over cap ${caps.game_max_files}`);
  if (gameBytes > caps.game_max_bytes) problems.push(`game/: ${gameBytes} bytes over cap ${caps.game_max_bytes}`);
  const shots = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).filter((f) => /\.(png|jpe?g)$/i.test(f))
    : [];
  if (shots.length < 3 || shots.length > 4) problems.push(`screenshots: ${shots.length} images, want 3-4`);
  for (const shot of shots) {
    const p = join(out, 'screenshots', shot);
    const size = statSync(p).size;
    if (size > caps.screenshots.max_bytes) problems.push(`screenshots/${shot}: ${size} bytes over cap`);
    const head = readFileSync(p).subarray(0, 8);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    if (!isJpeg && !isPng) problems.push(`screenshots/${shot}: not a JPEG or PNG image`);
  }
  try {
    JSON.parse(new TextDecoder().decode(dossier));
  } catch {
    problems.push('dossier.json does not parse as JSON');
  }
  if (dossier.length > 1572864) problems.push(`dossier.json: ${dossier.length} bytes over 1.5 MiB`);
  return problems;
}

try {
  const dossier = buildDossier(out, caps);
  const problems = validateOutput(dossier);
  if (problems.length) {
    console.error(`main.ts: output validation failed:\n  ${problems.join('\n  ')}`);
    process.exitCode = 1;
  } else {
    writeFileSync(join(out, 'dossier.json'), dossier);
    console.log(`main.ts: ASHBOUND dossier written (${dossier.length} bytes), output validated`);
  }
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
