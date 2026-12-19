// ---------------- Reporte de siniestros en Excel ----------------
// Usa la plantilla plantillas/reporte-siniestros-fg.xlsx (mismo formato, gráficos y fórmulas del reporte de gerencia)
// y reemplaza solo los datos. Los indicadores del Resumen son fórmulas sobre la tabla tblSiniestros: Excel los recalcula al abrir.
const URL_PLANTILLA_SINIESTROS = 'plantillas/reporte-siniestros-fg.xlsx';
let cargaJSZip = null;
function cargarJSZip(){
  if(window.JSZip) return Promise.resolve(window.JSZip);
  if(!cargaJSZip) cargaJSZip = new Promise((ok, fallo)=>{
    const sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
    sc.onload = ()=> ok(window.JSZip); sc.onerror = ()=>{ cargaJSZip = null; fallo(new Error('No se pudo cargar JSZip')); };
    document.head.appendChild(sc);
  });
  return cargaJSZip;
}
const XLSX_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const serialExcel = iso => { if(!iso) return null; const [y,m,d] = iso.split('-').map(Number); return (Date.UTC(y,m-1,d) - Date.UTC(1899,11,30)) / 86400000; };
const colLetra = n => { let s=''; n++; while(n>0){ const r=(n-1)%26; s=String.fromCharCode(65+r)+s; n=Math.floor((n-1)/26); } return s; };
// Hoja de cálculo editable: crea filas y celdas con el estilo (s) de la plantilla
function hojaXlsx(xml){
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const data = doc.getElementsByTagNameNS(XLSX_NS, 'sheetData')[0];
  const el = (tag, attrs) => { const e = doc.createElementNS(XLSX_NS, tag); Object.entries(attrs||{}).forEach(([k,v])=>e.setAttribute(k, v)); return e; };
  const filas = () => Array.from(data.getElementsByTagNameNS(XLSX_NS, 'row'));
  const api = {
    doc,
    borrarDesde(n){ filas().forEach(r=>{ if(Number(r.getAttribute('r'))>=n) data.removeChild(r); }); },
    // celdas: [{ v, s, tipo:'t'|'n'|'d'|'f'|'fs' }]  (fs = fórmula con resultado de texto)
    fila(n, celdas, alto){
      const r = el('row', { r:String(n) });
      if(alto){ r.setAttribute('ht', String(alto)); r.setAttribute('customHeight','1'); }
      celdas.forEach((c, i)=>{
        if(!c) return;
        const ref = colLetra(i) + n;
        const ce = el('c', { r:ref, s:String(c.s) });
        const v = c.v;
        if(c.tipo==='f' || c.tipo==='fs'){ if(c.tipo==='fs') ce.setAttribute('t','str'); const f = el('f'); f.textContent = v; ce.appendChild(f); }
        else if(v===null || v===undefined || v===''){ /* celda vacía con estilo */ }
        else if(c.tipo==='n' || c.tipo==='d'){ const val = c.tipo==='d' ? serialExcel(v) : Number(v); if(val!==null && !isNaN(val)){ const ve = el('v'); ve.textContent = String(val); ce.appendChild(ve); } }
        else { ce.setAttribute('t','inlineStr'); const is = el('is'), t = el('t'); t.setAttribute('xml:space','preserve'); t.textContent = String(v); is.appendChild(t); ce.appendChild(is); }
        r.appendChild(ce);
      });
      data.appendChild(r);
    },
    // Cambia el valor de una celda que ya existe en la plantilla (conserva su estilo)
    poner(ref, v, tipo){
      const ce = Array.from(doc.getElementsByTagNameNS(XLSX_NS, 'c')).find(c=>c.getAttribute('r')===ref);
      if(!ce) return;
      while(ce.firstChild) ce.removeChild(ce.firstChild);
      ce.removeAttribute('t');
      if(tipo==='d' || tipo==='n'){ const val = tipo==='d' ? serialExcel(v) : Number(v); const ve = el('v'); ve.textContent = String(val); ce.appendChild(ve); }
      else { ce.setAttribute('t','inlineStr'); const is = el('is'), t = el('t'); t.setAttribute('xml:space','preserve'); t.textContent = String(v??''); is.appendChild(t); ce.appendChild(is); }
    },
    rango(selector, attr, valor){ Array.from(doc.getElementsByTagNameNS(XLSX_NS, selector)).forEach(e=>{ if(e.hasAttribute(attr)) e.setAttribute(attr, valor(e.getAttribute(attr))); }); },
    xml(){ return new XMLSerializer().serializeToString(doc); },
  };
  return api;
}
// Alto aproximado de fila para textos con ajuste de línea (anchos de columna de la plantilla)
function altoFila(textos, anchos){
  let lineas = 1;
  textos.forEach((t, i)=>{ if(!t || !anchos[i]) return; lineas = Math.max(lineas, String(t).split('\n').reduce((n, p)=> n + Math.max(1, Math.ceil(p.length / (anchos[i]*1.15))), 0)); });
  return lineas>1 ? Math.min(409, lineas*14.4) : null;
}
async function descargarReporteSiniestros(lista){
  if(!puedeDescargarSiniestros()){ alert('Tu perfil no tiene permiso para descargar archivos.'); return; }
  const btn = document.getElementById('btnReporteSiniestros'); if(btn){ btn.disabled = true; btn.textContent = 'Preparando…'; }
  try{
    const JSZip = await cargarJSZip();
    const resp = await fetch(URL_PLANTILLA_SINIESTROS, { cache:'no-cache' });
    if(!resp.ok) throw new Error('No se encontró la plantilla del reporte');
    const zip = await JSZip.loadAsync(await resp.arrayBuffer());
    const blob = await armarReporteSiniestros(zip, lista, todayISO());
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `Reporte_Siniestros_FG_${todayISO()}.xlsx`;
    document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }catch(e){ console.error('No se pudo generar el reporte de siniestros', e); alert('No se pudo generar el reporte de siniestros: ' + e.message); }
  finally{ const b = document.getElementById('btnReporteSiniestros'); if(b){ b.disabled = false; b.textContent = '⬇ Descargar reporte Excel'; } }
}
// Agrega una hoja oculta (solo texto y números) a un .xlsx abierto con JSZip
async function agregarHojaOcultaXlsx(zip, nombre, aoa){
  const xmlEsc = t => String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
  const n = Object.keys(zip.files).filter(f=>/^xl\/worksheets\/sheet\d+\.xml$/.test(f)).length + 1;
  const filas = aoa.map((fila, i)=> `<row r="${i+1}">${fila.map((v, j)=>{
    if(v===null || v===undefined || v==='') return '';
    const ref = colLetra(j) + (i+1);
    return typeof v==='number' ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  zip.file(`xl/worksheets/sheet${n}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${XLSX_NS}"><sheetData>${filas}</sheetData></worksheet>`);
  let rels = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const rid = 'rIdBase' + n;
  rels = rels.replace('</Relationships>', `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/></Relationships>`);
  zip.file('xl/_rels/workbook.xml.rels', rels);
  let libro = await zip.file('xl/workbook.xml').async('string');
  const maxId = Math.max(0, ...Array.from(libro.matchAll(/sheetId="(\d+)"/g)).map(m=>Number(m[1])));
  libro = libro.replace('</sheets>', `<sheet name="${xmlEsc(nombre)}" sheetId="${maxId+1}" state="hidden" r:id="${rid}"/></sheets>`);
  zip.file('xl/workbook.xml', libro);
  let tipos = await zip.file('[Content_Types].xml').async('string');
  tipos = tipos.replace('</Types>', `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`);
  zip.file('[Content_Types].xml', tipos);
}
async function armarReporteSiniestros(zip, lista, corte){
  const diasA = (desde) => desde ? Math.round(serialExcel(corte) - serialExcel(desde)) : null;
  const diasSinMov = s => diasA(sinUltimoMov(s));
  const fechaTxt = iso => fmtDate(iso);
  const filas = lista.map(s=>({ s, numero: s.numeroSiniestro || `SN-${String(s.folio).padStart(4,'0')}`, ramo: sinRamo(s), aseg: aseguradoraCorta(s.aseguradora), cliente: sinClienteTexto(s), poliza: sinPoliza(s), bien: sinBien(s), estado: estadoSin(s).label, dias: diasSinMov(s) }))
    .sort((a,b)=> (a.s.fechaAviso||a.s.fechaEvento||'').localeCompare(b.s.fechaAviso||b.s.fechaEvento||''));
  const leer = async p => zip.file(p).async('string');

  // --- Detalle (tabla tblSiniestros) ---
  const det = hojaXlsx(await leer('xl/worksheets/sheet3.xml'));
  det.borrarDesde(5);
  const anchosDet = [5,14,16,12,34,14,22,20,11,11,15,12,12,10,9,10,60];
  (filas.length ? filas : [null]).forEach((f, i)=>{
    const r = 5 + i;
    if(!f){ det.fila(r, [7,8,8,8,9,8,8,8,10,10,7,10,11,7,12,12,13].map(s=>({ s, v:'' }))); return; }
    const s = f.s;
    det.fila(r, [
      { s:7, v:i+1, tipo:'n' }, { s:8, v:f.numero }, { s:8, v:f.ramo }, { s:8, v:f.aseg }, { s:9, v:f.cliente }, { s:8, v:f.poliza },
      { s:8, v:f.bien }, { s:8, v:s.causa||'' }, { s:10, v:s.fechaEvento||'', tipo:'d' }, { s:10, v:s.fechaAviso||'', tipo:'d' }, { s:7, v:f.estado },
      { s:10, v:sinUltimoMov(s), tipo:'d' }, { s:11, v:s.montoPagado, tipo:'n' },
      { s:7, v:`IF(OR(K${r}="Pagado",K${r}="Atendido",K${r}="Rechazado",K${r}="Cerrado sin atención"),"Cerrado","Abierto")`, tipo:'fs' },
      { s:12, v:`IF(OR(N${r}="Cerrado",J${r}=""),"",FechaCorte-J${r})`, tipo:'f' },
      { s:12, v:`IF(N${r}="Cerrado","",FechaCorte-L${r})`, tipo:'f' },
      { s:13, v:[s.notas, s.documentosPendientes ? `Pendiente: ${s.documentosPendientes}` : ''].filter(Boolean).join(' ') },
    ], altoFila([null,null,null,null,f.cliente,null,f.bien,null,null,null,null,null,null,null,null,null,s.notas], anchosDet));
  });
  const ultDet = 4 + Math.max(1, filas.length);
  det.rango('dimension', 'ref', ()=>`A1:Q${ultDet}`);
  det.rango('conditionalFormatting', 'sqref', v=> v.replace(/^([A-Z])5:[A-Z]\d+$/, (m, c)=>`${c}5:${c}${ultDet}`));
  zip.file('xl/worksheets/sheet3.xml', det.xml());
  let tabla = await leer('xl/tables/table1.xml');
  tabla = tabla.replace(/ref="A4:Q\d+"/g, `ref="A4:Q${ultDet}"`);
  zip.file('xl/tables/table1.xml', tabla);

  // --- Casos en curso ---
  const cur = hojaXlsx(await leer('xl/worksheets/sheet2.xml'));
  cur.borrarDesde(6);
  const enCurso = filas.filter(f=> siniestroAbierto(f.s) || (f.s.estado==='rechazado' && (f.dias??0) <= 30))
    .sort((a,b)=> (a.dias??9999)-(b.dias??9999));
  const semDe = f => (f.s.estado==='rechazado' || (f.dias??0)>30) ? 'ROJO' : (f.dias??0)>7 ? 'ÁMBAR' : 'VERDE';
  const estiloSem = { 'VERDE':44, 'ÁMBAR':48, 'ROJO':49 };
  const anchosCur = [11,14,30,12,14,20,11,15,10,48,16,12,36];
  enCurso.forEach((f, i)=>{
    const r = 6 + i, s = f.s, sem = semDe(f), destacado = i<4 && sem!=='ROJO';
    const ult = sinUltimoMov(s);
    const [y,m,d] = (ult||corte).split('-').map(Number);
    const proximo = s.proximoPaso || s.documentosPendientes || '';
    cur.fila(r, [
      { s:estiloSem[sem], v:sem }, { s:destacado?45:33, v:f.numero }, { s:destacado?45:33, v:f.cliente }, { s:33, v:f.aseg }, { s:33, v:f.poliza || 'Sin dato' },
      { s:33, v:f.bien || 'Sin dato' }, s.fechaEvento ? { s:34, v:s.fechaEvento, tipo:'d' } : { s:36, v:'Sin dato' }, { s:36, v:f.estado },
      { s:50, v:`FechaCorte-DATE(${y},${m},${d})`, tipo:'f' }, { s:36, v:proximo }, { s:36, v:s.responsable || 'Asesora de cuentas' },
      { s:46, v:s.fechaCompromiso||'', tipo:'d' }, { s:47, v:s.comentarioGestion||'' },
    ], altoFila([null,null,f.cliente,null,null,f.bien,null,null,null,proximo,null,null,s.comentarioGestion], anchosCur));
  });
  const ultCur = 5 + Math.max(1, enCurso.length);
  cur.rango('conditionalFormatting', 'sqref', ()=>`I6:I${ultCur}`);
  cur.rango('dataValidation', 'sqref', ()=>`L6:L${ultCur}`);
  cur.rango('dimension', 'ref', ()=>`A1:M${ultCur}`);
  cur.poner('A2', `Para la asesora de cuentas. Corte ${fechaTxt(corte)}. Llenar las columnas amarillas en cada gestión.`);
  cur.poner('A4', enCurso.length ? 'Ordenados del más reciente al más atrasado. Los ROJOS requieren gestión inmediata.' : 'No hay casos en curso a la fecha de corte.');
  zip.file('xl/worksheets/sheet2.xml', cur.xml());

  // --- Casos críticos ---
  const cri = hojaXlsx(await leer('xl/worksheets/sheet4.xml'));
  cri.borrarDesde(6);
  const criticos = filas.filter(f=> siniestroAbierto(f.s) && (f.dias??0)>30).sort((a,b)=>(b.dias??0)-(a.dias??0));
  const anchosCri = [18,12,34,16,40,12,11,60];
  let r = 6;
  criticos.forEach(f=>{
    const accion = f.s.proximoPaso || f.s.notas || '';
    cri.fila(r++, [ { s:33, v:f.numero }, { s:33, v:f.aseg }, { s:33, v:f.cliente }, { s:33, v:f.ramo }, { s:33, v:f.estado },
      { s:34, v:sinUltimoMov(f.s), tipo:'d' }, { s:f.dias>90?35:37, v:f.dias, tipo:'n' }, { s:36, v:accion } ], altoFila([null,null,f.cliente,null,null,null,null,accion], anchosCri));
  });
  if(!criticos.length) cri.fila(r++, [{ s:33, v:'Sin casos abiertos con más de 30 días sin movimiento.' }]);
  const vacia = Array(8).fill({ s:13, v:'' });
  cri.fila(r++, vacia); cri.fila(r++, vacia);
  cri.fila(r++, [{ s:38, v:'B. Rechazos del periodo y lección aprendida' }, ...Array(7).fill({ s:13, v:'' })], 46.8);
  cri.fila(r++, ['N° siniestro','Aseguradora','Cliente / asegurado','Ramo','Motivo del rechazo','Fecha','¿Evitable?','Cómo prevenirlo'].map(v=>({ s:39, v })));
  const rechazos = filas.filter(f=>f.s.estado==='rechazado').sort((a,b)=>sinUltimoMov(a.s).localeCompare(sinUltimoMov(b.s)));
  rechazos.forEach(f=>{
    cri.fila(r++, [ { s:40, v:f.numero }, { s:40, v:f.aseg }, { s:40, v:f.cliente }, { s:40, v:f.ramo }, { s:40, v:[f.s.motivoRechazo, f.s.notas].filter(Boolean).join(' — ') },
      { s:41, v:sinUltimoMov(f.s), tipo:'d' }, { s:42, v:f.s.rechazoEvitable||'' }, { s:42, v:f.s.rechazoPrevencion||'' } ], altoFila([null,null,f.cliente,null,f.s.notas,null,null,f.s.rechazoPrevencion], anchosCri));
  });
  if(!rechazos.length) cri.fila(r++, [{ s:40, v:'Sin rechazos en el periodo.' }]);
  cri.fila(r, vacia);
  cri.rango('dimension', 'ref', ()=>`A1:H${r}`);
  cri.poner('A2', `Abiertos con más de 30 días sin movimiento y rechazos del periodo (corte ${fechaTxt(corte)})`);
  zip.file('xl/worksheets/sheet4.xml', cri.xml());

  // --- Resumen ---
  const res = hojaXlsx(await leer('xl/worksheets/sheet1.xml'));
  res.poner('C4', corte, 'd');
  const fechas = filas.map(f=>f.s.fechaAviso||f.s.fechaEvento).filter(Boolean).sort();
  const MESES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  const mesTxt = iso => { const [y,m] = iso.split('-'); return `${MESES[Number(m)-1]}-${y}`; };
  res.poner('A2', `FG Seguros · Gestión de siniestros${fechas.length ? ` ${mesTxt(fechas[0])} a ${mesTxt(corte)}` : ''} · Fuente: bitácora de siniestros del CRM FG`);
  const top = (clave, n) => { const c = {}; filas.forEach(f=>{ const k = f[clave]; if(k) c[k] = (c[k]||0)+1; }); return Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,n).map(e=>e[0]); };
  const asegs = top('aseg', 5), ramos = top('ramo', 6);
  for(let i=0;i<5;i++) res.poner(`F${12+i}`, asegs[i]||'');
  for(let i=0;i<6;i++) res.poner(`F${21+i}`, ramos[i]||'');
  // Mensajes clave calculados con los datos del CRM
  const abiertos = filas.filter(f=>siniestroAbierto(f.s));
  const atrasados = abiertos.filter(f=>(f.dias??0)>30);
  const conMonto = filas.filter(f=>Number(f.s.montoPagado)>0);
  const porCliente = {}; filas.forEach(f=>{ if(f.s.clienteId) (porCliente[f.s.clienteId] = porCliente[f.s.clienteId]||[]).push(f); });
  const repetidos = Object.values(porCliente).filter(l=>l.length>1);
  const pct = (a, b) => b ? Math.round(a*100/b) : 0;
  const mensajes = [
    filas.length ? `1. ${ramos[0]||'—'} concentra ${pct(filas.filter(f=>f.ramo===ramos[0]).length, filas.length)}% de los casos; ${asegs[0]||'—'} es la aseguradora con más siniestros (${filas.filter(f=>f.aseg===asegs[0]).length}).` : '1. Aún no hay siniestros registrados en el CRM.',
    `2. Hay ${rechazos.length} rechazo${rechazos.length===1?'':'s'} en el periodo${rechazos.filter(f=>f.s.rechazoEvitable==='Sí').length ? `; ${rechazos.filter(f=>f.s.rechazoEvitable==='Sí').length} se podía${rechazos.filter(f=>f.s.rechazoEvitable==='Sí').length===1?'':'n'} prevenir` : ''}. Revisar la hoja Casos críticos.`,
    `3. ${atrasados.length} de ${abiertos.length} casos abiertos llevan más de 30 días sin movimiento${atrasados.length ? `; el más atrasado suma ${Math.max(...atrasados.map(f=>f.dias))} días` : ''}.`,
    `4. ${conMonto.length} caso${conMonto.length===1?' tiene':'s tienen'} monto pagado registrado${conMonto.length ? ` (S/ ${conMonto.reduce((t,f)=>t+Number(f.s.montoPagado),0).toLocaleString('es-PE',{maximumFractionDigits:2})})` : ''}. Registrar los montos permite medir la siniestralidad por póliza.`,
    repetidos.length ? `5. ${repetidos.length} cliente${repetidos.length===1?' tiene':'s tienen'} más de un siniestro (${repetidos.slice(0,3).map(l=>l[0].cliente).join('; ')}). Revisarlos en la renovación.` : '5. Ningún cliente tiene más de un siniestro en el periodo.',
  ];
  mensajes.forEach((t, i)=> res.poner(`B${30+i}`, t));
  zip.file('xl/worksheets/sheet1.xml', res.xml());

  // --- Notas ---
  const notas = hojaXlsx(await leer('xl/worksheets/sheet6.xml'));
  [
    `• Fuente: bitácora de siniestros del CRM FG (${filas.length} casos), descargada el ${fechaTxt(corte)}.`,
    '• El estado de cada caso es el registrado en el CRM. Si no hay gestión de cierre, el caso figura como abierto.',
    '• Cerrados: Pagado, Atendido, Rechazado y Cerrado sin atención. Los demás estados se cuentan como abiertos.',
    '• Los días sin movimiento se miden desde el último movimiento registrado (o la fecha de aviso) hasta la fecha de corte.',
    '• Para actualizar el reporte, cambia la fecha en Resumen!C4 o agrega o edita filas en la hoja Detalle. Para pasar al CRM lo trabajado aquí: Siniestros › 📊 Editar en Excel › Subir Excel editado.',
    '• Semáforo: ROJO = rechazado o más de 30 días sin movimiento · ÁMBAR = de 8 a 30 días · VERDE = hasta 7 días.',
  ].forEach((t, i)=> notas.poner(`A${4+i}`, t));
  zip.file('xl/worksheets/sheet6.xml', notas.xml());

  // Copia oculta de lo descargado: al subir el reporte en «📊 Editar en Excel» se sabe qué celdas se editaron
  const titulosBase = Object.keys(cxBaseReporte({}));
  await agregarHojaOcultaXlsx(zip, CX_HOJA_BASE, [titulosBase].concat(lista.map(s=>{ const b = cxBaseReporte(s); return titulosBase.map(h=> b[h]); })));

  return zip.generateAsync({ type:'blob', mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression:'DEFLATE' });
}

