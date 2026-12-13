// Köşeleri bilinen kilimi düzleştirir, her hücredeki motifi tanır, mektubu çözer.

import { BOYLAR, HALKA, HUCRE, hucreKose } from '../kilim/yerlesim.js';
import { MOTIFLER, MOTIF_BOY } from '../kilim/motifler.js';
import { paketAc } from '../cekirdek/paket.js';
import { genislet } from '../cekirdek/sikistir.js';
import { kilimAra, koseInce, griYap, saatYonu, kenarOlc, KENAR_ADIM } from './bul.js';

const SIK = 2;                     // düzleştirilmiş resimde ilmek başına örnek
const IC = HUCRE - 2;              // karşılaştırılan alan: motif + bir ilmek zemin

// Şablonlar sıfır ortalamalı, birim boylu. Benekler ve köşe baklavaları hesaba girmez.
const SABLON = MOTIFLER.map(({ katman }) => {
  const t = new Float32Array(IC * IC);
  let n = 0, top = 0;
  const gecerli = [];
  for (let y = 0; y < IC; y++) {
    for (let x = 0; x < IC; x++) {
      const kx = Math.min(x, IC - 1 - x) + 1, ky = Math.min(y, IC - 1 - y) + 1;
      if (kx + ky < 3) continue;
      const mx = x - 1, my = y - 1;
      const k = mx >= 0 && my >= 0 && mx < MOTIF_BOY && my < MOTIF_BOY ? katman[my * MOTIF_BOY + mx] : 0;
      if (k === 2) continue;
      gecerli.push([y * IC + x, k]);
      n++; top += k;
    }
  }
  const ort = top / n;
  const boy = Math.sqrt(gecerli.reduce((s, [, k]) => s + (k - ort) ** 2, 0));
  for (const [i, k] of gecerli) t[i] = (k - ort) / boy;
  return t;
});

/** Birim kareyi dörtgene taşıyan izdüşüm. */
function izdusum([p0, p1, p2, p3]) {
  const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], sx = p0[0] - p1[0] + p2[0] - p3[0];
  const dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], sy = p0[1] - p1[1] + p2[1] - p3[1];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  const a = p1[0] - p0[0] + g * p1[0], b = p3[0] - p0[0] + h * p3[0];
  const d = p1[1] - p0[1] + g * p1[1], e = p3[1] - p0[1] + h * p3[1];
  return (u, v) => {
    const w = g * u + h * v + 1;
    return [(a * u + b * v + p0[0]) / w, (d * u + e * v + p0[1]) / w];
  };
}

/** Kenarlarda ölçülen sapmayı içeri doğru yayar (Coons yaması). */
function egrilt(f, [ust, sag, alt, sol]) {
  const al = (dizi, t, e) => {
    const p = Math.max(0, Math.min(1, t)) * (KENAR_ADIM - 1), i = Math.min(KENAR_ADIM - 2, p | 0), k = p - i;
    return dizi[i][e] * (1 - k) + dizi[i + 1][e] * k;
  };
  return (u, v) => {
    const p = f(u, v);
    for (let e = 0; e < 2; e++) p[e] += al(ust, u, e) * (1 - v) + al(alt, u, e) * v + al(sol, v, e) * (1 - u) + al(sag, v, e) * u;
    return p;
  };
}

/** Dört köşeden birim kare -> piksel eşlemesi: önce izdüşüm, sonra giderek daralan iki kıvrım ölçümü. */
function yuzey(gri, q) {
  const kisa = kisaKenar(q);
  let f = izdusum(q);
  for (const pay of [20, 60, 60]) f = egrilt(f, kenarOlc(gri, f, kisa / pay));
  return f;
}

/** İlmek konumu -> piksel. */
const ilmekten = (f, { G, Y }) => {
  const d = HALKA.dis;
  return (x, y) => f((x - d) / (G - 2 * d), (y - d) / (Y - 2 * d));
};

const kisaKenar = (q) => Math.min(...q.map((a, i) => Math.hypot(a[0] - q[(i + 1) % 4][0], a[1] - q[(i + 1) % 4][1])));

function renkAl({ en, boy, px }, x, y, cikti, yer) {
  x -= 0.5; y -= 0.5;
  if (x < 0) x = 0; else if (x > en - 1.001) x = en - 1.001;
  if (y < 0) y = 0; else if (y > boy - 1.001) y = boy - 1.001;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  const p = (y0 * en + x0) * 4, q = p + en * 4;
  const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, d = fx * fy;
  for (let k = 0; k < 3; k++) cikti[yer + k] += px[p + k] * a + px[p + 4 + k] * b + px[q + k] * c + px[q + 4 + k] * d;
}

/** Kilimi ilmek ızgarasına oturmuş düz bir resme açar. */
function duzlestir(goruntu, kose, boy, f) {
  const en = boy.G * SIK, yuk = boy.Y * SIK;
  const v = new Float32Array(en * yuk * 3);
  const cevre = kose.reduce((t, a, i) => t + Math.hypot(a[0] - kose[(i + 1) % 4][0], a[1] - kose[(i + 1) % 4][1]), 0);
  // Örnek başına birden çok piksel düşüyorsa ortalama al; yoksa iplik dokusu parazit yapar.
  const alt = Math.max(1, Math.min(4, Math.round(cevre / (2 * (boy.G + boy.Y) * SIK))));
  for (let y = 0, i = 0; y < yuk; y++) {
    for (let x = 0; x < en; x++, i += 3) {
      for (let b = 0; b < alt; b++) {
        for (let a = 0; a < alt; a++) {
          const [gx, gy] = f((x + (a + 0.5) / alt) / SIK, (y + (b + 0.5) / alt) / SIK);
          renkAl(goruntu, gx, gy, v, i);
        }
      }
      if (alt > 1) { const n = alt * alt; v[i] /= n; v[i + 1] /= n; v[i + 2] /= n; }
    }
  }
  return { en, boy: yuk, v };
}

/** Uygulama içindeki kilim için kestirme yol: ilmek renklerinden doğrudan düz resim. */
export function ilmeklerdenDuz(G, Y, rgbAl) {
  const en = G * SIK, v = new Float32Array(en * Y * SIK * 3);
  for (let y = 0; y < Y * SIK; y++) {
    for (let x = 0; x < en; x++) v.set(rgbAl(Math.floor(x / SIK), Math.floor(y / SIK)), (y * en + x) * 3);
  }
  return { en, boy: Y * SIK, v };
}

const kutu = new Float32Array(IC * IC * 3);
/**
 * Bir hücreyi (dx, dy yarım ilmek kaydırarak) 16 şablonla karşılaştırır.
 * Puan = renk değişiminin şablonla açıklanan payı; rengin ne olduğuna ve hangisinin
 * açık hangisinin koyu durduğuna bakmaz.
 */
function karsilastir(duz, x0, y0, dx, dy, puan) {
  const bx = (x0 + 1) * SIK + dx, by = (y0 + 1) * SIK + dy;
  let i = 0, o0 = 0, o1 = 0, o2 = 0;
  for (let y = 0; y < IC; y++) {
    const sy = Math.max(0, Math.min(duz.boy - 2, by + y * SIK));
    for (let x = 0; x < IC; x++, i += 3) {
      const sx = Math.max(0, Math.min(duz.en - 2, bx + x * SIK));
      const p = (sy * duz.en + sx) * 3, q = p + duz.en * 3;
      const r = duz.v[p] + duz.v[p + 3] + duz.v[q] + duz.v[q + 3];
      const g = duz.v[p + 1] + duz.v[p + 4] + duz.v[q + 1] + duz.v[q + 4];
      const b = duz.v[p + 2] + duz.v[p + 5] + duz.v[q + 2] + duz.v[q + 5];
      kutu[i] = r; kutu[i + 1] = g; kutu[i + 2] = b;
      o0 += r; o1 += g; o2 += b;
    }
  }
  const n = IC * IC;
  o0 /= n; o1 /= n; o2 /= n;
  let deg = 0;
  for (let j = 0, k = 0; j < n; j++, k += 3) {
    const y = (j / IC) | 0, x = j % IC;
    if ((x === 0 || x === IC - 1) && (y === 0 || y === IC - 1)) continue;
    deg += (kutu[k] - o0) ** 2 + (kutu[k + 1] - o1) ** 2 + (kutu[k + 2] - o2) ** 2;
  }
  if (deg < n * 16 * 40) { puan.fill(0); return; }       // düz yüzey: yanık, leke, boşluk
  for (let m = 0; m < 16; m++) {
    const t = SABLON[m];
    let a = 0, b = 0, c = 0;
    for (let j = 0, k = 0; j < n; j++, k += 3) { const w = t[j]; a += w * kutu[k]; b += w * kutu[k + 1]; c += w * kutu[k + 2]; }
    puan[m] = (a * a + b * b + c * c) / deg;
  }
}

/** @returns {{ motifler: Uint8Array, guven: Float32Array, ortalama: number }} */
export function hucreleriOku(duz, boy, arama = 6) {
  const n = boy.sira.length;
  const puan = new Float32Array(16);
  const enIyi = (h, dx, dy) => {
    const { x, y } = hucreKose(h);
    karsilastir(duz, x, y, dx, dy, puan);
    let a = 0, b = -1;
    for (let m = 1; m < 16; m++) { if (puan[m] > puan[a]) { b = a; a = m; } else if (b < 0 || puan[m] > puan[b]) b = m; }
    return [a, puan[a], puan[b]];
  };
  const kay = new Int8Array(n * 2), guc = new Float32Array(n);
  if (arama) {
    for (let i = 0; i < n; i++) {
      let en = -1;
      const dene = (dx, dy) => {
        const p = enIyi(boy.sira[i], dx, dy)[1] - 0.002 * (Math.abs(dx) + Math.abs(dy));
        if (p > en) { en = p; kay[2 * i] = dx; kay[2 * i + 1] = dy; }
      };
      for (let dy = -arama; dy <= arama; dy += 2) for (let dx = -arama; dx <= arama; dx += 2) dene(dx, dy);
      const ox = kay[2 * i], oy = kay[2 * i + 1];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) dene(ox + dx, oy + dy);
      guc[i] = en;
    }
  }
  // Kumaş bir bütün olarak eğrilir: her hücrenin kayması komşularının ortancasına uyar.
  const yerden = new Map(boy.sira.map((h, i) => [h.k * 64 + h.s, i]));
  const ortanca = (d) => d.sort((a, b) => a - b)[d.length >> 1];
  const motifler = new Uint8Array(n), guven = new Float32Array(n);
  let toplam = 0;
  for (let i = 0; i < n; i++) {
    const h = boy.sira[i];
    let mx = 0, my = 0;
    if (arama) {
      const X = [], Y = [];
      for (let b = -2; b <= 2; b++) {
        for (let a = -2; a <= 2; a++) {
          const j = yerden.get((h.k + b) * 64 + h.s + a);
          if (j !== undefined && guc[j] > 0.45) { X.push(kay[2 * j]); Y.push(kay[2 * j + 1]); }
        }
      }
      if (X.length > 2) { mx = ortanca(X); my = ortanca(Y); }
    }
    let sonuc = [0, -1, 0];
    const r = arama ? 1 : 0;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const s = enIyi(h, mx + dx, my + dy);
        if (s[1] > sonuc[1]) sonuc = s;
      }
    }
    motifler[i] = sonuc[0];
    guven[i] = sonuc[1] < 0.3 ? 0 : Math.min(1, (sonuc[1] - sonuc[2]) * 1.6);
    toplam += sonuc[1];
  }
  return { motifler, guven, ortalama: toplam / n };
}

// Köşe sırasının 8 hâli: dört dönüş, bir de ayna görüntüsü (ön kamera).
const DIZILIS = [0, 1, 2, 3].flatMap((d) => [
  [0, 1, 2, 3].map((i) => (i + d) % 4),
  [1, 0, 3, 2].map((i) => (i + d) % 4),
]);

/** 24 örnek hücrenin ortalama benzerliği. `pay`: her hücrede aranacak kayma, yarım ilmek. */
function ornekPuan(goruntu, f, boy, pay, puan = new Float32Array(16)) {
  const n = IC * SIK + 2 + 2 * pay;
  const duz = { en: n, boy: n, v: null };
  let top = 0;
  for (let s = 0; s < 24; s++) {
    const { x, y } = hucreKose(boy.sira[Math.floor(((s + 0.5) * boy.sira.length) / 24)]);
    duz.v = new Float32Array(n * n * 3);
    for (let j = 0, i = 0; j < n; j++) {
      for (let k = 0; k < n; k++, i += 3) {
        const [gx, gy] = f(x + 1 + (k - pay + 0.5) / SIK, y + 1 + (j - pay + 0.5) / SIK);
        renkAl(goruntu, gx, gy, duz.v, i);
      }
    }
    let en = 0;
    for (let dy = 0; dy <= 2 * pay; dy += 2) {
      for (let dx = 0; dx <= 2 * pay; dx += 2) {
        karsilastir(duz, -1, -1, dx, dy, puan);
        en = Math.max(en, ...puan);
      }
    }
    top += en;
  }
  return top / 24;
}

/** Boyu ve yönü bilinmeyen çerçeve için 9 boy x 8 dizilişi dener, en olası birkaçını döndürür. */
function tahminler(goruntu, gri, kose) {
  const dizilis = DIZILIS.map((d) => {
    const q = d.map((i) => kose[i]);
    return { q, f: yuzey(gri, q) };
  });
  const sonuc = BOYLAR.flatMap((boy) => dizilis.map(({ q, f }) => {
    const yer = ilmekten(f, boy);
    return { boy, q, yer, puan: ornekPuan(goruntu, yer, boy, 0) };
  })).sort((a, b) => b.puan - a.puan);
  // Dalgalı kumaşta doğru aday bile ilk bakışta düşük puan alır; öne çıkanlara yakından bakılır.
  const yakin = sonuc.slice(0, sonuc[0].puan > 0.6 ? 3 : 10);
  for (const t of yakin) t.puan = ornekPuan(goruntu, t.yer, t.boy, 6);
  return yakin.sort((a, b) => b.puan - a.puan).slice(0, 4);
}

/** Motif dizisinden mektuba. Mühürlüyse metin yerine ham yük döner. */
export function mektubuCoz(motifler, guven) {
  const p = paketAc(motifler, guven);
  if (!p) return null;
  return { ...p, metin: p.muhurlu ? null : genislet(p.yuk) };
}

/**
 * @param {{en:number, boy:number, px:ArrayLike<number>}} goruntu RGBA
 * @param {{ koseler?: number[][], hizli?: boolean }} [ayar] koseler: elle gösterilen dört köşe
 * @returns okunan mektup ve kilimin yeri; bulunamazsa { hata: 'bulunamadi' | 'okunamadi', aday }
 */
export function fotografOku(goruntu, { koseler, hizli = false } = {}) {
  const gri = griYap(goruntu);
  let adaylar;
  if (koseler) {
    const q = saatYonu(koseler).map(([x, y]) => [x / gri.k, y / gri.k]);
    const kisa = kisaKenar(q);
    const geri = (d) => d.map(([x, y]) => [x * gri.k, y * gri.k]);
    adaylar = [geri(koseInce(gri, q, Math.max(4, kisa / 25))), geri(koseInce(gri, q, Math.max(3, kisa / 60))), geri(q)];
  } else {
    adaylar = kilimAra(goruntu, gri);
  }
  let aday = null;
  const dene = (t) => {
    const duz = duzlestir(goruntu, t.q, t.boy, t.yer);
    const okunan = hucreleriOku(duz, t.boy);
    if (!aday.boy || okunan.ortalama > aday.puan) aday = { kose: t.q, boy: t.boy, puan: okunan.ortalama };
    const m = mektubuCoz(okunan.motifler, okunan.guven);
    return m && (m.muhurlu || m.metin !== null) ? { ...m, boy: t.boy, kose: t.q, okunan, yer: t.yer } : null;
  };
  const sonraya = [];
  let sira = 0;
  for (const q of adaylar) {
    // Çerçeve bulundu ama motifler seçilmediyse köşeler yine döner: kullanıcı elle düzeltebilsin.
    aday ??= { kose: q, boy: null, puan: 0 };
    for (const t of tahminler(goruntu, gri, q)) {
      if (t.puan < 0.38) continue;
      if (t.puan < 0.6) { sonraya.push(t); continue; }
      const s = dene(t);
      if (s) return s;
      break;
    }
    if (++sira >= (hizli ? 1 : 8)) break;
  }
  sonraya.sort((a, b) => b.puan - a.puan);
  for (const t of sonraya.slice(0, hizli ? 1 : 5)) {
    const s = dene(t);
    if (s) return s;
  }
  return { hata: aday ? 'okunamadi' : 'bulunamadi', aday };
}
