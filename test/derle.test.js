import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { derle } from '../derle.mjs';

test('derleme tek dosya, dış modülsüz ve sözdizimi geçerli', () => {
  const html = derle();
  assert.match(html, /^<!DOCTYPE html>/);
  assert.ok(!html.includes('src="uygulama.js"') && !html.includes('href="stil.css"'));
  const betik = html.match(/<script>\n([\s\S]*)\n<\/script>/)[1];
  assert.doesNotThrow(() => new vm.Script(betik));
  assert.doesNotMatch(betik, /^\s*(import|export)\s/m);
});

test('derlenmiş çekirdek, kaynakla aynı sonucu verir', async () => {
  const { sikistir } = await import('../src/cekirdek/sikistir.js');
  const betik = derle().match(/<script>\n([\s\S]*)\n<\/script>/)[1];
  // Arayüz modülü DOM ister; yalnız ondan öncekiler çalıştırılır.
  const cekirdek = `${betik.slice(0, betik.indexOf('// uygulama.js'))}\nsonuc = M['cekirdek/sikistir.js'].sikistir('Selam, nasılsın?').bayt; }`;
  const ortam = { sonuc: null, matchMedia: () => ({}) };
  vm.runInNewContext(cekirdek, ortam);
  assert.deepEqual([...ortam.sonuc], [...sikistir('Selam, nasılsın?').bayt]);
});
