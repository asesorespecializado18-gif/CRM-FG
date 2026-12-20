// ===== Formulario de venta: pasos, PDF o manual, campos por ramo, asegurados, resumen y placa repetida =====
// Entrega 3 del plan del formulario de venta. Todo lo de aquí es ayuda visual: no cambia cómo se guardan
// los datos que ya existían. El único dato nuevo es «asegurados» (salud, EPS y oncológicos), que solo se
// agrega a una venta cuando se escribe al menos un asegurado.

// ---- Asegurados (titular y dependientes) ----
const MAX_ASEGURADOS = 15;
const PARENTESCOS = [['titular','Titular'],['conyuge','Cónyuge'],['hijo','Hijo(a)'],['padre','Padre / Madre'],['otro','Otro']];
function usaAsegurados(tipoProducto){ return ['salud','eps'].includes(tipoProducto) || esOncologico(tipoProducto); }
function filaAseguradoHTML(a = {}){
  return `<tr class="as-fila">
    <td><input type="text" class="as-nombre" style="width:100%;min-width:150px;" value="${escHTML(a.nombre||'')}" placeholder="Nombre completo"></td>
    <td><input type="text" class="as-doc" style="width:100%;min-width:90px;" value="${escHTML(a.documento||'')}" placeholder="DNI"></td>
    <td><select class="as-parentesco">${PARENTESCOS.map(([id,l])=>`<option value="${id}" ${(a.parentesco||'')===id?'selected':''}>${l}</option>`).join('')}</select></td>
    <td><input type="date" class="as-nac" value="${escHTML(a.fechaNacimiento||'')}"></td>
    <td><button type="button" class="btn btn-ghost btn-sm as-quitar" title="Quitar">✕</button></td>
  </tr>`;
}
function bloqueAseguradosHTML(v){
  const lista = Array.isArray(v.asegurados) && v.asegurados.length ? v.asegurados : [{ parentesco:'titular' }];
  return `<div id="mBloqueAsegurados" style="${usaAsegurados(v.tipoProducto)?'':'display:none;'}">
    <div class="divider"></div>
    <div class="panel-title">Asegurados</div>
    <p class="modal-hint" style="margin-top:-4px;">El titular y sus dependientes. Opcional: si lo dejas vacío no se guarda nada.</p>
    <div style="overflow-x:auto;"><table style="font-size:12.5px;"><thead><tr><th>Nombre</th><th>Documento</th><th>Parentesco</th><th>Fecha de nacimiento</th><th></th></tr></thead>
      <tbody id="mAseguradosFilas">${lista.map(filaAseguradoHTML).join('')}</tbody></table></div>
    <button type="button" class="btn btn-sm" id="mAseguradoAgregar" style="margin-top:6px;">+ Agregar asegurado</button>
  </div>`;
}
function leerAsegurados(){
  return Array.from(document.querySelectorAll('#mAseguradosFilas .as-fila')).map(tr=>({
    nombre: tr.querySelector('.as-nombre').value.trim(),
    documento: tr.querySelector('.as-doc').value.trim(),
    parentesco: tr.querySelector('.as-parentesco').value,
    fechaNacimiento: tr.querySelector('.as-nac').value,
  })).filter(a=> a.nombre || a.documento);
}
function conectarAsegurados(){
  const cuerpo = document.getElementById('mAseguradosFilas'); if(!cuerpo) return;
  const btn = document.getElementById('mAseguradoAgregar');
  const conectar = () => {
    cuerpo.querySelectorAll('.as-quitar').forEach(b=> b.onclick = () => {
      b.closest('tr').remove();
      if(!cuerpo.querySelector('.as-fila')) cuerpo.insertAdjacentHTML('beforeend', filaAseguradoHTML({ parentesco:'titular' }));
      conectar();
    });
    btn.disabled = cuerpo.querySelectorAll('.as-fila').length >= MAX_ASEGURADOS;
  };
  btn.onclick = () => {
    if(cuerpo.querySelectorAll('.as-fila').length >= MAX_ASEGURADOS) return;
    cuerpo.insertAdjacentHTML('beforeend', filaAseguradoHTML({ parentesco: cuerpo.querySelector('.as-fila') ? 'hijo' : 'titular' }));
    conectar();
    const ult = cuerpo.querySelector('.as-fila:last-child .as-nombre'); if(ult) ult.focus();
  };
  conectar();
}
// Lo que se guarda: nada si el ramo no usa asegurados (el dato anterior queda igual) o si la lista está vacía en una venta nueva.
function aseguradosParaGuardar(tipoProducto, ventaPrevia){
  if(!usaAsegurados(tipoProducto)) return undefined;
  const lista = leerAsegurados();
  if(lista.length) return lista;
  return (ventaPrevia && Array.isArray(ventaPrevia.asegurados) && ventaPrevia.asegurados.length) ? [] : undefined;
}

// ---- Campos según el ramo ----
// SOAT pide lo justo del vehículo (placa, marca, modelo, año, serie, uso y asientos). Los campos ocultos siguen en el
// formulario con su valor, así que una venta antigua no pierde nada al guardarse.
function aplicarCamposPorRamo(tipoProducto){
  const esSoat = tipoProducto === 'soat';
  document.querySelectorAll('#crm-app .veh-extra').forEach(el=>{ el.style.display = esSoat ? 'none' : ''; });
  const as = document.getElementById('mBloqueAsegurados');
  if(as) as.style.display = usaAsegurados(tipoProducto) ? '' : 'none';
}

// ---- Pasos (Cliente, Póliza, Pago) con barra de avance ----
function conectarPasosVenta(){
  const pasos = Array.from(document.querySelectorAll('#crm-app .mtab-btn'));
  const barra = document.getElementById('mPasosAvance');
  const ant = document.getElementById('mPasoAnterior'), sig = document.getElementById('mPasoSiguiente');
  if(!pasos.length || !barra) return;
  const actual = () => Math.max(0, pasos.findIndex(b=> b.classList.contains('active')));
  const pintar = () => {
    const i = actual();
    barra.style.width = Math.round((i+1)*100/pasos.length) + '%';
    pasos.forEach((b,k)=> b.classList.toggle('hecho', k < i));
    if(ant) ant.style.visibility = i===0 ? 'hidden' : '';
    if(sig) sig.style.display = i===pasos.length-1 ? 'none' : '';
  };
  pasos.forEach(b=> b.addEventListener('click', pintar)); // corre después del onclick que cambia de pestaña
  if(ant) ant.onclick = () => { const i = actual(); if(i>0) pasos[i-1].click(); };
  if(sig) sig.onclick = () => { const i = actual(); if(i<pasos.length-1){ pasos[i+1].click(); const m = document.querySelector('#crm-app .modal'); if(m) m.scrollTop = 0; } };
  pintar();
}

// ---- Empezar con el PDF o a mano ----
function conectarEleccionIngreso(){
  const caja = document.getElementById('mEleccionIngreso'); if(!caja) return;
  const manual = document.getElementById('mIngresoManual');
  if(manual) manual.onclick = () => { caja.style.display = 'none'; const b = document.getElementById('mClienteBuscar'); if(b) b.focus(); };
}

// ---- Resaltar en amarillo lo que llenó la IA ----
const CAMPOS_IA = {
  clienteId:['mClienteBuscar'], aseguradora:['mAseguradora'], numeroPoliza:['mNumeroPoliza'], tipoProducto:['mProducto'], tipoVenta:['mTipoVenta'],
  fechaVenta:['mFecha'], moneda:['mMoneda'], vigenciaInicio:['mVigenciaInicio'], vigenciaFin:['mVigenciaFin'],
  primaBruta:['mPrimaTotalPago','mPrimaBruta','mPrimaBrutaFijo'], primaNeta:['mPrimaNetaPago'], formaPago:['mFormaPago'], cantidadCuotas:['mCantidadCuotas'],
  vehMarca:['mVehMarca'], vehModelo:['mVehModelo'], vehAnio:['mVehAnio'], vehPlaca:['mVehPlaca'], vehSerie:['mVehSerie'], vehMotor:['mVehMotor'],
  vehColor:['mVehColor'], vehUso:['mVehUso'], vehAsientos:['mVehAsientos'], vehSumaAsegurada:['mVehSumaAsegurada'],
  endosoNumero:['mEndosoNumero'], endosoDescripcion:['mEndosoDescripcion'], notas:['mNotas'],
};
function resaltarCamposIA(prefill){
  if(!prefill) return 0;
  let n = 0;
  Object.entries(CAMPOS_IA).forEach(([k, ids])=>{
    const val = prefill[k];
    if(val===undefined || val===null || val==='' || val===false) return;
    ids.forEach(id=>{
      const el = document.getElementById(id); if(!el || !String(el.value||'').trim()) return;
      el.classList.add('campo-ia'); n++;
      const quitar = () => el.classList.remove('campo-ia');
      el.addEventListener('input', quitar, { once:true }); el.addEventListener('change', quitar, { once:true });
    });
  });
  return n;
}

// ---- Placa repetida: otra póliza vigente del mismo producto con la misma placa ----
function placasRepetidasVenta(data, idActual, renuevaVentaId){
  if(data.tipoVenta==='endoso' || !esProdVehicular(data.tipoProducto)) return [];
  const placaN = p => String(p||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const placasDe = v => (v.flota && Array.isArray(v.vehiculos) && v.vehiculos.length ? v.vehiculos.map(x=>x.placa) : [v.vehPlaca]).map(placaN).filter(Boolean);
  const mias = new Set(placasDe(data)); if(!mias.size) return [];
  const desde = data.vigenciaInicio || data.fechaVenta || todayISO();
  const out = [];
  state.ventas.forEach(v=>{
    if(v.id===idActual || (renuevaVentaId && v.id===renuevaVentaId) || !ventaActiva(v) || esEndoso(v)) return;
    if(v.tipoProducto!==data.tipoProducto || !v.vigenciaFin || v.vigenciaFin <= desde) return;
    placasDe(v).forEach(p=>{ if(mias.has(p)) out.push({ placa:p, venta:v }); });
  });
  return out;
}

// ---- Resumen antes de guardar una venta nueva ----
// Devuelve una promesa: true = confirmar y guardar, false = volver a editar. Mientras tanto el formulario queda
// escondido (no se borra), así que «Volver» lo deja exactamente como estaba.
function mostrarResumenVenta(data, avisos){
  return new Promise(resolve=>{
    const modal = document.querySelector('#crm-app .modal');
    if(!modal){ resolve(true); return; }
    const ocultos = Array.from(modal.children).map(el=>[el, el.style.display]);
    ocultos.forEach(([el])=>{ el.style.display = 'none'; });
    const cli = state.clientes.find(c=>c.id===data.clienteId) || {};
    const mon = data.moneda;
    let comAsesor = 0; try{ comAsesor = comisionAsesor(data) || 0; }catch(e){ comAsesor = 0; }
    const fila = (k, val) => val ? `<tr><td style="color:var(--muted);padding:5px 10px 5px 0;white-space:nowrap;">${k}</td><td style="padding:5px 0;font-weight:600;">${val}</td></tr>` : '';
    const placas = data.flota && Array.isArray(data.vehiculos) ? data.vehiculos.map(x=>x.placa).join(', ') : data.vehPlaca;
    const tipo = { nueva:'Nueva', renovacion:'Renovación', anulacion:'Anulación', endoso:'Endoso' }[data.tipoVenta] || data.tipoVenta;
    const div = document.createElement('div');
    div.id = 'mResumenVenta';
    div.innerHTML = `<h2>Revisa la venta antes de guardar</h2>
      <p class="modal-hint">Si algo no está bien, vuelve y corrígelo. Nada se guarda hasta que confirmes.</p>
      ${avisos.length ? `<div style="background:#FFF7E0;border:1px solid #E0B84C;padding:10px 14px;border-radius:8px;margin-bottom:12px;font-size:13px;">${avisos.map(a=>'⚠ '+escHTML(a)).join('<br>')}</div>` : ''}
      <div style="border:1px solid var(--border);border-radius:10px;padding:12px 16px;"><table style="font-size:13.5px;width:100%;">
        ${fila('Cliente', escHTML(cli.nombre||'—') + (cli.documento ? ` <span style="color:var(--muted);font-weight:400;">· ${escHTML(cli.documento)}</span>` : ''))}
        ${fila('Aseguradora', escHTML(data.aseguradora||''))}
        ${fila('Producto', escHTML(prodLabel(data.tipoProducto)) + ' · ' + escHTML(tipo))}
        ${fila('N° de póliza', escHTML(data.numeroPoliza||''))}
        ${fila(data.tipoVenta==='endoso' ? 'Rige desde' : 'Vigencia', data.tipoVenta==='endoso' ? fmtDate(data.vigenciaInicio) : `${fmtDate(data.vigenciaInicio)} al ${fmtDate(data.vigenciaFin)}`)}
        ${fila('Prima total', data.primaBruta ? fmtMonedaVal(data.primaBruta, mon) + (data.primaNeta ? ` <span style="color:var(--muted);font-weight:400;">· neta ${fmtMonedaVal(data.primaNeta, mon)}</span>` : '') : '')}
        ${esEjecutivaSesion() ? '' : fila('Comisión de la empresa', data.comisionTotal ? fmtMonedaVal(data.comisionTotal, mon) : '')}
        ${esEjecutivaSesion() ? '' : fila('Comisión del asesor', comAsesor ? fmtMonedaVal(comAsesor, mon) : '')}
        ${fila('Forma de pago', data.formaPago==='contado' ? 'Al contado' : `${data.cantidadCuotas||'?'} cuotas`)}
        ${fila(data.flota ? 'Placas' : 'Placa', escHTML(placas||''))}
        ${fila('Asegurados', Array.isArray(data.asegurados) && data.asegurados.length ? String(data.asegurados.length) : '')}
      </table></div>
      <div class="modal-actions"><button class="btn" id="mResumenVolver">← Volver a editar</button><button class="btn btn-primary" id="mResumenConfirmar">Confirmar y guardar</button></div>`;
    modal.appendChild(div);
    modal.scrollTop = 0;
    const cerrar = (ok) => { div.remove(); ocultos.forEach(([el, d])=>{ el.style.display = d; }); resolve(ok); };
    document.getElementById('mResumenVolver').onclick = () => cerrar(false);
    document.getElementById('mResumenConfirmar').onclick = () => cerrar(true);
  });
}
