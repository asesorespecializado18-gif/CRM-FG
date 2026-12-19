// ---------------- Cotizaciones: enlace con el Cotizador EFC ----------------
// El cotizador (repo FG-Consultorias) guarda su historial en este mismo navegador (localStorage "efc_hist"),
// porque ambos están publicados en asesorespecializado18-gif.github.io. El CRM copia cada cotización a su propia
// colección (crm_cotizaciones) para que quede en la nube y ligada al cliente. Nunca borra ni cambia el historial del cotizador.
const COTIZADOR_URL = 'https://asesorespecializado18-gif.github.io/FG-Consultorias/cotizador/';
const RAMO_COTIZADOR = { seguros_vehiculares:'Vehicular', soat:'SOAT', salud:'Salud', eps:'Salud', vida_ley:'Vida', desgravamen:'Vida', sctr_salud:'SCTR', sctr_pension:'SCTR', seguro_domicilio:'Hogar', multiriesgo:'Empresarial / Multirriesgo' };
const PRODUCTO_DE_RAMO = { 'Vehicular':'seguros_vehiculares', 'Moto':'seguros_vehiculares', 'SOAT':'soat', 'Salud':'salud', 'Vida':'vida_ley', 'SCTR':'sctr_salud', 'Hogar':'seguro_domicilio', 'Empresarial / Multirriesgo':'multiriesgo' };
let filtroCotTexto = '', filtroCotEstado = 'todas', cotUltimaSync = 0;
function cotizacionesLista(){ if(!Array.isArray(state.cotizaciones)) state.cotizaciones = []; return state.cotizaciones; }
const cotEsc = t => String(t??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const cotNorm = s => String(s||'').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Z0-9]/g,'');
const cotCel = s => String(s||'').replace(/\D/g,'').slice(-9);
function cotBuscarCliente(h){
  if(h.crmClienteId && state.clientes.some(c=>c.id===h.crmClienteId)) return h.crmClienteId;
  const cel = cotCel(h.celular);
  if(cel.length===9){ const m = state.clientes.filter(c=> cotCel(c.celular1)===cel || cotCel(c.celular2)===cel); if(m.length===1) return m[0].id; }
  const doc = String((((h.st||{}).cli)||{}).documento||'').replace(/\D/g,'');
  if(doc.length>=8){ const m = state.clientes.filter(c=> String(c.documento||'').replace(/\D/g,'')===doc); if(m.length===1) return m[0].id; }
  const n = cotNorm(h.cliente);
  if(n){ const m = state.clientes.filter(c=> cotNorm(c.nombre)===n); if(m.length===1) return m[0].id; }
  return '';
}
function cotBuscarAseguradora(nombre){
  const n = cotNorm(nombre); if(!n) return '';
  const lista = state.aseguradoras||[];
  return lista.find(a=> cotNorm(a)===n) || lista.find(a=> cotNorm(a).startsWith(n)) || lista.find(a=> n.startsWith(cotNorm(a))) || '';
}
function leerHistorialCotizador(){
  try{ const l = JSON.parse(localStorage.getItem('efc_hist')||'[]'); return Array.isArray(l) ? l : []; }catch(e){ return []; }
}
const cotIdDe = origenId => 'cot_' + String(origenId).replace(/[^A-Za-z0-9_-]/g,'');
// Copia al CRM las cotizaciones nuevas o editadas en el cotizador. Devuelve cuántas cambiaron.
function sincronizarCotizador(){
  if(esAsesorSesion()) return 0;
  const hist = leerHistorialCotizador(); if(!hist.length) return 0;
  const lista = cotizacionesLista(); let nuevas = 0, cambios = 0;
  hist.forEach(h=>{
    if(!h || !h.id) return;
    const s = h.st || {}, veh = s.veh || {};
    const datos = {
      origenId: String(h.id), fecha: h.fecha||'', editado: h.editado||h.fecha||'',
      cliente: h.cliente||'', celular: h.celular||'', documento: (s.cli||{}).documento||'',
      ramo: h.ramo||'', detalle: h.detalle||'', recomendada: h.recomendada||'', moneda: h.moneda||'', prima: Number(h.prima)||0,
      contrato: !!h.contrato, vence: h.vence||'', renovadoDe: h.renovadoDe ? cotIdDe(h.renovadoDe) : '',
      veh: (h.ramo==='Vehicular'||h.ramo==='Moto') ? { marca: veh.marca||'', modelo: veh.modelo||'', anio: veh.anio||'', placa: veh.placa||'' } : null,
      opciones: (s.quotes||[]).filter(q=> q && q.d && !q.ref).slice(0,10).map(q=>({ aseguradora: q.d.aseguradora||'', plan: q.d.plan||'', prima: Number(q.d.prima_anual)||0, moneda: q.d.moneda||h.moneda||'' })),
    };
    const id = cotIdDe(h.id);
    let c = lista.find(x=>x.id===id);
    if(!c){
      lista.push(Object.assign({ id, clienteId: cotBuscarCliente(h), ventaId:'', estado:'', motivo:'', copiadoEnCRM: new Date().toISOString() }, datos));
      nuevas++; return;
    }
    const antes = JSON.stringify(c);
    Object.assign(c, datos);
    if(h.crmClienteId && state.clientes.some(x=>x.id===h.crmClienteId)) c.clienteId = h.crmClienteId;
    else if(!c.clienteId) c.clienteId = cotBuscarCliente(h);
    if(JSON.stringify(c)!==antes) cambios++;
  });
  if(nuevas) registrarAuditoria('importar', 'cotizacion', '', `${nuevas} cotización(es) copiadas del Cotizador EFC`);
  if(nuevas || cambios) save();
  return nuevas + cambios;
}
function sincronizarCotizadorSiToca(){
  if(Date.now() - cotUltimaSync < 3000) return;
  cotUltimaSync = Date.now();
  if(sincronizarCotizador()) setTimeout(render, 0);
}
function abrirCotizador(clienteId, tipoProducto){
  const c = clienteId ? state.clientes.find(x=>x.id===clienteId) : null;
  const d = {};
  if(c){
    const vehiculares = state.ventas.filter(v=> v.clienteId===c.id && esProdVehicular(v.tipoProducto) && v.vehPlaca && ventaActiva(v)).sort((a,b)=>(b.fechaVenta||'').localeCompare(a.fechaVenta||''));
    const placas = new Set(vehiculares.map(v=>v.vehPlaca));
    const prod = tipoProducto || (vehiculares.length ? 'seguros_vehiculares' : '');
    Object.assign(d, { clienteId: c.id, nombre: c.nombre||'', documento: c.documento||'', celular: c.celular1||c.celular2||'', correo: c.email||'', nacimiento: c.fechaNacimiento ? fmtDate(c.fechaNacimiento) : '', ramo: RAMO_COTIZADOR[prod]||'' });
    if(prod==='seguros_vehiculares' && placas.size===1){ const v = vehiculares[0]; Object.assign(d, { marca: v.vehMarca||'', modelo: v.vehModelo||'', anio: v.vehAnio ? String(v.vehAnio) : '', placa: v.vehPlaca||'' }); }
  }
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  window.open(COTIZADOR_URL + (c ? '#crm=' + b64 : ''), '_blank');
}
function estadoCotizacion(c){
  const venta = c.ventaId ? state.ventas.find(v=>v.id===c.ventaId) : null;
  if(venta) return { id:'convertida', label:`Venta ${folioV(venta.folio)}`, clase:'pill-green' };
  if(c.estado==='perdida') return { id:'perdida', label:'Perdida', clase:'pill-red' };
  if(c.contrato) return { id:'contrato', label:'Contrató · falta registrar la venta', clase:'pill-gold' };
  return { id:'abierta', label:'Abierta', clase:'pill-gray' };
}
const fmtPrimaCot = (n, moneda) => !n ? '—' : /US/i.test(moneda||'') ? fmtUSD(n) : fmtMoney(n);
function convertirCotizacionEnVenta(cot){
  if(!cot.clienteId){ alert('Primero liga esta cotización a un cliente del CRM (columna Cliente).'); return; }
  const tipoProducto = PRODUCTO_DE_RAMO[cot.ramo] || 'seguros_vehiculares';
  const prefill = {
    clienteId: cot.clienteId, aseguradora: cotBuscarAseguradora(String(cot.recomendada||'').split(' – ')[0]), tipoProducto,
    moneda: /US/i.test(cot.moneda||'') ? 'USD' : 'PEN', primaBruta: cot.prima || '',
    notas: `Venta registrada desde la cotización del ${fmtDate((cot.fecha||'').slice(0,10))} (${cot.recomendada||'sin compañía'}).`,
  };
  if(cot.veh && esProdVehicular(tipoProducto)) Object.assign(prefill, { vehMarca: cot.veh.marca, vehModelo: cot.veh.modelo, vehAnio: cot.veh.anio, vehPlaca: String(cot.veh.placa||'').toUpperCase() });
  editing = { type:'venta', id:null, prefill, calculoComision:true, extra: { cotizacionId: cot.id } };
  render();
}
function bloqueCotizacionesCliente(clienteId){
  const lista = cotizacionesLista().filter(c=>c.clienteId===clienteId).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
  return `<div class="card" style="margin-bottom:16px;">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><div class="panel-title" style="margin:0;">🧮 Cotizaciones (${lista.length})</div><button class="btn btn-ghost btn-sm" data-cotizar-cliente="${clienteId}">🧮 Cotizar</button></div>
    ${lista.length ? `<table style="margin-top:8px;"><thead><tr><th>Fecha</th><th>Ramo</th><th>Recomendada</th><th>Prima</th><th>Estado</th></tr></thead><tbody>
      ${lista.slice(0,8).map(c=>{ const e = estadoCotizacion(c); return `<tr><td>${fmtDate((c.fecha||'').slice(0,10))}</td><td>${cotEsc(c.ramo)}${c.detalle?`<div class="hint">${cotEsc(c.detalle)}</div>`:''}</td><td>${cotEsc(c.recomendada||'—')}${c.opciones&&c.opciones.length>1?`<div class="hint">${c.opciones.length} compañías comparadas</div>`:''}</td><td class="num">${fmtPrimaCot(c.prima, c.moneda)}</td><td><span class="pill ${e.clase}">${e.label}</span></td></tr>`; }).join('')}
    </tbody></table>` : `<div class="hint" style="margin-top:6px;">Todavía no hay cotizaciones de este cliente. Con «Cotizar» se abre el cotizador con sus datos ya llenos.</div>`}
  </div>`;
}
function viewCotizaciones(){
  const todas = cotizacionesLista().slice().sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
  const conEstado = todas.map(c=>({ c, e: estadoCotizacion(c), cli: c.clienteId ? state.clientes.find(x=>x.id===c.clienteId) : null }));
  const n = id => conEstado.filter(x=>x.e.id===id).length;
  const cerradas = n('convertida') + n('perdida');
  const tasa = cerradas ? Math.round(n('convertida')/cerradas*100) : null;
  let rows = conEstado;
  if(filtroCotEstado!=='todas') rows = rows.filter(x=> filtroCotEstado==='sin_cliente' ? !x.cli : x.e.id===filtroCotEstado);
  if(filtroCotTexto){ const t = filtroCotTexto.toLowerCase(); rows = rows.filter(x=> [x.c.cliente, x.cli&&x.cli.nombre, x.c.ramo, x.c.detalle, x.c.recomendada].join(' ').toLowerCase().includes(t)); }
  const clientesOrden = state.clientes.slice().sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||'','es'));
  const tarjeta = (color, label, valor, hint) => `<div class="card stat-card" style="background:${color};color:#fff;padding:14px 16px;"><div class="label" style="color:rgba(255,255,255,0.85);">${label}</div><div class="value num" style="color:#fff;">${valor}</div><div class="hint" style="color:rgba(255,255,255,0.85);">${hint}</div></div>`;
  return `
    <div class="page-head">
      <div><h1>Cotizaciones</h1><p>Las cotizaciones que haces en el Cotizador EFC, guardadas en la nube y ligadas a cada cliente. Desde aquí las conviertes en venta.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn" id="btnCotTraer" title="Copiar al CRM lo que guardaste en el cotizador de este navegador">↻ Traer del cotizador</button><button class="btn btn-primary" data-cotizar-cliente="">🧮 Nueva cotización</button></div>
    </div>
    <div class="grid" style="grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px;">
      ${tarjeta('#2E5266','Cotizaciones', todas.length, `${n('abierta')} abiertas`)}
      ${tarjeta('#B8823D','Contrató, falta la venta', n('contrato'), 'Regístralas con «Convertir en venta»')}
      ${tarjeta('#3D6B52','Convertidas en venta', n('convertida'), `${n('perdida')} perdidas`)}
      ${tarjeta('#5A4E7A','Tasa de cierre', tasa===null ? '—' : tasa + ' %', 'Ganadas sobre ganadas + perdidas')}
    </div>
    <div class="hint" style="margin-bottom:10px;">Se copian solas cuando abres esta pestaña o la ficha del cliente, siempre que el cotizador se use en este mismo navegador. Si cotizas en otra computadora, abre el CRM ahí también. Nada se borra del cotizador.</div>
    <div class="toolbar">
      <input type="text" id="fCotTexto" placeholder="Buscar cliente, ramo o compañía" value="${cotEsc(filtroCotTexto)}" style="min-width:220px;">
      <select id="fCotEstado">${[['todas','Todos los estados'],['abierta','Abiertas'],['contrato','Contrató, falta la venta'],['convertida','Convertidas en venta'],['perdida','Perdidas'],['sin_cliente','Sin cliente ligado']].map(([v,l])=>`<option value="${v}" ${filtroCotEstado===v?'selected':''}>${l}</option>`).join('')}</select>
    </div>
    <div class="card" style="padding:0;overflow-x:auto;">
      <table>
        <thead><tr><th>Fecha</th><th>Cliente</th><th>Ramo</th><th>Compañías comparadas</th><th>Recomendada</th><th>Prima anual</th><th>Estado</th><th></th></tr></thead>
        <tbody>
          ${rows.length===0 ? `<tr class="empty-row"><td colspan="8">${todas.length ? 'No hay cotizaciones que coincidan con el filtro.' : 'Todavía no hay cotizaciones. Guarda una en el cotizador y vuelve a esta pestaña, o usa «↻ Traer del cotizador».'}</td></tr>` : rows.slice(0,300).map(({c, e, cli})=>`<tr>
            <td>${fmtDate((c.fecha||'').slice(0,10))}</td>
            <td>${cli ? `<a href="#" data-ficha-cliente="${cli.id}" style="color:var(--primary);font-weight:600;">${cotEsc(cli.nombre)}</a> <button class="btn btn-ghost btn-sm" data-cot-desligar="${c.id}" title="Ligar a otro cliente" style="padding:1px 6px;">✎</button>` : `<div>${cotEsc(c.cliente||'(sin nombre)')}</div><select data-cot-ligar="${c.id}" style="max-width:220px;margin-top:4px;"><option value="">Ligar a un cliente del CRM…</option>${clientesOrden.map(x=>`<option value="${x.id}">${cotEsc(x.nombre)}</option>`).join('')}</select>`}</td>
            <td>${cotEsc(c.ramo||'—')}${c.detalle?`<div class="hint">${cotEsc(c.detalle)}</div>`:''}</td>
            <td>${(c.opciones||[]).length ? (c.opciones||[]).map(o=>`<div class="hint" style="white-space:nowrap;">${cotEsc(o.aseguradora||'—')}: ${fmtPrimaCot(o.prima, o.moneda)}</div>`).join('') : '—'}</td>
            <td>${cotEsc(c.recomendada||'—')}</td>
            <td class="num">${fmtPrimaCot(c.prima, c.moneda)}</td>
            <td><span class="pill ${e.clase}" style="white-space:nowrap;" ${e.id==='perdida'&&c.motivo?`title="${cotEsc(c.motivo)}"`:''}>${e.label}</span>${e.id==='perdida'&&c.motivo?`<div class="hint">${cotEsc(c.motivo)}</div>`:''}</td>
            <td style="white-space:nowrap;">
              <button class="btn btn-ghost btn-sm" data-cot-abrir="${c.id}" title="Abrir esta cotización en el cotizador (en este navegador)">Abrir</button>
              ${e.id==='convertida' ? '' : `<button class="btn btn-ghost btn-sm" data-cot-convertir="${c.id}">Convertir en venta</button>`}
              ${e.id==='abierta' || e.id==='contrato' ? `<button class="btn btn-ghost btn-sm" data-cot-perdida="${c.id}">Perdida</button>` : e.id==='perdida' ? `<button class="btn btn-ghost btn-sm" data-cot-reabrir="${c.id}">Reabrir</button>` : ''}
            </td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}
function wireCotizaciones(){
  sincronizarCotizadorSiToca();
  const cot = id => cotizacionesLista().find(x=>x.id===id);
  const bt = document.getElementById('btnCotTraer'); if(bt) bt.onclick = () => { cotUltimaSync = Date.now(); const n = sincronizarCotizador(); render(); alert(n ? `Listo: ${n} cotización(es) nuevas o actualizadas.` : (leerHistorialCotizador().length ? 'Todo al día: no hay cotizaciones nuevas en el cotizador.' : 'No encontré cotizaciones guardadas en el cotizador de este navegador.')); };
  const ft = document.getElementById('fCotTexto'); if(ft) ft.oninput = e => { filtroCotTexto = e.target.value; renderDiferido('cotizaciones'); };
  const fe = document.getElementById('fCotEstado'); if(fe) fe.onchange = e => { filtroCotEstado = e.target.value; render(); };
  document.querySelectorAll('[data-cot-ligar]').forEach(s=> s.onchange = () => { const c = cot(s.dataset.cotLigar); if(!c || !s.value) return; c.clienteId = s.value; const cli = state.clientes.find(x=>x.id===s.value); registrarAuditoria('editar', 'cotizacion', c.id, `Cotización de ${c.cliente} ligada a ${cli?cli.nombre:''}`); save(); render(); });
  document.querySelectorAll('[data-cot-desligar]').forEach(b=> b.onclick = () => { const c = cot(b.dataset.cotDesligar); if(!c) return; c.clienteId = ''; save(); render(); });
  document.querySelectorAll('[data-cot-abrir]').forEach(b=> b.onclick = () => { const c = cot(b.dataset.cotAbrir); if(c) window.open(COTIZADOR_URL + '#abrir=' + encodeURIComponent(c.origenId), '_blank'); });
  document.querySelectorAll('[data-cot-convertir]').forEach(b=> b.onclick = () => { const c = cot(b.dataset.cotConvertir); if(c) convertirCotizacionEnVenta(c); });
  document.querySelectorAll('[data-cot-perdida]').forEach(b=> b.onclick = () => { const c = cot(b.dataset.cotPerdida); if(!c) return; const motivo = prompt('¿Por qué se perdió? (precio, otro corredor, no respondió…)', ''); if(motivo===null) return; c.estado = 'perdida'; c.motivo = motivo; c.fechaCierre = todayISO(); registrarAuditoria('editar', 'cotizacion', c.id, `Cotización perdida: ${c.cliente}${motivo?' — '+motivo:''}`); save(); render(); });
  document.querySelectorAll('[data-cot-reabrir]').forEach(b=> b.onclick = () => { const c = cot(b.dataset.cotReabrir); if(!c) return; c.estado = ''; c.motivo = ''; c.fechaCierre = ''; registrarAuditoria('editar', 'cotizacion', c.id, `Cotización reabierta: ${c.cliente}`); save(); render(); });
  document.querySelectorAll('#main-view [data-ficha-cliente]').forEach(a=> a.onclick = e=>{ e.preventDefault(); fichaClienteId = a.dataset.fichaCliente; tab = 'clientes'; render(); });
}
window.addEventListener('storage', e => { if(e.key==='efc_hist' && (tab==='cotizaciones' || (tab==='clientes' && fichaClienteId))){ cotUltimaSync = 0; sincronizarCotizadorSiToca(); } });

function wireVentas(){
  document.querySelectorAll('[data-calcular-comision]').forEach(b=> b.onclick = () => { editing = {type:'venta', id: b.dataset.calcularComision, calculoComision:true}; render(); });
  const lnkMesaRenov = document.getElementById('lnkIrMesaRenov'); if(lnkMesaRenov) lnkMesaRenov.onclick = (e) => { e.preventDefault(); tab = 'mesa_renovaciones'; render(); };
  const lnkAnuladas = document.getElementById('lnkVerAnuladas'); if(lnkAnuladas) lnkAnuladas.onclick = (e) => { e.preventDefault(); tab = 'cartera_recuperacion'; render(); };
  document.querySelectorAll('[data-submodulo]').forEach(b=> b.onclick = () => { tab = b.dataset.submodulo; render(); });
  const btnEx = document.getElementById('btnExportVentas'); if(btnEx) btnEx.onclick = () => {
    const headers = ['Folio','Cliente','Aseguradora','N° póliza','Producto','Asesor','Tipo','Fecha','Moneda','Comisión 100%','Comisión asesor','Equiv. S/ (comisión 100%)','Estado'];
    const rows = filteredVentas().map(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      const ase = state.asesores.find(a=>a.id===v.asesorId);
      return [folioV(v.folio), cli?cli.nombre:'', v.aseguradora||'', v.numeroPoliza||'', prodLabel(v.tipoProducto), ase?ase.nombre:'Directa', etiquetaTipoVenta(v.tipoVenta), v.fechaVenta, v.moneda==='USD'?'USD':'PEN', Number(v.comisionTotal)||0, comisionAsesor(v), comisionTotalSoles(v), v.estadoVenta==='anulada'?'Anulada':'Emitida'];
    });
    exportExcel('ventas.xlsx', headers, rows);
  };
  const btnPlantillaV = document.getElementById('btnPlantillaVentas'); if(btnPlantillaV) btnPlantillaV.onclick = () => {
    const headers = ['Fecha de venta (AAAA-MM-DD)','Cliente','Documento cliente','Aseguradora','N° de póliza','Producto','Moneda (PEN/USD)','Prima bruta','% comisión aseguradora','% FG','Asesor (nombre, vacío = directa)','Forma de pago (contado/cupones/debito_automatico)','Inicio vigencia (AAAA-MM-DD)','Fin vigencia (AAAA-MM-DD)','Estado (Emitida/Anulada)'];
    const ejemplo = ['2024-03-15', 'Textiles Andinos SAC', '20481234567', 'Rímac Seguros', 'RG-00123', 'Seguros Vehiculares', 'PEN', '1500', '18', '70', '', 'contado', '2024-03-15', '2025-03-15', 'Emitida'];
    exportExcel('plantilla-carga-ventas-historicas.xlsx', headers, [ejemplo]);
  };
  const btnCargaV = document.getElementById('btnCargaMasivaVentas');
  const inputCargaV = document.getElementById('inputCargaMasivaVentas');
  if(btnCargaV && inputCargaV){
    btnCargaV.onclick = () => inputCargaV.click();
    inputCargaV.onchange = (e) => {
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
            const keys = Object.keys(fila);
            for(const key of keys){ if(claves.includes(norm(key))) return String(fila[key]||'').trim(); }
            for(const key of keys){ const k = norm(key); if(claves.some(c=>k.includes(c))) return String(fila[key]||'').trim(); }
            return '';
          };
          const buscarProducto = (fila) => {
            const txt = norm(buscar(fila, 'producto', 'ramo'));
            if(txt){
              const match = todosLosProductos().find(r=> txt.includes(norm(r.label)) || norm(r.label).includes(txt));
              if(match) return match.id;
            }
            // si hay datos de vehículo (marca, placa) sin producto explícito, asumimos seguro vehicular
            return 'seguros_vehiculares';
          };
          let creadas=0, clientesCreados=0, omitidas=0;
          filas.forEach(fila => {
            const nombreCliente = buscar(fila, 'nombre o razón social', 'razón social', 'razon social', 'nombre', 'cliente', 'empresa');
            const fecha = buscar(fila, 'fecha de venta', 'fecha venta', 'fecha solicitud', 'inicio vigencia', 'inicio de vigencia', 'fecha');
            if(!nombreCliente || !fecha){ omitidas++; return; }
            const documentoCliente = buscar(fila, 'dni/ruc', 'dni o ruc', 'ruc/dni', 'dni cliente', 'documento', 'ruc', 'dni');
            const docImport = normDocumento(documentoCliente);
            let cli = (docImport && state.clientes.find(c=> normDocumento(c.documento)===docImport)) || state.clientes.find(c=> norm(c.nombre)===norm(nombreCliente));
            if(!cli){
              cli = { id: uid(), nombre: nombreCliente, documento: docImport, tipoDocumento: documentoCliente.replace(/\D/g,'').length===11?'RUC':'DNI',
                direccion: buscar(fila,'domicilio','dirección','direccion'),
                celular1: buscar(fila,'celular 1','celular1','teléfonos','telefonos','celular','contacto'),
                celular2: buscar(fila,'celular 2','celular2'),
                email: buscar(fila,'correo electrónico','correo electronico','correo'),
                estadoContacto:'cliente', etiquetas:[] };
              marcarAltaCliente(cli, 'importación Excel');
              state.clientes.push(cli);
              clientesCreados++;
            }
            const nombreAsesor = buscar(fila, 'asesor maqfin', 'codigo vendedor', 'código vendedor', 'usuario venta', 'asesor');
            const asesor = nombreAsesor ? state.asesores.find(a=> norm(a.nombre)===norm(nombreAsesor) || norm(nombreAsesor).includes(norm(a.nombre))) : null;
            const moneda = norm(buscar(fila,'moneda'))==='usd' ? 'USD' : 'PEN';
            const primaBruta = parseFloat(buscar(fila,'prima bruta','prima neta anual','precio','valor us$','valor','prima'))||0;
            const pctAseguradora = parseFloat(buscar(fila,'% comisión aseguradora','comision aseguradora','comisión','comision'))||0;
            const primaNeta = primaBruta / FACTOR_PRIMA_NETA;
            const comisionTotal = pctAseguradora>0 ? Math.round(primaNeta * (pctAseguradora/100) * 100)/100 : primaBruta;
            const porcentajeFG = parseFloat(buscar(fila,'% fg','fg'))||70;
            const formaPagoTxt = norm(buscar(fila,'forma de pago','forma  de pago','forma  pago','pago'));
            const estadoTxt = norm(buscar(fila,'estado de pago','estatus','estado'));
            const marca = buscar(fila,'marca');
            const modeloVeh = buscar(fila,'modelo');
            const placa = buscar(fila,'placa');
            const detalleVehiculo = [marca,modeloVeh,placa].filter(Boolean).length ? `Vehículo: ${[marca,modeloVeh].filter(Boolean).join(' ')}${placa?' — Placa '+placa:''}` : '';
            const nuevaVenta = {
              id: uid(), folio: ++state.folioVenta,
              clienteId: cli.id, asesorId: asesor?asesor.id:'', canalVenta:'directo',
              aseguradora: buscar(fila,'cía. aseguradora','cia aseguradora','compañía','compania','aseguradora'),
              numeroPoliza: buscar(fila,'n° de póliza','n de poliza','poliza','póliza'),
              tipoProducto: buscarProducto(fila), tipoVenta:'nueva',
              fechaVenta: fecha, moneda, primaBruta, porcentajeComisionAseguradora: pctAseguradora,
              modoComisionAseguradora: pctAseguradora>0 ? 'porcentaje' : 'fijo', comisionTotal, porcentajeFG,
              tipoComisionAsesor: asesor ? 'porcentaje' : 'ninguna', valorComisionAsesor: 30,
              formaPago: (formaPagoTxt.includes('cupon')||formaPagoTxt.includes('cuota')) ? 'cupones' : (formaPagoTxt.includes('debito')||formaPagoTxt.includes('débito')) ? 'debito_automatico' : 'contado',
              vigenciaInicio: buscar(fila,'inicio de vigencia','inicio vigencia')||fecha,
              vigenciaFin: buscar(fila,'fin de vigencia','fin vigencia'),
              estadoVenta: estadoTxt.includes('anulad') ? 'anulada' : 'emitida',
              estadoComision:'pagada', estadoCobroFG:'cobrado',
              notas: ['Cargada desde histórico', detalleVehiculo, buscar(fila,'observaciones','obs')].filter(Boolean).join(' — '),
              detalleServicio: detalleVehiculo,
            };
            state.ventas.push(nuevaVenta);
            creadas++;
          });
          if(creadas) registrarAuditoria('crear', 'venta', '', `Carga de ventas de años pasados (Excel): ${creadas} venta(s)${clientesCreados?`, ${clientesCreados} cliente(s) nuevo(s)`:''}`);
          save(); render();
          alert(`Carga completada: ${creadas} venta(s) histórica(s) agregada(s)${clientesCreados?`, ${clientesCreados} cliente(s) nuevo(s) creado(s)`:''}${omitidas?`, ${omitidas} fila(s) omitida(s) por falta de cliente o fecha`:''}.\n\nSe ordenan automáticamente por fecha en todas las pantallas.`);
        }catch(err){
          console.error(err);
          alert('No se pudo leer el archivo. Verifica que sea un Excel válido con el formato de la plantilla.');
        }
      };
      reader.readAsBinaryString(file);
      e.target.value = '';
    };
  }
  const btn = document.getElementById('btnNuevaVenta'); if(btn) btn.onclick = () => {
    const bit = bitacoraDeTab();
    const productoFijo = bit==='oncologicos' ? 'seguro_oncologico' : bit==='asesorias' ? 'asesoria_contable' : null;
    editing = {type:'venta', id:null, productoFijo};
    render();
  };
  document.querySelectorAll('[data-edit-venta]').forEach(b=> b.onclick = () => { editing = {type:'venta', id:b.dataset.editVenta}; render(); });
  document.querySelectorAll('[data-duplicar-venta]').forEach(b=> b.onclick = () => { editing = {type:'venta', id:null, duplicarDesdeId:b.dataset.duplicarVenta, calculoComision:true}; render(); });
  document.querySelectorAll('[data-aprobar-comision]').forEach(b=> b.onclick = () => {
    if(esEjecutivaSesion()){ alert('Solo el administrador aprueba comisiones.'); return; }
    const v = state.ventas.find(v=>v.id===b.dataset.aprobarComision);
    if(v){
      v.comisionAprobada = true;
      v.comisionAprobadaPor = esEjecutivaSesion() ? sesionEfectiva().nombre : 'Administrador';
      v.comisionAprobadaFecha = todayISO();
      save(); render();
    }
  });
  document.querySelectorAll('[data-crear-poliza]').forEach(b=> b.onclick = () => { editing = {type:'poliza', id:null, ventaId:b.dataset.crearPoliza}; render(); });
  const t = document.getElementById('fVTexto'); if(t) t.oninput = e=>{ filtroVTexto = e.target.value; filtroVPagina = 1; renderDiferido('ventas'); };
  const p = document.getElementById('fVProducto'); if(p) p.onchange = e=>{ filtroVProducto = e.target.value; filtroVPagina = 1; render(); };
  const a = document.getElementById('fVAsesor'); if(a) a.onchange = e=>{ filtroVAsesor = e.target.value; filtroVPagina = 1; render(); };
  const es = document.getElementById('fVEstado'); if(es) es.onchange = e=>{ filtroVEstado = e.target.value; filtroVPagina = 1; render(); };
  const can = document.getElementById('fVCanal'); if(can) can.onchange = e=>{ filtroVCanal = e.target.value; filtroVPagina = 1; render(); };
  const mes = document.getElementById('fVMes'); if(mes) mes.onchange = e=>{ filtroVMes = e.target.value; filtroVPagina = 1; render(); };
  const anio = document.getElementById('fVAnio'); if(anio) anio.onchange = e=>{ filtroVAnio = e.target.value; filtroVPagina = 1; render(); };
  const mostrarAnuladas = document.getElementById('fVMostrarAnuladas'); if(mostrarAnuladas) mostrarAnuladas.onchange = e=>{ filtroVOcultarAnuladas = !e.target.checked; filtroVPagina = 1; render(); };
  document.querySelectorAll('[data-orden-campo]').forEach(th=> th.onclick = () => {
    const campo = th.dataset.ordenCampo;
    if(filtroVOrdenCampo===campo) filtroVOrdenDir = filtroVOrdenDir==='asc' ? 'desc' : 'asc';
    else { filtroVOrdenCampo = campo; filtroVOrdenDir = 'asc'; }
    render();
  });
  const btnPagAnt = document.getElementById('btnVPagAnterior'); if(btnPagAnt) btnPagAnt.onclick = () => { filtroVPagina = Math.max(1, filtroVPagina-1); render(); };
  const btnPagSig = document.getElementById('btnVPagSiguiente'); if(btnPagSig) btnPagSig.onclick = () => { filtroVPagina = filtroVPagina+1; render(); };
  const btnLimpiar = document.getElementById('btnLimpiarFiltrosV'); if(btnLimpiar) btnLimpiar.onclick = () => {
    filtroVTexto=''; filtroVProducto='todos'; filtroVAsesor='todos'; filtroVEstado='todas'; filtroVCanal='todos'; filtroVMes='todos'; filtroVAnio='todos'; filtroVOcultarAnuladas=true; filtroVPagina=1; filtroVSoloSinAprobar=false;
    render();
  };
  const btnQuitarSinAprobar = document.getElementById('btnQuitarFiltroSinAprobar'); if(btnQuitarSinAprobar) btnQuitarSinAprobar.onclick = () => { filtroVSoloSinAprobar=false; render(); };
  document.querySelectorAll('[data-ver-cobranza]').forEach(b=> b.onclick = () => {
    filtroCobranzaTexto = b.dataset.verCobranza;
    tab = 'cobranzas';
    render();
  });
}

