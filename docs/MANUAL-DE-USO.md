# FG CRM · Manual de uso

Manual corto para el equipo de FG Seguros. El CRM se abre en el navegador (computadora o celular) desde la dirección del sitio y se instala como aplicación con el botón del navegador "Instalar".

## 1. Entrar

- Cada persona entra con **su correo y su contraseña**. No se comparten cuentas.
- ¿Olvidó la contraseña? En la pantalla de ingreso use **"¿Olvidaste tu contraseña?"**: llega un correo para cambiarla.
- Las cuentas nuevas las crea el administrador (ver el Manual de mantenimiento, sección 4).

### Perfiles

| Perfil | Qué ve y qué puede hacer |
|---|---|
| **Administrador** | Todo: paneles, reportes, comisiones, asesores, configuración, papelera y respaldos. |
| **Asesor** | Solo su cartera (sus clientes y sus ventas). No ve comisiones de otros. |
| **Ejecutiva** | Registra y gestiona, pero no puede eliminar registros. La comisión se calcula sola con la tarifa configurada. |

## 2. Lo de todos los días

### Registrar un cliente
**Gestión de Clientes › + Registrar cliente**.
- El **N° de documento es obligatorio**. Con 8 dígitos se marca DNI y con 11, RUC.
- Con **RUC** se piden representante legal, cargo y giro; con DNI, fecha de nacimiento.
- Elija **departamento, provincia y distrito** y el **canal preferido** (WhatsApp, llamada o correo).
- **Ley 29733**: marque la casilla solo si el cliente autorizó el uso de sus datos, e indique cómo (firma, WhatsApp, correo o de palabra). El CRM guarda la fecha y quién la marcó. Las fichas sin autorización muestran **⚠ Falta la autorización**.
- La **fecha de alta** y **quién lo registró** se guardan solas.
- Si algo está mal, el aviso sale **en rojo junto al campo**.

### Registrar una venta
**Venta de Seguros › + Registrar venta**. El formulario va en pasos (**1 Cliente · 2 Póliza · 3 Pago**) con una barra de avance y los botones **Anterior** y **Siguiente**.
- Al empezar elija **Subir el PDF de la póliza** (la IA llena el formulario y deja **en amarillo** lo que llenó: revíselo) o **Llenar a mano**. Si la IA falla, todo se llena a mano igual.
1. **Cliente**: búsquelo por nombre o documento. Si no existe, use **+ Crear cliente aquí** sin salir de la venta.
2. **Póliza**: aseguradora, producto, N° de póliza, vigencia (el fin se propone a un año) y los datos del ramo. Vehicular pide el vehículo o la flota (hasta 15); **SOAT** pide solo placa, marca, modelo, año, serie, uso y asientos; **Salud, EPS y oncológicos** tienen la lista de **asegurados** (titular y dependientes, opcional).
3. **Comisiones** (solo al renovar, duplicar o calcular la comisión): prima bruta y % de la aseguradora. La prima neta y la comisión se calculan solas.
4. **Pago**: contado, cupones o débito automático, con cronograma de cuotas.
- **Revisar y guardar** muestra un **resumen** (cliente, aseguradora, vigencia, prima, comisión). Avisa si la placa ya tiene otra póliza vigente del mismo producto. Nada se guarda hasta pulsar **Confirmar y guardar**; **Volver a editar** deja todo como estaba.
- Si se cierra la ventana, el CRM guarda un **borrador** en ese equipo durante 14 días.

### Renovar una póliza
**Renovaciones** › pestaña **Vigencias** › botón **Generar renovación** en la póliza que vence. Se abre la venta ya llenada (cliente, vehículo, aseguradora) con la vigencia del año siguiente. Cambie la prima si cambió y guarde. La póliza anterior queda como **Renovada**.
Todo lo de renovaciones está en una sola opción del menú, **Renovaciones**, con tres pestañas arriba: **Vigencias** (todas las pólizas y su vencimiento), **Mesa de renovaciones** (cada póliza por etapa, con WhatsApp, propuesta, nota y PDF; arriba el cuadro «Renovaciones gestionadas y renovadas» del mes, el mes siguiente y el año) y **Seguimiento y cotizaciones** (cotizaciones y pendientes con su próximo contacto). El número rojo junto a Renovaciones cuenta las vencidas sin confirmar, las avisadas sin respuesta y los seguimientos atrasados. En Venta de Seguros queda una línea con los números del mes y el enlace a Renovaciones.

### Siniestros
**Siniestros › + Registrar siniestro**: cliente, póliza, fecha del aviso y observación. Cada cambio de estado queda en la bitácora.

### Gestiones y seguimiento
Desde la ficha del cliente: **+ Gestión** registra una llamada, visita o mensaje. **📋 Historial 360** muestra todo lo que se hizo con el cliente.

### Historial de cambios (administrador)
Menú lateral › **📋 Historial de auditoría**: quién creó, editó o eliminó cada registro. En pantalla se ven los últimos 3 meses. Nada se borra: el botón **🔎 Ver historial completo** busca en la nube por fechas, y se puede filtrar por usuario, acción o cliente. Si el administrador usa **Ver como**, sus cambios quedan a su nombre, con la nota «viendo como …».

## 3. Comisiones (administrador)

- **Comisiones**: lo cobrado a la aseguradora, por mes y por moneda. Los pagos se registran sin duplicarse y **sin IGV** (el IGV de la factura a Alta no es comisión).
  - Arriba hay 4 tarjetas: **Por cobrar**, **Atrasado**, **Cobrado este mes** y **Diferencias con Alta**. Al tocar una se filtra la tabla. Las pestañas (Por cobrar, Cobro parcial, Diferencias, Cobradas, Todas) muestran cuántas ventas hay en cada una. Hay buscador (cliente, RUC/DNI, póliza o placa) y filtro por aseguradora; tocar una aseguradora en «Falta cobrar» también la filtra.
  - Tocar una venta abre sus pagos, el cálculo («Editar cálculo») y, si se marcó cobrada a mano, su fecha. «Importar historial», «Cargas de Claude», PDF y Excel están en el menú **Más**.
  - Cada venta está **Pendiente** (sin pagos), en **Cobro parcial** (ya pagó una parte, por ejemplo una cuota) o **Cobrada** (lo pagado llega a la comisión FG esperada; se acepta hasta 2 % o 1 sol/dólar de diferencia). La columna **Saldo** dice lo que falta.
  - **Registrar cobro** abre los pagos con el saldo ya escrito. Si Alta ya no pagará más, **Dar por cobrado** cierra la venta con el motivo de la diferencia (se puede reabrir).
  - Los días sin cobrar se cuentan desde el inicio de vigencia o, si ya pagó una parte, desde el último pago.
  - **Diferencias entre lo que pagó Alta y lo esperado**: ventas que no cuadran, por aseguradora, para reclamar o corregir la tasa.
- **Pago de comisiones** (menú **Comisiones**, pestaña «Pago a asesores»): lo que se debe a cada asesor. El % del asesor se calcula sobre la comisión 100 %, pero sale de la parte de FG: nunca puede ser mayor que el % de FG (máximo 70 %). Ejemplo: comisión US$ 200, FG recibe 70 % = US$ 140, asesor 50 % de 200 = US$ 100, a FG le quedan US$ 40.
- **Reportes**: reporte mensual (ventas, comisiones, renovaciones y siniestros) y cartera por aseguradora y ramo, en PDF o Excel.

## 4. Si algo sale mal

- **Menú ordenado**: «Renovaciones» incluye Vigencias, la Mesa de renovaciones y Seguimiento y cotizaciones; «Cobranzas y mensajes» incluye Mensajes por grupo; «Comisiones» incluye el Pago a asesores. Se cambia con las pestañas de arriba de cada pantalla.
- **Borré algo por error**: menú lateral › **🗑 Papelera**. Se puede restaurar durante 30 días (los PDF adjuntos se borran al momento).
- **Necesito volver a una versión anterior de todo**: **☁ Respaldos automáticos** (solo administrador). Además, cada domingo en la noche llega por correo un respaldo completo.
- **El CRM no carga o no guarda**: revise el internet y recargue la página. El indicador de nube arriba dice si los datos se guardaron.
- **Exportar**: cada lista tiene su botón de Excel (las ejecutivas solo si el administrador lo permite).
