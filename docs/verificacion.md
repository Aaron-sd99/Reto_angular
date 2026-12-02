# Evidencia de verificación

## Resultado de la implementación

Se implementaron F1, F2, F3, F4, F5 y F6; navegación, validación asíncrona del ID, reglas de fechas, formulario reutilizable, manejo de errores, skeletons, paginación, diseño responsive y maquetación sin librerías de UI.

## Resultados ejecutados

| Comprobación | Resultado |
|---|---|
| TypeScript (app, unitarias, E2E) | Correcto, sin errores |
| Build de producción Angular | Correcto |
| Pruebas unitarias (Jest) | 53 de 53 aprobadas (6 suites) |
| Statements | 98,39 % |
| Branches | 93,86 % |
| Functions | 98,73 % |
| Lines | 99,01 % |
| Pruebas de flujo en navegador Chromium, modo de integración DOM | 5 de 5 aprobadas |
| Auditoría npm de dependencias de producción | 0 vulnerabilidades conocidas en el momento de la verificación |

**Umbral exigido:** 70 % para las cuatro métricas de cobertura, comprobado automáticamente por Jest. Se adjunta el archivo coverage-summary.json con los resultados.

## Casos de integración de navegador ejecutados

1. Listado obtenido desde el servidor HTTP local, búsqueda, contador, select de 5/10/20 y paginación.
2. Validación de campos requeridos, ID duplicado, reinicio del formulario, creación, edición con ID bloqueado, confirmación y cancelación de eliminación, y eliminación exitosa.
3. Fallo HTTP 504 visible y recuperación con reintento.
4. Error de validación HTTP 206, representación del error en el formulario y registro después de corregir el dato.
5. Política de desplazamiento horizontal de tabla y ausencia de desbordamiento horizontal de página en listado y formulario con viewport de 390 px.

### Condiciones de las pruebas

- Las pruebas unitarias se ejecutaron con la configuración final de Angular 20.3.35, TypeScript 5.9.2 y Jest 30.5.2.
- La prueba HTTP de lectura del servicio externo configurado en el reto devolvió 504. No se enviaron creaciones, modificaciones ni eliminaciones al servicio real.
- Los cinco casos de integración DOM se ejecutaron en Chromium 140 mediante el servidor de demostración y Playwright. El ejecutor usado no pudo renderizar fuentes (incluidas fuentes locales) por sus restricciones de navegador; el navegador completo tampoco pudo iniciar y el navegador más reciente de Playwright no pudo descargarse. Por ello se utilizó el modo E2E_DOM_MODE=1, que emite eventos DOM en los controles, verifica valores, estado de la interfaz y peticiones HTTP, y omite comprobaciones específicamente dependientes de renderizado de fuentes. **No equivale a una validación visual completa.** Las pruebas E2E normales están incluidas y deben ejecutarse en un navegador local funcional mediante las instrucciones del README.
- La configuración normal siempre apunta al servicio real del ejercicio. El modo demo se activa por comando explícito, con datos ficticios identificados visualmente.
- La interfaz reproduce la estructura funcional de los diseños de referencia con una identidad visual propia, no el logotipo oficial del banco.

## Reproducción

```bash
npm ci
npm run typecheck
npm run test:coverage
npm run build
npx playwright install chromium
npm run test:e2e
npm audit --omit=dev
```

La publicación del repositorio público y el envío de su URL corresponden al paso de entrega del candidato. El paquete contiene la fuente completa preparada para ese proceso.
