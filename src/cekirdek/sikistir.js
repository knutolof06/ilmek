// Bağlam karıştıran (context mixing) metin sıkıştırıcı + aritmetik kodlayıcı.
// Sekiz ayrı bağlam bir sonraki biti tahmin eder, küçük bir karıştırıcı tahminleri harmanlar.
//
// Kodlayan ve okuyan farklı cihazlar olduğundan hesap bit bit aynı çıkmalı. Bu yüzden
// Math.exp / Math.log kullanılmaz (motorlar arasında son basamakta ayrışabilir);
// yalnız IEEE-754'ün kesin tanımladığı + - * / ve tamsayı işlemleri var.

import { ONSOZ } from './onsoz.js';

const SON = 0;      // mektup sonu
const BUYUK = 1;    // sonraki harf büyük
const KACIS = 2;    // tabloda olmayan karakter: ardından 3 bayt kod noktası

// Tablonun sırası dondurulmuştur.
const TABLO = [
  ' ', '\n', 'a', 'e', 'i', 'ı', 'o', 'ö', 'u', 'ü', 'â', 'î', 'û',
  'b', 'c', 'ç', 'd', 'f', 'g', 'ğ', 'h', 'j', 'k', 'l', 'm', 'n', 'p', 'q', 'r', 's', 'ş', 't', 'v', 'w', 'x', 'y', 'z',
  '.', ',', '!', '?', ':', ';', '\'', '"', '-', '(', ')', '’', '‘', '“', '”', '–', '—', '…', '/', '&', '+', '=', '*', '%', '#', '@', '_',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '₺', '€', '$', '°', '<', '>', '[', ']', '{', '}', '|', '~', '^', '\\', '`',
  'é', 'è', 'ä', 'ß', 'ñ', 'á', 'ó', 'í', 'ú', 'ê', 'ô', 'à',
  '❤', '\u{fe0f}', '😊', '😂', '🥰', '😘', '😍', '😢', '😭', '🙏', '🌹', '💐', '🎂', '🎉', '✨', '🌙', '⭐', '🌸', '🤍', '💙',
];
const ILK = 3;
const KOD = new Map(TABLO.map((k, i) => [k, i + ILK]));

// Türkçede I<->ı ve İ<->i; toLowerCase() yerel ayara göre değiştiğinden elle eşlenir.
const KUCUK = new Map();
const BUYUT = new Map();
for (const k of TABLO) {
  const b = k === 'i' ? 'İ' : k === 'ı' ? 'I' : k === 'ß' ? k : k.toUpperCase();
  if (b !== k && [...b].length === 1) { KUCUK.set(b, k); BUYUT.set(k, b); }
}

/**
 * Bir mektubun en çok simge sayısı (büyük harf 2, tablo dışı karakter 4 simge sayılır).
 * Yazan ve okuyan AYNI sınırı kullanır; yoksa çok tekrarlı bir metin dokunur ama okunamaz.
 */
export const EN_COK_SIMGE = 20000;

/** Metni simgelere çevirir. `kaynak[i]`: i. simgenin metindeki (UTF-16) konumu. */
function simgele(metin) {
  const simge = [];
  const kaynak = [];
  let konum = 0;
  const ekle = (s) => { simge.push(s); kaynak.push(konum); };
  for (const k of metin) {
    const dogrudan = KOD.get(k);
    if (dogrudan !== undefined) ekle(dogrudan);
    else if (KUCUK.has(k)) { ekle(BUYUK); ekle(KOD.get(KUCUK.get(k))); }
    else {
      const n = k.codePointAt(0);
      ekle(KACIS); ekle((n >> 16) & 255); ekle((n >> 8) & 255); ekle(n & 255);
    }
    konum += k.length;
  }
  return { simge, kaynak };
}

// ---- deterministik sigmoid ve tersi ----
const SIG_N = 4096;                       // [-12, 12) aralığı
const SIG = new Float64Array(SIG_N + 1);
for (let i = 0; i <= SIG_N; i++) {
  const x = (i - SIG_N / 2) * (24 / SIG_N);
  let e = 1 + -x / 65536;                 // exp(-x) ~ (1 - x/2^16)^(2^16)
  for (let k = 0; k < 16; k++) e *= e;
  SIG[i] = 1 / (1 + e);
}
function sig(x) {
  if (x > 11.99) x = 11.99; else if (x < -11.99) x = -11.99;
  return SIG[Math.floor(x * (SIG_N / 24) + SIG_N / 2 + 0.5)];
}
const LOJ_N = 4096;
const LOJ = new Float32Array(LOJ_N);
{
  let j = 0;
  for (let i = 0; i < LOJ_N; i++) {
    const p = (i + 0.5) / LOJ_N;
    while (j < SIG_N && SIG[j] < p) j++;
    LOJ[i] = (j - SIG_N / 2) * (24 / SIG_N);
  }
}

const BAGLAM = 8;
const BIT = 18;
const YUVA = 1 << BIT;
const MASKE = YUVA - 1;
const GIRDI = BAGLAM * 2 + 1;
const SECIM = 8;
const HIZ = new Float64Array(256);
for (let n = 0; n < 256; n++) HIZ[n] = 1 / (n + 1.6);

const karma = (a, b) => {
  let h = Math.imul(a ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  return Math.imul(h, 0x27d4eb2f) >>> 0;
};

class Model {
  constructor(kaynak) {
    if (kaynak) {
      this.olasilik = kaynak.olasilik.slice();
      this.sayi = kaynak.sayi.slice();
      this.agirlik = kaynak.agirlik.slice();
    } else {
      this.olasilik = new Float32Array(BAGLAM * YUVA).fill(0.5);
      this.sayi = new Uint8Array(BAGLAM * YUVA);
      this.agirlik = new Float64Array(SECIM * 256 * GIRDI).fill(0.28);
    }
    this.sinir = 60;
    this.ogrenme = 0.015;
    this.girdi = new Float64Array(GIRDI);
    this.yer = new Int32Array(BAGLAM);
    this.taban = new Uint32Array(BAGLAM);
    this.bastan();
  }

  /** Yeni bir mektuba başlarken geçmiş bağlam sıfırlanır, öğrenilenler kalır. */
  bastan() {
    this.gecmis = [1, 0, 0, 0, 0, 0];
    this.kelime = 0;
    this.onceki = 0;
    this.dugum = 1;
    this.tabanlar();
  }

  tabanlar() {
    const g = this.gecmis, t = this.taban;
    t[0] = 0;
    t[1] = karma(g[0], 1);
    t[2] = karma(t[1] ^ g[1], 2);
    t[3] = karma(t[2] ^ g[2], 3);
    t[4] = karma(t[3] ^ g[3], 4);
    t[5] = karma(karma(t[4] ^ g[4], 5) ^ g[5], 55);
    t[6] = karma(this.kelime, 6);
    t[7] = karma(this.kelime ^ karma(this.onceki, 77), 7);
  }

  tahmin() {
    const { girdi, yer, taban, olasilik, sayi, dugum } = this;
    let derinlik = 0;
    for (let i = 0; i < BAGLAM; i++) {
      const y = i * YUVA + (karma(taban[i], dugum) & MASKE);
      yer[i] = y;
      const n = sayi[y];
      if (n === 0) { girdi[2 * i] = 0; girdi[2 * i + 1] = 0; continue; }
      const p = olasilik[y];
      girdi[2 * i] = LOJ[Math.floor(p * LOJ_N)];
      // İkinci girdi güveni taşır: çok görülmüş bağlam, az görülmüşten fazla söz sahibi olur.
      girdi[2 * i + 1] = (p - 0.5) * (n > 3 ? 4 : n + 0.5);
      if (i > 0 && i < 6) derinlik = i;
      else if (i === 7) derinlik += 0;
    }
    girdi[GIRDI - 1] = 0.3;
    const secim = (n => (n === 0 ? 0 : n))(derinlik) + (sayi[yer[7]] > 0 ? 2 : 0);
    this.agirlikBas = (secim * 256 + dugum) * GIRDI;
    let t = 0;
    for (let i = 0, a = this.agirlikBas; i < GIRDI; i++) t += girdi[i] * this.agirlik[a + i];
    this.p = sig(t);
    // 16 bitlik kodlama olasılığı; 0 ve 65536 yasak, yoksa kodlayıcı o biti yazamaz.
    let q = Math.floor(this.p * 65536);
    if (q < 24) q = 24; else if (q > 65512) q = 65512;
    return q;
  }

  ogren(bit) {
    const { girdi, yer, olasilik, sayi, agirlik, agirlikBas, sinir } = this;
    const hata = (bit - this.p) * this.ogrenme;
    for (let i = 0; i < GIRDI; i++) agirlik[agirlikBas + i] += hata * girdi[i];
    for (let i = 0; i < BAGLAM; i++) {
      const y = yer[i], n = sayi[y];
      let p = olasilik[y] + (bit - olasilik[y]) * HIZ[n];
      if (p < 0.0005) p = 0.0005; else if (p > 0.9995) p = 0.9995;
      olasilik[y] = p;
      if (n < sinir) sayi[y] = n + 1;
    }
    this.dugum = this.dugum * 2 + bit;
    if (this.dugum >= 256) this.simgeBitti(this.dugum - 256);
  }

  simgeBitti(s) {
    const g = this.gecmis;
    for (let i = 5; i > 0; i--) g[i] = g[i - 1];
    g[0] = s;
    if (s >= ILK + 2 && s < ILK + 37) this.kelime = karma(this.kelime, s);
    else if (s !== BUYUK && this.kelime !== 0) { this.onceki = this.kelime; this.kelime = 0; }
    this.dugum = 1;
    this.tabanlar();
  }
}

let cirak = null;
function ustaModel() {
  if (!cirak) {
    cirak = new Model();
    for (const mektup of ONSOZ) {
      cirak.bastan();
      for (const s of [...simgele(mektup).simge, SON]) {
        for (let b = 7; b >= 0; b--) { cirak.tahmin(); cirak.ogren((s >> b) & 1); }
      }
    }
  }
  const m = new Model(cirak);
  m.ogrenme = 0.02;
  return m;
}

export function duzgunle(metin) {
  return metin.normalize('NFC').replace(/\r\n?/g, '\n');
}

/**
 * @returns {{ bayt: Uint8Array, harita: Uint16Array }}
 * harita[i]: metnin i. karakteri yazılırken çıkan ilk baytın konumu (arayüz, hangi motifin
 * hangi sözcüğü taşıdığını buradan bilir).
 */
export function sikistir(hamMetin) {
  const metin = duzgunle(hamMetin);
  const { simge, kaynak } = simgele(metin);
  if (simge.length >= EN_COK_SIMGE) throw new RangeError('Mektup çok uzun');
  simge.push(SON); kaynak.push(metin.length);
  const m = ustaModel();
  const cikti = [];
  const harita = new Uint16Array(metin.length + 1);
  let alt = 0, ust = 0xffffffff;
  for (let i = 0; i < simge.length; i++) {
    for (let k = kaynak[i]; k < (kaynak[i + 1] ?? metin.length + 1); k++) harita[k] = cikti.length;
    for (let b = 7; b >= 0; b--) {
      const bit = (simge[i] >> b) & 1;
      const orta = alt + Math.floor((ust - alt) / 65536 * m.tahmin());
      if (bit) ust = orta; else alt = orta + 1;
      m.ogren(bit);
      while (((alt ^ ust) & 0xff000000) === 0) {
        cikti.push(ust >>> 24);
        alt = (alt << 8) >>> 0;
        ust = ((ust << 8) | 255) >>> 0;
      }
    }
  }
  // Okuyucu sondan sonrasını sıfır sayar; aralığa düşen en kısa kuyruk yeterli.
  for (let n = 0; n <= 4; n++) {
    const adim = 2 ** (32 - 8 * n);
    const deger = Math.ceil(alt / adim) * adim;
    if (deger <= ust) {
      for (let k = 0; k < n; k++) cikti.push(Math.floor(deger / 2 ** (24 - 8 * k)) & 255);
      break;
    }
  }
  return { bayt: Uint8Array.from(cikti), harita };
}

/** @returns {string | null} bozuk veride null */
export function genislet(bayt) {
  const m = ustaModel();
  let sira = 0;
  const oku = () => (sira < bayt.length ? bayt[sira++] : (sira++, 0));
  let alt = 0, ust = 0xffffffff, x = 0;
  for (let i = 0; i < 4; i++) x = ((x << 8) | oku()) >>> 0;
  const simgeOku = () => {
    let s = 1;
    while (s < 256) {
      const orta = alt + Math.floor((ust - alt) / 65536 * m.tahmin());
      const bit = x <= orta ? 1 : 0;
      if (bit) ust = orta; else alt = orta + 1;
      m.ogren(bit);
      s = s * 2 + bit;
      while (((alt ^ ust) & 0xff000000) === 0) {
        alt = (alt << 8) >>> 0;
        ust = ((ust << 8) | 255) >>> 0;
        x = ((x << 8) | oku()) >>> 0;
      }
    }
    return s - 256;
  };
  let metin = '';
  let buyuk = false;
  for (let n = 0; n <= EN_COK_SIMGE; n++) {
    if (sira > bayt.length + 8) return null;
    const s = simgeOku();
    if (s === SON) return buyuk ? null : metin;
    if (s === BUYUK) { buyuk = true; continue; }
    if (s === KACIS) {
      const kn = (simgeOku() << 16) | (simgeOku() << 8) | simgeOku();
      if (kn > 0x10ffff) return null;
      metin += String.fromCodePoint(kn);
      buyuk = false;
      continue;
    }
    const k = TABLO[s - ILK];
    if (k === undefined) return null;
    metin += buyuk ? (BUYUT.get(k) ?? k) : k;
    buyuk = false;
  }
  return null;
}
