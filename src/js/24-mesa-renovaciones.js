// ================= MESA DE RENOVACIONES =================
// Tablero por etapas de las pólizas que vencen en 90 días o vencieron sin cerrar (hasta 1 año).
// Hitos de corredora: a 90 días ya se avisó o se pidió la renovación, a 60 la propuesta está enviada y a 30 el cliente aceptó.
const MESA_ETAPAS = ['', 'avisado', 'cotizando', 'propuesta', 'confirma'];
const MESA_HITOS = [ { dias:30, rango:4, falta:'A 30 días el cliente ya debería haber aceptado' }, { dias:60, rango:3, falta:'A 60 días la propuesta ya debería estar enviada' }, { dias:90, rango:1, falta:'A 90 días ya se debería haber avisado o pedido la renovación' } ];
const MOTIVOS_NO_RENUEVA = ['Precio', 'Se fue con otro corredor', 'Se fue a otra aseguradora directo', 'Vendió el vehículo / ya no lo necesita', 'La aseguradora no renueva (siniestralidad)', 'No respondió', 'Problemas de pago', 'Otro'];
let filtroMesaVentana = 'todas', filtroMesaBusqueda = '', filtroMesaAseg = '';
function mesaPrimaUSD(v){ const p = Number(v.primaBruta)||Number(v.primaNeta)||0; return v.moneda==='USD' ? p : p / (Number(state.tipoCambio)||3.75); }
function mesaRenovaciones(){
  const hoy = todayISO();
  return misVentas(state.ventas).filter(v=> ventaSeguroActiva(v) && !esEndoso(v) && v.vigenciaFin && v.vigenciaFin >= addDaysISO(hoy, -365) && v.vigenciaFin <= addDaysISO(hoy, 90)).map(v=>{
    const { r, renueva, estado, cerrada } = cierreRenovacion(v);
    const dias = daysUntil(v.vigenciaFin);
    const rango = MESA_ETAPAS.indexOf(estado);
    const hito = !cerrada && (dias < 0 ? { falta:'Venció sin cerrar: confirma si renovó o registra «No renueva»' } : MESA_HITOS.find(h=> dias <= h.dias && rango < h.rango));
    return { v, r, renueva, estado, dias, cerrada, atrasada: !!hito, falta: hito ? hito.falta : '', proximoVencido: !cerrada && r.proximo && r.proximo <= hoy };
  }).sort((a,b)=> (a.dias<0) - (b.dias<0) || (a.dias<0 ? b.dias - a.dias : a.dias - b.dias)); // primero lo que aún vence; luego lo vencido más reciente
}
function mesaTasaRenovacion(){
  // Pólizas que vencieron en los últimos 90 días: cuántas se renovaron
  const hoy = todayISO();
  const base = mesaRenovaciones().filter(x=> x.v.vigenciaFin < hoy && x.v.vigenciaFin >= addDaysISO(hoy, -90));
  const ren = base.filter(x=> x.estado==='renovado').length, no = base.filter(x=> x.estado==='no_renueva').length;
  return { base: base.length, ren, no, pend: base.length - ren - no, pct: base.length ? Math.round(ren / base.length * 100) : null };
}
