// Nivel del cliente (💎 🥇 🥈 🥉 ⚪ y ⭐): se calcula con los pagos de Alta registrados, no guarda nada,
// y filtra en Clientes, Vigencias y renovaciones, Mesa de renovaciones y Cobranzas.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirCRM, terminar } from './ayudantes.mjs';
import { datosEjemplo } from './datos-ejemplo.mjs';

let app;
before(async () => { app = await abrirCRM(datosEjemplo()); });
after(async () => { await app.cerrar(); await terminar(); });

const preparar = `(() => {
  const hoy = todayISO(), mes = d => { const x = new Date(); x.setMonth(x.getMonth()-d); return x.toISOString().slice(0,10); };
  state.tipoCambio = 3.5;
  state.clientes.push({ id:'nv1', nombre:'CLIENTE DIAMANTE' }, { id:'nv2', nombre:'CLIENTE MENSUAL' }, { id:'nv3', nombre:'CLIENTE MIXTO' }, { id:'nv4', nombre:'CLIENTE VIEJO' });
  state.ventas.push(
    { id:'nva', clienteId:'nv1', tipoProducto:'seguros_vehiculares', moneda:'USD', comisionTotal:900, porcentajeFG:70, estadoVenta:'emitida', fechaVenta: mes(2), pagosComision:[{ fecha: mes(2), monto:630, moneda:'USD' }] },
    { id:'nvb', clienteId:'nv2', tipoProducto:'sctr_salud', moneda:'PEN', comisionTotal:2000, porcentajeFG:70, estadoVenta:'emitida', fechaVenta: mes(8),
      pagosComision:[1,2,3,4,5,6,7].map(i=>({ fecha: mes(i), monto:120 })) },
    { id:'nvc', clienteId:'nv3', tipoProducto:'seguros_vehiculares', moneda:'USD', comisionTotal:200, porcentajeFG:70, estadoVenta:'emitida', fechaVenta: mes(1), pagosComision:[{ fecha: mes(1), monto:90, moneda:'USD' }] },
    { id:'nvd', clienteId:'nv3', tipoProducto:'soat', moneda:'PEN', comisionTotal:100, porcentajeFG:70, estadoVenta:'emitida', fechaVenta: mes(1), pagosComision:[{ fecha: mes(1), monto:70 }] },
    { id:'nve', clienteId:'nv4', tipoProducto:'seguros_vehiculares', moneda:'USD', comisionTotal:2000, porcentajeFG:70, estadoVenta:'emitida', fechaVenta: mes(14), pagosComision:[{ fecha: mes(14), monto:1400, moneda:'USD' }] }
  );
  return true;
})()`;

test('el nivel sale del mejor mes de los últimos 12 meses y ⭐ marca a quien paga casi todos los meses', async () => {
  await app.crm(preparar);
  const r = await app.crm(`(() => { const n = id => { const d = nivelCliente(id); return { nivel:d.nivel, alto:Math.round(d.altoUSD*100)/100, rec:d.recurrente, meses:d.mesesConPago, PEN:d.PEN, USD:d.USD }; };
    return { a:n('nv1'), b:n('nv2'), c:n('nv3'), d:n('nv4') }; })()`);
  assert.equal(r.a.nivel, 'diamante');
  assert.equal(r.b.nivel, 'menos', 'S/ 120 al mes ≈ US$ 34');
  assert.equal(r.b.rec, true);
  assert.equal(r.b.meses, 7);
  assert.equal(r.c.nivel, 'bronce', 'US$ 90 + S/ 70 del mismo mes = US$ 110');
  assert.equal(r.c.USD, 90); assert.equal(r.c.PEN, 70);
  assert.equal(r.d.nivel, 'menos', 'un pago de hace 14 meses ya no cuenta');
});

test('los filtros por nivel funcionan en las cuatro pantallas y no cambian ningún dato', async () => {
  const antes = await app.crm(`JSON.stringify(state.ventas)+JSON.stringify(state.clientes)`);
  const r = await app.crm(`(() => {
    filtroClienteNivel = 'diamante'; const cl = clientesFiltrados().map(c=>c.id); filtroClienteNivel = 'todos';
    tab = 'clientes'; render(); const hayCol = !!document.querySelector('#fClienteNivel') && document.querySelector('#main-view').innerHTML.includes('💎 Diamante');
    filtroClienteNivel = 'recurrente'; const rec = clientesFiltrados().map(c=>c.id); filtroClienteNivel = 'todos';
    tab = 'polizas'; filtroPolNivel = 'alto'; render(); const pol = !!document.querySelector('#fPolNivel'); filtroPolNivel = 'todos';
    tab = 'mesa_renovaciones'; filtroMesaNivel = 'bronce'; render(); const mesa = !!document.querySelector('#mesaNivel'); filtroMesaNivel = 'todos';
    tab = 'cobranzas'; filtroCobranzaNivel = 'oro'; render(); const cob = !!document.querySelector('#fCobranzaNivel'); filtroCobranzaNivel = 'todos';
    fichaClienteId = 'nv1'; tab = 'clientes'; render(); const ficha = document.querySelector('#main-view').innerHTML.includes('Nivel del cliente'); fichaClienteId = null; render();
    return { cl, rec, hayCol, pol, mesa, cob, ficha };
  })()`);
  assert.deepEqual(r.cl, ['nv1']);
  assert.ok(r.rec.includes('nv2'));
  assert.ok(r.hayCol && r.pol && r.mesa && r.cob && r.ficha);
  const despues = await app.crm(`JSON.stringify(state.ventas)+JSON.stringify(state.clientes)`);
  assert.equal(despues, antes);
  assert.deepEqual(app.errores, []);
});

test('el asesor no ve los niveles (son lo que cobra FG)', async () => {
  const r = await app.crm(`(() => { const s = sesionUsuario; sesionUsuario = { rol:'asesor', asesorId:'x' }; const v = verNivelesCliente(), p = pillNivelCliente('nv1'), sel = selectNivelCliente('a','todos'), pasa = clientePasaNivel('nv2','diamante'); sesionUsuario = s; return { v, p, sel, pasa }; })()`);
  assert.equal(r.v, false); assert.equal(r.p, ''); assert.equal(r.sel, ''); assert.equal(r.pasa, true);
});

test('la pantalla «Clientes de alto valor» usa los niveles: tarjetas que filtran y columna Nivel', async () => {
  const r = await app.crm(`(() => {
    tab = 'alto_valor'; filtroAVCategoria = 'todas'; render();
    const html = document.querySelector('#main-view').innerHTML;
    const { filas } = rankingClientesValor('12m');
    const ids = filas.map(f=>f.cli.id);
    filtroAVCategoria = 'diamante'; render();
    const filasDiamante = document.querySelectorAll('#main-view tbody tr').length;
    filtroAVCategoria = 'todas'; render();
    return { tarjetas: document.querySelectorAll('[data-av-nivel]').length, tieneNivel: html.includes('Cliente y nivel'), sinCat: !html.includes('Categoría A'), ids, primero: ids[0], filasDiamante };
  })()`);
  assert.ok(r.tarjetas >= 4);
  assert.ok(r.tieneNivel && r.sinCat);
  assert.equal(r.primero, 'nv1', 'el Diamante va primero');
  assert.ok(r.ids.includes('nv2'), 'el que paga cada mes también entra');
  assert.ok(!r.ids.includes('nv4'), 'sin pagos en 12 meses no entra');
  assert.equal(r.filasDiamante, 1);
  assert.deepEqual(app.errores, []);
});
