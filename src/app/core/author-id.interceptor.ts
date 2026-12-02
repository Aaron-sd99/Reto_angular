import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_BASE_URL, AUTHOR_ID } from './api-config';

export const authorIdInterceptor: HttpInterceptorFn = (request, next) => {
  const base = inject(API_BASE_URL).replace(/\/$/, '');
  return next(request.url === base || request.url.startsWith(base + '/')
    ? request.clone({ setHeaders: { authorId: inject(AUTHOR_ID) } })
    : request);
};
