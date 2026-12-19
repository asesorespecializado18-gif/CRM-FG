# FG CRM · Manual de mantenimiento

Para la persona que mantenga el CRM (programador o encargado técnico). No contiene contraseñas: esas viven solo en Firebase y en los "secrets" de GitHub.

## 1. Cómo está armado

| Parte | Dónde |
|---|---|
| Sitio web | GitHub Pages, repositorio `CRM-FG`, rama `main`. Cada cambio en `main` se publica solo en unos minutos. |
| Código | Se edita en **`src/`**, dividido por módulos (estilos, pantallas y funciones). `node herramientas/armar.mjs` junta las partes en `index.html`, que es lo que se publica. Ver `src/LEEME.md`. |
| Datos | Firebase, proyecto `crm-fg-21ec0` (plan Blaze): **Firestore** (base de datos), **Authentication** (correo y contraseña) y **Storage** (PDF de pólizas). |
| Tareas automáticas | `.github/workflows/` (ver sección 5). |
| Scripts | `scripts/`: alertas, respaldo semanal, restaurar respaldo, cargas de Claude. |
| Pruebas | `pruebas/` (ver sección 3). |

**El repositorio es público.** Nunca suba correos personales, contraseñas, llaves privadas ni datos de clientes. Las reglas con la lista de correos se publican en la consola de Firebase, no en el repositorio.

### Colecciones de Firestore

`crm` (configuración y listas), `crm_clientes`, `crm_ventas`, `crm_asesores`, `crm_siniestros`, `crm_gestiones` (bitácora única), `crm_auditoria` (historial de cambios: no se recorta; el CRM carga solo los últimos 3 meses y el resto se consulta con «Ver historial completo»), `crm_cotizaciones`, `crm_historico`, `crm_papelera`, `crm_archivos`, `crm_cargas_claude`, `crm_respaldos_automaticos`.
Cada cliente, venta, asesor y siniestro es un documento aparte. Si agrega una colección nueva, **agréguela también a `COLECCIONES` en `scripts/respaldo-semanal.mjs`**, o no entrará en el respaldo.

### Campos importantes

- Venta: `clienteId`, `tipoProducto`, `aseguradora`, `primaBruta`, `primaNeta` (= bruta ÷ 1.2154), `porcentajeComisionAseguradora`, `comisionTotal`, `porcentajeFG` (70 por defecto), `tipoComisionAsesor` y `valorComisionAsesor`, `vigenciaInicio` y `vigenciaFin`, `renuevaVentaId` (renovaciones), `flota` y `vehiculos[]`, `pagosComision[]`.
- Cliente: `documento` (sin espacios ni guiones), `tipoDocumento`, `ciudad`, y desde diciembre de 2026 `departamento`, `provincia`, `distrito`, `canalPreferido`, `consentimientoDatos`, `consentimientoFecha`, `consentimientoPor`, `consentimientoMedio`, `fechaAlta`, `registradoPor`, `origenAlta`.

## 2. Reglas para cambiar el código

1. **Nunca borrar ni reescribir datos existentes.** Los registros antiguos deben seguir abriéndose y guardándose igual. Un campo nuevo se agrega solo cuando tiene valor; los antiguos se leen con un valor por defecto, sin migraciones masivas.
2. Si un dato guardado no está en una lista desplegable, debe conservarse (ver `conservarOpcionesGuardadas`).
3. Edite los archivos de `src/` (nunca `index.html` a mano) y ejecute `node herramientas/armar.mjs` antes de subir los cambios; suba `src/` e `index.html` juntos. Las pruebas en GitHub avisan si se olvidó.
4. Trabaje en una rama, abra un pull request y espere a que las **pruebas automáticas** salgan en verde antes de unirlo a `main`.
5. Pruebe el cambio con la copia local (sección 3) y, si toca formularios, agregue una prueba de "abrir y guardar sin cambios".
6. El texto de pantalla va en español simple.

## 3. Pruebas automáticas

Carpeta `pruebas/` (explicación completa en `pruebas/LEEME.md`). Se ejecutan solas en cada pull request. En una computadora con Node.js y Chrome:

```bash
cd pruebas && npm install && npm test
```

Usan una copia del CRM sin Firebase y datos inventados.

## 4. Usuarios y accesos

**Agregar una persona al equipo**
1. Firebase › Authentication › Users › **Agregar usuario** (correo y contraseña inicial).
2. Firebase › Firestore › **Reglas**: agregar su correo a la lista y **Publicar**. Haga lo mismo en Storage › Reglas.
3. En el CRM (administrador): **Asesores** › crear el asesor (o la ejecutiva, en la sección "Ejecutivas de cuenta") con ese mismo correo como usuario.

**Quitar el acceso**: desactivar o borrar el usuario en Firebase › Authentication y quitar su correo de las reglas. En el CRM, desactivar su acceso.

El registro libre de cuentas está **desactivado** en Firebase (Authentication › Configuración). Manténgalo así.

## 5. Tareas automáticas (GitHub Actions)

| Tarea | Cuándo | Qué hace |
|---|---|---|
| Alertas diarias | Todos los días por la mañana (y resúmenes semanal y mensual) | Envía por correo vencimientos, cuotas y pendientes. |
| Respaldo semanal | Domingos 11 p. m. (Lima) | Copia todas las colecciones y la envía por correo como `respaldo-crm-AAAA-MM-DD.json.gz`. |
| Cargas de Claude | Cuando se sube una carga cifrada a la rama `cargas-claude` | La deja pendiente en el CRM para que el administrador la revise. Ver `cargas-claude/LEEME.md`. |
| Pruebas automáticas | En cada pull request y cambio a `main` | Ejecuta las pruebas de `pruebas/`. |

Los "secrets" que usan (GitHub › Settings › Secrets and variables › Actions): `FG_EMAIL` y `FG_PASSWORD` (usuario administrador del CRM; su correo debe estar en las reglas), `SMTP_USER` y `SMTP_PASSWORD` (cuenta que envía los correos), `ALERTAS_PARA`, `RESPALDO_PARA`, `CRM_BOT_EMAIL` y `CRM_BOT_PASSWORD`. Si se cambia la contraseña de alguna de esas cuentas, actualice el secret.

## 6. Respaldos y recuperación

- **Papelera** (en el CRM): registros borrados, 30 días.
- **Respaldos automáticos** (en el CRM, administrador): copias guardadas en Firestore; restaurar uno reemplaza todos los datos actuales.
- **Respaldo semanal por correo**: para restaurar, use `scripts/restaurar-respaldo.mjs`. Primero ejecútelo **sin** `--confirmar` para ver qué contiene; puede limitarlo a una colección o a un documento. Antes de restaurar, guarde un respaldo nuevo.

## 7. Problemas comunes

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| "Sin permiso" al entrar | El correo no está en las reglas de Firestore | Agregarlo y publicar las reglas. |
| No llegan las alertas o el respaldo | Contraseña cambiada o correo fuera de las reglas | Revisar la pestaña Actions y los secrets. |
| No sube un PDF | Storage o sus reglas | Revisar Firebase › Storage y que el correo esté en `storage.rules`. |
| El cambio no se ve en el sitio | GitHub Pages aún publica | Esperar unos minutos y recargar sin caché. |
| Error "documento supera 1 MB" | Un documento de Firestore creció demasiado (por ejemplo, el de configuración) | Mover esos datos a su propia colección. |

## 8. Costos

Firebase está en plan Blaze con alertas de presupuesto. El uso normal de un equipo pequeño queda dentro de la capa gratuita; revise Firebase › Uso y facturación una vez al mes.
