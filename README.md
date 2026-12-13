[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/mist260314/deckbuilder-game/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/mist260314/deckbuilder-game/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

# ASHBOUND

**Every card you play burns to ash. Forge the ash into something stronger — or burn out with your deck.**

A complete roguelike deckbuilder that plays offline in a desktop browser from its own
static files. No build step, no network requests, no libraries: `game/index.html` plus
plain ES modules, inline SVG art and synthesized WebAudio sound.

## The hook: a burn economy

In most deckbuilders the question is *what to add*. In ASHBOUND it is *how fast to burn*:

- A played card does not go to a discard pile — it **burns into the ash pile** and is gone
  for the rest of the battle. Unplayed cards discard and reshuffle as usual.
- With **5 ash** you can **Forge** mid-battle: choose 1 of 3 powerful forged cards straight
  into your hand. Forged cards join your deck permanently, and the ash cools and returns
  to your deck after the battle — forging is how a deck grows teeth.
- But inside a battle your deck is finite fuel. **Burn it all with too little ash left
  to forge and you burn out** — run over.

## The run

- **12-floor node map** you route yourself: battles, elites (relic rewards), rests
  (heal / upgrade a card / gather kindling), events with real trade-offs, and
  **The Ashen Sovereign** — a two-phase boss that summons imps, then sheds its grey
  skin at half HP and burns white-hot.
- **Enemy intent is always shown** — attack (with exact damage), block, charge, hex,
  summon — and it is exactly what they will do. A charging enemy is your window.
- **18 core cards** (6 attacks / 6 skills / 6 powers, each with an upgraded form) plus
  **6 forged cards** that only the forge can make. Battle rewards are 3-choice or skip.
- **6 enemy kinds** plus the Kiln Knight elite and the Sovereign; **6 relics**
  (forge synergy, a phoenix revive, first-turn draw, and more).
- 3 Energy, draw 5, Block / Strength / Dexterity / Vulnerable / Weak / Thorns,
  seeded runs (same seed, same map and rewards), attract mode behind the title,
  ember-particle atmosphere, card-burn animation, damage numbers, synthesized sound.

## Controls

- **Mouse**: click a card to play it; with several enemies, click the card then the enemy.
  Click an enemy to target it. Forge and End Turn buttons sit by your hand.
- **Keyboard**: `1`–`9` play cards, `Space` ends the turn, `F` opens the forge, `Esc` closes overlays.

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Or open `game/index.html` from any static server. Screenshot poses:
`?shot=start|map|battle|forge&seed=1` (see `shots.json`).

## Handing in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored make.fun library. Outside the grader:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page and all CSS
- `game/src/data.js` — 24 cards, 8 enemies, 6 relics, 3 events
- `game/src/engine.js` — pure deterministic engine (map, battle, forge, rewards)
- `game/src/main.js` — screens, battle UI, attract mode, screenshot poses
- `game/src/art.js` — inline SVG enemy silhouettes and icons
- `game/src/audio.js` — WebAudio-synthesized sound, no audio files

MIT licensed. Original idea, names, art and sounds.
