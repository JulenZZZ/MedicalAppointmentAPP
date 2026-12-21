import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const token = authService.getToken();

  if (!token) {
    return next(req);
  }

  const clonedRequest = req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });

  return next(clonedRequest).pipe(
    catchError((error: unknown) => {
      // La API rechaza el token (caducado o firmado con otra clave): se cierra la sesión.
      // Solo si sigue siendo la misma sesión, para no expulsar a quien ya volvió a iniciar sesión.
      if (error instanceof HttpErrorResponse && error.status === 401 && authService.getToken() === token) {
        authService.expireSession();
        router.navigate(['/auth']);
      }
      return throwError(() => error);
    })
  );
};
