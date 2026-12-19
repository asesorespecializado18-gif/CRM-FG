// ---------------- catálogos ----------------
const GOOGLE_CLIENT_ID = '1088791422687-j8ho3uu4ntc0mqu6qdi62jk8bkao6sdd.apps.googleusercontent.com';
const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const PRODUCTOS = [
  { id:'seguros_vehiculares', label:'Seguros Vehiculares', categoria:'seguro' },
  { id:'soat', label:'SOAT', categoria:'seguro' },
  { id:'sctr_pension', label:'SCTR Pensión', categoria:'seguro' },
  { id:'sctr_salud', label:'SCTR Salud', categoria:'seguro' },
  { id:'vida_ley', label:'Vida Ley', categoria:'seguro' },
  { id:'salud', label:'Salud', categoria:'seguro' },
  { id:'eps', label:'EPS', categoria:'seguro' },
  { id:'seguro_domicilio', label:'Seguro de Domicilio', categoria:'seguro' },
  { id:'trec', label:'TREC', categoria:'seguro' },
  { id:'car', label:'CAR', categoria:'seguro' },
  { id:'desgravamen', label:'Desgravamen', categoria:'seguro' },
  { id:'responsabilidad_civil', label:'Responsabilidad Civil', categoria:'seguro' },
  { id:'multiriesgo', label:'Multiriesgo', categoria:'seguro' },
  { id:'cartas_fianza', label:'Cartas Fianza', categoria:'seguro' },
  { id:'cauciones', label:'Cauciones', categoria:'seguro' },
  { id:'seguro_carga', label:'Seguro de Carga', categoria:'seguro' },
  { id:'seguro_transporte', label:'Seguro de Transporte', categoria:'seguro' },
  { id:'seguro_oncologico', label:'Seguro Oncológico', categoria:'seguro', grupo:'oncologico' },
  { id:'seguro_oncologico_plus', label:'Seguro Oncológico Plus', categoria:'seguro', grupo:'oncologico' },
  { id:'asesoria_contable', label:'Asesoría Contable', categoria:'seguro', grupo:'asesoria' },
  { id:'asesoria_cartas_fianza', label:'Asesoría Cartas Fianza', categoria:'seguro', grupo:'asesoria' },
  { id:'consultoria_general', label:'Consultoría General', categoria:'seguro', grupo:'asesoria' },
];
const todosLosProductos = () => PRODUCTOS.concat(state.productosPersonalizados||[]);
const prodInfo = id => todosLosProductos().find(r=>r.id===id) || { id, label:id||'—', categoria:'seguro' };
const prodLabel = id => prodInfo(id).label;
const esSeguro = tipoProducto => prodInfo(tipoProducto).categoria === 'seguro';
const FACTOR_PRIMA_NETA = 1.2154;
function calcPrimaNeta(primaBruta){ return (Number(primaBruta)||0) / FACTOR_PRIMA_NETA; }

const ASEGURADORAS_DEFAULT = [
  'Oncosalud','Auna Salud',
  'Rímac Seguros','Pacífico Seguros','Pacífico Vida','Mapfre Perú','Mapfre Perú Vida',
  'La Positiva','La Positiva Vida','Interseguro','Chubb Perú','HDI Seguros','Insur',
  'Protecta Security','Ohio National Vida','Secrex','Coface Perú','Crecer Seguros',
  'Cardif (BNP Paribas Cardif Perú)','Qualitas Perú','Liberty Seguros','Avla Perú',
  'Rigel','Vida Cámara','Sura Perú','Pacífico EPS','Rímac EPS','Mapfre EPS','Sanitas Perú EPS',
];

const MARCAS_VEHICULO_DEFAULT = [
  'Audi', 'BAIC', 'BMW', 'Brilliance', 'BYD', 'Changan', 'Chery', 'Chevrolet', 'Citroën', 'Daihatsu', 'DFSK',
  'Dodge', 'Dongfeng', 'DS Automobiles', 'FAW', 'Fiat', 'Ford', 'Foton', 'Fuso', 'Geely', 'Great Wall', 'Haval',
  'Honda', 'Hyundai', 'Isuzu', 'JAC', 'Jaguar', 'Jeep', 'Jetour', 'Jinbei', 'JMC', 'Joylong', 'Kia', 'Kenbo', 'Land Rover',
  'Lexus', 'Mahindra', 'Maserati', 'Mazda', 'Mercedes-Benz', 'MG', 'MINI', 'Mitsubishi', 'Nissan', 'Peugeot',
  'Porsche', 'Renault', 'SEAT', 'Shineray', 'SsangYong', 'Subaru', 'Suzuki', 'Toyota', 'Volkswagen', 'Volvo',
  'Otra marca',
];
const MODELOS_POR_MARCA_DEFAULT = {
  'BAIC': ['X35', 'X55', 'X65', 'BJ40 Plus (todoterreno)', 'BJ80 (todoterreno premium)', 'D20 Hatchback', 'D20 Sedan', 'MZ40', 'MZ45', 'MZ50', 'MZ70', 'EC3 (eléctrico compacto)', 'EU5 (sedán eléctrico)', 'EX3 (SUV eléctrico)'],
  'Brilliance': ['V3 1.5L Comfort', 'V3 1.5L Exclusive'],
  'Citroën': ['C3 Aircross', 'C4 Cactus', 'C5 Aircross', 'C5 X (SUV-Coupé)', 'C3', 'C4', 'C-Elysée', 'Berlingo Van', 'Jumpy', 'Jumper', 'ë-C3 (eléctrico)', 'ë-C4 (eléctrico)', 'ë-Berlingo (eléctrico)', 'ë-Jumpy (eléctrico)', 'ë-SpaceTourer (eléctrico)'],
  'Jeep': ['Renegade', 'Compass', 'Cherokee', 'Grand Cherokee', 'Grand Cherokee L (3 filas)', 'Wrangler', 'Wrangler Unlimited', 'Gladiator (pick-up todoterreno)', 'Renegade 4xe (híbrido enchufable)', 'Compass 4xe (híbrido enchufable)', 'Wrangler 4xe (híbrido enchufable)', 'Grand Cherokee 4xe (híbrido enchufable)', 'Recon EV (SUV eléctrico)', 'Wagoneer S EV (SUV eléctrico premium)'],
  'Peugeot': ['208', '308', '408', '508', '2008', '3008', '5008', 'Partner', 'Expert', 'Boxer', 'e-208 (eléctrico)', 'e-2008 (eléctrico)', '3008 Hybrid4 (híbrido enchufable)', '508 PSE Hybrid (híbrido enchufable)'],
  'MG': ['MG ZS', 'MG ZS EV (eléctrico)', 'MG HS', 'MG RX5', 'MG RX8', 'MG 5', 'MG 6', 'MG 4 EV (hatchback eléctrico)', 'MG Marvel R (SUV eléctrico premium)', 'MG Cyberster (roadster eléctrico deportivo)'],
  'Foton': ['Tunland V7', 'Tunland V9'],
  'Fiat': ['Mobi', 'Argo', 'Cronos', 'Pulse', 'Fastback', 'Fiorino', 'Strada (pick-up)', 'Toro (pick-up mediana)', 'Ducato (van de carga y pasajeros)'],
  'Ford': ['Territory', 'Territory Híbrida', 'Bronco Sport', 'Explorer', 'Explorer ST', 'Expedition', 'Bronco', 'Maverick', 'Maverick Híbrida', 'Ranger', 'Ranger Raptor', 'F-150', 'F-150 Híbrida', 'F-150 Raptor', 'Mustang GT Premium', 'Mustang Dark Horse'],
  'Toyota': ['RAV4', 'Corolla Cross', 'Fortuner', 'Land Cruiser Prado', 'Land Cruiser 300', 'Hilux', 'Tacoma', 'Tundra', 'Corolla', 'Camry', 'Yaris Sedan', 'Yaris Hatchback', 'Agya', 'Corolla Hybrid', 'RAV4 Hybrid', 'Prius', 'Camry Hybrid', 'bZ4X (eléctrico)', 'Hiace', 'Coaster (bus)'],
  'Hyundai': ['Grand i10 Hatch', 'i20 Hatch', 'Grand i10 Sedan', 'Accent', 'Elantra', 'Sonata', 'Venue', 'Creta', 'Creta Grand', 'Tucson', 'Santa Fe', 'Palisade', 'Tucson Hybrid', 'Santa Fe Hybrid', 'Palisade Hybrid', 'Kona Electric', 'Ioniq 5', 'Ioniq 6', 'Ioniq 7 (próximamente)', 'H-100', 'HD35', 'EX6', 'EX8', 'EX10', 'EX11', 'Pavise', 'Solati H350', 'County Bus', 'BX8'],
  'Honda': ['WR-V', 'HR-V', 'BR-V', 'CR-V', 'Pilot', 'Accord', 'Civic', 'City', 'Fit', 'Odyssey', 'Ridgeline'],
  'Kia': ['Picanto', 'Rio Hatchback', 'Rio Sedan', 'Sonet', 'Seltos', 'Sportage', 'Sorento', 'Telluride', 'Cerato', 'K5 (antes Optima)', 'Stinger', 'Niro Hybrid', 'Niro EV', 'EV6', 'EV9', 'K2700 (camioneta de carga)'],
  'Chevrolet': ['Spark', 'Sail Hatchback', 'Onix Hatchback', 'Sail Sedan', 'Onix Sedan', 'Cavalier', 'Malibu', 'Tracker', 'Captiva', 'Equinox', 'Traverse', 'Tahoe', 'Suburban', 'Colorado', 'Silverado', 'N300', 'N400', 'Express Van'],
  'Mitsubishi': ['Destinator', 'Outlander Sport', 'Eclipse Cross', 'Outlander', 'Montero Sport', 'L200 (New L200)', 'Xpander', 'Xpander Cross'],
  'Volkswagen': ['Polo', 'Golf', 'Golf GTI', 'Golf GTI Roadster', 'Golf Design Vision GTI', 'ID. Polo', 'Jetta', 'Passat', 'Arteon', 'T-Cross', 'Taos', 'Tiguan', 'Tiguan SEL R-Line Turbo', 'Teramont (Atlas)', 'Atlas Cross Sport', 'T-Roc (nueva generación híbrida)', 'ID. Cross', 'ID. Tiguan', 'ID.3', 'ID.4', 'Saveiro', 'Amarok'],
  'DFSK': ['Glory 500', 'Glory 500 Turbo (CVT)', 'Glory 580 1.8L MT Comfort', 'Glory 580 1.8L CVT Comfort', 'Glory 580 1.5L MT Turbo Comfort', 'Glory 580 1.5L CVT Luxury', 'Glory E5 PHEV Plus (híbrido enchufable, 7 plazas)'],
  'Audi': ['A3 Sedán', 'A3 Sportback', 'A4', 'A5 Sedán', 'A6 e-tron', 'A7', 'A8', 'RS 5', 'RS 6 Avant', 'Q3', 'Q3 Sportback', 'Q4 e-tron (SUV y Sportback)', 'Q5', 'Q5 Sportback', 'Q6 e-tron', 'Q6 Sportback e-tron', 'Q7', 'Q8', 'Q9 (nuevo maxi SUV)', 'TT', 'R8', 'A2 e-tron (nuevo compacto eléctrico)', 'SQ6 e-tron quattro'],
  'BMW': ['Serie 1', 'M135i', 'Serie 3', 'Serie 5', 'Serie 7', 'Serie 3 Híbrido', 'i5', 'Serie 2 Coupé', 'M240i', 'Serie 4 Coupé', 'Serie 4 Gran Coupé', 'M440', 'Z4', 'M2', 'M3', 'M4', 'M5', 'XM', 'X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7', 'X3 M', 'X4 M', 'X5 M', 'X6 M', 'iX', 'iX1', 'iX2', 'iX3', 'i3 (nueva generación eléctrica)'],
  'Mercedes-Benz': ['CLA 250 Sedan', 'CLE 450 Convertible', 'CLE 450 Coupé', 'E-Class Sedan', 'E-Class Wagon', 'S-Class Sedan', 'C-Class (incluyendo versión eléctrica)', 'CLA Shooting Brake (eléctrico e híbrido ligero)', 'AMG GT Coupé 4 puertas', 'AMG GT Track Sport', 'GLA 250', 'GLB 250', 'GLC 300', 'GLC eléctrico (nueva generación)', 'GLE 350', 'GLE 450', 'GLE 450e', 'GLE 580', 'GLS 450', 'GLS 580', 'G-Class', 'Maybach EQS 680 SUV', 'EQB 250+ SUV', 'EQB 300 SUV', 'EQB 350 SUV', 'EQE 320 Sedan', 'EQE 320+ SUV', 'EQE 320+ Sedan', 'EQE 350 Sedan', 'EQE 350 SUV', 'EQE 500 Sedan', 'EQE 500 SUV', 'EQS 400 SUV', 'EQS 450 Sedan', 'EQS 450 SUV', 'EQS 550 SUV', 'EQS 580 Sedan', 'EQS 580 SUV', 'eSprinter 2500 Van'],
  'Jetour': ['Jetour X50', 'Jetour X70FL', 'Jetour X70 Plus', 'Jetour Dashing', 'Jetour Shanhai T1', 'Jetour Traveller T2 (híbrida enchufable)', 'Jetour Zongheng G700'],
  'Changan': ['CS15', 'CS35 Plus', 'CS55 Plus', 'CS75 Plus', 'UNI-T', 'UNI-K', 'UNI-V', 'Alsvin', 'Eado', 'Raeton CC', 'Benni EV', 'Eado EV', 'CS55 Plus Hybrid', 'CS75 Plus Hybrid', 'Star Truck', 'M201', 'M301', 'M401', 'Hunter (pick-up)', 'Honor', 'X5 Van'],
  'JAC': ['JS2', 'JS3', 'JS4', 'JS6', 'JS8', 'T6', 'T8', 'T9', 'Sunray', 'M4', 'M5', 'M6', 'N55', 'N75', 'N90', 'E-JS1', 'E-JS4', 'iEV7S', 'iEVS4'],
  'Subaru': ['Impreza Sport', 'WRX', 'Crosstrek', 'Crosstrek HEV (híbrido)', 'Forester', 'Forester HEV (híbrido)', 'Outback (All New Outback 2026)', 'Trailseeker (All New SUV eléctrico)', 'Evoltis'],
  'Nissan': ['Kicks', 'Qashqai', 'X-Trail', 'Pathfinder', 'Patrol', 'Frontier NP300', 'Navara', 'Versa', 'Sentra', 'Altima', 'Maxima', 'March', 'Leaf (eléctrico)', 'Ariya (SUV eléctrico)', 'Urvan'],
  'Mazda': ['Mazda 2', 'Mazda 3 Sedan', 'Mazda 3 Hatchback', 'Mazda 6', 'CX-3', 'CX-30', 'CX-5', 'CX-50', 'CX-60 (híbrido enchufable)', 'CX-70', 'CX-90 (híbrido enchufable)', 'MX-5 Miata', 'MX-30 EV', 'CX-60 PHEV', 'CX-90 PHEV'],
  'Renault': ['Kwid', 'Logan', 'Sandero', 'Sandero Stepway', 'Duster', 'Duster Oroch (pick-up SUV)', 'Koleos', 'Kangoo Van', 'Master Van', 'Kwid E-Tech (eléctrico)', 'Zoe (eléctrico)', 'Megane E-Tech (eléctrico)'],
  'Suzuki': ['Alto', 'Celerio', 'Swift', 'Dzire', 'Ignis', 'Baleno', 'Vitara', 'Grand Vitara', 'S-Cross', 'Jimny (3 puertas y 5 puertas)', 'Super Carry', 'Swift Hybrid', 'Vitara Hybrid', 'S-Cross Hybrid'],
  'Chery': ['Tiggo 2 Pro', 'Tiggo 4 Pro', 'Tiggo 7 Pro', 'Tiggo 8 Pro', 'Tiggo 8 Pro Max', 'Tiggo 9 (SUV premium)', 'Arrizo 5', 'Arrizo 6', 'Arrizo 8', 'eQ1 (eléctrico compacto)', 'eQ7 (SUV eléctrico)', 'Tiggo 8 Pro e+ (híbrido enchufable)', 'Tiggo 9 PHEV (híbrido enchufable)'],
  'Haval': ['Haval H2', 'Haval H6', 'Haval H6 HEV (híbrido)', 'Haval H6 PHEV (híbrido enchufable)', 'Haval Jolion', 'Haval Jolion HEV (híbrido)', 'Haval Dargo (SUV todoterreno)', 'Haval H6 EV', 'Haval Jolion EV'],
  'Geely': ['Coolray', 'Azkarra', 'Okavango', 'Tugella', 'Emgrand 7', 'Emgrand GS', 'Emgrand GL', 'Geometry C (SUV eléctrico)', 'Geometry E (compacto eléctrico)', 'Emgrand EV (sedán eléctrico)'],
  'BYD': ['F3', 'Dolphin (eléctrico)', 'Qin Plus DM-i (híbrido enchufable)', 'Seal (eléctrico sedán deportivo)', 'Song Plus DM-i (híbrido enchufable)', 'Song Pro', 'Yuan Plus (Atto 3, eléctrico)', 'Tang DM-i (híbrido enchufable)', 'Tang EV (eléctrico)', 'Han EV (sedán premium eléctrico)', 'T3 (van eléctrica)', 'e6 (MPV eléctrico)'],
};
const ENTIDADES_ENDOSATARIAS_PERU = [
  'BCP - Banco de Crédito del Perú', 'BBVA Perú', 'Interbank', 'Scotiabank Perú', 'Banco Pichincha', 'Banco Falabella',
  'Banco Ripley', 'Banco GNB', 'Banco de Comercio', 'Banco BanBif', 'MiBanco', 'Banco Santander Perú', 'Citibank Perú',
  'Caja Arequipa', 'Caja Huancayo', 'Caja Piura', 'Caja Sullana', 'Caja Trujillo', 'Caja Cusco', 'Caja Ica',
  'Financiera Confianza', 'Financiera Efectiva', 'Financiera Oh!', 'Compartamos Financiera', 'Crediscotia Financiera',
  'JJC Contratistas Generales (Fondo Colectivo)', 'La Positiva Fondo Colectivo', 'Consorcio de Fondos Colectivos del Perú (CFCP)',
  'Otro banco / entidad',
];
const TIPOS_BENEFICIO = [
  { id:'soat_gratis', label:'SOAT Gratis' },
  { id:'gps', label:'GPS' },
  { id:'cuota_gratis', label:'Cuota Gratis' },
  { id:'otro', label:'Otro beneficio' },
];
// Mismos estados y orden que el Reporte de siniestros FG. "liquidado" (estado antiguo) se lee como "pagado".
const ESTADOS_SINIESTRO = [
  { id:'en_evaluacion', label:'En evaluación', clase:'pill-gold' },
  { id:'en_reparacion', label:'En reparación', clase:'pill-gold' },
  { id:'reportado', label:'Reportado', clase:'pill-gray' },
  { id:'observado', label:'Observado', clase:'pill-red' },
  { id:'aprobado', label:'Aprobado', clase:'pill-green' },
  { id:'pagado', label:'Pagado', clase:'pill-green' },
  { id:'atendido', label:'Atendido', clase:'pill-green' },
  { id:'rechazado', label:'Rechazado', clase:'pill-red' },
  { id:'cerrado_sin_atencion', label:'Cerrado sin atención', clase:'pill-gray' },
];
const TIPOS_SEGURO_CLIENTE = [
  { id:'vehicular', label:'Vehicular' },
  { id:'soat', label:'SOAT' },
  { id:'vida_ley', label:'Vida Ley' },
  { id:'sctr', label:'SCTR' },
  { id:'car', label:'CAR' },
  { id:'trec', label:'TREC' },
  { id:'salud', label:'Salud' },
  { id:'responsabilidad_civil', label:'Responsabilidad Civil' },
  { id:'seguro_carga', label:'Seguro de Carga' },
  { id:'fianzas', label:'Fianzas' },
  { id:'oncosalud', label:'Oncosalud' },
  { id:'auna_salud', label:'Auna Salud' },
  { id:'domiciliario', label:'Domiciliario' },
  { id:'eps', label:'EPS' },
  { id:'cauciones', label:'Cauciones' },
  { id:'seguro_transporte', label:'Seguro de Transporte' },
  { id:'accidentes_personales', label:'Accidentes Personales' },
  { id:'otro', label:'Otro' },
];
const ESTADOS_CONTACTO = [
  { id:'nuevo', label:'Nuevo contacto' },
  { id:'contactado', label:'Contactado' },
  { id:'interesado', label:'Interesado' },
  { id:'cotizacion_enviada', label:'Cotización enviada' },
  { id:'cita_agendada', label:'Cita agendada' },
  { id:'cliente', label:'Cliente' },
  { id:'no_interesado', label:'No interesado' },
];
const ORIGENES_PROSPECTO = [
  { id:'', label:'Sin especificar' },
  { id:'referido', label:'Referido' },
  { id:'redes', label:'Redes sociales' },
  { id:'feria', label:'Feria / evento' },
  { id:'llamada_fria', label:'Llamada fría' },
  { id:'otro', label:'Otro' },
];
const ETIQUETAS_CLIENTE = [
  { id:'vip', label:'VIP', clase:'pill-gold' },
  { id:'moroso', label:'Moroso', clase:'pill-red' },
  { id:'nuevo_tag', label:'Nuevo', clase:'pill-gray' },
  { id:'referido', label:'Referido', clase:'pill-green' },
  { id:'prioritario', label:'Prioritario', clase:'pill-gold' },
  // Segmento por comisión cobrada en el año (lo marca Claude desde los reportes de Alta; se puede quitar a mano)
  { id:'av_premium', label:'⭐ Premium por comisión', clase:'pill-gold' },
  { id:'av_alto', label:'Alto valor por comisión', clase:'pill-green' },
];
const CIUDADES_PERU = [
  'Lima','Callao','Arequipa','Trujillo','Chiclayo','Piura','Iquitos','Cusco','Chimbote','Huancayo',
  'Tacna','Ica','Sullana','Juliaca','Pucallpa','Ayacucho','Cajamarca','Puno','Tumbes','Chincha Alta',
  'Huánuco','Huaraz','Talara','Cerro de Pasco','Moquegua','Abancay','Huancavelica','Tarapoto','Moyobamba','Chachapoyas',
  'Puerto Maldonado','Bagua Grande','Jaén','Chulucanas','Paita','Catacaos','Sechura','Barranca','Huacho','Chancay',
  'Cañete','Pisco','Nazca','Camaná','Mollendo','Ilo','Andahuaylas','Huanta','La Oroya','Jauja',
  'Tarma','Satipo','Chanchamayo (La Merced)','Tingo María','Yurimaguas','Chepén','Pacasmayo','Guadalupe','Ferreñafe','Lambayeque',
  'Otuzco','Virú','Casma','Pativilca','Supe','Vitarte','San Vicente de Cañete','Otra ciudad',
];
// ---- Ficha del cliente: ubigeo, canal preferido, Ley 29733, fecha de alta y quién registró ----
// Ubigeo del Perú: departamento > provincia > "distrito|distrito|…". Fuente: paquete npm peru-ubigeo 0.1.3 (licencia MIT).
const UBIGEO_PERU = {"Amazonas":{"Chachapoyas":"Chachapoyas|Asunción|Balsas|Cheto|Chiliquin|Chuquibamba|Granada|Huancas|La Jalca|Leimebamba|Levanto|Magdalena|Mariscal Castilla|Molinopampa|Montevideo|Olleros|Quinjalca|San Francisco de Daguas|San Isidro de Maino|Soloco|Sonche","Bagua":"Bagua|Aramango|Copallin|El Parco|Imaza|La Peca","Bongará":"Jumbilla|Chisquilla|Churuja|Corosha|Cuispes|Florida|Jazan|Recta|San Carlos|Shipasbamba|Valera|Yambrasbamba","Condorcanqui":"Nieva|El Cenepa|Río Santiago","Luya":"Lamud|Camporredondo|Cocabamba|Colcamar|Conila|Inguilpata|Longuita|Lonya Chico|Luya|Luya Viejo|María|Ocalli|Ocumal|Pisuquia|Providencia|San Cristóbal|San Francisco de Yeso|San Jerónimo|San Juan de Lopecancha|Santa Catalina|Santo Tomas|Tingo|Trita","Rodríguez de Mendoza":"San Nicolás|Chirimoto|Cochamal|Huambo|Limabamba|Longar|Mariscal Benavides|Milpuc|Omia|Santa Rosa|Totora|Vista Alegre","Utcubamba":"Bagua Grande|Cajaruro|Cumba|El Milagro|Jamalca|Lonya Grande|Yamon"},"Áncash":{"Huaraz":"Huaraz|Cochabamba|Colcabamba|Huanchay|Independencia|Jangas|La Libertad|Olleros|Pampas Grande|Pariacoto|Pira|Tarica","Aija":"Aija|Coris|Huacllan|La Merced|Succha","Antonio Raymondi":"Llamellin|Aczo|Chaccho|Chingas|Mirgas|San Juan de Rontoy","Asunción":"Chacas|Acochaca","Bolognesi":"Chiquian|Abelardo Pardo Lezameta|Antonio Raymondi|Aquia|Cajacay|Canis|Colquioc|Huallanca|Huasta|Huayllacayan|La Primavera|Mangas|Pacllon|San Miguel de Corpanqui|Ticllos","Carhuaz":"Carhuaz|Acopampa|Amashca|Anta|Ataquero|Marcara|Pariahuanca|San Miguel de Aco|Shilla|Tinco|Yungar","Carlos Fermín Fitzcarrald":"San Luis|San Nicolás|Yauya","Casma":"Casma|Buena Vista Alta|Comandante Noel|Yautan","Corongo":"Corongo|Aco|Bambas|Cusca|La Pampa|Yanac|Yupan","Huari":"Huari|Anra|Cajay|Chavin de Huantar|Huacachi|Huacchis|Huachis|Huantar|Masin|Paucas|Ponto|Rahuapampa|Rapayan|San Marcos|San Pedro de Chana|Uco","Huarmey":"Huarmey|Cochapeti|Culebras|Huayan|Malvas","Huaylas":"Caraz|Huallanca|Huata|Huaylas|Mato|Pamparomas|Pueblo Libre|Santa Cruz|Santo Toribio|Yuracmarca","Mariscal Luzuriaga":"Piscobamba|Casca|Eleazar Guzmán Barron|Fidel Olivas Escudero|Llama|Llumpa|Lucma|Musga","Ocros":"Ocros|Acas|Cajamarquilla|Carhuapampa|Cochas|Congas|Llipa|San Cristóbal de Rajan|San Pedro|Santiago de Chilcas","Pallasca":"Cabana|Bolognesi|Conchucos|Huacaschuque|Huandoval|Lacabamba|Llapo|Pallasca|Pampas|Santa Rosa|Tauca","Pomabamba":"Pomabamba|Huayllan|Parobamba|Quinuabamba","Recuay":"Recuay|Catac|Cotaparaco|Huayllapampa|Llacllin|Marca|Pampas Chico|Pararin|Tapacocha|Ticapampa","Santa":"Chimbote|Cáceres del Perú|Coishco|Macate|Moro|Nepeña|Samanco|Santa|Nuevo Chimbote","Sihuas":"Sihuas|Acobamba|Alfonso Ugarte|Cashapampa|Chingalpo|Huayllabamba|Quiches|Ragash|San Juan|Sicsibamba","Yungay":"Yungay|Cascapara|Mancos|Matacoto|Quillo|Ranrahirca|Shupluy|Yanama"},"Apurímac":{"Abancay":"Abancay|Chacoche|Circa|Curahuasi|Huanipaca|Lambrama|Pichirhua|San Pedro de Cachora|Tamburco","Andahuaylas":"Andahuaylas|Andarapa|Chiara|Huancarama|Huancaray|Huayana|Kishuara|Pacobamba|Pacucha|Pampachiri|Pomacocha|San Antonio de Cachi|San Jerónimo|San Miguel de Chaccrampa|Santa María de Chicmo|Talavera|Tumay Huaraca|Turpo|Kaquiabamba|José María Arguedas","Antabamba":"Antabamba|El Oro|Huaquirca|Juan Espinoza Medrano|Oropesa|Pachaconas|Sabaino","Aymaraes":"Chalhuanca|Capaya|Caraybamba|Chapimarca|Colcabamba|Cotaruse|Ihuayllo|Justo Apu Sahuaraura|Lucre|Pocohuanca|San Juan de Chacña|Sañayca|Soraya|Tapairihua|Tintay|Toraya|Yanaca","Cotabambas":"Tambobamba|Cotabambas|Coyllurqui|Haquira|Mara|Challhuahuacho","Chincheros":"Chincheros|Anco_Huallo|Cocharcas|Huaccana|Ocobamba|Ongoy|Uranmarca|Ranracancha|Rocchacc|El Porvenir|Los Chankas|Ahuayro","Grau":"Chuquibambilla|Curpahuasi|Gamarra|Huayllati|Mamara|Micaela Bastidas|Pataypampa|Progreso|San Antonio|Santa Rosa|Turpay|Vilcabamba|Virundo|Curasco"},"Arequipa":{"Arequipa":"Arequipa|Alto Selva Alegre|Cayma|Cerro Colorado|Characato|Chiguata|Jacobo Hunter|La Joya|Mariano Melgar|Miraflores|Mollebaya|Paucarpata|Pocsi|Polobaya|Quequeña|Sabandia|Sachaca|San Juan de Siguas|San Juan de Tarucani|Santa Isabel de Siguas|Santa Rita de Siguas|Socabaya|Tiabaya|Uchumayo|Vitor|Yanahuara|Yarabamba|Yura|José Luis Bustamante Y Rivero","Camaná":"Camaná|José María Quimper|Mariano Nicolás Valcárcel|Mariscal Cáceres|Nicolás de Pierola|Ocoña|Quilca|Samuel Pastor","Caravelí":"Caravelí|Acarí|Atico|Atiquipa|Bella Unión|Cahuacho|Chala|Chaparra|Huanuhuanu|Jaqui|Lomas|Quicacha|Yauca","Castilla":"Aplao|Andagua|Ayo|Chachas|Chilcaymarca|Choco|Huancarqui|Machaguay|Orcopampa|Pampacolca|Tipan|Uñon|Uraca|Viraco","Caylloma":"Chivay|Achoma|Cabanaconde|Callalli|Caylloma|Coporaque|Huambo|Huanca|Ichupampa|Lari|Lluta|Maca|Madrigal|San Antonio de Chuca|Sibayo|Tapay|Tisco|Tuti|Yanque|Majes","Condesuyos":"Chuquibamba|Andaray|Cayarani|Chichas|Iray|Río Grande|Salamanca|Yanaquihua","Islay":"Mollendo|Cocachacra|Dean Valdivia|Islay|Mejia|Punta de Bombón","La Uniòn":"Cotahuasi|Alca|Charcana|Huaynacotas|Pampamarca|Puyca|Quechualla|Sayla|Tauria|Tomepampa|Toro"},"Ayacucho":{"Huamanga":"Ayacucho|Acocro|Acos Vinchos|Carmen Alto|Chiara|Ocros|Pacaycasa|Quinua|San José de Ticllas|San Juan Bautista|Santiago de Pischa|Socos|Tambillo|Vinchos|Jesús Nazareno|Andrés Avelino Cáceres Dorregaray","Cangallo":"Cangallo|Chuschi|Los Morochucos|María Parado de Bellido|Paras|Totos","Huanca Sancos":"Sancos|Carapo|Sacsamarca|Santiago de Lucanamarca","Huanta":"Huanta|Ayahuanco|Huamanguilla|Iguain|Luricocha|Santillana|Sivia|Llochegua|Canayre|Uchuraccay|Pucacolpa|Chaca|Putis","La Mar":"San Miguel|Anco|Ayna|Chilcas|Chungui|Luis Carranza|Santa Rosa|Tambo|Samugari|Anchihuay|Oronccoy|Unión Progreso|Rio Magdalena|Ninabamba|Patibamba","Lucanas":"Puquio|Aucara|Cabana|Carmen Salcedo|Chaviña|Chipao|Huac-Huas|Laramate|Leoncio Prado|Llauta|Lucanas|Ocaña|Otoca|Saisa|San Cristóbal|San Juan|San Pedro|San Pedro de Palco|Sancos|Santa Ana de Huaycahuacho|Santa Lucia","Parinacochas":"Coracora|Chumpi|Coronel Castañeda|Pacapausa|Pullo|Puyusca|San Francisco de Rivacayco|Upahuacho","Pàucar del Sara Sara":"Pausa|Colta|Corculla|Lampa|Marcabamba|Oyolo|Pararca|San Javier de Alpabamba|San José de Ushua|Sara Sara","Sucre":"Querobamba|Belén|Chalcos|Chilcayoc|Huacaña|Morcolla|Paico|San Pedro de Larcay|San Salvador de Quije|Santiago de Paucaray|Soras","Víctor Fajardo":"Huancapi|Alcamenca|Apongo|Asquipata|Canaria|Cayara|Colca|Huamanquiquia|Huancaraylla|Hualla|Sarhua|Vilcanchos","Vilcas Huamán":"Vilcas Huaman|Accomarca|Carhuanca|Concepción|Huambalpa|Independencia|Saurama|Vischongo"},"Cajamarca":{"Cajamarca":"Cajamarca|Asunción|Chetilla|Cospan|Encañada|Jesús|Llacanora|Los Baños del Inca|Magdalena|Matara|Namora|San Juan","Cajabamba":"Cajabamba|Cachachi|Condebamba|Sitacocha","Celendín":"Celendín|Chumuch|Cortegana|Huasmin|Jorge Chávez|José Gálvez|Miguel Iglesias|Oxamarca|Sorochuco|Sucre|Utco|La Libertad de Pallan","Chota":"Chota|Anguia|Chadin|Chiguirip|Chimban|Choropampa|Cochabamba|Conchan|Huambos|Lajas|Llama|Miracosta|Paccha|Pion|Querocoto|San Juan de Licupis|Tacabamba|Tocmoche|Chalamarca","Contumazá":"Contumaza|Chilete|Cupisnique|Guzmango|San Benito|Santa Cruz de Toledo|Tantarica|Yonan","Cutervo":"Cutervo|Callayuc|Choros|Cujillo|La Ramada|Pimpingos|Querocotillo|San Andrés de Cutervo|San Juan de Cutervo|San Luis de Lucma|Santa Cruz|Santo Domingo de la Capilla|Santo Tomas|Socota|Toribio Casanova","Hualgayoc":"Bambamarca|Chugur|Hualgayoc","Jaén":"Jaén|Bellavista|Chontali|Colasay|Huabal|Las Pirias|Pomahuaca|Pucara|Sallique|San Felipe|San José del Alto|Santa Rosa","San Ignacio":"San Ignacio|Chirinos|Huarango|La Coipa|Namballe|San José de Lourdes|Tabaconas","San Marcos":"Pedro Gálvez|Chancay|Eduardo Villanueva|Gregorio Pita|Ichocan|José Manuel Quiroz|José Sabogal","San Miguel":"San Miguel|Bolívar|Calquis|Catilluc|El Prado|La Florida|Llapa|Nanchoc|Niepos|San Gregorio|San Silvestre de Cochan|Tongod|Unión Agua Blanca","San Pablo":"San Pablo|San Bernardino|San Luis|Tumbaden","Santa Cruz":"Santa Cruz|Andabamba|Catache|Chancaybaños|La Esperanza|Ninabamba|Pulan|Saucepampa|Sexi|Uticyacu|Yauyucan"},"Callao":{"Prov. Const. del Callao":"Callao|Bellavista|Carmen de la Legua Reynoso|La Perla|La Punta|Ventanilla|Mi Perú"},"Cusco":{"Cusco":"Cusco|Ccorca|Poroy|San Jerónimo|San Sebastian|Santiago|Saylla|Wanchaq","Acomayo":"Acomayo|Acopia|Acos|Mosoc Llacta|Pomacanchi|Rondocan|Sangarara","Anta":"Anta|Ancahuasi|Cachimayo|Chinchaypujio|Huarocondo|Limatambo|Mollepata|Pucyura|Zurite","Calca":"Calca|Coya|Lamay|Lares|Pisac|San Salvador|Taray|Yanatile","Canas":"Yanaoca|Checca|Kunturkanki|Langui|Layo|Pampamarca|Quehue|Tupac Amaru","Canchis":"Sicuani|Checacupe|Combapata|Marangani|Pitumarca|San Pablo|San Pedro|Tinta","Chumbivilcas":"Santo Tomas|Capacmarca|Chamaca|Colquemarca|Livitaca|Llusco|Quiñota|Velille","Espinar":"Espinar|Condoroma|Coporaque|Ocoruro|Pallpata|Pichigua|Suyckutambo|Alto Pichigua","La Convención":"Santa Ana|Echarate|Huayopata|Maranura|Ocobamba|Quellouno|Kimbiri|Santa Teresa|Vilcabamba|Pichari|Inkawasi|Villa Virgen|Villa Kintiarina|Megantoni|Kumpirushiato|Cielo Punco|Manitea|Unión Ashaninka","Paruro":"Paruro|Accha|Ccapi|Colcha|Huanoquite|Omacha|Paccaritambo|Pillpinto|Yaurisque","Paucartambo":"Paucartambo|Caicay|Challabamba|Colquepata|Huancarani|Kosñipata","Quispicanchi":"Urcos|Andahuaylillas|Camanti|Ccarhuayo|Ccatca|Cusipata|Huaro|Lucre|Marcapata|Ocongate|Oropesa|Quiquijana","Urubamba":"Urubamba|Chinchero|Huayllabamba|Machupicchu|Maras|Ollantaytambo|Yucay"},"Huancavelica":{"Huancavelica":"Huancavelica|Acobambilla|Acoria|Conayca|Cuenca|Huachocolpa|Huayllahuara|Izcuchaca|Laria|Manta|Mariscal Cáceres|Moya|Nuevo Occoro|Palca|Pilchaca|Vilca|Yauli|Ascensión|Huando","Acobamba":"Acobamba|Andabamba|Anta|Caja|Marcas|Paucara|Pomacocha|Rosario","Angaraes":"Lircay|Anchonga|Callanmarca|Ccochaccasa|Chincho|Congalla|Huanca-Huanca|Huayllay Grande|Julcamarca|San Antonio de Antaparco|Santo Tomas de Pata|Secclla","Castrovirreyna":"Castrovirreyna|Arma|Aurahua|Capillas|Chupamarca|Cocas|Huachos|Huamatambo|Mollepampa|San Juan|Santa Ana|Tantara|Ticrapo","Churcampa":"Churcampa|Anco|Chinchihuasi|El Carmen|La Merced|Locroja|Paucarbamba|San Miguel de Mayocc|San Pedro de Coris|Pachamarca|Cosme","Huaytará":"Huaytara|Ayavi|Córdova|Huayacundo Arma|Laramarca|Ocoyo|Pilpichaca|Querco|Quito-Arma|San Antonio de Cusicancha|San Francisco de Sangayaico|San Isidro|Santiago de Chocorvos|Santiago de Quirahuara|Santo Domingo de Capillas|Tambo","Tayacaja":"Pampas|Acostambo|Acraquia|Ahuaycha|Colcabamba|Daniel Hernández|Huachocolpa|Huaribamba|Ñahuimpuquio|Pazos|Quishuar|Salcabamba|Salcahuasi|San Marcos de Rocchac|Surcubamba|Tintay Puncu|Quichuas|Andaymarca|Roble|Pichos|Santiago de Tucuma|Lambras|Cochabamba"},"Huánuco":{"Huánuco":"Huanuco|Amarilis|Chinchao|Churubamba|Margos|Quisqui (Kichki)|San Francisco de Cayran|San Pedro de Chaulan|Santa María del Valle|Yarumayo|Pillco Marca|Yacus|San Pablo de Pillao","Ambo":"Ambo|Cayna|Colpas|Conchamarca|Huacar|San Francisco|San Rafael|Tomay Kichwa","Dos de Mayo":"La Unión|Chuquis|Marías|Pachas|Quivilla|Ripan|Shunqui|Sillapata|Yanas","Huacaybamba":"Huacaybamba|Canchabamba|Cochabamba|Pinra","Huamalíes":"Llata|Arancay|Chavín de Pariarca|Jacas Grande|Jircan|Miraflores|Monzón|Punchao|Puños|Singa|Tantamayo","Leoncio Prado":"Rupa-Rupa|Daniel Alomía Robles|Hermílio Valdizan|José Crespo y Castillo|Luyando|Mariano Damaso Beraun|Pucayacu|Castillo Grande|Pueblo Nuevo|Santo Domingo de Anda","Marañón":"Huacrachuco|Cholon|San Buenaventura|La Morada|Santa Rosa de Alto Yanajanca","Pachitea":"Panao|Chaglla|Molino|Umari","Puerto Inca":"Puerto Inca|Codo del Pozuzo|Honoria|Tournavista|Yuyapichis","Lauricocha":"Jesús|Baños|Jivia|Queropalca|Rondos|San Francisco de Asís|San Miguel de Cauri","Yarowilca":"Chavinillo|Cahuac|Chacabamba|Aparicio Pomares|Jacas Chico|Obas|Pampamarca|Choras"},"Ica":{"Ica":"Ica|La Tinguiña|Los Aquijes|Ocucaje|Pachacutec|Parcona|Pueblo Nuevo|Salas|San José de Los Molinos|San Juan Bautista|Santiago|Subtanjalla|Tate|Yauca del Rosario","Chincha":"Chincha Alta|Alto Laran|Chavin|Chincha Baja|El Carmen|Grocio Prado|Pueblo Nuevo|San Juan de Yanac|San Pedro de Huacarpana|Sunampe|Tambo de Mora","Nasca":"Nasca|Changuillo|El Ingenio|Marcona|Vista Alegre","Palpa":"Palpa|Llipata|Río Grande|Santa Cruz|Tibillo","Pisco":"Pisco|Huancano|Humay|Independencia|Paracas|San Andrés|San Clemente|Tupac Amaru Inca"},"Junín":{"Huancayo":"Huancayo|Carhuacallanga|Chacapampa|Chicche|Chilca|Chongos Alto|Chupuro|Colca|Cullhuas|El Tambo|Huacrapuquio|Hualhuas|Huancan|Huasicancha|Huayucachi|Ingenio|Pariahuanca|Pilcomayo|Pucara|Quichuay|Quilcas|San Agustín|San Jerónimo de Tunan|Saño|Sapallanga|Sicaya|Santo Domingo de Acobamba|Viques","Concepción":"Concepción|Aco|Andamarca|Chambara|Cochas|Comas|Heroínas Toledo|Manzanares|Mariscal Castilla|Matahuasi|Mito|Nueve de Julio|Orcotuna|San José de Quero|Santa Rosa de Ocopa","Chanchamayo":"Chanchamayo|Perene|Pichanaqui|San Luis de Shuaro|San Ramón|Vitoc|Sangani","Jauja":"Jauja|Acolla|Apata|Ataura|Canchayllo|Curicaca|El Mantaro|Huamali|Huaripampa|Huertas|Janjaillo|Julcán|Leonor Ordóñez|Llocllapampa|Marco|Masma|Masma Chicche|Molinos|Monobamba|Muqui|Muquiyauyo|Paca|Paccha|Pancan|Parco|Pomacancha|Ricran|San Lorenzo|San Pedro de Chunan|Sausa|Sincos|Tunan Marca|Yauli|Yauyos","Junín":"Junin|Carhuamayo|Ondores|Ulcumayo","Satipo":"Satipo|Coviriali|Llaylla|Mazamari|Pampa Hermosa|Pangoa|Río Negro|Río Tambo|Vizcatán del Ene","Tarma":"Tarma|Acobamba|Huaricolca|Huasahuasi|La Unión|Palca|Palcamayo|San Pedro de Cajas|Tapo","Yauli":"La Oroya|Chacapalpa|Huay-Huay|Marcapomacocha|Morococha|Paccha|Santa Bárbara de Carhuacayan|Santa Rosa de Sacco|Suitucancha|Yauli","Chupaca":"Chupaca|Ahuac|Chongos Bajo|Huachac|Huamancaca Chico|San Juan de Iscos|San Juan de Jarpa|Tres de Diciembre|Yanacancha"},"La Libertad":{"Trujillo":"Trujillo|El Porvenir|Florencia de Mora|Huanchaco|La Esperanza|Laredo|Moche|Poroto|Salaverry|Simbal|Victor Larco Herrera|Alto Trujillo","Ascope":"Ascope|Chicama|Chocope|Magdalena de Cao|Paijan|Rázuri|Santiago de Cao|Casa Grande","Bolívar":"Bolívar|Bambamarca|Condormarca|Longotea|Uchumarca|Ucuncha","Chepén":"Chepen|Pacanga|Pueblo Nuevo","Julcán":"Julcan|Calamarca|Carabamba|Huaso","Otuzco":"Otuzco|Agallpampa|Charat|Huaranchal|La Cuesta|Mache|Paranday|Salpo|Sinsicap|Usquil","Pacasmayo":"San Pedro de Lloc|Guadalupe|Jequetepeque|Pacasmayo|San José","Pataz":"Tayabamba|Buldibuyo|Chillia|Huancaspata|Huaylillas|Huayo|Ongon|Parcoy|Pataz|Pias|Santiago de Challas|Taurija|Urpay","Sánchez Carrión":"Huamachuco|Chugay|Cochorco|Curgos|Marcabal|Sanagoran|Sarin|Sartimbamba","Santiago de Chuco":"Santiago de Chuco|Angasmarca|Cachicadan|Mollebamba|Mollepata|Quiruvilca|Santa Cruz de Chuca|Sitabamba","Gran Chimú":"Cascas|Lucma|Marmot|Sayapullo","Virú":"Viru|Chao|Guadalupito"},"Lambayeque":{"Chiclayo":"Chiclayo|Chongoyape|Eten|Eten Puerto|José Leonardo Ortiz|La Victoria|Lagunas|Monsefu|Nueva Arica|Oyotun|Picsi|Pimentel|Reque|Santa Rosa|Saña|Cayalti|Patapo|Pomalca|Pucala|Tuman","Ferreñafe":"Ferreñafe|Cañaris|Incahuasi|Manuel Antonio Mesones Muro|Pitipo|Pueblo Nuevo","Lambayeque":"Lambayeque|Chochope|Illimo|Jayanca|Mochumi|Morrope|Motupe|Olmos|Pacora|Salas|San José|Tucume"},"Lima":{"Lima":"Lima|Ancón|Ate|Barranco|Breña|Carabayllo|Chaclacayo|Chorrillos|Cieneguilla|Comas|El Agustino|Independencia|Jesús María|La Molina|La Victoria|Lince|Los Olivos|Lurigancho|Lurin|Magdalena del Mar|Pueblo Libre|Miraflores|Pachacamac|Pucusana|Puente Piedra|Punta Hermosa|Punta Negra|Rímac|San Bartolo|San Borja|San Isidro|San Juan de Lurigancho|San Juan de Miraflores|San Luis|San Martín de Porres|San Miguel|Santa Anita|Santa María del Mar|Santa Rosa|Santiago de Surco|Surquillo|Villa El Salvador|Villa María del Triunfo","Barranca":"Barranca|Paramonga|Pativilca|Supe|Supe Puerto","Cajatambo":"Cajatambo|Copa|Gorgor|Huancapon|Manas","Canta":"Canta|Arahuay|Huamantanga|Huaros|Lachaqui|San Buenaventura|Santa Rosa de Quives","Cañete":"San Vicente de Cañete|Asia|Calango|Cerro Azul|Chilca|Coayllo|Imperial|Lunahuana|Mala|Nuevo Imperial|Pacaran|Quilmana|San Antonio|San Luis|Santa Cruz de Flores|Zúñiga","Huaral":"Huaral|Atavillos Alto|Atavillos Bajo|Aucallama|Chancay|Ihuari|Lampian|Pacaraos|San Miguel de Acos|Santa Cruz de Andamarca|Sumbilca|Veintisiete de Noviembre","Huarochirí":"Matucana|Antioquia|Callahuanca|Carampoma|Chicla|Cuenca|Huachupampa|Huanza|Huarochiri|Lahuaytambo|Langa|Laraos|Mariatana|Ricardo Palma|San Andrés de Tupicocha|San Antonio|San Bartolomé|San Damian|San Juan de Iris|San Juan de Tantaranche|San Lorenzo de Quinti|San Mateo|San Mateo de Otao|San Pedro de Casta|San Pedro de Huancayre|Sangallaya|Santa Cruz de Cocachacra|Santa Eulalia|Santiago de Anchucaya|Santiago de Tuna|Santo Domingo de Los Olleros|Surco","Huaura":"Huacho|Ambar|Caleta de Carquin|Checras|Hualmay|Huaura|Leoncio Prado|Paccho|Santa Leonor|Santa María|Sayan|Vegueta","Oyón":"Oyon|Andajes|Caujul|Cochamarca|Navan|Pachangara","Yauyos":"Yauyos|Alis|Allauca|Ayaviri|Azángaro|Cacra|Carania|Catahuasi|Chocos|Cochas|Colonia|Hongos|Huampara|Huancaya|Huangascar|Huantan|Huañec|Laraos|Lincha|Madean|Miraflores|Omas|Putinza|Quinches|Quinocay|San Joaquín|San Pedro de Pilas|Tanta|Tauripampa|Tomas|Tupe|Viñac|Vitis"},"Loreto":{"Maynas":"Iquitos|Alto Nanay|Fernando Lores|Indiana|Las Amazonas|Mazan|Napo|Punchana|Torres Causana|Belén|San Juan Bautista","Alto Amazonas":"Yurimaguas|Balsapuerto|Jeberos|Lagunas|Santa Cruz|Teniente Cesar López Rojas","Loreto":"Nauta|Parinari|Tigre|Trompeteros|Urarinas","Mariscal Ramón Castilla":"Ramón Castilla|Pebas|Yavari|San Pablo|Santa Rosa de Loreto","Requena":"Requena|Alto Tapiche|Capelo|Emilio San Martín|Maquia|Puinahua|Saquena|Soplin|Tapiche|Jenaro Herrera|Yaquerana","Ucayali":"Contamana|Inahuaya|Padre Márquez|Pampa Hermosa|Sarayacu|Vargas Guerra","Datem del Marañón":"Barranca|Cahuapanas|Manseriche|Morona|Pastaza|Andoas","Putumayo":"Putumayo|Rosa Panduro|Teniente Manuel Clavero|Yaguas"},"Madre de Dios":{"Tambopata":"Tambopata|Inambari|Las Piedras|Laberinto","Manu":"Manu|Fitzcarrald|Madre de Dios|Huepetuhe","Tahuamanu":"Iñapari|Iberia|Tahuamanu"},"Moquegua":{"Mariscal Nieto":"Moquegua|Carumas|Cuchumbaya|Samegua|San Cristóbal|Torata|San Antonio","General Sánchez Cerro":"Omate|Chojata|Coalaque|Ichuña|La Capilla|Lloque|Matalaque|Puquina|Quinistaquillas|Ubinas|Yunga","Ilo":"Ilo|El Algarrobal|Pacocha"},"Pasco":{"Pasco":"Chaupimarca|Huachon|Huariaca|Huayllay|Ninacaca|Pallanchacra|Paucartambo|San Francisco de Asís de Yarusyacan|Simon Bolívar|Ticlacayan|Tinyahuarco|Vicco|Yanacancha","Daniel Alcides Carrión":"Yanahuanca|Chacayan|Goyllarisquizga|Paucar|San Pedro de Pillao|Santa Ana de Tusi|Tapuc|Vilcabamba","Oxapampa":"Oxapampa|Chontabamba|Huancabamba|Palcazu|Pozuzo|Puerto Bermúdez|Villa Rica|Constitución"},"Piura":{"Piura":"Piura|Castilla|Catacaos|Cura Mori|El Tallan|La Arena|La Unión|Las Lomas|Tambo Grande|Veintiseis de Octubre","Ayabaca":"Ayabaca|Frias|Jilili|Lagunas|Montero|Pacaipampa|Paimas|Sapillica|Sicchez|Suyo","Huancabamba":"Huancabamba|Canchaque|El Carmen de la Frontera|Huarmaca|Lalaquiz|San Miguel de El Faique|Sondor|Sondorillo","Morropón":"Chulucanas|Buenos Aires|Chalaco|La Matanza|Morropon|Salitral|San Juan de Bigote|Santa Catalina de Mossa|Santo Domingo|Yamango","Paita":"Paita|Amotape|Arenal|Colan|La Huaca|Tamarindo|Vichayal","Sullana":"Sullana|Bellavista|Ignacio Escudero|Lancones|Marcavelica|Miguel Checa|Querecotillo|Salitral","Talara":"Pariñas|El Alto|La Brea|Lobitos|Los Organos|Mancora","Sechura":"Sechura|Bellavista de la Unión|Bernal|Cristo Nos Valga|Vice|Rinconada Llicuar"},"Puno":{"Puno":"Puno|Acora|Amantani|Atuncolla|Capachica|Chucuito|Coata|Huata|Mañazo|Paucarcolla|Pichacani|Plateria|San Antonio|Tiquillaca|Vilque","Azángaro":"Azángaro|Achaya|Arapa|Asillo|Caminaca|Chupa|José Domingo Choquehuanca|Muñani|Potoni|Saman|San Anton|San José|San Juan de Salinas|Santiago de Pupuja|Tirapata","Carabaya":"Macusani|Ajoyani|Ayapata|Coasa|Corani|Crucero|Ituata|Ollachea|San Gaban|Usicayos","Chucuito":"Juli|Desaguadero|Huacullani|Kelluyo|Pisacoma|Pomata|Zepita","El Collao":"Ilave|Capazo|Pilcuyo|Santa Rosa|Conduriri","Huancané":"Huancane|Cojata|Huatasani|Inchupalla|Pusi|Rosaspata|Taraco|Vilque Chico","Lampa":"Lampa|Cabanilla|Calapuja|Nicasio|Ocuviri|Palca|Paratia|Pucara|Santa Lucia|Vilavila","Melgar":"Ayaviri|Antauta|Cupi|Llalli|Macari|Nuñoa|Orurillo|Santa Rosa|Umachiri","Moho":"Moho|Conima|Huayrapata|Tilali","San Antonio de Putina":"Putina|Ananea|Pedro Vilca Apaza|Quilcapuncu|Sina","San Román":"Juliaca|Cabana|Cabanillas|Caracoto|San Miguel","Sandia":"Sandia|Cuyocuyo|Limbani|Patambuco|Phara|Quiaca|San Juan del Oro|Yanahuaya|Alto Inambari|San Pedro de Putina Punco","Yunguyo":"Yunguyo|Anapia|Copani|Cuturapi|Ollaraya|Tinicachi|Unicachi"},"San Martín":{"Moyobamba":"Moyobamba|Calzada|Habana|Jepelacio|Soritor|Yantalo","Bellavista":"Bellavista|Alto Biavo|Bajo Biavo|Huallaga|San Pablo|San Rafael","El Dorado":"San José de Sisa|Agua Blanca|San Martín|Santa Rosa|Shatoja","Huallaga":"Saposoa|Alto Saposoa|El Eslabón|Piscoyacu|Sacanche|Tingo de Saposoa","Lamas":"Lamas|Alonso de Alvarado|Barranquita|Caynarachi|Cuñumbuqui|Pinto Recodo|Rumisapa|San Roque de Cumbaza|Shanao|Tabalosos|Zapatero","Mariscal Cáceres":"Juanjuí|Campanilla|Huicungo|Pachiza|Pajarillo","Picota":"Picota|Buenos Aires|Caspisapa|Pilluana|Pucacaca|San Cristóbal|San Hilarión|Shamboyacu|Tingo de Ponasa|Tres Unidos","Rioja":"Rioja|Awajun|Elías Soplin Vargas|Nueva Cajamarca|Pardo Miguel|Posic|San Fernando|Yorongos|Yuracyacu","San Martín":"Tarapoto|Alberto Leveau|Cacatachi|Chazuta|Chipurana|El Porvenir|Huimbayoc|Juan Guerra|La Banda de Shilcayo|Morales|Papaplaya|San Antonio|Sauce|Shapaja","Tocache":"Tocache|Nuevo Progreso|Polvora|Shunte|Uchiza|Santa Lucia"},"Tacna":{"Tacna":"Tacna|Alto de la Alianza|Calana|Ciudad Nueva|Inclan|Pachia|Palca|Pocollay|Sama|Coronel Gregorio Albarracín Lanchipa|La Yarada los Palos","Candarave":"Candarave|Cairani|Camilaca|Curibaya|Huanuara|Quilahuani","Jorge Basadre":"Locumba|Ilabaya|Ite","Tarata":"Tarata|Héroes Albarracín|Estique|Estique-Pampa|Sitajara|Susapaya|Tarucachi|Ticaco"},"Tumbes":{"Tumbes":"Tumbes|Corrales|La Cruz|Pampas de Hospital|San Jacinto|San Juan de la Virgen","Contralmirante Villar":"Zorritos|Casitas|Canoas de Punta Sal","Zarumilla":"Zarumilla|Aguas Verdes|Matapalo|Papayal"},"Ucayali":{"Coronel Portillo":"Calleria|Campoverde|Iparia|Masisea|Yarinacocha|Nueva Requena|Manantay","Atalaya":"Raymondi|Sepahua|Tahuania|Yurua","Padre Abad":"Padre Abad|Irazola|Curimana|Neshuya|Alexander Von Humboldt|Huipoca|Boqueron","Purús":"Purus"}};
const CANALES_CONTACTO = [ { id:'whatsapp', label:'WhatsApp' }, { id:'llamada', label:'Llamada' }, { id:'correo', label:'Correo' } ];
const MEDIOS_CONSENTIMIENTO = [ { id:'firma', label:'Firma en un documento' }, { id:'whatsapp', label:'Por WhatsApp' }, { id:'correo', label:'Por correo' }, { id:'verbal', label:'De palabra o por llamada' } ];
const TEXTO_CONSENTIMIENTO_29733 = 'El cliente autoriza a FG Seguros a guardar y usar sus datos personales para cotizar, emitir y gestionar sus seguros y para contactarlo sobre ellos (Ley 29733 de Protección de Datos Personales).';
// Quién está usando el CRM de verdad (aunque el administrador esté en "ver como"): nombre y correo de acceso
function autorSesionReal(){
  const s = sesionUsuario;
  const nombre = s ? (s.nombre || (s.rol==='admin' ? 'Administrador' : s.rol)) : 'Administrador';
  let correo = '';
  try{ correo = (fbAuth && fbAuth.currentUser && fbAuth.currentUser.email) || ''; }catch(e){}
  return correo ? `${nombre} (${correo})` : nombre;
}
// La fecha de alta y quién registró se ponen solo al crear un cliente. Los clientes antiguos no se tocan.
function marcarAltaCliente(cli, origen){
  if(!cli || cli.fechaAlta) return cli;
  cli.fechaAlta = new Date().toISOString();
  cli.registradoPor = autorSesionReal();
  if(origen) cli.origenAlta = origen;
  return cli;
}
// Altas de clientes antiguos sacadas del historial completo de la nube (solo en memoria: no se guardan en ningún registro)
let altasHistoricasClientes = {};
// Alta de un cliente: la guardada, o la del historial de cambios para clientes antiguos (aprox = true)
function altaCliente(c){
  if(!c) return null;
  if(c.fechaAlta) return { fecha: c.fechaAlta, por: c.registradoPor || '', aprox: false };
  const a = (state.auditoria||[]).filter(x=> x && x.entidad==='cliente' && x.accion==='crear' && x.entidadId===c.id).pop()
    || altasHistoricasClientes[c.id]; // altas de más de 3 meses (se leen aparte del historial completo)
  return a ? { fecha: a.fecha, por: a.autor || '', aprox: true } : null;
}
function extraColsCliente(c){
  const alta = altaCliente(c);
  return [c.departamento||'', c.provincia||'', c.distrito||'', (CANALES_CONTACTO.find(x=>x.id===c.canalPreferido)||{}).label||'',
    c.consentimientoDatos ? 'Sí' : 'No', c.consentimientoFecha ? fmtFechaHora(c.consentimientoFecha) : '',
    alta ? fmtFechaHora(alta.fecha) + (alta.aprox ? ' (historial)' : '') : '', alta ? alta.por : ''];
}
function fmtFechaHora(iso){
  const d = new Date(iso); if(isNaN(d)) return '—';
  return d.toLocaleDateString('es-PE', { day:'2-digit', month:'2-digit', year:'numeric' }) + ' ' + d.toLocaleTimeString('es-PE', { hour:'2-digit', minute:'2-digit' });
}
const esClienteEmpresa = c => !!c && (c.tipoDocumento==='RUC' || /^\d{11}$/.test(String(c.documento||'')));
// La "ciudad" de siempre se sigue llenando a partir del distrito o la provincia, para que listas y filtros sigan igual
function ciudadDesdeUbigeo(dep, prov, dist){
  if(dist && CIUDADES_PERU.includes(dist)) return dist;
  if(prov==='Prov. Const. del Callao') return 'Callao';
  if(prov && CIUDADES_PERU.includes(prov)) return prov;
  return prov || dep || '';
}
function ubigeoTexto(c){ return [c.distrito, c.provincia && c.provincia!==c.distrito ? c.provincia : '', c.departamento && c.departamento!==c.provincia ? c.departamento : ''].filter(Boolean).join(', '); }
// Avisos junto al campo (en vez de ventanas emergentes)
function errorCampo(id, msg){
  const inp = document.getElementById(id);
  if(!inp){ mostrarErrorModal(msg); return; }
  let e = document.getElementById(id + '__err');
  if(!e){ e = document.createElement('div'); e.id = id + '__err'; e.className = 'campo-error'; e.style.cssText = 'color:var(--danger);font-size:12.5px;font-weight:600;margin-top:4px;'; inp.insertAdjacentElement('afterend', e); }
  e.textContent = '⚠ ' + msg;
  inp.style.borderColor = 'var(--danger)';
  try{ inp.focus(); inp.scrollIntoView({ behavior:'smooth', block:'center' }); }catch(_){}
}
function limpiarErrorCampo(id){ const e = document.getElementById(id + '__err'); if(e) e.remove(); const inp = document.getElementById(id); if(inp) inp.style.borderColor = ''; }
function limpiarErroresCampo(){ document.querySelectorAll('.campo-error').forEach(e=> limpiarErrorCampo(e.id.replace(/__err$/,''))); }


let state = { clientes: [], asesores: [], ventas: [], siniestros: [], folioVenta: 0, folioSiniestro: 0, metas: { general: 0, porAsesor: {} }, aseguradoras: ASEGURADORAS_DEFAULT.slice(), oficinas: [], tipoCambio: 3.75, productosPersonalizados: [], tema: 'claro', auth: { email: 'asesorespecializado18@gmail.com', dni: '46806411', passwordHash: null } };
let sesionIniciada = false;
let sesionUsuario = null; // { rol:'admin' } o { rol:'asesor', asesorId, nombre } o { rol:'ejecutiva', ejecutivaId, nombre }
let vistaComo = null; // simulación de "Ver como" para el administrador: { rol:'asesor', asesorId, nombre } | { rol:'ejecutiva', ejecutivaId, nombre } | null
function sesionEfectiva(){
  if(vistaComo && sesionUsuario && sesionUsuario.rol==='admin') return vistaComo;
  return sesionUsuario;
}
function esAsesorSesion(){ const s = sesionEfectiva(); return !!(s && s.rol==='asesor'); }
function esEjecutivaSesion(){ const s = sesionEfectiva(); return !!(s && s.rol==='ejecutiva'); }
function puedeDescargar(){ return !esEjecutivaSesion(); }
// Permiso puntual por ejecutiva: solo el reporte Excel de Siniestros (activo por defecto; el administrador lo puede quitar en su ficha)
function puedeDescargarSiniestros(){
  if(!esEjecutivaSesion()) return true;
  const s = sesionEfectiva();
  const e = (state.ejecutivas||[]).find(x=>x.id===s.ejecutivaId);
  return !!(e && e.activo!==false && e.descargaSiniestros!==false);
}
function puedeVerFinanzasFG(){ return !esAsesorSesion() && !esEjecutivaSesion(); }
function asegurarIdsHistorial(){
  if(!Array.isArray(state.auditoria)) state.auditoria = [];
  if(!Array.isArray(state.papelera)) state.papelera = [];
  // id determinístico para registros antiguos: si dos dispositivos migran a la vez, no se duplican
  const idDe = o => { const t = JSON.stringify(o); let h = 5381; for(let i=0;i<t.length;i++){ h = ((h<<5)+h + t.charCodeAt(i))|0; } return 'h' + (h>>>0).toString(36); };
  state.auditoria.forEach(a=>{ if(!a.id) a.id = idDe(a); });
  state.papelera.forEach(p=>{ if(!p.id) p.id = idDe(p); });
}
function ordenarHistorial(){
  state.auditoria.sort((a,b)=> String(b.fecha||'').localeCompare(String(a.fecha||'')));
  state.papelera.sort((a,b)=> String(b.eliminadoFecha||'').localeCompare(String(a.eliminadoFecha||'')));
}
function descSegAud(s){ const cli = s && s.clienteId && state.clientes.find(c=>c.id===s.clienteId); return s ? `${cli?cli.nombre:(s.clienteNombre||'prospecto')}${s.producto?' ('+prodLabel(s.producto)+')':''}` : ''; }
function descVentaAud(v){ const cli = v && state.clientes.find(c=>c.id===v.clienteId); return v ? `${folioV(v.folio)} — ${cli?cli.nombre:''}` : ''; }
// Autor de la auditoría y de la papelera: siempre la persona que de verdad usa el CRM. Si el administrador está en
// "Ver como", queda a su nombre con la aclaración de a quién estaba viendo (antes quedaba a nombre del asesor simulado).
function autorAuditoria(){
  const s = sesionUsuario;
  const nombre = s ? (s.nombre || (s.rol==='admin' ? 'Administrador' : s.rol)) : 'Administrador';
  const vc = (s && s.rol==='admin' && vistaComo) ? vistaComo : null;
  return { autor: nombre, rol: s ? s.rol : 'admin', vistaComo: vc ? (vc.nombre || vc.rol) : '' };
}
// El historial de cambios ya no se recorta: todo queda guardado en la nube (colección crm_auditoria).
// Al abrir el CRM solo se cargan los últimos meses (ver AUDITORIA_MESES_EN_PANTALLA); lo anterior se consulta
// con "Ver historial completo".
const AUDITORIA_MESES_EN_PANTALLA = 3;
function fechaCorteAuditoria(){ const d = new Date(); d.setMonth(d.getMonth() - AUDITORIA_MESES_EN_PANTALLA); return d.toISOString(); }
function registrarAuditoria(accion, entidad, entidadId, descripcion){
  if(!state.auditoria) state.auditoria = [];
  const a = autorAuditoria();
  const reg = { id: uid(), fecha: new Date().toISOString(), autor: a.autor, rol: a.rol, accion, entidad, entidadId, descripcion };
  if(a.vistaComo) reg.vistaComo = a.vistaComo;
  state.auditoria.unshift(reg);
  // Sin nube (modo local) el historial vive solo en este equipo: ahí sí se limita para no llenar el almacenamiento del navegador
  if(!fbDb && state.auditoria.length>3000) state.auditoria.length = 3000;
}
// La papelera vive dentro del documento principal de la nube (máx. 1 MB), así que nunca debe guardar
// archivos incrustados: el campo antiguo "polizaPDFData" (PDF en base64) se quita al enviar a la papelera.
function limpiarDatosPapelera(datos){
  if(!datos || typeof datos!=='object') return datos;
  const copia = Object.assign({}, datos);
  if(copia.polizaPDFData){ delete copia.polizaPDFData; copia.polizaPDFQuitadoDePapelera = true; }
  return copia;
}
function depurarPapelera(){
  if(!Array.isArray(state.papelera)) { state.papelera = []; return; }
  const limite = Date.now() - 30*86400000;
  state.papelera = state.papelera
    .filter(p=> new Date(p.eliminadoFecha).getTime() >= limite)
    .map(p=> (p.datos && p.datos.polizaPDFData) ? Object.assign({}, p, { datos: limpiarDatosPapelera(p.datos) }) : p);
}
function moverAPapelera(entidad, id, datos){
  if(!state.papelera) state.papelera = [];
  const a = autorAuditoria();
  const autor = a.vistaComo ? `${a.autor} (viendo como ${a.vistaComo})` : a.autor;
  state.papelera.unshift({ id: uid(), entidad, entidadId: id, datos: limpiarDatosPapelera(datos), eliminadoPor: autor, eliminadoFecha: new Date().toISOString() });
  depurarPapelera();
}
function claveTasa(aseguradora, tipoProducto){ return (aseguradora||'') + '||' + (tipoProducto||''); }
function pctVigente(tasaObj, fecha){
  if(!tasaObj) return null;
  if(!tasaObj.historial || !tasaObj.historial.length) return tasaObj.pct;
  const f = fecha || todayISO();
  const ordenado = tasaObj.historial.filter(h=>h).slice().sort((a,b)=> String(a.desde||'').localeCompare(String(b.desde||'')));
  if(!ordenado.length) return tasaObj.pct;
  let vigente = ordenado[0];
  for(const h of ordenado){ if(String(h.desde||'') <= f) vigente = h; else break; }
  return vigente.pct;
}
function pctActual(tasaObj){
  if(!tasaObj) return null;
  if(!tasaObj.historial || !tasaObj.historial.length) return tasaObj.pct;
  const ordenado = tasaObj.historial.filter(h=>h).slice().sort((a,b)=> String(a.desde||'').localeCompare(String(b.desde||'')));
  return ordenado.length ? ordenado.slice(-1)[0].pct : tasaObj.pct;
}
function pctFGVigente(tasaObj, fecha){
  if(!tasaObj) return null;
  if(!tasaObj.historial || !tasaObj.historial.length) return tasaObj.pctFG || null;
  const f = fecha || todayISO();
  const ordenado = tasaObj.historial.filter(h=>h).slice().sort((a,b)=> String(a.desde||'').localeCompare(String(b.desde||'')));
  if(!ordenado.length) return tasaObj.pctFG || null;
  let vigente = ordenado[0];
  for(const h of ordenado){ if(String(h.desde||'') <= f) vigente = h; else break; }
  return vigente.pctFG || null;
}
function pctFGActual(tasaObj){
  if(!tasaObj) return null;
  if(!tasaObj.historial || !tasaObj.historial.length) return tasaObj.pctFG || null;
  const ordenado = tasaObj.historial.filter(h=>h).slice().sort((a,b)=> String(a.desde||'').localeCompare(String(b.desde||'')));
  return ordenado.length ? (ordenado.slice(-1)[0].pctFG || null) : (tasaObj.pctFG || null);
}
function generarTasasDesdeHistorial(){
  const grupos = {};
  state.ventas.filter(v=> esSeguro(v.tipoProducto) && v.modoComisionAseguradora!=='fijo' && (v.porcentajeComisionAseguradora||0)>0 && v.aseguradora).forEach(v=>{
    const clave = claveTasa(v.aseguradora, v.tipoProducto);
    if(!grupos[clave]) grupos[clave] = { pcts:{}, pctsFG:{} };
    const pctRedondeado = Math.round(v.porcentajeComisionAseguradora*10)/10;
    grupos[clave].pcts[pctRedondeado] = (grupos[clave].pcts[pctRedondeado]||0) + 1;
    const pctFGRedondeado = Math.round((v.porcentajeFG||70)*10)/10;
    grupos[clave].pctsFG[pctFGRedondeado] = (grupos[clave].pctsFG[pctFGRedondeado]||0) + 1;
  });
  if(!state.tasasComision) state.tasasComision = {};
  let generadas = 0;
  Object.entries(grupos).forEach(([clave, datos])=>{
    if(state.tasasComision[clave]) return;
    const pctMasFrecuente = Object.entries(datos.pcts).sort((a,b)=>b[1]-a[1])[0][0];
    const pctFGMasFrecuente = Object.entries(datos.pctsFG).sort((a,b)=>b[1]-a[1])[0][0];
    state.tasasComision[clave] = { historial: [{ pct: parseFloat(pctMasFrecuente), pctFG: parseFloat(pctFGMasFrecuente), desde: todayISO() }] };
    generadas++;
  });
  return generadas;
}
function ventasPendientesDeTasa(){ return state.ventas.filter(v=> v.estadoTasa==='pendiente'); }
function abrirTasasComision(){
 try {
  if(!state.tasasComision) state.tasasComision = {};
  const tasas = state.tasasComision;
  const host = document.createElement('div'); host.id = 'tasasComisionHost';
  let productos = [];
  try { productos = todosLosProductos().filter(r=>r && r.categoria==='seguro'); } catch(e){ productos = []; }
  const pintar = () => {
    try {
    const claves = Object.keys(tasas).filter(k=>tasas[k]).sort();
    let pendientes = [];
    try { pendientes = ventasPendientesDeTasa(); } catch(e){ pendientes = []; }
    const aseguradorasLista = (state.aseguradoras||[]).filter(a=>a && typeof a==='string').slice().sort((a,b)=>a.localeCompare(b,'es',{sensitivity:'base'}));
    host.innerHTML = `
      <div class="modal-backdrop"><div class="modal">
        <h2>⚙ Tasas de comisión por aseguradora y producto</h2>
        <p class="modal-hint">Cuando tu ejecutiva registre una venta con esta combinación, la comisión se calcula sola con este %. Si una combinación no está aquí, la venta queda marcada "pendiente de tasa" para que tú la completes editándola. Si cambias un %, la fecha de hoy queda guardada como su inicio de vigencia — las ventas anteriores conservan la tasa que tenían.</p>
        ${pendientes.length>0 ? `<div class="card" style="padding:10px 14px;margin-bottom:14px;border:1px solid var(--border);background:var(--danger-soft, #fdeeee);"><b>${pendientes.length}</b> venta(s) registrada(s) por tu ejecutiva están pendientes de tasa — edítalas para completar el % de comisión.</div>` : ''}
        <div style="margin-bottom:12px;"><button class="btn btn-sm" id="btnGenerarTasas">Generar tasas desde tu historial de ventas</button></div>
        <div class="card" style="padding:0;max-height:280px;overflow-y:auto;margin-bottom:16px;">
          <table><thead><tr><th>Aseguradora</th><th>Producto</th><th>% Comisión (vigente)</th><th>% FG</th><th>Desde</th><th></th></tr></thead><tbody>
            ${claves.length===0 ? `<tr class="empty-row"><td colspan="6">Aún no hay tasas configuradas.</td></tr>` : claves.map(clave=>{
              const partes = clave.split('||');
              const aseg = partes[0]||'—'; const prod = partes[1]||'';
              const t = tasas[clave] || {};
              const hist = (t.historial||[]).filter(h=>h && h.desde);
              const ultima = hist.length ? hist.slice().sort((a,b)=>String(a.desde).localeCompare(String(b.desde))).slice(-1)[0] : null;
              const desde = ultima ? fmtDate(ultima.desde) : '—';
              const historialPrevio = hist.length>1 ? `<div class="hint" style="margin-top:2px;">Antes: ${hist.slice().sort((a,b)=>String(a.desde).localeCompare(String(b.desde))).slice(0,-1).map(h=>`${h.pct}% / FG ${h.pctFG||70}% (desde ${fmtDate(h.desde)})`).join(', ')}</div>` : '';
              let etiquetaProd = prod;
              try { etiquetaProd = prodInfo(prod).label; } catch(e){}
              return `<tr><td>${aseg}</td><td>${etiquetaProd}</td><td><input type="number" step="0.01" min="0.1" max="70" value="${pctActual(t)||''}" data-tasa-pct="${clave}" style="width:80px;">${historialPrevio}</td><td><input type="number" step="1" min="1" max="100" value="${pctFGActual(t)||70}" data-tasa-pctfg="${clave}" style="width:70px;"></td><td>${desde}</td><td><button class="btn btn-ghost btn-sm" data-tasa-borrar="${clave}">✕</button></td></tr>`;
            }).join('')}
          </tbody></table>
        </div>
        <div class="panel-title" style="margin-top:0;">Agregar nueva tarifa</div>
        <div class="field-row">
          <div class="field"><label>Aseguradora</label><select id="tasaNuevaAseguradora"><option value="">Seleccionar…</option>${aseguradorasLista.map(a=>`<option value="${a}">${a}</option>`).join('')}</select></div>
          <div class="field"><label>Producto</label><select id="tasaNuevoProducto">${productos.map(p=>`<option value="${p.id}" ${['sctr_pension','sctr_salud','vida_ley'].includes(p.id)?'data-laboral="1"':''}>${p.label}</option>`).join('')}</select></div>
          <div class="field" style="flex:0;"><label>% Aseguradora</label><input type="number" step="0.01" min="0.1" max="70" id="tasaNuevoPct" style="width:80px;" placeholder="Ej. 18"></div>
          <div class="field" style="flex:0;"><label>% FG</label><input type="number" step="1" min="1" max="100" id="tasaNuevoPctFG" style="width:70px;" value="70"></div>
          <div class="field" style="flex:0;"><button class="btn" id="btnAgregarTasa" style="white-space:nowrap;">+ Agregar</button></div>
        </div>
        <div class="modal-actions"><button class="btn btn-primary" id="tasasComisionGuardar">Guardar cambios</button><button class="btn" id="tasasComisionCerrar">Cerrar</button></div>
      </div></div>`;
    document.getElementById('tasasComisionCerrar').onclick = () => host.remove();
    const selProductoNuevo = document.getElementById('tasaNuevoProducto');
    if(selProductoNuevo) selProductoNuevo.onchange = () => {
      const opt = selProductoNuevo.options[selProductoNuevo.selectedIndex];
      document.getElementById('tasaNuevoPctFG').value = (opt && opt.dataset.laboral) ? 60 : 70;
    };
    const btnGen = document.getElementById('btnGenerarTasas'); if(btnGen) btnGen.onclick = () => {
      let n = 0;
      try { n = generarTasasDesdeHistorial(); save(); } catch(e){ alert('No se pudo generar automáticamente: '+e.message); }
      alert(n>0 ? `Se generaron ${n} tarifa(s) nueva(s) a partir de tu historial de ventas.` : 'No se encontraron combinaciones nuevas en tu historial (o ya estaban todas configuradas).');
      pintar();
    };
    host.querySelectorAll('[data-tasa-borrar]').forEach(b=> b.onclick = () => { delete tasas[b.dataset.tasaBorrar]; state.tasasComision = tasas; save(); pintar(); });
    const btnAdd = document.getElementById('btnAgregarTasa'); if(btnAdd) btnAdd.onclick = () => {
      const aseg = document.getElementById('tasaNuevaAseguradora').value;
      const prod = document.getElementById('tasaNuevoProducto').value;
      const pct = parseFloat(document.getElementById('tasaNuevoPct').value)||0;
      const pctFG = parseFloat(document.getElementById('tasaNuevoPctFG').value)||70;
      if(!aseg || !pct){ alert('Selecciona la aseguradora e ingresa el % de comisión.'); return; }
      tasas[claveTasa(aseg, prod)] = { historial: [{ pct, pctFG, desde: todayISO() }] };
      state.tasasComision = tasas;
      save();
      pintar();
    };
    document.getElementById('tasasComisionGuardar').onclick = () => {
      const pctPorClave = {}; const pctFGPorClave = {};
      host.querySelectorAll('[data-tasa-pct]').forEach(inp=> pctPorClave[inp.dataset.tasaPct] = parseFloat(inp.value)||0);
      host.querySelectorAll('[data-tasa-pctfg]').forEach(inp=> pctFGPorClave[inp.dataset.tasaPctfg] = parseFloat(inp.value)||70);
      Object.keys(pctPorClave).forEach(clave=>{
        const v = pctPorClave[clave];
        const vFG = pctFGPorClave[clave] || 70;
        if(v<=0) return;
        const actual = pctActual(tasas[clave]);
        const actualFG = pctFGActual(tasas[clave]) || 70;
        if(v===actual && vFG===actualFG) return;
        if(!tasas[clave] || !tasas[clave].historial) tasas[clave] = { historial: (tasas[clave]&&tasas[clave].pct) ? [{ pct: tasas[clave].pct, pctFG: tasas[clave].pctFG||70, desde: '2000-01-01' }] : [] };
        tasas[clave].historial.push({ pct: v, pctFG: vFG, desde: todayISO() });
      });
      state.tasasComision = tasas;
      save();
      host.remove();
    };
    } catch(e) {
      host.innerHTML = `<div class="modal-backdrop"><div class="modal">
        <h2>⚙ Tasas de comisión</h2>
        <p class="modal-hint">Ocurrió un error inesperado al abrir esta pantalla. Manda esta descripción a soporte:</p>
        <div class="card" style="padding:12px;background:var(--danger-soft, #fdeeee);font-family:monospace;font-size:12px;">${(e && e.message) || 'Error desconocido'}</div>
        <div class="modal-actions"><button class="btn" id="tasasComisionCerrarError">Cerrar</button></div>
      </div></div>`;
      document.getElementById('tasasComisionCerrarError').onclick = () => host.remove();
    }
  };
  document.getElementById('crm-app').appendChild(host);
  pintar();
 } catch(e) {
   alert('❌ ERROR REAL en Tasas de Comisión:\n\n' + (e && e.message) + '\n\n' + (e && e.stack ? e.stack.split('\n').slice(0,4).join('\n') : ''));
 }
}
function clientePerteneceAAsesor(c){
  if(!esAsesorSesion()) return true;
  const miId = sesionEfectiva().asesorId;
  return c.asesorAsignado===miId || state.ventas.some(v=>v.clienteId===c.id && v.asesorId===miId);
}
function misVentas(arr){ return esAsesorSesion() ? arr.filter(v=>v.asesorId===sesionEfectiva().asesorId) : arr; }
let tab = 'dashboard';
let editing = null;
let pendingPolizaPDF; // undefined = sin cambios, null = quitar, {name,dataUrl} = nuevo archivo
let charts = {};
let rankingPeriodo = 'mes';

const uid = () => Math.random().toString(36).slice(2,10);
function similitudNombres(a, b){
  const s1 = String(a||'').toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const s2 = String(b||'').toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(!s1 || !s2) return 0;
  if(s1===s2) return 1;
  const len1 = s1.length, len2 = s2.length;
  const dp = Array.from({length:len1+1}, (_,i)=>[i, ...Array(len2).fill(0)]);
  for(let j=0;j<=len2;j++) dp[0][j]=j;
  for(let i=1;i<=len1;i++){
    for(let j=1;j<=len2;j++){
      dp[i][j] = s1[i-1]===s2[j-1] ? dp[i-1][j-1] : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
    }
  }
  const dist = dp[len1][len2];
  return 1 - dist / Math.max(len1, len2);
}
// Documento de identidad: se guarda sin espacios ni guiones, en mayúsculas.
function normDocumento(doc){ return String(doc||'').replace(/[\s.\-]/g,'').toUpperCase(); }
// Devuelve un mensaje de error si el documento no es válido para su tipo, o '' si está bien.
function validarDocumento(tipo, doc){
  if(!doc) return 'El N° de documento es obligatorio (DNI, RUC, Carné de Extranjería o pasaporte). Así se evita registrar al mismo cliente dos veces.';
  if(tipo==='DNI' && !/^\d{8}$/.test(doc)) return `El DNI debe tener 8 dígitos (escribiste ${doc.length}).`;
  if(tipo==='RUC' && !/^(10|15|16|17|20)\d{9}$/.test(doc)) return 'El RUC debe tener 11 dígitos y empezar con 10, 15, 16, 17 o 20.';
  if(tipo==='CE' && !/^[A-Z0-9]{8,12}$/.test(doc)) return 'El Carné de Extranjería debe tener entre 8 y 12 caracteres (letras o números).';
  if(tipo==='PASAPORTE' && !/^[A-Z0-9]{5,15}$/.test(doc)) return 'El pasaporte debe tener entre 5 y 15 caracteres (letras o números).';
  return '';
}
function buscarClientesDuplicados(nombre, documento, excluirId){
  return state.clientes.filter(c=>{
    if(c.id===excluirId) return false;
    const mismoDoc = documento && c.documento && normDocumento(c.documento)===normDocumento(documento);
    const nombreSimilar = similitudNombres(c.nombre, nombre) >= 0.87;
    return mismoDoc || nombreSimilar;
  });
}
const fmtMoney = n => 'S/ ' + (Number(n)||0).toLocaleString('es-PE', {minimumFractionDigits:2, maximumFractionDigits:2});
const fmtUSD = n => 'US$ ' + (Number(n)||0).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
const fmtMonedaVal = (n, moneda) => moneda==='USD' ? fmtUSD(n) : fmtMoney(n);
function aSoles(v){ return v.moneda==='USD' ? (Number(v.comisionTotal)||0) * (Number(state.tipoCambio)||1) : (Number(v.comisionTotal)||0); }
function fmtDual(v){
  const base = fmtMonedaVal(v.comisionTotal, v.moneda);
  if(v.moneda==='USD') return base + ' <span class="hint" style="display:inline;">(' + fmtMoney(aSoles(v)) + ')</span>';
  return base;
}
const fmtDate = d => { if(!d) return '—'; const [y,m,day]=d.split('-'); return `${day}/${m}/${y}`; };
const monthKey = d => d ? d.slice(0,7) : '';
const monthLabel = (key) => { const [y,m]=key.split('-'); const names=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']; return names[parseInt(m,10)-1]+' '+y.slice(2); };
// Fecha de hoy en la hora local (antes usaba la hora UTC: después de las 7 p. m. en Lima marcaba el día siguiente)
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const addYears = (d,n) => { const dt = new Date(d); dt.setFullYear(dt.getFullYear()+n); return dt.toISOString().slice(0,10); };
const addDaysISO = (d,n) => { const dt = new Date(d); dt.setDate(dt.getDate()+n); return dt.toISOString().slice(0,10); };
const daysUntil = (d) => Math.ceil((new Date(d) - new Date(todayISO())) / 86400000);

function normalizarTelefonoPeru(tel){
  let n = String(tel||'').replace(/[^\d]/g,'');
  if(!n) return '';
  if(n.startsWith('51') && n.length>=11) return n;
  if(n.startsWith('0')) n = n.slice(1);
  if(n.length===9) return '51'+n;
  return n;
}
function linkWhatsApp(telefono, mensaje){
  const n = normalizarTelefonoPeru(telefono);
  const base = n ? `https://wa.me/${n}` : `https://wa.me/`;
  return `${base}?text=${encodeURIComponent(mensaje)}`;
}
// Protocolo de choque: lo que el cliente debe hacer si choca, para que el siniestro no se rechace por documentación o plazo
function mensajeProtocoloChoque(cli, v){
  const nombre = cli ? String(cli.nombre||'').split(/\s+/).slice(0,1).join(' ') || cli.nombre : '';
  const placa = v && v.vehPlaca ? ` de placa ${v.vehPlaca}` : '';
  const aseg = v && v.aseguradora ? v.aseguradora : 'su aseguradora';
  return `Hola${nombre ? ' '+nombre : ''}, le escribimos de FG Seguros. Guarde este mensaje: es lo que debe hacer si tiene un choque con su vehículo${placa}.\n\n`
    + `1️⃣ Mantenga la calma, encienda las luces de emergencia y tome fotos y video del lugar, de los vehículos y de las placas.\n`
    + `2️⃣ Llame a la central de emergencias de ${aseg} (el número está en su póliza) y avísenos a este WhatsApp. El aviso debe hacerse dentro de las 24 horas.\n`
    + `3️⃣ No pacte, no firme nada ni acepte responsabilidad con el otro conductor. Solo pida sus datos: nombre, DNI, placa y SOAT.\n`
    + `4️⃣ Haga la denuncia policial en la comisaría del sector.\n`
    + `5️⃣ Pase el dosaje etílico de inmediato, en las primeras horas. Es obligatorio: sin él la aseguradora puede rechazar el siniestro.\n`
    + `6️⃣ No lleve el vehículo a reparar sin la autorización de la aseguradora.\n\n`
    + `Ante cualquier duda, escríbanos. Estamos para ayudarle.`;
}
const PRODUCTOS_CON_PROTOCOLO = ['seguros_vehiculares','soat'];
// Requisitos al emitir: sin ellos la aseguradora puede rechazar un siniestro. Se controlan en las ventas registradas desde REQUISITOS_DESDE.
const REQUISITOS_EMISION = {
  inspeccion: { label:'Inspección vehicular realizada', corto:'inspección vehicular' },
  dps: { label:'DPS (declaración personal de salud) firmada', corto:'DPS' },
  trama: { label:'Continuidad confirmada en la trama de desgravamen', corto:'continuidad en la trama' },
};
const REQUISITOS_POR_PRODUCTO = { seguros_vehiculares:['inspeccion'], desgravamen:['dps','trama'], salud:['dps'], eps:['dps'], seguro_oncologico:['dps'], seguro_oncologico_plus:['dps'] };
const REQUISITOS_DESDE = '2026-10-28';
const requisitosDe = tipoProducto => REQUISITOS_POR_PRODUCTO[tipoProducto] || [];
function requisitosFaltantes(v){
  const req = v.requisitos || {};
  return requisitosDe(v.tipoProducto).filter(k=> !req[k]);
}
// Solo cuenta para el control las pólizas vigentes registradas desde que existe (las antiguas se pueden marcar, pero no alertan)
const requisitosControlados = v => ventaActiva(v) && !esEndoso(v) && requisitosDe(v.tipoProducto).length>0 && (v.fechaVenta||'') >= REQUISITOS_DESDE;
function obtenerWhatsAppAdmin(){
  if(state.auth.whatsappAdmin) return state.auth.whatsappAdmin;
  const num = prompt('Escribe tu número de WhatsApp (con o sin +51), para poder mandarte avisos:');
  if(num && num.trim()){ state.auth.whatsappAdmin = num.trim(); save(); return num.trim(); }
  return '';
}
const folioV = n => 'V-' + String(n).padStart(4,'0');
const folioP = n => 'P-' + String(n).padStart(4,'0');

function exportExcel(filename, headers, rows){
  if(esEjecutivaSesion()){ alert('Tu perfil no tiene permiso para descargar archivos.'); return; }
  try{
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Datos');
    XLSX.writeFile(wb, filename);
  }catch(e){ console.error('No se pudo exportar', e); alert('No se pudo generar el Excel.'); }
}

function comisionAsesor(v){
  if(v.tipoComisionAsesor==='porcentaje') return (Number(v.comisionTotal)||0) * (Number(v.valorComisionAsesor)||0) / 100;
  if(v.tipoComisionAsesor==='fijo') return Number(v.valorComisionAsesor)||0;
  return 0;
}
function comisionFG(v){ return (Number(v.comisionTotal)||0) * ((Number(v.porcentajeFG)||70)/100); }
// ---- Pagos de comisión recibidos (cada línea de un reporte de Alta, cuotas, extornos) ----
function pagosDe(v){ return Array.isArray(v.pagosComision) ? v.pagosComision : []; }
function totalPagado(v){ return pagosDe(v).reduce((s,p)=> s + (Number(p.monto)||0), 0); }
// Comisión FG cobrada en un mes (YYYY-MM), separada por moneda. Si la venta tiene pagos registrados se
// suman sus pagos de ese mes; si no, se usa la comisión completa en la fecha de cobro (como antes).
function cobradoEnMes(ventas, ym){
  const r = { PEN:0, USD:0, ventas:[] };
  ventas.forEach(v=>{
    const pagos = pagosDe(v);
    if(pagos.length){
      let hay = false;
      pagos.forEach(p=>{ if((p.fecha||'').slice(0,7)===ym){ r[(p.moneda||v.moneda)==='USD'?'USD':'PEN'] += Number(p.monto)||0; hay = true; } });
      if(hay) r.ventas.push(v);
    } else if(estadoCobro(v)==='cobrado' && (v.fechaCobroFG||'').slice(0,7)===ym){
      r[v.moneda==='USD'?'USD':'PEN'] += comisionFG(v); r.ventas.push(v);
    }
  });
  return r;
}
// ¿La venta ya tiene este pago? Misma fecha y mismo monto. Si los dos pagos traen referencia de línea del reporte
// (ref), solo es el mismo cuando la referencia coincide: así dos líneas idénticas de un reporte no se pierden.
function pagoYaExiste(v, pago){
  const monto = Math.round((Number(pago.monto)||0)*100)/100;
  return pagosDe(v).some(p=> p.fecha===pago.fecha && Math.abs((Number(p.monto)||0)-monto)<0.005 && (!pago.ref || !p.ref || p.ref===pago.ref));
}
// Registra un pago evitando duplicados (ver pagoYaExiste). Devuelve true si lo agregó.
function registrarPagoComision(v, pago){
  if(!Array.isArray(v.pagosComision)) v.pagosComision = [];
  const monto = Math.round((Number(pago.monto)||0)*100)/100;
  if(pagoYaExiste(v, pago)) return false;
  v.pagosComision.push(Object.assign({ id: uid(), fecha: pago.fecha, monto, moneda: pago.moneda || v.moneda || 'PEN', reporte: pago.reporte || '', nota: pago.nota || '' }, pago.ref ? { ref: pago.ref } : {}));
  v.pagosComision.sort((a,b)=> (a.fecha||'').localeCompare(b.fecha||''));
  sincronizarEstadoCobro(v);
  return true;
}
// ---- Estado de cobro a Alta: pendiente, parcial o cobrado ----
// Antes una venta pasaba a «cobrado» con el primer pago, aunque fuera una sola cuota. Ahora se compara lo pagado
// (en la moneda de la venta) con la comisión FG esperada. Unos céntimos o una diferencia menor al 2 % se aceptan.
// «Dar por cobrado» (cobroCerrado) cierra una venta con diferencia aceptada; sin pagos registrados se respeta el estado
// guardado (las marcas manuales antiguas siguen igual).
function pagadoMismaMoneda(v){ const m = v.moneda==='USD' ? 'USD' : 'PEN'; return pagosDe(v).filter(p=> ((p.moneda||v.moneda)==='USD' ? 'USD' : 'PEN')===m).reduce((s,p)=> s + (Number(p.monto)||0), 0); }
function toleranciaCobro(esperado){ return Math.max(1, (Number(esperado)||0) * 0.02); }
function estadoCobro(v){
  if(v.cobroCerrado) return 'cobrado';
  const pagos = pagosDe(v);
  if(!pagos.length) return v.estadoCobroFG==='cobrado' ? 'cobrado' : 'pendiente';
  const pagado = pagadoMismaMoneda(v), esperado = comisionFG(v);
  if(pagado <= 0.005) return pagos.some(p=>(Number(p.monto)||0)>0) ? 'cobrado' : 'pendiente'; // solo pagos en otra moneda: no se puede comparar
  if(!(esperado > 0)) return 'cobrado';
  return pagado >= esperado - toleranciaCobro(esperado) ? 'cobrado' : 'parcial';
}
// Lo que falta cobrar a Alta de esta venta (0 si ya está cobrada)
function saldoCobro(v){
  if(estadoCobro(v)==='cobrado') return 0;
  return Math.max(0, comisionFG(v) - Math.max(0, pagadoMismaMoneda(v)));
}
// Diferencia entre lo pagado y lo esperado (negativa = falta, positiva = pagó de más). null si no hay pagos que comparar.
function diferenciaCobro(v){
  if(!pagosDe(v).length) return null;
  return Math.round((pagadoMismaMoneda(v) - comisionFG(v))*100)/100;
}
// ¿Alta pagó distinto de lo esperado? Las pólizas en cuotas con cobro parcial no cuentan (Alta paga a medida que el cliente paga),
// ni las que ya se dieron por cobradas con su motivo.
function tieneDiferenciaCobro(v){
  const dif = diferenciaCobro(v);
  if(dif===null || v.cobroCerrado || Math.abs(dif) <= toleranciaCobro(comisionFG(v))) return false;
  if(dif<0 && v.formaPago && v.formaPago!=='contado') return false;
  return true;
}
const ETIQUETA_COBRO = { pendiente:'Pendiente', parcial:'Cobro parcial', cobrado:'Cobrado' };
const CLASE_COBRO = { pendiente:'pill-red', parcial:'pill-gold', cobrado:'pill-green' };
// Guarda el estado calculado en la venta (para respaldos y otras pantallas). La fecha de cobro es la del pago que completó la comisión.
function sincronizarEstadoCobro(v){
  const estado = estadoCobro(v);
  if(!pagosDe(v).length && !v.cobroCerrado) return estado;
  if(estado==='cobrado'){
    if(v.estadoCobroFG!=='cobrado' || !v.fechaCobroFG){
      const fechas = pagosDe(v).map(p=>p.fecha).filter(Boolean).sort();
      v.fechaCobroFG = v.cobroCerradoFecha && v.cobroCerrado ? v.cobroCerradoFecha : (fechas.at(-1) || todayISO());
    }
  } else v.fechaCobroFG = '';
  v.estadoCobroFG = estado;
  return estado;
}
function comisionEmpresa(v){ return comisionFG(v) - comisionAsesor(v); }
function comisionTotalSoles(v){ return v.moneda==='USD' ? (Number(v.comisionTotal)||0)*(Number(state.tipoCambio)||1) : (Number(v.comisionTotal)||0); }
function comisionAsesorSoles(v){ return v.moneda==='USD' ? comisionAsesor(v)*(Number(state.tipoCambio)||1) : comisionAsesor(v); }
function comisionFGSoles(v){ return v.moneda==='USD' ? comisionFG(v)*(Number(state.tipoCambio)||1) : comisionFG(v); }
function resumenComisiones(ventas){
  let asesorPEN=0, asesorUSD=0, fgPEN=0, fgUSD=0;
  ventas.forEach(v=>{
    if(v.moneda==='USD'){ asesorUSD += comisionAsesor(v); fgUSD += comisionFG(v); }
    else { asesorPEN += comisionAsesor(v); fgPEN += comisionFG(v); }
  });
  return { asesorPEN, asesorUSD, fgPEN, fgUSD, netoPEN: fgPEN-asesorPEN, netoUSD: fgUSD-asesorUSD };
}
function bloqueFlujoGlobal(label, montoPEN, montoUSD, color, grande, soloPEN){
  return `<div style="background:${color};color:#fff;padding:${grande?'18px 14px':'12px 10px'};">
    <div style="font-size:${grande?'11.5px':'10.5px'};text-transform:uppercase;letter-spacing:.03em;opacity:0.88;line-height:1.3;">${label}</div>
    ${soloPEN ? '' : `<div class="num" style="font-size:${grande?'21px':'16px'};font-weight:700;margin-top:6px;">${fmtUSD(montoUSD)}</div>`}
    <div class="num" style="font-size:${grande?(soloPEN?'21px':'17px'):(soloPEN?'16px':'13.5px')};font-weight:${soloPEN?'700':'600'};opacity:${soloPEN?'1':'0.92'};margin-top:${soloPEN?'6px':'0'};">${fmtMoney(montoPEN)}</div>
  </div>`;
}
// Variación porcentual con flecha (verde si sube, rojo si baja), siempre comparando la misma moneda
function variacionHtml(actual, anterior, etiqueta, fmt){
  if(!(anterior>0)) return '';
  const pct = Math.round((actual - anterior) / anterior * 100);
  const color = pct>=0 ? '#3D6B52' : '#B8483A';
  const txt = pct>300 ? `más de 4 veces ${etiqueta}` : `${Math.abs(pct)}% vs ${etiqueta}`;
  return `<span style="color:${color};font-weight:600;white-space:nowrap;" title="${etiqueta}: ${(fmt||fmtMoney)(anterior)}">${pct>=0?'▲':'▼'} ${txt}</span>`;
}
// extra (opcional): { cobrado:{PEN,USD}, cobradoPrev:{PEN,USD}, generadoPrev:{fgPEN,fgUSD}, porCobrar:{PEN,USD}, prevLabel }
// Soles y dólares se muestran siempre por separado (no se convierten ni se suman entre sí).
function seccionFlujoGlobal(titulo, res, grande, soloPEN, extra){
  const hayAsesores = (res.asesorPEN||0) > 0.005 || (res.asesorUSD||0) > 0.005;
  const pctPEN = res.fgPEN>0 ? Math.round(res.netoPEN/res.fgPEN*100) : null;
  const pctUSD = res.fgUSD>0 ? Math.round(res.netoUSD/res.fgUSD*100) : null;
  let franja = '';
  if(extra){
    const linea = (moneda, actual, anterior)=>{
      const fmt = moneda==='USD' ? fmtUSD : fmtMoney;
      return `<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;"><span class="num" style="font-weight:700;font-size:14.5px;">${fmt(actual)}</span>${anterior!=null ? variacionHtml(actual, anterior, extra.prevLabel, fmt) : ''}</div>`;
    };
    const col = (titulo, PEN, USD, prevPEN, prevUSD, colorMonto)=> `<div style="padding:10px 14px;border-right:1px solid var(--border);">
        <div class="hint" style="font-weight:600;margin-bottom:3px;">${titulo}</div>
        <div style="color:${colorMonto||'inherit'};">${linea('USD', USD, prevUSD)}${linea('PEN', PEN, prevPEN)}</div>
      </div>`;
    franja = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));border-top:1px solid var(--border);font-size:12.5px;">
      ${col('💵 Cobrado de Alta (pagos recibidos)', extra.cobrado.PEN, extra.cobrado.USD, extra.cobradoPrev?extra.cobradoPrev.PEN:null, extra.cobradoPrev?extra.cobradoPrev.USD:null)}
      ${col('⏳ Por cobrar de las ventas del período', extra.porCobrar.PEN, extra.porCobrar.USD, null, null, '#B8823D')}
      ${col('📈 Comisión generada', res.fgPEN, res.fgUSD, extra.generadoPrev?extra.generadoPrev.fgPEN:null, extra.generadoPrev?extra.generadoPrev.fgUSD:null)}
    </div>`;
  }
  return `
    <div class="card" style="padding:0;overflow:hidden;margin-bottom:16px;">
      <div style="padding:10px 16px;font-weight:600;text-align:center;background:var(--surface);border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;">
        <span>${titulo}</span>
        ${hayAsesores ? `<span class="pill pill-gray" style="font-weight:600;" title="Lo que te queda después de pagar a los asesores">Te queda: ${[pctUSD!=null?pctUSD+'% en US$':'', pctPEN!=null?pctPEN+'% en S/':''].filter(Boolean).join(' · ')}</span>` : ''}
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);">
        ${bloqueFlujoGlobal('Comisión FG generada <span style="text-transform:none;opacity:.85;">(ventas del período)</span>', res.fgPEN, res.fgUSD, '#2E5266', grande, soloPEN)}
        ${bloqueFlujoGlobal('(–) Comisión de asesores', res.asesorPEN, res.asesorUSD, '#7A4B42', grande, soloPEN)}
        ${bloqueFlujoGlobal('(=) Utilidad neta FG', res.netoPEN, res.netoUSD, '#3D6B52', grande, soloPEN)}
      </div>
      ${franja}
    </div>`;
}
function ventaActiva(v){ return v.estadoVenta !== 'anulada'; }
// Un endoso (inclusión, exclusión, etc.) se guarda como una venta aparte, ligada a su póliza, sin fin de vigencia propio:
// así su prima y comisión entran a los reportes, pero no aparece como otra póliza por renovar.
function esEndoso(v){ return v.tipoVenta==='endoso'; }
const etiquetaTipoVenta = t => ({ nueva:'Nueva', renovacion:'Renovación', anulacion:'Anulación', endoso:'Endoso' })[t] || 'Renovación';
const claseTipoVenta = t => t==='nueva' ? 'pill-green' : t==='anulacion' ? 'pill-red' : t==='endoso' ? 'pill-gray' : 'pill-gold';
function ventaSeguroActiva(v){ return ventaActiva(v) && esSeguro(v.tipoProducto); }
// Días que la comisión de FG lleva sin cobrarse a la aseguradora, contados desde el inicio de vigencia (null si ya se cobró o no aplica).
// La misma regla alimenta el resumen de colores de Comisiones y las alertas de la Bitácora 360.
// Si ya pagó una parte (cuotas, SCTR mensual), se cuenta desde el último pago recibido.
function diasComisionSinCobro(v){
  if(!ventaSeguroActiva(v) || estadoCobro(v)==='cobrado') return null;
  const ultimoPago = pagosDe(v).filter(p=>(Number(p.monto)||0)>0 && p.fecha).map(p=>p.fecha).sort().at(-1);
  const f = ultimoPago || v.vigenciaInicio || v.fechaVenta;
  return f ? Math.max(0, -daysUntil(f)) : null;
}

function ventasEnMes(asesorId, key){
  return state.ventas.filter(v=> ventaActiva(v) && monthKey(v.fechaVenta)===key && (asesorId===undefined || v.asesorId===asesorId));
}
function metaGeneral(){ return Number(state.metas.general)||0; }
function metaAsesor(id){ return Number((state.metas.porAsesor||{})[id])||0; }
function pct(a,b){ return b<=0 ? (a>0?100:0) : Math.min(100, Math.round(a/b*100)); }

