# Pruebas automáticas del FG CRM

Revisan que las funciones clave sigan funcionando después de cada cambio:

| Archivo | Qué prueba |
|---|---|
| `comisiones.test.mjs` | Prima neta, comisión del asesor, comisión FG, utilidad, conversión a soles, pagos de comisión sin duplicados, cobrado por mes |
| `ventas.test.mjs` | Guardar una venta nueva con el formulario, abrir y guardar ventas existentes sin perder datos, datos que no están en las listas, validaciones, comisión de monto fijo, renovar una póliza, semáforo de vigencia |
| `venta-pasos.test.mjs` | Venta en pasos: elegir PDF o a mano, barra de avance, campos de SOAT, asegurados de salud, resumen antes de guardar, aviso de placa repetida y resaltado de la IA |
| `clientes.test.mjs` | Guardar clientes sin perder datos, registrar un cliente nuevo, fecha de alta y Ley 29733, documento repetido |
| `documentos.test.mjs` | DNI, RUC y Carné de Extranjería |

## Cómo funcionan

`ayudantes.mjs` arma una copia del `index.html` **sin Firebase** (el CRM entra en modo local y guarda en el navegador de prueba), la sirve en la propia computadora y la abre en Chrome sin ventana. Los datos son inventados (`datos-ejemplo.mjs`). Nunca se lee ni se escribe la base de datos real.

## Cuándo se ejecutan

Solas en GitHub, en cada pull request y en cada cambio a `main` (pestaña **Actions** › *Pruebas automáticas del CRM*). Si una prueba falla, el pull request muestra una ✗ roja: no se debe publicar hasta corregirlo.

## Ejecutarlas en una computadora

Requisitos: Node.js 20 o más nuevo y Google Chrome instalado.

```bash
cd pruebas
npm install
npm test
```

Si Chrome está en otra ruta: `CHROME_PATH=/ruta/a/chrome npm test`.

## Agregar una prueba

1. Crear o abrir un archivo `*.test.mjs` en esta carpeta.
2. Abrir el CRM con `abrirCRM(datosEjemplo())`.
3. Leer o llamar funciones internas con `app.crm('expresión')`, por ejemplo `app.crm('calcPrimaNeta(1215.4)')`.
4. Para probar un formulario: `abrirYGuardar(app, 'venta', id)` o rellenar campos con `app.pagina.fill('#mNombre', '…')`.

Regla de oro: toda prueba que guarda un registro existente debe comprobar que **ningún dato anterior se pierde**.
