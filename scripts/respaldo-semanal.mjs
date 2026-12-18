// Respaldo semanal del CRM FG: copia TODOS los datos de Firestore y los envía por correo,
// comprimidos, al administrador. Así queda una copia fuera de Firebase, en su Gmail.
//
// Uso:
//   node scripts/respaldo-semanal.mjs            → lee Firestore y envía el correo con el respaldo adjunto
//   node scripts/respaldo-semanal.mjs --prueba   → lee Firestore y solo guarda el archivo (no envía nada)
//
// Variables de entorno (secretos del repositorio en GitHub, los mismos de las alertas diarias):
//   FG_EMAIL, FG_PASSWORD        usuario administrador del CRM (para leer Firebase)
//   SMTP_USER, SMTP_PASSWORD     cuenta de Gmail que envía y su contraseña de aplicación
//   RESPALDO_PARA                opcional: a quién enviar el respaldo (por defecto, a FG_EMAIL)
//
// IMPORTANTE: el repositorio es público y los registros de las Actions también. Este script nunca
// imprime datos de clientes, solo cantidades. El respaldo solo sale por correo.
//
// El archivo es JSON comprimido con gzip (respaldo-crm-AAAA-MM-DD.json.gz). Guarda cada documento con
// su ruta completa y sus campos tal como los entrega la API de Firestore, así se puede restaurar sin
// perder tipos (fechas, números): ver scripts/restaurar-respaldo.mjs.

import fs from 'node:fs';
import zlib from 'node:zlib';

const FIREBASE_API_KEY = 'AIzaSyADrF8yx_O0fIolJl2zutFtgi5VbyPv52c'; // la misma clave pública que usa index.html
const FIREBASE_PROJECT = 'crm-fg-21ec0';
const BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents`;
// Los respaldos que el propio CRM guarda dentro de Firebase son copias de lo mismo: no se repiten aquí.
const OMITIR = new Set(['crm_respaldos_automaticos']);
const LIMITE_ADJUNTO = 24 * 1024 * 1024; // Gmail acepta adjuntos de hasta 25 MB

const soloPrueba = process.argv.includes('--prueba');
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());

async function iniciarSesion() {
  const FG_EMAIL = (process.env.FG_EMAIL || '').trim(), FG_PASSWORD = (process.env.FG_PASSWORD || '').trim();
  if (!FG_EMAIL || !FG_PASSWORD) throw new Error('Faltan FG_EMAIL y FG_PASSWORD para leer el CRM.');
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: FG_EMAIL, password: FG_PASSWORD, returnSecureToken: true }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error('No se pudo iniciar sesión en el CRM: ' + (j.error && j.error.message));
  return j.idToken;
}

async function pedir(token, url, opciones = {}) {
  for (let intento = 1; ; intento++) {
    const r = await fetch(url, { ...opciones, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
    if (r.ok) return r.json();
    if (intento < 4 && (r.status === 429 || r.status >= 500)) { await new Promise(ok => setTimeout(ok, 2000 * intento)); continue; }
    throw new Error(`Firestore respondió ${r.status} en ${url.replace(BASE, '')}`);
  }
}

// Colecciones directamente debajo de `ruta` ('' = raíz)
async function listarColecciones(token, ruta) {
  const ids = [];
  let pageToken = '';
  do {
    const j = await pedir(token, `${BASE}${ruta ? '/' + ruta : ''}:listCollectionIds`, {
      method: 'POST', body: JSON.stringify({ pageSize: 300, ...(pageToken ? { pageToken } : {}) }),
    });
    ids.push(...(j.collectionIds || []));
    pageToken = j.nextPageToken || '';
  } while (pageToken);
  return ids;
}

// Copia una colección completa y, dentro de cada documento, sus subcolecciones
async function copiarColeccion(token, ruta, salida) {
  let pageToken = '';
  do {
    // showMissing incluye los "documentos fantasma" que solo existen porque tienen subcolecciones
    const j = await pedir(token, `${BASE}/${ruta}?pageSize=300&showMissing=true${pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : ''}`);
    // Buscar subcolecciones cuesta una lectura por documento: se hace en las colecciones chicas (como "crm")
    // y en los documentos fantasma. Las colecciones grandes del CRM (clientes, ventas…) no tienen subcolecciones.
    const chica = !pageToken && !j.nextPageToken && (j.documents || []).length <= 50;
    for (const d of j.documents || []) {
      const rutaDoc = d.name.split('/documents/')[1];
      const existe = !!d.createTime;
      if (existe) salida.push({ ruta: rutaDoc, campos: d.fields || {}, actualizado: d.updateTime || null });
      if (chica || !existe) for (const sub of await listarColecciones(token, rutaDoc)) await copiarColeccion(token, `${rutaDoc}/${sub}`, salida);
    }
    pageToken = j.nextPageToken || '';
  } while (pageToken);
}

async function enviarCorreo(archivo, nombre, resumen) {
  const SMTP_USER = (process.env.SMTP_USER || '').trim(), SMTP_PASSWORD = (process.env.SMTP_PASSWORD || '').replace(/\s+/g, '');
  const para = (process.env.RESPALDO_PARA || process.env.FG_EMAIL || '').trim();
  if (!SMTP_USER || !SMTP_PASSWORD) throw new Error('Faltan SMTP_USER y SMTP_PASSWORD para enviar el correo.');
  if (!para) throw new Error('No hay destinatario: falta RESPALDO_PARA o FG_EMAIL.');
  const nodemailer = (await import('nodemailer')).default;
  const t = nodemailer.createTransport({ service: 'gmail', auth: { user: SMTP_USER, pass: SMTP_PASSWORD } });
  const filas = resumen.map(([c, n]) => `<tr><td style="padding:2px 12px 2px 0">${c}</td><td style="text-align:right">${n}</td></tr>`).join('');
  await t.sendMail({
    from: `"FG CRM - Respaldos" <${SMTP_USER}>`,
    to: para,
    subject: `🗄️ Respaldo semanal del CRM FG — ${hoy.split('-').reverse().join('/')}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">
      <p>Adjunto va la copia de seguridad de <b>todos los datos del CRM</b> al ${hoy.split('-').reverse().join('/')}.</p>
      <p><b>No borre este correo.</b> Si algún día se borra algo por error, este archivo sirve para recuperarlo.
      Guarde al menos los de las últimas semanas. No lo reenvíe: contiene los datos de todos los clientes.</p>
      <table style="font-size:13px;color:#444">${filas}</table>
      <p style="color:#888;font-size:12px">Archivo: ${nombre} (${(archivo.length / 1024).toFixed(0)} KB, JSON comprimido).
      Para restaurarlo, pídaselo a Claude o use scripts/restaurar-respaldo.mjs del repositorio CRM-FG.</p></div>`,
    attachments: [{ filename: nombre, content: archivo, contentType: 'application/gzip' }],
  });
}

const token = await iniciarSesion();
const documentos = [];
const raiz = (await listarColecciones(token, '')).filter(c => !OMITIR.has(c));
for (const c of raiz) await copiarColeccion(token, c, documentos);

const porColeccion = {};
documentos.forEach(d => { const c = d.ruta.split('/')[0]; porColeccion[c] = (porColeccion[c] || 0) + 1; });
const resumen = Object.entries(porColeccion).sort();
const respaldo = { formato: 'fg-respaldo-firestore-v1', proyecto: FIREBASE_PROJECT, fecha: hoy, creado: new Date().toISOString(), omitidas: [...OMITIR], documentos };
const archivo = zlib.gzipSync(Buffer.from(JSON.stringify(respaldo)), { level: 9 });
const nombre = `respaldo-crm-${hoy}.json.gz`;

// Solo cantidades en el registro (es público)
console.log(`Respaldo ${hoy}: ${documentos.length} documentos, ${(archivo.length / 1024).toFixed(0)} KB comprimido.`);
resumen.forEach(([c, n]) => console.log(`  ${c}: ${n}`));

if (!documentos.length) throw new Error('El respaldo salió vacío: revise el usuario FG_EMAIL y las reglas de Firestore.');
if (archivo.length > LIMITE_ADJUNTO) throw new Error(`El respaldo pesa ${(archivo.length / 1048576).toFixed(1)} MB y no cabe en un correo de Gmail (25 MB).`);

if (soloPrueba) {
  fs.writeFileSync(nombre, archivo);
  console.log(`Modo prueba: guardado en ${nombre}, no se envió nada.`);
} else {
  await enviarCorreo(archivo, nombre, resumen);
  console.log('Respaldo enviado por correo.');
}
