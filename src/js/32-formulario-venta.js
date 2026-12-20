// Escapa texto para ponerlo dentro de un value="..." o un <textarea>: así un nombre con comillas o < no rompe el formulario.
function escHTML(t){ return String(t??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
// ---- Pólizas de flota vehicular: varios vehículos (hasta 15) bajo una sola póliza ----
const MAX_VEHICULOS_FLOTA = 15;
const USOS_VEHICULO = [['particular','Particular'],['comercial','Comercial'],['taxi','Taxi / Transporte'],['carga','Carga pesada']];
function placasDeVenta(v){ return v && v.flota && Array.isArray(v.vehiculos) && v.vehiculos.length ? v.vehiculos.map(x=>x.placa).filter(Boolean) : (v && v.vehPlaca ? [v.vehPlaca] : []); }
function pillFlota(v){ return v && v.flota ? ` <span class="pill pill-gray" title="${escHTML(placasDeVenta(v).join(', '))}">🚚 Flota · ${(v.vehiculos||[]).length} veh.</span>` : ''; }
function filaFlotaHTML(x){
  x = x || {};
  const anios = Array.from({length:2030-1990+1},(_,i)=>2030-i);
  return `<tr class="fl-fila">
    <td class="fl-num hint"></td>
    <td><input type="text" class="fl-placa" value="${escHTML(x.placa||'')}" style="width:90px;text-transform:uppercase;" placeholder="ABC123"></td>
    <td><input type="text" class="fl-marca" list="mFlotaMarcas" value="${escHTML(x.marca||'')}" style="width:110px;"></td>
    <td><input type="text" class="fl-modelo" value="${escHTML(x.modelo||'')}" style="width:120px;"></td>
    <td><select class="fl-anio"><option value=""></option>${anios.map(a=>`<option value="${a}" ${String(x.anio)===String(a)?'selected':''}>${a}</option>`).join('')}</select></td>
    <td><input type="text" class="fl-serie" value="${escHTML(x.serie||'')}" style="width:150px;" placeholder="Serie / VIN"></td>
    <td><select class="fl-uso"><option value=""></option>${USOS_VEHICULO.map(([id,l])=>`<option value="${id}" ${x.uso===id?'selected':''}>${l}</option>`).join('')}</select></td>
    <td><input type="number" step="0.01" min="0" class="fl-suma" value="${escHTML(x.suma||'')}" style="width:100px;"></td>
    <td><button type="button" class="btn btn-ghost btn-sm fl-quitar" title="Quitar este vehículo">✕</button></td>
  </tr>`;
}
function leerFilasFlota(){
  return Array.from(document.querySelectorAll('#mFlotaFilas .fl-fila')).map(tr=>({
    placa: tr.querySelector('.fl-placa').value.trim().toUpperCase().replace(/[\s-]/g,''),
    marca: tr.querySelector('.fl-marca').value.trim(),
    modelo: tr.querySelector('.fl-modelo').value.trim(),
    anio: tr.querySelector('.fl-anio').value,
    serie: tr.querySelector('.fl-serie').value.trim().toUpperCase(),
    uso: tr.querySelector('.fl-uso').value,
    suma: parseFloat(tr.querySelector('.fl-suma').value)||0,
  })).filter(x=> x.placa || x.marca || x.modelo || x.serie || x.suma);
}
// Historial con valor anterior → nuevo: describe qué campos cambiaron al editar una venta o un cliente.
const ETIQUETAS_CAMBIO = {
  representanteLegal:'Representante legal', representanteCargo:'Cargo del representante', giro:'Giro del negocio', departamento:'Departamento', provincia:'Provincia', distrito:'Distrito', canalPreferido:'Canal preferido',
  consentimientoDatos:'Autoriza uso de datos (Ley 29733)', consentimientoFecha:'Fecha de la autorización', consentimientoPor:'Autorización marcada por', consentimientoMedio:'Medio de la autorización', fechaAlta:'Fecha de alta', registradoPor:'Registrado por',
  clienteId:'Cliente', asesorId:'Asesor', aseguradora:'Aseguradora', numeroPoliza:'N° de póliza', tipoProducto:'Producto', tipoVenta:'Tipo de venta', canalVenta:'Canal de venta',
  moneda:'Moneda', primaBruta:'Prima total', primaNeta:'Prima neta', porcentajeComisionAseguradora:'% comisión aseguradora', modoComisionAseguradora:'Modo de comisión', comisionTotal:'Comisión FG',
  porcentajeFG:'% comisión FG', tipoComisionAsesor:'Tipo de comisión asesor', valorComisionAsesor:'Comisión asesor', estadoComision:'Pago al asesor', fechaPagoComision:'Fecha de pago de comisión',
  fechaVenta:'Fecha de emisión', vigenciaInicio:'Inicio de vigencia', vigenciaFin:'Fin de vigencia', formaPago:'Forma de pago', cantidadCuotas:'Cuotas', proximaCuotaFecha:'Próxima cuota',
  estadoVenta:'Estado de la venta', motivoAnulacion:'Motivo de anulación', fechaAnulacion:'Fecha de anulación', vehPlaca:'Placa', vehSumaAsegurada:'Suma asegurada', notas:'Notas',
  polizaPDFNombre:'PDF de la póliza', endosoNumero:'N° de endoso', flota:'Póliza de flota', vehiculos:'Vehículos de la flota',
  nombre:'Nombre', tipoDocumento:'Tipo de documento', documento:'Documento', celular1:'Celular 1', celular2:'Celular 2', email:'Correo 1', email2:'Correo 2', direccion:'Dirección',
  ciudad:'Ciudad', personaContacto:'Persona de contacto', fechaNacimiento:'Fecha de nacimiento', estadoContacto:'Estado de contacto', origenProspecto:'Origen', proximoContactoFecha:'Próximo contacto',
  asesorAsignado:'Asesor asignado', etiquetas:'Etiquetas', datosAdicionales:'Observaciones'
};
const CAMPOS_CAMBIO_OMITIDOS = ['id','folio','polizaPDFId','pdfPendiente','cronogramaCuotas','requisitos','pagosComision','beneficios','cuotasAlDia'];
function textoValorCambio(k, val){
  if(val===undefined || val===null || val==='' || (Array.isArray(val) && !val.length)) return '(vacío)';
  if(k==='clienteId'){ const c = state.clientes.find(x=>x.id===val); return c ? c.nombre : val; }
  if(k==='asesorId' || k==='asesorAsignado'){ const a = (state.asesores||[]).find(x=>x.id===val); return a ? a.nombre : val; }
  if(k==='vehiculos' && Array.isArray(val)) return `${val.length} vehículo(s): ${val.map(x=>x.placa||'s/placa').join(', ')}`.slice(0,120);
  if(typeof val==='boolean') return val ? 'Sí' : 'No';
  if(Array.isArray(val)) return val.join(', ');
  if(typeof val==='object') return '(modificado)';
  if(typeof val==='number') return String(Math.round(val*100)/100);
  if(/^\d{4}-\d{2}-\d{2}$/.test(String(val))) return fmtDate(val);
  if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(val))) return fmtFechaHora(val);
  const t = String(val); return t.length>60 ? t.slice(0,57)+'…' : t;
}
function describirCambios(antes, despues){
  antes = antes || {};
  const norm = x => (x===undefined || x===null) ? '' : (typeof x==='object' ? JSON.stringify(x) : String(x));
  const cambios = [];
  Object.keys(despues||{}).forEach(k=>{
    if(CAMPOS_CAMBIO_OMITIDOS.includes(k)) return;
    const a = antes[k], d = despues[k];
    if(norm(a)===norm(d)) return;
    if(['primaBruta','comisionTotal','valorComisionAsesor','porcentajeFG','porcentajeComisionAseguradora','cantidadCuotas','vehSumaAsegurada'].includes(k) && (Number(a)||0)===(Number(d)||0)) return;
    cambios.push(`${ETIQUETAS_CAMBIO[k]||k}: ${textoValorCambio(k,a)} → ${textoValorCambio(k,d)}`);
  });
  if(despues && antes.cronogramaCuotas && despues.cronogramaCuotas && norm(antes.cronogramaCuotas)!==norm(despues.cronogramaCuotas)) cambios.push('Cronograma de cuotas actualizado');
  const txt = cambios.join(' · ');
  return txt.length>900 ? txt.slice(0,897)+'…' : txt;
}
function modalVenta(){
  // Listas de vehículos: si faltan (datos muy antiguos o restaurados), se usan las de fábrica para que el formulario abra igual
  if(!Array.isArray(state.marcasVehiculo) || !state.marcasVehiculo.length) state.marcasVehiculo = MARCAS_VEHICULO_DEFAULT.slice();
  if(!state.modelosPorMarca || typeof state.modelosPorMarca!=='object') state.modelosPorMarca = {};
  if(!Array.isArray(state.entidadesEndosatarias) || !state.entidadesEndosatarias.length) state.entidadesEndosatarias = ENTIDADES_ENDOSATARIAS_PERU.slice();
  const bitDeModal = bitacoraDeTab();
  const ventaOrigen = (!editing.id && editing.duplicarDesdeId) ? state.ventas.find(x=>x.id===editing.duplicarDesdeId) : null;
  const v = editing.id ? state.ventas.find(v=>v.id===editing.id) : ventaOrigen ? {
    ...ventaOrigen, id: undefined, folio: undefined,
    fechaVenta: todayISO(), vigenciaInicio: todayISO(), vigenciaFin: addYears(todayISO(),1),
    tipoVenta: 'renovacion', estadoVenta: 'emitida', estadoComision: 'pendiente', fechaPagoComision: '',
    estadoCobroFG: 'pendiente', fechaCobroFG: '', numeroPoliza: '', notas: '',
    // las cuotas son de la póliza nueva: no se copian las del año anterior (el estado de las cuotas no se ve al crear)
    cronogramaCuotas: [], proximaCuotaFecha: '', cuotasAlDia: true
  } : {
    clienteId: editing.preselectClienteId || '', asesorId: editing.preselectAsesorId || (esAsesorSesion()?sesionEfectiva().asesorId:'') || '', aseguradora: editing.preselectAseguradora || '', canalVenta:'directo', formaPago:'contado',
    tipoProducto: editing.productoFijo || 'seguros_vehiculares', tipoVenta:'nueva', fechaVenta: todayISO(), vigenciaInicio: todayISO(), vigenciaFin: addYears(todayISO(),1),
    comisionTotal:'', primaBruta:'', porcentajeComisionAseguradora:'', porcentajeFG: bitDeModal==='asesorias'?100:70,
    modoComisionAseguradora: (bitDeModal==='asesorias'||bitDeModal==='oncologicos')?'fijo':'porcentaje',
    moneda:'PEN', tipoComisionAsesor: 'porcentaje', valorComisionAsesor:'', estadoComision:'pendiente', estadoVenta:'emitida', notas:''
  };
  if(!editing.id && editing.prefill) Object.assign(v, editing.prefill);
  const modoSeguro = esSeguro(v.tipoProducto);
  const esAsesoriaModal = bitDeModal==='asesorias';
  const esOncosaludModal = bitDeModal==='oncologicos';
  const tasaSugerida = (state.tasasComision||{})[claveTasa(v.aseguradora, v.tipoProducto)];
  const pctAseguradoraMostrar = v.porcentajeComisionAseguradora || (tasaSugerida ? pctVigente(tasaSugerida, v.fechaVenta||todayISO()) : '');
  const pctFGMostrar = v.porcentajeFG || (tasaSugerida ? pctFGVigente(tasaSugerida, v.fechaVenta||todayISO()) : null) || 70;
  return `
  <div class="modal-backdrop"><div class="modal">
    <h2>${editing.id ? (esEndoso(v)?'Editar endoso':'Editar venta') : ventaOrigen ? 'Duplicar venta (renovación)' : v.tipoVenta==='endoso' ? 'Registrar endoso' : (editing.base && editing.base.modo==='renovacion') ? 'Registrar renovación' : 'Registrar venta'}</h2>
    <p class="modal-hint">${editing.id ? folioV(v.folio) : ventaOrigen ? `Copiando los datos de ${folioV(ventaOrigen.folio)} — revisa fechas, prima y comisión antes de guardar. Se asignará un folio nuevo.` : 'Se asignará un folio interno automático al guardar.'}</p>
    ${editing.prefill && editing.pdfLeido ? `<div style="background:var(--primary-soft, #E7F0EC);border:1px solid var(--primary);padding:10px 14px;border-radius:8px;margin-bottom:14px;font-size:13px;">🤖 Datos llenados desde el PDF. Revisa en cada paso lo <span class="campo-ia" style="padding:0 4px;border-radius:4px;">resaltado en amarillo</span> antes de guardar.${editing.avisoIA ? ' '+editing.avisoIA : ''}</div>` : ''}
    ${!editing.id && editing.base && editing.base.modo==='endoso' && !editing.pdfLeido ? (()=>{ const pol = state.ventas.find(x=>x.id===editing.base.ventaId)||{}; return `<div style="background:var(--primary-soft, #E7F0EC);border:1px solid var(--primary);padding:10px 14px;border-radius:8px;margin-bottom:14px;font-size:13px;">Endoso de la póliza <b>${pol.numeroPoliza||''}</b> (${pol.folio?folioV(pol.folio):''}). Ya copié el cliente, la compañía y la comisión. Llena la prima del endoso a mano, o sube su PDF en "Datos de la póliza" y pulsa 🤖.</div>`; })() : ''}
    ${editing.id && esEndoso(v) && v.endosoDeVentaId ? (()=>{ const pol = state.ventas.find(x=>x.id===v.endosoDeVentaId); return pol ? `<p class="hint">Endoso de la póliza ${pol.numeroPoliza||''} (${folioV(pol.folio)}).</p>` : ''; })() : ''}

    <div id="mBorradorAviso" style="display:none;background:#FFF7E0;border:1px solid #E0B84C;padding:10px 14px;border-radius:8px;margin-bottom:14px;font-size:13px;"></div>
    <div id="mValidationError" style="display:none;background:var(--danger-soft);border:1px solid var(--danger);color:var(--danger);padding:10px 14px;border-radius:8px;margin-bottom:14px;font-size:13.5px;font-weight:600;"></div>

    ${(()=>{ const pasos = [['personales','Cliente','Datos personales'], ['poliza', esAsesoriaModal ? 'Servicio' : 'Póliza', esAsesoriaModal ? 'Datos del servicio' : 'Datos de la póliza']]
      .concat(editing.calculoComision ? [['comisiones','Comisiones','Prima y comisión']] : [])
      .concat([['pago','Pago', esAsesoriaModal ? 'Forma de pago del servicio' : 'Primas y forma de pago']]);
      const activo = editing.calculoComision ? 'comisiones' : 'personales';
      return `<div class="mtabs mpasos">${pasos.map(([id,nom,tit],i)=>`<button type="button" class="mtab-btn ${id===activo?'active':''}" data-mtab="${id}" title="${tit}"><span class="mpaso-num">${i+1}</span> ${nom}</button>`).join('')}</div>
      <div class="mpasos-barra"><div id="mPasosAvance"></div></div>`; })()}

    <div class="mtab-panel ${editing.calculoComision?'hidden':''}" data-mtab-panel="personales">
    ${(!editing.id && !esAsesoriaModal && !editing.pdfLeido && !editing.calculoComision && !editing.base && !editing.prefill) ? `<div id="mEleccionIngreso" class="meleccion">
      <div class="meleccion-titulo">¿Cómo quieres registrar esta venta?</div>
      <div class="meleccion-opciones">
        <button type="button" class="meleccion-op" id="mLeerPDFIACliente"><b>📄 Subir el PDF de la póliza</b><span>La IA llena el cliente y la póliza. Tú revisas lo resaltado en amarillo.</span></button>
        <button type="button" class="meleccion-op" id="mIngresoManual"><b>✍ Llenar a mano</b><span>Escribes los datos paso a paso, como siempre.</span></button>
      </div>
    </div>` : (!editing.id && !esAsesoriaModal && !editing.pdfLeido) ? `<div style="margin:6px 0 10px;"><button type="button" class="btn btn-ghost btn-sm" id="mLeerPDFIACliente" title="La IA lee el PDF de la póliza y llena el cliente y la póliza. Si el cliente es nuevo, te muestra su ficha para revisarla.">🤖 Llenar cliente y póliza con el PDF</button> <span class="hint">Opcional: también puedes llenar todo a mano.</span></div>` : ''}
    <div class="panel-title" style="margin-top:0;">Datos del cliente</div>
    <div class="field" style="position:relative;">
      <label>Cliente *</label>
      <input type="text" id="mClienteBuscar" style="width:100%;" placeholder="Escribe el nombre del cliente…" autocomplete="off" value="${escHTML(v.clienteId ? (state.clientes.find(c=>c.id===v.clienteId)||{}).nombre : '')}">
      <input type="hidden" id="mCliente" value="${escHTML(v.clienteId||'')}">
      <div id="mClienteResultados" style="display:none;position:absolute;z-index:9999;top:100%;left:0;right:0;background:var(--surface);border:1px solid var(--border);border-radius:8px;max-height:220px;overflow-y:auto;box-shadow:0 4px 14px rgba(0,0,0,0.12);"></div>
    </div>
    <div id="mClienteNuevoBox" style="display:none;background:var(--primary-soft, #E7F0EC);border:1px solid var(--primary);border-radius:8px;padding:10px 14px;margin:6px 0 10px;"></div>
    <div class="hint">¿Es un cliente nuevo? <a href="#" id="mCrearClienteLink">+ Crear cliente aquí</a> sin salir de la venta. El resto de sus datos (correo 2, ciudad, etc.) se completa después en su ficha de Clientes.</div>
    <div class="field-row" style="align-items:flex-end;">
      <div class="field" style="flex:1;"><label>Asesor asignado (vacío = venta directa)</label><select id="mAsesor" style="width:100%;" ${esAsesorSesion()?'disabled':''}><option value="">Venta directa</option>${state.asesores.slice().sort((a,b)=>a.nombre.localeCompare(b.nombre,'es',{sensitivity:'base'})).map(a=>`<option value="${escHTML(a.id)}" ${(esAsesorSesion()?sesionEfectiva().asesorId:v.asesorId)===a.id ? 'selected' : ''}>${a.nombre}</option>`).join('')}</select></div>
      <div class="field" style="flex:0;">${esAsesorSesion() ? '' : `<button type="button" class="btn btn-ghost btn-sm" id="mNuevoAsesor" style="white-space:nowrap;">+ Nuevo asesor</button>`}</div>
    </div>
    <div class="field"><label>Canal de venta</label><select id="mCanal" style="width:100%;">
      <option value="directo" ${(v.canalVenta||'directo')==='directo'?'selected':''}>Canal directo</option>
      ${(bitDeModal==='oncologicos' || bitDeModal==='asesorias') ? '' : `<option value="alta_corredores" ${v.canalVenta==='alta_corredores'?'selected':''}>Canal Alta Corredores</option>`}
    </select></div>
    </div>

    <div class="mtab-panel hidden" data-mtab-panel="poliza">
    <div class="panel-title" style="margin-top:0;">${bitDeModal==='asesorias' ? 'Empresa' : 'Aseguradora'}</div>
    <div class="field-row" style="align-items:flex-end;">
      <div class="field" style="flex:1;"><label>${bitDeModal==='asesorias' ? 'Empresa' : 'Compañía de seguros'}</label><select id="mAseguradora" style="width:100%;"><option value="">Seleccionar…</option>${(state.aseguradoras||[]).slice().sort((a,b)=>a.localeCompare(b,'es',{sensitivity:'base'})).map(a=>`<option value="${a}" ${v.aseguradora===a?'selected':''}>${a}</option>`).join('')}</select></div>
      <div class="field" style="flex:0;"><button type="button" class="btn btn-ghost btn-sm" id="mNuevaAseguradora" style="white-space:nowrap;">${bitDeModal==='asesorias' ? '+ Nueva empresa' : '+ Nueva compañía'}</button></div>
    </div>
    <div class="field"><label>${bitDeModal==='asesorias' ? 'N° RUC' : 'N° de póliza'}</label><input type="text" id="mNumeroPoliza" style="width:100%;" value="${escHTML(v.numeroPoliza||'')}" placeholder="${bitDeModal==='asesorias' ? 'Ej. 20481234567' : 'Ej. RG-00123'}"></div>
    <div class="field" id="mFilaQuienPago" style="${v.tipoProducto==='soat'?'':'display:none;'}">
      <label>¿Quién pagó la prima del SOAT?</label>
      <select id="mQuienPagoPrima" style="width:100%;">
        <option value="cliente" ${v.quienPagoPrima!=='fg_regalo'?'selected':''}>La pagó el cliente (venta normal)</option>
        <option value="fg_regalo" ${v.quienPagoPrima==='fg_regalo'?'selected':''}>La cubrió FG — SOAT de regalo</option>
      </select>
      <div class="hint">Si FG la cubrió, igual registra la Prima bruta y % de comisión en la pestaña "Comisiones" — así queda registrada la comisión que sí recibes de la aseguradora.</div>
    </div>

    <div class="divider"></div>
    <div class="panel-title">${esAsesoriaModal ? 'Servicio' : 'Producto'}</div>
    <div class="field-row" style="align-items:flex-end;">
      <div class="field" style="flex:1;"><label>${esAsesoriaModal ? 'Tipo de servicio' : 'Producto'}</label><select id="mProducto" style="width:100%;">
        <optgroup label="Seguros">${todosLosProductos().filter(r=>r.categoria==='seguro' && !esOncologico(r.id) && !esAsesoria(r.id)).map(r=>`<option value="${r.id}" ${v.tipoProducto===r.id?'selected':''}>${r.label}</option>`).join('')}</optgroup>
        <optgroup label="Seguros oncológicos">${todosLosProductos().filter(r=>esOncologico(r.id)).map(r=>`<option value="${r.id}" ${v.tipoProducto===r.id?'selected':''}>${r.label}</option>`).join('')}</optgroup>
      </select></div>
      <div class="field" style="flex:0;"><button type="button" class="btn btn-ghost btn-sm" id="mNuevoProducto" style="white-space:nowrap;">${esAsesoriaModal ? '+ Agregar servicio' : '+ Agregar producto'}</button></div>
      <div class="field" style="flex:1;"><label>Tipo de venta</label><select id="mTipoVenta" style="width:100%;"><option value="nueva" ${v.tipoVenta==='nueva'?'selected':''}>Nueva</option><option value="renovacion" ${v.tipoVenta==='renovacion'?'selected':''}>Renovación</option><option value="anulacion" ${v.tipoVenta==='anulacion'?'selected':''}>Anulación</option><option value="endoso" ${v.tipoVenta==='endoso'?'selected':''}>Endoso</option></select></div>
    </div>
    <div id="mBloqueSCTR" style="${['sctr_pension','sctr_salud','vida_ley'].includes(v.tipoProducto)?'':'display:none;'}">
      <div class="field-row">
        <div class="field"><label>Cantidad de trabajadores</label><input type="number" min="0" id="mCantTrabajadores" style="width:100%;" value="${escHTML(v.cantidadTrabajadores||'')}" placeholder="Ej. 25"></div>
        <div class="field"><label>Monto de planilla mensual</label><input type="number" step="0.01" min="0" id="mMontoPlanilla" style="width:100%;" value="${escHTML(v.montoPlanilla||'')}" placeholder="Monto"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Actividad / rubro</label><input type="text" id="mActividadRealizar" style="width:100%;" value="${escHTML(v.actividadRealizar||'')}" placeholder="Ej. Construcción, oficina, logística"></div>
        <div class="field" style="flex:0.6;"><label>Nivel de riesgo</label><select id="mNivelRiesgo" style="width:100%;">
          <option value="">—</option>
          <option value="bajo" ${v.nivelRiesgo==='bajo'?'selected':''}>Bajo</option>
          <option value="medio" ${v.nivelRiesgo==='medio'?'selected':''}>Medio</option>
          <option value="alto" ${v.nivelRiesgo==='alto'?'selected':''}>Alto</option>
        </select></div>
      </div>
      <div class="field"><label>Lugar(es) de operaciones</label><input type="text" id="mLugarOperaciones" style="width:100%;" value="${escHTML(v.lugarOperaciones||'')}" placeholder="Dirección(es) donde trabajan los asegurados"></div>
    </div>
    <div class="field"><label>${esAsesoriaModal ? 'Contrato / documento del servicio en PDF (opcional)' : 'Póliza en PDF (opcional)'}</label><input type="file" id="mPolizaPDF" accept="application/pdf" style="width:100%;">
      ${v.pdfPendiente ? `<div class="pill pill-red" style="margin-top:4px;white-space:normal;">⚠ PDF pendiente: ${escHTML(v.pdfPendiente)}. Vuelve a adjuntarlo.</div>` : ''}<div id="mPolizaPDFInfo" style="font-size:12px;color:var(--ink-soft);margin-top:4px;">${v.polizaPDFNombre ? `📄 ${v.polizaPDFNombre} — <a href="#" id="mPolizaPDFLink">ver / descargar</a> · <a href="#" id="mPolizaPDFQuitar">quitar</a>` : ''}</div>
      <div id="mPolizaPDFOferta" style="display:none;font-size:13px;margin-top:6px;"></div>
    </div>
    <div class="field" style="${(esAsesoriaModal || v.detalleServicio) ? '' : 'display:none;'}"><label>Detalle del servicio (opcional)</label><input type="text" id="mDetalleServicio" style="width:100%;" value="${escHTML(v.detalleServicio||'')}" placeholder="Ej. Declaración anual + planilla, o descripción específica del servicio"></div>

    <div class="divider"></div>
    <details id="mBeneficiosDetalle" ${(v.beneficios||[]).length?'open':''}><summary class="panel-title" style="cursor:pointer;">Beneficios entregados al cliente (opcional)</summary>
    <div class="hint">Marca los que aplican — cada uno con su propio costo y moneda, independientes de la moneda de la póliza.</div>
    <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;">
      ${TIPOS_BENEFICIO.map(t=>{
        const b = (v.beneficios||[]).find(x=>x.tipo===t.id) || {};
        const marcado = (v.beneficios||[]).some(x=>x.tipo===t.id);
        return `<label style="display:flex;align-items:center;gap:5px;font-weight:400;font-size:13px;"><input type="checkbox" class="mBenefChk" data-benef="${t.id}" ${marcado?'checked':''}> ${t.label}</label>`;
      }).join('')}
    </div>
    <div id="mBeneficiosLista" style="margin-top:8px;">
      ${TIPOS_BENEFICIO.map(t=>{
        const b = (v.beneficios||[]).find(x=>x.tipo===t.id) || {};
        const marcado = (v.beneficios||[]).some(x=>x.tipo===t.id);
        return `<div class="field-row mBenefFila" data-benef-fila="${t.id}" style="align-items:flex-end;${marcado?'':'display:none;'}margin-top:4px;">
          <div class="field"><label>Costo para FG (${t.label})</label><input type="number" step="0.01" min="0" class="mBenefMonto" data-benef="${t.id}" style="width:100%;" value="${escHTML(b.monto||'')}" placeholder="Ej. 45.00"></div>
          <div class="field"><label>Moneda</label><select class="mBenefMoneda" data-benef="${t.id}" style="width:100%;"><option value="PEN" ${b.moneda!=='USD'?'selected':''}>Soles (S/)</option><option value="USD" ${b.moneda==='USD'?'selected':''}>Dólares (US$)</option></select></div>
        </div>`;
      }).join('')}
    </div>
    </details>
    ${bloqueAseguradosHTML(v)}

    <div class="divider" id="mDividerVehiculo" style="${esProdVehicular(v.tipoProducto)?'':'display:none;'}"></div>
    <div id="mBloqueVehiculoCompleto" style="${esProdVehicular(v.tipoProducto)?'':'display:none;'}">
    <div class="panel-title">Datos del vehículo</div>
    <div class="field"><label style="display:flex;align-items:center;gap:6px;font-weight:600;"><input type="checkbox" id="mEsFlota" ${v.flota?'checked':''}> Póliza de flota: varios vehículos de la empresa bajo una sola póliza (hasta ${MAX_VEHICULOS_FLOTA})</label></div>
    <div id="mVehFlota" style="${v.flota?'':'display:none;'}">
      <p class="modal-hint" style="margin-top:-4px;">Un vehículo por fila. La placa es obligatoria. La suma asegurada total de la póliza se calcula sola.</p>
      <datalist id="mFlotaMarcas">${(state.marcasVehiculo||[]).map(m=>`<option value="${escHTML(m)}">`).join('')}</datalist>
      <div style="overflow-x:auto;"><table style="font-size:12.5px;"><thead><tr><th>#</th><th>Placa *</th><th>Marca</th><th>Modelo</th><th>Año</th><th>Serie / VIN</th><th>Uso</th><th>Suma aseg.</th><th></th></tr></thead>
        <tbody id="mFlotaFilas">${(v.flota && Array.isArray(v.vehiculos) && v.vehiculos.length ? v.vehiculos : [{},{}]).map(filaFlotaHTML).join('')}</tbody></table></div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0 4px;"><button type="button" class="btn btn-sm" id="mFlotaAgregar">+ Agregar vehículo</button><span class="hint" id="mFlotaResumen"></span></div>
      <details style="margin:4px 0 10px;"><summary class="hint" style="cursor:pointer;">📋 Pegar la lista desde Excel</summary>
        <p class="modal-hint">Copia las filas de tu Excel con las columnas en este orden: Placa · Marca · Modelo · Año · Serie · Uso · Suma asegurada. Pégalas aquí y presiona "Cargar".</p>
        <textarea id="mFlotaPegar" style="width:100%;min-height:70px;" placeholder="ABC123	Toyota	Hilux	2022	8AJ...	comercial	95000"></textarea>
        <button type="button" class="btn btn-sm" id="mFlotaPegarBtn">Cargar vehículos</button>
      </details>
    </div>
    <div id="mVehUnico" style="${v.flota?'display:none;':''}">
    <div class="field-row" style="align-items:flex-end;">
      <div class="field"><label>Marca</label><select id="mVehMarca" style="width:100%;"><option value="">Seleccionar…</option>${state.marcasVehiculo.slice().sort((a,b)=>a.localeCompare(b,'es',{sensitivity:'base'})).map(m=>`<option value="${m}" ${v.vehMarca===m?'selected':''}>${m}</option>`).join('')}</select></div>
      <div class="field" style="flex:0;"><button type="button" class="btn btn-ghost btn-sm" id="mNuevaMarcaVeh" style="white-space:nowrap;">+ Agregar marca</button></div>
      <div class="field"><label>Modelo / Versión</label><select id="mVehModelo" style="width:100%;"><option value="">${v.vehMarca ? 'Seleccionar…' : 'Elige la marca primero'}</option>${(state.modelosPorMarca[v.vehMarca]||[]).slice().sort((a,b)=>a.localeCompare(b)).map(m=>`<option value="${m}" ${v.vehModelo===m?'selected':''}>${m}</option>`).join('')}</select></div>
      <div class="field" style="flex:0;"><button type="button" class="btn btn-ghost btn-sm" id="mNuevoModeloVeh" style="white-space:nowrap;" ${v.vehMarca?'':'disabled'}>+ Agregar modelo</button></div>
      <div class="field"><label>Año</label><select id="mVehAnio" style="width:100%;"><option value="">Seleccionar…</option>${Array.from({length:2030-1990+1},(_,i)=>2030-i).map(a=>`<option value="${a}" ${String(v.vehAnio)===String(a)?'selected':''}>${a}</option>`).join('')}</select></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Placa</label><input type="text" id="mVehPlaca" style="width:100%;" value="${escHTML(v.vehPlaca||'')}"></div>
      <div class="field"><label>Serie</label><input type="text" id="mVehSerie" style="width:100%;" value="${escHTML(v.vehSerie||'')}"></div>
      <div class="field veh-extra"><label>Motor</label><input type="text" id="mVehMotor" style="width:100%;" value="${escHTML(v.vehMotor||'')}"></div>
      <div class="field veh-extra"><label>Color</label><input type="text" id="mVehColor" style="width:100%;" value="${escHTML(v.vehColor||'')}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Uso</label><select id="mVehUso" style="width:100%;">
        <option value="" ${!v.vehUso?'selected':''}>Seleccionar…</option>
        <option value="particular" ${v.vehUso==='particular'?'selected':''}>Particular</option>
        <option value="comercial" ${v.vehUso==='comercial'?'selected':''}>Comercial</option>
        <option value="taxi" ${v.vehUso==='taxi'?'selected':''}>Taxi / Transporte</option>
        <option value="carga" ${v.vehUso==='carga'?'selected':''}>Carga pesada</option>
      </select></div>
      <div class="field"><label>N° de asientos</label><input type="number" id="mVehAsientos" style="width:100%;" value="${escHTML(v.vehAsientos||'')}" placeholder="Ej. 5"></div>
      <div class="field veh-extra"><label>Suma asegurada</label><input type="number" step="0.01" id="mVehSumaAsegurada" style="width:100%;" value="${escHTML(v.vehSumaAsegurada||'')}" placeholder="Monto"></div>
    </div>
    </div>
    <div class="veh-extra">
    <div class="field"><label style="display:flex;align-items:center;gap:6px;font-weight:400;"><input type="checkbox" id="mVehEndosado" ${v.vehEndosado?'checked':''}> Vehículo endosado (banco / fondo colectivo)</label></div>
    <div class="field-row" id="mFilaVehEndosado" style="align-items:flex-end;${v.vehEndosado?'':'display:none;'}">
      <div class="field"><label>Entidad endosataria</label><select id="mVehEntidadEndosataria" style="width:100%;">
        <option value="">Seleccionar…</option>
        ${state.entidadesEndosatarias.map(e=>`<option value="${e}" ${v.vehEntidadEndosataria===e?'selected':''}>${e}</option>`).join('')}
      </select></div>
      <div class="field" style="flex:0;"><button type="button" class="btn btn-ghost btn-sm" id="mNuevaEntidadEndosataria" style="white-space:nowrap;">+ Agregar</button></div>
      <div class="field" id="mFilaVehOtraEntidad" style="${v.vehEntidadEndosataria==='Otro banco / entidad'?'':'display:none;'}"><label>Nombre de la entidad</label><input type="text" id="mVehOtraEntidad" style="width:100%;" value="${escHTML(v.vehOtraEntidad||'')}" placeholder="Escribe el nombre"></div>
    </div>
    <div class="field"><label style="display:flex;align-items:center;gap:6px;font-weight:400;"><input type="checkbox" id="mVehGPS" ${v.vehGPS?'checked':''}> El vehículo cuenta con GPS instalado</label></div>
    </div>
    </div>

    <div class="divider" id="mDividerSoat" style="${v.tipoProducto==='seguros_vehiculares'?'':'display:none;'}"></div>
    <div id="mBloqueSoatCompleto" style="${v.tipoProducto==='seguros_vehiculares'?'':'display:none;'}">
    <div class="panel-title">Control de SOAT de este vehículo</div>
    <div class="hint">Independiente de si el SOAT fue regalado o no — para llevar el vencimiento de TODOS tus clientes vehiculares.</div>
    <div class="field"><label style="display:flex;align-items:center;gap:6px;font-weight:400;"><input type="checkbox" id="mTieneSoat" ${v.tieneSoat?'checked':''}> Registrar la vigencia del SOAT de este cliente</label></div>
    <div class="field-row" id="mFilaSoat" style="${v.tieneSoat?'':'display:none;'}">
      <div class="field"><label>Inicio de vigencia SOAT</label><input type="date" id="mSoatInicio" style="width:100%;" value="${escHTML(v.soatVigenciaInicio||'')}"></div>
      <div class="field"><label>Fin de vigencia SOAT</label><input type="date" id="mSoatFin" style="width:100%;" value="${escHTML(v.soatVigenciaFin||'')}"></div>
      <div class="field"><label>Aseguradora del SOAT</label><select id="mSoatAseguradora" style="width:100%;"><option value="">Misma que la póliza</option>${(state.aseguradoras||[]).map(a=>`<option value="${a}" ${v.soatAseguradora===a?'selected':''}>${a}</option>`).join('')}</select></div>
    </div>
    </div>

    <div class="divider"></div>

    <div id="mBloqueEndoso" style="${v.tipoVenta==='endoso'?'':'display:none;'}">
      <div class="field-row">
        <div class="field" style="max-width:180px;"><label>N° de endoso</label><input type="text" id="mEndosoNumero" style="width:100%;" value="${escHTML(v.endosoNumero||'')}" placeholder="Ej. 3"></div>
        <div class="field" style="flex:1;"><label>¿Qué se incluye o cambia?</label><input type="text" id="mEndosoDescripcion" style="width:100%;" value="${escHTML(v.endosoDescripcion)}" placeholder="Ej. Inclusión de vehículo placa ABC123"></div>
      </div>
      <div class="hint">La prima y la comisión que registres son solo las del endoso. El endoso no tiene vencimiento propio: vence con su póliza.</div>
    </div>
    <div class="panel-title">Fechas y moneda</div>
    <div class="field-row">
      <div class="field"><label>Fecha de emisión</label><input type="date" id="mFecha" style="width:100%;" value="${escHTML(v.fechaVenta||'')}"></div>
      <div class="field"><label>Moneda</label><select id="mMoneda" style="width:100%;" ${bitDeModal==='oncologicos'?'disabled':''}>
        <option value="PEN" ${v.moneda!=='USD'?'selected':''}>Soles (S/)</option>
        ${bitDeModal==='oncologicos' ? '' : `<option value="USD" ${v.moneda==='USD'?'selected':''}>Dólares (US$)</option>`}
      </select></div>
    </div>
    <div class="field-row" id="mFieldsVigencia">
      <div class="field"><label>${v.tipoVenta==='endoso'?'Rige desde':'Inicio de vigencia'}</label><input type="date" id="mVigenciaInicio" style="width:100%;" value="${escHTML(v.vigenciaInicio||'')}"></div>
      <div class="field" id="mCampoVigenciaFin" style="${v.tipoVenta==='endoso'?'display:none;':''}"><label>Fin de vigencia (anualizada)</label><input type="date" id="mVigenciaFin" style="width:100%;" value="${escHTML(v.vigenciaFin||'')}"></div>
    </div>
    <div class="hint" id="mVigenciaHint" style="margin-top:-4px;${v.tipoVenta==='endoso'?'display:none;':''}">El fin de vigencia se pone solo: un año después del inicio. Puedes cambiarlo (por ejemplo, para una póliza de 6 meses).</div>
    <div id="mRequisitosEmision" data-req="${String(JSON.stringify(v.requisitos||{})).replace(/"/g,'&quot;')}"></div>
    </div>

    <div class="mtab-panel ${editing.calculoComision?'':'hidden'}" data-mtab-panel="comisiones">
    <div class="panel-title" style="margin-top:0;">${esAsesoriaModal ? 'Comisiones FG (100%)' : 'Prima y comisión de la aseguradora'}</div>
    <div id="mBloqueSeguro" style="${modoSeguro?'':'display:none;'}">
      <div class="field" style="${(esAsesoriaModal||esOncosaludModal)?'display:none;':''}"><label>Modo de comisión de la aseguradora</label><select id="mModoComAseguradora" style="width:100%;">
        <option value="porcentaje" ${v.modoComisionAseguradora!=='fijo'?'selected':''}>% sobre prima neta (0.1% – 70%)</option>
        <option value="fijo" ${v.modoComisionAseguradora==='fijo'?'selected':''}>Monto fijo (mismo monto de la venta)</option>
      </select></div>
      <div class="field-row" id="mFilaPctAseguradora" style="${esAsesoriaModal?'display:none;':''}">
        <div class="field"><label>Prima bruta</label><input type="number" step="0.01" id="mPrimaBruta" style="width:100%;" value="${escHTML(v.primaBruta||'')}" placeholder="Monto con impuestos"></div>
        <div class="field" style="${esEjecutivaSesion()?'display:none;':''}"><label>% comisión de la aseguradora (0.1% – 70%)</label><input type="number" step="0.01" min="0.1" max="70" id="mPctAseguradora" style="width:100%;" value="${pctAseguradoraMostrar}" placeholder="Ej. 18" ${esAsesorSesion()?'disabled':''}></div>
      </div>
      ${esEjecutivaSesion() && !esAsesoriaModal ? `<div class="hint" style="margin:-4px 0 10px;">💡 La comisión se calculará sola según la tarifa configurada para esta aseguradora y producto.</div>` : ''}
      ${v.primaAnteriorRenovacion ? `<div id="mComparacionRenovacion" class="hint" style="margin:-4px 0 8px;"></div>` : ''}
      <div class="field" id="mFilaComisionFijaSeguro" style="display:none;"><label>${esAsesoriaModal ? 'Comisiones FG 100% (misma moneda de la venta) — no hay aseguradora ni Alta Corredores de por medio' : 'Monto de comisión de la empresa (100%) — misma moneda de la venta'}</label>${esOncosaludModal ? `<select id="mComisionAseguradoraFija" style="width:100%;" ${esAsesorSesion()?'disabled':''}>
        <option value="">Seleccionar monto…</option>
        ${[50,100,150,200,250,300,350,400].map(m=>`<option value="${m}" ${Number(v.comisionTotal)===m && v.modoComisionAseguradora==='fijo'?'selected':''}>S/ ${m}</option>`).join('')}
      </select>` : `<input type="number" step="0.01" min="0" id="mComisionAseguradoraFija" style="width:100%;" value="${escHTML(v.comisionTotal && v.modoComisionAseguradora==='fijo' ? v.comisionTotal : '')}" placeholder="Monto" ${esAsesorSesion()?'disabled':''}>`}</div>
      <div class="field" style="${(esAsesoriaModal||esEjecutivaSesion())?'display:none;':''}"><label>% Comisión FG sobre el total — Alta Corredores cobra el 100%</label><select id="mPctFG" style="width:100%;" ${esAsesorSesion()?'disabled':''}>
        <option value="50" ${pctFGMostrar===50?'selected':''}>50%</option>
        <option value="60" ${pctFGMostrar===60?'selected':''}>60%</option>
        <option value="70" ${pctFGMostrar===70?'selected':''}>70%</option>
        <option value="100" ${pctFGMostrar===100?'selected':''}>100%</option>
      </select></div>
      <div id="mPrimaNetaBox" style="background:var(--primary-soft);border:1px solid var(--border);border-radius:8px;padding:12px 14px;margin-top:8px;">
        <div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;" id="mPrimaNetaLabel">Prima neta (Prima bruta ÷ ${FACTOR_PRIMA_NETA})</div>
        <div class="num" style="font-size:22px;font-weight:700;margin:3px 0;" id="mPrimaNetaValor">—</div>
        ${esEjecutivaSesion() ? '' : `<div style="font-size:12.5px;color:var(--muted);">Comisión total de la empresa (100%): <b class="num" id="mComisionEmpresaValor">—</b></div>`}
      </div>
    </div>
    <div id="mBloqueFijo" style="${modoSeguro?'display:none;':''}">
      <div class="field"><label>Prima total con IGV (Prima bruta)</label><input type="number" step="0.01" min="0" id="mPrimaBrutaFijo" style="width:100%;" value="${escHTML(v.primaBruta||'')}" placeholder="Monto con impuestos"></div>
      ${v.primaAnteriorRenovacion ? `<div id="mComparacionRenovacionFijo" class="hint" style="margin:-4px 0 8px;"></div>` : ''}
      <div class="field"><label>Comisión de la aseguradora (monto fijo, desde S/ 10)</label><input type="number" step="0.01" min="10" id="mComisionTotal" style="width:100%;" value="${escHTML(v.comisionTotal)}" placeholder="Monto" ${esAsesorSesion()?'disabled':''}></div>
    </div>

    <div class="divider"></div>
    <div class="panel-title">Comisión para el asesor</div>
    ${esAsesorSesion() ? `<p class="modal-hint">Tu comisión la define el administrador después de revisar la venta.</p>` : ''}
    <div class="field-row">
      <div class="field"><label>Comisión al asesor</label><select id="mTipoComAsesor" style="width:100%;" ${esAsesorSesion()?'disabled':''}>
        <option value="porcentaje" ${v.tipoComisionAsesor==='porcentaje'?'selected':''}>% de la comisión 100 % (máx. el % de FG)</option>
        <option value="fijo" ${v.tipoComisionAsesor==='fijo'?'selected':''}>Monto fijo (misma moneda de la venta)</option>
        <option value="ninguna" ${v.tipoComisionAsesor==='ninguna'?'selected':''}>Sin comisión a asesor</option>
      </select></div>
      <div class="field"><label id="mValorLabel">Valor</label><input type="number" step="0.01" min="1" max="100" id="mValorComAsesor" style="width:100%;" value="${escHTML(v.valorComisionAsesor)}" ${esAsesorSesion()?'disabled':''}></div>
    </div>
    <div id="mComisionAsesorBox" style="background:var(--primary-soft);border:1px solid var(--border);border-radius:8px;padding:12px 14px;margin-top:8px;">
      <div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;">Comisión para el asesor</div>
      <div class="num" style="font-size:22px;font-weight:700;margin:3px 0;" id="mComisionAsesorValor">—</div>
      <div style="font-size:12.5px;color:var(--muted);" id="mCalcHint"></div>
    </div>
    <div class="hint">Tipo de cambio actual para reportes: 1 US$ = S/ ${(Number(state.tipoCambio)||3.75).toFixed(2)}. <a href="#" id="mEditarTC">Editar</a></div>
    </div>

    <div class="mtab-panel hidden" data-mtab-panel="pago">
    <div class="panel-title" style="margin-top:0;">Prima</div>
    <div class="field-row">
      <div class="field"><label>Prima Total (con IGV)${editing.calculoComision ? ' — se escribe en la pestaña "Comisiones"' : ''}</label><input type="number" step="0.01" min="0" id="mPrimaTotalPago" style="width:100%;${editing.calculoComision?'background:var(--surface-2, #f4f4f4);':''}" ${editing.calculoComision?'readonly tabindex="-1"':''} value="${escHTML(v.primaBruta||'')}" placeholder="Monto con impuestos"></div>
      ${(()=>{ const netaCalc = v.primaBruta ? Math.round(calcPrimaNeta(v.primaBruta)*100)/100 : ''; const netaManual = !!(editing.id && v.primaNeta && v.primaBruta && Math.abs(Number(v.primaNeta)-calcPrimaNeta(v.primaBruta))>0.01); return `<div class="field"><label>Prima Neta <span class="hint" style="font-weight:400;">(se calcula sola: Prima Total ÷ ${FACTOR_PRIMA_NETA}; puedes corregirla)</span></label><input type="number" step="0.01" min="0" id="mPrimaNetaPago" data-manual="${netaManual?'1':''}" style="width:100%;" value="${escHTML(netaManual ? Math.round(Number(v.primaNeta)*100)/100 : netaCalc)}" placeholder="Se calcula sola"><div class="hint" id="mPrimaNetaPagoHint">${netaManual ? 'Prima neta escrita a mano. <a href="#" id="mPrimaNetaRecalcular">Volver a calcularla</a>' : ''}</div></div>`; })()}
    </div>
    <div class="divider"></div>
    <div class="panel-title">Forma de pago de la póliza</div>
    <div class="field-row">
      <div class="field"><label>Forma de pago</label><select id="mFormaPago" style="width:100%;">
        <option value="contado" ${(v.formaPago||'contado')==='contado'?'selected':''}>Pago al contado</option>
        <option value="cupones" ${v.formaPago==='cupones'?'selected':''}>Cupones (en cuotas)</option>
        <option value="debito_automatico" ${v.formaPago==='debito_automatico'?'selected':''}>Débito automático (en cuotas)</option>
      </select></div>
      <div class="field" id="mFilaCantidadCuotas" style="${(v.formaPago==='cupones'||v.formaPago==='debito_automatico')?'':'display:none;'}">
        <label>Cantidad de cuotas</label>
        <input type="number" step="1" min="1" id="mCantidadCuotas" style="width:100%;" value="${escHTML(v.cantidadCuotas||(v.formaPago==='debito_automatico'?12:''))}" placeholder="Ej. 6">
      </div>
    </div>
    <div class="field-row" id="mFilaSeguimientoCuotas" style="${(v.formaPago==='cupones'||v.formaPago==='debito_automatico')?'':'display:none;'}">
      <div class="field"><label>Próxima fecha de vencimiento de cuota</label><input type="date" id="mProximaCuotaFecha" style="width:100%;" value="${escHTML(v.proximaCuotaFecha||'')}"></div>
      <div class="field" style="${editing.id?'':'display:none;'}"><label>Estado de las cuotas</label><select id="mCuotasAlDia" style="width:100%;">
        <option value="si" ${v.cuotasAlDia!==false?'selected':''}>Al día</option>
        <option value="no" ${v.cuotasAlDia===false?'selected':''}>Atrasada(s)</option>
      </select></div>
    </div>
    <div id="mBloqueCronograma" style="${(v.formaPago==='cupones'||v.formaPago==='debito_automatico')?'':'display:none;'}">
      <div class="divider"></div>
      <div class="panel-title">Cronograma de cuotas</div>
      <div class="field-row" style="align-items:flex-end;">
        <div class="field"><label>Fecha de la 1ª cuota</label><input type="date" id="mCronoFechaInicio" style="width:100%;" value="${escHTML((v.cronogramaCuotas&&v.cronogramaCuotas[0]&&v.cronogramaCuotas[0].fecha)||(editing.id&&v.proximaCuotaFecha)||v.vigenciaInicio||todayISO())}"></div>
        <div class="field"><button type="button" class="btn btn-ghost btn-sm" id="mGenerarCronograma">Generar cronograma</button></div>
      </div>
      <div class="hint">El cronograma se arma solo con la prima, la cantidad de cuotas y la fecha de la 1ª cuota (por defecto, el inicio de vigencia), con vencimientos mensuales. Puedes cambiar cada fecha y monto, y marcar cada cuota como pagada.</div>
      <div id="mCronogramaTabla" style="margin-top:8px;"></div>
    </div>

    <div class="divider"></div>
    <div class="panel-title">Estado de la venta</div>
    <div class="field-row">
      <div class="field"><label>Estado de la venta</label><select id="mEstadoVenta" style="width:100%;"><option value="emitida" ${v.estadoVenta==='emitida'?'selected':''}>Emitida</option><option value="anulada" ${v.estadoVenta==='anulada'?'selected':''}>Anulada</option></select></div>
      <div class="field" style="${editing.id?'':'display:none;'}"><label>Estado de pago al asesor</label><select id="mEstadoPago" style="width:100%;"><option value="pendiente" ${v.estadoComision==='pendiente'?'selected':''}>Pendiente</option><option value="pagada" ${v.estadoComision==='pagada'?'selected':''}>Pagada</option></select></div>
      <div class="field" id="mFilaFechaPagoComision" style="${v.estadoComision==='pagada'?'':'display:none;'}"><label>Fecha de pago de la comisión</label><input type="date" id="mFechaPagoComision" style="width:100%;" value="${escHTML(v.fechaPagoComision||'')}"></div>
    </div>
    <div id="mBloqueAnulacion" style="${v.estadoVenta==='anulada'?'':'display:none;'}background:var(--danger-bg,rgba(200,60,60,0.08));border:1px solid var(--danger,#c33);border-radius:8px;padding:10px;margin-bottom:10px;">
      <div class="panel-title" style="margin-top:0;">Recuperación de cartera</div>
      <div class="field-row">
        <div class="field"><label>Motivo de anulación</label><select id="mMotivoAnulacion" style="width:100%;">
          <option value="falta_pago" ${v.motivoAnulacion==='falta_pago'?'selected':''}>Falta de pago / no venta</option>
          <option value="cambio_aseguradora" ${v.motivoAnulacion==='cambio_aseguradora'?'selected':''}>Cliente se fue a otra aseguradora</option>
          <option value="bien_vendido" ${v.motivoAnulacion==='bien_vendido'?'selected':''}>Cliente vendió el bien / ya no aplica</option>
          <option value="otro" ${v.motivoAnulacion==='otro'?'selected':''}>Otro</option>
        </select></div>
        <div class="field" id="mFilaOtroMotivo" style="${v.motivoAnulacion==='otro'?'':'display:none;'}"><label>Especificar motivo</label><input type="text" id="mOtroMotivoAnulacion" style="width:100%;" value="${escHTML(v.otroMotivoAnulacion||'')}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Etapa de recuperación</label><select id="mEtapaRecuperacion" style="width:100%;">
          <option value="sin_contactar" ${(!v.etapaRecuperacion||v.etapaRecuperacion==='sin_contactar')?'selected':''}>Sin contactar</option>
          <option value="contactado" ${v.etapaRecuperacion==='contactado'?'selected':''}>Contactado</option>
          <option value="en_negociacion" ${v.etapaRecuperacion==='en_negociacion'?'selected':''}>En negociación</option>
          <option value="recuperada" ${v.etapaRecuperacion==='recuperada'?'selected':''}>Recuperada</option>
          <option value="perdida" ${v.etapaRecuperacion==='perdida'?'selected':''}>Perdida definitivamente</option>
        </select></div>
        <div class="field"><label>Fecha de anulación</label><input type="date" id="mFechaAnulacion" style="width:100%;" value="${escHTML(v.fechaAnulacion||todayISO())}"></div>
      </div>
    </div>
    <div class="field"><label>Notas</label><textarea id="mNotas" style="width:100%;min-height:56px;">${escHTML(v.notas)}</textarea></div>
    </div>
    <div class="modal-actions">
      ${editing.id && !esEjecutivaSesion() ? `<button class="btn btn-danger-ghost" id="mDelete">Eliminar venta</button>` : ''}
      <button class="btn" id="mCancel">Cancelar</button>
      <span style="flex:1;"></span>
      <button type="button" class="btn" id="mPasoAnterior">← Anterior</button>
      <button type="button" class="btn" id="mPasoSiguiente">Siguiente →</button>
      <button class="btn btn-primary" id="mSave">${editing.id ? 'Guardar' : 'Revisar y guardar'}</button>
    </div>
  </div></div>`;
}

function modalAsesor(){
  const a = editing.id ? state.asesores.find(a=>a.id===editing.id) : { nombre:'', telefono:'', email:'' };
  const tieneAcceso = !!(a.usuario && a.passwordHash);
  return `<div class="modal-backdrop"><div class="modal">
    <h2>${editing.id?'Editar asesor':'Registrar asesor'}</h2>
    <div class="field"><label>Nombre completo</label><input type="text" id="mNombre" style="width:100%;" value="${escHTML(a.nombre||'')}"></div>
    <div class="field-row"><div class="field"><label>Teléfono</label><input type="text" id="mTelefono" style="width:100%;" value="${escHTML(a.telefono||'')}"></div><div class="field"><label>Email</label><input type="text" id="mEmail" style="width:100%;" value="${escHTML(a.email||'')}"></div></div>
    <div class="divider"></div>
    <div class="panel-title" style="margin-top:0;">Acceso al sistema</div>
    <p class="modal-hint">${tieneAcceso ? 'Este asesor ya tiene acceso. Puede iniciar sesión y registrar sus propias ventas — solo verá sus datos.' : 'Crea un usuario y contraseña para que este asesor pueda iniciar sesión y registrar sus propias ventas.'}</p>
    <div class="field"><label>Usuario de acceso (correo)</label><input type="text" id="mUsuario" style="width:100%;" value="${escHTML(a.usuario||'')}" placeholder="correo@ejemplo.com"></div>
    <div class="field"><label>${tieneAcceso ? 'Nueva contraseña (dejar en blanco para no cambiarla)' : 'Contraseña de acceso'}</label><input type="password" id="mClaveAsesor" style="width:100%;" placeholder="••••••••"></div>
    <p class="modal-hint" style="margin-top:4px;">Para que pueda ingresar, crea también su usuario en Firebase › Authentication › Agregar usuario, con este mismo correo. El CRM ya no crea accesos solo.</p>
    ${tieneAcceso ? `<label style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--ink-soft);margin-top:4px;"><input type="checkbox" id="mAccesoActivo" ${a.accesoActivo===false?'':'checked'}> Acceso habilitado</label>` : ''}
    <div class="modal-actions">${editing.id ? `<button class="btn btn-danger-ghost" id="mDelete">Eliminar asesor</button>` : ''}<button class="btn" id="mCancel">Cancelar</button><button class="btn btn-primary" id="mSave">Guardar</button></div>
  </div></div>`;
}
function modalEjecutiva(){
  const e = editing.id ? state.ejecutivas.find(e=>e.id===editing.id) : { nombre:'', usuario:'', activo:true };
  const tieneClave = !!e.passwordHash;
  return `<div class="modal-backdrop"><div class="modal">
    <h2>${editing.id?'Editar ejecutiva de cuenta':'Nueva ejecutiva de cuenta'}</h2>
    <p class="modal-hint">Tiene acceso a todas las bitácoras, igual que tú — pero no puede descargar nada en Excel ni PDF, salvo el reporte de Siniestros si lo activas abajo. Solo puede ingresar y editar información.</p>
    <div class="field"><label>Nombre completo</label><input type="text" id="mNombreEjecutiva" style="width:100%;" value="${escHTML(e.nombre||'')}"></div>
    <div class="field"><label>Usuario de acceso (correo)</label><input type="text" id="mUsuarioEjecutiva" style="width:100%;" value="${escHTML(e.usuario||'')}" placeholder="correo@ejemplo.com"></div>
    <div class="field"><label>${tieneClave ? 'Nueva contraseña (dejar en blanco para no cambiarla)' : 'Contraseña de acceso'}</label><input type="password" id="mClaveEjecutiva" style="width:100%;" placeholder="••••••••"></div>
    <p class="modal-hint" style="margin-top:4px;">Para que pueda ingresar, crea también su usuario en Firebase › Authentication › Agregar usuario, con este mismo correo. El CRM ya no crea accesos solo.</p>
    ${editing.id ? `<label style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--ink-soft);margin-top:4px;"><input type="checkbox" id="mEjecutivaActiva" ${e.activo===false?'':'checked'}> Acceso habilitado</label>` : ''}
    <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--ink-soft);margin-top:4px;"><input type="checkbox" id="mEjecutivaDescargaSiniestros" ${e.descargaSiniestros!==false?'checked':''}> Puede descargar el reporte Excel de Siniestros</label>
    <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--ink-soft);margin-top:4px;"><input type="checkbox" id="mEjecutivaExcelEditable" ${e.excelEditable!==false?'checked':''}> Puede editar en Excel: descargar y subir Clientes, Pólizas y Siniestros (sin comisiones)</label>
    <div class="modal-actions">${editing.id ? `<button class="btn btn-danger-ghost" id="mDelete">Eliminar acceso</button>` : ''}<button class="btn" id="mCancel">Cancelar</button><button class="btn btn-primary" id="mSave">Guardar</button></div>
  </div></div>`;
}

