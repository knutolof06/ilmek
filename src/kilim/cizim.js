// İlmek haritasını iplik dokulu bir resme çevirir (dışa aktarma ve testler için).
// Tarayıcıya bağlı değildir; düz bir RGBA dizisi üretir.

const karma = (x, y) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Abraş: elde boyanan yünün partiden partiye değişen tonu. Satır boyunca yavaşça dalgalanır. */
export function abras(satir, renk) {
  const t = satir / 23 + renk * 7.3;
  const i = Math.floor(t), f = t - i, s = f * f * (3 - 2 * f);
  const a = karma(i, renk + 91), b = karma(i + 1, renk + 91);
  return 1 + (a + (b - a) * s - 0.5) * 0.15;
}

/**
 * @param {{G:number,Y:number,harita:Uint8Array,boya:object}} kilim
 * @param {number} olcek ilmek başına piksel
 * @param {{ pay?: number, sacak?: number, zemin?: number[] }} [ayar] pay ve saçak ilmek cinsinden
 */
export function kilimCiz(kilim, olcek, { pay = 0, sacak = 0, zemin = [255, 255, 255] } = {}) {
  const { G, Y, harita, boya } = kilim;
  const en = (G + 2 * pay) * olcek, boy = (Y + 2 * pay + 2 * sacak) * olcek;
  const px = new Uint8ClampedArray(en * boy * 4);
  for (let i = 0; i < px.length; i += 4) { px[i] = zemin[0]; px[i + 1] = zemin[1]; px[i + 2] = zemin[2]; px[i + 3] = 255; }
  const ox = pay * olcek, oy = (pay + sacak) * olcek;

  // Bir ilmekte yatay 2, dikey 3 iplik; tek sıralar yarım ilmek kayık durur.
  const dik = olcek >= 3 ? 3 : olcek;
  for (let y = 0; y < Y * olcek; y++) {
    const iy = Math.floor(y / olcek);
    const sira = Math.floor((y * dik) / olcek);
    const vy = ((y + 0.5) * dik) / olcek - sira;
    for (let x = 0; x < G * olcek; x++) {
      const ix = Math.floor(x / olcek);
      const r = harita[iy * G + ix];
      const rgb = boya.renkler[r].rgb;
      let isik = abras(iy, r);
      if (olcek >= 3) {
        const ip = ((x + 0.5) * 2) / olcek + (sira & 1) * 0.5;
        const vx = ip - Math.floor(ip);
        const tumsek = 1 - 0.5 * ((2 * vx - 1) ** 2) - 0.5 * ((2 * vy - 1) ** 2);
        isik *= 0.8 + 0.26 * tumsek + 0.07 * (karma(Math.floor(ip), sira) - 0.5);
        // İlik: düz dokumada iki rengin düşey sınırında kalan ince yarık
        if (x % olcek === 0 && ix > 0 && harita[iy * G + ix - 1] !== r) isik *= 0.84;
      }
      const i = ((y + oy) * en + x + ox) * 4;
      px[i] = rgb[0] * isik; px[i + 1] = rgb[1] * isik; px[i + 2] = rgb[2] * isik;
    }
  }

  // Saçak: çözgü uçları dörder dörder düğümlenir
  if (sacak) {
    const ak = boya.renkler[1].rgb;
    const tutam = 4 * olcek;
    for (let x = 0; x < G * olcek; x++) {
      const t = Math.floor(x / tutam);
      for (let k = 0; k < sacak * olcek; k++) {
        const uzun = (0.72 + 0.28 * karma(t, 5)) * sacak * olcek;
        if (k > uzun) continue;
        const dugum = 1.6 * olcek;
        const yatik = (karma(t, 9) - 0.5) * 0.3 * Math.max(0, k - dugum);
        const orta = t * tutam + tutam / 2 + yatik;
        const acik = k < dugum ? 0.46 - 0.26 * (k / dugum) : 0.22 + 0.2 * ((k - dugum) / uzun);
        const u = (x - orta) / tutam;
        if (Math.abs(u) > acik) continue;
        const isik = 0.74 + 0.26 * Math.abs(Math.sin((x - yatik) * (Math.PI / Math.max(2, olcek * 0.7)))) - (Math.abs(k - dugum) < olcek * 0.5 ? 0.16 : 0);
        for (const y of [oy - 1 - k, oy + Y * olcek + k]) {
          const i = (y * en + x + ox) * 4;
          px[i] = ak[0] * isik; px[i + 1] = ak[1] * isik; px[i + 2] = ak[2] * isik;
        }
      }
    }
  }
  return { en, boy, px };
}
