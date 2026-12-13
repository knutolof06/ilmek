// Desen kâğıdı: kilimi gerçekten dokumak ya da kanaviçe işlemek isteyene kareli çizelge.

import { abras } from './cizim.js';

/** Renk başına ilmek sayısı, çoktan aza. */
export function iplikListesi({ harita, boya }) {
  const say = new Array(boya.renkler.length).fill(0);
  for (const r of harita) say[r]++;
  return say.map((adet, no) => ({ no, adet, ...boya.renkler[no] })).filter((r) => r.adet).sort((a, b) => b.adet - a.adet);
}

/** @param {HTMLCanvasElement} tuval */
export function desenCiz(tuval, kilim, baslik) {
  const { G, Y, harita, boya } = kilim;
  // Telefonlarda tuval alanı ~16 milyon pikselle sınırlı.
  const k = Math.max(4, Math.min(9, Math.floor(Math.sqrt(15e6 / ((G + 10) * (Y + 60))))));
  const sol = 6 * k, ust = 14 * k, alt = 34 * k;
  tuval.width = G * k + 2 * sol;
  tuval.height = Y * k + ust + alt;
  const c = tuval.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, tuval.width, tuval.height);
  const yazi = (b) => `${b * k}px "Alegreya Sans", "Segoe UI", sans-serif`;
  c.fillStyle = '#161616';
  c.textBaseline = 'middle';
  c.font = `700 ${yazi(5)}`;
  c.fillText(baslik, sol, 5 * k);

  for (let y = 0; y < Y; y++) {
    for (let x = 0; x < G; x++) {
      const r = harita[y * G + x], [a, b, d] = boya.renkler[r].rgb;
      c.fillStyle = `rgb(${a} ${b} ${d})`;
      c.fillRect(sol + x * k, ust + y * k, k, k);
    }
  }
  const cizgi = (adim, renk, kalin) => {
    c.beginPath();
    for (let x = 0; x <= G; x += adim) { c.moveTo(sol + x * k, ust); c.lineTo(sol + x * k, ust + Y * k); }
    // Satırlar dokumaya başlanan alt kenardan sayılır.
    for (let y = 0; y <= Y; y += adim) { c.moveTo(sol, ust + (Y - y) * k); c.lineTo(sol + G * k, ust + (Y - y) * k); }
    c.strokeStyle = renk; c.lineWidth = kalin; c.stroke();
  };
  cizgi(1, 'rgba(128,128,128,.38)', Math.max(0.5, k / 14));
  cizgi(10, 'rgba(0,0,0,.75)', Math.max(1, k / 7));

  c.fillStyle = '#161616';
  c.font = yazi(2.4);
  c.textAlign = 'center';
  for (let x = 10; x <= G; x += 10) c.fillText(x, sol + x * k, ust - 2 * k);
  c.textAlign = 'right';
  for (let y = 10; y <= Y; y += 10) c.fillText(y, sol - k, ust + (Y - y) * k);
  c.textAlign = 'left';

  const liste = iplikListesi(kilim);
  const sutun = (G * k) / Math.ceil(liste.length / 2);
  liste.forEach((r, i) => {
    const x = sol + Math.floor(i / 2) * sutun, y = ust + (Y + 9 + (i % 2) * 8) * k;
    c.fillStyle = `rgb(${r.rgb.join(' ')})`;
    c.fillRect(x, y - 2.5 * k, 5 * k, 5 * k);
    c.strokeStyle = '#161616'; c.lineWidth = 1;
    c.strokeRect(x, y - 2.5 * k, 5 * k, 5 * k);
    c.fillStyle = '#161616';
    c.font = `700 ${yazi(2.9)}`;
    c.fillText(r.ad, x + 6.5 * k, y - 1.3 * k);
    c.font = yazi(2.6);
    c.fillText(`${r.adet.toLocaleString('tr-TR')} ilmek, ${r.boya}`, x + 6.5 * k, y + 1.7 * k);
  });
  c.font = yazi(2.7);
  const cm = (n, sik) => Math.round((n / sik) * 10);
  c.fillText(
    `${G} × ${Y} ilmek. Dokuma (10 cm'de 40 ilmek): ${cm(G, 40)} × ${cm(Y, 40)} cm. Kanaviçe (10 cm'de 55 kare): ${cm(G, 55)} × ${cm(Y, 55)} cm. Alttan başla.`,
    sol, ust + (Y + 27) * k,
  );
  return liste;
}

/** Tek motiflik dokuma örneği (sözlük ve küçük gösterimler). */
export function motifCiz(tuval, katman, boy, [zemin, motif, benek], renkler, olcek) {
  const pay = 2, n = boy + 2 * pay;
  tuval.width = tuval.height = n * olcek;
  const c = tuval.getContext('2d');
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const mx = x - pay, my = y - pay;
      const k = mx >= 0 && my >= 0 && mx < boy && my < boy ? katman[my * boy + mx] : 0;
      const r = k === 1 ? motif : k === 2 ? benek : zemin, i = abras(y * 3, r);
      const [a, b, d] = renkler[r].rgb;
      for (let s = 0; s < 3; s++) {
        const g = i * (s === 1 ? 1.05 : 0.9);
        c.fillStyle = `rgb(${a * g} ${b * g} ${d * g})`;
        c.fillRect(x * olcek, y * olcek + (s * olcek) / 3, olcek, olcek / 3 + 0.5);
      }
    }
  }
}
