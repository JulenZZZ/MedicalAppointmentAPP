import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthFormComponent } from './auth-form.component';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';

describe('AuthFormComponent', () => {
  let component: AuthFormComponent;
  let fixture: ComponentFixture<AuthFormComponent>;
  let httpMock: HttpTestingController;
  let router: Router;
  const loginUrl = `${environment.apiUrl}/auth/login`;
  const registerUrl = `${environment.apiUrl}/auth/register`;

  const fillLogin = (email = 'user@yourmed.com', password = 'Password123!') =>
    component.authForm.patchValue({ email, password });

  const loginResponse = (role: string) => ({ userId: 1, email: 'user@yourmed.com', role, token: 'jwt' });

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AuthFormComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(AuthFormComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should fill demo patient credentials and trigger login on loginAsDemoPatient()', () => {
    spyOn(component, 'onSubmit');

    component.isLoginMode.set(false); // Simula que estaba en registro
    component.loginAsDemoPatient();

    expect(component.isLoginMode()).toBeTrue();
    expect(component.authForm.value.email).toBe('sarah.jenkins@example.com');
    expect(component.authForm.value.password).toBe('Patient123!');
    expect(component.onSubmit).toHaveBeenCalledTimes(1);
  });

  it('should sign in with the demo doctor and open the doctor area', () => {
    const navigate = TestBed.inject(Router).navigate;
    const button = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'))
      .find(b => b.textContent?.trim() === 'Demo Doctor Access');

    button!.click();
    component.loginAsDemoPatient(); // con una petición en curso, el otro acceso no hace nada

    const req = httpMock.expectOne(loginUrl);
    expect(req.request.body).toEqual({ email: 'emily.carter@yourmed.com', password: 'Doctor123!' });
    req.flush({ userId: 50, email: 'emily.carter@yourmed.com', role: 'Doctor', token: 'jwt' });
    expect(navigate).toHaveBeenCalledOnceWith(['/doctor']);
  });

  it('should not send any request when the form is invalid', () => {
    fillLogin('not-an-email', '123');

    component.onSubmit();

    httpMock.expectNone(loginUrl);
    expect(component.isLoading()).toBeFalse();
    expect(component.authForm.touched).toBeTrue();
  });

  describe('redirect after login by role', () => {
    const cases: [string, string][] = [
      ['Patient', '/patient'],
      ['Doctor', '/doctor'],
      ['Admin', '/admin'],
      ['Unknown', '/auth']
    ];

    for (const [role, target] of cases) {
      it(`should send a ${role} to ${target}`, () => {
        fillLogin();
        component.onSubmit();

        const req = httpMock.expectOne(loginUrl);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual({ email: 'user@yourmed.com', password: 'Password123!' });
        req.flush(loginResponse(role));

        expect(component.isLoading()).toBeFalse();
        expect(router.navigate).toHaveBeenCalledOnceWith([target]);
      });
    }
  });

  describe('login errors', () => {
    it('should show the server message on 401', () => {
      fillLogin();
      component.onSubmit();

      httpMock.expectOne(loginUrl).flush({ message: 'Wrong password' }, { status: 401, statusText: 'Unauthorized' });

      expect(component.errorMessage()).toBe('Wrong password');
      expect(component.isLoading()).toBeFalse();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should show a plain-text server message on 400', () => {
      fillLogin();
      component.onSubmit();

      httpMock.expectOne(loginUrl).flush('Email already exists', { status: 400, statusText: 'Bad Request' });

      expect(component.errorMessage()).toBe('Email already exists');
    });

    it('should fall back to a default message on 401 without body', () => {
      fillLogin();
      component.onSubmit();

      httpMock.expectOne(loginUrl).flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(component.errorMessage()).toBe('Invalid credentials or incorrect data provided.');
    });

    it('should show the generic server error on 500', () => {
      fillLogin();
      component.onSubmit();

      httpMock.expectOne(loginUrl).flush({ message: 'Stack trace' }, { status: 500, statusText: 'Server Error' });

      expect(component.errorMessage()).toBe('A server error occurred. Please try again.');
      expect(component.isLoading()).toBeFalse();
    });
  });

  describe('Azure wake-up notice', () => {
    it('should appear after 3 seconds while the request is still pending', fakeAsync(() => {
      fillLogin();
      component.onSubmit();

      tick(2999);
      expect(component.showWakeUpNotice()).toBeFalse();
      tick(1);
      expect(component.showWakeUpNotice()).toBeTrue();

      httpMock.expectOne(loginUrl).flush(loginResponse('Patient'));
      expect(component.showWakeUpNotice()).toBeFalse();
    }));

    it('should not appear when the response arrives before 3 seconds', fakeAsync(() => {
      fillLogin();
      component.onSubmit();

      tick(1000);
      httpMock.expectOne(loginUrl).flush(loginResponse('Patient'));
      tick(5000);

      expect(component.showWakeUpNotice()).toBeFalse();
    }));
  });

  describe('register mode', () => {
    it('should make name required when switching to register and optional when switching back', () => {
      const name = component.authForm.get('name')!;
      expect(name.hasError('required')).toBeFalse();

      component.toggleMode();
      expect(component.isLoginMode()).toBeFalse();
      expect(name.hasError('required')).toBeTrue();

      component.toggleMode();
      expect(component.isLoginMode()).toBeTrue();
      expect(name.hasError('required')).toBeFalse();
    });

    it('should not register without a name', () => {
      component.toggleMode();
      fillLogin();

      component.onSubmit();

      httpMock.expectNone(registerUrl);
      expect(component.authForm.get('name')!.hasError('required')).toBeTrue();
      expect(component.isLoading()).toBeFalse();
    });

    it('should return to login mode with a success message after registering', () => {
      component.toggleMode();
      component.authForm.patchValue({ name: 'Jane Doe', email: 'jane@yourmed.com', password: 'Password123!' });

      component.onSubmit();

      const req = httpMock.expectOne(registerUrl);
      expect(req.request.body).toEqual(jasmine.objectContaining({ name: 'Jane Doe', role: 'Patient' }));
      req.flush({ message: 'User created', id: 11, email: 'jane@yourmed.com' });

      expect(component.isLoginMode()).toBeTrue();
      expect(component.successMessage()).toContain('Account created successfully');
      expect(component.authForm.value.password).toBe('');
      expect(component.authForm.value.email).toBe('jane@yourmed.com');
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('session expired notice', () => {
    const noticeText = () =>
      (fixture.nativeElement as HTMLElement).textContent?.includes('Your session has expired') ?? false;

    it('should show the notice when the user arrives after the session expired', () => {
      TestBed.inject(AuthService).expireSession();
      fixture.detectChanges();

      expect(noticeText()).toBeTrue();
    });

    it('should not show the notice on a normal visit', () => {
      expect(noticeText()).toBeFalse();
    });

    it('should hide the notice while an error message is shown', () => {
      TestBed.inject(AuthService).expireSession();
      component.errorMessage.set('Invalid credentials');
      fixture.detectChanges();

      expect(noticeText()).toBeFalse();
    });
  });
});
