// ================= CLIENTES DE ALTO VALOR =================
// Ranking de clientes por la comisión FG que realmente cobraste (pagos de Alta / cobros registrados),
// mostrada siempre en soles y dólares por separado. Solo para ordenar y clasificar se usa el tipo de cambio.
// Clasificados A / B / C con la regla 80/20: A = los que suman el primer 50% de tu comisión, B = hasta el 80%, C = el resto.
let filtroAVPeriodo = '12m', filtroAVCategoria = 'todas', filtroAVBusqueda = '';
const PERIODOS_AV = { '12m':'Últimos 12 meses', 'anio':'Este año', 'todo':'Todo el historial' };
function rangoPeriodoAV(periodo){
  const hoy = todayISO();
  if(periodo==='anio') return { desde: hoy.slice(0,4)+'-01-01', hasta: hoy };
  if(periodo==='todo') return { desde: '0000-01-01', hasta: '9999-12-31' };
  const d = new Date(); d.setFullYear(d.getFullYear()-1);
  return { desde: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`, hasta: hoy };
}
// Comisión FG cobrada por una venta dentro del periodo, en soles y en dólares
function cobradoVentaEnPeriodo(v, desde, hasta){
  const r = { PEN:0, USD:0, ultimo:'' };
  const pagos = pagosDe(v);
  if(pagos.length){
    pagos.forEach(p=>{
      const f = p.fecha||'';
      if(f>=desde && f<=hasta){ r[(p.moneda||v.moneda)==='USD'?'USD':'PEN'] += Number(p.monto)||0; }
      if((Number(p.monto)||0)>0 && f>r.ultimo) r.ultimo = f;
    });
  } else if(estadoCobro(v)==='cobrado'){
    const f = v.fechaCobroFG || v.fechaVenta || '';
    if(f>=desde && f<=hasta) r[v.moneda==='USD'?'USD':'PEN'] += comisionFG(v);
    r.ultimo = f;
  }
  return r;
}
function polizaVigente(v, hoy){
  if(v.vigenciaFin) return v.vigenciaFin >= hoy;
  if(!v.fechaVenta) return false;
  return daysUntil(v.fechaVenta) > -365; // sin fin de vigencia: se asume anual
}
// Umbral de «Clientes de alto valor»: suma de primas vigentes del cliente en US$ (soles al tipo de cambio del CRM). Se cambia en la misma pantalla.
const UMBRAL_ALTO_VALOR_DEFAULT = 1000;
function umbralAltoValorUSD(){
  const u = state.umbralAltoValorUSD;
  const n = Number(u);
  return (u===undefined || u===null || u==='' || !isFinite(n) || n<0) ? UMBRAL_ALTO_VALOR_DEFAULT : n;
}
function rankingClientesValor(periodo){
  const { desde, hasta } = rangoPeriodoAV(periodo);
  const hoy = todayISO();
  const tc = Number(state.tipoCambio)||3.75;
  const umbral = umbralAltoValorUSD();
  const porCliente = {};
  misVentas(state.ventas).filter(v=> ventaActiva(v) && v.clienteId).forEach(v=>{
    const a = porCliente[v.clienteId] = porCliente[v.clienteId] || { clienteId: v.clienteId, PEN:0, USD:0, ventas:[], ultimo:'' };
    const c = cobradoVentaEnPeriodo(v, desde, hasta);
    a.PEN += c.PEN; a.USD += c.USD; a.ventas.push(v);
    if(c.ultimo > a.ultimo) a.ultimo = c.ultimo;
  });
  let filas = Object.values(porCliente).map(a=>{
    const cli = state.clientes.find(c=>c.id===a.clienteId) || { nombre:'—' };
    const activas = a.ventas.filter(v=> polizaVigente(v, hoy));
    const productos = Array.from(new Set(activas.map(v=>v.tipoProducto)));
    const todosProductos = new Set(a.ventas.map(v=>v.tipoProducto));
    const aseguradoras = Array.from(new Set(activas.map(v=>(v.aseguradora||'').replace(/\s+(Seguros|Security|Perú|Peru)\b/gi,'').trim()).filter(Boolean)));
    const proximos = activas.map(v=>v.vigenciaFin).filter(Boolean).sort();
    const proximo = proximos[0] || '';
    const alertas = [];
    if(proximo){ const d = daysUntil(proximo); if(d<=60) alertas.push({ tipo:'gold', txt:`Renueva en ${d} día(s)`, tip:`Una póliza vence el ${fmtDate(proximo)}` }); }
    // pólizas vencidas en los últimos 90 días sin otra vigente del mismo producto
    const vencidas = a.ventas.filter(v=> v.vigenciaFin && v.vigenciaFin < hoy && daysUntil(v.vigenciaFin) >= -90 && !activas.some(x=>x.tipoProducto===v.tipoProducto));
    if(vencidas.length) alertas.push({ tipo:'red', txt:'⚠ Póliza vencida', tip:`Vencida sin renovar: ${vencidas.map(v=>prodLabel(v.tipoProducto)+' '+fmtDate(v.vigenciaFin)).join(', ')}` });
    // solo para pólizas que pagan comisión todos los meses (SCTR, Vida Ley, EPS, desgravamen…); el SOAT y el vehicular pagan una vez al año
    const RECURRENTES = ['sctr_salud','sctr_pension','vida_ley','eps','salud','desgravamen'];
    const ultimoRecurrente = a.ventas.filter(v=> RECURRENTES.includes(v.tipoProducto)).reduce((u,v)=>{ const c = cobradoVentaEnPeriodo(v,'0000-01-01','9999-12-31'); return c.ultimo>u ? c.ultimo : u; }, '');
    if(ultimoRecurrente && daysUntil(ultimoRecurrente) < -120 && activas.some(v=> RECURRENTES.includes(v.tipoProducto))) alertas.push({ tipo:'red', txt:`Sin comisión hace ${-daysUntil(ultimoRecurrente)} días`, tip:'Tiene SCTR / Vida Ley u otra póliza mensual vigente pero no llega comisión: revisa con Alta' });
    // oportunidades de venta cruzada
    const oportunidades = [];
    const tieneSCTR = todosProductos.has('sctr_salud') || todosProductos.has('sctr_pension');
    if(tieneSCTR && !todosProductos.has('vida_ley')) oportunidades.push('Vida Ley');
    if(todosProductos.has('vida_ley') && !tieneSCTR) oportunidades.push('SCTR');
    if(todosProductos.has('seguros_vehiculares') && !todosProductos.has('soat')) oportunidades.push('SOAT');
    if((cli.tipoDocumento==='RUC' || String(cli.documento||'').length===11) && todosProductos.has('seguros_vehiculares') && !tieneSCTR) oportunidades.push('SCTR');
    const primaUSD = activas.reduce((s,v)=> s + mesaPrimaUSD(v), 0);
    return { cli, PEN: a.PEN, USD: a.USD, total: a.PEN + a.USD*tc, primaUSD, activas: activas.length, productos, aseguradoras, ultimo: a.ultimo, proximo, alertas, oportunidades: Array.from(new Set(oportunidades)) };
  }).filter(f=> f.primaUSD >= umbral && f.primaUSD > 0.005);
  // Entran solos: cada venta vigente se suma a su cliente, sin cargas manuales. Orden y categoría por primas vigentes.
  filas.sort((x,y)=> y.primaUSD - x.primaUSD);
  const totalPrima = filas.reduce((s,f)=>s+f.primaUSD,0);
  const total = filas.reduce((s,f)=>s+f.total,0);
  let acum = 0;
  filas.forEach((f,i)=>{
    const antes = acum;
    acum += f.primaUSD;
    f.rank = i+1; f.pct = totalPrima ? f.primaUSD/totalPrima : 0; f.pctAcum = totalPrima ? acum/totalPrima : 0;
    f.cat = (antes/totalPrima) < 0.5 ? 'A' : (antes/totalPrima) < 0.8 ? 'B' : 'C';
  });
  return { filas, total, totalPrima, umbral, desde, hasta, tc };
}
function viewAltoValor(){
  const { filas, totalPrima, umbral, tc } = rankingClientesValor(filtroAVPeriodo);
  const resumenCat = cat=>{ const fs = filas.filter(f=>f.cat===cat); return { n: fs.length, prima: fs.reduce((s,f)=>s+f.primaUSD,0), PEN: fs.reduce((s,f)=>s+f.PEN,0), USD: fs.reduce((s,f)=>s+f.USD,0) }; };
  const totPEN = filas.reduce((s,f)=>s+f.PEN,0), totUSD = filas.reduce((s,f)=>s+f.USD,0);
  const dual = (PEN, USD)=> `<div class="num">${fmtUSD(USD)}</div><div class="num">${fmtMoney(PEN)}</div>`;
  const A = resumenCat('A'), B = resumenCat('B'), C = resumenCat('C');
  const conAlertas = filas.filter(f=> (f.cat==='A'||f.cat==='B') && f.alertas.length).length;
  const q = filtroAVBusqueda.trim().toUpperCase();
  const visibles = filas.filter(f=> (filtroAVCategoria==='todas' || f.cat===filtroAVCategoria || (filtroAVCategoria==='alertas' && (f.cat==='A'||f.cat==='B') && f.alertas.length)) && (!q || (f.cli.nombre||'').toUpperCase().includes(q)));
  const pillCat = c=> c==='A' ? '<span class="pill pill-gold" title="Suman el primer 50% de las primas de esta lista">A</span>' : c==='B' ? '<span class="pill pill-green" title="Junto con los A suman el 80% de las primas de esta lista">B</span>' : '<span class="pill pill-gray">C</span>';
  const pct = x=> (x*100).toFixed(1)+'%';
  const tarjeta = (titulo, r, color, nota)=> `<div class="card" style="border-top:4px solid ${color};"><div class="hint" style="font-weight:600;">${titulo}</div><div style="font-size:24px;font-weight:700;margin:4px 0;">${r.n} <span style="font-size:13px;font-weight:500;">cliente(s)</span></div><div class="num">${fmtUSD(r.prima)} en primas vigentes</div><div class="hint">${totalPrima?pct(r.prima/totalPrima):'0%'} de las primas de esta lista</div><div class="hint" style="margin-top:4px;">${nota}</div></div>`;
  return `
    <div class="page-head"><div><h1>⭐ Clientes de alto valor</h1><p>Solo clientes cuyas pólizas vigentes suman <b>${fmtUSD(umbral)} o más de prima</b>. Se actualiza solo: cuando registras una venta y el cliente llega a ese monto, aparece aquí; cuando sus pólizas vencen y baja del monto, sale.</p></div>${puedeDescargar() ? '<button class="btn" id="btnExportAV">Exportar a Excel</button>' : ''}</div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px;margin-bottom:14px;">
      ${tarjeta('Categoría A — los más grandes', A, '#B8823D', 'Cuídalos: llamada o visita en cada renovación.')}
      ${tarjeta('Categoría B — muy importantes', B, '#2E7D5B', 'Con los A suman el 80% de las primas.')}
      ${tarjeta('Categoría C — resto de alto valor', C, '#9AA5A0', 'También pasan el monto mínimo: atiéndelos en cada renovación.')}
      <div class="card" style="border-top:4px solid #B8483A;"><div class="hint" style="font-weight:600;">Comisión cobrada de estos clientes · ${PERIODOS_AV[filtroAVPeriodo]}</div><div style="font-size:17px;font-weight:700;margin:4px 0;">${dual(totPEN, totUSD)}</div><div>${filas.length} cliente(s) de alto valor · ${fmtUSD(totalPrima)} en primas</div><div class="hint" style="margin-top:4px;">${conAlertas ? `<a href="#" id="avVerAlertas" style="color:#B8483A;font-weight:600;">${conAlertas} cliente(s) A/B con alertas →</a>` : 'Sin alertas en tus clientes A y B.'}</div></div>
    </div>
    <div style="display:flex;gap:8px;align-items:center;margin-bottom:12px;flex-wrap:wrap;">
      ${Object.entries(PERIODOS_AV).map(([k,l])=>`<button class="btn ${filtroAVPeriodo===k?'btn-primary':'btn-ghost'} btn-sm" data-av-periodo="${k}">${l}</button>`).join('')}
      <select id="avCategoria" style="margin-left:8px;">
        <option value="todas" ${filtroAVCategoria==='todas'?'selected':''}>Todas las categorías</option>
        <option value="A" ${filtroAVCategoria==='A'?'selected':''}>Solo A</option>
        <option value="B" ${filtroAVCategoria==='B'?'selected':''}>Solo B</option>
        <option value="C" ${filtroAVCategoria==='C'?'selected':''}>Solo C</option>
        <option value="alertas" ${filtroAVCategoria==='alertas'?'selected':''}>A y B con alertas</option>
      </select>
      <input type="text" id="avBuscar" placeholder="Buscar cliente…" value="${filtroAVBusqueda.replace(/"/g,'&quot;')}" style="min-width:200px;">
      <label class="hint" style="margin-left:auto;display:flex;align-items:center;gap:6px;" title="Suma de primas de las pólizas vigentes del cliente. Las pólizas en soles se pasan a dólares con el tipo de cambio del CRM.">Monto mínimo US$ <input type="number" id="avUmbral" min="0" step="100" value="${umbral}" style="width:100px;"> <button class="btn btn-sm btn-ghost" id="avUmbralGuardar">Guardar</button></label>
    </div>
    <div class="card" style="padding:0;overflow:auto;">
      <table>
        <thead><tr><th>#</th><th>Cliente</th><th>Cat.</th><th style="text-align:right;" title="Suma de primas de sus pólizas vigentes (soles pasados a dólares)">Primas vigentes US$</th><th style="text-align:right;">Comisión cobrada US$</th><th style="text-align:right;">Comisión cobrada S/</th><th style="text-align:right;" title="Porcentaje de las primas de esta lista y, debajo, el acumulado">% de primas</th><th title="Pólizas vigentes">Vigentes</th><th>Productos</th><th>Última comisión</th><th>Próx. vencimiento</th><th style="min-width:190px;">Alertas y oportunidades</th></tr></thead>
        <tbody>${visibles.length ? visibles.map(f=>`<tr>
          <td class="num">${f.rank}</td>
          <td style="min-width:220px;">${f.cli.id?`<a href="#" data-ficha-cliente="${f.cli.id}" style="color:var(--primary);font-weight:600;">${f.cli.nombre}</a>`:f.cli.nombre}<div class="hint">${[f.cli.celular1||f.cli.telefono||'', f.aseguradoras.join(', ')].filter(Boolean).join(' · ')}</div></td>
          <td>${pillCat(f.cat)}</td>
          <td class="num" style="text-align:right;font-weight:700;">${fmtUSD(f.primaUSD)}</td>
          <td class="num" style="text-align:right;font-weight:600;">${f.USD>0.005?fmtUSD(f.USD):'—'}</td>
          <td class="num" style="text-align:right;font-weight:600;">${f.PEN>0.005?fmtMoney(f.PEN):'—'}</td>
          <td class="num" style="text-align:right;">${pct(f.pct)}<div class="hint">acum. ${pct(f.pctAcum)}</div></td>
          <td class="num" style="text-align:center;">${f.activas}</td>
          <td style="font-size:12px;">${f.productos.map(prodLabel).join(', ')||'—'}</td>
          <td>${f.ultimo?fmtDate(f.ultimo):'—'}</td>
          <td>${f.proximo?fmtDate(f.proximo):'—'}</td>
          <td style="line-height:1.9;">${f.alertas.map(a=>`<span class="pill pill-${a.tipo}" title="${a.tip.replace(/"/g,'&quot;')}">${a.txt}</span>`).join(' ')} ${f.oportunidades.map(o=>`<span class="pill pill-gray" title="No tiene ${o}: oportunidad de venta cruzada">💡 Ofrecer ${o}</span>`).join(' ')}</td>
        </tr>`).join('') : `<tr class="empty-row"><td colspan="12">Ningún cliente suma ${fmtUSD(umbral)} o más en primas vigentes.</td></tr>`}</tbody>
      </table>
    </div>
    <div class="hint" style="margin-top:8px;">Quién entra: se suman las primas (prima total o, si falta, prima neta) de las pólizas vigentes de cada cliente; las pólizas en soles se pasan a dólares al tipo de cambio del CRM (S/ ${tc}). Entra quien llega a ${fmtUSD(umbral)}. Las anuladas no cuentan. Se ordena de mayor a menor prima: <b>A</b> son los primeros que juntos suman el 50% de las primas de esta lista; <b>B</b>, los siguientes hasta el 80%; <b>C</b>, el resto. El periodo de arriba solo cambia las columnas de comisión cobrada. Todos ellos llevan ⭐ en la Bitácora 360. Las alertas avisan renovaciones en los próximos 60 días, pólizas vencidas sin renovar y clientes con pólizas vigentes de los que no llega comisión hace más de 4 meses.</div>`;
}
function wireAltoValor(){
  document.querySelectorAll('[data-av-periodo]').forEach(b=> b.onclick = ()=>{ filtroAVPeriodo = b.dataset.avPeriodo; render(); });
  const sel = document.getElementById('avCategoria'); if(sel) sel.onchange = ()=>{ filtroAVCategoria = sel.value; render(); };
  const um = document.getElementById('avUmbral'), umG = document.getElementById('avUmbralGuardar');
  if(um && umG){
    const guardarUmbral = ()=>{ const n = Number(um.value); if(um.value==='' || !isFinite(n) || n<0){ alert('Escribe un monto válido en dólares.'); return; } state.umbralAltoValorUSD = n; save(); render(); };
    umG.onclick = guardarUmbral; um.onkeydown = (e)=>{ if(e.key==='Enter') guardarUmbral(); };
  }
  const va = document.getElementById('avVerAlertas'); if(va) va.onclick = (e)=>{ e.preventDefault(); filtroAVCategoria = 'alertas'; render(); };
  const bus = document.getElementById('avBuscar');
  if(bus){ bus.oninput = ()=>{ filtroAVBusqueda = bus.value; clearTimeout(wireAltoValor._t); wireAltoValor._t = setTimeout(()=>{ render(); const b2 = document.getElementById('avBuscar'); if(b2){ b2.focus(); b2.setSelectionRange(b2.value.length, b2.value.length); } }, 250); }; }
  document.querySelectorAll('#main-view [data-ficha-cliente]').forEach(a=> a.onclick = (e)=>{ e.preventDefault(); fichaClienteId = a.dataset.fichaCliente; tab = 'clientes'; render(); });
  const ex = document.getElementById('btnExportAV');
  if(ex) ex.onclick = ()=>{
    const { filas } = rankingClientesValor(filtroAVPeriodo);
    exportExcel(`clientes_alto_valor_${filtroAVPeriodo}_${todayISO()}.xlsx`,
      ['#','Cliente','Documento','Celular','Categoría','Primas vigentes US$','Comisión cobrada US$','Comisión cobrada S/','% de primas','% acumulado','Pólizas vigentes','Productos vigentes','Aseguradoras','Última comisión','Próximo vencimiento','Alertas','Oportunidades'],
      filas.map(f=>[f.rank, f.cli.nombre, f.cli.documento||'', f.cli.celular1||f.cli.telefono||'', f.cat, Math.round(f.primaUSD*100)/100, Math.round(f.USD*100)/100, Math.round(f.PEN*100)/100, Math.round(f.pct*1000)/10, Math.round(f.pctAcum*1000)/10, f.activas, f.productos.map(prodLabel).join(', '), f.aseguradoras.join(', '), f.ultimo||'', f.proximo||'', f.alertas.map(a=>a.txt).join(' | '), f.oportunidades.map(o=>'Ofrecer '+o).join(' | ')]));
  };
}


// ================= NIVEL DEL CLIENTE (💎 🥇 🥈 🥉 ⚪) =================
// Según lo que Alta le pagó a FG por ese cliente (pagos de comisión registrados en las ventas).
// Nivel = la comisión más alta que el cliente dejó en UN mes de los últimos 12 meses, en US$.
// Soles y dólares se guardan por separado; solo para comparar con los límites, los soles se pasan a dólares al tipo de cambio del CRM.
// ⭐ = paga casi todos los meses (cobros en 6 meses distintos o más: SCTR, Vida Ley…).
// No guarda nada: se calcula cada vez con los datos al día.
const NIVELES_CLIENTE = [
  { id:'diamante', icono:'💎', nombre:'Diamante', min:400, rango:'más de US$ 400 al mes', color:'#D9F4FB', borde:'#5BB8CF' },
  { id:'oro',      icono:'🥇', nombre:'Oro',      min:300, rango:'US$ 300 a 400 al mes',  color:'#FFF1C2', borde:'#C99A1E' },
  { id:'plata',    icono:'🥈', nombre:'Plata',    min:150, rango:'US$ 150 a 300 al mes',  color:'#ECEDEE', borde:'#8D9399' },
  { id:'bronce',   icono:'🥉', nombre:'Bronce',   min:100, rango:'US$ 100 a 150 al mes',  color:'#F8DCC8', borde:'#B87245' },
  { id:'menos',    icono:'⚪', nombre:'Menos de 100', min:-Infinity, rango:'US$ 100 o menos al mes', color:'', borde:'' },
];
const MESES_RECURRENTE = 6;
function nivelPorMonto(usd){ return NIVELES_CLIENTE.find(n=> usd > n.min) || NIVELES_CLIENTE[NIVELES_CLIENTE.length-1]; }
function verNivelesCliente(){ return !esAsesorSesion(); } // el asesor no ve lo que cobra FG
let _nivelesCache = { clave:null, datos:null };
function nivelesClientes(){
  const hoy = todayISO();
  const tc = Number(state.tipoCambio)||3.75;
  const clave = [state.ventas.length, state.ventas.reduce((s,v)=> s + pagosDe(v).length, 0), hoy, tc, state.ventas.reduce((s,v)=> s + (Number(v.comisionTotal)||0), 0).toFixed(2)].join('|');
  if(_nivelesCache.clave===clave) return _nivelesCache.datos;
  const { desde } = rangoPeriodoAV('12m');
  const porCliente = {};
  const sumar = (cid, fecha, moneda, monto)=>{
    if(!cid || !fecha || fecha<desde || fecha>hoy || !monto) return;
    const a = porCliente[cid] = porCliente[cid] || { meses:{}, PEN:0, USD:0 };
    const m = a.meses[fecha.slice(0,7)] = a.meses[fecha.slice(0,7)] || { PEN:0, USD:0 };
    const k = moneda==='USD' ? 'USD' : 'PEN';
    m[k] += monto; a[k] += monto;
  };
  state.ventas.filter(v=> ventaActiva(v) && v.clienteId).forEach(v=>{
    const pagos = pagosDe(v);
    if(pagos.length) pagos.forEach(p=> sumar(v.clienteId, p.fecha||'', p.moneda||v.moneda, Number(p.monto)||0));
    else if(estadoCobro(v)==='cobrado') sumar(v.clienteId, v.fechaCobroFG || v.fechaVenta || '', v.moneda, comisionFG(v));
  });
  const datos = {};
  Object.entries(porCliente).forEach(([cid, a])=>{
    let mesAlto = '', alto = 0, conPago = 0;
    Object.entries(a.meses).forEach(([mes, m])=>{
      const usd = m.USD + m.PEN/tc;
      if(usd > 0.005) conPago++;
      if(usd > alto){ alto = usd; mesAlto = mes; }
    });
    const n = nivelPorMonto(alto);
    datos[cid] = { nivel:n.id, info:n, mesAlto, altoUSD:alto, altoMes: mesAlto ? a.meses[mesAlto] : { PEN:0, USD:0 }, PEN:a.PEN, USD:a.USD, mesesConPago:conPago, recurrente: conPago >= MESES_RECURRENTE };
  });
  _nivelesCache = { clave, datos };
  return datos;
}
function nivelCliente(cid){
  return nivelesClientes()[cid] || { nivel:'menos', info: NIVELES_CLIENTE[NIVELES_CLIENTE.length-1], mesAlto:'', altoUSD:0, altoMes:{PEN:0,USD:0}, PEN:0, USD:0, mesesConPago:0, recurrente:false };
}
function nombreMesCorto(ym){ const M=['ene','feb','mar','abr','may','jun','jul','ago','set','oct','nov','dic']; return ym ? M[Number(ym.slice(5,7))-1]+' '+ym.slice(0,4) : ''; }
// Etiqueta corta para listas. En «Menos de 100» no se muestra nada (salvo ⭐) para no llenar la lista.
function pillNivelCliente(cid, opciones){
  if(!verNivelesCliente()) return '';
  const d = nivelCliente(cid), n = d.info, siempre = opciones && opciones.siempre;
  const detalle = d.mesAlto ? `Su mejor mes fue ${nombreMesCorto(d.mesAlto)}: ${[d.altoMes.USD>0.005?fmtUSD(d.altoMes.USD):'', d.altoMes.PEN>0.005?fmtMoney(d.altoMes.PEN):''].filter(Boolean).join(' + ')}` : 'Sin comisión cobrada en los últimos 12 meses';
  const pill = (n.id!=='menos' || siempre) ? `<span class="pill" style="background:${n.color||'#F1F2F2'};border:1px solid ${n.borde||'var(--border)'};color:#2B2B2B;white-space:nowrap;" title="${escHTML(`Nivel ${n.nombre} (${n.rango}). ${detalle}.`)}">${n.icono} ${n.nombre}</span>` : '';
  const estrella = d.recurrente ? ` <span class="pill pill-green" style="white-space:nowrap;" title="${escHTML(`Paga comisión casi todos los meses: cobros en ${d.mesesConPago} de los últimos 12 meses`)}">⭐ Paga cada mes</span>` : '';
  return pill + estrella;
}
// Lista desplegable para filtrar por nivel (la usan Clientes, Vigencias y renovaciones, Mesa de renovaciones y Cobranzas)
function selectNivelCliente(id, valor){
  if(!verNivelesCliente()) return '';
  return `<select id="${id}" title="Nivel según la comisión más alta que el cliente te dejó en un mes (últimos 12 meses)">
    <option value="todos" ${valor==='todos'?'selected':''}>Todos los niveles</option>
    <option value="alto" ${valor==='alto'?'selected':''}>💎🥇🥈🥉 Solo alto valor (más de US$ 100)</option>
    ${NIVELES_CLIENTE.map(n=>`<option value="${n.id}" ${valor===n.id?'selected':''}>${n.icono} ${n.nombre} (${n.rango})</option>`).join('')}
    <option value="recurrente" ${valor==='recurrente'?'selected':''}>⭐ Pagan cada mes</option>
  </select>`;
}
function clientePasaNivel(cid, valor){
  if(!valor || valor==='todos' || !verNivelesCliente()) return true;
  const d = nivelCliente(cid);
  if(valor==='alto') return d.nivel!=='menos';
  if(valor==='recurrente') return d.recurrente;
  return d.nivel===valor;
}
// Tarjeta para la ficha del cliente
function tarjetaNivelCliente(cid){
  const d = nivelCliente(cid), n = d.info;
  const mejor = d.mesAlto ? [d.altoMes.USD>0.005?fmtUSD(d.altoMes.USD):'', d.altoMes.PEN>0.005?fmtMoney(d.altoMes.PEN):''].filter(Boolean).join(' + ') : '';
  const total = [d.USD>0.005?fmtUSD(d.USD):'', d.PEN>0.005?fmtMoney(d.PEN):''].filter(Boolean).join(' + ');
  return `<div class="card" style="${n.borde?`border-top:4px solid ${n.borde};background:${n.color};`:''}">
    <div class="label">Nivel del cliente</div>
    <div style="font-size:20px;font-weight:700;margin-top:4px;">${n.icono} ${n.nombre}</div>
    <div class="hint">${n.rango}</div>
    <div class="hint" style="margin-top:6px;">${d.mesAlto ? `Mejor mes: <b>${nombreMesCorto(d.mesAlto)}</b> · ${mejor}` : 'Sin comisión cobrada en los últimos 12 meses'}</div>
    ${total ? `<div class="hint">Cobrado en 12 meses: ${total}</div>` : ''}
    ${d.recurrente ? `<div style="margin-top:6px;"><span class="pill pill-green">⭐ Paga cada mes</span> <span class="hint">${d.mesesConPago} de 12 meses</span></div>` : ''}
  </div>`;
}
