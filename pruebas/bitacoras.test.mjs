// Bitácoras e historial de cambios: autor real, fecha, nada se pierde y cada gestión queda anotada.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirCRM, terminar, abrirYGuardar } from './ayudantes.mjs';
import { datosEjemplo } from './datos-ejemplo.mjs';

function datos(){
  const d = datosEjemplo();
  d.ejecutivas = [{ id:'e1', nombre:'Ejecutiva Uno', usuario:'ejecutiva@ejemplo.pe', activo:true }];
  d.siniestros = [{ id:'s1', folio:1, clienteId:'c1', ventaId:'v1', estado:'en_evaluacion', fechaAviso:'2026-12-01', notas:'Aviso inicial' }];
  d.folioSiniestro = 1;
  d.clientes.push(
    { id:'c5', nombre:'Cliente Sin Documento', documento:'', celular1:'', etiquetas:[] },
    { id:'c6', nombre:'Cliente Con Pasaporte', tipoDocumento:'PASAPORTE', documento:'AB12345', etiquetas:[] },
    { id:'c7', nombre:'Cliente Ubigeo Externo', tipoDocumento:'DNI', documento:'40000002', departamento:'Lima', provincia:'Lima', distrito:'Distrito de Otro Sistema', ciudad:'Lima', etiquetas:[] },
  );
  d.ventas.push({ id:'v6', folio:6, clienteId:'c2', asesorId:'a1', tipoProducto:'producto_quitado', aseguradora:'Rímac Seguros', numeroPoliza:'PQ-1', tipoVenta:'nueva', moneda:'PEN', primaBruta:300, primaNeta:246.83,
    porcentajeComisionAseguradora:10, comisionTotal:24.68, porcentajeFG:70, tipoComisionAsesor:'porcentaje', valorComisionAsesor:40, estadoVenta:'emitida', estadoComision:'pendiente',
    fechaVenta:'2026-11-01', vigenciaInicio:'2026-11-01', vigenciaFin:'2027-11-01', formaPago:'contado', cronogramaCuotas:[], beneficios:[] });
  d.folioVenta = 6;
  return d;
}
let app;
before(async () => { app = await abrirCRM(datos(), { rol: { rol:'admin', nombre:'Administrador' } }); await app.pagina.evaluate(() => { window.open = () => null; }); });
after(async () => { assert.deepEqual(app.errores, [], 'errores de JavaScript en la página'); await app.cerrar(); await terminar(); });

const get = (col, id) => app.crm(`state.${col}.find(x => x.id === ${JSON.stringify(id)})`);
const nGestiones = () => app.crm('state.gestiones.length');
const ultimaGestion = () => app.crm('state.gestiones[state.gestiones.length - 1]');
async function abierto(){ return !!(await app.pagina.$('#mSave')); }

test('"Ver como": el historial de cambios queda a nombre de quien de verdad usa el CRM', async () => {
  await app.crm(`vistaComo = { rol:'asesor', asesorId:'a1', nombre:'Asesora Uno' }; registrarAuditoria('editar', 'cliente', 'c1', 'prueba'); vistaComo = null; true`);
  const a = await app.crm('state.auditoria[0]');
  assert.equal(a.autor, 'Administrador');
  assert.equal(a.vistaComo, 'Asesora Uno');
});

test('el historial muestra los últimos meses y tiene "Ver historial completo" con filtros', async () => {
  await app.crm(`state.auditoria.push({ id:'viejo1', fecha:'2024-01-15T10:00:00.000Z', autor:'Administrador', rol:'admin', accion:'crear', entidad:'cliente', entidadId:'c2', descripcion:'Cliente: Cliente Antiguo' }); abrirHistorialAuditoria(); true`);
  await app.pagina.waitForSelector('#audCompleto');
  await app.pagina.click('#audCompleto');
  await app.pagina.fill('#fAudDesde', '2024-01-01'); await app.pagina.fill('#fAudHasta', '2024-12-31');
  await app.pagina.click('#audBuscar');
  await app.pagina.waitForFunction(() => document.querySelector('#auditoriaHost tbody') && document.querySelector('#auditoriaHost tbody').innerText.includes('Cliente Antiguo'));
  await app.pagina.fill('#fAudTexto', 'no existe'); await app.pagina.waitForTimeout(400);
  assert.ok((await app.pagina.textContent('#auditoriaHost tbody')).includes('No hay movimientos'));
  await app.pagina.click('#auditoriaCerrar');
});

test('cuota marcada como pagada guarda la fecha y quién la marcó, y sale en la Bitácora 360', async () => {
  await app.crm(`editing = { type:'venta', id:'v2' }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await app.pagina.evaluate(() => { const c = document.querySelectorAll('.crono-pagada')[1]; c.checked = true; c.dispatchEvent(new Event('change')); });
  await app.pagina.click('#mSave'); await app.pagina.waitForTimeout(200);
  const q = (await get('ventas', 'v2')).cronogramaCuotas[1];
  assert.equal(q.pagada, true); assert.ok(q.fechaPago); assert.equal(q.pagadaPor, 'Administrador');
  assert.ok(await app.crm(`b360Datos._c = null; b360Datos().R.some(r => r.fuente === 'Cuota' && r.usuario)`));
});

test('cambio de etapa en Recuperación queda en la bitácora', async () => {
  const n0 = await nGestiones();
  await app.crm(`editing = { type:'venta', id:'v4' }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await app.pagina.evaluate(() => { const s = document.getElementById('mEtapaRecuperacion'); s.value = 'en_negociacion'; s.dispatchEvent(new Event('change')); });
  await app.pagina.click('#mSave'); await app.pagina.waitForTimeout(200);
  assert.equal(await nGestiones(), n0 + 1);
  const g = await ultimaGestion();
  assert.equal(g.area, 'Recuperación'); assert.match(g.accion, /Sin contactar → En negociación/);
});

test('envío masivo de cobranza anota cada recordatorio', async () => {
  const n0 = await nGestiones();
  await app.crm(`abrirEnvioMasivoCobranza([{ venta: state.ventas.find(v => v.id === 'v2'), cliente: state.clientes.find(c => c.id === 'c4'), telefono:'944555666' }]); true`);
  await app.pagina.click('#envioMasivoEnviar'); await app.pagina.click('#envioMasivoCerrar');
  assert.equal(await nGestiones(), n0 + 1);
  assert.equal((await ultimaGestion()).area, 'Cobranzas');
});

test('siniestro: abrir y guardar sin cambios no anota nada ni cambia el último movimiento', async () => {
  const antes = await get('siniestros', 's1'); const n0 = await nGestiones();
  await app.crm(`editing = { type:'siniestro', id:'s1' }; render(); true`);
  await app.pagina.waitForSelector('#mSinSave'); await app.pagina.click('#mSinSave'); await app.pagina.waitForTimeout(200);
  assert.equal(await nGestiones(), n0);
  assert.equal((await get('siniestros', 's1')).ultimoMovimiento, antes.ultimoMovimiento);
});

test('repetidos: dos cambios distintos al mismo caso no se marcan como repetidos', async () => {
  await app.crm(`registrarAuditoria('editar', 'siniestro', 's1', 'Cambio A'); registrarAuditoria('editar', 'siniestro', 's1', 'Cambio B'); true`);
  const dups = await app.crm(`b360Datos._c = null; b360Datos().dups.filter(d => d.tipo.includes('auditoría')).length`);
  assert.equal(dups, 0);
  await app.crm(`registrarAuditoria('editar', 'siniestro', 's1', 'Cambio B'); true`);
  assert.equal(await app.crm(`b360Datos._c = null; b360Datos().dups.filter(d => d.tipo.includes('auditoría')).length`), 1);
});

test('ejecutiva: abrir y guardar una venta conserva el % de comisión', async () => {
  await app.crm(`sesionUsuario = { rol:'ejecutiva', ejecutivaId:'e1', nombre:'Ejecutiva Uno' }; checkAuthAndRender(); true`);
  const antes = await get('ventas', 'v1');
  await abrirYGuardar(app, 'venta', 'v1');
  const despues = await get('ventas', 'v1');
  assert.equal(despues.porcentajeComisionAseguradora, antes.porcentajeComisionAseguradora);
  assert.ok(Math.abs(despues.comisionTotal - antes.comisionTotal) < 0.01);
  assert.equal(despues.estadoTasa || '', antes.estadoTasa || '');
  await app.crm(`sesionUsuario = { rol:'admin', nombre:'Administrador' }; checkAuthAndRender(); true`);
});

test('clientes antiguos sin documento o con pasaporte se pueden guardar sin perder datos', async () => {
  for(const id of ['c5', 'c6', 'c7']){
    const antes = await get('clientes', id);
    await abrirYGuardar(app, 'cliente', id);
    assert.equal(await abierto(), false, `el cliente ${id} no se pudo guardar`);
    const despues = await get('clientes', id);
    for(const [k, v] of Object.entries(antes)) assert.deepEqual(despues[k], v, `cliente ${id}: cambió «${k}»`);
  }
  // un cliente NUEVO sí debe tener documento válido
  await app.crm(`editing = { type:'cliente', id:null }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await app.pagina.fill('#mNombre', 'Nuevo Sin Doc'); await app.pagina.click('#mSave'); await app.pagina.waitForTimeout(200);
  assert.equal(await abierto(), true);
  await app.crm('closeModal(); true');
});

test('una venta con un producto que ya no está en la lista lo conserva al guardar', async () => {
  const antes = await get('ventas', 'v6');
  await abrirYGuardar(app, 'venta', 'v6');
  const despues = await get('ventas', 'v6');
  assert.equal(despues.tipoProducto, 'producto_quitado');
  assert.equal(despues.porcentajeComisionAseguradora, antes.porcentajeComisionAseguradora);
});

test('el formulario de venta abre aunque falten las listas de marcas y entidades', async () => {
  await app.crm(`delete state.marcasVehiculo; delete state.modelosPorMarca; delete state.entidadesEndosatarias; editing = { type:'venta', id:null }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await app.crm('closeModal(); true');
});
