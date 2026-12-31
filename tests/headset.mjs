/* Plays the built game in the IWER headset emulator and checks it end to end.
   Run with `npm run test:vr`, or `node tests/headset.mjs yard|feral|rip|models|screen` for one part of an
   already built game. Screenshots land in tests/shots/. */
import { chromium, devices } from 'playwright';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { standing, fourLegs } from './makeRig.mjs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), shots = `${root}tests/shots/`;
mkdirSync(shots, { recursive: true });
const server = await preview({ root, logLevel: 'error', preview: { port: 4319 } }), url = server.resolvedUrls.local[0];
const part = process.argv[2] || 'all';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? `  (${detail})` : ''}`); };
const watch = page => { const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); return errors; };

/** Opens the game in an emulated Quest 3, in the camp, with helpers for moving the arms. */
async function enterVR() {
  const page = await browser.newPage({ viewport: { width: 1000, height: 560 } }), errors = watch(page);
  await page.addInitScript({ path: `${root}node_modules/iwer/build/iwer.js` });
  await page.addInitScript(() => {
    const d = window.device = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true });
    d.position.set(0, 1.6, 0); d.stereoEnabled = true;
    const C = d.controllers;
    C.left.position.set(-.25, 1.35, -.35); C.right.position.set(.25, 1.35, -.35);
    // Called once per frame for `t` seconds of game time (the game slows down below 30 fps, so arms must too).
    window.drive = (t, fn = () => {}) => new Promise(done => {
      let left = t, prev = performance.now();
      const tick = now => { const dt = Math.min(.033, Math.max(.001, (now - prev) / 1000)); prev = now; left -= dt; fn(1 - Math.max(0, left) / t, t - left); left > 0 ? requestAnimationFrame(tick) : done(); };
      requestAnimationFrame(tick);
    });
    // Move the controllers to offsets from the head.
    window.arms = (l, r, t) => {
      const s = [C.left, C.right].map(c => [c.position.x, c.position.y, c.position.z]);
      return drive(t, k => [l, r].forEach((o, i) => { if (o) { const h = [d.position.x, d.position.y, d.position.z]; (i ? C.right : C.left).position.set(...o.map((v, j) => s[i][j] + (h[j] + v - s[i][j]) * k)); } }));
    };
    window.grip = (l, r) => { C.left.updateButtonValue('squeeze', l); C.right.updateButtonValue('squeeze', r); return drive(.08); };
    window.look = (pitch) => d.quaternion.set(Math.sin(pitch / 2), 0, 0, Math.cos(pitch / 2));
    window.where = () => { const g = window.game; return { head: g.loco.head.toArray(), hold: g.loco.hands.map(h => !!h.hold), touch: g.loco.hands.map(h => h.touch), yaw: g.loco.yaw, fps: g.stats.fps, calls: g.stats.calls, tris: g.stats.triangles }; };
    window.teleport = async (x, y, z, yaw = 0) => { await arms([-.25, -.2, -.3], [.25, -.2, -.3], .1); game.loco.placeAt(x, y, z, yaw); await drive(.4); };
    window.pulses = [];
  });
  await page.goto(url);
  await page.waitForFunction(() => !document.getElementById('vr').disabled);
  await page.click('#vr');
  await page.waitForFunction(() => game.state === 'lobby' && game.loco.grounded);
  await page.evaluate(() => { for (const s of game.renderer.xr.getSession().inputSources) { const a = s.gamepad.hapticActuators[0], p = a.pulse.bind(a); a.pulse = (v, ms) => { pulses.push([s.handedness, v]); return p(v, ms); }; } });
  await page.evaluate(() => drive(1));
  return { page, errors, where: () => page.evaluate(() => where()), shot: async n => { await page.waitForTimeout(150); await page.screenshot({ path: `${shots}${n}.png` }); } };
}

/* ---------- Arm movement, in the practice yard ---------- */
if (part === 'all' || part === 'yard') {
  const { page, errors, shot } = await enterVR();
  await page.evaluate(async () => { game.goYard(); await drive(1); });
  let w = await page.evaluate(() => where());
  check('VR session starts and you stand on the ground', w.head[1] > .5 && w.head[1] < .75, `head at ${w.head[1].toFixed(2)} m`);
  await shot('yard-start');

  await page.evaluate(() => { const C = device.controllers; return drive(4, (k, t) => [C.left, C.right].forEach((c, i) => { const a = t * 1.8 * Math.PI * 2; c.position.set(i ? .25 : -.25, 1.6 - .52 - .16 * Math.sin(a), -.1 - .38 * Math.cos(a)); })); });
  w = await page.evaluate(() => where());
  check('Swinging your arms runs forward', w.head[2] < -4, `${(-w.head[2]).toFixed(1)} m in 4 s, up and over the logs`);
  check('Controllers vibrate on contact', await page.evaluate(() => ['left', 'right'].every(h => pulses.some(p => p[0] === h && p[1] > 0))));

  // The tuning buttons beside the start.
  const press = (id, way) => page.evaluate(async ([id, way]) => { const d = game.map.tuning.list.find(d => d.id === id && d.way === way).at, l = game.loco; await teleport(d.x + .55 * l.scale + .1, 0, d.z, Math.PI / 2); const o = [0, (d.y - l.head.y) / l.scale, -(l.head.x - d.x) / l.scale + .05]; await arms([-.25, .2, -.2], [0, .1, -.2], .1); await arms(null, o, .2); await drive(.12); await arms(null, [.25, .1, -.2], .15); }, [id, way]);
  const nums = () => page.evaluate(() => [game.TUNE.move.gravity, game.TUNE.animals.wolf.topSpeed, game.TUNE.animals.wolf.power, game.loco.topSpeed, game.loco.scale]);
  const n0 = await nums(); await press('gravity', 1); await press('speed', -1); await press('power', 1); const n1 = await nums();
  check('Yard buttons change gravity, top speed and launch power', Math.abs(n1[0] - n0[0] - .5) < 1e-6 && Math.abs(n0[1] - n1[1] - .2) < 1e-6 && Math.abs(n1[2] - n0[2] - .04) < 1e-6 && n1[3] === n1[1], n1.join(', ')); await shot('yard-dials');
  await press('animal', 0); const n2 = await nums(); check('You can switch to the mouse there', n2[4] === .5 && n2[3] === await page.evaluate(() => game.TUNE.animals.mouse.topSpeed)); await shot('yard-dials-mouse');
  await press('reset', 0); check('Reset puts the numbers back', (await nums()).slice(0, 3).join() === n0.slice(0, 3).join()); await press('animal', 0); check('And back to the wolf', (await nums())[4] === 1.15);

  await page.evaluate(() => teleport(7, 0, -4.35));
  const y0 = (await page.evaluate(() => where())).head[1];
  await page.evaluate(async () => {
    const z = -.4; look(.35); await arms([-.1, .35, z], [.1, -.15, z], .25); await grip(1, 0);
    for (let i = 0; i < 6; i++) {
      const L = i % 2 === 0;
      await arms(L ? [-.1, -.25, z] : null, L ? null : [.1, -.25, z], .3);
      if (L) { await arms(null, [.3, .1, z + .15], .12); await arms(null, [.1, .35, z], .12); }
      else { await arms([-.3, .1, z + .15], null, .12); await arms([-.1, .35, z], null, .12); }
      await grip(1, 1); await grip(L ? 0 : 1, L ? 1 : 0);
    }
    await arms([-.1, .3, z], null, .1); await grip(1, 1); await drive(.5);
  });
  w = await page.evaluate(() => where());
  check('Climbs a tree hand over hand with grip', w.head[1] > y0 + 1.5 && w.hold.some(Boolean), `up ${(w.head[1] - y0).toFixed(1)} m`);
  await shot('yard-climbing');

  const hung = w.head[1];
  await page.evaluate(async () => { device.controllers.right.updateAxes('thumbstick', 1, 0); await drive(.15); device.controllers.right.updateAxes('thumbstick', 0, 0); await drive(.3); });
  w = await page.evaluate(() => where());
  check('Right stick snap turns without losing your grip', Math.abs(w.yaw + Math.PI / 6) < .01 && w.hold.some(Boolean) && Math.abs(w.head[1] - hung) < .15);
  await page.evaluate(async () => { await grip(0, 0); await drive(1.5); });
  w = await page.evaluate(() => where());
  check('Letting go drops you to the ground', w.head[1] < 1.2, `head at ${w.head[1].toFixed(2)} m`);

  await page.evaluate(async () => { look(0); await teleport(0, 0, 6.2, Math.PI); for (let i = 0; i < 4; i++) { await arms([-.2, 0, -.75], [.2, 0, -.75], .1); await arms([-.2, .1, -.2], [.2, .1, -.2], .1); } await arms([-.2, .05, -.7], [.2, .05, -.7], .15); });
  const hz = await page.evaluate(() => [game.loco.head.z, ...game.loco.hands.map(h => h.pos.z)]);
  check('Hands stop at a 4 cm panel', hz.every(z => z < 6.99), hz.map(z => z.toFixed(2)).join(', '));
  await shot('yard-panel');

  await page.evaluate(async () => { await teleport(13, 4, -8.2); look(.1); await arms([-.3, .2, -.45], [.3, .2, -.45], .2); await drive(.3); });
  await shot('yard-deck');
  await page.evaluate(async () => { await teleport(-7.6, 0, -8, Math.PI / 2); look(.4); await arms([-.25, .15, -.4], [.25, .1, -.45], .2); await drive(.3); });
  await shot('yard-wall');

  await page.evaluate(async () => { device.controllers.right.updateButtonValue('a-button', 1); await drive(.15); device.controllers.right.updateButtonValue('a-button', 0); await drive(.4); look(0); });
  w = await page.evaluate(() => where());
  check('A returns you to the start', Math.hypot(w.head[0], w.head[2]) < .3);
  let most = { calls: 0, tris: 0 };
  for (const p of [[0, 0, 20, 0], [20, 0, 20, .8], [-20, 0, 20, -.8], [0, 0, 0, 0]]) { await page.evaluate(p => teleport(...p), p); const s = await page.evaluate(() => where()); most = { calls: Math.max(most.calls, s.calls), tris: Math.max(most.tris, s.tris) }; }
  console.log(`INFO  Worst view, both eyes: ${most.calls} draw calls, ${most.tris} triangles`);

  await page.evaluate(() => game.renderer.xr.getSession().end());
  await page.waitForFunction(() => game.mode === 'menu');
  check('Leaving VR returns to the menu', await page.isVisible('#vr'));
  await page.click('#vr'); await page.waitForFunction(() => game.state === 'lobby' && game.loco.grounded);
  check('VR can be entered again', true);
  check('No errors in VR', !errors.length, errors.join(' | '));
  await page.close();
}

/* ---------- A FERAL round in the headset ---------- */
if (part === 'all' || part === 'feral') {
  const { page, errors, where, shot } = await enterVR();
  await page.evaluate(() => drive(1.4)); await shot('feral-1-camp');
  const press = async id => { await page.evaluate(async id => { const p = game.map.pads.find(p => p.id === id).at; await teleport(p.x, 0, p.z + .75); await arms(null, [0, .02, -.72], .25); await drive(.2); }, id); await page.waitForTimeout(100); };

  await press('mouse');
  let r = await page.evaluate(() => ({ state: game.state, me: game.me?.species, scale: game.loco.scale, prey: game.round?.preyLeft, left: game.round?.left }));
  check('Touching the MOUSE post starts a round as a mouse', r.state === 'play' && r.me === 'mouse' && r.scale === .5 && r.prey === 9 && r.left > 175, JSON.stringify(r));
  await page.evaluate(async () => { game.round.grace = 99; await teleport(4, 0, 12, .3); await arms([-.2, -.42, -.4], [.2, -.42, -.4], .2); await drive(.4); }); await shot('feral-2-mouse');
  const cost = async () => page.evaluate(async () => { game.setDetail(0); game.stats.slow = -9; await drive(.1); return [game.stats.calls, game.stats.triangles]; });
  let most = await cost();

  // Crawl through a tunnel with the arms, at mouse size.
  await page.evaluate(async () => { await teleport(-23.9, 0, -14.75, -Math.PI / 2); const C = device.controllers; await drive(5, (k, t) => [C.left, C.right].forEach((c, i) => { const a = t * 1.8 * Math.PI * 2; c.position.set(i ? .25 : -.25, 1.6 - .52 - .16 * Math.sin(a), -.1 - .38 * Math.cos(a)); })); });
  let w = await where(); check('A mouse can run through a tunnel', w.head[0] > -18 && w.head[1] < .7, `${(w.head[0] + 23.9).toFixed(1)} m along it`); await shot('feral-3-tunnel');

  const dash = await page.evaluate(async () => { await teleport(0, 0, 20, 0); const z = game.loco.head.z; device.controllers.right.updateButtonValue('trigger', 1); await drive(.12); device.controllers.right.updateButtonValue('trigger', 0); await drive(.5); const d = z - game.loco.head.z; device.controllers.right.updateButtonValue('trigger', 1); await drive(.1); device.controllers.right.updateButtonValue('trigger', 0); const v = Math.hypot(game.loco.vel.x, game.loco.vel.z); return [d, v]; });
  check('Trigger dashes, then has to recharge', dash[0] > 1.2 && dash[1] < 7, `${dash[0].toFixed(1)} m`);

  const seen = await page.evaluate(async () => {
    const r = game.round, out = []; r.grace = 0; r.left = 180 - 56.9; r.predator.head.set(24, .6, -25); await teleport(-20, 4, 20); r.bots[0].busy = 99;
    await drive(1.2); out.push(r.howled, r.revealing); await drive(2.4); out.push(r.revealing, game.pools.mouse.ghost.visible); return out;
  });
  check('Howl first, then everyone shows through walls', seen.join() === 'true,false,true,true', seen.join()); await shot('feral-4-reveal');

  // Stand a wolf in front of the player and let it do its job.
  await page.evaluate(async () => { await teleport(0, 0, 17.5, 0); const b = game.round.bots[0]; b.feet.set(0, 0, 14.2); b.busy = .7; b.p.yaw = Math.PI; await drive(.45); }); await shot('feral-5-wolf');
  await page.evaluate(() => drive(4)); const g = await page.evaluate(() => ({ alive: game.me.alive, state: game.state }));
  check('The wolf catches you and the round goes on', !g.alive && g.state === 'play');
  const flew = await page.evaluate(async () => { const a = game.loco.head.clone(); look(.5); device.controllers.left.updateAxes('thumbstick', 0, -1); await drive(1.2); device.controllers.left.updateAxes('thumbstick', 0, 0); await drive(.1); return [game.loco.head.y - a.y, game.loco.head.distanceTo(a)]; });
  check('As a ghost, the left stick flies where you look', flew[0] > 1.5 && flew[1] > 4, `${flew[1].toFixed(1)} m, ${flew[0].toFixed(1)} m of it up`);
  await page.evaluate(() => { look(-.5); return drive(.2); }); await shot('feral-6-ghost'); most = (await cost()).map((v, i) => Math.max(v, most[i]));

  await page.evaluate(async () => { look(0); game.round.left = .2; await drive(1); }); check('Time running out ends the round', await page.evaluate(() => game.state === 'over' && game.round.over === 'prey' && document.getElementById('message').textContent.includes('NOT YOU'))); await shot('feral-7-result');
  await page.waitForFunction(() => game.state === 'lobby', null, { timeout: 40000 }); check('Then you are back at camp', true);

  await page.evaluate(() => drive(1.4)); await press('wolf');
  check('Touching the WOLF post makes you the wolf', await page.evaluate(() => game.state === 'play' && game.me.species === 'wolf' && game.loco.scale === 1.15));
  await page.evaluate(async () => { const r = game.round; r.grace = 0; await teleport(0, 0, 17, 0); r.bots.slice(0, 4).forEach((b, i) => { b.update = () => { b.speed = 0; b.settle(.01); }; b.feet.set(-1 + i * .8, 0, 15.4 - i * .3); b.p.yaw = Math.PI; }); await drive(.5); await arms([-.3, -.25, -.5], [.3, -.25, -.5], .2); }); await shot('feral-8-wolf');
  const caught = await page.evaluate(async () => {
    const r = game.round, q = r.bots[1].p, l = game.loco; await teleport(q.head.x, 0, q.head.z + .95, 0); const near = q.alive;
    const local = q.head.clone().sub(l.head).divideScalar(l.scale); await arms([local.x, local.y, local.z], null, .25); await drive(.2); return [near, q.alive, r.preyLeft];
  });
  check('The wolf catches a mouse by touching it with a paw', caught[0] && !caught[1], `${caught[2]} left`);
  check('The wolf can see footprints', await page.evaluate(async () => { game.round.bots[5].update = function (dt) { this.feet.z += (this.way ??= this.feet.z > 0 ? -1 : 1) * 2 * dt; this.settle(dt); }; await drive(1.5); return game.round.tracks.list.length > 8 && game.fx.prints.mesh.visible; }));
  most = (await cost()).map((v, i) => Math.max(v, most[i])); console.log(`INFO  Forest, both eyes: ${most[0]} draw calls, ${most[1]} triangles`);
  const thin = await page.evaluate(async () => { const out = []; for (const l of [0, 3]) { game.setDetail(l); game.stats.slow = -9; await drive(.1); out.push(game.stats.triangles); } game.setDetail(0); game.stats.slow = 3; await new Promise(r => setTimeout(r, 1500)); out.push(game.stats.detail); return out; });
  check('If the frame rate stays low, detail drops by itself', thin[1] < thin[0] - 15000 && thin[2] > 0, thin.join(', '));
  await page.evaluate(async () => { game.round.prey.forEach(p => game.round.capture(p)); await drive(.4); });
  check('Catching everyone wins', await page.evaluate(() => game.round.over === 'predator')); await shot('feral-9-win');
  check('No errors in the round', !errors.length, errors.join(' | ')); await page.close();
}

/* ---------- Ripping, with the controllers ---------- */
if (part === 'all' || part === 'rip') {
  const { page, errors, shot } = await enterVR();
  await page.evaluate(() => {
    // Where a point in the world is, as an offset from the headset.
    window.offset = p => { const l = game.loco, v = p.clone().sub(l.head).applyAxisAngle({ x: 0, y: 1, z: 0 }, -l.yaw).divideScalar(l.scale); return [v.x, v.y, v.z]; };
    window.part = (name, group = null) => game.bodies.parts.find(p => p.name === name && (!group || p.group === group));
    // Steer a paw onto a part by eye, taking legs by the end: it swings, and the paw sits a little behind the controller.
    window.home = async (p, i = 1) => { const at = () => p.thin ? game.bodies.point(p, p.balls.at(-1).at, p.x.clone()) : p.x, e = [0, 0, 0]; for (let n = 0; n < 4; n++) { const o = offset(at()).map((v, k) => v + e[k]); await arms(i ? null : o, i ? o : null, .1); const t = offset(at()), h = offset(game.loco.hands[i].pos); t.forEach((v, k) => { e[k] += v - h[k]; }); } };
    window.standBy = async g => { const c = g.parts[0].x; await teleport(c.x, 0, c.z + .5, 0); };
    // Reach for two parts of a body and grip them, one paw each.
    window.takeBoth = async (g, a, b) => {
      await grip(0, 0); await standBy(g); const A = g.parts.find(p => p.name === a), B = g.parts.find(p => p.name === b);
      await arms(offset(A.x), null, .3); await home(A, 0); await grip(1, 0); await arms([-.12, -.2, -.45], null, .3); await drive(.3);
      await arms(null, offset(B.x), .3); await home(B);
      await grip(1, 1); return game.bodies.holds.map(h => h?.part.name);
    };
    window.pullApart = async () => { const d = device.position, c = device.controllers, mid = [c.left, c.right].map(c => c.position), v = [0, 1, 2].map(i => ['x', 'y', 'z'].map(k => mid[1][k] - mid[0][k])[i]), n = Math.hypot(...v) || 1, L = [mid[0].x - d.x, mid[0].y - d.y, mid[0].z - d.z], R = [mid[1].x - d.x, mid[1].y - d.y, mid[1].z - d.z]; await arms(L.map((x, i) => x - v[i] / n * .3), R.map((x, i) => x + v[i] / n * .3), .8); };
  });
  const gorePost = () => page.evaluate(async () => { const p = game.map.pads.find(p => p.id === 'gore').at; await teleport(p.x - .5, 0, p.z + .6); await arms(null, offset(p), .25); await drive(.15); const g = game.TUNE.gore; await arms(null, [.25, -.2, -.3], .2); await drive(1); return g; });
  await page.evaluate(() => drive(1.4));
  const levels = [await gorePost(), await gorePost(), await gorePost()];
  check('The GORE post steps through extreme, off and normal', levels.join() === '2,0,1', levels.join());

  await page.evaluate(async () => { game.goYard(); await drive(2); });
  check('The practice yard has three bodies in one piece', await page.evaluate(() => game.bodies.groups.length === 3 && game.bodies.groups.every(g => g.joints.length === 7)));
  await page.evaluate(async () => { await teleport(2.8, 0, 2.6, 0); look(-.35); await drive(.3); }); await shot('rip-1-bodies');
  let r = await page.evaluate(() => takeBoth(game.bodies.groups[0], 'chest', 'head'));
  check('Each paw grips its own part', r.join() === 'chest,head', r.join());
  const still = await page.evaluate(async () => { pulses.length = 0; await drive(1); return game.bodies.groups.length; });
  check('Just holding a body tears nothing', still === 3);
  r = await page.evaluate(async () => {
    const seen = []; let on = true; (function watch() { const g = game.bodies.holds[0]?.part.group; seen.push(g?.weak ? g.weak.gap : -1); if (on) requestAnimationFrame(watch); })();
    await pullApart(); on = false; return { groups: game.bodies.groups.length, held: game.bodies.holds.map(h => h?.part.name), stretch: Math.max(...seen), blood: game.fx.splatCount, buzz: pulses.map(p => p[1]) };
  });
  check('Pulling your paws apart tears the head off', r.groups === 4 && r.held.join() === 'chest,head', `stretched ${(r.stretch * 100).toFixed(0)} cm first`);
  check('Vibration builds up, then kicks on the tear', r.buzz.some(v => v > .2 && v < .5) && Math.max(...r.buzz) === 1); await shot('rip-2-head');
  await page.evaluate(() => drive(1)); check('Blood lands and stays', await page.evaluate(() => game.fx.splatCount > 10), `${await page.evaluate(() => game.fx.splatCount)} marks`);
  const flew = await page.evaluate(async () => { const h = game.bodies.holds[1].part, a = h.x.clone(); await arms(null, [.2, 0, -.2], .2); await arms(null, [.2, .15, -.75], .13); device.controllers.right.updateButtonValue('squeeze', 0); await drive(1); return h.x.distanceTo(a); });
  check('Letting go mid-swing throws the part', flew > 1, `${flew.toFixed(1)} m`);
  for (const [a, b, kind] of [['chest', 'armR', 'a front leg'], ['belly', 'legR', 'a back leg'], ['belly', 'tail', 'the tail'], ['chest', 'belly', 'the torso']]) {
    const t = await page.evaluate(async ([a, b]) => { const n = game.bodies.groups.length, held = await takeBoth(game.bodies.groups[1], a, b); await pullApart(); return { made: game.bodies.groups.length - n, held }; }, [a, b]);
    check(`Tears off ${kind}`.replace('off the torso', 'the torso in two'), t.made === 1 && t.held.join() === `${a},${b}`, t.held.join());
  }
  await shot('rip-3-split'); await page.evaluate(async () => { await grip(0, 0); await teleport(2.9, 0, 3, 0); await drive(1.5); }); await shot('rip-4-after');
  const cost = await page.evaluate(() => [game.stats.calls, game.stats.triangles]); console.log(`INFO  Yard with torn bodies, both eyes: ${cost[0]} draw calls, ${cost[1]} triangles`);
  const climb = await page.evaluate(async () => { await teleport(7, 0, -4.35); await arms([-.1, .2, -.4], null, .25); await grip(1, 0); const ok = !!game.loco.hands[0].hold && !game.bodies.holds[0]; await grip(0, 0); return ok; });
  check('Grip still climbs trees', climb);

  // In a round: catch with a closed paw, feel it struggle, tear it while the others play on.
  const catchOne = role => page.evaluate(async role => {
    game.startRound(role); look(0); const r = game.round; r.grace = 0; await teleport(0, 0, 17, 0);
    r.bots.forEach((b, i) => { b.update = () => { b.speed = 0; b.settle(.01); }; if (i < 3) { b.feet.set(-1 + i, 0, 15.6); b.p.yaw = Math.PI; } }); await drive(.4);
    const q = r.bots[1].p; await teleport(q.head.x, 0, q.head.z + 1, 0); pulses.length = 0; const o = offset(q.head); await arms(null, [o[0] + .1, o[1] + .35, o[2] + .35], .2); device.controllers.right.updateButtonValue('squeeze', 1); await arms(null, o, .25); await drive(.4);
    return { caught: !q.alive, bodies: game.bodies.groups.length, held: game.bodies.holds[1]?.part.name, life: game.bodies.groups[0]?.life, puff: game.fx.puffList.length, splats: game.fx.splatCount, buzz: pulses.filter(p => p[0] === 'right' && p[1] === .25).length };
  }, role);
  r = await catchOne('wolf');
  check('Catching with a closed paw leaves the mouse in it', r.caught && r.held && r.bodies === 1, r.held);
  check('It struggles in your paw', r.life > 3 && r.buzz > 0, `${r.buzz} kicks`); await page.evaluate(() => arms(null, [.1, -.05, -.5], .2)); await shot('rip-5-caught');
  r = await page.evaluate(async () => {
    const G = game.bodies, g = G.holds[1].part.group, one = G.holds[1].part.name, two = ['belly', 'head', 'chest'].find(n => n !== one), t = game.round.left; await arms(offset(g.parts.find(p => p.name === two).x), null, .25); await grip(1, 1); const held = G.holds.map(h => h?.part.name);
    await pullApart(); return { groups: G.groups.length, held, ran: t - game.round.left, state: game.state };
  });
  check('A caught mouse tears while the round keeps running', r.groups === 2 && r.ran > .5 && r.state === 'play', r.held.join()); await shot('rip-6-round');

  await page.evaluate(async () => { await grip(0, 0); game.setGore(0); });
  r = await catchOne('wolf');
  check('Gore off: a catch leaves dust, with no body and no blood', r.caught && !r.bodies && !r.held && r.puff > 0 && !r.splats); await shot('rip-7-off');
  check('Gore off hides the stains in the cabin', await page.evaluate(() => { const s = game.map.group.getObjectByName('stain'); return !!s && !s.visible; }));
  await page.evaluate(async () => { await grip(0, 0); game.goYard(); await drive(.3); }); check('Gore off: no bodies in the yard', await page.evaluate(() => !game.bodies.groups.length));

  await page.evaluate(async () => { game.setGore(2); await drive(1.5); });
  r = await page.evaluate(async () => { await takeBoth(game.bodies.groups[0], 'chest', 'belly'); await pullApart(); await drive(.8); return { groups: game.bodies.groups.length, chunks: game.fx.chunkList.length, splats: game.fx.splatCount }; });
  check('Extreme has far more blood and chunks', r.groups === 4 && r.chunks >= 11 && r.splats > 60, JSON.stringify(r)); await shot('rip-8-extreme');

  // Prey can't tear anything.
  r = await page.evaluate(async () => { await grip(0, 0); game.startRound('mouse'); const q = game.round; q.grace = 0; q.predator.head.set(24, .6, -25); q.bots.forEach(b => { b.update = () => {}; }); await teleport(0, 0, 17, 0); q.capture(q.bots[3].p); const b = game.bodies.groups[0]; b.parts.forEach(p => p.x.add({ x: -b.parts[0].x.x, y: .1, z: 16.6 - b.parts[0].x.z })); b.life = 0; await drive(.6); await arms(offset(b.parts[0].x), null, .25); await grip(1, 0); return !!game.bodies.holds[0]; });
  check('Prey cannot pick bodies up', !r);
  check('No errors while ripping', !errors.length, errors.join(' | ')); await page.close();
}

/* ---------- Loading rigged GLB animals ---------- */
if (part === 'all' || part === 'models') {
  const page = await browser.newPage({ viewport: { width: 900, height: 560 } }), errors = watch(page);
  const files = { 'standing.glb': await standing({ size: 1.3, turn: .8 }), 'four.glb': await fourLegs({ size: .4 }), 'plain.glb': await fourLegs({ plain: true, size: 60 }) };
  await page.route('**/test-models/*', r => { const f = files[r.request().url().split('/').pop()]; return f ? r.fulfill({ body: f, contentType: 'model/gltf-binary' }) : r.fulfill({ body: 'not a model' }); });
  await page.goto(url); await page.waitForFunction(() => window.game); await page.check('input[value=wolf]', { force: true }); await page.click('#flat'); await page.waitForTimeout(500);
  for (const file of Object.keys(files)) {
    const r = await page.evaluate(async file => {
      const rig = await game.loadModel('mouse', `test-models/${file}`); await game.loadModel('wolf', `test-models/${file}`);
      const G = game.round; G.grace = 99; game.loco.placeAt(0, 0, 17); game.flat.yaw = 0; game.flat.pitch = -.2;
      G.bots.forEach((b, i) => { b.update = () => { b.speed = 2; b.settle(.004); }; if (i < 3) { b.feet.set(-1 + i, 0, 15); b.p.yaw = Math.PI + (i - 1) * 1.2; } }); await new Promise(r => setTimeout(r, 500));
      const V = game.loco.head.constructor, A = game.pools.mouse.rigged[0], q = G.prey[0], spot = o => new V().setFromMatrixPosition(o.matrixWorld), S = q.scale;
      const off = [A.bones.armL, A.bones.armR].map((c, i) => spot(c[2]).distanceTo(q.hands[i])), dir = new V(-Math.sin(q.yaw), 0, -Math.cos(q.yaw)), head = spot(A.bones.head);
      const facing = spot(A.bones.armR[0]).sub(spot(A.bones.armL[0])).normalize(), right = new V(-dir.z, 0, dir.x), feet = [A.bones.legL, A.bones.legR].map(c => spot(c[2]).y);
      const me = game.pools.wolf.rigged[0], mine = [me.bones.armL, me.bones.armR].map((c, i) => spot(c[2]).distanceTo(G.predator.hands[i]));
      return { armed: rig.armed, off: Math.max(...off, ...mine), head: head.distanceTo(q.head) / S, facing: facing.dot(right), feet, own: me.own.length > 0 && me.own.every(m => m.visible && m.geometry.index.count > 0) && me.meshes.every(m => !m.visible), tris: rig.triangles };
    }, file);
    check(`${file}: arms reach the hands, facing the right way`, r.armed && r.off < .02 && r.facing > .95 && r.head < .3, JSON.stringify(r)); check(`${file}: feet are near the ground, and you only see your own arms`, r.feet.every(y => y > -.06 && y < .15) && r.own);
    await page.screenshot({ path: `${shots}model-${file.replace('.glb', '')}.png` });
  }
  const bad = await page.evaluate(async () => { const before = game.pools.mouse.rigged; try { await game.loadModel('mouse', 'test-models/broken.glb'); return 'loaded'; } catch { return game.pools.mouse.rigged === before ? 'kept' : 'lost'; } });
  check('A broken file is ignored', bad === 'kept'); check('No errors loading models', !errors.length, errors.join(' | ')); await page.close();
}

/* ---------- Desktop preview ---------- */
if (part === 'all' || part === 'screen') {
  const page = await browser.newPage({ viewport: { width: 1100, height: 640 } }), errors = watch(page);
  await page.goto(url); await page.waitForFunction(() => document.getElementById('vr').textContent.startsWith('No VR'));
  await page.screenshot({ path: `${shots}screen-menu.png` }); await page.click('#yard'); await page.waitForTimeout(500);
  await page.keyboard.down('KeyW'); await page.waitForFunction(() => game.loco.head.z < -3, null, { timeout: 20000 }).catch(() => {}); await page.keyboard.up('KeyW');
  check('Keyboard walks', await page.evaluate(() => game.loco.head.z < -3));
  await page.evaluate(() => { game.loco.placeAt(7, 0, -4); });
  await page.keyboard.down('KeyW'); await page.waitForFunction(() => game.loco.head.y > 3, null, { timeout: 30000 }).catch(() => {}); await page.keyboard.up('KeyW');
  check('Keyboard climbs a tree', await page.evaluate(() => game.loco.head.y > 3));
  const before = await page.evaluate(() => game.loco.head.y); await page.waitForTimeout(500);
  check('Stays put on the tree when you stop', Math.abs(await page.evaluate(() => game.loco.head.y) - before) < .1);
  await page.mouse.move(500, 300); await page.mouse.down(); await page.mouse.move(900, 330, { steps: 4 }); await page.mouse.up();
  check('Dragging looks around', await page.evaluate(() => Math.abs(game.flat.yaw) > 1)); await page.screenshot({ path: `${shots}screen-tree.png` });
  await page.click('#back'); check('Menu button works', await page.isVisible('#menu'));
  await page.check('input[value=mouse]', { force: true }); await page.click('#flat'); await page.waitForTimeout(700);
  check('Mouse round starts on screen', await page.evaluate(() => game.state === 'play' && game.me.species === 'mouse')); await page.screenshot({ path: `${shots}screen-mouse.png` });
  await page.evaluate(() => { game.round.grace = 0; game.round.capture(game.me); }); await page.keyboard.down('KeyW'); const g = await page.evaluate(() => game.loco.head.toArray());
  check('Ghost flies on screen', await page.waitForFunction(g => !game.me.alive && Math.hypot(game.loco.head.x - g[0], game.loco.head.z - g[2]) > 1, g, { timeout: 8000 }).then(() => true, () => false)); await page.keyboard.up('KeyW');
  await page.click('#back'); await page.check('input[value=wolf]', { force: true }); await page.click('#flat'); await page.waitForTimeout(500);
  await page.evaluate(() => { game.round.grace = 0; game.loco.placeAt(0, 0, 17); game.flat.yaw = 0; const b = game.round.bots[0]; b.update = () => {}; b.p.head.set(0, .28, 14); });
  await page.keyboard.press('KeyE'); await page.waitForFunction(() => game.round.preyLeft < 9, null, { timeout: 8000 }).catch(() => {});
  check('Lunging into a mouse catches it on screen', await page.evaluate(() => game.round.preyLeft < 9)); await page.screenshot({ path: `${shots}screen-wolf.png` });
  for (const [key, joints] of [['KeyF', 7], ['Digit1', 6], ['Digit2', 5], ['Digit3', 4]]) {
    await page.keyboard.press(key); await page.waitForFunction(n => game.bodies.holds[0] && game.bodies.groups.reduce((s, g) => s + g.joints.length, 0) === n && !game.bodies.holds[1], joints, { timeout: 15000 }).catch(() => {});
    if (key === 'Digit2') await page.screenshot({ path: `${shots}screen-rip.png` });
  }
  check('F, 1, 2 and 3 pick up a body and tear a leg, the head and the torso', await page.evaluate(() => game.bodies.groups.length === 4), `${await page.evaluate(() => game.bodies.groups.length)} pieces`);
  await page.keyboard.press('KeyF'); await page.waitForFunction(() => !game.bodies.holds[0], null, { timeout: 5000 }).catch(() => {}); check('F again throws it', await page.evaluate(() => !game.bodies.holds[0]));
  await page.evaluate(() => { game.round.grace = 0; game.round.left = .1; game.TUNE.round.endPause = 1; }); await page.waitForFunction(() => game.mode === 'menu', null, { timeout: 40000 }).catch(() => {});
  check('The result shows on the menu after a round', (await page.textContent('#info')).includes('survived'), await page.textContent('#info'));
  await page.check('input[name=gore][value="0"]', { force: true }); await page.reload(); await page.waitForFunction(() => window.game);
  check('The gore choice is remembered', await page.evaluate(() => game.TUNE.gore === 0 && document.querySelector('input[name=gore]:checked').value === '0'));
  await page.click('#yard'); await page.waitForTimeout(400); check('Gore off hides the tearing buttons', !await page.isVisible('#rip'));
  check('No errors on desktop', !errors.length, errors.join(' | ')); await page.close();
}

/* ---------- Phone preview ---------- */
if (part === 'all' || part === 'screen') {
  const ctx = await browser.newContext({ ...devices['Pixel 7'] }), page = await ctx.newPage(), errors = watch(page);
  await page.goto(url); await page.waitForTimeout(500); await page.screenshot({ path: `${shots}phone-menu.png` });
  await page.tap('#flat'); await page.waitForTimeout(500);
  await page.evaluate(() => { game.round.grace = 99; game.loco.placeAt(0, 0, 21); game.flat.yaw = 0; });
  const touch = (type, x, y) => page.evaluate(([type, x, y]) => document.querySelector('canvas').dispatchEvent(new PointerEvent(type, { pointerId: 5, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })), [type, x, y]);
  await touch('pointerdown', 90, 650); await touch('pointermove', 90, 590);
  await page.waitForFunction(() => game.loco.head.z < 19, null, { timeout: 30000 }).catch(() => {}); await touch('pointerup', 90, 590);
  check('Touch stick walks', await page.evaluate(() => game.loco.head.z < 19 && game.flat.stick.y === 0));
  const y = await page.evaluate(() => game.loco.head.y); await page.tap('#jump');
  await page.waitForFunction(y => game.loco.head.y > y + .3, y, { timeout: 10000 }).catch(() => {});
  check('Touch jump button jumps', await page.evaluate(y => game.loco.head.y > y + .2, y));
  await page.screenshot({ path: `${shots}phone.png` });
  await page.tap('#ability'); await page.waitForTimeout(300); check('Touch ability button works', (await page.textContent('#hud')).includes(' in '), await page.textContent('#hud'));
  await page.tap('#back'); await page.tap('#yard'); await page.waitForTimeout(1200); await page.evaluate(() => { const c = game.bodies.groups[0].parts[0].x; game.loco.placeAt(c.x, 0, c.z + 1); game.flat.yaw = 0; });
  await page.waitForTimeout(300); await page.tap('[data-rip=grab]'); await page.waitForFunction(() => game.bodies.holds[0], null, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(500); await page.tap('[data-rip=leg]');
  await page.waitForFunction(() => game.bodies.groups.length === 4, null, { timeout: 15000 }).catch(() => {}); check('Touch buttons grab and tear', await page.evaluate(() => game.bodies.groups.length === 4)); await page.screenshot({ path: `${shots}phone-rip.png` });
  check('No errors on phone', !errors.length, errors.join(' | ')); await ctx.close();
}

await browser.close(); await server.close();
console.log(failed ? `\n${failed} FAILED` : '\nAll passed'); process.exit(failed ? 1 : 0);
