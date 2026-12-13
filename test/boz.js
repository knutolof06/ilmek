// Testler için "kötü fotoğrafçı": kilimi bir sahneye koyup eğik, bulanık, lekeli çeker.

export function rastgele(tohum) {
  let s = tohum >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 3x3 doğrusal sistem yerine: birim kare -> dörtgen izdüşümünün tersi
function tersIzdusum(q) {
  const [p0, p1, p2, p3] = q;
  const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], sx = p0[0] - p1[0] + p2[0] - p3[0];
  const dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], sy = p0[1] - p1[1] + p2[1] - p3[1];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  const m = [p1[0] - p0[0] + g * p1[0], p3[0] - p0[0] + h * p3[0], p0[0], p1[1] - p0[1] + g * p1[1], p3[1] - p0[1] + h * p3[1], p0[1], g, h, 1];
  const [a, b, c, d, e, f, i, j, k] = m;
  const t = [e * k - f * j, c * j - b * k, b * f - c * e, f * i - d * k, a * k - c * i, c * d - a * f, d * j - e * i, b * i - a * j, a * e - b * d];
  return (x, y) => { const w = t[6] * x + t[7] * y + t[8]; return [(t[0] * x + t[1] * y + t[2]) / w, (t[3] * x + t[4] * y + t[5]) / w]; };
}

/**
 * @param resim {en, boy, px}
 * @param q     sahnedeki dört köşe (piksel)
 * @param ayar  { en, boy, duvar, bulanik, gurultu, isik, bukum, ayna, tohum }
 */
export function fotografla(resim, q, { en, boy, duvar = [120, 110, 100], bulanik = 0, gurultu = 0, isik = 0, bukum = 0, ayna = false, tohum = 1 }) {
  const r = rastgele(tohum);
  const f = tersIzdusum(q);
  const px = new Uint8ClampedArray(en * boy * 4);
  const ara = new Float32Array(en * boy * 3);
  const A = 3;
  for (let y = 0; y < boy; y++) {
    for (let x = 0; x < en; x++) {
      let R = 0, G = 0, B = 0;
      for (let b = 0; b < A; b++) {
        for (let a = 0; a < A; a++) {
          let [u, v] = f(x + (a + 0.5) / A, y + (b + 0.5) / A);
          u += bukum * Math.sin(v * 5); v += bukum * 0.6 * Math.sin(u * 4 + 1);
          if (ayna) u = 1 - u;
          if (u < 0 || v < 0 || u >= 1 || v >= 1) {
            const d = ((Math.floor(x / 37) + Math.floor(y / 53)) % 3) * 9;
            R += duvar[0] + d; G += duvar[1] + d; B += duvar[2] + d;
          } else {
            const p = (Math.floor(v * resim.boy) * resim.en + Math.floor(u * resim.en)) * 4;
            R += resim.px[p]; G += resim.px[p + 1]; B += resim.px[p + 2];
          }
        }
      }
      // Yandan gelen ışık: bir taraf parlak, öbür taraf loş ve sarı
      const l = 1 - isik * (x / en) * 0.8 - isik * (y / boy) * 0.2;
      const i = (y * en + x) * 3;
      ara[i] = (R / 9) * l; ara[i + 1] = (G / 9) * l * (1 - isik * 0.08); ara[i + 2] = (B / 9) * l * (1 - isik * 0.25);
    }
  }
  const bulandir = (src, adim, n, satirBas) => {
    const h = new Float32Array(src.length), w = [];
    const k = Math.ceil(bulanik * 2.5);
    for (let i = -k; i <= k; i++) w.push(Math.exp(-(i * i) / (2 * bulanik * bulanik)));
    const t = w.reduce((a, b) => a + b);
    for (let i = 0; i < src.length; i++) {
      const c = satirBas(i);
      let s = 0;
      for (let j = -k; j <= k; j++) { const o = Math.max(0, Math.min(n - 1, c + j)); s += src[i + (o - c) * adim] * w[j + k]; }
      h[i] = s / t;
    }
    return h;
  };
  let v = ara;
  if (bulanik) {
    v = bulandir(v, 3, en, (i) => Math.floor(i / 3) % en);
    v = bulandir(v, en * 3, boy, (i) => Math.floor(i / (en * 3)));
  }
  for (let i = 0, p = 0; i < v.length; i += 3, p += 4) {
    const g = () => (gurultu ? (r() + r() + r() - 1.5) * gurultu * 1.4 : 0);
    px[p] = v[i] + g(); px[p + 1] = v[i + 1] + g(); px[p + 2] = v[i + 2] + g(); px[p + 3] = 255;
  }
  return { en, boy, px };
}
