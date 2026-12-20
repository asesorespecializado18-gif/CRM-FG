# Código del FG CRM, dividido por módulos

El sitio publicado es un solo `index.html` (así funciona igual que siempre en GitHub Pages, sin pasos extra en el navegador).
Pero **el código se edita aquí**, en partes pequeñas, y luego se arma:

```bash
node herramientas/armar.mjs              # junta las partes de src/ en index.html
node herramientas/armar.mjs --comprobar  # revisa que index.html esté al día (lo hace GitHub en cada pull request)
```

No hay que instalar nada, solo Node.js. Suba siempre `src/` e `index.html` juntos.

## Orden

`orden.txt` dice en qué orden se juntan las partes. El orden importa: es el mismo del archivo original.

| Parte | Contenido |
|---|---|
| `html/01-inicio.html` | Primera línea y apertura de los estilos |
| `css/estilos.css` | Todos los estilos (colores, tamaños, modo oscuro) |
| `html/02-cuerpo.html` | Estructura de la pantalla (menú lateral, contenedores) y librerías externas (Chart.js, Excel, PDF, Firebase) |
| `js/00-firebase.js` | Conexión con Firebase y subida de archivos a Storage |
| `js/01-inicio.js` | Abre la función principal: todo lo que sigue hasta `99-fin.js` vive dentro de ella y comparte variables |
| `js/02-imagenes.js` | Logos en base64 |
| `js/03-catalogos.js` | Listas fijas (productos, aseguradoras, ciudades, ubigeo), sesión y funciones de comisiones |
| `js/04-persistencia.js` | Cargar y guardar datos (Firestore y respaldo local), sincronización y aviso de versión nueva |
| `js/05-pantalla-principal.js` | Dibujo general de la pantalla y menú |
| `js/06-ingreso.js` | Inicio de sesión, respaldos y papelera |
| `js/07-panel-general.js` | Panel general (dashboard) |
| `js/08-ventas.js` … `js/29-clientes.js` | Una parte por pestaña: ventas, cotizaciones, comisiones, conciliación de Alta, pagos, renovaciones, cobranzas, SOAT, gestión comercial, recuperación, mensajes, siniestros, bitácora 360, reporte de siniestros, asesores, seguimiento, mesa de renovaciones, pólizas a la vista, cargas de Claude, ciclo Excel, alto valor y clientes |
| `js/30-modales.js` | Abrir y cerrar formularios |
| `js/31-lectura-pdf-ia.js` | Lectura de pólizas en PDF con IA |
| `js/32-formulario-venta.js` | Formulario de venta (flota, historial de cambios) |
| `js/33-formulario-cliente.js` | Formulario de cliente |
| `js/34-guardar-formularios.js` | Comportamiento y guardado de todos los formularios |
| `js/35-reportes.js` | Pestaña Reportes (mensual y cartera) |
| `js/37-venta-pasos.js` | Formulario de venta: pasos con barra, PDF o manual, campos por ramo, asegurados, resaltado de la IA, resumen y placa repetida (va antes de `36-arranque.js`) |
| `js/36-arranque.js` | Conexión de cada pestaña con su pantalla, modo app y arranque |
| `js/99-fin.js` | Cierra la función principal |
| `html/03-fin.html` | Cierre del script |

## Reglas

- Las partes de `js/01-inicio.js` a `js/99-fin.js` **no son archivos independientes**: comparten variables porque se juntan dentro de una sola función. Una función de un archivo puede usar las de otro.
- Para agregar un módulo nuevo: créelo en `src/js/`, anótelo en `orden.txt` antes de `js/36-arranque.js` y vuelva a armar.
- Nunca borrar ni reescribir datos existentes (ver `docs/MANUAL-DE-MANTENIMIENTO.md`).
