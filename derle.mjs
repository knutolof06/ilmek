// src/ -> dist/ilmek.html: bağımlılıksız, tek dosya. Çift tıklayınca da açılır
// (tarayıcılar file:// üzerinden ES modülü yüklemediği için modüller tek betikte birleşir).

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(KOK, 'src');

export function derle() {
  const sira = [], goruldu = new Map();
  const ad = (yol) => relative(SRC, yol).replaceAll('\\', '/');
  const gez = (yol) => {
    if (goruldu.get(yol) === 'bitti') return;
    if (goruldu.has(yol)) throw new Error(`Döngüsel bağımlılık: ${ad(yol)}`);
    goruldu.set(yol, 'geziliyor');
    let kod = readFileSync(yol, 'utf8');
    kod = kod.replace(/^import\s*\{([^}]*)\}\s*from\s*'([^']+)';[ \t]*$/gm, (_, adlar, kaynak) => {
      const hedef = resolve(dirname(yol), kaynak);
      gez(hedef);
      return `const {${adlar.replace(/\bas\b/g, ':')}} = M[${JSON.stringify(ad(hedef))}];`;
    });
    const disari = [];
    kod = kod.replace(/^export\s+(async\s+function|function\*?|class|const)\s+([\p{L}$_][\p{L}\p{N}$_]*)/gmu, (_, tur, isim) => { disari.push(isim); return `${tur} ${isim}`; });
    const kalan = kod.match(/^(import|export)\b.*$/m);
    if (kalan) throw new Error(`Derleyicinin tanımadığı satır (${ad(yol)}): ${kalan[0]}`);
    sira.push(`// ${ad(yol)}\nM[${JSON.stringify(ad(yol))}] = (() => {\n${kod}\nreturn { ${disari.join(', ')} };\n})();`);
    goruldu.set(yol, 'bitti');
  };
  gez(resolve(SRC, 'uygulama.js'));
  const betik = `'use strict';\n{\nconst M = Object.create(null);\n${sira.join('\n\n')}\n}`;
  if (/<\/script/i.test(betik)) throw new Error('Betik </script içeriyor');
  return readFileSync(resolve(SRC, 'index.html'), 'utf8')
    .replace('<link rel="stylesheet" href="stil.css">', () => `<style>\n${readFileSync(resolve(SRC, 'stil.css'), 'utf8')}</style>`)
    .replace('<script type="module" src="uygulama.js"></script>', () => `<script>\n${betik}\n</script>`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = derle();
  mkdirSync(resolve(KOK, 'dist'), { recursive: true });
  writeFileSync(resolve(KOK, 'dist', 'ilmek.html'), html);
  console.log(`dist/ilmek.html: ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`);
}
