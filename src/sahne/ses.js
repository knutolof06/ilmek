// İlmek — ezgi ve ses katmanı.
// Üst kısım saf fonksiyonlar (Node'da test edilir), alt kısım Web Audio sınıfı.

// Bir ölçü: 9 sekizlik (aksak 2+2+2+3).
export const OLCU = 9;

// Makamlar: koma = oktav içinde 7 derecenin 53'lük bölmede konumu.
export const MAKAMLAR = {
  huseyni: { ad: 'Hüseynî', koma: [0, 8, 13, 22, 31, 39, 44] },
  ussak: { ad: 'Uşşak', koma: [0, 8, 13, 22, 31, 35, 44] },
  hicaz: { ad: 'Hicaz', koma: [0, 5, 17, 22, 31, 35, 44] },
  rast: { ad: 'Rast', koma: [0, 9, 17, 22, 31, 40, 48] },
  nihavend: { ad: 'Nihavend', koma: [0, 9, 13, 22, 31, 35, 44] },
};

// Ölçü içi gruplar: güçlü vuruşlar 0, 2, 4, 6.
const GRUPLAR = [
  { vurus: 0, uzunluk: 2 },
  { vurus: 2, uzunluk: 2 },
  { vurus: 4, uzunluk: 2 },
  { vurus: 6, uzunluk: 3 },
];

// Motif değerine (0..15) göre derece adımı; ağırlık ±1 tarafında.
const ADIMLAR = [1, -1, 1, 0, -1, 2, -2, 1, -1, -1, 1, 0, 2, -2, 1, -1];

const BASLANGIC_DERECE = 4; // 5. derece (indeks 4)
const EN_ALT = -1;
const EN_UST = 9;

function makamBul(makam) {
  const m = typeof makam === 'string'
    ? (Object.hasOwn(MAKAMLAR, makam) ? MAKAMLAR[makam] : undefined)
    : makam;
  if (!m || !Array.isArray(m.koma)) throw new RangeError(`Bilinmeyen makam: ${makam}`);
  return m;
}

// Derece negatif ya da 7'den büyük olabilir; oktav kayması floor ile hesaplanır.
export function frekans(makam, derece, kararHz = 220) {
  const { koma } = makamBul(makam);
  const oktav = Math.floor(derece / 7);
  const mod = derece - oktav * 7;
  return kararHz * 2 ** ((koma[mod] + 53 * oktav) / 53);
}

function motifNormalle(m) {
  const n = Number.isFinite(m) ? Math.trunc(m) : 0;
  return ((n % 16) + 16) % 16;
}

// Aralığın dışına çıkan derece yansıyarak geri döner.
function sinirla(d) {
  if (d > EN_UST) d = 2 * EN_UST - d;
  if (d < EN_ALT) d = 2 * EN_ALT - d;
  return Math.min(EN_UST, Math.max(EN_ALT, d));
}

function yuvarla(x) {
  return Math.round(x * 10000) / 10000;
}

// Bir motifin ürettiği nota süreleri. Tek motifli 2'lik grup bazen iki sekizlik,
// tek motifli 3'lük grup motif değerine göre çeşitlenir.
function sureDizisi(uzunluk, n, m, d) {
  if (n === 1 && uzunluk === 2 && m % 2 === 1) return [1, 1];
  if (n === 1 && uzunluk === 3) return [[3], [2, 1], [1, 2]][m % 3];
  return [d];
}

// Satırları (motif indeksleri) ezgiye çevirir. Deterministiktir.
export function ezgiYaz(satirlar, makam) {
  makamBul(makam);
  if (!Array.isArray(satirlar)) return [];

  const notalar = [];
  let derece = BASLANGIC_DERECE;
  let sonSatirIdx = -1;
  let sonSatir = null;

  for (let s = 0; s < satirlar.length; s++) {
    const tam = Array.isArray(satirlar[s]) ? satirlar[s] : [];
    if (tam.length === 0) continue;
    // Geniş kilimde satırın her motifi çalınırsa ezgi değil gürültü olur; 4-7 motif seçilir.
    const adet = Math.min(tam.length, 4 + (motifNormalle(tam[0]) % 4));
    const sutunlar = Array.from({ length: adet }, (_, i) => Math.floor(((i + 0.5) * tam.length) / adet));
    const satir = sutunlar.map((i) => tam[i]);

    const satirNotalari = [];
    // Motifler 4 gruba eşit dağıtılır; ilk gruplar bir fazla alır.
    const taban = Math.floor(satir.length / 4);
    const fazla = satir.length % 4;
    let motifIdx = 0;
    let sonM = 0;

    for (let k = 0; k < 4; k++) {
      const n = taban + (k < fazla ? 1 : 0);
      const grup = GRUPLAR[k];
      for (let q = 0; q < n; q++) {
        const idx = motifIdx + q;
        const m = motifNormalle(satir[idx]);
        sonM = m;
        const bas = yuvarla((q * grup.uzunluk) / n);
        const bit = q === n - 1 ? grup.uzunluk : yuvarla(((q + 1) * grup.uzunluk) / n);
        const parcalar = sureDizisi(grup.uzunluk, n, m, bit - bas);

        let imlec = grup.vurus + bas;
        parcalar.forEach((sure, i) => {
          const adim = ADIMLAR[m];
          derece = sinirla(derece + (i === 0 ? adim : Math.sign(adim)));
          const guclu = i === 0 && q === 0;
          satirNotalari.push({
            satir: s,
            sutun: sutunlar[idx],
            vurus: yuvarla(imlec),
            sure: yuvarla(sure),
            derece,
            siddet: yuvarla(Math.min(1, (guclu ? 0.85 : 0.6) + (m % 4) * 0.03)),
          });
          imlec += sure;
        });
      }
      motifIdx += n;
    }

    // Her 4. satır karara (0) veya güçlüye (4) bağlanır.
    if ((s + 1) % 4 === 0) {
      const hedef = sonM % 2 === 0 ? 0 : 4;
      satirNotalari[satirNotalari.length - 1].derece = hedef;
      derece = hedef;
    }

    notalar.push(...satirNotalari);
    sonSatirIdx = s;
    sonSatir = tam;
  }

  if (notalar.length === 0) return [];

  // Ezgi son nota: derece 0, 3 sekizlik. Son ölçünün 3'lük grubu buna göre yeniden kurulur.
  const kalan = notalar.filter((n) => !(n.satir === sonSatirIdx && n.vurus >= 6 - 1e-9));
  kalan.push({ satir: sonSatirIdx, sutun: sonSatir.length - 1, vurus: 6, sure: 3, derece: 0, siddet: 0.9 });
  return kalan;
}

// ---------------------------------------------------------------------------
// Tarayıcı katmanı. Modül import edildiğinde AudioContext oluşturulmaz.
// ---------------------------------------------------------------------------

const UFUK_SN = 0.3;   // zamanlayıcının önden planladığı süre
const TIK_MS = 100;    // zamanlayıcı tik aralığı

export class Saz {
  constructor() {
    this.ctx = null;
    this.hedef = null;
    this._tamponlar = new Map();
    this._gurultu = null;
    this._kaynaklar = new Set();
    this._zamanlar = new Set();
    this._tikKimligi = null;
    this._calisiyor = false;
  }

  get caliyor() {
    return this._calisiyor;
  }

  // Kullanıcı tıklamasında çağrılmalı; tarayıcıda AudioContext'i açar.
  async ac() {
    try {
      if (!this.ctx) {
        const Baglam = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!Baglam) return false;
        this.ctx = new Baglam();
        this._zinciriKur();
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return true;
    } catch {
      return false;
    }
  }

  _zinciriKur() {
    const ctx = this.ctx;
    this.hedef = ctx.createGain();
    this.hedef.gain.value = 0.9;

    const kompresor = ctx.createDynamicsCompressor();
    kompresor.threshold.value = -18;
    kompresor.knee.value = 12;
    kompresor.ratio.value = 4;
    kompresor.attack.value = 0.003;
    kompresor.release.value = 0.25;

    // Hafif oda hissi: kuru sinyale düşük seviyeli yankı eklenir.
    const oda = ctx.createConvolver();
    oda.buffer = this._impuls();
    const odaKazanc = ctx.createGain();
    odaKazanc.gain.value = 0.15;

    this.hedef.connect(kompresor);
    this.hedef.connect(oda);
    oda.connect(odaKazanc);
    odaKazanc.connect(kompresor);
    kompresor.connect(ctx.destination);
  }

  _impuls() {
    const ctx = this.ctx;
    const uzunluk = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(2, uzunluk, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const veri = buf.getChannelData(ch);
      for (let i = 0; i < uzunluk; i++) {
        veri[i] = (Math.random() * 2 - 1) * (1 - i / uzunluk) ** 3;
      }
    }
    return buf;
  }

  _gurultuTamponu() {
    if (!this._gurultu) {
      const sr = this.ctx.sampleRate;
      const uzunluk = Math.floor(sr * 0.05);
      this._gurultu = this.ctx.createBuffer(1, uzunluk, sr);
      const veri = this._gurultu.getChannelData(0);
      for (let i = 0; i < uzunluk; i++) veri[i] = Math.random() * 2 - 1;
    }
    return this._gurultu;
  }

  // Karplus-Strong: gecikme hattı = 1 periyot; her hz için bir kez üretilir.
  _tampon(hz) {
    const ctx = this.ctx;
    const sr = ctx.sampleRate;
    const gecikme = Math.max(2, Math.round(sr / hz - 0.5));
    // Gecikme tamsayı olmak zorunda; kalan fark çalma hızıyla kapatılır. Yoksa perde birkaç
    // sent kayar ve makamın komaları (22,6 sent) birbirine karışır.
    const hiz = (hz * (gecikme + 0.5)) / sr;
    const anahtar = gecikme;
    const onbellek = this._tamponlar.get(anahtar);
    if (onbellek) return { buf: onbellek, hiz };
    const uzunluk = Math.floor(sr * 3);
    const buf = ctx.createBuffer(1, uzunluk, sr);
    const veri = buf.getChannelData(0);

    for (let i = 0; i < gecikme; i++) veri[i] = Math.random() * 2 - 1;
    for (let i = gecikme; i < uzunluk; i++) {
      const onceki = i - gecikme - 1 >= 0 ? veri[i - gecikme - 1] : 0;
      veri[i] = 0.996 * 0.5 * (veri[i - gecikme] + onceki);
    }

    let tepe = 0;
    for (let i = 0; i < uzunluk; i++) tepe = Math.max(tepe, Math.abs(veri[i]));
    if (tepe > 0) for (let i = 0; i < uzunluk; i++) veri[i] = (veri[i] / tepe) * 0.9;

    this._tamponlar.set(anahtar, buf);
    return { buf, hiz };
  }

  _kaynakIzle(kaynak) {
    this._kaynaklar.add(kaynak);
    kaynak.onended = () => this._kaynaklar.delete(kaynak);
  }

  // Ahşap tarak vuruşu: kısa filtreli gürültü + alçak tok ses.
  kirkit(zaman = 0, siddet = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = Math.max(zaman, ctx.currentTime);

    const gurultu = ctx.createBufferSource();
    gurultu.buffer = this._gurultuTamponu();
    const bant = ctx.createBiquadFilter();
    bant.type = 'bandpass';
    bant.frequency.value = 2800;
    bant.Q.value = 1.5;
    const gurultuKazanc = ctx.createGain();
    gurultuKazanc.gain.setValueAtTime(0.8 * siddet, t);
    gurultuKazanc.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    gurultu.connect(bant);
    bant.connect(gurultuKazanc);
    gurultuKazanc.connect(this.hedef);
    gurultu.start(t);
    gurultu.stop(t + 0.05);
    this._kaynakIzle(gurultu);

    const tok = ctx.createOscillator();
    tok.type = 'sine';
    tok.frequency.setValueAtTime(170, t);
    tok.frequency.exponentialRampToValueAtTime(90, t + 0.12);
    const tokKazanc = ctx.createGain();
    tokKazanc.gain.setValueAtTime(0.5 * siddet, t);
    tokKazanc.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    tok.connect(tokKazanc);
    tokKazanc.connect(this.hedef);
    tok.start(t);
    tok.stop(t + 0.15);
    this._kaynakIzle(tok);
  }

  // Bağlama benzeri tel: iki tel, çok hafif akort farkıyla.
  tel(hz, zaman = 0, sureSn = 1, siddet = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = Math.max(zaman, ctx.currentTime);
    const sure = Math.max(0.05, sureSn) * 1.5 + 0.35;   // tel susturulmaz, sonraki notanın altında söner
    const seviye = Math.max(0.001, siddet);

    for (const f of [hz, hz * 1.002]) {
      const kaynak = ctx.createBufferSource();
      const { buf, hiz } = this._tampon(f);
      kaynak.buffer = buf;
      kaynak.playbackRate.value = hiz;
      const kazanc = ctx.createGain();
      kazanc.gain.setValueAtTime(0.5 * seviye, t);
      kazanc.gain.exponentialRampToValueAtTime(0.001, t + sure);
      kaynak.connect(kazanc);
      kazanc.connect(this.hedef);
      kaynak.start(t);
      kaynak.stop(t + sure + 0.05);
      this._kaynakIzle(kaynak);
    }
  }

  _sureliCagri(fn, at) {
    const gecikme = Math.max(0, (at - this.ctx.currentTime) * 1000);
    const kimlik = setTimeout(() => {
      this._zamanlar.delete(kimlik);
      fn();
    }, gecikme);
    this._zamanlar.add(kimlik);
  }

  // Notaları ileri zamanlamayla çalar. Her ölçünün 0. vuruşunda kirkit, 6.'da hafif kirkit.
  cal(notalar, opts = {}) {
    this.dur();
    if (!this.ctx || !Array.isArray(notalar) || notalar.length === 0) return false;

    const {
      sekizlikSn = 0.17,
      satirBasi = () => {},
      notaBasi = () => {},
      bitti = () => {},
      makam = 'huseyni',
      kararHz = 220,
    } = opts;

    const olaylar = [];
    const barlar = new Set();
    let bitisSn = 0;
    for (const nota of notalar) {
      const zaman = (nota.satir * OLCU + nota.vurus) * sekizlikSn;
      const sure = nota.sure * sekizlikSn;
      olaylar.push({ t: zaman, tip: 'nota', nota, hz: frekans(makam, nota.derece, kararHz), sure });
      bitisSn = Math.max(bitisSn, zaman + sure);
      barlar.add(nota.satir);
    }
    for (const satir of barlar) {
      const bar = satir * OLCU * sekizlikSn;
      olaylar.push({ t: bar, tip: 'satir', satir });
      olaylar.push({ t: bar, tip: 'kirkit', siddet: 1 });
      olaylar.push({ t: bar + 6 * sekizlikSn, tip: 'kirkit', siddet: 0.4 });
    }
    olaylar.sort((a, b) => a.t - b.t);

    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.1;
    let i = 0;

    const zamanla = (o, at) => {
      if (o.tip === 'nota') {
        this.tel(o.hz, at, o.sure, o.nota.siddet);
        this._sureliCagri(() => notaBasi(o.nota), at);
      } else if (o.tip === 'kirkit') {
        this.kirkit(at, o.siddet);
      } else {
        this._sureliCagri(() => satirBasi(o.satir), at);
      }
    };

    const tik = () => {
      const simdi = ctx.currentTime;
      while (i < olaylar.length && t0 + olaylar[i].t < simdi + UFUK_SN) {
        zamanla(olaylar[i], t0 + olaylar[i].t);
        i++;
      }
      if (i >= olaylar.length && this._tikKimligi !== null) {
        clearInterval(this._tikKimligi);
        this._tikKimligi = null;
      }
    };

    this._calisiyor = true;
    tik();
    if (i < olaylar.length) this._tikKimligi = setInterval(tik, TIK_MS);

    this._sureliCagri(() => {
      this._calisiyor = false;
      bitti();
    }, t0 + bitisSn + 0.05);

    return true;
  }

  // Her şeyi susturur ve zamanlayıcıları temizler.
  dur() {
    if (this._tikKimligi !== null) clearInterval(this._tikKimligi);
    this._tikKimligi = null;
    for (const kimlik of this._zamanlar) clearTimeout(kimlik);
    this._zamanlar.clear();
    for (const kaynak of this._kaynaklar) {
      try {
        kaynak.stop();
      } catch {
        // Zaten durmuş kaynaklar için hata yok sayılır.
      }
    }
    this._kaynaklar.clear();
    this._calisiyor = false;
  }
}
