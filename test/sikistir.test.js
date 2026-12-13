import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sikistir, genislet, duzgunle } from '../src/cekirdek/sikistir.js';
import { rastgele } from './boz.js';

const hex = (bayt) => Buffer.from(bayt).toString('hex');

function gidisDonus(metin) {
  const { bayt } = sikistir(metin);
  return genislet(bayt);
}

test('boş metin gidiş-dönüşte korunur', () => {
  assert.equal(gidisDonus(''), '');
});

test('tek harf gidiş-dönüşte korunur', () => {
  assert.equal(gidisDonus('a'), 'a');
  assert.equal(gidisDonus('ğ'), 'ğ');
});

test('Türkçe uzun metin gidiş-dönüşte aynen döner', () => {
  const metin = 'Sevgili anneciğim, nasılsın? Ben çok iyiyim, beni merak etme. Buraya geldiğimden beri '
    + 'havalar soğudu ama evim sıcak. Her akşam yemekten sonra seni düşünüyorum. Çorbanın kokusu hâlâ '
    + 'burnumda. Gözlerinden öperim, selam söyle babama. Ağabeyime de söyle, bana bir yazsın.';
  assert.equal(gidisDonus(metin), metin);
});

test('I, ı, İ, i karışımı gidiş-dönüşte korunur', () => {
  const metin = 'I ı İ i Iıİiİ ıIiİ ılık ıssız İstanbul izmir Ilgaz';
  assert.equal(gidisDonus(metin), metin);
});

test('BÜYÜK HARF metni gidiş-dönüşte korunur', () => {
  const metin = 'BÜYÜK HARF ÇÖĞÜŞİ IİĞÖÇŞÜ ANNE';
  assert.equal(gidisDonus(metin), metin);
});

test('emoji gidiş-dönüşte korunur', () => {
  const metin = 'Merhaba 😊😂🌹 ❤ sevgiler ✨';
  assert.equal(gidisDonus(metin), metin);
});

test('4 baytlık karakterler (𝄞 gibi) gidiş-dönüşte korunur', () => {
  const metin = 'nota 𝄞 ve 𝕏𝕐 karakterleri, sonra 𠀀 CJK';
  assert.equal(gidisDonus(metin), metin);
});

test('\\r\\n satır sonu \\n olarak normalleşir', () => {
  assert.equal(gidisDonus('satır1\r\nsatır2\r\n'), 'satır1\nsatır2\n');
  assert.equal(duzgunle('a\r\nb'), 'a\nb');
});

test('NFD girdi NFC olarak geri döner', () => {
  const nfd = 'é ve ç ve ü';
  const nfc = 'é ve ç ve ü';
  assert.equal(nfd.normalize('NFC'), nfc);
  assert.equal(gidisDonus(nfd), nfc);
});

test('Türkçe 200+ karakterlik mektup 3.3 bit/karakterin altında sıkışır', () => {
  const mektup = 'Sevgili anneciğim, bugün hava çok güzel. Köyde herkes iyi, bağ bahçe yeşerdi; '
    + 'sen de merak etme, ben iyiyim. Yemeklerini özledim, çorbanı içmek isterdim. Her akşam seni '
    + 'düşünüyorum ve şehrin ışıklarına bakıp yolculuğu hayal ediyorum. Mektubu yazarken gözlerim '
    + 'doldu, kusura bakma. Sana ve babama selam söyle, öpüyorum. Kızın.';
  assert.ok(mektup.length >= 200, `mektup en az 200 karakter olmalı, ${mektup.length}`);
  const { bayt } = sikistir(mektup);
  const bitBasina = (bayt.length * 8) / mektup.length;
  assert.ok(bitBasina < 3.3, `bit/karakter ${bitBasina.toFixed(3)} 3.3'ün altında olmalı`);
  assert.equal(genislet(bayt), mektup);
});

test('DONMUŞ BİÇİM: sabit metinlerin sıkıştırılmış hâli değişmemeli', () => {
  // Bu değerler test yazılırken alındı. Bugün dokunan kilim yıllar sonra da okunabilmeli;
  // bu test kırılırsa sıkıştırma biçimi (model, tablo, aritmetik kodlayıcı) bozulmuş demektir.
  // Biçim bilerek değiştirilecekse paket.js içindeki SURUM artırılmalı ve eski biçim saklanmalı.
  const sabit = [
    ['Sevgili anneciğim, nasılsın?', '14e2e925e4cf89'],
    ['Merhaba, I ı İ i', '362b93a766059c2023c3'],
    ['Kızın 😊', '43eb1ffbfe'],
  ];
  for (const [metin, beklenen] of sabit) {
    assert.equal(hex(sikistir(metin).bayt), beklenen, `"${metin}" biçimi değişti`);
  }
});

test('bozuk ve rastgele baytlarda istisna fırlatmaz, sonsuz döngüye girmez', () => {
  const r = rastgele(20260613);
  for (let t = 0; t < 200; t++) {
    const n = Math.floor(r() * 300);
    const bayt = new Uint8Array(n);
    for (let i = 0; i < n; i++) bayt[i] = Math.floor(r() * 256);
    let sonuc;
    assert.doesNotThrow(() => { sonuc = genislet(bayt); }, `dizi ${t} istisna fırlattı`);
    assert.ok(sonuc === null || typeof sonuc === 'string', `dizi ${t} beklenmeyen dönüş`);
  }
});

test('boş bayt dizisi istisna fırlatmaz', () => {
  assert.doesNotThrow(() => genislet(new Uint8Array(0)));
});

test('harita uzunluğu metin.length+1 ve azalmayan', () => {
  const metinler = ['', 'a', 'Merhaba dünya', 'Hi 😊 𝄞 end', 'I ı İ i BÜYÜK', 'ét\r\nü'];
  for (const metin of metinler) {
    const { bayt, harita } = sikistir(metin);
    const norm = duzgunle(metin);
    assert.equal(harita.length, norm.length + 1, `"${metin}" harita uzunluğu`);
    for (let i = 1; i < harita.length; i++) {
      assert.ok(harita[i] >= harita[i - 1], `"${metin}" harita[${i}] azalıyor`);
    }
    assert.ok(harita[harita.length - 1] <= bayt.length, `"${metin}" harita bayt sınırını aşıyor`);
  }
});

test('yazan ve okuyan aynı uzunluk sınırını kullanır: çok tekrarlı mektup da geri gelir', () => {
  for (const m of ['a'.repeat(9000), 'Merhaba '.repeat(1100), '漢'.repeat(4000)]) assert.equal(genislet(sikistir(m).bayt), m);
  assert.throws(() => sikistir('a'.repeat(20000)), RangeError);
});
