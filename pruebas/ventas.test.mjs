// Guardar ventas y renovar pólizas usando el formulario real del CRM (como lo haría una persona).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirCRM, terminar, abrirYGuardar, confirmarResumen } from './ayudantes.mjs';
import { datosEjemplo } from './datos-ejemplo.mjs';

let app;
before(async () => { app = await abrirCRM(datosEjemplo()); });
after(async () => { assert.deepEqual(app.errores, [], 'errores de JavaScript en la página'); await app.cerrar(); await terminar(); });

const venta = id => app.crm(`state.ventas.find(v => v.id === ${JSON.stringify(id)})`);
// Campos que el formulario vuelve a calcular al guardar (pueden cambiar en centésimos por el redondeo)
const RECALCULADOS = ['primaNeta', 'comisionTotal'];
// Compara un registro antes y después: ningún dato que existía puede perderse ni cambiar
function sinPerdidas(antes, despues, nombre){
  for(const [k, v] of Object.entries(antes)){
    if(RECALCULADOS.includes(k)){ assert.ok(Math.abs((Number(despues[k]) || 0) - (Number(v) || 0)) < 0.01, `${nombre}: ${k} cambió de ${v} a ${despues[k]}`); continue; }
    assert.deepEqual(despues[k], v, `${nombre}: el campo «${k}» cambió al abrir y guardar sin cambios`);
  }
}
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
async function errorDelFormulario(){
  if(!(await app.pagina.$('#mSave'))) return null;
  return app.pagina.evaluate(() => { const e = document.getElementById('mValidationError'); return (e && e.textContent) || 'el formulario sigue abierto'; });
}

test('abrir y guardar sin cambios cada venta existente no borra ni cambia datos', async () => {
  for(const v of datosEjemplo().ventas){
    const antes = await venta(v.id);
    await abrirYGuardar(app, 'venta', v.id);
    assert.equal(await errorDelFormulario(), null, `la venta ${v.id} no se pudo guardar`);
    sinPerdidas(antes, await venta(v.id), `venta ${v.id}`);
  }
});

test('un dato que no está en la lista desplegable se conserva (modelo de Excel, aseguradora quitada…)', async () => {
  await app.crm(`Object.assign(state.ventas.find(v => v.id === 'v1'), { vehMarca:'Marca Importada', vehModelo:'Modelo Importado', aseguradora:'Aseguradora Antigua', canalVenta:'canal_antiguo', vehUso:'uso_antiguo', vehEndosado:true, vehEntidadEndosataria:'Banco Antiguo', tieneSoat:true, soatVigenciaInicio:'2026-01-01', soatVigenciaFin:'2027-01-01', soatAseguradora:'SOAT Antigua' }); true`);
  const antes = await venta('v1');
  await abrirYGuardar(app, 'venta', 'v1');
  assert.equal(await errorDelFormulario(), null);
  sinPerdidas(antes, await venta('v1'), 'venta v1');
});

test('guardar una venta nueva calcula prima neta, comisión y folio', async () => {
  const folioAntes = await app.crm('state.folioVenta');
  await app.crm(`editing = { type:'venta', id:null, calculoComision:true }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await app.pagina.evaluate(() => { document.getElementById('mCliente').value = 'c1'; });
  await rellenar({ mProducto:'seguros_vehiculares', mAseguradora:'Rímac Seguros', mAsesor:'a1', mVehMarca:'Toyota', mVehModelo:'Corolla', mVehPlaca:'bcd456',
    mPrimaBruta:'1215.40', mPctAseguradora:'15', mTipoComAsesor:'porcentaje', mValorComAsesor:'40', mNumeroPoliza:'POL-NUEVA-1' });
  await app.pagina.click('#mSave');
  assert.ok(await confirmarResumen(app), 'la venta nueva muestra el resumen antes de guardar');
  await app.pagina.waitForSelector('#mSave', { state:'detached', timeout:5000 }).catch(() => {});
  assert.equal(await errorDelFormulario(), null);
  const v = await app.crm(`state.ventas.find(v => v.numeroPoliza === 'POL-NUEVA-1')`);
  assert.ok(v, 'la venta nueva no está guardada');
  assert.equal(v.clienteId, 'c1');
  assert.equal(v.vehPlaca, 'BCD456', 'la placa se guarda en mayúsculas');
  assert.equal(v.primaBruta, 1215.4);
  assert.ok(Math.abs(v.primaNeta - 1000) < 0.01, 'prima neta = bruta ÷ 1.2154');
  assert.ok(Math.abs(v.comisionTotal - 150) < 0.01, 'comisión = 15% de la prima neta');
  assert.equal(v.folio, folioAntes + 1, 'folio correlativo');
  assert.equal(v.vigenciaFin, await app.crm(`addYears(${JSON.stringify(v.vigenciaInicio)}, 1)`), 'vigencia de un año');
  assert.ok(Math.abs(await app.crm(`comisionAsesor(state.ventas.find(v => v.numeroPoliza === 'POL-NUEVA-1'))`) - 60) < 0.01, 'asesor: 40% de 150');
});

test('no deja guardar una venta sin cliente', async () => {
  const n = await app.crm('state.ventas.length');
  await app.crm(`editing = { type:'venta', id:null, calculoComision:true }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await rellenar({ mProducto:'soat', mAseguradora:'La Positiva', mPrimaBruta:'120', mPctAseguradora:'10' });
  await app.pagina.click('#mSave');
  await app.pagina.waitForTimeout(300);
  assert.match(await errorDelFormulario(), /cliente/i);
  assert.equal(await app.crm('state.ventas.length'), n);
  await app.pagina.click('#mCancel');
});

test('no deja guardar si el fin de vigencia es anterior al inicio', async () => {
  await app.crm(`editing = { type:'venta', id:'v5' }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await rellenar({ mVigenciaInicio:'2026-06-01', mVigenciaFin:'2026-05-01' });
  await app.pagina.click('#mSave');
  await app.pagina.waitForTimeout(300);
  assert.match(await errorDelFormulario(), /vigencia/i);
  await app.pagina.click('#mCancel');
  assert.notEqual((await venta('v5')).vigenciaFin, '2026-05-01');
});

test('venta con comisión de monto fijo: se guarda con su prima', async () => {
  const antes = await venta('v5');
  await abrirYGuardar(app, 'venta', 'v5');
  assert.equal(await errorDelFormulario(), null);
  const v = await venta('v5');
  assert.equal(v.comisionTotal, 80);
  assert.equal(v.primaBruta, antes.primaBruta);
});

test('renovar una póliza crea la renovación enlazada y deja la anterior como renovada', async () => {
  await app.crm(`Object.assign(state.ventas.find(v => v.id === 'v1'), { vehMarca:'Toyota', vehModelo:'Yaris', aseguradora:'Rímac Seguros' }); tab = 'polizas'; render(); true`);
  const original = await venta('v1');
  await app.pagina.click('[data-renovar="v1"]');
  await app.pagina.waitForSelector('#mSave');
  await rellenar({ mPrimaBruta:'1300' });
  await app.pagina.click('#mSave');
  await confirmarResumen(app);
  await app.pagina.waitForSelector('#mSave', { state:'detached', timeout:5000 }).catch(() => {});
  assert.equal(await errorDelFormulario(), null);
  const r = await app.crm(`(() => { const n = state.ventas.find(v => v.renuevaVentaId === 'v1'); return { n, estado: cierreRenovacion(state.ventas.find(v => v.id === 'v1')).estado }; })()`);
  assert.ok(r.n, 'no se creó la renovación');
  assert.equal(r.n.tipoVenta, 'renovacion');
  assert.equal(r.n.clienteId, original.clienteId);
  assert.equal(r.n.vehPlaca, original.vehPlaca);
  assert.equal(r.n.vehModelo, 'Yaris', 'el modelo del vehículo pasa a la renovación');
  assert.equal(r.n.vigenciaInicio, original.vigenciaFin, 'empieza cuando vence la anterior');
  assert.equal(r.n.vigenciaFin, await app.crm(`addYears(${JSON.stringify(original.vigenciaFin)}, 1)`));
  assert.equal(r.n.primaAnteriorRenovacion, original.primaBruta);
  assert.ok(Math.abs(r.n.comisionTotal - 1300 / 1.2154 * 0.15) < 0.01, 'comisión con la prima nueva');
  assert.equal(r.n.estadoComision, 'pendiente', 'la comisión de la renovación empieza pendiente');
  assert.deepEqual(r.n.pagosComision || [], [], 'no copia los pagos de la póliza anterior');
  assert.equal(r.estado, 'renovado');
  sinPerdidas(original, await venta('v1'), 'póliza anterior');
});

test('semáforo de vigencia', async () => {
  const s = await app.crm(`(() => { const hoy = todayISO(); const f = n => addDaysISO(hoy, n);
    const b = { id:'sem1', tipoProducto:'soat', estadoVenta:'emitida', clienteId:'zz' };
    return [ semaforoPoliza({ ...b, vigenciaFin: f(10) }).nivel, semaforoPoliza({ ...b, vigenciaFin: f(60) }).nivel, semaforoPoliza({ ...b, vigenciaFin: f(200) }).nivel,
      semaforoPoliza({ ...b, vigenciaFin: f(-5) }).nivel, semaforoPoliza({ ...b, estadoVenta:'anulada', vigenciaFin: f(10) }).nivel ]; })()`);
  assert.deepEqual(s, ['rojo', 'ambar', 'verde', 'rojo', 'gris']);
});

test('una venta con comisión fija y sin prima (SCTR, vida ley…) se puede guardar sin cambiar datos', async () => {
  await app.crm(`state.ventas.push({ id:'vfija0', folio:990, clienteId:'c1', asesorId:'a1', tipoProducto:'sctr_salud', aseguradora:'Rímac Seguros', moneda:'PEN',
    primaBruta:0, modoComisionAseguradora:'fijo', comisionTotal:120, porcentajeFG:70, tipoComisionAsesor:'porcentaje', valorComisionAsesor:0,
    fechaVenta:'2026-04-29', vigenciaInicio:'2026-04-29', vigenciaFin:'2027-04-29', estadoVenta:'emitida', tipoVenta:'renovacion' }); true`);
  const antes = await venta('vfija0');
  await abrirYGuardar(app, 'venta', 'vfija0');
  assert.equal(await errorDelFormulario(), null, 'la venta con comisión fija no se pudo guardar');
  const despues = await venta('vfija0');
  sinPerdidas(antes, despues, 'venta con comisión fija');
  assert.equal(despues.comisionTotal, 120);
});
