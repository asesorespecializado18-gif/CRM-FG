// ================= PIPELINE DE PROSPECTOS =================
let filtroPipelineTelefono = 'todos', filtroPipelineBusqueda = '', pipelineVerDescartados = false;
function ultimoContactoCliente(c){
  const inter = contactosDeCliente(c);
  if(inter.length===0) return null;
  return inter[inter.length-1].fecha.slice(0,10);
}
function ultimaNotaCliente(c){
  const inter = contactosDeCliente(c);
  if(inter.length===0) return null;
  const ultima = inter[inter.length-1];
  return ultima.nota || null;
}
function origenLabel(id){ return (ORIGENES_PROSPECTO.find(o=>o.id===id)||{}).label || ''; }
function diasSinContacto(c){
  const ultimo = ultimoContactoCliente(c);
  if(!ultimo) return null;
  return Math.max(0, daysUntil(ultimo)*-1);
}
function viewPipeline(){
  const misClientesPipeline = state.clientes.filter(c=>clientePerteneceAAsesor(c));
  const columnas = ESTADOS_CONTACTO.filter(e=>e.id!=='no_interesado');
  const inicioSemana = new Date(); inicioSemana.setDate(inicioSemana.getDate() - inicioSemana.getDay());
  const inicioSemanaISO = inicioSemana.toISOString().slice(0,10);
  const contactadosEstaSemana = new Set();
  misClientesPipeline.forEach(c=> contactosDeCliente(c).forEach(i=>{ if(i.fecha.slice(0,10)>=inicioSemanaISO) contactadosEstaSemana.add(c.id); }));
  const metaSemanal = state.metaContactosSemanal || 20;
  const esteMes = todayISO().slice(0,7);
  const convertidosEsteMes = misClientesPipeline.filter(c=> c.estadoContacto==='cliente' && (c.fechaCambioEstado||'').slice(0,7)===esteMes).length;
  const descartados = misClientesPipeline.filter(c=>c.estadoContacto==='no_interesado');
  const normTxt = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');

  if(pipelineVerDescartados){
    let lista = descartados;
    if(filtroPipelineBusqueda) lista = lista.filter(c=>normTxt(c.nombre).includes(normTxt(filtroPipelineBusqueda)));
    return `
    <div class="page-head"><div><h1>Gestión Comercial — Descartados</h1><p>Prospectos marcados como "No interesado". Puedes reactivarlos si cambian de opinión.</p></div><button class="btn" id="btnVolverTablero">← Volver al tablero</button></div>
    <div class="toolbar"><input type="text" id="fPipelineBusqueda" placeholder="Buscar por nombre" value="${filtroPipelineBusqueda}" style="min-width:220px;"></div>
    <div class="card" style="padding:0;">
      <table>
        <thead><tr><th>Nombre</th><th>Teléfono</th><th>Origen</th><th>Última nota</th><th></th></tr></thead>
        <tbody>
          ${lista.length===0 ? `<tr class="empty-row"><td colspan="5">No hay prospectos descartados.</td></tr>` : lista.map(c=>{
            const nota = ultimaNotaCliente(c);
            return `<tr><td><a href="#" data-ficha-cliente="${c.id}" style="color:var(--primary);">${c.nombre}</a></td><td>${c.celular1||c.telefono||'—'}</td><td>${origenLabel(c.origenProspecto)||'—'}</td><td class="hint">${nota||'—'}</td><td><button class="btn btn-sm" data-reactivar-prospecto="${c.id}">Reactivar</button></td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
  }

  return `
    <div class="page-head"><div><h1>Gestión Comercial</h1><p>Vista tipo tablero de tus clientes según su etapa comercial. Usa "Mover" para cambiarlos de columna.</p></div>${puedeDescargar() ? '<button class="btn" id="btnExportPipeline">Exportar a Excel</button>' : ''}</div>
    <div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:16px;margin-bottom:16px;">
      <div class="card stat-card" style="background:#4A5D7A;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Contactados esta semana</div>
        <div class="value num" style="color:#fff;">${contactadosEstaSemana.size} / ${metaSemanal}</div>
        <div style="background:rgba(255,255,255,0.25);height:6px;border-radius:3px;margin-top:6px;"><div style="background:#fff;height:6px;border-radius:3px;width:${Math.min(100,(contactadosEstaSemana.size/metaSemanal*100))}%;"></div></div>
        <a href="#" id="btnEditarMetaSemanal" style="font-size:11px;color:rgba(255,255,255,0.85);">cambiar meta</a>
      </div>
      <div class="card stat-card" style="background:#3D6B52;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Convertidos a cliente este mes</div>
        <div class="value num" style="color:#fff;">${convertidosEsteMes}</div>
      </div>
      <div class="card" style="padding:16px;">
        <div class="label">Filtro de contacto</div>
        <select id="fPipelineTelefono" style="width:100%;margin-top:6px;">
          <option value="todos" ${filtroPipelineTelefono==='todos'?'selected':''}>Todos</option>
          <option value="con_telefono" ${filtroPipelineTelefono==='con_telefono'?'selected':''}>Solo con teléfono</option>
          <option value="sin_telefono" ${filtroPipelineTelefono==='sin_telefono'?'selected':''}>Solo sin teléfono</option>
        </select>
      </div>
    </div>
    <div class="toolbar">
      <input type="text" id="fPipelineBusqueda" placeholder="🔎 Buscar prospecto por nombre" value="${filtroPipelineBusqueda}" style="min-width:240px;">
      <a href="#" id="btnVerDescartados" style="font-size:13px;color:var(--ink-faint);white-space:nowrap;">Ver descartados (${descartados.length})</a>
    </div>
    <div style="display:flex;gap:14px;overflow-x:auto;padding-bottom:10px;">
      ${columnas.map(col=>{
        let clientesCol = misClientesPipeline.filter(c=> (c.estadoContacto||'nuevo')===col.id);
        if(filtroPipelineTelefono==='con_telefono') clientesCol = clientesCol.filter(c=>c.celular1||c.telefono);
        else if(filtroPipelineTelefono==='sin_telefono') clientesCol = clientesCol.filter(c=>!(c.celular1||c.telefono));
        if(filtroPipelineBusqueda) clientesCol = clientesCol.filter(c=>normTxt(c.nombre).includes(normTxt(filtroPipelineBusqueda)));
        clientesCol = clientesCol.slice().sort((a,b)=>{
          const da = diasSinContacto(a), db = diasSinContacto(b);
          if(da===null && db===null) return 0;
          if(da===null) return -1;
          if(db===null) return 1;
          return db-da;
        });
        return `<div style="min-width:260px;flex:0 0 260px;">
          <div class="card" style="background:var(--primary-soft);padding:10px 12px;margin-bottom:8px;">
            <div style="font-weight:600;font-size:13.5px;">${col.label}</div>
            <div class="hint">${clientesCol.length} cliente(s)</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${clientesCol.length===0 ? `<div class="hint" style="padding:8px;">Vacío</div>` : clientesCol.map(c=>{
              const tel = c.celular1||c.telefono;
              const dias = diasSinContacto(c);
              const diasTexto = dias===null ? 'Sin contacto registrado' : dias===0 ? 'Contactado hoy' : `Sin contactar hace ${dias} día(s)`;
              const diasColor = dias===null || dias>=15 ? 'var(--danger)' : dias>=7 ? '#B8823D' : 'var(--ink-faint)';
              const nota = ultimaNotaCliente(c);
              const origen = origenLabel(c.origenProspecto);
              let seguimientoBadge = '';
              if(c.proximoContactoFecha){
                const dProx = daysUntil(c.proximoContactoFecha);
                if(dProx<0) seguimientoBadge = `<span class="pill pill-red" style="margin-bottom:6px;display:inline-block;">⏰ Atrasado ${-dProx}d</span>`;
                else if(dProx===0) seguimientoBadge = `<span class="pill pill-gold" style="margin-bottom:6px;display:inline-block;">⏰ Contactar hoy</span>`;
                else seguimientoBadge = `<span class="pill pill-gray" style="margin-bottom:6px;display:inline-block;">⏰ ${fmtDate(c.proximoContactoFecha)}</span>`;
              }
              return `
              <div class="card" style="padding:10px 12px;">
                <div style="font-weight:600;font-size:13px;"><a href="#" data-ficha-cliente="${c.id}" style="color:var(--primary);">${c.nombre}</a></div>
                <div class="hint" style="margin:4px 0;">${tel||'⚠ Sin teléfono'}</div>
                ${origen ? `<span class="pill pill-gray" style="margin-bottom:6px;display:inline-block;">${origen}</span>` : ''}
                ${seguimientoBadge}
                <div style="font-size:11px;color:${diasColor};margin-bottom:4px;">${diasTexto}</div>
                ${nota ? `<div class="hint" style="font-style:italic;margin-bottom:6px;">"${nota.length>60?nota.slice(0,60)+'…':nota}"</div>` : ''}
                <select class="pipeline-mover" data-cliente-id="${c.id}" style="width:100%;font-size:12px;padding:4px;margin-bottom:6px;">
                  ${ESTADOS_CONTACTO.map(e=>`<option value="${e.id}" ${(c.estadoContacto||'nuevo')===e.id?'selected':''}>${e.label}</option>`).join('')}
                </select>
                ${tel ? `<button class="btn btn-sm" data-wa-pipeline="${c.id}" style="width:100%;">📲 WhatsApp</button>` : ''}
              </div>`;
            }).join('')}
          </div>
        </div>`;
      }).join('')}
    </div>
  `;
}
function wirePipeline(){
  document.querySelectorAll('[data-ficha-cliente]').forEach(a=> a.onclick = (e)=>{ e.preventDefault(); fichaClienteId=a.dataset.fichaCliente; tab='clientes'; render(); });
  const ft = document.getElementById('fPipelineTelefono'); if(ft) ft.onchange = e=>{ filtroPipelineTelefono=e.target.value; render(); };
  const fb = document.getElementById('fPipelineBusqueda'); if(fb) fb.oninput = e=>{ filtroPipelineBusqueda=e.target.value; renderDiferido('pipeline'); };
  const btnVerDesc = document.getElementById('btnVerDescartados'); if(btnVerDesc) btnVerDesc.onclick = (e)=>{ e.preventDefault(); pipelineVerDescartados=true; filtroPipelineBusqueda=''; render(); };
  const btnVolver = document.getElementById('btnVolverTablero'); if(btnVolver) btnVolver.onclick = ()=>{ pipelineVerDescartados=false; filtroPipelineBusqueda=''; render(); };
  document.querySelectorAll('[data-reactivar-prospecto]').forEach(b=> b.onclick = () => {
    const c = state.clientes.find(c=>c.id===b.dataset.reactivarProspecto);
    if(!c) return;
    c.estadoContacto = 'nuevo';
    c.fechaCambioEstado = todayISO();
    save(); render();
  });
  const btnExpPipe = document.getElementById('btnExportPipeline'); if(btnExpPipe) btnExpPipe.onclick = () => {
    const headers = ['Nombre','Teléfono','Etapa','Origen','Próximo contacto','Días sin contacto','Última nota'];
    const rows = state.clientes.filter(c=>clientePerteneceAAsesor(c) && (c.estadoContacto||'nuevo')!=='no_interesado').map(c=>{
      const est = ESTADOS_CONTACTO.find(e=>e.id===(c.estadoContacto||'nuevo'));
      const dias = diasSinContacto(c);
      return [c.nombre, c.celular1||c.telefono||'', est?est.label:'', origenLabel(c.origenProspecto), c.proximoContactoFecha?fmtDate(c.proximoContactoFecha):'', dias===null?'':dias, ultimaNotaCliente(c)||''];
    });
    exportExcel('gestion-comercial.xlsx', headers, rows);
  };
  const btnMeta = document.getElementById('btnEditarMetaSemanal'); if(btnMeta) btnMeta.onclick = (e) => {
    e.preventDefault();
    const nueva = prompt('¿Cuántos contactos quieres hacer esta semana?', state.metaContactosSemanal || 20);
    if(nueva===null) return;
    const n = parseInt(nueva);
    if(n>0){ state.metaContactosSemanal = n; save(); render(); }
  };
  document.querySelectorAll('.pipeline-mover').forEach(sel=> sel.onchange = () => {
    const c = state.clientes.find(c=>c.id===sel.dataset.clienteId);
    if(!c) return;
    const estadoAnterior = c.estadoContacto||'nuevo';
    const estadoNuevo = sel.value;
    if(estadoNuevo===estadoAnterior) return;
    const nota = prompt(`Moviendo a "${c.nombre}" de "${(ESTADOS_CONTACTO.find(e=>e.id===estadoAnterior)||{}).label}" a "${(ESTADOS_CONTACTO.find(e=>e.id===estadoNuevo)||{}).label}".\n\n¿Alguna nota rápida? (opcional, deja vacío para omitir)`);
    c.estadoContacto = estadoNuevo;
    c.fechaCambioEstado = todayISO();
    // El cambio de etapa siempre queda en la bitácora, con o sin nota
    const lblEtapa = id => (ESTADOS_CONTACTO.find(e=>e.id===id)||{}).label || id;
    if(nota && nota.trim()){
      registrarGestionRapida({ clienteId: c.id, area:'Comercial', accion: `Contacto con el cliente (pasa a "${lblEtapa(estadoNuevo)}")`, resultado: nota.trim() });
    } else {
      registrarGestionRapida({ clienteId: c.id, area:'Comercial', accion: `Cambio de etapa: ${lblEtapa(estadoAnterior)} → ${lblEtapa(estadoNuevo)}`, resultado: '' });
    }
    save();
    if(estadoNuevo==='cliente' && confirm(`"${c.nombre}" pasó a la etapa "Cliente". ¿Quieres registrar su venta ahora?`)){
      editing = { type:'venta', id:null, preselectClienteId: c.id };
      render();
      return;
    }
    render();
  });
  document.querySelectorAll('[data-wa-pipeline]').forEach(b=> b.onclick = () => {
    const c = state.clientes.find(c=>c.id===b.dataset.waPipeline);
    if(!c) return;
    const tel = c.celular1||c.telefono;
    if(!tel) return;
    window.open(linkWhatsApp(tel, `Hola ${c.nombre}, le escribo de parte de FG Seguros para conversar sobre sus seguros. ¿Tiene un momento?`), '_blank');
  });
}

