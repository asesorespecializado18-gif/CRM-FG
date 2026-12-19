// ================= RECUPERACIÓN DE CARTERA =================
const MOTIVOS_ANULACION = {
  falta_pago: 'Falta de pago / no venta',
  cambio_aseguradora: 'Cliente se fue a otra aseguradora',
  bien_vendido: 'Cliente vendió el bien / ya no aplica',
  otro: 'Otro',
};
const ETAPAS_RECUPERACION = {
  sin_contactar: { label: 'Sin contactar', pill: 'pill-gray' },
  contactado: { label: 'Contactado', pill: 'pill-gold' },
  en_negociacion: { label: 'En negociación', pill: 'pill-gold' },
  recuperada: { label: 'Recuperada', pill: 'pill-green' },
  perdida: { label: 'Perdida definitivamente', pill: 'pill-red' },
};
function motivoAnulacionLabel(v){
  if(!v.motivoAnulacion) return '—';
  if(v.motivoAnulacion==='otro') return v.otroMotivoAnulacion ? `Otro: ${v.otroMotivoAnulacion}` : 'Otro';
  return MOTIVOS_ANULACION[v.motivoAnulacion] || '—';
}
function viewCarteraRecuperacion(){
  let rows = misVentas(state.ventas).filter(v=> v.estadoVenta==='anulada');

  if(filtroCarteraEtapa!=='todas') rows = rows.filter(v=> (v.etapaRecuperacion||'sin_contactar')===filtroCarteraEtapa);
  if(filtroCarteraMotivo!=='todos') rows = rows.filter(v=> v.motivoAnulacion===filtroCarteraMotivo);
  if(filtroCarteraTexto){
    const texto = filtroCarteraTexto.toLowerCase();
    rows = rows.filter(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      return (cli && cli.nombre && cli.nombre.toLowerCase().includes(texto)) || (v.numeroPoliza||'').toLowerCase().includes(texto);
    });
  }
  rows.sort((a,b)=> (b.fechaAnulacion||'').localeCompare(a.fechaAnulacion||''));

  const totalAnuladas = misVentas(state.ventas).filter(v=> v.estadoVenta==='anulada').length;
  const totalSinContactar = misVentas(state.ventas).filter(v=> v.estadoVenta==='anulada' && (v.etapaRecuperacion||'sin_contactar')==='sin_contactar').length;
  const totalEnGestion = misVentas(state.ventas).filter(v=> v.estadoVenta==='anulada' && ['contactado','en_negociacion'].includes(v.etapaRecuperacion)).length;
  const totalRecuperadas = misVentas(state.ventas).filter(v=> v.estadoVenta==='anulada' && v.etapaRecuperacion==='recuperada').length;

  return `
    <div class="page-head"><div><h1>Recuperación de Cartera</h1><p>Pólizas anuladas por falta de pago u otro motivo — para hacer seguimiento y recuperar al cliente.</p></div></div>
    <div class="grid" style="grid-template-columns:1fr 1fr 1fr 1fr;gap:16px;margin-bottom:16px;">
      <div class="card stat-card" style="background:#4A5D7A;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Total anuladas</div>
        <div class="value num" style="color:#fff;">${totalAnuladas}</div>
      </div>
      <div class="card stat-card" style="background:#B8823D;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Sin contactar</div>
        <div class="value num" style="color:#fff;">${totalSinContactar}</div>
      </div>
      <div class="card stat-card" style="background:#8A6D3B;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">En gestión</div>
        <div class="value num" style="color:#fff;">${totalEnGestion}</div>
      </div>
      <div class="card stat-card" style="background:#3C7A5A;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Recuperadas</div>
        <div class="value num" style="color:#fff;">${totalRecuperadas}</div>
      </div>
    </div>
    <div class="toolbar">
      <input type="text" id="fCarteraTexto" placeholder="🔎 Buscar por cliente, N° de póliza, placa o DNI/RUC" value="${filtroCarteraTexto}" style="min-width:240px;">
      <select id="fCarteraEtapa">
        <option value="todas" ${filtroCarteraEtapa==='todas'?'selected':''}>Todas las etapas</option>
        ${Object.entries(ETAPAS_RECUPERACION).map(([k,e])=>`<option value="${k}" ${filtroCarteraEtapa===k?'selected':''}>${e.label}</option>`).join('')}
      </select>
      <select id="fCarteraMotivo">
        <option value="todos" ${filtroCarteraMotivo==='todos'?'selected':''}>Todos los motivos</option>
        ${Object.entries(MOTIVOS_ANULACION).map(([k,label])=>`<option value="${k}" ${filtroCarteraMotivo===k?'selected':''}>${label}</option>`).join('')}
      </select>
    </div>
    <div class="hint" style="margin-bottom:8px;">${rows.length} póliza(s) anulada(s) que coinciden con el filtro.</div>
    <div class="card" style="padding:0;">
      <table>
        <thead><tr><th>N° póliza</th><th>Cliente</th><th>Aseguradora</th><th>Producto</th><th>Fecha anulación</th><th>Motivo</th><th>Etapa</th><th></th></tr></thead>
        <tbody>
          ${rows.length===0 ? `<tr class="empty-row"><td colspan="8">No hay pólizas anuladas que coincidan con el filtro.</td></tr>` : rows.map(v=>{
            const cli = state.clientes.find(c=>c.id===v.clienteId);
            const etapa = ETAPAS_RECUPERACION[v.etapaRecuperacion||'sin_contactar'];
            return `<tr>
              <td class="folio">${v.numeroPoliza||folioV(v.folio)}</td>
              <td>${cli?cli.nombre:'—'}</td>
              <td>${v.aseguradora||'—'}</td>
              <td>${prodLabel(v.tipoProducto)}</td>
              <td>${v.fechaAnulacion?fmtDate(v.fechaAnulacion):'—'}</td>
              <td>${motivoAnulacionLabel(v)}</td>
              <td><span class="pill ${etapa.pill}">${etapa.label}</span></td>
              <td style="white-space:nowrap;">
                <button class="btn btn-ghost btn-sm" data-edit-venta="${v.id}">Editar</button>
                ${cli && (cli.celular1||cli.telefono) ? `<button class="btn btn-ghost btn-sm" data-wa-cartera="${v.id}" style="margin-left:6px;">📲 Contactar</button>` : ''}
                <button class="btn btn-ghost btn-sm" data-gestion-venta="${v.id}" data-gestion-area="Recuperación" style="margin-left:6px;" title="Registrar una gestión de recuperación en la bitácora">+ Gestión</button>${ultimaGestionHTML(v.id)}
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}
function wireCarteraRecuperacion(){
  document.querySelectorAll('[data-gestion-venta]').forEach(b=> b.onclick = () => { const v = state.ventas.find(x=>x.id===b.dataset.gestionVenta); if(!v) return;
    abrirFormGestion(null, { clienteId: v.clienteId, ventaId: v.id, aseguradora: v.aseguradora||'', numeroPoliza: v.numeroPoliza||'', tipoSeguro: v.tipoProducto||'', area: b.dataset.gestionArea||'Cobranzas' }); });
  document.querySelectorAll('[data-edit-venta]').forEach(b=> b.onclick = () => { editing={type:'venta', id:b.dataset.editVenta}; render(); });
  const fTexto = document.getElementById('fCarteraTexto'); if(fTexto) fTexto.oninput = e=>{ filtroCarteraTexto=e.target.value; renderDiferido('cartera'); };
  const fEtapa = document.getElementById('fCarteraEtapa'); if(fEtapa) fEtapa.onchange = e=>{ filtroCarteraEtapa=e.target.value; render(); };
  const fMotivo = document.getElementById('fCarteraMotivo'); if(fMotivo) fMotivo.onchange = e=>{ filtroCarteraMotivo=e.target.value; render(); };
  document.querySelectorAll('[data-wa-cartera]').forEach(b=> b.onclick = () => {
    const v = state.ventas.find(x=>x.id===b.dataset.waCartera);
    if(!v) return;
    const cli = state.clientes.find(c=>c.id===v.clienteId);
    if(!cli) return;
    const tel = cli.celular1||cli.telefono;
    if(!tel) return;
    window.open(linkWhatsApp(tel, `Hola ${cli.nombre}, le escribo de parte de FG Seguros. Notamos que su póliza${v.numeroPoliza?` N° ${v.numeroPoliza}`:''} quedó anulada, y nos gustaría ayudarle a reactivarla o encontrar una mejor opción. ¿Tiene un momento para conversar?`), '_blank');
    registrarGestionRapida({ ventaId: v.id, area:'Recuperación', accion:'WhatsApp de recuperación enviado', resultado:'Contacto para reactivar la póliza anulada' }); save(); render();
  });
}

