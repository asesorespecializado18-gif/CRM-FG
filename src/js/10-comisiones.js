// ================= 3. REGISTRO DE COMISIONES =================
let filtroComEstado='todas', filtroComAsesor='todos', filtroComMes='todos', filtroComAnio='todos';
let filtroComOrdenCampo='fecha', filtroComOrdenDir='desc', filtroComPagina=1;
const COMISIONES_POR_PAGINA = 50;

function filteredComisiones(){
  let rows = misVentas(state.ventas).filter(v=>ventaSeguroActiva(v) && v.tipoComisionAsesor!=='ninguna');
  if(filtroComEstado==='pendiente_semana'){
    const inicioSemana = new Date(); inicioSemana.setDate(inicioSemana.getDate() - inicioSemana.getDay());
    const inicioSemanaISO = inicioSemana.toISOString().slice(0,10);
    rows = rows.filter(v=> v.estadoComision!=='pagada' && ((v.fechaVenta||'') >= inicioSemanaISO || Math.max(0, daysUntil(v.fechaVenta)*-1) <= 7));
  } else if(filtroComEstado!=='todas') rows = rows.filter(v=>v.estadoComision===filtroComEstado);
  if(filtroComAsesor!=='todos') rows = rows.filter(v=>v.asesorId===filtroComAsesor);
  if(filtroComMes!=='todos') rows = rows.filter(v=>(v.fechaVenta||'').slice(5,7)===filtroComMes);
  if(filtroComAnio!=='todos') rows = rows.filter(v=>(v.fechaVenta||'').slice(0,4)===filtroComAnio);
  const dir = filtroComOrdenDir==='asc' ? 1 : -1;
  const nombreAsesor = v => { const a = state.asesores.find(a=>a.id===v.asesorId); return a?a.nombre.toLowerCase():''; };
  const antiguedad = v => v.estadoComision==='pagada' ? 0 : Math.max(0, daysUntil(v.fechaVenta)*-1);
  const comparadores = {
    fecha: (a,b)=> ((a.fechaVenta||'').localeCompare(b.fechaVenta||'') || (a.folio-b.folio)) * dir,
    asesor: (a,b)=> nombreAsesor(a).localeCompare(nombreAsesor(b)) * dir,
    comision: (a,b)=> (comisionAsesor(a) - comisionAsesor(b)) * dir,
    antiguedad: (a,b)=> (antiguedad(a) - antiguedad(b)) * dir,
  };
  rows.sort(comparadores[filtroComOrdenCampo] || comparadores.fecha);
  return rows;
}

let filtroCobroEstado='todas', filtroCobroMes='todos', filtroCobroAnio='todos';
function filteredCobro(){
  let rows = misVentas(state.ventas).filter(ventaSeguroActiva).sort((a,b)=> (b.fechaVenta||'').localeCompare(a.fechaVenta||'') || b.folio-a.folio);
  if(filtroCobroEstado==='por_cobrar') rows = rows.filter(v=> estadoCobro(v)!=='cobrado');
  else if(filtroCobroEstado==='diferencias') rows = rows.filter(tieneDiferenciaCobro);
  else if(filtroCobroEstado!=='todas') rows = rows.filter(v=> estadoCobro(v)===filtroCobroEstado);
  if(filtroCobroMes!=='todos') rows = rows.filter(v=>(v.fechaVenta||'').slice(5,7)===filtroCobroMes);
  if(filtroCobroAnio!=='todos') rows = rows.filter(v=>(v.fechaVenta||'').slice(0,4)===filtroCobroAnio);
  return rows;
}
function viewCobroComisiones(){
  let fgSeguroPEN=0, fgSeguroUSD=0;
  const todasSeguro = misVentas(state.ventas).filter(ventaSeguroActiva);
  todasSeguro.forEach(v=>{
    const monto = (Number(v.comisionTotal)||0) * ((v.porcentajeFG||70)/100);
    if(v.moneda==='USD') fgSeguroUSD += monto; else fgSeguroPEN += monto;
  });
  const pendientesCalculo = misVentas(state.ventas).filter(v=> ventaActiva(v) && esSeguro(v.tipoProducto) && v.modoComisionAseguradora!=='fijo' && v.primaBruta && !v.porcentajeComisionAseguradora);
  const rowsCobro = filteredCobro();
  const añoActual = String(new Date().getFullYear());
  const añosDisponibles = Array.from(new Set([añoActual, ...state.ventas.map(v=>(v.fechaVenta||'').slice(0,4)).filter(Boolean)])).sort((a,b)=>b.localeCompare(a));

  // ---- Dashboard: pendiente, cobrado este mes, antigüedad ----
  // Una sola regla de días en toda la pantalla: desde el inicio de vigencia, o desde el último pago si ya pagó una parte
  const diasPendiente = v => diasComisionSinCobro(v) || 0;
  const pendientesTodas = todasSeguro.filter(v=> estadoCobro(v)!=='cobrado');
  const parcialesTodas = pendientesTodas.filter(v=> estadoCobro(v)==='parcial');
  const totalPendientePEN = pendientesTodas.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+saldoCobro(v),0);
  const totalPendienteUSD = pendientesTodas.filter(v=>v.moneda==='USD').reduce((s,v)=>s+saldoCobro(v),0);
  const cobradoMesCom = cobradoEnMes(todasSeguro, todayISO().slice(0,7));
  const cobradoEsteMes = cobradoMesCom.ventas;
  const cobradoMesPEN = cobradoMesCom.PEN;
  const cobradoMesUSD = cobradoMesCom.USD;
  const atrasados60 = pendientesTodas.filter(v=>diasPendiente(v)>=60).length;

  // ---- Resumen por aseguradora ----
  const porAseguradora = {};
  pendientesTodas.forEach(v=>{
    const key = v.aseguradora || 'Sin especificar';
    if(!porAseguradora[key]) porAseguradora[key] = { pen:0, usd:0, count:0, maxDias:0 };
    if(v.moneda==='USD') porAseguradora[key].usd += saldoCobro(v); else porAseguradora[key].pen += saldoCobro(v);
    porAseguradora[key].count += 1;
    porAseguradora[key].maxDias = Math.max(porAseguradora[key].maxDias, diasPendiente(v));
  });
  const aseguradorasOrdenadas = Object.entries(porAseguradora).sort((a,b)=>b[1].maxDias-a[1].maxDias);
  const umbralAlertaCobro = state.diasAlertaCobro || 45;
  // ---- Diferencias entre lo que pagó Alta y la comisión esperada ----
  const difPorAseg = {};
  todasSeguro.filter(tieneDiferenciaCobro).forEach(v=>{
    const key = v.aseguradora || 'Sin especificar', d = diferenciaCobro(v), m = v.moneda==='USD' ? 'USD' : 'PEN';
    if(!difPorAseg[key]) difPorAseg[key] = { menos:0, mas:0, menosPEN:0, menosUSD:0, masPEN:0, masUSD:0 };
    if(d<0){ difPorAseg[key].menos++; difPorAseg[key]['menos'+m] += -d; } else { difPorAseg[key].mas++; difPorAseg[key]['mas'+m] += d; }
  });
  const difOrdenadas = Object.entries(difPorAseg).sort((a,b)=> (b[1].menos+b[1].mas)-(a[1].menos+a[1].mas));

  // ---- Resumen de colores (mismo semáforo que la Bitácora 360, solo lectura) ----
  const tramo = (min, max) => todasSeguro.filter(v=>{ const d = diasComisionSinCobro(v); return d!==null && d>=min && d<=max; });
  const enPlazo = tramo(0, 45), en46a90 = tramo(46, 90), mas90 = tramo(91, Infinity);
  const montos = l => { const pen = l.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+saldoCobro(v),0), usd = l.filter(v=>v.moneda==='USD').reduce((s,v)=>s+saldoCobro(v),0); return `${fmtMoney(pen)} · ${fmtUSD(usd)}`; };
  const cobradasTodas = todasSeguro.filter(v=> estadoCobro(v)==='cobrado');
  const diasCobro = todasSeguro.filter(v=> !v.origenCarga && v.vigenciaInicio && (v.pagosComision||[]).some(p=>p.fecha)).map(v=> Math.round((new Date(v.pagosComision.map(p=>p.fecha).filter(Boolean).sort()[0]) - new Date(v.vigenciaInicio))/86400000)).filter(x=>x>=0);
  const promCobro = diasCobro.length ? Math.round(diasCobro.reduce((s,x)=>s+x,0)/diasCobro.length) : null;
  const tarjetaCom = (bg, label, valor, hint, sem) => `<div class="card stat-card" ${sem ? `data-com-b360="${sem}" title="Ver estos casos en la Bitácora 360" style="cursor:pointer;` : 'style="'}background:${bg};color:#fff;padding:14px;"><div class="label" style="color:rgba(255,255,255,0.85);">${label}</div><div class="value num" style="color:#fff;">${valor}</div><div class="hint" style="color:rgba(255,255,255,0.8);">${hint}</div></div>`;
  const resumenColores = `
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:6px;">
      ${tarjetaCom('#1F4B41','Pendientes de calcular', pendientesCalculo.length, 'ventas sin % de comisión')}
      ${tarjetaCom('#2F5D7C','Por cobrar en plazo', enPlazo.length, `hasta 45 días · ${montos(enPlazo)}`)}
      ${tarjetaCom(B360_SEM.seguimiento.color,'🟡 Sin cobrar 46 a 90 días', en46a90.length, montos(en46a90), 'seguimiento')}
      ${tarjetaCom(B360_SEM.urgente.color,'🟠 Sin cobrar más de 90 días', mas90.length, montos(mas90), 'urgente')}
      ${tarjetaCom(B360_SEM.resuelto.color,'🟢 Cobradas', cobradasTodas.length, `${cobradoEsteMes.length} este mes`)}
      ${tarjetaCom('#4A5A6A','Tiempo de cobro', promCobro!==null ? promCobro+' d' : '—', 'promedio desde el inicio de vigencia hasta el pago')}
    </div>
    <div class="hint" style="margin-bottom:16px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">Días contados desde el inicio de vigencia o, si ya pagó una parte, desde el último pago. Los montos son lo que falta cobrar, sin IGV. Haga clic en 🟡 o 🟠 para ver esos casos en la Bitácora 360. <button class="btn btn-sm btn-ghost" data-com-b360="todos">📋 Ver comisiones en Bitácora 360</button></div>`;

  return `
    <div class="page-head">
      <div><h1>Comisiones</h1><p>Calcula la comisión de cada venta, revisa qué te falta cobrar de las aseguradoras, y su margen para FG.</p></div>
      <div style="display:flex;gap:8px;">${esAsesorSesion() ? '' : '<button class="btn btn-primary" id="btnConciliarAlta" title="Pega el detalle de comisiones del correo de Alta y marca como cobradas todas sus pólizas de una vez">📥 Conciliar reporte de Alta</button>'}${sesionUsuario && sesionUsuario.rol==='admin' && !vistaComo ? '<button class="btn" id="btnImportarHistorial" title="Carga un archivo de historial o de correcciones (anulaciones, renovaciones, cuotas pagadas, pagos de comisión). Solo agrega o completa: no reemplaza nada y no duplica si se carga dos veces">📂 Importar historial</button><input type="file" id="inputImportarHistorial" accept=".json,application/json" style="display:none"><button class="btn" id="btnCargasClaude" title="Cambios que Claude preparó para el CRM: revísalos y aplícalos con un clic (antes se guarda un respaldo automático)">🤖 Cargas de Claude</button>' : ''}${puedeDescargar() ? '<button class="btn" id="btnExportCobroPDF">Descargar PDF</button><button class="btn" id="btnExportCobro">Exportar a Excel</button>' : ''}</div>
    </div>
    ${resumenColores}
    ${pendientesCalculo.length>0 ? `
    <div class="card" style="margin-bottom:16px;padding:0;overflow:hidden;border:1px solid var(--border);">
      <div style="padding:10px 16px;font-weight:600;background:var(--surface);border-bottom:1px solid var(--border);">⚪ Pendientes de calcular (${pendientesCalculo.length})</div>
      <table>
        <thead><tr><th>Folio</th><th>Cliente</th><th>Aseguradora</th><th>Producto</th><th>Esperando</th><th></th></tr></thead>
        <tbody>
          ${pendientesCalculo.map(v=>{
            const cli = state.clientes.find(c=>c.id===v.clienteId);
            const diasEsperando = Math.max(0, -daysUntil(v.fechaVenta));
            const esperandoPill = diasEsperando>=5 ? `<span class="pill pill-red">${diasEsperando} días</span>` : diasEsperando>=2 ? `<span class="pill pill-gold">${diasEsperando} días</span>` : `<span class="pill pill-gray">${diasEsperando} días</span>`;
            return `<tr><td class="folio">${folioV(v.folio)}</td><td>${cli?cli.nombre:'—'}</td><td>${v.aseguradora||'—'}</td><td>${prodLabel(v.tipoProducto)}</td><td>${esperandoPill}</td><td><button class="btn btn-sm" data-calcular-comision="${v.id}">Calcular</button></td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>` : ''}
    <div class="card" style="margin-bottom:16px;padding:0;overflow:hidden;">
      <div style="padding:10px 16px;font-weight:600;text-align:center;background:var(--surface);border-bottom:1px solid var(--border);">Comisión FG — % variable (3% – 100%) sobre ventas de seguros</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;">
        <div style="background:#2E5266;color:#fff;padding:14px 12px;"><div style="font-size:19px;font-weight:700;" class="num">${fmtMoney(fgSeguroPEN)}</div><div style="font-size:11.5px;opacity:0.95;">Comisión FG — Soles</div></div>
        <div style="background:#7A4B42;color:#fff;padding:14px 12px;"><div style="font-size:19px;font-weight:700;" class="num">${fmtUSD(fgSeguroUSD)}</div><div style="font-size:11.5px;opacity:0.95;">Comisión FG — Dólares</div></div>
      </div>
    </div>
    <div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:16px;margin-bottom:16px;">
      <div class="card stat-card" style="background:#7A4B42;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Total pendiente de cobro</div>
        <div class="value num" style="color:#fff;font-size:19px;">${fmtMoney(totalPendientePEN)} · ${fmtUSD(totalPendienteUSD)}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">${pendientesTodas.length} venta(s) sin cobrar completas${parcialesTodas.length?` (${parcialesTodas.length} con cobro parcial)`:''}</div>
      </div>
      <div class="card stat-card" style="background:#3D6B52;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Cobrado este mes</div>
        <div class="value num" style="color:#fff;font-size:19px;">${fmtMoney(cobradoMesPEN)} · ${fmtUSD(cobradoMesUSD)}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">${cobradoEsteMes.length} venta(s) cobradas</div>
      </div>
      <div class="card stat-card" style="background:#B8483A;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Cobros atrasados (60+ días)</div>
        <div class="value num" style="color:#fff;">${atrasados60}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">contactar a la aseguradora</div>
      </div>
    </div>
    <div class="panel-title">Pendiente de cobro por aseguradora</div>
    <div class="hint" style="margin-bottom:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
      🔔 Avisar cuando una comisión lleve más de <input type="number" id="inputUmbralAlertaCobro" value="${umbralAlertaCobro}" min="1" style="width:56px;text-align:center;" ${esAsesorSesion()?'disabled':''}> días sin cobrar.
    </div>
    <div class="card" style="padding:0;margin-bottom:16px;">
      <table>
        <thead><tr><th>Aseguradora</th><th># Ventas</th><th>Pendiente S/</th><th>Pendiente US$</th><th>Antigüedad máxima</th><th></th></tr></thead>
        <tbody>
          ${aseguradorasOrdenadas.length===0 ? `<tr class="empty-row"><td colspan="6">No hay cobros pendientes — ¡al día!</td></tr>` : aseguradorasOrdenadas.map(([nombre,d])=>{
            const diasPill = d.maxDias>=60 ? `<span class="pill pill-red">${d.maxDias} días</span>` : d.maxDias>=30 ? `<span class="pill pill-gold">${d.maxDias} días</span>` : `<span class="pill pill-gray">${d.maxDias} días</span>`;
            return `<tr><td>${nombre}</td><td class="num">${d.count}</td><td class="num">${fmtMoney(d.pen)}</td><td class="num">${fmtUSD(d.usd)}</td><td>${diasPill}</td><td><button class="btn btn-ghost btn-sm" data-estado-cuenta="${nombre}">Estado de cuenta (PDF)</button>${d.maxDias>=umbralAlertaCobro ? `<button class="btn btn-sm" data-recordatorio-correo="${nombre}" style="margin-left:6px;">✉ Recordatorio por correo</button>` : ''}</td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    ${difOrdenadas.length ? `<div class="panel-title">Diferencias entre lo que pagó Alta y lo esperado</div>
    <div class="hint" style="margin-bottom:8px;">Ventas con pagos que no cuadran con la comisión FG esperada (más de 2 % o ${fmtMoney(1)}). Pueden ser una tasa o una prima mal registrada, o un pago que falta reclamar. No incluye pólizas en cuotas que aún se están cobrando ni las que diste por cobradas con su motivo.</div>
    <div class="card" style="padding:0;margin-bottom:16px;">
      <table>
        <thead><tr><th>Aseguradora</th><th>Pagó de menos</th><th>Falta S/ · US$</th><th>Pagó de más</th><th>De más S/ · US$</th><th></th></tr></thead>
        <tbody>${difOrdenadas.map(([nombre,d])=>`<tr><td>${nombre}</td><td class="num">${d.menos}</td><td class="num">${fmtMoney(d.menosPEN)} · ${fmtUSD(d.menosUSD)}</td><td class="num">${d.mas}</td><td class="num">${fmtMoney(d.masPEN)} · ${fmtUSD(d.masUSD)}</td><td><button class="btn btn-ghost btn-sm" data-ver-diferencias="1">Ver ventas</button></td></tr>`).join('')}</tbody>
      </table>
    </div>` : ''}
    <div class="toolbar">
      <select id="fCobroEstado"><option value="todas" ${filtroCobroEstado==='todas'?'selected':''}>Todos los estados</option><option value="por_cobrar" ${filtroCobroEstado==='por_cobrar'?'selected':''}>Por cobrar (pendientes y parciales)</option><option value="pendiente" ${filtroCobroEstado==='pendiente'?'selected':''}>Pendientes (sin ningún pago)</option><option value="parcial" ${filtroCobroEstado==='parcial'?'selected':''}>Cobro parcial</option><option value="cobrado" ${filtroCobroEstado==='cobrado'?'selected':''}>Cobrados</option><option value="diferencias" ${filtroCobroEstado==='diferencias'?'selected':''}>Con diferencia vs lo esperado</option></select>
      <select id="fCobroMes"><option value="todos">Todos los meses</option>${MESES.map((m,i)=>`<option value="${String(i+1).padStart(2,'0')}" ${filtroCobroMes===String(i+1).padStart(2,'0')?'selected':''}>${m}</option>`).join('')}</select>
      <select id="fCobroAnio"><option value="todos">Todos los años</option>${añosDisponibles.map(a=>`<option value="${a}" ${filtroCobroAnio===a?'selected':''}>${a}</option>`).join('')}</select>
    </div>
    <div class="card" style="padding:0;">
      <table>
        <thead><tr><th>Folio venta</th><th>N° póliza</th><th>Cliente</th><th>Aseguradora</th><th>Producto</th><th>Comisión 100%</th><th title="Comisión FG esperada según el CRM">Comisión FG</th><th>Pagado (reportes)</th><th>Saldo</th><th>Antigüedad</th><th>Estado de cobro</th><th>Fecha de cobro</th><th></th></tr></thead>
        <tbody>
          ${rowsCobro.length===0 ? `<tr class="empty-row"><td colspan="13">No hay ventas que coincidan con el filtro.</td></tr>` : rowsCobro.map(v=>{
            const cli = state.clientes.find(c=>c.id===v.clienteId);
            const estado = estadoCobro(v), cobrado = estado==='cobrado', tienePagos = pagosDe(v).length>0;
            const saldo = saldoCobro(v), dif = diferenciaCobro(v);
            const dias = diasPendiente(v);
            const diasPill = cobrado ? '—' : (dias>=60 ? `<span class="pill pill-red">${dias} días</span>` : dias>=30 ? `<span class="pill pill-gold">${dias} días</span>` : `<span class="pill pill-gray">${dias} días</span>`);
            return `<tr>
              <td class="folio">${folioV(v.folio)}</td>
              <td>${v.numeroPoliza||'—'}</td>
              <td>${cli?cli.nombre:'—'}</td>
              <td>${v.aseguradora||'—'}</td>
              <td>${prodLabel(v.tipoProducto)}</td>
              <td class="num">${fmtDual(v)}</td>
              <td class="num" style="font-weight:600;">${fmtMonedaVal((Number(v.comisionTotal)||0)*((v.porcentajeFG||70)/100), v.moneda)} (${v.porcentajeFG||70}%)</td>
              <td class="num">${pagosDe(v).length ? `${fmtMonedaVal(totalPagado(v), v.moneda)} <span class="hint" style="display:inline;">(${pagosDe(v).length} pago${pagosDe(v).length>1?'s':''})</span>` : '<span class="hint" style="display:inline;">—</span>'}</td>
              <td class="num">${cobrado ? (v.cobroCerrado && dif!==null && Math.abs(dif)>0.005 ? `<span class="hint" style="display:inline;" title="${escHTML(v.cobroCerradoNota||'Diferencia aceptada')}">dif. ${fmtMonedaVal(dif, v.moneda)} aceptada</span>` : (dif!==null && dif>toleranciaCobro(comisionFG(v)) ? `<span class="hint" style="display:inline;color:var(--primary);" title="Alta pagó más de lo esperado: revisa la tasa o la prima">pagó ${fmtMonedaVal(dif, v.moneda)} de más</span>` : '—')) : `<b>${fmtMonedaVal(saldo, v.moneda)}</b>`}</td>
              <td>${diasPill}</td>
              <td><span class="pill ${CLASE_COBRO[estado]}" ${estado==='parcial'&&v.formaPago&&v.formaPago!=='contado'?'title="Póliza en cuotas: Alta paga la comisión a medida que el cliente paga"':''}>${ETIQUETA_COBRO[estado]}</span>${v.cobroCerrado?' <span class="hint" style="display:inline;">(dado por cobrado)</span>':''}</td>
              <td>${cobrado ? (esAsesorSesion() ? fmtDate(v.fechaCobroFG) : `<input type="date" data-fecha-cobro="${v.id}" value="${v.fechaCobroFG||''}" title="Cambiar la fecha en que te pagaron esta comisión" style="padding:3px 4px;font-size:12px;">`) : '—'}</td>
              <td>${cobrado ? (tienePagos||v.cobroCerrado ? '' : `<button class="btn btn-ghost btn-sm" data-mark-cobro-pendiente="${v.id}" title="Esta venta se marcó cobrada a mano, sin pagos registrados">Marcar pendiente</button>`) : `<button class="btn btn-sm" data-mark-cobrado="${v.id}" title="Registra el pago recibido (el monto que falta ya viene escrito)">Registrar cobro</button>`} <button class="btn btn-ghost btn-sm" data-calcular-comision="${v.id}" title="Corregir prima o % de comisión">✎ Editar cálculo</button> <button class="btn btn-ghost btn-sm" data-pagos-venta="${v.id}" title="Ver o registrar los pagos de comisión recibidos (cuotas, reportes de Alta, extornos)">💵 Pagos${pagosDe(v).length?` (${pagosDe(v).length})`:''}</button></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    <div style="margin-top:10px;text-align:right;"><a href="#" id="lnkVerPagoAsesores" style="font-size:12.5px;">Ver pago a asesores →</a></div>
  `;
}
// «Registrar cobro» abre la ventana de pagos con el saldo ya escrito: el estado sale de los pagos.
// «Marcar pendiente» queda solo para las ventas antiguas marcadas cobradas a mano, sin pagos registrados.
function setEstadoCobro(id, estado){
  const v = state.ventas.find(v=>v.id===id);
  if(v && estado==='cobrado'){ abrirPagosVenta(id, { montoSugerido: saldoCobro(v) }); return; }
  if(v && (pagosDe(v).length || v.cobroCerrado)) return;
  if(v){ v.estadoCobroFG = estado; v.fechaCobroFG = estado==='cobrado' ? todayISO() : ''; registrarAuditoria('editar', 'venta', v.id, `Cobro de comisión ${descVentaAud(v)}: ${estado==='cobrado'?'marcado cobrado':'marcado pendiente'}`); save(); render(); }
}
function wireCobroComisiones(){
  document.querySelectorAll('[data-com-b360]').forEach(b=> b.onclick = () => { b360Area = 'Comisiones'; b360Sem = b.dataset.comB360; b360Vista = 'alertas'; b360ClienteId = ''; b360Texto = ''; b360Resp = 'todos'; b360AsegF = 'todas'; b360SoloClave = false; b360Desde = ''; b360Hasta = ''; b360Pagina = 1; tab = 'bitacora360'; render(); window.scrollTo(0,0); });
  document.querySelectorAll('[data-calcular-comision]').forEach(b=> b.onclick = () => { editing = {type:'venta', id: b.dataset.calcularComision, calculoComision:true}; render(); });
  const lnkPagoAsesores = document.getElementById('lnkVerPagoAsesores'); if(lnkPagoAsesores) lnkPagoAsesores.onclick = (e) => { e.preventDefault(); tab = 'pago_comisiones'; render(); };
  const btnEx = document.getElementById('btnExportCobro'); if(btnEx) btnEx.onclick = () => {
    const headers = ['Folio venta','N° póliza','Cliente','Aseguradora','Producto','Moneda','Comisión 100%','% FG','Comisión FG esperada','Pagado (reportes)','N° pagos','Saldo por cobrar','Diferencia (pagado − esperado)','Estado de cobro','Fecha de cobro'];
    const rows = filteredCobro().map(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      return [folioV(v.folio), v.numeroPoliza||'', cli?cli.nombre:'', v.aseguradora||'', prodLabel(v.tipoProducto), v.moneda==='USD'?'USD':'PEN', Number(v.comisionTotal)||0, v.porcentajeFG||70, comisionFG(v), Math.round(totalPagado(v)*100)/100, pagosDe(v).length, Math.round(saldoCobro(v)*100)/100, diferenciaCobro(v)===null?'':diferenciaCobro(v), ETIQUETA_COBRO[estadoCobro(v)], estadoCobro(v)==='cobrado'?v.fechaCobroFG:''];
    });
    exportExcel('cobro-comisiones.xlsx', headers, rows);
  };
  const btnPdf = document.getElementById('btnExportCobroPDF'); if(btnPdf) btnPdf.onclick = () => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(14); doc.text('Reporte de Comisiones — FG', 14, 16);
    doc.setFontSize(10); doc.text(`Generado el ${fmtDate(todayISO())}`, 14, 23);
    const body = filteredCobro().map(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      return [folioV(v.folio), cli?cli.nombre:'—', v.aseguradora||'—', prodLabel(v.tipoProducto), fmtMonedaVal(comisionFG(v), v.moneda), fmtMonedaVal(saldoCobro(v), v.moneda), ETIQUETA_COBRO[estadoCobro(v)]];
    });
    doc.autoTable({ startY: 28, head: [['Folio','Cliente','Aseguradora','Producto','Comisión FG','Saldo','Estado']], body });
    doc.save('cobro-comisiones.pdf');
  };
  document.querySelectorAll('[data-estado-cuenta]').forEach(b=> b.onclick = () => {
    const nombreAseg = b.dataset.estadoCuenta;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(14); doc.text(`Estado de cuenta — ${nombreAseg}`, 14, 16);
    doc.setFontSize(10); doc.text(`Comisiones pendientes de cobro al ${fmtDate(todayISO())}`, 14, 23);
    const pendientes = misVentas(state.ventas).filter(v=>ventaSeguroActiva(v) && (v.aseguradora||'Sin especificar')===nombreAseg && estadoCobro(v)!=='cobrado');
    const body = pendientes.map(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      return [folioV(v.folio), v.numeroPoliza||'—', cli?cli.nombre:'—', fmtDate(v.fechaVenta), fmtMonedaVal(saldoCobro(v), v.moneda)];
    });
    doc.autoTable({ startY: 28, head: [['Folio','N° póliza','Cliente','Fecha venta','Comisión FG pendiente']], body });
    const totalPEN = pendientes.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+saldoCobro(v),0);
    const totalUSD = pendientes.filter(v=>v.moneda==='USD').reduce((s,v)=>s+saldoCobro(v),0);
    doc.text(`Total pendiente: ${fmtMoney(totalPEN)}  /  ${fmtUSD(totalUSD)}`, 14, doc.lastAutoTable.finalY + 10);
    doc.save(`estado-cuenta-${nombreAseg.replace(/\s+/g,'-')}.pdf`);
  });
  document.querySelectorAll('[data-ver-diferencias]').forEach(b=> b.onclick = ()=>{ filtroCobroEstado = 'diferencias'; render(); const t = document.getElementById('fCobroEstado'); if(t) t.scrollIntoView({block:'center'}); });
  const e1 = document.getElementById('fCobroEstado'); if(e1) e1.onchange = e=>{ filtroCobroEstado=e.target.value; render(); };
  const e2 = document.getElementById('fCobroMes'); if(e2) e2.onchange = e=>{ filtroCobroMes=e.target.value; render(); };
  const e3 = document.getElementById('fCobroAnio'); if(e3) e3.onchange = e=>{ filtroCobroAnio=e.target.value; render(); };
  const inputUmbral = document.getElementById('inputUmbralAlertaCobro'); if(inputUmbral) inputUmbral.onchange = e=>{ const val = parseInt(e.target.value)||45; state.diasAlertaCobro = val; save(); render(); };
  document.querySelectorAll('[data-recordatorio-correo]').forEach(b=> b.onclick = () => {
    const nombreAseg = b.dataset.recordatorioCorreo;
    const pendientes = misVentas(state.ventas).filter(v=>ventaSeguroActiva(v) && (v.aseguradora||'Sin especificar')===nombreAseg && estadoCobro(v)!=='cobrado');
    const totalPEN = pendientes.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+saldoCobro(v),0);
    const totalUSD = pendientes.filter(v=>v.moneda==='USD').reduce((s,v)=>s+saldoCobro(v),0);
    let cuerpo = `Estimados ${nombreAseg},\n\nLes escribimos para solicitar el estado del pago de las siguientes comisiones pendientes de cobro a la fecha:\n\n`;
    pendientes.forEach(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      cuerpo += `- Póliza ${v.numeroPoliza||folioV(v.folio)} · ${cli?cli.nombre:''} · ${fmtMonedaVal(saldoCobro(v), v.moneda)}${estadoCobro(v)==='parcial'?' (saldo)':''} · vendida el ${fmtDate(v.fechaVenta)}\n`;
    });
    cuerpo += `\nTotal pendiente: ${fmtMoney(totalPEN)} / ${fmtUSD(totalUSD)}\n\nQuedamos atentos a su respuesta.\n\nSaludos.`;
    const asunto = `Solicitud de estado de comisiones pendientes — ${nombreAseg}`;
    window.location.href = `mailto:?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
  });
  document.querySelectorAll('[data-mark-cobrado]').forEach(b=> b.onclick = ()=>{ setEstadoCobro(b.dataset.markCobrado,'cobrado'); });
  document.querySelectorAll('[data-mark-cobro-pendiente]').forEach(b=> b.onclick = ()=>{ setEstadoCobro(b.dataset.markCobroPendiente,'pendiente'); });
  document.querySelectorAll('[data-fecha-cobro]').forEach(inp=> inp.onchange = ()=>{
    const v = state.ventas.find(x=>x.id===inp.dataset.fechaCobro);
    if(!v || !inp.value) return;
    v.fechaCobroFG = inp.value;
    registrarAuditoria('editar', 'venta', v.id, `Fecha de cobro ${folioV(v.folio)} → ${fmtDate(inp.value)}`);
    save(); render();
  });
  const btnConc = document.getElementById('btnConciliarAlta'); if(btnConc) btnConc.onclick = abrirConciliacionAlta;
  const btnImpH = document.getElementById('btnImportarHistorial'), inpImpH = document.getElementById('inputImportarHistorial');
  if(btnImpH && inpImpH){
    btnImpH.onclick = () => inpImpH.click();
    inpImpH.onchange = e => {
      const file = e.target.files[0]; if(!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        let data; try{ data = JSON.parse(reader.result); }catch(err){ alert('El archivo no es un historial válido.'); return; }
        if(data && data.formato==='fg-acciones-v1') importarAccionesCorreo(data);
        else importarHistorialPolizas(data);
      };
      reader.readAsText(file); e.target.value = '';
    };
  }
  const btnCargasClaude = document.getElementById('btnCargasClaude'); if(btnCargasClaude) btnCargasClaude.onclick = abrirCargasClaude;
  document.querySelectorAll('[data-pagos-venta]').forEach(b=> b.onclick = ()=> abrirPagosVenta(b.dataset.pagosVenta));
}

