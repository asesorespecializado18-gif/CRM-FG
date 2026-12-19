// ---------------- persistencia ----------------
let nubeSinPermiso = false; // true si la nube rechazó la lectura por no haber iniciado sesión
let usandoNube = false;
function actualizarIndicadorNube(estado){
  usandoNube = estado==='ok';
  const el = document.getElementById('indicadorNube');
  if(!el) return;
  if(estado==='ok'){ el.textContent = '☁️ Guardado en la nube'; el.style.color = 'var(--primary,#1F4B41)'; }
  else if(estado==='local'){ el.textContent = '⚠️ Guardado solo en este dispositivo (sin conexión)'; el.style.color = '#A8483A'; }
  else if(estado==='guardando'){ el.textContent = '☁️ Guardando…'; el.style.color = 'var(--ink-faint,#8A968F)'; }
}
let ultimoGuardado = { clientes:{}, ventas:{}, asesores:{}, siniestros:{} };
function snapshotGuardado(){
  ultimoGuardado = {
    clientes: Object.fromEntries(state.clientes.map(c=>[c.id, JSON.stringify(c)])),
    ventas: Object.fromEntries(state.ventas.map(v=>[v.id, JSON.stringify(v)])),
    asesores: Object.fromEntries(state.asesores.map(a=>[a.id, JSON.stringify(a)])),
    siniestros: Object.fromEntries(state.siniestros.map(s=>[s.id, JSON.stringify(s)])),
    auditoria: Object.fromEntries((state.auditoria||[]).map(a=>[a.id, JSON.stringify(a)])),
    papelera: Object.fromEntries((state.papelera||[]).map(p=>[p.id, JSON.stringify(p)])),
    gestiones: Object.fromEntries((state.gestiones||[]).map(g=>[g.id, JSON.stringify(g)])),
    cotizaciones: Object.fromEntries((state.cotizaciones||[]).map(c=>[c.id, JSON.stringify(c)])),
  };
}
function coreState(){
  const { clientes, ventas, asesores, siniestros, auditoria, papelera, gestiones, cotizaciones, ...resto } = state;
  return resto;
}
// Historial de cambios reciente: lo de los últimos meses (el campo fecha es ISO, así que se puede filtrar por texto)
function consultaAuditoriaReciente(){ return FB_AUDITORIA_COL().where('fecha', '>=', fechaCorteAuditoria()); }
// Fecha de alta "según el historial" de clientes antiguos (registrados hace más de 3 meses): se lee en segundo plano
// solo de los registros de creación de clientes, y se guarda en memoria (no modifica ninguna ficha).
async function cargarAltasHistoricasClientes(){
  if(!fbDb) return;
  try{
    const snap = await FB_AUDITORIA_COL().where('entidad', '==', 'cliente').where('accion', '==', 'crear').get();
    const mapa = {};
    snap.docs.forEach(d=>{ const a = d.data(); if(a && a.entidadId && (!mapa[a.entidadId] || String(a.fecha) < String(mapa[a.entidadId].fecha))) mapa[a.entidadId] = { fecha: a.fecha, autor: a.autor || '' }; });
    altasHistoricasClientes = mapa;
  }catch(e){ console.warn('No se pudieron leer las altas antiguas de clientes', e); }
}
// Historial completo (para "Ver historial completo"): se consulta en la nube entre dos fechas (AAAA-MM-DD, ambas opcionales)
async function consultarHistorialCompleto(desde, hasta){
  if(!fbDb) return (state.auditoria||[]).filter(a=> (!desde || String(a.fecha) >= desde) && (!hasta || String(a.fecha) <= hasta + 'T99'));
  let q = FB_AUDITORIA_COL();
  if(desde) q = q.where('fecha', '>=', desde);
  if(hasta) q = q.where('fecha', '<=', hasta + 'T99');
  const snap = await q.get();
  return snap.docs.map(d=>d.data()).sort((a,b)=> String(b.fecha||'').localeCompare(String(a.fecha||'')));
}
async function load(opts){
  try{
    let cargadoDeNube = false;
    nubeSinPermiso = false;
    if(fbDb){
      try{
        const coreSnap = await FB_DOC_REF().get();
        if(coreSnap.exists && coreSnap.data().migradoARegistros){
          // ---- Arquitectura nueva: cada cliente/venta es su propio registro ----
          const [clientesSnap, ventasSnap, asesoresSnap, siniestrosSnap] = await Promise.all([
            FB_CLIENTES_COL().get(), FB_VENTAS_COL().get(), FB_ASESORES_COL().get(), FB_SINIESTROS_COL().get()
          ]);
          const core = coreSnap.data().core || {};
          state = Object.assign({clientes:[],asesores:[],ventas:[],siniestros:[],folioVenta:0,folioSiniestro:0,metas:{general:0,porAsesor:{}},aseguradoras:ASEGURADORAS_DEFAULT.slice(),oficinas:[],tipoCambio:3.75,productosPersonalizados:[],tema:'claro',auth:{email:'asesorespecializado18@gmail.com',dni:'46806411',passwordHash:null}}, core);
          state.clientes = clientesSnap.docs.map(d=>d.data());
          state.ventas = ventasSnap.docs.map(d=>d.data());
          state.asesores = asesoresSnap.docs.map(d=>d.data());
          state.siniestros = siniestrosSnap.docs.map(d=>d.data());
          // Historial y papelera: antes vivían dentro del documento principal; ahora tienen colección propia
          let migrarHistorial = false;
          try{
            // Del historial de cambios solo se cargan los últimos meses (todo lo anterior sigue en la nube y se ve con "Ver historial completo")
            const [audSnap, papSnap, audAlguno] = await Promise.all([consultaAuditoriaReciente().get(), FB_PAPELERA_COL().get(), FB_AUDITORIA_COL().limit(1).get()]);
            if(audAlguno.empty && papSnap.empty && ((core.auditoria||[]).length || (core.papelera||[]).length)){
              migrarHistorial = true; // primera vez: se toman del documento principal y se suben a sus colecciones
            } else {
              state.auditoria = audSnap.docs.map(d=>d.data());
              state.papelera = papSnap.docs.map(d=>d.data());
            }
          }catch(e){ console.warn('No se pudo leer historial/papelera', e); }
          try{ const gesSnap = await FB_GESTIONES_COL().get(); state.gestiones = gesSnap.docs.map(d=>d.data()); }
          catch(e){ console.warn('No se pudieron leer las gestiones', e); }
          try{ const cotSnap = await FB_COTIZACIONES_COL().get(); state.cotizaciones = cotSnap.docs.map(d=>d.data()); }
          catch(e){ console.warn('No se pudieron leer las cotizaciones', e); }
          aplicarMigracionesState();
          asegurarIdsHistorial();
          ordenarHistorial();
          try{
            const cont = await FB_CONTADORES_REF().get();
            if(cont.exists){
              state.folioVenta = Math.max(Number(state.folioVenta)||0, Number(cont.data().venta)||0);
              state.folioSiniestro = Math.max(Number(state.folioSiniestro)||0, Number(cont.data().siniestro)||0);
            }
          }catch(e){ console.warn('No se pudo leer el contador de folios', e); }
          // nunca por debajo del folio más alto existente
          state.folioVenta = Math.max(Number(state.folioVenta)||0, ...state.ventas.map(v=>Number(v.folio)||0));
          state.folioSiniestro = Math.max(Number(state.folioSiniestro)||0, ...state.siniestros.map(x=>Number(x.folio)||0));
          snapshotGuardado();
          cargarAltasHistoricasClientes();
          if(migrarHistorial){ ultimoGuardado.auditoria = {}; ultimoGuardado.papelera = {}; setTimeout(()=>save(), 1500); }
          coreGuardado = JSON.stringify(coreState());
          cargadoDeNube = true;
          actualizarIndicadorNube('ok');
        } else if(coreSnap.exists && coreSnap.data().json){
          // ---- Datos en el formato viejo (un solo documento) — migrar automáticamente ----
          const d = JSON.parse(coreSnap.data().json);
          state = Object.assign({clientes:[],asesores:[],ventas:[],siniestros:[],folioVenta:0,folioSiniestro:0,metas:{general:0,porAsesor:{}},aseguradoras:ASEGURADORAS_DEFAULT.slice(),oficinas:[],tipoCambio:3.75,productosPersonalizados:[],tema:'claro',auth:{email:'asesorespecializado18@gmail.com',dni:'46806411',passwordHash:null}}, d);
          aplicarMigracionesState();
          ultimoGuardado = { clientes:{}, ventas:{}, asesores:{}, siniestros:{} }; // forzar que se escriba todo en la primera migración
          cargadoDeNube = true;
          console.log('Migrando almacenamiento a registros individuales…');
          await save(true);
          actualizarIndicadorNube('ok');
        }
      }catch(e){
        if(e && e.code==='permission-denied') nubeSinPermiso = true; // aún no inició sesión: la base de datos está protegida
        console.error('No se pudo leer de Firebase, se usará el respaldo local', e);
      }
    }
    if(!cargadoDeNube){
      let raw = null;
      if(window.storage && typeof window.storage.get==='function'){
        const res = await window.storage.get('crm-data', false);
        raw = res && res.value;
      } else {
        raw = localStorage.getItem('crm-data');
      }
      if(raw){
        const d = JSON.parse(raw);
        state = Object.assign({clientes:[],asesores:[],ventas:[],siniestros:[],folioVenta:0,folioSiniestro:0,metas:{general:0,porAsesor:{}},aseguradoras:ASEGURADORAS_DEFAULT.slice(),oficinas:[],tipoCambio:3.75,productosPersonalizados:[],tema:'claro',auth:{email:'asesorespecializado18@gmail.com',dni:'46806411',passwordHash:null}}, d);
        aplicarMigracionesState();
        snapshotGuardado();
        if(fbDb) actualizarIndicadorNube('local');
      }
    }
  }catch(e){ console.error('No se pudo cargar', e); }
  if(opts && opts.sinRender) return;
  if(!nubeSinPermiso && !fbAuth) seedIfEmpty(); // con inicio de sesión de Firebase nunca se crean datos de ejemplo
  checkAuthAndRender();
}
document.addEventListener('keydown', (e) => {
  if((e.ctrlKey || e.metaKey) && (e.key==='k' || e.key==='K')){
    e.preventDefault();
    const buscador = document.getElementById('buscadorGlobal');
    if(buscador){ buscador.focus(); buscador.select(); }
  }
});
function aplicarMigracionesState(){
  if(!Array.isArray(state.gestiones)) state.gestiones = [];
  if(!Array.isArray(state.cotizaciones)) state.cotizaciones = [];
  if(!state.productosPersonalizados) state.productosPersonalizados = [];
  if(!state.metas) state.metas = { general:0, porAsesor:{} };
  if(!state.metas.porAsesor) state.metas.porAsesor = {};
  if(!state.aseguradorasMigradas3){ state.aseguradoras = ASEGURADORAS_DEFAULT.slice(); state.aseguradorasMigradas3 = true; }
  else if(!state.aseguradoras || !state.aseguradoras.length) state.aseguradoras = ASEGURADORAS_DEFAULT.slice();
  if(!state.marcasModelosMigrados8){
    state.marcasVehiculo = Array.from(new Set([...MARCAS_VEHICULO_DEFAULT, ...(state.marcasVehiculo||[])]));
    // migración: pasar de lista plana de modelos (antigua) a modelosPorMarca{marca: [modelos]}
    const modelosPorMarca = {};
    Object.entries(MODELOS_POR_MARCA_DEFAULT).forEach(([marca, modelos])=>{ modelosPorMarca[marca] = modelos.slice(); });
    if(state.modelosPorMarca){
      Object.entries(state.modelosPorMarca).forEach(([marca, modelos])=>{
        modelosPorMarca[marca] = Array.from(new Set([...(modelosPorMarca[marca]||[]), ...modelos]));
      });
    }
    state.modelosPorMarca = modelosPorMarca;
    delete state.modelosVehiculo;
    state.marcasModelosMigrados8 = true;
  } else {
    if(!state.marcasVehiculo || !state.marcasVehiculo.length) state.marcasVehiculo = MARCAS_VEHICULO_DEFAULT.slice();
    if(!state.modelosPorMarca) state.modelosPorMarca = {};
  }
  if(!state.entidadesEndosatarias || !state.entidadesEndosatarias.length) state.entidadesEndosatarias = ENTIDADES_ENDOSATARIAS_PERU.slice();
  if(!state.oficinas) state.oficinas = [];
  if(!state.gastos) state.gastos = [];
  if(!state.ejecutivas) state.ejecutivas = [];
  if(!state.comisionesAprobacionMigrada){
    state.ventas.forEach(v=>{ if(v.comisionAprobada===undefined) v.comisionAprobada = true; });
    state.comisionesAprobacionMigrada = true;
  }
  if(!state.siniestros) state.siniestros = [];
  depurarPapelera(); // quita lo vencido (+30 días) y los PDF incrustados para no superar el límite de la nube
  if(!state.folioSiniestro) state.folioSiniestro = 0;
  if(!state.tema) state.tema = 'claro';
  if(!state.auth) state.auth = { email:'asesorespecializado18@gmail.com', dni:'46806411', passwordHash:null };
  if(!state.auth.dni) state.auth.dni = '46806411';
  if(!state.tipoDocumentoMigrado && Array.isArray(state.clientes)){
    state.clientes.forEach(c=>{
      if(!c.tipoDocumento){
        const soloNumeros = String(c.documento||'').replace(/\D/g,'');
        c.tipoDocumento = soloNumeros.length===11 ? 'RUC' : soloNumeros.length===8 ? 'DNI' : 'DNI';
      }
      if(!c.id) c.id = uid();
    });
    state.tipoDocumentoMigrado = true;
  }
  state.ventas.forEach(v=>{ if(!v.id) v.id = uid(); });
  state.asesores.forEach(a=>{ if(!a.id) a.id = uid(); });
  state.siniestros.forEach(s=>{ if(!s.id) s.id = uid(); });
  asegurarIdsHistorial();
}
let saveTimer=null;
// Control de concurrencia del guardado en la nube:
// - Solo un guardado a la vez. Si llega otro cambio mientras se sube, se vuelve a guardar al terminar.
// - "ultimoGuardado" solo se actualiza con lo que REALMENTE se envió (antes se tomaba una foto del estado
//   completo al terminar, y los cambios hechos durante la subida quedaban marcados como guardados sin
//   haberse enviado: al recargar la página se perdían).
// ---- Folios seguros ----
// Cada venta/siniestro nuevo reserva su número en un contador compartido (transacción de Firestore).
// Si otro usuario ya usó ese número, se le asigna el siguiente libre. Así dos personas trabajando
// a la vez nunca obtienen el mismo folio.
async function reservarFoliosNuevos(){
  const prevV = ultimoGuardado.ventas || {}, prevS = ultimoGuardado.siniestros || {};
  const nuevasV = state.ventas.filter(v=>!prevV[v.id]).sort((a,b)=>(a.folio||0)-(b.folio||0));
  const nuevosS = state.siniestros.filter(x=>!prevS[x.id]).sort((a,b)=>(a.folio||0)-(b.folio||0));
  if(!nuevasV.length && !nuevosS.length) return [];
  const maxDe = (lista, filtro) => lista.filter(filtro).reduce((m,x)=>Math.max(m, Number(x.folio)||0), 0);
  const maxGuardadoV = maxDe(state.ventas, v=>prevV[v.id]);
  const maxGuardadoS = maxDe(state.siniestros, x=>prevS[x.id]);
  let asignaciones = [];
  let finalV = 0, finalS = 0;
  await fbDb.runTransaction(async tx => {
    const snap = await tx.get(FB_CONTADORES_REF());
    const d = snap.exists ? snap.data() : {};
    let cV = Math.max(Number(d.venta)||0, snap.exists ? 0 : maxGuardadoV);
    let cS = Math.max(Number(d.siniestro)||0, snap.exists ? 0 : maxGuardadoS);
    asignaciones = [];
    const asignar = (lista, todos, contador, tipo) => {
      let c = contador;
      lista.forEach(item=>{
        const f = Number(item.folio)||0;
        const repetido = todos.some(o=>o!==item && Number(o.folio)===f);
        if(f > c && !repetido){ c = f; }
        else { c = c + 1; asignaciones.push({ tipo, item, anterior: f, nuevo: c }); }
      });
      return c;
    };
    cV = asignar(nuevasV, state.ventas, cV, 'venta');
    cS = asignar(nuevosS, state.siniestros, cS, 'siniestro');
    finalV = cV; finalS = cS;
    tx.set(FB_CONTADORES_REF(), { venta: cV, siniestro: cS, actualizado: new Date().toISOString() }, { merge: true });
  });
  asignaciones.forEach(a=>{ a.item.folio = a.nuevo; });
  state.folioVenta = Math.max(Number(state.folioVenta)||0, finalV);
  state.folioSiniestro = Math.max(Number(state.folioSiniestro)||0, finalS);
  return asignaciones;
}
function avisarFoliosReasignados(asignaciones){
  if(!asignaciones || !asignaciones.length) return;
  const txt = asignaciones.map(a=> a.tipo==='venta' ? `${folioV(a.anterior)} → ${folioV(a.nuevo)}` : `Siniestro ${a.anterior} → ${a.nuevo}`).join(', ');
  console.warn('Folios reasignados porque otro usuario ya los había usado:', txt);
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1F4B41;color:#fff;padding:10px 16px;border-radius:10px;font-size:13px;z-index:9999;max-width:90vw;box-shadow:0 4px 16px rgba(0,0,0,.2);';
  host.textContent = `Otro usuario registró al mismo tiempo. Folio actualizado: ${txt}`;
  document.body.appendChild(host);
  setTimeout(()=>host.remove(), 8000);
  if(!document.querySelector('.modal-backdrop')) render();
}
// ---- Sincronización en tiempo real ----
// Escucha los cambios que hacen otros usuarios y los incorpora sin recargar la página.
// Regla de conflicto: si este dispositivo tiene un cambio propio aún sin subir en ese mismo registro,
// se conserva el cambio local (se subirá en el siguiente guardado).
let coreGuardado = null;
let escuchasNube = [];
let renderRemotoPendiente = false;
let cambiosRemotosContador = 0;
function jsonEstable(o){
  if(o===null || typeof o!=='object') return JSON.stringify(o);
  if(Array.isArray(o)) return '[' + o.map(jsonEstable).join(',') + ']';
  return '{' + Object.keys(o).sort().filter(k=>o[k]!==undefined).map(k=>JSON.stringify(k)+':'+jsonEstable(o[k])).join(',') + '}';
}
function puedeRenderizarAhora(){
  if(document.querySelector('.modal-backdrop') || document.getElementById('pagosVentaOverlay')) return false;
  const a = document.activeElement;
  if(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.id!=='buscadorGlobal') return false;
  return true;
}
function pedirRenderRemoto(){
  renderRemotoPendiente = true;
  if(puedeRenderizarAhora()) ejecutarRenderRemoto();
}
function ejecutarRenderRemoto(){
  if(!renderRemotoPendiente || !sesionIniciada) return;
  renderRemotoPendiente = false;
  const y = window.scrollY;
  try{ render(); }catch(e){ console.error(e); }
  window.scrollTo(0, y);
  const ind = document.getElementById('indicadorNube');
  if(ind && usandoNube){ ind.textContent = '🔄 Actualizado con cambios de otro usuario'; setTimeout(()=>actualizarIndicadorNube('ok'), 4000); }
}
setInterval(()=>{ if(renderRemotoPendiente && puedeRenderizarAhora()) ejecutarRenderRemoto(); }, 1500);
const primeraLecturaHecha = {};
function aplicarCambiosColeccion(clave, snap){
  if(snap.metadata.hasPendingWrites) return; // eco de nuestros propios cambios
  // la primera lectura trae lo mismo que ya se cargó al ingresar: no hace falta aplicarla
  if(!primeraLecturaHecha[clave]){ primeraLecturaHecha[clave] = true; return; }
  const prev = ultimoGuardado[clave] || (ultimoGuardado[clave] = {});
  let hubo = false;
  snap.docChanges().forEach(ch=>{
    const id = ch.doc.id;
    if(!Array.isArray(state[clave])) state[clave] = [];
    const lista = state[clave];
    const idx = lista.findIndex(x=>x.id===id);
    const local = idx>=0 ? lista[idx] : null;
    const localSinSubir = local ? (prev[id]!==JSON.stringify(local)) : false;
    if(ch.type==='removed'){
      if(local && !localSinSubir){ lista.splice(idx,1); delete prev[id]; hubo = true; }
      else if(!local) delete prev[id];
      return;
    }
    const remoto = ch.doc.data();
    if(local && jsonEstable(local)===jsonEstable(remoto)){ prev[id] = JSON.stringify(local); return; }
    if(localSinSubir) return;            // gana el cambio local pendiente
    if(!local && prev[id]) return;       // lo borramos aquí y aún no se sube el borrado
    if(local) lista[idx] = remoto; else lista.push(remoto);
    prev[id] = JSON.stringify(remoto);
    hubo = true;
  });
  if(hubo){
    if(clave==='auditoria' || clave==='papelera') ordenarHistorial();
    cambiosRemotosContador++; pedirRenderRemoto();
  }
}
function aplicarCambioCore(snap){
  if(snap.metadata.hasPendingWrites || !snap.exists) return;
  const remoto = (snap.data()||{}).core;
  if(!remoto) return;
  const actual = JSON.stringify(coreState());
  if(coreGuardado!==null && actual!==coreGuardado) return; // hay cambios locales sin subir
  const { auditoria: _a, papelera: _p, gestiones: _g, cotizaciones: _c, ...remotoSinHistorial } = remoto;
  if(jsonEstable(JSON.parse(actual))===jsonEstable(remotoSinHistorial)) return;
  const temaLocal = state.tema;
  Object.keys(remoto).forEach(k=>{ if(k!=='auditoria' && k!=='papelera' && k!=='gestiones' && k!=='cotizaciones') state[k] = remoto[k]; }); // esos tienen colección propia
  state.tema = temaLocal; // el tema claro/oscuro es preferencia de cada dispositivo
  aplicarMigracionesState();
  state.folioVenta = Math.max(Number(state.folioVenta)||0, ...state.ventas.map(v=>Number(v.folio)||0));
  coreGuardado = JSON.stringify(coreState());
  cambiosRemotosContador++;
  pedirRenderRemoto();
}
function iniciarSincronizacion(){
  if(!fbDb || escuchasNube.length || !usandoNube) return;
  const err = e => console.warn('Sincronización en tiempo real interrumpida', e);
  escuchasNube = [
    FB_CLIENTES_COL().onSnapshot({ includeMetadataChanges:false }, s=>aplicarCambiosColeccion('clientes', s), err),
    FB_VENTAS_COL().onSnapshot({ includeMetadataChanges:false }, s=>aplicarCambiosColeccion('ventas', s), err),
    FB_ASESORES_COL().onSnapshot({ includeMetadataChanges:false }, s=>aplicarCambiosColeccion('asesores', s), err),
    FB_SINIESTROS_COL().onSnapshot({ includeMetadataChanges:false }, s=>aplicarCambiosColeccion('siniestros', s), err),
    consultaAuditoriaReciente().onSnapshot({ includeMetadataChanges:false }, s=>aplicarCambiosColeccion('auditoria', s), err),
    FB_PAPELERA_COL().onSnapshot({ includeMetadataChanges:false }, s=>aplicarCambiosColeccion('papelera', s), err),
    FB_GESTIONES_COL().onSnapshot({ includeMetadataChanges:false }, s=>aplicarCambiosColeccion('gestiones', s), err),
    FB_COTIZACIONES_COL().onSnapshot({ includeMetadataChanges:false }, s=>aplicarCambiosColeccion('cotizaciones', s), err),
    FB_DOC_REF().onSnapshot({ includeMetadataChanges:false }, aplicarCambioCore, err),
  ];
}
function detenerSincronizacion(){ escuchasNube.forEach(u=>{ try{ u(); }catch(e){} }); escuchasNube = []; Object.keys(primeraLecturaHecha).forEach(k=>delete primeraLecturaHecha[k]); }
// ---- Aviso de versión nueva ----
let versionCargada = null, avisoVersionMostrado = false;
async function firmaVersion(){
  try{
    const r = await fetch(location.pathname + '?v=' + Date.now(), { method:'HEAD', cache:'no-store' });
    return r.headers.get('etag') || r.headers.get('last-modified') || null;
  }catch(e){ return null; }
}
async function revisarVersionNueva(){
  const f = await firmaVersion();
  if(!f) return;
  if(versionCargada===null){ versionCargada = f; return; }
  if(f!==versionCargada && !avisoVersionMostrado){
    avisoVersionMostrado = true;
    const b = document.createElement('div');
    b.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);background:#1F4B41;color:#fff;padding:10px 14px;border-radius:10px;font-size:13px;z-index:10000;box-shadow:0 4px 16px rgba(0,0,0,.25);display:flex;gap:10px;align-items:center;max-width:92vw;';
    b.innerHTML = '<span>Hay una versión nueva del CRM.</span><button class="btn btn-sm" style="background:#fff;color:#1F4B41;">Recargar</button>';
    b.querySelector('button').onclick = () => { save(true); setTimeout(()=>location.reload(), 600); };
    document.body.appendChild(b);
  }
}
revisarVersionNueva();
setInterval(revisarVersionNueva, 5*60*1000);
let guardadoEnCurso = false;
let guardadoPendiente = false;
function save(inmediato){
  clearTimeout(saveTimer);
  actualizarIndicadorNube('guardando');
  const ejecutar = async () => {
    if(guardadoEnCurso){ guardadoPendiente = true; return; }
    guardadoEnCurso = true;
    guardadoPendiente = false;
    try{
      const payload = JSON.stringify(state);
      // siempre guarda una copia local completa, por si se pierde la conexión
      try{
        if(window.storage && typeof window.storage.set==='function'){
          await window.storage.set('crm-data', payload, false);
        } else {
          localStorage.setItem('crm-data', payload);
        }
      }catch(e){ console.error('No se pudo guardar localmente', e); }
      if(!fbDb) return;
      try{
        asegurarIdsHistorial();
        let reasignados = [];
        try{ reasignados = await reservarFoliosNuevos(); }
        catch(e){ console.error('No se pudo reservar el folio en la nube; se usa el folio local', e); }
        if(reasignados.length){
          try{ localStorage.setItem('crm-data', JSON.stringify(state)); }catch(e){}
          setTimeout(()=>avisarFoliosReasignados(reasignados), 0);
        }
        const colecciones = [
          { clave:'clientes', col: FB_CLIENTES_COL(), items: state.clientes },
          { clave:'ventas', col: FB_VENTAS_COL(), items: state.ventas },
          { clave:'asesores', col: FB_ASESORES_COL(), items: state.asesores },
          { clave:'siniestros', col: FB_SINIESTROS_COL(), items: state.siniestros },
          { clave:'auditoria', col: FB_AUDITORIA_COL(), items: state.auditoria||[] },
          { clave:'papelera', col: FB_PAPELERA_COL(), items: state.papelera||[] },
          { clave:'gestiones', col: FB_GESTIONES_COL(), items: state.gestiones||[] },
          { clave:'cotizaciones', col: FB_COTIZACIONES_COL(), items: state.cotizaciones||[] },
        ];
        const operaciones = [];
        colecciones.forEach(({clave, col, items})=>{
          const prev = ultimoGuardado[clave] || (ultimoGuardado[clave] = {});
          const idsActuales = new Set();
          items.forEach(item=>{
            idsActuales.add(item.id);
            const json = JSON.stringify(item);
            // se envía una copia congelada del registro, para que lo enviado coincida con lo registrado como guardado
            if(prev[item.id]!==json) operaciones.push({ tipo:'set', ref: col.doc(item.id), data: JSON.parse(json), clave, id: item.id, json });
          });
          Object.keys(prev).forEach(id=>{ if(!idsActuales.has(id)) operaciones.push({ tipo:'delete', ref: col.doc(id), clave, id }); });
        });
        const coreJson = JSON.stringify(coreState());
        operaciones.push({ tipo:'set', ref: FB_DOC_REF(), data: { core: JSON.parse(coreJson), migradoARegistros: true, actualizado: new Date().toISOString() }, esCore: true, coreJson });
        for(const grupo of chunkArray(operaciones, 400)){
          const batch = fbDb.batch();
          grupo.forEach(op=>{ if(op.tipo==='set') batch.set(op.ref, op.data); else batch.delete(op.ref); });
          await batch.commit();
          // registrar como guardado solo lo que este lote envió
          grupo.forEach(op=>{
            if(op.esCore){ coreGuardado = op.coreJson; return; }
            if(!op.clave) return;
            if(op.tipo==='set') ultimoGuardado[op.clave][op.id] = op.json;
            else delete ultimoGuardado[op.clave][op.id];
          });
        }
        actualizarIndicadorNube(guardadoPendiente ? 'guardando' : 'ok');
      }catch(e){
        console.error('No se pudo guardar en la nube', e);
        actualizarIndicadorNube('local');
      }
    } finally {
      guardadoEnCurso = false;
      if(guardadoPendiente){ guardadoPendiente = false; ejecutar(); }
    }
  };
  if(inmediato) return ejecutar();
  saveTimer = setTimeout(ejecutar, 250);
}

function seedIfEmpty(){
  if(state.clientes.length || state.asesores.length || state.ventas.length) return;
  const a1 = { id: uid(), nombre:'Rocío Medina', telefono:'999 111 222', email:'', activo:true };
  const a2 = { id: uid(), nombre:'Jhonny Paredes', telefono:'999 333 444', email:'', activo:true };
  const c1 = { id: uid(), nombre:'Textiles Andinos SAC', documento:'20481234567', direccion:'Av. Argentina 1234, Lima', ciudad:'Lima', celular1:'', celular2:'', email:'', personaContacto:'' };
  const c2 = { id: uid(), nombre:'María Elena Vargas', documento:'45678912', direccion:'', ciudad:'', celular1:'', celular2:'', email:'', personaContacto:'' };
  state.asesores = [a1,a2];
  state.clientes = [c1,c2];
  state.oficinas = ['Oficina Principal'];
  const now = new Date();
  const iso = (mOffset, day=12) => new Date(now.getFullYear(), now.getMonth()+mOffset, day).toISOString().slice(0,10);

  const mk = (over) => Object.assign({ id:uid(), tipoVenta:'nueva', estadoVenta:'emitida', estadoComision:'pendiente', fechaPagoComision:'', notas:'', moneda:'PEN', oficina:'Oficina Principal' }, over);

  const v1PrimaBruta = 1500; const v1PrimaNeta = calcPrimaNeta(v1PrimaBruta); const v1PctAseguradora = 18;
  const v1 = mk({ folio: ++state.folioVenta, clienteId:c1.id, asesorId:a1.id, aseguradora:'Rímac Seguros', tipoProducto:'seguros_vehiculares', fechaVenta: iso(-2), vigenciaInicio: iso(-2), vigenciaFin: addYears(iso(-2),1), primaBruta:v1PrimaBruta, primaNeta:v1PrimaNeta, porcentajeComisionAseguradora:v1PctAseguradora, comisionTotal: Math.round(v1PrimaNeta*v1PctAseguradora/100*100)/100, moneda:'USD', tipoComisionAsesor:'porcentaje', valorComisionAsesor:40, estadoComision:'pagada', fechaPagoComision: iso(-2,20) });
  const v2 = mk({ folio: ++state.folioVenta, clienteId:c2.id, asesorId:a2.id, aseguradora:'Oncosalud', tipoProducto:'onco_clasico_pro', fechaVenta: iso(-1), comisionTotal:180, tipoComisionAsesor:'fijo', valorComisionAsesor:120 });
  const v3PrimaBruta = 850; const v3PrimaNeta = calcPrimaNeta(v3PrimaBruta); const v3Pct = 42;
  const v3 = mk({ folio: ++state.folioVenta, clienteId:c1.id, asesorId:a1.id, aseguradora:'Pacífico Seguros', tipoProducto:'salud', fechaVenta: iso(0), vigenciaInicio: iso(0), vigenciaFin: addYears(iso(0),1), primaBruta:v3PrimaBruta, primaNeta:v3PrimaNeta, porcentajeComisionAseguradora:v3Pct, comisionTotal: Math.round(v3PrimaNeta*v3Pct/100*100)/100, tipoComisionAsesor:'porcentaje', valorComisionAsesor:35, tipoVenta:'renovacion' });
  const v4PrimaBruta = 1200; const v4PrimaNeta = calcPrimaNeta(v4PrimaBruta); const v4Pct = 25;
  const v4 = mk({ folio: ++state.folioVenta, clienteId:c2.id, asesorId:null, aseguradora:'Insur', tipoProducto:'cartas_fianza', fechaVenta: iso(0,3), vigenciaInicio: iso(0,3), vigenciaFin: addYears(iso(0,3),1), primaBruta:v4PrimaBruta, primaNeta:v4PrimaNeta, porcentajeComisionAseguradora:v4Pct, comisionTotal: Math.round(v4PrimaNeta*v4Pct/100*100)/100, tipoComisionAsesor:'ninguna', valorComisionAsesor:0, estadoComision:'pagada', fechaPagoComision: iso(0,4) });
  const v5 = mk({ folio: ++state.folioVenta, clienteId:c1.id, asesorId:null, tipoProducto:'asesoria_contable', fechaVenta: iso(0,8), comisionTotal:300, tipoComisionAsesor:'ninguna', valorComisionAsesor:0, estadoComision:'pagada', fechaPagoComision: iso(0,8) });
  state.ventas = [v1,v2,v3,v4,v5];
  state.metas = { general: 10, porAsesor: { [a1.id]: 6, [a2.id]: 4 } };
}

