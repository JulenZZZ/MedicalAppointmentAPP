import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { NavbarComponent } from './navbar.component';
import { AuthService } from '../../core/services/auth.service';

describe('NavbarComponent', () => {
  let component: NavbarComponent;
  let fixture: ComponentFixture<NavbarComponent>;

  const session = { userId: 10, email: 'patient@yourmed.com', role: 'Patient', token: 'jwt' };

  const setup = async (withSession: boolean) => {
    localStorage.clear();
    if (withSession) localStorage.setItem('user_session', JSON.stringify(session));

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(NavbarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  afterEach(() => localStorage.clear());

  it('should create', async () => {
    await setup(false);
    expect(component).toBeTruthy();
    expect(component.isLoggedIn).toBeFalse();
  });

  it('should expose the session state of a logged-in user', async () => {
    await setup(true);

    expect(component.isLoggedIn).toBeTrue();
    expect(component.userRole).toBe('Patient');
  });

  it('should toggle the mobile menu', async () => {
    await setup(false);

    component.toggleMobileMenu();
    expect(component.isMobileMenuOpen).toBeTrue();
    component.toggleMobileMenu();
    expect(component.isMobileMenuOpen).toBeFalse();
  });

  it('should clear the session, close the mobile menu and go to /auth on logout', async () => {
    await setup(true);
    const router = TestBed.inject(Router);
    const authService = TestBed.inject(AuthService);
    spyOn(router, 'navigate').and.resolveTo(true);
    component.isMobileMenuOpen = true;

    component.logout();

    expect(localStorage.getItem('user_session')).toBeNull();
    expect(authService.isAuthenticated()).toBeFalse();
    expect(component.isLoggedIn).toBeFalse();
    expect(component.userRole).toBeNull();
    expect(component.isMobileMenuOpen).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/auth']);
  });
});
