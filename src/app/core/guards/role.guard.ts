import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { homeRouteFor } from './role-home';

export const roleGuard = (allowedRoles: string[]): CanActivateFn => {
  return (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    const userRole = authService.userRole();

    // Si el usuario tiene sesión y su rol está dentro de los permitidos
    if (userRole && allowedRoles.includes(userRole)) {
      return true;
    }

    // Si no tiene el rol adecuado, redirigir a su área correspondiente
    router.navigate([homeRouteFor(userRole)]);

    return false;
  };
};