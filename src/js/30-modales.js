// ================= MODALES =================
// Si un dato guardado no está en su lista desplegable (un modelo que vino de un Excel, una aseguradora que ya se quitó
// de la lista…), se agrega como opción. Así, abrir y guardar un registro sin cambios nunca borra ese dato.
function conservarOpcionesGuardadas(registro, mapa){
  if(!registro) return;
  Object.entries(mapa).forEach(([idSelect, campo])=>{
    const sel = document.getElementById(idSelect);
    const valor = registro[campo];
    if(!sel || sel.tagName!=='SELECT' || valor===undefined || valor===null || valor==='') return;
    const texto = String(valor);
    if(Array.from(sel.options).some(o=>o.value===texto)) return;
    const opt = document.createElement('option');
    opt.value = texto; opt.textContent = texto + ' (dato guardado)';
    sel.appendChild(opt);
    sel.value = texto;
  });
}
function openModal(){
  pendingPolizaPDF = undefined;
  const hostViejo = document.getElementById('modalHost'); if(hostViejo) hostViejo.remove();
  const host = document.createElement('div'); host.id = 'modalHost';
  document.getElementById('crm-app').appendChild(host);
  if(editing.type==='venta'){
    host.innerHTML = modalVenta();
    const origen = editing.id ? state.ventas.find(x=>x.id===editing.id) : editing.duplicarDesdeId ? state.ventas.find(x=>x.id===editing.duplicarDesdeId) : editing.prefill;
    conservarOpcionesGuardadas(origen, { mProducto:'tipoProducto', mAseguradora:'aseguradora', mCanal:'canalVenta', mVehMarca:'vehMarca', mVehModelo:'vehModelo', mVehUso:'vehUso', mSoatAseguradora:'soatAseguradora', mVehEntidadEndosataria:'vehEntidadEndosataria' });
  }
  else if(editing.type==='asesor') host.innerHTML = modalAsesor();
  else if(editing.type==='ejecutiva') host.innerHTML = modalEjecutiva();
  else if(editing.type==='cliente') host.innerHTML = modalCliente();
  else if(editing.type==='metas') host.innerHTML = modalMetas();
  else if(editing.type==='siniestro') { host.innerHTML = modalSiniestro(); wireModalSiniestro(); return; }
  wireModal();
}
function wireModalSiniestro(){
  document.getElementById('mSinCancel').onclick = closeModal;
  const sinClienteBuscarInput = document.getElementById('mSinClienteBuscar');
  const sinClienteHidden = document.getElementById('mSinCliente');
  const sinClienteResultados = document.getElementById('mSinClienteResultados');
  if(sinClienteBuscarInput && sinClienteHidden && sinClienteResultados){
    const clientesOrdenados = state.clientes.filter(c=>clientePerteneceAAsesor(c)).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es',{sensitivity:'base'}));
    const normalizarTxt = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const mostrarResultados = (lista) => {
      if(lista.length===0){ sinClienteResultados.innerHTML = `<div style="padding:10px 12px;font-size:13px;color:var(--ink-faint);">Sin coincidencias.</div>`; }
      else{
        sinClienteResultados.innerHTML = lista.slice(0,30).map(c=>`<div class="mSinClienteOpcion" data-id="${c.id}" style="padding:8px 12px;font-size:13.5px;cursor:pointer;border-bottom:1px solid var(--border);">${c.nombre}${c.documento?` <span style="color:var(--ink-faint);font-size:12px;">— ${c.documento}</span>`:''}</div>`).join('');
        if(lista.length>30) sinClienteResultados.innerHTML += `<div style="padding:6px 12px;font-size:11.5px;color:var(--ink-faint);">Y ${lista.length-30} más — sigue escribiendo para acotar.</div>`;
      }
      sinClienteResultados.style.display = '';
      sinClienteResultados.querySelectorAll('.mSinClienteOpcion').forEach(el=> el.onclick = () => {
        const c = state.clientes.find(x=>x.id===el.dataset.id);
        if(!c) return;
        sinClienteHidden.value = c.id;
        sinClienteBuscarInput.value = c.nombre;
        sinClienteResultados.style.display = 'none';
        llenarPolizasSiniestro('');
      });
    };
    sinClienteBuscarInput.oninput = () => {
      sinClienteHidden.value = '';
      const texto = normalizarTxt(sinClienteBuscarInput.value.trim());
      if(texto.length<1){ sinClienteResultados.style.display = 'none'; return; }
      const filtrados = clientesOrdenados.filter(c=> normalizarTxt(c.nombre).includes(texto) || (c.documento && c.documento.includes(texto)));
      mostrarResultados(filtrados);
    };
    sinClienteBuscarInput.onfocus = () => { if(sinClienteBuscarInput.value.trim().length>=1 && !sinClienteHidden.value) sinClienteBuscarInput.oninput(); };
    document.addEventListener('click', (e) => {
      if(!sinClienteResultados.contains(e.target) && e.target!==sinClienteBuscarInput) sinClienteResultados.style.display = 'none';
    });
  }
  const del = document.getElementById('mSinDelete'); if(del) del.onclick = () => {
    if(esEjecutivaSesion()){ alert('Tu perfil no puede eliminar siniestros. Pídeselo al administrador.'); return; }
    if(!confirm('¿Eliminar este siniestro? Quedará 30 días en la Papelera.')) return;
    const sinDel = state.siniestros.find(x=>x.id===editing.id);
    if(sinDel){
      moverAPapelera('siniestro', sinDel.id, {...sinDel});
      const cliSin = state.clientes.find(c=>c.id===sinDel.clienteId);
      registrarAuditoria('eliminar', 'siniestro', sinDel.id, `Siniestro${sinDel.folio?' SN-'+String(sinDel.folio).padStart(4,'0'):''} — ${cliSin?cliSin.nombre:''}`);
    }
    state.siniestros = state.siniestros.filter(x=>x.id!==editing.id);
    save(); closeModal(); render();
  };
  // Pólizas del cliente elegido; al escoger una se completan aseguradora, ramo y bien asegurado
  const original = editing.id ? (state.siniestros.find(x=>x.id===editing.id)||{}) : {};
  const selVenta = document.getElementById('mSinVenta'), polTxtWrap = document.getElementById('mSinPolizaTextoWrap');
  function llenarPolizasSiniestro(ventaId){
    const cliId = document.getElementById('mSinCliente').value;
    const ventas = state.ventas.filter(v=>v.clienteId===cliId && v.numeroPoliza).sort((a,b)=>(b.vigenciaInicio||'').localeCompare(a.vigenciaInicio||''));
    selVenta.innerHTML = `<option value="">${ventas.length ? 'Otra / no está en el CRM' : 'Sin pólizas en el CRM'}</option>` + ventas.map(v=>`<option value="${v.id}" ${v.id===ventaId?'selected':''}>${v.numeroPoliza} · ${v.aseguradora||''}${v.vehPlaca?' · '+v.vehPlaca:''} (${fmtDate(v.vigenciaInicio)} – ${fmtDate(v.vigenciaFin)})</option>`).join('');
    polTxtWrap.style.display = selVenta.value ? 'none' : '';
  }
  llenarPolizasSiniestro(original.ventaId||'');
  selVenta.onchange = () => {
    polTxtWrap.style.display = selVenta.value ? 'none' : '';
    const v = state.ventas.find(x=>x.id===selVenta.value); if(!v) return;
    const aseg = document.getElementById('mSinAseguradora'); if(!aseg.value && v.aseguradora) aseg.value = v.aseguradora;
    const ramo = document.getElementById('mSinRamo'); if(!ramo.value && RAMO_SIN_POR_PRODUCTO[v.tipoProducto]) ramo.value = RAMO_SIN_POR_PRODUCTO[v.tipoProducto];
    const bien = document.getElementById('mSinBien'); if(!bien.value && v.vehPlaca) bien.value = [v.vehPlaca, v.vehMarca, v.vehModelo].filter(Boolean).join(' ');
    pintarChecklistDocs();
  };
  // Checklist según el ramo (el elegido o el de la póliza); conserva lo marcado al cambiar de ramo
  let docsMarcados = (original.docsRecibidos||[]).slice();
  function pintarChecklistDocs(){
    const caja = document.getElementById('mSinDocsChecklist'); if(!caja) return;
    caja.querySelectorAll('input[data-doc]').forEach(chk=>{ const d = chk.dataset.doc; docsMarcados = docsMarcados.filter(x=>x!==d); if(chk.checked) docsMarcados.push(d); });
    const v = state.ventas.find(x=>x.id===selVenta.value);
    const ramo = document.getElementById('mSinRamo').value || (v && RAMO_SIN_POR_PRODUCTO[v.tipoProducto]) || 'Otro';
    const lista = docsRequeridosRamo(ramo).concat(docsMarcados.filter(d=> !docsRequeridosRamo(ramo).includes(d)));
    document.getElementById('mSinDocsRamo').textContent = `(${ramo}: marca lo que ya se entregó a la aseguradora)`;
    const escD = t => String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
    caja.innerHTML = lista.map(d=>`<label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" data-doc="${escD(d)}" ${docsMarcados.includes(d)?'checked':''}> ${escD(d)}</label>`).join('');
  }
  pintarChecklistDocs();
  document.getElementById('mSinRamo').addEventListener('change', pintarChecklistDocs);
  document.getElementById('mSinEstado').onchange = e => { document.getElementById('mSinRechazoWrap').style.display = e.target.value==='rechazado' ? '' : 'none'; };
  document.getElementById('mSinSave').onclick = () => {
    const val = id => document.getElementById(id).value.trim();
    const monto = val('mSinMonto');
    const data = {
      clienteId: val('mSinCliente'),
      ventaId: selVenta.value,
      poliza: selVenta.value ? '' : val('mSinPolizaTexto'),
      asegurado: val('mSinAsegurado'),
      numeroSiniestro: val('mSinNumero'),
      ramo: val('mSinRamo'),
      aseguradora: val('mSinAseguradora'),
      bienAsegurado: val('mSinBien'),
      causa: val('mSinCausa'),
      fechaEvento: val('mSinFecha'),
      fechaAviso: val('mSinAviso'),
      ultimoMovimiento: val('mSinUltMov'),
      estado: val('mSinEstado'),
      montoPagado: monto==='' ? null : Number(monto),
      deducible: val('mSinDeducible')==='' ? null : Number(val('mSinDeducible')),
      montoReclamado: val('mSinReclamado')==='' ? null : Number(val('mSinReclamado')),
      monedaMontos: val('mSinMoneda'),
      fechaInspeccion: val('mSinInspeccion'),
      fechaAprobacion: val('mSinAprobacion'),
      fechaPago: val('mSinPago'),
      tallerProveedor: val('mSinTaller'),
      tallerContacto: val('mSinTallerContacto'),
      procurador: val('mSinProcurador'),
      procuradorContacto: val('mSinProcuradorContacto'),
      docsRecibidos: Array.from(document.querySelectorAll('#mSinDocsChecklist input[data-doc]:checked')).map(c=>c.dataset.doc),
      motivoRechazo: val('mSinEstado')==='rechazado' ? val('mSinMotivoRechazo') : (original.motivoRechazo||''),
      documentosPendientes: val('mSinDocs'),
      notas: val('mSinNotas'),
      proximoPaso: val('mSinProximo'),
      responsable: val('mSinResponsable'),
      fechaCompromiso: val('mSinCompromiso'),
      comentarioGestion: val('mSinComentario'),
      rechazoEvitable: val('mSinEvitable'),
      rechazoPrevencion: val('mSinPrevencion'),
    };
    if(!data.clienteId){ alert('Selecciona un cliente.'); return; }
    // Si cambió la gestión y no se tocó la fecha de último movimiento, se toma hoy
    const gestionCambio = ['estado','notas','documentosPendientes','proximoPaso','comentarioGestion','montoPagado','deducible','montoReclamado','fechaInspeccion','fechaAprobacion','fechaPago','motivoRechazo'].some(k=> String(data[k]??'') !== String((k==='estado' && original.estado==='liquidado' ? 'pagado' : original[k])??''))
      || (data.docsRecibidos||[]).slice().sort().join('|') !== (original.docsRecibidos||[]).slice().sort().join('|');
    if(editing.id && gestionCambio && data.ultimoMovimiento===(original.ultimoMovimiento||'')) data.ultimoMovimiento = todayISO();
    // Un siniestro antiguo sin esa fecha no se marca con la de hoy solo por abrirlo y guardarlo (se sigue usando la fecha de aviso)
    if(!data.ultimoMovimiento && (!editing.id || gestionCambio)) data.ultimoMovimiento = todayISO();
    if(!data.ultimoMovimiento && editing.id && original.ultimoMovimiento===undefined) delete data.ultimoMovimiento;
    // al cerrar el caso (pagado, atendido, rechazado o cerrado) sin fecha de pago o cierre, se toma la de hoy
    if(SIN_ESTADOS_CERRADOS.includes(data.estado) && !data.fechaPago) data.fechaPago = todayISO();
    // Bitácora única: cada cambio de observación o de estado queda como una gestión; la anterior no se pierde
    const sinPrevio = editing.id ? state.siniestros.find(x=>x.id===editing.id) : null;
    const notasCambiaron = sinPrevio && String(data.notas||'').trim() !== String(sinPrevio.notas||'').trim();
    const estadoAntesSin = sinPrevio ? estadoSin(sinPrevio).label : '';
    const cambioObs = sinPrevio && (notasCambiaron || data.estado !== sinPrevio.estado);
    if(!editing.id) data.notaAviso = data.notas || '';
    else if(cambioObs && sinPrevio.notaAviso===undefined && !gestionesDe('siniestroId', sinPrevio.id).length) data.notaAviso = sinPrevio.notas || '';
    if(editing.id){ Object.assign(sinPrevio, data); }
    else{ data.id = uid(); data.folio = ++state.folioSiniestro; state.siniestros.push(data); }
    if(cambioObs){
      const folioSin = 'SN-'+String(sinPrevio.folio||0).padStart(4,'0');
      registrarGestionRapida({ clienteId: data.clienteId, ventaId: data.ventaId || '', siniestroId: sinPrevio.id, area:'Siniestros',
        accion: `Gestión de siniestro ${folioSin} – ${estadoSin(data).label}`, resultado: notasCambiaron ? String(data.notas||'').trim() : `Cambio de estado: ${estadoAntesSin} → ${estadoSin(data).label}`,
        pendientes: data.documentosPendientes || '', proximaGestion: data.proximoPaso || '', fechaSeguimiento: siniestroAbierto(data) ? (data.fechaCompromiso || '') : '',
        observaciones: data.comentarioGestion || '', estado: 'resuelto' });
    }
    const cliAudSin = state.clientes.find(c=>c.id===data.clienteId);
    registrarAuditoria(editing.id?'editar':'crear', 'siniestro', editing.id||data.id, `Siniestro${data.folio?' SN-'+String(data.folio).padStart(4,'0'):''} — ${cliAudSin?cliAudSin.nombre:''}`);
    save(); closeModal(); render();
  };
}
function closeModal(){ editing = null; const h = document.getElementById('modalHost'); if(h) h.remove(); }

