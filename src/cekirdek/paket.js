// Bayt dizisi <-> motif dizisi. Kilimin "dilbilgisi" burada.
//
//   [başlık 2 bayt][yük][crc16][dolgu] ++ [Reed-Solomon eşliği]
//   başlık = sürüm(3 bit) | mühür(1 bit) | yük uzunluğu(12 bit)
//
// Her bayt yan yana iki motiftir (üst 4 bit, alt 4 bit). Uzun kilimlerde baytlar birden çok
// RS bloğuna sırayla dağıtılır; bir yerdeki yanık tek bloğu bitirmesin.

import { rsKodla, rsCoz, crc16 } from './rs.js';

export const SURUM = 1;
const BASLIK = 2;
const CRC = 2;
const ESLIK_ORANI = 0.32;
const BLOK_SINIRI = 220;

/** Hücre sayısından blok düzeni. Yalnız sayıya bağlıdır; okuyucu da aynı sonucu bulur. */
export function blokDuzeni(hucreSayisi) {
  const toplam = hucreSayisi >> 1;
  const blok = Math.ceil(toplam / BLOK_SINIRI);
  const eslik = 2 * Math.round((toplam * ESLIK_ORANI) / blok / 2);
  const veri = toplam - eslik * blok;
  return { toplam, blok, eslik, veri, yukSiniri: veri - BASLIK - CRC };
}

// Dolgu ve kusur yeri için küçük, tekrarlanabilir sayı üreteci.
function uretec(tohum) {
  let s = (tohum * 2654435761 + 0x6d2b79f5) >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    return (z ^ (z >>> 15)) >>> 0;
  };
}

/**
 * Dokumacının kusuru: yeri ve yanlış motifi mektubun kendisinden (crc) türetilir.
 * Okuyucu bu sayede "bu hata bilerek yapılmış" diyebilir.
 */
export function kusurYeri(crc, duzen) {
  const r = uretec(crc ^ 0xe11be1);
  return { sira: r() % (duzen.veri * 2), sapma: 1 + (r() % 15) };
}

/**
 * @param {Uint8Array} yuk
 * @returns {{ motifler: Uint8Array, asil: Uint8Array, kusur: number, doluBayt: number, duzen }}
 * motifler: dokunacak dizi (kusurlu) · asil: kusursuz hâli · doluBayt: mektubun bittiği bayt
 */
export function paketle(yuk, hucreSayisi, { muhurlu = false, kusurlu = true } = {}) {
  const duzen = blokDuzeni(hucreSayisi);
  if (yuk.length > duzen.yukSiniri || yuk.length > 0xfff) throw new RangeError('Mektup bu kilime sığmıyor');
  const veri = new Uint8Array(duzen.veri);
  veri[0] = (SURUM << 5) | (muhurlu ? 16 : 0) | (yuk.length >> 8);
  veri[1] = yuk.length & 255;
  veri.set(yuk, BASLIK);
  const son = BASLIK + yuk.length;
  const crc = crc16(veri.subarray(0, son));
  veri[son] = crc >> 8;
  veri[son + 1] = crc & 255;
  const r = uretec(crc);
  for (let i = son + CRC; i < veri.length; i++) veri[i] = r() & 255;

  const kod = new Uint8Array(duzen.toplam);
  kod.set(veri);
  for (let b = 0; b < duzen.blok; b++) {
    const eslik = rsKodla(Uint8Array.from(veri.filter((_, i) => i % duzen.blok === b)), duzen.eslik);
    for (let i = 0; i < duzen.eslik; i++) kod[duzen.veri + i * duzen.blok + b] = eslik[i];
  }

  // Hücre sayısı tekse son hücre boşta kalır; orada da sıradan bir motif durur.
  const asil = new Uint8Array(hucreSayisi).fill(crc & 15);
  for (let i = 0; i < kod.length; i++) { asil[2 * i] = kod[i] >> 4; asil[2 * i + 1] = kod[i] & 15; }
  const motifler = asil.slice();
  let kusur = -1;
  if (kusurlu) {
    const k = kusurYeri(crc, duzen);
    kusur = k.sira;
    motifler[kusur] = (motifler[kusur] + k.sapma) & 15;
  }
  return { motifler, asil, kusur, doluBayt: son + CRC, duzen };
}

/**
 * @param {Uint8Array} motifler okunan motifler (255: okunamadı)
 * @param {ArrayLike<number>} [guven] hücre başına 0..1; düşük olanlar "silinti" sayılır,
 *        yeri bilinen hata yarı maliyetle onarılır
 */
export function paketAc(motifler, guven) {
  const duzen = blokDuzeni(motifler.length);
  const { toplam, blok, eslik, veri: veriBoy } = duzen;
  const kod = new Uint8Array(toplam);
  const emin = new Float32Array(toplam);
  for (let i = 0; i < toplam; i++) {
    const a = motifler[2 * i], b = motifler[2 * i + 1];
    kod[i] = ((a & 15) << 4) | (b & 15);
    emin[i] = a > 15 || b > 15 ? -1 : guven ? Math.min(guven[2 * i], guven[2 * i + 1]) : 1;
  }
  const temiz = kod.slice();
  for (let b = 0; b < blok; b++) {
    const yer = [];
    for (let i = b; i < veriBoy; i += blok) yer.push(i);
    for (let i = 0; i < eslik; i++) yer.push(veriBoy + i * blok + b);
    const sozcuk = Uint8Array.from(yer, (i) => kod[i]);
    const sirali = yer.map((_, i) => i).sort((x, y) => emin[yer[x]] - emin[yer[y]]);
    const kayip = sirali.filter((i) => emin[yer[i]] < 0).length;
    const supheli = sirali.filter((i) => emin[yer[i]] < 0.35).length;
    // En az 4 eşlik baytı denetime kalmalı; yoksa her çöp "düzeltilmiş" görünür.
    const tavan = eslik - 4;
    const denemeler = [...new Set([supheli, kayip, supheli >> 1, ...Array.from({ length: 8 }, (_, i) => Math.round((tavan * (i + 1)) / 8))])]
      .map((n) => Math.min(Math.max(n, Math.min(kayip, tavan)), tavan));
    let sonuc = null;
    for (const n of new Set(denemeler)) {
      sonuc = rsCoz(sozcuk, eslik, sirali.slice(0, n));
      if (sonuc) break;
    }
    if (!sonuc) return null;
    sonuc.veri.forEach((v, i) => { temiz[yer[i]] = v; });
    const yeniden = rsKodla(sonuc.veri, eslik);
    yeniden.forEach((v, i) => { temiz[yer[sonuc.veri.length + i]] = v; });
  }

  if (temiz[0] >> 5 !== SURUM) return null;
  const boy = ((temiz[0] & 15) << 8) | temiz[1];
  if (boy > duzen.yukSiniri) return null;
  const son = BASLIK + boy;
  const crc = crc16(temiz.subarray(0, son));
  if (crc !== ((temiz[son] << 8) | temiz[son + 1])) return null;

  const asil = new Uint8Array(motifler.length).fill(crc & 15);
  for (let i = 0; i < toplam; i++) { asil[2 * i] = temiz[i] >> 4; asil[2 * i + 1] = temiz[i] & 15; }
  const onarilan = [];
  for (let i = 0; i < toplam * 2; i++) if (asil[i] !== motifler[i]) onarilan.push(i);
  return {
    yuk: temiz.slice(BASLIK, son),
    muhurlu: (temiz[0] & 16) !== 0,
    asil,
    onarilan,
    kusur: kusurYeri(crc, duzen).sira,
    doluBayt: son + CRC,
    duzen,
  };
}
