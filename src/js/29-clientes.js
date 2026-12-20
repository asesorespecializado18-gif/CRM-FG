// ================= CLIENTES =================
let filtroClienteContacto='todos', filtroClienteEtiqueta='todas', filtroClienteTipo='todos', filtroClienteProducto='todos', filtroClienteAsesor='todos', filtroClienteValor='todos', filtroClienteBusqueda='', filtroClienteActividad='todos', filtroClienteNivel='todos';
function valorHistoricoClientes(){
  const valorCliente = {};
  state.clientes.forEach(c=>{
    const ventasCliente = state.ventas.filter(v=>v.clienteId===c.id && v.estadoVenta!=='anulada');
    valorCliente[c.id] = ventasCliente.reduce((s,v)=> s + fmtMonedaANumeroPEN(v.comisionTotal, v.moneda), 0);
  });
  const valoresOrdenados = Object.values(valorCliente).filter(v=>v>0).sort((a,b)=>b-a);
  const umbral = valoresOrdenados.length ? valoresOrdenados[Math.max(0, Math.floor(valoresOrdenados.length*0.2)-1)] : Infinity;
  return { valorCliente, umbral };
}
function clientesFiltrados(){
  const { valorCliente, umbral } = valorHistoricoClientes();
  let listado = state.clientes.filter(c=>clientePerteneceAAsesor(c));
  if(filtroClienteContacto!=='todos') listado = listado.filter(c=>(c.estadoContacto||'nuevo')===filtroClienteContacto);
  if(filtroClienteEtiqueta!=='todas') listado = listado.filter(c=>(c.etiquetas||[]).includes(filtroClienteEtiqueta));
  if(filtroClienteTipo!=='todos') listado = listado.filter(c=>(c.tipoDocumento||'DNI')===(filtroClienteTipo==='empresa'?'RUC':filtroClienteTipo==='dni'?'DNI':'CE'));
  if(filtroClienteProducto!=='todos') listado = listado.filter(c=> state.ventas.some(v=>v.clienteId===c.id && v.tipoProducto===filtroClienteProducto));
  if(filtroClienteAsesor!=='todos') listado = listado.filter(c=> state.ventas.some(v=>v.clienteId===c.id && v.asesorId===filtroClienteAsesor));
  if(filtroClienteValor==='alto') listado = listado.filter(c=> valorCliente[c.id]>0 && valorCliente[c.id]>=umbral);
  if(filtroClienteNivel!=='todos') listado = listado.filter(c=> clientePasaNivel(c.id, filtroClienteNivel));
  if(filtroClienteActividad==='activos') listado = listado.filter(c=> state.ventas.some(v=>v.clienteId===c.id && ventaActiva(v)));
  else if(filtroClienteActividad==='inactivos') listado = listado.filter(c=> !state.ventas.some(v=>v.clienteId===c.id && ventaActiva(v)));
  if(filtroClienteBusqueda.trim().length>=2){
    const texto = filtroClienteBusqueda.trim().toLowerCase();
    listado = listado.filter(c=>
      (c.nombre||'').toLowerCase().includes(texto) ||
      (c.documento||'').toLowerCase().includes(texto) ||
      (c.celular1||c.telefono||'').includes(texto) ||
      (c.celular2||'').includes(texto)
    );
  }
  return listado;
}
let fichaClienteId = null;
let fichaResaltarVentaId = null; // póliza a resaltar al abrir la ficha desde el buscador
let modoCalidadDatos = false;
function bucketNombre(nombre){
  const n = String(nombre||'').toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  return n.slice(0,3);
}
function reporteCalidadDatos(){
  const sinCelular = state.clientes.filter(c=> !(c.celular1||c.telefono));
  const sinDocumento = state.clientes.filter(c=> !c.documento);
  const sinCiudad = state.clientes.filter(c=> !c.ciudad);
  const siniestrosSinActualizar = state.siniestros.filter(s=> siniestroAbierto(s) && (sinDiasSinMov(s)??0) > 30);
  const polizasSinNumero = state.ventas.filter(v=> ventaSeguroActiva(v) && !v.numeroPoliza);
  // ---- Posibles duplicados: solo compara dentro del mismo "cubo" (primeras 3 letras normalizadas) para no trabar el navegador ----
  const buckets = {};
  state.clientes.forEach(c=>{
    const b = bucketNombre(c.nombre);
    if(!buckets[b]) buckets[b] = [];
    buckets[b].push(c);
  });
  const pares = [];
  Object.values(buckets).forEach(grupo=>{
    if(grupo.length<2 || grupo.length>60) return; // grupos gigantes (ej. mismo prefijo muy común) se omiten para no trabar
    for(let i=0;i<grupo.length;i++){
      for(let j=i+1;j<grupo.length;j++){
        const sim = similitudNombres(grupo[i].nombre, grupo[j].nombre);
        if(sim>=0.87) pares.push([grupo[i], grupo[j], sim]);
      }
    }
  });
  return { sinCelular, sinDocumento, sinCiudad, pares, siniestrosSinActualizar, polizasSinNumero };
}
function viewFichaCliente(id){
  const c = state.clientes.find(x=>x.id===id);
  if(!c) { fichaClienteId=null; return viewClientes(); }
  const ventasCliente = state.ventas.filter(v=>v.clienteId===id).sort((a,b)=>b.folio-a.folio);
  const ventasComisionValidas = ventasCliente.filter(v=>v.estadoVenta!=='anulada');
  const comisionTotalGeneradaPEN = ventasComisionValidas.filter(v=>v.moneda!=='USD').reduce((s,v)=> s + (Number(v.comisionTotal)||0), 0);
  const comisionTotalGeneradaUSD = ventasComisionValidas.filter(v=>v.moneda==='USD').reduce((s,v)=> s + (Number(v.comisionTotal)||0), 0);
  const est = ESTADOS_CONTACTO.find(e=>e.id===(c.estadoContacto||'nuevo')) || ESTADOS_CONTACTO[0];
  const tagsHtml = (c.etiquetas||[]).map(tid=>{ const t=ETIQUETAS_CLIENTE.find(x=>x.id===tid); return t?`<span class="pill ${t.clase}" style="margin-right:4px;">${t.label}</span>`:''; }).join('') || '<span class="hint">Sin etiquetas</span>';

  // ---- Riesgo de fuga: pólizas vencidas hace más de 30 días sin renovar ----
  const polizasVencidasSinRenovar = ventasCliente.filter(v=> esSeguro(v.tipoProducto) && ventaActiva(v) && !esEndoso(v) && v.vigenciaFin && daysUntil(v.vigenciaFin) < -30 && !cierreRenovacion(v).cerrada);
  const enRiesgo = polizasVencidasSinRenovar.length > 0;

  // ---- Venta cruzada: productos de seguro que el cliente NO tiene contratados (activos) ----
  const productosQueTiene = new Set(ventasCliente.filter(v=>ventaSeguroActiva(v)).map(v=>v.tipoProducto));
  const sugerenciasCruzadas = todosLosProductos().filter(r=> r.categoria==='seguro' && !esOncologico(r.id) && !productosQueTiene.has(r.id)).slice(0,4);

  return `
    <div class="page-head"><div><a href="#" id="btnVolverClientes" style="font-size:13px;color:var(--ink-faint);">← Volver a Clientes</a><h1 style="margin-top:6px;">${c.nombre}</h1><p>${c.documento||'Sin documento'} · ${c.ciudad||'—'}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn" data-b360-historial="${c.id}" title="Historial cronológico de todas las gestiones del cliente">📋 Historial 360</button><button class="btn" data-ficha-nueva-gestion="${c.id}" title="Registrar una gestión con la estructura de 13 campos">+ Gestión</button>${esAsesorSesion() ? '' : `<button class="btn" data-cotizar-cliente="${c.id}" title="Abrir el Cotizador EFC con los datos de este cliente">🧮 Cotizar</button>`}<button class="btn btn-primary" data-edit-cliente="${c.id}">Editar datos</button></div></div>
    ${enRiesgo ? `<div class="card" style="padding:12px 16px;margin-bottom:16px;border:1px solid var(--danger);background:var(--danger-soft);">
      <div style="font-weight:600;color:var(--danger);">⚠ Cliente en riesgo de fuga</div>
      <div style="font-size:13px;margin-top:4px;">Tiene ${polizasVencidasSinRenovar.length} póliza(s) vencida(s) hace más de 30 días sin renovar (${polizasVencidasSinRenovar.map(v=>prodLabel(v.tipoProducto)).join(', ')}). Contáctalo antes de que se vaya con otra compañía.</div>
    </div>` : ''}
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:16px;">
      ${verNivelesCliente() ? tarjetaNivelCliente(c.id) : ''}
      <div class="card"><div class="label">Estado de contacto</div><div style="margin-top:6px;"><span class="pill pill-gold">${est.label}</span></div></div>
      <div class="card"><div class="label">Etiquetas</div><div style="margin-top:6px;">${tagsHtml}</div></div>
      <div class="card"><div class="label">Comisión total generada</div><div class="value num" style="margin-top:4px;">${fmtMoney(comisionTotalGeneradaPEN)}</div>${comisionTotalGeneradaUSD ? `<div class="value num" style="margin-top:2px;font-size:14px;color:var(--ink-soft);">${fmtUSD(comisionTotalGeneradaUSD)}</div>` : ''}</div>
    </div>
    ${sugerenciasCruzadas.length ? `<div class="card" style="margin-bottom:16px;background:var(--primary-soft);">
      <div class="panel-title" style="margin-top:0;">💡 Oportunidad de venta cruzada</div>
      <div style="font-size:13px;">Este cliente todavía no tiene: ${sugerenciasCruzadas.map(p=>`<span class="pill pill-gray" style="margin-right:4px;">${p.label}</span>`).join('')}</div>
    </div>` : ''}
    ${esAsesorSesion() ? '' : bloqueCotizacionesCliente(c.id)}
    <div class="card" style="margin-bottom:16px;">
      <div class="panel-title" style="margin-top:0;">Datos de contacto</div>
      <div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:10px;font-size:13.5px;">
        <div><b>Celular 1:</b> ${c.celular1||c.telefono||'—'}</div>
        <div><b>Celular 2:</b> ${c.celular2||'—'}</div>
        <div><b>Correo:</b> ${c.email||'—'}</div>
        <div><b>Dirección:</b> ${c.direccion||'—'}</div>
        <div><b>Persona de contacto:</b> ${c.personaContacto||'—'}</div>
        ${esClienteEmpresa(c) ? `<div><b>Representante legal:</b> ${escHTML(c.representanteLegal||'—')}${c.representanteCargo ? ' ('+escHTML(c.representanteCargo)+')' : ''}</div><div><b>Giro:</b> ${escHTML(c.giro||'—')}</div>` : `<div><b>Cumpleaños:</b> ${c.fechaNacimiento?fmtDate(c.fechaNacimiento):'—'}</div>`}
        <div><b>Ubicación:</b> ${escHTML(ubigeoTexto(c) || c.ciudad || '—')}</div>
        <div><b>Canal preferido:</b> ${escHTML((CANALES_CONTACTO.find(x=>x.id===c.canalPreferido)||{}).label || '—')}</div>
      </div>
      ${(()=>{ const alta = altaCliente(c); return `<div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:10px;font-size:12.5px;color:var(--ink-soft);">
        <span>🗓 ${alta ? `Alta: ${fmtFechaHora(alta.fecha)}${alta.por ? ' · por ' + escHTML(alta.por) : ''}${alta.aprox ? ' (según el historial)' : ''}` : 'Alta: sin dato (cliente antiguo)'}</span>
        <span>${c.consentimientoDatos ? `✅ Autorizó el uso de sus datos (Ley 29733)${c.consentimientoFecha ? ' el ' + fmtFechaHora(c.consentimientoFecha) : ''}${c.consentimientoPor ? ' · marcado por ' + escHTML(c.consentimientoPor) : ''}` : `<span style="color:var(--danger);font-weight:600;">⚠ Falta la autorización de datos (Ley 29733)</span>`}</span>
      </div>`; })()}
    </div>
    ${(()=>{ // ---- Cartera del cliente: resumen, semáforo y datos por completar ----
      const esc = t => String(t??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
      const filas = ventasCliente.filter(v=> !esEndoso(v)).map(v=> ({ v, s: semaforoPoliza(v) }))
        .sort((a,b)=> a.s.orden - b.s.orden || (a.s.orden<=3 ? (a.v.vigenciaFin||'').localeCompare(b.v.vigenciaFin||'') : (b.v.vigenciaFin||'').localeCompare(a.v.vigenciaFin||'')));
      const endososDe = id => ventasCliente.filter(e=> esEndoso(e) && ventaActiva(e) && e.endosoDeVentaId===id);
      const vigentes = filas.filter(x=> ventaSeguroActiva(x.v) && x.v.vigenciaFin && x.s.dias>=0).map(x=> x.v);
      const primaUSD = vigentes.filter(v=>v.moneda==='USD').reduce((s,v)=> s + primaPoliza(v), 0);
      const primaPEN = vigentes.filter(v=>v.moneda!=='USD').reduce((s,v)=> s + primaPoliza(v), 0);
      const totalPEN = primaPEN + primaUSD * (Number(state.tipoCambio)||3.75);
      const proxima = vigentes.slice().sort((a,b)=> a.vigenciaFin.localeCompare(b.vigenciaFin))[0];
      const sProx = proxima ? semaforoPoliza(proxima) : null;
      const sinCerrar = filas.filter(x=> x.s.sinCerrar);
      const faltas = {}, vistosCliente = new Set(); // celular y correo son del cliente: cuentan una sola vez
      vigentes.forEach(v=> revisarPoliza(v).faltan.forEach(k=>{ if(k.cliente){ if(vistosCliente.has(k.id)) return; vistosCliente.add(k.id); } faltas[k.id] = (faltas[k.id]||0) + 1; }));
      const nFaltas = Object.values(faltas).reduce((s,n)=> s+n, 0);
      const etiquetaFalta = { celular:'celular', correo:'correo', placa:'placa(s)', vehiculo:'marca/modelo', suma:'suma(s) aseg.', prima:'prima(s) real(es)', pdf:'PDF' };
      const colorSem = n => COLOR_SEMAFORO[n] || 'var(--border)';
      const resaltar = fichaResaltarVentaId;
      return `
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin-bottom:16px;">
      <div class="card"><div class="label">Pólizas vigentes</div><div class="value num" style="margin-top:4px;">${vigentes.length}</div><div class="hint">de ${filas.length} registrada(s)${sinCerrar.length?` · ${sinCerrar.length} vencida(s) sin cerrar`:''}</div></div>
      <div class="card"><div class="label">Prima anual vigente</div><div class="value num" style="margin-top:4px;font-size:20px;">${primaUSD?fmtUSD(primaUSD):''}${primaUSD&&primaPEN?'<br>':''}${primaPEN||!primaUSD?fmtMoney(primaPEN):''}</div><div class="hint">${primaUSD?`≈ ${fmtMoney(totalPEN)} en total (TC ${Number(state.tipoCambio)||3.75})`:'suma de pólizas vigentes'}</div></div>
      <div class="card"><div class="label">Próximo vencimiento</div><div class="value num" style="margin-top:4px;color:${proxima && sProx.nivel==='rojo' ? 'var(--danger)' : proxima && sProx.nivel==='ambar' ? '#8C611F' : 'inherit'};">${proxima ? sProx.dias+' días' : '—'}</div><div class="hint">${proxima ? `${esc(prodLabel(proxima.tipoProducto))} · ${esc(proxima.aseguradora||'')} · ${fmtDate(proxima.vigenciaFin)}` : 'Sin pólizas vigentes'}</div></div>
      <div class="card"><div class="label">Datos por completar</div><div class="value num" style="margin-top:4px;${nFaltas?'color:var(--danger);':''}">${nFaltas}</div><div class="hint">${nFaltas ? Object.entries(faltas).map(([k,n])=> `${n} ${etiquetaFalta[k]}`).join(' · ') + ` · <a href="#" data-ir-completar="${c.id}">completar ahora</a>` : 'Todo completo'}</div></div>
    </div>
    ${sinCerrar.length && !esAsesorSesion() ? `<div class="card" style="padding:10px 14px;margin-bottom:16px;border:1px solid var(--danger);background:var(--danger-soft);">
      <b style="color:var(--danger);">⏹ ${sinCerrar.length} póliza(s) vencida(s) sin cierre:</b> ${sinCerrar.map(x=> `${esc(prodLabel(x.v.tipoProducto))} ${esc(x.v.aseguradora||'')} (venció el ${fmtDate(x.v.vigenciaFin)})`).join(', ')}. ¿Se renovaron o se perdieron? Usa <b>✓ Renovada</b> o <b>✗ No renovó</b> en la tabla.
    </div>` : ''}
    <div class="panel-title" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">Pólizas del cliente (${filas.length})
      <span class="hint" style="font-weight:400;display:flex;gap:12px;flex-wrap:wrap;"><span><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--danger);"></span> Vencida o ≤ 30 días</span><span><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--accent);"></span> 31 a 90 días</span><span><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#3D8B6A;"></span> Vigente</span></span></div>
    <div class="card" style="padding:0;margin-bottom:16px;overflow-x:auto;">
      <table>
        <thead><tr><th>Semáforo</th><th>N° póliza</th><th>Producto</th><th>Aseguradora</th><th>Placa / vehículo</th><th style="text-align:right;">Prima</th><th>Vigencia</th><th>PDF</th><th>Acciones</th></tr></thead>
        <tbody>
          ${filas.length===0 ? `<tr class="empty-row"><td colspan="9">Este cliente aún no tiene ventas registradas.</td></tr>` : filas.map(({v, s})=>{
            const ends = endososDe(v.id), prima = primaPoliza(v);
            const vehiculo = [v.vehMarca, v.vehModelo, v.vehAnio].filter(Boolean).join(' ');
            const pideplaca = ventaActiva(v) && s.dias!=null && s.dias>=0 && PRODUCTOS_CON_PROTOCOLO.includes(v.tipoProducto) && !normalizarPlaca(v.vehPlaca);
            const renovable = ventaSeguroActiva(v) && !esAsesorSesion() && s.dias!=null && s.dias>=0 && s.dias<=90;
            return `<tr id="filaPoliza_${v.id}" style="${resaltar===v.id?'background:var(--accent-soft);':''}${!ventaActiva(v)||s.cerrada?'opacity:.6;':''}">
            <td style="box-shadow:inset 4px 0 0 ${colorSem(s.nivel)};">${s.pill}</td>
            <td><span class="folio">${esc(v.numeroPoliza||'—')}</span><div class="hint">${folioV(v.folio)}${ends.length?` · ＋${ends.length} endoso(s)`:''}</div></td>
            <td>${esc(prodLabel(v.tipoProducto))}</td>
            <td>${esc(v.aseguradora||'—')}</td>
            <td>${v.vehPlaca ? `<b class="num" style="border:1.5px solid var(--ink);border-radius:4px;padding:0 5px;">${esc(v.vehPlaca)}</b>${pillFlota(v)}` : pideplaca ? '<span class="pill pill-red">Falta placa</span>' : '<span class="hint">—</span>'}${vehiculo?`<div class="hint">${esc(vehiculo)}</div>`:''}</td>
            <td class="num" style="text-align:right;white-space:nowrap;">${prima?fmtMonedaVal(prima, v.moneda):'—'}${primaAproximada(v)?'<div><span class="pill pill-gray" title="Prima estimada desde el reporte de Alta: pon la prima real del PDF">≈ aprox.</span></div>':''}</td>
            <td style="white-space:nowrap;">${v.vigenciaInicio?fmtDate(v.vigenciaInicio)+' → ':''}${v.vigenciaFin?fmtDate(v.vigenciaFin):'—'}<div class="hint">${v.formaPago==='contado'?'Contado':v.formaPago==='cupones'?'Cupones':v.formaPago==='debito_automatico'?'Débito automático':''}</div></td>
            <td>${v.polizaPDFId ? `<a href="#" data-ver-pdf-poliza="${v.id}" title="${esc(v.polizaPDFNombre||'')}">📄 Ver</a>${v.pdfPendiente ? ' <span class="pill pill-red" title="El último PDF no se pudo subir">⚠ PDF pendiente</span>' : ''}` : v.pdfPendiente ? `<span class="pill pill-red" title="${esc(v.pdfPendiente)}">⚠ PDF pendiente</span>` : '<span class="hint">Sin PDF</span>'}</td>
            <td style="white-space:nowrap;"><button class="btn btn-ghost btn-sm" data-edit-venta="${v.id}">Editar</button>${s.sinCerrar ? `<span style="margin-left:4px;">${botonesCierrePoliza(v)}</span>` : ''}${renovable ? `<button class="btn btn-sm" data-renov-actualizar="${v.id}" style="margin-left:4px;" title="Etapa de la renovación, prima propuesta y próximo contacto (Mesa de renovaciones)">🔁 Renovación</button>` : ''}</td>
          </tr>`; }).join('')}
        </tbody>
      </table>
      <div class="hint" style="padding:8px 12px;">Ordenadas por urgencia. «≈ aprox.» = prima estimada desde el reporte de Alta; conviene poner la prima real del PDF.</div>
    </div>`; })()}
    <div class="panel-title">Bóveda de documentos</div>
    <div class="card" style="margin-bottom:16px;">
      <div class="field-row" style="align-items:flex-end;">
        <div class="field"><label>Tipo de documento</label><select id="fichaDocTipo" style="width:100%;">
          <option value="dni_ruc">DNI / RUC</option>
          <option value="tarjeta_propiedad">Tarjeta de propiedad</option>
          <option value="brevete">Brevete</option>
          <option value="foto_vehiculo">Foto del vehículo</option>
          <option value="otro">Otro</option>
        </select></div>
        <div class="field" style="flex:1;"><label>Archivo (PDF o imagen)</label><input type="file" id="fichaDocArchivo" accept="application/pdf,image/*" style="width:100%;"></div>
        <div class="field" style="flex:0;"><button class="btn btn-primary btn-sm" id="btnAgregarDocumento">+ Subir</button></div>
      </div>
      <div class="hint">Máx. ${LIMITE_ARCHIVO_MB} MB por archivo (guardado aparte, en su propio registro en la nube — no afecta el resto de tus datos).</div>
      <div style="margin-top:10px;">
        ${(c.documentos||[]).length===0 ? '<div class="hint">Sin documentos guardados todavía.</div>' : (c.documentos||[]).map((d,i)=>{
          const tipoLabel = {dni_ruc:'DNI / RUC', tarjeta_propiedad:'Tarjeta de propiedad', brevete:'Brevete', foto_vehiculo:'Foto del vehículo', otro:'Otro'}[d.tipo] || d.tipo;
          return `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--border);padding:8px 0;">
            <div><b>${tipoLabel}</b> — ${d.nombre} <span class="hint">(${fmtDate(d.fecha)})</span></div>
            <div><a href="#" data-ver-doc="${i}" style="margin-right:10px;">ver / descargar</a><a href="#" data-quitar-doc="${i}" style="color:var(--danger);">quitar</a></div>
          </div>`;
        }).join('')}
      </div>
    </div>
    <div class="panel-title">Gestiones y contactos del cliente</div>
    <div class="card" style="margin-bottom:16px;">
      <div class="field-row" style="align-items:flex-end;">
        <div class="field" style="flex:1;"><label>Nueva nota / interacción</label><textarea id="fichaNuevaNota" style="width:100%;min-height:50px;" placeholder="Ej. Llamé al cliente, quedó en enviar documentos..."></textarea></div>
        <div class="field" style="flex:0;"><button class="btn btn-primary btn-sm" id="btnAgregarInteraccion">+ Agregar</button></div>
      </div>
      <div style="margin-top:10px;">
        ${contactosDeCliente(c).length===0 ? '<div class="hint">Sin gestiones registradas todavía.</div>' : contactosDeCliente(c).reverse().map(i=>`
          <div style="border-bottom:1px solid var(--border);padding:8px 0;">
            <div style="font-size:11px;color:var(--ink-faint);">${fmtDate(i.fecha.slice(0,10))}${i.fecha.length>10 ? ' '+escHTML(i.fecha.slice(11,16)) : ''}${i.por ? ' · '+escHTML(i.por) : ''}${i.area ? ' · '+escHTML(i.area) : ''}</div>
            <div style="font-size:13.5px;">${escHTML(i.nota)}</div>
          </div>`).join('')}
      </div>
    </div>
  `;
}
function fmtMonedaANumeroPEN(monto, moneda){
  const n = parseFloat(monto)||0;
  return moneda==='USD' ? n*(Number(state.tipoCambio)||3.75) : n;
}
function viewCalidadDatos(){
  const { sinCelular, sinDocumento, sinCiudad, pares, siniestrosSinActualizar, polizasSinNumero } = reporteCalidadDatos();
  return `
    <div class="page-head"><div><a href="#" id="btnVolverCalidadDatos" style="font-size:13px;color:var(--ink-faint);">← Volver a la lista</a><h1 style="margin-top:6px;">Calidad de datos de tu cartera</h1><p>Revisión de datos incompletos y posibles duplicados, para mantener tus ${state.clientes.length} clientes limpios y utilizables.</p></div></div>
    <div class="grid" style="grid-template-columns:1fr 1fr 1fr 1fr;gap:16px;margin-bottom:16px;">
      <div class="card stat-card" style="background:#B8823D;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Sin celular</div>
        <div class="value num" style="color:#fff;">${sinCelular.length}</div>
      </div>
      <div class="card stat-card" style="background:#7A4B42;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Sin documento (DNI/RUC)</div>
        <div class="value num" style="color:#fff;">${sinDocumento.length}</div>
      </div>
      <div class="card stat-card" style="background:#4A5D7A;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Sin ciudad</div>
        <div class="value num" style="color:#fff;">${sinCiudad.length}</div>
      </div>
      <div class="card stat-card" style="background:#B8483A;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Posibles duplicados</div>
        <div class="value num" style="color:#fff;">${pares.length}</div>
      </div>
    </div>
    <div class="grid" style="grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">
      <div class="card stat-card" style="background:#8A6D3B;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Siniestros sin actualizar (30+ días)</div>
        <div class="value num" style="color:#fff;">${siniestrosSinActualizar.length}</div>
      </div>
      <div class="card stat-card" style="background:#3C5A6E;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Pólizas sin N° de póliza</div>
        <div class="value num" style="color:#fff;">${polizasSinNumero.length}</div>
      </div>
    </div>
    <div class="panel-title">Posibles duplicados (nombres muy parecidos)</div>
    <div class="hint" style="margin-bottom:8px;">Revisa cada par y decide si son la misma persona (fusiona editando uno y eliminando el otro) o son distintos.</div>
    <div class="card" style="padding:0;margin-bottom:20px;">
      <table>
        <thead><tr><th>Cliente 1</th><th>Cliente 2</th><th>Similitud</th><th></th></tr></thead>
        <tbody>
          ${pares.length===0 ? `<tr class="empty-row"><td colspan="4">No se encontraron duplicados evidentes.</td></tr>` : pares.slice(0,200).map(([c1,c2,sim])=>`
            <tr>
              <td>${c1.nombre} <span class="hint">(${c1.documento||'sin doc.'})</span></td>
              <td>${c2.nombre} <span class="hint">(${c2.documento||'sin doc.'})</span></td>
              <td>${Math.round(sim*100)}%</td>
              <td><button class="btn btn-ghost btn-sm" data-edit-cliente="${c1.id}">Editar 1</button> <button class="btn btn-ghost btn-sm" data-edit-cliente="${c2.id}">Editar 2</button></td>
            </tr>`).join('')}
        </tbody>
      </table>
      ${pares.length>200 ? `<div class="hint" style="padding:10px;">Mostrando los primeros 200 de ${pares.length} pares encontrados.</div>` : ''}
    </div>
    <div class="panel-title">Clientes sin celular (${sinCelular.length})</div>
    <div class="card" style="padding:0;margin-bottom:20px;max-height:300px;overflow-y:auto;">
      <table>
        <thead><tr><th>Nombre</th><th>Documento</th><th></th></tr></thead>
        <tbody>
          ${sinCelular.length===0 ? `<tr class="empty-row"><td colspan="3">Todos tus clientes tienen celular registrado.</td></tr>` : sinCelular.slice(0,300).map(c=>`<tr><td>${c.nombre}</td><td>${c.documento||'—'}</td><td><button class="btn btn-ghost btn-sm" data-edit-cliente="${c.id}">Editar</button></td></tr>`).join('')}
        </tbody>
      </table>
      ${sinCelular.length>300 ? `<div class="hint" style="padding:10px;">Mostrando los primeros 300 de ${sinCelular.length}.</div>` : ''}
    </div>
    <div class="panel-title">Clientes sin documento (${sinDocumento.length})</div>
    <div class="card" style="padding:0;margin-bottom:20px;max-height:300px;overflow-y:auto;">
      <table>
        <thead><tr><th>Nombre</th><th>Celular</th><th></th></tr></thead>
        <tbody>
          ${sinDocumento.length===0 ? `<tr class="empty-row"><td colspan="3">Todos tus clientes tienen documento registrado.</td></tr>` : sinDocumento.slice(0,300).map(c=>`<tr><td>${c.nombre}</td><td>${c.celular1||c.telefono||'—'}</td><td><button class="btn btn-ghost btn-sm" data-edit-cliente="${c.id}">Editar</button></td></tr>`).join('')}
        </tbody>
      </table>
      ${sinDocumento.length>300 ? `<div class="hint" style="padding:10px;">Mostrando los primeros 300 de ${sinDocumento.length}.</div>` : ''}
    </div>
    <div class="panel-title">Siniestros sin actualizar hace más de 30 días (${siniestrosSinActualizar.length})</div>
    <div class="card" style="padding:0;margin-bottom:20px;max-height:300px;overflow-y:auto;">
      <table>
        <thead><tr><th>Cliente</th><th>Fecha del evento</th><th>Estado</th><th></th></tr></thead>
        <tbody>
          ${siniestrosSinActualizar.length===0 ? `<tr class="empty-row"><td colspan="4">No hay siniestros estancados.</td></tr>` : siniestrosSinActualizar.slice(0,300).map(s=>{ const cli = state.clientes.find(c=>c.id===s.clienteId); return `<tr><td>${cli?cli.nombre:'—'}</td><td>${fmtDate(s.fechaEvento)}</td><td>${estadoSin(s).label} · ${sinDiasSinMov(s)} días sin movimiento</td><td><button class="btn btn-ghost btn-sm" data-edit-siniestro="${s.id}">Editar</button></td></tr>`; }).join('')}
        </tbody>
      </table>
    </div>
    <div class="panel-title">Pólizas sin N° de póliza cargado (${polizasSinNumero.length})</div>
    <div class="card" style="padding:0;margin-bottom:20px;max-height:300px;overflow-y:auto;">
      <table>
        <thead><tr><th>Cliente</th><th>Aseguradora</th><th>Fecha de venta</th><th></th></tr></thead>
        <tbody>
          ${polizasSinNumero.length===0 ? `<tr class="empty-row"><td colspan="4">Todas tus pólizas activas tienen N° cargado.</td></tr>` : polizasSinNumero.slice(0,300).map(v=>{ const cli = state.clientes.find(c=>c.id===v.clienteId); return `<tr><td>${cli?cli.nombre:'—'}</td><td>${v.aseguradora||'—'}</td><td>${fmtDate(v.fechaVenta)}</td><td><button class="btn btn-ghost btn-sm" data-edit-venta="${v.id}">Editar</button></td></tr>`; }).join('')}
        </tbody>
      </table>
    </div>
  `;
}
function viewClientes(){
  if(modoCalidadDatos) return viewCalidadDatos();
  const misClientes = state.clientes.filter(c=>clientePerteneceAAsesor(c));
  const activos = misClientes.filter(c=> state.ventas.some(v=>v.clienteId===c.id && ventaActiva(v))).length;
  const sinVentas = misClientes.length - activos;
  const clientesConProducto = (prodId) => misClientes.filter(c=> state.ventas.some(v=>v.clienteId===c.id && v.tipoProducto===prodId)).length;
  const totalEmpresas = misClientes.filter(c=>c.tipoDocumento==='RUC').length;
  const totalPersonas = misClientes.length - totalEmpresas;

  // ---- Valor histórico por cliente (para segmentar "Alto valor") ----
  const { valorCliente, umbral: umbralAltoValor } = valorHistoricoClientes();

  let listado = clientesFiltrados();
  const estadoInfo = id => ESTADOS_CONTACTO.find(e=>e.id===id) || ESTADOS_CONTACTO[0];
  const productosSeguro = todosLosProductos().filter(r=>r.categoria==='seguro');
  const hayFiltroActivo = filtroClienteContacto!=='todos' || filtroClienteEtiqueta!=='todas' || filtroClienteTipo!=='todos' || filtroClienteProducto!=='todos' || filtroClienteAsesor!=='todos' || filtroClienteValor!=='todos' || filtroClienteActividad!=='todos' || (filtroClienteNivel!=='todos' && verNivelesCliente());
  return `
    <div class="page-head"><div><h1>Gestión de Clientes</h1><p>Tu cartera de clientes — ${misClientes.length} registrados</p></div><div style="display:flex;gap:8px;flex-wrap:wrap;">${esAsesorSesion() ? '' : `<button class="btn" id="btnCalidadDatos">🩺 Calidad de datos</button>`}${puedeDescargar() ? `<button class="btn" id="btnResumenCarteraPDF">📄 Resumen de cartera (PDF)</button>` : ''}${puedeCicloExcel() ? '<button class="btn" data-ciclo-excel="clientes" title="Descarga la bitácora en Excel, edítala y vuelve a subirla: verás los cambios antes de guardar">📊 Editar en Excel</button>' : ''}${puedeDescargar() ? `<button class="btn" id="btnExportClientes">${hayFiltroActivo ? 'Exportar filtrados (Excel)' : 'Exportar a Excel'}</button>` : ''}${(esAsesorSesion()||esEjecutivaSesion()) ? '' : '<button class="btn btn-danger-ghost" id="btnEliminarTodosClientes">🗑 Eliminar todos</button>'}<button class="btn btn-primary" id="btnNuevoCliente">+ Registrar cliente</button></div></div>
    <div style="margin-bottom:14px;"><input type="text" id="fClienteBusqueda" style="width:100%;max-width:420px;" placeholder="🔎 Buscar por nombre, documento o celular…" value="${filtroClienteBusqueda}" autocomplete="off"></div>
    <div class="grid stat-row" style="margin-bottom:16px;">
      <div class="card stat-card" style="background:#2E5266;color:#fff;padding:16px;cursor:pointer;${filtroClienteActividad==='todos'?'outline:2px solid #fff;':''}" data-filtro-actividad="todos">
        <div class="label" style="color:rgba(255,255,255,0.8);">Cartera total</div>
        <div class="value num" style="color:#fff;">${misClientes.length}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">clic para ver todos</div>
      </div>
      <div class="card stat-card" style="background:#3D6B52;color:#fff;padding:16px;cursor:pointer;${filtroClienteActividad==='activos'?'outline:2px solid #fff;':''}" data-filtro-actividad="activos">
        <div class="label" style="color:rgba(255,255,255,0.85);">Clientes activos</div>
        <div class="value num" style="color:#fff;">${activos}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">clic para ver solo activos</div>
      </div>
      <div class="card stat-card" style="background:#8A6D3B;color:#fff;padding:16px;cursor:pointer;${filtroClienteActividad==='inactivos'?'outline:2px solid #fff;':''}" data-filtro-actividad="inactivos">
        <div class="label" style="color:rgba(255,255,255,0.85);">Sin ventas registradas</div>
        <div class="value num" style="color:#fff;">${sinVentas}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">clic para ver solo inactivos</div>
      </div>
      <div class="card stat-card" style="background:#5A6B65;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Empresas (RUC) / Personas</div>
        <div class="value num" style="color:#fff;">${totalEmpresas} / ${totalPersonas}</div>
        <div class="hint" style="color:rgba(255,255,255,0.75);">según tipo de documento</div>
      </div>
    </div>
    <div class="toolbar">
      <select id="fClienteContacto"><option value="todos">Todos los estados de contacto</option>${ESTADOS_CONTACTO.map(e=>`<option value="${e.id}" ${filtroClienteContacto===e.id?'selected':''}>${e.label}</option>`).join('')}</select>
      <select id="fClienteEtiqueta"><option value="todas">Todas las etiquetas</option>${ETIQUETAS_CLIENTE.map(t=>`<option value="${t.id}" ${filtroClienteEtiqueta===t.id?'selected':''}>${t.label}</option>`).join('')}</select>
      <select id="fClienteTipo">
        <option value="todos" ${filtroClienteTipo==='todos'?'selected':''}>Empresas y personas</option>
        <option value="empresa" ${filtroClienteTipo==='empresa'?'selected':''}>Solo empresas (RUC)</option>
        <option value="dni" ${filtroClienteTipo==='dni'?'selected':''}>Solo personas (DNI)</option>
        <option value="ce" ${filtroClienteTipo==='ce'?'selected':''}>Carnet de Extranjería</option>
      </select>
      <select id="fClienteProducto">
        <option value="todos" ${filtroClienteProducto==='todos'?'selected':''}>Todos los productos</option>
        ${productosSeguro.map(p=>`<option value="${p.id}" ${filtroClienteProducto===p.id?'selected':''}>${p.label} (${clientesConProducto(p.id)})</option>`).join('')}
      </select>
      <select id="fClienteAsesor">
        <option value="todos" ${filtroClienteAsesor==='todos'?'selected':''}>Todos los asesores</option>
        ${state.asesores.map(a=>`<option value="${a.id}" ${filtroClienteAsesor===a.id?'selected':''}>${a.nombre}</option>`).join('')}
      </select>
      <select id="fClienteValor">
        <option value="todos" ${filtroClienteValor==='todos'?'selected':''}>Todos los valores</option>
        <option value="alto" ${filtroClienteValor==='alto'?'selected':''}>⭐ Alto valor (20% principales)</option>
      </select>
      ${selectNivelCliente('fClienteNivel', filtroClienteNivel)}
    </div>
    <div class="card" style="padding:0;">
      <table>
        <thead><tr><th>Nombre / Razón social</th>${verNivelesCliente()?'<th title="Según la comisión más alta que te dejó en un mes (últimos 12 meses)">Nivel</th>':''}<th>Documento</th><th>Celular 1</th><th>Ciudad</th><th>Etiquetas</th><th>Seguimiento</th><th># Ventas</th><th>Estado</th><th></th></tr></thead>
        <tbody>
          ${listado.length===0 ? `<tr class="empty-row"><td colspan="${verNivelesCliente()?10:9}">No hay clientes que coincidan con el filtro.</td></tr>` : listado.map(c=>{
            const ventasCliente = state.ventas.filter(v=>v.clienteId===c.id);
            const n = ventasCliente.length;
            const activo = ventasCliente.some(v=>ventaActiva(v));
            const est = estadoInfo(c.estadoContacto);
            const colorContacto = { nuevo:'pill-gray', contactado:'pill-gold', interesado:'pill-gold', cotizacion_enviada:'pill-gold', cita_agendada:'pill-gold', cliente:'pill-green', no_interesado:'pill-red' }[est.id] || 'pill-gray';
            const tagsHtml = (c.etiquetas||[]).map(tid=>{ const t=ETIQUETAS_CLIENTE.find(x=>x.id===tid); return t?`<span class="pill ${t.clase}" style="margin-right:4px;">${t.label}</span>`:''; }).join('');
            const enRiesgo = ventasCliente.some(v=> esSeguro(v.tipoProducto) && ventaActiva(v) && v.vigenciaFin && daysUntil(v.vigenciaFin) < -30);
            const esAltoValor = valorCliente[c.id]>0 && valorCliente[c.id]>=umbralAltoValor;
            return `<tr><td><a href="#" data-ficha-cliente="${c.id}" style="color:var(--primary);font-weight:600;">${c.nombre}</a>${esAltoValor && !verNivelesCliente()?' <span class="pill pill-gold" title="Entre el 20% de clientes que más comisión te generan">⭐ Alto valor</span>':''}${enRiesgo?' <span class="pill pill-red" title="Póliza vencida hace más de 30 días sin renovar">⚠ Riesgo</span>':''}</td>${verNivelesCliente()?`<td style="line-height:1.9;">${pillNivelCliente(c.id)}</td>`:''}<td>${c.documento?(c.tipoDocumento||'DNI')+' '+c.documento:'—'}</td><td>${c.celular1||c.telefono||'—'}</td><td>${c.ciudad||'—'}</td><td>${tagsHtml||'—'}</td><td><span class="pill ${colorContacto}">${est.label}</span></td><td class="num">${n}</td><td><span class="pill ${activo?'pill-green':'pill-gray'}">${activo?'Activo':'Sin ventas'}</span></td><td><button class="btn btn-ghost btn-sm" data-edit-cliente="${c.id}">Editar</button></td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}
function wireClientes(){
  if(modoCalidadDatos){
    const back = document.getElementById('btnVolverCalidadDatos'); if(back) back.onclick = (e)=>{ e.preventDefault(); modoCalidadDatos=false; render(); };
    document.querySelectorAll('[data-edit-cliente]').forEach(b=> b.onclick = ()=>{ editing={type:'cliente', id:b.dataset.editCliente}; render(); });
    return;
  }
  const btnCalidad = document.getElementById('btnCalidadDatos'); if(btnCalidad) btnCalidad.onclick = () => { modoCalidadDatos=true; render(); };
  document.querySelectorAll('[data-filtro-actividad]').forEach(el=> el.onclick = () => { filtroClienteActividad=el.dataset.filtroActividad; render(); });
  const fb = document.getElementById('fClienteBusqueda'); if(fb) fb.oninput = e=>{ filtroClienteBusqueda=e.target.value; renderDiferido('clientes'); };
  if(fichaClienteId){
    const back = document.getElementById('btnVolverClientes'); if(back) back.onclick = (e)=>{ e.preventDefault(); fichaClienteId=null; render(); };
    document.querySelectorAll('#main-view [data-edit-venta]').forEach(b=> b.onclick = ()=>{ editing={type:'venta', id:b.dataset.editVenta}; render(); });
    if(fichaResaltarVentaId){ const fila = document.getElementById('filaPoliza_'+fichaResaltarVentaId); fichaResaltarVentaId = null; if(fila) setTimeout(()=> fila.scrollIntoView({ block:'center', behavior:'smooth' }), 50); }
    sincronizarCotizadorSiToca();
    document.querySelectorAll('[data-ficha-nueva-gestion]').forEach(b=> b.onclick = ()=> abrirFormGestion(null, { clienteId: b.dataset.fichaNuevaGestion }));
    document.querySelectorAll('[data-b360-historial]').forEach(b=> b.onclick = ()=>{ b360ClienteId = b.dataset.b360Historial; b360Vista = 'bitacora'; b360Sem = 'todos'; b360Area = 'todas'; b360Texto = ''; b360Pagina = 1; fichaClienteId = null; tab = 'bitacora360'; render(); });
    document.querySelectorAll('[data-edit-cliente]').forEach(b=> b.onclick = ()=>{ editing={type:'cliente', id:b.dataset.editCliente}; render(); });
    const btnNota = document.getElementById('btnAgregarInteraccion');
    if(btnNota) btnNota.onclick = () => {
      const txt = document.getElementById('fichaNuevaNota').value.trim();
      if(!txt) return;
      const c = state.clientes.find(x=>x.id===fichaClienteId);
      if(!c) return;
      registrarGestionRapida({ clienteId: c.id, area:'Comercial', accion:'Contacto con el cliente', resultado: txt });
      save(); render();
    };
    const btnDoc = document.getElementById('btnAgregarDocumento');
    if(btnDoc) btnDoc.onclick = () => {
      const input = document.getElementById('fichaDocArchivo');
      const file = input.files[0];
      if(!file){ alert('Selecciona un archivo primero.'); return; }
      if(file.size > LIMITE_ARCHIVO){ alert(`El archivo pesa más de ${LIMITE_ARCHIVO_MB} MB. Elige uno más liviano, o comprímelo antes con una herramienta como ilovepdf.com/compress_pdf.`); return; }
      const tipo = document.getElementById('fichaDocTipo').value;
      const textoOriginal = btnDoc.textContent;
      const reader = new FileReader();
      reader.onload = async () => {
        btnDoc.textContent = 'Comprobando la nube…'; btnDoc.disabled = true;
        try{
          const archivoId = await guardarArchivoFirebase(file.name, reader.result, (hecho, total)=>{ btnDoc.textContent = `Subiendo ${total?Math.round(hecho*100/total):0} % (${fmtMB(hecho)} de ${fmtMB(total)} MB)…`; });
          const c = state.clientes.find(x=>x.id===fichaClienteId);
          if(!c){ btnDoc.textContent = textoOriginal; btnDoc.disabled = false; return; }
          c.documentos = c.documentos || [];
          c.documentos.push({ tipo, nombre: file.name, archivoId, fecha: todayISO() });
          save(); render();
        }catch(err){
          btnDoc.textContent = textoOriginal; btnDoc.disabled = false;
          alert('No se pudo subir el archivo a la nube: ' + err.message);
        }
      };
      reader.readAsDataURL(file);
    };
    document.querySelectorAll('[data-ver-doc]').forEach(a=> a.onclick = async (e) => {
      e.preventDefault();
      const c = state.clientes.find(x=>x.id===fichaClienteId);
      if(!c) return;
      const doc = (c.documentos||[])[parseInt(a.dataset.verDoc)];
      if(!doc) return;
      const textoOriginal = a.textContent;
      a.textContent = 'Abriendo…';
      try{
        const archivo = await obtenerArchivoFirebase(doc.archivoId);
        if(!archivo){ alert('El archivo ya no está disponible.'); a.textContent = textoOriginal; return; }
        window.open(archivo.data, '_blank');
      }catch(err){ alert('No se pudo abrir: ' + err.message); }
      a.textContent = textoOriginal;
    });
    document.querySelectorAll('[data-quitar-doc]').forEach(a=> a.onclick = (e) => {
      e.preventDefault();
      const c = state.clientes.find(x=>x.id===fichaClienteId);
      if(!c) return;
      const idx = parseInt(a.dataset.quitarDoc);
      if(!confirm('¿Quitar este documento?')) return;
      const doc = c.documentos[idx];
      if(doc && doc.archivoId) eliminarArchivoFirebase(doc.archivoId);
      c.documentos.splice(idx,1);
      save(); render();
    });
    return;
  }
  const fe = document.getElementById('fClienteEtiqueta'); if(fe) fe.onchange = e=>{ filtroClienteEtiqueta=e.target.value; render(); };
  document.querySelectorAll('[data-ficha-cliente]').forEach(a=> a.onclick = (e)=>{ e.preventDefault(); fichaClienteId=a.dataset.fichaCliente; render(); });
  const fc = document.getElementById('fClienteContacto'); if(fc) fc.onchange = e=>{ filtroClienteContacto=e.target.value; render(); };
  const ft = document.getElementById('fClienteTipo'); if(ft) ft.onchange = e=>{ filtroClienteTipo=e.target.value; render(); };
  const fpr = document.getElementById('fClienteProducto'); if(fpr) fpr.onchange = e=>{ filtroClienteProducto=e.target.value; render(); };
  const fas = document.getElementById('fClienteAsesor'); if(fas) fas.onchange = e=>{ filtroClienteAsesor=e.target.value; render(); };
  const fv = document.getElementById('fClienteValor'); if(fv) fv.onchange = e=>{ filtroClienteValor=e.target.value; render(); };
  const fn = document.getElementById('fClienteNivel'); if(fn) fn.onchange = e=>{ filtroClienteNivel=e.target.value; render(); };
  const btnEx = document.getElementById('btnExportClientes'); if(btnEx) btnEx.onclick = () => {
    const headers = ['Nombre / Razón social','Tipo doc','Documento','Dirección','Ciudad','Celular 1','Celular 2','Correo 1','Correo 2','Persona de contacto','Estado de contacto','Etiquetas','OBS','# Ventas','Comisión histórica US$','Comisión histórica S/','Departamento','Provincia','Distrito','Canal preferido','Autoriza datos (Ley 29733)','Fecha autorización','Fecha de alta','Registrado por'];
    const { valorCliente } = valorHistoricoClientes();
    const rows = clientesFiltrados().map(c=>{
      const n = state.ventas.filter(v=>v.clienteId===c.id).length;
      const est = ESTADOS_CONTACTO.find(e=>e.id===(c.estadoContacto||'nuevo'));
      const tags = (c.etiquetas||[]).map(tid=>{ const t=ETIQUETAS_CLIENTE.find(x=>x.id===tid); return t?t.label:''; }).filter(Boolean).join(', ');
      return [c.nombre, c.tipoDocumento||'DNI', c.documento||'', c.direccion||'', c.ciudad||'', c.celular1||c.telefono||'', c.celular2||'', c.email||'', c.email2||'', c.personaContacto||'', est?est.label:'', tags, c.datosAdicionales||'', n, ...(()=>{ const vs = state.ventas.filter(v=>v.clienteId===c.id && v.estadoVenta!=='anulada'); return [vs.filter(v=>v.moneda==='USD').reduce((s,v)=>s+(Number(v.comisionTotal)||0),0).toFixed(2), vs.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+(Number(v.comisionTotal)||0),0).toFixed(2)]; })(), ...extraColsCliente(c)];
    });
    exportExcel('clientes.xlsx', headers, rows);
  };
  const btnResumenPDF = document.getElementById('btnResumenCarteraPDF'); if(btnResumenPDF) btnResumenPDF.onclick = () => {
    const { valorCliente } = valorHistoricoClientes();
    const activos = state.clientes.filter(c=> state.ventas.some(v=>v.clienteId===c.id && ventaActiva(v))).length;
    const totalEmpresas = state.clientes.filter(c=>c.tipoDocumento==='RUC').length;
    const facturacionAnualPEN = state.ventas.filter(v=>ventaSeguroActiva(v) && v.moneda!=='USD' && (v.fechaVenta||'').slice(0,4)===todayISO().slice(0,4)).reduce((s,v)=>s+comisionFG(v),0);
    const facturacionAnualUSD = state.ventas.filter(v=>ventaSeguroActiva(v) && v.moneda==='USD' && (v.fechaVenta||'').slice(0,4)===todayISO().slice(0,4)).reduce((s,v)=>s+comisionFG(v),0);
    const top10 = Object.entries(valorCliente).sort((a,b)=>b[1]-a[1]).slice(0,10);
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text('Resumen de Cartera de Clientes', 14, 18);
    doc.setFontSize(10); doc.text(`FG Seguros — Generado el ${fmtDate(todayISO())}`, 14, 25);
    doc.autoTable({ startY: 32, head: [['Indicador','Valor']], body: [
      ['Total de clientes', String(state.clientes.length)],
      ['Clientes activos (con venta vigente)', String(activos)],
      ['Empresas (RUC)', String(totalEmpresas)],
      ['Personas naturales', String(state.clientes.length-totalEmpresas)],
      [`Comisión FG generada este año (${todayISO().slice(0,4)})`, `${fmtMoney(facturacionAnualPEN)} · ${fmtUSD(facturacionAnualUSD)}`],
    ]});
    doc.text('Top 10 clientes por valor histórico (comisión generada):', 14, doc.lastAutoTable.finalY + 12);
    doc.autoTable({ startY: doc.lastAutoTable.finalY + 16, head: [['Cliente','Comisión histórica (S/ equiv.)']], body: top10.map(([id,val])=>{
      const c = state.clientes.find(x=>x.id===id);
      return [c?c.nombre:'—', fmtMoney(val)];
    }) });
    doc.save('resumen-cartera.pdf');
  };
  const btn = document.getElementById('btnNuevoCliente'); if(btn) btn.onclick = ()=>{ editing={type:'cliente', id:null}; render(); };
  const btnEliminarTodos = document.getElementById('btnEliminarTodosClientes'); if(btnEliminarTodos) btnEliminarTodos.onclick = () => {
    if(esAsesorSesion() || esEjecutivaSesion()) return;
    const total = state.clientes.length;
    if(total===0){ alert('No hay clientes registrados.'); return; }
    if(!confirm(`Vas a eliminar TODOS los ${total} clientes registrados. Quedarán 30 días en la Papelera, pero sus documentos adjuntos (PDF) se borran y no se recuperan.\n\nRecomendación: haz un respaldo antes de continuar (botón "Guardar respaldo" en el menú lateral).\n\n¿Deseas continuar?`)) return;
    const texto = prompt(`Para confirmar, escribe la palabra ELIMINAR en mayúsculas:`);
    if(texto !== 'ELIMINAR'){ alert('No se eliminó nada — el texto no coincidió.'); return; }
    // Cada cliente pasa por la Papelera (30 días para restaurarlo) y queda en el historial
    state.clientes.forEach(c=> moverAPapelera('cliente', c.id, {...c}));
    state.clientes.forEach(c=> (c.documentos||[]).forEach(d=> d.archivoId && eliminarArchivoFirebase(d.archivoId)));
    registrarAuditoria('eliminar', 'cliente', '', `Eliminó TODOS los clientes (${total}). Están en la Papelera por 30 días.`);
    state.clientes = [];
    save(); render();
    alert('Se eliminaron todos los clientes. Las ventas registradas se conservan, pero quedarán sin cliente asociado hasta que vuelvas a cargarlos.');
  };
  document.querySelectorAll('[data-edit-cliente]').forEach(b=> b.onclick = ()=>{ editing={type:'cliente', id:b.dataset.editCliente}; render(); });
  document.querySelectorAll('[data-edit-venta]').forEach(b=> b.onclick = ()=>{ editing={type:'venta', id:b.dataset.editVenta}; render(); });
  document.querySelectorAll('[data-edit-siniestro]').forEach(b=> b.onclick = ()=>{ editing={type:'siniestro', id:b.dataset.editSiniestro}; render(); });

}

