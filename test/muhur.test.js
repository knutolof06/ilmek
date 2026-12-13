import { test } from 'node:test';
import assert from 'node:assert/strict';
import { muhurle, muhurAc, MUHUR_PAYI } from '../src/cekirdek/muhur.js';

const bayt = (metin) => new TextEncoder().encode(metin);
const metinDe = (b) => new TextDecoder().decode(b);

test('mühürle / aç gidiş-dönüş', async () => {
  const yuk = await muhurle(bayt('Gizli mektup, yalnız sen oku.'), 'çok gizli söz');
  const acik = await muhurAc(yuk, 'çok gizli söz');
  assert.ok(acik, 'doğru sözle açılmalı');
  assert.equal(metinDe(acik), 'Gizli mektup, yalnız sen oku.');
});

test('yanlış söz null döner', async () => {
  const yuk = await muhurle(bayt('sır'), 'doğru söz');
  assert.equal(await muhurAc(yuk, 'yanlış söz'), null);
});

test('aynı girdi iki kez mühürlenince çıktı farklı (yeni tuz)', async () => {
  const a = await muhurle(bayt('aynı metin'), 'söz');
  const b = await muhurle(bayt('aynı metin'), 'söz');
  assert.notDeepEqual(Buffer.from(a), Buffer.from(b));
  assert.equal(metinDe(await muhurAc(a, 'söz')), 'aynı metin');
  assert.equal(metinDe(await muhurAc(b, 'söz')), 'aynı metin');
});

test('tek bayt değişince null döner', async () => {
  const yuk = await muhurle(bayt('bütünlük testi'), 'söz');
  // Tuzun, şifreli metnin ve etiketin her bölgesinden birer bayt boz.
  for (const konum of [0, 4, MUHUR_PAYI, yuk.length - 1, Math.floor(yuk.length / 2)]) {
    const bozuk = yuk.slice();
    bozuk[konum] ^= 0x01;
    assert.equal(await muhurAc(bozuk, 'söz'), null, `konum ${konum} değişince açıldı`);
  }
});

test('kısa yük null döner', async () => {
  assert.equal(await muhurAc(new Uint8Array(MUHUR_PAYI - 1), 'söz'), null);
  assert.equal(await muhurAc(new Uint8Array(0), 'söz'), null);
});

test('boş söz mühürlenmez', async () => {
  await assert.rejects(muhurle(bayt('x'), '   '), /boş/);
});
