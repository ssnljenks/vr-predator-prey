import { TUNE } from '../tuning.js';
import { clamp } from './math.js';

let ac, out, noise, dest;

/** Browsers only allow sound after a tap, so call this from a button press. */
export function wakeSound() {
  try {
    if (!ac) {
      ac = new AudioContext(); out = ac.createGain(); out.gain.value = TUNE.sound.volume; out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const wind = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      wind.buffer = noise; wind.loop = true; f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = .035;
      wind.connect(f).connect(g).connect(out); wind.start();
    }
    ac.resume();
  } catch { /* no sound is fine */ }
}

export function tone(f, t = .12, type = 'sine', v = .12, to = f) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + t);
  g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + t);
  o.connect(g).connect(dest || out); o.start(); o.stop(n + t);
}

export function hiss(t, v, freq) {
  if (!ac) return;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime;
  s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, n); f.frequency.exponentialRampToValueAtTime(80, n + t);
  g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + t);
  s.connect(f).connect(g).connect(dest || out); s.start(0, Math.random() * 1.5); s.stop(n + t);
}

/** Play sounds from a place in the world, so you can hear where they came from. */
export function soundAt(pos, play, range = 26) {
  if (!ac) return;
  const p = ac.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'linear'; p.refDistance = 1; p.maxDistance = range; p.rolloffFactor = 1;
  p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; p.connect(out);
  dest = p; play(); dest = null; setTimeout(() => p.disconnect(), 4000);
}
export function listenFrom(pos, dir) {
  if (!ac?.listener.positionX) return;
  const l = ac.listener; l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z;
  l.forwardX.value = dir.x; l.forwardY.value = dir.y; l.forwardZ.value = dir.z;
}

/** The wolf's howl, heard across the whole map. Two voices, a slide up, a long hold and an echo. */
function howl() {
  if (!ac) return;
  const n = ac.currentTime, bus = ac.createGain(), echo = ac.createDelay(1), back = ac.createGain();
  echo.delayTime.value = .34; back.gain.value = .38; bus.connect(out); bus.connect(echo); echo.connect(back).connect(echo); echo.connect(out);
  for (const [k, vol, late] of [[1, .3, 0], [1.012, .18, .05], [1.5, .07, .12], [.75, .1, .3]]) {
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), w = ac.createOscillator(), wg = ac.createGain(), t = n + late;
    o.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 1300;
    o.frequency.setValueAtTime(210 * k, t); o.frequency.exponentialRampToValueAtTime(520 * k, t + .6); o.frequency.setValueAtTime(520 * k, t + 1.5); o.frequency.exponentialRampToValueAtTime(300 * k, t + 2.7);
    w.frequency.value = 5.2; wg.gain.value = 9 * k; w.connect(wg).connect(o.frequency);
    g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol, t + .4); g.gain.setValueAtTime(vol, t + 1.6); g.gain.exponentialRampToValueAtTime(.001, t + 2.8);
    o.connect(f).connect(g).connect(bus); o.start(t); w.start(t); o.stop(t + 2.9); w.stop(t + 2.9);
  }
  setTimeout(() => { bus.disconnect(); echo.disconnect(); back.disconnect(); }, 6000);
}

export const sfx = {
  howl,
  reveal: () => { tone(880, .5, 'sawtooth', .05, 220); tone(440, .7, 'sine', .16, 110); },
  caught: () => { hiss(.35, .5, 1400); tone(900, .35, 'sawtooth', .1, 200); tone(120, .25, 'triangle', .3, 45); },
  dash: () => { hiss(.2, .22, 2400); tone(1400, .12, 'sine', .07, 2100); },
  growl: () => { tone(72, .5, 'sawtooth', .22, 58); hiss(.5, .2, 420); },
  tear: size => { hiss(.45, .55, 1900); hiss(.12, .5, 5200); tone(150, .3, 'triangle', .3, 40); tone(62, .35, 'sine', .35 * size, 30); },
  strain: k => { tone(130 + k * 190, .07, 'sawtooth', .03 + k * .05, 95 + k * 120); hiss(.05, .06 + k * .1, 1200 + k * 1500); },
  squeak: () => { const f = 1300 + Math.random() * 900; tone(f, .13, 'triangle', .07, f * .6); },
  thud: (v, wet) => { hiss(.09, .05 * v, wet ? 900 : 420); tone(80, .09, 'sine', .07 * v, 45); },
  puff: () => hiss(.3, .25, 900),
  lunge: () => { hiss(.35, .35, 1500); tone(130, .3, 'sawtooth', .16, 60); },
  wolfStep: v => { hiss(.1, .3 * v, 420); tone(66, .11, 'sine', .5 * v, 36); },
  mouseStep: v => hiss(.04, .1 * v, 2200),
  heartbeat: v => { tone(54, .13, 'sine', v, 38); setTimeout(() => tone(50, .13, 'sine', v * .7, 34), 140); },
  win: () => [330, 415, 495, 660].forEach((f, i) => setTimeout(() => tone(f, .4, 'triangle', .16), i * 130)),
  lose: () => [330, 277, 233, 165].forEach((f, i) => setTimeout(() => tone(f, .5, 'sawtooth', .07), i * 190)),
  contact: speed => { const l = clamp(speed / 5, .1, 1); hiss(.09, .3 * l, 900); tone(95, .08, 'sine', .25 * l, 55); },
  grab: () => tone(420, .07, 'square', .035, 300),
  launch: speed => { if (speed > 3) hiss(.25, .012 * speed, 1800); },
  land: speed => { const l = clamp(speed / 7, .1, 1); hiss(.18, .35 * l, 500); tone(70, .16, 'sine', .4 * l, 38); },
  marker: () => { tone(520, .25, 'triangle', .2, 780); setTimeout(() => tone(780, .3, 'triangle', .16, 1040), 110); },
};
