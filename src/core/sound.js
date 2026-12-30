import { TUNE } from '../tuning.js';
import { clamp } from './math.js';

let ac, out, noise;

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
  o.connect(g).connect(out); o.start(); o.stop(n + t);
}

export function hiss(t, v, freq) {
  if (!ac) return;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime;
  s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, n); f.frequency.exponentialRampToValueAtTime(80, n + t);
  g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + t);
  s.connect(f).connect(g).connect(out); s.start(0, Math.random() * 1.5); s.stop(n + t);
}

export const sfx = {
  contact: speed => { const l = clamp(speed / 5, .1, 1); hiss(.09, .3 * l, 900); tone(95, .08, 'sine', .25 * l, 55); },
  grab: () => tone(420, .07, 'square', .035, 300),
  launch: speed => { if (speed > 3) hiss(.25, .012 * speed, 1800); },
  land: speed => { const l = clamp(speed / 7, .1, 1); hiss(.18, .35 * l, 500); tone(70, .16, 'sine', .4 * l, 38); },
  marker: () => { tone(520, .25, 'triangle', .2, 780); setTimeout(() => tone(780, .3, 'triangle', .16, 1040), 110); },
};
