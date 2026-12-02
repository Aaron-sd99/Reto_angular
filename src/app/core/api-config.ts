import { InjectionToken } from '@angular/core';
import { environment } from '../../environments/environment';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiBaseUrl
});
const STORAGE_KEY = 'financial-products.author-id';
let sessionId: string | undefined;

/** El servidor usa un identificador numérico estable, no una credencial de autenticación. */
export function getAuthorId(): string {
  if (sessionId) return sessionId;
  let stored: string | null = null;
  try { stored = globalThis.localStorage.getItem(STORAGE_KEY); } catch { /* almacenamiento bloqueado */ }
  if (stored && /^\d{9}$/.test(stored)) {
    sessionId = stored;
  } else {
    sessionId = String(100000000 + globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % 900000000);
    try { globalThis.localStorage.setItem(STORAGE_KEY, sessionId); } catch { /* conservar en memoria */ }
  }
  return sessionId;
}
export const AUTHOR_ID = new InjectionToken<string>('AUTHOR_ID', {
  providedIn: 'root', factory: getAuthorId
});
