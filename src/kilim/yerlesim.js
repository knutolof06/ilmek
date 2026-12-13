// Kilimin geometrisi: boylar, hücrelerin dokuma sırası, bordür, göbek, ad kuşağı.
// Çıktı bir "ilmek haritası"dır: her ilmek için bir renk numarası.

import { MOTIFLER, MOTIF_BOY, MOTIF } from './motifler.js';
import { yaziDoku, HARF_BOY } from './harfler.js';

export const HUCRE = 15;                       // bir motif kutusu, ilmek
const PAY = (HUCRE - MOTIF_BOY) / 2;
export const HALKA = { dis: 3, kalin: 3 };     // dışta 3 açık ilmek, sonra 3 koyu: okuyucunun aradığı çerçeve
const IC_AK = 3;
const BORDUR = 11;
const IC_KARA = 2;
export const KENAR = HALKA.dis + HALKA.kalin + IC_AK + BORDUR + IC_KARA;
export const KUSAK = HARF_BOY + 4;

// gobek: [yarı en, yarı boy] hücre cinsinden; adet: dikeyde kaç göbek
const TANIM = [
  { ad: 'Yastık', en: 8, boy: 10, gobek: [2, 2], adet: 1 },
  { ad: 'Heybe', en: 10, boy: 14, gobek: [2, 3], adet: 1 },
  { ad: 'Seccade', en: 12, boy: 18, gobek: [3, 4], adet: 1 },
  { ad: 'Cicim', en: 14, boy: 22, gobek: [3, 3], adet: 2 },
  { ad: 'Kilim', en: 16, boy: 26, gobek: [3, 4], adet: 2 },
  { ad: 'Sedir kilimi', en: 18, boy: 30, gobek: [3, 4], adet: 2 },
  { ad: 'Oda kilimi', en: 20, boy: 36, gobek: [3, 4], adet: 3 },
  { ad: 'Taban kilimi', en: 24, boy: 40, gobek: [4, 5], adet: 3 },
  { ad: 'Çadır kilimi', en: 28, boy: 46, gobek: [4, 5], adet: 3 },
];

export const BOYLAR = TANIM.map((t, no) => {
  const merkezler = Array.from({ length: t.adet }, (_, i) => Math.round((t.boy * (2 * i + 1)) / (2 * t.adet)));
  const [A, B] = t.gobek;
  const ayrik = (s, k) => merkezler.some((m) => {
    const i = s >= t.en / 2 ? s - t.en / 2 : t.en / 2 - 1 - s;
    const j = k >= m ? k - m : m - 1 - k;
    return i / A + j / B < 0.999;
  });
  // Dokuma sırası gerçek tezgâhtaki gibi: aşağıdan yukarı, mekik bir soldan bir sağdan.
  const sira = [];
  for (let k = t.boy - 1, kacinci = 0; k >= 0; k--, kacinci++) {
    for (let i = 0; i < t.en; i++) {
      const s = kacinci % 2 ? t.en - 1 - i : i;
      if (!ayrik(s, k)) sira.push({ s, k });
    }
  }
  return {
    no, ad: t.ad, en: t.en, boy: t.boy, gobek: { A, B, merkezler }, ayrik, sira,
    hucre: sira.length,
    G: t.en * HUCRE + 2 * KENAR,
    Y: t.boy * HUCRE + 2 * KENAR + 2 * KUSAK,
  };
});

export const hucreKose = (h) => ({ x: KENAR + h.s * HUCRE, y: KENAR + KUSAK + h.k * HUCRE });

const mod = (a, n) => ((a % n) + n) % n;

// Bordür desenleri. u: kenar boyunca (ortadan simetrik), v: kalınlık 0..10. Dönen: katman 0/1/2
export const BORDURLER = [
  // suyolu: kesintisiz zikzak, boşluklarda küçük baklavalar
  (u, v) => {
    const t = Math.abs(mod(u, 16) - 8);
    if (Math.abs(v - (1 + t)) <= 1.5) return 1;
    const b1 = Math.abs(mod(u, 16) - 8) + Math.abs(v - 8.5), b2 = Math.abs(mod(u + 8, 16) - 8) + Math.abs(v - 1.5);
    return b1 <= 1.5 || b2 <= 1.5 ? 2 : 0;
  },
  // muska dizisi: bir aşağı bir yukarı bakan basamaklı üçgenler
  (u, v) => {
    const p = mod(u, 24), ters = p >= 12;
    const d = Math.abs((p % 12) - 5.5), h = ters ? v : 10 - v;
    if (h >= 1 && h <= 9 && d <= 5.5 - Math.floor(h / 2)) return d <= 1.5 - Math.floor(h / 4) && h < 5 ? 2 : 1;
    return 0;
  },
  // çengel: birbirini kovalayan kancalar
  (u, v) => {
    const p = mod(u, 12);
    if (v === 0 || v === 10) return 0;
    if (p <= 1 && v >= 1 && v <= 9) return 1;
    if ((v === 1 || v === 2) && p <= 8) return 1;
    if ((p === 7 || p === 8) && v <= 6) return 1;
    if ((v === 5 || v === 6) && p >= 4 && p <= 8) return 1;
    return p >= 9 && p <= 10 && v >= 8 && v <= 9 ? 2 : 0;
  },
];

/**
 * @param {object} s
 * @param {typeof BOYLAR[0]} s.boy
 * @param {Uint8Array} s.motifler  dokuma sırasıyla
 * @param {object} s.boya          BOYALAR öğesi
 * @param {number} s.tema          göbekteki motif
 * @param {string} s.ustYazi       üst kuşak (kime)
 * @param {string} s.altYazi       alt kuşak (kimden, yıl)
 * @param {number} [s.bordur]
 */
export function kilimKur({ boy, motifler, boya, tema = MOTIF.KUS, ustYazi = '', altYazi = '', bordur = 0 }) {
  const { G, Y } = boy;
  const harita = new Uint8Array(G * Y).fill(1);
  const koy = (x, y, r) => { harita[y * G + x] = r; };

  // Kenarlar dıştan içe
  const [bZemin, bMotif, bBenek] = boya.bordur;
  const desen = BORDURLER[mod(bordur, BORDURLER.length)];
  const bBas = HALKA.dis + HALKA.kalin + IC_AK;
  for (let y = 0; y < Y; y++) {
    for (let x = 0; x < G; x++) {
      const dx = Math.min(x, G - 1 - x), dy = Math.min(y, Y - 1 - y), d = Math.min(dx, dy);
      if (d >= KENAR) continue;
      if (d < HALKA.dis) continue;
      if (d < HALKA.dis + HALKA.kalin) { koy(x, y, 0); continue; }
      if (d < bBas) continue;
      if (d >= bBas + BORDUR) { koy(x, y, 0); continue; }
      const v = d - bBas;
      let k;
      if (dx >= bBas && dy >= bBas && dx < bBas + BORDUR && dy < bBas + BORDUR) {
        k = MOTIFLER[MOTIF.YILDIZ].katman[(dy - bBas) * MOTIF_BOY + (dx - bBas)];
      } else {
        const u = dy < dx ? x - (G >> 1) : y - (Y >> 1);
        k = desen(u >= 0 ? u : -1 - u, v);
      }
      koy(x, y, k === 1 ? bMotif : k === 2 ? bBenek : bZemin);
    }
  }

  // Ad kuşakları
  const [kZemin, kYazi, kSus] = boya.kusak;
  const icG = G - 2 * KENAR;
  for (const [yazi, y0, ust] of [[ustYazi, KENAR, true], [altYazi, Y - KENAR - KUSAK, false]]) {
    const { genislik, noktalar } = yaziDoku(yazi, icG - 12);
    const bas = KENAR + Math.floor((icG - genislik) / 2);
    for (let y = 0; y < KUSAK; y++) {
      for (let x = 0; x < icG; x++) {
        const alan = ust ? KUSAK - 1 - y : y;             // 0: motif alanına bakan kenar
        const m = x - (icG >> 1) + 0.5;
        let r = alan === 0 ? 0 : kZemin;
        // Yazının iki yanını küçük baklavalar doldurur.
        const bosluk = Math.abs(m) - genislik / 2 - 5;
        if (alan > 0 && bosluk > 0 && Math.abs(m) < icG / 2 - 2) {
          const b = Math.abs(mod(bosluk, 12) - 5.5) + Math.abs(y - (ust ? 6.5 : 7.5));
          if (b <= 4.5) r = b <= 1.5 ? kYazi : b > 3 ? kSus : kZemin;
        }
        koy(KENAR + x, y0 + y, r);
      }
    }
    for (const [x, y] of noktalar) koy(bas + x, y0 + (ust ? 1 : 2) + y, kYazi);
  }

  // Motif hücreleri: renkler en yakın göbekten halka halka yayılır
  const { A, B, merkezler } = boy.gobek;
  const halka = (s, k) => {
    let e = Infinity;
    for (const m of merkezler) {
      const i = s >= boy.en / 2 ? s - boy.en / 2 : boy.en / 2 - 1 - s;
      const j = k >= m ? k - m : m - 1 - k;
      e = Math.min(e, i + j);
    }
    return e;
  };
  boy.sira.forEach((h, n) => {
    const { x: x0, y: y0 } = hucreKose(h);
    const d = halka(h.s, h.k);
    // Halkalar iki hücre kalın: aynı zeminin hücreleri yan yana gelir, baklava uzaktan seçilir.
    const [zemin, motif, benek] = boya.halkalar[(d >> 1) % boya.halkalar.length];
    const katman = MOTIFLER[motifler[n] & 15].katman;
    for (let y = 0; y < HUCRE; y++) {
      for (let x = 0; x < HUCRE; x++) {
        const kx = Math.min(x, HUCRE - 1 - x), ky = Math.min(y, HUCRE - 1 - y);
        let r = zemin;
        if (kx + ky < 3) r = kx + ky < 1 ? 1 : boya.kose;   // dört hücrenin köşesi birleşip baklava olur
        else {
          const mx = x - PAY, my = y - PAY;
          if (mx >= 0 && my >= 0 && mx < MOTIF_BOY && my < MOTIF_BOY) {
            const k = katman[my * MOTIF_BOY + mx];
            if (k) r = k === 1 ? motif : benek;
          }
        }
        koy(x0 + x, y0 + y, r);
      }
    }
  });

  // Göbekler
  const [gKontur, gSerit, gAk, gZemin, gMotif, gBenek] = boya.gobek;
  const a = A * HUCRE, b = B * HUCRE;
  const olcek = Math.max(2, Math.floor(Math.min(a, b) / 15));
  const yarim = (MOTIF_BOY * olcek) / 2;
  const buyuk = MOTIFLER[tema].katman;
  for (const m of merkezler) {
    const ox = G / 2, oy = KENAR + KUSAK + m * HUCRE;
    for (let k = m - B; k < m + B; k++) {
      for (let s = boy.en / 2 - A; s < boy.en / 2 + A; s++) {
        if (!boy.ayrik(s, k)) continue;
        const { x: x0, y: y0 } = hucreKose({ s, k });
        for (let y = y0; y < y0 + HUCRE; y++) {
          for (let x = x0; x < x0 + HUCRE; x++) {
            const px = x + 0.5 - ox, py = y + 0.5 - oy;
            const u = Math.abs(px) / a + Math.abs(py) / b;
            const ic = (1 - u) * Math.min(a, b);          // kenardan içe kaç ilmek
            let r = boya.zemin;
            if (ic < 0) {
              // Göbeğin dışına taşan dişler
              if (ic > -3 && mod(Math.floor(Math.abs(py) / 2), 3) === 0) r = gKontur;
            } else if (ic < 2) r = gKontur;
            else if (ic < 5) r = gSerit;
            else if (ic < 6.5) r = gKontur;
            else if (ic < 8) r = gAk;
            else {
              r = gZemin;
              if (ic > 11 && ic < 13 && mod(Math.floor(Math.abs(py) / 2), 4) < 2) r = gBenek;
              const mx = Math.floor((px + yarim) / olcek), my = Math.floor((py + yarim) / olcek);
              if (mx >= 0 && my >= 0 && mx < MOTIF_BOY && my < MOTIF_BOY) {
                const t = buyuk[my * MOTIF_BOY + mx];
                if (t) r = t === 1 ? gMotif : gBenek;
              }
            }
            koy(x, y, r);
          }
        }
      }
    }
  }
  return { G, Y, harita, boy, boya };
}
