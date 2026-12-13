import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paketle, paketAc, blokDuzeni } from '../src/cekirdek/paket.js';
import { BOYLAR } from '../src/kilim/yerlesim.js';
import { rastgele } from './boz.js';

// Sabit tohumlu PRNG (boz.js); Math.random kullanılmaz, testler tekrarlanabilir.
function yukUret(uzunluk, tohum) {
  const r = rastgele(tohum);
  const y = new Uint8Array(uzunluk);
  for (let i = 0; i < uzunluk; i++) y[i] = Math.floor(r() * 256);
  return y;
}

// Bir RS bloğunun kod (bayt) indekslerini paketle ile aynı sırada verir.
function blokYerleri(duzen, b) {
  const yer = [];
  for (let i = b; i < duzen.veri; i += duzen.blok) yer.push(i);
  for (let i = 0; i < duzen.eslik; i++) yer.push(duzen.veri + i * duzen.blok + b);
  return yer;
}

// Bayt indeksi i'nin iki motif hücresi (üst ve alt nibble).
const hucrelerOf = (i) => [2 * i, 2 * i + 1];

// Kendi bloğu içinde deterministik olarak `adet` farklı yer seçer.
function secim(yer, adet, tohum) {
  const r = rastgele(tohum);
  const havuz = yer.slice();
  const secilen = [];
  for (let k = 0; k < adet; k++) {
    const j = k + Math.floor(r() * (havuz.length - k));
    [havuz[k], havuz[j]] = [havuz[j], havuz[k]];
    secilen.push(havuz[k]);
  }
  return secilen;
}

test('her BOYLAR öğesi için gidiş-dönüş (tam kapasite yük)', () => {
  for (const boy of BOYLAR) {
    const d = blokDuzeni(boy.hucre);
    const yuk = yukUret(d.yukSiniri, boy.no + 1);
    const { motifler } = paketle(yuk, boy.hucre);
    const acik = paketAc(motifler);
    assert.ok(acik, `${boy.ad}: açılamadı`);
    assert.deepEqual(Buffer.from(acik.yuk), Buffer.from(yuk), `${boy.ad}: yük bozuk`);
  }
});

test('her BOYLAR öğesi için gidiş-dönüş (kısa yük)', () => {
  for (const boy of BOYLAR) {
    const yuk = new Uint8Array([7, 0, 255, 42]);
    const { motifler } = paketle(yuk, boy.hucre);
    const acik = paketAc(motifler);
    assert.ok(acik, `${boy.ad}: açılamadı`);
    assert.deepEqual(Array.from(acik.yuk), Array.from(yuk));
  }
});

test('varsayılan paketlemede onarılan tam olarak [kusur] olur', () => {
  for (const boy of BOYLAR) {
    const yuk = yukUret(20, 100 + boy.no);
    const { motifler, kusur } = paketle(yuk, boy.hucre);
    const acik = paketAc(motifler);
    assert.ok(acik, `${boy.ad}: açılamadı`);
    assert.deepEqual(acik.onarilan, [kusur], `${boy.ad}: onarılan kusurla eşleşmiyor`);
    assert.equal(acik.kusur, kusur, `${boy.ad}: okuyucu kusur yerini bulamadı`);
  }
});

test('kusurlu:false ise onarılan boş', () => {
  for (const boy of BOYLAR) {
    const { motifler } = paketle(yukUret(15, 200 + boy.no), boy.hucre, { kusurlu: false });
    const acik = paketAc(motifler);
    assert.ok(acik, `${boy.ad}: açılamadı`);
    assert.deepEqual(acik.onarilan, []);
  }
});

test('her blokta eşliğin yarısı kadar bayt bozulunca hâlâ açılır', () => {
  for (const boy of BOYLAR) {
    const d = blokDuzeni(boy.hucre);
    const yuk = yukUret(d.yukSiniri, 300 + boy.no);
    const { motifler } = paketle(yuk, boy.hucre, { kusurlu: false });
    const bozulan = motifler.slice();
    for (let b = 0; b < d.blok; b++) {
      for (const i of secim(blokYerleri(d, b), Math.floor(d.eslik / 2), 900 + b * 31 + boy.no)) {
        for (const h of hucrelerOf(i)) bozulan[h] = (bozulan[h] + 5) & 15;
      }
    }
    const acik = paketAc(bozulan);
    assert.ok(acik, `${boy.ad}: eşliğin yarısı kadar hatayla açılamadı`);
    assert.deepEqual(Buffer.from(acik.yuk), Buffer.from(yuk), `${boy.ad}: yük bozuk çıktı`);
  }
});

test('her blokta (eşlik-4) silinti (motif=255) ile açılır', () => {
  // Silinti, hatadan iki kat ucuzdur; bu yüzden hata sayısının kabaca iki katı silinti taşınır.
  // Üst sınır blok başına eşlik-4: bunun üstü RS'nin denetim payını yer.
  for (const boy of BOYLAR) {
    const d = blokDuzeni(boy.hucre);
    const yuk = yukUret(d.yukSiniri, 400 + boy.no);
    const { motifler } = paketle(yuk, boy.hucre, { kusurlu: false });
    const silik = motifler.slice();
    for (let b = 0; b < d.blok; b++) {
      for (const i of secim(blokYerleri(d, b), d.eslik - 4, 1300 + b * 17 + boy.no)) {
        for (const h of hucrelerOf(i)) silik[h] = 255;
      }
    }
    const acik = paketAc(silik);
    assert.ok(acik, `${boy.ad}: silintiyle açılamadı`);
    assert.deepEqual(Buffer.from(acik.yuk), Buffer.from(yuk), `${boy.ad}: silintili yük bozuk`);
  }
});

test('aşırı hasarda null döner', () => {
  for (const boy of BOYLAR) {
    const d = blokDuzeni(boy.hucre);
    const yuk = yukUret(d.yukSiniri, 500 + boy.no);
    const { motifler } = paketle(yuk, boy.hucre, { kusurlu: false });
    const bozuk = motifler.slice();
    // Her bloğun her veri baytını boz: kapasitenin çok ötesinde.
    for (let b = 0; b < d.blok; b++) {
      for (let i = b; i < d.veri; i += d.blok) {
        for (const h of hucrelerOf(i)) bozuk[h] = (bozuk[h] + 9) & 15;
      }
    }
    assert.equal(paketAc(bozuk), null, `${boy.ad}: aşırı hasar null dönmedi`);
  }
});

test('sığmayan yük RangeError fırlatır', () => {
  for (const boy of BOYLAR) {
    const d = blokDuzeni(boy.hucre);
    assert.throws(() => paketle(new Uint8Array(d.yukSiniri + 1), boy.hucre), RangeError, boy.ad);
  }
  assert.throws(() => paketle(new Uint8Array(0x1000), 1120), RangeError, '0xfff üstü');
});

test('mühür biti korunur', () => {
  const boy = BOYLAR[1];
  const yuk = yukUret(10, 600);
  const muhurlu = paketAc(paketle(yuk, boy.hucre, { muhurlu: true }).motifler);
  const acik = paketAc(paketle(yuk, boy.hucre).motifler);
  assert.equal(muhurlu.muhurlu, true);
  assert.equal(acik.muhurlu, false);
  assert.deepEqual(Buffer.from(muhurlu.yuk), Buffer.from(yuk));
});

test('blokDuzeni: her blokta bayt uzunluğu (veri + eşlik) en çok 255', () => {
  for (const boy of BOYLAR) {
    const d = blokDuzeni(boy.hucre);
    const enUzun = Math.ceil(d.veri / d.blok) + d.eslik;
    assert.ok(enUzun <= 255, `${boy.ad}: blok uzunluğu ${enUzun}`);
    assert.ok(d.eslik >= 1, `${boy.ad}: eşlik sıfır`);
  }
});
