import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rsKodla, rsCoz, crc16 } from '../src/cekirdek/rs.js';

// Sabit tohumlu xorshift32 PRNG. Math.random kullanılmaz; testler tekrarlanabilir.
function prng(tohum) {
  let s = (tohum >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s;
  };
}

const ESLIK_BOYUTLARI = [8, 16, 32, 60];

function rastgeleVeri(r, k) {
  const v = new Uint8Array(k);
  for (let i = 0; i < k; i++) v[i] = r() & 0xff;
  return v;
}

function kodewordKur(veri, eslik) {
  const c = new Uint8Array(veri.length + eslik.length);
  c.set(veri, 0);
  c.set(eslik, veri.length);
  return c;
}

// Toplam uzunluk 40..255 aralığında; nEslik'ten büyük olmak zorunda.
function uzunlukSec(r, nEslik) {
  const alt = Math.max(40, nEslik + 1);
  return alt + (r() % (256 - alt));
}

// n konumdan m tanesini rastgele ve farklı seçer, sıralı döndürür.
function konumSec(r, n, m) {
  const a = [...Array(n).keys()];
  for (let i = 0; i < m; i++) {
    const j = i + (r() % (n - i));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, m).sort((x, y) => x - y);
}

// Sıfır olmayan hata değeri: 1..255.
function hataDegeri(r) {
  return 1 + (r() % 255);
}

test('crc16 kontrol değeri "123456789" için 0x29B1', () => {
  const bayt = Uint8Array.from('123456789', (ch) => ch.charCodeAt(0));
  assert.equal(crc16(bayt), 0x29b1);
});

test('rsKodla eşlik uzunluğunu döndürür', () => {
  const r = prng(1);
  for (const nEslik of ESLIK_BOYUTLARI) {
    const veri = rastgeleVeri(r, 20);
    assert.equal(rsKodla(veri, nEslik).length, nEslik);
  }
});

test('hatasız gidiş-dönüş', () => {
  for (const nEslik of ESLIK_BOYUTLARI) {
    const r = prng(100 + nEslik);
    for (let deneme = 0; deneme < 50; deneme++) {
      const n = uzunlukSec(r, nEslik);
      const veri = rastgeleVeri(r, n - nEslik);
      const cw = kodewordKur(veri, rsKodla(veri, nEslik));
      const sonuc = rsCoz(cw, nEslik);
      assert.notEqual(sonuc, null);
      assert.deepEqual(sonuc.veri, veri);
      assert.deepEqual(sonuc.hatalar, []);
    }
  }
});

test('tam kapasitede rastgele hata (t = nEslik/2)', () => {
  for (const nEslik of ESLIK_BOYUTLARI) {
    const r = prng(1000 + nEslik);
    for (let deneme = 0; deneme < 100; deneme++) {
      const n = uzunlukSec(r, nEslik);
      const veri = rastgeleVeri(r, n - nEslik);
      const cw = kodewordKur(veri, rsKodla(veri, nEslik));
      const konum = konumSec(r, n, nEslik >> 1);
      const bozuk = Uint8Array.from(cw);
      for (const p of konum) bozuk[p] ^= hataDegeri(r);
      const sonuc = rsCoz(bozuk, nEslik);
      assert.notEqual(sonuc, null, `nEslik=${nEslik} deneme=${deneme}`);
      assert.deepEqual(sonuc.veri, veri);
      assert.deepEqual(sonuc.hatalar, konum);
    }
  }
});

test('tam kapasitede silinti (s = nEslik)', () => {
  for (const nEslik of ESLIK_BOYUTLARI) {
    const r = prng(2000 + nEslik);
    for (let deneme = 0; deneme < 100; deneme++) {
      const n = uzunlukSec(r, nEslik);
      const veri = rastgeleVeri(r, n - nEslik);
      const cw = kodewordKur(veri, rsKodla(veri, nEslik));
      const silik = konumSec(r, n, nEslik);
      const bozuk = Uint8Array.from(cw);
      // Silinen baytlara rastgele değer yazılır; bazıları tesadüfen doğru kalabilir.
      for (const p of silik) bozuk[p] = r() & 0xff;
      const beklenen = [...Array(n).keys()].filter((p) => bozuk[p] !== cw[p]);
      const sonuc = rsCoz(bozuk, nEslik, silik);
      assert.notEqual(sonuc, null, `nEslik=${nEslik} deneme=${deneme}`);
      assert.deepEqual(sonuc.veri, veri);
      assert.deepEqual(sonuc.hatalar, beklenen);
    }
  }
});

test('karışık hata + silinti (2e + s = nEslik)', () => {
  for (const nEslik of ESLIK_BOYUTLARI) {
    const r = prng(3000 + nEslik);
    for (let deneme = 0; deneme < 100; deneme++) {
      const n = uzunlukSec(r, nEslik);
      const veri = rastgeleVeri(r, n - nEslik);
      const cw = kodewordKur(veri, rsKodla(veri, nEslik));
      const e = r() % ((nEslik >> 1) + 1);
      const s = nEslik - 2 * e;
      const secilen = konumSec(r, n, s + e);
      const silik = secilen.slice(0, s);
      const hataKonum = secilen.slice(s);
      const bozuk = Uint8Array.from(cw);
      for (const p of silik) bozuk[p] = r() & 0xff;
      for (const p of hataKonum) bozuk[p] ^= hataDegeri(r);
      const beklenen = [...Array(n).keys()].filter((p) => bozuk[p] !== cw[p]);
      const sonuc = rsCoz(bozuk, nEslik, silik);
      assert.notEqual(sonuc, null, `nEslik=${nEslik} e=${e} s=${s} deneme=${deneme}`);
      assert.deepEqual(sonuc.veri, veri);
      assert.deepEqual(sonuc.hatalar, beklenen);
    }
  }
});

test('kapasite + 3 hata: null veya farklı veri (sessiz başarı yok)', () => {
  for (const nEslik of ESLIK_BOYUTLARI) {
    const r = prng(4000 + nEslik);
    for (let deneme = 0; deneme < 60; deneme++) {
      const n = uzunlukSec(r, nEslik);
      const veri = rastgeleVeri(r, n - nEslik);
      const cw = kodewordKur(veri, rsKodla(veri, nEslik));
      const konum = konumSec(r, n, (nEslik >> 1) + 3);
      const bozuk = Uint8Array.from(cw);
      for (const p of konum) bozuk[p] ^= hataDegeri(r);
      const sonuc = rsCoz(bozuk, nEslik);
      if (sonuc !== null) {
        assert.notEqual(crc16(sonuc.veri), crc16(veri), `nEslik=${nEslik} deneme=${deneme}`);
      }
    }
  }
});

test('girdi dizisi değiştirilmez', () => {
  const r = prng(5000);
  for (const nEslik of ESLIK_BOYUTLARI) {
    const n = uzunlukSec(r, nEslik);
    const veri = rastgeleVeri(r, n - nEslik);
    const cw = kodewordKur(veri, rsKodla(veri, nEslik));
    const konum = konumSec(r, n, nEslik >> 1);
    const bozuk = Uint8Array.from(cw);
    for (const p of konum) bozuk[p] ^= hataDegeri(r);
    const kopya = Uint8Array.from(bozuk);
    rsCoz(bozuk, nEslik, [0, 1]);
    assert.deepEqual(bozuk, kopya);
  }
});

test('geçersiz girdiler istisna fırlatmadan null döner', () => {
  const r = prng(6000);
  const veri = rastgeleVeri(r, 30);
  const cw = kodewordKur(veri, rsKodla(veri, 8));
  assert.equal(rsCoz(cw, 0), null);
  assert.equal(rsCoz(cw, 8, [-1]), null);
  assert.equal(rsCoz(cw, 8, [cw.length]), null);
  assert.equal(rsCoz(cw, 8, [0, 1, 2, 3, 4, 5, 6, 7, 8]), null);
  assert.equal(rsCoz(cw, 1000), null);
});
