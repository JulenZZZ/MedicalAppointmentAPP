import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { authGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

describe('authGuard', () => {
  const isAuthenticated = signal(false);
  let tokenExpired = false;
  let authService: { isAuthenticated: typeof isAuthenticated; hasExpiredToken: () => boolean; expireSession: jasmine.Spy };
  let router: jasmine.SpyObj<Router>;

  const runGuard = () =>
    TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

  beforeEach(() => {
    tokenExpired = false;
    authService = {
      isAuthenticated,
      hasExpiredToken: () => tokenExpired,
      expireSession: jasmine.createSpy('expireSession')
    };
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: Router, useValue: router }
      ]
    });
  });

  it('should allow access when the user has a valid session', () => {
    isAuthenticated.set(true);

    expect(runGuard()).toBeTrue();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(authService.expireSession).not.toHaveBeenCalled();
  });

  it('should block access and redirect to /auth when there is no session', () => {
    isAuthenticated.set(false);

    expect(runGuard()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/auth']);
    expect(authService.expireSession).not.toHaveBeenCalled();
  });

  it('should expire the session and redirect to /auth when the token has expired', () => {
    isAuthenticated.set(true);
    tokenExpired = true;

    expect(runGuard()).toBeFalse();
    expect(authService.expireSession).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledOnceWith(['/auth']);
  });
});
