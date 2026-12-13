// Yıpranma: yanık, güve, çay. İki ilmek katmanı tutar; hem ekranda hem okuyucuda aynı görünür.

export const YANIK_DELIK = 230;

export function hasarYap(kilim) {
  return { leke: new Uint8Array(kilim.G * kilim.Y), yanik: new Uint8Array(kilim.G * kilim.Y), var: false };
}

const daire = ({ G, Y }, x, y, r, fn) => {
  for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(Y - 1, y + r); j++) {
    for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(G - 1, x + r); i++) {
      const d = Math.hypot(i - x, j - y);
      if (d <= r) fn(j * G + i, d / r);
    }
  }
};

export const ARACLAR = {
  yanik: {
    ad: 'Yanık',
    surukle: true,
    uygula(kilim, h, x, y, rast) {
      daire(kilim, x, y, 8.5, (i, d) => {
        const k = 1.28 - d * 0.75 + (rast() - 0.5) * 0.22;
        h.yanik[i] = Math.max(h.yanik[i], k > 0.95 ? 255 : Math.max(0, Math.min(200, (k - 0.5) * 420)));
      });
    },
  },
  guve: {
    ad: 'Güve',
    surukle: true,
    uygula(kilim, h, x, y, rast) {
      for (let n = 0; n < 5; n++) {
        const a = rast() * 6.283, r = 26 * Math.sqrt(rast());
        daire(kilim, x + Math.cos(a) * r, y + Math.sin(a) * r, 1.2 + rast() * 1.9, (i) => { h.yanik[i] = 255; });
      }
    },
  },
  cay: {
    ad: 'Çay',
    surukle: false,
    uygula(kilim, h, x, y, rast) {
      const faz = rast() * 6, R = 34 + rast() * 12;
      daire(kilim, x, y, R * 1.2, (i) => {
        const dx = (i % kilim.G) - x, dy = Math.floor(i / kilim.G) - y, a = Math.atan2(dy, dx);
        const d = Math.hypot(dx, dy) / (R * (1 + 0.08 * Math.sin(a * 3 + faz) + 0.05 * Math.sin(a * 7 - faz)));
        if (d > 1) return;
        // Kuruyan çay kenarda toplanır
        h.leke[i] = Math.min(255, h.leke[i] + 120 + 110 * Math.max(0, (d - 0.84) / 0.16));
      });
    },
  },
};

/** Hasarlı ilmeğin rengi. Gölgelendiricideki formülün aynısı. `duvar`: deliğin arkası. */
export function hasarliRenk(rgb, leke, yanik, duvar, cikti) {
  if (yanik > YANIK_DELIK) { cikti[0] = duvar[0]; cikti[1] = duvar[1]; cikti[2] = duvar[2]; return cikti; }
  const l = (leke / 255) * 0.85, y = Math.min(1, (yanik / 255) * 1.6);
  const CAY = [0.62, 0.43, 0.26], TORTU = [12.75, 6.4, 0], KOMUR = [11, 8, 6];
  for (let k = 0; k < 3; k++) {
    const c = rgb[k] * (1 - l) + (rgb[k] * CAY[k] + TORTU[k]) * l;
    cikti[k] = c * (1 - y) + KOMUR[k] * y;
  }
  return cikti;
}

/** kilimCiz çıktısına hasarı işler. */
export function hasarCiz(resim, kilim, hasar, olcek, ox, oy, duvar) {
  if (!hasar?.var) return resim;
  const c = [0, 0, 0];
  for (let y = 0; y < kilim.Y * olcek; y++) {
    const iy = Math.floor(y / olcek);
    for (let x = 0; x < kilim.G * olcek; x++) {
      const n = iy * kilim.G + Math.floor(x / olcek), l = hasar.leke[n], b = hasar.yanik[n];
      if (!l && !b) continue;
      const p = ((y + oy) * resim.en + x + ox) * 4;
      hasarliRenk([resim.px[p], resim.px[p + 1], resim.px[p + 2]], l, b, duvar, c);
      resim.px[p] = c[0]; resim.px[p + 1] = c[1]; resim.px[p + 2] = c[2];
    }
  }
  return resim;
}
