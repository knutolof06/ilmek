import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAKAMLAR, OLCU, ezgiYaz, frekans, Saz } from '../src/sahne/ses.js';

const TOL = 1e-9;

// Deterministik örnek satırlar (sabit tohumlu LCG, Math.random kullanılmaz).
function ornekSatirlar(adet, seed = 7) {
  let x = seed;
  const sonraki = () => {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    return x;
  };
  const satirlar = [];
  for (let s = 0; s < adet; s++) {
    const uzunluk = 6 + (sonraki() % 25); // 6..30
    const satir = [];
    for (let j = 0; j < uzunluk; j++) satir.push(sonraki() % 16);
    satirlar.push(satir);
  }
  return satirlar;
}

test('frekans: derece 0 karar frekansidir', () => {
  for (const makam of Object.keys(MAKAMLAR)) {
    assert.equal(frekans(makam, 0, 220), 220);
    assert.equal(frekans(makam, 0, 440), 440);
  }
});

test('frekans: derece 7 iki katina denk gelir', () => {
  for (const makam of Object.keys(MAKAMLAR)) {
    assert.ok(Math.abs(frekans(makam, 7, 220) - 440) < TOL, makam);
    assert.ok(Math.abs(frekans(makam, -7, 220) - 110) < TOL, makam);
  }
});

test('frekans: makam nesnesi de kabul edilir', () => {
  assert.equal(frekans(MAKAMLAR.rast, 0, 220), 220);
});

test('frekans: bilinmeyen makam hata verir', () => {
  assert.throws(() => frekans('yok', 0), RangeError);
});

test('ezgiYaz: ayni girdi ayni ciktiyi verir (deterministik)', () => {
  const satirlar = ornekSatirlar(9);
  assert.deepEqual(ezgiYaz(satirlar, 'huseyni'), ezgiYaz(satirlar, 'huseyni'));
});

test('ezgiYaz: her olcude vurus + sure <= 9', () => {
  const notalar = ezgiYaz(ornekSatirlar(12), 'hicaz');
  assert.ok(notalar.length > 0);
  for (const n of notalar) {
    assert.ok(n.vurus >= 0, `vurus negatif: ${n.vurus}`);
    assert.ok(n.vurus + n.sure <= OLCU + TOL, `olcu tasti: ${n.vurus}+${n.sure}`);
  }
});

test('ezgiYaz: notalar ayni olcude ust uste binmez', () => {
  const notalar = ezgiYaz(ornekSatirlar(12, 99), 'ussak');
  const sirali = [...notalar].sort((a, b) => a.satir - b.satir || a.vurus - b.vurus);
  for (let i = 1; i < sirali.length; i++) {
    const onceki = sirali[i - 1];
    const sonraki = sirali[i];
    if (onceki.satir === sonraki.satir) {
      assert.ok(onceki.vurus + onceki.sure <= sonraki.vurus + TOL, `ortusme satir ${sonraki.satir}`);
    }
  }
});

test('ezgiYaz: derece -1..9 araliginda kalir', () => {
  const notalar = ezgiYaz(ornekSatirlar(20, 3), 'nihavend');
  for (const n of notalar) {
    assert.ok(n.derece >= -1 && n.derece <= 9, `derece disari: ${n.derece}`);
  }
});

test('ezgiYaz: son nota derece 0 ve uzun (sure 3)', () => {
  const notalar = ezgiYaz(ornekSatirlar(10), 'rast');
  const son = notalar[notalar.length - 1];
  assert.equal(son.derece, 0);
  assert.equal(son.sure, 3);
});

test('ezgiYaz: ezgi 5. dereceye yakin baslar', () => {
  const notalar = ezgiYaz(ornekSatirlar(3), 'huseyni');
  assert.ok(notalar[0].derece >= 2 && notalar[0].derece <= 6);
});

test('ezgiYaz: her 4. satirin son notasi 0 veya 4', () => {
  const satirlar = ornekSatirlar(9, 21);
  const notalar = ezgiYaz(satirlar, 'huseyni');
  for (const satirNo of [3, 7]) {
    const satirNotalari = notalar.filter((n) => n.satir === satirNo);
    const sonu = satirNotalari[satirNotalari.length - 1];
    assert.ok(sonu.derece === 0 || sonu.derece === 4, `satir ${satirNo}: ${sonu.derece}`);
  }
});

test('ezgiYaz: sutun gecerli motif indeksi', () => {
  const satirlar = ornekSatirlar(6, 5);
  const notalar = ezgiYaz(satirlar, 'hicaz');
  for (const n of notalar) {
    assert.ok(Number.isInteger(n.sutun), 'sutun tam sayi degil');
    assert.ok(n.sutun >= 0 && n.sutun < satirlar[n.satir].length, `sutun disari: ${n.sutun}`);
  }
});

test('ezgiYaz: siddet 0..1 araliginda', () => {
  for (const n of ezgiYaz(ornekSatirlar(8), 'rast')) {
    assert.ok(n.siddet >= 0 && n.siddet <= 1);
  }
});

test('ezgiYaz: bos girdi bos dizi doner', () => {
  assert.deepEqual(ezgiYaz([], 'huseyni'), []);
  assert.deepEqual(ezgiYaz([[], []], 'huseyni'), []);
});

test('ezgiYaz: bos satirlar cokertmez ve satir numarasi korunur', () => {
  const notalar = ezgiYaz([[], [1, 2, 3, 4, 5, 6], [], [7, 8, 9, 10, 11, 12]], 'ussak');
  assert.ok(notalar.length > 0);
  assert.ok(notalar.every((n) => n.satir === 1 || n.satir === 3));
  assert.equal(notalar[notalar.length - 1].satir, 3);
});

test('ezgiYaz: tum makam anahtarlari calisiyor', () => {
  for (const makam of Object.keys(MAKAMLAR)) {
    const notalar = ezgiYaz(ornekSatirlar(4), makam);
    assert.ok(notalar.length > 0, makam);
    for (const n of notalar) {
      assert.ok(Number.isFinite(frekans(makam, n.derece, 220)), makam);
    }
  }
});

test('ezgiYaz: bilinmeyen makam hata verir', () => {
  assert.throws(() => ezgiYaz([[0, 1, 2, 3, 4, 5]], 'yok'), RangeError);
});

test('Saz: import edilir, AudioContext olusturmaz', () => {
  const saz = new Saz();
  assert.equal(saz.caliyor, false);
  assert.equal(saz.ctx, null);
});
