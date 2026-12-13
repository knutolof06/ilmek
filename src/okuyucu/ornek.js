// Uygulama içi "fotoğrafçı": kilimi taş duvara asıp eğik, loş, hafif bulanık çeker.
// Okuyucunun gerçek bir fotoğrafla ne yaptığını göstermek için.

import { kilimCiz } from '../kilim/cizim.js';
import { hasarCiz } from '../kilim/hasar.js';

const PAY = 0, SACAK = 10;

export function fotografCek(kilim, hasar, rast = Math.random) {
  const duvar = [118, 108, 98];
  const resim = kilimCiz(kilim, 4, { pay: PAY, sacak: SACAK, zemin: duvar });
  hasarCiz(resim, kilim, hasar, 4, 0, SACAK * 4, duvar);

  const boy = 1300, en = 1060;
  let ky = boy * 0.86, kx = (ky * resim.en) / resim.boy;
  if (kx > en * 0.86) { ky *= (en * 0.86) / kx; kx = en * 0.86; }
  const ox = (en - kx) / 2, oy = (boy - ky) / 2, oyna = (n) => (rast() - 0.5) * 2 * n;
  const yon = rast() < 0.5 ? -1 : 1;
  const q = [
    [ox + 40 * yon + oyna(18), oy + 12 * yon + oyna(14)], [ox + kx + 10 * yon + oyna(18), oy + 44 * yon + oyna(14)],
    [ox + kx - 34 * yon + oyna(18), oy + ky - 8 * yon + oyna(14)], [ox - 8 * yon + oyna(18), oy + ky - 40 * yon + oyna(14)],
  ];

  // Dörtgenden birim kareye
  const [p0, p1, p2, p3] = q;
  const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], sx = p0[0] - p1[0] + p2[0] - p3[0];
  const dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], sy = p0[1] - p1[1] + p2[1] - p3[1];
  const det = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  const a = p1[0] - p0[0] + g * p1[0], b = p3[0] - p0[0] + h * p3[0], c = p0[0];
  const d = p1[1] - p0[1] + g * p1[1], e = p3[1] - p0[1] + h * p3[1], f = p0[1];
  const t = [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];

  const px = new Uint8ClampedArray(en * boy * 4);
  const ic = (x, y) => {
    const w = t[6] * x + t[7] * y + t[8];
    return [(t[0] * x + t[1] * y + t[2]) / w, (t[3] * x + t[4] * y + t[5]) / w];
  };
  const N = [[-0.5, -0.17], [0.17, -0.5], [0.5, 0.17], [-0.17, 0.5]];
  for (let y = 0; y < boy; y++) {
    const tas = Math.floor(y / 118);
    for (let x = 0; x < en; x++) {
      let R = 0, G = 0, B = 0;
      for (const [kx2, ky2] of N) {
        const [u, v] = ic(x + 0.5 + kx2 * 1.3, y + 0.5 + ky2 * 1.3);
        if (u >= 0 && v >= 0 && u < 1 && v < 1) {
          const p = (Math.floor(v * resim.boy) * resim.en + Math.floor(u * resim.en)) * 4;
          R += resim.px[p]; G += resim.px[p + 1]; B += resim.px[p + 2];
          continue;
        }
        // Örme taş duvar ve kilimin gölgesi
        const s = x + (tas % 2) * 90 + ((tas * 53) % 40), der = y % 118 < 5 || s % 190 < 5 ? 0.7 : 1;
        const ton = der * (0.92 + (((tas * 7 + Math.floor(s / 190) * 13) % 9) / 9) * 0.16);
        const [gu, gv] = ic(x - 16, y - 20);
        const gol = gu > 0 && gv > 0 && gu < 1 && gv < 1 ? 0.6 : 1;
        R += duvar[0] * ton * gol; G += duvar[1] * ton * gol; B += duvar[2] * ton * gol;
      }
      const isik = 1.08 - 0.42 * (yon > 0 ? x / en : 1 - x / en) - 0.12 * (y / boy);
      const par = (rast() - 0.5) * 16, i = (y * en + x) * 4;
      px[i] = (R / 4) * isik + par; px[i + 1] = (G / 4) * isik * 0.985 + par; px[i + 2] = (B / 4) * isik * 0.93 + par; px[i + 3] = 255;
    }
  }
  return { en, boy, px };
}
