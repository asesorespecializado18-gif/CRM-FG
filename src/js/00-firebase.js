// ---------------- Firebase (guardado automático en la nube) ----------------
const firebaseConfig = {
  apiKey: "AIzaSyADrF8yx_O0fIolJl2zutFtgi5VbyPv52c",
  authDomain: "crm-fg-21ec0.firebaseapp.com",
  projectId: "crm-fg-21ec0",
  storageBucket: "crm-fg-21ec0.firebasestorage.app",
  messagingSenderId: "593208302721",
  appId: "1:593208302721:web:6d411fd16bfdfc28094180"
};
let fbDb = null;
let fbStorage = null;
let fbAuth = null; // inicio de sesión de Firebase: protege la base de datos (las reglas exigen usuario autenticado)
try{
  firebase.initializeApp(firebaseConfig);
  fbDb = firebase.firestore();
  try{ fbAuth = firebase.auth(); fbAuth.languageCode = 'es'; }catch(e){ console.error('Firebase Auth no disponible', e); }
  fbDb.enablePersistence({ synchronizeTabs:true }).catch(()=>{});
  fbStorage = firebase.storage();
}catch(e){ console.error('No se pudo inicializar Firebase', e); }
const FB_DOC_REF = () => fbDb.collection('crm').doc('main');
const FB_CLIENTES_COL = () => fbDb.collection('crm_clientes');
const FB_VENTAS_COL = () => fbDb.collection('crm_ventas');
const FB_ASESORES_COL = () => fbDb.collection('crm_asesores');
const FB_SINIESTROS_COL = () => fbDb.collection('crm_siniestros');
const FB_FILES_COL = () => fbDb.collection('crm_archivos');
const FB_ARCHIVO_REF = () => fbDb.collection('crm_historico').doc('ventas_archivadas');
const FB_RESPALDOS_COL = () => fbDb.collection('crm_respaldos_automaticos');
const FB_AUDITORIA_COL = () => fbDb.collection('crm_auditoria'); // historial de cambios: un registro por acción
const FB_PAPELERA_COL = () => fbDb.collection('crm_papelera');   // papelera: un registro por elemento eliminado
const FB_GESTIONES_COL = () => fbDb.collection('crm_gestiones'); // bitácora de gestiones (13 campos): un registro por gestión
const FB_COTIZACIONES_COL = () => fbDb.collection('crm_cotizaciones'); // cotizaciones copiadas del Cotizador EFC: una por cotización
const FB_CONTADORES_REF = () => fbDb.collection('crm').doc('contadores'); // folios: contador único compartido por todos los usuarios
const FB_CARGAS_CLAUDE_COL = () => fbDb.collection('crm_cargas_claude'); // cargas cifradas que Claude deja para que el administrador las apruebe
const FB_LLAVE_CLAUDE_REF = () => fbDb.collection('crm').doc('llave_claude'); // llave para descifrar esas cargas (el usuario de Claude no puede leerla)
function chunkArray(arr, size){ const out=[]; for(let i=0;i<arr.length;i+=size) out.push(arr.slice(i,i+size)); return out; }
async function archivarVentasAntiguas(){
  const hace24Meses = new Date(); hace24Meses.setMonth(hace24Meses.getMonth()-24);
  const hace24MesesISO = hace24Meses.toISOString().slice(0,10);
  const aArchivar = state.ventas.filter(v => v.estadoVenta==='anulada' || (v.vigenciaFin && v.vigenciaFin < hace24MesesISO));
  if(aArchivar.length===0){ alert('No hay ventas antiguas para archivar por ahora (más de 24 meses vencidas, o anuladas).'); return; }
  if(!confirm(`Se van a archivar ${aArchivar.length} venta(s) antigua(s) (anuladas o vencidas hace más de 24 meses).\n\nNo se borran — quedan guardadas aparte en la nube, y las puedes descargar en Excel cuando quieras. Solo se quitan de la vista principal para liberar espacio.\n\n¿Continuar?`)) return;
  try{
    const snap = await FB_ARCHIVO_REF().get();
    const existentes = snap.exists ? (snap.data().ventas||[]) : [];
    await FB_ARCHIVO_REF().set({ ventas: existentes.concat(aArchivar), actualizado: new Date().toISOString() });
    const idsArchivados = new Set(aArchivar.map(v=>v.id));
    state.ventas = state.ventas.filter(v=>!idsArchivados.has(v.id));
    save(); render();
    alert(`Listo: se archivaron ${aArchivar.length} venta(s). Siguen disponibles para descargar si las necesitas.`);
  }catch(err){
    alert('No se pudo archivar: ' + err.message);
  }
}
async function descargarVentasArchivadas(){
  try{
    const snap = await FB_ARCHIVO_REF().get();
    const ventas = snap.exists ? (snap.data().ventas||[]) : [];
    if(ventas.length===0){ alert('No tienes ventas archivadas todavía.'); return; }
    const headers = ['Folio','Cliente','Aseguradora','N° póliza','Producto','Fecha','Estado','Comisión 100%'];
    const rows = ventas.map(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      return [folioV(v.folio), cli?cli.nombre:'', v.aseguradora||'', v.numeroPoliza||'', prodLabel(v.tipoProducto), v.fechaVenta||'', v.estadoVenta==='anulada'?'Anulada':'Vencida (archivada)', Number(v.comisionTotal)||0];
    });
    exportExcel('ventas-archivadas.xlsx', headers, rows);
  }catch(err){
    alert('No se pudo descargar: ' + err.message);
  }
}
// Si Firebase Storage no está activado, el navegador reintenta la subida en silencio hasta 10 minutos.
// Por eso se comprueba antes (2 s) y se limita el tiempo de reintentos.
let storageActivo = false;
async function comprobarStorage(){
  if(storageActivo) return;
  let r = null;
  try{ r = await fetch(`https://firebasestorage.googleapis.com/v0/b/${firebaseConfig.storageBucket}/o?maxResults=1`); }
  catch(e){ throw new Error('No hay conexión con la nube. Revisa tu internet e inténtalo de nuevo.'); }
  if(r.status===404) throw new Error('Firebase Storage no está activado en el proyecto crm-fg-21ec0, por eso el PDF no se puede guardar. Hay que activarlo en la consola de Firebase (Storage › Comenzar). Los demás datos sí se guardan.');
  storageActivo = true;
}
function mensajeErrorSubida(err){
  const code = (err && err.code) || '';
  if(code==='storage/retry-limit-exceeded') return 'La nube no respondió en 1 minuto. Revisa tu internet e inténtalo de nuevo.';
  if(code==='storage/unauthorized') return 'Las reglas de Firebase Storage no permiten subir el archivo. Publica storage.rules en Firebase › Storage › Reglas.';
  if(code==='storage/quota-exceeded') return 'Se llenó el espacio de Firebase Storage.';
  return (err && err.message) || 'Error desconocido';
}
const fmtMB = b => (b/1024/1024).toFixed(1);
const LIMITE_ARCHIVO_MB = 100; // tamaño máximo por archivo (PDF y adjuntos) que se sube a Firebase Storage
const LIMITE_ARCHIVO = LIMITE_ARCHIVO_MB*1024*1024;
async function guardarArchivoFirebase(nombre, dataUrl, alAvanzar){
  if(!fbStorage) throw new Error('Firebase Storage no cargó. Recarga la página.');
  await comprobarStorage();
  try{ fbStorage.setMaxUploadRetryTime(60*1000); }catch(e){}
  const id = Math.random().toString(36).slice(2,10) + Date.now().toString(36); // uid() vive dentro del bloque principal y aquí no existe
  const ref = fbStorage.ref().child(`archivos/${id}`);
  const tarea = ref.putString(dataUrl, 'data_url', { customMetadata: { nombre } });
  if(alAvanzar) tarea.on('state_changed', snap => alAvanzar(snap.bytesTransferred, snap.totalBytes));
  try{ await tarea; }
  catch(err){ throw new Error(mensajeErrorSubida(err)); }
  return id;
}
function leerComoDataUrl(file){
  return new Promise((ok, mal)=>{ const r = new FileReader(); r.onload = ()=>ok(r.result); r.onerror = ()=>mal(new Error('No se pudo leer el archivo.')); r.readAsDataURL(file); });
}
async function obtenerArchivoFirebase(id){
  try{
    const ref = fbStorage.ref().child(`archivos/${id}`);
    const url = await ref.getDownloadURL();
    const metadata = await ref.getMetadata().catch(()=>null);
    return { nombre: (metadata && metadata.customMetadata && metadata.customMetadata.nombre) || 'archivo.pdf', data: url };
  }catch(e){
    // No se encontró en Storage — puede ser un archivo subido antes de esta actualización (guardado en Firestore)
    try{
      const snap = await FB_FILES_COL().doc(id).get();
      return snap.exists ? snap.data() : null;
    }catch(e2){ console.error('No se pudo obtener el archivo', e2); return null; }
  }
}
async function eliminarArchivoFirebase(id){
  try{ await fbStorage.ref().child(`archivos/${id}`).delete(); }catch(e){ /* puede que no exista ahí, no es un error real */ }
  try{ await FB_FILES_COL().doc(id).delete(); }catch(e){ /* puede que no exista ahí tampoco */ }
}
if(window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
async function comprimirPDF(file, targetBytes){
  const arrayBuffer = await file.arrayBuffer();
  const intentos = [ {scale:1.3, calidad:0.6}, {scale:1.1, calidad:0.45}, {scale:0.9, calidad:0.35}, {scale:0.75, calidad:0.28} ];
  for(const intento of intentos){
    try{
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
      const { jsPDF } = window.jspdf;
      let doc = null;
      for(let i=1; i<=pdf.numPages; i++){
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: intento.scale });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width; canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;
        const imgData = canvas.toDataURL('image/jpeg', intento.calidad);
        const wMm = viewport.width * 0.264583, hMm = viewport.height * 0.264583;
        if(!doc) doc = new jsPDF({ orientation: wMm>hMm?'l':'p', unit:'mm', format:[wMm,hMm] });
        else doc.addPage([wMm,hMm], wMm>hMm?'l':'p');
        doc.addImage(imgData, 'JPEG', 0, 0, wMm, hMm);
      }
      const blob = doc.output('blob');
      if(blob.size <= targetBytes){
        return new File([blob], file.name, { type:'application/pdf' });
      }
    }catch(err){ console.error('Intento de compresión falló', err); }
  }
  return null; // no se logró bajar del límite
}

