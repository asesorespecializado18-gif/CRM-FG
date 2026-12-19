// Cálculo de comisiones y primas: las fórmulas que usan las ventas, los reportes y el pago a asesores.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirCRM, terminar } from './ayudantes.mjs';
import { datosEjemplo } from './datos-ejemplo.mjs';

let app;
before(async () => { app = await abrirCRM(datosEjemplo()); });
after(async () => { await app.cerrar(); await terminar(); });
const cerca = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.005, `${msg}: ${a} ≠ ${b}`);

test('prima neta = prima bruta ÷ 1.2154 (IGV 18% + derecho de emisión 3%)', async () => {
  cerca(await app.crm('calcPrimaNeta(1215.4)'), 1000, 'prima neta');
  cerca(await app.crm('calcPrimaNeta("2431")'), 2000.16, 'acepta texto');
  assert.equal(await app.crm('calcPrimaNeta("")'), 0);
  assert.equal(await app.crm('calcPrimaNeta(undefined)'), 0);
});

test('comisión del asesor: porcentaje de la comisión total, monto fijo o nada', async () => {
  cerca(await app.crm(`comisionAsesor({ tipoComisionAsesor:'porcentaje', valorComisionAsesor:40, comisionTotal:150 })`), 60, 'porcentaje');
  cerca(await app.crm(`comisionAsesor({ tipoComisionAsesor:'fijo', valorComisionAsesor:50, comisionTotal:240 })`), 50, 'fijo');
  assert.equal(await app.crm(`comisionAsesor({ tipoComisionAsesor:'', valorComisionAsesor:50, comisionTotal:240 })`), 0);
  assert.equal(await app.crm(`comisionAsesor({ tipoComisionAsesor:'porcentaje', comisionTotal:'' })`), 0);
});

test('comisión FG: 70% de la comisión total si no se indica otro porcentaje', async () => {
  cerca(await app.crm(`comisionFG({ comisionTotal:150 })`), 105, 'por defecto 70%');
  cerca(await app.crm(`comisionFG({ comisionTotal:150, porcentajeFG:80 })`), 120, '80%');
});

test('utilidad de la empresa = comisión FG − comisión del asesor', async () => {
  cerca(await app.crm(`comisionEmpresa({ comisionTotal:150, porcentajeFG:70, tipoComisionAsesor:'porcentaje', valorComisionAsesor:40 })`), 45, 'utilidad');
});

test('ventas en dólares se pasan a soles con el tipo de cambio del CRM', async () => {
  await app.crm('state.tipoCambio = 3.75; true');
  cerca(await app.crm(`comisionTotalSoles({ moneda:'USD', comisionTotal:240 })`), 900, 'comisión total');
  cerca(await app.crm(`comisionFGSoles({ moneda:'USD', comisionTotal:240, porcentajeFG:70 })`), 630, 'comisión FG');
  cerca(await app.crm(`comisionAsesorSoles({ moneda:'USD', comisionTotal:240, tipoComisionAsesor:'fijo', valorComisionAsesor:50 })`), 187.5, 'comisión asesor');
  cerca(await app.crm(`comisionTotalSoles({ moneda:'PEN', comisionTotal:150 })`), 150, 'soles sin cambio');
});

test('pagos de comisión: no se registra dos veces el mismo pago y la venta queda cobrada', async () => {
  const r = await app.crm(`(() => {
    const v = { id:'x', moneda:'PEN', estadoCobroFG:'pendiente' };
    const a = registrarPagoComision(v, { fecha:'2026-03-10', monto:100.004 });
    const b = registrarPagoComision(v, { fecha:'2026-03-10', monto:100 });
    const c = registrarPagoComision(v, { fecha:'2026-04-10', monto:50 });
    return { a, b, c, n: v.pagosComision.length, total: totalPagado(v), estado: v.estadoCobroFG, fecha: v.fechaCobroFG };
  })()`);
  assert.deepEqual(r, { a:true, b:false, c:true, n:2, total:150, estado:'cobrado', fecha:'2026-03-10' });
});

test('dos líneas iguales de un reporte con distinta referencia sí se registran', async () => {
  const n = await app.crm(`(() => { const v = { id:'y', moneda:'USD' };
    registrarPagoComision(v, { fecha:'2026-05-01', monto:20, ref:'L1' }); registrarPagoComision(v, { fecha:'2026-05-01', monto:20, ref:'L2' });
    return v.pagosComision.length; })()`);
  assert.equal(n, 2);
});

test('cobrado en un mes: suma los pagos del mes, separados por moneda', async () => {
  const r = await app.crm(`(() => { const x = cobradoEnMes([
      { moneda:'USD', pagosComision:[ { fecha:'2026-05-03', monto:20 }, { fecha:'2026-06-01', monto:99 } ] },
      { moneda:'PEN', estadoCobroFG:'cobrado', fechaCobroFG:'2026-05-20', comisionTotal:100, porcentajeFG:70 },
      { moneda:'PEN', estadoCobroFG:'pendiente', comisionTotal:500 } ], '2026-05'); return { PEN:x.PEN, USD:x.USD, n:x.ventas.length }; })()`);
  assert.deepEqual(r, { PEN:70, USD:20, n:2 });
});
