// Mektubun sözlerinden göbek motifini seçer. Veri taşımaz, yalnız süstür.

import { MOTIF } from './motifler.js';

// Sıra önceliktir: önce en belirgin konu. Ekler için sözcük BAŞI eşlenir.
const SOZLUK = [
  [MOTIF.KUS, ['özle', 'hasret', 'gurbet', 'uzak', 'haber', 'mektup', 'yolda', 'bekli', 'dön', 'kavuş']],
  [MOTIF.ELI_BELINDE, ['anne', 'babaanne', 'anneanne', 'nine', 'bebe', 'doğum', 'hamile', 'kızım']],
  [MOTIF.BUKAGI, ['sevgili', 'seviyor', 'aşk', 'sevdi', 'birlikte', 'yanında', 'kardeş', 'dost']],
  [MOTIF.TARAK, ['düğün', 'evlen', 'nişan', 'gelin', 'damat']],
  [MOTIF.HAYAT_AGACI, ['dede', 'ömür', 'ömr', 'ağaç', 'rahmet', 'başınız sağ', 'ölüm', 'toprak', 'torun']],
  [MOTIF.KOCBOYNUZU, ['baba', 'güç', 'cesaret', 'asker', 'kork', 'başar', 'gurur', 'sınav']],
  [MOTIF.YILDIZ, ['kutlu', 'mutlu', 'umut', 'yıldız', 'iyi ki', 'nice', 'gece']],
  [MOTIF.BASAK, ['teşekkür', 'emek', 'ekmek', 'sofra', 'bereket', 'yemek', 'öğretmen', 'iş']],
  [MOTIF.GOZ, ['nazar', 'göz', 'geçmiş olsun', 'iyileş', 'hasta']],
  [MOTIF.MUSKA, ['dua', 'allah', 'özür', 'affet', 'söyleyemedi', 'sır']],
  [MOTIF.SUYOLU, ['deniz', 'su ', 'nehir', 'yağmur', 'dere']],
  [MOTIF.KURT_IZI, ['dikkat', 'tehlike', 'koru', 'sakın']],
];

/** @returns {{ motif: number, soz: string | null }} soz: seçimin nedeni olan sözcük */
export function temaBul(metin, muhurlu = false) {
  // Mühürlü mektubun konusu kilimin dışından anlaşılmasın: hepsine kapalı sandık.
  if (muhurlu) return { motif: MOTIF.SANDIK, soz: null };
  const kucuk = ` ${metin.toLocaleLowerCase('tr-TR').replace(/[^\p{L}\d]+/gu, ' ')} `;
  let en = { motif: MOTIF.YILDIZ, soz: null, puan: 0 };
  for (const [motif, kokler] of SOZLUK) {
    let puan = 0, soz = null;
    for (const k of kokler) {
      for (let i = kucuk.indexOf(` ${k}`); i >= 0; i = kucuk.indexOf(` ${k}`, i + 1)) {
        puan++;
        soz ??= k.includes(' ') ? k.trim() : kucuk.slice(i + 1, kucuk.indexOf(' ', i + 1));
      }
    }
    if (puan > en.puan) en = { motif, soz, puan };
  }
  return { motif: en.motif, soz: en.soz };
}
