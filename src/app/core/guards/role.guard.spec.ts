import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { roleGuard } from './role.guard';
import { AuthService } from '../services/auth.service';

describe('roleGuard', () => {
  const userRole = signal<string | null>(null);
  let router: jasmine.SpyObj<Router>;

  const runGuard = (allowedRoles: string[]) =>
    TestBed.runInInjectionContext(() =>
      roleGuard(allowedRoles)({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

  beforeEach(() => {
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { userRole } },
        { provide: Router, useValue: router }
      ]
    });
  });

  it('should allow a Patient into patient routes', () => {
    userRole.set('Patient');

    expect(runGuard(['Patient'])).toBeTrue();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('should allow Doctor and Admin into admin routes', () => {
    for (const role of ['Doctor', 'Admin']) {
      userRole.set(role);
      expect(runGuard(['Doctor', 'Admin'])).withContext(role).toBeTrue();
    }
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('should block a Patient from admin routes and send them to /patient', () => {
    userRole.set('Patient');

    expect(runGuard(['Doctor', 'Admin'])).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/patient']);
  });

  it('should block Doctor and Admin from patient routes and send them to /admin', () => {
    for (const role of ['Doctor', 'Admin']) {
      router.navigate.calls.reset();
      userRole.set(role);
      expect(runGuard(['Patient'])).withContext(role).toBeFalse();
      expect(router.navigate).withContext(role).toHaveBeenCalledOnceWith(['/admin']);
    }
  });

  it('should send users without a role to /auth', () => {
    userRole.set(null);

    expect(runGuard(['Patient'])).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/auth']);
  });

  it('should send users with an unknown role to /auth', () => {
    userRole.set('Hacker');

    expect(runGuard(['Patient'])).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/auth']);
  });
});
