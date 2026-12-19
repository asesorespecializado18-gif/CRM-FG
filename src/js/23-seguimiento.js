// ================= SEGUIMIENTO: RENOVACIONES Y COTIZACIONES =================
// 1) Renovaciones: pólizas del CRM que vencen pronto o vencieron sin renovar, con su estado (avisado, confirma, renovado, no renueva).
// 2) Seguimientos: cotizaciones enviadas y renovaciones/pedidos de clientes que aún no están en el CRM, con fecha de próximo seguimiento.
const ESTADOS_RENOV = [
  { id:'',           label:'Por gestionar', clase:'pill-gray' },
  { id:'avisado',    label:'Avisado',      clase:'pill-gold' },
  { id:'cotizando',  label:'Pedida a la aseguradora', clase:'pill-gold' },
  { id:'propuesta',  label:'Propuesta enviada', clase:'pill-gold' },
  { id:'confirma',   label:'Confirmó que renueva', clase:'pill-green' },
  { id:'renovado',   label:'Renovado',     clase:'pill-green' },
  { id:'no_renueva', label:'No renueva',   clase:'pill-red' },
];
const TIPOS_SEGUIMIENTO = { cotizacion:'Cotización', renovacion:'Renovación', otro:'Pendiente' };
const DIAS_SIN_RESPUESTA = 3, DIAS_SEGUIMIENTO_DEFECTO = 5;
let filtroSegVista = 'abiertos', filtroSegBusqueda = '';
const nombreSesionActual = ()=> sesionUsuario && sesionUsuario.nombre ? sesionUsuario.nombre : 'Administrador';
const familiaProducto = t => /^sctr/.test(t||'') ? 'sctr' : t;
// Póliza nueva del mismo cliente y producto que empieza entre 60 días antes y 60 después del vencimiento
function polizaQueRenueva(v){
  if(!v.vigenciaFin) return null;
  return state.ventas.find(v2=> v2.id!==v.id && ventaActiva(v2) && !esEndoso(v2) && v2.clienteId===v.clienteId && familiaProducto(v2.tipoProducto)===familiaProducto(v.tipoProducto) && (v2.fechaVenta||'') >= addDaysISO(v.vigenciaFin, -120) && (()=>{ const ini = v2.vigenciaInicio || v2.fechaVenta || ''; return ini >= addDaysISO(v.vigenciaFin, -60) && ini <= addDaysISO(v.vigenciaFin, 60); })()) || null;
}
function renovacionesParaSeguimiento(){
  const hoy = todayISO();
  return misVentas(state.ventas).filter(v=> ventaSeguroActiva(v) && v.vigenciaFin && v.vigenciaFin >= addDaysISO(hoy, -60) && v.vigenciaFin <= addDaysISO(hoy, 45)).map(v=>{
    const renueva = polizaQueRenueva(v);
    const r = v.renov || {};
    const estado = renueva && !r.estado ? 'renovado' : (r.estado || '');
    const dias = daysUntil(v.vigenciaFin);
    const diasDesdeAviso = r.estado==='avisado' && r.fecha ? -daysUntil(r.fecha) : null;
    return { v, renueva, estado, dias, diasDesdeAviso, sinRespuesta: diasDesdeAviso!=null && diasDesdeAviso >= DIAS_SIN_RESPUESTA };
  }).sort((a,b)=> a.dias - b.dias);
}
function seguimientosLista(){ if(!Array.isArray(state.seguimientos)) state.seguimientos = []; return state.seguimientos; }
// extra (opcional, Mesa de renovaciones): motivo, asegPropuesta, primaPropuesta, monedaPropuesta, proximo. Se conservan entre cambios de etapa.
function marcarRenovacion(v, estado, nota, extra){
  const hoy = todayISO();
  const ant = v.renov || {};
  const etiqueta = id => id ? ((ESTADOS_RENOV.find(e=>e.id===id)||{}).label||id) : 'Por gestionar';
  const datos = Object.assign({ asegPropuesta: ant.asegPropuesta, primaPropuesta: ant.primaPropuesta, monedaPropuesta: ant.monedaPropuesta, proximo: ant.proximo, motivo: ant.motivo }, extra||{});
  if(estado!=='no_renueva') datos.motivo = '';
  if(['renovado','no_renueva'].includes(estado)) datos.proximo = '';
  Object.keys(datos).forEach(k=>{ if(datos[k]===undefined || datos[k]==='' || datos[k]===0) delete datos[k]; });
  v.renov = Object.assign({ estado, fecha: hoy, nota: nota||'', por: nombreSesionActual() }, datos);
  registrarGestionRapida({ ventaId: v.id, area:'Renovaciones', accion: `Seguimiento de renovación: ${etiqueta(estado)}`,
    resultado: [nota||'', datos.primaPropuesta ? `Propuesta ${datos.asegPropuesta ? datos.asegPropuesta+' ' : ''}${fmtMonedaVal(datos.primaPropuesta, datos.monedaPropuesta||v.moneda)}` : '', datos.motivo ? 'Motivo: '+datos.motivo : ''].filter(Boolean).join(' · ') || 'Estado de renovación actualizado',
    proximaGestion: datos.proximo ? 'Siguiente contacto de renovación' : '', estado: 'resuelto' });
  const cli = state.clientes.find(c=>c.id===v.clienteId);
  const antes = (ant.estado||'')!==estado ? ` — antes: ${etiqueta(ant.estado||'')}` : '';
  registrarAuditoria('editar', 'venta', v.id, `Renovación ${folioV(v.folio)} — ${cli?cli.nombre:''}: ${etiqueta(estado)}${nota?' ('+nota+')':''}${datos.primaPropuesta?` · propuesta ${fmtMonedaVal(datos.primaPropuesta, datos.monedaPropuesta||v.moneda)}`:''}${antes}`);
}
function viewSeguimiento(){
  const hoy = todayISO();
  const renov = renovacionesParaSeguimiento();
  const vencidasSinConfirmar = renov.filter(r=> r.dias<0 && !['renovado','no_renueva'].includes(r.estado));
  const proximas15 = renov.filter(r=> r.dias>=0 && r.dias<=15 && !['renovado','no_renueva'].includes(r.estado));
  const sinRespuesta = renov.filter(r=> r.sinRespuesta);
  const segs = seguimientosLista();
  const abiertos = segs.filter(s=> s.estado==='abierto');
  const atrasados = abiertos.filter(s=> s.proximo && s.proximo <= hoy);
  const cotAbiertas = abiertos.filter(s=> s.tipo==='cotizacion');
  const cotPEN = cotAbiertas.filter(s=>s.moneda!=='USD').reduce((a,s)=>a+(Number(s.prima)||0),0);
  const cotUSD = cotAbiertas.filter(s=>s.moneda==='USD').reduce((a,s)=>a+(Number(s.prima)||0),0);
  const cerradas30 = segs.filter(s=> s.tipo==='cotizacion' && s.estado!=='abierto' && (s.fechaCierre||'') >= addDaysISO(hoy,-90));
  const tasaCierre = cerradas30.length ? Math.round(cerradas30.filter(s=>s.estado==='ganado').length / cerradas30.length * 100) : null;
  const q = filtroSegBusqueda.trim().toLowerCase();
  const nombreCliente = s=> { const c = s.clienteId && state.clientes.find(x=>x.id===s.clienteId); return c ? c.nombre : (s.clienteNombre||'—'); };
  const coincide = txt => !q || String(txt||'').toLowerCase().includes(q);
  const renovVisibles = renov.filter(r=>{ const c = state.clientes.find(x=>x.id===r.v.clienteId); return coincide((c?c.nombre:'')+' '+(r.v.numeroPoliza||'')+' '+prodLabel(r.v.tipoProducto)); });
  const segVisibles = segs.filter(s=> (filtroSegVista==='abiertos' ? s.estado==='abierto' : filtroSegVista==='atrasados' ? (s.estado==='abierto' && s.proximo && s.proximo<=hoy) : filtroSegVista==='cerrados' ? s.estado!=='abierto' : true) && coincide(nombreCliente(s)+' '+(s.detalle||'')+' '+prodLabel(s.producto)))
    .sort((a,b)=> (a.estado==='abierto'?0:1)-(b.estado==='abierto'?0:1) || (a.proximo||'9999').localeCompare(b.proximo||'9999'));
  const tarjeta = (titulo, valor, color, nota)=> `<div class="card stat-card" style="background:${color};color:#fff;padding:14px;"><div class="label" style="color:rgba(255,255,255,0.88);">${titulo}</div><div class="value num" style="color:#fff;">${valor}</div>${nota?`<div style="font-size:11.5px;color:rgba(255,255,255,0.85);">${nota}</div>`:''}</div>`;
  const pillRenov = id=>{ const e = ESTADOS_RENOV.find(x=>x.id===id) || ESTADOS_RENOV[0]; return `<span class="pill ${e.clase}">${e.label}</span>`; };
  const filaRenov = r=>{
    const v = r.v, cli = state.clientes.find(c=>c.id===v.clienteId);
    const tel = cli && (cli.celular1||cli.telefono);
    const venc = r.dias<0 ? `<span class="pill pill-red">Venció hace ${-r.dias} d</span>` : r.dias<=7 ? `<span class="pill pill-red">${r.dias} d</span>` : r.dias<=15 ? `<span class="pill pill-gold">${r.dias} d</span>` : `<span class="pill pill-gray">${r.dias} d</span>`;
    const msg = `Hola ${cli?cli.nombre:''}, le saluda Eduardo Flores de Alta Corredores. Su póliza de ${prodLabel(v.tipoProducto)} (${v.aseguradora||''}${v.numeroPoliza?' N° '+v.numeroPoliza:''}) ${r.dias<0?'venció':'vence'} el ${fmtDate(v.vigenciaFin)}. ¿Desea que procedamos con la renovación?`;
    return `<tr>
      <td>${cli?`<a href="#" data-ficha-cliente="${cli.id}" style="color:var(--primary);font-weight:600;">${cli.nombre}</a>`:'—'}<div class="hint">${folioV(v.folio)}${v.numeroPoliza?' · '+v.numeroPoliza:''}</div></td>
      <td>${prodLabel(v.tipoProducto)}<div class="hint">${v.aseguradora||''}</div></td>
      <td>${fmtDate(v.vigenciaFin)}<div>${venc}</div></td>
      <td>${pillRenov(r.estado)}${r.renueva?`<div class="hint">Nueva: ${folioV(r.renueva.folio)}</div>`:''}${r.sinRespuesta?`<div><span class="pill pill-red" title="Se avisó y no hay respuesta">Sin respuesta hace ${r.diasDesdeAviso} d</span></div>`:''}${v.renov&&v.renov.nota?`<div class="hint" title="${(v.renov.nota||'').replace(/"/g,'&quot;')}">📝 ${(v.renov.nota||'').slice(0,40)}</div>`:''}</td>
      <td style="white-space:nowrap;">
        ${tel?`<a class="btn btn-sm" href="${linkWhatsApp(tel, msg)}" target="_blank" rel="noopener" data-renov-wa="${v.id}" title="Avisar por WhatsApp (queda marcado como avisado)">📲</a>`:''}
        <select data-renov-estado="${v.id}" style="font-size:12px;">${ESTADOS_RENOV.map(e=>`<option value="${e.id}" ${((v.renov||{}).estado||'')===e.id?'selected':''}>${e.label}</option>`).join('')}</select>
        <button class="btn btn-ghost btn-sm" data-renov-nota="${v.id}" title="Agregar nota">📝</button>
      </td></tr>`;
  };
  const filaSeg = s=>{
    const atras = s.estado==='abierto' && s.proximo && s.proximo<=hoy;
    const est = s.estado==='ganado' ? '<span class="pill pill-green">Ganada</span>' : s.estado==='perdido' ? `<span class="pill pill-red" title="${(s.motivo||'').replace(/"/g,'&quot;')}">Perdida</span>` : atras ? `<span class="pill pill-red">Seguimiento atrasado</span>` : '<span class="pill pill-gold">Abierta</span>';
    const ult = (s.log||[]).map(l=>({ fecha: String(l.fecha||''), texto: l.texto||'' })).concat(gestionesDe('seguimientoId', s.id).map(g=>({ fecha: String(g.fecha||''), texto: [g.accion, g.resultado].filter(Boolean).join(': ') }))).sort((a,b)=> a.fecha.localeCompare(b.fecha)).slice(-1)[0];
    return `<tr>
      <td><span class="pill pill-gray">${TIPOS_SEGUIMIENTO[s.tipo]||s.tipo}</span></td>
      <td>${s.clienteId?`<a href="#" data-ficha-cliente="${s.clienteId}" style="color:var(--primary);font-weight:600;">${nombreCliente(s)}</a>`:`<b>${nombreCliente(s)}</b>`}<div class="hint">${prodLabel(s.producto)||''}${s.aseguradora?' · '+s.aseguradora:''}</div></td>
      <td style="max-width:320px;font-size:12.5px;">${s.detalle||''}${ult?`<div class="hint">📝 ${fmtDate(ult.fecha.slice(0,10))}: ${escHTML((ult.texto||'').slice(0,80))}</div>`:''}</td>
      <td class="num">${s.prima?fmtMonedaVal(s.prima, s.moneda):'—'}</td>
      <td>${fmtDate(s.fecha)}<div class="hint">${s.fecha?(-daysUntil(s.fecha))+' d':''}</div></td>
      <td>${s.estado==='abierto'?fmtDate(s.proximo):fmtDate(s.fechaCierre)}</td>
      <td>${est}</td>
      <td style="white-space:nowrap;">${s.estado==='abierto'?`<button class="btn btn-sm" data-seg-hecho="${s.id}" title="Registrar que hiciste el seguimiento (se reprograma en ${DIAS_SEGUIMIENTO_DEFECTO} días)">✓ Seguimiento</button> <button class="btn btn-ghost btn-sm" data-seg-ganado="${s.id}">Ganada</button> <button class="btn btn-ghost btn-sm" data-seg-perdido="${s.id}">Perdida</button>`:`<button class="btn btn-ghost btn-sm" data-seg-reabrir="${s.id}">Reabrir</button>`} <button class="btn btn-ghost btn-sm" data-seg-editar="${s.id}" title="Editar">✎</button></td>
    </tr>`;
  };
  return `
    <div class="page-head"><div><h1>🔔 Seguimiento</h1><p>Renovaciones por confirmar y cotizaciones abiertas: que ningún cliente se quede sin respuesta.</p></div><button class="btn btn-primary" id="btnNuevoSeguimiento">+ Nueva cotización / pendiente</button></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px;margin-bottom:14px;">
      ${tarjeta('Vencidas sin confirmar', vencidasSinConfirmar.length, '#B8483A', 'Últimos 60 días')}
      ${tarjeta('Vencen en 15 días', proximas15.length, '#B8823D', 'Sin confirmar todavía')}
      ${tarjeta('Avisadas sin respuesta', sinRespuesta.length, '#7A4B42', `Más de ${DIAS_SIN_RESPUESTA} días`)}
      ${tarjeta('Seguimientos atrasados', atrasados.length, '#4A5D7A', `${abiertos.length} abiertos en total`)}
      ${tarjeta('Cotizaciones abiertas', cotAbiertas.length, '#1F4B41', [cotUSD?fmtUSD(cotUSD):'', cotPEN?fmtMoney(cotPEN):''].filter(Boolean).join(' · ') + (tasaCierre!=null?` · cierre ${tasaCierre}% (90 d)`:''))}
    </div>
    <div class="toolbar"><input type="text" id="segBuscar" placeholder="Buscar cliente, póliza o producto…" value="${filtroSegBusqueda.replace(/"/g,'&quot;')}" style="min-width:260px;"></div>
    <div class="panel-title">Renovaciones (${renovVisibles.length}) <span class="hint" style="font-weight:400;">— pólizas del CRM que vencen en 45 días o vencieron hace menos de 60 días</span></div>
    <div class="card" style="padding:0;overflow:auto;margin-bottom:18px;max-height:460px;">
      <table><thead><tr><th>Cliente</th><th>Producto</th><th>Vence</th><th>Estado</th><th>Acción</th></tr></thead>
      <tbody>${renovVisibles.length ? renovVisibles.map(filaRenov).join('') : '<tr class="empty-row"><td colspan="5">No hay renovaciones en este rango.</td></tr>'}</tbody></table>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
      <div class="panel-title" style="margin:0;">Cotizaciones y pendientes</div>
      ${[['abiertos','Abiertos'],['atrasados','Atrasados'],['cerrados','Cerrados'],['todos','Todos']].map(([k,l])=>`<button class="btn ${filtroSegVista===k?'btn-primary':'btn-ghost'} btn-sm" data-seg-vista="${k}">${l}</button>`).join('')}
    </div>
    <div class="card" style="padding:0;overflow:auto;">
      <table><thead><tr><th>Tipo</th><th>Cliente</th><th>Detalle</th><th>Prima</th><th>Enviada</th><th>Próximo seguimiento</th><th>Estado</th><th></th></tr></thead>
      <tbody>${segVisibles.length ? segVisibles.map(filaSeg).join('') : '<tr class="empty-row"><td colspan="8">No hay registros en este filtro. Usa "+ Nueva cotización / pendiente".</td></tr>'}</tbody></table>
    </div>
    <div class="hint" style="margin-top:8px;">Cuando avisas por 📲 la póliza queda como "Avisado"; si pasan ${DIAS_SIN_RESPUESTA} días sin respuesta se marca en rojo. Una póliza pasa sola a "Renovado" si registras la póliza nueva del mismo cliente y producto. Cada cotización se reprograma ${DIAS_SEGUIMIENTO_DEFECTO} días después de cada seguimiento.</div>`;
}
