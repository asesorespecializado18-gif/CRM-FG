// ---------------- Pagos de comisión de una venta ----------------
function abrirPagosVenta(ventaId, opciones){
  const opc = opciones || {};
  const v = state.ventas.find(x=>x.id===ventaId);
  if(!v) return;
  const cli = state.clientes.find(c=>c.id===v.clienteId);
  const editable = !esAsesorSesion();
  const ov = document.createElement('div');
  ov.id = 'pagosVentaOverlay';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9999;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 12px;';
  const pintar = ()=>{
    const pagos = pagosDe(v);
    const esperado = comisionFG(v), pagado = totalPagado(v), estado = estadoCobro(v), saldo = saldoCobro(v), dif = diferenciaCobro(v);
    ov.innerHTML = `
      <div class="card" style="max-width:720px;width:100%;padding:20px;background:var(--bg,#fff);">
        <h2 style="margin:0 0 4px;">💵 Pagos de comisión — ${folioV(v.folio)}</h2>
        <p class="hint" style="margin:0 0 12px;">${cli?escHTML(cli.nombre):''} · ${escHTML(v.aseguradora||'')} · Póliza ${v.numeroPoliza?escHTML(v.numeroPoliza):'—'} · ${prodLabel(v.tipoProducto)}</p>
        <p class="hint" style="margin:-6px 0 12px;">Comisión 100 %: ${fmtMonedaVal(v.comisionTotal, v.moneda)} · FG recibe ${Number(v.porcentajeFG)||70} %: ${fmtMonedaVal(esperado, v.moneda)}${v.tipoComisionAsesor && v.tipoComisionAsesor!=='ninguna' ? ` · Asesor: ${fmtMonedaVal(comisionAsesor(v), v.moneda)}` : ''}${editable ? ' · <a href="#" id="pgEditarCalculo">Editar cálculo</a>' : ''}</p>
        ${editable && estado==='cobrado' && !pagos.length && !v.cobroCerrado ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;font-size:12.5px;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:8px 12px;"><span>Marcada cobrada a mano, sin pagos registrados. Fecha de cobro:</span><input type="date" id="pgFechaManual" value="${v.fechaCobroFG||''}"><button class="btn btn-ghost btn-sm" id="pgMarcarPendiente">Marcar pendiente</button></div>` : ''}
        <div style="display:flex;gap:18px;flex-wrap:wrap;margin-bottom:12px;">
          <div><div class="hint">Comisión FG esperada (CRM)</div><div class="num" style="font-weight:700;">${fmtMonedaVal(esperado, v.moneda)}</div></div>
          <div><div class="hint">Total pagado</div><div class="num" style="font-weight:700;">${fmtMonedaVal(pagado, v.moneda)}</div></div>
          <div><div class="hint">Saldo por cobrar</div><div class="num" style="font-weight:700;">${fmtMonedaVal(saldo, v.moneda)}</div></div>
          <div><div class="hint">Estado de cobro</div><div><span class="pill ${CLASE_COBRO[estado]}">${ETIQUETA_COBRO[estado]}${estado==='cobrado'&&v.fechaCobroFG?' '+fmtDate(v.fechaCobroFG):''}</span></div></div>
        </div>
        <p class="hint" style="margin:0 0 10px;">Registra cada pago <b>sin IGV</b>, tal como viene en el reporte de Alta. El IGV de tu factura a Alta no es comisión: se declara a SUNAT. La venta pasa a «Cobrado» cuando lo pagado llega a la comisión esperada (se acepta una diferencia de hasta 2 % o ${fmtMonedaVal(1, v.moneda)}).</p>
        ${v.cobroCerrado ? `<div style="background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:12.5px;">✔ Dado por cobrado el ${fmtDate(v.cobroCerradoFecha)}${v.cobroCerradoPor?' por '+escHTML(v.cobroCerradoPor):''}${dif!==null?` con una diferencia de ${fmtMonedaVal(dif, v.moneda)}`:''}${v.cobroCerradoNota?' — '+escHTML(v.cobroCerradoNota):''}. ${editable?'<a href="#" id="pgReabrir">Reabrir el cobro</a>':''}</div>` : (editable && estado==='parcial' ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;font-size:12.5px;"><span>¿Alta ya no pagará más (por ejemplo, la tasa real era menor)?</span><input type="text" id="pgNotaCierre" placeholder="Motivo de la diferencia" style="flex:1;min-width:180px;"><button class="btn btn-sm" id="pgCerrarCobro">Dar por cobrado</button></div>` : '')}
        <div style="border:1px solid var(--border);border-radius:8px;overflow:auto;max-height:300px;"><table>
          <thead><tr><th>Fecha</th><th>Monto</th><th>Reporte / detalle</th><th></th></tr></thead>
          <tbody>${pagos.length ? pagos.map(p=>`<tr><td>${fmtDate(p.fecha)}</td><td class="num" style="${(Number(p.monto)||0)<0?'color:#B8483A;':''}">${fmtMonedaVal(p.monto, p.moneda||v.moneda)}</td><td>${(p.reporte||'')}${p.nota?' — '+p.nota:''}</td><td>${editable?`<button class="btn btn-ghost btn-sm" data-borrar-pago="${p.id}" title="Eliminar este pago">✕</button>`:''}</td></tr>`).join('') : '<tr class="empty-row"><td colspan="4">Todavía no hay pagos registrados para esta venta.</td></tr>'}</tbody>
        </table></div>
        ${editable ? `<div class="panel-title" style="margin-top:14px;">Registrar un pago</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
          <div class="field"><label>Fecha</label><input type="date" id="pgFecha" value="${todayISO()}"></div>
          <div class="field"><label>Monto (negativo si es extorno)</label><input type="number" step="0.01" id="pgMonto" style="width:130px;" value="${opc.montoSugerido>0 && !pagos.some(p=>p.fecha===todayISO() && Math.abs((Number(p.monto)||0)-opc.montoSugerido)<0.005) ? (Math.round(opc.montoSugerido*100)/100) : ''}"></div>
          <div class="field"><label>Moneda</label><select id="pgMoneda"><option value="PEN" ${v.moneda!=='USD'?'selected':''}>S/</option><option value="USD" ${v.moneda==='USD'?'selected':''}>US$</option></select></div>
          <div class="field" style="flex:1;min-width:160px;"><label>Reporte / detalle</label><input type="text" id="pgReporte" placeholder="Ej.: Reporte Alta 30/09/2026, cuota 3"></div>
          <button class="btn btn-primary" id="pgAgregar">Agregar pago</button>
        </div>` : ''}
        <div style="display:flex;justify-content:flex-end;margin-top:14px;"><button class="btn btn-ghost" id="pgCerrar">Cerrar</button></div>
      </div>`;
    ov.querySelector('#pgCerrar').onclick = cerrar;
    const lnkCalc = ov.querySelector('#pgEditarCalculo'); if(lnkCalc) lnkCalc.onclick = (e)=>{ e.preventDefault(); ov.remove(); editing = {type:'venta', id: v.id, calculoComision:true}; render(); };
    const inpFechaManual = ov.querySelector('#pgFechaManual'); if(inpFechaManual) inpFechaManual.onchange = ()=>{ if(!inpFechaManual.value) return; v.fechaCobroFG = inpFechaManual.value; registrarAuditoria('editar', 'venta', v.id, `Fecha de cobro ${folioV(v.folio)} → ${fmtDate(inpFechaManual.value)}`); save(); pintar(); };
    const btnPend = ov.querySelector('#pgMarcarPendiente'); if(btnPend) btnPend.onclick = ()=>{ v.estadoCobroFG = 'pendiente'; v.fechaCobroFG = ''; registrarAuditoria('editar', 'venta', v.id, `Cobro de comisión ${descVentaAud(v)}: marcado pendiente`); save(); pintar(); };
    const btnCerrarCobro = ov.querySelector('#pgCerrarCobro'); if(btnCerrarCobro) btnCerrarCobro.onclick = ()=>{
      const nota = ov.querySelector('#pgNotaCierre').value.trim();
      if(!nota){ alert('Escribe el motivo de la diferencia (por ejemplo: «tasa real 15 %»).'); return; }
      v.cobroCerrado = true; v.cobroCerradoNota = nota; v.cobroCerradoFecha = todayISO(); v.cobroCerradoPor = (sesionEfectiva()||{}).nombre || (sesionUsuario&&sesionUsuario.rol==='admin'?'Administrador':'');
      v.fechaCobroFG = ''; sincronizarEstadoCobro(v);
      registrarAuditoria('editar', 'venta', v.id, `Cobro de comisión ${folioV(v.folio)} dado por cobrado con diferencia de ${fmtMonedaVal(diferenciaCobro(v)||0, v.moneda)}: ${nota}`);
      save(); pintar();
    };
    const lnkReabrir = ov.querySelector('#pgReabrir'); if(lnkReabrir) lnkReabrir.onclick = (e)=>{
      e.preventDefault();
      delete v.cobroCerrado; delete v.cobroCerradoNota; delete v.cobroCerradoFecha; delete v.cobroCerradoPor;
      v.estadoCobroFG = 'pendiente'; v.fechaCobroFG = ''; sincronizarEstadoCobro(v);
      registrarAuditoria('editar', 'venta', v.id, `Cobro de comisión ${folioV(v.folio)} reabierto`);
      save(); pintar();
    };
    ov.querySelectorAll('[data-borrar-pago]').forEach(b=> b.onclick = ()=>{
      const p = pagosDe(v).find(x=>x.id===b.dataset.borrarPago);
      if(!p || !confirm(`¿Eliminar el pago de ${fmtMonedaVal(p.monto, p.moneda||v.moneda)} del ${fmtDate(p.fecha)}?`)) return;
      v.pagosComision = pagosDe(v).filter(x=>x.id!==p.id);
      sincronizarEstadoCobro(v);
      registrarAuditoria('editar', 'venta', v.id, `Pago de comisión eliminado ${folioV(v.folio)}: ${fmtMonedaVal(p.monto, p.moneda||v.moneda)} del ${fmtDate(p.fecha)}`);
      save(); pintar();
    });
    const btnAdd = ov.querySelector('#pgAgregar'); if(btnAdd) btnAdd.onclick = ()=>{
      const fecha = ov.querySelector('#pgFecha').value, monto = parseFloat(ov.querySelector('#pgMonto').value);
      if(!fecha || !isFinite(monto) || monto===0){ alert('Indica la fecha y un monto distinto de cero.'); return; }
      const ok = registrarPagoComision(v, { fecha, monto, moneda: ov.querySelector('#pgMoneda').value, reporte: ov.querySelector('#pgReporte').value.trim() });
      if(!ok){ alert('Ya existe un pago con esa fecha y ese monto en esta venta.'); return; }
      registrarAuditoria('editar', 'venta', v.id, `Pago de comisión ${folioV(v.folio)}: ${fmtMonedaVal(monto, ov.querySelector('#pgMoneda').value)} del ${fmtDate(fecha)}`);
      save(); pintar();
    };
  };
  const cerrar = ()=>{ ov.remove(); render(); };
  ov.addEventListener('click', e=>{ if(e.target===ov) cerrar(); });
  (document.getElementById('crm-app')||document.body).appendChild(ov);
  pintar();
}

function viewPagoComisiones(){
  const rowsFiltradas = filteredComisiones();

  const porAsesor = {};
  misVentas(state.ventas).filter(v=>ventaSeguroActiva(v) && v.tipoComisionAsesor!=='ninguna' && (filtroComAsesor==='todos' || v.asesorId===filtroComAsesor)).forEach(v=>{
    const key = v.asesorId || '__directa__';
    if(!porAsesor[key]) porAsesor[key] = { pagadoPEN:0, pendientePEN:0, pagadoUSD:0, pendienteUSD:0, count:0, maxDiasPendiente:0 };
    const monto = comisionAsesor(v);
    const campo = (v.estadoComision==='pagada'?'pagado':'pendiente') + (v.moneda==='USD'?'USD':'PEN');
    porAsesor[key][campo] += monto;
    porAsesor[key].count += 1;
    if(v.estadoComision!=='pagada'){
      const dias = Math.max(0, daysUntil(v.fechaVenta)*-1);
      if(dias > porAsesor[key].maxDiasPendiente) porAsesor[key].maxDiasPendiente = dias;
    }
  });

  const diasPendiente = v => v.estadoComision==='pagada' ? 0 : Math.max(0, daysUntil(v.fechaVenta)*-1);
  const inicioSemana = new Date(); inicioSemana.setDate(inicioSemana.getDate() - inicioSemana.getDay());
  const inicioSemanaISO = inicioSemana.toISOString().slice(0,10);
  const pendientesTodas = state.ventas.filter(v=>ventaSeguroActiva(v) && v.tipoComisionAsesor!=='ninguna' && v.estadoComision!=='pagada');
  const pendientesEstaSemana = pendientesTodas.filter(v=> (v.fechaVenta||'') >= inicioSemanaISO || diasPendiente(v)<=7);
  const totalSemanaPEN = pendientesEstaSemana.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+comisionAsesor(v),0);
  const totalSemanaUSD = pendientesEstaSemana.filter(v=>v.moneda==='USD').reduce((s,v)=>s+comisionAsesor(v),0);

  const totalPaginas = Math.max(1, Math.ceil(rowsFiltradas.length / COMISIONES_POR_PAGINA));
  if(filtroComPagina > totalPaginas) filtroComPagina = totalPaginas;
  const inicio = (filtroComPagina-1) * COMISIONES_POR_PAGINA;
  const rows = rowsFiltradas.slice(inicio, inicio + COMISIONES_POR_PAGINA);
  const flecha = campo => filtroComOrdenCampo!==campo ? '' : (filtroComOrdenDir==='asc' ? ' ▲' : ' ▼');
  const th = (campo, label) => `<th data-orden-com-campo="${campo}" style="cursor:pointer;user-select:none;" title="Ordenar por ${label}">${label}${flecha(campo)}</th>`;

  return `
    <div class="page-head">
      <div><h1>Pago de comisiones</h1><p>Lo que le corresponde a cada asesor freelance, calculado desde sus ventas.</p></div>
      <div style="display:flex;gap:8px;">${puedeDescargar() ? '<button class="btn" id="btnExportComisionesPDF">Descargar PDF</button><button class="btn" id="btnExportComisiones">Exportar a Excel</button>' : ''}</div>
    </div>
    <div class="grid" style="grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">
      <div class="card stat-card" style="background:#4A5D7A;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Total a pagar esta semana</div>
        <div class="value num" style="color:#fff;font-size:19px;">${fmtMoney(totalSemanaPEN)} · ${fmtUSD(totalSemanaUSD)}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">${pendientesEstaSemana.length} pago(s) pendiente(s)</div>
      </div>
      <div class="card stat-card" style="background:#7A4B42;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Total pendiente (histórico)</div>
        <div class="value num" style="color:#fff;font-size:19px;">${fmtMoney(pendientesTodas.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+comisionAsesor(v),0))} · ${fmtUSD(pendientesTodas.filter(v=>v.moneda==='USD').reduce((s,v)=>s+comisionAsesor(v),0))}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">${pendientesTodas.length} pago(s) en total</div>
      </div>
    </div>
    <div class="card" style="margin-bottom:16px;">
      <div class="panel-title">Resumen por asesor</div>
      <div class="panel-sub">Monto ganado por cada asesor, según ventas registradas${filtroComAsesor!=='todos' ? ' — filtrado por el asesor seleccionado abajo' : ''}</div>
      <table>
        <thead><tr><th>Asesor</th><th># Ventas</th><th>Pagado S/.</th><th>Pagado US$</th><th>Pendiente S/.</th><th>Pendiente US$</th><th>Atraso</th><th></th></tr></thead>
        <tbody>
          ${Object.keys(porAsesor).length===0 ? `<tr class="empty-row"><td colspan="8">Aún no hay comisiones registradas.</td></tr>` :
          Object.entries(porAsesor).map(([key,v])=>{
            const ase = state.asesores.find(a=>a.id===key);
            const atrasoPill = v.maxDiasPendiente===0 ? '<span class="pill pill-gray">Al día</span>' : v.maxDiasPendiente>=30 ? `<span class="pill pill-red">${v.maxDiasPendiente} días</span>` : v.maxDiasPendiente>=15 ? `<span class="pill pill-gold">${v.maxDiasPendiente} días</span>` : `<span class="pill pill-gray">${v.maxDiasPendiente} días</span>`;
            return `<tr><td>${ase?ase.nombre:'Venta directa (sin asesor)'}</td><td class="num">${v.count}</td><td class="num">${fmtMoney(v.pagadoPEN)}</td><td class="num">${fmtUSD(v.pagadoUSD)}</td><td class="num">${fmtMoney(v.pendientePEN)}</td><td class="num">${fmtUSD(v.pendienteUSD)}</td><td>${atrasoPill}</td><td>${(ase&&puedeDescargar())?`<button class="btn btn-ghost btn-sm" data-estado-cuenta-asesor="${ase.id}">Estado de cuenta (PDF)</button>`:''}</td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    <div class="toolbar">
      <select id="fComEstado"><option value="todas" ${filtroComEstado==='todas'?'selected':''}>Todos los estados</option><option value="pendiente" ${filtroComEstado==='pendiente'?'selected':''}>Pendientes</option><option value="pendiente_semana" ${filtroComEstado==='pendiente_semana'?'selected':''}>Pendientes de esta semana</option><option value="pagada" ${filtroComEstado==='pagada'?'selected':''}>Pagadas</option></select>
      <select id="fComAsesor"><option value="todos">Todos los asesores</option>${state.asesores.map(a=>`<option value="${a.id}" ${filtroComAsesor===a.id?'selected':''}>${a.nombre}</option>`).join('')}</select>
      <select id="fComMes"><option value="todos">Todos los meses</option>${MESES.map((m,i)=>`<option value="${String(i+1).padStart(2,'0')}" ${filtroComMes===String(i+1).padStart(2,'0')?'selected':''}>${m}</option>`).join('')}</select>
      <select id="fComAnio"><option value="todos">Todos los años</option>${Array.from(new Set([String(new Date().getFullYear()), ...state.ventas.map(v=>(v.fechaVenta||'').slice(0,4)).filter(Boolean)])).sort((a,b)=>b.localeCompare(a)).map(a=>`<option value="${a}" ${filtroComAnio===a?'selected':''}>${a}</option>`).join('')}</select>
    </div>
    <div class="hint" style="margin-bottom:8px;">Mostrando ${rowsFiltradas.length===0?0:inicio+1}–${Math.min(inicio+COMISIONES_POR_PAGINA, rowsFiltradas.length)} de ${rowsFiltradas.length} comisión(es).</div>
    <div class="card" style="padding:0;">
      <table>
        <thead><tr><th>Aseguradora</th><th>N° póliza</th><th>Cliente</th>${th('asesor','Asesor')}<th>Producto</th>${th('comision','Comisión 100%')}<th>Comisión FG</th><th>Comisión asesor</th><th>Utilidad FG</th>${th('antiguedad','Antigüedad')}<th>Estado</th><th>Fecha de pago</th><th></th></tr></thead>
        <tbody>
          ${rows.length===0 ? `<tr class="empty-row"><td colspan="13">No hay comisiones que coincidan con el filtro.</td></tr>` : rows.map(v=>{
            const cli = state.clientes.find(c=>c.id===v.clienteId);
            const ase = state.asesores.find(a=>a.id===v.asesorId);
            const esVentaSeguro = esSeguro(v.tipoProducto);
            const pagada = v.estadoComision==='pagada';
            const dias = diasPendiente(v);
            const diasPill = pagada ? '—' : (dias>=30 ? `<span class="pill pill-red">${dias} días</span>` : dias>=15 ? `<span class="pill pill-gold">${dias} días</span>` : `<span class="pill pill-gray">${dias} días</span>`);
            return `<tr>
              <td class="folio">${v.aseguradora||'—'}</td>
              <td>${v.numeroPoliza||'—'}</td>
              <td>${cli?cli.nombre:'—'}</td>
              <td>${ase?ase.nombre:'Directa'}</td>
              <td>${prodLabel(v.tipoProducto)}</td>
              <td class="num">${fmtDual(v)}</td>
              <td class="num">${esVentaSeguro ? fmtMonedaVal((Number(v.comisionTotal)||0)*((v.porcentajeFG||70)/100), v.moneda) + ` (${v.porcentajeFG||70}%)` : '—'}</td>
              <td class="num">${fmtMonedaVal(comisionAsesor(v), v.moneda)}</td>
              <td class="num" style="font-weight:600;">${esVentaSeguro ? fmtMonedaVal(comisionEmpresa(v), v.moneda) : '—'}</td>
              <td>${diasPill}</td>
              <td><span class="pill ${pagada?'pill-green':'pill-red'}">${pagada?'Pagada':'Pendiente'}</span></td>
              <td>${pagada ? fmtDate(v.fechaPagoComision) : '—'}</td>
              <td>
                ${pagada ? `<button class="btn btn-ghost btn-sm" data-mark-pendiente="${v.id}">Marcar pendiente</button><button class="btn btn-ghost btn-sm" data-recibo-pago="${v.id}" style="margin-left:4px;">Recibo PDF</button>` : `<button class="btn btn-sm" data-mark-pagada="${v.id}">Marcar pagada</button>${ase&&ase.telefono ? `<button class="btn btn-ghost btn-sm" data-wa-aviso-pago="${v.id}" style="margin-left:4px;">📲 Avisar</button>` : ''}`}
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    ${totalPaginas>1 ? `<div style="display:flex;gap:8px;align-items:center;justify-content:center;margin-top:12px;">
      <button class="btn btn-ghost btn-sm" id="btnComPagAnterior" ${filtroComPagina<=1?'disabled':''}>‹ Anterior</button>
      <span class="hint">Página ${filtroComPagina} de ${totalPaginas}</span>
      <button class="btn btn-ghost btn-sm" id="btnComPagSiguiente" ${filtroComPagina>=totalPaginas?'disabled':''}>Siguiente ›</button>
    </div>` : ''}
  `;
}
function wirePagoComisiones(){
  const btnEx = document.getElementById('btnExportComisiones'); if(btnEx) btnEx.onclick = () => {
    const headers = ['Folio venta','N° póliza','Cliente','Asesor','Producto','Moneda','Comisión 100%','Comisión asesor','Equiv. S/ (asesor)','Estado','Fecha de pago'];
    const rows = filteredComisiones().map(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      const ase = state.asesores.find(a=>a.id===v.asesorId);
      return [folioV(v.folio), v.numeroPoliza||'', cli?cli.nombre:'', ase?ase.nombre:'Directa', prodLabel(v.tipoProducto), v.moneda==='USD'?'USD':'PEN', Number(v.comisionTotal)||0, comisionAsesor(v), comisionAsesorSoles(v), v.estadoComision==='pagada'?'Pagada':'Pendiente', v.estadoComision==='pagada'?v.fechaPagoComision:''];
    });
    exportExcel('pago-comisiones.xlsx', headers, rows);
  };
  const btnPdf = document.getElementById('btnExportComisionesPDF'); if(btnPdf) btnPdf.onclick = () => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(14); doc.text('Reporte de pago de comisiones — Asesores', 14, 16);
    doc.setFontSize(10); doc.text(`Generado el ${fmtDate(todayISO())}`, 14, 23);
    const body = filteredComisiones().map(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      const ase = state.asesores.find(a=>a.id===v.asesorId);
      return [folioV(v.folio), ase?ase.nombre:'Directa', cli?cli.nombre:'—', fmtMonedaVal(comisionAsesor(v), v.moneda), v.estadoComision==='pagada'?'Pagada':'Pendiente'];
    });
    doc.autoTable({ startY: 28, head: [['Folio','Asesor','Cliente','Comisión','Estado']], body });
    doc.save('pago-comisiones.pdf');
  };
  document.querySelectorAll('[data-estado-cuenta-asesor]').forEach(b=> b.onclick = () => {
    const ase = state.asesores.find(a=>a.id===b.dataset.estadoCuentaAsesor);
    if(!ase) return;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(14); doc.text(`Estado de cuenta — ${ase.nombre}`, 14, 16);
    doc.setFontSize(10); doc.text(`Al ${fmtDate(todayISO())}`, 14, 23);
    const ventasAsesor = state.ventas.filter(v=>ventaSeguroActiva(v) && v.asesorId===ase.id && v.tipoComisionAsesor!=='ninguna').sort((a,b)=>(b.fechaVenta||'').localeCompare(a.fechaVenta||''));
    const pendientes = ventasAsesor.filter(v=>v.estadoComision!=='pagada');
    const pagadas = ventasAsesor.filter(v=>v.estadoComision==='pagada');
    const filaVenta = v => {
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      return [folioV(v.folio), cli?cli.nombre:'—', v.aseguradora||'—', v.numeroPoliza||'—', fmtDate(v.fechaVenta), fmtMonedaVal(comisionAsesor(v), v.moneda)];
    };
    let y = 30;
    doc.setFontSize(12); doc.setTextColor(168,72,58); doc.text(`Pendientes de pago (${pendientes.length})`, 14, y); doc.setTextColor(0,0,0); y += 4;
    if(pendientes.length){
      doc.autoTable({ startY: y, head: [['Folio','Cliente','Aseguradora','N° póliza','Fecha venta','Comisión']], body: pendientes.map(filaVenta), styles:{fontSize:8} });
      y = doc.lastAutoTable.finalY + 10;
    } else { doc.setFontSize(9); doc.text('Sin comisiones pendientes.', 14, y+6); y += 16; }
    if(y>250){ doc.addPage(); y = 20; }
    doc.setFontSize(12); doc.setTextColor(61,107,82); doc.text(`Ya pagadas (${pagadas.length})`, 14, y); doc.setTextColor(0,0,0); y += 4;
    if(pagadas.length){
      doc.autoTable({ startY: y, head: [['Folio','Cliente','Aseguradora','N° póliza','Fecha venta','Comisión']], body: pagadas.map(filaVenta), styles:{fontSize:8} });
    } else { doc.setFontSize(9); doc.text('Sin comisiones pagadas todavía.', 14, y+6); }
    doc.save(`estado-cuenta-${ase.nombre.replace(/\s+/g,'-')}.pdf`);
  });
  document.querySelectorAll('[data-recibo-pago]').forEach(b=> b.onclick = () => {
    const v = state.ventas.find(v=>v.id===b.dataset.reciboPago);
    if(!v) return;
    const cli = state.clientes.find(c=>c.id===v.clienteId);
    const ase = state.asesores.find(a=>a.id===v.asesorId);
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(14); doc.text('Recibo de pago de comisión', 14, 20);
    doc.setFontSize(11);
    doc.text(`Asesor: ${ase?ase.nombre:'—'}`, 14, 34);
    doc.text(`Folio de venta: ${folioV(v.folio)}`, 14, 42);
    doc.text(`Cliente: ${cli?cli.nombre:'—'}`, 14, 50);
    doc.text(`Producto: ${prodLabel(v.tipoProducto)}`, 14, 58);
    doc.text(`Aseguradora: ${v.aseguradora||'—'}`, 14, 66);
    doc.text(`N° de póliza: ${v.numeroPoliza||'—'}`, 14, 74);
    doc.text(`Monto pagado: ${fmtMonedaVal(comisionAsesor(v), v.moneda)}`, 14, 82);
    doc.text(`Fecha de pago: ${fmtDate(v.fechaPagoComision)}`, 14, 90);
    doc.save(`recibo-pago-${folioV(v.folio)}.pdf`);
  });
  document.querySelectorAll('[data-wa-aviso-pago]').forEach(b=> b.onclick = () => {
    const v = state.ventas.find(v=>v.id===b.dataset.waAvisoPago);
    if(!v) return;
    const ase = state.asesores.find(a=>a.id===v.asesorId);
    if(!ase || !ase.telefono) return;
    const mensaje = `Hola ${ase.nombre}, te confirmo el pago de tu comisión por la venta ${folioV(v.folio)} (${prodLabel(v.tipoProducto)}), por un monto de ${fmtMonedaVal(comisionAsesor(v), v.moneda)}. ¡Gracias por tu trabajo!`;
    window.open(linkWhatsApp(ase.telefono, mensaje), '_blank');
  });
  const e1 = document.getElementById('fComEstado'); if(e1) e1.onchange = e=>{ filtroComEstado=e.target.value; filtroComPagina=1; render(); };
  const e2 = document.getElementById('fComAsesor'); if(e2) e2.onchange = e=>{ filtroComAsesor=e.target.value; filtroComPagina=1; render(); };
  const e3 = document.getElementById('fComMes'); if(e3) e3.onchange = e=>{ filtroComMes=e.target.value; filtroComPagina=1; render(); };
  const e4 = document.getElementById('fComAnio'); if(e4) e4.onchange = e=>{ filtroComAnio=e.target.value; filtroComPagina=1; render(); };
  document.querySelectorAll('[data-orden-com-campo]').forEach(th=> th.onclick = () => {
    const campo = th.dataset.ordenComCampo;
    if(filtroComOrdenCampo===campo) filtroComOrdenDir = filtroComOrdenDir==='asc' ? 'desc' : 'asc';
    else { filtroComOrdenCampo = campo; filtroComOrdenDir = 'asc'; }
    render();
  });
  const btnPagAnt = document.getElementById('btnComPagAnterior'); if(btnPagAnt) btnPagAnt.onclick = () => { filtroComPagina = Math.max(1, filtroComPagina-1); render(); };
  const btnPagSig = document.getElementById('btnComPagSiguiente'); if(btnPagSig) btnPagSig.onclick = () => { filtroComPagina = filtroComPagina+1; render(); };
  document.querySelectorAll('[data-mark-pagada]').forEach(b=> b.onclick = ()=>{ setEstadoComision(b.dataset.markPagada,'pagada'); });
  document.querySelectorAll('[data-mark-pendiente]').forEach(b=> b.onclick = ()=>{ setEstadoComision(b.dataset.markPendiente,'pendiente'); });
}
function setEstadoComision(id, estado){
  const v = state.ventas.find(v=>v.id===id);
  if(v){ v.estadoComision = estado; v.fechaPagoComision = estado==='pagada' ? todayISO() : ''; registrarAuditoria('editar', 'venta', v.id, `Comisión del asesor ${descVentaAud(v)}: ${estado==='pagada'?'marcada pagada':'marcada pendiente'}`); save(); render(); }
}


