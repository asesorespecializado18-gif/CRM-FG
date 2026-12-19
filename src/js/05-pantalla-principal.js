// ---------------- render root ----------------
function hashSimple(str){
  let h = 0;
  for(let i=0;i<str.length;i++){ h = (Math.imul(31,h) + str.charCodeAt(i)) | 0; }
  return 'h' + (h>>>0).toString(36);
}

function applyTheme(){
  const root = document.getElementById('crm-app');
  if(root) root.setAttribute('data-theme', state.tema==='oscuro' ? 'dark' : 'light');
  const icono = document.getElementById('temaIcono');
  const texto = document.getElementById('temaTexto');
  if(icono) icono.textContent = state.tema==='oscuro' ? '☀' : '☾';
  if(texto) texto.textContent = state.tema==='oscuro' ? 'Modo día' : 'Modo noche';
}

function toggleTema(){
  state.tema = state.tema==='oscuro' ? 'claro' : 'oscuro';
  save();
  applyTheme();
  if(tab==='dashboard') drawDashboardCharts();
}

function checkAuthAndRender(){
  applyTheme();
  const sidebar = document.querySelector('#crm-app .sidebar');
  if(!sesionIniciada){
    if(sidebar) sidebar.style.display = 'none';
    renderLogin();
  } else {
    if(sidebar) sidebar.style.display = '';
    if(esAsesorSesion() && (tab==='dashboard' || tab==='asesores' || tab==='cobro_comisiones' || tab==='pago_comisiones' || tab==='alto_valor' || tab==='reportes' || tab==='soat')) tab = 'ventas_seguros';
    aplicarVisibilidadNav();
    render();
    if(!esAsesorSesion()) mostrarAvisoNavegador();
    verificarRespaldoAutomatico();
    verificarResumenSemanalAutomatico();
    iniciarSincronizacion();
  }
}

function aplicarVisibilidadNav(){
  const soloAdmin = document.querySelectorAll('#crm-app .nav-btn[data-tab="dashboard"], #crm-app .nav-btn[data-tab="asesores"], #crm-app .nav-btn[data-tab="cobro_comisiones"], #crm-app .nav-btn[data-tab="pago_comisiones"], #crm-app .nav-btn[data-tab="alto_valor"], #crm-app .nav-btn[data-tab="reportes"]');
  soloAdmin.forEach(b=> b.style.display = (esAsesorSesion()||esEjecutivaSesion()) ? 'none' : '');
  const navSoat = document.querySelector('#crm-app .nav-btn[data-tab="soat"]'); if(navSoat) navSoat.style.display = esAsesorSesion() ? 'none' : '';
  const navCot = document.querySelector('#crm-app .nav-btn[data-tab="cotizaciones"]'); if(navCot) navCot.style.display = esAsesorSesion() ? 'none' : '';
  const navInicio = document.getElementById('navInicioEjecutiva'); if(navInicio) navInicio.style.display = esEjecutivaSesion() ? '' : 'none';
  const labelSesion = document.getElementById('labelSesion');
  if(labelSesion){
    if(vistaComo) labelSesion.textContent = `👁 Viendo como ${vistaComo.rol==='asesor'?'Asesor':'Ejecutiva'}: ${vistaComo.nombre}`;
    else labelSesion.textContent = sesionUsuario ? (esAsesorSesion() ? `Asesor: ${sesionUsuario.nombre}` : esEjecutivaSesion() ? `Ejecutiva: ${sesionUsuario.nombre}` : 'Sesión: Administrador') : '';
  }
  const btnVerComo = document.getElementById('btnVerComo'); if(btnVerComo) btnVerComo.style.display = (sesionUsuario && sesionUsuario.rol==='admin' && !vistaComo) ? '' : 'none';
  const btnSalirVista = document.getElementById('btnSalirVistaComo'); if(btnSalirVista) btnSalirVista.style.display = vistaComo ? '' : 'none';
}

function renderLogin(){
  const el = document.getElementById('main-view');
  // Con Firebase Authentication activo ya no existe la "primera vez": todos ingresan con su correo
  const esPrimeraVez = !fbAuth && !(state.auth && state.auth.passwordHash);
  el.innerHTML = esPrimeraVez ? `
    <div class="login-wrap">
      <div class="login-card">
        <img src="${LOGO_FULL}" alt="FG Seguros" style="max-width:220px;width:100%;height:auto;margin-bottom:10px;">
        <p>Crea una contraseña de acceso para tu cuenta de administrador.</p>
        <div id="loginError"></div>
        <div class="field"><label>Correo electrónico</label><input type="text" id="lEmail" style="width:100%;" value="${state.auth.email}" placeholder="correo@ejemplo.com"></div>
        <div class="field"><label>Crear contraseña</label><input type="password" id="lPass" style="width:100%;" placeholder="••••••••"></div>
        <div class="field"><label>Confirmar contraseña</label><input type="password" id="lPass2" style="width:100%;" placeholder="••••••••"></div>
        <button class="btn btn-primary" id="btnLogin" style="width:100%;margin-top:6px;">Crear contraseña e ingresar</button>
      </div>
    </div>` : `
    <div class="login-wrap">
      <div class="login-card">
        <img src="${LOGO_FULL}" alt="FG Seguros" style="max-width:220px;width:100%;height:auto;margin-bottom:10px;">
        <p>Ingresa con tu correo y contraseña.</p>
        <div id="loginError"></div>
        <div class="field"><label>Correo electrónico o DNI</label><input type="text" id="lEmail" style="width:100%;" placeholder="correo@ejemplo.com o tu DNI"></div>
        <div class="field"><label>Contraseña</label><input type="password" id="lPass" style="width:100%;" placeholder="••••••••"></div>
        <button class="btn btn-primary" id="btnLogin" style="width:100%;margin-top:6px;">Ingresar</button>
        <div style="text-align:center;margin-top:10px;font-size:12px;"><a href="#" id="lnkOlvideClave" class="link-inline">¿Olvidaste tu contraseña?</a></div>
        <div style="text-align:center;margin-top:14px;font-size:12px;color:var(--ink-faint);">¿Es tu primera vez en este dispositivo?<br><a href="#" id="lnkRestaurarLogin" class="link-inline">Restaurar datos desde un respaldo</a></div>
        <input type="file" id="inputRestaurarLogin" accept="application/json" style="display:none;">
      </div>
    </div>`;
  applyTheme();
  const btn = document.getElementById('btnLogin');
  const lnkRestaurar = document.getElementById('lnkRestaurarLogin');
  const inputRestaurar = document.getElementById('inputRestaurarLogin');
  if(lnkRestaurar && inputRestaurar){
    lnkRestaurar.onclick = (e) => { e.preventDefault(); inputRestaurar.click(); };
    inputRestaurar.onchange = restaurarRespaldo;
  }
  const doSubmit = () => {
    const pass = document.getElementById('lPass').value;
    const errEl = document.getElementById('loginError');
    errEl.innerHTML = '';
    if(esPrimeraVez){
      const correoAdmin = document.getElementById('lEmail').value.trim();
      const pass2 = document.getElementById('lPass2').value;
      if(!correoAdmin || !correoAdmin.includes('@')){ errEl.innerHTML = `<div class="login-error">Escribe un correo electrónico válido.</div>`; return; }
      if(!pass || pass.length<6){ errEl.innerHTML = `<div class="login-error">La contraseña debe tener al menos 6 caracteres.</div>`; return; }
      if(pass!==pass2){ errEl.innerHTML = `<div class="login-error">Las contraseñas no coinciden.</div>`; return; }
      state.auth.email = correoAdmin;
      state.auth.passwordHash = hashSimple(pass);
      save();
      sesionUsuario = { rol:'admin' };
      sesionIniciada = true;
      checkAuthAndRender();
    } else {
      ingresarConFirebase(document.getElementById('lEmail').value, pass, errEl, btn);
    }
  };
  const lnkOlvide = document.getElementById('lnkOlvideClave');
  if(lnkOlvide) lnkOlvide.onclick = async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('loginError');
    const id = document.getElementById('lEmail').value.trim().toLowerCase();
    const cuenta = id ? buscarCuentaLegacy(id) : null;
    const email = id.includes('@') ? id : ((cuenta && cuenta.email) || leerMapaDni()[id] || '');
    if(!email){ errEl.innerHTML = `<div class="login-error">Escribe primero tu correo electrónico y vuelve a pulsar "¿Olvidaste tu contraseña?".</div>`; return; }
    if(!fbAuth){ errEl.innerHTML = `<div class="login-error">No hay conexión con el servicio de acceso.</div>`; return; }
    try{
      await fbAuth.sendPasswordResetEmail(email);
      errEl.innerHTML = `<div class="login-error" style="background:#E8F3EC;color:#1F4B41;border-color:#BFD9C8;">Si ${email} tiene acceso, te enviamos un correo con un enlace para crear una nueva contraseña. Revisa también la carpeta de spam.</div>`;
    }catch(err){
      errEl.innerHTML = `<div class="login-error">No se pudo enviar el correo (${err.code||err.message}). Si aún no tienes acceso, pide al administrador que te lo cree.</div>`;
    }
  };
  btn.onclick = doSubmit;
  document.getElementById('lPass').addEventListener('keydown', e=>{ if(e.key==='Enter') doSubmit(); });
  const p2 = document.getElementById('lPass2'); if(p2) p2.addEventListener('keydown', e=>{ if(e.key==='Enter') doSubmit(); });
}

