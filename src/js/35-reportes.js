// ================= Reportes: reporte mensual (ventas, comisiones, renovaciones, siniestros) y cartera =================
// Las pólizas de flota (v.flota + v.vehiculos[]) son una sola venta: cuentan como 1 póliza.
// Soles y dólares se muestran por separado; solo para ordenar rankings se usa el equivalente en soles (tipo de cambio del CRM).
let repVista = 'mensual', repMes = '', repCartPeriodo = 'anio', repCartOrden = 'comision';
const REP_MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const repEsc = t => String(t??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const repYM = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
// Hasta el día 10 se propone el mes que acaba de cerrar; después, el mes en curso
function repMesDefecto(){ const h = new Date(); return h.getDate()<=10 ? repYM(new Date(h.getFullYear(), h.getMonth()-1, 1)) : repYM(h); }
const repMesLabel = ym => { const [y,m] = String(ym).split('-'); return `${REP_MESES[(+m||1)-1]} ${y}`; };
const repPrimaNeta = v => Number(v.primaNeta) || calcPrimaNeta(v.primaBruta);
const repTC = () => Number(state.tipoCambio) || 3.75;
const repSoles = (monto, moneda) => moneda==='USD' ? monto*repTC() : monto;
// Una "póliza" para contar: ni endosos ni registros de anulación (su prima y comisión sí suman)
const repEsPoliza = v => !esEndoso(v) && v.tipoVenta!=='anulacion';
const repSumar = (arr, f) => arr.reduce((r,v)=>{ r[v.moneda==='USD'?'USD':'PEN'] += Number(f(v))||0; return r; }, { PEN:0, USD:0 });
const repDinero = (o) => [o.USD ? fmtUSD(o.USD) : '', (o.PEN || !o.USD) ? fmtMoney(o.PEN) : ''].filter(Boolean).join(' · ');
const repNombreAsesor = id => { if(!id) return 'Directo FG (sin asesor)'; const a = (state.asesores||[]).find(x=>x.id===id); return a ? a.nombre : 'Asesor eliminado'; };
const repNombreCliente = id => (state.clientes.find(c=>c.id===id)||{}).nombre || '—';
const repFechaSin = s => s.fechaAviso || s.fechaEvento || '';

function datosReporteMensual(ym){
  const ventasMes = state.ventas.filter(v=> ventaSeguroActiva(v) && monthKey(v.fechaVenta)===ym);
  const polizas = ventasMes.filter(repEsPoliza);
  const flotas = polizas.filter(v=> v.flota);
  const porAsesor = {};
  ventasMes.forEach(v=>{
    const k = v.asesorId || '';
    if(!porAsesor[k]) porAsesor[k] = { nombre: repNombreAsesor(k), polizas:0, prima:{PEN:0,USD:0}, fg:{PEN:0,USD:0}, asesor:{PEN:0,USD:0} };
    const a = porAsesor[k], m = v.moneda==='USD'?'USD':'PEN';
    if(repEsPoliza(v)) a.polizas++;
    a.prima[m] += repPrimaNeta(v); a.fg[m] += comisionFG(v); a.asesor[m] += comisionAsesor(v);
  });
  const ventas = {
    lista: ventasMes.slice().sort((a,b)=> (a.fechaVenta||'').localeCompare(b.fechaVenta||'')),
    polizas: polizas.length,
    nuevas: polizas.filter(v=> v.tipoVenta==='nueva').length,
    renovaciones: polizas.filter(v=> v.tipoVenta!=='nueva').length,
    endosos: ventasMes.filter(esEndoso).length,
    flotas: flotas.length,
    vehiculosFlota: flotas.reduce((s,v)=> s + ((v.vehiculos||[]).length || 1), 0),
    clientes: new Set(polizas.map(v=>v.clienteId).filter(Boolean)).size,
    prima: repSumar(ventasMes, repPrimaNeta),
    anuladas: state.ventas.filter(v=> v.estadoVenta==='anulada' && esSeguro(v.tipoProducto) && monthKey(v.fechaAnulacion||'')===ym).length,
    porAsesor: Object.values(porAsesor).sort((a,b)=> (repSoles(b.fg.PEN,'PEN')+repSoles(b.fg.USD,'USD')) - (repSoles(a.fg.PEN,'PEN')+repSoles(a.fg.USD,'USD'))),
  };
  const res = resumenComisiones(ventasMes);
  const cob = cobradoEnMes(state.ventas.filter(ventaSeguroActiva), ym);
  const porCobrar = { PEN:0, USD:0 };
  ventasMes.forEach(v=>{ if(v.estadoCobroFG==='cobrado') return; porCobrar[v.moneda==='USD'?'USD':'PEN'] += Math.max(0, comisionFG(v) - Math.max(0, totalPagado(v))); });
  const comisiones = {
    total: repSumar(ventasMes, v=> v.comisionTotal),
    fg: { PEN: res.fgPEN, USD: res.fgUSD },
    asesores: { PEN: res.asesorPEN, USD: res.asesorUSD },
    neto: { PEN: res.netoPEN, USD: res.netoUSD },
    cobrado: { PEN: cob.PEN, USD: cob.USD },
    porCobrar,
  };
  const vencen = state.ventas.filter(v=> ventaSeguroActiva(v) && repEsPoliza(v) && monthKey(v.vigenciaFin||'')===ym);
  const renItems = vencen.map(v=>{
    const nueva = polizaQueRenueva(v);
    const r = v.renov || {};
    const estado = (nueva || r.estado==='renovado') ? 'renovada' : r.estado==='no_renueva' ? 'perdida' : 'pendiente';
    const etapa = (ESTADOS_RENOV.find(e=> e.id===(r.estado||''))||{}).label || 'Por gestionar';
    return { v, nueva, estado, etapa, motivo: r.motivo || '' };
  }).sort((a,b)=> (a.v.vigenciaFin||'').localeCompare(b.v.vigenciaFin||''));
  const renovaciones = {
    lista: renItems,
    vencen: renItems.length,
    renovadas: renItems.filter(x=> x.estado==='renovada').length,
    perdidas: renItems.filter(x=> x.estado==='perdida').length,
    pendientes: renItems.filter(x=> x.estado==='pendiente').length,
    primaVence: repSumar(vencen, repPrimaNeta),
    primaRenovada: repSumar(renItems.filter(x=> x.estado==='renovada').map(x=> x.v), repPrimaNeta),
  };
  renovaciones.tasa = renovaciones.vencen ? Math.round(renovaciones.renovadas / renovaciones.vencen * 100) : null;
  const sins = state.siniestros || [];
  const reportados = sins.filter(s=> monthKey(repFechaSin(s))===ym).sort((a,b)=> repFechaSin(a).localeCompare(repFechaSin(b)));
  const cerrados = sins.filter(s=> !siniestroAbierto(s) && monthKey(s.fechaCierre || s.fechaPago || s.ultimoMovimiento || '')===ym);
  const pagados = sins.filter(s=> monthKey(s.fechaPago||'')===ym && (Number(s.montoPagado)||0) > 0);
  const porEstado = {};
  reportados.forEach(s=>{ const e = estadoSin(s).label; porEstado[e] = (porEstado[e]||0) + 1; });
  const siniestros = {
    reportados, cerrados, pagados, porEstado,
    reclamado: reportados.reduce((r,s)=>{ r[s.monedaMontos==='USD'?'USD':'PEN'] += Number(s.montoReclamado)||0; return r; }, {PEN:0,USD:0}),
    indemnizado: pagados.reduce((r,s)=>{ r[s.monedaMontos==='USD'?'USD':'PEN'] += Number(s.montoPagado)||0; return r; }, {PEN:0,USD:0}),
    abiertosHoy: sins.filter(siniestroAbierto).length,
  };
  return { ym, ventas, comisiones, renovaciones, siniestros };
}

// ---- Cartera por aseguradora y por ramo ----
const REP_PERIODOS = [['anio','Este año'],['12m','Últimos 12 meses'],['anio_pasado','Año pasado'],['vigentes','Pólizas vigentes hoy'],['todo','Todo el historial']];
function repPeriodoLabel(p){ const y = new Date().getFullYear(); return p==='anio' ? `Año ${y}` : p==='anio_pasado' ? `Año ${y-1}` : (REP_PERIODOS.find(x=>x[0]===p)||['',''])[1]; }
function datosCartera(periodo){
  const hoy = todayISO(), y = hoy.slice(0,4);
  const f = periodo==='anio' ? v=> (v.fechaVenta||'').slice(0,4)===y
    : periodo==='anio_pasado' ? v=> (v.fechaVenta||'').slice(0,4)===String(+y-1)
    : periodo==='12m' ? v=> (v.fechaVenta||'') >= addDaysISO(hoy, -365) && (v.fechaVenta||'') <= hoy
    : periodo==='vigentes' ? v=> repEsPoliza(v) && (v.vigenciaInicio||v.fechaVenta||'') <= hoy && (v.vigenciaFin||'') >= hoy
    : ()=> true;
  const ventas = state.ventas.filter(v=> ventaSeguroActiva(v) && f(v));
  const agrupar = keyFn => {
    const g = {};
    ventas.forEach(v=>{
      const k = keyFn(v);
      if(!g[k]) g[k] = { nombre:k, polizas:0, prima:{PEN:0,USD:0}, fg:{PEN:0,USD:0}, primaSoles:0, fgSoles:0 };
      const x = g[k], m = v.moneda==='USD'?'USD':'PEN';
      if(repEsPoliza(v)) x.polizas++;
      x.prima[m] += repPrimaNeta(v); x.fg[m] += comisionFG(v);
      x.primaSoles += repSoles(repPrimaNeta(v), m); x.fgSoles += repSoles(comisionFG(v), m);
    });
    const lista = Object.values(g);
    const tot = { polizas: lista.reduce((s,x)=>s+x.polizas,0), primaSoles: lista.reduce((s,x)=>s+x.primaSoles,0), fgSoles: lista.reduce((s,x)=>s+x.fgSoles,0) };
    lista.forEach(x=>{ x.pctPolizas = tot.polizas ? x.polizas/tot.polizas*100 : 0; x.pctPrima = tot.primaSoles ? x.primaSoles/tot.primaSoles*100 : 0; x.pctFG = tot.fgSoles ? x.fgSoles/tot.fgSoles*100 : 0; });
    const orden = repCartOrden==='polizas' ? (a,b)=> b.polizas-a.polizas || b.fgSoles-a.fgSoles : repCartOrden==='prima' ? (a,b)=> b.primaSoles-a.primaSoles : (a,b)=> b.fgSoles-a.fgSoles || b.polizas-a.polizas;
    return lista.sort(orden);
  };
  const asegDe = v => (v.aseguradora||'').trim() || 'Sin especificar';
  const ramoDe = v => prodLabel(v.tipoProducto);
  const porAseg = agrupar(asegDe), porRamo = agrupar(ramoDe);
  // Cruce aseguradora × ramo (pólizas y comisión en soles equivalentes)
  const cruce = {};
  ventas.forEach(v=>{ const k = asegDe(v)+'|'+ramoDe(v); if(!cruce[k]) cruce[k] = { polizas:0, fgSoles:0 }; if(repEsPoliza(v)) cruce[k].polizas++; cruce[k].fgSoles += repSoles(comisionFG(v), v.moneda==='USD'?'USD':'PEN'); });
  return { periodo, ventas, porAseg, porRamo, cruce, totalPolizas: ventas.filter(repEsPoliza).length, totalPrima: repSumar(ventas, repPrimaNeta), totalFG: repSumar(ventas, comisionFG) };
}
function repDestacadoCartera(d){
  if(!d.totalPolizas && !d.ventas.length) return 'No hay pólizas en este período.';
  const porFG = l => l.slice().sort((x,y)=> y.fgSoles-x.fgSoles);
  const a = porFG(d.porAseg)[0], r = porFG(d.porRamo)[0];
  const pol = n => `${n} póliza${n===1?'':'s'}`;
  const masPol = d.porAseg.slice().sort((x,y)=> y.polizas-x.polizas)[0];
  const partes = [];
  if(a) partes.push(`${a.nombre} es la aseguradora que más comisión te deja (${Math.round(a.pctFG)}% del total)`);
  if(masPol && masPol!==a && masPol.polizas>(a?a.polizas:0)) partes.push(`con ${masPol.nombre} emites más pólizas (${masPol.polizas})`);
  if(r) partes.push(`el ramo más fuerte es ${r.nombre} (${Math.round(r.pctFG)}% de la comisión, ${pol(r.polizas)})`);
  return partes.join('; ').replace(/^./, c=> c.toUpperCase()) + '.';
}

function viewReportes(){
  if(!repMes) repMes = repMesDefecto();
  const tabs = `<div class="toolbar" style="gap:6px;margin-bottom:14px;flex-wrap:wrap;">
      <button class="btn ${repVista==='mensual'?'btn-primary':'btn-ghost'}" data-rep-vista="mensual">🗓 Reporte mensual</button>
      <button class="btn ${repVista==='cartera'?'btn-primary':'btn-ghost'}" data-rep-vista="cartera">🏢 Cartera por aseguradora y ramo</button>
    </div>`;
  return `<div class="page-head"><div><h1>📊 Reportes</h1><p>Resumen del mes listo para enviar y vista de dónde vendes más.</p></div></div>${tabs}${repVista==='cartera' ? viewRepCartera() : viewRepMensual()}`;
}

function viewRepMensual(){
  const d = datosReporteMensual(repMes);
  const V = d.ventas, C = d.comisiones, R = d.renovaciones, S = d.siniestros;
  const meses = [];
  const primera = state.ventas.map(v=> monthKey(v.fechaVenta)).filter(Boolean).sort()[0] || repMes;
  for(let dt = new Date(); repYM(dt) >= primera && meses.length < 60; dt = new Date(dt.getFullYear(), dt.getMonth()-1, 1)) meses.push(repYM(dt));
  if(!meses.includes(repMes)) meses.push(repMes);
  const tarjeta = (titulo, valor, nota, color) => `<div class="card stat-card" style="padding:14px;border-top:3px solid ${color};"><div class="label">${titulo}</div><div class="value num" style="font-size:${String(valor).length>14?'17px':'22px'};">${valor}</div>${nota?`<div class="hint" style="margin-top:4px;">${nota}</div>`:''}</div>`;
  const fila = (k, v) => `<tr><td>${k}</td><td class="num" style="text-align:right;">${v}</td></tr>`;
  const pillRen = e => e==='renovada' ? '<span class="pill pill-green">Renovada</span>' : e==='perdida' ? '<span class="pill pill-red">No renovó</span>' : '<span class="pill pill-gold">Pendiente</span>';
  return `
    <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;padding:12px 16px;">
      <div style="display:flex;align-items:center;gap:8px;"><b>Mes:</b><select id="repMes">${meses.map(m=>`<option value="${m}" ${m===repMes?'selected':''}>${repMesLabel(m)}</option>`).join('')}</select></div>
      ${puedeDescargar() ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn" id="btnRepMesPDF">📄 Descargar PDF</button>
        <button class="btn" id="btnRepMesExcel">📊 Descargar Excel</button>
        <button class="btn btn-primary" id="btnRepMesEnviar" title="Comparte el PDF (correo, WhatsApp…) o, si tu navegador no lo permite, lo descarga y abre un correo con el resumen">✉️ Enviar</button>
      </div>` : ''}
    </div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr));margin-bottom:14px;">
      ${tarjeta('Pólizas vendidas', V.polizas, `${V.nuevas} nuevas · ${V.renovaciones} renovaciones${V.endosos?` · ${V.endosos} endoso(s)`:''}`, '#2E5266')}
      ${tarjeta('Comisión FG generada', repDinero(C.fg), `Neto tras asesores: ${repDinero(C.neto)}`, '#3D6B52')}
      ${tarjeta('Renovaciones del mes', R.tasa==null ? '—' : R.tasa+'%', `${R.renovadas} de ${R.vencen} renovadas · ${R.perdidas} perdidas · ${R.pendientes} pendientes`, '#B8823D')}
      ${tarjeta('Siniestros reportados', S.reportados.length, `${S.cerrados.length} cerrados en el mes · ${S.abiertosHoy} abiertos hoy`, '#B8483A')}
    </div>
    <div class="two-col" style="margin-bottom:14px;">
      <div class="card">
        <div class="panel-title">Ventas</div>
        <div class="panel-sub">Pólizas emitidas en ${repMesLabel(repMes)} (una flota cuenta como una póliza)</div>
        <table><tbody>
          ${fila('Pólizas emitidas', V.polizas)}
          ${fila('Nuevas / Renovaciones', `${V.nuevas} / ${V.renovaciones}`)}
          ${V.flotas ? fila('Pólizas de flota (vehículos)', `${V.flotas} (${V.vehiculosFlota} vehículos)`) : ''}
          ${V.endosos ? fila('Endosos', V.endosos) : ''}
          ${fila('Clientes atendidos', V.clientes)}
          ${fila('Prima neta', repDinero(V.prima))}
          ${fila('Pólizas anuladas en el mes', V.anuladas)}
        </tbody></table>
      </div>
      <div class="card">
        <div class="panel-title">Comisiones</div>
        <div class="panel-sub">De las ventas del mes y lo cobrado a las aseguradoras en el mes</div>
        <table><tbody>
          ${fila('Comisión total (100%)', repDinero(C.total))}
          ${fila('Comisión FG', repDinero(C.fg))}
          ${fila('(–) Comisión de asesores', repDinero(C.asesores))}
          ${fila('<b>(=) Utilidad neta FG</b>', `<b>${repDinero(C.neto)}</b>`)}
          ${fila('Cobrado en el mes (pagos recibidos)', repDinero(C.cobrado))}
          ${fila('Por cobrar de las ventas del mes', repDinero(C.porCobrar))}
        </tbody></table>
      </div>
    </div>
    ${V.porAsesor.length ? `<div class="card" style="margin-bottom:14px;">
      <div class="panel-title">Ventas por asesor</div>
      <div style="overflow-x:auto;"><table><thead><tr><th>Asesor</th><th style="text-align:right;">Pólizas</th><th style="text-align:right;">Prima neta</th><th style="text-align:right;">Comisión FG</th><th style="text-align:right;">Comisión asesor</th></tr></thead><tbody>
        ${V.porAsesor.map(a=>`<tr><td>${repEsc(a.nombre)}</td><td class="num" style="text-align:right;">${a.polizas}</td><td class="num" style="text-align:right;">${repDinero(a.prima)}</td><td class="num" style="text-align:right;">${repDinero(a.fg)}</td><td class="num" style="text-align:right;">${repDinero(a.asesor)}</td></tr>`).join('')}
      </tbody></table></div>
    </div>` : ''}
    <div class="two-col" style="margin-bottom:14px;">
      <div class="card">
        <div class="panel-title">Renovaciones</div>
        <div class="panel-sub">Pólizas que vencían en ${repMesLabel(repMes)}: ${R.vencen} · prima por renovar ${repDinero(R.primaVence)} · renovada ${repDinero(R.primaRenovada)}</div>
        <div style="overflow-x:auto;max-height:360px;overflow-y:auto;"><table><thead><tr><th>Vence</th><th>Cliente</th><th>Ramo · Aseguradora</th><th>Estado</th></tr></thead><tbody>
          ${R.lista.length ? R.lista.map(x=>`<tr><td>${fmtDate(x.v.vigenciaFin)}</td><td>${repEsc(repNombreCliente(x.v.clienteId))}</td><td>${repEsc(prodLabel(x.v.tipoProducto))} · ${repEsc(x.v.aseguradora||'')}${x.v.flota?' <span class="pill pill-gray">Flota</span>':''}</td><td>${pillRen(x.estado)}${x.estado==='pendiente'?`<div class="hint">${repEsc(x.etapa)}</div>`:''}${x.motivo&&x.estado==='perdida'?`<div class="hint">${repEsc(x.motivo)}</div>`:''}</td></tr>`).join('') : '<tr class="empty-row"><td colspan="4">No vencían pólizas este mes.</td></tr>'}
        </tbody></table></div>
      </div>
      <div class="card">
        <div class="panel-title">Siniestros</div>
        <div class="panel-sub">Reportados en el mes: ${S.reportados.length} · reclamado ${repDinero(S.reclamado)} · indemnizado en el mes ${repDinero(S.indemnizado)}</div>
        ${Object.keys(S.porEstado).length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">${Object.entries(S.porEstado).map(([e,n])=>`<span class="pill pill-gray">${repEsc(e)}: ${n}</span>`).join('')}</div>` : ''}
        <div style="overflow-x:auto;max-height:360px;overflow-y:auto;"><table><thead><tr><th>Aviso</th><th>Cliente</th><th>Ramo · Aseguradora</th><th>Estado</th></tr></thead><tbody>
          ${S.reportados.length ? S.reportados.map(s=>`<tr><td>${fmtDate(repFechaSin(s))}</td><td>${repEsc(sinClienteTexto(s))}</td><td>${repEsc(sinRamo(s))} · ${repEsc(aseguradoraCorta(s.aseguradora))}</td><td><span class="pill ${estadoSin(s).clase}">${estadoSin(s).label}</span></td></tr>`).join('') : '<tr class="empty-row"><td colspan="4">No se reportaron siniestros este mes.</td></tr>'}
        </tbody></table></div>
      </div>
    </div>
    <div class="hint">Las cifras salen de lo registrado en el CRM. Las ventas se cuentan por fecha de venta y las renovaciones por fecha de fin de vigencia. Una póliza cuenta como renovada cuando ya registraste la póliza nueva del mismo cliente y producto, o la marcaste «Renovado» en la Mesa de renovaciones.</div>`;
}

function viewRepCartera(){
  const d = datosCartera(repCartPeriodo);
  const barra = (pct, color) => `<div style="background:var(--border);border-radius:4px;height:8px;min-width:80px;"><div style="background:${color};height:8px;border-radius:4px;width:${Math.max(0,Math.min(100,pct)).toFixed(1)}%;"></div></div>`;
  const tabla = (titulo, lista, color, etiqueta) => `<div class="card" style="margin-bottom:14px;">
      <div class="panel-title">${titulo}</div>
      <div class="panel-sub">${repPeriodoLabel(repCartPeriodo)} · ${lista.length} ${etiqueta}</div>
      <div style="overflow-x:auto;"><table><thead><tr><th>#</th><th>${etiqueta==='aseguradoras'?'Aseguradora':'Ramo'}</th><th style="text-align:right;">Pólizas</th><th style="text-align:right;">Prima neta</th><th style="text-align:right;">Comisión FG</th><th style="min-width:140px;">% de la comisión</th></tr></thead><tbody>
        ${lista.length ? lista.map((x,i)=>`<tr><td>${i+1}</td><td><b>${repEsc(x.nombre)}</b></td><td class="num" style="text-align:right;">${x.polizas}<div class="hint">${x.pctPolizas.toFixed(0)}%</div></td><td class="num" style="text-align:right;">${repDinero(x.prima)}</td><td class="num" style="text-align:right;">${repDinero(x.fg)}</td><td><div style="display:flex;align-items:center;gap:6px;">${barra(x.pctFG, color)}<span class="num" style="font-size:12px;">${x.pctFG.toFixed(1)}%</span></div></td></tr>`).join('') : '<tr class="empty-row"><td colspan="6">No hay pólizas en este período.</td></tr>'}
      </tbody></table></div>
    </div>`;
  const asegsTop = d.porAseg.slice(0,8).map(x=>x.nombre), ramosTop = d.porRamo.slice(0,8).map(x=>x.nombre);
  const maxCelda = Math.max(1, ...asegsTop.flatMap(a=> ramosTop.map(r=> (d.cruce[a+'|'+r]||{}).polizas||0)));
  const cruce = asegsTop.length && ramosTop.length ? `<div class="card" style="margin-bottom:14px;">
      <div class="panel-title">Cruce aseguradora × ramo</div>
      <div class="panel-sub">Número de pólizas (las 8 aseguradoras y los 8 ramos principales). Más oscuro = más pólizas. Pasa el mouse para ver la comisión.</div>
      <div style="overflow-x:auto;"><table style="font-size:12.5px;"><thead><tr><th></th>${ramosTop.map(r=>`<th style="text-align:center;">${repEsc(r)}</th>`).join('')}</tr></thead><tbody>
        ${asegsTop.map(a=>`<tr><td><b>${repEsc(a)}</b></td>${ramosTop.map(r=>{ const c = d.cruce[a+'|'+r]; const n = c ? c.polizas : 0; const alfa = n ? 0.12 + 0.75*n/maxCelda : 0; return `<td class="num" style="text-align:center;background:rgba(46,82,102,${alfa.toFixed(2)});color:${alfa>0.5?'#fff':'inherit'};" title="${c?`${repEsc(a)} · ${repEsc(r)}: ${n} póliza(s), comisión FG ≈ ${fmtMoney(c.fgSoles)}`:''}">${n||''}</td>`; }).join('')}</tr>`).join('')}
      </tbody></table></div>
    </div>` : '';
  return `
    <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;padding:12px 16px;">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <b>Período:</b><select id="repCartPeriodo">${REP_PERIODOS.map(([k,l])=>`<option value="${k}" ${repCartPeriodo===k?'selected':''}>${l}</option>`).join('')}</select>
        <b style="margin-left:6px;">Ordenar por:</b><select id="repCartOrden">${[['comision','Comisión FG'],['prima','Prima'],['polizas','N° de pólizas']].map(([k,l])=>`<option value="${k}" ${repCartOrden===k?'selected':''}>${l}</option>`).join('')}</select>
      </div>
      ${puedeDescargar() ? `<div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn" id="btnRepCartPDF">📄 Descargar PDF</button><button class="btn" id="btnRepCartExcel">📊 Descargar Excel</button></div>` : ''}
    </div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr));margin-bottom:14px;">
      <div class="card stat-card" style="padding:14px;"><div class="label">Pólizas</div><div class="value num" style="font-size:22px;">${d.totalPolizas}</div></div>
      <div class="card stat-card" style="padding:14px;"><div class="label">Prima neta</div><div class="value num" style="font-size:18px;">${repDinero(d.totalPrima)}</div></div>
      <div class="card stat-card" style="padding:14px;"><div class="label">Comisión FG</div><div class="value num" style="font-size:18px;">${repDinero(d.totalFG)}</div></div>
    </div>
    <div class="card" style="margin-bottom:14px;padding:12px 16px;background:var(--primary-soft);">💡 ${repEsc(repDestacadoCartera(d))}</div>
    ${tabla('Por aseguradora', d.porAseg, '#2E5266', 'aseguradoras')}
    ${tabla('Por ramo', d.porRamo, '#3D6B52', 'ramos')}
    ${cruce}
    <div class="hint">Soles y dólares se muestran por separado. Los porcentajes y el orden usan el equivalente en soles al tipo de cambio del CRM (${repTC()}). Una póliza de flota cuenta como una sola póliza. Los endosos suman prima y comisión, pero no cuentan como póliza.</div>`;
}

// ---- Exportar ----
function repLibroExcel(nombre, hojas){
  if(esEjecutivaSesion()){ alert('Tu perfil no tiene permiso para descargar archivos.'); return; }
  try{
    const wb = XLSX.utils.book_new();
    hojas.forEach(([titulo, filas, anchos])=>{
      const ws = XLSX.utils.aoa_to_sheet(filas);
      if(anchos) ws['!cols'] = anchos.map(w=>({ wch:w }));
      XLSX.utils.book_append_sheet(wb, ws, titulo.slice(0,31));
    });
    XLSX.writeFile(wb, nombre);
  }catch(e){ console.error('No se pudo exportar', e); alert('No se pudo generar el Excel.'); }
}
const repN = n => Math.round((Number(n)||0)*100)/100;
function exportarRepMensualExcel(){
  const d = datosReporteMensual(repMes), V = d.ventas, C = d.comisiones, R = d.renovaciones, S = d.siniestros;
  const resumen = [
    [`Reporte mensual FG Seguros — ${repMesLabel(repMes)}`], [`Generado el ${fmtDate(todayISO())}`], [],
    ['Indicador','Soles (S/)','Dólares (US$)','Cantidad'],
    ['VENTAS'],
    ['Pólizas emitidas','','',V.polizas], ['Nuevas','','',V.nuevas], ['Renovaciones','','',V.renovaciones],
    ['Pólizas de flota','','',V.flotas], ['Vehículos en flotas','','',V.vehiculosFlota], ['Endosos','','',V.endosos],
    ['Clientes atendidos','','',V.clientes], ['Prima neta', repN(V.prima.PEN), repN(V.prima.USD)], ['Pólizas anuladas en el mes','','',V.anuladas],
    ['COMISIONES'],
    ['Comisión total (100%)', repN(C.total.PEN), repN(C.total.USD)], ['Comisión FG', repN(C.fg.PEN), repN(C.fg.USD)],
    ['Comisión de asesores', repN(C.asesores.PEN), repN(C.asesores.USD)], ['Utilidad neta FG', repN(C.neto.PEN), repN(C.neto.USD)],
    ['Cobrado en el mes', repN(C.cobrado.PEN), repN(C.cobrado.USD)], ['Por cobrar de las ventas del mes', repN(C.porCobrar.PEN), repN(C.porCobrar.USD)],
    ['RENOVACIONES'],
    ['Pólizas que vencían','','',R.vencen], ['Renovadas','','',R.renovadas], ['No renovaron','','',R.perdidas], ['Pendientes','','',R.pendientes],
    ['Tasa de renovación (%)','','',R.tasa==null?'':R.tasa], ['Prima por renovar', repN(R.primaVence.PEN), repN(R.primaVence.USD)], ['Prima renovada', repN(R.primaRenovada.PEN), repN(R.primaRenovada.USD)],
    ['SINIESTROS'],
    ['Reportados en el mes','','',S.reportados.length], ['Cerrados en el mes','','',S.cerrados.length], ['Abiertos hoy','','',S.abiertosHoy],
    ['Monto reclamado (reportados)', repN(S.reclamado.PEN), repN(S.reclamado.USD)], ['Indemnizado en el mes', repN(S.indemnizado.PEN), repN(S.indemnizado.USD)],
  ];
  const ventas = [['Fecha','Folio','N° póliza','Cliente','Ramo','Aseguradora','Tipo','Flota (vehículos)','Asesor','Moneda','Prima neta','Comisión total','Comisión FG','Comisión asesor']]
    .concat(V.lista.map(v=>[fmtDate(v.fechaVenta), folioV(v.folio), v.numeroPoliza||'', repNombreCliente(v.clienteId), prodLabel(v.tipoProducto), v.aseguradora||'', etiquetaTipoVenta(v.tipoVenta), v.flota ? ((v.vehiculos||[]).length||1) : '', repNombreAsesor(v.asesorId), v.moneda==='USD'?'USD':'PEN', repN(repPrimaNeta(v)), repN(v.comisionTotal), repN(comisionFG(v)), repN(comisionAsesor(v))]));
  const asesores = [['Asesor','Pólizas','Prima S/','Prima US$','Comisión FG S/','Comisión FG US$','Comisión asesor S/','Comisión asesor US$']]
    .concat(V.porAsesor.map(a=>[a.nombre, a.polizas, repN(a.prima.PEN), repN(a.prima.USD), repN(a.fg.PEN), repN(a.fg.USD), repN(a.asesor.PEN), repN(a.asesor.USD)]));
  const renov = [['Vence','Folio','N° póliza','Cliente','Ramo','Aseguradora','Moneda','Prima neta','Estado','Etapa','Motivo','Póliza nueva']]
    .concat(R.lista.map(x=>[fmtDate(x.v.vigenciaFin), folioV(x.v.folio), x.v.numeroPoliza||'', repNombreCliente(x.v.clienteId), prodLabel(x.v.tipoProducto), x.v.aseguradora||'', x.v.moneda==='USD'?'USD':'PEN', repN(repPrimaNeta(x.v)), x.estado==='renovada'?'Renovada':x.estado==='perdida'?'No renovó':'Pendiente', x.etapa, x.motivo, x.nueva ? folioV(x.nueva.folio) : '']));
  const sin = [['Fecha de aviso','N° siniestro','Cliente','Póliza','Ramo','Aseguradora','Estado','Moneda','Monto reclamado','Monto pagado']]
    .concat(S.reportados.map(s=>[fmtDate(repFechaSin(s)), s.numeroSiniestro || `SN-${String(s.folio).padStart(4,'0')}`, sinClienteTexto(s), sinPoliza(s), sinRamo(s), aseguradoraCorta(s.aseguradora), estadoSin(s).label, s.monedaMontos==='USD'?'USD':'PEN', repN(s.montoReclamado), repN(s.montoPagado)]));
  repLibroExcel(`reporte-mensual-${repMes}.xlsx`, [['Resumen', resumen, [38,16,16,12]], ['Ventas', ventas], ['Por asesor', asesores], ['Renovaciones', renov], ['Siniestros', sin]]);
}
function repPdfEncabezado(doc, titulo, sub){
  const w = doc.internal.pageSize.getWidth();
  try{ doc.addImage(LOGO_ICON, 'PNG', 14, 9, 16, 15); }catch(e){}
  doc.setFontSize(15); doc.setTextColor(31,75,65); doc.text(titulo, 34, 16);
  doc.setFontSize(9.5); doc.setTextColor(90); doc.text(sub, 34, 22);
  doc.setDrawColor(200); doc.line(14, 27, w-14, 27); doc.setTextColor(0);
  return 32;
}
function repPdfSeccion(doc, y, texto){
  if(y > doc.internal.pageSize.getHeight() - 30){ doc.addPage(); y = 18; }
  doc.setFontSize(11.5); doc.setTextColor(31,75,65); doc.text(texto, 14, y); doc.setTextColor(0);
  return y + 3;
}
const REP_PDF_TABLA = { theme:'grid', styles:{ fontSize:8.5, cellPadding:1.6 }, headStyles:{ fillColor:[31,75,65] }, margin:{ left:14, right:14 } };
const repPdfMonto = (n, moneda) => (Number(n)||0) ? (moneda==='USD' ? 'US$ ' : 'S/ ') + (Number(n)||0).toLocaleString('es-PE',{minimumFractionDigits:2, maximumFractionDigits:2}) : '—';
function generarRepMensualPDF(){
  const d = datosReporteMensual(repMes), V = d.ventas, C = d.comisiones, R = d.renovaciones, S = d.siniestros;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  let y = repPdfEncabezado(doc, `Reporte mensual — ${repMesLabel(repMes)}`, `FG Seguros · Generado el ${fmtDate(todayISO())}`);
  const fila2 = (k, o) => [k, repPdfMonto(o.PEN,'PEN'), repPdfMonto(o.USD,'USD')];
  y = repPdfSeccion(doc, y+2, '1. Ventas');
  doc.autoTable(Object.assign({}, REP_PDF_TABLA, { startY: y, head: [['Indicador','Valor']], body: [
    ['Pólizas emitidas', String(V.polizas)], ['Nuevas / Renovaciones', `${V.nuevas} / ${V.renovaciones}`],
    ...(V.flotas ? [['Pólizas de flota (vehículos)', `${V.flotas} (${V.vehiculosFlota})`]] : []), ...(V.endosos ? [['Endosos', String(V.endosos)]] : []),
    ['Clientes atendidos', String(V.clientes)], ['Prima neta', [repPdfMonto(V.prima.PEN,'PEN'), V.prima.USD ? repPdfMonto(V.prima.USD,'USD') : ''].filter(Boolean).join('  ·  ')], ['Pólizas anuladas en el mes', String(V.anuladas)],
  ], columnStyles:{ 1:{ halign:'right' } } }));
  y = repPdfSeccion(doc, doc.lastAutoTable.finalY + 8, '2. Comisiones');
  doc.autoTable(Object.assign({}, REP_PDF_TABLA, { startY: y, head: [['Concepto','Soles','Dólares']], body: [
    fila2('Comisión total (100%)', C.total), fila2('Comisión FG', C.fg), fila2('(–) Comisión de asesores', C.asesores), fila2('(=) Utilidad neta FG', C.neto),
    fila2('Cobrado en el mes', C.cobrado), fila2('Por cobrar de las ventas del mes', C.porCobrar),
  ], columnStyles:{ 1:{ halign:'right' }, 2:{ halign:'right' } } }));
  if(V.porAsesor.length){
    y = repPdfSeccion(doc, doc.lastAutoTable.finalY + 8, 'Ventas por asesor');
    doc.autoTable(Object.assign({}, REP_PDF_TABLA, { startY: y, head: [['Asesor','Pólizas','Comisión FG S/','Comisión FG US$','Comisión asesor']], body: V.porAsesor.map(a=>[a.nombre, String(a.polizas), repPdfMonto(a.fg.PEN,'PEN'), repPdfMonto(a.fg.USD,'USD'), [a.asesor.PEN?repPdfMonto(a.asesor.PEN,'PEN'):'', a.asesor.USD?repPdfMonto(a.asesor.USD,'USD'):''].filter(Boolean).join(' · ')||'—']), columnStyles:{ 1:{halign:'right'}, 2:{halign:'right'}, 3:{halign:'right'}, 4:{halign:'right'} } }));
  }
  y = repPdfSeccion(doc, doc.lastAutoTable.finalY + 8, `3. Renovaciones — ${R.renovadas} de ${R.vencen} renovadas${R.tasa!=null?` (${R.tasa}%)`:''} · ${R.perdidas} no renovaron · ${R.pendientes} pendientes`);
  doc.autoTable(Object.assign({}, REP_PDF_TABLA, { startY: y, head: [['Vence','Cliente','Ramo','Aseguradora','Prima neta','Estado']], body: R.lista.length ? R.lista.map(x=>[fmtDate(x.v.vigenciaFin), repNombreCliente(x.v.clienteId), prodLabel(x.v.tipoProducto)+(x.v.flota?' (flota)':''), x.v.aseguradora||'', repPdfMonto(repPrimaNeta(x.v), x.v.moneda), x.estado==='renovada'?'Renovada':x.estado==='perdida'?('No renovó'+(x.motivo?': '+x.motivo:'')):('Pendiente — '+x.etapa)]) : [['—','No vencían pólizas este mes','','','','']], columnStyles:{ 4:{halign:'right'} } }));
  y = repPdfSeccion(doc, doc.lastAutoTable.finalY + 8, `4. Siniestros — ${S.reportados.length} reportados · ${S.cerrados.length} cerrados en el mes · ${S.abiertosHoy} abiertos hoy`);
  doc.autoTable(Object.assign({}, REP_PDF_TABLA, { startY: y, head: [['Aviso','Cliente','Ramo','Aseguradora','Estado','Reclamado']], body: S.reportados.length ? S.reportados.map(s=>[fmtDate(repFechaSin(s)), sinClienteTexto(s), sinRamo(s), aseguradoraCorta(s.aseguradora), estadoSin(s).label, repPdfMonto(s.montoReclamado, s.monedaMontos)]) : [['—','No se reportaron siniestros este mes','','','','']], columnStyles:{ 5:{halign:'right'} } }));
  if(S.indemnizado.PEN || S.indemnizado.USD){ doc.setFontSize(9); if(doc.lastAutoTable.finalY + 6 > doc.internal.pageSize.getHeight() - 14){ doc.addPage(); doc.lastAutoTable.finalY = 12; } doc.text(`Indemnizado en el mes: ${[S.indemnizado.PEN?repPdfMonto(S.indemnizado.PEN,'PEN'):'', S.indemnizado.USD?repPdfMonto(S.indemnizado.USD,'USD'):''].filter(Boolean).join(' · ')}`, 14, doc.lastAutoTable.finalY + 6); }
  repPdfPies(doc);
  return doc;
}
function repPdfPies(doc){
  const n = doc.internal.getNumberOfPages(), h = doc.internal.pageSize.getHeight(), w = doc.internal.pageSize.getWidth();
  for(let i=1; i<=n; i++){ doc.setPage(i); doc.setFontSize(8); doc.setTextColor(130); doc.text(`FG Seguros · Página ${i} de ${n}`, w-14, h-8, { align:'right' }); doc.setTextColor(0); }
}
function generarRepCarteraPDF(){
  const d = datosCartera(repCartPeriodo);
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation:'l' });
  let y = repPdfEncabezado(doc, `Cartera por aseguradora y ramo — ${repPeriodoLabel(repCartPeriodo)}`, `FG Seguros · Generado el ${fmtDate(todayISO())} · ${d.totalPolizas} pólizas · Comisión FG ${[d.totalFG.PEN?repPdfMonto(d.totalFG.PEN,'PEN'):'', d.totalFG.USD?repPdfMonto(d.totalFG.USD,'USD'):''].filter(Boolean).join(' · ')||'—'}`);
  doc.setFontSize(9.5); const lineas = doc.splitTextToSize(repDestacadoCartera(d), doc.internal.pageSize.getWidth()-28); doc.text(lineas, 14, y+2); y += 4 + lineas.length*4.5;
  const cuerpo = lista => lista.map((x,i)=>[String(i+1), x.nombre, String(x.polizas), x.pctPolizas.toFixed(1)+'%', repPdfMonto(x.prima.PEN,'PEN'), repPdfMonto(x.prima.USD,'USD'), repPdfMonto(x.fg.PEN,'PEN'), repPdfMonto(x.fg.USD,'USD'), x.pctFG.toFixed(1)+'%']);
  const head = n => [['#', n, 'Pólizas', '% pól.', 'Prima S/', 'Prima US$', 'Comisión FG S/', 'Comisión FG US$', '% comisión']];
  const cols = { 0:{cellWidth:8}, 2:{halign:'right'}, 3:{halign:'right'}, 4:{halign:'right'}, 5:{halign:'right'}, 6:{halign:'right'}, 7:{halign:'right'}, 8:{halign:'right'} };
  y = repPdfSeccion(doc, y+2, 'Por aseguradora');
  doc.autoTable(Object.assign({}, REP_PDF_TABLA, { startY: y, head: head('Aseguradora'), body: cuerpo(d.porAseg), columnStyles: cols }));
  y = repPdfSeccion(doc, doc.lastAutoTable.finalY + 8, 'Por ramo');
  doc.autoTable(Object.assign({}, REP_PDF_TABLA, { startY: y, head: head('Ramo'), body: cuerpo(d.porRamo), columnStyles: cols }));
  const asegs = d.porAseg.slice(0,10).map(x=>x.nombre), ramos = d.porRamo.slice(0,8).map(x=>x.nombre);
  if(asegs.length && ramos.length){
    y = repPdfSeccion(doc, doc.lastAutoTable.finalY + 8, 'Cruce aseguradora × ramo (número de pólizas)');
    doc.autoTable(Object.assign({}, REP_PDF_TABLA, { startY: y, head: [['Aseguradora', ...ramos]], body: asegs.map(a=>[a, ...ramos.map(r=> String((d.cruce[a+'|'+r]||{}).polizas||''))]), styles:{ fontSize:7.5, cellPadding:1.4, halign:'center' }, columnStyles:{ 0:{ halign:'left', fontStyle:'bold' } } }));
  }
  doc.setFontSize(8); doc.setTextColor(110);
  const nota = `Soles y dólares por separado; los % usan el equivalente en soles (T.C. ${repTC()}). Una póliza de flota cuenta como una sola póliza.`;
  let yNota = doc.lastAutoTable.finalY + 6;
  if(yNota > doc.internal.pageSize.getHeight() - 14){ doc.addPage(); yNota = 18; }
  doc.text(nota, 14, yNota); doc.setTextColor(0);
  repPdfPies(doc);
  return doc;
}
function exportarRepCarteraExcel(){
  const d = datosCartera(repCartPeriodo);
  const filas = (n, lista) => [[n,'Pólizas','% pólizas','Prima S/','Prima US$','Comisión FG S/','Comisión FG US$','Comisión FG equiv. S/','% comisión']]
    .concat(lista.map(x=>[x.nombre, x.polizas, repN(x.pctPolizas), repN(x.prima.PEN), repN(x.prima.USD), repN(x.fg.PEN), repN(x.fg.USD), repN(x.fgSoles), repN(x.pctFG)]));
  const ramos = d.porRamo.map(x=>x.nombre);
  const cruce = [['Aseguradora \\ Ramo', ...ramos, 'Total']].concat(d.porAseg.map(a=>[a.nombre, ...ramos.map(r=> (d.cruce[a.nombre+'|'+r]||{}).polizas||0), a.polizas]));
  const detalle = [['Fecha','Folio','N° póliza','Cliente','Aseguradora','Ramo','Tipo','Moneda','Prima neta','Comisión FG']]
    .concat(d.ventas.slice().sort((a,b)=>(a.fechaVenta||'').localeCompare(b.fechaVenta||'')).map(v=>[fmtDate(v.fechaVenta), folioV(v.folio), v.numeroPoliza||'', repNombreCliente(v.clienteId), v.aseguradora||'', prodLabel(v.tipoProducto), etiquetaTipoVenta(v.tipoVenta), v.moneda==='USD'?'USD':'PEN', repN(repPrimaNeta(v)), repN(comisionFG(v))]));
  repLibroExcel(`cartera-${repCartPeriodo}-${todayISO()}.xlsx`, [['Por aseguradora', filas('Aseguradora', d.porAseg), [28,9,10,14,14,16,16,18,11]], ['Por ramo', filas('Ramo', d.porRamo), [28,9,10,14,14,16,16,18,11]], ['Cruce', cruce], ['Detalle', detalle]]);
}
function textoResumenMensual(d){
  const V = d.ventas, C = d.comisiones, R = d.renovaciones, S = d.siniestros;
  return [
    `Reporte mensual FG Seguros — ${repMesLabel(d.ym)}`, '',
    `VENTAS: ${V.polizas} pólizas (${V.nuevas} nuevas, ${V.renovaciones} renovaciones). Prima neta: ${repDinero(V.prima)}.`,
    `COMISIONES: comisión FG ${repDinero(C.fg)}; utilidad neta ${repDinero(C.neto)}; cobrado en el mes ${repDinero(C.cobrado)}.`,
    `RENOVACIONES: ${R.renovadas} de ${R.vencen} renovadas${R.tasa!=null?` (${R.tasa}%)`:''}; ${R.perdidas} no renovaron; ${R.pendientes} pendientes.`,
    `SINIESTROS: ${S.reportados.length} reportados, ${S.cerrados.length} cerrados en el mes, ${S.abiertosHoy} abiertos hoy.`,
    '', 'Adjunto el reporte en PDF.',
  ].join('\n');
}
async function enviarRepMensual(){
  if(!puedeDescargar()){ alert('Tu perfil no tiene permiso para descargar archivos.'); return; }
  const d = datosReporteMensual(repMes);
  const doc = generarRepMensualPDF();
  const nombre = `reporte-mensual-${repMes}.pdf`;
  const asunto = `Reporte mensual FG Seguros — ${repMesLabel(repMes)}`;
  const texto = textoResumenMensual(d);
  try{
    const archivo = new File([doc.output('blob')], nombre, { type:'application/pdf' });
    if(navigator.canShare && navigator.canShare({ files:[archivo] })){ await navigator.share({ files:[archivo], title: asunto, text: texto }); return; }
  }catch(e){ if(e && e.name==='AbortError') return; console.warn('No se pudo compartir', e); }
  doc.save(nombre);
  alert('Se descargó el PDF del reporte. Ahora se abrirá un correo con el resumen: adjunta el PDF que se acaba de descargar y envíalo.');
  window.location.href = `mailto:?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}`;
}
function wireReportes(){
  document.querySelectorAll('[data-rep-vista]').forEach(b=> b.onclick = ()=>{ repVista = b.dataset.repVista; render(); });
  const selMes = document.getElementById('repMes'); if(selMes) selMes.onchange = ()=>{ repMes = selMes.value; render(); };
  const selPer = document.getElementById('repCartPeriodo'); if(selPer) selPer.onchange = ()=>{ repCartPeriodo = selPer.value; render(); };
  const selOrd = document.getElementById('repCartOrden'); if(selOrd) selOrd.onchange = ()=>{ repCartOrden = selOrd.value; render(); };
  const on = (id, fn) => { const b = document.getElementById(id); if(b) b.onclick = fn; };
  on('btnRepMesPDF', ()=>{ if(!puedeDescargar()) return; generarRepMensualPDF().save(`reporte-mensual-${repMes}.pdf`); });
  on('btnRepMesExcel', exportarRepMensualExcel);
  on('btnRepMesEnviar', enviarRepMensual);
  on('btnRepCartPDF', ()=>{ if(!puedeDescargar()) return; generarRepCarteraPDF().save(`cartera-${repCartPeriodo}-${todayISO()}.pdf`); });
  on('btnRepCartExcel', exportarRepCarteraExcel);
}

