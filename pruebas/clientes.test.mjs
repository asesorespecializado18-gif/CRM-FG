// Ficha del cliente: guardar sin perder datos, alta de clientes y documento repetido.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirCRM, terminar, abrirYGuardar } from './ayudantes.mjs';
import { datosEjemplo } from './datos-ejemplo.mjs';

let app;
before(async () => { app = await abrirCRM(datosEjemplo()); });
after(async () => { assert.deepEqual(app.errores, [], 'errores de JavaScript en la página'); await app.cerrar(); await terminar(); });
const cliente = id => app.crm(`state.clientes.find(c => c.id === ${JSON.stringify(id)})`);

test('abrir y guardar sin cambios cada cliente existente no borra datos', async () => {
  for(const c of datosEjemplo().clientes){
    const antes = await cliente(c.id);
    await abrirYGuardar(app, 'cliente', c.id);
    assert.equal(await app.pagina.$('#mSave'), null, `el cliente ${c.id} no se pudo guardar`);
    const despues = await cliente(c.id);
    for(const [k, v] of Object.entries(antes)){
      if(k === 'telefono') continue; // el teléfono antiguo se muestra como Celular 1
      assert.deepEqual(despues[k], v, `cliente ${c.id}: el campo «${k}» cambió`);
    }
  }
});

test('registrar un cliente nuevo desde su ficha', async () => {
  const n = await app.crm('state.clientes.length');
  await app.crm(`editing = { type:'cliente', id:null }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await app.pagina.fill('#mNombre', 'Cliente Nuevo de Prueba');
  await app.pagina.fill('#mDocumento', '4789-1234');
  await app.pagina.fill('#mCelular1', '+51 987 111 222');
  await app.pagina.fill('#mEmail', ' Nuevo@Correo.PE ');
  await app.pagina.click('#mSave');
  await app.pagina.waitForTimeout(300);
  assert.equal(await app.crm('state.clientes.length'), n + 1);
  const c = await app.crm(`state.clientes.find(c => c.nombre === 'Cliente Nuevo de Prueba')`);
  assert.equal(c.documento, '47891234', 'documento limpio');
  assert.equal(c.tipoDocumento, 'DNI', '8 dígitos = DNI');
  assert.equal(c.celular1, '987111222', 'celular limpio, 9 dígitos');
  assert.equal(c.email, 'nuevo@correo.pe', 'correo en minúsculas y sin espacios');
});

test('no deja registrar dos clientes con el mismo documento', async () => {
  const n = await app.crm('state.clientes.length');
  await app.crm(`editing = { type:'cliente', id:null }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await app.pagina.fill('#mNombre', 'Otra Empresa');
  await app.pagina.fill('#mDocumento', '20481234567');
  await app.pagina.click('#mSave');
  await app.pagina.waitForTimeout(300);
  assert.equal(await app.crm('state.clientes.length'), n);
  assert.ok(app.dialogos.some(d => /Ya existe un cliente/.test(d)) || await app.pagina.$('#mDocumento__err'), 'debe avisar que el documento ya existe');
  if(await app.pagina.$('#mCancel')) await app.pagina.click('#mCancel');
});

test('cliente nuevo: guarda fecha de alta, quién lo registró y la autorización de la Ley 29733', async () => {
  await app.crm(`editing = { type:'cliente', id:null }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await app.pagina.fill('#mNombre', 'Constructora Prueba SAC');
  await app.pagina.fill('#mDocumento', '20999888777');
  await app.pagina.waitForTimeout(100);
  assert.ok(await app.pagina.isVisible('#mRepresentanteLegal'), 'con RUC pide representante legal');
  await app.pagina.fill('#mRepresentanteLegal', 'Carlos Prueba');
  await app.pagina.selectOption('#mDepartamento', 'Lima');
  await app.pagina.selectOption('#mProvincia', 'Lima');
  await app.pagina.selectOption('#mDistrito', 'Miraflores');
  await app.pagina.check('#mConsentimiento');
  await app.pagina.selectOption('#mConsentimientoMedio', 'firma');
  await app.pagina.click('#mSave');
  await app.pagina.waitForTimeout(300);
  const c = await app.crm(`state.clientes.find(c => c.documento === '20999888777')`);
  assert.ok(c, 'no se guardó');
  assert.ok(c.fechaAlta && !isNaN(new Date(c.fechaAlta)), 'fecha de alta');
  assert.equal(c.registradoPor, 'Administrador');
  assert.equal(c.consentimientoDatos, true);
  assert.equal(c.consentimientoMedio, 'firma');
  assert.ok(c.consentimientoFecha, 'fecha de la autorización');
  assert.equal(c.distrito, 'Miraflores');
  assert.equal(c.ciudad, 'Lima', 'la ciudad de siempre se sigue llenando');
  // editar y guardar no cambia la fecha de alta
  const alta = c.fechaAlta;
  await abrirYGuardar(app, 'cliente', c.id);
  assert.equal((await cliente(c.id)).fechaAlta, alta);
});

test('los clientes antiguos no reciben campos nuevos vacíos al guardarlos', async () => {
  await abrirYGuardar(app, 'cliente', 'c2');
  const c = await cliente('c2');
  for(const k of ['fechaAlta', 'registradoPor', 'consentimientoDatos', 'departamento', 'distrito', 'canalPreferido', 'representanteLegal'])
    assert.ok(!(k in c), `se agregó el campo vacío «${k}»`);
});
