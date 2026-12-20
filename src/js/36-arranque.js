const origRender = render;
render = function(){
  origRender();
  if(tab==='dashboard') wireDashboard();
  if(tab==='inicio_ejecutiva') wireInicioEjecutiva();
  if(tab==='ventas_seguros' || tab==='ventas_oncologicos') wireVentas();
  if(tab==='cobro_comisiones') wireCobroComisiones();
  if(tab==='pago_comisiones') wirePagoComisiones();
  if(tab==='alto_valor') wireAltoValor();
  if(tab==='seguimiento') wireSeguimiento();
  if(tab==='mesa_renovaciones') wireMesaRenovaciones();
  if(tab==='reportes') wireReportes();
  try{ // contador del menú: renovaciones vencidas sin confirmar + avisadas sin respuesta + seguimientos atrasados
    const badge = document.getElementById('badgeSeguimiento');
    if(badge && sesionIniciada){
      const rv = renovacionesParaSeguimiento();
      const n = rv.filter(r=> (r.dias<0 && !['renovado','no_renueva'].includes(r.estado)) || r.sinRespuesta).length + seguimientosLista().filter(s=> s.estado==='abierto' && s.proximo && s.proximo<=todayISO()).length;
      badge.textContent = n; badge.style.display = n ? '' : 'none';
    }
  }catch(e){}
  if(tab==='polizas') wirePolizas();
  if(tab==='cobranzas') wireCobranzas();
  if(tab==='soat') wireSoat();
  if(tab==='pipeline') wirePipeline();
  if(tab==='siniestros') wireSiniestros();
  if(tab==='bitacora360') wireBitacora360();
  if(tab==='cotizaciones') wireCotizaciones();
  document.querySelectorAll('[data-cotizar-cliente]').forEach(b=> b.onclick = () => abrirCotizador(b.dataset.cotizarCliente));
  if(tab==='cartera_recuperacion') wireCarteraRecuperacion();
  if(tab==='mensajes_grupo') wireMensajesGrupo();
  if(tab==='asesores') wireAsesores();
  if(tab==='clientes') wireClientes();
};

function configurarPWA(){
  const logoMenu = document.getElementById('logoMenu'); if(logoMenu) logoMenu.src = LOGO_ICON; // logo del menú lateral
  try{
    const manifest = {
      id: '/CRM-FG/',
      name: 'FG Seguros — CRM',
      short_name: 'FG Seguros',
      description: 'Sistema de gestión de clientes, ventas y comisiones de FG Seguros.',
      start_url: '.',
      scope: '.',
      display: 'standalone',
      background_color: '#EEF1EF',
      theme_color: '#1F4B41',
      icons: [
        { src: LOGO_ICON, sizes: '192x192', type: 'image/png' },
        { src: LOGO_ICON, sizes: '512x512', type: 'image/png' }
      ]
    };
    const manifestBlob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
    const linkManifest = document.createElement('link');
    linkManifest.rel = 'manifest';
    linkManifest.href = URL.createObjectURL(manifestBlob);
    document.head.appendChild(linkManifest);

    const linkIcon = document.createElement('link');
    linkIcon.rel = 'apple-touch-icon';
    linkIcon.href = LOGO_ICON;
    document.head.appendChild(linkIcon);

    const metaTheme = document.createElement('meta');
    metaTheme.name = 'theme-color'; metaTheme.content = '#1F4B41';
    document.head.appendChild(metaTheme);

    const metaApple = document.createElement('meta');
    metaApple.name = 'apple-mobile-web-app-capable'; metaApple.content = 'yes';
    document.head.appendChild(metaApple);
    const metaAppleTitle = document.createElement('meta');
    metaAppleTitle.name = 'apple-mobile-web-app-title'; metaAppleTitle.content = 'FG Seguros';
    document.head.appendChild(metaAppleTitle);

    // ---- Botón "Instalar app" (Chrome/Edge/Android) ----
    let promptInstalacionDiferido = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      promptInstalacionDiferido = e;
      const btn = document.getElementById('btnInstalarApp');
      if(btn) btn.style.display = '';
    });
    window.addEventListener('appinstalled', () => {
      const btn = document.getElementById('btnInstalarApp');
      if(btn) btn.style.display = 'none';
      promptInstalacionDiferido = null;
    });
    document.addEventListener('click', async (e) => {
      if(e.target && e.target.id === 'btnInstalarApp' && promptInstalacionDiferido){
        promptInstalacionDiferido.prompt();
        await promptInstalacionDiferido.userChoice;
        promptInstalacionDiferido = null;
        const btn = document.getElementById('btnInstalarApp');
        if(btn) btn.style.display = 'none';
      }
    });
  }catch(e){ console.error('No se pudo preparar el modo app', e); }
}
configurarPWA();
(function arrancar(){
  if(!fbAuth){ load(); return; }
  let arrancado = false;
  const iniciar = () => { if(arrancado) return; arrancado = true; load(); };
  fbAuth.onAuthStateChanged(iniciar);
  setTimeout(iniciar, 5000);
})();

