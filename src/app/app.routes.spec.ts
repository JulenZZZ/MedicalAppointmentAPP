import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { routes } from './app.routes';

describe('role areas', () => {
  const urlFor = async (role: string, target: string) => {
    localStorage.setItem('user_session', JSON.stringify({ userId: 1, email: 'a@yourmed.com', role, token: 'jwt' }));
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)]
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl(target);
    // El guard redirige con navigate(): se espera a que termine esa segunda navegación
    for (let i = 0; i < 50 && router.url === '/'; i++) await new Promise(r => setTimeout(r, 10));
    return router.url;
  };

  afterEach(() => localStorage.clear());

  for (const [role, target, expected] of [
    ['Doctor', '/doctor', '/doctor'],
    ['Doctor', '/admin', '/doctor'],
    ['Admin', '/admin', '/admin'],
    ['Admin', '/doctor', '/admin'],
    ['Patient', '/doctor', '/patient']
  ]) {
    it(`should take ${role} opening ${target} to ${expected}`, async () => {
      expect(await urlFor(role, target)).toBe(expected);
    });
  }
});
