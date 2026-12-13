import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MOTIFLER, MOTIF_BOY } from '../src/kilim/motifler.js';
import { BOYLAR, HALKA, KENAR, kilimKur } from '../src/kilim/yerlesim.js';
import { BOYALAR } from '../src/kilim/boyalar.js';
import { yaziDoku } from '../src/kilim/harfler.js';
import { rastgele } from './boz.js';

const MOTIF_DOSYA = fileURLToPath(new URL('../src/kilim/motifler.js', import.meta.url));

// Motif sayısı ve boyutu: 16 motif, her biri 11x11.
test('16 motif, her biri 11x11', () => {
  assert.equal(MOTIFLER.length, 16);
  assert.equal(MOTIF_BOY, 11);
  for (const m of MOTIFLER) {
    assert.equal(m.katman.length, MOTIF_BOY * MOTIF_BOY, `${m.ad}: katman boyu`);
  }
  // Kaynakta her desen satırı 11 karakter olmalı; yanlış uzunluk sessizce 0 ile dolardı.
  const satirlar = readFileSync(MOTIF_DOSYA, 'utf8').match(/^\s+'([.#o]+)',$/gm) ?? [];
  assert.equal(satirlar.length, 16 * MOTIF_BOY, 'desen satırı sayısı');
  for (const s of satirlar) {
    const icerik = s.trim().slice(1, -2);
    assert.equal(icerik.length, MOTIF_BOY, `satır uzunluğu: ${icerik}`);
  }
});

// Okuyucu şablonla eşleştirir; benek (2) hesaba girmez, bu yüzden korelasyon da onu dışlar.
test('16 motif birbirinden ayrışık: kutupsuz korelasyon karesi < 0.4', () => {
  // Ortak maske: hiçbir motifte benek (2) olmayan hücreler. Tüm vektörler aynı boyda olur.
  const maske = [];
  for (let i = 0; i < MOTIF_BOY * MOTIF_BOY; i++) {
    if (MOTIFLER.every(({ katman }) => katman[i] !== 2)) maske.push(i);
  }
  const ortala = (v) => {
    const n = v.length, o = v.reduce((s, x) => s + x, 0) / n;
    return v.map((x) => x - o);
  };
  const merkezli = MOTIFLER.map(({ katman }) => ortala(maske.map((i) => katman[i])));
  const uzunluk = maske.length;
  for (let i = 0; i < 16; i++) {
    for (let j = i + 1; j < 16; j++) {
      let p = 0, a = 0, b = 0;
      for (let k = 0; k < uzunluk; k++) {
        p += merkezli[i][k] * merkezli[j][k];
        a += merkezli[i][k] ** 2;
        b += merkezli[j][k] ** 2;
      }
      const r2 = (p * p) / (a * b);
      assert.ok(r2 < 0.4, `${MOTIFLER[i].ad} ~ ${MOTIFLER[j].ad}: r² = ${r2.toFixed(3)}`);
    }
  }
});

// Her boy x her boya için kilim, renk numarası boya.renkler dizisinin içinde kalmalı.
test('kilimKur: her renk numarası boya.renkler içinde (bütün boyalar x bütün boylar)', () => {
  const r = rastgele(42);
  for (const boya of Object.values(BOYALAR)) {
    for (const boy of BOYLAR) {
      const motifler = Uint8Array.from({ length: boy.hucre }, () => Math.floor(r() * 16));
      const kilim = kilimKur({
        boy, motifler, boya, tema: boy.no % 16, ustYazi: 'ANNEYE', altYazi: 'KIZI 2026', bordur: boy.no % 3,
      });
      assert.equal(kilim.harita.length, kilim.G * kilim.Y, `${boya.ad}/${boy.ad}: harita boyu`);
      const enBuyuk = boya.renkler.length;
      for (const c of kilim.harita) {
        if (c >= enBuyuk) assert.fail(`${boya.ad}/${boy.ad}: renk ${c}, renk sayısı ${enBuyuk}`);
      }
    }
  }
});

// Halkalardaki zemin ile motif, okunabilirlik için yeterince farklı parlak olmalı.
test('bütün boyalar: halkalarda zemin ile motif parlaklık farkı en az 45', () => {
  const parlaklik = ([R, G, B]) => 0.3 * R + 0.59 * G + 0.11 * B;
  for (const boya of Object.values(BOYALAR)) {
    boya.halkalar.forEach(([zemin, motif], n) => {
      const fark = Math.abs(parlaklik(boya.renkler[zemin].rgb) - parlaklik(boya.renkler[motif].rgb));
      assert.ok(fark >= 45, `${boya.ad} halka ${n}: fark ${fark.toFixed(1)}`);
    });
  }
});

// Dış koyu halka (HALKA.dis .. dis+kalin) hiçbir yerde kesilmemeli.
test('bordürün dış koyu halkası kesintisiz', () => {
  const r = rastgele(7);
  for (const boy of BOYLAR) {
    for (const boya of Object.values(BOYALAR)) {
      const motifler = Uint8Array.from({ length: boy.hucre }, () => Math.floor(r() * 16));
      const { G, Y, harita } = kilimKur({ boy, motifler, boya, bordur: 1 });
      const dis = HALKA.dis, son = HALKA.dis + HALKA.kalin;
      let sayi = 0;
      for (let y = 0; y < Y; y++) {
        for (let x = 0; x < G; x++) {
          const d = Math.min(x, G - 1 - x, y, Y - 1 - y);
          if (d < dis || d >= son) continue;
          sayi++;
          assert.equal(harita[y * G + x], 0, `${boya.ad}/${boy.ad}: halka (${x},${y}) kesik`);
        }
      }
      assert.ok(sayi > 0 && KENAR > son, 'halka alanı tanımlı olmalı');
    }
  }
});

test('yaziDoku Türkçe harfleri atmaz', () => {
  for (const harf of 'ÇĞİÖŞÜçğıiöşüÂâ') {
    const { genislik, noktalar } = yaziDoku(harf, 50);
    assert.ok(genislik > 0, `"${harf}" çizilmedi`);
    assert.ok(noktalar.length > 0, `"${harf}" nokta üretmedi`);
  }
  // "ı" ve "i" farklı harfler: I/İ ayrımı korunmalı.
  const ilk = yaziDoku('ı', 50).noktalar.map((p) => p.join(',')).join(';');
  const ikinci = yaziDoku('i', 50).noktalar.map((p) => p.join(',')).join(';');
  assert.notEqual(ilk, ikinci, 'ı ve i aynı çizildi');
});

test('yaziDoku genişliği aşmaz', () => {
  const uzun = 'ÇOK UZUN BİR ANNE MEKTUBU ÇÖĞÜŞİ ve daha da uzun bir yazı';
  for (const sinir of [30, 60, 100]) {
    const { genislik, noktalar } = yaziDoku(uzun, sinir);
    assert.ok(genislik <= sinir, `sınır ${sinir}, genişlik ${genislik}`);
    for (const [x] of noktalar) assert.ok(x < sinir, `nokta x=${x} sınırı ${sinir} aştı`);
  }
});
