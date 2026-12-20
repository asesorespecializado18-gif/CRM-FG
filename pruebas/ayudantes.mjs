// Ayudantes de las pruebas: arman una copia del CRM sin Firebase, la sirven en local y la abren en Chrome sin ventana.
// Nada de esto toca la base de datos real: la copia usa solo el almacenamiento local del navegador de prueba.
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const aqui = dirname(fileURLToPath(import.meta.url));

// Copia del index.html preparada para pruebas:
// - sin Firebase ni Google (el CRM entra en "modo local" y usa localStorage)
// - Chart.js desde node_modules; Excel, PDF y lector de PDF se reemplazan por objetos vacíos
// - expone window.__crm(codigo) para leer y llamar funciones internas del CRM
export function htmlDePrueba(){
  let s = readFileSync(join(aqui, '..', 'index.html'), 'utf8');
  s = s.replace(/<script src="https:\/\/www\.gstatic\.com\/firebasejs[^"]*"><\/script>\s*/g, '');
  s = s.replace(/<script src="https:\/\/accounts\.google\.com[^"]*"[^>]*><\/script>/g, '');
  s = s.replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/Chart\.js[^"]*"><\/script>/, '<script src="/libs/chart.umd.js"></script>');
  s = s.replace(/<script src="https:\/\/(cdn\.sheetjs\.com|cdnjs\.cloudflare\.com)[^"]*"><\/script>/g, '');
  const k = s.lastIndexOf('})();');
  if(k < 0) throw new Error('No se encontró el final del código principal del CRM en index.html');
  return s.slice(0, k) + 'window.__crm = codigo => eval(codigo);\n' + s.slice(k);
}

let servidor = null, puerto = 0, navegador = null;
async function iniciarServidor(){
  if(servidor) return;
  const html = htmlDePrueba();
  const chart = readFileSync(join(aqui, 'node_modules', 'chart.js', 'dist', 'chart.umd.js'));
  servidor = createServer((req, res) => {
    if(req.url.startsWith('/libs/chart.umd.js')){ res.writeHead(200, { 'content-type':'text/javascript' }); return res.end(chart); }
    if(req.url === '/' || req.url.startsWith('/index.html')){ res.writeHead(200, { 'content-type':'text/html; charset=utf-8' }); return res.end(html); }
    res.writeHead(404); res.end('');
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  puerto = servidor.address().port;
}

function rutaChrome(){
  const candidatos = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  return candidatos.find(p => p && existsSync(p));
}

// Abre el CRM con los datos indicados (o vacío) y con sesión de administrador.
// Devuelve { pagina, crm(codigo), errores, cerrar() }. Las ventanas confirm() se aceptan solas y quedan en «dialogos».
export async function abrirCRM(datos, { rol = 'admin' } = {}){
  await iniciarServidor();
  if(!navegador){
    const ruta = rutaChrome();
    navegador = await chromium.launch(ruta ? { executablePath: ruta, args: ['--no-sandbox'] } : { channel: 'chrome', args: ['--no-sandbox'] });
  }
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 1000 }, timezoneId: 'America/Lima', locale: 'es-PE' });
  const pagina = await contexto.newPage();
  const errores = [], dialogos = [];
  pagina.on('pageerror', e => errores.push(e.message));
  pagina.on('dialog', d => { dialogos.push(d.message()); d.accept(); });
  await pagina.addInitScript(d => {
    if(sessionStorage.getItem('__datosCargados')) return;
    if(d) localStorage.setItem('crm-data', JSON.stringify(d));
    sessionStorage.setItem('__datosCargados', '1');
  }, datos || null);
  await pagina.goto(`http://127.0.0.1:${puerto}/index.html`);
  await pagina.waitForFunction(() => typeof window.__crm === 'function' && window.__crm('typeof state!=="undefined" && Array.isArray(state.clientes)'));
  const crm = codigo => pagina.evaluate(c => { const r = window.__crm(c); return r === undefined ? null : JSON.parse(JSON.stringify(r)); }, codigo);
  await crm(`sesionUsuario = ${JSON.stringify(rol === 'admin' ? { rol: 'admin' } : rol)}; sesionIniciada = true; checkAuthAndRender(); const r = document.getElementById('resumenHost'); if(r) r.innerHTML = ''; true`);
  return { pagina, crm, errores, dialogos, cerrar: () => contexto.close() };
}

export async function terminar(){
  if(navegador){ await navegador.close(); navegador = null; }
  if(servidor){ await new Promise(r => servidor.close(r)); servidor = null; }
}

// Venta nueva: después de «Revisar y guardar» sale el resumen; esto pulsa «Confirmar y guardar».
export async function confirmarResumen(app){
  const btn = await app.pagina.waitForSelector('#mResumenConfirmar', { timeout: 3000 }).catch(() => null);
  if(btn) await btn.click();
  return !!btn;
}

// Abre el formulario indicado (venta, cliente…) sobre el registro «id» y pulsa Guardar.
export async function abrirYGuardar(app, tipo, id, extra = {}){
  await app.crm(`editing = Object.assign({ type: ${JSON.stringify(tipo)}, id: ${JSON.stringify(id)} }, ${JSON.stringify(extra)}); render(); true`);
  await app.pagina.waitForSelector('#mSave');
  await app.pagina.click('#mSave');
  await app.pagina.waitForFunction(() => !document.querySelector('#mSave') || document.querySelector('#mValidationError[style*="display: block"], #mValidationError:not([style*="none"])'), null, { timeout: 5000 }).catch(() => {});
  await app.pagina.waitForTimeout(150);
}
