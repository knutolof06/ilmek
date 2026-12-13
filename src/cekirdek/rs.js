// GF(256) üzerinde Reed-Solomon kodlama/çözme ve CRC-16/CCITT-FALSE.
// Saf JS: Node'a özgü API yok, hem tarayıcıda hem Node'da çalışır.

// İlkel polinom x^8+x^4+x^3+x^2+1 (0x11d), üreteç 2.
const ILKEL_POLINOM = 0x11d;

// EXP iki periyot uzunluğunda: log toplamı mod 255 almadan doğrudan indekslenir.
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(function tablolariKur() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= ILKEL_POLINOM;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

function gfCarp(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

function gfBol(a, b) {
  // b sıfır olmamalı; çağıranlar bunu garanti eder.
  if (a === 0) return 0;
  return EXP[(LOG[a] - LOG[b] + 255) % 255];
}

// Katsayılar yüksek dereceden düşüğe (indeks 0 en yüksek) veya tersi
// yönde olabilir; konvolüsyon iki yönde de aynı sonucu verir.
function polinomCarp(a, b) {
  const r = new Uint8Array(a.length + b.length - 1);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === 0) continue;
    for (let j = 0; j < b.length; j++) r[i + j] ^= gfCarp(a[i], b[j]);
  }
  return r;
}

// Horner. p düşük dereceden yüksek dereceye (p[i] = x^i katsayısı).
function polinomDegerle(p, x) {
  let s = 0;
  for (let i = p.length - 1; i >= 0; i--) s = gfCarp(s, x) ^ p[i];
  return s;
}

// Üreteç polinomu g(x) = prod (x - alpha^i), i = 0..nEslik-1 (fcr=0).
// Yüksek dereceden düşüğe; g[0] = 1. Aynı nEslik için bir kez hesaplanır.
const ureteçOnbellek = new Map();
function ureteç(nEslik) {
  let g = ureteçOnbellek.get(nEslik);
  if (!g) {
    g = [1];
    for (let i = 0; i < nEslik; i++) g = polinomCarp(g, [1, EXP[i]]);
    ureteçOnbellek.set(nEslik, g);
  }
  return g;
}

function nEslikGecerli(nEslik) {
  return Number.isInteger(nEslik) && nEslik >= 1 && nEslik <= 254;
}

// Kodeword'ü yüksek dereceden başlayarak Horner ile değerlendirir.
// S_i = c(alpha^i). Hepsi sıfırsa kodeword geçerlidir.
function sendromlar(c, nEslik) {
  const S = new Uint8Array(nEslik);
  for (let i = 0; i < nEslik; i++) {
    const x = EXP[i];
    let s = 0;
    for (let j = 0; j < c.length; j++) s = gfCarp(s, x) ^ c[j];
    S[i] = s;
  }
  return S;
}

// Berlekamp-Massey. s düşük indeksten yükseğe sendrom dizisi.
// Dönüş: Lambda (düşük dereceden) ve hata sayısı L.
function berlekampMassey(s) {
  let C = [1];
  let B = [1];
  let L = 0;
  let m = 1;
  let b = 1;
  for (let i = 0; i < s.length; i++) {
    let d = s[i];
    for (let j = 1; j <= L; j++) d ^= gfCarp(C[j] ?? 0, s[i - j]);
    if (d === 0) {
      m++;
      continue;
    }
    const katsayi = gfCarp(d, gfBol(1, b));
    const eski = C.slice();
    while (C.length < B.length + m) C.push(0);
    for (let k = 0; k < B.length; k++) C[k + m] ^= gfCarp(katsayi, B[k]);
    if (2 * L <= i) {
      L = i + 1 - L;
      B = eski;
      b = d;
      m = 1;
    } else {
      m++;
    }
  }
  while (C.length < L + 1) C.push(0);
  return { lambda: C.slice(0, L + 1), L };
}

/**
 * Sistematik RS kodlama. Yalnız eşlik baytlarını döndürür.
 * Kodeword = [veri..., eşlik...]; indeks 0 en yüksek dereceli katsayı.
 */
export function rsKodla(veri, nEslik) {
  if (!nEslikGecerli(nEslik)) throw new RangeError('nEslik 1..254 aralığında olmalı');
  if (veri.length + nEslik > 255) throw new RangeError('veri + eşlik en fazla 255 bayt olabilir');

  const g = ureteç(nEslik);
  // Bölme (LFSR): r[j] kalanın x^(nEslik-1-j) katsayısı.
  const r = new Uint8Array(nEslik);
  for (let i = 0; i < veri.length; i++) {
    const geri = veri[i] ^ r[0];
    r.copyWithin(0, 1);
    r[nEslik - 1] = 0;
    if (geri !== 0) {
      for (let j = 0; j < nEslik; j++) r[j] ^= gfCarp(g[j + 1], geri);
    }
  }
  return r;
}

/**
 * Hata + silinti çözümü. Girdi değiştirilmez.
 * Başarıda { veri, hatalar }, aksi halde null. İstisna fırlatmaz.
 */
export function rsCoz(kod, nEslik, silik = []) {
  try {
    return cozIc(kod, nEslik, silik);
  } catch {
    return null;
  }
}

function cozIc(kod, nEslik, silik) {
  const n = kod.length;
  if (!nEslikGecerli(nEslik) || n > 255 || nEslik >= n) return null;
  const k = n - nEslik;

  const konumlar = [...new Set(silik)];
  if (konumlar.length > nEslik) return null;
  for (const p of konumlar) {
    if (!Number.isInteger(p) || p < 0 || p >= n) return null;
  }

  const c = Uint8Array.from(kod);
  const S = sendromlar(c, nEslik);
  if (S.every((v) => v === 0)) return { veri: c.slice(0, k), hatalar: [] };

  // Silinti konumlarının yer belirteci: Gamma(x) = prod (1 + X_p x).
  // Konum j'nin kuvveti p = n-1-j, yani X = alpha^p.
  let gamma = [1];
  for (const p of konumlar) gamma = polinomCarp(gamma, [1, EXP[n - 1 - p]]);
  const e = konumlar.length;

  // Forney sendromları: silintiler S'den çıkarılır, kalan sendromlarla BM çalışır.
  const T = polinomCarp(S, gamma).slice(0, nEslik);
  const { lambda: lambdaHata, L } = berlekampMassey(T.slice(e));
  if (e + L > nEslik) return null;

  // Birleşik yer belirteci Lambda = Lambda_hata * Gamma.
  const lambdaHam = polinomCarp(lambdaHata, gamma);
  let D = lambdaHam.length - 1;
  while (D > 0 && lambdaHam[D] === 0) D--;
  const lambda = lambdaHam.slice(0, D + 1);

  // Forney için Omega = S * Lambda mod x^nEslik ve Lambda'.
  // Karakteristik 2'de türev: yalnız tek dereceli terimler kalır.
  const omega = polinomCarp(S, lambda).slice(0, nEslik);
  const turev = new Uint8Array(Math.max(lambda.length - 1, 1));
  for (let i = 1; i < lambda.length; i += 2) turev[i - 1] = lambda[i];

  // Chien araması: tüm n konumda kök ara.
  const kokler = [];
  for (let j = 0; j < n; j++) {
    const p = n - 1 - j;
    const xi = EXP[(255 - p) % 255]; // alpha^(-p)
    if (polinomDegerle(lambda, xi) === 0) kokler.push({ j, p, xi });
  }
  if (kokler.length !== D) return null;

  // Forney hata değerleri. fcr=0 için e_k = X_k * Omega(X_k^-1) / Lambda'(X_k^-1).
  const hatalar = [];
  for (const { j, p, xi } of kokler) {
    const payda = polinomDegerle(turev, xi);
    if (payda === 0) return null;
    const deger = gfCarp(EXP[p], gfBol(polinomDegerle(omega, xi), payda));
    if (deger !== 0) {
      c[j] ^= deger;
      hatalar.push(j);
    }
  }

  // Düzeltme sonrası sendrom kontrolü: kapasite aşımında yanlış kodeword yakalanır.
  if (sendromlar(c, nEslik).some((v) => v !== 0)) return null;
  return { veri: c.slice(0, k), hatalar };
}

/**
 * CRC-16/CCITT-FALSE: poly 0x1021, init 0xFFFF, yansıma yok, xorout 0.
 * Kontrol değeri: "123456789" -> 0x29B1.
 */
export function crc16(bayt) {
  let crc = 0xffff;
  for (let i = 0; i < bayt.length; i++) {
    crc ^= bayt[i] << 8;
    for (let k = 0; k < 8; k++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}
