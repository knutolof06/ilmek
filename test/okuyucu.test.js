import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sikistir } from '../src/cekirdek/sikistir.js';
import { paketle } from '../src/cekirdek/paket.js';
import { BOYLAR, HUCRE, hucreKose, kilimKur } from '../src/kilim/yerlesim.js';
import { BOYALAR } from '../src/kilim/boyalar.js';
import { kilimCiz } from '../src/kilim/cizim.js';
import { fotografOku } from '../src/okuyucu/oku.js';
import { fotografla } from './boz.js';

// Uçtan uca: metin -> sıkıştır -> paketle -> kilimKur -> kilimCiz -> fotoğraf -> fotografOku -> metin.
// Dosyanın toplam süresi 40 saniyeyi geçmemeli; her senaryo tek bir kilimle, tek fotoğrafla koşar.

const METIN = 'Sevgili anne, iyiyim. Sen nasılsın? Öpüyorum, kızın.';
const SAHNE = { en: 900, boy: 1200 };
const OLCEK = 3;

function kilimResmi(boyNo, { metin = METIN, boyaAd = 'konya' } = {}) {
  const boy = BOYLAR[boyNo];
  const { motifler } = paketle(sikistir(metin).bayt, boy.hucre);
  const kilim = kilimKur({
    boy, motifler, boya: BOYALAR[boyaAd], ustYazi: 'ANNEYE', altYazi: 'KIZI 2026',
  });
  return { boy, kilim, resim: kilimCiz(kilim, OLCEK) };
}

// Kilimi sahnede ortalar; en-boy oranını korur, en fazla 780x1080 kutuya sığdırır.
function kose(boy, cx = 450, cy = 600) {
  const sc = Math.min(780 / boy.G, 1080 / boy.Y);
  const w = (boy.G * sc) / 2, h = (boy.Y * sc) / 2;
  return [[cx - w, cy - h], [cx + w, cy - h], [cx + w, cy + h], [cx - w, cy + h]];
}

// Köşe dizisi saat yönünde: kilim içeriği 90 derece döner (dört köşe kaydırılır).
const dondur = (q, adim) => q.map((_, i) => q[(i + adim) % 4]);

function oku(sahne, beklenen) {
  const r = fotografOku(sahne);
  assert.equal(r.hata, undefined, `okunamadı: ${r.hata}`);
  assert.equal(r.metin, beklenen);
  return r;
}

test('temiz resim okunur', () => {
  const { boy, resim } = kilimResmi(1);
  const sahne = fotografla(resim, kose(boy), { ...SAHNE, tohum: 11 });
  oku(sahne, METIN);
});

test('eğik ve gürültülü resim okunur', () => {
  const { boy, resim } = kilimResmi(2);
  const [a, b, c, d] = kose(boy);
  const q = [[a[0] + 30, a[1] - 20], [b[0] - 25, b[1] + 15], [c[0] - 40, c[1] - 30], [d[0] + 20, d[1] + 25]];
  const sahne = fotografla(resim, q, { ...SAHNE, bulanik: 0.6, gurultu: 0.04, tohum: 22 });
  oku(sahne, METIN);
});

test('loş ve bükük resim okunur', () => {
  const { boy, resim } = kilimResmi(3);
  const sahne = fotografla(resim, kose(boy), { ...SAHNE, isik: 0.6, bukum: 0.03, tohum: 33 });
  oku(sahne, METIN);
});

test('90 derece dönük resim okunur', () => {
  const { boy, resim } = kilimResmi(4);
  const sahne = fotografla(resim, dondur(kose(boy), 1), { ...SAHNE, tohum: 44 });
  oku(sahne, METIN);
});

test('180 derece dönük resim okunur', () => {
  const { boy, resim } = kilimResmi(1);
  const sahne = fotografla(resim, dondur(kose(boy), 2), { ...SAHNE, tohum: 55 });
  oku(sahne, METIN);
});

test('ayna görüntüsü okunur', () => {
  const { boy, resim } = kilimResmi(2);
  const sahne = fotografla(resim, kose(boy), { ...SAHNE, ayna: true, tohum: 66 });
  oku(sahne, METIN);
});

test('kilim olmayan resimde hata "bulunamadi" döner, istisna fırlatmaz', () => {
  // Kilim olmayan düz bir duvar: koyu çerçeve yok.
  const en = SAHNE.en, boy = SAHNE.boy;
  const px = new Uint8ClampedArray(en * boy * 4);
  for (let i = 0; i < px.length; i += 4) {
    const x = (i / 4) % en, y = Math.floor(i / 4 / en);
    px[i] = 150 + (x >> 4); px[i + 1] = 140 + (y >> 5); px[i + 2] = 120; px[i + 3] = 255;
  }
  let r;
  assert.doesNotThrow(() => { r = fotografOku({ en, boy, px }); });
  assert.equal(r.hata, 'bulunamadi');
});

test('kilimin köşesine yakın düz renk lekesi (hücrelerin ~%10u) varken okunur', () => {
  const { boy, resim } = kilimResmi(3);
  // Köşeye en yakın hücrelerin yaklaşık %10'unu düz gri ile boya.
  const adet = Math.round(boy.hucre * 0.1);
  const yakin = boy.sira.slice().sort((p, q) => (p.s + p.k) - (q.s + q.k)).slice(0, adet);
  const { en, px } = resim;
  for (const h of yakin) {
    const { x, y } = hucreKose(h);
    const x0 = x * OLCEK, y0 = y * OLCEK;
    for (let y = y0; y < y0 + HUCRE * OLCEK; y++) {
      for (let x = x0; x < x0 + HUCRE * OLCEK; x++) {
        const i = (y * en + x) * 4;
        px[i] = 128; px[i + 1] = 128; px[i + 2] = 128;
      }
    }
  }
  const sahne = fotografla(resim, kose(boy), { ...SAHNE, tohum: 77 });
  oku(sahne, METIN);
});
