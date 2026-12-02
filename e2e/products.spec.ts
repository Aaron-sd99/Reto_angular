import { expect, test, Page, Locator } from '@playwright/test';

// Modo diagnóstico explícito para ejecutores sin renderizado de fuentes.
// Por defecto las pruebas usan las acciones y comprobaciones visuales normales.
const domMode = process.env['E2E_DOM_MODE'] === '1';
async function shown(locator: Locator) {
  if (domMode) await expect(locator).toBeAttached();
  else await expect(locator).toBeVisible();
}
async function click(locator: Locator) {
  if (domMode) await locator.evaluate(el => (el as HTMLElement).click());
  else await locator.click();
}
async function fill(locator: Locator, value: string) {
  if (domMode) {
    await locator.evaluate((el, val) => {
      const input = el as HTMLInputElement;
      input.value = val;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.dispatchEvent(new FocusEvent('blur'));
    }, value);
  } else await locator.fill(value);
}
async function capture(page: Page, path: string) {
  if (!domMode) await page.screenshot({path, fullPage:true});
}
const today = () => {
  const d = new Date();
  d.setDate(d.getDate()+2);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
};
const nextYear = (date:string) => {
  const [y,m,d]=date.split('-').map(Number);
  return [y+1,String(m).padStart(2,'0'),String(Math.min(d,new Date(Date.UTC(y+1,m,0)).getUTCDate())).padStart(2,'0')].join('-');
};
async function fillProduct(page:Page, id: string, name: string) {
  await fill(page.getByLabel('ID', {exact:true}), id);
  await fill(page.getByLabel('Nombre', {exact:true}), name);
  await fill(page.getByLabel('Descripción', {exact:true}), 'Descripción extensa para la prueba del producto financiero.');
  await fill(page.getByLabel('Logo', {exact:true}), '/product-icon.svg');
  await fill(page.getByLabel('Fecha de liberación'), today());
  await expect(page.getByLabel('Fecha de revisión')).toHaveValue(nextYear(today()));
  await expect(page.getByRole('button',{name:'Enviar'})).toBeEnabled();
}

test('F1–F3: listado, búsqueda, contador, límites y paginación', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('tbody tr')).toHaveCount(5);
  await shown(page.getByText('5 Resultados de 12'));
  await capture(page, 'docs/listado.png');
  await page.getByLabel('Mostrar').selectOption('10');
  await expect(page.locator('tbody tr')).toHaveCount(10);
  await shown(page.getByText('10 Resultados de 12'));
  await click(page.getByRole('button',{name:'Página siguiente'}));
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await page.getByLabel('Mostrar').selectOption('20');
  await expect(page.locator('tbody tr')).toHaveCount(12);
  await fill(page.getByRole('searchbox'), 'CREDITO HIPOTECARIO');
  await shown(page.getByText('Crédito hipotecario', {exact:true}));
  await shown(page.getByText('1 Resultado',{exact:true}));
  await fill(page.getByRole('searchbox'), 'sin coincidencias');
  await shown(page.getByText('No se encontraron coincidencias'));
  await click(page.getByRole('button',{name:'Limpiar búsqueda'}));
  await expect(page.locator('tbody tr')).toHaveCount(12);
});

test('F4–F6: validaciones, alta, edición, cancelación y baja', async ({page}) => {
  await page.goto('/products');
  await click(page.getByRole('link',{name:'Agregar'}));
  await expect(page).toHaveURL(/\/products\/new/);
  await click(page.getByRole('button',{name:'Enviar'}));
  await shown(page.getByText('Este campo es requerido.').first());
  await fill(page.getByLabel('ID',{exact:true}), 'trj-crd');
  await click(page.getByLabel('Nombre',{exact:true}));
  await shown(page.getByText('El ID ya existe. Ingresa uno diferente.'));
  await click(page.getByRole('button',{name:'Reiniciar'}));
  await expect(page.getByLabel('ID',{exact:true})).toHaveValue('');
  await fillProduct(page,'e2e-demo','Producto de prueba');
  await capture(page, 'docs/formulario.png');
  await click(page.getByRole('button',{name:'Enviar'}));
  await shown(page.getByText('Producto registrado correctamente.'));
  await fill(page.getByRole('searchbox'), 'e2e-demo');
  await click(page.getByRole('button',{name:'Acciones para Producto de prueba'}));
  await click(page.getByRole('link',{name:'Editar'}));
  await expect(page.getByLabel('ID',{exact:true})).toBeDisabled();
  await expect(page.getByLabel('ID',{exact:true})).toHaveValue('e2e-demo');
  await fill(page.getByLabel('Nombre',{exact:true}), 'Producto actualizado');
  await click(page.getByRole('button',{name:'Guardar cambios'}));
  await shown(page.getByText('Producto actualizado correctamente.'));
  await fill(page.getByRole('searchbox'), 'e2e-demo');
  await click(page.getByRole('button',{name:'Acciones para Producto actualizado'}));
  await click(page.getByRole('button',{name:'Eliminar',exact:true}));
  await shown(page.getByRole('dialog'));
  await expect(page.getByRole('dialog')).toContainText('Producto actualizado');
  await capture(page, 'docs/eliminar.png');
  await click(page.getByRole('button',{name:'Cancelar'}));
  await expect(page.locator('dialog')).toHaveCount(0);
  await shown(page.getByText('Producto actualizado',{exact:true}));
  await click(page.getByRole('button',{name:'Acciones para Producto actualizado'}));
  await click(page.getByRole('button',{name:'Eliminar',exact:true}));
  await click(page.getByRole('button',{name:'Confirmar'}));
  await shown(page.getByText('Producto eliminado correctamente.'));
  await shown(page.getByText('No se encontraron coincidencias'));
});

test('error de conexión visible y reintento exitoso', async ({page}) => {
  const url = '**/mock-api/bp/products';
  await page.route(url,route=>route.fulfill({status:504,body:'Gateway Timeout'}));
  await page.goto('/products');
  await shown(page.getByText('No se pudieron cargar los productos'));
  await expect(page.getByRole('alert')).toContainText('no está disponible');
  await page.unroute(url);
  await click(page.getByRole('button',{name:'Reintentar'}));
  await shown(page.getByText('5 Resultados de 12'));
});

test('HTTP 206 y reintento de registro', async ({page}) => {
  await page.goto('/products/new');
  await fillProduct(page,'e2e-206','Producto válido');
  await page.route('**/mock-api/bp/products',route=>{
    if(route.request().method()==='POST') return route.fulfill({status:206,contentType:'application/json',body:JSON.stringify({name:'Nombre no disponible'})});
    return route.continue();
  });
  await click(page.getByRole('button',{name:'Enviar'}));
  await shown(page.getByText('Nombre no disponible',{exact:true}));
  await expect(page.getByRole('alert')).toContainText('rechazó');
  await page.unroute('**/mock-api/bp/products');
  await fill(page.getByLabel('Nombre',{exact:true}), 'Producto corregido');
  await click(page.getByRole('button',{name:'Enviar'}));
  await shown(page.getByText('Producto registrado correctamente.'));
});

test('responsive: tabla con scroll y formulario sin desborde horizontal', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/products');
  await shown(page.getByText('5 Resultados de 12'));
  const scroll = page.getByRole('region',{name:'Tabla de productos financieros'});
  if (!domMode) expect(await scroll.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
  else expect(await scroll.evaluate(el=>getComputedStyle(el).overflowX)).toBe('auto');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await click(page.getByRole('link',{name:'Agregar'}));
  await shown(page.getByRole('heading',{name:'Formulario de Registro'}));
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await capture(page, 'docs/movil.png');
});
