// ================= PÓLIZAS A LA VISTA: semáforo, completar datos y cierre de vencidas =================
// Cierre de la renovación de una póliza: renovada (por póliza nueva enlazada/detectada o marcada a mano) o «No renueva».
function cierreRenovacion(v){
  const r = v.renov || {};
  const renueva = state.ventas.find(x=> x.renuevaVentaId===v.id && ventaActiva(x)) || polizaQueRenueva(v);
  const estado = renueva && !['renovado','no_renueva'].includes(r.estado) ? 'renovado' : (r.estado || '');
  return { r, renueva, estado, cerrada: ['renovado','no_renueva'].includes(estado) };
}
// Semáforo de vigencia: rojo = vencida sin cerrar o vence en 30 días; ámbar = 31 a 90 días; verde = más de 90. «orden» sirve para ordenar por urgencia.
function semaforoPoliza(v){
  if(!ventaActiva(v)) return { nivel:'gris', orden:6, pill:'<span class="pill pill-gray">Anulada</span>' };
  if(!esSeguro(v.tipoProducto) || !v.vigenciaFin) return { nivel:'gris', orden:5, pill:'<span class="pill pill-gray">—</span>' };
  const d = daysUntil(v.vigenciaFin);
  if(d<0){
    const c = cierreRenovacion(v);
    if(c.cerrada) return { nivel:'gris', orden:4, dias:d, cerrada:true, pill:`<span class="pill pill-gray">${c.estado==='renovado'?'Renovada':'No renovó'}</span>` };
    return { nivel:'rojo', orden:0, dias:d, sinCerrar:true, pill:`<span class="pill pill-red">Vencida hace ${-d} d</span>` };
  }
  if(d<=30) return { nivel:'rojo', orden:1, dias:d, pill:`<span class="pill pill-red">Vence en ${d} d</span>` };
  if(d<=90) return { nivel:'ambar', orden:2, dias:d, pill:`<span class="pill pill-gold">Vence en ${d} d</span>` };
  return { nivel:'verde', orden:3, dias:d, pill:`<span class="pill pill-green">Vigente · ${d} d</span>` };
}
const COLOR_SEMAFORO = { rojo:'var(--danger)', ambar:'var(--accent)', verde:'#3D8B6A', gris:'var(--border)' };
// Las fichas creadas desde reportes de Alta guardan % de aseguradora ~100 y la comisión como prima: la prima es aproximada.
const primaAproximada = v => esSeguro(v.tipoProducto) && Number(v.porcentajeComisionAseguradora) > 70;
const primaPoliza = v => Number(v.primaBruta)||Number(v.primaNeta)||0;
const normalizarPlaca = p => String(p||'').toUpperCase().replace(/[\s\-.]/g,'');
// Datos que debe tener cada póliza vigente. «cliente: true» = el dato es del cliente (se cuenta una sola vez por cliente).
const CHECKS_POLIZA = [
  { id:'celular', label:'Celular', cliente:true, ok:(v,c)=> !!(c && (c.celular1||c.celular2||c.telefono)) },
  { id:'correo', label:'Correo', cliente:true, ok:(v,c)=> !!(c && c.email) },
  { id:'placa', label:'Placa', aplica:v=> PRODUCTOS_CON_PROTOCOLO.includes(v.tipoProducto), ok:v=> !!normalizarPlaca(v.vehPlaca) },
  { id:'vehiculo', label:'Marca y modelo', aplica:v=> v.tipoProducto==='seguros_vehiculares', ok:v=> !!(v.vehMarca && v.vehModelo) },
  { id:'suma', label:'Suma asegurada', aplica:v=> v.tipoProducto==='seguros_vehiculares', ok:v=> Number(v.vehSumaAsegurada) > 0 },
  { id:'prima', label:'Prima real', ok:v=> !primaAproximada(v) },
  { id:'pdf', label:'PDF de la póliza', ok:v=> !!(v.polizaPDFId || v.polizaPDFNombre) },
];
function revisarPoliza(v){
  const c = state.clientes.find(x=>x.id===v.clienteId);
  const aplican = CHECKS_POLIZA.filter(k=> !k.aplica || k.aplica(v));
  const faltan = aplican.filter(k=> !k.ok(v, c));
  return { c, aplican, faltan, pct: aplican.length ? Math.round((aplican.length - faltan.length) / aplican.length * 100) : 100 };
}
function polizasVigentesCompletar(){
  return misVentas(state.ventas).filter(v=> ventaSeguroActiva(v) && !esEndoso(v) && v.numeroPoliza && v.vigenciaFin && daysUntil(v.vigenciaFin) >= 0);
}
function completitudCartera(polizas){
  let total = 0, ok = 0; const vistos = new Set();
  polizas.forEach(v=>{
    const { c, aplican, faltan } = revisarPoliza(v);
    aplican.forEach(k=>{
      if(k.cliente){ const clave = k.id+'|'+(c?c.id:v.id); if(vistos.has(clave)) return; vistos.add(clave); }
      total++; if(!faltan.includes(k)) ok++;
    });
  });
  return total ? Math.round(ok / total * 100) : 100;
}
function vencidasPorCerrar(){
  return misVentas(state.ventas).filter(v=> ventaSeguroActiva(v) && !esEndoso(v) && v.numeroPoliza && v.vigenciaFin && daysUntil(v.vigenciaFin) < 0)
    .map(v=> Object.assign({ v, dias: daysUntil(v.vigenciaFin) }, cierreRenovacion(v)));
}
// Retención: de las pólizas que vencieron en los últimos «dias», cuántas se renovaron.
function tasaRetencion(dias){
  const hoy = todayISO();
  const base = vencidasPorCerrar().filter(x=> x.v.vigenciaFin >= addDaysISO(hoy, -dias));
  const ren = base.filter(x=> x.estado==='renovado').length, no = base.filter(x=> x.estado==='no_renueva').length;
  return { base: base.length, ren, no, pend: base.length - ren - no, pct: base.length ? Math.round(ren / base.length * 100) : null, pctCerradas: (ren+no) ? Math.round(ren / (ren+no) * 100) : null };
}
// Botones de cierre de una póliza vencida (ficha del cliente y bandeja «Cerrar vencidas»)
function botonesCierrePoliza(v){
  if(esAsesorSesion()) return '';
  return `<button class="btn btn-sm" data-cv-renovada="${v.id}" title="Se renovó: sube el PDF de la renovación o márcala como renovada">✓ Renovada</button><button class="btn btn-ghost btn-sm" data-cv-perdida="${v.id}" style="margin-left:4px;" title="No se renovó: elige el motivo">✗ No renovó</button>`;
}
function abrirCierreVencida(v, tipo){
  const esc = t => String(t??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  const cli = state.clientes.find(c=>c.id===v.clienteId);
  const ov = document.createElement('div');
  ov.className = 'modal-backdrop';
  ov.innerHTML = `<div class="modal" style="max-width:520px;">
    <h2>${tipo==='renovada' ? '✓ Póliza renovada' : '✗ La póliza no se renovó'}</h2>
    <div class="modal-hint">${esc(cli?cli.nombre:'')} · ${esc(prodLabel(v.tipoProducto))} · ${esc(v.aseguradora||'')} ${esc(v.numeroPoliza||'')}${v.vehPlaca?' · '+esc(v.vehPlaca):''} · venció el ${fmtDate(v.vigenciaFin)}</div>
    ${tipo==='renovada' ? `
      <div class="card" style="padding:12px;margin-bottom:10px;background:var(--primary-soft);">
        <div style="font-weight:600;margin-bottom:4px;">Recomendado: registrar la póliza nueva</div>
        <div class="hint" style="margin-bottom:8px;">Sube el PDF de la renovación: la IA crea la póliza nueva (con su comisión) y esta queda como «Renovada».</div>
        <button class="btn btn-primary btn-sm" id="cvPDF">🤖 Subir PDF de la renovación</button>
      </div>
      <div class="hint" style="margin-bottom:6px;">Si la renovación ya está registrada con otro número o no la tienes a la mano, solo márcala:</div>
      <label><span class="hint">Nota (opcional)</span><input type="text" id="cvNota" style="width:100%;" placeholder="Ej.: Renovó con Rímac, póliza 2101-…"></label>`
    : `
      <label><span class="hint">Motivo *</span><select id="cvMotivo" style="width:100%;"><option value="">— Elegir —</option>${MOTIVOS_NO_RENUEVA.map(m=>`<option>${esc(m)}</option>`).join('')}</select></label>
      <label style="display:block;margin-top:8px;"><span class="hint">Nota (opcional)</span><input type="text" id="cvNota" style="width:100%;" placeholder="Ej.: Se fue con Pacífico por precio"></label>`}
    <div id="cvError" style="color:var(--danger);font-size:13px;margin:6px 0;"></div>
    <div class="modal-actions"><button class="btn" id="cvCancelar">Cancelar</button><button class="btn btn-primary" id="cvGuardar">${tipo==='renovada' ? 'Marcar como renovada' : 'Guardar «No renovó»'}</button></div>
  </div>`;
  (document.getElementById('crm-app')||document.body).appendChild(ov);
  const $ = id => ov.querySelector('#'+id);
  const cerrar = () => ov.remove();
  $('cvCancelar').onclick = cerrar;
  ov.addEventListener('click', e=>{ if(e.target===ov) cerrar(); });
  if($('cvPDF')) $('cvPDF').onclick = () => { cerrar(); elegirPDFYRegistrar($('cvPDF'), { modo:'renovacion', ventaId: v.id }); };
  $('cvGuardar').onclick = () => {
    const nota = $('cvNota').value.trim();
    if(tipo==='renovada'){
      marcarRenovacion(v, 'renovado', ['Renovada (cierre de vencidas)', nota].filter(Boolean).join(' · '));
    } else {
      const motivo = $('cvMotivo').value;
      if(!motivo){ $('cvError').textContent = 'Elige el motivo por el que no se renovó.'; return; }
      marcarRenovacion(v, 'no_renueva', [nota, 'Motivo: '+motivo].filter(Boolean).join(' · '), { motivo });
    }
    save(); cerrar(); render();
  };
}
async function abrirPDFPoliza(v, link){
  if(!v || !v.polizaPDFId){ alert('Esta póliza no tiene el PDF guardado en el CRM. Adjúntalo desde «Editar».'); return; }
  const texto = link ? link.textContent : '';
  if(link) link.textContent = 'Abriendo…';
  try{
    const archivo = await obtenerArchivoFirebase(v.polizaPDFId);
    if(!archivo) alert('El archivo ya no está disponible.');
    else window.open(archivo.data, '_blank');
  }catch(err){ alert('No se pudo abrir el archivo: ' + err.message); }
  if(link) link.textContent = texto;
}
function wireAccionesPoliza(){
  const venta = id => state.ventas.find(v=>v.id===id);
  document.querySelectorAll('#main-view [data-cv-renovada]').forEach(b=> b.onclick = ()=>{ const v = venta(b.dataset.cvRenovada); if(v) abrirCierreVencida(v, 'renovada'); });
  document.querySelectorAll('#main-view [data-cv-perdida]').forEach(b=> b.onclick = ()=>{ const v = venta(b.dataset.cvPerdida); if(v) abrirCierreVencida(v, 'perdida'); });
  document.querySelectorAll('#main-view [data-ver-pdf-poliza]').forEach(a=> a.onclick = e=>{ e.preventDefault(); abrirPDFPoliza(venta(a.dataset.verPdfPoliza), a); });
  document.querySelectorAll('#main-view [data-renov-actualizar]').forEach(b=> b.onclick = ()=>{ const v = venta(b.dataset.renovActualizar); if(v) abrirMesaActualizar(v); });
  document.querySelectorAll('#main-view [data-ir-completar]').forEach(b=> b.onclick = e=>{ e.preventDefault(); polVista = 'completar'; filtroCompletarCliente = b.dataset.irCompletar || ''; filtroCompletarFalta = ''; completarPagina = 1; fichaClienteId = null; tab = 'polizas'; render(); });
}

// ---- Vigencias y Renovaciones: vistas «Completar datos» y «Cerrar vencidas» ----
let polVista = 'lista', filtroCompletarFalta = '', filtroCompletarCliente = '', completarPagina = 1;
let cvPeriodo = '365', cvAseg = '', cvTexto = '', cvSeleccion = new Set();
const COMPLETAR_POR_PAGINA = 20;
function barraVistasPolizas(){
  const nCompletar = polizasVigentesCompletar().filter(v=> revisarPoliza(v).faltan.length).length;
  const nVencidas = vencidasPorCerrar().filter(x=> !x.cerrada).length;
  const b = (id, label) => `<button class="btn ${polVista===id?'btn-primary':''}" data-pol-vista="${id}">${label}</button>`;
  return `<div class="toolbar" style="gap:6px;flex-wrap:wrap;margin-bottom:14px;">
    ${b('lista','📋 Pólizas')}${b('completar',`🧩 Completar datos <span class="num">(${nCompletar})</span>`)}${esAsesorSesion() ? '' : b('vencidas',`⏹ Cerrar vencidas <span class="num">(${nVencidas})</span>`)}
  </div>`;
}
function viewCompletarDatos(){
  const esc = t => String(t??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  const vigentes = polizasVigentesCompletar();
  const pct = completitudCartera(vigentes);
  const revisadas = vigentes.map(v=> Object.assign({ v }, revisarPoliza(v)));
  const conteo = {}; CHECKS_POLIZA.forEach(k=> conteo[k.id] = 0);
  revisadas.forEach(x=> x.faltan.forEach(k=> conteo[k.id]++));
  const cliFiltro = filtroCompletarCliente ? state.clientes.find(c=>c.id===filtroCompletarCliente) : null;
  let rows = revisadas.filter(x=> x.faltan.length && (!filtroCompletarFalta || x.faltan.some(k=>k.id===filtroCompletarFalta)) && (!cliFiltro || x.v.clienteId===cliFiltro.id));
  rows.sort((a,b)=> a.pct - b.pct || (a.v.vigenciaFin||'').localeCompare(b.v.vigenciaFin||''));
  const totalPaginas = Math.max(1, Math.ceil(rows.length / COMPLETAR_POR_PAGINA));
  if(completarPagina > totalPaginas) completarPagina = totalPaginas;
  const pagina = rows.slice((completarPagina-1)*COMPLETAR_POR_PAGINA, completarPagina*COMPLETAR_POR_PAGINA);
  const campo = (id, v, label, ph, tipo) => `<label style="display:flex;flex-direction:column;gap:2px;min-width:130px;flex:1;"><span class="hint">${label}</span><input type="${tipo==='number'?'number':'text'}" ${tipo&&tipo!=='number'?`inputmode="${tipo}"`:''} id="cd_${id}_${v.id}" placeholder="${ph}" style="width:100%;"></label>`;
  const tarjeta = x=>{
    const v = x.v, c = x.c, falta = id => x.faltan.some(k=>k.id===id);
    const inputs = [
      falta('celular') ? campo('celular', v, 'Celular del cliente', 'Ej.: 987654321', 'tel') : '',
      falta('correo') ? campo('correo', v, 'Correo del cliente', 'nombre@correo.com', 'email') : '',
      falta('placa') ? campo('placa', v, 'Placa', 'Ej.: ABC123') : '',
      falta('vehiculo') && !v.vehMarca ? campo('marca', v, 'Marca', 'Ej.: Toyota') : '',
      falta('vehiculo') && !v.vehModelo ? campo('modelo', v, 'Modelo', 'Ej.: Yaris') : '',
      falta('suma') ? campo('suma', v, `Suma asegurada (${v.moneda==='USD'?'US$':'S/'})`, 'Ej.: 15000', 'number') : '',
    ].join('');
    const soloFormulario = x.faltan.filter(k=> ['prima','pdf'].includes(k.id));
    return `<div class="card" style="padding:12px 14px;border-left:4px solid ${x.pct<50?'var(--danger)':x.pct<80?'var(--accent)':'#3D8B6A'};">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start;">
        <div style="min-width:0;">
          ${c?`<a href="#" data-ficha-cliente="${c.id}" style="color:var(--primary);font-weight:600;">${esc(c.nombre)}</a>`:'<b>Sin cliente</b>'}
          <div class="hint">${esc(prodLabel(v.tipoProducto))} · ${esc(v.aseguradora||'')} · N° ${esc(v.numeroPoliza)}${v.vehPlaca?' · '+esc(v.vehPlaca):''} · vence ${fmtDate(v.vigenciaFin)}</div>
          <div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap;">${x.faltan.map(k=>`<span class="pill pill-red">Falta ${k.label.toLowerCase()}</span>`).join('')}</div>
        </div>
        <div style="text-align:right;min-width:110px;">
          <div class="num" style="font-weight:700;">${x.pct}%</div>
          <div style="height:6px;background:var(--border);border-radius:4px;overflow:hidden;width:110px;"><div style="height:6px;width:${x.pct}%;background:${x.pct<50?'var(--danger)':x.pct<80?'var(--accent)':'#3D8B6A'};"></div></div>
        </div>
      </div>
      ${inputs ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:flex-end;">${inputs}<button class="btn btn-primary btn-sm" data-completar-guardar="${v.id}">Guardar</button></div>` : ''}
      <div id="cdError_${v.id}" style="color:var(--danger);font-size:12.5px;margin-top:4px;"></div>
      ${soloFormulario.length ? `<div class="hint" style="margin-top:6px;">${soloFormulario.map(k=> k.id==='prima' ? 'La prima es aproximada (viene del reporte de Alta): pon la prima real del PDF' : 'Adjunta el PDF de la póliza').join(' · ')} → <button class="btn btn-ghost btn-sm" data-edit-venta="${v.id}">Editar póliza</button></div>` : ''}
      ${falta('pdf') ? `<div data-pdf-drop="${v.id}" style="margin-top:8px;border:1.5px dashed var(--border);border-radius:8px;padding:8px 10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:13px;">
        <button class="btn btn-sm" data-pdf-adjuntar="${v.id}">📎 Adjuntar PDF</button><span class="hint" id="cdPdf_${v.id}">o arrastra aquí el PDF de la póliza</span>
        <input type="file" accept="application/pdf" data-pdf-input="${v.id}" style="display:none;"></div>` : ''}
    </div>`;
  };
  return `
    <div class="page-head"><div><h1>Vigencias y Renovaciones</h1><p>Completa los datos que le faltan a cada póliza vigente. Lo que escribas aquí solo agrega datos: nunca borra lo que ya está.</p></div></div>
    ${barraVistasPolizas()}
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:14px;">
      <div class="card stat-card" style="background:${pct<60?'#8C3B3B':pct<85?'#B8823D':'#3D6B52'};color:#fff;padding:14px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Cartera completa</div>
        <div class="value num" style="color:#fff;">${pct}%</div>
        <div class="hint" style="color:rgba(255,255,255,0.8);">${vigentes.length} pólizas vigentes · ${revisadas.filter(x=>x.faltan.length).length} con datos pendientes</div>
      </div>
      ${CHECKS_POLIZA.map(k=>`<div class="card stat-card" data-completar-falta="${k.id}" style="cursor:pointer;padding:14px;${filtroCompletarFalta===k.id?'outline:2px solid var(--primary);':''}">
        <div class="label">Sin ${k.label.toLowerCase()}</div>
        <div class="value num">${conteo[k.id]}</div>
        <div class="hint">${filtroCompletarFalta===k.id?'Filtrando · clic para quitar':'Clic para ver solo estas'}</div>
      </div>`).join('')}
    </div>
    ${cliFiltro ? `<div class="card" style="padding:10px 14px;margin-bottom:10px;background:var(--primary-soft);">Mostrando solo las pólizas de <b>${esc(cliFiltro.nombre)}</b> · <a href="#" id="cdQuitarCliente">ver toda la cartera</a></div>` : ''}
    <div class="hint" style="margin-bottom:8px;">${rows.length} póliza(s) por completar, de la más incompleta a la más completa. Al guardar, la póliza sale de la lista cuando ya no le falta nada.</div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${pagina.length ? pagina.map(tarjeta).join('') : `<div class="card" style="padding:16px;">🎉 No hay pólizas con datos pendientes${filtroCompletarFalta||cliFiltro?' con este filtro':''}.</div>`}
    </div>
    ${totalPaginas>1 ? `<div style="display:flex;gap:8px;align-items:center;justify-content:center;margin-top:12px;">
      <button class="btn btn-ghost btn-sm" id="cdPagAnt" ${completarPagina<=1?'disabled':''}>‹ Anterior</button>
      <span class="hint">Página ${completarPagina} de ${totalPaginas}</span>
      <button class="btn btn-ghost btn-sm" id="cdPagSig" ${completarPagina>=totalPaginas?'disabled':''}>Siguiente ›</button>
    </div>` : ''}
  `;
}
function guardarCompletarDatos(v){
  const val = id => { const el = document.getElementById(`cd_${id}_${v.id}`); return el ? el.value.trim() : ''; };
  const errorEl = document.getElementById('cdError_'+v.id);
  const cli = state.clientes.find(c=>c.id===v.clienteId);
  const celular = val('celular').replace(/[^\d+]/g,''), correo = val('correo'), placa = normalizarPlaca(val('placa'));
  const marca = val('marca'), modelo = val('modelo'), suma = parseFloat(val('suma'))||0;
  const errores = [];
  if(celular && celular.replace(/\D/g,'').length < 9) errores.push('El celular debe tener al menos 9 dígitos.');
  if(correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) errores.push('El correo no parece válido.');
  if(placa && !/^[A-Z0-9]{5,7}$/.test(placa)) errores.push('La placa debe tener entre 5 y 7 letras o números (ej.: ABC123).');
  if(val('suma') && suma<=0) errores.push('La suma asegurada debe ser mayor que cero.');
  if(errores.length){ if(errorEl) errorEl.textContent = errores.join(' '); return; }
  const cambios = [];
  // Solo se llenan campos vacíos: nunca se pisa un dato existente
  if(cli && celular && !(cli.celular1||cli.celular2||cli.telefono)){ cli.celular1 = celular; cambios.push('celular '+celular); }
  if(cli && correo && !cli.email){ cli.email = correo; cambios.push('correo '+correo); }
  if(placa && !normalizarPlaca(v.vehPlaca)){ v.vehPlaca = placa; cambios.push('placa '+placa); }
  if(marca && !v.vehMarca){ v.vehMarca = marca; cambios.push('marca '+marca); }
  if(modelo && !v.vehModelo){ v.vehModelo = modelo; cambios.push('modelo '+modelo); }
  if(suma>0 && !(Number(v.vehSumaAsegurada)>0)){ v.vehSumaAsegurada = suma; cambios.push('suma asegurada '+fmtMonedaVal(suma, v.moneda)); }
  if(!cambios.length){ if(errorEl) errorEl.textContent = 'Escribe al menos un dato para guardar.'; return; }
  registrarAuditoria('editar', 'venta', v.id, `Completar datos ${folioV(v.folio)} — ${cli?cli.nombre:''}: ${cambios.join(', ')}`);
  save(); render();
}
function viewCierreVencidas(){
  const esc = t => String(t??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  const hoy = todayISO();
  const todas = vencidasPorCerrar();
  const abiertas = todas.filter(x=> !x.cerrada);
  const q = cvTexto.trim().toLowerCase();
  const cliDe = v => state.clientes.find(c=>c.id===v.clienteId);
  const rows = abiertas.filter(x=> (cvPeriodo==='todas' || x.v.vigenciaFin >= addDaysISO(hoy, -Number(cvPeriodo))) && (!cvAseg || x.v.aseguradora===cvAseg)
    && (!q || `${(cliDe(x.v)||{}).nombre||''} ${x.v.numeroPoliza||''} ${x.v.vehPlaca||''} ${prodLabel(x.v.tipoProducto)}`.toLowerCase().includes(q)))
    .sort((a,b)=> (b.v.vigenciaFin||'').localeCompare(a.v.vigenciaFin||''));
  cvSeleccion.forEach(id=>{ if(!rows.some(x=>x.v.id===id)) cvSeleccion.delete(id); });
  const t12 = tasaRetencion(365), t90 = tasaRetencion(90);
  const motivos = {}; todas.filter(x=> x.estado==='no_renueva' && x.r.motivo && x.v.vigenciaFin >= addDaysISO(hoy, -365)).forEach(x=> motivos[x.r.motivo] = (motivos[x.r.motivo]||0) + 1);
  const topMotivos = Object.entries(motivos).sort((a,b)=> b[1]-a[1]).slice(0,3);
  const primaUSD = arr => fmtUSD(arr.reduce((s,x)=> s + mesaPrimaUSD(x.v), 0));
  const asegs = Array.from(new Set(abiertas.map(x=> x.v.aseguradora).filter(Boolean))).sort();
  const tarjeta = (titulo, valor, color, nota) => `<div class="card stat-card" style="background:${color};color:#fff;padding:14px;"><div class="label" style="color:rgba(255,255,255,0.85);">${titulo}</div><div class="value num" style="color:#fff;">${valor}</div><div class="hint" style="color:rgba(255,255,255,0.8);">${nota}</div></div>`;
  const todasSel = rows.length>0 && rows.every(x=> cvSeleccion.has(x.v.id));
  return `
    <div class="page-head"><div><h1>Vigencias y Renovaciones</h1><p>Pólizas que ya vencieron y todavía no dicen si se renovaron o se perdieron. Cerrarlas deja la cartera real y mide tu retención.</p></div></div>
    ${barraVistasPolizas()}
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin-bottom:14px;">
      ${tarjeta('Vencidas sin cerrar', abiertas.length, '#7A4B42', primaUSD(abiertas)+' en prima')}
      ${tarjeta('Retención 12 meses', t12.pct==null?'—':t12.pct+'%', '#3D6B52', `${t12.ren} renovadas de ${t12.base} vencidas · ${t12.pend} sin cerrar${t12.pctCerradas!=null?` · ${t12.pctCerradas}% de las cerradas`:''}`)}
      ${tarjeta('Retención 90 días', t90.pct==null?'—':t90.pct+'%', '#2E5266', `${t90.ren} renovadas · ${t90.no} perdidas · ${t90.pend} sin cerrar`)}
      ${tarjeta('Perdidas 12 meses', t12.no, '#B8483A', topMotivos.length ? 'Motivos: '+topMotivos.map(([m,n])=>`${m} (${n})`).join(', ') : 'Aún sin motivos registrados')}
    </div>
    <div class="toolbar" style="flex-wrap:wrap;gap:6px;">
      ${[['90','Últimos 90 días'],['365','Último año'],['todas','Todas']].map(([k,l])=>`<button class="btn btn-sm ${cvPeriodo===k?'btn-primary':''}" data-cv-periodo="${k}">${l}</button>`).join('')}
      <select id="cvAseg"><option value="">Todas las aseguradoras</option>${asegs.map(a=>`<option ${cvAseg===a?'selected':''}>${esc(a)}</option>`).join('')}</select>
      <input type="text" id="cvBuscar" placeholder="Buscar cliente, póliza o placa…" value="${esc(cvTexto)}" style="min-width:220px;">
    </div>
    <div class="card" style="padding:10px 14px;margin-bottom:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;${cvSeleccion.size?'':'opacity:.6;'}">
      <b>${cvSeleccion.size} seleccionada(s)</b>
      <button class="btn btn-sm" id="cvLoteRenovadas" ${cvSeleccion.size?'':'disabled'}>✓ Marcar como renovadas</button>
      <select id="cvLoteMotivo" ${cvSeleccion.size?'':'disabled'}><option value="">— Motivo —</option>${MOTIVOS_NO_RENUEVA.map(m=>`<option>${esc(m)}</option>`).join('')}</select>
      <button class="btn btn-sm" id="cvLotePerdidas" ${cvSeleccion.size?'':'disabled'}>✗ Marcar como no renovadas</button>
    </div>
    <div class="hint" style="margin-bottom:8px;">${rows.length} póliza(s) por cerrar, de la que venció más recientemente a la más antigua. Si registras la póliza nueva del mismo cliente y producto, la vencida se cierra sola como renovada.</div>
    <div class="card" style="padding:0;overflow-x:auto;">
      <table>
        <thead><tr><th style="width:28px;"><input type="checkbox" id="cvSelTodas" ${todasSel?'checked':''} title="Seleccionar todas las de la lista"></th><th>Cliente</th><th>Póliza</th><th>Placa</th><th>Venció</th><th>Prima</th><th>Cerrar</th></tr></thead>
        <tbody>
          ${rows.length===0 ? `<tr class="empty-row"><td colspan="7">No hay pólizas vencidas por cerrar con este filtro.</td></tr>` : rows.map(x=>{
            const v = x.v, cli = cliDe(v), tel = cli && (cli.celular1||cli.celular2||cli.telefono), prima = primaPoliza(v);
            return `<tr>
              <td><input type="checkbox" data-cv-sel="${v.id}" ${cvSeleccion.has(v.id)?'checked':''}></td>
              <td>${cli?`<a href="#" data-ficha-cliente="${cli.id}" style="color:var(--primary);font-weight:600;">${esc(cli.nombre)}</a>`:'—'}</td>
              <td><span class="folio">${esc(v.numeroPoliza)}</span><div class="hint">${esc(prodLabel(v.tipoProducto))} · ${esc(v.aseguradora||'')}</div></td>
              <td>${v.vehPlaca?`<b class="num">${esc(v.vehPlaca)}</b>`:'—'}</td>
              <td>${fmtDate(v.vigenciaFin)}<div><span class="pill pill-red">hace ${-x.dias} d</span>${x.estado?` <span class="pill pill-gray">${esc((ESTADOS_RENOV.find(e=>e.id===x.estado)||{}).label||'')}</span>`:''}</div></td>
              <td class="num">${prima?fmtMonedaVal(prima, v.moneda):'—'}${primaAproximada(v)?'<div><span class="pill pill-gray" title="Prima estimada desde el reporte de Alta">≈ aprox.</span></div>':''}</td>
              <td style="white-space:nowrap;">${botonesCierrePoliza(v)}${tel?`<a class="btn btn-ghost btn-sm" style="margin-left:4px;" href="${linkWhatsApp(tel, mesaMensajeWA(x, cli))}" target="_blank" rel="noopener" title="Preguntar al cliente por WhatsApp si renovó">📲</a>`:''}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}
function wireVistasPolizas(){
  document.querySelectorAll('[data-pol-vista]').forEach(b=> b.onclick = ()=>{ polVista = b.dataset.polVista; if(polVista!=='completar') filtroCompletarCliente = ''; render(); });
  document.querySelectorAll('#main-view [data-ficha-cliente]').forEach(a=> a.onclick = e=>{ e.preventDefault(); fichaClienteId = a.dataset.fichaCliente; tab = 'clientes'; render(); });
  if(polVista==='completar'){
    document.querySelectorAll('[data-completar-falta]').forEach(el=> el.onclick = ()=>{ filtroCompletarFalta = filtroCompletarFalta===el.dataset.completarFalta ? '' : el.dataset.completarFalta; completarPagina = 1; render(); });
    document.querySelectorAll('[data-completar-guardar]').forEach(b=> b.onclick = ()=>{ const v = state.ventas.find(x=>x.id===b.dataset.completarGuardar); if(v) guardarCompletarDatos(v); });
    const adjuntarPDFBandeja = async (ventaId, file) => {
      const v = state.ventas.find(x=>x.id===ventaId); const aviso = document.getElementById('cdPdf_'+ventaId);
      const decir = (t, color) => { if(aviso){ aviso.textContent = t; aviso.style.color = color||''; } };
      if(!v || !file) return;
      if(file.type!=='application/pdf' && !/\.pdf$/i.test(file.name)){ decir('Ese archivo no es PDF.', 'var(--danger)'); return; }
      let final = file;
      try{
        if(file.size > LIMITE_ARCHIVO){
          decir(`Comprimiendo PDF (pesa ${fmtMB(file.size)} MB, el máximo es ${LIMITE_ARCHIVO_MB} MB)…`);
          final = await comprimirPDF(file, LIMITE_ARCHIVO);
          if(!final){ decir(`No se pudo comprimir por debajo de ${LIMITE_ARCHIVO_MB} MB. Prueba con ilovepdf.com/compress_pdf.`, 'var(--danger)'); return; }
        }
        decir('Comprobando la nube…');
        const id = await guardarArchivoFirebase(final.name, await leerComoDataUrl(final), (hecho, total)=> decir(`Subiendo ${total?Math.round(hecho*100/total):0} % (${fmtMB(hecho)} de ${fmtMB(total)} MB)…`));
        if(v.polizaPDFId) eliminarArchivoFirebase(v.polizaPDFId);
        v.polizaPDFId = id; v.polizaPDFNombre = final.name; v.pdfPendiente = '';
        registrarAuditoria('editar', 'venta', v.id, `PDF de la póliza adjuntado: ${final.name}`);
        save(); render();
      }catch(err){ decir('No se subió: ' + err.message, 'var(--danger)'); }
    };
    document.querySelectorAll('[data-pdf-adjuntar]').forEach(b=> b.onclick = ()=>{ const inp = document.querySelector(`[data-pdf-input="${b.dataset.pdfAdjuntar}"]`); if(inp) inp.click(); });
    document.querySelectorAll('[data-pdf-input]').forEach(inp=> inp.onchange = ()=> adjuntarPDFBandeja(inp.dataset.pdfInput, inp.files[0]));
    document.querySelectorAll('[data-pdf-drop]').forEach(zona=>{
      zona.ondragover = e=>{ e.preventDefault(); zona.style.borderColor = 'var(--primary)'; };
      zona.ondragleave = ()=>{ zona.style.borderColor = ''; };
      zona.ondrop = e=>{ e.preventDefault(); zona.style.borderColor = ''; adjuntarPDFBandeja(zona.dataset.pdfDrop, e.dataTransfer.files[0]); };
    });
    document.querySelectorAll('[id^="cd_"]').forEach(inp=> inp.onkeydown = e=>{ if(e.key==='Enter'){ const v = state.ventas.find(x=> inp.id.endsWith('_'+x.id)); if(v) guardarCompletarDatos(v); } });
    const q = document.getElementById('cdQuitarCliente'); if(q) q.onclick = e=>{ e.preventDefault(); filtroCompletarCliente = ''; render(); };
    const ant = document.getElementById('cdPagAnt'); if(ant) ant.onclick = ()=>{ completarPagina = Math.max(1, completarPagina-1); render(); };
    const sig = document.getElementById('cdPagSig'); if(sig) sig.onclick = ()=>{ completarPagina++; render(); };
  }
  if(polVista==='vencidas'){
    document.querySelectorAll('[data-cv-periodo]').forEach(b=> b.onclick = ()=>{ cvPeriodo = b.dataset.cvPeriodo; render(); });
    const aseg = document.getElementById('cvAseg'); if(aseg) aseg.onchange = ()=>{ cvAseg = aseg.value; render(); };
    const bus = document.getElementById('cvBuscar'); if(bus) bus.oninput = ()=>{ cvTexto = bus.value; renderDiferido('cierreVencidas'); };
    document.querySelectorAll('[data-cv-sel]').forEach(ch=> ch.onchange = ()=>{ if(ch.checked) cvSeleccion.add(ch.dataset.cvSel); else cvSeleccion.delete(ch.dataset.cvSel); render(); });
    const todas = document.getElementById('cvSelTodas');
    if(todas) todas.onchange = ()=>{ const ids = Array.from(document.querySelectorAll('[data-cv-sel]')).map(ch=> ch.dataset.cvSel); if(todas.checked) ids.forEach(id=> cvSeleccion.add(id)); else cvSeleccion.clear(); render(); };
    const lote = (estado, motivo) => {
      const ventas = Array.from(cvSeleccion).map(id=> state.ventas.find(v=>v.id===id)).filter(Boolean);
      if(!ventas.length) return;
      if(!confirm(`¿Marcar ${ventas.length} póliza(s) como ${estado==='renovado'?'renovadas':'no renovadas (motivo: '+motivo+')'}? Queda registrado en la auditoría y se puede cambiar después desde la Mesa de renovaciones.`)) return;
      ventas.forEach(v=> estado==='renovado' ? marcarRenovacion(v, 'renovado', 'Renovada (cierre de vencidas en lote)') : marcarRenovacion(v, 'no_renueva', 'Motivo: '+motivo+' (cierre en lote)', { motivo }));
      cvSeleccion.clear(); save(); render();
    };
    const bRen = document.getElementById('cvLoteRenovadas'); if(bRen) bRen.onclick = ()=> lote('renovado');
    const bPer = document.getElementById('cvLotePerdidas'); if(bPer) bPer.onclick = ()=>{ const m = document.getElementById('cvLoteMotivo').value; if(!m){ alert('Elige el motivo antes de marcarlas como no renovadas.'); return; } lote('no_renueva', m); };
  }
}
function mesaMensajeWA(x, cli){
  const v = x.v, nombre = cli ? cli.nombre : '', pol = `${prodLabel(v.tipoProducto)} (${v.aseguradora||''}${v.numeroPoliza?' N° '+v.numeroPoliza:''}${v.vehPlaca?', placa '+v.vehPlaca:''})`;
  if(x.dias < 0) return `Hola ${nombre}, le saluda Eduardo Flores de Alta Corredores. Su póliza de ${pol} venció el ${fmtDate(v.vigenciaFin)}. ¿Pudo renovarla? Si desea, le ayudo hoy mismo a renovarla o a cotizar otras opciones.`;
  if(x.estado==='propuesta') return `Hola ${nombre}, le saluda Eduardo Flores de Alta Corredores. Le escribo por la propuesta de renovación de su ${pol}, que vence el ${fmtDate(v.vigenciaFin)}. ¿Pudo revisarla? Quedo atento para emitirla a tiempo.`;
  return `Hola ${nombre}, le saluda Eduardo Flores de Alta Corredores. Su póliza de ${pol} vence el ${fmtDate(v.vigenciaFin)}. Ya estoy preparando su renovación para que no se quede sin cobertura. ¿Desea mantener las mismas coberturas o quiere que le cotice otras opciones?`;
}
function viewMesaRenovaciones(){
  const todas = mesaRenovaciones();
  const q = filtroMesaBusqueda.trim().toLowerCase();
  const cliDe = v => state.clientes.find(c=>c.id===v.clienteId);
  const enVentana = x => filtroMesaVentana==='todas' ? true : filtroMesaVentana==='vencidas' ? x.dias<0 : filtroMesaVentana==='proximas' ? x.dias>=0 : filtroMesaVentana==='30' ? (x.dias>=0 && x.dias<=30) : filtroMesaVentana==='60' ? (x.dias>30 && x.dias<=60) : filtroMesaVentana==='90' ? (x.dias>60 && x.dias<=90) : filtroMesaVentana==='atrasadas' ? x.atrasada : true;
  const visibles = todas.filter(x=> enVentana(x) && (!filtroMesaAseg || (x.v.aseguradora||'')===filtroMesaAseg) && (!q || `${(cliDe(x.v)||{}).nombre||''} ${x.v.numeroPoliza||''} ${x.v.vehPlaca||''} ${prodLabel(x.v.tipoProducto)} ${x.v.aseguradora||''}`.toLowerCase().includes(q)));
  const abiertas = todas.filter(x=> !x.cerrada);
  const prox90 = abiertas.filter(x=> x.dias>=0), riesgo30 = abiertas.filter(x=> x.dias>=0 && x.dias<=30 && x.estado!=='confirma');
  const vencidas = abiertas.filter(x=> x.dias<0), atrasadas = abiertas.filter(x=> x.atrasada);
  const tasa = mesaTasaRenovacion();
  const sumaUSD = arr => fmtUSD(arr.reduce((s,x)=> s + mesaPrimaUSD(x.v), 0));
  const motivos = {}; todas.filter(x=> x.estado==='no_renueva' && x.r.motivo).forEach(x=> motivos[x.r.motivo] = (motivos[x.r.motivo]||0) + 1);
  const topMotivo = Object.entries(motivos).sort((a,b)=> b[1]-a[1])[0];
  const tarjeta = (titulo, valor, color, nota, ventana)=> `<div class="card stat-card" ${ventana?`data-mesa-ventana="${ventana}" style="cursor:pointer;background:${color};color:#fff;padding:14px;"`:`style="background:${color};color:#fff;padding:14px;"`}><div class="label" style="color:rgba(255,255,255,0.88);">${titulo}</div><div class="value num" style="color:#fff;">${valor}</div>${nota?`<div style="font-size:11.5px;color:rgba(255,255,255,0.85);">${nota}</div>`:''}</div>`;
  const asegs = Array.from(new Set(todas.map(x=> x.v.aseguradora).filter(Boolean))).sort();
  const pillDias = d => d<0 ? `<span class="pill pill-red">Venció hace ${-d} d</span>` : d<=15 ? `<span class="pill pill-red">${d} d</span>` : d<=30 ? `<span class="pill pill-gold">${d} d</span>` : `<span class="pill pill-gray">${d} d</span>`;
  const tarjetaPoliza = x=>{
    const v = x.v, cli = cliDe(v), tel = cli && (cli.celular1||cli.telefono);
    const propuesta = x.r.primaPropuesta ? `<div class="hint">Propuesta: <b>${fmtMonedaVal(x.r.primaPropuesta, x.r.monedaPropuesta||v.moneda)}</b>${x.r.asegPropuesta && x.r.asegPropuesta!==v.aseguradora ? ' · '+x.r.asegPropuesta : ''}</div>` : '';
    const prima = Number(v.primaBruta)||Number(v.primaNeta)||0;
    return `<div class="card" style="padding:10px 12px;${x.atrasada?'border-left:4px solid var(--danger);':''}">
      <div style="display:flex;justify-content:space-between;gap:6px;align-items:flex-start;">
        ${cli?`<a href="#" data-ficha-cliente="${cli.id}" style="color:var(--primary);font-weight:600;font-size:13px;">${cli.nombre}</a>`:'<b>—</b>'}
        ${pillDias(x.dias)}
      </div>
      <div class="hint">${prodLabel(v.tipoProducto)} · ${v.aseguradora||''}${v.vehPlaca?' · '+v.vehPlaca:''}</div>
      <div class="hint">${folioV(v.folio)}${v.numeroPoliza?' · '+v.numeroPoliza:''} · vence ${fmtDate(v.vigenciaFin)}${prima?' · '+fmtMonedaVal(prima, v.moneda):''}</div>
      ${propuesta}
      ${x.estado==='no_renueva' && x.r.motivo ? `<div class="hint">Motivo: <b>${x.r.motivo}</b></div>` : ''}
      ${x.renueva ? `<div class="hint">Renovada con ${folioV(x.renueva.folio)}</div>` : ''}
      ${x.atrasada ? `<div style="font-size:11.5px;color:var(--danger);margin-top:3px;">⚠ ${x.falta}</div>` : ''}
      ${x.r.proximo && !x.cerrada ? `<div class="hint" ${x.proximoVencido?'style="color:var(--danger);"':''}>Próximo contacto: ${fmtDate(x.r.proximo)}</div>` : ''}
      ${x.r.nota ? `<div class="hint" title="${String(x.r.nota).replace(/"/g,'&quot;')}">📝 ${String(x.r.nota).slice(0,60)}</div>` : ''}
      <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px;">
        ${!x.cerrada ? `<button class="btn btn-primary btn-sm" data-mesa-actualizar="${v.id}" title="Cambiar etapa, prima propuesta, próximo contacto o nota">Actualizar</button>` : `<button class="btn btn-ghost btn-sm" data-mesa-actualizar="${v.id}">Editar</button>`}
        ${tel && !x.cerrada ? `<a class="btn btn-sm" href="${linkWhatsApp(tel, mesaMensajeWA(x, cli))}" target="_blank" rel="noopener" data-mesa-wa="${v.id}" title="Escribir por WhatsApp (si estaba por gestionar pasa a Avisado)">📲</a>` : ''}
        ${!x.cerrada ? `<button class="btn btn-ghost btn-sm" data-renovar-pdf="${v.id}" title="Sube el PDF de la renovación: la IA crea la póliza nueva y esta pasa a Renovado">🤖 PDF</button>` : ''}
        <button class="btn btn-ghost btn-sm" data-mesa-gestion="${v.id}" title="Registrar gestión en la Bitácora 360">+ Gestión</button>
      </div>
    </div>`;
  };
  const columnas = ESTADOS_RENOV.filter(e=> MESA_ETAPAS.includes(e.id)).concat([{ id:'cerradas', label:'Cerradas' }]);
  return `
    <div class="page-head"><div><h1>🔁 Mesa de renovaciones</h1><p>Cada póliza avanza por etapas hasta quedar renovada o perdida. Meta: aviso o pedido a la aseguradora a 90 días, propuesta enviada a 60 y cliente confirmado a 30.</p></div>${puedeDescargar()?'<button class="btn" id="btnMesaExcel">⬇ Excel</button>':''}</div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px;margin-bottom:14px;">
      ${tarjeta('Por renovar en 90 días', prox90.length, '#2E5266', sumaUSD(prox90)+' en prima', 'proximas')}
      ${tarjeta('En riesgo (30 días)', riesgo30.length, '#B8823D', 'Sin confirmar · '+sumaUSD(riesgo30), '30')}
      ${tarjeta('Atrasadas según hitos', atrasadas.length, '#B8483A', 'Van detrás del plan 90/60/30', 'atrasadas')}
      ${tarjeta('Vencidas sin cerrar', vencidas.length, '#7A4B42', 'Último año', 'vencidas')}
      ${tarjeta('Tasa de renovación', tasa.pct==null?'—':tasa.pct+'%', '#3D6B52', `Últimos 90 d: ${tasa.ren} renovadas · ${tasa.no} perdidas · ${tasa.pend} sin cerrar${topMotivo?` · motivo principal: ${topMotivo[0]}`:''}`)}
    </div>
    <div class="toolbar" style="flex-wrap:wrap;gap:6px;">
      ${[['todas','Todas'],['proximas','Próximas 90 días'],['vencidas','Vencidas'],['30','0–30 días'],['60','31–60 días'],['90','61–90 días'],['atrasadas','Atrasadas']].map(([k,l])=>`<button class="btn ${filtroMesaVentana===k?'btn-primary':'btn-ghost'} btn-sm" data-mesa-ventana="${k}">${l}</button>`).join('')}
      <select id="mesaAseg" style="font-size:13px;"><option value="">Todas las aseguradoras</option>${asegs.map(a=>`<option ${filtroMesaAseg===a?'selected':''}>${a}</option>`).join('')}</select>
      <input type="text" id="mesaBuscar" placeholder="Buscar cliente, póliza o placa…" value="${filtroMesaBusqueda.replace(/"/g,'&quot;')}" style="min-width:220px;">
    </div>
    <div style="display:flex;gap:12px;overflow-x:auto;padding-bottom:10px;align-items:flex-start;">
      ${columnas.map(col=>{
        const items = visibles.filter(x=> col.id==='cerradas' ? x.cerrada : (!x.cerrada && x.estado===col.id));
        const prima = items.reduce((s,x)=> s + mesaPrimaUSD(x.v), 0);
        return `<div style="min-width:250px;flex:0 0 250px;">
          <div class="card" style="background:var(--primary-soft);padding:10px 12px;margin-bottom:8px;">
            <div style="font-weight:600;font-size:13.5px;">${col.id==='' ? 'Por gestionar' : col.label}</div>
            <div class="hint">${items.length} póliza(s)${prima?' · '+fmtUSD(prima):''}${col.id==='cerradas'?' · renovadas o perdidas':''}</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;max-height:70vh;overflow-y:auto;">
            ${items.length ? items.map(tarjetaPoliza).join('') : '<div class="hint" style="padding:8px;">Vacío</div>'}
          </div>
        </div>`;
      }).join('')}
    </div>
    <div class="hint" style="margin-top:6px;">Una póliza pasa sola a «Renovado» cuando registras la póliza nueva del mismo cliente y producto (o usas 🤖 PDF). Las etapas son las mismas de la pestaña Seguimiento y todo cambio queda en el Historial de auditoría y en la Bitácora 360. Los montos se muestran en US$ usando el tipo de cambio del CRM.</div>`;
}
function abrirMesaActualizar(v){
  const r = v.renov || {};
  const esc = t => String(t??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  const cli = state.clientes.find(c=>c.id===v.clienteId);
  const ov = document.createElement('div');
  ov.className = 'modal-backdrop';
  ov.innerHTML = `<div class="modal" style="max-width:560px;">
    <h2>Renovación ${folioV(v.folio)}</h2>
    <div class="modal-hint">${esc(cli?cli.nombre:'')} · ${esc(prodLabel(v.tipoProducto))} · ${esc(v.aseguradora||'')} ${esc(v.numeroPoliza||'')} · vence ${fmtDate(v.vigenciaFin)}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
      <label style="grid-column:1/-1;"><span class="hint">Etapa</span><select id="mzEstado" style="width:100%;">${ESTADOS_RENOV.map(e=>`<option value="${e.id}" ${(r.estado||'')===e.id?'selected':''}>${e.id===''?'Por gestionar':e.label}</option>`).join('')}</select></label>
      <label id="mzMotivoBox" style="grid-column:1/-1;"><span class="hint">Motivo por el que no renueva *</span><select id="mzMotivo" style="width:100%;"><option value="">— Elegir —</option>${MOTIVOS_NO_RENUEVA.map(m=>`<option ${r.motivo===m?'selected':''}>${m}</option>`).join('')}</select></label>
      <label><span class="hint">Aseguradora propuesta</span><input type="text" id="mzAseg" list="mzAsegs" value="${esc(r.asegPropuesta||v.aseguradora||'')}" style="width:100%;"><datalist id="mzAsegs">${(state.aseguradoras||[]).map(a=>`<option value="${esc(a)}">`).join('')}</datalist></label>
      <label><span class="hint">Prima propuesta</span><div style="display:flex;gap:6px;"><input type="number" step="0.01" min="0" id="mzPrima" value="${r.primaPropuesta||''}" style="flex:1;min-width:0;"><select id="mzMoneda"><option value="USD" ${(r.monedaPropuesta||v.moneda)==='USD'?'selected':''}>US$</option><option value="PEN" ${(r.monedaPropuesta||v.moneda)!=='USD'?'selected':''}>S/</option></select></div></label>
      <label><span class="hint">Próximo contacto</span><input type="date" id="mzProximo" value="${esc(r.proximo||'')}" style="width:100%;"></label>
      <label style="grid-column:1/-1;"><span class="hint">Nota</span><textarea id="mzNota" rows="2" style="width:100%;" placeholder="Ej.: Pidió cotizar también con Pacífico"></textarea></label>
    </div>
    <div id="mzError" style="color:var(--danger);font-size:13px;margin:6px 0;"></div>
    <div class="modal-actions"><button class="btn" id="mzCancelar">Cancelar</button><button class="btn btn-primary" id="mzGuardar">Guardar</button></div>
  </div>`;
  (document.getElementById('crm-app')||document.body).appendChild(ov);
  const $ = id => ov.querySelector('#'+id);
  const verMotivo = () => { $('mzMotivoBox').style.display = $('mzEstado').value==='no_renueva' ? '' : 'none'; };
  verMotivo(); $('mzEstado').onchange = verMotivo;
  const cerrar = () => ov.remove();
  $('mzCancelar').onclick = cerrar;
  ov.addEventListener('click', e=>{ if(e.target===ov) cerrar(); });
  $('mzGuardar').onclick = () => {
    const estado = $('mzEstado').value, motivo = estado==='no_renueva' ? $('mzMotivo').value : '';
    if(estado==='no_renueva' && !motivo){ $('mzError').textContent = 'Elige el motivo por el que no renueva.'; return; }
    const prima = parseFloat($('mzPrima').value)||0, asegP = $('mzAseg').value.trim();
    const extra = { motivo, asegPropuesta: asegP===(v.aseguradora||'') ? '' : asegP, primaPropuesta: prima, monedaPropuesta: prima ? $('mzMoneda').value : '', proximo: $('mzProximo').value };
    const nota = $('mzNota').value.trim();
    const igual = (r.estado||'')===estado && !nota && ['motivo','asegPropuesta','primaPropuesta','monedaPropuesta','proximo'].every(k=> String(r[k]||'')===String(extra[k]||''));
    if(igual){ cerrar(); return; }
    marcarRenovacion(v, estado, [nota, motivo && 'Motivo: '+motivo].filter(Boolean).join(' · '), extra);
    save(); cerrar(); render();
  };
}
function wireMesaRenovaciones(){
  document.querySelectorAll('[data-mesa-ventana]').forEach(b=> b.onclick = ()=>{ filtroMesaVentana = b.dataset.mesaVentana; render(); });
  const aseg = document.getElementById('mesaAseg'); if(aseg) aseg.onchange = ()=>{ filtroMesaAseg = aseg.value; render(); };
  const bus = document.getElementById('mesaBuscar');
  if(bus) bus.oninput = ()=>{ filtroMesaBusqueda = bus.value; clearTimeout(wireMesaRenovaciones._t); wireMesaRenovaciones._t = setTimeout(()=>{ render(); const b2 = document.getElementById('mesaBuscar'); if(b2){ b2.focus(); b2.setSelectionRange(b2.value.length, b2.value.length); } }, 250); };
  document.querySelectorAll('#main-view [data-ficha-cliente]').forEach(a=> a.onclick = e=>{ e.preventDefault(); fichaClienteId = a.dataset.fichaCliente; tab = 'clientes'; render(); });
  const venta = id => state.ventas.find(v=>v.id===id);
  document.querySelectorAll('[data-mesa-actualizar]').forEach(b=> b.onclick = ()=>{ const v = venta(b.dataset.mesaActualizar); if(v) abrirMesaActualizar(v); });
  document.querySelectorAll('[data-mesa-wa]').forEach(a=> a.addEventListener('click', ()=>{ const v = venta(a.dataset.mesaWa); if(v && !(v.renov&&v.renov.estado)){ marcarRenovacion(v, 'avisado', 'Aviso por WhatsApp'); save(); setTimeout(render, 300); } }));
  document.querySelectorAll('#main-view [data-renovar-pdf]').forEach(b=> b.onclick = () => elegirPDFYRegistrar(b, { modo:'renovacion', ventaId: b.dataset.renovarPdf }));
  document.querySelectorAll('[data-mesa-gestion]').forEach(b=> b.onclick = ()=>{ const v = venta(b.dataset.mesaGestion); if(!v) return; abrirFormGestion(null, { clienteId: v.clienteId, ventaId: v.id, aseguradora: v.aseguradora||'', numeroPoliza: v.numeroPoliza||'', tipoSeguro: v.tipoProducto||'', area:'Renovaciones', proximaGestion:'Cerrar la renovación', fechaSeguimiento: (v.renov||{}).proximo||'' }); });
  const xl = document.getElementById('btnMesaExcel');
  if(xl) xl.onclick = ()=>{
    const filas = mesaRenovaciones().map(x=>{ const v = x.v, c = state.clientes.find(k=>k.id===v.clienteId)||{}; const e = ESTADOS_RENOV.find(s=>s.id===x.estado);
      return [c.nombre||'', c.celular1||c.telefono||'', prodLabel(v.tipoProducto), v.aseguradora||'', v.numeroPoliza||'', v.vehPlaca||'', v.vigenciaFin, x.dias, x.estado===''?'Por gestionar':(e?e.label:x.estado), x.atrasada?x.falta:'', v.moneda||'', Number(v.primaBruta)||Number(v.primaNeta)||0, x.r.asegPropuesta||'', x.r.primaPropuesta||'', x.r.proximo||'', x.r.motivo||'', x.r.nota||'', folioV(v.folio)]; });
    exportExcel(`Mesa_renovaciones_${todayISO()}.xlsx`, ['Cliente','Celular','Producto','Aseguradora','Póliza','Placa','Vence','Días','Etapa','Atraso','Moneda','Prima actual','Aseguradora propuesta','Prima propuesta','Próximo contacto','Motivo no renueva','Última nota','Folio'], filas);
  };
}
function abrirFormSeguimiento(id){
  const s = id ? seguimientosLista().find(x=>x.id===id) : null;
  const d = s || { tipo:'cotizacion', fecha: todayISO(), proximo: addDaysISO(todayISO(), DIAS_SEGUIMIENTO_DEFECTO), moneda:'PEN' };
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9999;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 12px;';
  const clientesOrd = state.clientes.filter(c=>clientePerteneceAAsesor(c)).slice().sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));
  const esc = t => String(t||'').replace(/"/g,'&quot;');
  ov.innerHTML = `<div class="card" style="max-width:620px;width:100%;padding:20px;background:var(--bg,#fff);">
    <h2 style="margin:0 0 10px;">${s?'Editar':'Nueva'} cotización / pendiente</h2>
    <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px;">
      <div class="field"><label>Tipo</label><select id="sgTipo" style="width:100%;">${Object.entries(TIPOS_SEGUIMIENTO).map(([k,l])=>`<option value="${k}" ${d.tipo===k?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>Producto</label><select id="sgProducto" style="width:100%;"><option value="">—</option>${todosLosProductos().map(p=>`<option value="${p.id}" ${d.producto===p.id?'selected':''}>${p.label}</option>`).join('')}</select></div>
      <div class="field" style="grid-column:1/-1;"><label>Cliente del CRM</label><select id="sgCliente" style="width:100%;"><option value="">— Prospecto nuevo (escribe el nombre abajo) —</option>${clientesOrd.map(c=>`<option value="${c.id}" ${d.clienteId===c.id?'selected':''}>${c.nombre}</option>`).join('')}</select></div>
      <div class="field" style="grid-column:1/-1;"><label>Nombre del prospecto (si no está en el CRM)</label><input type="text" id="sgNombre" style="width:100%;" value="${esc(d.clienteNombre)}"></div>
      <div class="field"><label>Aseguradora(s)</label><input type="text" id="sgAseg" style="width:100%;" value="${esc(d.aseguradora)}" placeholder="Ej. Protecta / Pacífico"></div>
      <div class="field"><label>Prima cotizada</label><div style="display:flex;gap:6px;"><input type="number" step="0.01" id="sgPrima" style="flex:1;" value="${d.prima||''}"><select id="sgMoneda"><option value="PEN" ${d.moneda!=='USD'?'selected':''}>S/</option><option value="USD" ${d.moneda==='USD'?'selected':''}>US$</option></select></div></div>
      <div class="field"><label>Fecha de envío</label><input type="date" id="sgFecha" style="width:100%;" value="${d.fecha||''}"></div>
      <div class="field"><label>Próximo seguimiento</label><input type="date" id="sgProximo" style="width:100%;" value="${d.proximo||''}"></div>
      <div class="field" style="grid-column:1/-1;"><label>Detalle</label><textarea id="sgDetalle" style="width:100%;min-height:60px;">${d.detalle||''}</textarea></div>
    </div>
    <div style="display:flex;gap:8px;justify-content:space-between;margin-top:12px;">
      <div>${s?'<button class="btn btn-ghost" id="sgBorrar" style="color:var(--danger);">Eliminar</button>':''}</div>
      <div><button class="btn btn-ghost" id="sgCancelar">Cancelar</button> <button class="btn btn-primary" id="sgGuardar">Guardar</button></div>
    </div></div>`;
  document.body.appendChild(ov);
  const cerrar = ()=> ov.remove();
  ov.querySelector('#sgCancelar').onclick = cerrar;
  const b = ov.querySelector('#sgBorrar'); if(b) b.onclick = ()=>{ if(!confirm('¿Eliminar este registro de seguimiento?')) return; state.seguimientos = seguimientosLista().filter(x=>x.id!==s.id); registrarAuditoria('eliminar', 'seguimiento', s.id, `Seguimiento: ${descSegAud(s)}`); save(); cerrar(); render(); };
  ov.querySelector('#sgGuardar').onclick = ()=>{
    const datos = { tipo: ov.querySelector('#sgTipo').value, producto: ov.querySelector('#sgProducto').value, clienteId: ov.querySelector('#sgCliente').value, clienteNombre: ov.querySelector('#sgNombre').value.trim(), aseguradora: ov.querySelector('#sgAseg').value.trim(), prima: parseFloat(ov.querySelector('#sgPrima').value)||0, moneda: ov.querySelector('#sgMoneda').value, fecha: ov.querySelector('#sgFecha').value, proximo: ov.querySelector('#sgProximo').value, detalle: ov.querySelector('#sgDetalle').value.trim() };
    if(!datos.clienteId && !datos.clienteNombre){ alert('Elige un cliente o escribe el nombre del prospecto.'); return; }
    if(s) Object.assign(s, datos);
    else seguimientosLista().push(Object.assign({ id: uid(), estado:'abierto', log:[], creadoPor: nombreSesionActual() }, datos));
    registrarAuditoria(s?'editar':'crear', 'seguimiento', s?s.id:'', `Seguimiento: ${descSegAud(Object.assign({}, s||{}, datos))}`);
    save(); cerrar(); render();
  };
}
function wireSeguimiento(){
  const nuevo = document.getElementById('btnNuevoSeguimiento'); if(nuevo) nuevo.onclick = ()=> abrirFormSeguimiento(null);
  const bus = document.getElementById('segBuscar');
  if(bus) bus.oninput = ()=>{ filtroSegBusqueda = bus.value; clearTimeout(wireSeguimiento._t); wireSeguimiento._t = setTimeout(()=>{ render(); const b2 = document.getElementById('segBuscar'); if(b2){ b2.focus(); b2.setSelectionRange(b2.value.length, b2.value.length); } }, 250); };
  document.querySelectorAll('[data-seg-vista]').forEach(b=> b.onclick = ()=>{ filtroSegVista = b.dataset.segVista; render(); });
  document.querySelectorAll('#main-view [data-ficha-cliente]').forEach(a=> a.onclick = e=>{ e.preventDefault(); fichaClienteId = a.dataset.fichaCliente; tab = 'clientes'; render(); });
  const venta = id => state.ventas.find(v=>v.id===id);
  document.querySelectorAll('[data-renov-estado]').forEach(sel=> sel.onchange = ()=>{ const v = venta(sel.dataset.renovEstado); if(!v) return; marcarRenovacion(v, sel.value, ''); save(); render(); });
  document.querySelectorAll('[data-renov-wa]').forEach(a=> a.addEventListener('click', ()=>{ const v = venta(a.dataset.renovWa); if(v && !(v.renov&&v.renov.estado)){ marcarRenovacion(v, 'avisado', 'Aviso por WhatsApp'); save(); setTimeout(render, 300); } }));
  document.querySelectorAll('[data-renov-nota]').forEach(b=> b.onclick = ()=>{ const v = venta(b.dataset.renovNota); if(!v) return; const nota = prompt('Nota de seguimiento de la renovación:', ''); if(!nota) return; marcarRenovacion(v, (v.renov&&v.renov.estado)||'avisado', nota); save(); render(); });
  const seg = id => seguimientosLista().find(s=>s.id===id);
  document.querySelectorAll('[data-seg-hecho]').forEach(b=> b.onclick = ()=>{ const s = seg(b.dataset.segHecho); if(!s) return; const nota = prompt('¿Qué pasó en el seguimiento? (opcional)', ''); if(nota===null) return; registrarGestionRapida({ clienteId: s.clienteId, seguimientoId: s.id, area:'Comercial', accion:'Seguimiento al cliente', resultado: nota||'Seguimiento realizado' }); s.proximo = addDaysISO(todayISO(), DIAS_SEGUIMIENTO_DEFECTO); save(); render(); });
  document.querySelectorAll('[data-seg-ganado]').forEach(b=> b.onclick = ()=>{ const s = seg(b.dataset.segGanado); if(!s) return; s.estado = 'ganado'; s.fechaCierre = todayISO(); registrarGestionRapida({ clienteId: s.clienteId, seguimientoId: s.id, area:'Comercial', accion:'Cotización ganada' }); registrarAuditoria('editar', 'seguimiento', s.id, `Cotización ganada: ${descSegAud(s)}`); save(); render(); alert('¡Bien! Recuerda registrar la venta en "Venta de Seguros".'); });
  document.querySelectorAll('[data-seg-perdido]').forEach(b=> b.onclick = ()=>{ const s = seg(b.dataset.segPerdido); if(!s) return; const motivo = prompt('¿Por qué se perdió? (precio, otro corredor, no respondió…)', ''); if(motivo===null) return; s.estado = 'perdido'; s.motivo = motivo; s.fechaCierre = todayISO(); registrarGestionRapida({ clienteId: s.clienteId, seguimientoId: s.id, area:'Comercial', accion:'Cotización perdida', resultado: motivo||'sin motivo' }); registrarAuditoria('editar', 'seguimiento', s.id, `Cotización perdida: ${descSegAud(s)}${motivo?' — '+motivo:''}`); save(); render(); });
  document.querySelectorAll('[data-seg-reabrir]').forEach(b=> b.onclick = ()=>{ const s = seg(b.dataset.segReabrir); if(!s) return; s.estado = 'abierto'; s.proximo = todayISO(); registrarAuditoria('editar', 'seguimiento', s.id, `Seguimiento reabierto: ${descSegAud(s)}`); save(); render(); });
  document.querySelectorAll('[data-seg-editar]').forEach(b=> b.onclick = ()=> abrirFormSeguimiento(b.dataset.segEditar));
}
// Busca la venta de una acción importada. Si la acción trae el N° de póliza y no coincide con el de la venta, no la toca
// (protege de aplicar un archivo preparado sobre otra copia del CRM). Si el id no existe, prueba con folio + N° de póliza.
function ventaDeAccion(a){
  let v = a.ventaId ? state.ventas.find(x=>x.id===a.ventaId) : null;
  if(!v && a.folio && a.numeroPoliza) v = state.ventas.find(x=> x.folio===a.folio && normPoliza(x.numeroPoliza)===normPoliza(a.numeroPoliza));
  if(v && a.numeroPoliza && normPoliza(v.numeroPoliza)!==normPoliza(a.numeroPoliza)) return null;
  return v || null;
}
// Agrega una nota al final de las notas de la venta, sin repetirla
function agregarNotaVenta(v, nota){
  if(!nota || String(v.notas||'').includes(nota)) return false;
  v.notas = v.notas ? `${v.notas}\n${nota}` : nota; return true;
}
// Importa acciones preparadas desde el correo (idempotente: si se carga dos veces no duplica nada).
// Sirve para corregir datos sin "Restaurar respaldo", que reemplaza todo el CRM. Listas que acepta:
//   anular[]        { ventaId, fecha, motivo | motivoAnulacion, otroMotivoAnulacion, etapaRecuperacion, nota }
//   renov[]         { ventaId, estado, nota, fecha }  estado de seguimiento de la renovación
//   renovaciones[]  { ventaId, anteriorId, primaAnterior, monedaAnterior }  la venta ventaId renueva a anteriorId
//   cuotasPagadas[] { ventaId, fechas:[...] | todasHasta, fechaPago }  marca cuotas del cronograma como pagadas
//   pagos[]         { ventaId, fecha, monto, moneda, reporte, ref }  pagos de comisión de Alta
//   quitarPagos[]   { ventaId, fecha, monto, reporte, motivo }  quita un pago de comisión copiado por error
//   notas[]         { ventaId, nota }  agrega una nota a la venta
//   primas[]        { ventaId, primaBruta, primaNeta, porcentajeComisionAseguradora, vigenciaInicio, vigenciaFin }  prima real (del PDF)
//                   solo en fichas cargadas desde los reportes de Alta, cuya prima quedó igual a la comisión o en cero
//   completarClientes[] { clienteId, campos:{ celular1, celular2, email, email2, documento, tipoDocumento, direccion }, corregir:[{ campo, de, a }] } (corregir también admite «nombre»)
//                   campos solo llena lo que está vacío; corregir cambia un valor solo si todavía es el valor equivocado "de"
//   etiquetarClientes[] { clienteId | polizas:[...] | nombres:[...], etiqueta, quitarEtiquetas:[...], nota }
//                   pone una etiqueta al cliente (por id, por N° de póliza de sus ventas o por nombre parecido), quita las indicadas
//                   y agrega la nota a Observaciones si aún no está. No borra nada más.
//   siniestros[], seguimientos[]
// Cada acción puede traer numeroPoliza (y folio): si no coincide con la venta, se omite.
// Cliente al que se refiere una acción importada: por id, por el N° de póliza de alguna de sus ventas o por nombre muy parecido.
// Devuelve null si no hay coincidencia clara (dos clientes igual de parecidos tampoco cuentan).
function clienteDeAccion(a){
  if(a.clienteId){ const c = state.clientes.find(x=>x.id===a.clienteId); if(c) return c; }
  const pols = new Set((a.polizas||[]).map(normPoliza).filter(p=>p.length>=5));
  if(pols.size){
    const cuenta = {};
    state.ventas.forEach(v=>{ if(v.clienteId && pols.has(normPoliza(v.numeroPoliza))) cuenta[v.clienteId] = (cuenta[v.clienteId]||0)+1; });
    const ids = Object.keys(cuenta).sort((x,y)=>cuenta[y]-cuenta[x]);
    if(ids.length && (ids.length===1 || cuenta[ids[0]]>cuenta[ids[1]])){ const c = state.clientes.find(x=>x.id===ids[0]); if(c) return c; }
  }
  let mejor = null, punt = 0, empate = false;
  state.clientes.forEach(c=>{ const s = Math.max(0, ...(a.nombres||[]).map(n=>similitudNombre(n, c.nombre))); if(s>punt+1e-9){ mejor=c; punt=s; empate=false; } else if(s>0 && Math.abs(s-punt)<1e-9) empate = true; });
  return (mejor && punt>=0.8 && !empate) ? mejor : null;
}
function importarAccionesCorreo(data){
  const r = { anuladas:0, renov:0, enlaces:0, cuotas:0, pagos:0, pagosQuitados:0, notas:0, primas:0, clientes:0, siniestros:0, siniestrosAct:0, seguimientos:0, etiquetados:0, omitidos:0, noEncontrados:[] };
  const noEncontrada = a => r.noEncontrados.push(a.numeroPoliza || a.ventaId || '?');
  (data.anular||[]).forEach(a=>{ const v = ventaDeAccion(a); if(!v){ noEncontrada(a); return; } if(v.estadoVenta==='anulada'){ r.omitidos++; return; }
    v.estadoVenta = 'anulada'; v.motivoAnulacion = a.motivoAnulacion || a.motivo || ''; v.fechaAnulacion = a.fecha||todayISO();
    if(a.otroMotivoAnulacion) v.otroMotivoAnulacion = a.otroMotivoAnulacion;
    if(a.etapaRecuperacion) v.etapaRecuperacion = a.etapaRecuperacion;
    agregarNotaVenta(v, a.nota);
    registrarAuditoria('editar','venta',v.id,`Venta ${descVentaAud(v)} anulada (importado): ${a.otroMotivoAnulacion||a.motivo||a.motivoAnulacion||''}`); r.anuladas++; });
  (data.renov||[]).forEach(a=>{ const v = ventaDeAccion(a); if(!v){ noEncontrada(a); return; } if(v.renov && v.renov.estado===a.estado && v.renov.nota===a.nota){ r.omitidos++; return; } marcarRenovacion(v, a.estado, a.nota); if(a.fecha) v.renov.fecha = a.fecha; r.renov++; });
  (data.renovaciones||[]).forEach(a=>{
    const v = ventaDeAccion(a), ant = ventaDeAccion({ ventaId: a.anteriorId, numeroPoliza: a.numeroPolizaAnterior });
    if(!v || !ant || v.id===ant.id){ noEncontrada(a); return; }
    let cambio = false;
    if(v.renuevaVentaId!==ant.id || v.tipoVenta!=='renovacion'){
      v.tipoVenta = 'renovacion'; v.renuevaVentaId = ant.id;
      if(a.primaAnterior!==undefined && (v.primaAnteriorRenovacion===undefined || v.primaAnteriorRenovacion===null || v.primaAnteriorRenovacion==='')){ v.primaAnteriorRenovacion = Number(a.primaAnterior)||0; v.primaAnteriorRenovacionMoneda = a.monedaAnterior || ant.moneda; }
      registrarAuditoria('editar','venta',v.id,`Venta ${descVentaAud(v)} enlazada como renovación de ${folioV(ant.folio)} (importado)`); cambio = true;
    }
    if(!['renovado','no_renueva'].includes((ant.renov||{}).estado)){ marcarRenovacion(ant, 'renovado', `Renovada con ${folioV(v.folio)}`); cambio = true; }
    if(cambio) r.enlaces++; else r.omitidos++;
  });
  (data.cuotasPagadas||[]).forEach(a=>{
    const v = ventaDeAccion(a); if(!v){ noEncontrada(a); return; }
    const cron = Array.isArray(v.cronogramaCuotas) ? v.cronogramaCuotas : [];
    const fechas = new Set(a.fechas||[]);
    const marcar = cron.filter(q=> q && !q.pagada && q.fecha && (fechas.has(q.fecha) || (a.todasHasta && q.fecha<=a.todasHasta)));
    if(!marcar.length){ r.omitidos++; return; }
    marcar.forEach(q=>{ q.pagada = true; if(a.fechaPago) q.fechaPago = a.fechaPago; });
    // "Próxima cuota" y "Al día" quedan iguales a lo que dice el cronograma
    const pendiente = cron.filter(q=> q && !q.pagada && q.fecha).sort((x,y)=> x.fecha.localeCompare(y.fecha))[0];
    if(pendiente) v.proximaCuotaFecha = pendiente.fecha;
    v.cuotasAlDia = cuotasVencidasCronograma(v).length===0;
    registrarAuditoria('editar','venta',v.id,`Cuotas pagadas ${descVentaAud(v)}: ${marcar.map(q=>fmtDate(q.fecha)).join(', ')} (importado)`); r.cuotas += marcar.length; });
  (data.pagos||[]).forEach(a=>{ const v = ventaDeAccion(a); if(!v){ noEncontrada(a); return; }
    if(registrarPagoComision(v, a)){ registrarAuditoria('editar','venta',v.id,`Pago de comisión ${folioV(v.folio)}: ${fmtMonedaVal(a.monto, a.moneda||v.moneda)} del ${fmtDate(a.fecha)} (importado)`); r.pagos++; } else r.omitidos++; });
  (data.quitarPagos||[]).forEach(a=>{
    const v = ventaDeAccion(a); if(!v){ noEncontrada(a); return; }
    const monto = Math.round((Number(a.monto)||0)*100)/100;
    const p = pagosDe(v).find(x=> x.fecha===a.fecha && Math.abs((Number(x.monto)||0)-monto)<0.005 && (!a.reporte || x.reporte===a.reporte));
    if(!p){ r.omitidos++; return; }
    v.pagosComision = pagosDe(v).filter(x=>x.id!==p.id);
    // si era el único pago, la comisión vuelve a quedar pendiente de cobro
    if(!pagosDe(v).some(x=>(Number(x.monto)||0)>0) && v.estadoCobroFG==='cobrado' && v.fechaCobroFG===p.fecha){ v.estadoCobroFG = 'pendiente'; v.fechaCobroFG = ''; }
    sincronizarEstadoCobro(v);
    agregarNotaVenta(v, a.motivo ? `Se quitó el pago de ${fmtMonedaVal(p.monto, p.moneda||v.moneda)} del ${fmtDate(p.fecha)}: ${a.motivo}` : '');
    registrarAuditoria('editar','venta',v.id,`Pago de comisión eliminado ${folioV(v.folio)}: ${fmtMonedaVal(p.monto, p.moneda||v.moneda)} del ${fmtDate(p.fecha)} (importado)${a.motivo?' — '+a.motivo:''}`); r.pagosQuitados++; });
  (data.notas||[]).forEach(a=>{ const v = ventaDeAccion(a); if(!v){ noEncontrada(a); return; } if(agregarNotaVenta(v, a.nota)){ registrarAuditoria('editar','venta',v.id,`Nota en ${descVentaAud(v)} (importado)`); r.notas++; } else r.omitidos++; });
  (data.primas||[]).forEach(a=>{ const v = ventaDeAccion(a); if(!v){ noEncontrada(a); return; }
    if(!primaEsDeHistorial(v) || !(Number(a.primaBruta)>0)){ r.omitidos++; return; }
    v.primaBruta = Number(a.primaBruta); v.primaNeta = Number(a.primaNeta) || calcPrimaNeta(v.primaBruta);
    v.porcentajeComisionAseguradora = Number(a.porcentajeComisionAseguradora)||0; v.modoComisionAseguradora = 'porcentaje';
    if(a.vigenciaInicio && a.vigenciaFin){ v.vigenciaInicio = a.vigenciaInicio; v.vigenciaFin = a.vigenciaFin; }
    registrarAuditoria('editar','venta',v.id,`Prima real ${descVentaAud(v)}: ${fmtMonedaVal(v.primaBruta, v.moneda)} (importado del PDF)`); r.primas++; });
  (data.completarClientes||[]).forEach(a=>{
    const c = state.clientes.find(x=>x.id===a.clienteId); if(!c){ noEncontrada(a); return; }
    const hechos = [];
    Object.keys(a.campos||{}).filter(k=> CAMPOS_COMPLETAR_CLIENTE.includes(k)).forEach(k=>{ const val = String(a.campos[k]||'').trim(); if(val && !String(c[k]||'').trim()){ c[k] = val; hechos.push(k); } });
    const antes = []; // el valor anterior queda en la auditoría: no se pierde información
    (a.corregir||[]).forEach(x=>{ if(CAMPOS_CORREGIR_CLIENTE.includes(x.campo) && x.a && String(c[x.campo]||'').trim()===String(x.de||'').trim()){ antes.push(`${x.campo} antes: «${c[x.campo]}»`); c[x.campo] = x.a; hechos.push(x.campo); } });
    if(!hechos.length){ r.omitidos++; return; }
    registrarAuditoria('editar','cliente',c.id,`Datos de ${c.nombre} completados: ${Array.from(new Set(hechos)).join(', ')}${antes.length?' — '+antes.join('; '):''} (importado)`); r.clientes++; });
  (data.siniestros||[]).forEach(a=>{
    const ya = state.siniestros.find(x=>x.ref && x.ref===a.ref);
    // Ya existe: solo completa los campos vacíos (no pisa lo que se editó a mano en el CRM)
    if(ya){ const vacios = Object.keys(a).filter(k=> k!=='ref' && (ya[k]===undefined || ya[k]===null || ya[k]==='') && a[k]!==undefined && a[k]!==null && a[k]!==''); if(!vacios.length){ r.omitidos++; return; } vacios.forEach(k=> ya[k] = a[k]); registrarAuditoria('editar','siniestro',ya.id,`Siniestro SN-${String(ya.folio).padStart(4,'0')} completado desde el correo (${vacios.length} campo(s))`); r.siniestrosAct++; return; }
    const sn = Object.assign({ id: uid(), folio: ++state.folioSiniestro }, a); state.siniestros.push(sn); const cli = state.clientes.find(c=>c.id===a.clienteId); registrarAuditoria('crear','siniestro',sn.id,`Siniestro SN-${String(sn.folio).padStart(4,'0')} — ${cli?cli.nombre:''}`); r.siniestros++; });
  (data.etiquetarClientes||[]).forEach(a=>{
    const c = clienteDeAccion(a); if(!c){ r.noEncontrados.push((a.nombres||[])[0] || (a.polizas||[])[0] || a.clienteId || '?'); return; }
    const antes = (c.etiquetas||[]).slice();
    let et = antes.filter(t=> !(a.quitarEtiquetas||[]).includes(t) || t===a.etiqueta);
    if(a.etiqueta && ETIQUETAS_CLIENTE.some(t=>t.id===a.etiqueta) && !et.includes(a.etiqueta)) et.push(a.etiqueta);
    const cambioEt = et.length!==antes.length || et.some(t=>!antes.includes(t));
    const cambioNota = !!a.nota && !String(c.datosAdicionales||'').includes(a.nota);
    if(!cambioEt && !cambioNota){ r.omitidos++; return; }
    c.etiquetas = et;
    if(cambioNota) c.datosAdicionales = c.datosAdicionales ? `${c.datosAdicionales}\n${a.nota}` : a.nota;
    const lbl = id => (ETIQUETAS_CLIENTE.find(t=>t.id===id)||{}).label || id;
    registrarAuditoria('editar','cliente',c.id,`Etiquetas de ${c.nombre}: ${antes.map(lbl).join(', ')||'ninguna'} → ${et.map(lbl).join(', ')||'ninguna'}${cambioNota?' + nota en Observaciones':''} (importado)`); r.etiquetados++; });
  (data.seguimientos||[]).forEach(a=>{ const lista = seguimientosLista(); if(lista.some(x=>x.id===a.id)){ r.omitidos++; return; } lista.push(Object.assign({ estado:'abierto', log:[], creadoPor:'Importado del correo' }, a)); r.seguimientos++; });
  save(); render();
  window.__ultimoImportAcciones = r;
  const partes = [[r.anuladas,'venta(s) anulada(s)'],[r.enlaces,'renovación(es) enlazada(s)'],[r.renov,'estado(s) de renovación'],[r.cuotas,'cuota(s) marcada(s) pagada(s)'],[r.pagos,'pago(s) de comisión'],[r.pagosQuitados,'pago(s) duplicado(s) quitado(s)'],[r.notas,'nota(s)'],[r.primas,'prima(s) real(es)'],[r.clientes,'cliente(s) con datos completados'],[r.siniestros,'siniestro(s) nuevo(s)'],[r.siniestrosAct,'siniestro(s) completado(s)'],[r.seguimientos,'seguimiento(s)'],[r.etiquetados,'cliente(s) etiquetado(s)']].filter(x=>x[0]).map(x=>`• ${x[0]} ${x[1]}`);
  alert(`Importación terminada (no se reemplazó nada, solo se aplicaron estos cambios):\n${partes.length?partes.join('\n'):'• Ningún cambio nuevo'}${r.omitidos?`\n\n${r.omitidos} acción(es) ya estaban aplicadas.`:''}${r.noEncontrados.length?`\n\nNo se encontraron ${r.noEncontrados.length} póliza(s) (se omitieron): ${r.noEncontrados.slice(0,10).join(', ')}${r.noEncontrados.length>10?'…':''}`:''}`);
}
const CAMPOS_COMPLETAR_CLIENTE = ['celular1','celular2','email','email2','documento','tipoDocumento','direccion'];
// corregir[] además acepta el nombre homologado (solo si el nombre actual coincide exactamente con «de»)
const CAMPOS_CORREGIR_CLIENTE = CAMPOS_COMPLETAR_CLIENTE.concat(['nombre']);
// Ficha cargada desde los reportes de Alta: la prima quedó igual a la comisión (o en cero). Solo esas reciben la prima real al importar.
function primaEsDeHistorial(v){
  const pn = Number(v.primaNeta)||0, pb = Number(v.primaBruta)||0, com = Number(v.comisionTotal)||0;
  return (pn<=0 && pb<=0) || Math.abs(pn - com) < 0.02;
}

