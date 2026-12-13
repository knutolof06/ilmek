// Arayüz: yazma, dokuma, yıpratma, okuma akışlarını modüllere bağlar.

import { sikistir, genislet, duzgunle } from './cekirdek/sikistir.js';
import { paketle, blokDuzeni } from './cekirdek/paket.js';
import { muhurle, muhurAc, muhurVar, MUHUR_PAYI } from './cekirdek/muhur.js';
import { MOTIFLER, MOTIF_BOY } from './kilim/motifler.js';
import { BOYALAR, VARSAYILAN_BOYA } from './kilim/boyalar.js';
import { BOYLAR, BORDURLER, HUCRE, KENAR, KUSAK, hucreKose, kilimKur } from './kilim/yerlesim.js';
import { yaziDoku, HARF_BOY } from './kilim/harfler.js';
import { temaBul } from './kilim/tema.js';
import { kilimCiz } from './kilim/cizim.js';
import { desenCiz, motifCiz } from './kilim/desen.js';
import { ARACLAR, hasarYap, hasarliRenk, hasarCiz } from './kilim/hasar.js';
import { fotografOku, hucreleriOku, ilmeklerdenDuz, mektubuCoz } from './okuyucu/oku.js';
import { fotografCek } from './okuyucu/ornek.js';
import { Perde } from './sahne/perde.js';
import { Saz, ezgiYaz, frekans, MAKAMLAR } from './sahne/ses.js';

const $ = (id) => document.getElementById(id);
const sakin = matchMedia('(prefers-reduced-motion: reduce)');
const saz = new Saz();
const ANAHTAR = 'ilmek.taslak.1';
// Herkese açık sayfa. İndirilen resmin altında yazar ki kilimi alan nerede okuyacağını bilsin.
const ADRES = 'knutolof06.github.io/ilmek';
const EN_UZUN = 4000;        // harf; en kötü durumda bile EN_COK_SIMGE altında kalır
const EN_KISA_SOZ = 8;

const ORNEK_MEKTUP = `Babaanne,
Mutfaktaki kilimi kaldırmadım. Altındaki yanık izi hâlâ orada, üstünde de senin yamadığın köşe. Çocuklar her sabah üstünden atlayarak geçiyor.
Sana söyleyemediğim şey şuydu: o evde en çok senin sesini duyuyordum, sustuğunda bile.`;

const BULUNMUS = {
  metin: `Merhaba,
Bu kilimi sen gelmeden önce dokudum. Kim bulur, ne zaman okur bilmiyordum.
İnsan bir sözü unutulmasın diye bir yere bağlamak ister. Ben motiflere bağladım. Şimdi sıra sende: söyleyemediğin bir şeyi yaz, dok, birine ver.
İlmek`,
  kime: 'Bulana', kimden: 'İlmek', boya: 'yagcibedir', bordur: 1,
};

// ---------------------------------------------------------------- durum

const taslak = { metin: ORNEK_MEKTUP, kime: 'Babaanneme', kimden: 'Elif', boya: VARSAYILAN_BOYA, bordur: 0, tema: -1, ses: true };
try {
  const eski = JSON.parse(localStorage.getItem(ANAHTAR) ?? 'null');
  if (eski && typeof eski === 'object') {
    for (const k of Object.keys(taslak)) if (typeof eski[k] === typeof taslak[k]) taslak[k] = eski[k];
    if (!Object.hasOwn(BOYALAR, taslak.boya)) taslak.boya = VARSAYILAN_BOYA;
    if (!(taslak.bordur in BORDURLER)) taslak.bordur = 0;
    if (!(taslak.tema in MOTIFLER)) taslak.tema = -1;
  }
} catch { /* depolama kapalıysa örnekle başla */ }

let muhurlu = false;
let dokuma = null;          // son kurulan kilim ve ona ait her şey
let asama = 'yazim';        // yazim | dokunuyor | indi
let hasar = null;
let arac = null;
let seciliMotif = -1;

const perde = Perde.ac($('perde'));

function sakla() {
  // Mühürlenecek mektup bu bilgisayarda açık metin olarak kalmasın.
  const yaz = muhurlu ? { ...taslak, metin: undefined } : taslak;
  try { localStorage.setItem(ANAHTAR, JSON.stringify(yaz)); } catch { /* önemsiz */ }
}

// ---------------------------------------------------------------- dokuma

/** Metinden kilime. Sığmıyorsa null. */
function dokumaKur({ metin, kime, kimden, boya, bordur, tema, muhurlu: gizli = false, sifreliYuk = null }) {
  const temiz = duzgunle(metin);
  if (temiz.length > EN_UZUN) return { tasti: temiz.length / EN_UZUN };
  const { bayt, harita } = sikistir(temiz);
  let yuk = bayt;
  if (gizli) {
    // Mühür ancak bitirirken vurulur. Önizlemede gerçek yük değil, aynı boyda anlamsız baytlar durur.
    yuk = sifreliYuk ?? Uint8Array.from({ length: bayt.length + MUHUR_PAYI }, (_, i) => (i * 167 + (i >> 1) * 59 + 41) & 255);
  }
  const boy = BOYLAR.find((b) => blokDuzeni(b.hucre).yukSiniri >= yuk.length);
  if (!boy) return { tasti: yuk.length / blokDuzeni(BOYLAR.at(-1).hucre).yukSiniri };
  const paket = paketle(yuk, boy.hucre, { muhurlu: gizli });
  const secim = temaBul(temiz, gizli);
  const kilim = kilimKur({
    boy, motifler: paket.motifler, boya: BOYALAR[boya], bordur,
    tema: tema >= 0 ? tema : secim.motif,
    ustYazi: kime, altYazi: [kimden, new Date().getFullYear()].filter(Boolean).join(' '),
  });
  return { metin: temiz, bayt, harita, yuk, boy, paket, kilim, secim, boya, gizli, acik: !gizli };
}

const satirNo = (boy, h) => boy.boy - 1 - h.k;
/** Dokuma cephesinin, n. hücre bitince durduğu yer (perde birimi: motif sırası). */
function cephe(boy, n) {
  const h = boy.sira[Math.min(n, boy.sira.length) - 1], s = satirNo(boy, h);
  return s + ((s % 2 ? boy.en - 1 - h.s : h.s) + 1) / boy.en;
}
const ILK_F = -Math.ceil((KENAR + KUSAK) / HUCRE);
const sonF = (boy) => boy.boy + Math.ceil((KENAR + KUSAK) / HUCRE) + 1;

function yenile() {
  const d = dokumaKur({ ...taslak, muhurlu });
  const tasti = Boolean(d.tasti);
  $('bitir').disabled = tasti;
  $('dolu').classList.toggle('sinir', tasti);
  if (tasti) {
    $('dolu').style.width = '100%';
    $('boyYazi').textContent = `Mektup en büyük kilime de sığmıyor. Yaklaşık ${Math.ceil(taslak.metin.length * (1 - 1 / d.tasti))} harf kısalt.`;
    return;
  }
  dokuma = d;
  const oran = d.yuk.length / d.paket.duzen.yukSiniri;
  $('dolu').style.width = `${Math.round(oran * 100)}%`;
  $('boyYazi').textContent = `${d.boy.ad} boyu, ${d.boy.hucre} motif. Doluluk %${Math.round(oran * 100)}.`;
  const adi = MOTIFLER[d.secim.motif].ad.toLocaleLowerCase('tr-TR');
  $('temaNot').textContent = taslak.tema >= 0 ? ''
    : muhurlu ? 'Mühürlü kilimin göbeğinde hep kapalı sandık durur; konusu dışarıdan anlaşılmaz.'
      : d.secim.soz ? `Göbeğe ${adi} dokunuyor, çünkü “${d.secim.soz}” dedin.` : '';
  perdeyeKoy();
  if (perde) {
    perde.durum.f = Math.max(0, cephe(d.boy, d.paket.doluBayt * 2));
    perde.durum.tezgah = 1; perde.durum.salin = 0;
  }
  altBolum();
}

let bekleyen = 0;
function yenileSonra() {
  cancelAnimationFrame(bekleyen);
  bekleyen = requestAnimationFrame(yenile);
}

// ---------------------------------------------------------------- perde

let vurgu = null;
function perdeyeKoy() {
  if (!dokuma) return;
  const { kilim } = dokuma;
  if (perde) perde.kilimKoy(kilim, { vurgu, leke: hasar?.leke, yanik: hasar?.yanik });
  else yedekCiz();
  $('perde').setAttribute('aria-label', `${BOYALAR[dokuma.boya].ad} renklerinde ${dokuma.boy.ad.toLocaleLowerCase('tr-TR')}, ${dokuma.boy.hucre} motif`);
}

/** WebGL2 yoksa düz resim. */
function yedekCiz() {
  const t = $('perde'), r = kilimCiz(dokuma.kilim, 3, { pay: 8, sacak: 10, zemin: [43, 76, 159] });
  hasarCiz(r, dokuma.kilim, hasar, 3, 24, 54, [43, 76, 159]);
  t.width = r.en; t.height = r.boy; t.style.objectFit = 'contain';
  t.getContext('2d').putImageData(new ImageData(r.px, r.en, r.boy), 0, 0);
}

function hucreVurgula(liste, karart = 1) {
  if (!dokuma) return;
  const { G, Y } = dokuma.kilim;
  if (!liste?.length) { vurgu = null; if (perde) perde.durum.karart = 0; } else {
    vurgu = new Uint8Array(G * Y);
    for (const n of liste) {
      const { x, y } = hucreKose(dokuma.boy.sira[n]);
      for (let j = y; j < y + HUCRE; j++) vurgu.fill(255, j * G + x, j * G + x + HUCRE);
    }
    if (perde) perde.durum.karart = karart;
  }
  if (perde) perde.kilimKoy(dokuma.kilim, { vurgu, leke: hasar?.leke, yanik: hasar?.yanik });
}

/** Bir bayt konumunun taşıdığı söz: metindeki [baş, son) aralığı. */
function sozBul({ harita, metin }, bayt) {
  let a = 0;
  while (a < metin.length - 1 && harita[a + 1] < bayt) a++;
  let b = a + 1;
  while (b < metin.length && harita[b] <= bayt) b++;
  while (a > 0 && /\S/.test(metin[a - 1]) && /\S/.test(metin[a])) a--;
  while (b < metin.length && /\S/.test(metin[b]) && /\S/.test(metin[b - 1])) b++;
  return [a, b];
}

const KUNYE_BOS = () => (asama === 'indi' ? 'Bir motife dokun, hangi sözü taşıdığını söylesin.' : 'Motiflerin üstünde gezin: hangi sözü taşıdıklarını söylerler.');

function kunyeYaz(bas, govde = '') {
  const k = $('kunye');
  k.replaceChildren();
  if (bas) { const b = document.createElement('b'); b.textContent = bas; k.append(b, ' '); }
  k.append(govde);
}

const hucreTablosu = new Map();   // boy no -> "s,k" -> sıra
function hucreNo(boy, s, k) {
  if (!hucreTablosu.has(boy.no)) hucreTablosu.set(boy.no, new Map(boy.sira.map((h, i) => [h.k * 64 + h.s, i])));
  return hucreTablosu.get(boy.no).get(k * 64 + s);
}

let sonHucre = null;
function gezin(x, y) {
  if (asama === 'dokunuyor' || !dokuma || $('perde').hidden) return;
  const p = perde?.ilmekBul(x, y);
  let n;
  if (p) {
    const s = Math.floor((p.x - KENAR) / HUCRE), k = Math.floor((p.y - KENAR - KUSAK) / HUCRE);
    if (s >= 0 && k >= 0 && s < dokuma.boy.en && k < dokuma.boy.boy) n = hucreNo(dokuma.boy, s, k);
  }
  if (n !== undefined && asama === 'yazim' && n >= dokuma.paket.doluBayt * 2) n = undefined;
  if (n === sonHucre) return;
  sonHucre = n;
  if (n === undefined) { kunyeYaz('', KUNYE_BOS()); hucreVurgula(seciliMotif >= 0 ? motifYerleri(seciliMotif) : null); return; }
  const { paket } = dokuma, m = MOTIFLER[paket.motifler[n]], b = n >> 1, yukte = b - 2;
  const bas = `${m.ad}: ${m.anlam.toLocaleLowerCase('tr-TR')}.`;
  let liste = [n];
  if (n === paket.kusur && asama === 'indi') {
    kunyeYaz('Dokumacının kusuru.', `Burada ${MOTIFLER[paket.asil[n]].ad.toLocaleLowerCase('tr-TR')} olmalıydı, ${m.ad.toLocaleLowerCase('tr-TR')} dokundu. Mektup yine de okunur.`);
  } else if (b >= paket.duzen.veri) kunyeYaz(bas, 'Onarım motifi: başka bir yer yıpranırsa eksiği bu tamamlar.');
  else if (b < 2) kunyeYaz(bas, 'Kilimin künyesi: mektubun boyunu söyler.');
  else if (yukte >= dokuma.yuk.length) kunyeYaz(bas, b < paket.doluBayt ? 'Mektubun doğru okunduğunu sınayan sağlama.' : 'Boş kalan yer, süs olsun diye dokundu.');
  else if (dokuma.gizli) kunyeYaz(bas, 'Mühürlü. Ne dediğini yalnız sözü bilen okur.');
  else {
    const [a, z] = sozBul(dokuma, yukte), soz = dokuma.metin.slice(a, z).replace(/\s+/g, ' ').trim();
    const b0 = dokuma.harita[a], b1 = Math.max(b0, dokuma.harita[z] - 1);
    liste = [];
    for (let i = b0; i <= b1; i++) liste.push((i + 2) * 2, (i + 2) * 2 + 1);
    if (!liste.includes(n)) liste.push(n);
    kunyeYaz(bas, soz ? `Aydınlanan motiflerde “${soz}” yazıyor.` : 'Mektubun sonu.');
  }
  hucreVurgula(liste);
}

// Perde yalnız bir şey değiştiğinde ya da kilim sallanırken çizer.
let canlandirma = null;
function dongu(t) {
  canlandirma?.(t);
  perde?.ciz(t / 1000);
  requestAnimationFrame(dongu);
}

/** Süre dolana ya da adim() true dönene kadar her karede bir adım. */
const bekle = (sure, adim) => new Promise((bitti) => {
  const bas = performance.now();
  canlandirma = (t) => {
    const k = Math.min(1, Math.max(0, (t - bas) / sure));
    if (adim(k) === true || k >= 1) { canlandirma = null; bitti(); }
  };
});
const yumusak = (k) => k * k * (3 - 2 * k);

const yazimKilidi = (kilitli) => { for (const e of $('yazim').querySelectorAll('input,textarea,select')) e.disabled = kilitli; };

function bitirHatasi(yazi) {
  asama = 'yazim';
  yazimKilidi(false);
  $('bitir').disabled = false;
  $('bitir').textContent = 'Dokumayı bitir';
  kunyeYaz('', yazi);
}

let hemen = false;
async function bitir() {
  if (asama === 'dokunuyor') { hemen = true; return; }
  if (!dokuma || $('bitir').disabled) return;
  // Bekleyen tuş varsa kilim ekrandaki son metne yetişsin.
  cancelAnimationFrame(bekleyen);
  yenile();
  if ($('bitir').disabled) return;
  const soz = $('soz').value;
  if (muhurlu && soz.trim().length < EN_KISA_SOZ) {
    $('soz').setCustomValidity(`En az ${EN_KISA_SOZ} harf yaz. Birkaç sözcük en iyisi; kısa söz denenerek bulunur.`);
    $('soz').reportValidity();
    return;
  }
  // Buradan sonra hiçbir alan değişemez: mühürlenen metin ile dokunan kilim aynı mektup olmalı.
  asama = 'dokunuyor';
  yazimKilidi(true);
  let kurulu = dokuma;
  const girdi = { ...taslak, muhurlu };
  if (genislet(kurulu.bayt) !== kurulu.metin) { bitirHatasi('Bu mektup geri okunamadı, o yüzden dokumadım. Metni biraz değiştirip yeniden dene.'); return; }
  if (muhurlu) {
    $('bitir').disabled = true;
    $('bitir').textContent = 'Mühürleniyor';
    try {
      kurulu = dokumaKur({ ...girdi, sifreliYuk: await muhurle(kurulu.bayt, soz) });
    } catch {
      bitirHatasi('Mühür vurulamadı. Yeniden dene.');
      return;
    }
    $('bitir').disabled = false;
  }
  hemen = false;
  motifSec(-1);
  vurgu = null; sonHucre = undefined;
  dokuma = kurulu;
  hasar = hasarYap(dokuma.kilim);
  perdeyeKoy();
  $('bitir').textContent = 'Hemen bitir';
  kunyeYaz('', 'Dokunuyor.');
  // Tarayıcı sesi bekletirse dokuma beklemez.
  if (taslak.ses) await Promise.race([saz.ac(), new Promise((r) => { setTimeout(r, 400); })]);

  if (perde) {
    perde.durum.karart = 0;
    const { boy, paket } = dokuma, f0 = ILK_F, f1 = sonF(boy);
    const makam = BOYALAR[dokuma.boya].makam;
    let son = Math.floor(f0);
    if (!sakin.matches) {
      await bekle(Math.min(11000, Math.max(5000, (f1 - f0) * 300)), (k) => {
        if (hemen) return true;
        const f = f0 + (f1 - f0) * k;
        perde.durum.f = f; perde.kirli = true;
        if (Math.floor(f) !== son) {
          son = Math.floor(f);
          if (taslak.ses && saz.ctx) {
            saz.kirkit(0, 0.5);
            const n = boy.sira.findIndex((h) => satirNo(boy, h) === son);
            if (n >= 0) saz.tel(frekans(makam, paket.motifler[n] % 8, 220), 0, 0.5, 0.5);
          }
        }
        return false;
      });
    }
    perde.durum.f = f1;
    if (!sakin.matches) {
      await bekle(1100, (k) => { perde.durum.tezgah = 1 - yumusak(k); perde.durum.salin = 2.6 * yumusak(k); perde.kirli = true; });
      perde.durum.tezgah = 0;
      salinSon = performance.now();
    } else { perde.durum.tezgah = 0; perde.kirli = true; }
  }
  indir();
}

let salinSon = 0;
function indir() {
  asama = 'indi';
  yazimKilidi(false);
  $('soz').value = '';
  $('bitir').textContent = 'Dokumayı bitir';
  $('yazim').hidden = true;
  $('indi').hidden = false;
  const { boy, gizli, metin } = dokuma;
  $('indiYazi').textContent = gizli
    ? `${metin.length} harflik mektup ${boy.hucre} motifin içinde, mühürlü. Sözü bilmeyen yalnız bir kilim görür.`
    : `${metin.length} harflik mektup ${boy.hucre} motifin içinde. Resmini gönder; alan kişi ${ADRES} adresinde “Oku”yu seçip mektubu açar.`;
  $('kunye').textContent = KUNYE_BOS();
  aracSec(null);
  denetle();
  altBolum();
  if (matchMedia('(max-width:860px)').matches) $('atolye').scrollIntoView();
  $('indir').focus({ preventScroll: true });
}

function tezgahaDon() {
  saz.dur(); calDurumu(false);
  asama = 'yazim';
  hasar = null; vurgu = null; aracSec(null);
  $('indi').hidden = true;
  $('yazim').hidden = false;
  if (perde) perde.durum.karart = 0;
  kunyeYaz('', KUNYE_BOS());
  yenile();
}

// ---------------------------------------------------------------- yıpratma

function aracSec(a) {
  arac = arac === a ? null : a;
  for (const b of $('araclar').querySelectorAll('[data-arac]')) b.setAttribute('aria-pressed', String(b.dataset.arac === arac));
  document.querySelector('.sahne').classList.toggle('yipratiyor', Boolean(arac));
  if (arac) { hucreVurgula(null); kunyeYaz('', arac === 'cay' ? 'Kilime dokun, çay dökülsün.' : 'Kilimin üstünde sürükle.'); } else if (asama === 'indi') kunyeYaz('', KUNYE_BOS());
}

function yiprat(x, y) {
  const p = perde?.ilmekBul(x, y);
  if (!p) return;
  ARACLAR[arac].uygula(dokuma.kilim, hasar, p.x, p.y, Math.random);
  hasar.var = true;
  perde.kilimKoy(dokuma.kilim, { leke: hasar.leke, yanik: hasar.yanik });
  denetleSonra();
}

let denetimde = 0;
const denetleSonra = () => { denetimde ||= setTimeout(() => { denetimde = 0; denetle(); }, 90); };

/** Hasarlı kilimi ekrandaki hâliyle gerçekten okur; sonucu uydurmaz. */
function denetle() {
  if (asama !== 'indi') return;
  const { kilim, boy, paket } = dokuma, c = [0, 0, 0], renk = kilim.boya.renkler;
  const duz = ilmeklerdenDuz(kilim.G, kilim.Y, (x, y) => {
    const n = y * kilim.G + x;
    return hasarliRenk(renk[kilim.harita[n]].rgb, hasar.leke[n], hasar.yanik[n], [90, 105, 150], c);
  });
  const { motifler, guven } = hucreleriOku(duz, boy, 0);
  const s = mektubuCoz(motifler, guven);

  const { toplam, blok, eslik, veri } = paket.duzen, yuku = new Array(blok).fill(0);
  let bozuk = 0;
  for (let i = 0; i < toplam; i++) {
    const a = 2 * i, b = a + 1, yanlis = motifler[a] !== paket.asil[a] || motifler[b] !== paket.asil[b];
    const supheli = Math.min(guven[a], guven[b]) < 0.35;
    yuku[i < veri ? i % blok : (i - veri) % blok] += supheli ? 1 : yanlis ? 2 : 0;
    for (const n of [a, b]) if (n !== paket.kusur && (guven[n] < 0.35 || motifler[n] !== paket.asil[n])) bozuk++;
  }
  const oran = Math.min(1, Math.max(...yuku) / (eslik - 2));
  $('dayanma').style.width = `${Math.round(100 * (s ? Math.min(oran, 0.99) : 1))}%`;
  $('dayanma').classList.toggle('sinir', oran > 0.7 || !s);
  $('dayanmaYazi').textContent = s
    ? (bozuk === 0 ? `Yalnız dokumacının kusuru var. Kullanılan onarım payı %${Math.round(oran * 100)}.` : `${bozuk} motif seçilemez oldu, hepsi onarıldı. Kullanılan onarım payı %${Math.round(oran * 100)}.`)
    : `${bozuk} motif kayıp. Onarım payı yetmedi.`;
  const k = $('saglam');
  k.classList.toggle('kayip', !s);
  k.textContent = !s ? 'Mektup artık okunamıyor.' : dokuma.gizli ? 'Mühürlü mektup sağlam duruyor.' : s.metin;
}

// ---------------------------------------------------------------- resim, kopya, desen, ezgi

const tuvalYap = (en, boy) => Object.assign(document.createElement('canvas'), { width: en, height: boy });
const bloba = (t, tur = 'image/png') => new Promise((r) => { t.toBlob(r, tur); });

function kilimResmi() {
  const { kilim } = dokuma, zemin = [255, 255, 255];
  const olcek = Math.max(3, Math.min(6, Math.floor(3000 / kilim.Y)));
  const r = kilimCiz(kilim, olcek, { pay: 8, sacak: 10, zemin });
  hasarCiz(r, kilim, hasar, olcek, 8 * olcek, 18 * olcek, zemin);
  const t = tuvalYap(r.en, r.boy + 15 * olcek), c = t.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, t.width, t.height);
  c.putImageData(new ImageData(r.px, r.en, r.boy), 0, 0);
  c.fillStyle = '#3a3f5c'; c.textAlign = 'center';
  c.font = `500 ${5.4 * olcek}px "Alegreya Sans","Segoe UI",sans-serif`;
  c.fillText('Bu kilim bir mektup. Okumak için:', t.width / 2, r.boy + 2 * olcek);
  c.font = `700 ${6.4 * olcek}px "Alegreya Sans","Segoe UI",sans-serif`;
  c.fillText(ADRES, t.width / 2, r.boy + 9.5 * olcek);
  return t;
}

const dosyaAdi = (ek) => `ilmek-${ek}-${new Date().toLocaleDateString('sv-SE')}.png`;

async function kaydet(tuval, ad) {
  const blob = await bloba(tuval);
  if (!blob) return;
  if (globalThis.claude?.use) {
    // Yayımlanan sayfada tarayıcı indirmesi kapalı; varsa platformun kaydetme penceresi kullanılır.
    const k = await Promise.race([globalThis.claude.use('downloads').catch(() => null), new Promise((r) => { setTimeout(r, 2500, null); })]);
    if (k) {
      try { await k.save({ filename: ad, data: blob }); return; } catch (e) { if (e?.code === 'declined' || e?.code === 'rate_limited') return; }
    }
    resimGoster(blob);
    return;
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: ad });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

let resimUrl = null;
function resimGoster(blob) {
  if (resimUrl) URL.revokeObjectURL(resimUrl);
  resimUrl = URL.createObjectURL(blob);
  $('resim').src = resimUrl;
  $('desenKutu').close();
  $('resimKutu').showModal();
}

function calDurumu(caliyor) { $('cal').textContent = caliyor ? 'Sustur' : 'Ezgisini çal'; }

async function cal() {
  if (saz.caliyor) { saz.dur(); calDurumu(false); hucreVurgula(null); return; }
  if (!(await saz.ac())) { kunyeYaz('', 'Bu tarayıcı ses çalamadı.'); return; }
  const { boy, paket } = dokuma, satirlar = [], bas = [];
  boy.sira.forEach((h, n) => { const s = satirNo(boy, h); (satirlar[s] ??= []).push(paket.motifler[n]); bas[s] ??= n; });
  const makam = BOYALAR[dokuma.boya].makam;
  aracSec(null);
  calDurumu(true);
  saz.cal(ezgiYaz(satirlar, makam), {
    makam, sekizlikSn: 0.19,
    notaBasi: ({ satir, sutun }) => {
      const n = bas[satir] + sutun, m = MOTIFLER[paket.motifler[n]];
      hucreVurgula([n], 0.75);
      kunyeYaz(`${MAKAMLAR[makam].ad} makamında, ${satir + 1}. sıra.`, `${m.ad} çalıyor.`);
    },
    bitti: () => { calDurumu(false); hucreVurgula(null); kunyeYaz('', KUNYE_BOS()); },
  });
}

// ---------------------------------------------------------------- okuma

const foto = { tuval: $('foto'), resim: null, kose: null, sonuc: null, ilerle: 0, elle: false, video: null };

function kipSec(kip) {
  const oku = kip === 'oku';
  $('modDoku').setAttribute('aria-pressed', String(!oku));
  $('modOku').setAttribute('aria-pressed', String(oku));
  $('panelDoku').hidden = oku; $('panelOku').hidden = !oku;
  $('perde').hidden = oku; $('foto').hidden = !oku;
  $('mercek').hidden = oku;
  saz.dur(); calDurumu(false);
  if (oku) { aracSec(null); fotoCiz(); if (!foto.resim) kunyeYaz('', 'Okunacak kilim buraya asılacak.'); } else { kamerayiKapat(); perde?.yerles(); kunyeYaz('', KUNYE_BOS()); }
}

function fotoOlcu() {
  const t = foto.tuval, o = Math.min(devicePixelRatio || 1, 2), en = t.clientWidth * o, boy = t.clientHeight * o;
  if (t.width !== Math.round(en) || t.height !== Math.round(boy)) { t.width = Math.round(en); t.height = Math.round(boy); }
  if (!foto.resim) return null;
  const k = Math.min((en - 24 * o) / foto.resim.width, (boy - 24 * o) / foto.resim.height);
  return { k, o, x: (en - foto.resim.width * k) / 2, y: (boy - foto.resim.height * k) / 2 };
}

function fotoCiz() {
  const c = foto.tuval.getContext('2d'), m = fotoOlcu();
  c.clearRect(0, 0, foto.tuval.width, foto.tuval.height);
  if (!m) {
    const o = Math.min(devicePixelRatio || 1, 2), en = foto.tuval.width, boy = foto.tuval.height;
    const h = Math.min(boy * 0.78, en * 0.62 * 1.6), g = h / 1.6;
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2 * o; c.setLineDash([10 * o, 9 * o]);
    c.strokeRect((en - g) / 2, (boy - h) / 2, g, h);
    c.setLineDash([]);
    c.fillStyle = 'rgba(255,255,255,.85)'; c.textAlign = 'center';
    c.font = `700 ${22 * o}px "Alegreya Sans","Segoe UI",sans-serif`;
    c.fillText('Kilim resmini buraya bırak', en / 2, boy / 2);
    return;
  }
  c.imageSmoothingQuality = 'high';
  c.drawImage(foto.resim, m.x, m.y, foto.resim.width * m.k, foto.resim.height * m.k);
  const nok = ([x, y]) => [m.x + x * m.k, m.y + y * m.k];
  const s = foto.sonuc;
  if (s) {
    const don = (a, b) => nok(s.yer(a, b));
    const cizgi = (nokta) => { c.beginPath(); nokta.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); };
    // Okunmamış hücreler kararır, okundukça açılır.
    const n = Math.floor(foto.ilerle * s.boy.sira.length);
    c.fillStyle = 'rgba(9,14,40,.62)';
    c.beginPath();
    for (let i = n; i < s.boy.sira.length; i++) {
      const { x, y } = hucreKose(s.boy.sira[i]);
      [[0, 0], [HUCRE, 0], [HUCRE, HUCRE], [0, HUCRE]].forEach(([a, b], j) => { const p = don(x + a, y + b); if (j) c.lineTo(...p); else c.moveTo(...p); });
      c.closePath();
    }
    c.fill();
    if (n > 0 && n < s.boy.sira.length) {
      const { x, y } = hucreKose(s.boy.sira[n]);
      cizgi([don(x, y), don(x + HUCRE, y), don(x + HUCRE, y + HUCRE), don(x, y + HUCRE)]);
      c.strokeStyle = '#ffc94a'; c.lineWidth = 3 * m.o; c.stroke();
    }
    const kenar = [], { G, Y } = s.boy;
    for (let i = 0; i <= 40; i++) kenar.push(don(3 + ((G - 6) * i) / 40, 3));
    for (let i = 1; i <= 40; i++) kenar.push(don(G - 3, 3 + ((Y - 6) * i) / 40));
    for (let i = 1; i <= 40; i++) kenar.push(don(G - 3 - ((G - 6) * i) / 40, Y - 3));
    for (let i = 1; i < 40; i++) kenar.push(don(3, Y - 3 - ((Y - 6) * i) / 40));
    cizgi(kenar); c.strokeStyle = '#ffc94a'; c.lineWidth = 2.5 * m.o; c.stroke();
    if (foto.ilerle >= 1) {
      c.lineWidth = 2.5 * m.o;
      for (const i of s.onarilan) {
        const { x, y } = hucreKose(s.boy.sira[i]);
        cizgi([don(x, y), don(x + HUCRE, y), don(x + HUCRE, y + HUCRE), don(x, y + HUCRE)]);
        c.strokeStyle = i === s.kusur ? '#ffffff' : '#ffc94a'; c.stroke();
        if (i === s.kusur) {
          const [a, b] = don(x + HUCRE / 2, y + HUCRE / 2);
          c.beginPath(); c.arc(a, b, 26 * m.o, 0, 7); c.lineWidth = 4 * m.o; c.stroke(); c.lineWidth = 2.5 * m.o;
        }
      }
    }
  }
  if (foto.elle && foto.kose) {
    const k = foto.kose.map(nok);
    c.beginPath(); k.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath();
    c.strokeStyle = '#ffc94a'; c.lineWidth = 2.5 * m.o; c.stroke();
    for (const [x, y] of k) {
      c.beginPath(); c.arc(x, y, 13 * m.o, 0, 7); c.fillStyle = 'rgba(255,201,74,.35)'; c.fill(); c.stroke();
      c.beginPath(); c.arc(x, y, 2 * m.o, 0, 7); c.fillStyle = '#191b2c'; c.fill();
    }
  }
}

const imgVeri = (t) => { const v = t.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, t.width, t.height); return { en: v.width, boy: v.height, px: v.data }; };

function tuvale(kaynak, en, boy, sinir = 2200) {
  const k = Math.min(1, sinir / Math.max(en, boy)), t = tuvalYap(Math.round(en * k), Math.round(boy * k));
  t.getContext('2d', { willReadFrequently: true }).drawImage(kaynak, 0, 0, t.width, t.height);
  return t;
}

async function dosyaOku(dosya) {
  kipSec('oku');
  kamerayiKapat();
  const no = ++okumaNo;
  let tuval;
  try {
    const b = await createImageBitmap(dosya, { imageOrientation: 'from-image' });
    tuval = tuvale(b, b.width, b.height);
    b.close();
  } catch { /* aşağıda söylenir */ }
  if (no !== okumaNo) return;           // bu arada başka bir resim seçildi
  if (!tuval) {
    Object.assign(foto, { resim: null, sonuc: null, elle: false });
    for (const id of ['mektup', 'muhurForm', 'koseYardim']) $(id).hidden = true;
    $('okuNot').textContent = '';
    fotoCiz();
    $('okuDurum').textContent = 'Bu dosya resim olarak açılamadı. PNG ya da JPEG dene.';
    return;
  }
  await resimOku(tuval);
}

let okumaNo = 0;
async function resimOku(tuval, koseler) {
  const no = ++okumaNo;
  Object.assign(foto, { resim: tuval, sonuc: null, ilerle: 0, elle: false });
  $('mektup').hidden = true; $('muhurForm').hidden = true; $('koseYardim').hidden = true; $('okuNot').textContent = '';
  $('okuDurum').textContent = 'Motifler okunuyor.';
  kunyeYaz('', '');
  fotoCiz();
  // Önce ekran boyansın; okuma ana iş parçacığını yarım saniye kadar tutar.
  await new Promise((r) => { setTimeout(r, 40); });
  const s = fotografOku(imgVeri(tuval), { koseler });
  if (no !== okumaNo) return;
  if (s.hata) {
    const { width: w, height: h } = tuval;
    foto.kose = koseler ?? s.aday?.kose?.map(([x, y]) => [Math.min(w, Math.max(0, x)), Math.min(h, Math.max(0, y))])
      ?? [[w * 0.15, h * 0.1], [w * 0.85, h * 0.1], [w * 0.85, h * 0.9], [w * 0.15, h * 0.9]];
    foto.elle = true;
    $('okuDurum').textContent = s.hata === 'bulunamadi'
      ? 'Resimde kilim çerçevesi bulamadım.'
      : 'Çerçeveyi buldum ama motifleri seçemedim. Daha yakından ya da daha aydınlık bir fotoğraf işe yarar.';
    $('koseYardim').hidden = false;
    fotoCiz();
    return;
  }
  foto.sonuc = s;
  if (s.muhurlu) {
    await taramaGoster(no, null);
    if (no !== okumaNo) return;
    $('okuDurum').textContent = 'Bu kilim mühürlü. Sözü bilen açar.';
    $('muhurForm').hidden = false;
    $('acSoz').value = ''; $('acSoz').focus();
    return;
  }
  await taramaGoster(no, s.metin);
  if (no === okumaNo) okumaBitti(s);
}

async function taramaGoster(no, metin) {
  const { boy } = foto.sonuc, m = $('mektup');
  const harita = metin === null ? null : sikistir(metin).harita;
  if (metin !== null) { m.hidden = false; m.textContent = ''; }
  if (sakin.matches || document.hidden) foto.ilerle = 1; else {
    await bekle(Math.min(5200, 1800 + boy.hucre * 7), (k) => {
      if (no !== okumaNo) return;
      foto.ilerle = k;
      fotoCiz();
      if (harita) {
        const b = (k * boy.hucre) / 2 - 2;
        let n = 0;
        while (n < metin.length && harita[n] <= b) n++;
        if (m.textContent.length !== n) m.textContent = metin.slice(0, n);
      }
    });
  }
  if (no !== okumaNo) return;
  foto.ilerle = 1;
  fotoCiz();
  if (metin !== null) m.textContent = metin;
}

function okumaBitti(s) {
  $('okuDurum').textContent = 'Mektup okundu.';
  const baska = s.onarilan.filter((i) => i !== s.kusur).length;
  const h = s.boy.sira[s.kusur], okunan = MOTIFLER[s.okunan.motifler[s.kusur] & 15].ad.toLocaleLowerCase('tr-TR'), asil = MOTIFLER[s.asil[s.kusur]].ad.toLocaleLowerCase('tr-TR');
  const parca = [`${s.boy.hucre} motif okundu`, baska ? `, ${baska} tanesi seçilemediği hâlde onarıldı.` : '.'];
  if (s.onarilan.includes(s.kusur)) parca.push(` Dokumacının kusuru alttan ${satirNo(s.boy, h) + 1}. sırada: ${asil} yerine ${okunan}.`);
  $('okuNot').textContent = parca.join('');
  kunyeYaz('', 'Beyaz halka, dokumacının bilerek bıraktığı kusuru gösteriyor.');
}

let kameraNo = 0;
async function kameraAc() {
  if (foto.video) { kamerayiKapat(); return; }
  const no = ++kameraNo;
  let akis = null;
  const birak = () => akis?.getTracks().forEach((t) => t.stop());
  try {
    akis = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } } });
    const v = Object.assign(document.createElement('video'), { srcObject: akis, muted: true, playsInline: true });
    if (no === kameraNo) await v.play();
    // İzin beklenirken kullanıcı vazgeçtiyse kamera açık kalmasın.
    if (no !== kameraNo) { birak(); return; }
    foto.video = v;
    okumaNo++;
    $('kamera').textContent = 'Kamerayı kapat';
    $('okuDurum').textContent = 'Kilimin dört köşesi görünsün. Seçince kendim okurum.';
    for (const id of ['mektup', 'muhurForm', 'koseYardim']) $(id).hidden = true;
    $('okuNot').textContent = '';
    Object.assign(foto, { sonuc: null, elle: false });
    let son = 0;
    const kare = (t) => {
      if (foto.video !== v) return;
      foto.resim = tuvale(v, v.videoWidth, v.videoHeight, 1280);
      fotoCiz();
      if (t - son > 700) {
        son = t;
        const r = fotografOku(imgVeri(foto.resim), { hizli: true });
        son = performance.now();
        if (!r.hata) { const resim = foto.resim; kamerayiKapat(); resimOku(resim); return; }
      }
      requestAnimationFrame(kare);
    };
    requestAnimationFrame(kare);
  } catch {
    birak();
    if (no === kameraNo) $('okuDurum').textContent = 'Kamera açılamadı. İzin verip yeniden dene ya da fotoğraf seç.';
  }
}
function kamerayiKapat() {
  kameraNo++;
  foto.video?.srcObject.getTracks().forEach((t) => t.stop());
  foto.video = null;
  $('kamera').textContent = 'Kamerayla oku';
}

const fotoTuvali = (r) => { const t = tuvalYap(r.en, r.boy); t.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(r.px, r.en, r.boy), 0, 0); return t; };

// ---------------------------------------------------------------- alt bölümler

const motifYerleri = (no) => {
  const son = asama === 'yazim' ? dokuma.paket.doluBayt * 2 : dokuma.boy.hucre, l = [];
  for (let i = 0; i < son; i++) if (dokuma.paket.motifler[i] === no) l.push(i);
  return l;
};

function ornekMotif(no, renkler, boya = BOYALAR.konya, olcek = 4) {
  const t = document.createElement('canvas');
  motifCiz(t, MOTIFLER[no].katman, MOTIF_BOY, renkler, boya.renkler, olcek);
  return t;
}

function motifSec(no) {
  seciliMotif = no;
  for (const d of $('sozluk').children) d.setAttribute('aria-pressed', String(+d.dataset.no === no));
}

function sozlukKur() {
  const renk = [[1, 2, 3], [3, 4, 1], [4, 3, 2], [0, 4, 1]];
  $('sozluk').append(...MOTIFLER.map((m) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.no = m.no; b.setAttribute('aria-pressed', 'false');
    const y = document.createElement('div');
    y.innerHTML = '<b></b><span></span><span></span>';
    y.children[0].textContent = m.ad;
    y.children[1].textContent = `${m.anlam}. ${m.anlati}`;
    b.append(ornekMotif(m.no, renk[(m.no + (m.no >> 2)) % 4], BOYALAR.konya, 6), y);
    b.addEventListener('click', () => {
      motifSec(seciliMotif === m.no ? -1 : m.no);
      if (seciliMotif < 0) { hucreVurgula(null); return; }
      kipSec('doku');
      const l = motifYerleri(m.no);
      hucreVurgula(l);
      kunyeYaz(`${m.ad}:`, l.length ? `bu kilimde ${l.length} yerde.` : 'bu kilimde hiç yok.');
      $('atolye').scrollIntoView({ behavior: sakin.matches ? 'auto' : 'smooth' });
    });
    return b;
  }));
}

function altBolum() {
  if (!dokuma) return;
  const { metin, bayt, yuk, paket, boy, gizli } = dokuma, { duzen } = paket;
  const ham = new TextEncoder().encode(metin).length;
  const s = $('adimSikis');
  s.className = 'oran';
  s.innerHTML = '<div><i></i><b></b></div><div><i></i><b></b></div>';
  const [a, b] = s.children;
  a.firstChild.style.width = '62%';
  b.firstChild.style.width = `${Math.max(1, (62 * bayt.length) / Math.max(1, ham))}%`;
  a.lastChild.textContent = `${ham} bayt`; b.lastChild.textContent = `${bayt.length} bayt`;
  a.lastChild.append(Object.assign(document.createElement('small'), { textContent: ' yazdığın' }));
  b.lastChild.append(Object.assign(document.createElement('small'), { textContent: ' dokunan' }));

  $('adimBayt').className = 'baytlar';
  $('adimBayt').replaceChildren(...Array.from(yuk.slice(0, 6), (v) => {
    const d = document.createElement('div');
    d.append(ornekMotif(v >> 4, [1, 2, 3]), ornekMotif(v & 15, [3, 4, 1]), document.createElement('br'), gizli && asama === 'yazim' ? 'gizli' : String(v));
    return d;
  }));

  const o = $('adimOnarim');
  o.className = 'dizi';
  o.innerHTML = '<div class="dizilim"></div><ul><li><i style="background:var(--yun)"></i></li><li><i style="background:#5f78bd"></i></li><li><i style="background:#d0363b"></i></li></ul>';
  const iz = o.firstChild, olcu = Math.min(9, 170 / boy.en);
  iz.style.gridTemplateColumns = `repeat(${boy.en},${olcu}px)`;
  iz.style.gap = '1px';
  const sinif = new Array(boy.en * boy.boy).fill('bos');
  let dolu = 0, onar = 0;
  boy.sira.forEach((h, n) => {
    const t = n >> 1 < paket.doluBayt ? 'soz' : n >> 1 < duzen.veri ? '' : 'onar';
    if (t === 'soz') dolu++; else if (t) onar++;
    sinif[h.k * boy.en + h.s] = t;
  });
  iz.innerHTML = sinif.map((t) => `<i class="${t}"></i>`).join('');
  [`${dolu} motif mektup`, `${boy.hucre - dolu - onar} motif süs`, `${onar} motif onarım`].forEach((y, i) => o.lastChild.children[i].append(y));

  const k = $('adimKusur'), h = boy.sira[paket.kusur];
  k.className = 'kusur';
  const yanlis = ornekMotif(paket.motifler[paket.kusur], [1, 2, 3], BOYALAR.konya, 6);
  yanlis.className = 'yanlis';
  const yazi = document.createElement('span');
  yazi.textContent = `Alttan ${satirNo(boy, h) + 1}. sırada ${MOTIFLER[paket.asil[paket.kusur]].ad.toLocaleLowerCase('tr-TR')} olmalıydı, ${MOTIFLER[paket.motifler[paket.kusur]].ad.toLocaleLowerCase('tr-TR')} dokundu.`;
  k.replaceChildren(ornekMotif(paket.asil[paket.kusur], [1, 2, 3], BOYALAR.konya, 6), yanlis, yazi);
}

function seritKur() {
  // 48 = üç bordürün de tekrar boyu; şerit dikişsiz uzar.
  const t = tuvalYap(48, 11), c = t.getContext('2d'), r = BOYALAR.konya.renkler;
  for (let y = 0; y < 11; y++) {
    for (let x = 0; x < 48; x++) {
      const k = BORDURLER[0](x, y), [a, b, d] = r[k === 1 ? 2 : k === 2 ? 3 : 1].rgb;
      c.fillStyle = `rgb(${a} ${b} ${d})`; c.fillRect(x, y, 1, 1);
    }
  }
  for (const e of document.querySelectorAll('.serit')) e.style.backgroundImage = `url(${t.toDataURL()})`;

  const { genislik, noktalar } = yaziDoku('İlmek', 200), m = $('marka'), o = 6;
  m.width = genislik * o; m.height = (HARF_BOY - 1) * o;
  const g = m.getContext('2d');
  for (const [x, y] of noktalar) {
    for (let i = 0; i < 3; i++) {
      g.fillStyle = `rgb(255 255 255/${i === 1 ? 1 : 0.82})`;
      g.fillRect(x * o, y * o + i * 2, o, 2);
    }
  }
}

// ---------------------------------------------------------------- bağlantılar

function kurBaglantilar() {
  for (const ad of ['metin', 'kime', 'kimden']) {
    $(ad).value = taslak[ad];
    $(ad).addEventListener('input', () => { taslak[ad] = $(ad).value; sakla(); yenileSonra(); });
  }
  $('boyalar').append(...Object.entries(BOYALAR).map(([ad, b]) => {
    const l = document.createElement('label');
    l.title = b.not;
    l.innerHTML = '<input type="radio" name="boya"><span></span>';
    l.firstChild.value = ad; l.firstChild.checked = ad === taslak.boya;
    for (const r of [2, 3, 1, 4, 0]) l.lastChild.append(Object.assign(document.createElement('i'), { style: `background:rgb(${b.renkler[r].rgb.join(' ')})` }));
    l.append(b.ad);
    l.firstChild.addEventListener('change', () => { taslak.boya = ad; sakla(); yenile(); });
    return l;
  }));
  $('tema').append(new Option('Mektuba göre', '-1'), ...MOTIFLER.map((m) => new Option(m.ad, m.no)));
  $('tema').value = taslak.tema; $('bordur').value = taslak.bordur;
  $('tema').addEventListener('change', () => { taslak.tema = +$('tema').value; sakla(); yenile(); });
  $('bordur').addEventListener('change', () => { taslak.bordur = +$('bordur').value; sakla(); yenile(); });

  if (!muhurVar()) document.querySelector('.onay').hidden = true;
  $('muhurlu').addEventListener('change', () => { muhurlu = $('muhurlu').checked; $('sozAlan').hidden = !muhurlu; sakla(); if (muhurlu) $('soz').focus(); yenile(); });
  $('soz').addEventListener('input', () => $('soz').setCustomValidity(''));

  $('bitir').addEventListener('click', bitir);
  $('geri').addEventListener('click', tezgahaDon);
  $('indir').addEventListener('click', () => kaydet(kilimResmi(), dosyaAdi('kilim')));
  $('cal').addEventListener('click', cal);
  $('cek').addEventListener('click', () => { const r = fotografCek(dokuma.kilim, hasar); kipSec('oku'); resimOku(fotoTuvali(r)); });
  $('desen').addEventListener('click', () => { desenCiz($('desenTuval'), dokuma.kilim, `${taslak.kime || 'İlmek'}: ${dokuma.boy.ad.toLocaleLowerCase('tr-TR')}`); $('desenKutu').showModal(); });
  $('desenIndir').addEventListener('click', () => kaydet($('desenTuval'), dosyaAdi('desen')));
  $('desenKapat').addEventListener('click', () => $('desenKutu').close());
  $('resimKapat').addEventListener('click', () => $('resimKutu').close());

  const sesYaz = () => { $('sesDugme').textContent = taslak.ses ? 'Ses açık' : 'Ses kapalı'; };
  sesYaz();
  $('sesDugme').addEventListener('click', () => { taslak.ses = !taslak.ses; sakla(); sesYaz(); if (!taslak.ses) { saz.dur(); calDurumu(false); } });

  for (const [ad, a] of Object.entries(ARACLAR)) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: a.ad });
    b.dataset.arac = ad; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => aracSec(ad));
    $('araclar').append(b);
  }
  const onar = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Hepsini onar', className: 'sade' });
  onar.addEventListener('click', () => { hasar = hasarYap(dokuma.kilim); perdeyeKoy(); denetle(); });
  $('araclar').append(onar);
  if (!perde) document.querySelector('.yiprat').hidden = true;

  const p = $('perde');
  let basili = false;
  const yer = (e) => { const k = p.getBoundingClientRect(); return [e.clientX - k.left, e.clientY - k.top]; };
  p.addEventListener('pointerdown', (e) => {
    if (!arac) { gezin(...yer(e)); return; }
    basili = true;
    p.setPointerCapture(e.pointerId);
    yiprat(...yer(e));
  });
  let son = [0, 0];
  p.addEventListener('pointermove', (e) => {
    const [x, y] = yer(e);
    if (perde?.mercek) { perde.mercek = { ...perde.mercek, x, y }; perde.kirli = true; }
    if (!arac) { if (!saz.caliyor) gezin(x, y); return; }
    if (basili && ARACLAR[arac].surukle && Math.hypot(x - son[0], y - son[1]) > 5) { son = [x, y]; yiprat(x, y); }
  });
  for (const t of ['pointerup', 'pointercancel']) p.addEventListener(t, () => { basili = false; });
  p.addEventListener('pointerleave', () => { if (!saz.caliyor && asama !== 'dokunuyor' && !arac) gezin(-1, -1); });

  // Klavye: oklar hücre hücre gezdirir, boşluk seçili yıpratma aracını uygular.
  const imlec = { s: 0, k: null };
  p.addEventListener('keydown', (e) => {
    const yon = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!perde || asama === 'dokunuyor' || (!yon && e.key !== ' ')) return;
    e.preventDefault();
    const { en, boy } = dokuma.boy;
    imlec.k ??= boy - 1;                  // dokumanın başladığı alt sıradan gir
    imlec.s = Math.min(en - 1, Math.max(0, imlec.s + (yon?.[0] ?? 0)));
    imlec.k = Math.min(boy - 1, Math.max(0, imlec.k + (yon?.[1] ?? 0)));
    const { x, y } = hucreKose(imlec), [cx, cy] = perde.pikselBul(x + HUCRE / 2, y + HUCRE / 2);
    if (perde.mercek) { perde.mercek = { ...perde.mercek, x: cx, y: cy }; perde.kirli = true; }
    if (arac && !yon) yiprat(cx, cy);
    else if (!arac) gezin(cx, cy);
    else { hucreVurgula([hucreNo(dokuma.boy, imlec.s, imlec.k)].filter((n) => n !== undefined), 0.4); }
  });

  $('mercek').addEventListener('click', () => {
    const ac = !perde?.mercek;
    if (perde) { perde.mercek = ac ? { x: p.clientWidth / 2, y: p.clientHeight / 2, r: Math.min(130, p.clientWidth / 4), b: 5 } : null; perde.kirli = true; }
    $('mercek').setAttribute('aria-pressed', String(ac));
  });
  if (!perde) $('mercek').hidden = true;

  $('modDoku').addEventListener('click', () => kipSec('doku'));
  $('modOku').addEventListener('click', () => kipSec('oku'));
  $('sec').addEventListener('click', () => $('dosya').click());
  $('dosya').addEventListener('change', () => { const d = $('dosya').files[0]; $('dosya').value = ''; if (d) dosyaOku(d); });
  // Yayımlanan sayfanın çerçevesi kameraya izin vermez; çalışmayacak düğme gösterilmez.
  $('kamera').hidden = !navigator.mediaDevices?.getUserMedia || Boolean(globalThis.claude?.use);
  $('kamera').addEventListener('click', kameraAc);
  $('ornek').addEventListener('click', () => {
    kamerayiKapat();
    const d = dokumaKur({ ...BULUNMUS, tema: -1 }), h = hasarYap(d.kilim);
    let t = 11;
    const rast = () => { t = (t * 16807) % 2147483647; return t / 2147483647; };
    ARACLAR.cay.uygula(d.kilim, h, d.kilim.G * 0.68, d.kilim.Y * 0.36, rast);
    ARACLAR.yanik.uygula(d.kilim, h, d.kilim.G * 0.2, d.kilim.Y * 0.72, rast);
    h.var = true;
    resimOku(fotoTuvali(fotografCek(d.kilim, h, rast)));
  });
  $('koseOku').addEventListener('click', () => resimOku(foto.resim, foto.kose));
  $('muhurForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const no = okumaNo, dugme = $('muhurForm').querySelector('button');
    dugme.disabled = true;
    $('okuDurum').textContent = 'Mühür deneniyor.';
    const acik = await muhurAc(foto.sonuc.yuk, $('acSoz').value);
    dugme.disabled = false;
    if (no !== okumaNo) return;
    const metin = acik && genislet(acik);
    if (metin === null) { $('okuDurum').textContent = 'Bu söz mührü açmadı.'; $('acSoz').select(); return; }
    $('muhurForm').hidden = true;
    $('acSoz').value = '';
    $('mektup').hidden = false; $('mektup').textContent = metin;
    okumaBitti(foto.sonuc);
  });

  let tutulan = -1;
  const f = $('foto');
  const fotoYer = (e) => { const k = f.getBoundingClientRect(), m = fotoOlcu(); return m && [((e.clientX - k.left) * m.o - m.x) / m.k, ((e.clientY - k.top) * m.o - m.y) / m.k, m]; };
  f.addEventListener('pointerdown', (e) => {
    if (!foto.elle) return;
    const y = fotoYer(e);
    if (!y) return;
    const u = foto.kose.map((c) => Math.hypot(c[0] - y[0], c[1] - y[1]) * y[2].k / y[2].o);
    tutulan = u.indexOf(Math.min(...u));
    if (u[tutulan] > 44) { tutulan = -1; return; }
    f.setPointerCapture(e.pointerId); e.preventDefault();
  });
  f.addEventListener('pointermove', (e) => {
    if (tutulan < 0) return;
    const y = fotoYer(e);
    foto.kose[tutulan] = [Math.min(foto.resim.width, Math.max(0, y[0])), Math.min(foto.resim.height, Math.max(0, y[1]))];
    fotoCiz();
  });
  for (const t of ['pointerup', 'pointercancel']) f.addEventListener(t, () => { tutulan = -1; });
  let secili = 0;
  f.addEventListener('keydown', (e) => {
    if (!foto.elle) return;
    if (e.key >= '1' && e.key <= '4') { secili = +e.key - 1; $('okuDurum').textContent = `${secili + 1}. köşe seçili, oklarla taşı.`; return; }
    const yon = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!yon) return;
    e.preventDefault();
    const adim = (e.shiftKey ? 0.002 : 0.012) * foto.resim.width, k = foto.kose[secili];
    foto.kose[secili] = [Math.min(foto.resim.width, Math.max(0, k[0] + yon[0] * adim)), Math.min(foto.resim.height, Math.max(0, k[1] + yon[1] * adim))];
    fotoCiz();
  });
  f.addEventListener('touchstart', (e) => { if (foto.elle) e.preventDefault(); }, { passive: false });

  addEventListener('paste', (e) => { const d = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/')); if (d) { e.preventDefault(); dosyaOku(d); } });
  let derin = 0;
  addEventListener('dragenter', (e) => { if (e.dataTransfer?.types.includes('Files')) { derin++; $('birak').hidden = false; } });
  addEventListener('dragleave', () => { if (--derin <= 0) { derin = 0; $('birak').hidden = true; } });
  addEventListener('dragover', (e) => e.preventDefault());
  addEventListener('drop', (e) => { e.preventDefault(); derin = 0; $('birak').hidden = true; const d = e.dataTransfer?.files[0]; if (d) dosyaOku(d); });

  const boyut = new ResizeObserver(() => { if (!$('foto').hidden) fotoCiz(); else if (perde) perde.yerles(true); });
  boyut.observe(document.querySelector('.sahne'));
}

seritKur();
sozlukKur();
kurBaglantilar();
kunyeYaz('', KUNYE_BOS());
yenile();
perde?.yerles(true);
requestAnimationFrame(dongu);
setInterval(() => {
  // İndikten sonra salınım yavaşlar ama hiç durmaz; pencereden hafif rüzgâr geliyor.
  if (perde && asama === 'indi' && !sakin.matches) perde.durum.salin = 0.9 + 1.7 * Math.exp(-(performance.now() - salinSon) / 5000);
}, 50);
