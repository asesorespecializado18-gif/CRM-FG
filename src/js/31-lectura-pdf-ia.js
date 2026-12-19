// ================= LECTURA DE PÓLIZAS EN PDF CON IA =================
// Sube el PDF de la póliza y Claude devuelve los datos para llenar el formulario de venta.
// La clave de la API de Anthropic se guarda solo en este navegador (localStorage), nunca en la nube.
const IA_CLAVE_LS = 'fg_clave_claude';
const IA_MODELO = 'claude-opus-5-5';
const IA_SDK_URL = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@0.130.0/+esm';
function obtenerClaveIA(forzarNueva){
  let clave = '';
  try{ clave = forzarNueva ? '' : (localStorage.getItem(IA_CLAVE_LS)||''); }catch(e){}
  if(clave) return clave;
  clave = (prompt('Para leer pólizas con IA, pega tu clave de la API de Anthropic (empieza con "sk-ant-").\n\nCréala en console.anthropic.com → API Keys → "Create Key", en el workspace "Default". Queda guardada solo en este navegador.')||'').trim();
  if(!clave) return '';
  if(!clave.startsWith('sk-ant-')){ alert('La clave no parece válida: debe empezar con "sk-ant-".'); return ''; }
  try{ localStorage.setItem(IA_CLAVE_LS, clave); }catch(e){}
  return clave;
}
// Devuelve un mensaje en español si el error es por la clave; si no, ''.
function motivoErrorClaveIA(Anthropic, err){
  const msg = String((err && err.message) || '');
  if(/workspace/i.test(msg))
    return 'Esta clave de Anthropic no pertenece a un espacio de trabajo (workspace), así que no sirve para el CRM.\n\nCrea una nueva en console.anthropic.com → API Keys → "Create Key", eligiendo el workspace "Default", y pégala aquí.';
  if(err instanceof Anthropic.AuthenticationError || /invalid x-api-key|api key/i.test(msg))
    return 'La clave de Anthropic no fue aceptada (puede estar mal copiada o desactivada).\n\nCopia una clave activa desde console.anthropic.com → API Keys.';
  if(err instanceof Anthropic.PermissionDeniedError)
    return 'Esta clave de Anthropic no tiene permiso para leer pólizas.\n\nCrea una clave nueva en console.anthropic.com → API Keys, en el workspace "Default".';
  return '';
}
// Botón "Cambiar clave IA": muestra la clave guardada (oculta) y permite reemplazarla o borrarla.
function cambiarClaveIA(){
  let actual = '';
  try{ actual = localStorage.getItem(IA_CLAVE_LS)||''; }catch(e){}
  const estado = actual ? 'Clave guardada en este navegador: ' + actual.slice(0,10) + '…' + actual.slice(-4) : 'No hay ninguna clave guardada en este navegador.';
  const nueva = prompt(estado + '\n\nPega la nueva clave de Anthropic (empieza con "sk-ant-"). Créala en console.anthropic.com → API Keys, en el workspace "Default".\n\nDeja vacío y acepta para borrar la clave guardada.');
  if(nueva===null) return;
  const clave = nueva.trim();
  if(!clave){ try{ localStorage.removeItem(IA_CLAVE_LS); }catch(e){} alert('Clave de IA borrada de este navegador.'); return; }
  if(!clave.startsWith('sk-ant-')){ alert('La clave no parece válida: debe empezar con "sk-ant-".'); return; }
  try{ localStorage.setItem(IA_CLAVE_LS, clave); }catch(e){}
  alert('Clave de IA guardada.');
}
function leerArchivoBase64(file){
  return new Promise((ok, mal)=>{
    const r = new FileReader();
    r.onload = () => ok({ dataUrl: r.result, base64: String(r.result).split(',')[1] });
    r.onerror = () => mal(r.error);
    r.readAsDataURL(file);
  });
}
function esquemaPolizaIA(){
  const txt = { type:'string' };
  return {
    type:'object', additionalProperties:false,
    properties:{
      aseguradora: { type:'string', enum: (state.aseguradoras||[]).concat(['OTRA']) },
      aseguradoraTexto: txt,
      numeroPoliza: txt,
      producto: { type:'string', enum: todosLosProductos().map(p=>p.id) },
      esRenovacion: { type:'boolean' },
      tipoDocumento: { type:'string', enum:['poliza','renovacion','endoso'] },
      numeroEndoso: txt,
      descripcionEndoso: txt,
      contratanteNombre: txt,
      contratanteTipoDocumento: { type:'string', enum:['DNI','RUC','CE','PASAPORTE',''] },
      contratanteDocumento: txt,
      contratanteDireccion: txt,
      contratanteEmail: txt,
      contratanteCelular: txt,
      vigenciaInicio: txt, vigenciaFin: txt, fechaEmision: txt,
      moneda: { type:'string', enum:['PEN','USD'] },
      primaNeta: { type:'number' }, primaTotal: { type:'number' }, comisionCorredor: { type:'number' },
      formaPago: { type:'string', enum:['contado','cupones','debito_automatico'] },
      cuotas: { type:'array', items:{ type:'object', additionalProperties:false, properties:{ fecha: txt, monto: { type:'number' } }, required:['fecha','monto'] } },
      vehMarca: txt, vehModelo: txt, vehAnio: txt, vehPlaca: txt, vehMotor: txt, vehSerie: txt, vehColor: txt,
      vehUso: { type:'string', enum:['particular','comercial','taxi','carga',''] },
      vehSumaAsegurada: { type:'number' },
      observaciones: txt,
    },
    required:['aseguradora','aseguradoraTexto','numeroPoliza','producto','esRenovacion','tipoDocumento','numeroEndoso','descripcionEndoso','contratanteNombre','contratanteTipoDocumento','contratanteDocumento','contratanteDireccion','contratanteEmail','contratanteCelular','vigenciaInicio','vigenciaFin','fechaEmision','moneda','primaNeta','primaTotal','comisionCorredor','formaPago','cuotas','vehMarca','vehModelo','vehAnio','vehPlaca','vehMotor','vehSerie','vehColor','vehUso','vehSumaAsegurada','observaciones'],
  };
}
const IA_INSTRUCCIONES = `Eres asistente de una corredora de seguros en Perú. Lee la póliza (o endoso, certificado o renovación) adjunta y extrae sus datos para registrarla en el CRM.
- Fechas en formato AAAA-MM-DD. Si un dato no aparece, deja el texto vacío ("") o el número en 0; no inventes.
- aseguradora: elige el nombre exacto de la lista que corresponda a la compañía emisora (por ejemplo, Rímac Seguros y Reaseguros es "Rímac Seguros"; Quálitas es "Qualitas Perú"). Usa "OTRA" solo si no está; en aseguradoraTexto escribe el nombre tal como figura en el documento.
- producto: elige el id del ramo (seguros_vehiculares para autos, sctr_salud / sctr_pension, vida_ley, eps, salud, etc.).
- primaTotal es la prima total con IGV; primaNeta es la prima comercial o neta sin IGV; comisionCorredor es el monto de comisión del corredor si figura.
- formaPago: "contado" si es un solo pago; "cupones" si hay cuotas o cupones; "debito_automatico" si se carga a tarjeta o cuenta. En cuotas pon cada cuota con su fecha de vencimiento y monto; vacío si es al contado.
- esRenovacion: true si el documento dice que es una renovación.
- tipoDocumento: "endoso" si el documento es un endoso o suplemento de una póliza ya emitida (inclusión o exclusión de vehículos, trabajadores, asegurados o dependientes, cambio de suma asegurada, etc.); "renovacion" si es la renovación de una póliza; "poliza" si es una póliza nueva.
- En un endoso: numeroPoliza es el número de la póliza a la que pertenece; numeroEndoso es el número del endoso o suplemento; descripcionEndoso dice en una línea qué se incluye o excluye (por ejemplo "Inclusión de vehículo Toyota Hilux placa ABC123" o "Inclusión de 3 trabajadores"); vigenciaInicio es la fecha desde la que rige el endoso; primaTotal, primaNeta, comisionCorredor y cuotas son solo los del endoso, no los de toda la póliza. Si no es un endoso, deja numeroEndoso y descripcionEndoso vacíos.
- Datos del vehículo solo si es un seguro vehicular; vehAnio con 4 dígitos.
- observaciones: una línea con algo importante que el corredor deba revisar (deducibles altos, endosos a favor de un banco, datos ilegibles), o vacío.`;
async function leerPolizaConIA(file){
  if(!file) return null;
  if(file.type && file.type!=='application/pdf'){ alert('Elige un archivo PDF.'); return null; }
  if(file.size > 30*1024*1024){ alert('El PDF pesa más de 30 MB; la IA no puede leerlo. Prueba con una versión más liviana.'); return null; }
  const { dataUrl, base64 } = await leerArchivoBase64(file);
  const { default: Anthropic } = await import(IA_SDK_URL);
  let clave = obtenerClaveIA();
  if(!clave) return null;
  let resp;
  // Si la clave falla (no válida, sin permiso o sin espacio de trabajo), se borra y se pide otra una vez.
  for(let intento=0; ; intento++){
  const client = new Anthropic({ apiKey: clave, dangerouslyAllowBrowser: true });
  try{
    resp = await client.beta.messages.create({
      model: IA_MODELO,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type:'json_schema', schema: esquemaPolizaIA() } },
      system: IA_INSTRUCCIONES,
      messages: [{ role:'user', content: [
        { type:'document', source:{ type:'base64', media_type:'application/pdf', data: base64 } },
        { type:'text', text:'Extrae los datos de esta póliza.' },
      ]}],
    });
  }catch(err){
    console.error('Lectura IA', err);
    const motivo = motivoErrorClaveIA(Anthropic, err);
    if(motivo){
      try{ localStorage.removeItem(IA_CLAVE_LS); }catch(e){}
      const otra = intento===0 && confirm(motivo + '\n\n¿Quieres pegar otra clave ahora?');
      if(otra){ clave = obtenerClaveIA(true); if(clave) continue; }
      else if(intento===0) alert('La clave guardada se borró. La próxima vez que uses "Registrar desde PDF" te pediremos una nueva.');
      else alert(motivo);
    } else if(err instanceof Anthropic.RateLimitError){
      alert('La IA está ocupada en este momento. Espera un minuto y vuelve a intentarlo.');
    } else if(err instanceof Anthropic.BadRequestError){
      alert('La IA no pudo procesar este PDF: ' + (err.message||''));
    } else {
      alert('No se pudo conectar con la IA. Revisa tu internet y vuelve a intentarlo.');
    }
    return null;
  }
  break;
  }
  if(resp.stop_reason==='refusal'){ alert('La IA no pudo leer este documento. Regístralo a mano.'); return null; }
  if(resp.stop_reason==='max_tokens'){ alert('La póliza es muy extensa y la lectura quedó incompleta. Regístrala a mano.'); return null; }
  const bloque = resp.content.find(b=>b.type==='text');
  let datos;
  try{ datos = JSON.parse(bloque ? bloque.text : ''); }catch(e){ alert('La IA devolvió una respuesta que no se pudo leer. Vuelve a intentarlo.'); return null; }
  return { datos, archivo: { name: file.name, dataUrl } };
}
const fechaISOValida = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s||'')) ? s : '';
// Convierte lo leído por la IA en un cliente (lo crea si no existe) y en los datos iniciales de la venta.
function prefillDesdeLecturaIA(d){
  const norm = s => String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
  const doc = String(d.contratanteDocumento||'').replace(/\D/g,'');
  let cli = (doc && state.clientes.find(c=> String(c.documento||'').replace(/\D/g,'')===doc))
         || (d.contratanteNombre && state.clientes.find(c=> norm(c.nombre)===norm(d.contratanteNombre)))
         // mismo nombre en otro orden (las pólizas ponen nombres y luego apellidos; el CRM suele tener apellidos primero)
         || (d.contratanteNombre && state.clientes.find(c=> norm(c.nombre).split(' ').sort().join(' ')===norm(d.contratanteNombre).split(' ').sort().join(' ')));
  // Cliente que no está en el CRM: NO se crea solo. Se propone en la ficha "Nuevo cliente" del formulario
  // para que lo revisen y lo guarden con las validaciones de siempre (si cancelan la venta, no queda nada creado).
  let clientePropuesto = null;
  if(!cli && d.contratanteNombre){
    const tipoIA = d.contratanteTipoDocumento==='PASAPORTE' ? 'CE' : d.contratanteTipoDocumento;
    const docCrudo = normDocumento(d.contratanteDocumento);
    clientePropuesto = { nombre: d.contratanteNombre.trim(), tipoDocumento: tipoIA || (doc.length===11 ? 'RUC' : 'DNI'),
      documento: (tipoIA==='CE') ? docCrudo : doc, direccion: (d.contratanteDireccion||'').trim(), celular: (d.contratanteCelular||'').trim(), email: (d.contratanteEmail||'').trim() };
  } else if(cli){
    // completa solo los datos de contacto que falten
    if(!cli.documento && doc) cli.documento = doc;
    if(!cli.direccion && d.contratanteDireccion) cli.direccion = d.contratanteDireccion;
    if(!cli.email && d.contratanteEmail) cli.email = d.contratanteEmail;
    if(!cli.celular1 && d.contratanteCelular) cli.celular1 = d.contratanteCelular;
  }
  const numPol = String(d.numeroPoliza||'').trim();
  const previa = polizaPorNumero(numPol);
  const p = Object.assign({
    clienteId: cli ? cli.id : '',
    numeroPoliza: numPol, tipoProducto: d.producto,
    tipoVenta: (d.esRenovacion || previa) ? 'renovacion' : 'nueva',
    vigenciaFin: fechaISOValida(d.vigenciaFin) || addYears(fechaISOValida(d.vigenciaInicio) || todayISO(), 1),
  }, camposPolizaIA(d));
  save(); // guarda el cliente nuevo y las listas de aseguradoras, marcas y modelos que se hayan agregado
  return { prefill: p, cliente: cli, clientePropuesto, previa };
}
const normTextoIA = s => String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
// La póliza (no un endoso) con ese número; si hay varias, la de vigencia más reciente.
function polizaPorNumero(numPol){
  if(!numPol) return null;
  return state.ventas.filter(v=> ventaActiva(v) && !esEndoso(v) && v.numeroPoliza && normTextoIA(v.numeroPoliza)===normTextoIA(numPol))
    .sort((a,b)=> (b.vigenciaInicio||b.fechaVenta||'').localeCompare(a.vigenciaInicio||a.fechaVenta||''))[0] || null;
}
// Datos de la lectura que valen igual para una póliza, una renovación o un endoso: compañía, fechas, prima, cuotas, vehículo y notas.
function camposPolizaIA(d){
  const norm = normTextoIA;
  let aseguradora = d.aseguradora!=='OTRA' ? d.aseguradora : (d.aseguradoraTexto||'').trim();
  if(aseguradora && !(state.aseguradoras||[]).includes(aseguradora)){ state.aseguradoras = (state.aseguradoras||[]).concat([aseguradora]); }
  const cuotas = (d.cuotas||[]).filter(q=> fechaISOValida(q.fecha)).map(q=>({ fecha: q.fecha, monto: Number(q.monto)||0, pagada:false }));
  const formaPago = cuotas.length>1 && d.formaPago==='contado' ? 'cupones' : d.formaPago;
  const p = {
    aseguradora,
    fechaVenta: fechaISOValida(d.fechaEmision) || todayISO(),
    vigenciaInicio: fechaISOValida(d.vigenciaInicio) || todayISO(),
    moneda: d.moneda==='USD' ? 'USD' : 'PEN',
    formaPago,
  };
  if(d.primaTotal>0) p.primaBruta = Math.round(d.primaTotal*100)/100;
  if(d.primaTotal>0 && d.comisionCorredor>0) p.porcentajeComisionAseguradora = Math.round(d.comisionCorredor / calcPrimaNeta(d.primaTotal) * 10000)/100;
  if(formaPago!=='contado' && cuotas.length){
    p.cantidadCuotas = cuotas.length; p.cronogramaCuotas = cuotas;
    const prox = cuotas.find(q=> q.fecha >= todayISO()); p.proximaCuotaFecha = prox ? prox.fecha : cuotas[cuotas.length-1].fecha;
  }
  if(d.producto==='seguros_vehiculares'){
    // marca y modelo son listas en el formulario: se usa la opción existente o se agrega la nueva
    let marca = '', modelo = '';
    if(d.vehMarca){
      marca = (state.marcasVehiculo||[]).find(m=> norm(m)===norm(d.vehMarca)) || d.vehMarca.trim().toUpperCase();
      if(!(state.marcasVehiculo||[]).includes(marca)) state.marcasVehiculo = (state.marcasVehiculo||[]).concat([marca]);
      if(d.vehModelo){
        const lista = (state.modelosPorMarca||{})[marca] || [];
        modelo = lista.find(m=> norm(m)===norm(d.vehModelo)) || d.vehModelo.trim();
        if(!lista.includes(modelo)){ state.modelosPorMarca = state.modelosPorMarca||{}; state.modelosPorMarca[marca] = lista.concat([modelo]); }
      }
    }
    Object.assign(p, { vehMarca: marca, vehModelo: modelo, vehAnio: String(d.vehAnio||'').slice(0,4), vehPlaca: (d.vehPlaca||'').toUpperCase().replace(/[\s-]/g,''),
      vehMotor: d.vehMotor||'', vehSerie: d.vehSerie||'', vehColor: d.vehColor||'' });
    if(d.vehUso) p.vehUso = d.vehUso;
    if(d.vehSumaAsegurada>0) p.vehSumaAsegurada = d.vehSumaAsegurada;
  }
  if(d.observaciones) p.notas = `Revisar (lectura IA): ${d.observaciones}`;
  return p;
}
// Lo que una renovación o un endoso hereda de su póliza: cliente, asesor, compañía, producto y reglas de comisión.
function datosHeredadosDePoliza(pol){
  const p = {};
  ['clienteId','asesorId','canalVenta','aseguradora','numeroPoliza','tipoProducto','moneda','modoComisionAseguradora','porcentajeComisionAseguradora','porcentajeFG','tipoComisionAsesor','valorComisionAsesor']
    .forEach(k=>{ if(pol[k]!==undefined && pol[k]!==null) p[k] = pol[k]; });
  return p;
}
const CAMPOS_VEHICULO = ['vehMarca','vehModelo','vehAnio','vehPlaca','vehMotor','vehSerie','vehColor','vehUso','vehAsientos','vehSumaAsegurada','vehEndosado','vehEntidadEndosataria','vehOtraEntidad','vehGPS'];
// Arma el formulario de una renovación o un endoso de la póliza base con lo leído del PDF.
function prefillDesdeBase(d, base){
  const pol = state.ventas.find(v=> v.id===base.ventaId);
  if(!pol) return null;
  const ia = camposPolizaIA(d);
  const p = Object.assign(datosHeredadosDePoliza(pol), ia);
  if(!ia.aseguradora) p.aseguradora = pol.aseguradora;
  if(String(d.numeroPoliza||'').trim()) p.numeroPoliza = String(d.numeroPoliza).trim();
  const tieneVehiculoIA = !!(ia.vehPlaca || ia.vehMarca);
  const avisos = [];
  const cliPol = state.clientes.find(c=> c.id===pol.clienteId);
  const docIA = String(d.contratanteDocumento||'').replace(/\D/g,''), docCli = String((cliPol||{}).documento||'').replace(/\D/g,'');
  if(docIA && docCli && docIA!==docCli) avisos.push(`Ojo: el PDF es de otro contratante (documento ${docIA}) y la póliza es de ${cliPol.nombre}.`);
  let extra;
  if(base.modo==='renovacion'){
    p.tipoVenta = 'renovacion';
    p.vigenciaFin = fechaISOValida(d.vigenciaFin) || addYears(p.vigenciaInicio, 1);
    if(!tieneVehiculoIA) CAMPOS_VEHICULO.forEach(k=>{ if(pol[k]!==undefined) p[k] = pol[k]; });
    extra = { renuevaVentaId: pol.id, primaAnteriorRenovacion: Number(pol.primaBruta)||0, primaAnteriorRenovacionMoneda: pol.moneda, oficina: pol.oficina };
    if(pol.primaBruta && p.primaBruta) avisos.push(`Prima anterior: ${pol.moneda==='USD'?'US$':'S/'} ${Number(pol.primaBruta).toFixed(2)}.`);
  } else {
    p.tipoVenta = 'endoso';
    p.vigenciaFin = '';
    p.endosoNumero = String(d.numeroEndoso||'').trim();
    p.endosoDescripcion = String(d.descripcionEndoso||'').trim();
    extra = { endosoDeVentaId: pol.id, oficina: pol.oficina };
  }
  save(); // guarda aseguradoras, marcas y modelos nuevos
  return { prefill: p, extra, avisos, poliza: pol };
}
function abrirEndosoManual(ventaId){
  const pol = state.ventas.find(v=> v.id===ventaId);
  if(!pol) return;
  const p = Object.assign(datosHeredadosDePoliza(pol), { tipoVenta:'endoso', fechaVenta: todayISO(), vigenciaInicio: todayISO(), vigenciaFin:'', formaPago:'contado', primaBruta:'', comisionTotal:'', endosoNumero:'', endosoDescripcion:'' });
  editing = { type:'venta', id:null, prefill: p, base: { modo:'endoso', ventaId }, extra: { endosoDeVentaId: pol.id, oficina: pol.oficina } };
  render();
}
// Lee el PDF y abre el formulario de venta ya llenado para revisarlo y guardar.
async function registrarVentaDesdePDF(file, boton, base){
  const textoBoton = boton ? boton.textContent : '';
  if(boton){ boton.disabled = true; boton.textContent = '⏳ Leyendo el PDF…'; }
  try{
    const lectura = await leerPolizaConIA(file);
    if(!lectura) return;
    // Sin póliza base: si el PDF es un endoso o renovación de una póliza que ya está en el CRM, se liga a ella.
    if(!base){
      const pol = polizaPorNumero(String(lectura.datos.numeroPoliza||'').trim());
      if(pol && lectura.datos.tipoDocumento==='endoso') base = { modo:'endoso', ventaId: pol.id };
      else if(pol && (lectura.datos.tipoDocumento==='renovacion' || lectura.datos.esRenovacion) && (lectura.datos.vigenciaInicio||'') > (pol.vigenciaInicio||'')) base = { modo:'renovacion', ventaId: pol.id };
    }
    if(base){
      const rb = prefillDesdeBase(lectura.datos, base);
      if(rb){
        const tipo = base.modo==='endoso' ? `Endoso de la póliza ${rb.poliza.numeroPoliza||folioV(rb.poliza.folio)}` : `Renovación de la póliza ${rb.poliza.numeroPoliza||folioV(rb.poliza.folio)} (${folioV(rb.poliza.folio)})`;
        editing = { type:'venta', id:null, prefill: rb.prefill, base, extra: rb.extra, pdfLeido: lectura.archivo, avisoIA: [tipo + '.'].concat(rb.avisos).join(' ') };
        render();
        return;
      }
    }
    const r = prefillDesdeLecturaIA(lectura.datos);
    const avisos = [];
    if(r.clientePropuesto) avisos.push(`El cliente "${r.clientePropuesto.nombre}" no está en el CRM: revisa sus datos en "Nuevo cliente" (pestaña Datos personales) y guárdalo.`);
    if(r.previa) avisos.push(`Ya existe la póliza ${r.prefill.numeroPoliza} (${folioV(r.previa.folio)}); se marcó como renovación.`);
    if(!r.cliente && !r.clientePropuesto) avisos.push('No se encontró el nombre del contratante; elige el cliente a mano.');
    editing = { type:'venta', id:null, prefill: r.prefill, pdfLeido: lectura.archivo, avisoIA: avisos.join(' '), clienteIA: r.clientePropuesto || undefined };
    render();
  } finally {
    if(boton && document.body.contains(boton)){ boton.disabled = false; boton.textContent = textoBoton; }
  }
}
function elegirPDFYRegistrar(boton, base){
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'application/pdf';
  input.onchange = () => { if(input.files[0]) registrarVentaDesdePDF(input.files[0], boton, base); };
  input.click();
}
