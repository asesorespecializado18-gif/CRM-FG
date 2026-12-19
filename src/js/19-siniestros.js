// ================= SINIESTROS =================
// Bitácora de siniestros con el formato del "Reporte de siniestros FG": un caso por fila, estado según la última gestión,
// días sin movimiento y semáforo (ROJO = rechazado o más de 30 días sin movimiento · ÁMBAR = 8 a 30 · VERDE = hasta 7).
const SIN_ESTADOS_CERRADOS = ['pagado','liquidado','atendido','rechazado','cerrado_sin_atencion'];
const RAMOS_SINIESTRO = ['Vehicular','SCTR Salud','SCTR Pensión','Vida Ley','Desgravamen','Salud / EPS','Transporte (robo de mercadería)','Carta fianza (fiel cumplimiento)','Multirriesgo / Patrimonial','Responsabilidad civil','CAR / TREC','Otro','Por confirmar'];
const RAMO_SIN_POR_PRODUCTO = { seguros_vehiculares:'Vehicular', soat:'Vehicular', sctr_salud:'SCTR Salud', sctr_pension:'SCTR Pensión', vida_ley:'Vida Ley', desgravamen:'Desgravamen', salud:'Salud / EPS', eps:'Salud / EPS', seguro_oncologico:'Salud / EPS', seguro_oncologico_plus:'Salud / EPS', seguro_carga:'Transporte (robo de mercadería)', seguro_transporte:'Transporte (robo de mercadería)', cartas_fianza:'Carta fianza (fiel cumplimiento)', cauciones:'Carta fianza (fiel cumplimiento)', multiriesgo:'Multirriesgo / Patrimonial', seguro_domicilio:'Multirriesgo / Patrimonial', responsabilidad_civil:'Responsabilidad civil', car:'CAR / TREC', trec:'CAR / TREC' };
// "Liquidado" era el estado antiguo de cierre con pago: se muestra como "Pagado".
const estadoSin = s => ESTADOS_SINIESTRO.find(e=>e.id===(s.estado==='liquidado'?'pagado':s.estado)) || ESTADOS_SINIESTRO[0];
const siniestroAbierto = s => !SIN_ESTADOS_CERRADOS.includes(s.estado);
const sinVenta = s => s.ventaId ? state.ventas.find(v=>v.id===s.ventaId) : null;
const sinUltimoMov = s => s.ultimoMovimiento || s.fechaAviso || s.fechaEvento || '';
function sinDiasSinMov(s){ const d = sinUltimoMov(s); return d ? Math.max(0, -daysUntil(d)) : null; }
function sinSemaforo(s){
  const dias = sinDiasSinMov(s);
  if(s.estado==='rechazado' || (dias!==null && dias>30)) return 'ROJO';
  return dias!==null && dias>7 ? 'ÁMBAR' : 'VERDE';
}
// Casos en curso: abiertos, más los rechazados con gestión reciente (todavía hay que atender al cliente)
const sinEnCurso = s => siniestroAbierto(s) || (s.estado==='rechazado' && (sinDiasSinMov(s)??0) <= 30);
function sinClienteTexto(s){
  const cli = state.clientes.find(c=>c.id===s.clienteId);
  const nombre = cli ? cli.nombre : (s.clienteNombre || 'No identificado');
  return s.asegurado ? `${nombre} (${s.asegurado})` : nombre;
}
function sinPoliza(s){ const v = sinVenta(s); return (v && v.numeroPoliza) || s.poliza || ''; }
function sinRamo(s){ if(s.ramo) return s.ramo; const v = sinVenta(s); return (v && RAMO_SIN_POR_PRODUCTO[v.tipoProducto]) || 'Por confirmar'; }
// Checklist de documentos por tipo de siniestro: lo que la aseguradora suele pedir para no dejar el caso parado
const DOCS_SINIESTRO = {
  'Vehicular': ['Denuncia policial / constancia','Dosaje etílico','Licencia de conducir','Tarjeta de propiedad','DNI del conductor','Fotos del daño','Presupuesto del taller','Informe del procurador'],
  'SCTR Salud': ['Aviso de accidente de trabajo','Informe médico','DNI del trabajador','Constancia de cobertura SCTR','Facturas / boletas médicas'],
  'SCTR Pensión': ['Aviso de accidente de trabajo','Informe médico','DNI del trabajador','Constancia de cobertura SCTR','Dictamen de invalidez o acta de defunción'],
  'Vida Ley': ['Acta de defunción','Certificado médico de defunción','DNI del fallecido','DNI de los beneficiarios','Sucesión intestada o declaratoria de herederos','Boletas de pago (remuneraciones)'],
  'Desgravamen': ['Acta de defunción','Certificado médico de defunción','DNI del fallecido','Historia clínica','Estado de cuenta del crédito'],
  'Salud / EPS': ['Formulario de reembolso','Informe médico','Facturas / boletas','Recetas','Resultados de exámenes'],
  'Transporte (robo de mercadería)': ['Denuncia policial','Guías de remisión','Facturas de la mercadería','Informe del transportista','Reclamo al transportista'],
  'Carta fianza (fiel cumplimiento)': ['Carta de ejecución','Contrato','Cartas notariales','Liquidación del monto'],
  'Multirriesgo / Patrimonial': ['Carta de reclamo','Denuncia policial (si hubo robo)','Fotos del daño','Presupuesto de reparación','Facturas de preexistencia','Informe técnico','Informe del ajustador'],
  'Responsabilidad civil': ['Carta de reclamo del tercero','Fotos / pruebas del hecho','Presupuesto o factura del daño','Denuncia policial','Informe del ajustador'],
  'CAR / TREC': ['Carta de reclamo','Fotos del daño','Informe técnico de obra','Presupuesto de reparación','Informe del ajustador'],
};
const DOCS_SINIESTRO_OTRO = ['Carta de reclamo','Documentos de sustento','Informe del ajustador'];
const docsRequeridosRamo = ramo => DOCS_SINIESTRO[ramo] || DOCS_SINIESTRO_OTRO;
function sinDocs(s){
  const requeridos = docsRequeridosRamo(sinRamo(s));
  const recibidos = (s.docsRecibidos||[]);
  const tiene = d => recibidos.some(r=> String(r).toLowerCase()===d.toLowerCase());
  return { requeridos, recibidos: requeridos.filter(tiene), faltan: requeridos.filter(d=>!tiene(d)), extra: recibidos.filter(r=> !requeridos.some(d=>d.toLowerCase()===String(r).toLowerCase())) };
}
// Rechazos evitables con el protocolo de choque y el control de requisitos (indicador: deben ser 0)
const MOTIVOS_RECHAZO_DOCUMENTACION = ['Aviso fuera de plazo','Documentación incompleta','Conductor sin licencia o en estado de ebriedad','Póliza sin vigencia o con primas impagas'];
const MOTIVOS_RECHAZO = ['Exclusión de la póliza','Cobertura no contratada','Póliza sin vigencia o con primas impagas','Aviso fuera de plazo','Documentación incompleta','Conductor sin licencia o en estado de ebriedad','Uso distinto al declarado','Preexistencia','Monto por debajo del deducible','Falta de medidas de seguridad','Otro'];
// Etapas del trámite: aviso → inspección → aprobación → pago o cierre (días entre cada una)
function sinEtapas(s){
  const dias = (a, b) => a && b ? Math.round((new Date(b) - new Date(a)) / 86400000) : null;
  const cierre = s.fechaPago || (!siniestroAbierto(s) ? s.ultimoMovimiento : '') || '';
  return { avisoInspeccion: dias(s.fechaAviso, s.fechaInspeccion), inspeccionAprobacion: dias(s.fechaInspeccion, s.fechaAprobacion), aprobacionPago: dias(s.fechaAprobacion, s.fechaPago),
    total: cierre ? dias(s.fechaAviso || s.fechaEvento, cierre) : null, abiertoHace: siniestroAbierto(s) ? dias(s.fechaAviso || s.fechaEvento, todayISO()) : null };
}
// Semáforo por aseguradora: ROJO = tarda más de 60 días en cerrar, 2+ casos abiertos sin movimiento +30 días o rechaza 30%+ de lo cerrado
function sinResumenAseguradoras(lista){
  const grupos = {};
  lista.forEach(s=>{ const a = aseguradoraCorta(s.aseguradora) || 'Sin aseguradora'; (grupos[a] = grupos[a] || []).push(s); });
  return Object.entries(grupos).map(([aseg, casos])=>{
    const abiertos = casos.filter(siniestroAbierto), cerrados = casos.filter(s=>!siniestroAbierto(s));
    const atrasados = abiertos.filter(s=>(sinDiasSinMov(s)??0)>30).length;
    const rechazados = casos.filter(s=>s.estado==='rechazado').length;
    const tiempos = cerrados.map(s=>sinEtapas(s).total).filter(t=>t!==null && t>=0);
    const promCierre = tiempos.length ? Math.round(tiempos.reduce((a,b)=>a+b,0)/tiempos.length) : null;
    const pctRechazo = cerrados.length ? Math.round(rechazados*100/cerrados.length) : 0;
    const indemnizado = { PEN:0, USD:0 }; casos.forEach(s=>{ indemnizado[s.monedaMontos==='USD'?'USD':'PEN'] += Number(s.montoPagado)||0; });
    const sem = (promCierre!==null && promCierre>60) || atrasados>=2 || (cerrados.length>=2 && pctRechazo>=30) ? 'ROJO' : (promCierre!==null && promCierre>30) || atrasados>=1 ? 'ÁMBAR' : 'VERDE';
    return { aseg, casos: casos.length, abiertos: abiertos.length, atrasados, rechazados, pctRechazo, promCierre, indemnizado, sem };
  }).sort((a,b)=> ({ROJO:0,'ÁMBAR':1,VERDE:2}[a.sem]) - ({ROJO:0,'ÁMBAR':1,VERDE:2}[b.sem]) || b.casos-a.casos);
}
function sinBien(s){
  if(s.bienAsegurado) return s.bienAsegurado;
  const v = sinVenta(s); if(!v || !v.vehPlaca) return '';
  return [v.vehPlaca, v.vehMarca, v.vehModelo].filter(Boolean).join(' ');
}
const aseguradoraCorta = a => String(a||'').replace(/(\s+(Seguros|Perú|Peru|Vida|EPS))+(?=\s|$)/g,'').trim();
function misSiniestrosLista(){ return state.siniestros.filter(s=>{ const cli = state.clientes.find(c=>c.id===s.clienteId); return cli ? clientePerteneceAAsesor(cli) : !esAsesorSesion(); }); }

let filtroSiniestroEstado = 'todas', filtroSiniestroSituacion = 'abiertos', filtroSiniestroAseg = 'todas', filtroSiniestroTexto = '';
function viewSiniestros(){
  const misSiniestros = misSiniestrosLista();
  let rows = misSiniestros.slice();
  if(filtroSiniestroSituacion==='abiertos') rows = rows.filter(siniestroAbierto);
  else if(filtroSiniestroSituacion==='cerrados') rows = rows.filter(s=>!siniestroAbierto(s));
  if(filtroSiniestroEstado!=='todas') rows = rows.filter(s=>estadoSin(s).id===filtroSiniestroEstado);
  if(filtroSiniestroAseg!=='todas') rows = rows.filter(s=>aseguradoraCorta(s.aseguradora)===filtroSiniestroAseg);
  const q = filtroSiniestroTexto.trim().toLowerCase();
  if(q) rows = rows.filter(s=>[sinClienteTexto(s), s.numeroSiniestro, sinPoliza(s), sinBien(s), s.notas, s.proximoPaso].join(' ').toLowerCase().includes(q));
  // Abiertos primero (los más atrasados arriba); luego cerrados por fecha
  rows.sort((a,b)=> (siniestroAbierto(b)-siniestroAbierto(a)) || (siniestroAbierto(a) ? (sinDiasSinMov(b)??0)-(sinDiasSinMov(a)??0) : (sinUltimoMov(b)).localeCompare(sinUltimoMov(a))));
  const abiertos = misSiniestros.filter(siniestroAbierto);
  const cerrados = misSiniestros.length - abiertos.length;
  const rechazados = misSiniestros.filter(s=>s.estado==='rechazado').length;
  const atrasados = abiertos.filter(s=>(sinDiasSinMov(s)??0)>30).length;
  const aseguradoras = Array.from(new Set(misSiniestros.map(s=>aseguradoraCorta(s.aseguradora)).filter(Boolean))).sort();
  const esc = t => String(t??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  const colorSem = { 'ROJO':'var(--danger)', 'ÁMBAR':'#B8823D', 'VERDE':'#3D6B52' };
  const tarjeta = (bg, label, valor, hint) => `<div class="card stat-card" style="background:${bg};color:#fff;padding:16px;"><div class="label" style="color:rgba(255,255,255,0.85);">${label}</div><div class="value num" style="color:#fff;">${valor}</div><div class="hint" style="color:rgba(255,255,255,0.75);">${hint}</div></div>`;
  return `
    <div class="page-head"><div><h1>Siniestros</h1><p>Bitácora de siniestros: un caso por fila, con su estado, la última gestión y el próximo paso.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">${puedeCicloExcel() ? '<button class="btn" data-ciclo-excel="siniestros" title="Descarga la bitácora en Excel, edítala y vuelve a subirla: verás los cambios antes de guardar">📊 Editar en Excel</button>' : ''}${puedeDescargarSiniestros() ? '<button class="btn" id="btnReporteSiniestros" title="Descarga el Reporte de siniestros FG (Resumen, Casos en curso, Detalle, Casos críticos, Ideas de mejora y Notas)">⬇ Descargar reporte Excel</button>' : ''}<button class="btn btn-primary" id="btnNuevoSiniestro">+ Registrar siniestro</button></div></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:16px;margin-bottom:16px;">
      ${tarjeta('#3D6B52','Siniestros gestionados', misSiniestros.length, 'casos registrados')}
      ${tarjeta('#B8823D','Casos abiertos', abiertos.length, 'aún sin cierre')}
      ${tarjeta('#8C3B3B','Rechazados', rechazados, (cerrados ? `${Math.round(rechazados*100/cerrados)}% de los cerrados` : 'por la aseguradora') + ` · ${misSiniestros.filter(s=>s.estado==='rechazado' && MOTIVOS_RECHAZO_DOCUMENTACION.includes(s.motivoRechazo)).length} por documentación o plazo`)}
      ${tarjeta('#5A4E7C','Abiertos sin movimiento +30 días', atrasados, 'requieren seguimiento')}
    </div>
    ${misSiniestros.length ? `<div class="card" style="padding:0;overflow-x:auto;margin-bottom:16px;">
      <div style="padding:12px 16px 4px;font-weight:600;">Atención por aseguradora</div>
      <div style="padding:0 16px 4px;font-size:12px;color:var(--ink-faint);">${(()=>{ const c = misSiniestros.filter(s=>!siniestroAbierto(s)); const conFecha = c.filter(s=>s.fechaPago).length; return c.length ? `Casos cerrados con fecha de cierre: <b style="color:${conFecha===c.length?'#3D6B52':'var(--danger)'};">${conFecha} de ${c.length}</b> (meta: 100%). ` : ''; })()}</div>
      <div style="padding:0 16px 8px;font-size:12px;color:var(--ink-faint);">🔴 tarda más de 60 días en cerrar, tiene 2 o más casos sin movimiento +30 días o rechaza 30% o más · 🟠 más de 30 días o 1 caso atrasado · 🟢 al día. Escala a la aseguradora a los 15 días sin movimiento y a gerencia a los 30.</div>
      <table><thead><tr><th></th><th>Aseguradora</th><th class="num">Casos</th><th class="num">Abiertos</th><th class="num">Sin mov. +30 d</th><th class="num">Rechazos</th><th class="num">Días prom. hasta cierre</th><th class="num">Indemnizado</th></tr></thead><tbody>
      ${sinResumenAseguradoras(misSiniestros).map(r=>`<tr><td><span title="${r.sem}" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${colorSem[r.sem]};"></span></td><td>${esc(r.aseg)}</td><td class="num">${r.casos}</td><td class="num">${r.abiertos}</td><td class="num" style="${r.atrasados?'color:var(--danger);font-weight:600;':''}">${r.atrasados}</td><td class="num">${r.rechazados}${r.rechazados?` <span style="color:var(--ink-faint);font-size:12px;">(${r.pctRechazo}%)</span>`:''}</td><td class="num">${r.promCierre??'—'}</td><td class="num">${[r.indemnizado.PEN ? 'S/ '+r.indemnizado.PEN.toLocaleString('es-PE',{maximumFractionDigits:2}) : '', r.indemnizado.USD ? 'US$ '+r.indemnizado.USD.toLocaleString('es-PE',{maximumFractionDigits:2}) : ''].filter(Boolean).join(' · ') || '—'}</td></tr>`).join('')}
      </tbody></table></div>` : ''}
    <div class="toolbar" style="flex-wrap:wrap;">
      <select id="fSiniestroSituacion"><option value="abiertos" ${filtroSiniestroSituacion==='abiertos'?'selected':''}>Casos abiertos</option><option value="cerrados" ${filtroSiniestroSituacion==='cerrados'?'selected':''}>Casos cerrados</option><option value="todas" ${filtroSiniestroSituacion==='todas'?'selected':''}>Todos los casos</option></select>
      <select id="fSiniestroEstado"><option value="todas">Todos los estados</option>${ESTADOS_SINIESTRO.map(e=>`<option value="${e.id}" ${filtroSiniestroEstado===e.id?'selected':''}>${e.label}</option>`).join('')}</select>
      <select id="fSiniestroAseg"><option value="todas">Todas las aseguradoras</option>${aseguradoras.map(a=>`<option value="${esc(a)}" ${filtroSiniestroAseg===a?'selected':''}>${esc(a)}</option>`).join('')}</select>
      <input type="text" id="fSiniestroTexto" placeholder="Buscar cliente, placa, N° de siniestro…" value="${esc(filtroSiniestroTexto)}" style="min-width:220px;">
    </div>
    <div class="card" style="padding:0;overflow-x:auto;">
      <table>
        <thead><tr><th></th><th>N° siniestro</th><th>Cliente / asegurado</th><th>Aseguradora · Póliza</th><th>Ramo · Bien asegurado</th><th>Ocurrencia</th><th>Estado</th><th>Último mov.</th><th>Próximo paso</th><th></th></tr></thead>
        <tbody>
          ${rows.length===0 ? `<tr class="empty-row"><td colspan="10">No hay siniestros con estos filtros.</td></tr>` : rows.map(s=>{
            const est = estadoSin(s);
            const dias = sinDiasSinMov(s);
            const sem = siniestroAbierto(s) || s.estado==='rechazado' ? sinSemaforo(s) : '';
            const punto = sem ? `<span title="${sem}" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${colorSem[sem]};"></span>` : '';
            const proximo = s.proximoPaso || s.notas || s.documentosPendientes || '—';
            const dc = sinDocs(s);
            const docsTxt = siniestroAbierto(s) ? `<div style="font-size:11.5px;margin-top:3px;color:${dc.faltan.length?'#B8823D':'#3D6B52'};" title="${dc.faltan.length ? 'Faltan: '+esc(dc.faltan.join(', ')) : 'Documentos completos'}">📎 ${dc.recibidos.length}/${dc.requeridos.length} docs</div>` : (s.estado==='rechazado' && s.motivoRechazo ? `<div style="font-size:11.5px;margin-top:3px;color:var(--ink-faint);">${esc(s.motivoRechazo)}</div>` : '');
            return `<tr>
              <td>${punto}</td>
              <td class="folio">${esc(s.numeroSiniestro||'—')}<div style="font-size:11px;color:var(--ink-faint);">SN-${String(s.folio).padStart(4,'0')}</div></td>
              <td>${esc(sinClienteTexto(s))}</td>
              <td>${esc(aseguradoraCorta(s.aseguradora)||'—')}<div style="font-size:12px;color:var(--ink-faint);">${esc(sinPoliza(s)||'—')}</div></td>
              <td>${esc(sinRamo(s))}<div style="font-size:12px;color:var(--ink-faint);">${esc(sinBien(s)||'—')}</div></td>
              <td>${fmtDate(s.fechaEvento)}</td>
              <td><span class="pill ${est.clase}">${est.label}</span>${docsTxt}</td>
              <td>${fmtDate(sinUltimoMov(s))}${siniestroAbierto(s) && dias!==null ? `<div style="font-size:12px;color:${dias>30?'var(--danger)':'var(--ink-faint)'};">${dias} día${dias===1?'':'s'}${dias>30?' · escalar a gerencia':dias>15?' · escalar a la aseguradora':''}</div>` : ''}</td>
              <td style="max-width:280px;font-size:13px;">${esc(proximo)}</td>
              <td style="white-space:nowrap;"><button class="btn btn-ghost btn-sm" data-edit-siniestro="${s.id}">Editar</button>${siniestroAbierto(s) && sinRamo(s)==='Vehicular' ? `<div><button class="btn btn-ghost btn-sm" data-protocolo-sin="${s.id}" title="Enviar al cliente por WhatsApp qué hacer tras el choque (denuncia, dosaje, no pactar, aviso en 24 h)${s.protocoloChoqueEnviado?' · enviado el '+fmtDate(s.protocoloChoqueEnviado):''}">📲 Protocolo${s.protocoloChoqueEnviado?' ✓':''}</button></div>` : ''}</td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}
function modalSiniestro(){
  const s = editing.id ? state.siniestros.find(x=>x.id===editing.id) : { clienteId:'', ventaId:'', aseguradora:'', fechaEvento: todayISO(), fechaAviso: todayISO(), ultimoMovimiento: todayISO(), estado:'reportado', documentosPendientes:'', notas:'' };
  const esc = t => String(t??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  const estId = estadoSin(s).id;
  return `<div class="modal-backdrop"><div class="modal" style="max-width:760px;">
    <h2>${editing.id?'Editar siniestro':'Registrar siniestro'}</h2>
    <div class="field-row">
      <div class="field" style="position:relative;flex:2;">
        <label>Cliente</label>
        <input type="text" id="mSinClienteBuscar" style="width:100%;" placeholder="Escribe el nombre del cliente…" autocomplete="off" value="${esc(s.clienteId ? (state.clientes.find(c=>c.id===s.clienteId)||{}).nombre||'' : (s.clienteNombre||''))}">
        <input type="hidden" id="mSinCliente" value="${s.clienteId||''}">
        <div id="mSinClienteResultados" style="display:none;position:absolute;z-index:9999;top:100%;left:0;right:0;background:var(--surface);border:1px solid var(--border);border-radius:8px;max-height:220px;overflow-y:auto;box-shadow:0 4px 14px rgba(0,0,0,0.12);"></div>
      </div>
      <div class="field" style="flex:1;"><label>Asegurado / afectado (opcional)</label><input type="text" id="mSinAsegurado" style="width:100%;" value="${esc(s.asegurado)}" placeholder="Ej. trabajador, asociado"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Póliza</label><select id="mSinVenta" style="width:100%;"></select></div>
      <div class="field" id="mSinPolizaTextoWrap"><label>N° de póliza (si no está en el CRM)</label><input type="text" id="mSinPolizaTexto" style="width:100%;" value="${esc(s.poliza)}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>N° siniestro / reporte</label><input type="text" id="mSinNumero" style="width:100%;" value="${esc(s.numeroSiniestro)}" placeholder="Ej. 1057732"></div>
      <div class="field"><label>Ramo</label><select id="mSinRamo" style="width:100%;"><option value="">Según la póliza</option>${RAMOS_SINIESTRO.map(r=>`<option value="${r}" ${s.ramo===r?'selected':''}>${r}</option>`).join('')}</select></div>
      <div class="field"><label>Aseguradora</label><select id="mSinAseguradora" style="width:100%;"><option value="">Seleccionar…</option>${(state.aseguradoras||[]).map(a=>`<option value="${esc(a)}" ${s.aseguradora===a?'selected':''}>${esc(a)}</option>`).join('')}</select></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Bien asegurado</label><input type="text" id="mSinBien" style="width:100%;" value="${esc(s.bienAsegurado)}" placeholder="Ej. CMH172 Ford Territory"></div>
      <div class="field"><label>Causa</label><input type="text" id="mSinCausa" style="width:100%;" value="${esc(s.causa)}" placeholder="Ej. Choque en circulación" list="mSinCausas"><datalist id="mSinCausas"><option>Choque en circulación</option><option>Robo total</option><option>Robo parcial</option><option>Asistencia vial</option><option>Accidente de trabajo</option><option>Fallecimiento</option><option>Robo de mercadería</option><option>Ejecución de fianza</option></datalist></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Fecha de ocurrencia</label><input type="date" id="mSinFecha" style="width:100%;" value="${s.fechaEvento||''}"></div>
      <div class="field"><label>Fecha de aviso</label><input type="date" id="mSinAviso" style="width:100%;" value="${s.fechaAviso||''}"></div>
      <div class="field"><label>Último movimiento</label><input type="date" id="mSinUltMov" style="width:100%;" value="${s.ultimoMovimiento||''}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Estado del trámite</label><select id="mSinEstado" style="width:100%;">${ESTADOS_SINIESTRO.map(e=>`<option value="${e.id}" ${estId===e.id?'selected':''}>${e.label}</option>`).join('')}</select></div>
      <div class="field"><label>Moneda de los montos</label><select id="mSinMoneda" style="width:100%;"><option value="PEN" ${s.monedaMontos!=='USD'?'selected':''}>Soles (S/)</option><option value="USD" ${s.monedaMontos==='USD'?'selected':''}>Dólares (US$)</option></select></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Deducible</label><input type="number" min="0" step="0.01" id="mSinDeducible" style="width:100%;" value="${s.deducible??''}"></div>
      <div class="field"><label>Monto reclamado</label><input type="number" min="0" step="0.01" id="mSinReclamado" style="width:100%;" value="${s.montoReclamado??''}"></div>
      <div class="field"><label>Monto indemnizado (lo que recibió el cliente)</label><input type="number" min="0" step="0.01" id="mSinMonto" style="width:100%;" value="${s.montoPagado??''}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Fecha de inspección</label><input type="date" id="mSinInspeccion" style="width:100%;" value="${s.fechaInspeccion||''}"></div>
      <div class="field"><label>Fecha de aprobación</label><input type="date" id="mSinAprobacion" style="width:100%;" value="${s.fechaAprobacion||''}"></div>
      <div class="field"><label>Fecha de pago o cierre</label><input type="date" id="mSinPago" style="width:100%;" value="${s.fechaPago||''}"></div>
    </div>
    ${(()=>{ if(!editing.id) return ''; const e = sinEtapas(s); const d = v => v===null ? '—' : v+' d'; return `<p class="modal-hint" style="margin-top:-4px;">Tiempo por etapa: aviso → inspección ${d(e.avisoInspeccion)} · inspección → aprobación ${d(e.inspeccionAprobacion)} · aprobación → pago ${d(e.aprobacionPago)} · ${e.total!==null ? 'total '+e.total+' días' : e.abiertoHace!==null ? 'abierto hace '+e.abiertoHace+' días' : ''}</p>`; })()}
    <div class="field-row">
      <div class="field"><label>Taller o proveedor</label><input type="text" id="mSinTaller" style="width:100%;" value="${esc(s.tallerProveedor)}" placeholder="Ej. Taller Autoservicios Lima"></div>
      <div class="field"><label>Contacto del taller</label><input type="text" id="mSinTallerContacto" style="width:100%;" value="${esc(s.tallerContacto)}" placeholder="Nombre y celular"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Procurador o ajustador</label><input type="text" id="mSinProcurador" style="width:100%;" value="${esc(s.procurador)}"></div>
      <div class="field"><label>Contacto del procurador</label><input type="text" id="mSinProcuradorContacto" style="width:100%;" value="${esc(s.procuradorContacto)}" placeholder="Nombre y celular o correo"></div>
    </div>
    <div class="field"><label>Checklist de documentos <span id="mSinDocsRamo" style="font-weight:400;color:var(--ink-faint);"></span></label><div id="mSinDocsChecklist" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:4px 12px;font-size:13px;"></div></div>
    <div class="field"><label>Observación (qué pasó en la última gestión)</label><textarea id="mSinNotas" style="width:100%;min-height:60px;">${esc(s.notas)}</textarea>
      <div class="hint" style="font-size:11.5px;">Al cambiarla se guarda como una gestión nueva: las observaciones anteriores quedan en el historial.</div>
      ${(()=>{ const hist = editing.id ? gestionesDe('siniestroId', s.id).sort((a,b)=> String(b.fecha).localeCompare(String(a.fecha))) : [];
        if(!hist.length && !s.notaAviso) return '';
        return `<details style="margin-top:6px;"${hist.length?' open':''}><summary class="hint" style="cursor:pointer;">📜 Historial de gestiones (${hist.length + (s.notaAviso?1:0)})</summary><div style="max-height:180px;overflow:auto;">${hist.map(g=>`<div style="border-bottom:1px solid var(--border);padding:5px 0;font-size:12.5px;"><div class="hint" style="font-size:11px;">${fmtDate(String(g.fecha).slice(0,10))} ${esc(String(g.fecha).slice(11,16))} · ${esc(g.usuario)} · ${esc(g.accion)}</div>${esc(g.resultado||'—')}</div>`).join('')}${s.notaAviso ? `<div style="padding:5px 0;font-size:12.5px;"><div class="hint" style="font-size:11px;">Aviso inicial</div>${esc(s.notaAviso)}</div>` : ''}</div></details>`; })()}
    </div>
    <div class="field"><label>Documentos pendientes (otros o detalle)</label><input type="text" id="mSinDocs" style="width:100%;" value="${esc(s.documentosPendientes)}" placeholder="Ej. Fotos del daño, denuncia policial"></div>
    <div class="field-row">
      <div class="field" style="flex:2;"><label>Próximo paso</label><input type="text" id="mSinProximo" style="width:100%;" value="${esc(s.proximoPaso)}"></div>
      <div class="field"><label>Responsable</label><input type="text" id="mSinResponsable" style="width:100%;" value="${esc(s.responsable||'Asesora de cuentas')}"></div>
      <div class="field"><label>Fecha compromiso</label><input type="date" id="mSinCompromiso" style="width:100%;" value="${s.fechaCompromiso||''}"></div>
    </div>
    <div class="field"><label>Comentario de la gestión</label><input type="text" id="mSinComentario" style="width:100%;" value="${esc(s.comentarioGestion)}"></div>
    <div class="field-row" id="mSinRechazoWrap" style="${estId==='rechazado'?'':'display:none;'}">
      <div class="field" style="flex:2;"><label>Motivo del rechazo</label><select id="mSinMotivoRechazo" style="width:100%;"><option value=""></option>${MOTIVOS_RECHAZO.map(o=>`<option ${s.motivoRechazo===o?'selected':''}>${o}</option>`).join('')}</select></div>
      <div class="field"><label>¿Rechazo evitable?</label><select id="mSinEvitable" style="width:100%;"><option value=""></option>${['Sí','Parcial','No'].map(o=>`<option ${s.rechazoEvitable===o?'selected':''}>${o}</option>`).join('')}</select></div>
      <div class="field" style="flex:3;"><label>Cómo prevenirlo</label><input type="text" id="mSinPrevencion" style="width:100%;" value="${esc(s.rechazoPrevencion)}"></div>
    </div>
    <div class="modal-actions">
      ${editing.id && !esEjecutivaSesion() ? `<button class="btn btn-danger-ghost" id="mSinDelete">Eliminar</button>` : ''}
      <button class="btn" id="mSinCancel">Cancelar</button>
      <button class="btn btn-primary" id="mSinSave">Guardar</button>
    </div>
  </div></div>`;
}
function wireSiniestros(){
  const btn = document.getElementById('btnNuevoSiniestro'); if(btn) btn.onclick = () => { editing={type:'siniestro', id:null}; render(); };
  document.querySelectorAll('[data-edit-siniestro]').forEach(b=> b.onclick = () => { editing={type:'siniestro', id:b.dataset.editSiniestro}; render(); });
  const fe = document.getElementById('fSiniestroEstado'); if(fe) fe.onchange = e=>{ filtroSiniestroEstado=e.target.value; if(e.target.value!=='todas') filtroSiniestroSituacion='todas'; render(); };
  const fs = document.getElementById('fSiniestroSituacion'); if(fs) fs.onchange = e=>{ filtroSiniestroSituacion=e.target.value; render(); };
  const fa = document.getElementById('fSiniestroAseg'); if(fa) fa.onchange = e=>{ filtroSiniestroAseg=e.target.value; render(); };
  const ft = document.getElementById('fSiniestroTexto');
  if(ft) ft.oninput = ()=>{ filtroSiniestroTexto = ft.value; clearTimeout(wireSiniestros._t); wireSiniestros._t = setTimeout(()=>{ render(); const f2 = document.getElementById('fSiniestroTexto'); if(f2){ f2.focus(); f2.setSelectionRange(f2.value.length, f2.value.length); } }, 250); };
  const rep = document.getElementById('btnReporteSiniestros'); if(rep) rep.onclick = () => descargarReporteSiniestros(misSiniestrosLista());
}

