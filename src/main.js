import { TUNE } from './tuning.js';
import { V, clamp } from './core/math.js';
import { makeStage } from './core/stage.js';
import { wakeSound, sfx } from './core/sound.js';
import { buildTestYard } from './world/testYard.js';
import { renderWorld, Markers } from './world/renderWorld.js';
import { Locomotion } from './player/locomotion.js';
import { XRInput } from './player/xrInput.js';
import { FlatControls } from './player/flatControls.js';
import { Paws } from './player/paws.js';
import { makePanel } from './ui/panel.js';

const $ = id => document.getElementById(id);
const { renderer, scene, camera, rig, resize } = makeStage();
const map = buildTestYard();
renderWorld(map, scene);
const markers = new Markers(map.markers, scene);

const xrInput = new XRInput(renderer), paws = new Paws(scene);
const loco = new Locomotion(map.world, TUNE, e => {
  const h = TUNE.haptics;
  if (e.type === 'contact') { sfx.contact(e.speed); xrInput.buzz(e.hand, h.contact + h.contactFast * clamp(e.speed / 5, 0, 1), h.contactMs); }
  if (e.type === 'grab') { sfx.grab(); xrInput.buzz(e.hand, h.grab, h.grabMs); }
  if (e.type === 'release') xrInput.buzz(e.hand, h.release, h.releaseMs);
  if (e.type === 'launch') sfx.launch(e.speed);
  if (e.type === 'land') sfx.land(e.speed);
});
const flat = new FlatControls(renderer.domElement, loco, sfx);
const spawn = () => loco.placeAt(...map.spawn.pos, map.spawn.yaw);

const wrist = makePanel(.13, .08, 256); wrist.visible = false; scene.add(wrist);
const stats = { fps: 0, frames: 0, time: 0 };
const status = () => `${stats.fps} fps\nSpeed ${loco.speed.toFixed(1)}\nRings ${markers.count}/${markers.list.length}`;

/* ---------- Loop ---------- */
let mode = 'menu', warmup = 0, prev = 0, resetHeld = false;
const lastPos = V(); loco.speed = 0;

function afterMove(dt) {
  loco.speed += (lastPos.distanceTo(loco.pos) / dt - loco.speed) * Math.min(1, dt * 8);
  if (Math.hypot(loco.head.x, loco.head.z) > map.limit || loco.head.y < -3) spawn();
  lastPos.copy(loco.pos);
  markers.update(dt, mode === 'vr' ? [loco.head, ...loco.hands.map(h => h.pos)] : [loco.head], () => { sfx.marker(); for (const i of [0, 1]) xrInput.buzz(i, .5, 80); });
}

function stepVR(dt) {
  // The headset menu is open, or nothing is tracked yet: hold still.
  if (renderer.xr.getSession().visibilityState !== 'visible') { loco.resetHands(); return; }
  const input = xrInput.read(); if (!input) return;
  if (warmup > 0) { loco.headLocal.copy(input.head); if (--warmup === 0) spawn(); }
  else {
    if (input.reset && !resetHeld) spawn();
    resetHeld = input.reset;
    loco.step(dt, input); afterMove(dt);
  }
  rig.position.copy(loco.pos); rig.rotation.y = loco.yaw; rig.scale.setScalar(loco.scale);
  paws.update(dt, loco, input);
  wrist.visible = input.hands[0].tracked;
  wrist.write(status()); wrist.position.copy(loco.hands[0].pos); wrist.position.y += .12; wrist.lookAt(loco.head);
}

renderer.setAnimationLoop(t => {
  const real = (t - prev) / 1000, dt = clamp(real, .001, .033); prev = t;
  stats.frames++; stats.time += real;
  if (stats.time >= .5) { stats.fps = Math.round(stats.frames / stats.time); stats.frames = stats.time = 0; }
  if (renderer.xr.isPresenting) { if (mode === 'vr') stepVR(dt); }
  else if (mode === 'flat') {
    flat.step(dt); afterMove(dt); flat.applyTo(rig, camera);
    const s = `Rings ${markers.count} of ${markers.list.length}`; if ($('hud').textContent !== s) $('hud').textContent = s;
  } else { rig.position.set(0, 2.2, 5.5); rig.rotation.y = 0; camera.position.set(0, 0, 0); camera.rotation.set(-.06, Math.sin(t * .00012) * .5, 0, 'YXZ'); }
  renderer.render(scene, camera);
  // Kept for the tests and for reporting: the cost of the last frame.
  stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles;
});

/* ---------- Menu ---------- */
const setMode = m => { mode = m; flat.active = m === 'flat'; document.body.dataset.mode = m; };
setMode('menu');

$('flat').onclick = () => { wakeSound(); setMode('flat'); loco.yaw = 0; loco.headLocal.set(0, 0, 0); flat.yaw = flat.pitch = 0; spawn(); };
$('back').onclick = () => setMode('menu');
$('jump').addEventListener('pointerdown', e => { e.preventDefault(); flat.jump = true; });
$('vr').onclick = async () => {
  wakeSound();
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
    session.addEventListener('end', () => { paws.hide(); wrist.visible = false; setMode('menu'); setTimeout(resize, 50); });
    await renderer.xr.setSession(session);
    if (session.supportedFrameRates?.includes(TUNE.xr.frameRate)) session.updateTargetFrameRate(TUNE.xr.frameRate).catch(() => {});
    warmup = 3; setMode('vr');
  } catch (e) { $('info').textContent = `VR could not start: ${e.message}`; }
};

const checkVR = async () => {
  let ok = false; try { ok = await navigator.xr?.isSessionSupported('immersive-vr'); } catch { /* treated as no */ }
  $('vr').disabled = !ok; $('vr').textContent = ok ? 'Enter VR' : 'No VR headset found';
};
checkVR(); navigator.xr?.addEventListener?.('devicechange', checkVR);

// For tests and for poking at things in the browser console.
window.game = { loco, map, markers, flat, stats, paws, TUNE, spawn, renderer, get mode() { return mode; } };
