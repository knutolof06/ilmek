// Fotoğrafta kilimi bulma: dış kenardaki koyu halkayı ara, dört köşesini çıkar.
// Halka kendi açık renk kenarlarının arasında kaldığı için duvar ne renk olursa olsun ayrık durur.

const CALISMA = 1400;   // arama çözünürlüğü (uzun kenar, piksel)

/** Alan ortalamalı küçültme ile gri resim. */
export function griYap({ en, boy, px }, enUzun = CALISMA) {
  const k = Math.max(1, Math.max(en, boy) / enUzun);
  const g = Math.max(1, Math.floor(en / k)), y = Math.max(1, Math.floor(boy / k));
  const top = new Float32Array(g * y), say = new Uint16Array(g * y);
  const sx = new Uint32Array(en);
  for (let x = 0; x < en; x++) sx[x] = Math.min(g - 1, Math.floor(x / k));
  for (let j = 0; j < boy; j++) {
    const s = Math.min(y - 1, Math.floor(j / k)) * g;
    for (let i = 0, p = j * en * 4; i < en; i++, p += 4) {
      const h = s + sx[i];
      top[h] += px[p] * 0.3 + px[p + 1] * 0.59 + px[p + 2] * 0.11;
      say[h]++;
    }
  }
  for (let i = 0; i < top.length; i++) top[i] /= say[i] || 1;
  return { en: g, boy: y, v: top, k };
}

function koyuMaske({ en, boy, v }, yaricap, oran) {
  const t = new Float64Array((en + 1) * (boy + 1));
  for (let y = 0; y < boy; y++) {
    let s = 0;
    for (let x = 0; x < en; x++) {
      s += v[y * en + x];
      t[(y + 1) * (en + 1) + x + 1] = t[y * (en + 1) + x + 1] + s;
    }
  }
  const m = new Uint8Array(en * boy);
  for (let y = 0; y < boy; y++) {
    const y0 = Math.max(0, y - yaricap), y1 = Math.min(boy, y + yaricap + 1);
    for (let x = 0; x < en; x++) {
      const x0 = Math.max(0, x - yaricap), x1 = Math.min(en, x + yaricap + 1);
      const top = t[y1 * (en + 1) + x1] - t[y0 * (en + 1) + x1] - t[y1 * (en + 1) + x0] + t[y0 * (en + 1) + x0];
      m[y * en + x] = v[y * en + x] < (top / ((x1 - x0) * (y1 - y0))) * oran ? 1 : 0;
    }
  }
  return m;
}

/** Büyük koyu parçaların dış noktaları (satır ve sütun uçları). */
function parcalar(maske, en, boy) {
  const etiket = new Int32Array(en * boy);
  const yigin = new Int32Array(en * boy);
  const bulunan = [];
  let no = 0;
  for (let b = 0; b < maske.length; b++) {
    if (!maske[b] || etiket[b]) continue;
    no++;
    let n = 0, alan = 0, x0 = en, x1 = 0, y0 = boy, y1 = 0;
    yigin[n++] = b; etiket[b] = no;
    while (n) {
      const p = yigin[--n], x = p % en, y = (p - x) / en;
      alan++;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && maske[p - 1] && !etiket[p - 1]) { etiket[p - 1] = no; yigin[n++] = p - 1; }
      if (x < en - 1 && maske[p + 1] && !etiket[p + 1]) { etiket[p + 1] = no; yigin[n++] = p + 1; }
      if (y > 0 && maske[p - en] && !etiket[p - en]) { etiket[p - en] = no; yigin[n++] = p - en; }
      if (y < boy - 1 && maske[p + en] && !etiket[p + en]) { etiket[p + en] = no; yigin[n++] = p + en; }
    }
    const kutu = (x1 - x0 + 1) * (y1 - y0 + 1);
    if (kutu > en * boy * 0.025 && Math.min(x1 - x0, y1 - y0) > 60) bulunan.push({ no, alan, kutu, x0, x1, y0, y1 });
  }
  bulunan.sort((a, b) => b.kutu - a.kutu);
  return bulunan.slice(0, 8).map((p) => {
    const nokta = [];
    for (let y = p.y0; y <= p.y1; y++) {
      let a = -1, b = -1;
      for (let x = p.x0; x <= p.x1; x++) if (etiket[y * en + x] === p.no) { if (a < 0) a = x; b = x; }
      if (a >= 0) nokta.push([a, y], [b + 1, y], [a, y + 1], [b + 1, y + 1]);
    }
    return { ...p, nokta };
  });
}

const capraz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

function kabuk(nokta) {
  const n = nokta.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const yari = (dizi) => {
    const s = [];
    for (const p of dizi) {
      while (s.length > 1 && capraz(s[s.length - 2], s[s.length - 1], p) <= 0) s.pop();
      s.push(p);
    }
    s.pop();
    return s;
  };
  return [...yari(n), ...yari(n.reverse())];
}

const alanHesap = (p) => Math.abs(p.reduce((t, a, i) => { const b = p[(i + 1) % p.length]; return t + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;

/** Dışbükey kabuğun içine sığan en büyük dörtgen: köşeleri tek tek kaydırarak büyütür. */
function dortgen(k) {
  if (k.length < 4) return null;
  let en = null;
  for (let bas = 0; bas < 4; bas++) {
    let s = [0, 1, 2, 3].map((i) => Math.floor(((i + bas / 4) * k.length) / 4) % k.length);
    for (let tur = 0; tur < 30; tur++) {
      let degisti = false;
      for (let i = 0; i < 4; i++) {
        const a = k[s[(i + 3) % 4]], c = k[s[(i + 1) % 4]];
        let eniyi = s[i], d = Math.abs(capraz(a, c, k[s[i]]));
        for (let j = (s[(i + 3) % 4] + 1) % k.length; j !== s[(i + 1) % 4]; j = (j + 1) % k.length) {
          const e = Math.abs(capraz(a, c, k[j]));
          if (e > d + 1e-6) { d = e; eniyi = j; }
        }
        if (eniyi !== s[i]) { s[i] = eniyi; degisti = true; }
      }
      if (!degisti) break;
    }
    const q = s.map((i) => k[i]), alan = alanHesap(q);
    if (!en || alan > en.alan) en = { q, alan };
  }
  return en.alan / alanHesap(k) > 0.86 ? en : null;
}

function ornekle({ en, boy, v }, x, y) {
  x -= 0.5; y -= 0.5;
  const x0 = Math.max(0, Math.min(en - 2, Math.floor(x))), y0 = Math.max(0, Math.min(boy - 2, Math.floor(y)));
  const fx = Math.max(0, Math.min(1, x - x0)), fy = Math.max(0, Math.min(1, y - y0)), p = y0 * en + x0;
  return (v[p] * (1 - fx) + v[p + 1] * fx) * (1 - fy) + (v[p + en] * (1 - fx) + v[p + en + 1] * fx) * fy;
}

/**
 * Kenarları alt piksel hassasiyetinde yeniden ölçer: her kenar boyunca dıştan içe
 * en sert açık->koyu geçişini bulur, noktalara sağlam bir doğru oturtur.
 */
export function koseInce(gri, q, pencere) {
  const m = [0, 1].map((e) => q.reduce((t, p) => t + p[e], 0) / 4);
  const dogrular = q.map((a, i) => {
    const b = q[(i + 1) % 4];
    const dx = b[0] - a[0], dy = b[1] - a[1], boy = Math.hypot(dx, dy) || 1;
    let nx = -dy / boy, ny = dx / boy;                           // içe bakan dikme
    if ((m[0] - a[0]) * nx + (m[1] - a[1]) * ny < 0) { nx = -nx; ny = -ny; }
    const n = [];
    for (let s = 0; s <= 80; s++) {
      const t = 0.04 + (0.92 * s) / 80, x = a[0] + dx * t, y = a[1] + dy * t;
      let eniyi = 0, yer = 0;
      const deger = [];
      for (let d = -pencere; d <= pencere; d += 0.5) deger.push(ornekle(gri, x + nx * d, y + ny * d));
      const sert = [];
      for (let j = 2; j < deger.length - 2; j++) sert[j] = deger[j - 2] + deger[j - 1] - deger[j + 1] - deger[j + 2];
      for (let j = 2; j < deger.length - 2; j++) {
        // Merkeze yakın geçişler yeğlenir; iç bordürün kenarına kaymasın.
        const puan = sert[j] * (1 - 0.35 * Math.abs(-pencere + j * 0.5) / pencere);
        if (puan > eniyi) { eniyi = puan; yer = j; }
      }
      if (eniyi > 12) {
        const l = sert[yer - 1] ?? sert[yer], r = sert[yer + 1] ?? sert[yer], o = l + r - 2 * sert[yer];
        const d = -pencere + (yer + (o < 0 ? (l - r) / (2 * o) : 0)) * 0.5;
        n.push([x + nx * d, y + ny * d]);
      }
    }
    let secili = n, dogru = { x: a[0], y: a[1], dx: dx / boy, dy: dy / boy };
    if (n.length >= 12) {
      for (let tur = 0; tur < 5; tur++) {
        const ox = secili.reduce((t, p) => t + p[0], 0) / secili.length, oy = secili.reduce((t, p) => t + p[1], 0) / secili.length;
        let xx = 0, yy = 0, xy = 0;
        for (const p of secili) { const u = p[0] - ox, w = p[1] - oy; xx += u * u; yy += w * w; xy += u * w; }
        const aci = 0.5 * Math.atan2(2 * xy, xx - yy);
        dogru = { x: ox, y: oy, dx: Math.cos(aci), dy: Math.sin(aci) };
        const sapma = n.map((p) => Math.abs((p[0] - ox) * dogru.dy - (p[1] - oy) * dogru.dx));
        const esik = Math.max(0.6, sapma.slice().sort((x, y) => x - y)[Math.floor(n.length / 2)] * 2.5);
        const yeni = n.filter((_, j) => sapma[j] <= esik);
        if (yeni.length < 8) break;
        secili = yeni;
      }
    }
    return dogru;
  });
  const kose = q.map((p, i) => {
    const a = dogrular[(i + 3) % 4], b = dogrular[i];
    const det = a.dx * b.dy - a.dy * b.dx;
    if (Math.abs(det) < 0.05) return p;
    const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / det;
    const c = [a.x + a.dx * t, a.y + a.dy * t];
    return Math.hypot(c[0] - p[0], c[1] - p[1]) > pencere * 3 ? p : c;
  });
  return kose;
}

export const KENAR_ADIM = 33;
/**
 * Kumaş dalgalıysa çerçeve düz doğru değildir. Her kenar boyunca gerçek kenarın beklenen
 * yerden ne kadar saptığını ölçer; tek tek en sert geçişi değil, kenar boyunca kesintisiz
 * en güçlü yolu arar (dinamik programlama), böylece bordür desenine atlamaz.
 * @param yer (u, v) birim kare -> özgün piksel
 * @param pencere iki yana aranacak uzaklık, özgün piksel
 * @returns {number[][][]} üst, sağ, alt, sol; her biri KENAR_ADIM adet [dx, dy]
 */
export function kenarOlc(gri, yer, pencere) {
  const M = 24, N = KENAR_ADIM, adim = pencere / gri.k / M;
  const orta = yer(0.5, 0.5);
  return [(t) => yer(t, 0), (t) => yer(1, t), (t) => yer(t, 1), (t) => yer(0, t)].map((kenar) => {
    const a = kenar(0), b = kenar(1), boy = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let nx = -(b[1] - a[1]) / boy, ny = (b[0] - a[0]) / boy;
    if ((orta[0] - a[0]) * nx + (orta[1] - a[1]) * ny < 0) { nx = -nx; ny = -ny; }
    const G = 2 * M + 1, puan = new Float32Array(N * G), iz = new Int16Array(N * G);
    for (let i = 0; i < N; i++) {
      const [x, y] = kenar(Math.min(0.99, Math.max(0.01, i / (N - 1))));
      const v = [];
      for (let j = -2; j < G + 2; j++) v.push(ornekle(gri, x / gri.k + nx * (j - M) * adim, y / gri.k + ny * (j - M) * adim));
      for (let j = 0; j < G; j++) {
        const sert = Math.max(0, Math.min(90, v[j] + v[j + 1] - v[j + 3] - v[j + 4]));
        let en = 0;
        if (i) {
          en = -Infinity;
          for (let k = Math.max(0, j - 4); k <= Math.min(G - 1, j + 4); k++) {
            const p = puan[(i - 1) * G + k] - 4 * Math.abs(k - j);
            if (p > en) { en = p; iz[i * G + j] = k; }
          }
        }
        puan[i * G + j] = en + sert - 0.4 * Math.abs(j - M);
      }
    }
    let j = 0;
    for (let k = 1; k < G; k++) if (puan[(N - 1) * G + k] > puan[(N - 1) * G + j]) j = k;
    const yol = [];
    for (let i = N - 1; i >= 0; i--) { yol[i] = j; j = iz[i * G + j]; }
    return yol.map((_, i) => {
      const s = (yol[Math.max(0, i - 1)] + 2 * yol[i] + yol[Math.min(N - 1, i + 1)]) / 4 - M;
      return [nx * s * adim * gri.k, ny * s * adim * gri.k];
    });
  });
}

/** Aday dörtgenleri (özgün piksel, saat yönünde) buldukça verir; ilki çoğunlukla doğrudur. */
export function* kilimAra(goruntu, gri = griYap(goruntu)) {
  const uzun = Math.max(gri.en, gri.boy);
  const adaylar = [];
  for (const [bolum, oran] of [[28, 0.86], [60, 0.9], [14, 0.8]]) {
    const maske = koyuMaske(gri, Math.max(6, Math.round(uzun / bolum)), oran);
    for (const p of parcalar(maske, gri.en, gri.boy)) {
      const d = dortgen(kabuk(p.nokta));
      if (!d || d.alan < gri.en * gri.boy * 0.02) continue;
      const kenar = d.q.map((a, i) => Math.hypot(a[0] - d.q[(i + 1) % 4][0], a[1] - d.q[(i + 1) % 4][1]));
      if (Math.min(...kenar) < 60 || Math.max(...kenar) / Math.min(...kenar) > 5) continue;
      const q = koseInce(gri, saatYonu(d.q), Math.max(3, Math.min(...kenar) / 60));
      if (adaylar.some((o) => o.every((a, i) => Math.hypot(a[0] - q[i][0], a[1] - q[i][1]) < 4))) continue;
      adaylar.push(q);
      yield q.map(([x, y]) => [x * gri.k, y * gri.k]);
    }
  }
}

/** Sol üste en yakın köşeden başlayıp saat yönünde sıralar. */
export function saatYonu(q) {
  const mx = q.reduce((t, p) => t + p[0], 0) / 4, my = q.reduce((t, p) => t + p[1], 0) / 4;
  const s = q.slice().sort((a, b) => Math.atan2(a[1] - my, a[0] - mx) - Math.atan2(b[1] - my, b[0] - mx));
  const bas = s.reduce((e, p, i) => (p[0] + p[1] < s[e][0] + s[e][1] ? i : e), 0);
  return [0, 1, 2, 3].map((i) => s[(bas + i) % 4]);
}
