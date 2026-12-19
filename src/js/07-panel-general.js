// ================= DASHBOARD =================
function monthlyAgg(){
  const map = {};
  state.ventas.filter(ventaSeguroActiva).forEach(v=>{
    const k = monthKey(v.fechaVenta);
    if(!k) return;
    if(!map[k]) map[k] = { total:0, empresa:0, asesor:0, count:0, nuevas:0, renovaciones:0, totalUSD:0, empresaUSD:0, asesorUSD:0 };
    map[k].count += 1;
    if(v.moneda==='USD'){
      map[k].totalUSD += Number(v.comisionTotal)||0;
      map[k].empresaUSD += comisionEmpresa(v);
      map[k].asesorUSD += comisionAsesor(v);
    } else {
      map[k].total += Number(v.comisionTotal)||0;
      map[k].empresa += comisionEmpresa(v);
      map[k].asesor += comisionAsesor(v);
    }
    if(v.tipoVenta==='nueva') map[k].nuevas += 1; else if(v.tipoVenta==='renovacion') map[k].renovaciones += 1;
  });
  return map;
}

function produccionMes(key){
  const out = { primaNetaPEN:0, primaNetaUSD:0, comisionPEN:0, comisionUSD:0 };
  state.ventas.filter(v=> ventaSeguroActiva(v) && monthKey(v.fechaVenta)===key).forEach(v=>{
    const usd = v.moneda==='USD';
    if(usd){ out.primaNetaUSD += Number(v.primaNeta)||0; out.comisionUSD += Number(v.comisionTotal)||0; }
    else { out.primaNetaPEN += Number(v.primaNeta)||0; out.comisionPEN += Number(v.comisionTotal)||0; }
  });
  return out;
}

function ingresosPorCategoria(ventasFiltradas){
  const out = { seguroPEN:0, seguroUSD:0 };
  ventasFiltradas.filter(v=>esSeguro(v.tipoProducto)).forEach(v=>{
    const monto = Number(v.comisionTotal)||0;
    if(v.moneda==='USD') out.seguroUSD += monto; else out.seguroPEN += monto;
  });
  return out;
}

function alertasPendientes(){
  const ventas = misVentas(state.ventas).filter(ventaSeguroActiva);
  const cuotasAtrasadas = ventas.filter(v=> estaAtrasada(v));
  const porVencer = ventas.filter(v=> v.vigenciaFin && daysUntil(v.vigenciaFin)>=0 && daysUntil(v.vigenciaFin)<=30);
  return { cuotasAtrasadas, porVencer };
}

function bandejaDiariaContactos(){
  const items = [];
  cumpleañosEstaSemana().filter(x=>x.diff===0).forEach(({c})=> items.push({
    tipo:'cumple', prioridad:1, cliente:c, texto:`🎂 Hoy es el cumpleaños de ${c.nombre}`,
    mensaje:`¡Feliz cumpleaños, ${c.nombre}! Te deseamos un excelente día de parte de todo el equipo de FG Seguros.`
  }));
  const { cuotasAtrasadas, porVencer } = alertasPendientes();
  cuotasAtrasadas.slice(0,15).forEach(v=>{
    const c = state.clientes.find(x=>x.id===v.clienteId);
    if(!c) return;
    items.push({ tipo:'cuota', prioridad:2, cliente:c, texto:`💰 ${c.nombre} tiene una cuota atrasada (póliza ${v.numeroPoliza||folioV(v.folio)})`,
      mensaje:`Hola ${c.nombre}, le escribimos porque notamos que tiene una cuota pendiente de su póliza. ¿Podemos ayudarle a regularizarla?` });
  });
  porVencer.filter(v=>daysUntil(v.vigenciaFin)<=7).slice(0,15).forEach(v=>{
    const c = state.clientes.find(x=>x.id===v.clienteId);
    if(!c) return;
    items.push({ tipo:'vence', prioridad:3, cliente:c, texto:`📄 La póliza de ${c.nombre} vence en ${daysUntil(v.vigenciaFin)} día(s)`,
      mensaje:`Hola ${c.nombre}, le escribimos de FG Seguros porque su póliza está por vencer. ¿Conversamos sobre la renovación?` });
  });
  state.clientes.forEach(c=>{
    const dias = diasSinContacto(c);
    if(dias!==null && dias>=30 && (c.celular1||c.telefono)) items.push({
      tipo:'frio', prioridad:4, cliente:c, texto:`❄️ ${c.nombre} lleva ${dias} días sin contacto`,
      mensaje:`Hola ${c.nombre}, le escribo de parte de FG Seguros para saber cómo está y ver si podemos ayudarle en algo.` });
  });
  return items.sort((a,b)=>a.prioridad-b.prioridad).slice(0,20);
}
function cumpleañosEstaSemana(){
  const hoy = new Date();
  const out = [];
  state.clientes.forEach(c=>{
    if(!c.fechaNacimiento) return;
    const nac = new Date(c.fechaNacimiento+'T00:00:00');
    const cumpleEsteAnio = new Date(hoy.getFullYear(), nac.getMonth(), nac.getDate());
    let diff = Math.round((cumpleEsteAnio - new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate())) / 86400000);
    if(diff >= 0 && diff <= 7) out.push({ c, diff });
  });
  return out.sort((a,b)=>a.diff-b.diff);
}
function bloqueBandejaHTML(bandeja){
  return `<div class="card" style="margin-bottom:16px;">
      <div class="panel-title" style="margin-top:0;">📋 A quién contactar hoy (${bandeja.length})</div>
      <div class="hint" style="margin-bottom:8px;">Cumpleaños, cuotas atrasadas, pólizas por vencer y clientes fríos — todo en un solo lugar.</div>
      ${bandeja.length===0 ? `<div class="hint">Nada urgente hoy — buen momento para revisar tu Gestión Comercial.</div>` : bandeja.map(item=>{
        const tel = item.cliente.celular1 || item.cliente.telefono;
        return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--border);">
          <span style="font-size:13px;">${item.texto}</span>
          ${tel ? `<button class="btn btn-ghost btn-sm" data-bandeja-wa="${item.cliente.id}" data-bandeja-msg="${encodeURIComponent(item.mensaje)}" style="white-space:nowrap;">📲 WhatsApp</button>` : `<span class="hint">sin teléfono</span>`}
        </div>`;
      }).join('')}
    </div>`;
}
function wireBandejaContactos(){
  document.querySelectorAll('[data-bandeja-wa]').forEach(b=> b.onclick = () => {
    const c = state.clientes.find(x=>x.id===b.dataset.bandejaWa);
    if(!c) return;
    const tel = c.celular1||c.telefono;
    if(!tel) return;
    window.open(linkWhatsApp(tel, decodeURIComponent(b.dataset.bandejaMsg)), '_blank');
  });
}
function actividadHoy(autor){
  const hoy = todayISO();
  const entradas = (state.auditoria||[]).filter(a=> a.fecha.slice(0,10)===hoy && (!autor || a.autor===autor));
  const contar = (entidad, accion) => entradas.filter(a=> a.entidad===entidad && (!accion || a.accion===accion)).length;
  return {
    clientesCreados: contar('cliente','crear'),
    ventasCreadas: contar('venta','crear'),
    siniestrosTocados: contar('siniestro'),
    total: entradas.length,
  };
}
function rachaDiasActivos(autor){
  if(!autor) return 0;
  const dias = new Set((state.auditoria||[]).filter(a=>a.autor===autor).map(a=>a.fecha.slice(0,10)));
  const cursor = new Date();
  if(!dias.has(todayISO())) cursor.setDate(cursor.getDate()-1);
  let racha = 0;
  while(true){
    const key = cursor.toISOString().slice(0,10);
    if(dias.has(key)){ racha++; cursor.setDate(cursor.getDate()-1); } else break;
  }
  return racha;
}
function claveSemanaActual(){
  const d = new Date();
  const dia = d.getDay();
  const diff = d.getDate() - dia + (dia===0?-6:1);
  return new Date(d.getFullYear(), d.getMonth(), diff).toISOString().slice(0,10);
}
function progresoCalidadSemana(){
  const semana = claveSemanaActual();
  const { sinCelular, sinDocumento } = reporteCalidadDatos();
  if(!state.calidadSnapshot || state.calidadSnapshot.semana !== semana){
    state.calidadSnapshot = { semana, sinCelularInicio: sinCelular.length, sinDocumentoInicio: sinDocumento.length };
    save();
  }
  return {
    sinCelularActual: sinCelular.length,
    sinDocumentoActual: sinDocumento.length,
    corregidosCelular: Math.max(0, state.calidadSnapshot.sinCelularInicio - sinCelular.length),
    corregidosDocumento: Math.max(0, state.calidadSnapshot.sinDocumentoInicio - sinDocumento.length),
  };
}
function viewInicioEjecutiva(){
  const bandeja = bandejaDiariaContactos();
  const sesion = sesionEfectiva();
  const act = actividadHoy(sesion?sesion.nombre:null);
  const racha = rachaDiasActivos(sesion?sesion.nombre:null);
  const calidad = progresoCalidadSemana();
  const editados = Math.max(0, act.total - act.clientesCreados - act.ventasCreadas);
  return `
    <div class="page-head"><div><h1>Hola, ${sesion?sesion.nombre:''}</h1><p>Esto es lo que necesitas revisar hoy.</p></div></div>
    ${racha>=2 ? `<div class="card" style="margin-bottom:16px;padding:12px 16px;border:1px solid var(--border);background:var(--accent-soft);">
      <div style="font-size:13px;">🔥 Llevas <b>${racha} días seguidos</b> ingresando datos. ¡Sigue así!</div>
    </div>` : ''}
    <div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:16px;margin-bottom:16px;">
      <div class="card stat-card" style="background:#2E5266;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Clientes registrados hoy</div>
        <div class="value num" style="color:#fff;">${act.clientesCreados}</div>
      </div>
      <div class="card stat-card" style="background:#3D6B52;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Ventas ingresadas hoy</div>
        <div class="value num" style="color:#fff;">${act.ventasCreadas}</div>
      </div>
      <div class="card stat-card" style="background:#7A4B42;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Otros registros editados hoy</div>
        <div class="value num" style="color:#fff;">${editados}</div>
      </div>
    </div>
    <div class="card" style="margin-bottom:16px;">
      <div class="panel-title" style="margin-top:0;">🧹 Progreso de limpieza de datos esta semana</div>
      <div class="hint" style="margin-bottom:8px;">Clientes a los que les faltaba celular o documento, y ya corregiste desde el lunes.</div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:16px;">
        <div>
          <div style="font-size:13px;">📱 Sin celular: <b>${calidad.sinCelularActual}</b> pendientes</div>
          <div class="hint">✓ Corregiste ${calidad.corregidosCelular} esta semana</div>
        </div>
        <div>
          <div style="font-size:13px;">🪪 Sin documento: <b>${calidad.sinDocumentoActual}</b> pendientes</div>
          <div class="hint">✓ Corregiste ${calidad.corregidosDocumento} esta semana</div>
        </div>
      </div>
      <div style="margin-top:10px;"><button class="btn btn-sm" id="btnIrACalidadDesdeInicio">Ir a Calidad de Datos</button></div>
    </div>
    ${bloqueBandejaHTML(bandeja)}
  `;
}
function wireInicioEjecutiva(){
  wireBandejaContactos();
  const btnCalidad = document.getElementById('btnIrACalidadDesdeInicio'); if(btnCalidad) btnCalidad.onclick = () => { modoCalidadDatos = true; tab = 'clientes'; render(); };
}
function viewDashboard(){
  const bandeja = bandejaDiariaContactos();
  const comisionesPorAprobar = state.ventas.filter(v=>ventaActiva(v) && v.asesorId && v.tipoComisionAsesor!=='ninguna' && !v.comisionAprobada);
  const agg = monthlyAgg();
  const keys = Object.keys(agg).sort();
  const curKey = todayISO().slice(0,7);
  const cur = agg[curKey] || {total:0,empresa:0,asesor:0,count:0,totalUSD:0,empresaUSD:0,asesorUSD:0};
  // mes calendario anterior (aunque no haya tenido ventas)
  const prevKey = (()=>{ const y = parseInt(curKey.slice(0,4)), m = parseInt(curKey.slice(5,7)); return m===1 ? `${y-1}-12` : `${y}-${String(m-1).padStart(2,'0')}`; })();
  const prev = agg[prevKey] || {total:0,empresa:0,asesor:0,count:0,totalUSD:0,empresaUSD:0,asesorUSD:0};
  const delta = (a,b) => b===0 ? (a>0?100:0) : ((a-b)/b*100);
  // El mes en curso va recién por el día X: se compara contra los mismos días (1 al X) del otro mes, no contra el mes completo
  const diaHoy = todayISO().slice(8,10);
  const aggHastaDia = key=>{
    const r = { empresa:0, empresaUSD:0, count:0 };
    state.ventas.filter(v=> ventaSeguroActiva(v) && monthKey(v.fechaVenta)===key && (v.fechaVenta||'').slice(8,10) <= diaHoy).forEach(v=>{
      r.count++; if(v.moneda==='USD') r.empresaUSD += comisionEmpresa(v); else r.empresa += comisionEmpresa(v);
    });
    return r;
  };
  const prevAlDia = aggHastaDia(prevKey);
  const dTotal = delta(cur.total, prev.total);
  const dEmpresa = delta(cur.empresa, prevAlDia.empresa);
  const dEmpresaUSD = delta(cur.empresaUSD, prevAlDia.empresaUSD);

  // ---- Comparativo año contra año (mismo mes, año pasado, a la misma fecha) ----
  const anioPrevKey = (parseInt(curKey.slice(0,4))-1) + curKey.slice(4);
  const anioPrev = agg[anioPrevKey] || {empresa:0, empresaUSD:0, count:0};
  const anioPrevAlDia = aggHastaDia(anioPrevKey);
  const dAnioPEN = delta(cur.empresa, anioPrevAlDia.empresa);
  const dAnioUSD = delta(cur.empresaUSD, anioPrevAlDia.empresaUSD);
  const pctHtml = (d, base)=> base>0 ? `<div style="font-size:12.5px;font-weight:600;color:${d>=0?'#3D6B52':'#B8483A'};">${d>=0?'▲':'▼'} ${Math.abs(d).toFixed(0)}%</div>` : '<div class="hint">sin dato para comparar</div>';

  // ---- Rentabilidad real del mes (comisión FG neta − beneficios regalados − gastos operativos) ----
  const ventasDelMesActivas = state.ventas.filter(v=>ventaSeguroActiva(v) && monthKey(v.fechaVenta)===curKey);
  const beneficiosMesPEN = ventasDelMesActivas.reduce((s,v)=> s + (v.beneficios||[]).filter(b=>b.moneda!=='USD').reduce((a,b)=>a+(Number(b.monto)||0),0), 0);
  const beneficiosMesUSD = ventasDelMesActivas.reduce((s,v)=> s + (v.beneficios||[]).filter(b=>b.moneda==='USD').reduce((a,b)=>a+(Number(b.monto)||0),0), 0);
  const gastosMes = (state.gastos||[]).filter(g=>monthKey(g.fecha)===curKey);
  const gastosMesPEN = gastosMes.filter(g=>g.moneda!=='USD').reduce((s,g)=>s+(Number(g.monto)||0),0);
  const gastosMesUSD = gastosMes.filter(g=>g.moneda==='USD').reduce((s,g)=>s+(Number(g.monto)||0),0);
  const utilidadRealPEN = cur.empresa - beneficiosMesPEN - gastosMesPEN;
  const utilidadRealUSD = cur.empresaUSD - beneficiosMesUSD - gastosMesUSD;

  const pendientes = state.ventas.filter(v=>ventaSeguroActiva(v) && v.estadoComision==='pendiente' && v.tipoComisionAsesor!=='ninguna' && comisionAsesor(v) > 0.005);
  const pendientesPEN = pendientes.filter(v=>v.moneda!=='USD');
  const pendientesUSD = pendientes.filter(v=>v.moneda==='USD');
  const pendienteMonto = pendientesPEN.reduce((s,v)=>s+comisionAsesor(v),0);
  const pendienteMontoUSD = pendientesUSD.reduce((s,v)=>s+comisionAsesor(v),0);

  const porVenta = { nueva:0, renovacion:0 };
  const porVentaUSD = { nueva:0, renovacion:0 };
  state.ventas.filter(ventaSeguroActiva).forEach(v=>{
    if(v.moneda==='USD') porVentaUSD[v.tipoVenta] = (porVentaUSD[v.tipoVenta]||0) + (Number(v.comisionTotal)||0);
    else porVenta[v.tipoVenta] = (porVenta[v.tipoVenta]||0) + (Number(v.comisionTotal)||0);
  });

  const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const hoy = new Date();
  const prod = produccionMes(curKey);
  const ventasDelMes = state.ventas.filter(v=> ventaActiva(v) && monthKey(v.fechaVenta)===curKey);
  const ventasDelAnio = state.ventas.filter(v=> ventaActiva(v) && (v.fechaVenta||'').slice(0,4)===String(hoy.getFullYear()));
  const ingMes = ingresosPorCategoria(ventasDelMes);
  const ingAnio = ingresosPorCategoria(ventasDelAnio);
  const bloqueIngreso = (label, monto, color, moneda) => `<div style="background:${color};color:#fff;padding:14px 12px;"><div style="font-size:19px;font-weight:700;" class="num">${moneda==='USD'?fmtUSD(monto):fmtMoney(monto)}</div><div style="font-size:11.5px;opacity:0.95;">${label}</div></div>`;

  const ventasHistoricas = state.ventas.filter(ventaSeguroActiva);
  const resHist = resumenComisiones(ventasHistoricas);
  const resMes = resumenComisiones(state.ventas.filter(v=> ventaSeguroActiva(v) && monthKey(v.fechaVenta)===curKey));
  const resAnio = resumenComisiones(state.ventas.filter(v=> ventaSeguroActiva(v) && (v.fechaVenta||'').slice(0,4)===String(hoy.getFullYear())));

  const seccionProduccion = (titulo, ing) => `
    <div class="card" style="padding:0;overflow:hidden;margin-bottom:16px;">
      <div style="padding:10px 16px;font-weight:600;text-align:center;background:var(--surface);border-bottom:1px solid var(--border);">${titulo}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;">
        ${bloqueIngreso('Ingresos venta de seguros — Soles', ing.seguroPEN, '#2E5266')}
        ${bloqueIngreso('Ingresos venta de seguros — Dólares', ing.seguroUSD, '#7A4B42', 'USD')}
      </div>
    </div>`;

  const seccionFlujo = seccionFlujoGlobal;
  // Cobrado de verdad (pagos de Alta por fecha de pago) y lo que falta cobrar de las ventas de cada período
  const ventasSegCob = misVentas(state.ventas).filter(ventaSeguroActiva);
  const ymPrev = (()=>{ const d = new Date(hoy.getFullYear(), hoy.getMonth()-1, 1); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; })();
  const sumarMeses = (anio, hastaMes)=>{ const r = { PEN:0, USD:0 }; for(let m=1; m<=hastaMes; m++){ const c = cobradoEnMes(ventasSegCob, `${anio}-${String(m).padStart(2,'0')}`); r.PEN += c.PEN; r.USD += c.USD; } return r; };
  const porCobrarDe = lista=>{ const r = { PEN:0, USD:0 }; lista.forEach(v=>{ if(v.estadoCobroFG==='cobrado') return; const falta = Math.max(0, comisionFG(v) - Math.max(0, totalPagado(v))); r[v.moneda==='USD'?'USD':'PEN'] += falta; }); return r; };
  const ventasMesSeg = state.ventas.filter(v=> ventaSeguroActiva(v) && monthKey(v.fechaVenta)===curKey);
  const ventasAnioSeg = state.ventas.filter(v=> ventaSeguroActiva(v) && (v.fechaVenta||'').slice(0,4)===String(hoy.getFullYear()));
  const mesAnteriorLabel = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][(hoy.getMonth()+11)%12];
  const extraMes = { cobrado: cobradoEnMes(ventasSegCob, curKey), cobradoPrev: cobradoEnMes(ventasSegCob, ymPrev), generadoPrev: resumenComisiones(state.ventas.filter(v=> ventaSeguroActiva(v) && monthKey(v.fechaVenta)===ymPrev)), porCobrar: porCobrarDe(ventasMesSeg), prevLabel: mesAnteriorLabel };
  const mmdd = todayISO().slice(5);
  const extraAnio = { cobrado: sumarMeses(hoy.getFullYear(), hoy.getMonth()+1), cobradoPrev: sumarMeses(hoy.getFullYear()-1, hoy.getMonth()+1), generadoPrev: resumenComisiones(state.ventas.filter(v=> ventaSeguroActiva(v) && (v.fechaVenta||'').slice(0,4)===String(hoy.getFullYear()-1) && (v.fechaVenta||'').slice(5)<=mmdd)), porCobrar: porCobrarDe(ventasAnioSeg), prevLabel: `${hoy.getFullYear()-1} (mismo periodo)` };
  const alertas = alertasPendientes();
  const cumples = cumpleañosEstaSemana();
  const urgentes = alertas.porVencer.filter(v=>daysUntil(v.vigenciaFin)<=7);
  const totalTareas = alertas.cuotasAtrasadas.length + alertas.porVencer.length + cumples.length;
  const diasRespaldo = diasDesdeUltimoRespaldo();
  const umbralAlertaCobro = state.diasAlertaCobro || 45;
  const atrasadosCobroDashboard = misVentas(state.ventas).filter(v=> ventaSeguroActiva(v) && (v.estadoCobroFG||'pendiente')==='pendiente' && Math.max(0, daysUntil(v.fechaVenta)*-1) >= umbralAlertaCobro);
  const presupuestoBeneficiosDash = state.presupuestoBeneficiosMensual || 500;
  const gratisEsteMesDash = [];
  state.ventas.filter(v=>ventaActiva(v)).forEach(v=> (v.beneficios||[]).forEach(b=>{ if((v.fechaVenta||'').slice(0,7)===todayISO().slice(0,7)) gratisEsteMesDash.push(b); }));
  const totalBeneficiosMesDash = gratisEsteMesDash.reduce((s,b)=> s + fmtMonedaANumeroPEN(b.monto||0, b.moneda), 0);
  const presupuestoBeneficiosSuperadoDash = totalBeneficiosMesDash > presupuestoBeneficiosDash;

  // ---- Ranking de aseguradoras por comisión FG generada (histórico), separado por moneda ----
  const porAseguradoraRanking = {};
  state.ventas.filter(ventaSeguroActiva).forEach(v=>{
    const key = v.aseguradora || 'Sin especificar';
    if(!porAseguradoraRanking[key]) porAseguradoraRanking[key] = { pen:0, usd:0 };
    if(v.moneda==='USD') porAseguradoraRanking[key].usd += comisionFG(v);
    else porAseguradoraRanking[key].pen += comisionFG(v);
  });
  const rankingAseguradoras = Object.entries(porAseguradoraRanking).sort((a,b)=> (b[1].pen+b[1].usd*(Number(state.tipoCambio)||1)) - (a[1].pen+a[1].usd*(Number(state.tipoCambio)||1))).slice(0,5);
  const maxRankingPEN = rankingAseguradoras.length ? Math.max(...rankingAseguradoras.map(([,v])=>v.pen)) : 1;
  const maxRankingUSD = rankingAseguradoras.length ? Math.max(...rankingAseguradoras.map(([,v])=>v.usd)) : 1;

  // ---- Tasa de renovación / persistencia de cartera (últimos 12 meses) ----
  const hace12Meses = new Date(); hace12Meses.setMonth(hace12Meses.getMonth()-12);
  const hace12MesesISO = hace12Meses.toISOString().slice(0,10);
  const vencidasParaRenovar = state.ventas.filter(v=> ventaSeguroActiva(v) && v.vigenciaFin && v.vigenciaFin >= hace12MesesISO && v.vigenciaFin < todayISO());
  // Renovada = el mismo cliente tiene otra póliza del mismo producto (SCTR salud/pensión cuentan juntos) que empieza
  // entre 60 días antes y 60 días después del vencimiento (muchas renovaciones se emiten antes de vencer).
  // Cada póliza nueva cuenta como renovación de una sola póliza vencida.
  const familiaProd = t => /^sctr/.test(t||'') ? 'sctr' : t;
  const usadasRenov = new Set();
  const fueRenovada = vOrig => {
    const r = state.ventas.find(v2=> !usadasRenov.has(v2.id) && v2.id!==vOrig.id && ventaActiva(v2) && !esEndoso(v2) && v2.clienteId===vOrig.clienteId && familiaProd(v2.tipoProducto)===familiaProd(vOrig.tipoProducto) && (()=>{ const ini = v2.vigenciaInicio || v2.fechaVenta || ''; return ini >= addDaysISO(vOrig.vigenciaFin, -60) && ini <= addDaysISO(vOrig.vigenciaFin, 60); })());
    if(r){ usadasRenov.add(r.id); return true; }
    return false;
  };
  const renovadas = vencidasParaRenovar.slice().sort((a,b)=> a.vigenciaFin.localeCompare(b.vigenciaFin)).filter(fueRenovada);
  const tasaRenovacion = vencidasParaRenovar.length ? Math.round((renovadas.length/vencidasParaRenovar.length)*100) : null;
  const tamano = tamanoDatosInfo();

  return `
    <div class="page-head">
      <div style="display:flex;align-items:center;gap:12px;"><img src="${LOGO_ICON}" alt="FG" style="height:44px;width:auto;"><div><h1>Panel general</h1><p>Resumen de ventas, pólizas y comisiones — actualizado al ${fmtDate(todayISO())}</p></div></div>
      <div style="display:flex;gap:8px;">${puedeVerFinanzasFG() ? '<button class="btn" id="btnResumenNetpolizas">📧 Resumen para correo</button>' : ''}${puedeDescargar() ? '<button class="btn btn-primary" id="btnReporteAnual">📊 Reporte anual (PDF)</button>' : ''}</div>
    </div>
    ${comisionesPorAprobar.length>0 ? `<div class="card" style="margin-bottom:16px;padding:12px 16px;border:1px solid var(--border);background:var(--accent-soft);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <div>⏳ Tienes <b>${comisionesPorAprobar.length}</b> comisión(es) de asesores esperando tu aprobación.</div>
      <button class="btn btn-sm" id="btnIrAComisionesPorAprobar">Ver y aprobar</button>
    </div>` : ''}
    ${bloqueBandejaHTML(bandeja)}
    ${diasRespaldo >= 7 ? `
    <div class="card" style="padding:12px 16px;margin-bottom:16px;border:1px solid var(--border);background:var(--primary-soft);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <div style="font-size:13px;">💾 ${diasRespaldo===999 ? 'Aún no has hecho un respaldo desde este dispositivo.' : `Han pasado ${diasRespaldo} días desde tu último respaldo.`} Se recomienda respaldar al menos una vez por semana.</div>
      <button class="btn btn-sm" id="btnRespaldoRecordatorio">Hacer respaldo ahora</button>
    </div>` : ''}
    ${(!esAsesorSesion() && atrasadosCobroDashboard.length>0) ? `
    <div class="card" style="padding:12px 16px;margin-bottom:16px;border:1px solid var(--danger);background:var(--danger-soft);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <div style="font-size:13px;">🔔 Tienes ${atrasadosCobroDashboard.length} comisión(es) sin cobrar hace más de ${umbralAlertaCobro} días. Vale la pena contactar a la aseguradora.</div>
      <button class="btn btn-sm" id="btnVerCobrosPendientesDashboard">Ver cobros pendientes</button>
    </div>` : ''}
    ${(!esAsesorSesion() && presupuestoBeneficiosSuperadoDash) ? `
    <div class="card" style="padding:12px 16px;margin-bottom:16px;border:1px solid var(--danger);background:var(--danger-soft);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <div style="font-size:13px;">🎯 Superaste el presupuesto mensual de beneficios/regalos: ${fmtMoney(totalBeneficiosMesDash)} de ${fmtMoney(presupuestoBeneficiosDash)}.</div>
      <button class="btn btn-sm" id="btnVerBeneficiosDashboard">Ver beneficios</button>
    </div>` : ''}
    <div class="card" style="padding:12px 16px;margin-bottom:16px;border:1px solid ${tamano.nivel==='critico'?'var(--danger)':'var(--border)'};background:${tamano.nivel==='critico'?'var(--danger-soft)':tamano.nivel==='alerta'?'#FBF2E3':'var(--surface)'};">
      <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px;">
        <span>📦 Tamaño total de tus datos (${state.clientes.length} clientes, ${state.ventas.length} ventas)</span>
        <span class="num" style="font-weight:600;">${tamano.kb} KB</span>
      </div>
      <div style="height:7px;border-radius:4px;background:var(--border);overflow:hidden;">
        <div style="height:100%;width:${tamano.pct}%;background:${tamano.nivel==='critico'?'var(--danger)':tamano.nivel==='alerta'?'#B8823D':'var(--primary)'};border-radius:4px;"></div>
      </div>
      <div style="font-size:12px;color:var(--ink-faint);margin-top:6px;">Cada cliente y venta se guarda como registro individual en la nube — ya no hay riesgo de que un límite de tamaño bloquee el guardado.</div>
      <div style="margin-top:8px;"><button class="btn btn-sm" id="btnArchivarVentas">Archivar ventas antiguas</button>${puedeDescargar() ? '<button class="btn btn-ghost btn-sm" id="btnDescargarArchivadas" style="margin-left:6px;">Descargar archivadas (Excel)</button>' : ''}</div>
    </div>
    <div class="grid" style="grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">
      <div class="card">
        <div class="panel-title" style="margin-top:0;">Comisión FG — este mes vs. mes anterior</div>
        <div class="hint">Del 1 al ${parseInt(diaHoy)} de cada mes, para comparar parejo.</div>
        <div style="margin-top:6px;">
          <div style="font-size:11px;color:var(--ink-faint);text-transform:uppercase;letter-spacing:.03em;">Soles</div>
          <div style="display:flex;align-items:baseline;gap:10px;">
            <div class="num" style="font-size:22px;font-weight:700;">${fmtMoney(cur.empresa)}</div>
            ${pctHtml(dEmpresa, prevAlDia.empresa)}
          </div>
          <div class="hint">Al ${parseInt(diaHoy)} de ${meses[parseInt(prevKey.slice(5,7))-1].toLowerCase()}: ${fmtMoney(prevAlDia.empresa)} · ${meses[parseInt(prevKey.slice(5,7))-1].toLowerCase()} completo: ${fmtMoney(prev.empresa)}</div>
        </div>
        <div style="margin-top:10px;">
          <div style="font-size:11px;color:var(--ink-faint);text-transform:uppercase;letter-spacing:.03em;">Dólares</div>
          <div style="display:flex;align-items:baseline;gap:10px;">
            <div class="num" style="font-size:22px;font-weight:700;">${fmtUSD(cur.empresaUSD)}</div>
            ${pctHtml(dEmpresaUSD, prevAlDia.empresaUSD)}
          </div>
          <div class="hint">Al ${parseInt(diaHoy)} de ${meses[parseInt(prevKey.slice(5,7))-1].toLowerCase()}: ${fmtUSD(prevAlDia.empresaUSD)} · ${meses[parseInt(prevKey.slice(5,7))-1].toLowerCase()} completo: ${fmtUSD(prev.empresaUSD)}</div>
        </div>
        <div class="hint" style="margin-top:8px;">${cur.count} venta(s) este mes vs. ${prevAlDia.count} al mismo día de ${meses[parseInt(prevKey.slice(5,7))-1].toLowerCase()} (${prev.count||0} en todo el mes)</div>
      </div>
      <div class="card">
        <div class="panel-title" style="margin-top:0;">📊 Este mes vs. mismo mes, año pasado</div>
        <div class="hint">Del 1 al ${parseInt(diaHoy)} de ${meses[parseInt(curKey.slice(5,7))-1].toLowerCase()} de cada año.</div>
        <div style="margin-top:6px;">
          <div style="font-size:11px;color:var(--ink-faint);text-transform:uppercase;letter-spacing:.03em;">Soles</div>
          <div style="display:flex;align-items:baseline;gap:10px;">
            <div class="num" style="font-size:22px;font-weight:700;">${fmtMoney(cur.empresa)}</div>
            ${pctHtml(dAnioPEN, anioPrevAlDia.empresa)}
          </div>
          <div class="hint">Al ${parseInt(diaHoy)} de ${meses[parseInt(curKey.slice(5,7))-1].toLowerCase()} ${anioPrevKey.slice(0,4)}: ${fmtMoney(anioPrevAlDia.empresa)} · mes completo: ${fmtMoney(anioPrev.empresa)}</div>
        </div>
        <div style="margin-top:10px;">
          <div style="font-size:11px;color:var(--ink-faint);text-transform:uppercase;letter-spacing:.03em;">Dólares</div>
          <div style="display:flex;align-items:baseline;gap:10px;">
            <div class="num" style="font-size:22px;font-weight:700;">${fmtUSD(cur.empresaUSD)}</div>
            ${pctHtml(dAnioUSD, anioPrevAlDia.empresaUSD)}
          </div>
          <div class="hint">Al ${parseInt(diaHoy)} de ${meses[parseInt(curKey.slice(5,7))-1].toLowerCase()} ${anioPrevKey.slice(0,4)}: ${fmtUSD(anioPrevAlDia.empresaUSD)} · mes completo: ${fmtUSD(anioPrev.empresaUSD)}</div>
        </div>
        <div class="hint" style="margin-top:8px;">${cur.count} venta(s) este mes vs. ${anioPrevAlDia.count} a la misma fecha del año pasado (${anioPrev.count||0} en todo el mes)</div>
      </div>
    </div>
    <div class="card" style="margin-bottom:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div class="panel-title" style="margin-top:0;">💰 Rentabilidad real del mes — ${meses[parseInt(curKey.slice(5,7))-1]}</div>
        <button class="btn btn-sm" id="btnRegistrarGasto">+ Registrar gasto</button>
      </div>
      <div class="hint" style="margin-bottom:8px;">Comisión FG neta, menos lo que regalaste (SOAT/GPS/beneficios) y tus gastos operativos del mes.</div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:16px;">
        <div>
          <table style="font-size:12.5px;">
            <tr><td>Comisión FG neta (soles)</td><td class="num" style="text-align:right;">${fmtMoney(cur.empresa)}</td></tr>
            <tr><td style="color:var(--danger);">− Beneficios regalados</td><td class="num" style="text-align:right;color:var(--danger);">${fmtMoney(beneficiosMesPEN)}</td></tr>
            <tr><td style="color:var(--danger);">− Gastos operativos</td><td class="num" style="text-align:right;color:var(--danger);">${fmtMoney(gastosMesPEN)}</td></tr>
            <tr style="border-top:1px solid var(--border);font-weight:700;"><td>= Utilidad neta real</td><td class="num" style="text-align:right;">${fmtMoney(utilidadRealPEN)}</td></tr>
          </table>
        </div>
        <div>
          <table style="font-size:12.5px;">
            <tr><td>Comisión FG neta (dólares)</td><td class="num" style="text-align:right;">${fmtUSD(cur.empresaUSD)}</td></tr>
            <tr><td style="color:var(--danger);">− Beneficios regalados</td><td class="num" style="text-align:right;color:var(--danger);">${fmtUSD(beneficiosMesUSD)}</td></tr>
            <tr><td style="color:var(--danger);">− Gastos operativos</td><td class="num" style="text-align:right;color:var(--danger);">${fmtUSD(gastosMesUSD)}</td></tr>
            <tr style="border-top:1px solid var(--border);font-weight:700;"><td>= Utilidad neta real</td><td class="num" style="text-align:right;">${fmtUSD(utilidadRealUSD)}</td></tr>
          </table>
        </div>
      </div>
      ${gastosMes.length ? `<div style="margin-top:12px;">
        <div class="panel-title" style="font-size:12px;">Gastos registrados este mes</div>
        ${gastosMes.map(g=>`<div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0;border-bottom:1px solid var(--border);"><span>${fmtDate(g.fecha)} — ${g.concepto}</span><span class="num">${g.moneda==='USD'?fmtUSD(g.monto):fmtMoney(g.monto)} <a href="#" data-borrar-gasto="${g.id}" style="color:var(--danger);margin-left:6px;">✕</a></span></div>`).join('')}
      </div>` : ''}
    </div>
    <div class="grid" style="grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">
      <div class="card">
        <div class="panel-title" style="margin-top:0;">Ranking de aseguradoras (comisión FG histórica)</div>
        ${rankingAseguradoras.length===0 ? `<div class="hint" style="margin-top:8px;">Aún no hay ventas registradas.</div>` : rankingAseguradoras.map(([nombre,v])=>`
          <div style="margin-top:10px;">
            <div style="font-size:12.5px;font-weight:600;margin-bottom:3px;">${nombre}</div>
            ${v.pen>0 ? `<div style="display:flex;justify-content:space-between;font-size:12px;color:var(--ink-soft);"><span>Soles</span><span class="num">${fmtMoney(v.pen)}</span></div>
            <div style="background:var(--border);height:6px;border-radius:3px;margin-top:2px;margin-bottom:5px;"><div style="background:var(--primary);height:6px;border-radius:3px;width:${maxRankingPEN?(v.pen/maxRankingPEN*100):0}%;"></div></div>` : ''}
            ${v.usd>0 ? `<div style="display:flex;justify-content:space-between;font-size:12px;color:var(--ink-soft);"><span>Dólares</span><span class="num">${fmtUSD(v.usd)}</span></div>
            <div style="background:var(--border);height:6px;border-radius:3px;margin-top:2px;"><div style="background:#8A6D3B;height:6px;border-radius:3px;width:${maxRankingUSD?(v.usd/maxRankingUSD*100):0}%;"></div></div>` : ''}
          </div>`).join('')}
      </div>
      <div class="card">
        <div class="panel-title" style="margin-top:0;">Tasa de renovación de cartera</div>
        <div class="panel-sub" style="margin-bottom:6px;">Pólizas que vencieron en los últimos 12 meses y sí renovaste</div>
        ${tasaRenovacion===null ? `<div class="hint" style="margin-top:8px;">Aún no hay pólizas vencidas en este período para calcular la tasa.</div>` : `
          <div style="display:flex;align-items:baseline;gap:10px;margin-top:6px;">
            <div class="num" style="font-size:28px;font-weight:700;color:${tasaRenovacion>=70?'#3D6B52':tasaRenovacion>=40?'#B8823D':'#B8483A'};">${tasaRenovacion}%</div>
            <div class="hint">${renovadas.length} de ${vencidasParaRenovar.length} pólizas renovadas</div>
          </div>
          <div style="background:var(--border);height:8px;border-radius:4px;margin-top:8px;overflow:hidden;">
            <div style="background:${tasaRenovacion>=70?'#3D6B52':tasaRenovacion>=40?'#B8823D':'#B8483A'};height:8px;width:${tasaRenovacion}%;"></div>
          </div>
          <div class="hint" style="margin-top:6px;">${vencidasParaRenovar.length - renovadas.length} póliza(s) se perdieron sin renovar — <a href="#" class="link-inline" data-goto="polizas">revisar en Pólizas</a></div>
        `}
      </div>
    </div>
    ${totalTareas>0 ? `
    <div class="card" style="padding:14px 16px;margin-bottom:16px;border:1px solid var(--danger);background:var(--danger-soft);">
      <div style="font-weight:600;color:var(--danger);margin-bottom:8px;">✅ Tareas de hoy (${totalTareas})</div>
      ${alertas.cuotasAtrasadas.slice(0,5).map(v=>{
        const cli = state.clientes.find(c=>c.id===v.clienteId);
        return `<div style="font-size:13px;margin-bottom:3px;display:flex;justify-content:space-between;gap:8px;"><span>💳 Cuota atrasada — <b>${cli?cli.nombre:'—'}</b> (${v.numeroPoliza||prodLabel(v.tipoProducto)})</span><button class="btn btn-ghost btn-sm" data-tarea-wa-cuota="${v.id}">📲</button></div>`;
      }).join('')}
      ${urgentes.slice(0,5).map(v=>{
        const cli = state.clientes.find(c=>c.id===v.clienteId);
        const d = daysUntil(v.vigenciaFin);
        return `<div style="font-size:13px;margin-bottom:3px;display:flex;justify-content:space-between;gap:8px;"><span>📅 Vence en ${d} día(s) — <b>${cli?cli.nombre:'—'}</b> (${prodLabel(v.tipoProducto)})</span><button class="btn btn-ghost btn-sm" data-tarea-wa-renov="${v.id}">📲</button></div>`;
      }).join('')}
      ${alertas.porVencer.length > urgentes.length ? `<div style="font-size:13px;margin-bottom:3px;">📅 <b>${alertas.porVencer.length - urgentes.length}</b> póliza(s) más por vencer en 30 días — <a href="#" class="link-inline" data-goto="polizas">ver todas</a></div>` : ''}
      ${cumples.map(({c,diff})=>`<div style="font-size:13px;margin-bottom:3px;display:flex;justify-content:space-between;gap:8px;"><span>🎂 ${diff===0?'Hoy':'En '+diff+' día(s)'} cumple años <b>${c.nombre}</b></span>${(c.celular1||c.telefono) ? `<button class="btn btn-ghost btn-sm" data-tarea-wa-cumple="${c.id}">📲</button>` : ''}</div>`).join('')}
      ${alertas.cuotasAtrasadas.length ? `<div style="font-size:12px;margin-top:6px;"><a href="#" class="link-inline" data-goto="polizas">Ver todas las cuotas atrasadas</a></div>` : ''}
      <button class="btn btn-sm" id="btnWhatsAppResumen" style="margin-top:8px;">📲 Enviarme este resumen por WhatsApp</button>
    </div>` : ''}
    ${seccionFlujo(`Flujo de comisiones — ${meses[hoy.getMonth()]} ${hoy.getFullYear()}`, resMes, false, false, extraMes)}
    ${seccionFlujo(`Flujo de comisiones — Acumulado ${hoy.getFullYear()}`, resAnio, false, false, extraAnio)}
    <div class="grid" style="grid-template-columns:1fr 1fr;margin-bottom:18px;">
      <div class="card stat-card" style="background:#7A4B42;color:#fff;padding:16px;">
        <div class="label" style="color:rgba(255,255,255,0.85);">Comisiones de asesores pendientes</div>
        <div class="value num" style="color:#fff;">${fmtUSD(pendienteMontoUSD)}</div>
        <div class="hint" style="margin-bottom:8px;color:rgba(255,255,255,0.75);">${pendientesUSD.length} ventas por pagar en dólares</div>
        <div class="value num" style="color:#fff;">${fmtMoney(pendienteMonto)}</div>
        <div class="delta" style="color:rgba(255,255,255,0.9);">${pendientesPEN.length} ventas por pagar</div>
        ${pendientes.length===0 ? '' : `<details style="margin-top:8px;">
          <summary style="cursor:pointer;font-size:12.5px;color:#fff;font-weight:600;">Ver detalle</summary>
          <div style="margin-top:6px;max-height:160px;overflow-y:auto;">
            ${pendientes.map(v=>{
              const cli = state.clientes.find(c=>c.id===v.clienteId);
              const ase = state.asesores.find(a=>a.id===v.asesorId);
              return `<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.25);color:#fff;">
                <span>${folioV(v.folio)} · ${cli?cli.nombre:'—'}${ase?' · '+ase.nombre:''}</span>
                <span class="num" style="white-space:nowrap;">${fmtMonedaVal(comisionAsesor(v), v.moneda)}</span>
              </div>`;
            }).join('')}
          </div>
        </details>`}
      </div>
    </div>
    <div class="two-col" style="margin-bottom:14px;">
      <div class="card">
        <div class="panel-title">Comisiones mensuales — actuales vs. pasadas</div>
        <div class="panel-sub">Comisión total recibida (100%) frente al margen que retiene la empresa — en soles</div>
        <div class="chart-wrap"><canvas id="chartMensual"></canvas></div>
        <div class="divider"></div>
        <div class="panel-sub" style="margin-bottom:6px;">En dólares</div>
        <div class="chart-wrap" style="height:160px;"><canvas id="chartMensualUSD"></canvas></div>
      </div>
      <div class="card">
        <div class="panel-title">Ingresos por tipo de venta</div>
        <div class="panel-sub">Comisión total, histórico — en soles</div>
        <div class="chart-wrap"><canvas id="chartTipoVenta"></canvas></div>
        <div class="kpi-inline"><div>Nuevas: <b class="num">${fmtMoney(porVenta.nueva||0)}</b></div><div>Renovaciones: <b class="num">${fmtMoney(porVenta.renovacion||0)}</b></div></div>
        <div class="divider"></div>
        <div class="panel-sub" style="margin-bottom:6px;">En dólares</div>
        <div class="chart-wrap" style="height:160px;"><canvas id="chartTipoVentaUSD"></canvas></div>
        <div class="kpi-inline"><div>Nuevas: <b class="num">${fmtUSD(porVentaUSD.nueva||0)}</b></div><div>Renovaciones: <b class="num">${fmtUSD(porVentaUSD.renovacion||0)}</b></div></div>
      </div>
    </div>
    <div class="card">
      <div class="panel-title">Colocación mensual por ramo</div>
      <div class="panel-sub">Número de pólizas emitidas por mes, según ramo</div>
      <div class="chart-wrap"><canvas id="chartRamo"></canvas></div>
    </div>

    <div class="two-col" style="margin-top:14px;">
      <div class="card">
        <div class="page-head" style="margin-bottom:10px;align-items:center;">
          <div><div class="panel-title">Meta mensual de colocación</div><div class="panel-sub" style="margin-bottom:0;">Ventas emitidas este mes vs. tu meta</div></div>
          <button class="btn btn-ghost btn-sm" id="btnEditarMetas">Editar metas</button>
        </div>
        ${renderMetaBar('General', cur.count, metaGeneral())}
        <div class="divider"></div>
        ${state.asesores.length===0 ? `<div class="hint">Registra asesores para ver su meta individual.</div>` :
          state.asesores.map(a=> renderMetaBar(a.nombre, ventasEnMes(a.id, curKey).length, metaAsesor(a.id))).join('')}
      </div>
      <div class="card">
        <div class="page-head" style="margin-bottom:10px;align-items:center;">
          <div><div class="panel-title">Ranking de asesores</div><div class="panel-sub" style="margin-bottom:0;">Por comisión ganada</div></div>
          <select id="fRankingPeriodo" style="width:auto;">
            <option value="mes" ${rankingPeriodo==='mes'?'selected':''}>Este mes</option>
            <option value="historico" ${rankingPeriodo==='historico'?'selected':''}>Histórico</option>
          </select>
        </div>
        ${renderRanking(curKey)}
      </div>
    </div>
  `;
}

function renderMetaBar(nombre, actual, meta){
  const p = pct(actual, meta);
  return `
    <div style="margin-bottom:10px;">
      <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px;">
        <span>${nombre}</span>
        <span class="num">${actual} / ${meta || '—'}</span>
      </div>
      <div style="height:7px;border-radius:4px;background:var(--border);overflow:hidden;">
        <div style="height:100%;width:${meta?p:0}%;background:${p>=100?'var(--primary)':'var(--accent)'};border-radius:4px;"></div>
      </div>
    </div>`;
}

function renderRanking(curKey){
  const asesoresConDatos = state.asesores.map(a=>{
    const ventas = state.ventas.filter(v=> v.asesorId===a.id && ventaSeguroActiva(v) && (rankingPeriodo==='mes' ? monthKey(v.fechaVenta)===curKey : true));
    const comisionOrden = ventas.reduce((s,v)=>s+comisionAsesorSoles(v),0);
    const comisionPEN = ventas.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+comisionAsesor(v),0);
    const comisionUSD = ventas.filter(v=>v.moneda==='USD').reduce((s,v)=>s+comisionAsesor(v),0);
    return { a, count: ventas.length, comisionOrden, comisionPEN, comisionUSD };
  }).sort((x,y)=> y.comisionOrden - x.comisionOrden);

  if(asesoresConDatos.length===0) return `<div class="hint">Aún no hay asesores registrados.</div>`;
  const medals = ['🥇','🥈','🥉'];
  return `<table><thead><tr><th></th><th>Asesor</th><th># Ventas</th><th>Comisión S/.</th><th>Comisión US$</th></tr></thead><tbody>
    ${asesoresConDatos.map((r,i)=> `<tr>
      <td style="width:22px;">${medals[i]||''}</td>
      <td>${r.a.nombre}</td>
      <td class="num">${r.count}</td>
      <td class="num">${fmtMoney(r.comisionPEN)}</td>
      <td class="num">${fmtUSD(r.comisionUSD)}</td>
    </tr>`).join('')}
  </tbody></table>`;
}

function drawDashboardCharts(){
  Object.values(charts).forEach(c=>c && c.destroy());
  charts = {};
  const oscuro = state.tema==='oscuro';
  Chart.defaults.color = oscuro ? '#B7C9C0' : '#5A6B65';
  Chart.defaults.borderColor = oscuro ? '#274236' : '#DCE3DF';
  const agg = monthlyAgg();
  const keys = Object.keys(agg).sort().slice(-12);
  const primary = oscuro ? '#3E9179' : '#1F4B41', accent = oscuro ? '#D9A85E' : '#B8823D', soft= oscuro ? '#3A5548' : '#DCE3DF';

  charts.mensual = new Chart(document.getElementById('chartMensual'), {
    type:'bar',
    data:{ labels: keys.map(monthLabel), datasets:[
      { label:'Comisión total (100%)', data: keys.map(k=>agg[k].total.toFixed(2)), backgroundColor: soft, borderRadius:4 },
      { label:'Margen empresa', data: keys.map(k=>agg[k].empresa.toFixed(2)), backgroundColor: primary, borderRadius:4 },
    ]},
    options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{position:'bottom', labels:{boxWidth:10, font:{size:11}}}}, scales:{ y:{ ticks:{ callback:v=>'S/ '+v } } } }
  });

  const elMensualUSD = document.getElementById('chartMensualUSD');
  if(elMensualUSD) charts.mensualUSD = new Chart(elMensualUSD, {
    type:'bar',
    data:{ labels: keys.map(monthLabel), datasets:[
      { label:'Comisión total (100%)', data: keys.map(k=>(agg[k].totalUSD||0).toFixed(2)), backgroundColor: soft, borderRadius:4 },
      { label:'Margen empresa', data: keys.map(k=>(agg[k].empresaUSD||0).toFixed(2)), backgroundColor: accent, borderRadius:4 },
    ]},
    options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false}}, scales:{ y:{ ticks:{ callback:v=>'US$ '+v } } } }
  });

  const porVenta = { nueva:0, renovacion:0 };
  const porVentaUSD2 = { nueva:0, renovacion:0 };
  state.ventas.filter(ventaSeguroActiva).forEach(v=>{
    if(v.moneda==='USD') porVentaUSD2[v.tipoVenta] = (porVentaUSD2[v.tipoVenta]||0) + (Number(v.comisionTotal)||0);
    else porVenta[v.tipoVenta] = (porVenta[v.tipoVenta]||0) + (Number(v.comisionTotal)||0);
  });
  charts.tipoVenta = new Chart(document.getElementById('chartTipoVenta'), {
    type:'doughnut',
    data:{ labels:['Ventas nuevas','Renovaciones'], datasets:[{ data:[porVenta.nueva||0, porVenta.renovacion||0], backgroundColor:[primary, accent] }] },
    options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{position:'bottom', labels:{boxWidth:10,font:{size:11}}}} }
  });

  const elTipoVentaUSD = document.getElementById('chartTipoVentaUSD');
  if(elTipoVentaUSD) charts.tipoVentaUSD = new Chart(elTipoVentaUSD, {
    type:'doughnut',
    data:{ labels:['Ventas nuevas','Renovaciones'], datasets:[{ data:[porVentaUSD2.nueva||0, porVentaUSD2.renovacion||0], backgroundColor:[primary, accent] }] },
    options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false}} }
  });

  const ramoPalette = oscuro
    ? ['#3E9179','#5FA98D','#8FBFA9','#D9A85E','#C9895A','#8FAA9E','#E2836F','#9B8FD6','#6BAFC4','#C48A2D','#7A9E6B','#B08FA6','#4A7C8C','#8DA36B','#D4A868','#B65C4F','#7C6F9E','#5A8296','#A0A870']
    : ['#1F4B41','#3E7A68','#5FA98D','#8FBFA9','#B8823D','#D4A868','#8A968F','#A8483A','#6B5B95','#4A7C8C','#C9895A','#7A5C61','#9B7E46','#5A8296','#3F5E4A','#B65C4F','#7C6F9E','#8DA36B','#C48A2D'];
  const ramoDatasets = todosLosProductos().map((r,idx)=>({
    label: r.label,
    backgroundColor: ramoPalette[idx % ramoPalette.length],
    data: keys.map(k=> state.ventas.filter(v=> ventaActiva(v) && v.tipoProducto===r.id && monthKey(v.fechaVenta)===k).length)
  })).filter((ds)=> ds.data.some(n=>n>0));
  charts.ramo = new Chart(document.getElementById('chartRamo'), {
    type:'bar',
    data:{ labels: keys.map(monthLabel), datasets: ramoDatasets },
    options:{ responsive:true, maintainAspectRatio:false, scales:{ x:{ stacked:true }, y:{ stacked:true, ticks:{ precision:0 } } }, plugins:{ legend:{ position:'bottom', labels:{ boxWidth:10, font:{size:10} } } } }
  });
}

function generarResumenTextoNetpolizas(){
  const meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const hoy = new Date();
  const curKey = todayISO().slice(0,7);
  const prod = produccionMes(curKey);
  const cobradoMesInicio = cobradoEnMes(misVentas(state.ventas).filter(ventaSeguroActiva), curKey);
  const cobradoEsteMes = cobradoMesInicio.ventas;
  const comisionCobradaPEN = cobradoMesInicio.PEN;
  const comisionCobradaUSD = cobradoMesInicio.USD;

  const pendientesRenovar = misVentas(state.ventas).filter(v=>ventaSeguroActiva(v) && v.vigenciaFin && v.vigenciaFin < todayISO());

  const atrasadas90 = misVentas(state.ventas).filter(v=>ventaSeguroActiva(v) && estaAtrasada(v) && diasAtrasoVenta(v)<=90);
  const pendientePagoPEN = atrasadas90.filter(v=>v.moneda!=='USD').reduce((s,v)=> s + (v.primaBruta ? Number(v.primaBruta)/(v.cantidadCuotas||1) : 0), 0);
  const pendientePagoUSD = atrasadas90.filter(v=>v.moneda==='USD').reduce((s,v)=> s + (v.primaBruta ? Number(v.primaBruta)/(v.cantidadCuotas||1) : 0), 0);

  const mesSiguiente = new Date(hoy.getFullYear(), hoy.getMonth()+1, 1);
  const keySiguiente = mesSiguiente.toISOString().slice(0,7);
  const vencenProxMes = misVentas(state.ventas).filter(v=>ventaSeguroActiva(v) && v.vigenciaFin && v.vigenciaFin.slice(0,7)===keySiguiente).sort((a,b)=>(a.vigenciaFin||'').localeCompare(b.vigenciaFin||''));

  let texto = `Hola\n\nEste es tu resumen de FG Seguros:\n\n`;
  texto += `Pendientes por renovar\n${pendientesRenovar.length} pólizas\n\n`;
  texto += `Pendientes de pago hasta 90 días de retraso al ${fmtDate(todayISO())}\nMoneda local: S/ ${pendientePagoPEN.toFixed(2)}\nDólares: US$ ${pendientePagoUSD.toFixed(2)}\n\n`;
  texto += `Producción mes ${meses[hoy.getMonth()].toUpperCase()} ${hoy.getFullYear()}\nMoneda local: S/ ${prod.primaNetaPEN.toFixed(2)}\nDólares: US$ ${prod.primaNetaUSD.toFixed(2)}\n\n`;
  texto += `Comisiones cobradas ${meses[hoy.getMonth()].toUpperCase()} ${hoy.getFullYear()}\nMoneda local: S/ ${comisionCobradaPEN.toFixed(2)}\nDólares: US$ ${comisionCobradaUSD.toFixed(2)}\n\n`;
  texto += `Pólizas que vencen ${meses[mesSiguiente.getMonth()].toUpperCase()} ${mesSiguiente.getFullYear()}\n`;
  if(vencenProxMes.length===0){
    texto += 'Ninguna póliza vence el próximo mes.\n';
  } else {
    texto += 'Fin de Vigencia | Póliza | Producto | Compañía | Contratante | Descripción\n';
    vencenProxMes.forEach(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      const desc = [v.vehMarca, v.vehModelo, v.vehPlaca].filter(Boolean).join(' ');
      texto += `${fmtDate(v.vigenciaFin)} | ${v.numeroPoliza||folioV(v.folio)} | ${prodLabel(v.tipoProducto)} | ${v.aseguradora||''} | ${cli?cli.nombre:''} | ${desc}\n`;
    });
  }
  texto += `\nEste resumen fue generado desde tu CRM. Cópialo y pégalo en tu correo.\n\nSaludos.`;
  return texto;
}
function abrirEnvioMasivoCobranza(lista){
  if(lista.length===0){ alert('No hay clientes con teléfono registrado en la lista actual de cobranzas.'); return; }
  const host = document.createElement('div'); host.id = 'envioMasivoHost';
  let idx = 0, enviados = 0;
  const pintar = () => {
    if(idx >= lista.length){
      host.innerHTML = `
        <div class="modal-backdrop"><div class="modal">
          <h2>✓ Listo</h2>
          <p class="modal-hint">Se enviaron recordatorios a ${enviados} de ${lista.length} cliente(s).</p>
          <div class="modal-actions"><button class="btn btn-primary" id="envioMasivoCerrar">Cerrar</button></div>
        </div></div>`;
      document.getElementById('envioMasivoCerrar').onclick = () => { host.remove(); render(); };
      return;
    }
    const item = lista[idx];
    host.innerHTML = `
      <div class="modal-backdrop"><div class="modal">
        <h2>📲 Recordatorios de cobranza</h2>
        <p class="modal-hint">Cliente ${idx+1} de ${lista.length} — se abrirá WhatsApp con el mensaje ya escrito, solo confirma el envío allá.</p>
        <div class="card" style="padding:12px;margin-bottom:10px;">
          <div style="font-weight:600;">${item.cliente?item.cliente.nombre:'—'}</div>
          <div class="hint" style="margin-top:2px;">${item.telefono} · Póliza ${item.venta.numeroPoliza||'—'} · ${diasAtrasoVenta(item.venta)} días de atraso</div>
        </div>
        <div class="modal-actions">
          <button class="btn" id="envioMasivoOmitir">Omitir</button>
          <button class="btn" id="envioMasivoCerrarAhora">Cerrar</button>
          <button class="btn btn-primary" id="envioMasivoEnviar">Abrir WhatsApp y continuar</button>
        </div>
      </div></div>`;
    document.getElementById('envioMasivoOmitir').onclick = () => { idx++; pintar(); };
    document.getElementById('envioMasivoCerrarAhora').onclick = () => host.remove();
    document.getElementById('envioMasivoEnviar').onclick = () => {
      window.open(linkWhatsApp(item.telefono, mensajeCobranza(item.venta, item.cliente)), '_blank');
      // igual que el envío individual: cada recordatorio queda anotado en la bitácora (Cobranzas)
      registrarGestionRapida({ ventaId: item.venta.id, area:'Cobranzas', accion:'WhatsApp de cobranza enviado (envío masivo)', resultado:'Recordatorio de cuota pendiente' });
      save();
      enviados++; idx++; pintar();
    };
  };
  document.getElementById('crm-app').appendChild(host);
  pintar();
}
function abrirVerComo(){
  const host = document.createElement('div'); host.id = 'verComoHost';
  const opciones = [
    ...state.asesores.filter(a=>a.usuario).map(a=>({ value:`asesor:${a.id}`, label:`${a.nombre} (Asesor)` })),
    ...state.ejecutivas.filter(e=>e.usuario).map(e=>({ value:`ejecutiva:${e.id}`, label:`${e.nombre} (Ejecutiva)` })),
  ];
  host.innerHTML = `
    <div class="modal-backdrop"><div class="modal">
      <h2>👁 Ver como...</h2>
      <p class="modal-hint">Vas a ver el sistema exactamente como lo vería esa persona, sin cerrar tu sesión. Puedes volver a tu vista de administrador en cualquier momento con el botón "Volver a mi vista".</p>
      ${opciones.length===0 ? `<div class="hint">Aún no tienes asesores ni ejecutivas con acceso creado.</div>` : `
      <div class="field"><label>Selecciona a quién simular</label><select id="verComoSelect" style="width:100%;">${opciones.map(o=>`<option value="${o.value}">${o.label}</option>`).join('')}</select></div>
      `}
      <div class="modal-actions"><button class="btn" id="verComoCancelar">Cancelar</button>${opciones.length? `<button class="btn btn-primary" id="verComoConfirmar">Ver como</button>` : ''}</div>
    </div></div>`;
  document.getElementById('crm-app').appendChild(host);
  document.getElementById('verComoCancelar').onclick = () => host.remove();
  const btnConfirmar = document.getElementById('verComoConfirmar');
  if(btnConfirmar) btnConfirmar.onclick = () => {
    const [rol, id] = document.getElementById('verComoSelect').value.split(':');
    if(rol==='asesor'){ const a = state.asesores.find(x=>x.id===id); vistaComo = { rol:'asesor', asesorId:a.id, nombre:a.nombre }; }
    else { const e = state.ejecutivas.find(x=>x.id===id); vistaComo = { rol:'ejecutiva', ejecutivaId:e.id, nombre:e.nombre }; }
    tab = 'dashboard';
    host.remove();
    render();
  };
}
function mostrarResumenNetpolizas(){
  const texto = generarResumenTextoNetpolizas();
  const host = document.createElement('div'); host.id = 'resumenHost';
  host.innerHTML = `
    <div class="modal-backdrop"><div class="modal" style="max-width:640px;">
      <h2>📧 Resumen para correo</h2>
      <p class="modal-hint">Cópialo y pégalo en un nuevo correo — igual al que te llegaba de NETPOLIZAS.</p>
      <textarea id="resumenTexto" style="width:100%;height:340px;font-family:monospace;font-size:12.5px;" readonly>${texto}</textarea>
      <div class="modal-actions"><button class="btn btn-primary" id="resumenCopiar">📋 Copiar todo</button><button class="btn" id="resumenCerrar">Cerrar</button></div>
    </div></div>`;
  document.getElementById('crm-app').appendChild(host);
  document.getElementById('resumenCopiar').onclick = () => {
    const ta = document.getElementById('resumenTexto');
    ta.select();
    navigator.clipboard.writeText(ta.value).then(()=>{
      const btn = document.getElementById('resumenCopiar'); btn.textContent = '✅ Copiado';
      setTimeout(()=>{ btn.textContent = '📋 Copiar todo'; }, 2000);
    }).catch(()=>{ document.execCommand('copy'); });
  };
  document.getElementById('resumenCerrar').onclick = () => host.remove();
}
function generarReporteAnualPDF(){
  const añoActual = String(new Date().getFullYear());
  const añosDisponibles = Array.from(new Set([añoActual, ...state.ventas.map(v=>(v.fechaVenta||'').slice(0,4)).filter(Boolean)])).sort((a,b)=>b.localeCompare(a));
  const añoElegido = prompt(`¿Qué año quieres en el reporte?\n\nAños disponibles: ${añosDisponibles.join(', ')}`, añoActual);
  if(!añoElegido) return;
  const ventasAño = misVentas(state.ventas).filter(v=>ventaSeguroActiva(v) && (v.fechaVenta||'').slice(0,4)===añoElegido);
  const totalPEN = ventasAño.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+(Number(v.comisionTotal)||0),0);
  const totalUSD = ventasAño.filter(v=>v.moneda==='USD').reduce((s,v)=>s+(Number(v.comisionTotal)||0),0);
  const comisionFGPEN = ventasAño.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+comisionFG(v),0);
  const comisionFGUSD = ventasAño.filter(v=>v.moneda==='USD').reduce((s,v)=>s+comisionFG(v),0);
  const comisionAsesorPEN = ventasAño.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+comisionAsesor(v),0);
  const comisionAsesorUSD = ventasAño.filter(v=>v.moneda==='USD').reduce((s,v)=>s+comisionAsesor(v),0);
  const nuevas = ventasAño.filter(v=>v.tipoVenta==='nueva').length;
  const renovaciones = ventasAño.filter(v=>v.tipoVenta==='renovacion').length;
  const clientesActivosAño = new Set(ventasAño.map(v=>v.clienteId)).size;
  const porAseguradora = {};
  ventasAño.forEach(v=>{
    const key = v.aseguradora || 'Sin especificar';
    if(!porAseguradora[key]) porAseguradora[key] = { pen:0, usd:0, count:0 };
    if(v.moneda==='USD') porAseguradora[key].usd += comisionFG(v); else porAseguradora[key].pen += comisionFG(v);
    porAseguradora[key].count += 1;
  });
  const rankingAseguradoras = Object.entries(porAseguradora).sort((a,b)=> (b[1].pen+b[1].usd) - (a[1].pen+a[1].usd));

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  doc.setFontSize(16); doc.text(`Reporte Anual — Año ${añoElegido}`, 14, 18);
  doc.setFontSize(10); doc.text(`FG Seguros — Generado el ${fmtDate(todayISO())}`, 14, 25);
  doc.autoTable({ startY: 32, head: [['Indicador','Soles (S/)','Dólares (US$)']], body: [
    ['Total ventas registradas', String(ventasAño.length), ''],
    ['Ventas nuevas / Renovaciones', `${nuevas} / ${renovaciones}`, ''],
    ['Clientes atendidos este año', String(clientesActivosAño), ''],
    ['Comisión total (100%)', totalPEN.toFixed(2), totalUSD.toFixed(2)],
    ['Comisión FG (empresa)', comisionFGPEN.toFixed(2), comisionFGUSD.toFixed(2)],
    ['Comisión pagada a asesores', comisionAsesorPEN.toFixed(2), comisionAsesorUSD.toFixed(2)],
    ['Utilidad neta FG', (comisionFGPEN-comisionAsesorPEN).toFixed(2), (comisionFGUSD-comisionAsesorUSD).toFixed(2)],
  ]});
  doc.text('Comisión FG por aseguradora:', 14, doc.lastAutoTable.finalY + 12);
  doc.autoTable({ startY: doc.lastAutoTable.finalY + 16, head: [['Aseguradora','# Ventas','S/','US$']], body: rankingAseguradoras.map(([n,d])=>[n, String(d.count), d.pen.toFixed(2), d.usd.toFixed(2)]) });
  doc.save(`reporte-anual-${añoElegido}.pdf`);
}
function wireDashboard(){
  const btnIrComisiones = document.getElementById('btnIrAComisionesPorAprobar'); if(btnIrComisiones) btnIrComisiones.onclick = () => {
    filtroVSoloSinAprobar = true;
    tab = 'ventas_seguros';
    render();
  };
  wireBandejaContactos();
  const btnRepAnual = document.getElementById('btnReporteAnual'); if(btnRepAnual) btnRepAnual.onclick = generarReporteAnualPDF;
  const btnResumenNet = document.getElementById('btnResumenNetpolizas'); if(btnResumenNet) btnResumenNet.onclick = mostrarResumenNetpolizas;
  const btnGasto = document.getElementById('btnRegistrarGasto'); if(btnGasto) btnGasto.onclick = () => {
    const concepto = prompt('¿En qué se gastó? (ej. Publicidad Facebook, útiles de oficina)');
    if(!concepto || !concepto.trim()) return;
    const montoTxt = prompt('¿Cuánto? (solo el número)');
    const monto = parseFloat(montoTxt);
    if(!monto || monto<=0){ alert('Monto inválido.'); return; }
    const moneda = confirm('¿Es en dólares? Aceptar = Dólares, Cancelar = Soles') ? 'USD' : 'PEN';
    state.gastos.push({ id: uid(), fecha: todayISO(), concepto: concepto.trim(), monto, moneda });
    save(); render();
  };
  document.querySelectorAll('[data-borrar-gasto]').forEach(a=> a.onclick = (e) => {
    e.preventDefault();
    if(!confirm('¿Eliminar este gasto?')) return;
    state.gastos = state.gastos.filter(g=>g.id!==a.dataset.borrarGasto);
    save(); render();
  });
  const btn = document.getElementById('btnEditarMetas'); if(btn) btn.onclick = () => { editing = {type:'metas'}; render(); };
  const btnResp = document.getElementById('btnRespaldoRecordatorio'); if(btnResp) btnResp.onclick = descargarRespaldo;
  const btnVerCobrosDash = document.getElementById('btnVerCobrosPendientesDashboard'); if(btnVerCobrosDash) btnVerCobrosDash.onclick = () => { filtroCobroEstado='pendiente'; tab='cobro_comisiones'; render(); };
  const btnVerBeneficiosDash = document.getElementById('btnVerBeneficiosDashboard'); if(btnVerBeneficiosDash) btnVerBeneficiosDash.onclick = () => { filtroSoatVista='beneficios'; tab='soat'; render(); };
  const btnArch = document.getElementById('btnArchivarVentas'); if(btnArch) btnArch.onclick = archivarVentasAntiguas;
  const btnDescArch = document.getElementById('btnDescargarArchivadas'); if(btnDescArch) btnDescArch.onclick = descargarVentasArchivadas;
  const sel = document.getElementById('fRankingPeriodo'); if(sel) sel.onchange = e => { rankingPeriodo = e.target.value; render(); };
  document.querySelectorAll('[data-goto]').forEach(a=> a.onclick = (e) => { e.preventDefault(); tab = a.dataset.goto; render(); });
  document.querySelectorAll('[data-tarea-wa-cuota]').forEach(b=> b.onclick = () => {
    const v = state.ventas.find(v=>v.id===b.dataset.tareaWaCuota);
    if(!v) return;
    const cli = state.clientes.find(c=>c.id===v.clienteId);
    const mensaje = `Estimado(a) ${cli?cli.nombre:'cliente'},\n\nLe recordamos que tiene una cuota pendiente de pago de su póliza ${v.numeroPoliza||''} (${prodLabel(v.tipoProducto)}${v.aseguradora?' - '+v.aseguradora:''}).\n${v.proximaCuotaFecha ? 'Fecha de vencimiento: '+fmtDate(v.proximaCuotaFecha)+'.' : ''}\n\nPor favor regularice a la brevedad para evitar la pérdida de cobertura.\n\nQuedamos atentos.`;
    const tel = cli ? (cli.celular1||cli.telefono||'') : '';
    window.open(linkWhatsApp(tel, mensaje), '_blank');
  });
  document.querySelectorAll('[data-tarea-wa-renov]').forEach(b=> b.onclick = () => {
    const v = state.ventas.find(v=>v.id===b.dataset.tareaWaRenov);
    if(!v) return;
    const cli = state.clientes.find(c=>c.id===v.clienteId);
    const mensaje = `Estimado(a) ${cli?cli.nombre:'cliente'},\n\nLe recordamos que su ${prodLabel(v.tipoProducto)} con ${v.aseguradora||'nuestra compañía'} vence el ${fmtDate(v.vigenciaFin)}.\nPor favor coordine con nosotros la renovación para evitar interrupciones en su cobertura.\n\nQuedamos atentos.`;
    const tel = cli ? (cli.celular1||cli.telefono||'') : '';
    window.open(linkWhatsApp(tel, mensaje), '_blank');
  });
  document.querySelectorAll('[data-tarea-wa-cumple]').forEach(b=> b.onclick = () => {
    const cli = state.clientes.find(c=>c.id===b.dataset.tareaWaCumple);
    if(!cli) return;
    const mensaje = `¡Feliz cumpleaños, ${cli.nombre}! 🎉 Te deseamos un día increíble. Un gran abrazo de parte de todo el equipo.`;
    window.open(linkWhatsApp(cli.celular1||cli.telefono||'', mensaje), '_blank');
  });
  const btnWA = document.getElementById('btnWhatsAppResumen'); if(btnWA) btnWA.onclick = () => {
    const alertas = alertasPendientes();
    const partes = [];
    if(alertas.cuotasAtrasadas.length) partes.push(`${alertas.cuotasAtrasadas.length} póliza(s) con cuotas atrasadas`);
    if(alertas.porVencer.length) partes.push(`${alertas.porVencer.length} póliza(s) por vencer en 30 días`);
    const mensaje = `FG Seguros — Avisos pendientes:\n${partes.map(p=>'• '+p).join('\n')}`;
    const numero = obtenerWhatsAppAdmin();
    if(!numero) return;
    window.open(linkWhatsApp(numero, mensaje), '_blank');
  };
}

