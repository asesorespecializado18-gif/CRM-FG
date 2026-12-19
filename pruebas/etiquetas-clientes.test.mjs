// Importar etiquetas de clientes (etiquetarClientes[] en fg-acciones-v1): por póliza, por nombre, sin borrar datos y sin duplicar.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirCRM, terminar } from './ayudantes.mjs';
import { datosEjemplo } from './datos-ejemplo.mjs';

let app;
before(async () => {
  const d = datosEjemplo();
  d.ventas.find(v => v.id === 'v2').numeroPoliza = '0070999888';
  app = await abrirCRM(d);
});
after(async () => { assert.deepEqual(app.errores, [], 'errores de JavaScript en la página'); await app.cerrar(); await terminar(); });
const cliente = id => app.crm(`state.clientes.find(c => c.id === ${JSON.stringify(id)})`);
const importar = data => app.crm(`importarAccionesCorreo(${JSON.stringify(data)}); window.__ultimoImportAcciones`);

const carga = { formato:'fg-acciones-v1', etiquetarClientes:[
  { polizas:['70999888'], nombres:['TRANSPORTES EJEMPLO E.I.R.L.'], etiqueta:'av_premium', quitarEtiquetas:['av_premium','av_alto'], nota:'Alto valor 2026: puesto 1' },
  { nombres:['EMPRESA EJEMPLO S.A.C.'], etiqueta:'av_alto', quitarEtiquetas:['av_premium','av_alto'], nota:'Alto valor 2026: puesto 2' },
  { nombres:['NADIE QUE EXISTA'], etiqueta:'av_alto' },
]};

test('etiqueta por N° de póliza (con ceros a la izquierda) y por nombre parecido, sin borrar etiquetas ni observaciones', async () => {
  const antes1 = await cliente('c1');
  const r = await importar(carga);
  assert.equal(r.etiquetados, 2);
  assert.deepEqual(r.noEncontrados, ['NADIE QUE EXISTA']);
  const c4 = await cliente('c4'), c1 = await cliente('c1');
  assert.deepEqual(c4.etiquetas, ['av_premium']);
  assert.equal(c4.datosAdicionales, 'Alto valor 2026: puesto 1');
  assert.deepEqual(c1.etiquetas, ['vip', 'av_alto'], 'conserva VIP');
  assert.equal(c1.datosAdicionales, antes1.datosAdicionales + '\nAlto valor 2026: puesto 2', 'la nota se agrega al final');
});

test('cargar dos veces no duplica nada', async () => {
  const r = await importar(carga);
  assert.equal(r.etiquetados, 0);
  assert.deepEqual((await cliente('c4')).etiquetas, ['av_premium']);
  assert.equal((await cliente('c4')).datosAdicionales, 'Alto valor 2026: puesto 1');
});

test('un cliente que cambia de segmento pierde la etiqueta anterior', async () => {
  const r = await importar({ formato:'fg-acciones-v1', etiquetarClientes:[{ clienteId:'c4', etiqueta:'av_alto', quitarEtiquetas:['av_premium','av_alto'] }] });
  assert.equal(r.etiquetados, 1);
  assert.deepEqual((await cliente('c4')).etiquetas, ['av_alto']);
});
