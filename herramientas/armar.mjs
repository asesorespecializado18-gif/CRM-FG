// Arma index.html juntando las partes de src/ en el orden de src/orden.txt.
//
//   node herramientas/armar.mjs              → escribe index.html
//   node herramientas/armar.mjs --comprobar  → solo revisa que index.html esté al día con src/ (lo usan las pruebas en GitHub)
//
// El sitio publicado sigue siendo un solo index.html (igual que antes); src/ es donde se edita el código.
// No hay que instalar nada: solo Node.js.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(raiz, 'src');
const partes = readFileSync(join(src, 'orden.txt'), 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));

let html = '';
for (const parte of partes) {
  const ruta = join(src, parte);
  if (!existsSync(ruta)) { console.error(`Falta el archivo src/${parte} (está en src/orden.txt).`); process.exit(1); }
  let texto = readFileSync(ruta, 'utf8').replace(/\r\n/g, '\n');
  if (!texto.endsWith('\n')) texto += '\n';
  html += texto;
}

const destino = join(raiz, 'index.html');
if (process.argv.includes('--comprobar')) {
  const actual = existsSync(destino) ? readFileSync(destino, 'utf8') : '';
  if (actual !== html) {
    console.error('index.html no está al día con src/. Ejecute: node herramientas/armar.mjs  y suba también el index.html.');
    process.exit(1);
  }
  console.log(`index.html está al día (${partes.length} partes).`);
} else {
  writeFileSync(destino, html);
  console.log(`index.html armado con ${partes.length} partes (${(html.length / 1024 / 1024).toFixed(2)} MB).`);
}
