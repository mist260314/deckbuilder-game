// ASHBOUND — card, enemy and relic catalogues.
// Every card burns to ash when played. Ash is spent (5 at a time) to forge
// one of the six forged cards straight into your hand.

export const FORGE_COST = 5;

// type: attack | skill | power. rarity: common | uncommon | rare | forged.
// fx keys the engine understands: dmg, hits, block, draw, energy, ash,
// strength, dexterity, vuln, weak, heal, thorns, blockPerTurn, energyPerTurn,
// drawPerTurn, exhaustSelf (powers stay in play), all (hit every enemy).
export const CARDS = {
  // ---- attacks (6) ----
  ember_strike: { name: 'Ember Strike', type: 'attack', cost: 1, rarity: 'common', icon: 'flame',
    text: 'Deal 7 damage.', fx: { dmg: 7 }, up: { text: 'Deal 10 damage.', fx: { dmg: 10 } } },
  cinder_jab: { name: 'Cinder Jab', type: 'attack', cost: 0, rarity: 'common', icon: 'spark',
    text: 'Deal 4 damage. Gain 1 ash.', fx: { dmg: 4, ash: 1 }, up: { text: 'Deal 6 damage. Gain 1 ash.', fx: { dmg: 6, ash: 1 } } },
  twin_coals: { name: 'Twin Coals', type: 'attack', cost: 1, rarity: 'common', icon: 'coals',
    text: 'Deal 4 damage twice.', fx: { dmg: 4, hits: 2 }, up: { text: 'Deal 6 damage twice.', fx: { dmg: 6, hits: 2 } } },
  kiln_breaker: { name: 'Kiln Breaker', type: 'attack', cost: 2, rarity: 'uncommon', icon: 'hammer',
    text: 'Deal 14 damage. Apply 2 Vulnerable.', fx: { dmg: 14, vuln: 2 }, up: { text: 'Deal 18 damage. Apply 3 Vulnerable.', fx: { dmg: 18, vuln: 3 } } },
  ashfall: { name: 'Ashfall', type: 'attack', cost: 2, rarity: 'uncommon', icon: 'rain',
    text: 'Deal 9 damage to ALL enemies.', fx: { dmg: 9, all: true }, up: { text: 'Deal 13 damage to ALL enemies.', fx: { dmg: 13, all: true } } },
  pyre_lance: { name: 'Pyre Lance', type: 'attack', cost: 3, rarity: 'rare', icon: 'lance',
    text: 'Deal 24 damage.', fx: { dmg: 24 }, up: { text: 'Deal 32 damage.', fx: { dmg: 32 } } },
  // ---- skills (6) ----
  ash_guard: { name: 'Ash Guard', type: 'skill', cost: 1, rarity: 'common', icon: 'shield',
    text: 'Gain 8 Block.', fx: { block: 8 }, up: { text: 'Gain 12 Block.', fx: { block: 12 } } },
  kindle: { name: 'Kindle', type: 'skill', cost: 0, rarity: 'common', icon: 'kindle',
    text: 'Draw 2 cards.', fx: { draw: 2 }, up: { text: 'Draw 3 cards.', fx: { draw: 3 } } },
  smoke_veil: { name: 'Smoke Veil', type: 'skill', cost: 1, rarity: 'common', icon: 'smoke',
    text: 'Gain 5 Block. Apply 2 Weak.', fx: { block: 5, weak: 2 }, up: { text: 'Gain 8 Block. Apply 3 Weak.', fx: { block: 8, weak: 3 } } },
  stoke: { name: 'Stoke the Fire', type: 'skill', cost: 1, rarity: 'uncommon', icon: 'stoke',
    text: 'Gain 2 Energy. Gain 2 ash.', fx: { energy: 2, ash: 2 }, up: { text: 'Gain 2 Energy. Draw 1 card. Gain 2 ash.', fx: { energy: 2, draw: 1, ash: 2 } } },
  second_wind: { name: 'Second Wind', type: 'skill', cost: 1, rarity: 'uncommon', icon: 'wind',
    text: 'Heal 6 HP. Draw 1 card.', fx: { heal: 6, draw: 1 }, up: { text: 'Heal 10 HP. Draw 1 card.', fx: { heal: 10, draw: 1 } } },
  glass_armor: { name: 'Glass Armor', type: 'skill', cost: 2, rarity: 'rare', icon: 'glass',
    text: 'Gain 16 Block and 4 Thorns.', fx: { block: 16, thorns: 4 }, up: { text: 'Gain 22 Block and 6 Thorns.', fx: { block: 22, thorns: 6 } } },
  // ---- powers (6) ----
  ember_heart: { name: 'Ember Heart', type: 'power', cost: 1, rarity: 'uncommon', icon: 'heart',
    text: 'Gain 2 Strength.', fx: { strength: 2 }, up: { text: 'Gain 3 Strength.', fx: { strength: 3 } } },
  ashen_skin: { name: 'Ashen Skin', type: 'power', cost: 1, rarity: 'uncommon', icon: 'skin',
    text: 'At the start of your turn, gain 4 Block.', fx: { blockPerTurn: 4 }, up: { text: 'At the start of your turn, gain 6 Block.', fx: { blockPerTurn: 6 } } },
  furnace_blood: { name: 'Furnace Blood', type: 'power', cost: 2, rarity: 'rare', icon: 'blood',
    text: 'Gain 1 Energy at the start of each turn.', fx: { energyPerTurn: 1 }, up: { cost: 1, text: 'Gain 1 Energy at the start of each turn.', fx: { energyPerTurn: 1 } } },
  cinder_mind: { name: 'Cinder Mind', type: 'power', cost: 1, rarity: 'uncommon', icon: 'mind',
    text: 'Draw 1 extra card each turn.', fx: { drawPerTurn: 1 }, up: { cost: 0, text: 'Draw 1 extra card each turn.', fx: { drawPerTurn: 1 } } },
  soot_dancer: { name: 'Soot Dancer', type: 'power', cost: 1, rarity: 'uncommon', icon: 'dancer',
    text: 'Gain 2 Dexterity.', fx: { dexterity: 2 }, up: { text: 'Gain 3 Dexterity.', fx: { dexterity: 3 } } },
  undying_coal: { name: 'Undying Coal', type: 'power', cost: 2, rarity: 'rare', icon: 'coal',
    text: 'Gain 1 Strength and 3 Thorns. Heal 4 HP.', fx: { strength: 1, thorns: 3, heal: 4 }, up: { text: 'Gain 2 Strength and 4 Thorns. Heal 6 HP.', fx: { strength: 2, thorns: 4, heal: 6 } } },
  // ---- forged cards (6): only from the forge, stronger than any reward ----
  forge_brand: { name: 'Brand of Ruin', type: 'attack', cost: 1, rarity: 'forged', icon: 'brand', forged: true,
    text: 'Deal 16 damage. Apply 2 Vulnerable.', fx: { dmg: 16, vuln: 2 } },
  forge_storm: { name: 'Cinderstorm', type: 'attack', cost: 2, rarity: 'forged', icon: 'storm', forged: true,
    text: 'Deal 7 damage to ALL enemies, twice.', fx: { dmg: 7, hits: 2, all: true } },
  forge_aegis: { name: 'Aegis of Ash', type: 'skill', cost: 1, rarity: 'forged', icon: 'aegis', forged: true,
    text: 'Gain 18 Block. Draw 2 cards.', fx: { block: 18, draw: 2 } },
  forge_phoenix: { name: 'Phoenix Edict', type: 'skill', cost: 2, rarity: 'forged', icon: 'phoenix', forged: true,
    text: 'Heal 14 HP. Gain 2 Energy.', fx: { heal: 14, energy: 2 } },
  forge_crown: { name: 'Crown of Embers', type: 'power', cost: 1, rarity: 'forged', icon: 'crown', forged: true,
    text: 'Gain 3 Strength and 2 Dexterity.', fx: { strength: 3, dexterity: 2 } },
  forge_end: { name: 'The Last Pyre', type: 'attack', cost: 3, rarity: 'forged', icon: 'pyre', forged: true,
    text: 'Deal 38 damage.', fx: { dmg: 38 } },
};

export const REWARD_POOL = Object.keys(CARDS).filter((id) => !CARDS[id].forged);
export const FORGE_POOL = Object.keys(CARDS).filter((id) => CARDS[id].forged);
export const STARTING_DECK = [
  'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike',
  'ash_guard', 'ash_guard', 'ash_guard', 'ash_guard', 'kindle', 'cinder_jab',
];

// Intent patterns cycle deterministically; the intent shown is the intent
// executed. kind: attack (dmg x hits), block, charge (+strength, next attack
// hits harder), summon, hex (apply vulnerable/weak to the player).
export const ENEMIES = {
  cinder_imp: { name: 'Cinder Imp', hp: 29, tier: 'normal', hue: 18, shape: 'imp',
    pattern: [{ kind: 'attack', dmg: 7 }, { kind: 'attack', dmg: 5, hits: 2 }, { kind: 'charge', str: 2 }] },
  ash_hound: { name: 'Ash Hound', hp: 36, tier: 'normal', hue: 28, shape: 'hound',
    pattern: [{ kind: 'attack', dmg: 9 }, { kind: 'attack', dmg: 6 }, { kind: 'block', block: 10 }] },
  glass_wraith: { name: 'Glass Wraith', hp: 33, tier: 'normal', hue: 190, shape: 'wraith',
    pattern: [{ kind: 'hex', vuln: 2 }, { kind: 'attack', dmg: 11 }, { kind: 'attack', dmg: 7 }] },
  coal_brute: { name: 'Coal Brute', hp: 54, tier: 'normal', hue: 8, shape: 'brute',
    pattern: [{ kind: 'charge', str: 3 }, { kind: 'attack', dmg: 15 }, { kind: 'attack', dmg: 10 }] },
  smoke_archer: { name: 'Smoke Archer', hp: 31, tier: 'normal', hue: 260, shape: 'archer',
    pattern: [{ kind: 'attack', dmg: 6, hits: 2 }, { kind: 'hex', weak: 2 }, { kind: 'attack', dmg: 12 }] },
  furnace_acolyte: { name: 'Furnace Acolyte', hp: 38, tier: 'normal', hue: 42, shape: 'acolyte',
    pattern: [{ kind: 'block', block: 12 }, { kind: 'attack', dmg: 10 }, { kind: 'charge', str: 2 }] },
  kiln_knight: { name: 'Kiln Knight', hp: 90, tier: 'elite', hue: 350, shape: 'knight',
    pattern: [{ kind: 'attack', dmg: 13 }, { kind: 'block', block: 16 }, { kind: 'attack', dmg: 8, hits: 2 }, { kind: 'charge', str: 3 }] },
  ashen_sovereign: { name: 'The Ashen Sovereign', hp: 168, tier: 'boss', hue: 45, shape: 'sovereign',
    pattern: [{ kind: 'attack', dmg: 14 }, { kind: 'summon' }, { kind: 'attack', dmg: 9, hits: 2 }, { kind: 'charge', str: 3 }],
    phase2: [{ kind: 'attack', dmg: 18 }, { kind: 'hex', vuln: 2, weak: 1 }, { kind: 'attack', dmg: 11, hits: 2 }, { kind: 'charge', str: 4 }] },
};

export const RELICS = {
  ember_compass: { name: 'Ember Compass', icon: 'compass', text: 'Raise max HP by 12 and heal 12.' },
  cracked_bell: { name: 'Cracked Bell', icon: 'bell', text: 'Draw 2 extra cards on the first turn of each battle.' },
  coal_charm: { name: 'Coal Charm', icon: 'charm', text: 'Start each battle forge-ready: 5 ash in the crucible instead of 3.' },
  glass_heart: { name: 'Glass Heart', icon: 'gheart', text: 'Forged cards arrive upgraded in spirit: +4 damage, +4 Block.' },
  phoenix_feather: { name: 'Phoenix Feather', icon: 'feather', text: 'Once per run, survive death at 25% HP.' },
  soot_crown: { name: 'Soot Crown', icon: 'scrown', text: 'Gain 2 Strength against elites and the Sovereign.' },
};

export const EVENTS = [
  { id: 'shrine', title: 'Shrine of Cold Ash', body: 'A shrine of packed grey ash. Something warm still beats inside it.',
    choices: [
      { label: 'Kneel and pray', desc: 'Heal 18 HP.', fx: { heal: 18 } },
      { label: 'Dig out the warm heart', desc: 'Lose 8 HP. Gain a random relic.', fx: { hurt: 8, relic: true } },
      { label: 'Leave it be', desc: 'Nothing happens.', fx: {} },
    ] },
  { id: 'forge_ghost', title: 'The Ghost Smith', body: 'A smith made of smoke works a forge with no fire. "Bring me a card," it says. "I will make it remember being a weapon."',
    choices: [
      { label: 'Offer a card to the forge', desc: 'Upgrade a random card in your deck.', fx: { upgradeRandom: true } },
      { label: 'Ask for raw material', desc: 'Add 2 random cards to your deck.', fx: { addCards: 2 } },
      { label: 'Back away slowly', desc: 'Nothing happens.', fx: {} },
    ] },
  { id: 'ash_rain', title: 'Ash Rain', body: 'Grey rain falls upward. Your deck feels heavier — and hungrier.',
    choices: [
      { label: 'Stand in the rain', desc: 'Lose 6 HP. Gain 8 max HP.', fx: { hurt: 6, maxHp: 8 } },
      { label: 'Catch it in your hands', desc: 'Heal 10 HP and add a Kindle to your deck.', fx: { heal: 10, addCard: 'kindle' } },
      { label: 'Run for cover', desc: 'Nothing happens.', fx: {} },
    ] },
];
