import { HttpClient, HttpErrorResponse, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, timeout } from 'rxjs';
import { API_BASE_URL } from '../core/api-config';
import { FinancialProduct, ProductField } from './product.model';
import { dateOnly } from './product-utils';

export class ProductValidationError extends Error {
  constructor(readonly fields: Partial<Record<ProductField, string>>) {
    super('El servidor rechazó uno o más campos del producto.');
  }
}
const PRODUCT_FIELDS: readonly ProductField[] = ['id', 'name', 'description', 'logo', 'date_release', 'date_revision'];

function isProduct(value: unknown): value is FinancialProduct {
  return typeof value === 'object' && value !== null && PRODUCT_FIELDS.every(key => typeof (value as Record<string, unknown>)[key] === 'string');
}
function parseList(value: unknown): FinancialProduct[] {
  if (!Array.isArray(value) || !value.every(isProduct)) {
    throw new Error('La API devolvió un formato de productos inesperado.');
  }
  return value.map(p => ({ ...p, date_release: dateOnly(p.date_release), date_revision: dateOnly(p.date_revision) }));
}
function assertWriteSucceeded(response: HttpResponse<unknown>): void {
  if (response.status !== 206) return;
  const fields: Partial<Record<ProductField, string>> = {};
  const body = response.body;
  if (body && typeof body === 'object') {
    for (const key of PRODUCT_FIELDS) {
      const message = (body as Record<string, unknown>)[key];
      if (typeof message === 'string') fields[key] = message;
    }
  }
  throw new ProductValidationError(fields);
}

@Injectable({ providedIn: 'root' })
export class ProductsService {
  private readonly http = inject(HttpClient);
  private readonly url = inject(API_BASE_URL).replace(/\/$/, '') + '/bp/products';

  list(): Observable<FinancialProduct[]> {
    return this.http.get<unknown>(this.url).pipe(timeout(12000), map(parseList));
  }

  verifyId(id: string): Observable<boolean> {
    return this.http.get<unknown>(this.url + '/verification', { params: new HttpParams().set('id', id) }).pipe(
      timeout(12000),
      map(value => {
        if (typeof value !== 'boolean') throw new Error('Respuesta inesperada al verificar el ID.');
        return value;
      })
    );
  }

  uploadLogo(dataUrl: string): Observable<string> {
    return this.http.post<unknown>(this.url + '/logo', { dataUrl }).pipe(
      timeout(20000),
      map(response => {
        const url = response && typeof response === 'object' ? (response as Record<string, unknown>)['url'] : null;
        if (typeof url !== 'string' || !url.startsWith('/mock-api/bp/products/logo?id=')) throw new Error('Respuesta inesperada al cargar la imagen.');
        return url;
      })
    );
  }

  create(product: FinancialProduct): Observable<void> {
    return this.http.post<unknown>(this.url, product, { observe: 'response' }).pipe(timeout(12000), map(assertWriteSucceeded));
  }

  update(product: FinancialProduct): Observable<void> {
    return this.http.put<unknown>(this.url, product, { observe: 'response' }).pipe(timeout(12000), map(assertWriteSucceeded));
  }

  delete(id: string): Observable<void> {
    return this.http.delete(this.url, {
      params: new HttpParams().set('id', id), responseType: 'text', observe: 'response'
    }).pipe(timeout(12000), map(assertWriteSucceeded));
  }
}

export function describeError(error: unknown): string {
  if (error instanceof ProductValidationError) return error.message;
  if (error instanceof HttpErrorResponse) {
    switch (error.status) {
      case 0: return 'No se pudo conectar con la API. Comprueba tu conexión o vuelve a intentarlo.';
      case 400: return 'La solicitud no es válida. Comprueba los datos y el identificador de autor.';
      case 401:
      case 403: return 'No tienes permiso para modificar este producto.';
      case 404: return 'El producto ya no está disponible.';
      case 409: return 'El ID ya existe. Utiliza otro identificador.';
      default: return 'El servicio no está disponible en este momento. Inténtalo nuevamente.';
    }
  }
  if (error instanceof Error && error.name === 'TimeoutError') return 'La API tardó demasiado en responder. Inténtalo nuevamente.';
  return 'No se pudo completar la operación. Inténtalo nuevamente.';
}
