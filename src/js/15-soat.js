// ================= SOAT Y BENEFICIOS =================
// Fecha + n años en formato AAAA-MM-DD
function sumarAniosISO(iso, n){ if(!iso) return ''; const d = new Date(iso+'T00:00:00'); if(isNaN(d)) return ''; d.setFullYear(d.getFullYear()+n); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
// Todos los SOAT de la cartera. Si un SOAT no tiene fin de vigencia registrado se asume 1 año desde su inicio (o la fecha de venta).
function todosLosSoat(){
  const directos = misVentas(state.ventas).filter(v=> ventaActiva(v) && v.tipoProducto==='soat' && (v.vigenciaFin || v.vigenciaInicio || v.fechaVenta))
    .map(v=>{
      const fin = v.vigenciaFin || sumarAniosISO(v.vigenciaInicio || v.fechaVenta, 1);
      return { clienteId:v.clienteId, vigenciaFin:fin, vigenciaInicio: v.vigenciaInicio || (v.vigenciaFin ? sumarAniosISO(v.vigenciaFin,-1) : v.fechaVenta), estimado: !v.vigenciaFin, aseguradora:v.aseguradora, numeroPoliza:v.numeroPoliza, placa:(v.vehPlaca||'').toUpperCase(), ventaId:v.id, fechaVenta:v.fechaVenta, origen:'SOAT (venta directa)' };
    });
  const enVehicular = misVentas(state.ventas).filter(v=> ventaActiva(v) && v.tipoProducto==='seguros_vehiculares' && v.tieneSoat && v.soatVigenciaFin)
    .map(v=> ({ clienteId:v.clienteId, vigenciaFin:v.soatVigenciaFin, vigenciaInicio: sumarAniosISO(v.soatVigenciaFin,-1), estimado:false, aseguradora:v.soatAseguradora||v.aseguradora, numeroPoliza:v.numeroPoliza, placa:(v.vehPlaca||'').toUpperCase(), ventaId:v.id, fechaVenta:v.fechaVenta, origen:'SOAT (dentro de póliza vehicular)' }));
  const lista = [...directos, ...enVehicular];
  // Un SOAT vencido cuenta como renovado si el mismo cliente tiene otro SOAT vigente que empezó cerca de esa fecha (±60 días)
  const vigentes = lista.filter(s=> daysUntil(s.vigenciaFin)>=0);
  const usados = new Set();
  lista.filter(s=> daysUntil(s.vigenciaFin)<0).sort((a,b)=> b.vigenciaFin.localeCompare(a.vigenciaFin)).forEach(s=>{
    const r = vigentes.find(a=> a.clienteId===s.clienteId && !usados.has(a) && a.vigenciaInicio && Math.abs((new Date(a.vigenciaInicio) - new Date(s.vigenciaFin))/86400000) <= 60);
    if(r){ usados.add(r); s.renovado = true; }
  });
  return lista;
}
let filtroSoatVista = 'vencimientos', filtroSoatAnio = 'todos', filtroSoatTexto = '';
// Última lista de SOAT mostrada en pantalla (con filtros aplicados), para la descarga en Excel
let soatListaActual = [];
const normSoat = t => String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function viewSoat(){
  if(!puedeVerFinanzasFG() && filtroSoatVista==='rentabilidad') filtroSoatVista = 'vencimientos';
  const soatTodos = todosLosSoat();
  const en30 = soatTodos.filter(s=> daysUntil(s.vigenciaFin)>=0 && daysUntil(s.vigenciaFin)<=30);
  const en7 = soatTodos.filter(s=> daysUntil(s.vigenciaFin)>=0 && daysUntil(s.vigenciaFin)<=7);
  const vencidos = soatTodos.filter(s=> daysUntil(s.vigenciaFin)<0);
  const activosSoat = soatTodos.filter(s=> daysUntil(s.vigenciaFin)>=0);
  const vencidosSinRenovar = vencidos.filter(s=> !s.renovado && daysUntil(s.vigenciaFin) >= -365);
  const renovadosCount = vencidos.filter(s=> s.renovado).length;
  const activosPorAseg = {};
  activosSoat.forEach(s=>{ const k = (s.aseguradora||'Sin aseguradora').replace(/\s+(Seguros|Security|Perú|Peru)\b/gi,'').trim(); activosPorAseg[k] = (activosPorAseg[k]||0)+1; });
  const anioActualSoat = todayISO().slice(0,4);
  const vendidosAnio = soatTodos.filter(s=> (s.fechaVenta||'').slice(0,4)===anioActualSoat).length;
  const clientesConSoat = new Set(activosSoat.map(s=>s.clienteId)).size;
  const estimados = activosSoat.filter(s=> s.estimado).length;
  const listaVencimientos = [...soatTodos.filter(s=>daysUntil(s.vigenciaFin)>=0)].sort((a,b)=>daysUntil(a.vigenciaFin)-daysUntil(b.vigenciaFin)).concat(vencidos.sort((a,b)=>daysUntil(b.vigenciaFin)-daysUntil(a.vigenciaFin)));

  const gratis = [];
  misVentas(state.ventas).filter(v=>ventaActiva(v)).forEach(v=>{
    (v.beneficios||[]).forEach(b=> gratis.push({ v, b }));
  });
  const añosDisponibles = Array.from(new Set([String(new Date().getFullYear()), ...gratis.map(g=>(g.v.fechaVenta||'').slice(0,4)).filter(Boolean)])).sort((a,b)=>b.localeCompare(a));
  const gratisAnio = filtroSoatAnio==='todos' ? gratis : gratis.filter(g=>(g.v.fechaVenta||'').slice(0,4)===filtroSoatAnio);
  const totalInvertidoPEN = gratisAnio.filter(g=>g.b.moneda!=='USD').reduce((s,g)=>s+(Number(g.b.monto)||0),0);
  const totalInvertidoUSD = gratisAnio.filter(g=>g.b.moneda==='USD').reduce((s,g)=>s+(Number(g.b.monto)||0),0);
  const esteMesGratis = gratis.filter(g=>(g.v.fechaVenta||'').slice(0,7)===todayISO().slice(0,7));
  const esteMesGratisTotalPEN = esteMesGratis.reduce((s,g)=> s + fmtMonedaANumeroPEN(g.b.monto||0, g.b.moneda), 0);
  const presupuestoBeneficios = state.presupuestoBeneficiosMensual || 500;
  const pctPresupuesto = presupuestoBeneficios>0 ? Math.round((esteMesGratisTotalPEN/presupuestoBeneficios)*100) : 0;
  const presupuestoSuperado = esteMesGratisTotalPEN > presupuestoBeneficios;

  // ---- Rentabilidad del SOAT de regalo ----
  const soatRegalo = misVentas(state.ventas).filter(v=> ventaSeguroActiva(v) && v.tipoProducto==='soat' && v.quienPagoPrima==='fg_regalo');
  const soatRegaloAnio = filtroSoatAnio==='todos' ? soatRegalo : soatRegalo.filter(v=>(v.fechaVenta||'').slice(0,4)===filtroSoatAnio);
  const comisionRecibidaPEN = soatRegaloAnio.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+comisionFG(v),0);
  const comisionRecibidaUSD = soatRegaloAnio.filter(v=>v.moneda==='USD').reduce((s,v)=>s+comisionFG(v),0);
  const costoPrimaPEN = soatRegaloAnio.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+(Number(v.primaBruta)||0),0);
  const costoPrimaUSD = soatRegaloAnio.filter(v=>v.moneda==='USD').reduce((s,v)=>s+(Number(v.primaBruta)||0),0);
  const netoPEN = comisionRecibidaPEN - costoPrimaPEN;
  const netoUSD = comisionRecibidaUSD - costoPrimaUSD;

  return `
    <div class="page-head"><div><h1>SOAT y Beneficios</h1><p>Vencimientos de SOAT (de todos tus clientes vehiculares) y control de beneficios gratuitos entregados.</p></div></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:16px;margin-bottom:10px;">
      <div class="card stat-card" style="background:#1F4B41;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">SOAT activos (vigentes)</div>
        <div class="value num" style="color:#fff;">${activosSoat.length}</div>
        <div style="font-size:11.5px;color:rgba(255,255,255,0.85);">${clientesConSoat} cliente(s) · ${soatTodos.length} registrados en total</div>
      </div>
      <div class="card stat-card" style="background:#B8823D;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Por vencer en 30 días</div>
        <div class="value num" style="color:#fff;">${en30.length}</div>
      </div>
      <div class="card stat-card" style="background:#B8483A;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Por vencer en 7 días</div>
        <div class="value num" style="color:#fff;">${en7.length}</div>
      </div>
      <div class="card stat-card" style="background:#7A4B42;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Vencidos sin renovar (último año)</div>
        <div class="value num" style="color:#fff;">${vencidosSinRenovar.length}</div>
        <div style="font-size:11.5px;color:rgba(255,255,255,0.85);">${renovadosCount} vencido(s) ya renovado(s)</div>
      </div>
    </div>
    <div class="card" style="padding:10px 16px;margin-bottom:16px;font-size:12.5px;display:flex;gap:18px;flex-wrap:wrap;align-items:center;">
      <span><b>Activos por aseguradora:</b> ${Object.entries(activosPorAseg).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`${k} <b class="num">${n}</b>`).join(' · ') || '—'}</span>
      <span><b>Vendidos en ${anioActualSoat}:</b> <span class="num">${vendidosAnio}</span></span>
      ${estimados ? `<span class="hint" title="Estos SOAT no tienen fecha de fin registrada: se asume 1 año desde su inicio o fecha de venta">${estimados} con vencimiento estimado (1 año desde la venta)</span>` : ''}
    </div>
    <div class="toolbar">
      <select id="fSoatVista">
        <option value="vencimientos" ${filtroSoatVista==='vencimientos'?'selected':''}>Vencimientos de SOAT (todos)</option>
        <option value="activos" ${filtroSoatVista==='activos'?'selected':''}>Solo SOAT activos</option>
        <option value="sinrenovar" ${filtroSoatVista==='sinrenovar'?'selected':''}>Vencidos sin renovar (último año)</option>
        <option value="30" ${filtroSoatVista==='30'?'selected':''}>Solo por vencer en 30 días</option>
        <option value="7" ${filtroSoatVista==='7'?'selected':''}>Solo por vencer en 7 días</option>
        <option value="beneficios" ${filtroSoatVista==='beneficios'?'selected':''}>Beneficios gratuitos entregados</option>
        ${puedeVerFinanzasFG() ? `<option value="rentabilidad" ${filtroSoatVista==='rentabilidad'?'selected':''}>Rentabilidad del SOAT de regalo</option>` : ''}
      </select>
      ${(filtroSoatVista!=='beneficios' && filtroSoatVista!=='rentabilidad') ? `<input type="text" id="fSoatTexto" placeholder="Buscar cliente, placa, póliza, celular…" value="${String(filtroSoatTexto).replace(/&/g,'&amp;').replace(/"/g,'&quot;')}" style="min-width:220px;">${puedeDescargar() ? '<button class="btn" id="btnExportSoat">Descargar Excel</button>' : ''}` : ''}
      ${(filtroSoatVista==='beneficios'||(filtroSoatVista==='rentabilidad'&&puedeVerFinanzasFG())) ? `<select id="fSoatAnio"><option value="todos" ${filtroSoatAnio==='todos'?'selected':''}>Todos los años</option>${añosDisponibles.map(a=>`<option value="${a}" ${filtroSoatAnio===a?'selected':''}>Año ${a}</option>`).join('')}</select>` : ''}
    </div>
    ${filtroSoatVista==='rentabilidad' && puedeVerFinanzasFG() ? `
    <div class="card" style="padding:16px;margin-bottom:16px;">
      <div class="panel-title" style="margin-top:0;">Rentabilidad del SOAT de regalo ${filtroSoatAnio==='todos'?'(histórico)':'— año '+filtroSoatAnio}</div>
      <div class="hint">Comisión que sí recibes de la aseguradora, menos la prima que tú cubriste por el cliente.</div>
      <div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:14px;margin-top:12px;">
        <div><div class="label">Comisión recibida</div><div class="num" style="font-size:19px;font-weight:700;">${fmtMoney(comisionRecibidaPEN)} · ${fmtUSD(comisionRecibidaUSD)}</div></div>
        <div><div class="label">Prima cubierta por FG</div><div class="num" style="font-size:19px;font-weight:700;">${fmtMoney(costoPrimaPEN)} · ${fmtUSD(costoPrimaUSD)}</div></div>
        <div><div class="label">Resultado neto</div><div class="num" style="font-size:19px;font-weight:700;color:${(netoPEN>=0&&netoUSD>=0)?'#3D6B52':'#B8483A'};">${fmtMoney(netoPEN)} · ${fmtUSD(netoUSD)}</div></div>
      </div>
      <div class="hint" style="margin-top:8px;">${soatRegaloAnio.length} SOAT de regalo en este período.</div>
    </div>
    <div class="card" style="padding:0;">
      <table>
        <thead><tr><th>Cliente</th><th>Fecha</th><th>Prima cubierta</th><th>Comisión recibida</th><th>Neto</th><th></th></tr></thead>
        <tbody>
          ${soatRegaloAnio.length===0 ? `<tr class="empty-row"><td colspan="6">No hay SOAT de regalo registrados en este período.</td></tr>` : soatRegaloAnio.slice().sort((a,b)=>(b.fechaVenta||'').localeCompare(a.fechaVenta||'')).map(v=>{
            const cli = state.clientes.find(c=>c.id===v.clienteId);
            const com = comisionFG(v);
            const costo = Number(v.primaBruta)||0;
            const neto = com - costo;
            return `<tr><td>${cli?cli.nombre:'—'}</td><td>${fmtDate(v.fechaVenta)}</td><td class="num">${fmtMonedaVal(costo, v.moneda)}</td><td class="num">${fmtMonedaVal(com, v.moneda)}</td><td class="num" style="color:${neto>=0?'#3D6B52':'#B8483A'};">${fmtMonedaVal(neto, v.moneda)}</td><td><button class="btn btn-ghost btn-sm" data-edit-venta="${v.id}">Editar</button></td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>` :
    filtroSoatVista!=='beneficios' ? (() => {
      let lista = filtroSoatVista==='30' ? en30 : filtroSoatVista==='7' ? en7 : filtroSoatVista==='activos' ? listaVencimientos.filter(s=>daysUntil(s.vigenciaFin)>=0) : filtroSoatVista==='sinrenovar' ? vencidosSinRenovar.slice().sort((a,b)=>b.vigenciaFin.localeCompare(a.vigenciaFin)) : listaVencimientos;
      const q = normSoat(filtroSoatTexto.trim());
      if(q){
        const qPlaca = q.replace(/[\s-]/g,'');
        lista = lista.filter(s=>{
          const cli = state.clientes.find(c=>c.id===s.clienteId);
          return normSoat([cli?cli.nombre:'', cli?(cli.celular1||cli.telefono||''):'', s.numeroPoliza, s.aseguradora, s.placa].join(' ')).includes(q) || (qPlaca && normSoat(s.placa||'').replace(/[\s-]/g,'').includes(qPlaca));
        });
      }
      soatListaActual = lista;
      const sinPlaca = lista.filter(s=>!s.placa).length;
      return `
    ${sinPlaca ? `<div class="hint" style="margin:0 0 8px;">${sinPlaca} SOAT de esta lista no tienen placa registrada: complétala con "Editar" (campo Placa) para que salga en la lista, el Excel y el aviso.</div>` : ''}
    <div class="card" style="padding:0;">
      <table>
        <thead><tr><th>Cliente</th><th>Placa</th><th>Celular</th><th>Origen</th><th>N° póliza</th><th>Aseguradora</th><th>Vencimiento</th><th>Estado</th><th></th></tr></thead>
        <tbody>
          ${lista.length===0 ? `<tr class="empty-row"><td colspan="9">No hay SOAT en este filtro.</td></tr>` : lista.map(s=>{
            const cli = state.clientes.find(c=>c.id===s.clienteId);
            const d = daysUntil(s.vigenciaFin);
            const pill = d<0 ? (s.renovado ? `<span class="pill pill-green" title="El cliente tiene otro SOAT vigente que empezó cerca de esta fecha">Renovado</span>` : `<span class="pill pill-red">Vencido</span>`) : d<=7 ? `<span class="pill pill-red">${d} días</span>` : d<=15 ? `<span class="pill pill-gold">${d} días</span>` : `<span class="pill pill-gray">${d} días</span>`;
            return `<tr><td>${cli?cli.nombre:'—'}</td><td>${s.placa?`<b>${s.placa.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</b>`:'<span class="hint">Sin placa</span>'}</td><td>${cli?(cli.celular1||cli.telefono||'—'):'—'}</td><td class="hint">${s.origen}</td><td>${s.numeroPoliza||'—'}</td><td>${s.aseguradora||'—'}</td><td>${fmtDate(s.vigenciaFin)}${s.estimado?' <span class="hint" title="Sin fecha de fin registrada: se asume 1 año desde la venta">(est.)</span>':''}</td><td>${pill}</td><td><button class="btn btn-ghost btn-sm" data-edit-venta="${s.ventaId}">Editar</button>${(cli&&(cli.celular1||cli.telefono))?`<button class="btn btn-sm" data-wa-soat="${s.ventaId}" data-soat-fin="${s.vigenciaFin}" style="margin-left:6px;">📲 Avisar</button>`:''}</td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
    })() : `
    <div class="card" style="padding:10px 16px;margin-bottom:10px;font-size:13px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
      🎯 Presupuesto mensual de beneficios: <input type="number" id="inputPresupuestoBeneficios" value="${presupuestoBeneficios}" min="0" style="width:80px;text-align:center;" ${esAsesorSesion()?'disabled':''}> soles.
    </div>
    <div class="card" style="padding:12px 16px;margin-bottom:16px;border:1px solid ${presupuestoSuperado?'var(--danger)':'var(--border)'};background:${presupuestoSuperado?'var(--danger-soft)':'var(--surface)'};">
      <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px;">
        <span>${presupuestoSuperado?'⚠ Ya superaste':'Uso'} el presupuesto de beneficios de este mes</span>
        <span class="num" style="font-weight:600;">${fmtMoney(esteMesGratisTotalPEN)} de ${fmtMoney(presupuestoBeneficios)} (${pctPresupuesto}%)</span>
      </div>
      <div style="height:7px;border-radius:4px;background:var(--border);overflow:hidden;">
        <div style="height:100%;width:${Math.min(100,pctPresupuesto)}%;background:${presupuestoSuperado?'var(--danger)':'var(--primary)'};"></div>
      </div>
    </div>
    <div class="card" style="padding:10px 16px;margin-bottom:16px;font-size:13px;">Beneficios entregados (${filtroSoatAnio==='todos'?'histórico':'año '+filtroSoatAnio}): <b>${gratisAnio.length}</b> (${esteMesGratis.length} este mes) — Total invertido: <b class="num">${fmtMoney(totalInvertidoPEN)} · ${fmtUSD(totalInvertidoUSD)}</b></div>
    <div class="card" style="padding:0;">
      <table>
        <thead><tr><th>Cliente</th><th>Fecha</th><th>Tipo de beneficio</th><th>Producto</th><th>Costo para FG</th><th></th></tr></thead>
        <tbody>
          ${gratisAnio.length===0 ? `<tr class="empty-row"><td colspan="6">No hay beneficios registrados en este período.</td></tr>` : gratisAnio.slice().sort((a,b)=>(b.v.fechaVenta||'').localeCompare(a.v.fechaVenta||'')).map(({v,b})=>{
            const cli = state.clientes.find(c=>c.id===v.clienteId);
            const tipo = TIPOS_BENEFICIO.find(t=>t.id===b.tipo);
            return `<tr><td>${cli?cli.nombre:'—'}</td><td>${fmtDate(v.fechaVenta)}</td><td>${tipo?tipo.label:'—'}</td><td>${prodLabel(v.tipoProducto)}</td><td class="num">${fmtMonedaVal(b.monto||0, b.moneda)}</td><td><button class="btn btn-ghost btn-sm" data-edit-venta="${v.id}">Editar</button></td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`}
  `;
}
function wireSoat(){
  const fv = document.getElementById('fSoatVista'); if(fv) fv.onchange = e=>{ filtroSoatVista=e.target.value; render(); };
  const fa = document.getElementById('fSoatAnio'); if(fa) fa.onchange = e=>{ filtroSoatAnio=e.target.value; render(); };
  const ft = document.getElementById('fSoatTexto');
  if(ft) ft.oninput = ()=>{ filtroSoatTexto = ft.value; clearTimeout(wireSoat._t); wireSoat._t = setTimeout(()=>{ render(); const f2 = document.getElementById('fSoatTexto'); if(f2){ f2.focus(); f2.setSelectionRange(f2.value.length, f2.value.length); } }, 250); };
  const btnExpSoat = document.getElementById('btnExportSoat'); if(btnExpSoat) btnExpSoat.onclick = () => {
    const headers = ['Cliente','Placa','Celular','Origen','N° póliza','Aseguradora','Vencimiento','Días','Estado'];
    const rows = soatListaActual.map(s=>{
      const cli = state.clientes.find(c=>c.id===s.clienteId);
      const d = daysUntil(s.vigenciaFin);
      const estado = d<0 ? (s.renovado ? 'Renovado' : 'Vencido') : `Vence en ${d}d`;
      return [cli?cli.nombre:'', s.placa||'', cli?(cli.celular1||cli.telefono||''):'', s.origen, s.numeroPoliza||'', s.aseguradora||'', fmtDate(s.vigenciaFin) + (s.estimado?' (est.)':''), d, estado];
    });
    exportExcel('soat-vencimientos.xlsx', headers, rows);
  };
  const inputPresup = document.getElementById('inputPresupuestoBeneficios'); if(inputPresup) inputPresup.onchange = e=>{ state.presupuestoBeneficiosMensual = parseFloat(e.target.value)||0; save(); render(); };
  document.querySelectorAll('[data-edit-venta]').forEach(b=> b.onclick = () => { editing={type:'venta', id:b.dataset.editVenta}; render(); });
  document.querySelectorAll('[data-wa-soat]').forEach(b=> b.onclick = () => {
    const v = state.ventas.find(v=>v.id===b.dataset.waSoat);
    if(!v) return;
    const cli = state.clientes.find(c=>c.id===v.clienteId);
    const vigenciaFin = b.dataset.soatFin;
    const d = daysUntil(vigenciaFin);
    const placa = (v.vehPlaca||'').toUpperCase();
    const mensaje = `Estimado(a) ${cli?cli.nombre:'cliente'},\n\nLe recordamos que el SOAT de su vehículo${placa?' de placa '+placa:''} ${d<0?'venció el':'vence el'} ${fmtDate(vigenciaFin)}. Es importante renovarlo a tiempo para evitar multas y mantener su cobertura.\n\nQuedamos atentos para coordinar la renovación.`;
    window.open(linkWhatsApp(cli?(cli.celular1||cli.telefono||''):'', mensaje), '_blank');
  });
}

