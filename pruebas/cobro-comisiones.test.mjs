// Cobro de comisiones a Alta: pendiente, cobro parcial y cobrado; saldo por cobrar; días de atraso; diferencias;
// y el tope de la comisión del asesor (nunca mayor que la parte de FG).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirCRM, terminar, abrirYGuardar } from './ayudantes.mjs';
import { datosEjemplo } from './datos-ejemplo.mjs';

let app;
before(async () => { app = await abrirCRM(datosEjemplo()); });
after(async () => { await app.cerrar(); await terminar(); });
const cerca = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.005, `${msg}: ${a} ≠ ${b}`);

test('un solo pago de una comisión mayor deja la venta en «cobro parcial», con su saldo', async () => {
  const r = await app.crm(`(() => {
    const v = { id:'z1', moneda:'USD', comisionTotal:200, porcentajeFG:70, estadoCobroFG:'pendiente' };
    const e0 = estadoCobro(v);
    registrarPagoComision(v, { fecha:'2026-03-10', monto:50, moneda:'USD' });
    const e1 = estadoCobro(v), s1 = saldoCobro(v), guardado1 = v.estadoCobroFG, f1 = v.fechaCobroFG;
    registrarPagoComision(v, { fecha:'2026-04-10', monto:89, moneda:'USD' });   // 139 de 140: dentro de la tolerancia
    return { e0, e1, s1, guardado1, f1, e2: estadoCobro(v), s2: saldoCobro(v), f2: v.fechaCobroFG };
  })()`);
  assert.equal(r.e0, 'pendiente');
  assert.equal(r.e1, 'parcial');
  cerca(r.s1, 90, 'saldo tras el primer pago');
  assert.equal(r.guardado1, 'parcial');
  assert.equal(r.f1, '');
  assert.equal(r.e2, 'cobrado');
  assert.equal(r.s2, 0);
  assert.equal(r.f2, '2026-04-10', 'la fecha de cobro es la del pago que completó la comisión');
});

test('un extorno vuelve a abrir el saldo, y las marcas manuales antiguas sin pagos se respetan', async () => {
  const r = await app.crm(`(() => {
    const v = { id:'z2', moneda:'PEN', comisionTotal:100, porcentajeFG:70 };
    registrarPagoComision(v, { fecha:'2026-01-05', monto:70 });
    const antes = estadoCobro(v);
    registrarPagoComision(v, { fecha:'2026-02-05', monto:-30 });
    const legado = { moneda:'PEN', comisionTotal:100, porcentajeFG:70, estadoCobroFG:'cobrado', fechaCobroFG:'2025-12-01' };
    return { antes, despues: estadoCobro(v), saldo: saldoCobro(v), legado: estadoCobro(legado), saldoLegado: saldoCobro(legado) };
  })()`);
  assert.deepEqual(r, { antes:'cobrado', despues:'parcial', saldo:30, legado:'cobrado', saldoLegado:0 });
});

test('pagos en otra moneda o ventas sin comisión calculada no quedan como parciales', async () => {
  const r = await app.crm(`[
    estadoCobro({ moneda:'PEN', comisionTotal:100, porcentajeFG:70, pagosComision:[{ fecha:'2026-01-01', monto:20, moneda:'USD' }] }),
    estadoCobro({ moneda:'PEN', comisionTotal:0, pagosComision:[{ fecha:'2026-01-01', monto:20 }] }),
    estadoCobro({ moneda:'PEN', comisionTotal:100, porcentajeFG:70, pagosComision:[{ fecha:'2026-01-01', monto:30 }], cobroCerrado:true }) ]`);
  assert.deepEqual(r, ['cobrado', 'cobrado', 'cobrado']);
});

test('días sin cobrar: desde el inicio de vigencia, o desde el último pago si ya pagó una parte', async () => {
  const r = await app.crm(`(() => {
    const hoy = todayISO();
    const base = { tipoProducto:'soat', estadoVenta:'emitida', moneda:'PEN', comisionTotal:100, porcentajeFG:70, fechaVenta: addDaysISO(hoy,-100), vigenciaInicio: addDaysISO(hoy,-80) };
    const sinPago = Object.assign({}, base);
    const parcial = Object.assign({}, base, { pagosComision:[{ fecha: addDaysISO(hoy,-10), monto:20 }] });
    const cobrada = Object.assign({}, base, { pagosComision:[{ fecha: addDaysISO(hoy,-10), monto:70 }] });
    return [diasComisionSinCobro(sinPago), diasComisionSinCobro(parcial), diasComisionSinCobro(cobrada)];
  })()`);
  assert.deepEqual(r, [80, 10, null]);
});

test('diferencias: se marca si Alta pagó de menos (contado) o de más; no las cuotas en curso ni las cerradas', async () => {
  const r = await app.crm(`(() => {
    const b = { moneda:'PEN', comisionTotal:100, porcentajeFG:70, formaPago:'contado' };
    const menos = Object.assign({}, b, { pagosComision:[{ fecha:'2026-01-01', monto:50 }] });
    const mas = Object.assign({}, b, { pagosComision:[{ fecha:'2026-01-01', monto:90 }] });
    const cuotas = Object.assign({}, b, { formaPago:'cupones', pagosComision:[{ fecha:'2026-01-01', monto:20 }] });
    const cerrada = Object.assign({}, menos, { cobroCerrado:true });
    const exacta = Object.assign({}, b, { pagosComision:[{ fecha:'2026-01-01', monto:69.5 }] });
    return [menos, mas, cuotas, cerrada, exacta].map(tieneDiferenciaCobro).concat([diferenciaCobro(mas)]);
  })()`);
  assert.deepEqual(r, [true, true, false, false, false, 20]);
});

test('la pantalla Comisiones muestra el cobro parcial, el saldo y filtra por estado', async () => {
  await app.crm(`tab = 'cobro_comisiones'; filtroCobroEstado = 'todas'; render(); true`);
  // v2 (US$ 240 de comisión, FG 70 % = 168) tiene un solo pago de 120: queda parcial con saldo 48
  const fila = await app.crm(`(() => { const tr = Array.from(document.querySelectorAll('#app table tr, main table tr, table tr')).find(t => t.textContent.includes('V-0002')); return tr ? tr.textContent : ''; })()`);
  assert.match(fila, /Cobro parcial/);
  assert.match(fila, /48\.00/);
  assert.match(fila, /Registrar cobro/);
  await app.crm(`filtroCobroEstado = 'parcial'; render(); true`);
  const n = await app.crm(`filteredCobro().map(v => v.id)`);
  assert.deepEqual(n, ['v2']);
  await app.crm(`filtroCobroEstado = 'todas'; render(); true`);
  assert.deepEqual(app.errores, []);
});

test('«Registrar cobro» abre los pagos con el saldo escrito; «Dar por cobrado» cierra con motivo y se puede reabrir', async () => {
  await app.crm(`tab = 'cobro_comisiones'; render(); true`);
  await app.pagina.click('[data-mark-cobrado="v2"]');
  await app.pagina.waitForSelector('#pagosVentaOverlay #pgMonto');
  assert.equal(await app.pagina.inputValue('#pgMonto'), '48');
  await app.pagina.fill('#pgNotaCierre', 'Tasa real 10 %');
  await app.pagina.click('#pgCerrarCobro');
  let v = await app.crm(`state.ventas.find(x => x.id === 'v2')`);
  assert.equal(v.cobroCerrado, true);
  assert.equal(v.cobroCerradoNota, 'Tasa real 10 %');
  assert.equal(await app.crm(`estadoCobro(state.ventas.find(x => x.id === 'v2'))`), 'cobrado');
  await app.pagina.click('#pgReabrir');
  v = await app.crm(`state.ventas.find(x => x.id === 'v2')`);
  assert.equal(v.cobroCerrado, undefined);
  assert.equal(await app.crm(`estadoCobro(state.ventas.find(x => x.id === 'v2'))`), 'parcial');
  await app.pagina.click('#pgCerrar');
  assert.deepEqual(app.errores, []);
});

test('la comisión del asesor no puede pasar la parte de FG: se bloquea al guardar', async () => {
  await app.crm(`editing = { type:'venta', id:'v1' }; render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await app.pagina.evaluate(() => { const i = document.getElementById('mValorComAsesor'); i.value = '80'; i.dispatchEvent(new Event('input')); });
  const hint = await app.pagina.textContent('#mCalcHint');
  assert.match(hint, /no puede ser mayor que la parte de FG/);
  await app.pagina.click('#mSave');
  await app.pagina.waitForTimeout(200);
  assert.equal((await app.crm(`state.ventas.find(x => x.id === 'v1')`)).valorComisionAsesor, 40, 'no se guardó el 80 %');
  const error = await app.pagina.textContent('#mValidationError');
  assert.match(error, /no puede ser mayor que la parte de FG/);
  // con 70 % sí se puede (igual al % de FG)
  await app.pagina.evaluate(() => { const i = document.getElementById('mValorComAsesor'); i.value = '70'; i.dispatchEvent(new Event('input')); });
  assert.match(await app.pagina.textContent('#mCalcHint'), /Le queda a FG/);
  await app.crm(`closeModal ? closeModal() : (editing = null, render()); true`);
});

test('una venta antigua que ya superaba el tope se puede abrir y guardar sin tocar la comisión', async () => {
  await app.crm(`(() => { const v = state.ventas.find(x => x.id === 'v1'); v.valorComisionAsesor = 75; save(); return true; })()`);
  await abrirYGuardar(app, 'venta', 'v1');
  const v = await app.crm(`state.ventas.find(x => x.id === 'v1')`);
  assert.equal(v.valorComisionAsesor, 75);
  assert.equal(await app.crm(`!!editing`), false, 'el formulario se cerró al guardar');
  await app.crm(`(() => { const v = state.ventas.find(x => x.id === 'v1'); v.valorComisionAsesor = 40; save(); return true; })()`);
});
