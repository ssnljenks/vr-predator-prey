import * as THREE from 'three';

const FONT = '"Arial Narrow","Roboto Condensed",system-ui,sans-serif';

/** A flat sign with text on it. `write` only redraws when the text changes. */
export function makePanel(w, h, px = 512, tone = 'plain') {
  const [back, ink] = { plain: ['#17211b', '#f2ead6'], warning: ['#8a6a1e', '#17130c'] }[tone || 'plain'];
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), tone === 'warning'
    ? new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }) : new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, fog: false }));
  let last = null;
  m.write = (text, size = 400) => {      // size is a maximum: text shrinks to fit
    if (text === last) return; last = text;
    const x = c.getContext('2d'), L = text.split('\n'), font = s => { x.font = `700 ${s}px ${FONT}`; };
    x.fillStyle = back; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    size = Math.min(size, c.height * .8 / (L.length * 1.2)); font(size);
    const wide = Math.max(...L.map(t => x.measureText(t).width));
    if (wide > c.width * .9) { size *= c.width * .9 / wide; font(size); }
    L.forEach((t, i) => x.fillText(t, c.width / 2, c.height / 2 + (i - (L.length - 1) / 2) * size * 1.2));
    tex.needsUpdate = true;
  };
  return m;
}
