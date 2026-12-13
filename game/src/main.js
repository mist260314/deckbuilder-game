// ASHBOUND — UI and game flow. Engine state lives in engine.js; this file
// renders it, animates it, and routes between title / map / battle /
// reward / rest / event screens. Attract mode plays a demo battle behind
// the title. Screenshot poses: ?shot=start|map|battle|forge&seed=N

import { CARDS, ENEMIES, RELICS, FORGE_COST } from './data.js';
import {
  newRun, startBattle, playCard, endTurn, canPlay, canForge, forge, forgeOptions,
  settleBattle, rewardChoices, relicChoices, gainRelic, pickEvent, applyEventChoice,
  reachableNodes, livingEnemies, cardDef, makeCard, runScore, FLOORS,
} from './engine.js';
import { ICONS, enemySvg, NODE_ICONS, NODE_LABELS, intentLabel, intentBadge } from './art.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';

const $screen = document.getElementById('screen');
const $top = document.getElementById('topbar');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed')) || 0;

const ui = {
  run: null, battle: null, screen: 'title',
  selectedCardUid: null, targetUid: null, busy: false,
  forgeOpts: null, overlay: null, banner: null,
  reward: null, relicReward: null, event: null, eventNotes: null,
  demo: null, demoTimer: null, deathReason: '',
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------- ember particles ----------------
function startEmbers() {
  const canvas = document.getElementById('embers');
  const ctx = canvas.getContext('2d');
  let w, h;
  const resize = () => { w = canvas.width = innerWidth; h = canvas.height = innerHeight; };
  resize(); addEventListener('resize', resize);
  const parts = Array.from({ length: 90 }, () => ({
    x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.2,
    vy: 0.0004 + Math.random() * 0.0011, vx: (Math.random() - 0.5) * 0.0004,
    a: 0.25 + Math.random() * 0.65, ph: Math.random() * 6.28,
  }));
  (function frame(t) {
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.y -= p.vy; p.x += p.vx + Math.sin(t / 900 + p.ph) * 0.00025;
      if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
      const flicker = 0.7 + 0.3 * Math.sin(t / 160 + p.ph * 3);
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, p.r, 0, 6.29);
      ctx.fillStyle = `rgba(255,${140 + Math.floor(60 * flicker)},50,${(p.a * flicker).toFixed(3)})`;
      ctx.shadowColor = 'rgba(255,110,30,.9)'; ctx.shadowBlur = 8;
      ctx.fill(); ctx.shadowBlur = 0;
    }
    requestAnimationFrame(frame);
  })(0);
}

// ---------------- shared fragments ----------------
function cardHtml(card, opts = {}) {
  const def = cardDef(card);
  const cant = opts.cant ? ' cant' : '';
  const sel = ui.selectedCardUid === card.uid ? ' selected' : '';
  const stat = opts.static ? ' static' : '';
  const rot = opts.rot ? ` style="transform:rotate(${opts.rot}deg) translateY(${Math.abs(opts.rot) * 2.2}px)"` : '';
  return `<div class="card ${def.rarity} type-${def.type}${card.forged ? ' forged' : ''}${cant}${sel}${stat}" data-card="${card.uid}"${rot}
      title="${esc(def.name)} — burns to ash when played">
    <div class="cost">${def.cost}</div>
    <div class="cname">${esc(def.name)}${card.upgraded ? '+' : ''}</div>
    <div class="art">${ICONS[def.icon] || '✦'}</div>
    <div class="ctype">${def.type}${card.forged ? ' · forged' : ''}</div>
    <div class="ctext">${esc(def.text)}</div>
    <div class="burnnote"><span class="flame">♨</span>burns to ash</div>
  </div>`;
}

function badgesHtml(b) {
  const out = [];
  if (b.block > 0) out.push(`<span class="badge blockb">⛨ Block ${b.block}</span>`);
  if (b.strength) out.push(`<span class="badge good">▲ Strength ${b.strength}</span>`);
  if (b.dexterity) out.push(`<span class="badge good">◆ Dexterity ${b.dexterity}</span>`);
  if (b.thorns) out.push(`<span class="badge good">✦ Thorns ${b.thorns}</span>`);
  if (b.vuln > 0) out.push(`<span class="badge bad">☾ Vulnerable ${b.vuln}</span>`);
  if (b.weak > 0) out.push(`<span class="badge bad">≋ Weak ${b.weak}</span>`);
  return out.join('');
}
function enemyBadges(e) {
  const out = [];
  if (e.block > 0) out.push(`<span class="badge blockb">⛨ ${e.block}</span>`);
  if (e.strength) out.push(`<span class="badge bad">▲ Str ${e.strength}</span>`);
  if (e.vuln > 0) out.push(`<span class="badge good">☾ Vuln ${e.vuln}</span>`);
  if (e.weak > 0) out.push(`<span class="badge good">≋ Weak ${e.weak}</span>`);
  return out.join('');
}

function renderTop() {
  const run = ui.run;
  const hp = run ? run.hp : 72, maxHp = run ? run.maxHp : 72;
  const relics = run ? run.relics.map((id) =>
    `<div class="relic" title="${esc(RELICS[id].name)} — ${esc(RELICS[id].text)}">${ICONS[RELICS[id].icon]}</div>`).join('') : '';
  $top.innerHTML = `
    <div id="logo">ASHBOUND<small>EVERY CARD BURNS</small></div>
    <div class="stat"><span class="lbl">HP</span>
      <div id="hpbar"><div id="hpfill" style="width:${Math.max(0, hp / maxHp * 100)}%"></div>
      <div id="hptext">${Math.max(0, hp)} / ${maxHp}</div></div></div>
    <div class="stat"><span class="lbl">Floor</span> ${run ? `${Math.max(1, run.floor)} / ${FLOORS}` : '—'}</div>
    <div class="stat"><span class="lbl">Deck</span> ${run ? run.deck.length : 12} cards</div>
    <div id="relics">${relics}</div>
    <button class="topbtn" id="deckbtn">Deck</button>
    <button class="topbtn" id="helpbtn">How to play</button>
    <button class="topbtn" id="mutebtn">${isMuted() ? 'Sound off' : 'Sound on'}</button>`;
  document.getElementById('deckbtn').onclick = () => { ensureAudio(); sfx.click(); ui.overlay = 'deck'; render(); };
  document.getElementById('helpbtn').onclick = () => { ensureAudio(); sfx.click(); ui.overlay = 'help'; render(); };
  document.getElementById('mutebtn').onclick = () => { ensureAudio(); toggleMute(); renderTop(); };
}

// ---------------- battle rendering ----------------
function battleHtml(run, b, interactive) {
  const enemies = b.enemies.map((e) => {
    const def = ENEMIES[e.id];
    const targeted = ui.targetUid === e.uid || (!ui.targetUid && livingEnemies(b)[0]?.uid === e.uid);
    return `<div class="enemy ${def.tier === 'boss' ? 'boss' : ''} ${e.hp <= 0 ? 'dead' : ''} ${targeted && interactive ? 'targeted' : ''}"
        data-enemy="${e.uid}" title="${esc(e.name)} — click to target">
      <div><span class="intent ${e.intent?.kind || ''}" title="${esc(intentLabel(e.intent, e.weak))}">${e.hp > 0 ? intentBadge(e.intent, e.weak) : '—'}</span></div>
      <div class="figure">${enemySvg(def.shape, def.hue, e.phase)}</div>
      <div class="ename">${esc(e.name)}${e.phase === 2 ? ' · white-hot' : ''}</div>
      <div class="ehp"><div class="fill" style="width:${Math.max(0, e.hp / e.maxHp * 100)}%"></div>
        <div class="txt">${Math.max(0, e.hp)} / ${e.maxHp}</div></div>
      <div class="badges">${enemyBadges(e)}</div>
    </div>`;
  }).join('');
  const mid = (b.hand.length - 1) / 2;
  const hand = b.hand.map((c, i) => cardHtml(c, {
    cant: interactive && !canPlay(b, c), static: !interactive, rot: (i - mid) * 3.2,
  })).join('');
  const forgeReady = canForge(b);
  const ash = b.ash.length;
  const crystals = Array.from({ length: FORGE_COST }, (_, i) =>
    `<span class="crystal${i < Math.min(ash, FORGE_COST) ? ' lit' : ''}"></span>`).join('');
  const crucible = `<div id="crucible-wrap"><div id="crucible" class="${forgeReady ? 'ready' : ''}"
      title="Played cards burn into ash. Spend ${FORGE_COST} ash to forge a powerful card.">
      <span class="clabel">♨ ASH <b>${ash}</b> / ${FORGE_COST}</span>
      <span class="crystals">${crystals}</span>
      <span class="cready">${forgeReady ? '⚒ FORGE READY!' : `${FORGE_COST - ash} more to forge`}</span>
    </div></div>`;
  const lastLog = b.log[b.log.length - 1];
  return `<div id="battle">
    ${lastLog ? `<div id="log">${esc(lastLog)}</div>` : ''}
    <svg id="aimlayer" aria-hidden="true"></svg>
    <div id="arena">
      <div id="hero">
        <div class="figure"><svg viewBox="0 0 132 160" style="height:168px">${enemySvg('hero', 24).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></div>
        <div class="ename">The Ashbound</div>
        <div class="ehp"><div class="fill" style="width:${Math.max(0, run.hp / run.maxHp * 100)}%;background:linear-gradient(90deg,#c62f3b,#ff7a2f)"></div>
          <div class="txt">${Math.max(0, run.hp)} / ${run.maxHp} HP</div></div>
        <div class="badges">${badgesHtml(b)}</div>
      </div>
      <div id="enemies">${enemies}</div>
    </div>
    ${crucible}
    <div id="handzone">
      <div id="piles">
        <div class="pile">DRAW<span class="n">${b.draw.length}</span></div>
        <div class="pile">DISCARD<span class="n">${b.discard.length}</span></div>
      </div>
      <div id="hand">${hand || '<div class="hint" style="padding-bottom:60px">No cards in hand.</div>'}</div>
      <div id="controls">
        <div id="energy"><div class="orb">${b.energy}</div><span>Energy<br><small style="color:var(--muted)">turn ${b.turn}</small></span></div>
        <button class="btn ghost${forgeReady ? ' ready' : ''}" id="forgebtn" ${forgeReady && interactive ? '' : 'disabled'}
          title="Spend ${FORGE_COST} ash to forge a powerful card into your hand">
          ${forgeReady ? '⚒ FORGE READY!' : `⚒ Forge (${b.ash.length}/${FORGE_COST} ash)`}</button>
        <button class="btn" id="endturn" ${interactive && !b.finished ? '' : 'disabled'}>End Turn</button>
      </div>
    </div>
    ${ui.banner ? `<div id="banner">${esc(ui.banner)}</div>` : ''}
  </div>`;
}

// Glowing aim arrow from an attack card to its target, with a lock ring
// under the enemy — the hand and the battlefield visibly connected.
function clearAim() {
  const layer = document.getElementById('aimlayer');
  if (layer) layer.innerHTML = '';
  $screen.querySelectorAll('.enemy.locked').forEach((el) => el.classList.remove('locked'));
}
function drawAim(cardEl, enemyEl) {
  const layer = document.getElementById('aimlayer');
  const battle = document.getElementById('battle');
  if (!layer || !battle || !cardEl || !enemyEl) return;
  const br = battle.getBoundingClientRect();
  const cr = cardEl.getBoundingClientRect();
  const er = enemyEl.getBoundingClientRect();
  const x1 = cr.left + cr.width / 2 - br.left, y1 = cr.top + 6 - br.top;
  const x2 = er.left + er.width / 2 - br.left, y2 = er.top + er.height * 0.42 - br.top;
  const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 90;
  layer.setAttribute('viewBox', `0 0 ${br.width} ${br.height}`);
  layer.innerHTML = `
    <defs><marker id="aimhead" markerWidth="9" markerHeight="9" refX="6" refY="4.5" orient="auto">
      <path d="M0 0 L9 4.5 L0 9 Z" fill="#ff7a2f"/></marker></defs>
    <path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="rgba(255,90,30,.35)"
      stroke-width="9" stroke-linecap="round"/>
    <path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="#ffb347"
      stroke-width="3.5" stroke-linecap="round" stroke-dasharray="11 8" marker-end="url(#aimhead)">
      <animate attributeName="stroke-dashoffset" values="38;0" dur="0.55s" repeatCount="indefinite"/>
    </path>
    <circle cx="${x1}" cy="${y1}" r="6" fill="#ffd166"/>`;
  $screen.querySelectorAll('.enemy.locked').forEach((el) => el.classList.remove('locked'));
  enemyEl.classList.add('locked');
}
function aimTargetEl() {
  const b = ui.battle;
  const uid = ui.targetUid || livingEnemies(b)[0]?.uid;
  return uid ? $screen.querySelector(`[data-enemy="${uid}"]`) : null;
}
function isAimCard(card) {
  const def = cardDef(card);
  return def.type === 'attack' && def.fx.dmg && !def.fx.all;
}

function bindBattle() {
  const b = ui.battle;
  $screen.querySelectorAll('[data-card]').forEach((el) => {
    el.onclick = () => onCardClick(Number(el.dataset.card), el);
    const card = b.hand.find((c) => c.uid === Number(el.dataset.card));
    if (card && isAimCard(card) && canPlay(b, card)) {
      el.onmouseenter = () => drawAim(el, aimTargetEl());
      el.onmouseleave = () => { if (!ui.selectedCardUid) clearAim(); };
    }
  });
  $screen.querySelectorAll('[data-enemy]').forEach((el) => {
    el.onmouseenter = () => {
      if (ui.selectedCardUid) {
        const cardEl = $screen.querySelector(`[data-card="${ui.selectedCardUid}"]`);
        if (cardEl) drawAim(cardEl, el);
      }
    };
    el.onclick = () => {
      ensureAudio();
      ui.targetUid = el.dataset.enemy;
      if (ui.selectedCardUid) {
        const card = b.hand.find((c) => c.uid === ui.selectedCardUid);
        if (card) { doPlay(card, ui.targetUid); return; }
      }
      sfx.click(); render();
    };
  });
  const end = document.getElementById('endturn');
  if (end) end.onclick = onEndTurn;
  const fb = document.getElementById('forgebtn');
  if (fb) fb.onclick = () => {
    ensureAudio(); sfx.click();
    if (!ui.forgeOpts) ui.forgeOpts = forgeOptions(b);
    ui.overlay = 'forge'; render();
  };
  if (ui.selectedCardUid) {
    const cardEl = $screen.querySelector(`[data-card="${ui.selectedCardUid}"]`);
    if (cardEl) drawAim(cardEl, aimTargetEl());
  }
}

function onCardClick(uid, el) {
  ensureAudio();
  const b = ui.battle;
  if (!b || ui.busy || b.finished) return;
  const card = b.hand.find((c) => c.uid === uid);
  if (!card) return;
  if (!canPlay(b, card)) { sfx.click(); return; }
  const def = cardDef(card);
  const needsTarget = def.fx.dmg && !def.fx.all && livingEnemies(b).length > 1;
  if (needsTarget && ui.selectedCardUid !== uid) {
    ui.selectedCardUid = uid;
    sfx.click(); render();
    return;
  }
  doPlay(card, ui.targetUid, el);
}

function floatOn(selector, text, cls = '') {
  const host = $screen.querySelector(selector);
  if (!host) return;
  const el = document.createElement('div');
  el.className = `floatnum ${cls}`;
  el.textContent = text;
  host.appendChild(el);
  setTimeout(() => el.remove(), 1050);
}

function hitFeedback(el) {
  if (!el) return;
  el.classList.remove('shake', 'hitflash'); void el.offsetWidth;
  el.classList.add('shake', 'hitflash');
  setTimeout(() => el.classList.remove('hitflash'), 130);
  const slash = document.createElement('div');
  slash.className = 'slash';
  el.appendChild(slash);
  setTimeout(() => slash.remove(), 340);
}
function lunge(el) {
  if (!el) return;
  el.classList.remove('lunge'); void el.offsetWidth;
  el.classList.add('lunge');
  setTimeout(() => el.classList.remove('lunge'), 360);
}

function applyEvents(events) {
  for (const ev of events) {
    if (ev.kind === 'enemyHit') {
      hitFeedback($screen.querySelector(`[data-enemy="${ev.uid}"]`));
      floatOn(`[data-enemy="${ev.uid}"]`, ev.dmg > 0 ? `-${ev.dmg}` : 'blocked', ev.dmg > 0 ? '' : 'blocked');
      if (ev.dmg >= 14) sfx.bigHit(); else if (ev.dmg > 0) sfx.hit(); else sfx.block();
    } else if (ev.kind === 'playerHit') {
      if (ev.sourceUid) lunge($screen.querySelector(`[data-enemy="${ev.sourceUid}"]`));
      hitFeedback(document.getElementById('hero'));
      floatOn('#hero', ev.dmg > 0 ? `-${ev.dmg}` : 'blocked', ev.dmg > 0 ? '' : 'blocked');
      if (ev.dmg > 0) sfx.hurt(); else sfx.block();
    } else if (ev.kind === 'bossPhase') {
      ui.banner = 'WHITE-HOT'; sfx.charge();
    } else if (ev.kind === 'phoenix') {
      ui.banner = 'YOU RISE'; sfx.relic();
    } else if (ev.kind === 'summon') {
      sfx.charge();
    }
  }
}

// The played card burns: a spray of embers arcs from the card into the
// central crucible gauge along quadratic bezier paths.
function emberFlight(fromEl) {
  const battle = document.getElementById('battle');
  const gauge = document.getElementById('crucible');
  if (!battle || !gauge || !fromEl) return;
  const br = battle.getBoundingClientRect();
  const fr = fromEl.getBoundingClientRect();
  const gr = gauge.getBoundingClientRect();
  const x0 = fr.left + fr.width / 2 - br.left, y0 = fr.top + fr.height * 0.35 - br.top;
  const x2 = gr.left + gr.width / 2 - br.left, y2 = gr.top + gr.height / 2 - br.top;
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('div');
    p.className = 'emberfly';
    const size = 6 + Math.random() * 7;
    p.style.width = p.style.height = `${size}px`;
    battle.appendChild(p);
    const jx = (Math.random() - 0.5) * 90, jy = (Math.random() - 0.5) * 40;
    const cx = (x0 + x2) / 2 + (Math.random() - 0.5) * 160;
    const cy = Math.min(y0, y2) - 60 - Math.random() * 90;
    const delay = i * 22, dur = 480 + Math.random() * 220;
    const t0 = performance.now() + delay;
    (function step(now) {
      const t = Math.min(1, Math.max(0, (now - t0) / dur));
      if (t > 0) {
        const u = 1 - t;
        const x = u * u * (x0 + jx * u) + 2 * u * t * cx + t * t * (x2 + jx * 0.15);
        const y = u * u * (y0 + jy * u) + 2 * u * t * cy + t * t * y2;
        p.style.left = `${x}px`; p.style.top = `${y}px`;
        p.style.opacity = String(t < 0.15 ? t / 0.15 : 1 - Math.max(0, t - 0.8) / 0.2);
      }
      if (t < 1) requestAnimationFrame(step);
      else p.remove();
    })(performance.now());
  }
}

function doPlay(card, targetUid, el) {
  const b = ui.battle;
  if (ui.busy) return;
  ui.busy = true;
  ui.selectedCardUid = null;
  clearAim();
  const cardEl = el || $screen.querySelector(`[data-card="${card.uid}"]`);
  if (cardEl) cardEl.classList.add('burning');
  emberFlight(cardEl);
  if (cardDef(card).type === 'attack') lunge(document.getElementById('hero'));
  sfx.play();
  setTimeout(() => sfx.burn(), 180);
  setTimeout(() => {
    const events = playCard(b, card.uid, targetUid);
    ui.busy = false;
    if (cardDef(card).fx.heal) floatOn('#hero', `+${cardDef(card).fx.heal}`, 'heal');
    render();
    const gauge = document.getElementById('crucible');
    if (gauge) { gauge.classList.add('flash'); setTimeout(() => gauge.classList.remove('flash'), 480); }
    applyEvents(events);
    if (b.finished) setTimeout(finishBattle, 900);
  }, 420);
}

function onEndTurn() {
  ensureAudio();
  const b = ui.battle;
  if (!b || ui.busy || b.finished) return;
  ui.busy = true;
  ui.selectedCardUid = null;
  ui.forgeOpts = null;
  const events = endTurn(b);
  render();
  applyEvents(events);
  sfx.draw();
  ui.busy = false;
  if (b.finished) setTimeout(finishBattle, 1000);
}

function finishBattle() {
  const b = ui.battle, run = ui.run;
  settleBattle(b);
  ui.battle = null; ui.targetUid = null; ui.forgeOpts = null;
  if (b.burnedOut) {
    run.over = true; run.won = false;
    ui.deathReason = 'Your deck burned down to nothing, and the ash was not enough to forge a way out.';
    ui.screen = 'over'; sfx.defeat(); render(); return;
  }
  if (!b.victory) {
    run.over = true; run.won = false;
    ui.deathReason = 'The fire went out on floor ' + run.floor + '. The ash keeps what it took.';
    ui.screen = 'over'; sfx.defeat(); render(); return;
  }
  sfx.victory();
  if (b.type === 'boss') {
    run.over = true; run.won = true;
    ui.screen = 'over'; render(); return;
  }
  ui.reward = rewardChoices(run, b.type);
  ui.relicReward = b.type === 'elite' ? relicChoices(run) : null;
  ui.screen = 'reward';
  render();
}

// ---------------- map ----------------
function nodePos(node, layerSize) {
  const xs = layerSize === 1 ? [50] : layerSize === 2 ? [35, 65] : [23, 50, 77];
  const jitter = ((node.floor * 7 + node.index * 13) % 5) - 2;
  return { x: xs[node.index] + jitter, y: 95 - (node.floor - 1) * (90 / (FLOORS - 1)) };
}
function mapHtml() {
  const run = ui.run;
  const open = new Set(reachableNodes(run).map((n) => n.id));
  let lines = '';
  for (const layer of run.map) for (const node of layer) {
    const a = nodePos(node, layer.length);
    for (const nextId of node.next) {
      const target = run.map[node.floor].find((n) => n.id === nextId);
      const b = nodePos(target, run.map[node.floor].length);
      const hot = node.id === run.currentNodeId && open.has(nextId);
      lines += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"
        stroke="${hot ? '#ff7a2f' : '#4a3a44'}" stroke-width="${hot ? 0.55 : 0.3}"
        stroke-dasharray="${hot ? '' : '1.2 1'}"/>`;
    }
  }
  const nodes = run.map.flatMap((layer) => layer.map((node) => {
    const p = nodePos(node, layer.length);
    const cls = ['node', node.type, node.done ? 'done' : '', node.id === run.currentNodeId ? 'here' : '',
      open.has(node.id) ? 'open' : ''].join(' ');
    return `<div class="${cls}" data-node="${node.id}" style="left:${p.x}%;top:${p.y}%"
      title="Floor ${node.floor} — ${NODE_LABELS[node.type]}">${NODE_ICONS[node.type]}
      <span class="fl">${node.floor} · ${NODE_LABELS[node.type]}</span></div>`;
  })).join('');
  return `<div id="map-wrap">
    <h2>THE CLIMB — CHOOSE YOUR NEXT FLOOR</h2>
    <div class="hint">Seed ${run.seed} · deck ${run.deck.length} cards · HP ${Math.max(0, run.hp)}/${run.maxHp}
      ${run.relics.length ? '· relics ' + run.relics.map((id) => RELICS[id].name).join(', ') : ''}</div>
    <div id="map-board">
      <svg id="map-svg" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>${nodes}
    </div>
    <div class="legend"><span><b>✕</b> Battle</span><span><b>☠</b> Elite (relic)</span>
      <span><b>♨</b> Rest / forge</span><span><b>？</b> Event</span><span><b>♛</b> The Ashen Sovereign</span></div>
  </div>`;
}
function bindMap() {
  $screen.querySelectorAll('.node.open').forEach((el) => {
    el.onclick = () => { ensureAudio(); sfx.click(); enterNode(el.dataset.node); };
  });
}
function enterNode(id) {
  const run = ui.run;
  const node = run.map.flat().find((n) => n.id === id);
  if (!node) return;
  run.floor = node.floor;
  run.currentNodeId = node.id;
  node.done = true;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    ui.battle = startBattle(run, node.type);
    ui.targetUid = livingEnemies(ui.battle)[0]?.uid || null;
    ui.banner = node.type === 'boss' ? 'THE ASHEN SOVEREIGN' : node.type === 'elite' ? 'ELITE — KILN KNIGHT' : null;
    ui.screen = 'battle';
    render();
    if (ui.banner) setTimeout(() => { ui.banner = null; const b = document.getElementById('banner'); if (b) b.remove(); }, 1700);
    if (ui.battle.finished) setTimeout(finishBattle, 800);
  } else if (node.type === 'rest') {
    ui.screen = 'rest'; render();
  } else {
    ui.event = pickEvent(run);
    ui.eventNotes = null;
    ui.screen = 'event'; render();
  }
}

// ---------------- choice screens ----------------
function rewardHtml() {
  if (ui.relicReward && ui.relicReward.length) {
    return `<div class="overlay" style="position:absolute">
      <h2>ELITE SLAIN — TAKE A RELIC</h2>
      <div class="choices">${ui.relicReward.map((id) => `
        <div class="panel relic-choice" data-relic="${id}">
          <div class="ricon">${ICONS[RELICS[id].icon]}</div>
          <h3>${esc(RELICS[id].name)}</h3><p>${esc(RELICS[id].text)}</p>
        </div>`).join('')}</div>
      <button class="btn ghost" id="skiprelic">Skip relic</button></div>`;
  }
  return `<div class="overlay" style="position:absolute">
    <h2>VICTORY — ADD A CARD TO YOUR DECK</h2>
    <div class="hint">The ash cooled and returned to your deck — and any card you forged stays in it for good.</div>
    <div class="choices">${(ui.reward || []).map((c) => `<div class="choice-card" data-reward="${c.uid}">${cardHtml(c, { static: true })}</div>`).join('')}</div>
    <button class="btn ghost" id="skipreward">Skip — keep the deck lean</button></div>`;
}
function bindReward() {
  $screen.querySelectorAll('[data-reward]').forEach((el) => {
    el.onclick = () => {
      const card = ui.reward.find((c) => c.uid === Number(el.dataset.reward));
      if (card) ui.run.deck.push(card);
      sfx.draw(); afterReward();
    };
  });
  $screen.querySelectorAll('[data-relic]').forEach((el) => {
    el.onclick = () => { gainRelic(ui.run, el.dataset.relic); sfx.relic(); ui.relicReward = null; render(); };
  });
  const skip = document.getElementById('skipreward');
  if (skip) skip.onclick = () => { sfx.click(); afterReward(); };
  const skipR = document.getElementById('skiprelic');
  if (skipR) skipR.onclick = () => { sfx.click(); ui.relicReward = null; render(); };
}
function afterReward() {
  ui.reward = null;
  ui.screen = 'map';
  render();
}

function restHtml() {
  const run = ui.run;
  const heal = Math.ceil(run.maxHp * 0.3);
  return `<div class="overlay" style="position:absolute">
    <h2>♨ A QUIET HEARTH</h2>
    <div class="hint">Floor ${run.floor} · HP ${Math.max(0, run.hp)}/${run.maxHp} · deck ${run.deck.length} cards. Choose one.</div>
    <button class="panel event-choice" id="rest-heal"><h3>Rest by the fire</h3><p>Heal ${heal} HP.</p></button>
    <button class="panel event-choice" id="rest-forge"><h3>Forge at the hearth</h3><p>Upgrade a card in your deck permanently.</p></button>
    <button class="panel event-choice" id="rest-gather"><h3>Gather kindling</h3><p>Add an Ember Strike and an Ash Guard to your deck — more fuel for the forge.</p></button>
  </div>`;
}
function bindRest() {
  const done = () => { ui.screen = 'map'; render(); };
  document.getElementById('rest-heal').onclick = () => {
    ui.run.hp = Math.min(ui.run.maxHp, ui.run.hp + Math.ceil(ui.run.maxHp * 0.3));
    sfx.relic(); done();
  };
  document.getElementById('rest-gather').onclick = () => {
    ui.run.deck.push(makeCard('ember_strike'), makeCard('ash_guard'));
    sfx.draw(); done();
  };
  document.getElementById('rest-forge').onclick = () => { ui.overlay = 'upgrade'; render(); };
}

function eventHtml() {
  const ev = ui.event;
  if (ui.eventNotes) {
    return `<div class="overlay" style="position:absolute">
      <h2>${esc(ev.title).toUpperCase()}</h2>
      <div class="hint" style="font-size:17px">${ui.eventNotes.map(esc).join('<br>') || 'Nothing happens.'}</div>
      <button class="btn" id="event-continue">Climb on</button></div>`;
  }
  return `<div class="overlay" style="position:absolute">
    <h2>${esc(ev.title).toUpperCase()}</h2>
    <div class="hint" style="max-width:640px;font-size:16.5px">${esc(ev.body)}</div>
    ${ev.choices.map((c, i) => `<button class="panel event-choice" data-choice="${i}">
      <h3>${esc(c.label)}</h3><p>${esc(c.desc)}</p></button>`).join('')}
  </div>`;
}
function bindEvent() {
  $screen.querySelectorAll('[data-choice]').forEach((el) => {
    el.onclick = () => {
      sfx.click();
      ui.eventNotes = applyEventChoice(ui.run, ui.event, Number(el.dataset.choice));
      render();
    };
  });
  const cont = document.getElementById('event-continue');
  if (cont) cont.onclick = () => {
    if (ui.run.over) { ui.deathReason = 'The climb claimed you between floors.'; ui.screen = 'over'; sfx.defeat(); }
    else ui.screen = 'map';
    render();
  };
}

function overHtml() {
  const run = ui.run;
  return `<div class="overlay" style="position:absolute">
    <h2>${run.won ? '♛ THE SOVEREIGN IS ASH' : 'THE FIRE GOES OUT'}</h2>
    <div class="subtitle">${run.won
      ? 'Twelve floors of burning, and you are still standing. The ash is yours now.'
      : esc(ui.deathReason)}</div>
    <div class="scorestats">
      <span><b>${runScore(run)}</b>score</span>
      <span><b>${run.floor}</b>floor reached</span>
      <span><b>${run.battlesWon}</b>battles won</span>
      <span><b>${run.cardsForged}</b>cards forged</span>
      <span><b>${run.cardsBurned}</b>cards burned</span>
      <span><b>${run.deck.length}</b>cards left</span>
    </div>
    <button class="btn" id="again">Burn again — new run</button>
  </div>`;
}

// ---------------- overlays ----------------
function overlayHtml() {
  if (!ui.overlay) return '';
  if (ui.overlay === 'forge') {
    const opts = ui.forgeOpts || [];
    return `<div class="overlay">
      <h2>⚒ THE FORGE</h2>
      <div class="hint">Spend <b>${FORGE_COST} ash</b> to forge a stronger card into your hand.
        It joins your deck for good; the ash cools and returns after the battle.</div>
      <div class="choices">${opts.map((id) => {
        const card = makeCard(id, false, true);
        return `<div class="choice-card" data-forge="${id}">${cardHtml(card, { static: true })}</div>`;
      }).join('')}</div>
      <button class="btn ghost" id="forgecancel">Not yet</button></div>`;
  }
  if (ui.overlay === 'deck' || ui.overlay === 'upgrade') {
    const deck = ui.run ? ui.run.deck : [];
    const upgradable = (c) => ui.overlay === 'upgrade' && !c.upgraded && CARDS[c.id].up;
    return `<div class="overlay">
      <h2>${ui.overlay === 'upgrade' ? 'CHOOSE A CARD TO UPGRADE' : `YOUR DECK — ${deck.length} CARDS`}</h2>
      <div class="deckgrid">${deck.map((c) =>
        `<div class="${upgradable(c) ? 'choice-card' : ''}" data-upgrade="${c.uid}" style="${ui.overlay === 'upgrade' && !upgradable(c) ? 'opacity:.4' : ''}">${cardHtml(c, { static: true })}</div>`).join('')}</div>
      <button class="btn ghost" id="overlayclose">${ui.overlay === 'upgrade' ? 'Back' : 'Close'}</button></div>`;
  }
  if (ui.overlay === 'help') {
    return `<div class="overlay">
      <h2>HOW TO PLAY</h2>
      <div class="panel" style="max-width:720px;padding:22px 28px;line-height:1.65;font-size:16px">
        <p><b style="color:var(--ember2)">Every card you play burns to ash.</b> It does not come back this battle.
        Unplayed cards are discarded and reshuffled as usual. The <b>Ember Heart</b> starts every battle
        with <b style="color:var(--ember2)">3 ash</b> already in the crucible, so your first forge is
        only two played cards away.</p>
        <p style="margin-top:10px">With <b style="color:var(--ember2)">${FORGE_COST} ash</b> you can <b>Forge</b>: pick 1 of 3 powerful
        forged cards straight into your hand. Forged cards join your deck permanently, and the ash
        cools and returns after the battle — but inside a battle your deck is finite fuel:
        <b>burn it all with too little ash left to forge and you burn out</b>.</p>
        <p style="margin-top:10px">You have <b>3 Energy</b> and draw <b>5 cards</b> each turn. Enemy <b>intent</b> is always shown
        above them — attack, block, charge, hex or summon — and it is exactly what they will do. A charging
        enemy is your window to strike or brace.</p>
        <p style="margin-top:10px">Climb <b>12 floors</b>: battles, elites (relics), rests (heal or upgrade), events,
        and the Ashen Sovereign at the top. After each battle, add 1 of 3 cards or skip.</p>
        <p style="margin-top:10px;color:var(--muted)">Mouse: click a card to play it; with several enemies, click the card
        then the enemy. Keys 1–9 play cards, Space ends the turn, F opens the forge.</p>
      </div>
      <button class="btn" id="overlayclose">Close</button></div>`;
  }
  return '';
}
function bindOverlay() {
  const close = document.getElementById('overlayclose');
  if (close) close.onclick = () => { sfx.click(); ui.overlay = null; render(); };
  const cancel = document.getElementById('forgecancel');
  if (cancel) cancel.onclick = () => { sfx.click(); ui.overlay = null; render(); };
  $screen.querySelectorAll('[data-forge]').forEach((el) => {
    el.onclick = () => {
      const card = forge(ui.battle, el.dataset.forge);
      ui.overlay = null; ui.forgeOpts = null;
      if (card) { sfx.forge(); ui.banner = 'FORGED'; }
      render();
      if (ui.banner) setTimeout(() => { ui.banner = null; const b = document.getElementById('banner'); if (b) b.remove(); }, 1200);
    };
  });
  if (ui.overlay === 'upgrade') {
    $screen.querySelectorAll('[data-upgrade]').forEach((el) => {
      el.onclick = () => {
        const card = ui.run.deck.find((c) => c.uid === Number(el.dataset.upgrade));
        if (card && !card.upgraded && CARDS[card.id].up) {
          card.upgraded = true;
          ui.overlay = null; sfx.forge();
          ui.screen = 'map'; render();
        }
      };
    });
  }
}

// ---------------- title + attract ----------------
function startDemo() {
  const run = newRun(7);
  run.floor = 5;
  const battle = startBattle(run, 'battle');
  // Force a two-enemy demo whatever the seed rolled.
  if (battle.enemies.length === 1) {
    const def = ENEMIES.smoke_archer;
    battle.enemies.push({ uid: 'e1', id: 'smoke_archer', name: def.name, hp: def.hp, maxHp: def.hp,
      block: 0, strength: 0, vuln: 0, weak: 0, patternIndex: 0, phase: 1, intent: { kind: 'attack', dmg: 6, hits: 2 } });
  }
  // Top the crucible up to forge-ready so the demo forges early and often.
  while (battle.ash.length < FORGE_COST && battle.draw.length) battle.ash.push(battle.draw.pop());
  ui.demo = { run, battle };
}
function demoStep() {
  if (!ui.demo || ui.screen !== 'title') return;
  const { battle } = ui.demo;
  if (battle.finished || battle.run.hp <= 0) { startDemo(); }
  else if (canForge(battle) && Math.random() < 0.7) {
    forge(battle, forgeOptions(battle)[0]);
  } else {
    const playable = battle.hand.filter((c) => canPlay(battle, c));
    if (playable.length && Math.random() < 0.85) {
      const card = playable[Math.floor(Math.random() * playable.length)];
      playCard(battle, card.uid, livingEnemies(battle)[0]?.uid);
    } else endTurn(battle);
  }
  const host = document.getElementById('attract');
  if (host && ui.demo) host.innerHTML = battleHtml(ui.demo.run, ui.demo.battle, false);
}
function titleHtml() {
  return `<div id="attract"></div>
  <div id="title-wrap">
    <h1 class="title">ASHBOUND</h1>
    <div class="subtitle">Every card you play burns to ash.<br>Forge the ash into something stronger — or burn out with your deck.</div>
    <div class="howto">
      <div class="panel cell"><h3>♨ BURN</h3><p>Played cards go to the ash pile, not the discard. Your deck is fuel.</p></div>
      <div class="panel cell"><h3>⚒ FORGE</h3><p>You begin with 3 ash in the crucible. Spend ${FORGE_COST} ash mid-battle to forge a powerful card into your hand.</p></div>
      <div class="panel cell"><h3>♛ CLIMB</h3><p>12 floors of battles, elites, rests and events. The Ashen Sovereign waits at the top.</p></div>
    </div>
    <button class="btn" id="startrun" style="font-size:22px;padding:15px 46px">Begin the climb</button>
    <div class="hint">Mouse to play · keys 1–9 cards · Space end turn · F forge<br>
      Enemy intent is always shown — read it before you burn.</div>
  </div>`;
}
function bindTitle() {
  const host = document.getElementById('attract');
  if (host && ui.demo) host.innerHTML = battleHtml(ui.demo.run, ui.demo.battle, false);
  document.getElementById('startrun').onclick = () => {
    ensureAudio(); sfx.forge();
    startRun(seedParam || Math.floor(Math.random() * 900000) + 1000);
  };
}
function startRun(seed) {
  ui.run = newRun(seed);
  ui.battle = null; ui.overlay = null; ui.deathReason = '';
  ui.screen = 'map';
  render();
}

// ---------------- render root ----------------
function render() {
  renderTop();
  let html = '';
  if (ui.screen === 'title') html = titleHtml();
  else if (ui.screen === 'map') html = mapHtml();
  else if (ui.screen === 'battle') html = battleHtml(ui.run, ui.battle, true);
  else if (ui.screen === 'reward') html = rewardHtml();
  else if (ui.screen === 'rest') html = restHtml();
  else if (ui.screen === 'event') html = eventHtml();
  else if (ui.screen === 'over') html = overHtml();
  $screen.innerHTML = html + overlayHtml();
  if (ui.screen === 'title') bindTitle();
  else if (ui.screen === 'map') bindMap();
  else if (ui.screen === 'battle') bindBattle();
  else if (ui.screen === 'reward') bindReward();
  else if (ui.screen === 'rest') bindRest();
  else if (ui.screen === 'event') bindEvent();
  else if (ui.screen === 'over') {
    document.getElementById('again').onclick = () => { ensureAudio(); sfx.click(); startRun(Math.floor(Math.random() * 900000) + 1000); };
  }
  bindOverlay();
}

addEventListener('keydown', (ev) => {
  if (ui.overlay) { if (ev.key === 'Escape') { ui.overlay = null; render(); } return; }
  if (ui.screen !== 'battle' || !ui.battle) return;
  if (ev.key >= '1' && ev.key <= '9') {
    const card = ui.battle.hand[Number(ev.key) - 1];
    if (card) onCardClick(card.uid, $screen.querySelector(`[data-card="${card.uid}"]`));
  } else if (ev.key === ' ') { ev.preventDefault(); onEndTurn(); }
  else if (ev.key.toLowerCase() === 'f') {
    const fb = document.getElementById('forgebtn');
    if (fb && !fb.disabled) fb.click();
  }
});
addEventListener('pointerdown', ensureAudio, { once: true });

// ---------------- screenshot poses ----------------
function setupShot() {
  const seed = seedParam || 1;
  if (shot === 'start') { ui.screen = 'title'; render(); return; }
  ui.run = newRun(seed);
  if (shot === 'map') {
    ui.run.floor = 3;
    ui.run.currentNodeId = ui.run.map[2][0].id;
    ui.run.map[0].forEach((n) => { n.done = true; });
    ui.run.map[1].forEach((n) => { n.done = true; });
    ui.run.map[2][0].done = true;
    ui.run.relics = ['coal_charm'];
    ui.run.deck.push(makeCard('kiln_breaker'), makeCard('ember_heart'));
    ui.screen = 'map'; render(); return;
  }
  // battle / forge: mid-fight against two enemies, ash nearly forge-ready
  ui.run.floor = 5;
  ui.run.currentNodeId = ui.run.map[4][0].id;
  ui.run.relics = ['coal_charm', 'cracked_bell'];
  ui.run.deck.push(makeCard('kiln_breaker'), makeCard('ashfall'), makeCard('ember_heart', true), makeCard('smoke_veil'));
  ui.battle = startBattle(ui.run, 'battle');
  const b = ui.battle;
  if (b.enemies.length === 1) {
    const def = ENEMIES.furnace_acolyte;
    b.enemies.push({ uid: 'e1', id: 'furnace_acolyte', name: def.name, hp: 31, maxHp: def.hp,
      block: 0, strength: 0, vuln: 0, weak: 0, patternIndex: 1, phase: 1, intent: { kind: 'charge', str: 2 } });
  }
  b.enemies[0].hp = Math.floor(b.enemies[0].maxHp * 0.62);
  b.enemies[0].vuln = 2;
  while (b.ash.length < FORGE_COST && b.draw.length) b.ash.push(b.draw.pop());
  b.block = 8; b.strength = 2; b.turn = 3;
  b.log = ['Played Ember Strike — it burns to ash. The crucible is full: FORGE READY!'];
  ui.targetUid = b.enemies[0].uid;
  ui.screen = 'battle';
  if (shot === 'battle') {
    // Pose with an attack card selected: aim arrow + lock ring on show.
    const atk = b.hand.find((c) => isAimCard(c) && canPlay(b, c));
    if (atk) ui.selectedCardUid = atk.uid;
  }
  if (shot === 'forge') {
    while (b.ash.length < FORGE_COST && b.draw.length) b.ash.push(b.draw.pop());
    ui.forgeOpts = ['forge_brand', 'forge_aegis', 'forge_storm'];
    ui.overlay = 'forge';
  }
  render();
}

startEmbers();
startDemo();
if (shot) setupShot();
else {
  render();
  ui.demoTimer = setInterval(demoStep, 1500);
}
