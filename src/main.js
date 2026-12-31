import * as THREE from 'three';
import { TUNE } from './tuning.js';
import { V, UP, clamp } from './core/math.js';
import { makeStage } from './core/stage.js';
import { wakeSound, sfx, soundAt, listenFrom } from './core/sound.js';
import { Effects } from './core/fx.js';
import { buildTestYard } from './world/testYard.js';
import { buildForest } from './world/forest.js';
import { thinPlants } from './world/plants.js';
import { texturesReady } from './world/materials.js';
import { renderWorld, Markers } from './world/renderWorld.js';
import { Locomotion } from './player/locomotion.js';
import { XRInput } from './player/xrInput.js';
import { FlatControls } from './player/flatControls.js';
import { AnimalPool, pawTurn } from './characters/models.js';
import { loadRig } from './characters/riggedModel.js';
import { Round, pickPredator, afterPick } from './game/round.js';
import { gait } from './game/gait.js';
import { Bodies } from './game/bodies.js';
import { Remains } from './characters/remains.js';
import { ScreenRip } from './player/screenRip.js';
import { Tuner } from './game/tuner.js';
import { Hud } from './ui/hud.js';

const $ = id => document.getElementById(id);
const stage = makeStage(), { renderer, scene, camera, rig } = stage;
const pools = { mouse: new AnimalPool('mouse', 10, scene), wolf: new AnimalPool('wolf', 2, scene) };
const fx = new Effects(scene), xrInput = new XRInput(renderer), hud = new Hud(scene, camera);
/** Models in public/models replace the placeholders. MODEL_FILES is filled in by vite.config.js. */
const loadModel = (species, url) => loadRig(species, url).then(rig => { pools[species].useModel(rig, scene); return rig; });
for (const species of ['mouse', 'wolf']) if (MODEL_FILES.includes(`${species}.glb`)) loadModel(species, `models/${species}.glb`).catch(e => console.warn(`${species}.glb could not be used, so the placeholder stays: ${e.message}`));
const tuner = new Tuner(globalThis.localStorage);

/* ---------- Bodies, blood and the gore setting ---------- */
const bodies = new Bodies(null, onBody), remains = new Remains('mouse', 10, scene), screenRip = new ScreenRip(bodies);
const gripAt = [-9, -9], gripWas = [false, false];
let clockNow = 0, strainAt = 0;

/** Only predators tear, and only with gore on. In the practice yard, be the wolf to try it. */
const canRip = () => TUNE.gore > 0 && ((state === 'yard' && yardAnimal === 'wolf') || (round && me === round.predator && (state === 'play' || state === 'over')));

function onBody(e) {
  if (e.type === 'drip') return fx.drip(e.pos);
  if (e.type === 'thud') return soundAt(e.pos, () => sfx.thud(Math.min(e.speed, 6), e.wet), 16);
  if (e.type === 'kick') { if (e.hand >= 0) xrInput.buzz(e.hand, .25, 30); if (Math.random() < .22) soundAt(e.pos, sfx.squeak, 14); return; }
  if (e.type === 'strain') {
    if (clockNow < strainAt) return; strainAt = clockNow + .06;              // stronger and wetter the closer it is to going
    e.hands.forEach(h => xrInput.buzz(h, .15 + e.amount * .75, 70)); sfx.strain(e.amount); if (Math.random() < e.amount) fx.drip(e.pos); return;
  }
  if (e.type === 'tear') {
    const big = e.kind === 'waist' ? 1 : e.kind === 'neck' ? .75 : .45;
    fx.spray(e.pos, 16 + 26 * big, e.dir, 2.2 + big * 1.4); fx.chunk(e.pos, e.dir); soundAt(e.pos, () => sfx.tear(big), 30); e.hands.forEach(h => xrInput.buzz(h, 1, 160));
  }
}

function setGore(level) {
  TUNE.gore = level; try { localStorage.setItem('feral.gore', level); } catch { /* fine */ }
  document.querySelector(`input[name=gore][value="${level}"]`).checked = true;
  if (!level) { bodies.clear(); fx.clear(); screenRip.reset(); } else if (state === 'yard' && !bodies.groups.length) layOutYard();
  showStains(); map?.pads.find(p => p.id === 'gore')?.label.write(`GORE: ${TUNE.goreLevels[level].name.toUpperCase()}`);
}
function showStains() { const s = map?.group.getObjectByName('stain'); if (s) s.visible = TUNE.gore > 0; }
function clearBodies() { bodies.clear(); fx.clear(); screenRip.reset(); }
function layOutYard() {
  if (!TUNE.gore) return;
  for (const [x, y, z] of map.bodies) { const head = V(x, y, z), hands = [V(x - .15, y - .2, z), V(x + .15, y - .2, z)]; bodies.add({ scale: TUNE.animals.mouse.scale, yaw: x * 2, head, hands }).life = 0; }
}

/** Headset grabbing. A paw that takes hold of a body keeps its grip away from climbing. */
function gripBodies(input) {
  input.hands.forEach((h, i) => {
    const on = h.grip > (gripWas[i] ? TUNE.hand.gripOff : TUNE.hand.gripOn); if (on && !gripWas[i]) gripAt[i] = clockNow; gripWas[i] = on;
    if (bodies.holds[i] && (!on || !h.tracked)) bodies.release(i);
    if (on && !bodies.holds[i] && !loco.hands[i].hold && canRip() && clockNow - gripAt[i] < TUNE.rip.grabWindow) takeHold(i);
    if (bodies.holds[i]) h.grip = 0;
  });
}
function takeHold(i) {
  const at = loco.hands[i].pos, part = bodies.nearest(at, TUNE.rip.reach); if (!part) return;
  bodies.grab(i, part, at, (me || body).grips[i]); sfx.grab(); xrInput.buzz(i, TUNE.haptics.grab, TUNE.haptics.grabMs);
}

function screenRipping(dt) {
  const on = canRip(); document.body.dataset.rip = on ? 'on' : 'off'; const want = flat.rip; flat.rip = null;
  if (!on) { if (bodies.holds[0] || bodies.holds[1]) { bodies.release(0, V()); bodies.release(1, V()); screenRip.reset(); } return; }
  screenRip.update(dt, loco.head, lookDir, loco.scale);
  if (want === 'grab') { const did = screenRip.grab(); if (did === 'grab') sfx.grab(); else if (did === 'throw') sfx.launch(6); else hud.say('NO BODY IN REACH', 1.2); }
  else if (want && !screenRip.pull && !screenRip.tear(want)) hud.say(screenRip.holding ? 'NOTHING LEFT TO TEAR THERE' : 'GRAB A BODY FIRST', 1.4);
  const g = bodies.holds[0]?.part.group, has = kinds => !!g?.joints.some(j => kinds.includes(j.kind)), can = { grab: true, leg: has(['hip', 'shoulder', 'tail']), head: has(['neck']), split: has(['waist']) };
  for (const b of ripButtons) { b.disabled = !can[b.dataset.rip]; if (b.dataset.rip === 'grab') { const t = g ? 'Throw' : 'Grab'; if (b.textContent !== t) b.textContent = t; } }
}
const ripButtons = [...document.querySelectorAll('[data-rip]')].filter(b => b.tagName === 'BUTTON');

/* ---------- Maps: built once, then shown or hidden ---------- */
const maps = {};
let map;
function useMap(name) {
  if (map?.name === name) return;
  if (map) map.group.visible = false;
  if (!maps[name]) {
    const m = maps[name] = name === 'yard' ? buildTestYard() : buildForest();
    m.group = renderWorld(m, scene); m.rings = new Markers(m.markers, m.group); m.pads = hud.pads(m.pads || [], m.group); m.tuning = hud.dials(m, m.group);
  }
  map = maps[name]; map.group.visible = true; loco.world = bodies.world = map.world; stage.setMap(map); showStains();
}

/* ---------- The player ---------- */
const buzz = (s, ms) => [0, 1].forEach(i => xrInput.buzz(i, s, ms));
const loco = new Locomotion(null, TUNE, e => {
  const h = TUNE.haptics;
  if (e.type === 'contact') {
    sfx.contact(e.speed * (me?.species === 'mouse' ? .5 : 1)); xrInput.buzz(e.hand, h.contact + h.contactFast * clamp(e.speed / 5, 0, 1), h.contactMs);
    if (state === 'play' && me?.alive) round.footstep(me, e.speed);
  }
  if (e.type === 'grab') { sfx.grab(); xrInput.buzz(e.hand, h.grab, h.grabMs); }
  if (e.type === 'release') xrInput.buzz(e.hand, h.release, h.releaseMs);
  if (e.type === 'launch') sfx.launch(e.speed);
  if (e.type === 'land') sfx.land(e.speed);
});
const flat = new FlatControls(renderer.domElement, loco, sfx);
const body = { species: 'mouse', scale: 1, alive: true, head: V(), yaw: 0, hands: [V(), V()], grips: [new THREE.Quaternion(), new THREE.Quaternion()], phase: 0 };   // used outside rounds
const lookDir = V(0, 0, -1), move = V(), lastPos = V();
let mode = 'menu', state = 'idle', round = null, me = null, cool = 0, stateTime = 0, warmup = 0, resetHeld = false, trigHeld = false, beat = 0, lastResult = '', yardAnimal = 'wolf', fastest = 0, padAt = 0;
const animal = () => me && TUNE.animals[me.species];
const setState = s => { state = s; stateTime = 0; document.body.dataset.state = s; };

function goLobby() {
  clearBodies();
  round = me = null; useMap('forest'); loco.become(null); loco.placeAt(...map.lobby.pos, map.lobby.yaw); flat.yaw = flat.pitch = 0;
  stage.mood('lobby'); setState('lobby'); hud.lobby(lastResult); body.species = 'mouse'; body.scale = 1;
}
function goYard() {
  clearBodies(); if (me) yardAnimal = me.species;
  round = me = null; useMap('yard'); loco.become(TUNE.animals[yardAnimal]); loco.placeAt(...map.spawn.pos, map.spawn.yaw); flat.yaw = flat.pitch = 0;
  stage.mood('yard'); setState('yard'); body.species = yardAnimal; body.scale = loco.scale; fastest = 0; for (const d of map.tuning.list) d.down = true; layOutYard();
  hud.say(mode === 'vr' ? 'PRACTICE\nB or Y goes back to camp' : 'PRACTICE YARD', 3);
}

/** Touch a button to change a number, then try it straight away. */
function touchDials() {
  for (const d of map.tuning.list) {
    const near = loco.hands.some(h => h.ready && h.pos.distanceTo(d.at) < .075 + TUNE.hand.radius * loco.scale + .02), press = near && !d.down; d.down = near; d.orb.scale.setScalar(near ? .75 : 1);
    if (!press) continue;
    sfx.marker(); buzz(.6, 60); fastest = 0;
    if (d.id === 'animal') { yardAnimal = yardAnimal === 'wolf' ? 'mouse' : 'wolf'; goYard(); return; }
    if (d.id === 'reset') tuner.reset(); else tuner.nudge(d.id, yardAnimal, d.way);
    loco.power = TUNE.animals[yardAnimal].power; loco.topSpeed = TUNE.animals[yardAnimal].topSpeed;
  }
  fastest = Math.max(fastest, stats.speed);
  map.tuning.board.write(`${TUNE.animals[yardAnimal].name.toUpperCase()}\n${tuner.lines(yardAnimal).join('\n')}\nFastest so far ${fastest.toFixed(1)} m/s`);
}

/** Who's the wolf? Your missed rounds are remembered between visits. */
function chooseRole(role) {
  if (role !== 'random') return role;
  let missed; try { missed = JSON.parse(localStorage.getItem('feral.missed')); } catch { /* private browsing */ }
  if (!Array.isArray(missed) || missed.length !== TUNE.round.prey + 1) missed = Array(TUNE.round.prey + 1).fill(0);
  const picked = pickPredator(missed);
  try { localStorage.setItem('feral.missed', JSON.stringify(afterPick(missed, picked))); } catch { /* fine */ }
  return picked === 0 ? 'wolf' : 'mouse';
}

function startRound(role) {
  clearBodies(); useMap('forest'); stats.lowest = 0; round = new Round(map, { role: chooseRole(role), onEvent: onRound }); me = round.human; me.grips = body.grips;
  loco.become(animal()); loco.placeAt(me.head.x, 0, me.head.z, me.yaw); flat.yaw = me.yaw; flat.pitch = 0; cool = 0;
  stage.mood(me === round.predator ? 'predator' : 'prey'); setState('play');
  hud.say(me === round.predator ? 'YOU ARE THE WOLF\nCatch all 9' : 'YOU ARE A MOUSE\nHide. Survive 3 minutes', 4);
}

function onRound(e) {
  const p = e.player, wolf = me === round?.predator;
  if (e.type === 'release') hud.say(wolf ? 'HUNT' : 'THE WOLF IS LOOSE', 2);
  if (e.type === 'howl') { sfx.howl(); buzz(.4, 600); hud.say(wolf ? 'You howl...' : 'IT HOWLS...', 2.4); }
  if (e.type === 'reveal') { sfx.reveal(); buzz(.8, 200); hud.say(wolf ? 'THERE THEY ARE' : 'EVERYONE IS REVEALED', 2.6); }
  if (e.type === 'step' && p !== me) soundAt(p.head, () => p.species === 'wolf' ? sfx.wolfStep(clamp(e.speed / 4, .2, 1)) : sfx.mouseStep(clamp(e.speed / 4, .2, 1)), p.species === 'wolf' ? 24 : 9);
  if (e.type === 'dash' && p !== me) soundAt(p.head, sfx.dash, 14);
  if (e.type === 'growl') soundAt(p.head, sfx.growl);
  if (e.type === 'lunge') soundAt(p.head, sfx.lunge);
  if (e.type === 'caught') {
    if (TUNE.gore) {
      fx.spray(p.head, 20); bodies.add(p);
      if (e.hand >= 0 && gripWas[e.hand] && !loco.hands[e.hand].hold && !bodies.holds[e.hand]) takeHold(e.hand);        // caught with a closed paw: it's already yours
    } else { fx.puff(p.head); sfx.puff(); }
    if (p === me) { sfx.caught(); buzz(1, 500); loco.become(null); loco.placeAt(p.head.x, 1.2, p.head.z); stage.mood('ghost'); hud.say(mode === 'vr' ? 'CAUGHT\nLeft stick flies' : 'CAUGHT\nYou are a ghost. Fly around', 4); }
    else { soundAt(p.head, sfx.caught, 40); if (wolf) buzz(1, 180); }
  }
  if (e.type === 'end') {
    const won = (e.winner === 'predator') === wolf, left = round.preyLeft;
    lastResult = e.winner === 'predator' ? 'The wolf caught everyone' : `${left} of ${TUNE.round.prey} mice survived`;
    won && me.alive ? sfx.win() : sfx.lose();
    const title = wolf ? (won ? 'YOU WIN' : 'YOU LOSE') : me.alive ? 'YOU SURVIVED' : won ? 'PREY WIN, BUT NOT YOU' : 'THE WOLF WINS';
    hud.say(`${title}\n${lastResult}`, TUNE.round.endPause); setState('over');
  }
}

function useAbility() {
  if (state !== 'play' || !me.alive || cool > 0) return;
  const a = animal().ability; cool = a.cooldown;
  move.copy(lookDir); if (me.species === 'mouse') move.y = 0; move.normalize().multiplyScalar(a.forward); move.y = Math.max(move.y, 0) + a.up;
  loco.burst(move); flat.burst = .3; sfx[me.species === 'wolf' ? 'lunge' : 'dash'](); buzz(.6, 90);
}

/* ---------- Every frame ---------- */
const outside = () => {
  const h = loco.head; if (h.y < -3 || !Number.isFinite(h.x)) return true;
  if (state === 'lobby') return Math.hypot(h.x, h.z - map.lobby.pos[2]) > map.lobby.radius;
  return Math.max(Math.abs(h.x), Math.abs(h.z)) > map.half + 3;
};

function afterMove(dt) {
  stats.speed += (lastPos.distanceTo(loco.pos) / dt - stats.speed) * Math.min(1, dt * 8); lastPos.copy(loco.pos);
  const p = me?.alive ? me : body, ghost = me && !me.alive;
  if (!ghost && outside()) { if (state === 'yard') goYard(); else if (state === 'lobby') goLobby(); else loco.placeAt(...map.preySpawns[0]); }
  p.head.copy(loco.head); p.airborne = !loco.grounded && !loco.hands.some(h => h.touch || h.slide); p.yaw = Math.atan2(-lookDir.x, -lookDir.z);
  if (mode === 'vr') loco.hands.forEach((h, i) => p.hands[i].copy(h.pos));
  else if (bodies.holds[0] || bodies.holds[1]) p.hands.forEach((h, i) => { if (bodies.holds[i]) h.copy(screenRip.hands[i]); });
  else {
    const run = loco.grounded || flat.clinging ? clamp(stats.speed / 3, 0, 1) : .3, was = Math.floor(p.phase / Math.PI);
    p.phase += dt * (2 + stats.speed * 2.6 / Math.sqrt(p.scale)); gait(p, .1 + run * .9);
    if (loco.grounded && run > .3 && Math.floor(p.phase / Math.PI) !== was) { sfx.contact(p.species === 'wolf' ? 2 : .8); if (state === 'play' && !ghost) round.footstep(p, stats.speed); }
  }
  if (state === 'yard') map.rings.update(dt, mode === 'vr' ? [loco.head, ...loco.hands.map(h => h.pos)] : [loco.head], () => { sfx.marker(); buzz(.5, 80); });
  if (state === 'yard') touchDials();
}

function stepGame(dt) {
  stateTime += dt; cool -= dt;
  if (state === 'play') {
    if (me.alive) round.humanCatch(mode === 'flat');
    round.step(dt);
    if (state === 'play' && me.alive && me !== round.predator && round.grace <= 0) {        // your heart races when it's close
      const d = round.predator.head.distanceTo(me.head); beat -= dt;
      if (d < 13 && beat <= 0) { beat = .34 + d * .07; const v = clamp(1 - d / 13, 0, 1); sfx.heartbeat(v * .5); buzz(v * .3, 30); }
    }
  } else if (state === 'over' && stateTime > TUNE.round.endPause) { if (mode === 'vr') goLobby(); else openMenu(); }
  else if (state === 'lobby' && mode === 'vr' && stateTime > 1.2) {
    for (const p of map.pads) if (loco.hands.some(h => h.ready && h.pos.distanceTo(p.at) < .2)) {
      if (p.id === 'gore' && stateTime < padAt) break;
      sfx.marker(); buzz(.6, 80); padAt = stateTime + 1;
      if (p.id === 'gore') setGore((TUNE.gore + 1) % 3); else if (p.id === 'yard') goYard(); else startRound(p.id); break;
    }
  }
}

function stepVR(dt) {
  // The headset menu is open, or nothing is tracked yet: hold still.
  if (renderer.xr.getSession().visibilityState !== 'visible') { loco.resetHands(); paused = true; return; }
  paused = false;
  const input = xrInput.read(); if (!input) return;
  if (warmup > 0) { loco.headLocal.copy(input.head); if (--warmup === 0) goLobby(); return; }
  lookDir.set(0, 0, -1).applyQuaternion(input.look).applyAxisAngle(UP, loco.yaw);
  if (input.home && state !== 'lobby') { lastResult = ''; goLobby(); }
  if (input.reset && !resetHeld && state === 'yard') goYard();
  if (input.trigger && !trigHeld) useAbility();
  resetHeld = input.reset; trigHeld = input.trigger;
  if (me && !me.alive) {
    const k = TUNE.ghost.speed * dt, f = input.fly, dead = v => Math.abs(v) < .15 ? 0 : v;
    move.set(dead(f.x), 0, dead(f.y)).applyQuaternion(input.look).applyAxisAngle(UP, loco.yaw).multiplyScalar(k); loco.fly(input, move); keepGhostIn();
  } else { gripBodies(input); loco.step(dt, input); }
  afterMove(dt);
  const p = me || body; for (let i = 0; i < 2; i++) pawTurn(p.grips[i], loco.hands[i], input.hands[i].aim, loco.yaw, i === 1, dt);
  for (let i = 0; i < 2; i++) bodies.move(i, loco.hands[i].pos, dt, p.grips[i]);
  stepGame(dt);
  rig.position.copy(loco.pos); rig.rotation.y = loco.yaw; rig.scale.setScalar(loco.scale);
  hud.wrist(loco, input.hands[0].tracked, status());
}
const keepGhostIn = () => { const h = loco.head, m = map.half - .5; loco.pos.x += clamp(h.x, -m, m) - h.x; loco.pos.z += clamp(h.z, -m, m) - h.z; loco.pos.y += clamp(h.y, .4, 16) - h.y; loco.head.set(clamp(h.x, -m, m), clamp(h.y, .4, 16), clamp(h.z, -m, m)); };

function stepFlat(dt) {
  flat.dir(lookDir); if (flat.ability) { flat.ability = false; useAbility(); }
  if (me && !me.alive) { flat.flyStep(dt, TUNE.ghost.speed); keepGhostIn(); } else flat.step(dt, animal()?.flat);
  screenRipping(dt); afterMove(dt); stepGame(dt);
  if (mode === 'flat') flat.applyTo(rig, camera);
}

const clock = t => `${Math.floor(Math.ceil(t) / 60)}:${String(Math.ceil(t) % 60).padStart(2, '0')}`;
function status() {
  if (state === 'yard') return `${stats.fps} fps\nSpeed ${stats.speed.toFixed(1)}\nGravity ${+TUNE.move.gravity.toFixed(2)}\nRings ${map.rings.count}/${map.rings.list.length}`;
  if (state === 'lobby') return `${stats.fps} fps${stats.detail ? `, detail -${stats.detail}` : ''}\n${stats.lowest ? `Lowest last round ${stats.lowest}\n` : ''}Touch a post`;
  if (!round) return '';
  const time = round.grace > 0 ? `Wolf in ${Math.ceil(round.grace)}` : clock(round.left), a = animal().ability.name;
  return `${time}\n${round.preyLeft} prey left\n${!me.alive ? 'Ghost' : cool > 0 ? `${a} in ${Math.ceil(cool)}` : `${a} ready`}`;
}

/** Copy everyone into the drawn models. */
const showcase = ['mouse', 'wolf'].map((species, i) => ({ species, scale: 1, head: V(i ? 1.75 : -1.75, .62, 56.6), yaw: 0, hands: [V(), V()], phase: i }));
function drawAnimals(t, dt) {
  for (const p of Object.values(pools)) { for (let i = 0; i < p.max; i++) p.hide(i); p.ghost.visible = !!round?.revealing; }
  const eye = loco.head;
  if (round) {
    round.prey.forEach((p, i) => { if (p.alive) pools.mouse.pose(i, p, { firstPerson: p === me, eye: p === me ? null : eye }); });
    pools.wolf.pose(0, round.predator, { firstPerson: round.predator === me });
  } else if (mode !== 'menu') pools[body.species].pose(9 % pools[body.species].max, body, { firstPerson: true });
  if (state === 'lobby' || mode === 'menu') showcase.forEach(p => {
    p.phase += dt * 2; p.yaw = Math.PI + Math.sin(t * .4 + p.phase * .1) * .5 + (p.species === 'wolf' ? .3 : -.3); p.head.y = .64 + Math.sin(p.phase) * .015; gait(p, .12); pools[p.species].pose(p.species === 'wolf' ? 1 : 8, p);
  });
  for (const p of Object.values(pools)) p.flush();
}

const stats = { fps: 0, frames: 0, time: 0, speed: 0, detail: 0, slow: 0, lowest: 0 };
/** If the headset can't keep up for a few seconds, blur the edges of view more, then thin the grass, then drop the small plants. */
function keepSmooth() {
  if (!renderer.xr.isPresenting || document.hidden || warmup > 0) return;
  if (state === 'play') stats.lowest = Math.min(stats.lowest || 999, stats.fps);
  stats.slow = stats.fps < TUNE.xr.frameRate * TUNE.xr.slow ? stats.slow + .5 : 0;
  if (stats.slow >= TUNE.xr.slowFor && stats.detail < 3) { stats.slow = 0; setDetail(stats.detail + 1); }
}
function setDetail(level) { stats.detail = level; renderer.xr.setFoveation(level ? 1 : TUNE.xr.foveation); for (const m of Object.values(maps)) thinPlants(m.group, level); }
let prev = 0, paused = false;
renderer.setAnimationLoop(now => {
  const real = (now - prev) / 1000, dt = clamp(real, .001, .033), t = now / 1000; prev = now;
  stats.frames++; stats.time += real;
  if (stats.time >= .5) { stats.fps = Math.round(stats.frames / stats.time); stats.frames = stats.time = 0; keepSmooth(); }
  if (renderer.xr.isPresenting) { if (mode === 'vr') stepVR(dt); }
  else if (mode === 'flat') { stepFlat(dt); if (mode === 'flat') hud.screen(status(), state); }
  if (mode === 'menu') {
    rig.position.set(Math.sin(t * .13) * .25, .95, 59.1); rig.rotation.y = 0; rig.scale.setScalar(1); camera.position.set(0, 0, 0); camera.rotation.set(-.06, Math.sin(t * .1) * .04, 0, 'YXZ');
    loco.head.copy(rig.position); lookDir.set(0, 0, -1);
  }
  clockNow += dt; if (mode !== 'menu' && !paused) bodies.step(dt);
  remains.update(bodies); drawAnimals(t, dt); fx.update(dt, map.world, round, round && me === round.predator && state === 'play');
  hud.update(dt, mode); stage.light(t, loco.head, lookDir); listenFrom(loco.head, lookDir);
  renderer.render(scene, camera);
  // Kept for the tests and for reporting: the cost of the last frame.
  stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles;
});

/* ---------- Menu ---------- */
const intro = $('info').textContent;
const setMode = m => { mode = m; flat.active = m === 'flat'; document.body.dataset.mode = m; };
function openMenu() {
  clearBodies(); round = me = null; useMap('forest'); stage.mood('lobby'); setState('idle'); setMode('menu'); hud.clear();
  $('info').textContent = [lastResult ? `${lastResult}. Go again?` : intro, tuner.changed && `Your practice yard numbers: ${tuner.summary()}`].filter(Boolean).join(' ');
}
const role = () => document.querySelector('input[name=role]:checked').value;
const enterFlat = go => { wakeSound(); setMode('flat'); loco.yaw = 0; loco.headLocal.set(0, 0, 0); for (const c in flat.keys) flat.keys[c] = false; go(); };
$('flat').onclick = () => enterFlat(() => startRound(role()));
$('yard').onclick = () => enterFlat(goYard);
$('back').onclick = () => { lastResult = ''; openMenu(); };
$('jump').addEventListener('pointerdown', e => { e.preventDefault(); flat.jump = true; flat.keys.Space = true; });
for (const t of ['pointerup', 'pointercancel']) $('jump').addEventListener(t, () => { flat.keys.Space = false; });
$('ability').addEventListener('pointerdown', e => { e.preventDefault(); flat.ability = true; });
$('vr').onclick = async () => {
  wakeSound();
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
    session.addEventListener('end', () => { lastResult = ''; openMenu(); setTimeout(stage.resize, 50); });
    await renderer.xr.setSession(session);
    if (session.supportedFrameRates?.includes(TUNE.xr.frameRate)) session.updateTargetFrameRate(TUNE.xr.frameRate).catch(() => {});
    lastResult = ''; warmup = 3; setMode('vr');
  } catch (e) { $('info').textContent = `VR could not start: ${e.message}`; }
};
addEventListener('resize', stage.resize);

let ready = false;
const checkVR = async () => {
  let ok = false; try { ok = await navigator.xr?.isSessionSupported('immersive-vr'); } catch { /* treated as no */ }
  $('vr').disabled = !ok || !ready; $('vr').textContent = !ok ? 'No VR headset found' : ready ? 'Enter VR' : 'Loading the forest';
  for (const id of ['flat', 'yard']) $(id).disabled = !ready;
};
checkVR(); navigator.xr?.addEventListener?.('devicechange', checkVR);
for (const b of ripButtons) b.addEventListener('pointerdown', e => { e.preventDefault(); flat.rip = b.dataset.rip; });
for (const r of document.querySelectorAll('input[name=gore]')) r.onchange = () => setGore(+r.value);
openMenu();
let savedGore = null; try { savedGore = localStorage.getItem('feral.gore'); } catch { /* fine */ }
setGore(savedGore !== null && TUNE.goreLevels[savedGore] ? +savedGore : TUNE.gore);

// Wait for the pictures, but never keep anyone out because one was slow.
Promise.race([texturesReady(), new Promise(r => setTimeout(r, 20000))]).then(() => { ready = true; stage.refresh(); checkVR(); }); texturesReady().then(stage.refresh);

// For tests and for poking at things in the browser console.
window.game = { bodies, setGore, setDetail, ready: () => ready, loadModel, tuner, fx, stage, loco, flat, stats, pools, TUNE, renderer, startRound, goLobby, goYard, useAbility, get map() { return map; }, get round() { return round; }, get me() { return me; }, get mode() { return mode; }, get state() { return state; } };
