/* Plays the built game in the IWER headset emulator and checks it end to end.
   Run with `npm run test:vr`, or `node tests/headset.mjs vr|screen` for one part of an
   already built game. Screenshots land in tests/shots/. */
import { chromium, devices } from 'playwright';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), shots = `${root}tests/shots/`;
mkdirSync(shots, { recursive: true });
const server = await preview({ root, logLevel: 'error', preview: { port: 4319 } }), url = server.resolvedUrls.local[0];
const part = process.argv[2] || 'all';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? `  (${detail})` : ''}`); };
const watch = page => { const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); return errors; };

/* ---------- In the headset ---------- */
if (part !== 'screen') {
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
  await page.screenshot({ path: `${shots}1-menu.png` });
  await page.click('#vr');
  await page.waitForFunction(() => game.mode === 'vr' && game.loco.grounded);
  await page.evaluate(() => { for (const s of game.renderer.xr.getSession().inputSources) { const a = s.gamepad.hapticActuators[0], p = a.pulse.bind(a); a.pulse = (v, ms) => { pulses.push([s.handedness, v]); return p(v, ms); }; } });
  await page.evaluate(() => drive(1));
  let w = await page.evaluate(() => where());
  check('VR session starts and you stand on the ground', w.head[1] > .5 && w.head[1] < .75, `head at ${w.head[1].toFixed(2)} m`);
  const shot = async (n) => { await page.waitForTimeout(150); await page.screenshot({ path: `${shots}${n}.png` }); };
  await shot('2-vr-start');

  await page.evaluate(() => { const C = device.controllers; return drive(4, (k, t) => [C.left, C.right].forEach((c, i) => { const a = t * 1.8 * Math.PI * 2; c.position.set(i ? .25 : -.25, 1.6 - .52 - .16 * Math.sin(a), -.1 - .38 * Math.cos(a)); })); });
  w = await page.evaluate(() => where());
  check('Swinging your arms runs forward', w.head[2] < -4, `${(-w.head[2]).toFixed(1)} m in 4 s, up and over the logs`);
  check('Controllers vibrate on contact', await page.evaluate(() => ['left', 'right'].every(h => pulses.some(p => p[0] === h && p[1] > 0))));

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
  await shot('3-vr-climbing');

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
  await shot('4-vr-panel');

  await page.evaluate(async () => { await teleport(13, 4, -8.2); look(.1); await arms([-.3, .2, -.45], [.3, .2, -.45], .2); await drive(.3); });
  await shot('5-vr-deck');
  await page.evaluate(async () => { await teleport(-7.6, 0, -8, Math.PI / 2); look(.4); await arms([-.25, .15, -.4], [.25, .1, -.45], .2); await drive(.3); });
  await shot('6-vr-wall');

  await page.evaluate(async () => { device.controllers.right.updateButtonValue('a-button', 1); await drive(.15); device.controllers.right.updateButtonValue('a-button', 0); await drive(.4); look(0); });
  w = await page.evaluate(() => where());
  check('A returns you to the start', Math.hypot(w.head[0], w.head[2]) < .3);
  let most = { calls: 0, tris: 0 };
  for (const p of [[0, 0, 20, 0], [20, 0, 20, .8], [-20, 0, 20, -.8], [0, 0, 0, 0]]) { await page.evaluate(p => teleport(...p), p); const s = await page.evaluate(() => where()); most = { calls: Math.max(most.calls, s.calls), tris: Math.max(most.tris, s.tris) }; }
  console.log(`INFO  Worst view, both eyes: ${most.calls} draw calls, ${most.tris} triangles`);

  await page.evaluate(() => game.renderer.xr.getSession().end());
  await page.waitForFunction(() => game.mode === 'menu');
  check('Leaving VR returns to the menu', await page.isVisible('#vr'));
  await page.click('#vr'); await page.waitForFunction(() => game.mode === 'vr' && game.loco.grounded);
  check('VR can be entered again', true);
  check('No errors in VR', !errors.length, errors.join(' | '));
  await page.close();
}

/* ---------- Desktop preview ---------- */
if (part !== 'vr') {
  const page = await browser.newPage({ viewport: { width: 1100, height: 640 } }), errors = watch(page);
  await page.goto(url); await page.waitForFunction(() => document.getElementById('vr').textContent.startsWith('No VR'));
  await page.click('#flat'); await page.waitForTimeout(500); await page.screenshot({ path: `${shots}7-desktop.png` });
  await page.keyboard.down('KeyW'); await page.waitForFunction(() => game.loco.head.z < -3, null, { timeout: 20000 }).catch(() => {}); await page.keyboard.up('KeyW');
  check('Keyboard walks', await page.evaluate(() => game.loco.head.z < -3));
  await page.evaluate(() => { game.loco.placeAt(7, 0, -4); });
  await page.keyboard.down('KeyW'); await page.waitForFunction(() => game.loco.head.y > 3, null, { timeout: 30000 }).catch(() => {}); await page.keyboard.up('KeyW');
  check('Keyboard climbs a tree', await page.evaluate(() => game.loco.head.y > 3));
  const before = await page.evaluate(() => game.loco.head.y); await page.waitForTimeout(500);
  check('Stays put on the tree when you stop', Math.abs(await page.evaluate(() => game.loco.head.y) - before) < .1);
  await page.mouse.move(500, 300); await page.mouse.down(); await page.mouse.move(900, 330, { steps: 4 }); await page.mouse.up();
  check('Dragging looks around', await page.evaluate(() => Math.abs(game.flat.yaw) > 1)); await page.screenshot({ path: `${shots}8-desktop-tree.png` });
  await page.click('#back'); check('Menu button works', await page.isVisible('#menu'));
  check('No errors on desktop', !errors.length, errors.join(' | ')); await page.close();
}

/* ---------- Phone preview ---------- */
if (part !== 'vr') {
  const ctx = await browser.newContext({ ...devices['Pixel 7'] }), page = await ctx.newPage(), errors = watch(page);
  await page.goto(url); await page.waitForTimeout(500); await page.screenshot({ path: `${shots}9-phone-menu.png` });
  await page.tap('#flat'); await page.waitForTimeout(500);
  const touch = (type, x, y) => page.evaluate(([type, x, y]) => document.querySelector('canvas').dispatchEvent(new PointerEvent(type, { pointerId: 5, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })), [type, x, y]);
  await touch('pointerdown', 90, 650); await touch('pointermove', 90, 590);
  await page.waitForFunction(() => game.loco.head.z < -2, null, { timeout: 30000 }).catch(() => {}); await touch('pointerup', 90, 590);
  check('Touch stick walks', await page.evaluate(() => game.loco.head.z < -2 && game.flat.stick.y === 0));
  const y = await page.evaluate(() => game.loco.head.y); await page.tap('#jump');
  await page.waitForFunction(y => game.loco.head.y > y + .3, y, { timeout: 10000 }).catch(() => {});
  check('Touch jump button jumps', await page.evaluate(y => game.loco.head.y > y + .2, y));
  await page.screenshot({ path: `${shots}10-phone.png` });
  check('No errors on phone', !errors.length, errors.join(' | ')); await ctx.close();
}

await browser.close(); await server.close();
console.log(failed ? `\n${failed} FAILED` : '\nAll passed'); process.exit(failed ? 1 : 0);
