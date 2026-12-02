# Reto técnico Angular | Productos financieros

Aplicación frontend para consultar y administrar el catálogo de productos financieros. Implementa las seis funcionalidades de la prueba (alcance Senior), con maquetación propia, consumo de la API REST especificada, formularios reactivos, pruebas unitarias y pruebas de extremo a extremo.

## Requisitos

- Node.js 22.12+, 24 o superior. El modo local utiliza `node:sqlite`, disponible desde Node 22.
- npm.
- Conexión a Internet para instalar dependencias y para utilizar la API remota.

Tecnologías: Angular 20.3.35, TypeScript 5.9.2, RxJS 7.8.2, Jest 30.5.2 y SCSS. Playwright 1.65.2 se utiliza para las pruebas E2E. No se usan frameworks de estilos ni bibliotecas de componentes prefabricados.

## Inicio rápido (Windows, macOS o Linux)

Clonar el repositorio y abrir una terminal dentro de la carpeta clonada:

```bash
git clone URL_DEL_REPOSITORIO
cd reto-angular-productos-financieros
npm ci
```

No se requiere archivo `.env` para usar la demostración local. Para evitar depender de la API remota, se recomienda iniciar primero el modo demo:

```bash
npm run start:demo
```

Abrir [http://127.0.0.1:4200](http://127.0.0.1:4200). El frontend usa el puerto 4200 y la API SQLite local usa el 3100.

### API remota

```bash
npm start
```

Abrir [http://localhost:4200](http://localhost:4200). Este modo utiliza exclusivamente la API remota especificada en la prueba.

### Demostración local sin disponibilidad de la API remota

```bash
npm run start:demo
```

Abrir [http://127.0.0.1:4200](http://127.0.0.1:4200). Se inicia Angular y un servidor HTTP local de prueba, con 12 productos ficticios y soporte para consultar, crear, editar, eliminar y verificar IDs. Los datos se aíslan por `authorId` y se conservan en SQLite en `data/products-demo.sqlite`; dicho archivo no se versiona. No hay sustitución automática ni silenciosa de la API remota.

En este modo, el campo **Logo** permite tanto un enlace directo HTTPS a una imagen (`.png`, `.jpg`, `.jpeg`, `.webp` o `.svg`) como seleccionar un archivo local PNG/JPEG/WebP de hasta 1.5 MB. El archivo seleccionado se guarda como BLOB en SQLite y se muestra mediante una URL local segura. Los enlaces de Bing Images se convierten automáticamente a su `mediaurl` directo cuando este corresponde a una imagen válida.

Para detener cualquiera de los dos modos presionar Ctrl+C. Ejecutar uno a la vez (el frontend usa el puerto 4200; la API local, el 3100).

> Durante la verificación de la solución, el endpoint remoto devolvió HTTP 504. La integración está implementada según el contrato del PDF y comprobada mediante pruebas HTTP y un servidor local equivalente. La disponibilidad, CORS y comportamiento de escritura de la API externa deben verificarse cuando el servicio vuelva a responder. No se realizaron mutaciones en el servicio externo.

## Funcionalidades

| ID | Descripción | Implementación |
|---|---|---|
| F1 | Listado de productos financieros | Tabla, logos, fechas, skeleton, estados vacío y error, reintento. |
| F2 | Búsqueda | Filtrado local por nombre, descripción o ID, insensible a mayúsculas y acentos. |
| F3 | Cantidad de registros | Selector 5/10/20, contador visible, total filtrado y navegación entre páginas. |
| F4 | Agregar | Formulario reactivo, validaciones por campo, verificación HTTP asíncrona del ID, revisión automática, reinicio y alta. |
| F5 | Editar | Menú contextual, ruta de edición, ID deshabilitado, validaciones y guardado. |
| F6 | Eliminar | Modal nativo accesible, cancelar/confirmar, tratamiento de errores y refresco de tabla. |

Los diseños D1 a D4 se interpretan con una tabla de catálogo, formulario de dos columnas, acciones desplegables y diálogo de eliminación. La identidad visual es propia y no se presenta como sitio oficial del banco. Incluye diseño adaptable, desplazamiento horizontal de tabla en pantallas estrechas, etiquetas, foco visible, mensajes de estado y manejo de imágenes rotas.

## Rutas

| Ruta | Pantalla |
|---|---|
| `/` | Redirige a productos |
| `/products` | Listado y acciones |
| `/products/new` | Formulario de registro |
| `/products/:id/edit` | Formulario de edición |
| Rutas desconocidas | Redirigen al listado |

## Arquitectura

```text
src/
  app/
    core/                 Configuración de API, identidad e interceptor HTTP
    products/
      product.model.ts    Contrato de datos
      products.service.ts Capa HTTP y traducción de errores
      product-utils.ts    Filtrado, fechas e iniciales
      product-validators.ts Reglas de validación reutilizables
      list/               Pantalla de catálogo y operaciones de listado
      form/               Formulario compartido de creación y edición
    shared/               Confirmación de eliminación
    app.routes.ts         Rutas con carga diferida
    app.config.ts         Proveedores
  environments/           Configuración remota y demostración
scripts/                  API de demostración y orquestación de procesos
e2e/                     Pruebas Playwright
docs/                    Evidencia de verificación
```

Se emplean componentes standalone con estrategia OnPush; señales y valores derivados mediante computed para actualizar el catálogo; RxJS para peticiones y validadores; inyección de dependencias para separar la interfaz del acceso a datos; un interceptor para centralizar el authorId; formularios tipados y un único formulario reutilizado. No se necesita un gestor global de estado para este alcance.

## API REST

URL base configurada en `src/environments/environment.ts`. La cabecera `authorId` es un identificador numérico aleatorio, generado por navegador y conservado en localStorage. No representa autenticación ni un secreto; solo se envía a la API configurada.

| Método | Endpoint | Uso |
|---|---|---|
| GET | /bp/products | Obtener productos |
| GET | /bp/products/verification?id=ID | Verificar existencia |
| POST | /bp/products | Crear producto |
| PUT | /bp/products | Actualizar producto |
| DELETE | /bp/products?id=ID | Eliminar producto |

El servicio trata el HTTP 206 como error de validación de negocio, aunque pertenezca a la familia 2xx. Traduce fallos de autorización, producto inexistente, conflictos, conexión y servidor a mensajes visuales. Las peticiones tienen tiempo de espera máximo. La edición obtiene la entidad desde el listado porque el contrato no especifica un GET por ID.

## Seguridad del modo local

El servidor de demostración se limita a `127.0.0.1`, usa SQLite mediante sentencias preparadas con parámetros (no concatena entradas en SQL), valida nuevamente toda entrada en el servidor y limita el cuerpo de las solicitudes. Solo permite IDs normalizados, texto sin caracteres de control o marcado, y rutas locales de imagen o URLs HTTPS. Incluye cabeceras `CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` y `Permissions-Policy`, además de rate limiting local, respuestas de error sin detalles internos y registros estructurados sin valores de producto.

La aplicación no usa autenticación real: `authorId` es aislamiento de datos de demostración, no autorización para producción. Antes de desplegar se debe reemplazar por autenticación y autorización del backend. Consulte `docs/seguridad-owasp.md` para el alcance y los controles aplicados.

## Reglas de formulario

| Campo | Regla |
|---|---|
| ID | Requerido; de 3 a 10 caracteres; debe estar disponible al crear. |
| Nombre | Requerido; de 5 a 100 caracteres. |
| Descripción | Requerida; de 10 a 200 caracteres. |
| Logo | Requerido; cadena que representa la ubicación de la imagen. |
| Fecha de liberación | Requerida; igual o posterior a la fecha actual del navegador. |
| Fecha de revisión | Requerida; un año calendario después de la liberación. |

Se eliminan espacios al inicio y final de valores de texto antes de validar y guardar. Las fechas se transmiten como YYYY-MM-DD sin desplazamientos de zona horaria. Si una liberación es 29 de febrero, la revisión corresponde al 28 de febrero del siguiente año calendario. La revisión se calcula y permanece deshabilitada. El ID es inmutable al editar y se conserva mediante getRawValue(). Reiniciar limpia el registro nuevo o restaura los datos originales de la edición. Si falla la verificación de ID, el formulario no permite enviar hasta verificarlo.

## Pruebas y cobertura

```bash
npm test
npm run test:coverage
```

Jest exige al menos 70% global de statements, ramas, funciones y líneas. El reporte HTML se genera en `coverage/index.html`. Las pruebas incluyen servicios HTTP, interceptor, validadores, catálogo, formulario, modal y aplicación raíz.

### Pruebas E2E (extras)

```bash
npx playwright install chromium
npm run test:e2e
```

Playwright inicia automáticamente el modo de demostración. Las pruebas ejercitan el recorrido de usuario, errores HTTP y diseño móvil. El reporte queda en `playwright-report/index.html`. Para pruebas visuales se requiere un navegador con fuentes funcionales. Las pruebas guardan capturas en `docs/` cuando se ejecutan en el modo normal. Existe un modo diagnóstico explícito `E2E_DOM_MODE=1` (PowerShell: `$env:E2E_DOM_MODE = "1"`) que usa eventos DOM reales en Chromium y comprobaciones de estado, omitiendo capturas y comprobaciones visuales dependientes de fuentes; consulte [la evidencia de verificación](docs/verificacion.md).

## Construcción

```bash
npm run typecheck
npm run build
```

La aplicación compilada se genera en `dist/financial-products/browser/`. En caso de servir esa carpeta en un hosting estático, configurar la redirección de rutas de SPA a index.html. El servicio remoto debe permitir CORS desde el origen utilizado.

## Licencias

La interfaz utiliza fuentes Noto Sans distribuidas bajo SIL Open Font License 1.1; se incluye la atribución en `public/fonts/LICENSE.txt`. El icono y los estilos son propios.

## Entrega

El repositorio contiene fuentes, archivos de configuración, package-lock.json, documentación y pruebas. No es necesario incluir node_modules, dist, cobertura generada o cachés en Git. Para publicar, después de extraer el proyecto, crear un repositorio Git público vacío y ejecutar:

```bash
git init
git add .
git commit -m "Implementa reto técnico Angular de productos financieros"
git branch -M main
git remote add origin URL_DE_TU_REPOSITORIO
git push -u origin main
```

Sustituir URL_DE_TU_REPOSITORIO por la URL del repositorio público. Enviar el enlace dentro del plazo especificado por el proceso de selección.
