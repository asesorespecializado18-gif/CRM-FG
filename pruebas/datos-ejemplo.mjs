// Datos de ejemplo (inventados) con las formas de registro que existen en el CRM: clientes antiguos con pocos campos,
// ventas en soles y dólares, con cuotas, flota, endoso, anulada, servicio con comisión fija y pagos de comisión.
const hoy = new Date();
const iso = d => d.toISOString().slice(0, 10);
const dias = n => iso(new Date(hoy.getTime() + n * 86400000));

export function datosEjemplo(){
  return {
    asesores: [ { id:'a1', nombre:'Asesora Uno', activo:true }, { id:'a2', nombre:'Asesor Dos', activo:true } ],
    clientes: [
      { id:'c1', nombre:'Empresa Ejemplo SAC', tipoDocumento:'RUC', documento:'20481234567', direccion:'Av. Siempre Viva 123', ciudad:'Lima', celular1:'987654321', celular2:'', email:'ventas@ejemplo.pe', email2:'', personaContacto:'Ana - Gerente', fechaNacimiento:'', estadoContacto:'cliente', origenProspecto:'', proximoContactoFecha:'', asesorAsignado:'a1', etiquetas:['vip'], datosAdicionales:'Con "comillas" y <signos>' },
      { id:'c2', nombre:'Cliente Antiguo', documento:'45678912', direccion:'', ciudad:'', celular1:'', celular2:'', email:'', personaContacto:'' },
      { id:'c3', nombre:'José "Pepe" Prueba', tipoDocumento:'DNI', documento:'41234567', telefono:'999 888 777', ciudad:'Chimbote', estadoContacto:'nuevo', etiquetas:[] },
      { id:'c4', nombre:'Transportes Ejemplo EIRL', tipoDocumento:'RUC', documento:'20123456789', ciudad:'Trujillo', celular1:'944555666', email:'flota@ejemplo.pe', estadoContacto:'cliente', etiquetas:[] },
    ],
    ventas: [
      { id:'v1', folio:1, clienteId:'c1', asesorId:'a1', tipoProducto:'seguros_vehiculares', aseguradora:'Rímac Seguros', numeroPoliza:'POL-001', canalVenta:'directo', tipoVenta:'nueva',
        moneda:'PEN', primaBruta:1215.4, primaNeta:1000, porcentajeComisionAseguradora:15, comisionTotal:150, modoComisionAseguradora:'porcentaje', porcentajeFG:70,
        tipoComisionAsesor:'porcentaje', valorComisionAsesor:40, estadoVenta:'emitida', estadoComision:'pendiente', fechaPagoComision:'',
        fechaVenta: dias(-340), vigenciaInicio: dias(-340), vigenciaFin: dias(25), formaPago:'contado', cantidadCuotas:null, cronogramaCuotas:[], proximaCuotaFecha:'', cuotasAlDia:true,
        vehMarca:'Toyota', vehModelo:'Yaris', vehAnio:'2020', vehPlaca:'ABC123', vehSumaAsegurada:15000, beneficios:[], notas:'' },
      { id:'v2', folio:2, clienteId:'c4', asesorId:'a2', tipoProducto:'seguros_vehiculares', aseguradora:'Pacífico Seguros', numeroPoliza:'POL-002', canalVenta:'directo', tipoVenta:'nueva',
        moneda:'USD', primaBruta:2431, primaNeta:2000, porcentajeComisionAseguradora:12, comisionTotal:240, modoComisionAseguradora:'porcentaje', porcentajeFG:70,
        tipoComisionAsesor:'fijo', valorComisionAsesor:50, estadoVenta:'emitida', estadoComision:'pagada', fechaPagoComision: dias(-30),
        fechaVenta: dias(-60), vigenciaInicio: dias(-60), vigenciaFin: dias(305), formaPago:'cupones', cantidadCuotas:4,
        cronogramaCuotas:[ { n:1, fecha: dias(-60), monto:607.75, pagada:true }, { n:2, fecha: dias(30), monto:607.75, pagada:false } ], proximaCuotaFecha: dias(30), cuotasAlDia:true,
        flota:true, vehiculos:[ { placa:'XYZ111', marca:'Volvo', modelo:'FH', anio:'2019', serie:'S1', uso:'carga', suma:80000 }, { placa:'XYZ222', marca:'Volvo', modelo:'FH', anio:'2021', serie:'S2', uso:'carga', suma:90000 } ],
        vehPlaca:'XYZ111', vehMarca:'Volvo', vehModelo:'FH', vehAnio:'2019', vehSumaAsegurada:170000, beneficios:[], notas:'',
        pagosComision:[ { id:'p1', fecha: dias(-40), monto:120, moneda:'USD', reporte:'Alta', nota:'' } ], estadoCobroFG:'cobrado', fechaCobroFG: dias(-40) },
      { id:'v3', folio:3, clienteId:'c4', asesorId:'a2', tipoProducto:'seguros_vehiculares', aseguradora:'Pacífico Seguros', numeroPoliza:'POL-002', tipoVenta:'endoso', endosoNumero:'E-1', endosoDescripcion:'Inclusión de unidad',
        moneda:'USD', primaBruta:121.54, primaNeta:100, porcentajeComisionAseguradora:12, comisionTotal:12, porcentajeFG:70, tipoComisionAsesor:'porcentaje', valorComisionAsesor:30,
        estadoVenta:'emitida', fechaVenta: dias(-20), vigenciaInicio: dias(-20), vigenciaFin:'', formaPago:'contado', cronogramaCuotas:[], beneficios:[] },
      { id:'v4', folio:4, clienteId:'c2', asesorId:'a1', tipoProducto:'soat', aseguradora:'La Positiva', numeroPoliza:'SOAT-9', tipoVenta:'nueva', moneda:'PEN', primaBruta:120, primaNeta:98.73,
        porcentajeComisionAseguradora:10, comisionTotal:9.87, porcentajeFG:70, tipoComisionAsesor:'porcentaje', valorComisionAsesor:50,
        estadoVenta:'anulada', motivoAnulacion:'otro', otroMotivoAnulacion:'Error', fechaAnulacion: dias(-5), fechaVenta: dias(-10), vigenciaInicio: dias(-10), vigenciaFin: dias(355), formaPago:'contado', cronogramaCuotas:[], beneficios:[] },
      { id:'v5', folio:5, clienteId:'c3', asesorId:null, tipoProducto:'vida_ley', aseguradora:'Mapfre Perú Vida', numeroPoliza:'VL-5', tipoVenta:'nueva', moneda:'PEN', primaBruta:500, primaNeta:411.39,
        modoComisionAseguradora:'fijo', comisionTotal:80, porcentajeFG:70, tipoComisionAsesor:'porcentaje', valorComisionAsesor:0,
        estadoVenta:'emitida', fechaVenta: dias(-100), vigenciaInicio: dias(-100), vigenciaFin: dias(265), formaPago:'contado', cronogramaCuotas:[], beneficios:[] },
    ],
    siniestros: [], folioVenta: 5, folioSiniestro: 0, tipoCambio: 3.75,
    auditoria: [ { id:'au1', fecha:'2025-03-02T15:00:00.000Z', autor:'Administrador', rol:'admin', accion:'crear', entidad:'cliente', entidadId:'c4', descripcion:'Cliente: Transportes Ejemplo EIRL' } ],
  };
}
