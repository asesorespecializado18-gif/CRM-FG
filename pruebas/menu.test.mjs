// Menú ordenado: las pantallas del mismo tema quedan bajo una opción del menú, con pestañas arriba.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirCRM, terminar } from './ayudantes.mjs';
import { datosEjemplo } from './datos-ejemplo.mjs';

let app;
before(async () => { app = await abrirCRM(datosEjemplo()); });
after(async () => { assert.deepEqual(app.errores, [], 'errores de JavaScript en la página'); await app.cerrar(); await terminar(); });

const grupos = [
  ['polizas', 'mesa_renovaciones', 'seguimiento'],
  ['cobro_comisiones', 'pago_comisiones'],
  ['cobranzas', 'mensajes_grupo'],
];

test('el menú tiene una sola opción por grupo y ya no repite pantallas', async () => {
  const enMenu = await app.crm(`Array.from(document.querySelectorAll('#crm-app .nav-btn[data-tab]')).map(b=>b.dataset.tab)`);
  for (const [principal, ...otras] of grupos){
    assert.ok(enMenu.includes(principal), `falta ${principal} en el menú`);
    for (const t of otras) assert.ok(!enMenu.includes(t), `${t} no debe repetirse en el menú`);
  }
  assert.ok(await app.crm(`!!document.querySelector('#crm-app .nav-btn[data-tab="polizas"] #badgeSeguimiento')`), 'el contador de pendientes queda en la opción Renovaciones');
});

test('cada pantalla del grupo muestra las pestañas y la opción del menú queda marcada', async () => {
  for (const g of grupos){
    for (const t of g){
      const r = await app.crm(`tab=${JSON.stringify(t)}; render(); ({
        pestanas: Array.from(document.querySelectorAll('#main-view [data-subpestana]')).map(b=>b.dataset.subpestana),
        activa: (document.querySelector('#main-view [data-subpestana].btn-primary')||{}).dataset?.subpestana,
        menu: (document.querySelector('#crm-app .nav-btn.active')||{}).dataset?.tab })`);
      assert.deepEqual(r.pestanas, g);
      assert.equal(r.activa, t);
      assert.equal(r.menu, g[0]);
    }
  }
});

test('las pestañas cambian de pantalla', async () => {
  await app.crm(`tab='polizas'; render(); true`);
  await app.pagina.click('#main-view [data-subpestana="mesa_renovaciones"]');
  assert.equal(await app.crm('tab'), 'mesa_renovaciones');
  await app.pagina.click('#main-view [data-subpestana="polizas"]');
  assert.equal(await app.crm('tab'), 'polizas');
});

test('las demás pantallas no muestran pestañas de grupo', async () => {
  const r = await app.crm(`tab='clientes'; render(); document.querySelectorAll('#main-view [data-subpestana]').length`);
  assert.equal(r, 0);
});

test('con la base vacía la pantalla Asesores abre igual', async () => {
  const vacia = await abrirCRM(null);
  await vacia.crm(`tab='asesores'; render(); true`);
  assert.deepEqual(vacia.errores, []);
  await vacia.cerrar();
});
