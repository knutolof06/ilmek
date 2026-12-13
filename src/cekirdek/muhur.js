// Mühürlü mektup: söz (parola) -> PBKDF2-SHA256 -> AES-256-GCM.
// Yük = tuz(8) ++ şifreli metin ++ doğrulama etiketi(12). Kilimde yer az olduğu için IV ayrıca
// taşınmaz: anahtar ile IV aynı tuzdan birlikte türetilir, tuz da HER mühürlemede yenilenir.

const TUZ = 8;
const ETIKET = 12;
const TUR = 600_000;
export const MUHUR_PAYI = TUZ + ETIKET;

async function turet(soz, tuz) {
  const ham = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(soz.normalize('NFC').trim()), 'PBKDF2', false, ['deriveBits'],
  );
  const bit = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: tuz, iterations: TUR }, ham, 384,
  ));
  const anahtar = await crypto.subtle.importKey('raw', bit.subarray(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { anahtar, iv: bit.slice(32, 44) };
}

export const muhurVar = () => Boolean(globalThis.crypto?.subtle);

export async function muhurle(bayt, soz) {
  if (!soz.trim()) throw new Error('Mühür sözü boş olamaz');
  const tuz = crypto.getRandomValues(new Uint8Array(TUZ));
  const { anahtar, iv } = await turet(soz, tuz);
  const sifreli = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, tagLength: ETIKET * 8 }, anahtar, bayt));
  const yuk = new Uint8Array(TUZ + sifreli.length);
  yuk.set(tuz);
  yuk.set(sifreli, TUZ);
  return yuk;
}

/** @returns {Promise<Uint8Array | null>} söz yanlışsa null */
export async function muhurAc(yuk, soz) {
  if (yuk.length < MUHUR_PAYI) return null;
  try {
    const { anahtar, iv } = await turet(soz, yuk.slice(0, TUZ));
    return new Uint8Array(await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, tagLength: ETIKET * 8 }, anahtar, yuk.slice(TUZ),
    ));
  } catch {
    return null;
  }
}
