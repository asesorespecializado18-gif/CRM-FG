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

// Filtros de la pantalla Comisiones: abre en «Por cobrar» (lo que se gestiona a diario)
let filtroCobroEstado='por_cobrar', filtroCobroMes='todos', filtroCobroAnio='todos', filtroCobroAseg='todas', filtroCobroTexto='';
const umbralCobroDias = () => state.diasAlertaCobro || 45;
function filteredCobro(){
  let rows = misVentas(state.ventas).filter(ventaSeguroActiva);
  if(filtroCobroEstado==='por_cobrar') rows = rows.filter(v=> estadoCobro(v)!=='cobrado');
  else if(filtroCobroEstado==='diferencias') rows = rows.filter(tieneDiferenciaCobro);
  else if(filtroCobroEstado==='atrasadas') rows = rows.filter(v=> (diasComisionSinCobro(v)||0) > umbralCobroDias());
  else if(filtroCobroEstado==='cobrado_mes'){ const ym = todayISO().slice(0,7); const ids = new Set(cobradoEnMes(rows, ym).ventas.map(v=>v.id)); rows = rows.filter(v=> ids.has(v.id)); }
  else if(filtroCobroEstado!=='todas') rows = rows.filter(v=> estadoCobro(v)===filtroCobroEstado);
  if(filtroCobroMes!=='todos') rows = rows.filter(v=>(v.fechaVenta||'').slice(5,7)===filtroCobroMes);
  if(filtroCobroAnio!=='todos') rows = rows.filter(v=>(v.fechaVenta||'').slice(0,4)===filtroCobroAnio);
  if(filtroCobroAseg!=='todas') rows = rows.filter(v=> (v.aseguradora||'Sin especificar')===filtroCobroAseg);
  const q = normTxtSimple(filtroCobroTexto);
  if(q){
    const cliPorId = new Map(state.clientes.map(c=>[c.id,c]));
    rows = rows.filter(v=>{ const cli = cliPorId.get(v.clienteId);
      return [cli&&cli.nombre, cli&&cli.documento, v.numeroPoliza, folioV(v.folio), v.vehPlaca].some(x=> normTxtSimple(x).includes(q)); });
  }
  // lo pendiente, lo más atrasado primero; lo cobrado, lo más reciente primero
  const urgentes = ['por_cobrar','parcial','pendiente','atrasadas','diferencias'].includes(filtroCobroEstado);
  rows.sort((a,b)=> urgentes ? ((diasComisionSinCobro(b)||0)-(diasComisionSinCobro(a)||0) || (b.fechaVenta||'').localeCompare(a.fechaVenta||'')) : ((b.fechaVenta||'').localeCompare(a.fechaVenta||'') || b.folio-a.folio));
  return rows;
}
// Soles y dólares siempre por separado; se oculta solo la moneda que está en cero
function montosDosMonedas(pen, usd){
  const p = Math.abs(pen)>=0.005, u = Math.abs(usd)>=0.005;
  if(p && u) return `${fmtMoney(pen)} · ${fmtUSD(usd)}`;
  if(u) return fmtUSD(usd);
  return fmtMoney(pen);
}
function sumaPorMoneda(lista, fn){ const r = { PEN:0, USD:0 }; lista.forEach(v=>{ r[v.moneda==='USD'?'USD':'PEN'] += fn(v); }); return r; }
function viewCobroComisiones(){
  const todasSeguro = misVentas(state.ventas).filter(ventaSeguroActiva);
  const umbral = umbralCobroDias();
  const pendientesCalculo = misVentas(state.ventas).filter(v=> ventaActiva(v) && esSeguro(v.tipoProducto) && v.modoComisionAseguradora!=='fijo' && v.primaBruta && !v.porcentajeComisionAseguradora);
  const añoActual = String(new Date().getFullYear());
  const añosDisponibles = Array.from(new Set([añoActual, ...state.ventas.map(v=>(v.fechaVenta||'').slice(0,4)).filter(Boolean)])).sort((a,b)=>b.localeCompare(a));

  // ---- Las 4 cifras del día: por cobrar, atrasado, cobrado este mes, diferencias ----
  const porCobrar = todasSeguro.filter(v=> estadoCobro(v)!=='cobrado');
  const parciales = porCobrar.filter(v=> estadoCobro(v)==='parcial');
  const atrasadas = porCobrar.filter(v=> (diasComisionSinCobro(v)||0) > umbral);
  const diferencias = todasSeguro.filter(tieneDiferenciaCobro);
  const cobradas = todasSeguro.filter(v=> estadoCobro(v)==='cobrado');
  const cobradoMes = cobradoEnMes(todasSeguro, todayISO().slice(0,7));
  const saldoPor = sumaPorMoneda(porCobrar, saldoCobro), saldoAtr = sumaPorMoneda(atrasadas, saldoCobro);
  const generado = sumaPorMoneda(todasSeguro, comisionFG);
  const diasCobro = todasSeguro.filter(v=> !v.origenCarga && v.vigenciaInicio && (v.pagosComision||[]).some(p=>p.fecha)).map(v=> Math.round((new Date(v.pagosComision.map(p=>p.fecha).filter(Boolean).sort()[0]) - new Date(v.vigenciaInicio))/86400000)).filter(x=>x>=0);
  const promCobro = diasCobro.length ? Math.round(diasCobro.reduce((s,x)=>s+x,0)/diasCobro.length) : null;
  const COLOR = { neutro:'var(--primary)', ok:'#3D6B52', alerta:'var(--accent)', mal:'var(--danger)' };
  const tarjeta = (filtro, color, label, valor, hint) => {
    const activa = filtroCobroEstado===filtro;
    return `<button type="button" class="card" data-filtro-cobro="${filtro}" title="Ver estas ventas en la tabla" style="text-align:left;cursor:pointer;padding:14px 16px;border:1px solid ${activa?color:'var(--border)'};border-left:5px solid ${color};${activa?`box-shadow:0 0 0 1px ${color};`:''}background:var(--surface);color:var(--ink);font-family:inherit;">
      <div style="font-size:11.5px;color:var(--ink-soft);text-transform:uppercase;letter-spacing:.04em;">${label}</div>
      <div class="num" style="font-size:18px;font-weight:700;margin:6px 0 2px;">${valor}</div>
      <div style="font-size:12px;color:var(--ink-soft);">${hint}</div>
    </button>`;
  };
  const tarjetas = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:8px;">
      ${tarjeta('por_cobrar', COLOR.neutro, 'Por cobrar', montosDosMonedas(saldoPor.PEN, saldoPor.USD), `${porCobrar.length} venta(s)${parciales.length?` · ${parciales.length} con cobro parcial`:''}`)}
      ${tarjeta('atrasadas', COLOR.mal, `Atrasado más de ${umbral} días`, `${atrasadas.length} venta(s)`, atrasadas.length ? montosDosMonedas(saldoAtr.PEN, saldoAtr.USD) : 'Nada atrasado')}
      ${tarjeta('cobrado_mes', COLOR.ok, 'Cobrado este mes', montosDosMonedas(cobradoMes.PEN, cobradoMes.USD), `${cobradoMes.ventas.length} venta(s)`)}
      ${tarjeta('diferencias', COLOR.alerta, 'Diferencias con Alta', `${diferencias.length} venta(s)`, diferencias.length ? 'pagaron distinto de lo esperado' : 'Todo cuadra')}
    </div>
    <div class="hint" style="margin-bottom:16px;display:flex;align-items:center;gap:6px 14px;flex-wrap:wrap;">
      <span>Montos sin IGV. Días desde el inicio de vigencia o, si ya pagó una parte, desde el último pago.</span>
      <span>Comisión FG generada (todas las ventas): <b class="num">${montosDosMonedas(generado.PEN, generado.USD)}</b></span>
      ${promCobro!==null ? `<span>Alta paga en promedio a los <b>${promCobro} días</b> del inicio de vigencia.</span>` : ''}
      <a href="#" data-com-b360="todos" style="color:var(--primary);font-weight:600;">Ver en Bitácora 360</a>
    </div>`;

  // ---- Lo que falta cobrar, por aseguradora (tocar una fila filtra la tabla) ----
  const porAseguradora = {};
  porCobrar.forEach(v=>{
    const key = v.aseguradora || 'Sin especificar';
    if(!porAseguradora[key]) porAseguradora[key] = { PEN:0, USD:0, count:0, maxDias:0 };
    porAseguradora[key][v.moneda==='USD'?'USD':'PEN'] += saldoCobro(v);
    porAseguradora[key].count += 1;
    porAseguradora[key].maxDias = Math.max(porAseguradora[key].maxDias, diasComisionSinCobro(v)||0);
  });
  const aseguradorasOrdenadas = Object.entries(porAseguradora).sort((a,b)=>b[1].maxDias-a[1].maxDias);
  const pillDias = d => d>90 ? `<span class="pill pill-red">${d} días</span>` : d>umbral ? `<span class="pill pill-gold">${d} días</span>` : `<span class="pill pill-gray">${d} días</span>`;
  const aseguradorasTodas = Array.from(new Set(todasSeguro.map(v=>v.aseguradora||'Sin especificar'))).sort((a,b)=>a.localeCompare(b,'es'));

  // ---- Tabla ----
  const rowsCobro = filteredCobro();
  const cuenta = f => { const prev = filtroCobroEstado; filtroCobroEstado = f; const n = filteredCobro().length; filtroCobroEstado = prev; return n; };
  const pestaña = (f, label) => `<button type="button" data-filtro-cobro="${f}" style="background:none;border:none;border-bottom:3px solid ${filtroCobroEstado===f?'var(--primary)':'transparent'};padding:8px 2px;margin-right:18px;font-family:inherit;font-size:13.5px;cursor:pointer;color:${filtroCobroEstado===f?'var(--ink)':'var(--ink-soft)'};font-weight:${filtroCobroEstado===f?'600':'400'};">${label}</button>`;
  const otrasVistas = { pendiente:'Sin ningún pago', atrasadas:`Atrasadas (más de ${umbral} días)`, cobrado_mes:'Cobradas este mes' };
  const estadoPill = v => { const e = estadoCobro(v), d = diasComisionSinCobro(v)||0;
    if(e==='cobrado') return `<span class="pill pill-green">Cobrado${v.fechaCobroFG?' '+fmtDate(v.fechaCobroFG):''}</span>`;
    if(d>90) return `<span class="pill pill-red">${e==='parcial'?'Parcial · ':''}más de 90 días</span>`;
    if(d>umbral) return `<span class="pill pill-gold">${e==='parcial'?'Parcial · ':''}atrasada</span>`;
    return `<span class="pill ${e==='parcial'?'pill-gold':'pill-gray'}">${e==='parcial'?'Cobro parcial':'Pendiente'}</span>`; };
  const masMenu = `<details class="menu-mas" style="position:relative;">
      <summary class="btn" style="list-style:none;cursor:pointer;">Más ▾</summary>
      <div style="position:absolute;right:0;top:calc(100% + 4px);z-index:20;background:var(--surface);border:1px solid var(--border);border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.12);padding:6px;display:flex;flex-direction:column;gap:4px;min-width:210px;">
        ${sesionUsuario && sesionUsuario.rol==='admin' && !vistaComo ? '<button class="btn btn-ghost" id="btnImportarHistorial" style="justify-content:flex-start;text-align:left;width:100%;" title="Carga un archivo de historial o de correcciones (anulaciones, renovaciones, cuotas pagadas, pagos de comisión). Solo agrega o completa: no reemplaza nada y no duplica si se carga dos veces">📂 Importar historial</button><input type="file" id="inputImportarHistorial" accept=".json,application/json" style="display:none"><button class="btn btn-ghost" id="btnCargasClaude" style="justify-content:flex-start;text-align:left;width:100%;" title="Cambios que Claude preparó para el CRM: revísalos y aplícalos con un clic (antes se guarda un respaldo automático)">🤖 Cargas de Claude</button>' : ''}
        ${puedeDescargar() ? '<button class="btn btn-ghost" id="btnExportCobroPDF" style="justify-content:flex-start;text-align:left;width:100%;">Descargar PDF (lo que ves en la tabla)</button><button class="btn btn-ghost" id="btnExportCobro" style="justify-content:flex-start;text-align:left;width:100%;">Exportar a Excel (lo que ves en la tabla)</button>' : ''}
      </div>
    </details>`;

  return `
    <div class="page-head">
      <div><h1>Comisiones</h1><p>Lo que Alta te paga por cada venta: cuánto falta cobrar y qué no cuadra.</p></div>
      <div style="display:flex;gap:8px;align-items:flex-start;">${esAsesorSesion() ? '' : '<button class="btn btn-primary" id="btnConciliarAlta" title="Pega el detalle de comisiones del correo de Alta y registra los pagos de todas sus pólizas de una vez">📥 Conciliar reporte de Alta</button>'}${masMenu}</div>
    </div>
    ${tarjetas}
    ${pendientesCalculo.length>0 ? `
    <div class="card" style="margin-bottom:16px;padding:0;overflow:hidden;border:1px solid var(--border);border-left:5px solid var(--accent);">
      <div style="padding:10px 16px;font-weight:600;">Falta el % de comisión en ${pendientesCalculo.length} venta(s): sin él no se sabe cuánto cobrar</div>
      <div style="overflow-x:auto;"><table>
        <thead><tr><th>Folio</th><th>Cliente</th><th>Aseguradora</th><th>Producto</th><th>Esperando</th><th></th></tr></thead>
        <tbody>
          ${pendientesCalculo.map(v=>{
            const cli = state.clientes.find(c=>c.id===v.clienteId);
            const diasEsperando = Math.max(0, -daysUntil(v.fechaVenta));
            const esperandoPill = diasEsperando>=5 ? `<span class="pill pill-red">${diasEsperando} días</span>` : diasEsperando>=2 ? `<span class="pill pill-gold">${diasEsperando} días</span>` : `<span class="pill pill-gray">${diasEsperando} días</span>`;
            return `<tr><td class="folio">${folioV(v.folio)}</td><td>${cli?cli.nombre:'—'}</td><td>${v.aseguradora||'—'}</td><td>${prodLabel(v.tipoProducto)}</td><td>${esperandoPill}</td><td><button class="btn btn-sm" data-calcular-comision="${v.id}">Calcular</button></td></tr>`;
          }).join('')}
        </tbody>
      </table></div>
    </div>` : ''}
    <div class="panel-title">Falta cobrar, por aseguradora</div>
    <div class="hint" style="margin-bottom:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
      Toca una aseguradora para ver sus ventas. 🔔 Avisar cuando una comisión lleve más de <input type="number" id="inputUmbralAlertaCobro" value="${umbral}" min="1" style="width:56px;text-align:center;" ${esAsesorSesion()?'disabled':''}> días sin cobrar.
    </div>
    <div class="card" style="padding:0;margin-bottom:18px;overflow-x:auto;">
      <table>
        <thead><tr><th>Aseguradora</th><th>Ventas</th><th>Falta cobrar</th><th>Más atrasada</th><th></th></tr></thead>
        <tbody>
          ${aseguradorasOrdenadas.length===0 ? `<tr class="empty-row"><td colspan="5">No falta cobrar nada. ¡Al día!</td></tr>` : aseguradorasOrdenadas.map(([nombre,d])=>`<tr data-aseg-cobro="${escHTML(nombre)}" style="cursor:pointer;${filtroCobroAseg===nombre?'background:var(--primary-soft);':''}" title="Ver las ventas de ${escHTML(nombre)}">
              <td>${escHTML(nombre)}</td><td class="num">${d.count}</td><td class="num" style="font-weight:600;">${montosDosMonedas(d.PEN, d.USD)}</td><td>${pillDias(d.maxDias)}</td>
              <td style="white-space:nowrap;">${puedeDescargar()?`<button class="btn btn-ghost btn-sm" data-estado-cuenta="${escHTML(nombre)}">Estado de cuenta (PDF)</button>`:''}${d.maxDias>=umbral ? `<button class="btn btn-ghost btn-sm" data-recordatorio-correo="${escHTML(nombre)}" style="margin-left:4px;">✉ Recordatorio</button>` : ''}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>
    <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:10px;flex-wrap:wrap;border-bottom:1px solid var(--border);margin-bottom:12px;">
      <div style="display:flex;flex-wrap:wrap;">
        ${pestaña('por_cobrar', `Por cobrar (${cuenta('por_cobrar')})`)}
        ${pestaña('parcial', `Cobro parcial (${cuenta('parcial')})`)}
        ${pestaña('diferencias', `Diferencias (${cuenta('diferencias')})`)}
        ${pestaña('cobrado', 'Cobradas')}
        ${pestaña('todas', 'Todas')}
        ${otrasVistas[filtroCobroEstado] ? pestaña(filtroCobroEstado, `${otrasVistas[filtroCobroEstado]} (${rowsCobro.length})`) : ''}
      </div>
    </div>
    <div class="toolbar">
      <input type="text" id="fCobroTexto" placeholder="Buscar cliente, RUC/DNI, póliza o placa" value="${escHTML(filtroCobroTexto)}" style="min-width:240px;flex:1;max-width:360px;">
      <select id="fCobroAseg"><option value="todas">Todas las aseguradoras</option>${aseguradorasTodas.map(a=>`<option value="${escHTML(a)}" ${filtroCobroAseg===a?'selected':''}>${escHTML(a)}</option>`).join('')}</select>
      <select id="fCobroMes"><option value="todos">Todos los meses</option>${MESES.map((m,i)=>`<option value="${String(i+1).padStart(2,'0')}" ${filtroCobroMes===String(i+1).padStart(2,'0')?'selected':''}>${m}</option>`).join('')}</select>
      <select id="fCobroAnio"><option value="todos">Todos los años</option>${añosDisponibles.map(a=>`<option value="${a}" ${filtroCobroAnio===a?'selected':''}>${a}</option>`).join('')}</select>
      ${(filtroCobroAseg!=='todas'||filtroCobroTexto||filtroCobroMes!=='todos'||filtroCobroAnio!=='todos') ? '<a href="#" id="lnkLimpiarFiltrosCobro" style="font-size:12.5px;color:var(--primary);">Quitar filtros</a>' : ''}
    </div>
    <div class="card" style="padding:0;overflow-x:auto;">
      <table>
        <thead><tr><th>Cliente y póliza</th><th>Aseguradora</th><th title="Comisión FG esperada según el CRM, sin IGV">Esperado</th><th>Pagado</th><th>Saldo</th><th>Días</th><th>Estado</th><th></th></tr></thead>
        <tbody>
          ${rowsCobro.length===0 ? `<tr class="empty-row"><td colspan="8">No hay ventas en esta vista.${filtroCobroEstado!=='todas' && cuenta('todas')>0 && (filtroCobroTexto||filtroCobroAseg!=='todas'||filtroCobroMes!=='todos'||filtroCobroAnio!=='todos') ? ` Hay ${cuenta('todas')} en otras pestañas: <a href="#" data-filtro-cobro="todas" style="color:var(--primary);font-weight:600;">ver en «Todas»</a>.` : ''}</td></tr>` : rowsCobro.map(v=>{
            const cli = state.clientes.find(c=>c.id===v.clienteId);
            const estado = estadoCobro(v), cobrado = estado==='cobrado';
            const pagado = pagadoMismaMoneda(v), saldo = saldoCobro(v), dif = diferenciaCobro(v), dias = diasComisionSinCobro(v);
            const notaDif = cobrado && v.cobroCerrado && dif!==null && Math.abs(dif)>0.005 ? `<div class="hint" style="display:block;" title="${escHTML(v.cobroCerradoNota||'Diferencia aceptada')}">dif. ${fmtMonedaVal(dif, v.moneda)} aceptada</div>`
              : (dif!==null && dif>toleranciaCobro(comisionFG(v)) ? `<div class="hint" style="display:block;color:var(--primary);" title="Alta pagó más de lo esperado: revisa la tasa o la prima">pagó ${fmtMonedaVal(dif, v.moneda)} de más</div>` : '');
            return `<tr data-fila-cobro="${v.id}" style="cursor:pointer;" title="Ver pagos y cálculo">
              <td><div style="font-weight:600;">${cli?escHTML(cli.nombre):'—'}</div><div class="hint" style="display:block;">${v.numeroPoliza?escHTML(v.numeroPoliza):'Sin N° póliza'} · ${prodLabel(v.tipoProducto)} · <span class="folio">${folioV(v.folio)}</span></div></td>
              <td>${v.aseguradora?escHTML(v.aseguradora):'—'}</td>
              <td class="num">${fmtMonedaVal(comisionFG(v), v.moneda)}</td>
              <td class="num">${pagosDe(v).length ? fmtMonedaVal(pagado, v.moneda) : (cobrado ? '<span class="hint" style="display:inline;" title="Marcada cobrada a mano, sin pagos registrados">a mano</span>' : '<span class="hint" style="display:inline;">—</span>')}</td>
              <td class="num" style="font-weight:700;">${cobrado ? '<span class="hint" style="display:inline;font-weight:400;">—</span>' : fmtMonedaVal(saldo, v.moneda)}${notaDif}</td>
              <td class="num">${dias===null ? '—' : dias}</td>
              <td>${estadoPill(v)}</td>
              <td style="white-space:nowrap;">${cobrado || esAsesorSesion() ? `<button class="btn btn-ghost btn-sm" data-pagos-venta="${v.id}">Ver pagos${pagosDe(v).length?` (${pagosDe(v).length})`:''}</button>` : `<button class="btn btn-sm" data-mark-cobrado="${v.id}" title="Registra el pago recibido (el monto que falta ya viene escrito)">Registrar cobro</button>`}</td>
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
  document.querySelectorAll('[data-com-b360]').forEach(b=> b.onclick = (e) => { if(e) e.preventDefault(); b360Area = 'Comisiones'; b360Sem = b.dataset.comB360; b360Vista = 'alertas'; b360ClienteId = ''; b360Texto = ''; b360Resp = 'todos'; b360AsegF = 'todas'; b360SoloClave = false; b360Desde = ''; b360Hasta = ''; b360Pagina = 1; tab = 'bitacora360'; render(); window.scrollTo(0,0); });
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
  // tarjetas y pestañas: filtran la tabla
  document.querySelectorAll('[data-filtro-cobro]').forEach(b=> b.onclick = (e)=>{ if(e) e.preventDefault(); filtroCobroEstado = b.dataset.filtroCobro; render(); });
  // tocar una aseguradora o una venta (fuera de sus botones)
  const fueraDeBoton = e => !e.target.closest('button, a, input, select');
  document.querySelectorAll('[data-aseg-cobro]').forEach(tr=> tr.onclick = e=>{ if(!fueraDeBoton(e)) return; filtroCobroAseg = filtroCobroAseg===tr.dataset.asegCobro ? 'todas' : tr.dataset.asegCobro; if(filtroCobroEstado==='cobrado') filtroCobroEstado = 'por_cobrar'; render(); const t = document.getElementById('fCobroTexto'); if(t) t.scrollIntoView({block:'center'}); });
  document.querySelectorAll('[data-fila-cobro]').forEach(tr=> tr.onclick = e=>{ if(fueraDeBoton(e)) abrirPagosVenta(tr.dataset.filaCobro); });
  const fTexto = document.getElementById('fCobroTexto');
  if(fTexto) fTexto.oninput = ()=>{ filtroCobroTexto = fTexto.value; const pos = fTexto.selectionStart; render(); const n = document.getElementById('fCobroTexto'); if(n){ n.focus(); try{ n.setSelectionRange(pos, pos); }catch(err){} } };
  const fAseg = document.getElementById('fCobroAseg'); if(fAseg) fAseg.onchange = e=>{ filtroCobroAseg = e.target.value; render(); };
  const lnkLimpiar = document.getElementById('lnkLimpiarFiltrosCobro'); if(lnkLimpiar) lnkLimpiar.onclick = e=>{ e.preventDefault(); filtroCobroAseg = 'todas'; filtroCobroTexto = ''; filtroCobroMes = 'todos'; filtroCobroAnio = 'todos'; render(); };
}

