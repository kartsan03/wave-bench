import * as T from 'three';

export function randomSequence(seed) {
  return () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
}

export function paint(width, height, draw, color = true) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(canvas);
  if (color) texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = color ? 2 : 1;
  return texture;
}

// A wraparound studio light rig for the polished edges and turned brass.
export function studioMap() {
  const map = paint(512, 256, (c, w, h) => {
    c.fillStyle = '#363638';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#17171a';
    c.fillRect(0, 140, w, 120);
    for (const [x, y, width, height, color] of [
      [0, 35, 115, 77, '#fff3d4'], [147, 32, 16, 110, '#ffeccf'],
      [200, 74, 5, 65, '#fff0bd'], [221, 110, 108, 24, '#8e6752'],
      [288, 15, 74, 90, '#c8ffff'], [390, 95, 10, 64, '#ffefbc'],
      [420, 50, 42, 84, '#fff7df'], [0, 166, 512, 6, '#a98f6a']
    ]) {
      c.fillStyle = color;
      c.fillRect(x, y, width, height);
    }
  });
  map.mapping = T.EquirectangularReflectionMapping;
  return map;
}

function grain(wood) {
  const random = randomSequence(wood ? 158 : 997);
  const tex = paint(512, 256, (c, w, h) => {
    const img = c.createImageData(w, h);
    const d = img.data;
    const bands = Array.from({length: 256}, () => random() - 0.5);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const row = y + 3.2 * Math.sin(x * 0.01227 + Math.sin(y * 0.05)) + Math.sin(x * 0.0368);
        const noise = (random() - 0.5) * 42;
        const v = wood ? 177 + 22 * Math.sin(row * 0.59) + 60 * bands[Math.floor(row) & 255] + noise : 202 + noise;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  }, false);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(wood ? 0.24 : 1.3, wood ? 1.2 : 1.3);
  return tex;
}

export const standard = (color, metalness, roughness, maps = {}) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, ...maps });
export const flat = (color, opts) => new T.MeshBasicMaterial({ color, ...opts });

export function materials() {
  const lathe = paint(512, 96, (ctx, w, h) => {
    const random = randomSequence(1452);
    const g = ctx.createLinearGradient(0, 0, w, 0);
    for (const [pos, color] of [
      [0, '#9d6b3b'], [0.05, '#fff0bd'], [0.08, '#fff9d9'], [0.16, '#ae7335'],
      [0.23, '#784027'], [0.37, '#fac38a'], [0.52, '#fff8b6'], [0.69, '#a35f27'],
      [0.81, '#915521'], [0.90, '#ffefbe'], [0.94, '#ffda89'], [1, '#9d6b3b']
    ]) g.addColorStop(pos, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      ctx.fillStyle = 'rgba(58,31,9,' + random() * 0.18 + ')';
      ctx.fillRect(0, y, w, 1);
    }
  });
  const wood = grain(true);
  const rough = grain(false);
  return {
    turned: standard(0xffe6bc, 0.73, 0.24, {map: lathe, emissive: 0x965129, emissiveMap: lathe, emissiveIntensity: 0.28}),
    walnut: standard(0x783c21, 0.035, 0.66, {
      map: wood, bumpMap: wood, bumpScale: 0.012, roughnessMap: wood
    }),
    slate: standard(0x10232b, 0.16, 0.87, {
      map: rough, bumpMap: rough, bumpScale: 0.009, roughnessMap: rough
    }),
    enamel: standard(0x182126, 0.42, 0.34),
    black: standard(0x0b1216, 0.31, 0.49),
    brass: standard(0xe9aa59, 0.88, 0.2, { roughnessMap: rough }),
    gold: standard(0xffcd85, 0.78, 0.22),
    bronze: standard(0x81532c, 0.85, 0.39),
    lamp: flat(0xffdf98), mint: flat(0x61ffdc),
    glass: standard(0x83fffb, 0.28, 0.16, {
      transparent: true, opacity: 0.26, side: T.DoubleSide, depthWrite: false
    })
  };
}

export function haloMap() {
  return paint(128, 128, c => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [p, a] of [[0, 1], [0.2, 0.46], [0.5, 0.14], [1, 0]]) {
      g.addColorStop(p, 'rgba(255,255,255,' + a + ')');
    }
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
