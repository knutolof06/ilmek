// Geliştirme ve kamera için küçük yerel sunucu: http://localhost:4173
// Yalnız bu bilgisayara açıktır; src/ her istekte diskten okunur.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = resolve(dirname(fileURLToPath(import.meta.url)), 'src');
const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const kapi = Number(process.env.PORT) || 4173;

createServer(async (istek, yanit) => {
  try {
    const yol = decodeURIComponent(new URL(istek.url, 'http://x').pathname);
    const dosya = resolve(KOK, `.${yol === '/' ? '/index.html' : yol}`);
    if (!dosya.startsWith(KOK + sep) || !TUR[extname(dosya)]) throw new Error('yok');
    const icerik = await readFile(dosya);
    yanit.writeHead(200, { 'content-type': `${TUR[extname(dosya)]}; charset=utf-8`, 'cache-control': 'no-store' });
    yanit.end(icerik);
  } catch {
    yanit.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    yanit.end('Bulunamadı');
  }
}).listen(kapi, '127.0.0.1', () => console.log(`İlmek: http://localhost:${kapi}`));
