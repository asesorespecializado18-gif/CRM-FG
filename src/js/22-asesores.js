// ================= ASESORES =================
let filtroAsesorPeriodo = 'actual', filtroAsesorNombre = '';
function viewAsesores(){
  const añoActual = String(new Date().getFullYear());
  const mesActual = String(new Date().getMonth()+1).padStart(2,'0');
  const añosDisponibles = Array.from(new Set([añoActual, ...state.ventas.map(v=>(v.fechaVenta||'').slice(0,4)).filter(Boolean)])).sort((a,b)=>b.localeCompare(a));
  const enPeriodo = v => {
    if(filtroAsesorPeriodo==='historico') return true;
    if(filtroAsesorPeriodo==='actual') return (v.fechaVenta||'').slice(0,7)===`${añoActual}-${mesActual}`;
    return (v.fechaVenta||'').slice(0,4)===filtroAsesorPeriodo;
  };
  const etiquetaPeriodo = filtroAsesorPeriodo==='historico' ? 'Histórico completo' : filtroAsesorPeriodo==='actual' ? `${MESES[new Date().getMonth()]} ${añoActual} (mes actual)` : `Año ${filtroAsesorPeriodo}`;
  return `
    <div class="page-head"><div><h1>Asesores freelance</h1><p>${state.asesores.length} asesores registrados — ${etiquetaPeriodo}</p></div><div style="display:flex;gap:8px;">${puedeDescargar() ? `<button class="btn" id="btnExportAsesoresPDF">Descargar PDF</button><button class="btn" id="btnExportAsesores">Exportar a Excel</button>` : ''}<button class="btn btn-primary" id="btnNuevoAsesor">+ Registrar asesor</button></div></div>
    <div class="toolbar">
      <input type="text" id="fAsesorNombre" placeholder="Buscar asesor por nombre" value="${filtroAsesorNombre}" style="min-width:220px;">
      <select id="fAsesorPeriodo">
        <option value="actual" ${filtroAsesorPeriodo==='actual'?'selected':''}>Comisiones del mes actual</option>
        <option value="historico" ${filtroAsesorPeriodo==='historico'?'selected':''}>Histórico completo</option>
        ${añosDisponibles.map(a=>`<option value="${a}" ${filtroAsesorPeriodo===a?'selected':''}>Año ${a}</option>`).join('')}
      </select>
    </div>
    <div class="card" style="padding:0;margin-bottom:16px;">
      <table>
        <thead><tr><th>Nombre</th><th>Teléfono</th><th>Email</th><th>Acceso</th><th># Ventas</th><th>Comisión ganada S/</th><th>Comisión ganada US$</th><th></th></tr></thead>
        <tbody>
          ${(() => {
            const listadoAsesores = filtroAsesorNombre ? state.asesores.filter(a=>a.nombre && a.nombre.toLowerCase().includes(filtroAsesorNombre.toLowerCase())) : state.asesores;
            if(listadoAsesores.length===0) return `<tr class="empty-row"><td colspan="8">${state.asesores.length===0 ? 'Aún no registras asesores.' : 'Ningún asesor coincide con la búsqueda.'}</td></tr>`;
            return listadoAsesores.map(a=>{
              const props = state.ventas.filter(v=>v.asesorId===a.id && ventaSeguroActiva(v) && enPeriodo(v));
              const totalPEN = props.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+comisionAsesor(v),0);
              const totalUSD = props.filter(v=>v.moneda==='USD').reduce((s,v)=>s+comisionAsesor(v),0);
              const acceso = a.usuario ? (a.accesoActivo===false ? `<span class="pill pill-gray">Suspendido</span>` : `<span class="pill pill-green">Con acceso</span>`) : `<span class="pill pill-gray">Sin acceso</span>`;
              return `<tr><td>${a.nombre}</td><td>${a.telefono||'—'}</td><td>${a.email||'—'}</td><td>${acceso}</td><td class="num">${props.length}</td><td class="num">${fmtMoney(totalPEN)}</td><td class="num">${fmtUSD(totalUSD)}</td><td style="white-space:nowrap;">${puedeDescargar() ? `<button class="btn btn-ghost btn-sm" data-reporte-asesor="${a.id}" title="Reporte detallado de su cartera (PDF)">📄 PDF</button> <button class="btn btn-ghost btn-sm" data-reporte-asesor-excel="${a.id}" title="Solo el monto de su comisión, en Excel">⬇ Excel</button>` : ''} <button class="btn btn-ghost btn-sm" data-edit-asesor="${a.id}">Editar</button></td></tr>`;
            }).join('');
          })()}
        </tbody>
      </table>
    </div>
    <div class="card" style="padding:0;">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:14px 16px 0;">
        <div>
          <div class="panel-title" style="margin:0;">Ejecutivas de cuenta</div>
          <div class="panel-sub">Acceso completo al sistema, sin permiso para descargar Excel ni PDF — solo pueden ingresar y editar información. Excepción opcional: el reporte Excel de Siniestros, si lo activas en su ficha.</div>
        </div>
        <button class="btn btn-primary" id="btnNuevaEjecutiva">+ Nueva ejecutiva</button>
      </div>
      <table>
        <thead><tr><th>Nombre</th><th>Usuario (correo)</th><th>Acceso</th><th></th></tr></thead>
        <tbody>
          ${state.ejecutivas.length===0 ? `<tr class="empty-row"><td colspan="4">Aún no registras ejecutivas de cuenta.</td></tr>` : state.ejecutivas.map(e=>{
            const acceso = (e.activo===false ? `<span class="pill pill-gray">Suspendida</span>` : `<span class="pill pill-green">Con acceso</span>`) + (e.descargaSiniestros!==false ? ` <span class="pill pill-gray" title="Puede descargar el reporte Excel de Siniestros">⬇ Excel siniestros</span>` : '') + (e.excelEditable!==false ? ` <span class="pill pill-gray" title="Puede descargar y subir Clientes, Pólizas y Siniestros en Excel">📊 Editar en Excel</span>` : '');
            return `<tr><td>${e.nombre}</td><td>${e.usuario||'—'}</td><td>${acceso}</td><td><button class="btn btn-ghost btn-sm" data-edit-ejecutiva="${e.id}">Editar</button></td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}
function wireAsesores(){
  const añoActual = String(new Date().getFullYear());
  const mesActual = String(new Date().getMonth()+1).padStart(2,'0');
  const enPeriodo = v => {
    if(filtroAsesorPeriodo==='historico') return true;
    if(filtroAsesorPeriodo==='actual') return (v.fechaVenta||'').slice(0,7)===`${añoActual}-${mesActual}`;
    return (v.fechaVenta||'').slice(0,4)===filtroAsesorPeriodo;
  };
  const fp = document.getElementById('fAsesorPeriodo'); if(fp) fp.onchange = e=>{ filtroAsesorPeriodo=e.target.value; render(); };
  const fn = document.getElementById('fAsesorNombre'); if(fn) fn.oninput = e=>{ filtroAsesorNombre=e.target.value; renderDiferido('asesores'); };
  const btnNuevaEj = document.getElementById('btnNuevaEjecutiva'); if(btnNuevaEj) btnNuevaEj.onclick = () => { editing = {type:'ejecutiva', id:null}; render(); };
  document.querySelectorAll('[data-edit-ejecutiva]').forEach(b=> b.onclick = () => { editing = {type:'ejecutiva', id:b.dataset.editEjecutiva}; render(); });
  const btnEx = document.getElementById('btnExportAsesores'); if(btnEx) btnEx.onclick = () => {
    const headers = ['Nombre','Teléfono','Email','# Ventas','Comisión ganada (S/)','Comisión ganada (US$)'];
    const listadoAsesores = filtroAsesorNombre ? state.asesores.filter(a=>a.nombre && a.nombre.toLowerCase().includes(filtroAsesorNombre.toLowerCase())) : state.asesores;
    const rows = listadoAsesores.map(a=>{
      const props = state.ventas.filter(v=>v.asesorId===a.id && ventaSeguroActiva(v) && enPeriodo(v));
      const totalPEN = props.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+comisionAsesor(v),0);
      const totalUSD = props.filter(v=>v.moneda==='USD').reduce((s,v)=>s+comisionAsesor(v),0);
      return [a.nombre, a.telefono||'', a.email||'', props.length, totalPEN, totalUSD];
    });
    exportExcel('comisiones-asesores.xlsx', headers, rows);
  };
  const btnPdf = document.getElementById('btnExportAsesoresPDF'); if(btnPdf) btnPdf.onclick = () => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const etiquetaPeriodo = filtroAsesorPeriodo==='historico' ? 'Histórico completo' : filtroAsesorPeriodo==='actual' ? `${MESES[new Date().getMonth()]} ${añoActual} (mes actual)` : `Año ${filtroAsesorPeriodo}`;
    doc.setFontSize(14); doc.text('Reporte de comisiones — Asesores freelance', 14, 16);
    doc.setFontSize(10); doc.text(etiquetaPeriodo + (filtroAsesorNombre ? ` — Filtrado por: ${filtroAsesorNombre}` : ''), 14, 23);
    const listadoAsesores = filtroAsesorNombre ? state.asesores.filter(a=>a.nombre && a.nombre.toLowerCase().includes(filtroAsesorNombre.toLowerCase())) : state.asesores;
    const body = listadoAsesores.map(a=>{
      const props = state.ventas.filter(v=>v.asesorId===a.id && ventaSeguroActiva(v) && enPeriodo(v));
      const totalPEN = props.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+comisionAsesor(v),0);
      const totalUSD = props.filter(v=>v.moneda==='USD').reduce((s,v)=>s+comisionAsesor(v),0);
      return [a.nombre, a.telefono||'—', String(props.length), fmtMoney(totalPEN), fmtUSD(totalUSD)];
    });
    doc.autoTable({ startY: 28, head: [['Nombre','Teléfono','# Ventas','Comisión S/','Comisión US$']], body });
    doc.save('comisiones-asesores.pdf');
  };
  const btn = document.getElementById('btnNuevoAsesor'); if(btn) btn.onclick = ()=>{ editing={type:'asesor', id:null}; render(); };
  document.querySelectorAll('[data-edit-asesor]').forEach(b=> b.onclick = ()=>{ editing={type:'asesor', id:b.dataset.editAsesor}; render(); });
  document.querySelectorAll('[data-reporte-asesor-excel]').forEach(b=> b.onclick = () => {
    const a = state.asesores.find(x=>x.id===b.dataset.reporteAsesorExcel);
    if(!a) return;
    const props = misVentas(state.ventas).filter(v=>v.asesorId===a.id && ventaSeguroActiva(v) && enPeriodo(v)).sort((x,y)=>(x.fechaVenta||'').localeCompare(y.fechaVenta||''));
    const headers = ['Fecha','Cliente','Aseguradora','N° póliza','Moneda','Su comisión'];
    const rows = props.map(v=>{
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      return [fmtDate(v.fechaVenta), cli?cli.nombre:'', v.aseguradora||'', v.numeroPoliza||'', v.moneda==='USD'?'USD':'PEN', Number(comisionAsesor(v).toFixed(2))];
    });
    const totPEN = props.filter(v=>v.moneda!=='USD').reduce((s,v)=>s+comisionAsesor(v),0);
    const totUSD = props.filter(v=>v.moneda==='USD').reduce((s,v)=>s+comisionAsesor(v),0);
    if(totPEN) rows.push(['', '', '', '', 'Total PEN', Number(totPEN.toFixed(2))]);
    if(totUSD) rows.push(['', '', '', '', 'Total USD', Number(totUSD.toFixed(2))]);
    exportExcel(`comisiones-${a.nombre.replace(/\s+/g,'-').toLowerCase()}.xlsx`, headers, rows);
  });
  document.querySelectorAll('[data-reporte-asesor]').forEach(b=> b.onclick = () => {
    const a = state.asesores.find(x=>x.id===b.dataset.reporteAsesor);
    if(!a) return;
    const props = misVentas(state.ventas).filter(v=>v.asesorId===a.id && ventaSeguroActiva(v) && enPeriodo(v)).sort((x,y)=>(x.fechaVenta||'').localeCompare(y.fechaVenta||''));
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const etiquetaPeriodo = filtroAsesorPeriodo==='historico' ? 'Histórico completo' : filtroAsesorPeriodo==='actual' ? `${MESES[new Date().getMonth()]} ${añoActual} (mes actual)` : `Año ${filtroAsesorPeriodo}`;
    doc.setFontSize(14); doc.text(`Reporte de cartera — ${a.nombre}`, 14, 16);
    doc.setFontSize(10); doc.text(`${etiquetaPeriodo} — ${props.length} venta(s)`, 14, 23);
    const filaVenta = v => {
      const cli = state.clientes.find(c=>c.id===v.clienteId);
      return [fmtDate(v.fechaVenta), folioV(v.folio), cli?cli.nombre:'', v.aseguradora||'', prodLabel(v.tipoProducto), v.numeroPoliza||'', Number(v.comisionTotal||0).toFixed(2), comisionAsesor(v).toFixed(2)];
    };
    const propsPEN = props.filter(v=>v.moneda!=='USD');
    const propsUSD = props.filter(v=>v.moneda==='USD');
    let y = 30;
    if(propsPEN.length){
      doc.setFontSize(11); doc.text('Ventas en Soles (S/)', 14, y); y += 4;
      doc.autoTable({ startY: y, head: [['Fecha','Folio','Cliente','Aseguradora','Producto','N° Póliza','Comisión 100%','Su comisión']], body: propsPEN.map(filaVenta), styles:{fontSize:8} });
      y = doc.lastAutoTable.finalY + 6;
      const totPEN = propsPEN.reduce((s,v)=>s+comisionAsesor(v),0);
      doc.setFontSize(10); doc.text(`Total en soles: S/ ${totPEN.toFixed(2)}`, 14, y); y += 10;
    }
    if(propsUSD.length){
      if(y>250){ doc.addPage(); y = 20; }
      doc.setFontSize(11); doc.text('Ventas en Dólares (US$)', 14, y); y += 4;
      doc.autoTable({ startY: y, head: [['Fecha','Folio','Cliente','Aseguradora','Producto','N° Póliza','Comisión 100%','Su comisión']], body: propsUSD.map(filaVenta), styles:{fontSize:8} });
      y = doc.lastAutoTable.finalY + 6;
      const totUSD = propsUSD.reduce((s,v)=>s+comisionAsesor(v),0);
      doc.setFontSize(10); doc.text(`Total en dólares: US$ ${totUSD.toFixed(2)}`, 14, y);
    }
    if(propsPEN.length===0 && propsUSD.length===0){ doc.setFontSize(10); doc.text('Sin ventas registradas en este periodo.', 14, y); }
    doc.save(`cartera-${a.nombre.replace(/\s+/g,'-').toLowerCase()}.pdf`);
  });
}

