function modalCliente(){
  const c = editing.id ? state.clientes.find(c=>c.id===editing.id) : { nombre:'', tipoDocumento:'DNI', documento:'', direccion:'', ciudad:'', celular1:'', celular2:'', email:'', email2:'', personaContacto:'', fechaNacimiento:'', estadoContacto:'nuevo', origenProspecto:'', proximoContactoFecha:'', asesorAsignado: esAsesorSesion()?sesionEfectiva().asesorId:'', etiquetas:[], datosAdicionales:'' };
  const empresa = esClienteEmpresa(c);
  const alta = editing.id ? altaCliente(c) : null;
  const opt = (lista, sel) => lista.map(o=>`<option value="${escHTML(o.id)}" ${sel===o.id?'selected':''}>${escHTML(o.label)}</option>`).join('');
  return `<div class="modal-backdrop"><div class="modal">
    <h2>${editing.id?'Editar cliente':'Registrar cliente'}</h2>
    <p class="modal-hint">Datos del contratante / asegurado. Los datos de producto, póliza y vehículo se registran en Venta de Seguros.</p>
    ${editing.id ? `<p class="modal-hint" style="margin-top:-6px;">🗓 ${alta ? `Cliente registrado el ${fmtFechaHora(alta.fecha)}${alta.por ? ' por ' + escHTML(alta.por) : ''}${alta.aprox ? ' (según el historial de cambios)' : ''}.` : 'Fecha de alta: sin dato (cliente registrado antes de que el CRM la guardara).'}</p>` : ''}
    <div id="mValidationError" style="display:none;color:var(--danger);font-size:13px;font-weight:600;margin:4px 0 10px;"></div>
    <div class="field"><label>Nombre / Razón social *</label><input type="text" id="mNombre" style="width:100%;" value="${escHTML(c.nombre||'')}"></div>
    <div class="field-row">
      <div class="field" style="max-width:140px;"><label>Tipo de documento</label><select id="mTipoDocumento" style="width:100%;">
        <option value="DNI" ${(c.tipoDocumento||'DNI')==='DNI'?'selected':''}>DNI</option>
        <option value="RUC" ${c.tipoDocumento==='RUC'?'selected':''}>RUC</option>
        <option value="CE" ${c.tipoDocumento==='CE'?'selected':''}>Carnet de Extranjería</option>
        <option value="PASAPORTE" ${c.tipoDocumento==='PASAPORTE'?'selected':''}>Pasaporte</option>
        ${c.tipoDocumento && !['DNI','RUC','CE','PASAPORTE'].includes(c.tipoDocumento) ? `<option value="${escHTML(c.tipoDocumento)}" selected>${escHTML(c.tipoDocumento)} (dato guardado)</option>` : ''}
      </select></div>
      <div class="field" style="flex:1;"><label>N° de documento *</label><input type="text" id="mDocumento" style="width:100%;" value="${escHTML(c.documento||'')}" placeholder="Obligatorio"></div>
    </div>
    <div id="mBloqueEmpresa" style="${empresa?'':'display:none;'}">
      <div class="field-row">
        <div class="field"><label>Representante legal</label><input type="text" id="mRepresentanteLegal" style="width:100%;" value="${escHTML(c.representanteLegal||'')}"></div>
        <div class="field"><label>Cargo</label><input type="text" id="mRepresentanteCargo" style="width:100%;" value="${escHTML(c.representanteCargo||'')}" placeholder="Ej. Gerente general"></div>
      </div>
      <div class="field"><label>Giro del negocio</label><input type="text" id="mGiro" style="width:100%;" value="${escHTML(c.giro||'')}" placeholder="Ej. transporte de carga"></div>
    </div>
    <div class="field" id="mBloqueNacimiento" style="${empresa?'display:none;':''}"><label>Fecha de nacimiento</label><input type="date" id="mFechaNacimiento" style="width:100%;" value="${escHTML(c.fechaNacimiento||'')}"></div>
    <div class="field-row">
      <div class="field"><label>Celular 1</label><input type="text" id="mCelular1" style="width:100%;" value="${escHTML(c.celular1||c.telefono||'')}"></div>
      <div class="field"><label>Celular 2</label><input type="text" id="mCelular2" style="width:100%;" value="${escHTML(c.celular2||'')}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Correo 1</label><input type="text" id="mEmail" style="width:100%;" value="${escHTML(c.email||'')}"></div>
      <div class="field"><label>Correo 2</label><input type="text" id="mEmail2" style="width:100%;" value="${escHTML(c.email2||'')}"></div>
    </div>
    <div class="field"><label>Canal preferido para contactarlo</label><select id="mCanalPreferido" style="width:100%;"><option value="">Sin indicar</option>${opt(CANALES_CONTACTO, c.canalPreferido||'')}</select></div>
    <div class="field"><label>Persona de contacto</label><input type="text" id="mPersonaContacto" style="width:100%;" value="${escHTML(c.personaContacto||'')}" placeholder="Nombre y cargo del contacto (si no es el mismo cliente)"></div>
    <div class="field"><label>Dirección / domicilio</label><input type="text" id="mDireccion" style="width:100%;" value="${escHTML(c.direccion||'')}"></div>
    <div class="field-row">
      <div class="field"><label>Departamento</label><select id="mDepartamento" style="width:100%;" data-inicial="${escHTML(c.departamento||'')}"><option value="">Seleccionar…</option>${Object.keys(UBIGEO_PERU).map(d=>`<option value="${escHTML(d)}" ${c.departamento===d?'selected':''}>${escHTML(d)}</option>`).join('')}</select></div>
      <div class="field"><label>Provincia</label><select id="mProvincia" style="width:100%;" data-inicial="${escHTML(c.provincia||'')}"><option value="">—</option></select></div>
      <div class="field"><label>Distrito</label><select id="mDistrito" style="width:100%;" data-inicial="${escHTML(c.distrito||'')}"><option value="">—</option></select></div>
    </div>
    ${c.ciudad && !c.departamento ? `<p class="modal-hint" style="margin-top:-6px;">Ciudad registrada antes: <b>${escHTML(c.ciudad)}</b>. Se mantiene si no eliges un departamento.</p>` : ''}

    <div class="divider"></div>
    <div class="panel-title" style="margin-top:0;">Protección de datos personales (Ley 29733)</div>
    <label style="display:flex;align-items:flex-start;gap:8px;font-weight:400;font-size:13px;line-height:1.4;"><input type="checkbox" id="mConsentimiento" style="margin-top:3px;" ${c.consentimientoDatos?'checked':''}> <span>${TEXTO_CONSENTIMIENTO_29733}</span></label>
    <div class="field" id="mConsentimientoMedioBox" style="margin-top:8px;${c.consentimientoDatos?'':'display:none;'}"><label>¿Cómo dio su autorización?</label><select id="mConsentimientoMedio" style="width:100%;"><option value="">Sin indicar</option>${opt(MEDIOS_CONSENTIMIENTO, c.consentimientoMedio||'')}</select></div>
    ${c.consentimientoFecha ? `<p class="modal-hint">${c.consentimientoDatos ? 'Autorización registrada' : 'Autorización retirada'} el ${fmtFechaHora(c.consentimientoFecha)}${c.consentimientoPor ? ' por ' + escHTML(c.consentimientoPor) : ''}.</p>` : ''}

    <div class="divider"></div>
    <details id="mSeguimientoBox" style="margin-bottom:12px;" ${editing.id?'open':''}>
      <summary class="panel-title" style="margin-top:0;cursor:pointer;">Seguimiento de venta</summary>
      <div class="field"><label>Estado de contacto</label><select id="mEstadoContacto" style="width:100%;">${ESTADOS_CONTACTO.map(e=>`<option value="${escHTML(e.id)}" ${(c.estadoContacto||'nuevo')===e.id?'selected':''}>${e.label}</option>`).join('')}</select></div>
      <div class="field"><label>Origen del prospecto</label><select id="mOrigenProspecto" style="width:100%;">${ORIGENES_PROSPECTO.map(o=>`<option value="${o.id}" ${(c.origenProspecto||'')===o.id?'selected':''}>${o.label}</option>`).join('')}</select></div>
      <div class="field"><label>Próximo contacto (opcional)</label><input type="date" id="mProximoContacto" style="width:100%;" value="${escHTML(c.proximoContactoFecha||'')}"></div>
    </details>
    ${esAsesorSesion() ? '' : `<div class="field"><label>Asesor asignado (dueño de esta cartera)</label><select id="mAsesorAsignado" style="width:100%;"><option value="">Tu cartera (Administrador)</option>${state.asesores.map(a=>`<option value="${escHTML(a.id)}" ${(c.asesorAsignado||'')===a.id?'selected':''}>${a.nombre}</option>`).join('')}</select></div>`}
    <div class="field"><label>Etiquetas</label><div style="display:flex;gap:10px;flex-wrap:wrap;">${ETIQUETAS_CLIENTE.map(t=>`<label style="display:flex;align-items:center;gap:5px;font-weight:400;font-size:13px;"><input type="checkbox" class="mEtiqueta" value="${t.id}" ${(c.etiquetas||[]).includes(t.id)?'checked':''}> ${t.label}</label>`).join('')}</div></div>
    <div class="field"><label>Observaciones (OBS)</label><textarea id="mDatosAdicionales" style="width:100%;min-height:60px;" placeholder="Cualquier otra información relevante del cliente">${escHTML(c.datosAdicionales)}</textarea></div>

    <div class="modal-actions">${editing.id && !esEjecutivaSesion() ? `<button class="btn btn-danger-ghost" id="mDelete">Eliminar cliente</button>` : ''}<button class="btn" id="mCancel">Cancelar</button><button class="btn btn-primary" id="mSave">Guardar</button></div>
  </div></div>`;
}

function modalMetas(){
  return `<div class="modal-backdrop"><div class="modal">
    <h2>Metas mensuales de colocación</h2>
    <p class="modal-hint">Número de ventas esperadas por mes. Se compara contra el mes en curso.</p>
    <div class="field"><label>Meta general de la empresa</label><input type="number" id="mMetaGeneral" style="width:100%;" value="${metaGeneral()}"></div>
    <div class="divider"></div>
    ${state.asesores.length===0 ? `<div class="hint">Aún no registras asesores.</div>` : state.asesores.map(a=>`
      <div class="field field-row" style="align-items:center;">
        <label style="margin-bottom:0;">${a.nombre}</label>
        <input type="number" data-meta-asesor="${a.id}" value="${metaAsesor(a.id)}">
      </div>`).join('')}
    <div class="modal-actions">
      <button class="btn" id="mCancel">Cancelar</button>
      <button class="btn btn-primary" id="mSave">Guardar</button>
    </div>
  </div></div>`;
}

