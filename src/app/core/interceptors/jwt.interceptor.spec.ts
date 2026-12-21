import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { jwtInterceptor } from './jwt.interceptor';
import { AuthService } from '../services/auth.service';

describe('jwtInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let token: string | null;
  let expireSession: jasmine.Spy;
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    token = null;
    expireSession = jasmine.createSpy('expireSession').and.callFake(() => (token = null));
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([jwtInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getToken: () => token, expireSession } },
        { provide: Router, useValue: router }
      ]
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should add the Bearer token when the user has a session', () => {
    token = 'jwt-test-token';

    http.get('/api/appointments').subscribe();

    const req = httpMock.expectOne('/api/appointments');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-test-token');
    req.flush([]);
  });

  it('should not add an Authorization header without a session', () => {
    http.get('/api/doctors').subscribe();

    const req = httpMock.expectOne('/api/doctors');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush([]);
  });

  it('should read the token on every request, so login and logout take effect immediately', () => {
    http.get('/api/first').subscribe();
    const first = httpMock.expectOne('/api/first');
    expect(first.request.headers.has('Authorization')).toBeFalse();
    first.flush({});

    token = 'new-token';
    http.get('/api/second').subscribe();
    const second = httpMock.expectOne('/api/second');
    expect(second.request.headers.get('Authorization')).toBe('Bearer new-token');
    second.flush({});

    token = null;
    http.get('/api/third').subscribe();
    const third = httpMock.expectOne('/api/third');
    expect(third.request.headers.has('Authorization')).toBeFalse();
    third.flush({});
  });

  it('should keep the original request body and other headers', () => {
    token = 'jwt-test-token';
    const body = { timeSlotId: 5, paymentMethod: 'SimulatedCreditCard' };

    http.post('/api/appointments', body, { headers: { 'X-Custom': 'yes' } }).subscribe();

    const req = httpMock.expectOne('/api/appointments');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    expect(req.request.headers.get('X-Custom')).toBe('yes');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-test-token');
    req.flush({});
  });

  describe('when the API rejects the token (401)', () => {
    it('should expire the session, go to /auth and still pass the error to the caller', () => {
      token = 'expired-token';
      let status: number | undefined;

      http.get('/api/appointments/my-appointments').subscribe({ error: err => (status = err.status) });
      httpMock.expectOne('/api/appointments/my-appointments').flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(expireSession).toHaveBeenCalledTimes(1);
      expect(router.navigate).toHaveBeenCalledOnceWith(['/auth']);
      expect(status).toBe(401);
    });

    it('should expire the session only once when several requests fail together', () => {
      token = 'expired-token';

      http.get('/api/doctors').subscribe({ error: () => {} });
      http.get('/api/doctors/available').subscribe({ error: () => {} });
      httpMock.expectOne('/api/doctors').flush(null, { status: 401, statusText: 'Unauthorized' });
      httpMock.expectOne('/api/doctors/available').flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(expireSession).toHaveBeenCalledTimes(1);
      expect(router.navigate).toHaveBeenCalledTimes(1);
    });

    it('should not touch a newer session if the user signed in again meanwhile', () => {
      token = 'old-token';

      http.get('/api/doctors').subscribe({ error: () => {} });
      token = 'new-token';
      httpMock.expectOne('/api/doctors').flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(expireSession).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  it('should not expire anything on a 401 from a request without session (e.g. wrong login)', () => {
    http.post('/api/auth/login', {}).subscribe({ error: () => {} });
    httpMock.expectOne('/api/auth/login').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(expireSession).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('should not expire the session on other errors such as 403 or 500', () => {
    token = 'jwt-test-token';

    http.get('/api/admin-only').subscribe({ error: () => {} });
    http.get('/api/broken').subscribe({ error: () => {} });
    httpMock.expectOne('/api/admin-only').flush(null, { status: 403, statusText: 'Forbidden' });
    httpMock.expectOne('/api/broken').flush(null, { status: 500, statusText: 'Server Error' });

    expect(expireSession).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
