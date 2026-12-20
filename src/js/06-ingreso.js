// ================= Ingreso con Firebase Authentication =================
// Cada usuario (administrador, asesor, ejecutiva) entra con su correo y contraseña de Firebase.
// Migración automática: si aún no tiene cuenta en Firebase, se valida con la contraseña anterior del CRM
// y se crea su cuenta de Firebase con esa misma contraseña (Firebase exige mínimo 6 caracteres).
const MAPA_DNI_KEY = 'crm-fg-mapa-dni';
function leerMapaDni(){ try{ return JSON.parse(localStorage.getItem(MAPA_DNI_KEY)||'{}') || {}; }catch(e){ return {}; } }
function guardarMapaDni(){
  try{
    const m = leerMapaDni();
    if(state.auth && state.auth.dni && state.auth.email) m[String(state.auth.dni).toLowerCase()] = String(state.auth.email).toLowerCase();
    localStorage.setItem(MAPA_DNI_KEY, JSON.stringify(m));
  }catch(e){}
}
// Busca la cuenta por correo o DNI en los datos del CRM (para la migración y para saber el correo de un DNI)
function buscarCuentaLegacy(id){
  id = String(id||'').trim().toLowerCase();
  if(!id) return null;
  const adminEmail = String((state.auth&&state.auth.email)||'').toLowerCase();
  if(id===adminEmail || (state.auth && state.auth.dni && id===String(state.auth.dni).toLowerCase()))
    return { rol:'admin', email: adminEmail, hash: state.auth.passwordHash, activo: true, set: h=>{ state.auth.passwordHash = h; } };
  const a = (state.asesores||[]).find(x=>x.usuario && String(x.usuario).toLowerCase()===id);
  if(a) return { rol:'asesor', email: String(a.usuario).includes('@') ? String(a.usuario).toLowerCase() : '', hash: a.passwordHash, activo: a.accesoActivo!==false, set: h=>{ a.passwordHash = h; } };
  const e = (state.ejecutivas||[]).find(x=>x.usuario && String(x.usuario).toLowerCase()===id);
  if(e) return { rol:'ejecutiva', email: String(e.usuario).includes('@') ? String(e.usuario).toLowerCase() : '', hash: e.passwordHash, activo: e.activo!==false, set: h=>{ e.passwordHash = h; } };
  return null;
}
// Con los datos ya cargados de la nube, decide el rol del correo que inició sesión
function sesionPorCorreo(email){
  email = String(email||'').toLowerCase();
  if(state.auth && email===String(state.auth.email||'').toLowerCase()) return { rol:'admin' };
  const a = (state.asesores||[]).find(x=>x.usuario && String(x.usuario).toLowerCase()===email && x.accesoActivo!==false);
  if(a) return { rol:'asesor', asesorId: a.id, nombre: a.nombre };
  const e = (state.ejecutivas||[]).find(x=>x.usuario && String(x.usuario).toLowerCase()===email && x.activo!==false);
  if(e) return { rol:'ejecutiva', ejecutivaId: e.id, nombre: e.nombre };
  return null;
}
async function completarIngreso(email, errEl){
  await load({ sinRender:true });  // datos frescos de la nube, ya con usuario autenticado
  const s = sesionPorCorreo(email);
  if(!s){
    if(fbAuth) await fbAuth.signOut().catch(()=>{});
    errEl.innerHTML = `<div class="login-error">Tu cuenta no tiene acceso a este CRM o está desactivada. Consulta con el administrador.</div>`;
    return;
  }
  sesionUsuario = s;
  sesionIniciada = true;
  guardarMapaDni();
  checkAuthAndRender();
}
async function ingresarConFirebase(idTexto, pass, errEl, btn){
  const id = String(idTexto||'').trim().toLowerCase();
  if(!id){ errEl.innerHTML = `<div class="login-error">Escribe tu correo o DNI.</div>`; return; }
  const cuenta = buscarCuentaLegacy(id);
  const email = id.includes('@') ? id : ((cuenta && cuenta.email) || leerMapaDni()[id] || '');
  if(!email){
    errEl.innerHTML = `<div class="login-error">${cuenta ? 'Tu usuario todavía no tiene un correo de acceso. Pide al administrador que registre tu correo.' : 'Ingresa con tu correo electrónico (el DNI solo funciona en dispositivos donde ya ingresaste antes).'}</div>`;
    return;
  }
  if(!fbAuth){ errEl.innerHTML = `<div class="login-error">No hay conexión con el servicio de acceso. Revisa tu internet y vuelve a intentar.</div>`; return; }
  const textoBtn = btn ? btn.textContent : '';
  if(btn){ btn.disabled = true; btn.textContent = 'Ingresando…'; }
  try{
    await fbAuth.signInWithEmailAndPassword(email, pass);
    await completarIngreso(email, errEl);
  }catch(err){
    const code = err && err.code || '';
    if(['auth/user-not-found','auth/invalid-credential','auth/invalid-login-credentials','auth/wrong-password'].includes(code)){
      // Las cuentas solo las crea el administrador en Firebase (Authentication › Agregar usuario):
      // el CRM ya no crea accesos por su cuenta, así nadie puede registrarse solo.
      const c = cuenta || buscarCuentaLegacy(email);
      errEl.innerHTML = `<div class="login-error">${(c && c.activo && c.hash && hashSimple(pass)===c.hash)
        ? 'Tu usuario todavía no tiene acceso con el nuevo sistema. Pide al administrador que te lo cree.'
        : 'Correo/DNI o contraseña incorrectos.'}</div>`;
    } else if(['auth/operation-not-allowed','auth/configuration-not-found','auth/admin-restricted-operation'].includes(code)){
      // El acceso con correo aún no está activado en Firebase: se permite el ingreso anterior para no bloquear a nadie
      const c = cuenta || buscarCuentaLegacy(email);
      if(c && c.activo && c.hash && hashSimple(pass)===c.hash){
        const s = sesionPorCorreo(email);
        if(s){ sesionUsuario = s; sesionIniciada = true; guardarMapaDni(); checkAuthAndRender(); }
        else errEl.innerHTML = `<div class="login-error">Tu cuenta no tiene acceso a este CRM o está desactivada.</div>`;
      } else {
        errEl.innerHTML = `<div class="login-error">Correo/DNI o contraseña incorrectos.</div>`;
      }
    } else if(code==='auth/too-many-requests'){
      errEl.innerHTML = `<div class="login-error">Demasiados intentos fallidos. Espera unos minutos o usa "¿Olvidaste tu contraseña?".</div>`;
    } else if(code==='auth/network-request-failed'){
      errEl.innerHTML = `<div class="login-error">Sin conexión a internet. Revisa tu conexión y vuelve a intentar.</div>`;
    } else {
      errEl.innerHTML = `<div class="login-error">No se pudo ingresar: ${code || (err && err.message) || 'error desconocido'}</div>`;
    }
  }finally{
    if(btn && document.body.contains(btn)){ btn.disabled = false; btn.textContent = textoBtn; }
  }
}

// Al redibujar se reconstruyen los campos: se guarda qué buscador tenía el cursor para devolvérselo y poder escribir de corrido.
function capturarFoco(){
  const a = document.activeElement;
  if(!a || !a.id || !(a.tagName==='INPUT' || a.tagName==='TEXTAREA')) return null;
  let ini = null, fin = null;
  try{ ini = a.selectionStart; fin = a.selectionEnd; }catch(e){}
  return { id: a.id, valor: a.value, ini, fin };
}
function restaurarFoco(f){
  if(!f) return;
  const el = document.getElementById(f.id);
  if(!el || el===document.activeElement || !(el.tagName==='INPUT' || el.tagName==='TEXTAREA')) return;
  if(el.value!==f.valor) el.value = f.valor;
  el.focus({ preventScroll: true });
  try{ if(f.ini!=null) el.setSelectionRange(f.ini, f.fin!=null ? f.fin : f.ini); }catch(e){}
}
function renderDiferido(clave, antes, ms){
  clearTimeout(renderDiferido[clave]);
  renderDiferido[clave] = setTimeout(()=>{ if(antes) antes(); render(); }, ms==null ? 250 : ms);
}

// Menú ordenado: pantallas del mismo tema quedan bajo una sola opción del menú, con pestañas arriba.
// Cada pantalla conserva su nombre interno (tab), así que los enlaces y atajos que ya existían siguen funcionando.
const GRUPOS_PESTANAS = [
  [['polizas','📄 Vigencias'], ['mesa_renovaciones','🔁 Mesa de renovaciones'], ['seguimiento','🔔 Seguimiento y cotizaciones']], // todo lo de renovaciones en una sola opción del menú
  [['cobro_comisiones','④ Cobro de comisiones'], ['pago_comisiones','⑤ Pago a asesores']],
  [['cobranzas','💰 Cobranzas'], ['mensajes_grupo','📲 Mensajes por grupo']],
];
function grupoDePestana(t){ return GRUPOS_PESTANAS.find(g=> g.some(([id])=> id===t)) || null; }
function barraSubpestanas(t){
  const g = grupoDePestana(t);
  if(!g) return '';
  return `<div class="subpestanas" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">${g.map(([id, label])=>
    `<button class="btn ${id===t?'btn-primary':'btn-ghost'} btn-sm" data-subpestana="${id}">${label}</button>`).join('')}</div>`;
}
function render(){
  const focoPrevio = capturarFoco();
  applyTheme();
  if(tab==='facturacion') tab = 'dashboard'; // pestaña retirada: la contabilidad se lleva fuera del CRM
  const TABS_SOLO_ADMIN = ['dashboard','asesores','cobro_comisiones','pago_comisiones','alto_valor','reportes'];
  if(esEjecutivaSesion() && TABS_SOLO_ADMIN.includes(tab)) tab = 'inicio_ejecutiva';
  else if(esAsesorSesion() && (TABS_SOLO_ADMIN.includes(tab) || tab==='soat')) tab = 'clientes';
  document.querySelectorAll('#crm-app .nav-btn').forEach(b => { const g = grupoDePestana(tab); b.classList.toggle('active', b.dataset.tab===tab || (b.dataset.tab==='ventas_seguros' && tab==='ventas_oncologicos') || !!(g && g.some(([id])=> id===b.dataset.tab))); });
  if(tab!=='bitacora360') b360Datos._c = null; // al volver a la pestaña se recalcula con los datos al día
  const el = document.getElementById('main-view');
  if(tab==='dashboard') el.innerHTML = viewDashboard();
  else if(tab==='inicio_ejecutiva') el.innerHTML = viewInicioEjecutiva();
  else if(tab==='ventas_seguros' || tab==='ventas_oncologicos') el.innerHTML = viewVentas();
  else if(tab==='cobro_comisiones') el.innerHTML = viewCobroComisiones();
  else if(tab==='pago_comisiones') el.innerHTML = viewPagoComisiones();
  else if(tab==='alto_valor') el.innerHTML = viewAltoValor();
  else if(tab==='seguimiento') el.innerHTML = viewSeguimiento();
  else if(tab==='mesa_renovaciones') el.innerHTML = viewMesaRenovaciones();
  else if(tab==='polizas') el.innerHTML = viewPolizas();
  else if(tab==='cobranzas') el.innerHTML = viewCobranzas();
  else if(tab==='soat') el.innerHTML = viewSoat();
  else if(tab==='pipeline') el.innerHTML = viewPipeline();
  else if(tab==='siniestros') el.innerHTML = viewSiniestros();
  else if(tab==='bitacora360') el.innerHTML = viewBitacora360();
  else if(tab==='cotizaciones') el.innerHTML = viewCotizaciones();
  else if(tab==='cartera_recuperacion') el.innerHTML = viewCarteraRecuperacion();
  else if(tab==='mensajes_grupo') el.innerHTML = viewMensajesGrupo();
  else if(tab==='asesores') el.innerHTML = viewAsesores();
  else if(tab==='reportes') el.innerHTML = viewReportes();
  else if(tab==='clientes') el.innerHTML = fichaClienteId ? viewFichaCliente(fichaClienteId) : viewClientes();
  const barra = barraSubpestanas(tab);
  if(barra){
    el.insertAdjacentHTML('afterbegin', barra);
    el.querySelectorAll('[data-subpestana]').forEach(b=> b.onclick = () => { tab = b.dataset.subpestana; render(); });
  }
  wireCommon();
  if(tab==='dashboard') drawDashboardCharts();
  if(editing) openModal();
  restaurarFoco(focoPrevio);
}
function activarAvisosNavegador(){
  if(!('Notification' in window)){ alert('Tu navegador no soporta avisos de escritorio.'); return; }
  if(Notification.permission==='granted'){ mostrarAvisoNavegador(); alert('Los avisos ya están activados en este navegador.'); return; }
  Notification.requestPermission().then(perm => {
    if(perm==='granted'){ mostrarAvisoNavegador(); alert('¡Listo! Vas a recibir un aviso de escritorio cuando abras el CRM y haya pólizas por vencer o cuotas atrasadas.'); }
    else { alert('No se activaron los avisos. Puedes intentarlo de nuevo cuando quieras desde este botón.'); }
  });
}
function mostrarAvisoNavegador(){
  if(!('Notification' in window) || Notification.permission!=='granted') return;
  const alertas = alertasPendientes();
  const partes = [];
  if(alertas.cuotasAtrasadas.length) partes.push(`${alertas.cuotasAtrasadas.length} póliza(s) con cuotas atrasadas`);
  if(alertas.porVencer.length) partes.push(`${alertas.porVencer.length} póliza(s) por vencer en 30 días`);
  if(!partes.length) return;
  try{ new Notification('FG Seguros — Avisos pendientes', { body: partes.join(' · '), icon: LOGO_ICON }); }catch(e){}
}

function calcularAlertasGlobales(){
  const lista = [];
  if(!sesionUsuario || sesionUsuario.rol!=='admin' || vistaComo) return lista;
  const diasResp = diasDesdeUltimoRespaldo();
  if(diasResp>=7) lista.push({
    icono:'💾',
    texto: diasResp===999 ? 'Aún no has hecho un respaldo desde este dispositivo.' : `Han pasado ${diasResp} días desde tu último respaldo.`,
    boton:'Hacer respaldo ahora',
    accion: () => descargarRespaldo(),
  });
  const umbralCobro = state.diasAlertaCobro || 45;
  const atrasadosCobro = misVentas(state.ventas).filter(v=> ventaSeguroActiva(v) && (diasComisionSinCobro(v)||0) >= umbralCobro);
  if(atrasadosCobro.length>0) lista.push({
    icono:'🔔',
    texto:`${atrasadosCobro.length} comisión(es) sin cobrar hace más de ${umbralCobro} días.`,
    boton:'Ver cobros pendientes',
    accion: () => { filtroCobroEstado='atrasadas'; tab='cobro_comisiones'; render(); },
  });
  const presupuestoBenef = state.presupuestoBeneficiosMensual || 500;
  const gratisEsteMes = [];
  state.ventas.filter(v=>ventaActiva(v)).forEach(v=> (v.beneficios||[]).forEach(b=>{ if((v.fechaVenta||'').slice(0,7)===todayISO().slice(0,7)) gratisEsteMes.push(b); }));
  const totalBenefMes = gratisEsteMes.reduce((s,b)=> s + fmtMonedaANumeroPEN(b.monto||0, b.moneda), 0);
  if(totalBenefMes > presupuestoBenef) lista.push({
    icono:'🎯',
    texto:`Superaste el presupuesto mensual de beneficios: ${fmtMoney(totalBenefMes)} de ${fmtMoney(presupuestoBenef)}.`,
    boton:'Ver beneficios',
    accion: () => { filtroSoatVista='beneficios'; tab='soat'; render(); },
  });
  const pendientesCalculoAlerta = misVentas(state.ventas).filter(v=> ventaActiva(v) && esSeguro(v.tipoProducto) && v.modoComisionAseguradora!=='fijo' && v.primaBruta && !v.porcentajeComisionAseguradora);
  const UMBRAL_DIAS_PENDIENTE_CALCULO = 5;
  const pendientesCalculoAntiguas = pendientesCalculoAlerta.filter(v=> daysUntil(v.fechaVenta) <= -UMBRAL_DIAS_PENDIENTE_CALCULO);
  if(pendientesCalculoAntiguas.length>0) lista.push({
    icono:'🔴',
    texto:`${pendientesCalculoAntiguas.length} venta(s) llevan más de ${UMBRAL_DIAS_PENDIENTE_CALCULO} días sin calcular su comisión.`,
    boton:'Ir a Comisiones',
    accion: () => { tab='cobro_comisiones'; render(); },
  });
  else if(pendientesCalculoAlerta.length>0) lista.push({
    icono:'⚪',
    texto:`${pendientesCalculoAlerta.length} venta(s) sin calcular su comisión todavía.`,
    boton:'Ir a Comisiones',
    accion: () => { tab='cobro_comisiones'; render(); },
  });
  const pendientesTasa = ventasPendientesDeTasa();
  if(pendientesTasa.length>0) lista.push({
    icono:'⚙',
    texto:`${pendientesTasa.length} venta(s) de tu ejecutiva están pendientes de tasa de comisión.`,
    boton:'Ver tasas de comisión',
    accion: () => abrirTasasComision(),
  });
  return lista;
}
function abrirCentroAlertas(){
  const alertas = calcularAlertasGlobales();
  const btnRef = document.getElementById('btnCentroAlertas');
  if(btnRef) btnRef.classList.add('active');
  const host = document.createElement('div'); host.id = 'centroAlertasHost';
  host.innerHTML = `
    <div class="modal-backdrop"><div class="modal">
      <h2>🔔 Centro de alertas</h2>
      ${alertas.length===0 ? `<div class="hint">No tienes alertas pendientes por ahora. ¡Todo al día!</div>` : alertas.map((a,i)=>`
      <div class="card" style="padding:12px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div style="font-size:13px;">${a.icono} ${a.texto}</div>
        <button class="btn btn-sm" data-alerta-idx="${i}">${a.boton}</button>
      </div>`).join('')}
      <div class="modal-actions"><button class="btn" id="centroAlertasCerrar">Cerrar</button></div>
    </div></div>`;
  document.getElementById('crm-app').appendChild(host);
  const cerrar = () => { host.remove(); if(btnRef) btnRef.classList.remove('active'); };
  document.getElementById('centroAlertasCerrar').onclick = cerrar;
  host.querySelectorAll('[data-alerta-idx]').forEach(b=> b.onclick = () => { const accion = alertas[Number(b.dataset.alertaIdx)].accion; cerrar(); accion(); });
}

function wireCommon(){
  document.querySelectorAll('#crm-app .nav-btn').forEach(b=>{ b.onclick = () => { tab = b.dataset.tab; render(); }; });
  document.querySelectorAll('[data-ciclo-excel]').forEach(b=>{ b.onclick = () => abrirCicloExcel(b.dataset.cicloExcel); });
  wireAccionesPoliza();
  document.querySelectorAll('[data-protocolo-venta],[data-protocolo-sin]').forEach(b=>{ b.onclick = () => {
    const sin = b.dataset.protocoloSin ? state.siniestros.find(x=>x.id===b.dataset.protocoloSin) : null;
    const v = sin ? sinVenta(sin) : state.ventas.find(x=>x.id===b.dataset.protocoloVenta);
    const cli = state.clientes.find(c=>c.id===(sin ? sin.clienteId : v && v.clienteId));
    const tel = cli ? (cli.celular1||cli.telefono||'') : '';
    if(!tel && !confirm('Este cliente no tiene celular registrado. ¿Abrir WhatsApp de todas formas para elegir el contacto?')) return;
    window.open(linkWhatsApp(tel, mensajeProtocoloChoque(cli, v)), '_blank');
    const reg = sin || v; if(!reg) return;
    reg.protocoloChoqueEnviado = todayISO();
    registrarAuditoria('editar', sin ? 'siniestro' : 'venta', reg.id, `Envió el protocolo de choque por WhatsApp a ${cli?cli.nombre:'cliente'}`);
    save(); render();
  }; });
  const buscadorInput = document.getElementById('buscadorGlobal');
  const buscadorResultados = document.getElementById('buscadorGlobalResultados');
  if(buscadorInput && buscadorResultados){
    const normalizarTxt = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    buscadorInput.oninput = () => {
      const texto = normalizarTxt(buscadorInput.value.trim());
      if(texto.length<2){ buscadorResultados.style.display = 'none'; return; }
      // Placa, DNI/RUC, celular y N° de póliza se comparan sin espacios, guiones ni puntos («CUH-102» = «cuh102»)
      const compacto = s => normalizarTxt(s).replace(/[\s.\-\/]/g,'');
      const tc = compacto(texto);
      const tieneCompacto = (...vals) => tc.length>=3 && vals.some(x=> x && compacto(x).includes(tc));
      const clientesMatch = state.clientes.filter(c=>clientePerteneceAAsesor(c) &&
        (normalizarTxt(c.nombre).includes(texto) || tieneCompacto(c.documento, c.celular1, c.celular2, c.telefono) ||
         (c.email && normalizarTxt(c.email).includes(texto)) || (c.personaContacto && normalizarTxt(c.personaContacto).includes(texto)))
      ).slice(0,6);
      const ventasMatch = misVentas(state.ventas).filter(v=> !esEndoso(v) &&
        (tieneCompacto(v.numeroPoliza, v.vehPlaca, ...placasDeVenta(v)) || folioV(v.folio).toLowerCase().includes(texto))
      ).sort((a,b)=> semaforoPoliza(a).orden - semaforoPoliza(b).orden).slice(0,8);
      const vigentesDe = c => state.ventas.filter(v=> v.clienteId===c.id && ventaSeguroActiva(v) && !esEndoso(v) && v.vigenciaFin && daysUntil(v.vigenciaFin)>=0).length;
      if(clientesMatch.length===0 && ventasMatch.length===0){
        buscadorResultados.innerHTML = `<div style="padding:10px 12px;font-size:12.5px;color:var(--ink-faint);">Sin coincidencias. Prueba con la placa, el DNI/RUC, el N° de póliza, el nombre o el celular.</div>`;
      } else {
        buscadorResultados.innerHTML = (ventasMatch.length ? `<div style="padding:6px 10px;font-size:10.5px;font-weight:700;color:var(--ink-faint);text-transform:uppercase;">Pólizas</div>` +
          ventasMatch.map(v=>{
            const cli = state.clientes.find(c=>c.id===v.clienteId);
            return `<div class="buscGlobalOpcion" data-tipo="venta" data-id="${v.id}" style="padding:8px 12px;font-size:12.5px;cursor:pointer;border-bottom:1px solid var(--border);">
              <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;"><span>📄 ${v.numeroPoliza||folioV(v.folio)}${v.vehPlaca?` · <b>${v.vehPlaca}</b>`:''}</span>${semaforoPoliza(v).pill}</div>
              <div style="font-size:11px;color:var(--ink-faint);">${cli?cli.nombre:'Sin cliente'} · ${prodLabel(v.tipoProducto)} · ${v.aseguradora||''}${v.vigenciaFin?' · vence '+fmtDate(v.vigenciaFin):''}</div></div>`;
          }).join('') : '') +
          (clientesMatch.length ? `<div style="padding:6px 10px;font-size:10.5px;font-weight:700;color:var(--ink-faint);text-transform:uppercase;">Clientes</div>` +
          clientesMatch.map(c=>{ const n = vigentesDe(c); return `<div class="buscGlobalOpcion" data-tipo="cliente" data-id="${c.id}" style="padding:8px 12px;font-size:12.5px;cursor:pointer;border-bottom:1px solid var(--border);">👤 ${c.nombre}<div style="font-size:11px;color:var(--ink-faint);">${c.documento||'sin doc.'}${c.celular1?' · '+c.celular1:''} · ${n} póliza(s) vigente(s)</div></div>`; }).join('') : '');
      }
      buscadorResultados.style.display = '';
      document.querySelectorAll('.buscGlobalOpcion').forEach(el=> el.onclick = () => {
        if(el.dataset.tipo==='cliente'){
          fichaClienteId = el.dataset.id; tab='clientes';
        } else {
          const v = state.ventas.find(x=>x.id===el.dataset.id);
          const cli = v && state.clientes.find(c=>c.id===v.clienteId);
          if(cli){ fichaClienteId = cli.id; fichaResaltarVentaId = v.id; tab = 'clientes'; } // abre la ficha del cliente con la póliza resaltada
          else if(v){
            tab = esOncologico(v.tipoProducto) ? 'ventas_oncologicos' : 'ventas_seguros';
            editing = { type:'venta', id: v.id };
          }
        }
        buscadorInput.value = '';
        buscadorResultados.style.display = 'none';
        render();
      });
    };
    document.addEventListener('click', (e) => {
      if(!buscadorResultados.contains(e.target) && e.target!==buscadorInput) buscadorResultados.style.display = 'none';
    });
  }
  // ---- Centro de alertas unificado ----
  const alertasGlobales = calcularAlertasGlobales();
  const badgeAlertas = document.getElementById('badgeAlertas');
  if(badgeAlertas){
    if(alertasGlobales.length>0){ badgeAlertas.style.display = ''; badgeAlertas.textContent = alertasGlobales.length; }
    else badgeAlertas.style.display = 'none';
  }
  const btnCentroAlertas = document.getElementById('btnCentroAlertas'); if(btnCentroAlertas) btnCentroAlertas.onclick = abrirCentroAlertas;
  // ---- Botón flotante "+ Nuevo" ----
  const fabBtn = document.getElementById('fabNuevoBtn');
  const fabMenu = document.getElementById('fabNuevoMenu');
  if(fabBtn && fabMenu){
    fabBtn.onclick = (e) => { e.stopPropagation(); fabMenu.style.display = fabMenu.style.display==='none' ? '' : 'none'; };
    const cerrarFab = () => { fabMenu.style.display = 'none'; };
    const fc = document.getElementById('fabNuevoCliente'); if(fc) fc.onclick = () => { cerrarFab(); editing = {type:'cliente', id:null}; render(); };
    const fv = document.getElementById('fabNuevoVenta'); if(fv) fv.onclick = () => { cerrarFab(); editing = {type:'venta', id:null}; render(); };
    const fs = document.getElementById('fabNuevoSiniestro'); if(fs) fs.onclick = () => { cerrarFab(); editing = {type:'siniestro', id:null}; render(); };
    document.addEventListener('click', (e) => { if(!fabMenu.contains(e.target) && e.target!==fabBtn) fabMenu.style.display = 'none'; });
  }
  const btnVerComo = document.getElementById('btnVerComo'); if(btnVerComo) btnVerComo.onclick = abrirVerComo;
  const btnSalirVista = document.getElementById('btnSalirVistaComo'); if(btnSalirVista) btnSalirVista.onclick = () => { vistaComo = null; tab = 'dashboard'; render(); };
  const btnTema = document.getElementById('btnToggleTema'); if(btnTema) btnTema.onclick = toggleTema;
  const btnAvisos = document.getElementById('btnActivarAvisos'); if(btnAvisos) btnAvisos.onclick = activarAvisosNavegador;
  const btnSalir = document.getElementById('btnCerrarSesion'); if(btnSalir) btnSalir.onclick = () => { detenerSincronizacion(); sesionIniciada = false; sesionUsuario = null; vistaComo = null; if(fbAuth) fbAuth.signOut().catch(()=>{}); checkAuthAndRender(); };
  const btnDescargar = document.getElementById('btnDescargarRespaldo'); if(btnDescargar) btnDescargar.onclick = descargarRespaldo;
  const btnVerAuto = document.getElementById('btnVerRespaldosAuto'); if(btnVerAuto) btnVerAuto.onclick = abrirRespaldosAutomaticos;
  const btnVerPapelera = document.getElementById('btnVerPapelera'); if(btnVerPapelera) btnVerPapelera.onclick = abrirPapelera;
  const btnVerAuditoria = document.getElementById('btnVerAuditoria'); if(btnVerAuditoria){ btnVerAuditoria.style.display = puedeVerFinanzasFG() ? '' : 'none'; btnVerAuditoria.onclick = abrirHistorialAuditoria; }
  const btnVerTasas = document.getElementById('btnVerTasasComision'); if(btnVerTasas){ btnVerTasas.style.display = puedeVerFinanzasFG() ? '' : 'none'; btnVerTasas.onclick = abrirTasasComision; }
  const btnRestaurar = document.getElementById('btnRestaurarRespaldo'); if(btnRestaurar) btnRestaurar.onclick = () => document.getElementById('mRestaurarInput').click();
  const inputRestaurar = document.getElementById('mRestaurarInput'); if(inputRestaurar) inputRestaurar.onchange = restaurarRespaldo;
  aplicarVisibilidadNav();
}

let gDriveAccessToken = null;
let gDriveTokenExpiry = 0;

function obtenerTokenDrive(){
  return new Promise((resolve, reject)=>{
    if(!window.google || !google.accounts || !google.accounts.oauth2){ reject(new Error('La librería de Google no cargó (revisa tu conexión a internet y que el CRM esté abierto desde la dirección web, no como archivo local).')); return; }
    if(gDriveAccessToken && Date.now() < gDriveTokenExpiry - 60000){ resolve(gDriveAccessToken); return; }
    try{
      const client = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: 'https://www.googleapis.com/auth/drive.file',
        callback: (resp) => {
          if(resp && resp.access_token){
            gDriveAccessToken = resp.access_token;
            gDriveTokenExpiry = Date.now() + (Number(resp.expires_in)||3600)*1000;
            resolve(gDriveAccessToken);
          } else {
            reject(new Error('No se pudo obtener autorización de Google Drive.'));
          }
        },
        error_callback: (err) => reject(new Error(err && err.type ? err.type : 'Autorización cancelada.')),
      });
      client.requestAccessToken({ prompt: gDriveAccessToken ? '' : 'consent' });
    }catch(err){ reject(err); }
  });
}

async function subirRespaldoADrive(nombreArchivo, contenidoTexto){
  const token = await obtenerTokenDrive();
  const metadata = { name: nombreArchivo, mimeType: 'application/json' };
  const boundary = 'crmfgboundary' + Date.now();
  const delimiter = "\r\n--" + boundary + "\r\n";
  const closeDelim = "\r\n--" + boundary + "--";
  const body = delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    'Content-Type: application/json\r\n\r\n' +
    contenidoTexto +
    closeDelim;
  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'multipart/related; boundary="' + boundary + '"' },
    body
  });
  if(!res.ok){ const t = await res.text(); throw new Error('Google respondió con error ' + res.status + '.'); }
  return res.json();
}

async function descargarRespaldo(){
  const payload = JSON.stringify(state, null, 2);
  const fecha = todayISO();
  const nombreArchivo = `respaldo-crm-fg-${fecha}.json`;

  const blob = new Blob([payload], { type:'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  localStorage.setItem('crm-fg-ultimo-respaldo', fecha);

  // Además del respaldo JSON, descarga también un Excel de la cartera de clientes actualizado
  try{
    const headers = ['Nombre / Razón social','Tipo doc','Documento','Dirección','Ciudad','Celular 1','Celular 2','Correo 1','Correo 2','Persona de contacto','Estado de contacto','Etiquetas','OBS','# Ventas','Departamento','Provincia','Distrito','Canal preferido','Autoriza datos (Ley 29733)','Fecha autorización','Fecha de alta','Registrado por'];
    const rows = state.clientes.map(c=>{
      const n = state.ventas.filter(v=>v.clienteId===c.id).length;
      const est = ESTADOS_CONTACTO.find(e=>e.id===(c.estadoContacto||'nuevo'));
      const tags = (c.etiquetas||[]).map(tid=>{ const t=ETIQUETAS_CLIENTE.find(x=>x.id===tid); return t?t.label:''; }).filter(Boolean).join(', ');
      return [c.nombre, c.tipoDocumento||'DNI', c.documento||'', c.direccion||'', c.ciudad||'', c.celular1||c.telefono||'', c.celular2||'', c.email||'', c.email2||'', c.personaContacto||'', est?est.label:'', tags, c.datosAdicionales||'', n, ...extraColsCliente(c)];
    });
    exportExcel(`clientes-respaldo-${fecha}.xlsx`, headers, rows);
  }catch(e){ console.error('No se pudo generar el Excel de clientes junto al respaldo', e); }

  const btn = document.getElementById('btnDescargarRespaldo');
  const textoOriginal = btn ? btn.innerHTML : '';
  try{
    if(btn) btn.innerHTML = '⬆ Subiendo a Drive…';
    await subirRespaldoADrive(nombreArchivo, payload);
    if(btn){ btn.innerHTML = '✓ Guardado en Drive'; setTimeout(()=>{ btn.innerHTML = textoOriginal; }, 2500); }
  }catch(err){
    console.error(err);
    if(btn) btn.innerHTML = textoOriginal;
    alert('El respaldo se descargó a tu computadora, pero no se pudo subir automáticamente a Google Drive.\n\nMotivo: ' + err.message + '\n\nPuedes intentarlo de nuevo con el botón, o subir manualmente el archivo que se descargó.');
  }
}
function diasDesdeUltimoRespaldo(){
  const f = localStorage.getItem('crm-fg-ultimo-respaldo');
  if(!f) return 999;
  return Math.floor((new Date(todayISO()) - new Date(f)) / 86400000);
}
function tamanoDatosBytes(){
  try{ return new Blob([JSON.stringify(state)]).size; }catch(e){ return JSON.stringify(state).length; }
}
function tamanoDatosInfo(){
  const bytes = tamanoDatosBytes();
  const limite = 20*1024*1024; // referencia informativa — con el nuevo formato cada cliente/venta es un registro aparte, ya no hay un límite real de 1 MB
  const pct = Math.min(100, Math.round((bytes/limite)*100));
  const kb = (bytes/1024).toFixed(0);
  let nivel = 'ok';
  if(pct>=90) nivel = 'critico';
  else if(pct>=70) nivel = 'alerta';
  return { bytes, kb, pct, nivel, limite };
}

function aplicarRespaldoDesdeDatos(data){
  if(!data || !Array.isArray(data.ventas) || !Array.isArray(data.clientes)){ alert('El archivo no tiene el formato de un respaldo de este CRM.'); return false; }
  state = data;
  asegurarIdsHistorial();
  if(!state.tema) state.tema = 'claro';
  if(!state.auth) state.auth = { email:'asesorespecializado18@gmail.com', passwordHash:null };
  save();
  checkAuthAndRender();
  return true;
}
function restaurarRespaldo(e){
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    let data;
    try{ data = JSON.parse(reader.result); }
    catch(err){ alert('El archivo no es un respaldo válido (JSON dañado).'); return; }
    if(!data || !Array.isArray(data.ventas) || !Array.isArray(data.clientes)){ alert('El archivo no tiene el formato de un respaldo de este CRM.'); return; }
    if(!confirm('Esto reemplazará TODOS los datos actuales del CRM con los del respaldo seleccionado: se pierde todo lo que se haya cargado o corregido después de ese respaldo.\n\nPara corregir datos (anulaciones, renovaciones, cuotas, pagos) usa mejor "📂 Importar historial" en Cobro de Comisiones: solo aplica los cambios y no borra nada.\n\n¿Continuar con la restauración?')) return;
    if(aplicarRespaldoDesdeDatos(data)) alert('Respaldo restaurado correctamente.');
  };
  reader.readAsText(file);
  e.target.value = '';
}
let respaldoAutoIntentado = false;
// Respaldos automáticos por partes: Firestore admite como máximo 1 MB por documento, así que el respaldo
// se divide en piezas (subcolección "partes") y el documento principal solo guarda el índice.
// El documento principal se escribe AL FINAL: si existe, el respaldo está completo.
const RESPALDO_TAM_PARTE = 300000; // caracteres por parte (holgado aun con tildes/emojis)
async function guardarRespaldoEnNube(fecha, extra){
  const payload = JSON.stringify(state);
  const ref = FB_RESPALDOS_COL().doc(fecha);
  const total = Math.ceil(payload.length / RESPALDO_TAM_PARTE) || 1;
  for(let i=0; i<total; i++){
    await ref.collection('partes').doc(String(i).padStart(3,'0')).set({ i, datos: payload.slice(i*RESPALDO_TAM_PARTE, (i+1)*RESPALDO_TAM_PARTE) });
  }
  await ref.set({ fecha, creado: new Date().toISOString(), partes: total, tamano: payload.length, ventas: state.ventas.length, clientes: state.clientes.length, version: 2, ...(extra||{}) });
  return { partes: total, tamano: payload.length };
}
async function leerRespaldoDeNube(item){
  if(!item.partes) return item.contenido; // respaldos antiguos de un solo documento
  const snap = await FB_RESPALDOS_COL().doc(item.fecha).collection('partes').get();
  const piezas = snap.docs.map(d=>d.data()).sort((a,b)=>a.i-b.i);
  if(piezas.length !== item.partes) throw new Error(`el respaldo está incompleto (${piezas.length} de ${item.partes} partes)`);
  return piezas.map(p=>p.datos).join('');
}
async function borrarRespaldoDeNube(docRef){
  const partes = await docRef.collection('partes').get();
  for(const d of partes.docs) await d.ref.delete();
  await docRef.delete();
}
function avisoRespaldoFallido(err){
  try{ localStorage.setItem('crm-fg-respaldo-auto-error', JSON.stringify({ fecha: new Date().toISOString(), msg: String(err && (err.code||err.message) || err) })); }catch(e){}
  const indicador = document.getElementById('indicadorNube');
  if(indicador){
    indicador.textContent = '⚠️ No se pudo guardar el respaldo semanal — toca para reintentar';
    indicador.style.color = '#A8483A'; indicador.style.cursor = 'pointer';
    indicador.onclick = () => { indicador.onclick = null; indicador.style.cursor = ''; respaldoAutoIntentado = false; verificarRespaldoAutomatico(true); };
  }
}
async function verificarRespaldoAutomatico(forzar){
  if(respaldoAutoIntentado) return;
  if(!sesionUsuario || sesionUsuario.rol!=='admin' || vistaComo) return;
  if(!fbDb) return;
  const ultimo = localStorage.getItem('crm-fg-ultimo-respaldo-auto');
  const dias = ultimo ? Math.floor((new Date(todayISO()) - new Date(ultimo)) / 86400000) : 999;
  if(dias < 7 && !forzar) return;
  respaldoAutoIntentado = true;
  try{
    const fecha = todayISO();
    await guardarRespaldoEnNube(fecha);
    localStorage.setItem('crm-fg-ultimo-respaldo-auto', fecha);
    localStorage.removeItem('crm-fg-respaldo-auto-error');
    const indicador = document.getElementById('indicadorNube');
    if(indicador){ indicador.textContent = '☁️ Respaldo semanal automático guardado'; indicador.style.color = 'var(--primary,#1F4B41)'; setTimeout(()=>{ actualizarIndicadorNube(usandoNube?'ok':'local'); }, 5000); }
    // Limpieza: conservar solo los respaldos de los últimos ~2 meses
    const limite = new Date(); limite.setDate(limite.getDate()-56);
    const snap = await FB_RESPALDOS_COL().get();
    for(const doc of snap.docs){ if(new Date(doc.id.slice(0,10)) < limite) await borrarRespaldoDeNube(doc.ref).catch(()=>{}); } // los previos a una carga de Claude se llaman AAAA-MM-DD-claude-HHMM
  }catch(err){
    respaldoAutoIntentado = false;
    console.error('No se pudo generar el respaldo automático semanal', err);
    avisoRespaldoFallido(err);
  }
}
function verificarResumenSemanalAutomatico(){
  if(!sesionUsuario || sesionUsuario.rol!=='admin' || vistaComo) return;
  const ultimo = localStorage.getItem('crm-fg-ultimo-resumen-semanal');
  const dias = ultimo ? Math.floor((new Date(todayISO()) - new Date(ultimo)) / 86400000) : 999;
  if(dias < 7) return;
  localStorage.setItem('crm-fg-ultimo-resumen-semanal', todayISO());
  mostrarResumenNetpolizas();
}
const ETIQUETAS_PAPELERA = { cliente:'Cliente', venta:'Venta', asesor:'Asesor', ejecutiva:'Ejecutiva', siniestro:'Siniestro' };
function nombrePapelera(p){
  if(p.entidad==='cliente') return p.datos.nombre||'—';
  if(p.entidad==='venta'){ const cli = state.clientes.find(c=>c.id===p.datos.clienteId); return `${folioV(p.datos.folio)} — ${cli?cli.nombre:'—'}`; }
  if(p.entidad==='asesor' || p.entidad==='ejecutiva') return p.datos.nombre||'—';
  if(p.entidad==='siniestro'){ const cli = state.clientes.find(c=>c.id===p.datos.clienteId); return `${p.datos.folio?'SN-'+String(p.datos.folio).padStart(4,'0'):'Siniestro'} — ${cli?cli.nombre:'—'}`; }
  return '—';
}
function restaurarDePapelera(item){
  if(item.entidad==='cliente') state.clientes.push(item.datos);
  else if(item.entidad==='venta') state.ventas.push(item.datos);
  else if(item.entidad==='asesor') state.asesores.push(item.datos);
  else if(item.entidad==='ejecutiva') state.ejecutivas.push(item.datos);
  else if(item.entidad==='siniestro') state.siniestros.push(item.datos);
  state.papelera = (state.papelera||[]).filter(p=>p.id!==item.id);
  registrarAuditoria('restaurar', item.entidad, item.entidadId, `Restaurado desde la papelera: ${nombrePapelera(item)}`);
  save(); render();
  alert('Registro restaurado correctamente.');
}
function abrirHistorialAuditoria(){
  const ETIQUETAS_ACCION = { crear:'🟢 Creó', editar:'✏️ Editó', eliminar:'🗑 Eliminó', restaurar:'↩ Restauró', importar:'📥 Importó', exportar:'⬇ Descargó' };
  const host = document.createElement('div'); host.id = 'auditoriaHost';
  // completo = null: se ven los últimos meses ya cargados. completo = { desde, hasta, entradas, cargando, error }: historial completo de la nube
  let completo = null;
  const filtros = { autor:'todos', accion:'todos', texto:'' };
  const normTxt = t => String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const pintar = () => {
    const base = completo ? (completo.entradas||[]) : (state.auditoria||[]);
    const autores = Array.from(new Set(base.map(a=>a.autor).filter(Boolean))).sort();
    let entradas = base.slice();
    if(filtros.autor!=='todos') entradas = entradas.filter(a=>a.autor===filtros.autor);
    if(filtros.accion!=='todos') entradas = entradas.filter(a=>a.accion===filtros.accion);
    if(filtros.texto.trim()){ const t = normTxt(filtros.texto.trim()); entradas = entradas.filter(a=> normTxt(a.descripcion).includes(t) || normTxt(a.autor).includes(t)); }
    const LIMITE = completo ? 1000 : 300;
    const opt = (v, l) => `<option value="${v}" ${filtros.accion===v?'selected':''}>${l}</option>`;
    host.innerHTML = `
      <div class="modal-backdrop"><div class="modal" style="max-width:900px;">
        <h2>📋 Historial de auditoría${completo ? ' — completo' : ''}</h2>
        <p class="modal-hint">${completo
          ? 'Todos los cambios guardados en la nube. Elige un rango de fechas (o déjalo vacío para traer todo) y presiona «Buscar».'
          : `Quién creó, editó o eliminó cada registro, y cuándo. Aquí se ven los últimos ${AUDITORIA_MESES_EN_PANTALLA} meses; nada se borra: lo anterior está en «Ver historial completo».`}</p>
        ${completo ? `<div class="field-row" style="margin-bottom:6px;align-items:flex-end;">
          <div class="field"><label>Desde</label><input type="date" id="fAudDesde" value="${escHTML(completo.desde||'')}"></div>
          <div class="field"><label>Hasta</label><input type="date" id="fAudHasta" value="${escHTML(completo.hasta||'')}"></div>
          <div class="field" style="flex:0;"><button class="btn btn-primary" id="audBuscar" ${completo.cargando?'disabled':''}>${completo.cargando ? 'Buscando…' : 'Buscar'}</button></div>
        </div>` : ''}
        <div class="field-row" style="margin-bottom:10px;">
          <div class="field"><label>Usuario</label><select id="fAudAutor"><option value="todos">Todos</option>${autores.map(a=>`<option value="${escHTML(a)}" ${filtros.autor===a?'selected':''}>${escHTML(a)}</option>`).join('')}</select></div>
          <div class="field"><label>Acción</label><select id="fAudAccion">
            ${opt('todos','Todas')}${opt('crear','Creaciones')}${opt('editar','Ediciones')}${opt('eliminar','Eliminaciones')}${opt('restaurar','Restauraciones')}${opt('importar','Cargas e importaciones')}${opt('exportar','Descargas')}
          </select></div>
          <div class="field" style="flex:1.4;"><label>Cliente, póliza o texto</label><input type="text" id="fAudTexto" value="${escHTML(filtros.texto)}" placeholder="Ej.: Pérez, V-0123, SN-0004…"></div>
        </div>
        ${completo && completo.error ? `<div class="login-error" style="margin-bottom:8px;">No se pudo leer el historial completo: ${escHTML(completo.error)}</div>` : ''}
        <div class="card" style="padding:0;max-height:420px;overflow-y:auto;">
          <table><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Descripción</th></tr></thead><tbody>
            ${completo && completo.cargando ? `<tr class="empty-row"><td colspan="4">Buscando en la nube…</td></tr>`
              : completo && !completo.entradas ? `<tr class="empty-row"><td colspan="4">Elige las fechas y presiona «Buscar».</td></tr>`
              : entradas.length===0 ? `<tr class="empty-row"><td colspan="4">No hay movimientos que coincidan con el filtro.</td></tr>`
              : entradas.slice(0,LIMITE).map(a=>`<tr><td style="white-space:nowrap;">${new Date(a.fecha).toLocaleString('es-PE',{dateStyle:'short',timeStyle:'short'})}</td><td>${escHTML(a.autor||'')}${a.vistaComo ? `<div class="hint" style="font-size:11px;">viendo como ${escHTML(a.vistaComo)}</div>` : ''}</td><td>${ETIQUETAS_ACCION[a.accion]||escHTML(a.accion||'')}</td><td>${escHTML(a.descripcion||'')}</td></tr>`).join('')}
          </tbody></table>
          ${entradas.length>LIMITE ? `<div class="hint" style="padding:10px;">Mostrando los ${LIMITE} más recientes de ${entradas.length}. Usa los filtros para acotar.</div>` : ''}
        </div>
        <div class="modal-actions">
          ${completo ? `<button class="btn btn-ghost" id="audRecientes">← Volver a los últimos ${AUDITORIA_MESES_EN_PANTALLA} meses</button>` : `<button class="btn btn-ghost" id="audCompleto">🔎 Ver historial completo</button>`}
          <button class="btn" id="auditoriaCerrar">Cerrar</button>
        </div>
      </div></div>`;
    document.getElementById('auditoriaCerrar').onclick = () => host.remove();
    document.getElementById('fAudAutor').onchange = e => { filtros.autor = e.target.value; pintar(); };
    document.getElementById('fAudAccion').onchange = e => { filtros.accion = e.target.value; pintar(); };
    const ft = document.getElementById('fAudTexto');
    ft.oninput = () => { filtros.texto = ft.value; clearTimeout(pintar._t); pintar._t = setTimeout(()=>{ pintar(); const f2 = document.getElementById('fAudTexto'); if(f2){ f2.focus(); f2.setSelectionRange(f2.value.length, f2.value.length); } }, 300); };
    const bc = document.getElementById('audCompleto'); if(bc) bc.onclick = () => { completo = { desde:'', hasta:'', entradas:null }; filtros.autor = 'todos'; pintar(); };
    const br = document.getElementById('audRecientes'); if(br) br.onclick = () => { completo = null; filtros.autor = 'todos'; pintar(); };
    const bb = document.getElementById('audBuscar'); if(bb) bb.onclick = async () => {
      completo.desde = document.getElementById('fAudDesde').value; completo.hasta = document.getElementById('fAudHasta').value;
      completo.cargando = true; completo.error = ''; pintar();
      try{ completo.entradas = await consultarHistorialCompleto(completo.desde, completo.hasta); }
      catch(e){ completo.error = (e && (e.code||e.message)) || String(e); completo.entradas = []; }
      completo.cargando = false; if(document.body.contains(host)) pintar();
    };
  };
  document.getElementById('crm-app').appendChild(host);
  pintar();
}
function abrirPapelera(){
  const items = (state.papelera||[]).slice().sort((a,b)=> b.eliminadoFecha.localeCompare(a.eliminadoFecha));
  const host = document.createElement('div'); host.id = 'papeleraHost';
  host.innerHTML = `
    <div class="modal-backdrop"><div class="modal">
      <h2>🗑 Papelera</h2>
      <p class="modal-hint">Los registros eliminados se conservan aquí 30 días antes de borrarse definitivamente. Los archivos adjuntos (PDFs) no se pueden recuperar.</p>
      ${items.length===0 ? `<div class="hint">La papelera está vacía.</div>` : `<div class="card" style="padding:0;max-height:340px;overflow-y:auto;">
        <table><thead><tr><th>Tipo</th><th>Descripción</th><th>Eliminado por</th><th>Fecha</th><th></th></tr></thead><tbody>
        ${items.map(p=>`<tr><td>${ETIQUETAS_PAPELERA[p.entidad]||p.entidad}</td><td>${nombrePapelera(p)}</td><td>${p.eliminadoPor}</td><td>${fmtDate(p.eliminadoFecha.slice(0,10))}</td><td><button class="btn btn-sm" data-restaurar-papelera="${p.id}">Restaurar</button></td></tr>`).join('')}
        </tbody></table></div>`}
      <div class="modal-actions"><button class="btn" id="papeleraCerrar">Cerrar</button></div>
    </div></div>`;
  document.getElementById('crm-app').appendChild(host);
  document.getElementById('papeleraCerrar').onclick = () => host.remove();
  host.querySelectorAll('[data-restaurar-papelera]').forEach(b=> b.onclick = () => {
    const item = items.find(x=>x.id===b.dataset.restaurarPapelera);
    if(!item) return;
    host.remove();
    restaurarDePapelera(item);
  });
}
function abrirRespaldosAutomaticos(){
  const host = document.createElement('div'); host.id = 'respaldosAutoHost';
  host.innerHTML = `<div class="modal-backdrop"><div class="modal"><h2>☁ Respaldos automáticos</h2><p class="modal-hint">Cargando…</p></div></div>`;
  document.getElementById('crm-app').appendChild(host);
  if(!fbDb){ host.querySelector('.modal-hint').textContent = 'No hay conexión con la nube en este momento.'; return; }
  FB_RESPALDOS_COL().orderBy('fecha','desc').limit(12).get().then(snap=>{
    const items = []; snap.forEach(doc=> items.push(doc.data()));
    host.innerHTML = `
      <div class="modal-backdrop"><div class="modal">
        <h2>☁ Respaldos automáticos</h2>
        <p class="modal-hint">Se genera uno nuevo automáticamente cada semana, sin que tengas que hacer nada. Aquí puedes restaurar cualquiera de los últimos guardados.</p>
        ${items.length===0 ? `<div class="hint">Todavía no se ha generado ningún respaldo automático (se crea a partir de 7 días de uso).</div>` : `
        <div class="card" style="padding:0;max-height:320px;overflow-y:auto;">
          <table>
            <thead><tr><th>Fecha</th><th></th></tr></thead>
            <tbody>
              ${items.map(it=>`<tr><td>${fmtDate(it.fecha)}${it.ventas!=null?`<div style="font-size:11.5px;color:var(--ink-faint);">${it.ventas} ventas · ${it.clientes} clientes</div>`:''}${it.motivo?`<div style="font-size:11.5px;color:var(--ink-faint);">${it.motivo}</div>`:''}</td><td><button class="btn btn-sm" data-restaurar-auto="${it.fecha}">Restaurar</button></td></tr>`).join('')}
            </tbody>
          </table>
        </div>`}
        ${(()=>{ try{ const e = JSON.parse(localStorage.getItem('crm-fg-respaldo-auto-error')||'null'); return e ? `<div class="hint" style="color:#A8483A;margin-top:8px;">⚠️ El último intento automático falló (${fmtDate(e.fecha.slice(0,10))}): ${e.msg}</div>` : ''; }catch(x){ return ''; } })()}
        <div class="modal-actions">${sesionUsuario && sesionUsuario.rol==='admin' && !vistaComo ? `<button class="btn btn-primary" id="respaldoAutoAhora">☁ Respaldar ahora</button>` : ''}<button class="btn" id="respaldosAutoCerrar">Cerrar</button></div>
      </div></div>`;
    document.getElementById('respaldosAutoCerrar').onclick = () => host.remove();
    host.querySelectorAll('[data-restaurar-auto]').forEach(b=> b.onclick = () => {
      const item = items.find(x=>x.fecha===b.dataset.restaurarAuto);
      if(!item) return;
      if(!confirm(`Esto reemplazará TODOS los datos actuales del CRM con el respaldo automático del ${fmtDate(item.fecha)}. ¿Continuar?`)) return;
      b.disabled = true; b.textContent = 'Cargando…';
      leerRespaldoDeNube(item).then(texto=>{
        let data;
        try{ data = JSON.parse(texto); }
        catch(err){ alert('El respaldo guardado está dañado.'); b.disabled = false; b.textContent = 'Restaurar'; return; }
        if(aplicarRespaldoDesdeDatos(data)){ host.remove(); alert('Respaldo restaurado correctamente.'); }
      }).catch(err=>{ alert('No se pudo leer el respaldo: ' + err.message); b.disabled = false; b.textContent = 'Restaurar'; });
    });
    const btnAhora = document.getElementById('respaldoAutoAhora');
    if(btnAhora) btnAhora.onclick = async () => {
      btnAhora.disabled = true; btnAhora.textContent = 'Guardando respaldo…';
      try{
        const r = await guardarRespaldoEnNube(todayISO());
        localStorage.setItem('crm-fg-ultimo-respaldo-auto', todayISO());
        localStorage.removeItem('crm-fg-respaldo-auto-error');
        host.remove(); abrirRespaldosAutomaticos();
        console.log('Respaldo guardado', r);
      }catch(err){ avisoRespaldoFallido(err); alert('No se pudo guardar el respaldo: ' + (err.code||err.message)); btnAhora.disabled = false; btnAhora.textContent = '☁ Respaldar ahora'; }
    };
  }).catch(err=>{
    host.querySelector('.modal-hint').textContent = 'No se pudieron cargar los respaldos: ' + err.message;
  });
}


