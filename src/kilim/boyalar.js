// Boyahane: yöre yöre renk düzenleri. Renk veri taşımaz; istediğin gibi değiştirebilirsin.
//
// `renkler` sırası sabit bir rol listesidir: 0 koyu kontur, 1 açık yün, 2.. yörenin renkleri.
// `halkalar`: göbekten dışa yayılan halkaların [zemin, motif, benek] üçlüleri. Zemin ile motif
// arasında açık-koyu farkı olmalı; kilim siyah beyaz basıldığında da okunabilsin.

const r = (ad, boya, onalti) => ({
  ad, boya, rgb: [1, 3, 5].map((i) => parseInt(onalti.slice(i, i + 2), 16)),
});

export const BOYALAR = {
  konya: {
    ad: 'Konya',
    not: 'Kökboya kırmızısı, çivit ve cehri sarısı',
    renkler: [
      r('Kara kahve', 'ceviz kabuğu', '#2a1a16'),
      r('Ham yün', 'boyasız', '#f1e6cd'),
      r('Kırmızı', 'kökboya', '#b3221f'),
      r('Çivit', 'çivit otu', '#22356f'),
      r('Sarı', 'cehri', '#e0a52c'),
      r('Yeşil', 'cehri üstüne çivit', '#3f6b4a'),
      r('Turuncu', 'soğan kabuğu', '#d2662a'),
    ],
    halkalar: [[2, 1, 4], [3, 4, 1], [1, 2, 3], [5, 1, 4], [2, 4, 1], [0, 6, 1], [4, 3, 2]],
    kose: 0, zemin: 2, bordur: [1, 2, 3], kusak: [3, 1, 4], gobek: [0, 4, 1, 2, 1, 4], makam: 'huseyni',
  },
  yagcibedir: {
    ad: 'Yağcıbedir',
    not: 'Balıkesir yöresi: gece laciverdi, kırmızı, beyaz',
    renkler: [
      r('Gece laciverdi', 'çivit, defalarca', '#141d3d'),
      r('Beyaz yün', 'boyasız', '#f3eee2'),
      r('Kırmızı', 'kökboya', '#a81d27'),
      r('Lacivert', 'çivit otu', '#263a78'),
      r('Açık çivit', 'çivit, tek banyo', '#7f9ccb'),
      r('Vişne', 'kökboya, demir şapı', '#5e1323'),
    ],
    halkalar: [[3, 1, 2], [2, 1, 3], [0, 4, 1], [1, 3, 2], [5, 1, 4], [4, 0, 2]],
    kose: 0, zemin: 3, bordur: [2, 1, 0], kusak: [0, 1, 2], gobek: [0, 2, 1, 3, 1, 2], makam: 'hicaz',
  },
  milas: {
    ad: 'Milas',
    not: 'Muğla yöresi: buğday sarısı, kiremit, zeytin',
    renkler: [
      r('Toprak', 'palamut', '#3a241a'),
      r('Ham yün', 'boyasız', '#f4e8c8'),
      r('Kiremit', 'kökboya, kısa banyo', '#a5452f'),
      r('Buğday', 'muhabbet çiçeği', '#e3b653'),
      r('Zeytin', 'muhabbet çiçeği üstüne çivit', '#6b6f35'),
      r('Gül kurusu', 'ikinci kökboya', '#cf8d78'),
      r('Petrol', 'çivit', '#2b5560'),
    ],
    halkalar: [[3, 2, 6], [2, 1, 3], [1, 4, 2], [4, 3, 1], [5, 0, 1], [6, 1, 3], [0, 3, 1]],
    kose: 0, zemin: 3, bordur: [3, 2, 6], kusak: [2, 1, 3], gobek: [0, 2, 1, 6, 3, 1], makam: 'rast',
  },
  kars: {
    ad: 'Kars',
    not: 'Hiç boya yok; koyunun kendi renkleri',
    renkler: [
      r('Kara koyun', 'boyasız', '#211b19'),
      r('Ak koyun', 'boyasız', '#f0e8d8'),
      r('Kahve koyun', 'boyasız', '#5d4030'),
      r('Boz koyun', 'boyasız', '#a3998b'),
      r('Deve tüyü', 'boyasız', '#c69b68'),
      r('Kestane', 'boyasız', '#83502f'),
    ],
    halkalar: [[1, 2, 5], [2, 1, 4], [3, 0, 1], [0, 4, 1], [4, 2, 1], [5, 1, 0]],
    kose: 0, zemin: 2, bordur: [4, 0, 5], kusak: [2, 1, 4], gobek: [0, 4, 1, 5, 1, 4], makam: 'ussak',
  },
  sarkoy: {
    ad: 'Şarköy',
    not: 'Trakya: yeşil, deniz mavisi, nar kırmızısı',
    renkler: [
      r('Koyu yeşil', 'cehri üstüne çivit', '#12322e'),
      r('Beyaz yün', 'boyasız', '#f5efdd'),
      r('Nar', 'kırmız böceği', '#c22a3c'),
      r('Yaprak', 'cehri üstüne çivit', '#2f7d5b'),
      r('Deniz', 'çivit, kısa banyo', '#2f7fa3'),
      r('Ayva', 'muhabbet çiçeği', '#ecb63f'),
      r('Gül', 'kırmız, kısa banyo', '#e39aa0'),
    ],
    halkalar: [[2, 1, 5], [3, 5, 1], [1, 2, 3], [4, 1, 5], [5, 2, 4], [0, 6, 1], [6, 3, 2]],
    kose: 0, zemin: 2, bordur: [1, 3, 2], kusak: [3, 1, 5], gobek: [0, 5, 1, 4, 1, 5], makam: 'nihavend',
  },
};

export const VARSAYILAN_BOYA = 'konya';
