// ================= RENOVACIONES Y COBRANZA =================
let filtroPolEstado='todas', filtroPolTexto='', filtroPolMesAnio='';
let calendarioRenovAnio = String(new Date().getFullYear());
let filtroPolAseguradora = 'todas', filtroPolProducto = 'todos', filtroPolOrdenCampo = 'vigencia', filtroPolOrdenDir = 'asc', filtroPolPagina = 1;
let filtroPolNivel = 'todos';
let filtroCarteraEtapa = 'todas', filtroCarteraMotivo = 'todos', filtroCarteraTexto = '';
const POLIZAS_POR_PAGINA = 50;
function viewPolizas(){
  if(polVista==='completar') return viewCompletarDatos();
  if(polVista==='vencidas' && !esAsesorSesion()) return viewCierreVencidas();
  let rows = misVentas(state.ventas).filter(v=> esSeguro(v.tipoProducto) && v.numeroPoliza && !esEndoso(v));
  const endososDe = id => state.ventas.filter(e=> esEndoso(e) && ventaActiva(e) && e.endosoDeVentaId===id);

  if(filtroPolEstado==='vigentes') rows = rows.filter(v=> ventaActiva(v) && daysUntil(v.vigenciaFin) >= 0);
  else if(filtroPolEstado==='por_renovar_mes') rows = rows.filter(v=> ventaActiva(v) && v.vigenciaFin && (v.vigenciaFin||'').slice(0,7)===todayISO().slice(0,7));
  else if(filtroPolEstado==='por_vencer') rows = rows.filter(v=> ventaActiva(v) && daysUntil(v.vigenciaFin) >= 0 && daysUntil(v.vigenciaFin) <= 30);
  else if(filtroPolEstado==='por_vencer_15') rows = rows.filter(v=> ventaActiva(v) && daysUntil(v.vigenciaFin) >= 0 && daysUntil(v.vigenciaFin) <= 15);
  else if(filtroPolEstado==='vencidas') rows = rows.filter(v=> ventaActiva(v) && daysUntil(v.vigenciaFin) < 0);
  else if(filtroPolEstado==='anuladas') rows = rows.filter(v=> !ventaActiva(v));
  else rows = rows.filter(v=> ventaActiva(v));
  if(filtroPolTexto){
    const texto = filtroPolTexto.toLowerCase();
    rows = rows.filter(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      const compacto = x => String(x||'').toLowerCase().replace(/[\s.\-\/]/g,''), tc = compacto(texto);
      return (cli && cli.nombre && cli.nombre.toLowerCase().includes(texto)) || (tc.length>=3 && [v.numeroPoliza, v.vehPlaca, cli && cli.documento].some(x=> x && compacto(x).includes(tc)));
    });
  }
  if(filtroPolMesAnio) rows = rows.filter(v=> ventaActiva(v) && (v.vigenciaFin||'').slice(0,7)===filtroPolMesAnio);
  if(filtroPolAseguradora!=='todas') rows = rows.filter(v=>v.aseguradora===filtroPolAseguradora);
  if(filtroPolProducto!=='todos') rows = rows.filter(v=>v.tipoProducto===filtroPolProducto);
  if(filtroPolNivel!=='todos') rows = rows.filter(v=> clientePasaNivel(v.clienteId, filtroPolNivel));

  const dir = filtroPolOrdenDir==='asc' ? 1 : -1;
  const nombreCliente = v => { const c = state.clientes.find(c=>c.id===v.clienteId); return c?c.nombre.toLowerCase():''; };
  const comparadoresPol = {
    poliza: (a,b)=> String(a.numeroPoliza||'').localeCompare(String(b.numeroPoliza||'')) * dir,
    cliente: (a,b)=> nombreCliente(a).localeCompare(nombreCliente(b)) * dir,
    comision: (a,b)=> ((Number(a.comisionTotal)||0) - (Number(b.comisionTotal)||0)) * dir,
    vigencia: (a,b)=> ((a.vigenciaFin||'').localeCompare(b.vigenciaFin||'')) * dir,
  };
  rows.sort(comparadoresPol[filtroPolOrdenCampo] || comparadoresPol.vigencia);

  // ---- Calendario de renovaciones por mes (para el año elegido) ----
  const conteoPorMes = Array(12).fill(0);
  misVentas(state.ventas).filter(v=>ventaSeguroActiva(v) && v.vigenciaFin && v.vigenciaFin.slice(0,4)===calendarioRenovAnio
    && (filtroPolAseguradora==='todas' || v.aseguradora===filtroPolAseguradora)
    && (filtroPolProducto==='todos' || v.tipoProducto===filtroPolProducto)).forEach(v=>{
    const mes = parseInt(v.vigenciaFin.slice(5,7),10) - 1;
    if(mes>=0 && mes<12) conteoPorMes[mes]++;
  });
  const maxMes = Math.max(1, ...conteoPorMes);
  const añosDisponiblesCalendario = Array.from(new Set([String(new Date().getFullYear()), ...misVentas(state.ventas).map(v=>(v.vigenciaFin||'').slice(0,4)).filter(Boolean)])).sort();
  const aseguradorasDisponibles = Array.from(new Set(misVentas(state.ventas).map(v=>v.aseguradora).filter(Boolean))).sort();
  const productosDisponiblesPol = todosLosProductos().filter(r=>esSeguro(r.id));

  const todasActivas = misVentas(state.ventas).filter(v=>ventaSeguroActiva(v));
  const totalPorVencer = todasActivas.filter(v=>v.vigenciaFin && daysUntil(v.vigenciaFin)>=0 && daysUntil(v.vigenciaFin)<=30).length;
  const totalPorVencer15 = todasActivas.filter(v=>v.vigenciaFin && daysUntil(v.vigenciaFin)>=0 && daysUntil(v.vigenciaFin)<=15).length;
  const totalPorRenovarEsteMes = todasActivas.filter(v=> v.vigenciaFin && (v.vigenciaFin||'').slice(0,7)===todayISO().slice(0,7)).length;

  const totalPaginas = Math.max(1, Math.ceil(rows.length / POLIZAS_POR_PAGINA));
  if(filtroPolPagina > totalPaginas) filtroPolPagina = totalPaginas;
  const inicioPag = (filtroPolPagina-1) * POLIZAS_POR_PAGINA;
  const rowsPagina = rows.slice(inicioPag, inicioPag + POLIZAS_POR_PAGINA);
  const flecha = campo => filtroPolOrdenCampo!==campo ? '' : (filtroPolOrdenDir==='asc' ? ' ▲' : ' ▼');
  const th = (campo, label) => `<th data-orden-pol-campo="${campo}" style="cursor:pointer;user-select:none;" title="Ordenar por ${label}">${label}${flecha(campo)}</th>`;

  return `
    <div class="page-head"><div><h1>Vigencias y Renovaciones</h1><p>Estado de vigencia de tus pólizas y generación de renovaciones. Para cuotas atrasadas y cobranza, ve a "Cobranzas".</p></div><div style="display:flex;gap:8px;flex-wrap:wrap;">${puedeDescargar() ? '<button class="btn" id="btnExportPolizas">Exportar a Excel</button><button class="btn" id="btnPlantillaComisionesTPA">Plantilla TPA</button>' : ''}<button class="btn" id="btnCargaComisionesTPA">⬆ Actualizar comisiones (Excel)</button>${puedeCicloExcel() ? '<button class="btn" data-ciclo-excel="polizas" title="Descarga la bitácora en Excel, edítala y vuelve a subirla: verás los cambios antes de guardar">📊 Editar en Excel</button>' : ''}<button class="btn" id="btnPolizaDesdePDF" title="Sube el PDF de la póliza y la IA llena el formulario">🤖 Registrar desde PDF</button><button class="btn btn-ghost" id="btnClaveIA" title="Ver, cambiar o borrar la clave de Anthropic que usa la lectura con IA">🔑 Clave IA</button><button class="btn btn-primary" id="btnNuevaPoliza">+ Registrar venta con póliza</button></div></div>
    ${barraVistasPolizas()}
    <input type="file" id="inputCargaComisionesTPA" accept=".xlsx,.xls" style="display:none;">
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:16px;">
      <div class="card stat-card" style="background:#4A5D7A;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Por renovar este mes</div>
        <div class="value num" style="color:#fff;">${totalPorRenovarEsteMes}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">vencen dentro de ${MESES[new Date().getMonth()]}</div>
      </div>
      <div class="card stat-card" style="background:#8A6D3B;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Por vencer en 30 días</div>
        <div class="value num" style="color:#fff;">${totalPorVencer}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">pólizas próximas a renovar</div>
      </div>
      <div class="card stat-card" style="background:#B8823D;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Por vencer en 15 días</div>
        <div class="value num" style="color:#fff;">${totalPorVencer15}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">urgentes, contactar ya</div>
      </div>
      ${(()=>{ const ctrl = misVentas(state.ventas).filter(requisitosControlados); if(!ctrl.length) return ''; const ok = ctrl.filter(v=>!requisitosFaltantes(v).length).length;
        return `<div class="card stat-card" style="background:${ok===ctrl.length?'#3D6B52':'#8C3B3B'};color:#fff;padding:16px;" title="Inspección vehicular, DPS y continuidad en la trama de desgravamen, según el producto (ventas desde el ${fmtDate(REQUISITOS_DESDE)})">
        <div class="label" style="color:rgba(255,255,255,0.85);">Emitidas con requisitos completos</div>
        <div class="value num" style="color:#fff;">${ok} / ${ctrl.length}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">${ctrl.length-ok ? (ctrl.length-ok)+' con requisito pendiente' : 'todo en regla'}</div></div>`; })()}
    </div>
    <div class="card" style="margin-bottom:16px;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
        <div class="panel-title" style="margin:0;">📅 Calendario de renovaciones — ${calendarioRenovAnio}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <select id="fPolAseguradoraCal"><option value="todas">Todas las aseguradoras</option>${aseguradorasDisponibles.map(a=>`<option value="${a}" ${filtroPolAseguradora===a?'selected':''}>${a}</option>`).join('')}</select>
          <select id="fPolProductoCal"><option value="todos">Todos los productos</option>${productosDisponiblesPol.map(r=>`<option value="${r.id}" ${filtroPolProducto===r.id?'selected':''}>${r.label}</option>`).join('')}</select>
          <select id="fCalendarioAnio">${añosDisponiblesCalendario.map(a=>`<option value="${a}" ${calendarioRenovAnio===a?'selected':''}>${a}</option>`).join('')}</select>
        </div>
      </div>
      <div class="hint" style="margin-bottom:10px;">Haz clic en un mes para ver exactamente qué pólizas vencen ahí.</div>
      <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:10px;">
        ${MESES.map((nombreMes,i)=>{
          const cantidad = conteoPorMes[i];
          const alturaBarra = Math.round((cantidad/maxMes)*60) + 4;
          const esMesActivo = filtroPolMesAnio === `${calendarioRenovAnio}-${String(i+1).padStart(2,'0')}`;
          return `<div data-mes-calendario="${calendarioRenovAnio}-${String(i+1).padStart(2,'0')}" style="cursor:pointer;text-align:center;padding:8px 4px;border-radius:8px;${esMesActivo?'background:var(--primary-soft);border:2px solid var(--primary);':'border:2px solid transparent;'}">
            <div style="height:64px;display:flex;align-items:flex-end;justify-content:center;">
              <div style="width:60%;height:${alturaBarra}px;background:${cantidad>0?'var(--primary)':'var(--border)'};border-radius:4px 4px 0 0;"></div>
            </div>
            <div style="font-size:11px;margin-top:4px;color:var(--ink-soft);">${nombreMes.slice(0,3)}</div>
            <div class="num" style="font-size:14px;font-weight:700;">${cantidad}</div>
          </div>`;
        }).join('')}
      </div>
      ${filtroPolMesAnio ? `<div style="margin-top:10px;"><button class="btn btn-ghost btn-sm" id="btnQuitarFiltroMesCalendario">Quitar filtro de mes</button></div>` : ''}
    </div>
    <div class="toolbar">
      <input type="text" id="fPolTexto" placeholder="🔎 Buscar por cliente, N° de póliza, placa o DNI/RUC" value="${filtroPolTexto}" style="min-width:240px;">
      <select id="fPolEstado">
        <option value="todas" ${filtroPolEstado==='todas'?'selected':''}>Todas las vigencias (sin anuladas)</option>
        <option value="vigentes" ${filtroPolEstado==='vigentes'?'selected':''}>Vigentes</option>
        <option value="por_renovar_mes" ${filtroPolEstado==='por_renovar_mes'?'selected':''}>Por renovar este mes</option>
        <option value="por_vencer" ${filtroPolEstado==='por_vencer'?'selected':''}>Por vencer (30 días)</option>
        <option value="por_vencer_15" ${filtroPolEstado==='por_vencer_15'?'selected':''}>Por vencer (15 días)</option>
        <option value="vencidas" ${filtroPolEstado==='vencidas'?'selected':''}>Vencidas</option>
        <option value="anuladas" ${filtroPolEstado==='anuladas'?'selected':''}>Anuladas</option>
      </select>
      ${selectNivelCliente('fPolNivel', filtroPolNivel)}
    </div>
    <div class="hint" style="margin-bottom:8px;">Mostrando ${rows.length===0?0:inicioPag+1}–${Math.min(inicioPag+POLIZAS_POR_PAGINA, rows.length)} de ${rows.length} póliza(s).</div>
    <div class="card" style="padding:0;">
      <table>
        <thead><tr>${th('poliza','N° póliza')}${th('cliente','Cliente')}<th>Aseguradora</th><th>Producto</th>${th('comision', esAsesorSesion()?'Mi comisión':'Comisión')}${th('vigencia','Vigencia')}<th>Aviso</th><th>Forma de pago</th><th></th></tr></thead>
        <tbody>
          ${rowsPagina.length===0 ? `<tr class="empty-row"><td colspan="9">No hay pólizas que coincidan con el filtro.</td></tr>` : rowsPagina.map(v=>{
            const cli = state.clientes.find(c=>c.id===v.clienteId);
            const d = v.vigenciaFin ? daysUntil(v.vigenciaFin) : null;
            let vigenciaPill = '<span class="pill pill-gray">—</span>';
            if(!ventaActiva(v)) vigenciaPill = `<span class="pill pill-gray">Anulada</span>`;
            else if(d!==null){
              if(d<0) vigenciaPill = `<span class="pill pill-red">Vencida</span>`;
              else if(d<=15) vigenciaPill = `<span class="pill pill-red">${d} días</span>`;
              else if(d<=30) vigenciaPill = `<span class="pill pill-gold">${d} días</span>`;
              else vigenciaPill = `<span class="pill pill-green">Vigente</span>`;
            }
            const enCuotas = v.formaPago==='cupones' || v.formaPago==='debito_automatico';
            const cercaDeVencer = ventaActiva(v) && d!==null && d<=60;
            const avisoCelda = v.avisoRenovacionFecha ? `<span class="pill pill-green" title="Avisado el ${fmtDate(v.avisoRenovacionFecha)}">✓ Avisado</span>` : (cercaDeVencer ? `<span class="pill pill-gray">Sin avisar</span>` : '—');
            const celdaComisionPol = esAsesorSesion()
              ? (v.tipoComisionAsesor==='ninguna' ? '—' : !v.comisionAprobada ? '<span class="pill pill-gray">⏳ Por aprobar</span>' : fmtMonedaVal(comisionAsesor(v), v.moneda))
              : fmtDual(v);
            return `<tr>
              <td class="folio">${v.numeroPoliza}${(()=>{ const ends = endososDe(v.id); return ends.length ? `<div><span class="pill pill-gray" title="${ends.map(e=>`${e.endosoNumero?'N° '+e.endosoNumero+' · ':''}${fmtDate(e.fechaVenta)}${e.endosoDescripcion?' · '+e.endosoDescripcion:''}`).join('\n').replace(/"/g,'&quot;')}">📎 ${ends.length} endoso${ends.length>1?'s':''}</span></div>` : ''; })()}</td>
              <td>${cli?cli.nombre:'—'}${cli?` ${pillNivelCliente(cli.id)}`:''}</td>
              <td>${v.aseguradora||'—'}</td>
              <td>${prodLabel(v.tipoProducto)}${requisitosControlados(v) && requisitosFaltantes(v).length ? `<div><span class="pill pill-red" title="Requisito pendiente al emitir">⚠ Falta ${requisitosFaltantes(v).map(k=>REQUISITOS_EMISION[k].corto).join(' y ')}</span></div>` : ''}</td>
              <td class="num">${celdaComisionPol}</td>
              <td>${v.vigenciaFin?fmtDate(v.vigenciaFin):'—'} ${vigenciaPill}</td>
              <td>${avisoCelda}</td>
              <td>${enCuotas ? (v.formaPago==='cupones'?'Cupones':'Débito automático') + (v.cantidadCuotas?` (${v.cantidadCuotas})`:'') : 'Al contado'}</td>
              <td style="white-space:nowrap;">
                <button class="btn btn-ghost btn-sm" data-edit-venta="${v.id}">Editar</button>
                ${ventaActiva(v) && PRODUCTOS_CON_PROTOCOLO.includes(v.tipoProducto) ? `<button class="btn btn-ghost btn-sm" data-protocolo-venta="${v.id}" style="margin-left:6px;" title="Enviar al cliente por WhatsApp qué hacer si choca (denuncia, dosaje, no pactar, aviso en 24 h)${v.protocoloChoqueEnviado?' · enviado el '+fmtDate(v.protocoloChoqueEnviado):''}">📲 Protocolo${v.protocoloChoqueEnviado?' ✓':''}</button>` : ''}
                ${ventaActiva(v) ? `<button class="btn btn-ghost btn-sm" data-endoso="${v.id}" style="margin-left:6px;" title="Registrar un endoso de inclusión (u otro endoso) de esta póliza, a mano o desde su PDF">＋ Endoso</button>` : ''}
                ${cercaDeVencer ? `<button class="btn btn-ghost btn-sm" data-aviso="${v.id}" style="margin-left:6px;">Aviso de renovación</button><button class="btn btn-ghost btn-sm" data-wa-renovacion="${v.id}" style="margin-left:6px;">📲 Renovación</button><button class="btn btn-sm" data-renovar="${v.id}" style="margin-left:6px;">Generar renovación</button><button class="btn btn-sm" data-renovar-pdf="${v.id}" style="margin-left:6px;" title="Sube el PDF de la renovación y la IA llena la nueva vigencia, la prima y las cuotas">🤖 Renovar con PDF</button>` : ''}
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    ${totalPaginas>1 ? `<div style="display:flex;gap:8px;align-items:center;justify-content:center;margin-top:12px;">
      <button class="btn btn-ghost btn-sm" id="btnPolPagAnterior" ${filtroPolPagina<=1?'disabled':''}>‹ Anterior</button>
      <span class="hint">Página ${filtroPolPagina} de ${totalPaginas}</span>
      <button class="btn btn-ghost btn-sm" id="btnPolPagSiguiente" ${filtroPolPagina>=totalPaginas?'disabled':''}>Siguiente ›</button>
    </div>` : ''}
    <div id="avisoBox"></div>
  `;
}
function wirePolizas(){
  wireVistasPolizas();
  const btn = document.getElementById('btnNuevaPoliza'); if(btn) btn.onclick = () => { editing = {type:'venta', id:null}; render(); };
  const btnPDF = document.getElementById('btnPolizaDesdePDF'); if(btnPDF) btnPDF.onclick = () => elegirPDFYRegistrar(btnPDF);
  const btnClave = document.getElementById('btnClaveIA'); if(btnClave) btnClave.onclick = cambiarClaveIA;
  document.querySelectorAll('[data-edit-venta]').forEach(b=> b.onclick = () => { editing={type:'venta', id:b.dataset.editVenta}; render(); });
  const e1 = document.getElementById('fPolEstado'); if(e1) e1.onchange = e=>{ filtroPolEstado=e.target.value; filtroPolPagina=1; render(); };
  const fNiv = document.getElementById('fPolNivel'); if(fNiv) fNiv.onchange = e=>{ filtroPolNivel=e.target.value; filtroPolPagina=1; render(); };
  const fTexto = document.getElementById('fPolTexto'); if(fTexto) fTexto.oninput = e=>{ filtroPolTexto=e.target.value; filtroPolPagina=1; renderDiferido('polizas'); };
  const fAsegCal = document.getElementById('fPolAseguradoraCal'); if(fAsegCal) fAsegCal.onchange = e=>{ filtroPolAseguradora=e.target.value; filtroPolPagina=1; render(); };
  const fProdCal = document.getElementById('fPolProductoCal'); if(fProdCal) fProdCal.onchange = e=>{ filtroPolProducto=e.target.value; filtroPolPagina=1; render(); };
  document.querySelectorAll('[data-orden-pol-campo]').forEach(th=> th.onclick = () => {
    const campo = th.dataset.ordenPolCampo;
    if(filtroPolOrdenCampo===campo) filtroPolOrdenDir = filtroPolOrdenDir==='asc' ? 'desc' : 'asc';
    else { filtroPolOrdenCampo = campo; filtroPolOrdenDir = 'asc'; }
    render();
  });
  const btnPagAnt = document.getElementById('btnPolPagAnterior'); if(btnPagAnt) btnPagAnt.onclick = () => { filtroPolPagina = Math.max(1, filtroPolPagina-1); render(); };
  const btnPagSig = document.getElementById('btnPolPagSiguiente'); if(btnPagSig) btnPagSig.onclick = () => { filtroPolPagina = filtroPolPagina+1; render(); };
  const btnExpPol = document.getElementById('btnExportPolizas'); if(btnExpPol) btnExpPol.onclick = () => {
    const headers = ['N° póliza','Cliente','Aseguradora','Producto','Moneda','Comisión 100%','Vigencia fin','Estado vigencia','Avisado','Forma de pago'];
    const rows = misVentas(state.ventas).filter(v=> esSeguro(v.tipoProducto) && v.numeroPoliza && ventaActiva(v)).map(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      const d = v.vigenciaFin ? daysUntil(v.vigenciaFin) : null;
      const estadoVig = d===null ? '' : d<0 ? 'Vencida' : d<=15 ? `Vence en ${d}d` : d<=30 ? `Vence en ${d}d` : 'Vigente';
      return [v.numeroPoliza, cli?cli.nombre:'', v.aseguradora||'', prodLabel(v.tipoProducto), v.moneda==='USD'?'USD':'PEN', Number(v.comisionTotal)||0, v.vigenciaFin||'', estadoVig, v.avisoRenovacionFecha?fmtDate(v.avisoRenovacionFecha):'No', v.formaPago||''];
    });
    exportExcel('vigencias-renovaciones.xlsx', headers, rows);
  };
  const fCalAnio = document.getElementById('fCalendarioAnio'); if(fCalAnio) fCalAnio.onchange = e=>{ calendarioRenovAnio=e.target.value; filtroPolMesAnio=''; render(); };
  document.querySelectorAll('[data-mes-calendario]').forEach(el=> el.onclick = () => {
    const valor = el.dataset.mesCalendario;
    filtroPolMesAnio = filtroPolMesAnio===valor ? '' : valor;
    filtroPolPagina = 1;
    render();
  });
  const btnQuitarMes = document.getElementById('btnQuitarFiltroMesCalendario'); if(btnQuitarMes) btnQuitarMes.onclick = () => { filtroPolMesAnio=''; render(); };
  const btnPlantillaTPA = document.getElementById('btnPlantillaComisionesTPA'); if(btnPlantillaTPA) btnPlantillaTPA.onclick = () => {
    const headers = ['Aseguradora','C_Nombre o Razón Social','Ramo','Asesor','N° de póliza','Estado','TPA S/','TPA $'];
    const ejemplo = ['Rimac','CHIRINOS ALARCON ROCIO VIOLETA','Vehicular','Eduardo Flores','1637661','Vigente','','84.83'];
    exportExcel('plantilla-comisiones-tpa.xlsx', headers, [ejemplo]);
  };
  const btnCargaTPA = document.getElementById('btnCargaComisionesTPA');
  const inputCargaTPA = document.getElementById('inputCargaComisionesTPA');
  if(btnCargaTPA && inputCargaTPA){
    btnCargaTPA.onclick = () => inputCargaTPA.click();
    inputCargaTPA.onchange = (e) => {
      const file = e.target.files[0];
      if(!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try{
          const wb = XLSX.read(ev.target.result, { type:'binary' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const filas = XLSX.utils.sheet_to_json(ws, { defval:'' });
          if(!filas.length){ alert('El archivo no tiene filas de datos.'); return; }
          const norm = s => String(s||'').toLowerCase().trim();
          const buscar = (fila, ...claves) => {
            for(const key of Object.keys(fila)){
              const k = norm(key);
              if(claves.some(c=>k.includes(c))) return String(fila[key]||'').trim();
            }
            return '';
          };
          const buscarProducto = (ramoTxt) => {
            const txt = norm(ramoTxt);
            if(!txt) return 'seguros_vehiculares';
            const match = todosLosProductos().find(r=> txt.includes(norm(r.label)) || norm(r.label).includes(txt));
            return match ? match.id : 'seguros_vehiculares';
          };
          let actualizadas=0, creadas=0, clientesCreados=0, omitidas=0;
          filas.forEach(fila => {
            const numeroPoliza = buscar(fila, 'n° de póliza','n de poliza','póliza','poliza');
            const nombreCliente = buscar(fila, 'c_nombre','razón social','razon social','nombre','cliente');
            if(!numeroPoliza || !nombreCliente){ omitidas++; return; }
            const tpaSoles = parseFloat(buscar(fila,'tpa s/','tpa soles'))||0;
            const tpaDolares = parseFloat(buscar(fila,'tpa $','tpa usd','tpa dolares'))||0;
            const moneda = tpaDolares>0 ? 'USD' : 'PEN';
            const monto = tpaDolares>0 ? tpaDolares : tpaSoles;
            const estadoTxt = norm(buscar(fila,'estado'));
            const aseguradora = buscar(fila,'aseguradora');
            const ramo = buscar(fila,'ramo');
            const nombreAsesor = buscar(fila,'asesor');

            let venta = state.ventas.find(v => v.numeroPoliza && norm(v.numeroPoliza)===norm(numeroPoliza));
            if(venta){
              venta.comisionTotal = monto || venta.comisionTotal;
              venta.moneda = monto ? moneda : venta.moneda;
              venta.modoComisionAseguradora = 'fijo';
              if(estadoTxt) venta.estadoVenta = estadoTxt.includes('anulad')||estadoTxt.includes('vencid') ? (estadoTxt.includes('anulad')?'anulada':venta.estadoVenta) : 'emitida';
              if(aseguradora) venta.aseguradora = aseguradora;
              actualizadas++;
            } else {
              let cli = state.clientes.find(c=> norm(c.nombre)===norm(nombreCliente));
              if(!cli){
                cli = { id: uid(), nombre: nombreCliente, estadoContacto:'cliente', etiquetas:[] };
                marcarAltaCliente(cli, 'importación Excel');
                state.clientes.push(cli);
                clientesCreados++;
              }
              const asesor = nombreAsesor ? state.asesores.find(a=> norm(a.nombre)===norm(nombreAsesor)) : null;
              const nuevaVenta = {
                id: uid(), folio: ++state.folioVenta,
                clienteId: cli.id, asesorId: asesor?asesor.id:'', canalVenta:'directo',
                aseguradora: aseguradora, numeroPoliza: numeroPoliza,
                tipoProducto: buscarProducto(ramo), tipoVenta:'nueva',
                fechaVenta: todayISO(), moneda, comisionTotal: monto,
                modoComisionAseguradora:'fijo', porcentajeFG: 70,
                tipoComisionAsesor: asesor ? 'porcentaje' : 'ninguna', valorComisionAsesor: 30,
                formaPago:'contado',
                vigenciaInicio: todayISO(), vigenciaFin:'',
                estadoVenta: estadoTxt.includes('anulad') ? 'anulada' : 'emitida',
                estadoComision:'pagada', estadoCobroFG:'cobrado', notas:'Creada desde carga de comisiones TPA — revisar fecha y vigencia.',
              };
              state.ventas.push(nuevaVenta);
              creadas++;
            }
          });
          if(actualizadas || creadas) registrarAuditoria('editar', 'venta', '', `Carga de comisiones (Excel TPA): ${actualizadas} póliza(s) actualizada(s), ${creadas} nueva(s)`);
          save(); render();
          alert(`Carga de comisiones completada:\n• ${actualizadas} póliza(s) existente(s) actualizada(s) con su comisión\n• ${creadas} póliza(s) nueva(s) creada(s)${clientesCreados?` (${clientesCreados} cliente(s) nuevo(s))`:''}\n${omitidas?`• ${omitidas} fila(s) omitida(s) por falta de N° de póliza o cliente\n`:''}\nLas pólizas nuevas se crearon sin fecha de vigencia — revísalas y complétalas en "Editar".`);
        }catch(err){
          console.error(err);
          alert('No se pudo leer el archivo. Verifica que sea un Excel válido con el formato de la plantilla TPA.');
        }
      };
      reader.readAsBinaryString(file);
      e.target.value = '';
    };
  }
  document.querySelectorAll('[data-wa-renovacion]').forEach(b=>{
    b.onclick = () => {
      const v = state.ventas.find(v=>v.id===b.dataset.waRenovacion);
      if(!v) return;
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      const mensaje = `Estimado(a) ${cli?cli.nombre:'cliente'},\n\nLe recordamos que su ${prodLabel(v.tipoProducto)} con ${v.aseguradora||'nuestra compañía'} vence el ${fmtDate(v.vigenciaFin)}.\nPor favor coordine con nosotros la renovación para evitar interrupciones en su cobertura.\n\nQuedamos atentos.`;
      const tel = cli ? (cli.celular1||cli.telefono||'') : '';
      window.open(linkWhatsApp(tel, mensaje), '_blank');
      v.avisoRenovacionFecha = todayISO();
      save(); render();
    };
  });
  document.querySelectorAll('[data-endoso]').forEach(b=> b.onclick = () => abrirEndosoManual(b.dataset.endoso));
  document.querySelectorAll('[data-renovar-pdf]').forEach(b=> b.onclick = () => elegirPDFYRegistrar(b, { modo:'renovacion', ventaId: b.dataset.renovarPdf }));
  document.querySelectorAll('[data-renovar]').forEach(b=>{
    b.onclick = () => {
      const ventaOrig = state.ventas.find(v=>v.id===b.dataset.renovar);
      if(!ventaOrig) return;
      // Solo abre el formulario ya llenado: nada se guarda hasta pulsar Guardar. No se copian los pagos de
      // comisión, el cobro ni las cuotas de la póliza anterior: la renovación empieza con todo pendiente.
      const prefill = Object.assign(datosHeredadosDePoliza(ventaOrig), {
        tipoVenta:'renovacion', fechaVenta: ventaOrig.vigenciaFin, vigenciaInicio: ventaOrig.vigenciaFin, vigenciaFin: addYears(ventaOrig.vigenciaFin,1),
        estadoComision:'pendiente', estadoVenta:'emitida', estadoCobroFG:'pendiente', fechaCobroFG:'',
        primaNeta: ventaOrig.primaNeta, primaBruta: ventaOrig.primaBruta, comisionTotal: ventaOrig.comisionTotal,
        formaPago: ventaOrig.formaPago, cantidadCuotas: ventaOrig.cantidadCuotas, tieneSoat: ventaOrig.tieneSoat
      });
      CAMPOS_VEHICULO.forEach(k=>{ if(ventaOrig[k]!==undefined) prefill[k] = ventaOrig[k]; });
      editing = { type:'venta', id:null, prefill, calculoComision:true, extra: { renuevaVentaId: ventaOrig.id, primaAnteriorRenovacion: Number(ventaOrig.primaBruta)||0, primaAnteriorRenovacionMoneda: ventaOrig.moneda, oficina: ventaOrig.oficina } };
      render();
    };
  });
  document.querySelectorAll('[data-aviso]').forEach(b=>{
    b.onclick = () => {
      const v = state.ventas.find(v=>v.id===b.dataset.aviso);
      const cli = v ? state.clientes.find(c=>c.id===v.clienteId) : null;
      const texto = `Estimado(a) ${cli?cli.nombre:'cliente'},\n\nLe recordamos que su ${v?prodLabel(v.tipoProducto):''} con ${v.aseguradora||'nuestra compañía'} vence el ${fmtDate(v.vigenciaFin)}.\nPor favor coordine con nosotros la renovación para evitar interrupciones en su cobertura.\n\nQuedamos atentos.`;
      document.getElementById('avisoBox').innerHTML = `
        <div class="card" style="margin-top:14px;">
          <div class="panel-title">Aviso de cobranza — ${cli?cli.nombre:''}</div>
          <textarea readonly style="width:100%;min-height:130px;margin-top:8px;" id="avisoTexto">${texto}</textarea>
          <div style="margin-top:8px;"><button class="btn btn-sm" id="copyAviso">Copiar texto</button></div>
        </div>`;
      document.getElementById('copyAviso').onclick = () => { const ta = document.getElementById('avisoTexto'); ta.select(); try{ document.execCommand('copy'); }catch(e){} };
      if(v){ v.avisoRenovacionFecha = todayISO(); save(); }
    };
  });
}

