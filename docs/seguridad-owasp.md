# Seguridad - modo de demostración

Este proyecto es una prueba frontend. Su API SQLite solo se expone en `127.0.0.1`; no sustituye un backend bancario ni un proveedor de identidad. La evaluación se alinea con el [OWASP Top 10:2025](https://top10.owasp.org/2025/).

| Riesgo OWASP | Control aplicado y límite explícito |
|---|---|
| A01 Control de acceso | Aislamiento por `authorId` en operaciones de productos y clave primaria compuesta. Las imágenes se leen mediante UUIDs opacos solo en loopback porque `<img>` no puede adjuntar cabeceras; en producción requiere autenticación y URLs firmadas. |
| A02 Configuración | API ligada a loopback, cabeceras defensivas y CORS no abierto. |
| A03 Cadena de suministro | `package-lock.json`, versiones fijadas y revisión de `npm audit` en CI cuando el registro esté disponible. |
| A04 Criptografía | No se almacenan secretos ni datos sensibles. La API remota configurada usa HTTPS. |
| A05 Inyección | Sentencias preparadas SQLite, validación y límites de tamaño en servidor. No se concatena SQL. |
| A06 Diseño inseguro | Reglas duplicadas cliente/servidor, límites por campo y pruebas de casos inválidos. |
| A07 Autenticación | No se afirma que `authorId` sea identidad. Reemplazarlo por sesión autenticada antes de producción. |
| A08 Integridad | Sin evaluación dinámica de código ni cargas de archivos; las imágenes aceptan rutas locales o HTTPS. |
| A09 Logging y alertas | Eventos mínimos de método, ruta, estado y hora; no se registran cuerpos, logos ni identificadores. |
| A10 Condiciones excepcionales | Timeouts cliente, límites de tamaño, rate limiting, manejo de JSON inválido y mensajes genéricos. |

Las cadenas como `DROP TABLE` o una comilla simple no son una inyección por sí mismas. Bloquear palabras SQL produce falsos positivos; la defensa efectiva es no interpolar entradas dentro de SQL y usar parámetros, que es el mecanismo empleado aquí.
