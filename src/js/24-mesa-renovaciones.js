// ================= MESA DE RENOVACIONES =================
// Tablero por etapas de las pólizas que vencen en 90 días o vencieron sin cerrar (hasta 1 año).
// Hitos de corredora: a 90 días ya se avisó o se pidió la renovación, a 60 la propuesta está enviada y a 30 el cliente aceptó.
const MESA_ETAPAS = ['', 'avisado', 'cotizando', 'propuesta', 'confirma'];
const MESA_HITOS = [ { dias:30, rango:4, falta:'A 30 días el cliente ya debería haber aceptado' }, { dias:60, rango:3, falta:'A 60 días la propuesta ya debería estar enviada' }, { dias:90, rango:1, falta:'A 90 días ya se debería haber avisado o pedido la renovación' } ];
const MOTIVOS_NO_RENUEVA = ['Precio', 'Se fue con otro corredor', 'Se fue a otra aseguradora directo', 'Vendió el vehículo / ya no lo necesita', 'La aseguradora no renueva (siniestralidad)', 'No respondió', 'Problemas de pago', 'Otro'];
let filtroMesaVentana = 'todas', filtroMesaBusqueda = '', filtroMesaAseg = '', filtroMesaNivel = 'todos';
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
// Cuadro «Renovaciones gestionadas» (Venta de Seguros): pólizas que vencen en el periodo, cuántas se gestionaron y cuántas se renovaron.
// Gestionada = tiene un estado de renovación (avisado, pedida, propuesta, confirmó, renovado o no renueva), una nota en la bitácora
// de renovaciones o una póliza nueva que la renueva. Solo lee los datos: no cambia nada.
// 'AAAA-MM' del mes siguiente a la fecha dada (en diciembre pasa a enero del otro año)
function mesSiguienteISO(fecha){ const d = new Date(Number(fecha.slice(0,4)), Number(fecha.slice(5,7)), 1); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0'); }
function resumenRenovacionesGestionadas(filtro){
  const hoy = todayISO(), mes = hoy.slice(0,7), anio = hoy.slice(0,4);
  const conGestion = new Set((Array.isArray(state.gestiones) ? state.gestiones : []).filter(g=> g.ventaId && g.area==='Renovaciones' && g.estado!=='anulado').map(g=> g.ventaId));
  const vacio = () => ({ vencen:0, gestionadas:0, renovadas:0, noRenuevan:0, sinGestionar:[] });
  const mesSig = mesSiguienteISO(hoy);
  const res = { mes: vacio(), anio: vacio(), siguiente: vacio(), claveSiguiente: mesSig };
  misVentas(state.ventas).filter(v=> ventaSeguroActiva(v) && !esEndoso(v) && v.vigenciaFin && ((v.vigenciaFin||'').slice(0,4)===anio || v.vigenciaFin.slice(0,7)===mesSig) && (!filtro || filtro(v))).forEach(v=>{
    const { estado } = cierreRenovacion(v);
    const gestionada = !!estado || (v.renovLog||[]).length>0 || conGestion.has(v.id);
    const m = v.vigenciaFin.slice(0,7), periodos = [];
    if(m.slice(0,4)===anio) periodos.push(res.anio);
    if(m===mes) periodos.push(res.mes);
    if(m===mesSig) periodos.push(res.siguiente);
    periodos.forEach(p=>{
      p.vencen++;
      if(gestionada) p.gestionadas++; else p.sinGestionar.push(v);
      if(estado==='renovado') p.renovadas++;
      if(estado==='no_renueva') p.noRenuevan++;
    });
  });
  [res.mes, res.anio, res.siguiente].forEach(p=>{
    p.pct = p.vencen ? Math.round(p.renovadas / p.vencen * 100) : null;
    p.pctGestion = p.vencen ? Math.round(p.gestionadas / p.vencen * 100) : null;
    p.sinGestionar.sort((a,b)=> (a.vigenciaFin||'').localeCompare(b.vigenciaFin||''));
  });
  return res;
}
