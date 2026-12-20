// Cuadro «Renovaciones gestionadas y renovadas» en Venta de Seguros: cuentas correctas y sin cambiar datos.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirCRM, terminar } from './ayudantes.mjs';
import { datosEjemplo } from './datos-ejemplo.mjs';

let app;
before(async () => { app = await abrirCRM(datosEjemplo()); });
after(async () => { assert.deepEqual(app.errores, [], 'errores de JavaScript en la página'); await app.cerrar(); await terminar(); });

// Pólizas inventadas: 4 vencen este mes y 1 en otro mes del mismo año (más un endoso y una anulada que no cuentan)
const preparar = `(() => {
  const hoy = todayISO(), mes = hoy.slice(0,7), anio = hoy.slice(0,4);
  const otroMes = anio + (hoy.slice(5,7)==='01' ? '-12-15' : '-01-15');
  const sig = new Date(Number(anio), Number(hoy.slice(5,7)), 1), mesSig = sig.getFullYear() + '-' + String(sig.getMonth()+1).padStart(2,'0');
  const base = { clienteId:'c1', asesorId:'a1', tipoProducto:'seguros_vehiculares', aseguradora:'Rímac Seguros', moneda:'PEN', primaBruta:1215.4, primaNeta:1000, estadoVenta:'emitida', tipoVenta:'nueva' };
  const vieja = fin => ({ fechaVenta: addYears(fin, -1), vigenciaInicio: addYears(fin, -1), vigenciaFin: fin });
  state.ventas = [
    { ...base, ...vieja(mes+'-02'), id:'r1', folio:101, renov:{ estado:'avisado', fecha:hoy } },
    { ...base, ...vieja(mes+'-03'), id:'r2', folio:102, clienteId:'c2' },
    { ...base, ...vieja(mes+'-04'), id:'r3', folio:103, clienteId:'c3' },
    { ...base, ...vieja(mes+'-05'), id:'r4', folio:104, clienteId:'c4', tipoProducto:'soat' },
    { ...base, ...vieja(otroMes), id:'r5', folio:105, renov:{ estado:'no_renueva', motivo:'Precio' } },
    { ...base, id:'r2b', folio:106, clienteId:'c2', tipoVenta:'renovacion', renuevaVentaId:'r2', fechaVenta: mes+'-01', vigenciaInicio: mes+'-03', vigenciaFin: addYears(mes+'-03', 1) },
    { ...base, ...vieja(mes+'-06'), id:'r6', folio:107, tipoVenta:'endoso' },
    { ...base, ...vieja(mes+'-07'), id:'r7', folio:108, estadoVenta:'anulada' },
    { ...base, ...vieja(mesSig+'-10'), id:'r8', folio:109, clienteId:'c3', tipoProducto:'soat' },
    { ...base, ...vieja(mesSig+'-11'), id:'r9', folio:110, tipoProducto:'soat', renov:{ estado:'avisado', fecha:hoy } },
  ];
  state.gestiones = [ { id:'g1', ventaId:'r4', area:'Renovaciones', estado:'resuelto', accion:'Llamada', fecha: hoy } ];
  return true;
})()`;

const leerResumen = `(() => { const x = resumenRenovacionesGestionadas(); const ids = p => ({ ...p, sinGestionar: p.sinGestionar.map(v=>v.id) }); return { mes: ids(x.mes), anio: ids(x.anio), siguiente: ids(x.siguiente), diciembre: todayISO().slice(5,7)==='12' }; })()`;

test('cuenta pólizas que vencen, gestionadas, renovadas y % de renovación', async () => {
  await app.crm(preparar);
  const r = await app.crm(leerResumen);
  assert.deepEqual(r.mes, { vencen:4, gestionadas:3, renovadas:1, noRenuevan:0, sinGestionar:['r3'], pct:25, pctGestion:75 });
  // En diciembre el mes siguiente es enero del otro año y no suma al acumulado del año
  assert.deepEqual(r.anio, r.diciembre
    ? { vencen:5, gestionadas:4, renovadas:1, noRenuevan:1, sinGestionar:['r3'], pct:20, pctGestion:80 }
    : { vencen:7, gestionadas:5, renovadas:1, noRenuevan:1, sinGestionar:['r3','r8'], pct:14, pctGestion:71 });
});

test('muestra las pólizas del mes siguiente para gestionarlas con tiempo (también de diciembre a enero)', async () => {
  await app.crm(preparar);
  const r = await app.crm(leerResumen);
  assert.deepEqual(r.siguiente, { vencen:2, gestionadas:1, renovadas:0, noRenuevan:0, sinGestionar:['r8'], pct:0, pctGestion:50 });
  assert.equal(await app.crm(`mesSiguienteISO('2026-12-15')`), '2027-01', 'de diciembre pasa a enero del otro año');
  assert.equal(await app.crm(`mesSiguienteISO('2026-01-31')`), '2026-02');
});

test('el cuadro aparece en Renovaciones › Mesa, lista las pendientes y no cambia ningún dato', async () => {
  await app.crm(preparar);
  const antes = await app.crm('({ ventas: state.ventas, gestiones: state.gestiones })');
  await app.crm(`tab = 'mesa_renovaciones'; render(); true`);
  const texto = await app.pagina.textContent('#cuadroRenovGestionadas');
  assert.match(texto, /Renovaciones gestionadas y renovadas/);
  assert.match(texto, /Vencen: 4 · Sin gestionar: 1 · No renuevan: 0/);
  assert.match(texto, /Vencen: 5 · Sin gestionar: 1 · No renuevan: 1/);
  assert.match(texto, /1 póliza\(s\) que vencen este mes sin gestionar/);
  assert.match(texto, /José "Pepe" Prueba/);
  assert.match(await app.pagina.textContent('#tarjetaRenovMesSiguiente'), /Mes siguiente/);
  assert.match(await app.pagina.textContent('#detRenovMesSiguiente'), /1 póliza\(s\) que vencen en .+ sin gestionar/);
  assert.deepEqual(await app.crm('({ ventas: state.ventas, gestiones: state.gestiones })'), antes, 'mostrar el cuadro no debe cambiar datos');
});

test('Venta de Seguros muestra una línea con los números del mes y lleva a Renovaciones', async () => {
  await app.crm(preparar);
  await app.crm(`tab = 'ventas_seguros'; render(); true`);
  assert.equal(await app.crm(`!!document.getElementById('cuadroRenovGestionadas')`), false, 'el cuadro completo ya no se repite en Venta de Seguros');
  assert.match(await app.pagina.textContent('#lineaRenovVentas'), /4 vencen · 3 gestionadas · 1 renovadas \(25%\) · 1 sin gestionar/);
  await app.pagina.click('#lnkIrMesaRenov');
  assert.equal(await app.crm('tab'), 'mesa_renovaciones');
});

test('Seguimiento ya no repite la lista de renovaciones y lleva a la Mesa', async () => {
  await app.crm(preparar);
  await app.crm(`tab = 'seguimiento'; render(); true`);
  assert.equal(await app.crm(`document.querySelectorAll('#main-view [data-renov-estado]').length`), 0);
  assert.match(await app.pagina.textContent('#avisoRenovEnMesa'), /Mesa de renovaciones/);
  await app.pagina.click('#lnkSegIrMesa');
  assert.equal(await app.crm('tab'), 'mesa_renovaciones');
});
