// ================= 1. REGISTRO DE VENTAS =================
let filtroVProducto='todos', filtroVAsesor='todos', filtroVEstado='todas', filtroVTexto='', filtroVCanal='todos', filtroVMes='todos', filtroVAnio='todos';
let filtroVOcultarAnuladas = true, filtroVOrdenCampo = 'fecha', filtroVOrdenDir = 'desc', filtroVPagina = 1, filtroVSoloSinAprobar = false;
const VENTAS_POR_PAGINA = 50;

function esOncologico(tipoProducto){ return prodInfo(tipoProducto).grupo === 'oncologico'; }
function esAsesoria(tipoProducto){ return prodInfo(tipoProducto).grupo === 'asesoria'; }
function esProdVehicular(tipoProducto){ return tipoProducto==='seguros_vehiculares' || tipoProducto==='soat' || tipoProducto==='trec'; }
function bitacoraDeTab(){
  if(tab==='ventas_oncologicos') return 'oncologicos';
  if(tab==='ventas_asesorias') return 'asesorias';
  return 'seguros';
}
function ventaPerteneceABitacora(v, bit){
  if(bit==='oncologicos') return esOncologico(v.tipoProducto);
  if(bit==='asesorias') return esAsesoria(v.tipoProducto);
  return esSeguro(v.tipoProducto) && !esOncologico(v.tipoProducto);
}

function filteredVentas(){
  const bit = bitacoraDeTab();
  let rows = misVentas(state.ventas.slice()).filter(v=> ventaPerteneceABitacora(v, bit));
  if(filtroVProducto!=='todos') rows = rows.filter(v=>v.tipoProducto===filtroVProducto);
  if(filtroVAsesor!=='todos') rows = rows.filter(v=>v.asesorId===filtroVAsesor);
  if(filtroVEstado!=='todas') rows = rows.filter(v=>v.estadoVenta===filtroVEstado);
  else if(filtroVOcultarAnuladas) rows = rows.filter(v=>v.estadoVenta!=='anulada');
  if(filtroVCanal!=='todos') rows = rows.filter(v=>(v.canalVenta||'directo')===filtroVCanal);
  if(filtroVMes!=='todos') rows = rows.filter(v=>(v.fechaVenta||'').slice(5,7)===filtroVMes);
  if(filtroVAnio!=='todos') rows = rows.filter(v=>(v.fechaVenta||'').slice(0,4)===filtroVAnio);
  if(filtroVSoloSinAprobar) rows = rows.filter(v=>v.asesorId && v.tipoComisionAsesor!=='ninguna' && !v.comisionAprobada);
  if(filtroVTexto) rows = rows.filter(v=>{
    const c = state.clientes.find(c=>c.id===v.clienteId);
    return ((c?c.nombre:'')+' '+folioV(v.folio)).toLowerCase().includes(filtroVTexto.toLowerCase());
  });
  const dir = filtroVOrdenDir==='asc' ? 1 : -1;
  const nombreCliente = v => { const c = state.clientes.find(c=>c.id===v.clienteId); return c?c.nombre.toLowerCase():''; };
  const comparadores = {
    fecha: (a,b)=> ((a.fechaVenta||'').localeCompare(b.fechaVenta||'') || (a.folio-b.folio)) * dir,
    folio: (a,b)=> (a.folio-b.folio) * dir,
    cliente: (a,b)=> nombreCliente(a).localeCompare(nombreCliente(b)) * dir,
    comision: (a,b)=> ((Number(a.comisionTotal)||0) - (Number(b.comisionTotal)||0)) * dir,
    vigencia: (a,b)=> ((a.vigenciaFin||'').localeCompare(b.vigenciaFin||'')) * dir,
  };
  rows.sort(comparadores[filtroVOrdenCampo] || comparadores.fecha);
  return rows;
}

function resumenOperativo(ventas){
  const porProducto = {};
  let primaNetaPEN = 0, primaNetaUSD = 0, primaBrutaPEN = 0, primaBrutaUSD = 0, nuevas = 0, renovaciones = 0;
  ventas.forEach(v=>{
    const neta = Number(v.primaNeta)||0;
    const bruta = Number(v.primaBruta)||0;
    if(v.moneda==='USD'){ primaNetaUSD += neta; primaBrutaUSD += bruta; } else { primaNetaPEN += neta; primaBrutaPEN += bruta; }
    if(v.tipoVenta==='renovacion') renovaciones++; else if(!esEndoso(v)) nuevas++;
    if(!porProducto[v.tipoProducto]) porProducto[v.tipoProducto] = { count:0, primaNetaPEN:0, primaNetaUSD:0 };
    porProducto[v.tipoProducto].count++;
    if(v.moneda==='USD') porProducto[v.tipoProducto].primaNetaUSD += neta; else porProducto[v.tipoProducto].primaNetaPEN += neta;
  });
  return { count: ventas.length, nuevas, renovaciones, primaNetaPEN, primaNetaUSD, primaBrutaPEN, primaBrutaUSD, porProducto };
}
function bloqueResumenOperativo(titulo, res, soloPEN, ventasMesActual, ventasMesAnterior, resAnual){
  const tieneMes = ventasMesActual!==undefined;
  const colorMes = !tieneMes ? '' : ventasMesActual < ventasMesAnterior ? '#B8483A' : ventasMesActual > ventasMesAnterior ? '#3D6B52' : '#5A5A5A';
  const resPolizas = resAnual || res;
  return `<div class="card" style="margin-bottom:16px;">
    <div class="panel-title" style="margin-top:0;text-align:center;">${titulo}</div>
    <div class="grid" style="grid-template-columns:${tieneMes?'1fr 1fr 1fr':'1fr 1fr'};gap:16px;">
      <div class="card stat-card" style="background:#2E5266;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Pólizas vendidas (acumulado ${new Date().getFullYear()})</div>
        <div class="value num" style="color:#fff;">${resPolizas.count}</div>
        <div class="hint" style="color:rgba(255,255,255,0.85);margin-top:8px;">Nuevas: ${resPolizas.nuevas} · Renovaciones: ${resPolizas.renovaciones}</div>
      </div>
      ${tieneMes ? `<div class="card stat-card" style="background:${colorMes};color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Este mes</div>
        <div class="value num" style="color:#fff;">${ventasMesActual}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);margin-top:8px;">(${ventasMesAnterior} el mes anterior)</div>
      </div>` : ''}
      <div class="card stat-card" style="background:#3D6B52;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Prima Bruta (con IGV) / Prima Neta</div>
        <div class="value num" style="color:#fff;font-size:16px;">${soloPEN ? fmtMoney(res.primaBrutaPEN) : fmtMoney(res.primaBrutaPEN)+' · '+fmtUSD(res.primaBrutaUSD)}</div>
        <div class="hint" style="color:rgba(255,255,255,0.85);">Neta: ${soloPEN ? fmtMoney(res.primaNetaPEN) : fmtMoney(res.primaNetaPEN)+' · '+fmtUSD(res.primaNetaUSD)}</div>
      </div>
    </div>
    <div style="margin-top:10px;text-align:right;"><a href="#" id="lnkVerAnuladas" style="font-size:12.5px;">Ver detalle de anuladas →</a></div>
    ${Object.keys(res.porProducto).length>0 ? `<div class="card" style="padding:0;margin-top:14px;">
      <table><thead><tr><th>Producto</th><th>Pólizas</th><th>Prima Neta S/</th>${soloPEN?'':'<th>Prima Neta US$</th>'}</tr></thead><tbody>
        ${Object.entries(res.porProducto).sort((a,b)=>b[1].count-a[1].count).map(([prod,d])=>`<tr><td>${prodLabel(prod)}</td><td class="num">${d.count}</td><td class="num">${fmtMoney(d.primaNetaPEN)}</td>${soloPEN?'':`<td class="num">${fmtUSD(d.primaNetaUSD)}</td>`}</tr>`).join('')}
      </tbody></table>
    </div>` : ''}
  </div>`;
}
// Cuadro «Renovaciones gestionadas y renovadas». Desde que las renovaciones están en una sola opción del menú,
// el cuadro completo vive en la Mesa de renovaciones (todos los seguros); Venta de Seguros muestra solo una línea con enlace.
function bloqueRenovacionesGestionadas(bit){
  const res = resumenRenovacionesGestionadas(v=> bit==='todos' ? esSeguro(v.tipoProducto) : ventaPerteneceABitacora(v, bit));
  const hoy = todayISO();
  const nombreMes = MESES[Number(hoy.slice(5,7))-1] || '';
  const tarjeta = (titulo, p, color) => `<div class="card stat-card" style="background:${color};color:#fff;padding:16px;">
      <div class="label" style="color:rgba(255,255,255,0.85);">${titulo}</div>
      <div style="display:flex;gap:18px;align-items:flex-end;flex-wrap:wrap;margin-top:6px;">
        <div><div class="value num" style="color:#fff;">${p.gestionadas}</div><div class="hint" style="color:rgba(255,255,255,0.85);">gestionadas</div></div>
        <div><div class="value num" style="color:#fff;">${p.renovadas}</div><div class="hint" style="color:rgba(255,255,255,0.85);">renovadas</div></div>
        <div><div class="value num" style="color:#fff;">${p.pct===null?'—':p.pct+'%'}</div><div class="hint" style="color:rgba(255,255,255,0.85);">de renovación</div></div>
      </div>
      <div class="hint" style="color:rgba(255,255,255,0.85);margin-top:8px;">Vencen: ${p.vencen} · Sin gestionar: ${p.sinGestionar.length} · No renuevan: ${p.noRenuevan}</div>
    </div>`;
  const sig = res.siguiente, nombreSig = MESES[Number(res.claveSiguiente.slice(5,7))-1] || '';
  const tablaPendientes = lista => `<div class="card" style="padding:0;margin-top:8px;"><table><thead><tr><th>Folio</th><th>Cliente</th><th>Producto</th><th>Aseguradora</th><th>Vence</th></tr></thead><tbody>
        ${lista.map(v=>{ const c = state.clientes.find(x=>x.id===v.clienteId); return `<tr><td>${folioV(v.folio)}</td><td>${escHTML(c?c.nombre:'—')}</td><td>${prodLabel(v.tipoProducto)}</td><td>${escHTML(v.aseguradora||'—')}</td><td>${fmtDate(v.vigenciaFin)}</td></tr>`; }).join('')}
      </tbody></table></div>`;
  const sinGes = res.mes.sinGestionar;
  return `<div class="card" style="margin-bottom:16px;" id="cuadroRenovGestionadas">
    <div class="panel-title" style="margin-top:0;text-align:center;">Renovaciones gestionadas y renovadas</div>
    <div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:16px;">
      ${tarjeta(`Este mes (${nombreMes})`, res.mes, '#5B4B7A')}
      <div class="card stat-card" style="background:#B07A2A;color:#fff;padding:16px;" id="tarjetaRenovMesSiguiente">
        <div class="label" style="color:rgba(255,255,255,0.85);">Mes siguiente (${nombreSig}) — para adelantar</div>
        <div style="display:flex;gap:18px;align-items:flex-end;flex-wrap:wrap;margin-top:6px;">
          <div><div class="value num" style="color:#fff;">${sig.vencen}</div><div class="hint" style="color:rgba(255,255,255,0.85);">vencen</div></div>
          <div><div class="value num" style="color:#fff;">${sig.gestionadas}</div><div class="hint" style="color:rgba(255,255,255,0.85);">gestionadas</div></div>
          <div><div class="value num" style="color:#fff;">${sig.sinGestionar.length}</div><div class="hint" style="color:rgba(255,255,255,0.85);">sin gestionar</div></div>
        </div>
        <div class="hint" style="color:rgba(255,255,255,0.85);margin-top:8px;">Renovadas ya: ${sig.renovadas} · No renuevan: ${sig.noRenuevan}</div>
      </div>
      ${tarjeta(`Acumulado ${hoy.slice(0,4)}`, res.anio, '#2F6F73')}
    </div>
    <div class="hint" style="margin-top:8px;">Cuenta las pólizas que vencen en el periodo. «Gestionada» = ya tiene un estado de renovación (avisado, pedida a la aseguradora, propuesta, confirmó, renovado o no renueva), una nota de renovación o una póliza nueva que la renueva. % de renovación = renovadas ÷ pólizas que vencen.</div>
    ${sinGes.length ? `<details style="margin-top:10px;"><summary style="cursor:pointer;font-size:13px;font-weight:600;">⚠ ${sinGes.length} póliza(s) que vencen este mes sin gestionar</summary>
      ${tablaPendientes(sinGes)}
    </details>` : ''}
    ${sig.sinGestionar.length ? `<details style="margin-top:10px;" id="detRenovMesSiguiente"><summary style="cursor:pointer;font-size:13px;font-weight:600;">📅 ${sig.sinGestionar.length} póliza(s) que vencen en ${nombreSig} sin gestionar</summary>
      ${tablaPendientes(sig.sinGestionar)}
    </details>` : ''}
  </div>`;
}
// Línea corta en Venta de Seguros: los números del mes de esta bitácora y el enlace a Renovaciones
function lineaRenovacionesVentas(bit){
  const m = resumenRenovacionesGestionadas(v=> ventaPerteneceABitacora(v, bit)).mes;
  const nombreMes = MESES[Number(todayISO().slice(5,7))-1] || '';
  return `<div class="card" style="margin-bottom:16px;padding:10px 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;" id="lineaRenovVentas">
    <div style="font-size:13.5px;">🔁 <b>Renovaciones de ${nombreMes}:</b> ${m.vencen} vencen · ${m.gestionadas} gestionadas · ${m.renovadas} renovadas${m.pct===null?'':` (${m.pct}%)`}${m.sinGestionar.length?` · <span style="color:var(--danger);">${m.sinGestionar.length} sin gestionar</span>`:''}</div>
    <a href="#" id="lnkIrMesaRenov" style="font-size:12.5px;">Ver el detalle en Renovaciones →</a>
  </div>`;
}
function viewVentas(){
  const rowsFiltradas = filteredVentas();
  const bit = bitacoraDeTab();
  const titulos = {
    seguros: { h1:'Venta de Seguros', sub:'Registro de ventas nuevas — cliente, aseguradora, producto, prima y comisión. Para vigencia, ve a "Vigencias y Renovaciones"; para cobranza, ve a "Cobranzas".' },
    oncologicos: { h1:'Ventas Auna - Oncosalud', sub:'Seguros oncológicos: prima, comisión de la aseguradora y comisión FG/asesor, igual que un seguro regular.' },
    asesorias: { h1:'Venta de Asesoría y Consultoría', sub:'Asesoría contable, cartas fianza, consultorías y otros servicios.' },
  };
  const tit = titulos[bit];
  const productosDeEstaBitacora = todosLosProductos().filter(r=> ventaPerteneceABitacora({tipoProducto:r.id}, bit));
  const totalEnBitacora = misVentas(state.ventas).filter(v=>ventaPerteneceABitacora(v, bit)).length;
  const rowsActivas = rowsFiltradas.filter(ventaActiva);
  const resOperativoBitacora = resumenOperativo(rowsActivas);
  const añoActualNum = String(new Date().getFullYear());
  const ventasAnualBitacora = misVentas(state.ventas).filter(v=> ventaActiva(v) && ventaPerteneceABitacora(v, bit) && (v.fechaVenta||'').slice(0,4)===añoActualNum);
  const resAnualBitacora = resumenOperativo(ventasAnualBitacora);
  const aggMensual = monthlyAgg();
  const clavesMes = Object.keys(aggMensual).sort();
  const claveMesActual = todayISO().slice(0,7);
  const idxMesActual = clavesMes.indexOf(claveMesActual);
  const claveMesAnterior = idxMesActual>0 ? clavesMes[idxMesActual-1] : clavesMes[clavesMes.length-2];
  const ventasMesActual = (aggMensual[claveMesActual]||{count:0}).count;
  const ventasMesAnterior = (aggMensual[claveMesAnterior]||{count:0}).count;
  const soloPEN = bit==='oncologicos';
  const añoActual = String(new Date().getFullYear());
  const añosDisponibles = Array.from(new Set([añoActual, ...state.ventas.map(v=>(v.fechaVenta||'').slice(0,4)).filter(Boolean)])).sort((a,b)=>b.localeCompare(a));
  const totalPaginas = Math.max(1, Math.ceil(rowsFiltradas.length / VENTAS_POR_PAGINA));
  if(filtroVPagina > totalPaginas) filtroVPagina = totalPaginas;
  const inicio = (filtroVPagina-1) * VENTAS_POR_PAGINA;
  const rows = rowsFiltradas.slice(inicio, inicio + VENTAS_POR_PAGINA);
  const flecha = campo => filtroVOrdenCampo!==campo ? '' : (filtroVOrdenDir==='asc' ? ' ▲' : ' ▼');
  const th = (campo, label) => `<th data-orden-campo="${campo}" style="cursor:pointer;user-select:none;" title="Ordenar por ${label}">${label}${flecha(campo)}</th>`;
  return `
    <div class="page-head">
      <div><h1>${tit.h1}</h1><p>${tit.sub}</p></div>
      <div style="display:flex;gap:8px;">${puedeDescargar() ? '<button class="btn" id="btnPlantillaVentas">Plantilla histórico</button>' : ''}${esAsesorSesion()?'':'<button class="btn" id="btnCargaMasivaVentas">⬆ Cargar años pasados (Excel)</button>'}${puedeDescargar() ? '<button class="btn" id="btnExportVentas">Exportar a Excel</button>' : ''}${bit==='seguros' && !esAsesorSesion() ? '<button class="btn" data-cotizar-cliente="" title="Abrir el Cotizador EFC">🧮 Cotizar</button>' : ''}<button class="btn btn-primary" id="btnNuevaVenta">+ Registrar venta</button></div>
    </div>
    ${bit!=='asesorias' ? `<div style="display:flex;gap:8px;margin-bottom:16px;">
      <button class="btn ${bit==='seguros'?'btn-primary':'btn-ghost'} btn-sm" data-submodulo="ventas_seguros">Seguros regulares</button>
      <button class="btn ${bit==='oncologicos'?'btn-primary':'btn-ghost'} btn-sm" data-submodulo="ventas_oncologicos">Auna / Oncosalud</button>
    </div>` : ''}
    <input type="file" id="inputCargaMasivaVentas" accept=".xlsx,.xls" style="display:none;">
    ${bloqueResumenOperativo(`Resumen de esta bitácora — ${tit.h1}`, resOperativoBitacora, soloPEN, ventasMesActual, ventasMesAnterior, resAnualBitacora)}
    ${bit!=='asesorias' ? lineaRenovacionesVentas(bit) : ''}
    <div class="toolbar">
      <input type="text" id="fVTexto" placeholder="Buscar por folio o cliente" value="${filtroVTexto}" style="min-width:220px;">
      <select id="fVProducto"><option value="todos">Todos los productos</option>${productosDeEstaBitacora.map(r=>`<option value="${r.id}" ${filtroVProducto===r.id?'selected':''}>${r.label}</option>`).join('')}</select>
      <select id="fVAsesor"><option value="todos">Todos los asesores</option>${state.asesores.map(a=>`<option value="${a.id}" ${filtroVAsesor===a.id?'selected':''}>${a.nombre}</option>`).join('')}</select>
      <select id="fVEstado"><option value="todas" ${filtroVEstado==='todas'?'selected':''}>Todos los estados</option><option value="emitida" ${filtroVEstado==='emitida'?'selected':''}>Emitidas</option><option value="anulada" ${filtroVEstado==='anulada'?'selected':''}>Anuladas</option></select>
      ${(bit==='oncologicos' || bit==='asesorias') ? '' : `<select id="fVCanal"><option value="todos" ${filtroVCanal==='todos'?'selected':''}>Todos los canales</option><option value="directo" ${filtroVCanal==='directo'?'selected':''}>Canal directo</option><option value="alta_corredores" ${filtroVCanal==='alta_corredores'?'selected':''}>Canal Alta Corredores</option></select>`}
      <select id="fVMes"><option value="todos">Todos los meses</option>${MESES.map((m,i)=>`<option value="${String(i+1).padStart(2,'0')}" ${filtroVMes===String(i+1).padStart(2,'0')?'selected':''}>${m}</option>`).join('')}</select>
      <select id="fVAnio"><option value="todos">Todos los años</option>${añosDisponibles.map(a=>`<option value="${a}" ${filtroVAnio===a?'selected':''}>${a}</option>`).join('')}</select>
      <label style="display:flex;align-items:center;gap:5px;font-size:13px;white-space:nowrap;"><input type="checkbox" id="fVMostrarAnuladas" ${!filtroVOcultarAnuladas?'checked':''}> Mostrar anuladas</label>
      <button class="btn btn-ghost" id="btnLimpiarFiltrosV">Limpiar filtros</button>
    </div>
    ${filtroVSoloSinAprobar ? `<div class="toolbar"><span class="pill pill-gold">Mostrando solo comisiones sin aprobar</span><button class="btn btn-ghost btn-sm" id="btnQuitarFiltroSinAprobar">Quitar filtro</button></div>` : ''}
    <div class="hint" style="margin-bottom:8px;">Mostrando ${rowsFiltradas.length===0?0:inicio+1}–${Math.min(inicio+VENTAS_POR_PAGINA, rowsFiltradas.length)} de ${rowsFiltradas.length} venta(s) filtrada(s) — ${totalEnBitacora} en total en esta bitácora.</div>
    <div class="card" style="padding:0;">
      <table>
        <thead><tr>${th('folio','Folio')}${th('cliente','Cliente')}<th>Aseguradora</th><th>Producto</th><th>Asesor</th><th>Canal</th><th>Tipo</th>${th('fecha','Fecha')}${th('comision', esAsesorSesion()?'Mi comisión':'Comisión 100%')}${th('vigencia','Vigencia')}<th>Estado</th><th></th><th></th></tr></thead>
        <tbody>
          ${rows.length===0 ? `<tr class="empty-row"><td colspan="14">No hay ventas que coincidan con el filtro.</td></tr>` : rows.map(v=>{
            const cli = state.clientes.find(c=>c.id===v.clienteId);
            const ase = state.asesores.find(a=>a.id===v.asesorId);
            const pendienteTasa = esSeguro(v.tipoProducto) && v.modoComisionAseguradora!=='fijo' && v.primaBruta && !v.porcentajeComisionAseguradora;
            const celdaComision = esAsesorSesion()
              ? (v.tipoComisionAsesor==='ninguna' ? '—' : !v.comisionAprobada ? '<span class="pill pill-gray">⏳ Por aprobar</span>' : fmtMonedaVal(comisionAsesor(v), v.moneda) + (v.tipoComisionAsesor==='porcentaje' ? ` (${v.valorComisionAsesor||0}%)` : ' (fijo)'))
              : (pendienteTasa ? `<button class="btn btn-ghost btn-sm" data-calcular-comision="${v.id}" style="color:var(--warning, #B8823D);"><span class="pill pill-gold">⚙ Pendiente de calcular</span></button>` : fmtDual(v)) + (v.asesorId ? `<div style="margin-top:3px;">${v.comisionAprobada ? `<span class="pill pill-green" style="font-size:10px;" title="${v.comisionAprobadaPor?`Aprobada por ${v.comisionAprobadaPor} el ${fmtDate(v.comisionAprobadaFecha)}`:''}">✓ Aprobada</span>` : esEjecutivaSesion() ? `<span class="pill pill-gray" style="font-size:10px;">Por aprobar</span>` : `<button class="btn btn-ghost btn-sm" data-aprobar-comision="${v.id}" style="font-size:10.5px;padding:2px 6px;">Aprobar para el asesor</button>`}</div>` : '');
            const d = v.vigenciaFin ? daysUntil(v.vigenciaFin) : null;
            let vigenciaCelda = '<span class="pill pill-gray">No aplica</span>';
            if(v.vigenciaFin){
              if(!ventaActiva(v)) vigenciaCelda = `${fmtDate(v.vigenciaFin)} <span class="pill pill-gray">Anulada</span>`;
              else if(d<0) vigenciaCelda = `${fmtDate(v.vigenciaFin)} <span class="pill pill-red">Vencida</span>`;
              else if(d<=15) vigenciaCelda = `${fmtDate(v.vigenciaFin)} <span class="pill pill-red">${d} días</span>`;
              else if(d<=30) vigenciaCelda = `${fmtDate(v.vigenciaFin)} <span class="pill pill-gold">${d} días</span>`;
              else vigenciaCelda = `${fmtDate(v.vigenciaFin)} <span class="pill pill-green">Vigente</span>`;
            }
            const atrasada = ventaActiva(v) && estaAtrasada(v);
            return `<tr>
              <td class="folio">${folioV(v.folio)}</td>
              <td>${cli?cli.nombre:'—'}</td>
              <td>${v.aseguradora||'—'}${v.numeroPoliza ? `<div class="hint">Póliza: ${v.numeroPoliza}</div>` : ''}</td>
              <td>${prodLabel(v.tipoProducto)}${pillFlota(v)}</td>
              <td>${ase?ase.nombre:'<span class="pill pill-gray">Directa</span>'}</td>
              <td><span class="pill ${v.canalVenta==='alta_corredores'?'pill-gold':'pill-gray'}">${v.canalVenta==='alta_corredores'?'Alta Corredores':'Directo'}</span></td>
              <td><span class="pill ${claseTipoVenta(v.tipoVenta)}">${etiquetaTipoVenta(v.tipoVenta)}</span>${esEndoso(v) && v.endosoNumero ? `<div class="hint">N° ${v.endosoNumero}</div>` : ''}</td>
              <td>${fmtDate(v.fechaVenta)}</td>
              <td class="num">${celdaComision}</td>
              <td>${vigenciaCelda}</td>
              <td><span class="pill ${v.estadoVenta==='anulada'?'pill-red':'pill-green'}">${v.estadoVenta==='anulada'?'Anulada':'Emitida'}</span></td>
              <td style="white-space:nowrap;"><button class="btn btn-ghost btn-sm" data-edit-venta="${v.id}">Editar</button> <button class="btn btn-ghost btn-sm" data-duplicar-venta="${v.id}" title="Crear una venta nueva copiando estos datos (útil para renovaciones)">Duplicar</button></td>
              <td>${v.vigenciaFin ? `<button class="btn btn-ghost btn-sm" data-ver-cobranza="${cli?cli.nombre:''}">Ver cobranza</button>` : ''}${atrasada ? ' <span class="pill pill-red" title="Esta venta tiene una cuota atrasada">⚠️ Atrasada</span>' : ''}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    ${totalPaginas>1 ? `<div style="display:flex;gap:8px;align-items:center;justify-content:center;margin-top:12px;">
      <button class="btn btn-ghost btn-sm" id="btnVPagAnterior" ${filtroVPagina<=1?'disabled':''}>‹ Anterior</button>
      <span class="hint">Página ${filtroVPagina} de ${totalPaginas}</span>
      <button class="btn btn-ghost btn-sm" id="btnVPagSiguiente" ${filtroVPagina>=totalPaginas?'disabled':''}>Siguiente ›</button>
    </div>` : ''}
  `;
}
