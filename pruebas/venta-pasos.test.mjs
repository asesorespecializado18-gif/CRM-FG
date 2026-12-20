// Formulario de venta en pasos: elegir PDF o manual, pasos con barra, campos por ramo, asegurados,
// resumen antes de guardar y aviso de placa con otra póliza vigente.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirCRM, terminar, abrirYGuardar, confirmarResumen } from './ayudantes.mjs';
import { datosEjemplo } from './datos-ejemplo.mjs';

let app;
before(async () => { app = await abrirCRM(datosEjemplo()); });
after(async () => { assert.deepEqual(app.errores, [], 'errores de JavaScript en la página'); await app.cerrar(); await terminar(); });

async function rellenar(valores){
  await app.pagina.evaluate(vals => {
    for(const [id, valor] of Object.entries(vals)){
      const e = document.getElementById(id);
      if(!e) throw new Error('No existe el campo ' + id);
      e.value = valor;
      e.dispatchEvent(new Event('input', { bubbles: true }));
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, valores);
}
const visible = sel => app.pagina.evaluate(s => { const e = document.querySelector(s); return !!e && e.offsetParent !== null; }, sel);
async function ventaNueva(){
  await app.crm(`localStorage.clear(); editing = { type:'venta', id:null }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
}

test('venta nueva: se elige PDF o a mano, y «a mano» deja seguir normal', async () => {
  await ventaNueva();
  assert.ok(await visible('#mEleccionIngreso'), 'falta la elección PDF / manual');
  assert.ok(await visible('#mLeerPDFIACliente'));
  await app.pagina.click('#mIngresoManual');
  assert.equal(await visible('#mEleccionIngreso'), false);
  assert.equal(await app.pagina.evaluate(() => document.activeElement && document.activeElement.id), 'mClienteBuscar');
  await app.pagina.click('#mCancel');
});

test('pasos: Cliente, Póliza y Pago con barra de avance y botones Anterior / Siguiente', async () => {
  await ventaNueva();
  const nombres = await app.pagina.$$eval('#crm-app .mtab-btn', bs => bs.map(b => b.textContent.trim()));
  assert.deepEqual(nombres, ['1 Cliente', '2 Póliza', '3 Pago']);
  const ancho = () => app.pagina.$eval('#mPasosAvance', e => e.style.width);
  assert.equal(await ancho(), '33%');
  assert.equal(await app.pagina.$eval('#mPasoAnterior', e => e.style.visibility), 'hidden');
  await app.pagina.click('#mPasoSiguiente');
  assert.equal(await ancho(), '67%');
  assert.ok(await visible('[data-mtab-panel="poliza"]'));
  await app.pagina.click('#mPasoSiguiente');
  assert.equal(await ancho(), '100%');
  assert.equal(await visible('#mPasoSiguiente'), false, 'en el último paso no hay Siguiente');
  await app.pagina.click('#mPasoAnterior');
  assert.equal(await ancho(), '67%');
  assert.equal(await app.pagina.$eval('#mSave', e => e.textContent.trim()), 'Revisar y guardar');
  await app.pagina.click('#mCancel');
  // al editar, el botón sigue diciendo Guardar y no hay elección PDF / manual
  await app.crm(`editing = { type:'venta', id:'v1' }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  assert.equal(await app.pagina.$eval('#mSave', e => e.textContent.trim()), 'Guardar');
  assert.equal(await app.pagina.$('#mEleccionIngreso'), null);
  await app.pagina.click('#mCancel');
});

test('SOAT pide menos datos del vehículo; salud muestra asegurados', async () => {
  await ventaNueva();
  await app.pagina.click('[data-mtab="poliza"]');
  await rellenar({ mProducto:'seguros_vehiculares' });
  assert.ok(await visible('#mVehMotor'));
  assert.ok(await visible('#mVehGPS'));
  await rellenar({ mProducto:'soat' });
  assert.equal(await visible('#mVehMotor'), false);
  assert.equal(await visible('#mVehColor'), false);
  assert.equal(await visible('#mVehSumaAsegurada'), false);
  assert.equal(await visible('#mVehGPS'), false);
  assert.ok(await visible('#mVehPlaca'), 'SOAT sigue pidiendo la placa');
  assert.equal(await visible('#mBloqueAsegurados'), false);
  await rellenar({ mProducto:'salud' });
  assert.ok(await visible('#mBloqueAsegurados'));
  await app.pagina.click('#mCancel');
});

test('venta de salud con asegurados: resumen, volver sin perder nada y guardar', async () => {
  await ventaNueva();
  await app.pagina.click('#mIngresoManual');
  await app.pagina.evaluate(() => { document.getElementById('mCliente').value = 'c3'; });
  await rellenar({ mProducto:'salud', mAseguradora:'Pacífico Seguros', mNumeroPoliza:'SAL-77', mPrimaTotalPago:'2431' });
  await app.pagina.click('[data-mtab="poliza"]');
  await app.pagina.fill('#mAseguradosFilas .as-fila .as-nombre', 'José Prueba');
  await app.pagina.fill('#mAseguradosFilas .as-fila .as-doc', '41234567');
  await app.pagina.click('#mAseguradoAgregar');
  await app.pagina.fill('#mAseguradosFilas .as-fila:nth-child(2) .as-nombre', 'Hija Prueba');
  await app.pagina.click('#mSave');
  await app.pagina.waitForSelector('#mResumenVenta');
  const texto = await app.pagina.$eval('#mResumenVenta', e => e.textContent);
  assert.match(texto, /José "Pepe" Prueba/);
  assert.match(texto, /SAL-77/);
  assert.match(texto, /Asegurados\s*2/);
  assert.equal(await app.crm(`state.ventas.some(v => v.numeroPoliza === 'SAL-77')`), false, 'no se guarda antes de confirmar');
  // volver: el formulario sigue igual
  await app.pagina.click('#mResumenVolver');
  assert.equal(await app.pagina.$('#mResumenVenta'), null);
  assert.equal(await app.pagina.$eval('#mNumeroPoliza', e => e.value), 'SAL-77');
  await app.pagina.click('#mSave');
  assert.ok(await confirmarResumen(app));
  await app.pagina.waitForSelector('#mSave', { state:'detached', timeout:5000 }).catch(() => {});
  const v = await app.crm(`state.ventas.find(v => v.numeroPoliza === 'SAL-77')`);
  assert.ok(v, 'no se guardó la venta');
  assert.deepEqual(v.asegurados.map(a => [a.nombre, a.parentesco]), [['José Prueba','titular'], ['Hija Prueba','hijo']]);
  // abrir y guardar sin cambios conserva los asegurados
  await abrirYGuardar(app, 'venta', v.id);
  assert.deepEqual((await app.crm(`state.ventas.find(x => x.id === ${JSON.stringify(v.id)})`)).asegurados, v.asegurados);
});

test('una venta sin asegurados no recibe el campo nuevo', async () => {
  await ventaNueva();
  await app.pagina.evaluate(() => { document.getElementById('mCliente').value = 'c2'; });
  await rellenar({ mProducto:'eps', mAseguradora:'Rímac Seguros', mNumeroPoliza:'EPS-1', mPrimaTotalPago:'500' });
  await app.pagina.click('#mSave');
  assert.ok(await confirmarResumen(app));
  await app.pagina.waitForSelector('#mSave', { state:'detached', timeout:5000 }).catch(() => {});
  const v = await app.crm(`state.ventas.find(v => v.numeroPoliza === 'EPS-1')`);
  assert.ok(v);
  assert.equal('asegurados' in v, false);
});

test('el resumen avisa si la placa ya tiene otra póliza vigente del mismo producto', async () => {
  await ventaNueva();
  await app.pagina.evaluate(() => { document.getElementById('mCliente').value = 'c2'; });
  await rellenar({ mProducto:'seguros_vehiculares', mAseguradora:'La Positiva', mNumeroPoliza:'POL-OTRA', mVehPlaca:'abc-123', mPrimaTotalPago:'900' });
  await app.pagina.click('#mSave');
  await app.pagina.waitForSelector('#mResumenVenta');
  const texto = await app.pagina.$eval('#mResumenVenta', e => e.textContent);
  assert.match(texto, /La placa ABC123 ya tiene una póliza de Seguros Vehiculares vigente/);
  assert.match(texto, /POL-001/);
  await app.pagina.click('#mResumenVolver');
  await app.pagina.click('#mCancel');
  assert.equal(await app.crm(`state.ventas.some(v => v.numeroPoliza === 'POL-OTRA')`), false);
});

test('la IA resalta en amarillo los campos que llenó', async () => {
  await app.crm(`editing = { type:'venta', id:null, pdfLeido:{ name:'poliza.pdf', dataUrl:'data:application/pdf;base64,' }, prefill:{ clienteId:'c1', aseguradora:'Rímac Seguros', numeroPoliza:'IA-1', tipoProducto:'seguros_vehiculares', vehPlaca:'QWE123' } }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await app.pagina.waitForTimeout(50);
  const marcados = await app.pagina.$$eval('.campo-ia[id]', es => es.map(e => e.id));
  for(const id of ['mClienteBuscar', 'mAseguradora', 'mNumeroPoliza', 'mVehPlaca']) assert.ok(marcados.includes(id), `${id} no está resaltado`);
  assert.equal(await app.pagina.$('#mEleccionIngreso'), null, 'con PDF leído no se vuelve a preguntar');
  await rellenar({ mNumeroPoliza:'IA-1B' });
  assert.equal(await app.pagina.$eval('#mNumeroPoliza', e => e.classList.contains('campo-ia')), false, 'al corregir un campo se quita el amarillo');
  await app.pagina.click('#mCancel');
});
