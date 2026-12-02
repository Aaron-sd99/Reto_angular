import { AbstractControl, AsyncValidatorFn, ValidationErrors, ValidatorFn } from '@angular/forms';
import { Observable, catchError, map, of, switchMap, timer } from 'rxjs';
import { dateOnly, nextYear, todayISO } from './product-utils';
import { ProductsService } from './products.service';

export function trimmedLength(min: number, max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = typeof control.value === 'string' ? control.value.trim() : '';
    if (!value) return { required: true };
    if (value.length < min) return { minlength: { requiredLength: min, actualLength: value.length } };
    if (value.length > max) return { maxlength: { requiredLength: max, actualLength: value.length } };
    return null;
  };
}

/** Las palabras SQL son texto válido; la defensa real está en consultas parametrizadas del servidor. */
function hasUnsafeCharacters(value: string): boolean { return /[\u0000-\u001f\u007f<>`{}\\]/u.test(value); }
function hasMeaningfulText(value: string): boolean {
  return (value.match(/[\p{L}\p{N}]/gu) ?? []).length >= 2 && !/([^\p{L}\p{N}\s])\1{2,}/u.test(value);
}

/** Convierte la ficha de Bing Images en la URL original publicada por el sitio de la imagen. */
export function normalizeLogoUrl(value: string): string {
  const source = value.trim();
  try {
    const url = new URL(source);
    const isBingImageResult = /(^|\.)bing\.com$/iu.test(url.hostname) && url.pathname === '/images/search';
    return isBingImageResult ? (url.searchParams.get('mediaurl') ?? source) : source;
  } catch { return source; }
}

export const productIdValidator: ValidatorFn = control => {
  const lengthError = trimmedLength(3, 10)(control);
  if (lengthError) return lengthError;
  return /^[a-z0-9][a-z0-9-]{1,8}[a-z0-9]$/u.test(String(control.value).trim()) ? null : { invalidId: true };
};

export function safeTextLength(min: number, max: number): ValidatorFn {
  return control => {
    const lengthError = trimmedLength(min, max)(control);
    if (lengthError) return lengthError;
    const value = String(control.value).trim();
    if (hasUnsafeCharacters(value)) return { unsafeCharacters: true };
    return hasMeaningfulText(value) ? null : { meaninglessText: true };
  };
}

export const logoUrlValidator: ValidatorFn = control => {
  const value = normalizeLogoUrl(String(control.value ?? ''));
  if (!value) return { required: true };
  if (/^(?:[a-z]:\\|file:)/iu.test(value)) return { localFilePath: true };
  if (hasUnsafeCharacters(value)) return { invalidLogo: true };
  if (value.startsWith('/') && /^\/[a-zA-Z0-9/_-]+\.(?:svg|png|jpe?g|webp)$/u.test(value)) return null;
  if (/^\/mock-api\/bp\/products\/logo\?id=[0-9a-f-]{36}$/u.test(value)) return null;
  try { const url = new URL(value); return url.protocol === 'https:' && /\.(?:svg|png|jpe?g|webp)$/iu.test(url.pathname) ? null : { invalidLogo: true }; } catch { return { invalidLogo: true }; }
};

export const releaseDateValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  if (!control.value) return { required: true };
  const value = dateOnly(String(control.value));
  if (!value || !nextYear(value)) return { invalidDate: true };
  return value < todayISO() ? { pastDate: true } : null;
};

export const revisionValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const release = group.get('date_release')?.value;
  const revision = group.get('date_revision')?.value;
  const expected = nextYear(String(release ?? ''));
  if (!expected) return null; // el campo liberación informa su propio error
  return revision === expected ? null : { invalidRevision: true };
};

export function uniqueIdValidator(service: Pick<ProductsService, 'verifyId'>, delay = 300): AsyncValidatorFn {
  return (control: AbstractControl): Observable<ValidationErrors | null> => {
    const id = String(control.value ?? '').trim();
    if (!id) return of(null);
    return timer(delay).pipe(
      switchMap(() => service.verifyId(id)),
      map(exists => exists ? { idTaken: true } : null),
      catchError(() => of({ verificationUnavailable: true }))
    );
  };
}
