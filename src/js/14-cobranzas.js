// ================= COBRANZAS =================
let filtroCobranzaDias = 'todas', filtroCobranzaTexto = '', filtroCobranzaNivel = 'todos';
function ventaConCuota(v){ return v.formaPago==='cupones' || v.formaPago==='debito_automatico'; }
// Cuotas del cronograma que ya vencieron y no están marcadas como pagadas (igual que el correo de alertas).
// Si la venta no tiene cronograma con cuotas pendientes, se usa "Próxima cuota" como antes.
function cuotasVencidasCronograma(v){
  const cron = Array.isArray(v.cronogramaCuotas) ? v.cronogramaCuotas : [];
  const hoy = todayISO();
  return cron.filter(q=> q && !q.pagada && q.fecha && q.fecha < hoy).sort((a,b)=> a.fecha.localeCompare(b.fecha));
}
function usaCronograma(v){ return Array.isArray(v.cronogramaCuotas) && v.cronogramaCuotas.some(q=> q && !q.pagada && q.fecha); }
function fechaCuotaAtrasada(v){
  if(usaCronograma(v)){ const venc = cuotasVencidasCronograma(v); return venc.length ? venc[0].fecha : ''; }
  return v.proximaCuotaFecha || '';
}
function montoCuotasAtrasadas(v){
  const venc = usaCronograma(v) ? cuotasVencidasCronograma(v) : [];
  if(venc.length) return venc.reduce((s,q)=> s + (Number(q.monto)||0), 0);
  return v.primaBruta ? Number(v.primaBruta)/(v.cantidadCuotas||1) : 0;
}
function diasAtrasoVenta(v){ const f = fechaCuotaAtrasada(v); return f ? Math.max(0, -daysUntil(f)) : 0; }
function estaAtrasada(v){
  if(!ventaConCuota(v)) return false;
  if(v.cuotasAlDia===false) return true;
  if(usaCronograma(v)) return cuotasVencidasCronograma(v).length > 0;
  if(v.proximaCuotaFecha && daysUntil(v.proximaCuotaFecha) < 0) return true;
  return false;
}
function mensajeCobranza(v, cli){
  return `Estimado(a) ${cli?cli.nombre:'cliente'},\n\nLe recordamos que tiene una cuota pendiente de pago de su póliza ${v.numeroPoliza||''} (${prodLabel(v.tipoProducto)}${v.aseguradora?' - '+v.aseguradora:''}), vencida hace ${diasAtrasoVenta(v)} día(s).\n\nPor favor regularice a la brevedad para evitar la pérdida de cobertura.\n\nQuedamos atentos.`;
}
function viewCobranzas(){
  let atrasadas = misVentas(state.ventas).filter(v=> ventaSeguroActiva(v) && estaAtrasada(v) && clientePasaNivel(v.clienteId, filtroCobranzaNivel));
  if(filtroCobranzaTexto){
    const texto = filtroCobranzaTexto.toLowerCase();
    atrasadas = atrasadas.filter(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      return cli && cli.nombre && cli.nombre.toLowerCase().includes(texto);
    });
  }
  const bucket7 = atrasadas.filter(v=> diasAtrasoVenta(v) >= 7 && diasAtrasoVenta(v) < 15);
  const bucket15 = atrasadas.filter(v=> diasAtrasoVenta(v) >= 15 && diasAtrasoVenta(v) < 30);
  const bucket30 = atrasadas.filter(v=> diasAtrasoVenta(v) >= 30);
  const bucketMenos7 = atrasadas.filter(v=> diasAtrasoVenta(v) < 7);
  let rows = atrasadas;
  if(filtroCobranzaDias==='7') rows = bucket7;
  else if(filtroCobranzaDias==='15') rows = bucket15;
  else if(filtroCobranzaDias==='30') rows = bucket30;
  else if(filtroCobranzaDias==='menos7') rows = bucketMenos7;
  rows = rows.slice().sort((a,b)=> diasAtrasoVenta(b)-diasAtrasoVenta(a));
  const totalMontoPEN = rows.filter(v=>v.moneda!=='USD').reduce((s,v)=> s + montoCuotasAtrasadas(v), 0);
  const totalMontoUSD = rows.filter(v=>v.moneda==='USD').reduce((s,v)=> s + montoCuotasAtrasadas(v), 0);

  return `
    <div class="page-head"><div><h1>Cobranzas</h1><p>Cuotas atrasadas de tus clientes, para hacer seguimiento y recuperar cartera.</p></div><div style="display:flex;gap:8px;">${puedeDescargar() ? '<button class="btn" id="btnExportCobranzaPDF">Descargar PDF</button><button class="btn" id="btnExportCobranza">Exportar a Excel</button>' : ''}<button class="btn btn-primary" id="btnEnviarRecordatoriosMasivo">📲 Enviar recordatorios (todos)</button></div></div>
    <div class="grid" style="grid-template-columns:1fr 1fr 1fr 1fr;gap:16px;margin-bottom:16px;">
      <div class="card stat-card" style="background:#8A6D3B;color:#fff;padding:16px;cursor:pointer;" data-bucket="menos7">
        <div class="label" style="color:rgba(255,255,255,0.85);">Atrasadas (&lt; 7 días)</div>
        <div class="value num" style="color:#fff;">${bucketMenos7.length}</div>
      </div>
      <div class="card stat-card" style="background:#B8823D;color:#fff;padding:16px;cursor:pointer;" data-bucket="7">
        <div class="label" style="color:rgba(255,255,255,0.85);">7 – 14 días</div>
        <div class="value num" style="color:#fff;">${bucket7.length}</div>
      </div>
      <div class="card stat-card" style="background:#B8483A;color:#fff;padding:16px;cursor:pointer;" data-bucket="15">
        <div class="label" style="color:rgba(255,255,255,0.85);">15 – 29 días</div>
        <div class="value num" style="color:#fff;">${bucket15.length}</div>
      </div>
      <div class="card stat-card" style="background:#7A4B42;color:#fff;padding:16px;cursor:pointer;" data-bucket="30">
        <div class="label" style="color:rgba(255,255,255,0.85);">30+ días</div>
        <div class="value num" style="color:#fff;">${bucket30.length}</div>
      </div>
    </div>
    <div class="toolbar">
      <select id="fCobranzaDias">
        <option value="todas" ${filtroCobranzaDias==='todas'?'selected':''}>Todas las atrasadas</option>
        <option value="menos7" ${filtroCobranzaDias==='menos7'?'selected':''}>Menos de 7 días</option>
        <option value="7" ${filtroCobranzaDias==='7'?'selected':''}>7 a 14 días</option>
        <option value="15" ${filtroCobranzaDias==='15'?'selected':''}>15 a 29 días</option>
        <option value="30" ${filtroCobranzaDias==='30'?'selected':''}>30 días o más</option>
      </select>
      ${selectNivelCliente('fCobranzaNivel', filtroCobranzaNivel)}
      <input type="text" id="fCobranzaTexto" placeholder="Buscar por cliente" value="${filtroCobranzaTexto}" style="min-width:200px;">
    </div>
    <div class="card" style="padding:10px 16px;margin-bottom:16px;font-size:13px;">Monto aproximado en cobranza (cuota pendiente): <b class="num">${fmtMoney(totalMontoPEN)}</b> · <b class="num">${fmtUSD(totalMontoUSD)}</b> — ${rows.length} póliza(s)</div>
    <div class="card" style="padding:0;">
      <table>
        <thead><tr><th>Cliente</th><th>Celular</th><th>N° póliza</th><th>Aseguradora</th><th>Producto</th><th>Cuota vencida</th><th>Días de atraso</th><th></th></tr></thead>
        <tbody>
          ${rows.length===0 ? `<tr class="empty-row"><td colspan="8">No hay cuotas atrasadas en este filtro — ¡cartera al día!</td></tr>` : rows.map(v=>{
            const cli = state.clientes.find(c=>c.id===v.clienteId);
            const dias = diasAtrasoVenta(v);
            const colorPill = dias>=30 ? 'pill-red' : dias>=15 ? 'pill-gold' : 'pill-gray';
            return `<tr>
              <td>${cli?cli.nombre:'—'}${cli?` ${pillNivelCliente(cli.id)}`:''}</td>
              <td>${cli?(cli.celular1||cli.telefono||'—'):'—'}</td>
              <td>${v.numeroPoliza||'—'}</td>
              <td>${v.aseguradora||'—'}</td>
              <td>${prodLabel(v.tipoProducto)}</td>
              <td>${fechaCuotaAtrasada(v)?fmtDate(fechaCuotaAtrasada(v)):'—'}${cuotasVencidasCronograma(v).length>1?` <span class="hint">(${cuotasVencidasCronograma(v).length} cuotas)</span>`:''}</td>
              <td><span class="pill ${colorPill}">${dias} días</span></td>
              <td><button class="btn btn-ghost btn-sm" data-edit-venta="${v.id}">Editar</button>${(cli&&(cli.celular1||cli.telefono))?`<button class="btn btn-sm" data-wa-cobranza="${v.id}" style="margin-left:6px;">📲 Cobranza</button>`:''}<button class="btn btn-ghost btn-sm" data-gestion-venta="${v.id}" data-gestion-area="Cobranzas" style="margin-left:6px;" title="Registrar una gestión de cobranza en la bitácora">+ Gestión</button>${ultimaGestionHTML(v.id)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}
function wireCobranzas(){
  document.querySelectorAll('[data-gestion-venta]').forEach(b=> b.onclick = () => { const v = state.ventas.find(x=>x.id===b.dataset.gestionVenta); if(!v) return;
    abrirFormGestion(null, { clienteId: v.clienteId, ventaId: v.id, aseguradora: v.aseguradora||'', numeroPoliza: v.numeroPoliza||'', tipoSeguro: v.tipoProducto||'', area: b.dataset.gestionArea||'Cobranzas' }); });
  document.querySelectorAll('[data-bucket]').forEach(el=> el.onclick = () => { filtroCobranzaDias = el.dataset.bucket; render(); });
  const fd = document.getElementById('fCobranzaDias'); if(fd) fd.onchange = e=>{ filtroCobranzaDias=e.target.value; render(); };
  const fNivC = document.getElementById('fCobranzaNivel'); if(fNivC) fNivC.onchange = e=>{ filtroCobranzaNivel=e.target.value; render(); };
  const ft = document.getElementById('fCobranzaTexto'); if(ft) ft.oninput = e=>{ filtroCobranzaTexto=e.target.value; renderDiferido('cobranzas'); };
  document.querySelectorAll('[data-edit-venta]').forEach(b=> b.onclick = () => { editing={type:'venta', id:b.dataset.editVenta}; render(); });
  document.querySelectorAll('[data-wa-cobranza]').forEach(b=> b.onclick = () => {
    const v = state.ventas.find(v=>v.id===b.dataset.waCobranza);
    if(!v) return;
    const cli = state.clientes.find(c=>c.id===v.clienteId);
    window.open(linkWhatsApp(cli?(cli.celular1||cli.telefono||''):'', mensajeCobranza(v, cli)), '_blank');
    registrarGestionRapida({ ventaId: v.id, area:'Cobranzas', accion:'WhatsApp de cobranza enviado', resultado:'Recordatorio de cuota pendiente' }); save(); render();
  });
  const btnMasivo = document.getElementById('btnEnviarRecordatoriosMasivo'); if(btnMasivo) btnMasivo.onclick = () => {
    let atrasadasM = misVentas(state.ventas).filter(v=> ventaSeguroActiva(v) && estaAtrasada(v) && clientePasaNivel(v.clienteId, filtroCobranzaNivel));
    if(filtroCobranzaTexto){
      const texto = filtroCobranzaTexto.toLowerCase();
      atrasadasM = atrasadasM.filter(v=>{ const cli = state.clientes.find(c=>c.id===v.clienteId); return cli && cli.nombre && cli.nombre.toLowerCase().includes(texto); });
    }
    if(filtroCobranzaDias==='7') atrasadasM = atrasadasM.filter(v=> diasAtrasoVenta(v)>=7 && diasAtrasoVenta(v)<15);
    else if(filtroCobranzaDias==='15') atrasadasM = atrasadasM.filter(v=> diasAtrasoVenta(v)>=15 && diasAtrasoVenta(v)<30);
    else if(filtroCobranzaDias==='30') atrasadasM = atrasadasM.filter(v=> diasAtrasoVenta(v)>=30);
    else if(filtroCobranzaDias==='menos7') atrasadasM = atrasadasM.filter(v=> diasAtrasoVenta(v)<7);
    atrasadasM = atrasadasM.slice().sort((a,b)=> diasAtrasoVenta(b)-diasAtrasoVenta(a));
    const lista = atrasadasM.map(v=>{ const cli = state.clientes.find(c=>c.id===v.clienteId); return { venta:v, cliente:cli, telefono: cli?(cli.celular1||cli.telefono||''):'' }; }).filter(x=>x.telefono);
    abrirEnvioMasivoCobranza(lista);
  };
  const btnEx = document.getElementById('btnExportCobranza'); if(btnEx) btnEx.onclick = () => {
    const atrasadas = misVentas(state.ventas).filter(v=> ventaSeguroActiva(v) && estaAtrasada(v)).sort((a,b)=> diasAtrasoVenta(b)-diasAtrasoVenta(a));
    const headers = ['Cliente','Celular','N° póliza','Aseguradora','Producto','Cuota vencida','Días de atraso'];
    const rows = atrasadas.map(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      return [cli?cli.nombre:'', cli?(cli.celular1||cli.telefono||''):'', v.numeroPoliza||'', v.aseguradora||'', prodLabel(v.tipoProducto), fechaCuotaAtrasada(v), diasAtrasoVenta(v)];
    });
    exportExcel('cobranzas-pendientes.xlsx', headers, rows);
  };
  const btnPdf = document.getElementById('btnExportCobranzaPDF'); if(btnPdf) btnPdf.onclick = () => {
    const atrasadas = misVentas(state.ventas).filter(v=> ventaSeguroActiva(v) && estaAtrasada(v)).sort((a,b)=> diasAtrasoVenta(b)-diasAtrasoVenta(a));
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(14); doc.text('Reporte de cobranzas pendientes', 14, 16);
    doc.setFontSize(10); doc.text(`Generado el ${fmtDate(todayISO())}`, 14, 23);
    const body = atrasadas.map(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      return [cli?cli.nombre:'—', cli?(cli.celular1||cli.telefono||'—'):'—', v.numeroPoliza||'—', v.aseguradora||'—', String(diasAtrasoVenta(v))+' días'];
    });
    doc.autoTable({ startY: 28, head: [['Cliente','Celular','N° póliza','Aseguradora','Días atraso']], body });
    doc.save('cobranzas-pendientes.pdf');
  };
}

