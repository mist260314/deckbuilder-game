// ASHBOUND engine — pure, deterministic, no DOM. The UI in main.js renders
// this state; the headless tests drive it directly. Same seed, same run:
// same map, same shuffles, same rewards.
//
// The burn economy: a played card does not go to a discard pile, it burns
// into the ash pile. Spend FORGE_COST ash to forge a powerful card into
// your hand. Ash spent forging is gone for the run (those cards are the
// material), unspent ash cools and returns to your deck after the battle,
// and a forged card joins your deck for good. Burn your whole deck with
// too little ash to forge and you burn out with it.

import { CARDS, ENEMIES, RELICS, EVENTS, REWARD_POOL, FORGE_POOL, STARTING_DECK, FORGE_COST } from './data.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (n) => Math.floor(next() * n);
  next.range = (a, b) => a + next.int(b - a + 1);
  next.pick = (arr) => arr[next.int(arr.length)];
  next.shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = next.int(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  next.sample = (arr, n) => next.shuffle([...arr]).slice(0, n);
  return next;
}

let uidCounter = 1;
export function makeCard(id, upgraded = false, forged = false) {
  return { uid: uidCounter++, id, upgraded, forged };
}
export function cardDef(card) {
  const base = CARDS[card.id];
  if (card.upgraded && base.up) return { ...base, ...base.up, fx: base.up.fx || base.fx };
  return base;
}

export const FLOORS = 12;

// 12-floor node map. Floor 1 is always a battle, floor 6 a rest, floor 11 a
// rest before the Sovereign on floor 12. Elites appear from floor 4.
export function generateMap(rng) {
  const layers = [];
  for (let floor = 1; floor <= FLOORS; floor++) {
    let count;
    if (floor === 1 || floor === FLOORS) count = floor === 1 ? 2 : 1;
    else if (floor === 6 || floor === 11) count = 2;
    else count = rng.range(2, 3);
    const nodes = [];
    for (let i = 0; i < count; i++) {
      let type;
      if (floor === FLOORS) type = 'boss';
      else if (floor === 1) type = 'battle';
      else if (floor === 6 || floor === 11) type = i === 0 ? 'rest' : rng.pick(['rest', 'event']);
      else {
        const roll = rng();
        if (floor >= 4 && roll < 0.22) type = 'elite';
        else if (roll < 0.38) type = 'event';
        else if (roll < 0.48) type = 'rest';
        else type = 'battle';
      }
      nodes.push({ id: `f${floor}n${i}`, floor, index: i, type, next: [], done: false });
    }
    layers.push(nodes);
  }
  for (let f = 0; f < FLOORS - 1; f++) {
    const cur = layers[f], nxt = layers[f + 1];
    for (const node of cur) {
      const clamp = (i) => Math.max(0, Math.min(nxt.length - 1, i));
      const span = nxt.length === 1 ? [0]
        : [...new Set([clamp(node.index), clamp(node.index + (rng() < 0.6 ? 1 : 0)), clamp(node.index - (rng() < 0.35 ? 1 : 0))])];
      node.next = span.map((i) => nxt[i].id);
    }
    // every next-layer node must be reachable from somewhere
    for (const target of nxt) {
      if (!cur.some((n) => n.next.includes(target.id))) {
        const from = cur[Math.min(cur.length - 1, target.index)];
        from.next.push(target.id);
      }
    }
  }
  return layers;
}

export function newRun(seed) {
  const rng = makeRng(seed);
  return {
    seed, rng,
    hp: 72, maxHp: 72,
    deck: STARTING_DECK.map((id) => makeCard(id)),
    relics: [], phoenixUsed: false,
    map: generateMap(rng),
    floor: 0, currentNodeId: null,
    battlesWon: 0, elitesSlain: 0, cardsForged: 0, cardsBurned: 0,
    over: false, won: false,
  };
}

export function reachableNodes(run) {
  if (run.floor === 0) return run.map[0];
  const cur = run.map[run.floor - 1].find((n) => n.id === run.currentNodeId);
  if (!cur) return [];
  return run.map[run.floor].filter((n) => cur.next.includes(n.id));
}

function encounterFor(run, type) {
  const rng = run.rng, floor = run.floor;
  if (type === 'boss') return ['ashen_sovereign'];
  if (type === 'elite') return ['kiln_knight'];
  const normals = Object.keys(ENEMIES).filter((id) => ENEMIES[id].tier === 'normal');
  if (floor >= 7 && rng() < 0.55) return rng.sample(normals, 2);
  if (floor >= 4 && rng() < 0.3) return rng.sample(normals, 2);
  return [rng.pick(normals)];
}

export function startBattle(run, type) {
  const scale = 1 + (run.floor - 1) * 0.06;
  const enemies = encounterFor(run, type).map((id, i) => {
    const def = ENEMIES[id];
    const hp = Math.round(def.hp * (def.tier === 'normal' ? scale : 1));
    return {
      uid: `e${i}`, id, name: def.name, hp, maxHp: hp, block: 0,
      strength: 0, vuln: 0, weak: 0, patternIndex: run.rng.int(def.pattern.length),
      phase: 1, intent: null,
    };
  });
  const battle = {
    run, type, enemies, turn: 0,
    draw: run.rng.shuffle(run.deck.map((c) => ({ ...c }))),
    hand: [], discard: [], ash: [], spentAsh: [], powers: [],
    energy: 0, block: 0, strength: 0, dexterity: 0, thorns: 0,
    vuln: 0, weak: 0, blockPerTurn: 0, energyPerTurn: 0, drawPerTurn: 0,
    log: [], finished: false, victory: false, burnedOut: false,
  };
  // The Ember Heart: every battle starts with 3 ash already smouldering in
  // the crucible, so the first forge lands inside the first two turns
  // instead of after five played cards. The Coal Charm stokes it to a
  // full, forge-ready 5.
  const preload = 3 + (run.relics.includes('coal_charm') ? 2 : 0);
  for (let i = 0; i < preload && battle.draw.length > 5; i++) battle.ash.push(battle.draw.pop());
  if (battle.ash.length) {
    battle.log.push(`The Ember Heart smoulders — you begin with ${battle.ash.length} ash in the crucible.`);
  }
  if (run.relics.includes('soot_crown') && (type === 'elite' || type === 'boss')) battle.strength += 2;
  for (const e of enemies) rollIntent(battle, e);
  startTurn(battle, true);
  return battle;
}

export function intentOf(enemy) {
  const def = ENEMIES[enemy.id];
  const pattern = enemy.phase === 2 && def.phase2 ? def.phase2 : def.pattern;
  return pattern[enemy.patternIndex % pattern.length];
}
function rollIntent(battle, enemy) {
  enemy.intent = { ...intentOf(enemy) };
  if (enemy.intent.kind === 'attack') {
    enemy.intent.dmg = Math.max(0, enemy.intent.dmg + enemy.strength);
  }
}

export function drawCards(battle, n) {
  let drawn = 0;
  while (drawn < n) {
    if (battle.draw.length === 0) {
      if (battle.discard.length === 0) break;
      battle.draw = battle.run.rng.shuffle(battle.discard);
      battle.discard = [];
    }
    if (battle.hand.length >= 10) break;
    battle.hand.push(battle.draw.pop());
    drawn++;
  }
  return drawn;
}

export function startTurn(battle, first = false) {
  battle.turn++;
  battle.block = 0;
  battle.energy = 3 + battle.energyPerTurn;
  if (battle.blockPerTurn) battle.block += battle.blockPerTurn;
  const bonus = first && battle.run.relics.includes('cracked_bell') ? 2 : 0;
  drawCards(battle, 5 + battle.drawPerTurn + bonus);
  if (battle.hand.length === 0 && battle.draw.length === 0 && battle.discard.length === 0) {
    if (battle.ash.length < FORGE_COST) {
      battle.finished = true; battle.burnedOut = true;
      battle.log.push('The deck is ash, and the ash is not enough. You burn out.');
    } else {
      battle.log.push('Nothing left to draw — forge from the ash, or burn.');
    }
  }
}

function damageEnemy(battle, enemy, raw, events) {
  let dmg = raw;
  if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  const dealt = dmg - blocked;
  enemy.hp -= dealt;
  events.push({ kind: 'enemyHit', uid: enemy.uid, dmg: dealt, blocked, died: enemy.hp <= 0 });
  if (enemy.id === 'ashen_sovereign' && enemy.phase === 1 && enemy.hp > 0 && enemy.hp <= enemy.maxHp / 2) {
    enemy.phase = 2; enemy.strength += 2; enemy.patternIndex = 0;
    rollIntent(battle, enemy);
    events.push({ kind: 'bossPhase', uid: enemy.uid });
    battle.log.push('The Sovereign sheds its grey skin — it burns white now.');
  }
  return dealt;
}

export function livingEnemies(battle) { return battle.enemies.filter((e) => e.hp > 0); }

export function canPlay(battle, card) {
  return !battle.finished && cardDef(card).cost <= battle.energy;
}

export function playCard(battle, uid, targetUid) {
  const events = [];
  const idx = battle.hand.findIndex((c) => c.uid === uid);
  if (idx === -1 || battle.finished) return events;
  const card = battle.hand[idx];
  const def = cardDef(card);
  if (def.cost > battle.energy) return events;
  battle.energy -= def.cost;
  battle.hand.splice(idx, 1);
  const fx = def.fx;
  const glassBonus = card.forged && battle.run.relics.includes('glass_heart') ? 4 : 0;
  const targets = fx.all ? livingEnemies(battle)
    : [livingEnemies(battle).find((e) => e.uid === targetUid) || livingEnemies(battle)[0]].filter(Boolean);

  if (fx.dmg) {
    for (const t of targets) {
      for (let h = 0; h < (fx.hits || 1) && t.hp > 0; h++) {
        damageEnemy(battle, t, Math.max(0, fx.dmg + glassBonus + battle.strength - (battle.weak > 0 ? 2 : 0)), events);
      }
    }
  }
  for (const t of targets) {
    if (fx.vuln) t.vuln += fx.vuln;
    if (fx.weak) t.weak += fx.weak;
  }
  if (fx.block) battle.block += fx.block + glassBonus + battle.dexterity;
  if (fx.draw) drawCards(battle, fx.draw);
  if (fx.energy) battle.energy += fx.energy;
  if (fx.heal) battle.run.hp = Math.min(battle.run.maxHp, battle.run.hp + fx.heal);
  if (fx.strength) battle.strength += fx.strength;
  if (fx.dexterity) battle.dexterity += fx.dexterity;
  if (fx.thorns) battle.thorns += fx.thorns;
  if (fx.blockPerTurn) battle.blockPerTurn += fx.blockPerTurn;
  if (fx.energyPerTurn) battle.energyPerTurn += fx.energyPerTurn;
  if (fx.drawPerTurn) battle.drawPerTurn += fx.drawPerTurn;
  if (fx.ash) {
    for (let i = 0; i < fx.ash && battle.draw.length; i++) battle.ash.push(battle.draw.pop());
  }
  // The card burns. Powers burn too — their effect stays, the card is ash.
  battle.ash.push(card);
  battle.run.cardsBurned++;
  if (def.type === 'power') battle.powers.push(card);
  events.push({ kind: 'cardPlayed', uid: card.uid, id: card.id });
  battle.log.push(`Played ${def.name} — it burns to ash (${battle.ash.length} ash).`);
  checkBattleEnd(battle, events);
  return events;
}

export function forgeOptions(battle) {
  return battle.run.rng.sample(FORGE_POOL, 3);
}
export function canForge(battle) {
  return !battle.finished && battle.ash.length >= FORGE_COST && battle.hand.length < 10;
}
// Spend the oldest ash first so a forged card in the pile survives longest.
export function forge(battle, cardId) {
  if (!canForge(battle) || !FORGE_POOL.includes(cardId)) return null;
  battle.spentAsh.push(...battle.ash.splice(0, FORGE_COST));
  const card = makeCard(cardId, false, true);
  battle.hand.push(card);
  battle.run.cardsForged++;
  battle.log.push(`Forged ${CARDS[cardId].name} from ${FORGE_COST} ash.`);
  return card;
}

function hurtPlayer(battle, raw, events, sourceUid) {
  const run = battle.run;
  let dmg = raw;
  if (battle.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(battle.block, dmg);
  battle.block -= blocked;
  const dealt = dmg - blocked;
  run.hp -= dealt;
  events.push({ kind: 'playerHit', dmg: dealt, blocked, sourceUid });
  if (battle.thorns > 0 && sourceUid) {
    const src = battle.enemies.find((e) => e.uid === sourceUid);
    if (src && src.hp > 0) damageEnemy(battle, src, battle.thorns, events);
  }
  if (run.hp <= 0 && run.relics.includes('phoenix_feather') && !run.phoenixUsed) {
    run.phoenixUsed = true;
    run.hp = Math.max(1, Math.floor(run.maxHp * 0.25));
    events.push({ kind: 'phoenix' });
    battle.log.push('The Phoenix Feather burns — you rise at 25% HP.');
  }
  return dealt;
}

export function endTurn(battle) {
  const events = [];
  if (battle.finished) return events;
  battle.discard.push(...battle.hand);
  battle.hand = [];
  for (const enemy of livingEnemies(battle)) {
    const intent = enemy.intent;
    enemy.block = 0;
    if (intent.kind === 'attack') {
      const effDmg = Math.max(0, intent.dmg - (enemy.weak > 0 ? 2 : 0));
      for (let h = 0; h < (intent.hits || 1); h++) hurtPlayer(battle, effDmg, events, enemy.uid);
      battle.log.push(`${enemy.name} attacks for ${effDmg}${intent.hits > 1 ? ` x${intent.hits}` : ''}.`);
    } else if (intent.kind === 'block') {
      enemy.block += intent.block;
      battle.log.push(`${enemy.name} armours itself (+${intent.block} Block).`);
    } else if (intent.kind === 'charge') {
      enemy.strength += intent.str;
      battle.log.push(`${enemy.name} charges up (+${intent.str} Strength).`);
    } else if (intent.kind === 'hex') {
      if (intent.vuln) battle.vuln += intent.vuln;
      if (intent.weak) battle.weak += intent.weak;
      battle.log.push(`${enemy.name} hexes you.`);
    } else if (intent.kind === 'summon') {
      if (livingEnemies(battle).length < 3) {
        const def = ENEMIES.cinder_imp;
        const imp = { uid: `e${battle.enemies.length}`, id: 'cinder_imp', name: def.name,
          hp: def.hp, maxHp: def.hp, block: 0, strength: 0, vuln: 0, weak: 0,
          patternIndex: 0, phase: 1, intent: null };
        battle.enemies.push(imp);
        rollIntent(battle, imp);
        events.push({ kind: 'summon', uid: imp.uid });
        battle.log.push(`${enemy.name} summons a Cinder Imp.`);
      }
    }
    if (enemy.vuln > 0) enemy.vuln--;
    if (enemy.weak > 0) enemy.weak--;
    enemy.patternIndex++;
    if (enemy.hp > 0) rollIntent(battle, enemy);
    if (battle.run.hp <= 0) break;
  }
  if (battle.vuln > 0) battle.vuln--;
  if (battle.weak > 0) battle.weak--;
  checkBattleEnd(battle, events);
  if (!battle.finished) startTurn(battle);
  return events;
}

function checkBattleEnd(battle, events) {
  if (battle.finished) return;
  if (battle.run.hp <= 0) {
    battle.finished = true; battle.victory = false;
    events.push({ kind: 'defeat' });
  } else if (livingEnemies(battle).length === 0) {
    battle.finished = true; battle.victory = true;
    events.push({ kind: 'victory' });
  }
}

// After the battle: ash (spent and unspent) cools and returns to the deck,
// and forged cards still in play join the deck permanently.
export function settleBattle(battle) {
  const run = battle.run;
  const kept = [...battle.draw, ...battle.hand, ...battle.discard, ...battle.ash, ...battle.spentAsh];
  const seen = new Set();
  run.deck = kept.filter((c) => (seen.has(c.uid) ? false : seen.add(c.uid)));
  if (battle.victory) {
    run.battlesWon++;
    if (battle.type === 'elite') run.elitesSlain++;
  }
  return run.deck;
}

export function rewardChoices(run, type) {
  const pool = REWARD_POOL.filter((id) => type === 'elite' || type === 'boss' || CARDS[id].rarity !== 'rare' || run.rng() < 0.35);
  return run.rng.sample(pool, 3).map((id) => makeCard(id, type === 'elite' && run.rng() < 0.4));
}
export function relicChoices(run) {
  const left = Object.keys(RELICS).filter((id) => !run.relics.includes(id));
  return run.rng.sample(left, Math.min(3, left.length));
}
export function gainRelic(run, id) {
  if (!run.relics.includes(id)) run.relics.push(id);
  if (id === 'ember_compass') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
}
export function applyEventChoice(run, event, choiceIndex) {
  const fx = event.choices[choiceIndex].fx;
  const notes = [];
  if (fx.heal) { run.hp = Math.min(run.maxHp, run.hp + fx.heal); notes.push(`Healed ${fx.heal} HP.`); }
  if (fx.hurt) { run.hp -= fx.hurt; notes.push(`Lost ${fx.hurt} HP.`); }
  if (fx.maxHp) { run.maxHp += fx.maxHp; run.hp += fx.maxHp; notes.push(`Max HP +${fx.maxHp}.`); }
  if (fx.relic) {
    const left = Object.keys(RELICS).filter((id) => !run.relics.includes(id));
    if (left.length) { const id = run.rng.pick(left); gainRelic(run, id); notes.push(`Gained relic: ${RELICS[id].name}.`); }
  }
  if (fx.upgradeRandom) {
    const plain = run.deck.filter((c) => !c.upgraded && CARDS[c.id].up);
    if (plain.length) { const c = run.rng.pick(plain); c.upgraded = true; notes.push(`Upgraded ${CARDS[c.id].name}.`); }
  }
  if (fx.addCards) {
    for (let i = 0; i < fx.addCards; i++) {
      const id = run.rng.pick(REWARD_POOL);
      run.deck.push(makeCard(id));
      notes.push(`Added ${CARDS[id].name} to your deck.`);
    }
  }
  if (fx.addCard) { run.deck.push(makeCard(fx.addCard)); notes.push(`Added ${CARDS[fx.addCard].name} to your deck.`); }
  if (run.hp <= 0) { run.over = true; run.won = false; }
  return notes;
}
export function pickEvent(run) { return run.rng.pick(EVENTS); }

export function runScore(run) {
  return run.battlesWon * 100 + run.elitesSlain * 250 + run.cardsForged * 40
    + run.floor * 60 + (run.won ? 1000 : 0) + Math.max(0, run.hp) * 2;
}
