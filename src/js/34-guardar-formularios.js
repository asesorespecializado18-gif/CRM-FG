function mostrarErrorModal(msg){
  const el = document.getElementById('mValidationError');
  if(el){ el.textContent = '⚠ ' + msg; el.style.display = ''; el.scrollIntoView({behavior:'smooth', block:'center'}); }
  else alert(msg);
}
function irAPestanaModal(nombre){
  const btn = document.querySelector(`#crm-app .mtab-btn[data-mtab="${nombre}"]`);
  if(btn) btn.click();
}
// ---- Borrador local de una venta nueva: se guarda solo en este equipo (localStorage), nunca en la base de datos ----
const BORRADOR_VENTA_DIAS = 14;
function claveBorradorVenta(){
  const s = sesionUsuario || {};
  return 'crm-borrador-venta-' + (s.asesorId || s.ejecutivaId || s.rol || 'usuario');
}
function leerBorradorVenta(){
  try{
    const d = JSON.parse(localStorage.getItem(claveBorradorVenta()) || 'null');
    if(!d || !d.valores || !d.ts) return null;
    if(Date.now() - d.ts > BORRADOR_VENTA_DIAS*86400000){ borrarBorradorVenta(); return null; }
    return d;
  }catch(e){ return null; }
}
function borrarBorradorVenta(){ try{ localStorage.removeItem(claveBorradorVenta()); }catch(e){} }

// Ficha de cliente: persona o empresa, departamento > provincia > distrito, autorización de datos y avisos junto al campo
function wireFichaCliente(){
  const selTipo = document.getElementById('mTipoDocumento');
  const bEmp = document.getElementById('mBloqueEmpresa'), bNac = document.getElementById('mBloqueNacimiento');
  if(selTipo && bEmp && bNac) selTipo.addEventListener('change', ()=>{
    const emp = selTipo.value==='RUC';
    bEmp.style.display = emp ? '' : 'none';
    bNac.style.display = emp ? 'none' : '';
  });
  const sDep = document.getElementById('mDepartamento'), sProv = document.getElementById('mProvincia'), sDist = document.getElementById('mDistrito');
  const llenar = (sel, lista, valor) => {
    // un valor guardado que no está en la lista (p. ej. cargado de otro sistema) se conserva como opción: no se borra al guardar
    const extra = (valor && !lista.includes(valor)) ? `<option value="${escHTML(valor)}">${escHTML(valor)} (dato guardado)</option>` : '';
    sel.innerHTML = `<option value="">${lista.length ? 'Seleccionar…' : '—'}</option>` + lista.map(x=>`<option value="${escHTML(x)}">${escHTML(x)}</option>`).join('') + extra;
    sel.value = valor || '';
    sel.disabled = !lista.length && !extra;
  };
  const pintarProvincias = (valor) => { const p = UBIGEO_PERU[sDep.value] || {}; llenar(sProv, Object.keys(p), valor); };
  const pintarDistritos = (valor) => { const p = UBIGEO_PERU[sDep.value] || {}; const d = p[sProv.value]; llenar(sDist, d ? d.split('|') : [], valor); };
  if(sDep && sProv && sDist){
    pintarProvincias(sProv.dataset.inicial || ''); pintarDistritos(sDist.dataset.inicial || '');
    sDep.addEventListener('change', ()=>{ pintarProvincias(''); pintarDistritos(''); });
    sProv.addEventListener('change', ()=> pintarDistritos(''));
  }
  const chk = document.getElementById('mConsentimiento'), medio = document.getElementById('mConsentimientoMedioBox');
  if(chk && medio) chk.addEventListener('change', ()=>{ medio.style.display = chk.checked ? '' : 'none'; });
  document.querySelectorAll('.modal input, .modal select, .modal textarea').forEach(el=>{
    if(el.id) el.addEventListener('input', ()=> limpiarErrorCampo(el.id));
  });
}
function wireModal(){
  let cronogramaActual = [];
  const cancel = document.getElementById('mCancel'); if(cancel) cancel.onclick = closeModal;
  // Ficha de cliente: elegir DNI o RUC automáticamente según la cantidad de dígitos
  const inpDoc = document.getElementById('mDocumento'), selTipoDoc = document.getElementById('mTipoDocumento');
  if(inpDoc && selTipoDoc) inpDoc.addEventListener('input', ()=>{
    const d = normDocumento(inpDoc.value);
    if(/^\d{11}$/.test(d)) selTipoDoc.value = 'RUC';
    else if(/^\d{8}$/.test(d)) selTipoDoc.value = 'DNI';
    if(editing && editing.type==='cliente') selTipoDoc.dispatchEvent(new Event('change'));
  });
  if(editing && editing.type==='cliente') wireFichaCliente();
  const del = document.getElementById('mDelete'); if(del) del.onclick = () => {
    if(esEjecutivaSesion()){ alert('Tu perfil no puede eliminar registros. Pídeselo al administrador.'); return; }
    const etiquetas = { venta:'esta venta', asesor:'este asesor', ejecutiva:'el acceso de esta ejecutiva', cliente:'este cliente (y perderás su historial de contacto)' };
    if(!confirm(`¿Seguro que quieres eliminar ${etiquetas[editing.type]||'este registro'}? Podrás restaurarlo desde la Papelera durante 30 días (los archivos adjuntos, si tiene, se borran de inmediato y no se pueden recuperar).`)) return;
    if(editing.type==='venta'){
      const ventaAEliminar = state.ventas.find(v=>v.id===editing.id);
      if(ventaAEliminar) moverAPapelera('venta', ventaAEliminar.id, {...ventaAEliminar});
      if(ventaAEliminar && ventaAEliminar.polizaPDFId) eliminarArchivoFirebase(ventaAEliminar.polizaPDFId);
      const cliAudDel = ventaAEliminar ? state.clientes.find(c=>c.id===ventaAEliminar.clienteId) : null;
      registrarAuditoria('eliminar', 'venta', editing.id, `Venta ${ventaAEliminar?folioV(ventaAEliminar.folio):''} — ${cliAudDel?cliAudDel.nombre:''}`);
      state.ventas = state.ventas.filter(v=>v.id!==editing.id);
    }
    if(editing.type==='asesor'){
      const asesorAEliminar = state.asesores.find(a=>a.id===editing.id);
      if(asesorAEliminar){ moverAPapelera('asesor', asesorAEliminar.id, {...asesorAEliminar}); registrarAuditoria('eliminar', 'asesor', editing.id, `Asesor: ${asesorAEliminar.nombre}`); }
      state.asesores = state.asesores.filter(a=>a.id!==editing.id);
    }
    if(editing.type==='ejecutiva'){
      const ejecAEliminar = state.ejecutivas.find(e=>e.id===editing.id);
      if(ejecAEliminar){ moverAPapelera('ejecutiva', ejecAEliminar.id, {...ejecAEliminar}); registrarAuditoria('eliminar', 'ejecutiva', editing.id, `Ejecutiva: ${ejecAEliminar.nombre}`); }
      state.ejecutivas = state.ejecutivas.filter(e=>e.id!==editing.id);
    }
    if(editing.type==='cliente'){
      const cliAEliminar = state.clientes.find(c=>c.id===editing.id);
      if(cliAEliminar) moverAPapelera('cliente', cliAEliminar.id, {...cliAEliminar});
      if(cliAEliminar && cliAEliminar.documentos) cliAEliminar.documentos.forEach(d=> d.archivoId && eliminarArchivoFirebase(d.archivoId));
      if(cliAEliminar) registrarAuditoria('eliminar', 'cliente', editing.id, `Cliente: ${cliAEliminar.nombre}`);
      state.clientes = state.clientes.filter(c=>c.id!==editing.id);
    }
    save(); closeModal(); render();
  };

  if(editing.type==='venta'){
    const esAsesoriaModalJS = bitacoraDeTab()==='asesorias';
    const v = editing.id ? (state.ventas.find(x=>x.id===editing.id) || {}) : {};
    const tipoSel = document.getElementById('mTipoComAsesor');
    const valorInput = document.getElementById('mValorComAsesor');
    const label = document.getElementById('mValorLabel');
    const hint = document.getElementById('mCalcHint');
    const totalInput = document.getElementById('mComisionTotal');
    const monedaSel = document.getElementById('mMoneda');
    const prodSel = document.getElementById('mProducto');
    // Requisitos al emitir según el producto (inspección vehicular, DPS, trama de desgravamen)
    const pintarRequisitosEmision = () => {
      const caja = document.getElementById('mRequisitosEmision'); if(!caja || !prodSel) return;
      const previos = JSON.parse(caja.dataset.req || '{}');
      caja.querySelectorAll('[data-req-chk]').forEach(chk=>{ const k = chk.dataset.reqChk; const f = caja.querySelector(`[data-req-fecha="${k}"]`); previos[k] = chk.checked ? ((f && f.value) || previos[k] || todayISO()) : ''; });
      caja.dataset.req = JSON.stringify(previos);
      const lista = requisitosDe(prodSel.value);
      caja.innerHTML = lista.length ? `<div class="panel-title" style="margin-top:6px;">Requisitos al emitir</div><p class="modal-hint" style="margin-top:-4px;">Sin estos requisitos la aseguradora puede rechazar un siniestro.</p>` + lista.map(k=>`<div style="display:flex;align-items:center;gap:10px;margin:4px 0;font-size:13px;"><label style="display:flex;align-items:center;gap:6px;flex:1;"><input type="checkbox" data-req-chk="${k}" ${previos[k]?'checked':''}> ${REQUISITOS_EMISION[k].label}</label><input type="date" data-req-fecha="${k}" value="${typeof previos[k]==='string' ? previos[k] : ''}" title="Fecha" style="width:150px;"></div>`).join('') : '';
    };
    if(prodSel){ pintarRequisitosEmision(); prodSel.addEventListener('change', pintarRequisitosEmision); }
    const bloqueSeguro = document.getElementById('mBloqueSeguro');
    const bloqueFijo = document.getElementById('mBloqueFijo');
    const fieldsVigencia = document.getElementById('mFieldsVigencia');
    const primaBrutaInput = document.getElementById('mPrimaBruta');
    const pctAseguradoraInput = document.getElementById('mPctAseguradora');
    const modoComAseguradoraSel = document.getElementById('mModoComAseguradora');
    const filaPctAseguradora = document.getElementById('mFilaPctAseguradora');
    const filaComisionFijaSeguro = document.getElementById('mFilaComisionFijaSeguro');
    const comisionAseguradoraFijaInput = document.getElementById('mComisionAseguradoraFija');
    const primaNetaLabelEl = document.getElementById('mPrimaNetaLabel');
    const primaNetaValorEl = document.getElementById('mPrimaNetaValor');
    const comisionEmpresaValorEl = document.getElementById('mComisionEmpresaValor');
    const comisionAsesorValorEl = document.getElementById('mComisionAsesorValor');
    const vigenciaInicioInput = document.getElementById('mVigenciaInicio');
    const vigenciaFinInput = document.getElementById('mVigenciaFin');
    const pctFGSel = document.getElementById('mPctFG');
    // ---- Prima neta: se calcula sola (Prima Total ÷ FACTOR) salvo que la escriban a mano ----
    const primaNetaPagoInput = document.getElementById('mPrimaNetaPago');
    const primaNetaEsManual = () => !!(primaNetaPagoInput && primaNetaPagoInput.dataset.manual==='1' && parseFloat(primaNetaPagoInput.value)>0);
    const primaNetaActual = (bruta) => primaNetaEsManual() ? parseFloat(primaNetaPagoInput.value) : calcPrimaNeta(bruta);
    const actualizarPrimaNetaAuto = () => {
      if(!primaNetaPagoInput || primaNetaPagoInput.dataset.manual==='1') return;
      const tp = document.getElementById('mPrimaTotalPago');
      const b = parseFloat(tp ? tp.value : 0)||0;
      primaNetaPagoInput.value = b ? Math.round(calcPrimaNeta(b)*100)/100 : '';
    };
    // se reasigna más abajo, cuando ya existe el cronograma de cuotas
    let autoCronograma = () => {};

    const polizaPDFInput = document.getElementById('mPolizaPDF');
    const wireQuitarPDF = () => {
      const btn = document.getElementById('mPolizaPDFQuitar');
      if(btn) btn.onclick = (e) => {
        e.preventDefault();
        pendingPolizaPDF = null;
        const info = document.getElementById('mPolizaPDFInfo');
        if(info) info.innerHTML = '';
        const oferta = document.getElementById('mPolizaPDFOferta'); if(oferta){ oferta.style.display = 'none'; oferta.innerHTML = ''; }
        if(polizaPDFInput) polizaPDFInput.value = '';
      };
    };
    const leerYAdjuntar = (fileFinal) => {
      const reader = new FileReader();
      reader.onload = () => {
        pendingPolizaPDF = { name: fileFinal.name, dataUrl: reader.result };
        const info = document.getElementById('mPolizaPDFInfo');
        if(info) info.innerHTML = `📄 ${fileFinal.name} — se guardará al hacer clic en Guardar. <a href="#" id="mPolizaPDFQuitar">quitar</a>`;
        wireQuitarPDF();
      };
      reader.readAsDataURL(fileFinal);
    };
    if(editing.pdfLeido && pendingPolizaPDF===undefined){
      pendingPolizaPDF = editing.pdfLeido;
      const info = document.getElementById('mPolizaPDFInfo');
      if(info) info.innerHTML = `📄 ${editing.pdfLeido.name} — se guardará al hacer clic en Guardar. <a href="#" id="mPolizaPDFQuitar">quitar</a>`;
      wireQuitarPDF();
    }
    const btnLeerPDFIACliente = document.getElementById('mLeerPDFIACliente');
    if(btnLeerPDFIACliente) btnLeerPDFIACliente.onclick = () => elegirPDFYRegistrar(btnLeerPDFIACliente, editing.base);
    // Venta nueva: al elegir el PDF aquí, se ofrece una vez que la IA llene el formulario con él (opcional)
    const ofrecerLecturaIA = (file) => {
      const caja = document.getElementById('mPolizaPDFOferta');
      if(!caja || editing.id || editing.pdfLeido || esAsesoriaModalJS) return;
      caja.innerHTML = `🤖 ¿Quieres que la IA lea este PDF y llene el formulario? <button type="button" class="btn btn-primary btn-sm" id="mOfertaIASi" style="margin-left:6px;">Sí, leerlo</button> <button type="button" class="btn btn-sm" id="mOfertaIANo">No, solo adjuntarlo</button><div class="hint" style="margin-top:2px;">Lo que ya escribiste se reemplaza por lo que diga la póliza.</div>`;
      caja.style.display = '';
      document.getElementById('mOfertaIASi').onclick = () => registrarVentaDesdePDF(file, document.getElementById('mOfertaIASi'), editing.base);
      document.getElementById('mOfertaIANo').onclick = () => { caja.style.display = 'none'; caja.innerHTML = ''; };
    };
    if(polizaPDFInput) polizaPDFInput.onchange = async () => {
      const file = polizaPDFInput.files[0];
      if(!file) return;
      ofrecerLecturaIA(file);
      const LIMITE = LIMITE_ARCHIVO; // 100 MB — se guarda en Firebase Storage, no en la base de datos
      if(file.size <= LIMITE){ leerYAdjuntar(file); return; }
      const info = document.getElementById('mPolizaPDFInfo');
      if(info) info.innerHTML = `⏳ Comprimiendo PDF automáticamente (pesa ${(file.size/1024/1024).toFixed(1)} MB, el máximo es ${LIMITE_ARCHIVO_MB} MB)…`;
      try{
        const comprimido = await comprimirPDF(file, LIMITE);
        if(comprimido){
          leerYAdjuntar(comprimido);
          if(info) info.innerHTML += ` <span style="color:var(--primary);">— comprimido a ${(comprimido.size/1024/1024).toFixed(1)} MB.</span>`;
        } else {
          alert(`No se pudo comprimir el archivo lo suficiente (sigue pesando más de ${LIMITE_ARCHIVO_MB} MB incluso comprimido). Prueba con una herramienta como ilovepdf.com/compress_pdf antes de subirlo.`);
          if(info) info.innerHTML = '';
          polizaPDFInput.value = '';
        }
      }catch(err){
        console.error(err);
        alert('No se pudo comprimir el PDF automáticamente. Prueba con una herramienta como ilovepdf.com/compress_pdf antes de subirlo.');
        if(info) info.innerHTML = '';
        polizaPDFInput.value = '';
      }
    };
    const linkVerPDF = document.getElementById('mPolizaPDFLink');
    if(linkVerPDF) linkVerPDF.onclick = async (e) => {
      e.preventDefault();
      const ventaActual = editing.id ? state.ventas.find(x=>x.id===editing.id) : null;
      if(!ventaActual || !ventaActual.polizaPDFId){ alert('No se encontró el archivo.'); return; }
      linkVerPDF.textContent = 'Abriendo…';
      try{
        const archivo = await obtenerArchivoFirebase(ventaActual.polizaPDFId);
        if(!archivo){ alert('El archivo ya no está disponible.'); return; }
        window.open(archivo.data, '_blank');
      }catch(err){ alert('No se pudo abrir el archivo: ' + err.message); }
      linkVerPDF.textContent = 'ver / descargar';
    };
    wireQuitarPDF();

    const modoAseguradoraEsFijo = () => modoComAseguradoraSel && modoComAseguradoraSel.value==='fijo';

    const comisionTotalActual = () => {
      if(esSeguro(prodSel.value)){
        if(modoAseguradoraEsFijo()) return parseFloat(comisionAseguradoraFijaInput.value)||0;
        const primaNeta = primaNetaActual(primaBrutaInput.value);
        const pct = parseFloat(pctAseguradoraInput.value)||0;
        return primaNeta * pct / 100;
      }
      return parseFloat(totalInput.value)||0;
    };

    const toggleModoAseguradora = () => {
      const fijo = modoAseguradoraEsFijo();
      filaPctAseguradora.style.display = fijo ? 'none' : '';
      filaComisionFijaSeguro.style.display = fijo ? '' : 'none';
      updateHint();
    };

    const updateIGVHint = () => {
      if(!esSeguro(prodSel.value)) return;
      const sym = monedaSel.value==='USD' ? 'US$' : 'S/';
      if(modoAseguradoraEsFijo()){
        const comision = parseFloat(comisionAseguradoraFijaInput.value)||0;
        primaNetaLabelEl.textContent = esAsesoriaModalJS ? 'Comisiones FG 100%' : 'Comisión de la aseguradora';
        primaNetaValorEl.textContent = `${sym} ${comision.toFixed(2)}`;
        if(comisionEmpresaValorEl) comisionEmpresaValorEl.textContent = `${sym} ${comision.toFixed(2)}`;
        return;
      }
      primaNetaLabelEl.textContent = primaNetaEsManual() ? 'Prima neta (escrita a mano en "Primas y Forma de Pago")' : `Prima neta (Prima bruta ÷ ${FACTOR_PRIMA_NETA})`;
      const bruta = parseFloat(primaBrutaInput.value)||0;
      const primaNeta = primaNetaActual(bruta);
      const pct = parseFloat(pctAseguradoraInput.value)||0;
      const comision = primaNeta*pct/100;
      primaNetaValorEl.textContent = `${sym} ${primaNeta.toFixed(2)}`;
      if(comisionEmpresaValorEl) comisionEmpresaValorEl.textContent = `${sym} ${comision.toFixed(2)}`;
    };

    const actualizarComparacionRenovacion = () => {
      if(!v.primaAnteriorRenovacion) return;
      const cajaSeguro = document.getElementById('mComparacionRenovacion');
      const cajaFijo = document.getElementById('mComparacionRenovacionFijo');
      const caja = cajaSeguro || cajaFijo;
      if(!caja) return;
      const pbInput = document.getElementById('mPrimaBruta') || document.getElementById('mPrimaBrutaFijo');
      const actual = pbInput ? (parseFloat(pbInput.value)||0) : 0;
      const anterior = Number(v.primaAnteriorRenovacion)||0;
      const monedaAnt = v.primaAnteriorRenovacionMoneda || v.moneda;
      let texto = `Prima del año anterior: ${fmtMonedaVal(anterior, monedaAnt)}`;
      if(anterior>0 && actual>0){
        const pct = ((actual-anterior)/anterior)*100;
        const signo = pct>=0 ? '+' : '';
        const color = pct>10 ? 'var(--danger)' : pct<0 ? 'var(--primary)' : 'inherit';
        texto += ` → ahora ${fmtMonedaVal(actual, monedaAnt)} <b style="color:${color};">(${signo}${pct.toFixed(1)}%)</b>`;
        if(pct>15) texto += ' — aumento fuerte, prepárate para explicarle el motivo al cliente.';
      }
      caja.innerHTML = texto;
    };
    const updateHint = () => {
      const tipo = tipoSel.value;
      const sym = monedaSel.value==='USD' ? 'US$' : 'S/';
      label.textContent = tipo==='porcentaje' ? 'Porcentaje (%)' : tipo==='fijo' ? `Monto fijo (${sym})` : 'Valor';
      valorInput.disabled = tipo==='ninguna';
      valorInput.placeholder = tipo==='porcentaje' ? '1 – 100' : tipo==='fijo' ? '70 – 200' : '';
      const total = comisionTotalActual();
      const pctFG = pctFGSel ? (parseFloat(pctFGSel.value)||70) : 70;
      const comisionFGActual = esSeguro(prodSel.value) ? total*pctFG/100 : total;
      const val = parseFloat(valorInput.value)||0;
      let monto = 0;
      if(tipo==='porcentaje') monto = total*val/100; else if(tipo==='fijo') monto = val;
      const fm = n => fmtMonedaVal(n, monedaSel.value);
      comisionAsesorValorEl.textContent = tipo==='ninguna' ? 'S/ 0.00' : fm(monto);
      // Reparto: el % del asesor se aplica sobre la comisión 100 %, pero sale de la parte de FG (nunca puede pasarla)
      let txt;
      if(tipo==='ninguna') txt = 'Esta venta no genera comisión a un asesor.';
      else if(esSeguro(prodSel.value)) txt = `Comisión 100 %: ${fm(total)} · FG recibe (${pctFG} %): ${fm(comisionFGActual)} · Asesor${tipo==='porcentaje'?` (${val} % de ${fm(total)})`:''}: ${fm(monto)} · Le queda a FG: ${fm(comisionFGActual-monto)} (sin IGV)`;
      else txt = `Margen para FG: ${fm(comisionFGActual-monto)}`;
      if(tipo!=='ninguna' && monedaSel.value==='USD') txt += ` (equiv. ${fmtMoney((comisionFGActual-monto)*(Number(state.tipoCambio)||1))} al TC actual)`;
      const excede = tipo!=='ninguna' && esSeguro(prodSel.value) && ((tipo==='porcentaje' && val>pctFG) || monto > comisionFGActual + 0.005);
      if(excede) txt = `⚠ La comisión del asesor no puede ser mayor que la parte de FG (${pctFG} % = ${fm(comisionFGActual)}). ` + txt;
      hint.textContent = txt;
      hint.style.color = excede ? 'var(--danger)' : '';
      updateIGVHint();
      actualizarComparacionRenovacion();
      autoCronograma();
    };
    tipoSel.onchange = updateHint; valorInput.oninput = updateHint; totalInput.oninput = updateHint;
    monedaSel.onchange = () => { updateHint(); };
    const sincronizarDesdeComisiones = () => {
      const totalPago = document.getElementById('mPrimaTotalPago');
      if(totalPago) totalPago.value = primaBrutaInput.value;
      actualizarPrimaNetaAuto();
    };
    primaBrutaInput.oninput = () => { sincronizarDesdeComisiones(); updateHint(); };
    // % de la aseguradora: se llena solo con la tarifa configurada (aseguradora + producto + fecha) mientras no lo escriban a mano
    const pctSugeridoAhora = () => {
      const tasa = (state.tasasComision||{})[claveTasa((document.getElementById('mAseguradora')||{}).value||'', prodSel.value)];
      const fecha = (document.getElementById('mFecha')||{}).value || todayISO();
      return tasa ? { pct: pctVigente(tasa, fecha), pctFG: pctFGVigente(tasa, fecha) } : null;
    };
    let pctAseguradoraManual = (()=>{ if(!editing.id || !v.porcentajeComisionAseguradora) return false; const sug = pctSugeridoAhora(); return !sug || Number(sug.pct)!==Number(v.porcentajeComisionAseguradora); })();
    pctAseguradoraInput.oninput = () => { pctAseguradoraManual = pctAseguradoraInput.value!==''; updateHint(); };
    let pctFGManual = !!editing.id;
    if(pctFGSel) pctFGSel.addEventListener('change', () => { pctFGManual = true; });
    const aplicarTarifaComision = () => {
      const sug = pctSugeridoAhora(); if(!sug) return;
      if(!pctAseguradoraManual && sug.pct!=null && sug.pct!=='') pctAseguradoraInput.value = sug.pct;
      if(!pctFGManual && pctFGSel && sug.pctFG && pctFGSel.querySelector(`option[value="${sug.pctFG}"]`)) pctFGSel.value = String(sug.pctFG);
      updateHint();
    };
    ['mAseguradora','mFecha'].forEach(id=>{ const el = document.getElementById(id); if(el) el.addEventListener('change', aplicarTarifaComision); });
    prodSel.addEventListener('change', aplicarTarifaComision);
    if(primaNetaPagoInput){
      const pintarAvisoNeta = () => {
        const h = document.getElementById('mPrimaNetaPagoHint'); if(!h) return;
        h.innerHTML = primaNetaPagoInput.dataset.manual==='1' ? 'Prima neta escrita a mano. <a href="#" id="mPrimaNetaRecalcular">Volver a calcularla</a>' : '';
        const lk = document.getElementById('mPrimaNetaRecalcular');
        if(lk) lk.onclick = (e) => { e.preventDefault(); primaNetaPagoInput.dataset.manual = ''; actualizarPrimaNetaAuto(); pintarAvisoNeta(); updateHint(); };
      };
      primaNetaPagoInput.oninput = () => { primaNetaPagoInput.dataset.manual = primaNetaPagoInput.value!=='' ? '1' : ''; pintarAvisoNeta(); updateHint(); };
      pintarAvisoNeta();
    }
    const primaBrutaFijoInput = document.getElementById('mPrimaBrutaFijo');
    if(primaBrutaFijoInput) primaBrutaFijoInput.oninput = () => {
      actualizarComparacionRenovacion();
      const totalPago = document.getElementById('mPrimaTotalPago');
      if(totalPago) totalPago.value = primaBrutaFijoInput.value;
      actualizarPrimaNetaAuto();
      autoCronograma();
    };
    actualizarComparacionRenovacion();
    if(comisionAseguradoraFijaInput) comisionAseguradoraFijaInput.oninput = updateHint;
    if(pctFGSel) pctFGSel.onchange = updateHint;
    if(modoComAseguradoraSel) modoComAseguradoraSel.onchange = toggleModoAseguradora;
    updateHint();
    if(modoComAseguradoraSel) toggleModoAseguradora();
    const toggleModoComision = () => {
      const seguro = esSeguro(prodSel.value);
      bloqueSeguro.style.display = seguro ? '' : 'none';
      bloqueFijo.style.display = seguro ? 'none' : '';
      updateHint();
    };
    toggleModoComision();
    const primaTotalPagoInput = document.getElementById('mPrimaTotalPago');
    if(primaTotalPagoInput){
      const sincronizarPrimaTotal = () => {
        const val = primaTotalPagoInput.value;
        if(primaBrutaInput) primaBrutaInput.value = val;
        const primaBrutaFijoInputSync = document.getElementById('mPrimaBrutaFijo');
        if(primaBrutaFijoInputSync) primaBrutaFijoInputSync.value = val;
        actualizarPrimaNetaAuto();
        updateHint();
      };
      primaTotalPagoInput.oninput = sincronizarPrimaTotal;
    }
    const toggleCamposEspeciales = () => {
      const p = prodSel.value;
      const bloqueSCTR = document.getElementById('mBloqueSCTR'); if(bloqueSCTR) bloqueSCTR.style.display = ['sctr_pension','sctr_salud','vida_ley'].includes(p) ? '' : 'none';
    };
    toggleCamposEspeciales();
    prodSel.onchange = () => { if(!editing.id){ tipoSel.value = esSeguro(prodSel.value) ? 'porcentaje' : 'fijo'; } toggleModoComision(); toggleCamposEspeciales(); };
    // Fin de vigencia: un año después del inicio, salvo que lo cambien a mano (p. ej. una póliza de 6 meses)
    let finVigenciaManual = !!(vigenciaInicioInput && vigenciaFinInput && vigenciaInicioInput.value && vigenciaFinInput.value && vigenciaFinInput.value!==addYears(vigenciaInicioInput.value, 1));
    if(vigenciaFinInput) vigenciaFinInput.addEventListener('input', () => { finVigenciaManual = !!vigenciaFinInput.value; });
    if(vigenciaInicioInput) vigenciaInicioInput.addEventListener('change', () => {
      if(vigenciaInicioInput.value && (!finVigenciaManual || !vigenciaFinInput.value)) vigenciaFinInput.value = addYears(vigenciaInicioInput.value, 1);
      const f1 = document.getElementById('mCronoFechaInicio');
      if(f1 && vigenciaInicioInput.value && !fechaPrimeraCuotaManual){ f1.value = vigenciaInicioInput.value; autoCronograma(); }
    });
    let fechaPrimeraCuotaManual = !!(editing.id && v.cronogramaCuotas && v.cronogramaCuotas.length);
    const tipoVentaSel = document.getElementById('mTipoVenta');
    if(tipoVentaSel) tipoVentaSel.addEventListener('change', () => {
      const esEnd = tipoVentaSel.value==='endoso';
      const bloque = document.getElementById('mBloqueEndoso'); if(bloque) bloque.style.display = esEnd ? '' : 'none';
      const campoFin = document.getElementById('mCampoVigenciaFin'); if(campoFin) campoFin.style.display = esEnd ? 'none' : '';
      const avisoFin = document.getElementById('mVigenciaHint'); if(avisoFin) avisoFin.style.display = esEnd ? 'none' : '';
    });
    const formaPagoSel = document.getElementById('mFormaPago');
    const chkTieneSoat = document.getElementById('mTieneSoat');
    const filaSoat = document.getElementById('mFilaSoat');
    if(chkTieneSoat && filaSoat) chkTieneSoat.onchange = () => { filaSoat.style.display = chkTieneSoat.checked ? '' : 'none'; };
    const bloqueSoatCompleto = document.getElementById('mBloqueSoatCompleto');
    const dividerSoat = document.getElementById('mDividerSoat');
    const filaQuienPago = document.getElementById('mFilaQuienPago');
    const clienteBuscarInput = document.getElementById('mClienteBuscar');
    const clienteHidden = document.getElementById('mCliente');
    const clienteResultados = document.getElementById('mClienteResultados');
    if(clienteBuscarInput && clienteHidden && clienteResultados){
      const clientesOrdenados = state.clientes.slice().sort((a,b)=>a.nombre.localeCompare(b.nombre,'es',{sensitivity:'base'}));
      const normalizarTxt = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
      const mostrarResultados = (lista) => {
        if(lista.length===0){
          clienteResultados.innerHTML = `<div style="padding:10px 12px;font-size:13px;color:var(--ink-faint);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">No hay ningún cliente con ese nombre o documento. <button type="button" class="btn btn-primary btn-sm" id="mCrearClienteDesdeBusqueda">+ Crear cliente aquí</button></div>`;
          const b = document.getElementById('mCrearClienteDesdeBusqueda');
          if(b) b.onclick = (e) => { e.stopPropagation(); clienteResultados.style.display = 'none'; abrirClienteNuevo(clienteBuscarInput.value); };
        }
        else{
          clienteResultados.innerHTML = lista.slice(0,30).map(c=>`<div class="mClienteOpcion" data-id="${c.id}" style="padding:8px 12px;font-size:13.5px;cursor:pointer;border-bottom:1px solid var(--border);">${c.nombre}${c.documento?` <span style="color:var(--ink-faint);font-size:12px;">— ${c.documento}</span>`:''}</div>`).join('');
          if(lista.length>30) clienteResultados.innerHTML += `<div style="padding:6px 12px;font-size:11.5px;color:var(--ink-faint);">Y ${lista.length-30} más — sigue escribiendo para acotar.</div>`;
        }
        clienteResultados.style.display = '';
        clienteResultados.querySelectorAll('.mClienteOpcion').forEach(el=> el.onclick = () => {
          const c = state.clientes.find(x=>x.id===el.dataset.id);
          if(!c) return;
          clienteHidden.value = c.id;
          clienteBuscarInput.value = c.nombre;
          clienteBuscarInput.style.borderColor = '';
          clienteResultados.style.display = 'none';
        });
      };
      clienteBuscarInput.oninput = () => {
        clienteHidden.value = '';
        const texto = normalizarTxt(clienteBuscarInput.value.trim());
        if(texto.length<1){ clienteResultados.style.display = 'none'; return; }
        const filtrados = clientesOrdenados.filter(c=> normalizarTxt(c.nombre).includes(texto) || (c.documento && c.documento.includes(texto)));
        mostrarResultados(filtrados);
      };
      clienteBuscarInput.onfocus = () => { if(clienteBuscarInput.value.trim().length>=1 && !clienteHidden.value) clienteBuscarInput.oninput(); };
      document.addEventListener('click', (e) => {
        if(!clienteResultados.contains(e.target) && e.target!==clienteBuscarInput) clienteResultados.style.display = 'none';
      });
      // ---- Crear un cliente nuevo sin salir de la venta (no se pierde lo escrito) ----
      const cajaNuevo = document.getElementById('mClienteNuevoBox');
      const abrirClienteNuevo = (texto, datosIA) => {
        if(!cajaNuevo) return;
        const ia = datosIA || null;
        const t = String(ia ? ia.nombre : (texto||'')).trim();
        const soloDoc = !ia && /^[\d\s.\-]{8,12}$/.test(t);
        const docIni = ia ? normDocumento(ia.documento) : (soloDoc ? normDocumento(t) : '');
        const tipoIni = (ia && ['DNI','RUC','CE'].includes(ia.tipoDocumento)) ? ia.tipoDocumento : (/^\d{11}$/.test(docIni) ? 'RUC' : 'DNI');
        cajaNuevo.innerHTML = `
          <div class="panel-title" style="margin-top:0;font-size:14px;">Nuevo cliente</div>
          ${ia ? `<div class="hint" style="margin:0 0 8px;">🤖 Datos leídos del PDF de la póliza. Revísalos y corrige lo que haga falta antes de guardar.</div>` : ''}
          <div class="field"><label>Nombre / Razón social *</label><input type="text" id="mcnNombre" style="width:100%;" value="${escHTML(soloDoc ? '' : t)}"></div>
          <div class="field-row">
            <div class="field" style="max-width:150px;"><label>Tipo de documento</label><select id="mcnTipoDoc" style="width:100%;">
              <option value="DNI" ${tipoIni==='DNI'?'selected':''}>DNI</option><option value="RUC" ${tipoIni==='RUC'?'selected':''}>RUC</option><option value="CE" ${tipoIni==='CE'?'selected':''}>Carnet de Extranjería</option>
            </select></div>
            <div class="field" style="flex:1;"><label>N° de documento *</label><input type="text" id="mcnDocumento" style="width:100%;" value="${escHTML(docIni)}"></div>
          </div>
          <div class="field-row">
            <div class="field"><label>Celular</label><input type="text" id="mcnCelular" style="width:100%;" placeholder="Ej. 987654321" value="${escHTML(ia ? ia.celular : '')}"></div>
            <div class="field"><label>Correo</label><input type="text" id="mcnCorreo" style="width:100%;" placeholder="nombre@correo.com" value="${escHTML(ia ? ia.email : '')}"></div>
          </div>
          <div class="field"><label>Dirección</label><input type="text" id="mcnDireccion" style="width:100%;" placeholder="Opcional" value="${escHTML(ia ? ia.direccion : '')}"></div>
          <div id="mcnError" style="display:none;color:var(--danger);font-size:13px;font-weight:600;margin:4px 0 8px;"></div>
          <div style="display:flex;gap:8px;"><button type="button" class="btn btn-primary btn-sm" id="mcnGuardar">Guardar cliente y usarlo en esta venta</button><button type="button" class="btn btn-sm" id="mcnCancelar">Cancelar</button></div>`;
        cajaNuevo.style.display = '';
        const inDoc = document.getElementById('mcnDocumento'), selTipo = document.getElementById('mcnTipoDoc');
        inDoc.addEventListener('input', ()=>{ const d = normDocumento(inDoc.value); if(/^\d{11}$/.test(d)) selTipo.value = 'RUC'; else if(/^\d{8}$/.test(d)) selTipo.value = 'DNI'; });
        const err = (m) => { const e = document.getElementById('mcnError'); e.textContent = '⚠ ' + m; e.style.display = ''; };
        document.getElementById('mcnCancelar').onclick = () => { cajaNuevo.style.display = 'none'; cajaNuevo.innerHTML = ''; };
        document.getElementById('mcnGuardar').onclick = () => {
          const nombre = document.getElementById('mcnNombre').value.trim();
          const tipoDocumento = selTipo.value;
          const documento = normDocumento(inDoc.value);
          let celular1 = document.getElementById('mcnCelular').value.trim();
          const email = document.getElementById('mcnCorreo').value.replace(/\s+/g,'').toLowerCase();
          const direccion = document.getElementById('mcnDireccion').value.trim();
          if(!nombre){ err('Escribe el nombre o la razón social del cliente.'); return; }
          const errDoc = validarDocumento(tipoDocumento, documento);
          if(errDoc){ err(errDoc); return; }
          const mismoDoc = state.clientes.find(c=> normDocumento(c.documento)===documento);
          if(mismoDoc){ err(`Ya existe un cliente con el ${tipoDocumento} ${documento}: ${mismoDoc.nombre}. Búscalo por su nombre en el campo Cliente.`); return; }
          if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){ err(`El correo "${email}" no tiene un formato válido (ejemplo: nombre@empresa.com). Corrígelo o déjalo vacío.`); return; }
          if(celular1){
            const m = celular1.replace(/[\s\-().]/g,'').match(/^(?:\+?51)?(9\d{8})$/);
            if(m) celular1 = m[1];
            else if(!confirm(`El número ${celular1} no parece un celular peruano (9 dígitos que empiezan con 9).\n\nSi es un fijo o del extranjero, acepta para guardarlo igual. Si no, cancela y corrígelo.`)) return;
          }
          const parecidos = buscarClientesDuplicados(nombre, documento, null);
          if(parecidos.length && !confirm(`Ya existe${parecidos.length>1?'n':''} ${parecidos.length} cliente(s) con un nombre muy parecido:\n\n${parecidos.slice(0,5).map(c=>`• ${c.nombre}${c.documento?' — '+c.documento:''}`).join('\n')}\n\n¿Seguro que es un cliente distinto?`)) return;
          const asesorVenta = esAsesorSesion() ? sesionEfectiva().asesorId : ((document.getElementById('mAsesor')||{}).value || '');
          const cli = { id: uid(), nombre, tipoDocumento, documento, direccion, ciudad:'', celular1, celular2:'', email, email2:'', personaContacto:'', fechaNacimiento:'',
            estadoContacto:'cliente', origenProspecto:'', proximoContactoFecha:'', asesorAsignado: asesorVenta, etiquetas:[], datosAdicionales:'' };
          marcarAltaCliente(cli, ia ? 'venta (datos del PDF)' : 'venta');
          state.clientes.push(cli);
          registrarAuditoria('crear', 'cliente', cli.id, `Cliente: ${cli.nombre} (creado desde el formulario de venta${ia ? ', con datos leídos del PDF' : ''})`);
          if(editing) delete editing.clienteIA;
          save();
          clientesOrdenados.push(cli);
          clientesOrdenados.sort((a,b)=>a.nombre.localeCompare(b.nombre,'es',{sensitivity:'base'}));
          clienteHidden.value = cli.id;
          clienteBuscarInput.value = cli.nombre;
          clienteBuscarInput.style.borderColor = '';
          cajaNuevo.innerHTML = `<div style="font-size:13px;">✓ Cliente <b>${escHTML(cli.nombre)}</b> creado y elegido para esta venta.</div>`;
          setTimeout(()=>{ if(cajaNuevo.textContent.includes('creado y elegido')) cajaNuevo.style.display = 'none'; }, 6000);
          if(typeof programarBorrador==='function') programarBorrador();
        };
        if(!ia) document.getElementById(docIni ? 'mcnNombre' : (t ? 'mcnDocumento' : 'mcnNombre')).focus();
      };
      // Cliente leído del PDF que no está en el CRM: se muestra su ficha ya llenada para revisarla
      if(editing.clienteIA && !clienteHidden.value){
        clienteBuscarInput.value = editing.clienteIA.nombre || '';
        abrirClienteNuevo('', editing.clienteIA);
      }
      const linkCrear = document.getElementById('mCrearClienteLink');
      if(linkCrear) linkCrear.onclick = (e) => { e.preventDefault(); abrirClienteNuevo(clienteHidden.value ? '' : clienteBuscarInput.value); };
    }
    const bloqueVehiculoCompleto = document.getElementById('mBloqueVehiculoCompleto');
    const dividerVehiculo = document.getElementById('mDividerVehiculo');
    // ---- Flota vehicular ----
    let reconectarFlota = null;
    const chkFlota = document.getElementById('mEsFlota');
    if(chkFlota){
      const cuerpo = document.getElementById('mFlotaFilas');
      const resumenFlota = () => {
        const filas = cuerpo.querySelectorAll('.fl-fila');
        filas.forEach((tr,i)=>{ tr.querySelector('.fl-num').textContent = i+1; });
        const lista = leerFilasFlota(); const total = lista.reduce((a,x)=>a+(x.suma||0),0);
        document.getElementById('mFlotaResumen').textContent = `${lista.length} vehículo(s)${total ? ' · suma asegurada total ' + total.toLocaleString('es-PE',{minimumFractionDigits:2, maximumFractionDigits:2}) : ''}${filas.length>=MAX_VEHICULOS_FLOTA ? ` · máximo ${MAX_VEHICULOS_FLOTA}` : ''}`;
        document.getElementById('mFlotaAgregar').disabled = filas.length>=MAX_VEHICULOS_FLOTA;
      };
      const conectarFilas = () => {
        cuerpo.querySelectorAll('.fl-quitar').forEach(b=> b.onclick = ()=>{ b.closest('tr').remove(); if(!cuerpo.querySelector('.fl-fila')) cuerpo.insertAdjacentHTML('beforeend', filaFlotaHTML()); conectarFilas(); });
        cuerpo.querySelectorAll('input,select').forEach(el=> el.oninput = el.onchange = resumenFlota);
        resumenFlota();
      };
      chkFlota.onchange = () => {
        document.getElementById('mVehFlota').style.display = chkFlota.checked ? '' : 'none';
        document.getElementById('mVehUnico').style.display = chkFlota.checked ? 'none' : '';
      };
      document.getElementById('mFlotaAgregar').onclick = () => {
        if(cuerpo.querySelectorAll('.fl-fila').length>=MAX_VEHICULOS_FLOTA) return;
        cuerpo.insertAdjacentHTML('beforeend', filaFlotaHTML()); conectarFilas();
        const ult = cuerpo.querySelector('.fl-fila:last-child .fl-placa'); if(ult) ult.focus();
      };
      document.getElementById('mFlotaPegarBtn').onclick = () => {
        const txt = document.getElementById('mFlotaPegar').value;
        const usoDe = u => { const t = String(u||'').toLowerCase(); const m = USOS_VEHICULO.find(([id,l])=> t===id || t===l.toLowerCase() || (t && l.toLowerCase().startsWith(t))); return m ? m[0] : ''; };
        const nuevas = txt.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>{
          const c = l.split(l.includes('\t') ? '\t' : /[;,]/).map(x=>x.trim());
          return { placa:c[0]||'', marca:c[1]||'', modelo:c[2]||'', anio:(c[3]||'').slice(0,4), serie:c[4]||'', uso:usoDe(c[5]), suma: parseFloat(String(c[6]||'').replace(/[^\d.]/g,''))||'' };
        }).filter(x=> x.placa && !/^placa$/i.test(x.placa));
        if(!nuevas.length){ alert('No se encontró ninguna fila con placa. Copia las filas desde Excel (Placa, Marca, Modelo, Año, Serie, Uso, Suma).'); return; }
        const actuales = leerFilasFlota();
        if(actuales.length + nuevas.length > MAX_VEHICULOS_FLOTA){ alert(`Son ${actuales.length + nuevas.length} vehículos en total y el máximo por póliza es ${MAX_VEHICULOS_FLOTA}.`); return; }
        cuerpo.innerHTML = actuales.concat(nuevas).map(filaFlotaHTML).join('');
        document.getElementById('mFlotaPegar').value = '';
        conectarFilas();
      };
      conectarFilas();
      reconectarFlota = (lista) => { cuerpo.innerHTML = (lista && lista.length ? lista : [{},{}]).map(filaFlotaHTML).join(''); conectarFilas(); };
    }
    if(prodSel && bloqueSoatCompleto){
      prodSel.addEventListener('change', () => {
        const mostrarSoat = prodSel.value==='seguros_vehiculares';
        bloqueSoatCompleto.style.display = mostrarSoat ? '' : 'none';
        if(dividerSoat) dividerSoat.style.display = mostrarSoat ? '' : 'none';
        if(filaQuienPago) filaQuienPago.style.display = prodSel.value==='soat' ? '' : 'none';
        const mostrarVeh = esProdVehicular(prodSel.value);
        if(bloqueVehiculoCompleto) bloqueVehiculoCompleto.style.display = mostrarVeh ? '' : 'none';
        if(dividerVehiculo) dividerVehiculo.style.display = mostrarVeh ? '' : 'none';
      });
    }
    document.querySelectorAll('.mBenefChk').forEach(chk=> chk.onchange = () => {
      const fila = document.querySelector(`.mBenefFila[data-benef-fila="${chk.dataset.benef}"]`);
      if(fila) fila.style.display = chk.checked ? '' : 'none';
    });
    const chkVehEndosado = document.getElementById('mVehEndosado');
    const filaVehEndosado = document.getElementById('mFilaVehEndosado');
    if(chkVehEndosado && filaVehEndosado) chkVehEndosado.onchange = () => { filaVehEndosado.style.display = chkVehEndosado.checked ? '' : 'none'; };
    const selVehEntidad = document.getElementById('mVehEntidadEndosataria');
    const filaVehOtraEntidad = document.getElementById('mFilaVehOtraEntidad');
    if(selVehEntidad && filaVehOtraEntidad) selVehEntidad.onchange = () => { filaVehOtraEntidad.style.display = selVehEntidad.value==='Otro banco / entidad' ? '' : 'none'; };
    const selVehMarca = document.getElementById('mVehMarca');
    const selVehModelo = document.getElementById('mVehModelo');
    const btnNuevoModeloVeh = document.getElementById('mNuevoModeloVeh');
    const repoblarModelos = (marcaPreseleccionada) => {
      if(!selVehModelo) return;
      const marca = selVehMarca.value;
      selVehModelo.innerHTML = `<option value="">${marca ? 'Seleccionar…' : 'Elige la marca primero'}</option>`;
      (state.modelosPorMarca[marca]||[]).slice().sort((a,b)=>a.localeCompare(b)).forEach(m=>{
        const opt = document.createElement('option'); opt.value = m; opt.textContent = m;
        if(m===marcaPreseleccionada) opt.selected = true;
        selVehModelo.appendChild(opt);
      });
      selVehModelo.disabled = !marca;
      if(btnNuevoModeloVeh) btnNuevoModeloVeh.disabled = !marca;
    };
    if(selVehMarca) selVehMarca.onchange = () => repoblarModelos();
    const btnNuevaMarcaVeh = document.getElementById('mNuevaMarcaVeh');
    if(btnNuevaMarcaVeh) btnNuevaMarcaVeh.onclick = () => {
      const nombre = prompt('Nombre de la nueva marca de vehículo:');
      if(nombre && nombre.trim()){
        if(!state.marcasVehiculo.includes(nombre.trim())) state.marcasVehiculo.push(nombre.trim());
        if(!state.modelosPorMarca[nombre.trim()]) state.modelosPorMarca[nombre.trim()] = [];
        save();
        const sel = document.getElementById('mVehMarca');
        const opt = document.createElement('option'); opt.value = nombre.trim(); opt.textContent = nombre.trim(); sel.appendChild(opt); sel.value = nombre.trim();
        repoblarModelos();
      }
    };
    if(btnNuevoModeloVeh) btnNuevoModeloVeh.onclick = () => {
      const marca = selVehMarca.value;
      if(!marca){ alert('Primero elige la marca del vehículo.'); return; }
      const nombre = prompt(`Nombre del nuevo modelo / versión para ${marca}:`);
      if(nombre && nombre.trim()){
        if(!state.modelosPorMarca[marca]) state.modelosPorMarca[marca] = [];
        if(!state.modelosPorMarca[marca].includes(nombre.trim())) state.modelosPorMarca[marca].push(nombre.trim());
        save();
        repoblarModelos(nombre.trim());
      }
    };
    const btnNuevaEntidadEndosataria = document.getElementById('mNuevaEntidadEndosataria');
    if(btnNuevaEntidadEndosataria) btnNuevaEntidadEndosataria.onclick = () => {
      const nombre = prompt('Nombre de la nueva entidad endosataria (banco / fondo colectivo):');
      if(nombre && nombre.trim()){
        if(!state.entidadesEndosatarias.includes(nombre.trim())) state.entidadesEndosatarias.push(nombre.trim());
        save();
        const sel = document.getElementById('mVehEntidadEndosataria');
        const opt = document.createElement('option'); opt.value = nombre.trim(); opt.textContent = nombre.trim(); sel.appendChild(opt); sel.value = nombre.trim();
      }
    };
    const estadoPagoSel = document.getElementById('mEstadoPago');
    const filaFechaPagoComision = document.getElementById('mFilaFechaPagoComision');
    if(estadoPagoSel && filaFechaPagoComision) estadoPagoSel.onchange = () => {
      filaFechaPagoComision.style.display = estadoPagoSel.value==='pagada' ? '' : 'none';
      const fechaInput = document.getElementById('mFechaPagoComision');
      if(estadoPagoSel.value==='pagada' && fechaInput && !fechaInput.value) fechaInput.value = todayISO();
    };
    const estadoVentaSel = document.getElementById('mEstadoVenta');
    const bloqueAnulacion = document.getElementById('mBloqueAnulacion');
    if(estadoVentaSel && bloqueAnulacion) estadoVentaSel.onchange = () => {
      bloqueAnulacion.style.display = estadoVentaSel.value==='anulada' ? '' : 'none';
      const fechaAnulInput = document.getElementById('mFechaAnulacion');
      if(estadoVentaSel.value==='anulada' && fechaAnulInput && !fechaAnulInput.value) fechaAnulInput.value = todayISO();
    };
    const motivoAnulacionSel = document.getElementById('mMotivoAnulacion');
    const filaOtroMotivo = document.getElementById('mFilaOtroMotivo');
    if(motivoAnulacionSel && filaOtroMotivo) motivoAnulacionSel.onchange = () => {
      filaOtroMotivo.style.display = motivoAnulacionSel.value==='otro' ? '' : 'none';
    };
    const filaCuotas = document.getElementById('mFilaCantidadCuotas');
    const cantidadCuotasInput = document.getElementById('mCantidadCuotas');
    const filaSeguimientoCuotas = document.getElementById('mFilaSeguimientoCuotas');
    const bloqueCronograma = document.getElementById('mBloqueCronograma');
    if(formaPagoSel) formaPagoSel.onchange = () => {
      const enCuotas = formaPagoSel.value==='cupones' || formaPagoSel.value==='debito_automatico';
      if(filaCuotas) filaCuotas.style.display = enCuotas ? '' : 'none';
      if(filaSeguimientoCuotas) filaSeguimientoCuotas.style.display = enCuotas ? '' : 'none';
      if(bloqueCronograma) bloqueCronograma.style.display = enCuotas ? '' : 'none';
      if(enCuotas && cantidadCuotasInput && !cantidadCuotasInput.value){
        cantidadCuotasInput.value = formaPagoSel.value==='debito_automatico' ? 12 : 6;
      }
      if(enCuotas) autoCronograma();
    };
    // ---- Pestañas del modal de venta ----
    document.querySelectorAll('#crm-app .mtab-btn').forEach(btn=>{
      btn.onclick = () => {
        document.querySelectorAll('#crm-app .mtab-btn').forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
        const target = btn.getAttribute('data-mtab');
        document.querySelectorAll('#crm-app .mtab-panel').forEach(p=>{
          p.classList.toggle('hidden', p.getAttribute('data-mtab-panel')!==target);
        });
      };
    });
    // ---- Pasos, PDF o manual, campos por ramo, asegurados y resaltado de la IA (37-venta-pasos.js) ----
    conectarPasosVenta();
    conectarEleccionIngreso();
    conectarAsegurados();
    if(prodSel){ aplicarCamposPorRamo(prodSel.value); prodSel.addEventListener('change', () => aplicarCamposPorRamo(prodSel.value)); }
    if(!editing.id && editing.pdfLeido && editing.prefill){ const pre = editing.prefill; setTimeout(()=> resaltarCamposIA(pre), 0); }
    // ---- Cronograma de cuotas ----
    const ventaEnEdicion = editing.id ? state.ventas.find(x=>x.id===editing.id) : null;
    cronogramaActual = (ventaEnEdicion && ventaEnEdicion.cronogramaCuotas) ? ventaEnEdicion.cronogramaCuotas.map(c=>({...c}))
      : (!editing.id && editing.prefill && editing.prefill.cronogramaCuotas) ? editing.prefill.cronogramaCuotas.map(c=>({...c})) : [];
    const montoTotalVenta = () => {
      const pb = parseFloat(document.getElementById('mPrimaBruta') ? document.getElementById('mPrimaBruta').value : (document.getElementById('mPrimaBrutaFijo')?document.getElementById('mPrimaBrutaFijo').value:0)) || 0;
      return pb;
    };
    const renderCronograma = () => {
      const cont = document.getElementById('mCronogramaTabla');
      if(!cont) return;
      if(!cronogramaActual.length){ cont.innerHTML = '<div class="hint">Aún no hay cronograma: escribe la prima y la cantidad de cuotas.</div>'; return; }
      cont.innerHTML = `<table class="crono-table"><thead><tr><th>#</th><th>Vencimiento</th><th>Monto</th><th>Pagada</th></tr></thead><tbody>
        ${cronogramaActual.map((c,i)=>`<tr>
          <td>${i+1}</td>
          <td><input type="date" class="crono-fecha" data-idx="${i}" value="${escHTML(c.fecha||'')}" style="width:150px;"></td>
          <td><input type="number" step="0.01" min="0" class="crono-monto" data-idx="${i}" value="${(Number(c.monto)||0).toFixed(2)}" style="width:110px;"></td>
          <td><input type="checkbox" class="crono-pagada" data-idx="${i}" ${c.pagada?'checked':''}></td>
        </tr>`).join('')}
      </tbody></table>`;
      cont.querySelectorAll('.crono-pagada').forEach(chk=>{
        chk.onchange = () => {
          const q = cronogramaActual[parseInt(chk.getAttribute('data-idx'))];
          q.pagada = chk.checked;
          // fecha y quién marcó el pago: así aparece en la Bitácora 360 (Cobranzas). Si se desmarca, se quitan.
          if(chk.checked){ q.fechaPago = todayISO(); q.pagadaPor = nombreSesionActual(); } else { delete q.fechaPago; delete q.pagadaPor; }
          actualizarProximaCuota();
        };
      });
      cont.querySelectorAll('.crono-fecha').forEach(inp=>{
        inp.onchange = () => { if(!inp.value) return; cronogramaActual[parseInt(inp.dataset.idx)].fecha = inp.value; cronogramaAutomatico = false; actualizarProximaCuota(); };
      });
      cont.querySelectorAll('.crono-monto').forEach(inp=>{
        inp.onchange = () => { cronogramaActual[parseInt(inp.dataset.idx)].monto = Math.round((parseFloat(inp.value)||0)*100)/100; cronogramaAutomatico = false; };
      });
    };
    // Próxima cuota: la primera cuota no pagada, mientras no la cambien a mano
    const proximaCuotaInput = document.getElementById('mProximaCuotaFecha');
    let proximaCuotaManual = !!(editing.id && v.proximaCuotaFecha);
    if(proximaCuotaInput) proximaCuotaInput.addEventListener('input', () => { proximaCuotaManual = !!proximaCuotaInput.value; });
    const actualizarProximaCuota = () => {
      if(!proximaCuotaInput || proximaCuotaManual) return;
      const prox = cronogramaActual.find(c=>!c.pagada && c.fecha);
      if(prox) proximaCuotaInput.value = prox.fecha;
    };
    const generarCronograma = () => {
      const n = parseInt(cantidadCuotasInput ? cantidadCuotasInput.value : 0) || 0;
      if(n<1 || n>120) return false;
      const fechaInicio = document.getElementById('mCronoFechaInicio').value || todayISO();
      const total = montoTotalVenta();
      const montoCuota = total>0 ? Math.round((total/n)*100)/100 : 0;
      const nuevas = [];
      const [yy, mm, dd] = fechaInicio.split('-').map(Number);
      for(let i=0;i<n;i++){
        // mismo día cada mes; si el mes es más corto (p. ej. 31 → febrero), el último día de ese mes
        const ultimoDia = new Date(Date.UTC(yy, mm-1+i+1, 0)).getUTCDate();
        const d = new Date(Date.UTC(yy, mm-1+i, Math.min(dd, ultimoDia)));
        const prev = cronogramaActual[i];
        nuevas.push(Object.assign({ fecha: d.toISOString().slice(0,10), monto: montoCuota, pagada: prev ? !!prev.pagada : false },
          (prev && prev.pagada && prev.fechaPago) ? { fechaPago: prev.fechaPago } : {}, (prev && prev.pagada && prev.pagadaPor) ? { pagadaPor: prev.pagadaPor } : {}));
      }
      // la última cuota absorbe los céntimos del redondeo
      if(total>0 && n>1) nuevas[n-1].monto = Math.round((total - montoCuota*(n-1))*100)/100;
      cronogramaActual = nuevas;
      renderCronograma();
      actualizarProximaCuota();
      return true;
    };
    // se regenera solo (prima, cantidad o fecha) hasta que alguien cambie a mano una fecha o un monto
    let cronogramaAutomatico = !cronogramaActual.length;
    autoCronograma = () => {
      if(!cronogramaAutomatico || !formaPagoSel || formaPagoSel.value==='contado') return;
      if(montoTotalVenta()>0) generarCronograma();
    };
    renderCronograma();
    if(cantidadCuotasInput) cantidadCuotasInput.addEventListener('input', autoCronograma);
    const fechaPrimeraCuotaInput = document.getElementById('mCronoFechaInicio');
    if(fechaPrimeraCuotaInput) fechaPrimeraCuotaInput.addEventListener('change', () => { fechaPrimeraCuotaManual = true; autoCronograma(); });
    const btnGenerarCrono = document.getElementById('mGenerarCronograma');
    if(btnGenerarCrono) btnGenerarCrono.onclick = () => {
      const n = parseInt(cantidadCuotasInput ? cantidadCuotasInput.value : 0) || 0;
      if(n<1){ alert('Indica primero la cantidad de cuotas.'); return; }
      cronogramaAutomatico = true;
      generarCronograma();
    };
    const tcLink = document.getElementById('mEditarTC');
    if(tcLink) tcLink.onclick = (e) => {
      e.preventDefault();
      const nuevo = prompt('Nuevo tipo de cambio (S/ por US$):', state.tipoCambio);
      if(nuevo && !isNaN(parseFloat(nuevo))){ state.tipoCambio = parseFloat(nuevo); save(); updateHint(); tcLink.parentElement.innerHTML = `Tipo de cambio actualizado: 1 US$ = S/ ${state.tipoCambio.toFixed(2)}`; }
    };
    const btnNuevoAsesor = document.getElementById('mNuevoAsesor');
    if(btnNuevoAsesor) btnNuevoAsesor.onclick = () => {
      const nombre = prompt('Nombre del nuevo asesor:');
      if(nombre && nombre.trim()){
        const a = { id: uid(), nombre: nombre.trim(), telefono:'', email:'', activo:true };
        state.asesores.push(a); save();
        const sel = document.getElementById('mAsesor');
        const opt = document.createElement('option'); opt.value = a.id; opt.textContent = a.nombre; sel.appendChild(opt); sel.value = a.id;
      }
    };
    const btnNuevaAseguradora = document.getElementById('mNuevaAseguradora');
    if(btnNuevaAseguradora) btnNuevaAseguradora.onclick = () => {
      const nombre = prompt('Nombre de la nueva compañía de seguros:');
      if(nombre && nombre.trim()){
        if(!state.aseguradoras.includes(nombre.trim())) state.aseguradoras.push(nombre.trim());
        save();
        const sel = document.getElementById('mAseguradora');
        const opt = document.createElement('option'); opt.value = nombre.trim(); opt.textContent = nombre.trim(); sel.appendChild(opt); sel.value = nombre.trim();
      }
    };
    const btnNuevoProducto = document.getElementById('mNuevoProducto');
    if(btnNuevoProducto) btnNuevoProducto.onclick = () => {
      const nombre = prompt('Nombre del nuevo producto:');
      if(!nombre || !nombre.trim()) return;
      const id = 'custom_' + nombre.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'') + '_' + uid().slice(0,4);
      const bitActual = bitacoraDeTab();
      const grupoNuevo = bitActual==='oncologicos' ? 'oncologico' : bitActual==='asesorias' ? 'asesoria' : undefined;
      const nuevo = { id, label: nombre.trim(), categoria: 'seguro', grupo: grupoNuevo };
      state.productosPersonalizados = state.productosPersonalizados || [];
      state.productosPersonalizados.push(nuevo);
      save();
      const sel = document.getElementById('mProducto');
      const labelOptgroup = bitActual==='oncologicos' ? 'Seguros oncológicos' : bitActual==='asesorias' ? 'Asesoría y consultoría' : 'Seguros';
      const grupoOptgroup = sel.querySelector(`optgroup[label="${labelOptgroup}"]`);
      const opt = document.createElement('option'); opt.value = nuevo.id; opt.textContent = nuevo.label;
      (grupoOptgroup||sel).appendChild(opt);
      sel.value = nuevo.id;
      toggleModoComision();
    };
    // ---- Borrador local (solo ventas nuevas) ----
    var programarBorrador = null;
    if(!editing.id){
      const modalEl = document.querySelector('#modalHost .modal');
      const EXCLUIR = new Set(['mPolizaPDF','mFlotaPegar']);
      const recogerBorrador = () => {
        const valores = {};
        modalEl.querySelectorAll('input[id], select[id], textarea[id]').forEach(el=>{
          if(el.type==='file' || EXCLUIR.has(el.id) || el.id.startsWith('mcn')) return;
          valores[el.id] = el.type==='checkbox' ? el.checked : el.value;
        });
        const netaInp = document.getElementById('mPrimaNetaPago');
        const benef = Array.from(modalEl.querySelectorAll('.mBenefChk')).filter(c=>c.checked).map(c=>{
          const t = c.dataset.benef;
          return { tipo: t, monto: (modalEl.querySelector(`.mBenefMonto[data-benef="${t}"]`)||{}).value||'', moneda: (modalEl.querySelector(`.mBenefMoneda[data-benef="${t}"]`)||{}).value||'PEN' };
        });
        const ctx = {};
        ['type','productoFijo','preselectClienteId','preselectAsesorId','preselectAseguradora','base','extra','calculoComision','duplicarDesdeId','prefill','avisoIA','clienteIA'].forEach(k=>{ if(editing[k]!==undefined) ctx[k] = editing[k]; });
        ctx.id = null;
        if(editing.pdfLeido) ctx.teniaPDF = editing.pdfLeido.name;
        return { ts: Date.now(), tab: (typeof state!=='undefined' && state.tab) || '', editing: ctx, valores, benef,
          netaManual: !!(netaInp && netaInp.dataset.manual==='1'),
          flota: (document.getElementById('mEsFlota')||{}).checked ? leerFilasFlota() : null,
          crono: cronogramaActual.map(c=>({...c})), cronoAuto: cronogramaAutomatico,
          flags: { finVigenciaManual, pctAseguradoraManual, pctFGManual, fechaPrimeraCuotaManual, proximaCuotaManual },
          clienteNombre: (document.getElementById('mClienteBuscar')||{}).value || '' };
      };
      let tBorrador = null;
      programarBorrador = () => {
        clearTimeout(tBorrador);
        tBorrador = setTimeout(()=>{
          if(!document.body.contains(modalEl) || (editing && editing.borradorPendiente)) return;
          try{ localStorage.setItem(claveBorradorVenta(), JSON.stringify(recogerBorrador())); }catch(e){ console.warn('No se pudo guardar el borrador', e); }
        }, 600);
      };
      const aplicarBorrador = (d) => {
        const setVal = (id, val) => { const el = document.getElementById(id); if(!el || el.type==='file') return null; if(el.type==='checkbox') el.checked = !!val; else el.value = val; return el; };
        // primero los campos que muestran u ocultan otros bloques (con su evento), luego todo lo demás
        const ORDEN = ['mProducto','mTipoVenta','mFormaPago','mAseguradora','mFecha','mModoComAseguradora','mVehMarca','mEsFlota','mTieneSoat','mVehEndosado','mVehEntidadEndosataria','mEstadoVenta','mMotivoAnulacion','mTipoComAsesor','mEstadoPago','mQuienPagoPrima'];
        ORDEN.forEach(id=>{ if(id in d.valores){ const el = setVal(id, d.valores[id]); if(el) el.dispatchEvent(new Event('change')); } });
        Object.entries(d.valores).forEach(([id,val])=>{ if(!ORDEN.includes(id)) setVal(id, val); });
        (d.benef||[]).forEach(b=>{
          const chk = modalEl.querySelector(`.mBenefChk[data-benef="${b.tipo}"]`); if(!chk) return;
          chk.checked = true; chk.dispatchEvent(new Event('change'));
          const mo = modalEl.querySelector(`.mBenefMonto[data-benef="${b.tipo}"]`); if(mo) mo.value = b.monto;
          const mn = modalEl.querySelector(`.mBenefMoneda[data-benef="${b.tipo}"]`); if(mn) mn.value = b.moneda;
        });
        if(d.flota && reconectarFlota) reconectarFlota(d.flota);
        const netaInp = document.getElementById('mPrimaNetaPago');
        if(netaInp){ netaInp.dataset.manual = d.netaManual ? '1' : ''; if(netaInp.oninput && d.netaManual) netaInp.oninput(); }
        const f = d.flags || {};
        finVigenciaManual = !!f.finVigenciaManual; pctAseguradoraManual = !!f.pctAseguradoraManual; pctFGManual = !!f.pctFGManual;
        fechaPrimeraCuotaManual = !!f.fechaPrimeraCuotaManual; proximaCuotaManual = !!f.proximaCuotaManual;
        cronogramaActual = (d.crono||[]).map(c=>({...c})); cronogramaAutomatico = d.cronoAuto!==false;
        renderCronograma();
        updateHint();
      };
      if(editing.borrador){
        const d = editing.borrador; delete editing.borrador;
        aplicarBorrador(d);
        const aviso = document.getElementById('mBorradorAviso');
        if(aviso){ aviso.innerHTML = `📝 Se recuperó tu venta sin terminar. Revisa los datos antes de guardar.${d.editing && d.editing.teniaPDF ? ` El PDF (${escHTML(d.editing.teniaPDF)}) no se guarda en el borrador: vuelve a adjuntarlo.` : ''}`; aviso.style.display = ''; }
      } else {
        const d = leerBorradorVenta();
        const aviso = document.getElementById('mBorradorAviso');
        if(d && aviso){
          const fecha = new Date(d.ts);
          const cuando = fecha.toLocaleDateString('es-PE', {day:'2-digit', month:'short'}) + ' ' + fecha.toLocaleTimeString('es-PE', {hour:'2-digit', minute:'2-digit'});
          aviso.innerHTML = `📝 Tienes una venta sin terminar del ${escHTML(cuando.replace(/\.$/,''))}${d.clienteNombre ? ` (cliente: <b>${escHTML(d.clienteNombre)}</b>)` : ''}. <button type="button" class="btn btn-primary btn-sm" id="mBorradorRecuperar" style="margin-left:6px;">Recuperar</button> <button type="button" class="btn btn-sm" id="mBorradorDescartar">Descartar</button>`;
          aviso.style.display = '';
          editing.borradorPendiente = true; // mientras no elija, no se pisa ese borrador
          document.getElementById('mBorradorRecuperar').onclick = () => { editing = { ...(d.editing||{}), type:'venta', id:null, borrador: d }; render(); };
          document.getElementById('mBorradorDescartar').onclick = () => { borrarBorradorVenta(); editing.borradorPendiente = false; aviso.style.display = 'none'; aviso.innerHTML = ''; programarBorrador(); };
        }
      }
      modalEl.addEventListener('input', (e)=>{ if(e.isTrusted) programarBorrador(); });
      modalEl.addEventListener('change', (e)=>{ if(e.isTrusted) programarBorrador(); });
    }
  }

  const saveBtn = document.getElementById('mSave');
  saveBtn.onclick = async () => {
   try{
    if(editing.type==='venta'){
      const tipoProductoSel = document.getElementById('mProducto').value;
      let comisionTotal, primaBruta = 0, primaNeta = 0, porcentajeComisionAseguradora = 0;
      let tasaPendiente = false;
      const modoComisionAseguradora = document.getElementById('mModoComAseguradora') ? document.getElementById('mModoComAseguradora').value : 'porcentaje';
      if(esSeguro(tipoProductoSel)){
        if(modoComisionAseguradora==='fijo'){
          comisionTotal = parseFloat(document.getElementById('mComisionAseguradoraFija').value)||0;
          // la prima también se guarda con comisión de monto fijo (antes quedaba en 0 y no dejaba guardar)
          primaBruta = parseFloat((document.getElementById('mPrimaBruta')||{}).value)||0;
          const netaFijo = document.getElementById('mPrimaNetaPago');
          primaNeta = (netaFijo && netaFijo.dataset.manual==='1' && parseFloat(netaFijo.value)>0) ? parseFloat(netaFijo.value) : calcPrimaNeta(primaBruta);
        } else {
          primaBruta = parseFloat(document.getElementById('mPrimaBruta').value)||0;
          primaNeta = calcPrimaNeta(primaBruta);
          // prima neta escrita a mano (cuando la póliza trae otra distinta a la calculada)
          const netaInp = document.getElementById('mPrimaNetaPago');
          if(netaInp && netaInp.dataset.manual==='1' && parseFloat(netaInp.value)>0) primaNeta = parseFloat(netaInp.value);
          if(esEjecutivaSesion()){
            const aseguradoraSel = document.getElementById('mAseguradora').value || '';
            const tasa = (state.tasasComision||{})[claveTasa(aseguradoraSel, tipoProductoSel)];
            const fechaVentaSel = (document.getElementById('mFecha') && document.getElementById('mFecha').value) || todayISO();
            // Al editar una venta ya registrada, la ejecutiva conserva el % que tenía mientras no cambie la aseguradora,
            // el producto ni la fecha de emisión (antes se reemplazaba por la tarifa o quedaba en 0 "pendiente de tasa").
            const ventaAntes = editing.id ? state.ventas.find(x=>x.id===editing.id) : null;
            const mismaBase = ventaAntes && (ventaAntes.aseguradora||'')===aseguradoraSel && ventaAntes.tipoProducto===tipoProductoSel && (ventaAntes.fechaVenta||'')===(document.getElementById('mFecha')||{}).value;
            if(mismaBase && (Number(ventaAntes.porcentajeComisionAseguradora)>0 || ventaAntes.estadoTasa==='pendiente')){
              porcentajeComisionAseguradora = Number(ventaAntes.porcentajeComisionAseguradora)||0;
              tasaPendiente = ventaAntes.estadoTasa==='pendiente' && !(porcentajeComisionAseguradora>0);
              if(tasaPendiente && tasa){ porcentajeComisionAseguradora = pctVigente(tasa, fechaVentaSel); tasaPendiente = false; }
            }
            else if(tasa){ porcentajeComisionAseguradora = pctVigente(tasa, fechaVentaSel); }
            else { porcentajeComisionAseguradora = 0; tasaPendiente = true; }
          } else {
            porcentajeComisionAseguradora = parseFloat(document.getElementById('mPctAseguradora').value)||0;
            if(porcentajeComisionAseguradora>70){
              const base = editing.id ? (state.ventas.find(x=>x.id===editing.id)||{}) : {};
              const pctReal = pctComisionReal({ pagosComision: base.pagosComision, primaNeta, porcentajeFG: parseFloat(document.getElementById('mPctFG').value)||70,
                moneda: document.getElementById('mMoneda').value, aseguradora: document.getElementById('mAseguradora').value || '', tipoProducto: tipoProductoSel,
                fechaVenta: document.getElementById('mFecha').value }, porcentajeComisionAseguradora);
              if(pctReal===null){ irAPestanaModal('comisiones'); mostrarErrorModal(`El % de comisión de la aseguradora dice ${porcentajeComisionAseguradora}%: debe estar entre 0.1% y 70%. Pon el % real de la póliza (pestaña "Comisiones").`); return; }
              porcentajeComisionAseguradora = pctReal;
            }
          }
          comisionTotal = primaNeta * porcentajeComisionAseguradora / 100;
        }
      } else {
        comisionTotal = parseFloat(document.getElementById('mComisionTotal').value)||0;
        primaBruta = parseFloat(document.getElementById('mPrimaBrutaFijo').value)||0;
      }
      const data = {
        clienteId: document.getElementById('mCliente').value,
        asesorId: document.getElementById('mAsesor').value || null,
        aseguradora: document.getElementById('mAseguradora').value || '',
        numeroPoliza: document.getElementById('mNumeroPoliza').value.trim(),
        canalVenta: document.getElementById('mCanal').value,
        tipoProducto: tipoProductoSel,
        detalleServicio: document.getElementById('mDetalleServicio').value.trim(),
        cantidadTrabajadores: document.getElementById('mCantTrabajadores') ? document.getElementById('mCantTrabajadores').value : '',
        montoPlanilla: document.getElementById('mMontoPlanilla') ? document.getElementById('mMontoPlanilla').value : '',
        actividadRealizar: document.getElementById('mActividadRealizar') ? document.getElementById('mActividadRealizar').value.trim() : '',
        nivelRiesgo: document.getElementById('mNivelRiesgo') ? document.getElementById('mNivelRiesgo').value : '',
        lugarOperaciones: document.getElementById('mLugarOperaciones') ? document.getElementById('mLugarOperaciones').value.trim() : '',
        beneficios: Array.from(document.querySelectorAll('.mBenefChk:checked')).map(chk=>{
          const tipo = chk.dataset.benef;
          const montoEl = document.querySelector(`.mBenefMonto[data-benef="${tipo}"]`);
          const monedaEl = document.querySelector(`.mBenefMoneda[data-benef="${tipo}"]`);
          const monto = parseFloat(montoEl ? montoEl.value : 0)||0;
          return { tipo, monto, moneda: monedaEl ? monedaEl.value : 'PEN' };
        }),
        quienPagoPrima: (tipoProductoSel==='soat' && document.getElementById('mQuienPagoPrima')) ? document.getElementById('mQuienPagoPrima').value : 'cliente',
        vehMarca: esProdVehicular(tipoProductoSel) ? document.getElementById('mVehMarca').value.trim() : '',
        vehModelo: esProdVehicular(tipoProductoSel) ? document.getElementById('mVehModelo').value.trim() : '',
        vehAnio: esProdVehicular(tipoProductoSel) ? document.getElementById('mVehAnio').value : '',
        vehPlaca: esProdVehicular(tipoProductoSel) ? document.getElementById('mVehPlaca').value.trim().toUpperCase() : '',
        vehSerie: esProdVehicular(tipoProductoSel) ? document.getElementById('mVehSerie').value.trim() : '',
        vehMotor: esProdVehicular(tipoProductoSel) ? document.getElementById('mVehMotor').value.trim() : '',
        vehColor: esProdVehicular(tipoProductoSel) ? document.getElementById('mVehColor').value.trim() : '',
        vehUso: esProdVehicular(tipoProductoSel) ? document.getElementById('mVehUso').value : '',
        vehAsientos: esProdVehicular(tipoProductoSel) ? document.getElementById('mVehAsientos').value : '',
        vehSumaAsegurada: esProdVehicular(tipoProductoSel) ? (parseFloat(document.getElementById('mVehSumaAsegurada').value)||0) : 0,
        vehEndosado: esProdVehicular(tipoProductoSel) ? document.getElementById('mVehEndosado').checked : false,
        vehEntidadEndosataria: (esProdVehicular(tipoProductoSel) && document.getElementById('mVehEndosado').checked) ? document.getElementById('mVehEntidadEndosataria').value : '',
        vehOtraEntidad: (esProdVehicular(tipoProductoSel) && document.getElementById('mVehEndosado').checked && document.getElementById('mVehEntidadEndosataria').value==='Otro banco / entidad') ? document.getElementById('mVehOtraEntidad').value.trim() : '',
        vehGPS: esProdVehicular(tipoProductoSel) ? document.getElementById('mVehGPS').checked : false,
        tieneSoat: (tipoProductoSel==='seguros_vehiculares' && document.getElementById('mTieneSoat')) ? document.getElementById('mTieneSoat').checked : false,
        soatVigenciaInicio: (tipoProductoSel==='seguros_vehiculares' && document.getElementById('mTieneSoat') && document.getElementById('mTieneSoat').checked) ? document.getElementById('mSoatInicio').value : '',
        soatVigenciaFin: (tipoProductoSel==='seguros_vehiculares' && document.getElementById('mTieneSoat') && document.getElementById('mTieneSoat').checked) ? document.getElementById('mSoatFin').value : '',
        soatAseguradora: (tipoProductoSel==='seguros_vehiculares' && document.getElementById('mTieneSoat') && document.getElementById('mTieneSoat').checked) ? document.getElementById('mSoatAseguradora').value : '',
        tipoVenta: document.getElementById('mTipoVenta').value,
        fechaVenta: document.getElementById('mFecha').value,
        vigenciaInicio: document.getElementById('mVigenciaInicio').value,
        vigenciaFin: document.getElementById('mTipoVenta').value==='endoso' ? '' : document.getElementById('mVigenciaFin').value,
        endosoNumero: document.getElementById('mTipoVenta').value==='endoso' ? document.getElementById('mEndosoNumero').value.trim() : '',
        endosoDescripcion: document.getElementById('mTipoVenta').value==='endoso' ? document.getElementById('mEndosoDescripcion').value.trim() : '',
        formaPago: document.getElementById('mFormaPago').value,
        cantidadCuotas: (document.getElementById('mFormaPago').value!=='contado') ? (parseInt(document.getElementById('mCantidadCuotas').value)||null) : null,
        cronogramaCuotas: (document.getElementById('mFormaPago').value!=='contado') ? cronogramaActual : [],
        proximaCuotaFecha: (document.getElementById('mFormaPago').value!=='contado') ? document.getElementById('mProximaCuotaFecha').value : '',
        cuotasAlDia: (document.getElementById('mFormaPago').value!=='contado') ? (document.getElementById('mCuotasAlDia').value!=='no') : true,
        comisionTotal, primaBruta, primaNeta, porcentajeComisionAseguradora, modoComisionAseguradora,
        estadoTasa: tasaPendiente ? 'pendiente' : '',
        requisitos: (()=>{ const r = {}; document.querySelectorAll('#mRequisitosEmision [data-req-chk]').forEach(chk=>{ const k = chk.dataset.reqChk; if(chk.checked){ const f = document.querySelector(`#mRequisitosEmision [data-req-fecha="${k}"]`); r[k] = (f && f.value) || todayISO(); } }); return r; })(),
        porcentajeFG: esSeguro(tipoProductoSel) ? (parseFloat(document.getElementById('mPctFG').value)||70) : (editing.id ? ((state.ventas.find(x=>x.id===editing.id)||{}).porcentajeFG||70) : 70),
        moneda: document.getElementById('mMoneda').value,
        tipoComisionAsesor: document.getElementById('mTipoComAsesor').value,
        valorComisionAsesor: parseFloat(document.getElementById('mValorComAsesor').value)||0,
        estadoVenta: document.getElementById('mEstadoVenta').value,
        estadoComision: document.getElementById('mEstadoPago').value,
        fechaPagoComision: document.getElementById('mEstadoPago').value==='pagada' ? (document.getElementById('mFechaPagoComision').value || todayISO()) : '',
        motivoAnulacion: document.getElementById('mEstadoVenta').value==='anulada' ? document.getElementById('mMotivoAnulacion').value : '',
        otroMotivoAnulacion: (document.getElementById('mEstadoVenta').value==='anulada' && document.getElementById('mMotivoAnulacion').value==='otro') ? document.getElementById('mOtroMotivoAnulacion').value : '',
        etapaRecuperacion: document.getElementById('mEstadoVenta').value==='anulada' ? document.getElementById('mEtapaRecuperacion').value : '',
        fechaAnulacion: document.getElementById('mEstadoVenta').value==='anulada' ? (document.getElementById('mFechaAnulacion').value || todayISO()) : '',
        notas: document.getElementById('mNotas').value,
      };
      // ---- Póliza de flota: lista de vehículos ----
      const ventaPrevFlota = editing.id ? state.ventas.find(x=>x.id===editing.id) : null;
      const chkFlotaG = document.getElementById('mEsFlota');
      if(esProdVehicular(tipoProductoSel) && chkFlotaG && chkFlotaG.checked){
        const vehs = leerFilasFlota();
        const sinPlaca = vehs.findIndex(x=>!x.placa);
        const errFlota = !vehs.length ? 'Agrega al menos un vehículo a la flota (pestaña "Datos de la póliza").'
          : vehs.length > MAX_VEHICULOS_FLOTA ? `La flota tiene ${vehs.length} vehículos y el máximo por póliza es ${MAX_VEHICULOS_FLOTA}.`
          : sinPlaca>=0 ? `Falta la placa del vehículo N° ${sinPlaca+1} de la flota.`
          : (()=>{ const vistos = new Set(); const rep = vehs.find(x=>{ const r = vistos.has(x.placa); vistos.add(x.placa); return r; }); return rep ? `La placa ${rep.placa} está repetida en la flota.` : ''; })();
        if(errFlota){ irAPestanaModal('poliza'); mostrarErrorModal(errFlota); return; }
        Object.assign(data, { flota: true, vehiculos: vehs, vehPlaca: vehs[0].placa, vehMarca: vehs[0].marca, vehModelo: vehs[0].modelo, vehAnio: vehs[0].anio, vehSerie: vehs[0].serie, vehMotor: '', vehColor: '', vehAsientos: '', vehUso: vehs[0].uso,
          vehSumaAsegurada: Math.round(vehs.reduce((a,x)=>a+(x.suma||0),0)*100)/100 });
      } else if(ventaPrevFlota && ventaPrevFlota.flota){ data.flota = false; data.vehiculos = []; }
      // ---- Asegurados (salud, EPS, oncológicos): solo se guardan si hay alguno o si antes los había ----
      const aseguradosG = aseguradosParaGuardar(tipoProductoSel, ventaPrevFlota);
      if(aseguradosG!==undefined) data.asegurados = aseguradosG;
      if(!data.clienteId){ irAPestanaModal('personales'); const elBuscar=document.getElementById('mClienteBuscar'); if(elBuscar) elBuscar.style.borderColor='var(--danger)'; const fichaAbierta = document.getElementById('mcnGuardar'); mostrarErrorModal(fichaAbierta ? 'Falta guardar el cliente nuevo: revisa sus datos y presiona "Guardar cliente y usarlo en esta venta" (pestaña "Datos personales").' : 'Falta seleccionar el Cliente (pestaña "Datos personales").'); return; }
      if(esSeguro(tipoProductoSel) && !data.aseguradora){ irAPestanaModal('poliza'); document.getElementById('mAseguradora').style.borderColor='var(--danger)'; mostrarErrorModal('Falta seleccionar la Aseguradora (pestaña "Datos de la póliza").'); return; }
      // Con comisión de monto fijo la prima no se usa para calcular nada: se puede guardar sin prima (SCTR, vida ley, EPS…)
      if(esSeguro(tipoProductoSel) && !data.primaBruta && modoComisionAseguradora!=='fijo'){
        if(editing.calculoComision){ irAPestanaModal('comisiones'); const el=document.getElementById('mPrimaBruta'); if(el) el.style.borderColor='var(--danger)'; mostrarErrorModal('Falta ingresar la Prima bruta (pestaña "Comisiones").'); return; }
        irAPestanaModal('pago'); const el=document.getElementById('mPrimaTotalPago'); if(el) el.style.borderColor='var(--danger)'; mostrarErrorModal('Falta ingresar la Prima Total (pestaña "Primas y Forma de Pago").'); return; }
      if(data.vigenciaInicio && data.vigenciaFin && data.vigenciaFin <= data.vigenciaInicio){ irAPestanaModal('poliza'); const el=document.getElementById('mVigenciaFin'); if(el) el.style.borderColor='var(--danger)'; mostrarErrorModal(`El fin de vigencia (${fmtDate(data.vigenciaFin)}) debe ser posterior al inicio (${fmtDate(data.vigenciaInicio)}). Revisa las fechas (pestaña "Datos de la póliza").`); return; }
      if(data.soatVigenciaInicio && data.soatVigenciaFin && data.soatVigenciaFin <= data.soatVigenciaInicio){ irAPestanaModal('poliza'); const el=document.getElementById('mSoatFin'); if(el) el.style.borderColor='var(--danger)'; mostrarErrorModal(`El fin de vigencia del SOAT (${fmtDate(data.soatVigenciaFin)}) debe ser posterior a su inicio (${fmtDate(data.soatVigenciaInicio)}).`); return; }
      const requiereComisionAhora = modoComisionAseguradora==='fijo' || editing.calculoComision;
      if(requiereComisionAhora && (!data.comisionTotal || data.comisionTotal<=0)){ irAPestanaModal('comisiones'); mostrarErrorModal('Falta ingresar un monto de Comisión válido, mayor a 0 (pestaña "Comisiones").'); return; }
      // El asesor cobra de la parte de FG: su % (sobre la comisión 100 %) nunca puede pasar el % de FG (máx. 70 %).
      // Una venta antigua que ya venía así se puede guardar si no se tocó la comisión del asesor.
      if(esSeguro(data.tipoProducto) && data.tipoComisionAsesor!=='ninguna'){
        const pctFGv = Number(data.porcentajeFG)||70, cfg = (Number(data.comisionTotal)||0)*pctFGv/100;
        const excede = (data.tipoComisionAsesor==='porcentaje' && (Number(data.valorComisionAsesor)||0) > pctFGv) || (data.tipoComisionAsesor==='fijo' && cfg>0 && (Number(data.valorComisionAsesor)||0) > cfg + 0.005);
        const previa = editing.id ? state.ventas.find(x=>x.id===editing.id) : null;
        const sinCambios = previa && previa.tipoComisionAsesor===data.tipoComisionAsesor && Number(previa.valorComisionAsesor||0)===Number(data.valorComisionAsesor||0) && Number(previa.porcentajeFG||70)===pctFGv && Math.abs((Number(previa.comisionTotal)||0)-(Number(data.comisionTotal)||0))<0.005;
        if(excede && !sinCambios){ irAPestanaModal('comisiones'); mostrarErrorModal(`La comisión del asesor no puede ser mayor que la parte de FG (${pctFGv} %${cfg>0?' = '+fmtMonedaVal(cfg, data.moneda):''}). Revisa el % o el monto del asesor (pestaña "Comisiones").`); return; }
      }
      if(data.numeroPoliza){
        // un endoso o una renovación del mismo cliente comparten el N° de la póliza: no es un error
        const polizaDuplicada = state.ventas.find(v=> v.id!==editing.id && v.numeroPoliza && String(v.numeroPoliza).trim().toLowerCase()===String(data.numeroPoliza).trim().toLowerCase()
          && !((data.tipoVenta==='endoso' || data.tipoVenta==='renovacion' || esEndoso(v)) && v.clienteId===data.clienteId));
        if(polizaDuplicada){
          const cliDup = state.clientes.find(c=>c.id===polizaDuplicada.clienteId);
          if(!confirm(`Ya existe otra venta con el N° de póliza "${data.numeroPoliza}" (folio ${folioV(polizaDuplicada.folio)}, cliente: ${cliDup?cliDup.nombre:'—'}).\n\n¿Es un error de tipeo? Cancela para revisar. Si estás seguro de que es correcto (por ejemplo, una renovación con el mismo número), presiona Aceptar para continuar.`)) { irAPestanaModal('poliza'); return; }
        }
      }
      // ---- Venta nueva: resumen para revisar antes de guardar (con aviso si la placa ya tiene otra póliza vigente) ----
      if(!editing.id){
        const avisosResumen = placasRepetidasVenta(data, null, (editing.extra||{}).renuevaVentaId).map(({placa, venta})=>{
          const cliP = state.clientes.find(c=>c.id===venta.clienteId);
          return `La placa ${placa} ya tiene una póliza de ${prodLabel(venta.tipoProducto)} vigente hasta el ${fmtDate(venta.vigenciaFin)} (${folioV(venta.folio)}${venta.numeroPoliza ? ', póliza '+venta.numeroPoliza : ''}, cliente ${cliP ? cliP.nombre : '—'}). Revisa que no sea la misma venta.`;
        });
        if(!(await mostrarResumenVenta(data, avisosResumen))) return;
      }
      // PDF de la póliza: se sube recién aquí, cuando el formulario ya pasó las validaciones
      const ventaExistentePDF = editing.id ? state.ventas.find(x=>x.id===editing.id) : null;
      let pdfAnteriorPorBorrar = null, errorPDF = '';
      if(pendingPolizaPDF===null){ data.polizaPDFNombre=''; data.polizaPDFId=''; data.pdfPendiente=''; if(ventaExistentePDF && ventaExistentePDF.polizaPDFId) pdfAnteriorPorBorrar = ventaExistentePDF.polizaPDFId; }
      else if(pendingPolizaPDF){
        saveBtn.disabled = true; saveBtn.textContent = 'Comprobando la nube…';
        try{
          const nuevoId = await guardarArchivoFirebase(pendingPolizaPDF.name, pendingPolizaPDF.dataUrl, (hecho, total)=>{
            saveBtn.textContent = `Subiendo PDF ${total?Math.round(hecho*100/total):0} % (${fmtMB(hecho)} de ${fmtMB(total)} MB)…`;
          });
          data.polizaPDFNombre = pendingPolizaPDF.name;
          data.polizaPDFId = nuevoId;
          data.pdfPendiente = '';
          if(ventaExistentePDF && ventaExistentePDF.polizaPDFId) pdfAnteriorPorBorrar = ventaExistentePDF.polizaPDFId;
        }catch(err){ errorPDF = err.message; data.pdfPendiente = `${pendingPolizaPDF.name} (no se subió el ${fmtDate(todayISO())})`; }
        saveBtn.textContent = 'Guardar'; saveBtn.disabled = false;
      }
      if(pdfAnteriorPorBorrar) eliminarArchivoFirebase(pdfAnteriorPorBorrar);
      if(errorPDF) setTimeout(()=>alert('Los datos de la póliza se guardaron, pero el PDF NO se subió:\n\n' + errorPDF + '\n\nLa venta quedó marcada como "PDF pendiente" para que lo vuelvas a adjuntar.'), 50);
      let cambiosVenta = '';
      if(editing.id){
        const existing = state.ventas.find(v=>v.id===editing.id);
        const antesVenta = JSON.parse(JSON.stringify(existing));
        if(data.estadoComision==='pagada' && existing.estadoComision!=='pagada') data.fechaPagoComision = todayISO();
        if(data.estadoComision==='pendiente') data.fechaPagoComision = '';
        cambiosVenta = describirCambios(antesVenta, data);
        Object.assign(existing, data);
        // Recuperación de cartera: el cambio de etapa (sin contactar → en negociación → recuperada…) queda en la bitácora
        const etapaAntes = antesVenta.etapaRecuperacion || 'sin_contactar', etapaAhora = existing.etapaRecuperacion || 'sin_contactar';
        if(existing.estadoVenta==='anulada' && antesVenta.estadoVenta==='anulada' && etapaAntes!==etapaAhora){
          const lbl = k => (ETAPAS_RECUPERACION[k]||{}).label || k;
          registrarGestionRapida({ ventaId: existing.id, area:'Recuperación', accion:`Etapa de recuperación: ${lbl(etapaAntes)} → ${lbl(etapaAhora)}`, resultado:'Cambio de etapa registrado en la póliza anulada' });
        }
      } else {
        data.id = uid(); data.folio = ++state.folioVenta;
        data.fechaPagoComision = data.estadoComision==='pagada' ? todayISO() : '';
        data.comisionAprobada = false;
        // datos que no están en el formulario: póliza base del endoso o de la renovación, prima anterior, oficina
        if(editing.extra){
          Object.entries(editing.extra).forEach(([k,val])=>{ if(val!==undefined && data[k]===undefined) data[k] = val; });
          if(data.tipoVenta!=='endoso') delete data.endosoDeVentaId;
          if(data.tipoVenta!=='renovacion'){ delete data.renuevaVentaId; delete data.primaAnteriorRenovacion; delete data.primaAnteriorRenovacionMoneda; }
        }
        state.ventas.push(data);
        if(!editing.borradorPendiente) borrarBorradorVenta();
        const cotOrigen = data.cotizacionId && cotizacionesLista().find(x=>x.id===data.cotizacionId);
        if(cotOrigen){ cotOrigen.ventaId = data.id; cotOrigen.estado = 'ganada'; cotOrigen.fechaCierre = todayISO(); }
        const polRenovada = data.renuevaVentaId && state.ventas.find(x=>x.id===data.renuevaVentaId);
        if(polRenovada && !['renovado','no_renueva'].includes((polRenovada.renov||{}).estado)) marcarRenovacion(polRenovada, 'renovado', `Renovada con ${folioV(data.folio)}`);
      }
      const cliAud = state.clientes.find(c=>c.id===data.clienteId);
      const ventaGuardadaAud = state.ventas.find(v=>v.id===(editing.id||data.id));
      registrarAuditoria(editing.id?'editar':'crear', 'venta', editing.id||data.id, `Venta ${ventaGuardadaAud?folioV(ventaGuardadaAud.folio):''} — ${cliAud?cliAud.nombre:''}${editing.id ? (cambiosVenta ? ' — Cambios: '+cambiosVenta : ' — sin cambios en los datos') : ''}`);
      if(tasaPendiente) alert('Venta guardada correctamente. Nota: esta combinación de aseguradora y producto todavía no tiene una tarifa de comisión configurada, así que quedó marcada "pendiente de tasa" para que el administrador la complete.');
    }
    if(editing.type==='asesor'){
      const data = { nombre: document.getElementById('mNombre').value.trim(), telefono: document.getElementById('mTelefono').value.trim(), email: document.getElementById('mEmail').value.trim() };
      if(!data.nombre){ alert('Escribe el nombre del asesor.'); return; }
      const usuario = document.getElementById('mUsuario').value.trim();
      const clave = document.getElementById('mClaveAsesor').value;
      if(usuario && !usuario.includes('@')){ alert('El acceso debe ser un correo electrónico (el CRM usa el inicio de sesión de Firebase).'); return; }
      if(clave && clave.length<6){ alert('La contraseña debe tener al menos 6 caracteres.'); return; }
      if(usuario && !clave && !(editing.id && state.asesores.find(a=>a.id===editing.id)?.passwordHash)){ alert('Escribe una contraseña para crear el acceso.'); return; }
      if(usuario){
        const yaUsado = state.asesores.find(a=>a.usuario && a.usuario.toLowerCase()===usuario.toLowerCase() && a.id!==editing.id);
        if(yaUsado || usuario.toLowerCase()===state.auth.email.toLowerCase()){ alert('Ese correo de acceso ya está en uso.'); return; }
        data.usuario = usuario;
        if(clave) data.passwordHash = hashSimple(clave);
        const chkActivo = document.getElementById('mAccesoActivo');
        data.accesoActivo = chkActivo ? chkActivo.checked : true;
      } else {
        data.usuario = null; data.passwordHash = null; data.accesoActivo = true;
      }
      if(editing.id){ Object.assign(state.asesores.find(a=>a.id===editing.id), data); }
      else{ data.id = uid(); data.activo = true; state.asesores.push(data); }
      registrarAuditoria(editing.id?'editar':'crear', 'asesor', editing.id||data.id, `Asesor: ${data.nombre}`);
    }
    if(editing.type==='ejecutiva'){
      const nombre = document.getElementById('mNombreEjecutiva').value.trim();
      if(!nombre){ alert('Escribe el nombre de la ejecutiva.'); return; }
      const usuario = document.getElementById('mUsuarioEjecutiva').value.trim();
      if(!usuario){ alert('Escribe el correo de acceso.'); return; }
      if(!usuario.includes('@')){ alert('El acceso debe ser un correo electrónico (el CRM usa el inicio de sesión de Firebase).'); return; }
      const clave = document.getElementById('mClaveEjecutiva').value;
      if(clave && clave.length<6){ alert('La contraseña debe tener al menos 6 caracteres.'); return; }
      const existente = editing.id ? state.ejecutivas.find(e=>e.id===editing.id) : null;
      if(!clave && !(existente && existente.passwordHash)){ alert('Escribe una contraseña para crear el acceso.'); return; }
      const yaUsado = state.asesores.find(a=>a.usuario && a.usuario.toLowerCase()===usuario.toLowerCase())
        || state.ejecutivas.find(e=>e.usuario && e.usuario.toLowerCase()===usuario.toLowerCase() && e.id!==editing.id);
      if(yaUsado || usuario.toLowerCase()===state.auth.email.toLowerCase()){ alert('Ese correo de acceso ya está en uso.'); return; }
      const chkDescSin = document.getElementById('mEjecutivaDescargaSiniestros');
      const chkExcel = document.getElementById('mEjecutivaExcelEditable');
      const data = { nombre, usuario, descargaSiniestros: !!(chkDescSin && chkDescSin.checked), excelEditable: !!(chkExcel && chkExcel.checked) };
      if(clave) data.passwordHash = hashSimple(clave);
      if(editing.id){
        const chkActiva = document.getElementById('mEjecutivaActiva');
        data.activo = chkActiva ? chkActiva.checked : true;
        Object.assign(existente, data);
      } else {
        data.id = uid(); data.activo = true;
        state.ejecutivas.push(data);
      }
      registrarAuditoria(editing.id?'editar':'crear', 'ejecutiva', editing.id||data.id, `Ejecutiva: ${data.nombre} · descarga Excel siniestros: ${data.descargaSiniestros?'sí':'no'} · editar en Excel: ${data.excelEditable?'sí':'no'}`);
    }
    if(editing.type==='cliente'){
      limpiarErroresCampo();
      const val = id => { const el = document.getElementById(id); return el ? el.value : ''; };
      const cliAntes = editing.id ? state.clientes.find(c=>c.id===editing.id) : null;
      const dep = val('mDepartamento'), prov = val('mProvincia'), dist = val('mDistrito');
      const data = { nombre: val('mNombre').trim(), tipoDocumento: val('mTipoDocumento'), documento: val('mDocumento').trim(), direccion: val('mDireccion').trim(),
        ciudad: dep ? ciudadDesdeUbigeo(dep, prov, dist) : (cliAntes ? (cliAntes.ciudad||'') : ''),
        celular1: val('mCelular1').trim(), celular2: val('mCelular2').trim(), email: val('mEmail').trim(), email2: val('mEmail2').trim(), personaContacto: val('mPersonaContacto').trim(),
        fechaNacimiento: val('mFechaNacimiento'),
        estadoContacto: val('mEstadoContacto'),
        origenProspecto: val('mOrigenProspecto'),
        proximoContactoFecha: val('mProximoContacto'),
        asesorAsignado: esAsesorSesion() ? sesionEfectiva().asesorId : (document.getElementById('mAsesorAsignado')?document.getElementById('mAsesorAsignado').value:''),
        etiquetas: Array.from(document.querySelectorAll('.mEtiqueta:checked')).map(el=>el.value),
        datosAdicionales: val('mDatosAdicionales').trim(),
        // campos nuevos de la ficha (solo se guardan si tienen dato; ver más abajo)
        representanteLegal: val('mRepresentanteLegal').trim(), representanteCargo: val('mRepresentanteCargo').trim(), giro: val('mGiro').trim(),
        departamento: dep, provincia: prov, distrito: dist, canalPreferido: val('mCanalPreferido'),
      };
      // Autorización de datos (Ley 29733): la fecha y quién la marcó se guardan solo cuando cambia
      const autoriza = !!(document.getElementById('mConsentimiento')||{}).checked;
      if(autoriza !== !!(cliAntes && cliAntes.consentimientoDatos)){
        data.consentimientoDatos = autoriza; data.consentimientoFecha = new Date().toISOString(); data.consentimientoPor = autorSesionReal();
      }
      data.consentimientoMedio = autoriza ? val('mConsentimientoMedio') : (cliAntes ? (cliAntes.consentimientoMedio||'') : '');
      // Para no ensuciar fichas antiguas: un campo nuevo vacío no se agrega si el cliente no lo tenía
      ['representanteLegal','representanteCargo','giro','departamento','provincia','distrito','canalPreferido','consentimientoMedio','consentimientoDatos'].forEach(k=>{
        if((data[k]==='' || data[k]===false) && !(cliAntes && k in cliAntes)) delete data[k];
      });
      if(!data.nombre){ errorCampo('mNombre', 'Escribe el nombre o la razón social del cliente.'); return; }
      // ---- Correo y celular con formato válido ----
      const CORREO_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
      for(const [campo, etiqueta, idCampo] of [['email','Correo 1','mEmail'],['email2','Correo 2','mEmail2']]){
        data[campo] = (data[campo]||'').replace(/\s+/g,'').toLowerCase();
        if(data[campo] && !CORREO_OK.test(data[campo])){ errorCampo(idCampo, `El ${etiqueta} "${data[campo]}" no tiene un formato válido (ejemplo: nombre@empresa.com). Corrígelo o déjalo vacío.`); return; }
      }
      const celularesRaros = [];
      ['celular1','celular2'].forEach(campo=>{
        const crudo = String(data[campo]||'').trim(); if(!crudo) return;
        const dig = crudo.replace(/[\s\-().]/g,'');
        const m = dig.match(/^(?:\+?51)?(9\d{8})$/);
        if(m) data[campo] = m[1]; // se guarda limpio: 9 dígitos
        else celularesRaros.push(`${campo==='celular1'?'Celular 1':'Celular 2'}: ${crudo}`);
      });
      if(celularesRaros.length && !confirm(`Este número no parece un celular peruano (9 dígitos que empiezan con 9):\n\n${celularesRaros.join('\n')}\n\nSi es un fijo o un número del extranjero, acepta para guardarlo igual. Si no, cancela y corrígelo.`)) return;
      // ---- Documento obligatorio, con formato válido y único ----
      // Clientes antiguos: si no se tocó el documento (ni su tipo), se guarda tal cual sin exigirlo ni validarlo,
      // para poder corregir otros datos (celular, dirección…) de fichas que se registraron sin documento o con uno antiguo.
      const cliDocAntes = editing.id ? state.clientes.find(c=>c.id===editing.id) : null;
      const docSinCambio = !!cliDocAntes && String(cliDocAntes.documento||'').trim()===String(data.documento||'').trim()
        && (!cliDocAntes.tipoDocumento || cliDocAntes.tipoDocumento===data.tipoDocumento);
      if(docSinCambio){ data.documento = cliDocAntes.documento===undefined ? data.documento : cliDocAntes.documento; if(!cliDocAntes.tipoDocumento && !data.documento) delete data.tipoDocumento; }
      else data.documento = normDocumento(data.documento);
      const errDoc = docSinCambio ? '' : validarDocumento(data.tipoDocumento, data.documento);
      if(errDoc){ errorCampo('mDocumento', errDoc); return; }
      const mismoDoc = docSinCambio || !data.documento ? null : state.clientes.find(c=> c.id!==editing.id && normDocumento(c.documento)===data.documento);
      if(mismoDoc){ errorCampo('mDocumento', `Ya existe un cliente con el ${data.tipoDocumento} ${data.documento}: ${mismoDoc.nombre}. No se puede registrar dos veces el mismo documento: busca a ese cliente en "Gestión de Clientes" y usa su ficha.`); return; }
      const duplicados = buscarClientesDuplicados(data.nombre, data.documento, editing.id);
      if(duplicados.length && !editing.duplicadoConfirmado){
        const lista = duplicados.slice(0,5).map(c=>`• ${c.nombre}${c.documento?' — '+c.documento:''}`).join('\n');
        if(!confirm(`Ya existe${duplicados.length>1?'n':''} ${duplicados.length} cliente(s) con el mismo documento o un nombre muy parecido:\n\n${lista}\n\n¿Seguro que quieres guardar esto como un cliente nuevo/distinto?`)) return;
        editing.duplicadoConfirmado = true;
      }
      if(!editing.id) marcarAltaCliente(data, 'ficha de cliente');
      let cambiosCliente = '';
      if(editing.id){ const cliExistente = state.clientes.find(c=>c.id===editing.id); cambiosCliente = describirCambios(cliExistente, data); Object.assign(cliExistente, data); }
      else{ data.id = uid(); state.clientes.push(data); }
      registrarAuditoria(editing.id?'editar':'crear', 'cliente', editing.id||data.id, `Cliente: ${data.nombre}${editing.id ? (cambiosCliente ? ' — Cambios: '+cambiosCliente : ' — sin cambios en los datos') : ''}`);
      if(editing.returnTo==='venta'){ const newId = editing.id || data.id; editing = { type:'venta', id: editing.ventaEditId||null, productoFijo: editing.productoFijo, preselectClienteId: newId }; render(); return; }
    }
    if(editing.type==='metas'){
      state.metas.general = parseFloat(document.getElementById('mMetaGeneral').value)||0;
      document.querySelectorAll('[data-meta-asesor]').forEach(inp=>{
        state.metas.porAsesor[inp.dataset.metaAsesor] = parseFloat(inp.value)||0;
      });
    }
    save(); closeModal(); render();
   }catch(err){
     console.error('Error al guardar:', err);
     mostrarErrorModal('Ocurrió un error inesperado y no se pudo guardar. Detalle técnico: ' + err.message + '. Por favor avisa a soporte con este mensaje.');
   }
  };
}

