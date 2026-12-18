// Restaura en Firestore un respaldo creado por scripts/respaldo-semanal.mjs (respaldo-crm-AAAA-MM-DD.json.gz).
//
// Uso (siempre se prueba primero sin --confirmar):
//   node scripts/restaurar-respaldo.mjs respaldo.json.gz                         → solo muestra qué contiene
//   node scripts/restaurar-respaldo.mjs respaldo.json.gz --coleccion crm_ventas  → limita a una colección
//   node scripts/restaurar-respaldo.mjs respaldo.json.gz --documento crm_ventas/abc123  → limita a un documento
//   … --confirmar                                                                → escribe en Firestore
//
// Escribir reemplaza cada documento elegido por su versión del respaldo. No borra documentos que se
// hayan creado después del respaldo. Antes de restaurar, guarde un respaldo nuevo (☁ Respaldos automáticos
// en el CRM o node scripts/respaldo-semanal.mjs --prueba) por si hay que volver atrás.
//
// Variables de entorno: FG_EMAIL, FG_PASSWORD (usuario administrador del CRM).

import fs from 'node:fs';
import zlib from 'node:zlib';

const FIREBASE_API_KEY = 'AIzaSyADrF8yx_O0fIolJl2zutFtgi5VbyPv52c';
const FIREBASE_PROJECT = 'crm-fg-21ec0';
const BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents`;

const args = process.argv.slice(2);
const arg = n => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
const ruta = args.find(a => !a.startsWith('--') && a !== arg('--coleccion') && a !== arg('--documento'));
if (!ruta) { console.error('Indique el archivo del respaldo.'); process.exit(1); }

const crudo = fs.readFileSync(ruta);
const respaldo = JSON.parse((ruta.endsWith('.gz') ? zlib.gunzipSync(crudo) : crudo).toString('utf8'));
if (respaldo.formato !== 'fg-respaldo-firestore-v1') { console.error('El archivo no es un respaldo de Firestore del CRM FG.'); process.exit(1); }

const coleccion = arg('--coleccion'), documento = arg('--documento');
const elegidos = respaldo.documentos.filter(d =>
  (!coleccion || d.ruta === coleccion || d.ruta.startsWith(coleccion + '/')) && (!documento || d.ruta === documento));

const cuenta = {};
elegidos.forEach(d => { const c = d.ruta.split('/')[0]; cuenta[c] = (cuenta[c] || 0) + 1; });
console.log(`Respaldo del ${respaldo.fecha}: ${respaldo.documentos.length} documentos en total, ${elegidos.length} elegidos.`);
Object.entries(cuenta).sort().forEach(([c, n]) => console.log(`  ${c}: ${n}`));

if (!args.includes('--confirmar')) { console.log('\nNo se escribió nada. Agregue --confirmar para restaurar.'); process.exit(0); }

const FG_EMAIL = (process.env.FG_EMAIL || '').trim(), FG_PASSWORD = (process.env.FG_PASSWORD || '').trim();
if (!FG_EMAIL || !FG_PASSWORD) { console.error('Faltan FG_EMAIL y FG_PASSWORD.'); process.exit(1); }
const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: FG_EMAIL, password: FG_PASSWORD, returnSecureToken: true }),
});
const sesion = await r.json();
if (!r.ok) { console.error('No se pudo iniciar sesión: ' + (sesion.error && sesion.error.message)); process.exit(1); }

let hechos = 0;
for (const d of elegidos) {
  const w = await fetch(`${BASE}/${d.ruta}`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${sesion.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: d.campos }),
  });
  if (!w.ok) { console.error(`Falló ${d.ruta}: ${w.status}. Se restauraron ${hechos} de ${elegidos.length}.`); process.exit(1); }
  if (++hechos % 100 === 0) console.log(`  ${hechos} de ${elegidos.length}…`);
}
console.log(`Listo: ${hechos} documentos restaurados.`);
