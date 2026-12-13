// Sahne: tezgâh, çözgü telleri, kilim. Bütün iplik dokusu tek bir parça gölgelendiricide
// hesaplanır; her tuşta yalnız ilmek haritası (birkaç yüz KB) yeniden yüklenir.

import { HUCRE, KENAR, KUSAK } from '../kilim/yerlesim.js';

const KOSE = `#version 300 es
in vec2 k; void main(){ gl_Position = vec4(k, 0., 1.); }`;

const PARCA = `#version 300 es
precision highp float;
uniform sampler2D uIlmek;      // R: renk no, G: parlatma, B: leke, A: yanık
uniform vec3 uRenk[8];
uniform vec2 uTuval, uKok, uGY;
uniform float uS, uT, uSalin, uF, uTezgah, uKarart;
uniform vec4 uMercek;          // x, y, yarıçap, büyütme (piksel)
out vec4 o;

float kar(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float yum(float x){ float i = floor(x), f = x - i; f = f*f*(3.-2.*f); return mix(kar(vec2(i, 7.)), kar(vec2(i+1., 7.)), f); }
vec4 ust(vec4 a, vec4 b){ return a + b * (1. - a.a); }

// Uzaktan bakınca teller seçilmez olur; o zaman birkaç tel tek kalın tel gibi çizilir.
float telAra(float x, float b){ float n = b > 3.2 ? 1. : b > 1.5 ? 3. : 4.; return abs(fract(x / n) - .5) * 2.; }
float telVar(float t){ return 1. - smoothstep(.36, .6, t); }

vec4 ahsap(float boyuna, float enine){            // enine: -1..1 silindir kesiti
  float damar = yum(boyuna * .9 + yum(enine * 6. + 3.) * 3.) * .5 + yum(enine * 14. + yum(boyuna * .07) * 8.) * .5;
  float i = sqrt(max(0., 1. - enine * enine));
  return vec4(mix(vec3(.30,.185,.11), vec3(.55,.37,.22), damar) * (.38 + .72 * i) , 1.);
}

// Kilimin ve çözgünün rengi; p ilmek cinsinden konum, b: ekranda bir ilmeğin pikseli
vec4 kumas(vec2 p, float b, out float ort){
  ort = 0.;
  float w = 0., dw = 0., v = clamp(p.y / uGY.y, 0., 1.15), a = uSalin * pow(v, 1.2);
  float f1 = p.x * .050 + uT * .8 + p.y * .008, f2 = p.x * .023 - uT * .5 + 1.3;
  w = sin(f1) + .7 * sin(f2); dw = cos(f1) + .5 * cos(f2);
  p.x += dw * a * 1.1; p.y += w * a * .9;
  float kivrim = 1. + dw * a * .085;

  float ince = smoothstep(2.2, 4.5, b);
  if (p.x < 0. || p.x >= uGY.x) return vec4(0.);

  // Çözgü telleri ve saçak
  float tel = telAra(p.x, b);
  vec3 yun = uRenk[1];
  if (p.y < 0. || p.y >= uGY.y) {
    float d = p.y < 0. ? -p.y : p.y - uGY.y, sacak = 1. - uTezgah;
    if (sacak < .5) return vec4(0.);
    float t = floor(p.x / 4.), uz = 7.5 + 3.5 * kar(vec2(t, p.y < 0. ? 3. : 5.));
    float ya = (kar(vec2(t, 9.)) - .5) * .3 * max(0., d - 1.6);
    float u = abs((p.x - t * 4. - 2. - ya) / 4.);
    float ac = d < 1.6 ? .46 - .16 * d : .2 + .022 * (d - 1.6);
    if (d > uz || u > ac) return vec4(0.);
    ort = 1.;
    return vec4(yun * kivrim * (.72 + .26 * abs(sin((p.x - ya) * 4.4)) - (abs(d - 1.6) < .5 ? .14 : 0.)), 1.);
  }

  // Dokuma cephesi: satırlar alttan yukarı, mekik bir soldan bir sağdan
  float s = (uGY.y - p.y - ${(KENAR + KUSAK).toFixed(1)}) / ${HUCRE.toFixed(1)}, sn = floor(s);
  float ux = (p.x - ${KENAR.toFixed(1)}) / (uGY.x - ${(2 * KENAR).toFixed(1)});
  if (mod(sn, 2.) > .5) ux = 1. - ux;
  bool dokundu = sn < floor(uF) || (sn == floor(uF) && ux < fract(uF));
  if (!dokundu) {
    return vec4(yun * (.94 - .3 * tel), 1.) * telVar(tel) * uTezgah;
  }

  ort = 1.;
  ivec2 n = ivec2(p);
  vec4 t = texelFetch(uIlmek, n, 0);
  int r = int(t.r * 255. + .5);
  vec3 c = uRenk[r];
  // Abraş: boya partisi farkı
  c *= 1. + (yum(p.y / 23. + float(r) * 7.3) - .5) * .16;
  vec2 ip = vec2(p.x * 2., p.y * 3.);
  float sira = floor(ip.y); ip.x += .5 * mod(sira, 2.);
  vec2 f = fract(ip) * 2. - 1.;
  float tum = 1. - .5 * dot(f, f);
  float isik = .80 + .27 * tum + .10 * (kar(vec2(floor(ip.x), sira)) - .5) - .05 * f.y;
  if (fract(p.x) < .16 && n.x > 0 && int(texelFetch(uIlmek, n - ivec2(1, 0), 0).r * 255. + .5) != r) isik *= .78;
  c *= mix(.97, isik, ince) * kivrim;
  // Çay lekesi
  c = mix(c, c * vec3(.62, .43, .26) + vec3(.05, .025, .0), t.b * .85);
  // Yanık: önce kararır, sonra delinir
  if (t.a > .9) { ort = 0.; return vec4(0.); }
  c = mix(c, vec3(.045, .03, .025), min(1., t.a * 1.6));
  // Seçili motifler aydınlık kalır, ötekiler çekilir
  c *= 1. - uKarart * .52 * (1. - t.g);
  c += t.g * (1. - uKarart) * .16;
  return vec4(c, 1.);
}

void main(){
  vec2 q = vec2(gl_FragCoord.x, uTuval.y - gl_FragCoord.y);
  float b = uS, cam = 0.;
  if (uMercek.z > 0.) {
    float d = distance(q, uMercek.xy);
    if (d < uMercek.z) { q = uMercek.xy + (q - uMercek.xy) / uMercek.w; b *= uMercek.w; }
    cam = d;
  }
  float ad = 1. / (b / uS);
  vec4 top = vec4(0.); float ort = 0., e;
  top += kumas((q + vec2(-.375, -.125) * ad - uKok) / uS, b, e); ort += e;
  top += kumas((q + vec2( .125, -.375) * ad - uKok) / uS, b, e); ort += e;
  top += kumas((q + vec2( .375,  .125) * ad - uKok) / uS, b, e); ort += e;
  top += kumas((q + vec2(-.125,  .375) * ad - uKok) / uS, b, e); ort += e;
  top *= .25; ort *= .25;

  vec2 p = (q - uKok) / uS;
  // Tezgâh: iki yan direk, iki leven
  if (uTezgah > 0.) {
    float kal = 5.5, ac = (1. - uTezgah) * 60.;
    vec4 t = vec4(0.);
    float xl = (p.x + 13. + ac) / 5., xr = (p.x - uGY.x - 13. - ac) / 5.;
    if (p.y > -30. && p.y < uGY.y + 30.) {
      if (abs(xl) < 1.) t = ahsap(p.y * .12, xl);
      if (abs(xr) < 1.) t = ahsap(p.y * .12 + 40., xr);
    }
    if (p.x > -22. - ac && p.x < uGY.x + 22. + ac) {
      float yu = (p.y + 10.) / kal, ya = (p.y - uGY.y - 10. - ac) / kal;
      if (abs(yu) < 1.) t = ahsap(p.x * .12 + 80., yu);
      if (abs(ya) < 1.) t = ahsap(p.x * .12 + 120., ya);
    }
    // Çözgü levene sarılır
    if (p.x > 0. && p.x < uGY.x && (p.y < 0. || p.y > uGY.y)) {
      float d = p.y < 0. ? -p.y : p.y - uGY.y, tel = telAra(p.x, b);
      if (d < 14.) {
        float al = telVar(tel) * step(.5, uTezgah);
        float yuv = d > 4.5 ? sqrt(max(0., 1. - pow((d - 10.) / 5.5, 2.))) * .8 + .2 : 1.;
        t = ust(vec4(uRenk[1] * yuv * .9, 1.) * al, t);
      }
    }
    top = ust(top, t);
  } else if (uTezgah > -.5) {
    // Duvardaki çıta
    float yu = (p.y + 4.) / 3.2;
    if (abs(yu) < 1. && p.x > -9. && p.x < uGY.x + 9.) top = ust(ahsap(p.x * .12 + 80., yu) * step(abs(yu), 1.), top);
  }

  // Duvara düşen gölge
  vec2 g = p - vec2(5., 7.);
  vec2 dis = max(max(-g, g - uGY), 0.);
  float golge = (1. - smoothstep(0., 13., length(dis))) * .34 * mix(1., clamp((uF + 4.) / 8., 0., 1.), step(.01, uTezgah));
  o = ust(top, vec4(vec3(.02, .03, .1) * golge, golge));

  if (uMercek.z > 0. && abs(cam - uMercek.z) < 3.5) o = vec4(vec3(.96), 1.);
}`;

export class Perde {
  /** @returns {Perde | null} WebGL2 yoksa null */
  static ac(tuval) {
    const gl = tuval.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
    return gl ? new Perde(tuval, gl) : null;
  }

  constructor(tuval, gl) {
    this.tuval = tuval;
    this.gl = gl;
    this.kilim = null;
    this.durum = { f: 99, tezgah: 1, salin: 0, karart: 0 };
    this.mercek = null;
    this.hedef = null;
    this.simdi = null;
    this.kirli = true;
    this.kur();
    tuval.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.kayip = true; });
    tuval.addEventListener('webglcontextrestored', () => { this.kayip = false; this.kur(); if (this.kilim) this.yukle(); });
  }

  kur() {
    const { gl } = this;
    const derle = (tur, kod) => {
      const g = gl.createShader(tur);
      gl.shaderSource(g, kod); gl.compileShader(g);
      if (!gl.getShaderParameter(g, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(g));
      return g;
    };
    const p = gl.createProgram();
    gl.attachShader(p, derle(gl.VERTEX_SHADER, KOSE));
    gl.attachShader(p, derle(gl.FRAGMENT_SHADER, PARCA));
    gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const k = gl.getAttribLocation(p, 'k');
    gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, v);
    this.yer = new Proxy({}, { get: (o, ad) => (o[ad] ??= gl.getUniformLocation(p, ad)) });
  }

  /** @param kilim kilimKur çıktısı @param {{vurgu?, leke?, yanik?}} katman ilmek boyunda Uint8Array'ler */
  kilimKoy(kilim, katman = {}) {
    const degisti = !this.kilim || this.kilim.G !== kilim.G || this.kilim.Y !== kilim.Y;
    this.kilim = kilim;
    this.katman = katman;
    this.yukle();
    if (degisti) this.yerles();
  }

  yukle() {
    const { gl, kilim: { G, Y, harita, boya }, katman: { vurgu, leke, yanik } } = this;
    const d = (this.tampon?.length === G * Y * 4 ? this.tampon : (this.tampon = new Uint8Array(G * Y * 4)));
    for (let i = 0, p = 0; i < harita.length; i++, p += 4) {
      d[p] = harita[i];
      d[p + 1] = vurgu ? vurgu[i] : 0;
      d[p + 2] = leke ? leke[i] : 0;
      d[p + 3] = yanik ? yanik[i] : 0;
    }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, G, Y, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    const r = new Float32Array(24);
    boya.renkler.forEach((x, i) => r.set(x.rgb.map((v) => v / 255), i * 3));
    gl.uniform3fv(this.yer.uRenk, r);
    this.kirli = true;
  }

  /** Kilimi tuvale ortalar. Pay: direkler, levenler, saçak. */
  yerles(aninda = false) {
    const oran = Math.min(globalThis.devicePixelRatio || 1, 2);
    const en = Math.round(this.tuval.clientWidth * oran), boy = Math.round(this.tuval.clientHeight * oran);
    if (!en || !boy || !this.kilim) return;
    if (this.tuval.width !== en || this.tuval.height !== boy) { this.tuval.width = en; this.tuval.height = boy; aninda = true; }
    this.oran = oran;
    const { G, Y } = this.kilim;
    const s = Math.min(en / (G + 46), boy / (Y + 46));
    this.hedef = { s, x: (en - G * s) / 2, y: (boy - Y * s) / 2 };
    if (aninda || !this.simdi) this.simdi = { ...this.hedef };
    this.kirli = true;
  }

  /** CSS pikselinden ilmeğe. */
  ilmekBul(x, y) {
    if (!this.simdi) return null;
    const { s, x: ox, y: oy } = this.simdi;
    const i = (x * this.oran - ox) / s, j = (y * this.oran - oy) / s;
    return i >= 0 && j >= 0 && i < this.kilim.G && j < this.kilim.Y ? { x: Math.floor(i), y: Math.floor(j) } : null;
  }

  /** İlmekten CSS pikseline. */
  pikselBul(x, y) {
    const { s, x: ox, y: oy } = this.simdi;
    return [(x * s + ox) / this.oran, (y * s + oy) / this.oran];
  }

  ciz(sn) {
    if (!this.kilim || this.kayip || !this.simdi) return;
    const { gl, yer, simdi, hedef, durum } = this;
    // Adım kare hızına değil geçen süreye bağlı: 60 Hz ile 240 Hz ekranda aynı görünür.
    const gecen = Math.min(0.1, sn - (this.sonKare ?? sn)), pay = 1 - Math.exp(-gecen * 11);
    this.sonKare = sn;
    let oynadi = false;
    for (const a of ['s', 'x', 'y']) {
      const f = hedef[a] - simdi[a];
      if (Math.abs(f) > (a === 's' ? 0.002 : 0.2)) { simdi[a] += f * pay; oynadi = true; } else simdi[a] = hedef[a];
    }
    if (!oynadi && !this.kirli && (durum.salin === 0 || sn - (this.sonCizim ?? 0) < 0.015)) return;
    this.sonCizim = sn;
    this.kirli = false;
    gl.viewport(0, 0, this.tuval.width, this.tuval.height);
    gl.uniform2f(yer.uTuval, this.tuval.width, this.tuval.height);
    gl.uniform2f(yer.uKok, simdi.x, simdi.y);
    gl.uniform2f(yer.uGY, this.kilim.G, this.kilim.Y);
    gl.uniform1f(yer.uS, simdi.s);
    gl.uniform1f(yer.uT, sn);
    gl.uniform1f(yer.uSalin, durum.salin);
    gl.uniform1f(yer.uF, durum.f);
    gl.uniform1f(yer.uTezgah, durum.tezgah);
    gl.uniform1f(yer.uKarart, durum.karart);
    const m = this.mercek;
    gl.uniform4f(yer.uMercek, (m?.x ?? 0) * this.oran, (m?.y ?? 0) * this.oran, (m?.r ?? 0) * this.oran, m?.b ?? 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
