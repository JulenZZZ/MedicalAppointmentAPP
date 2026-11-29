import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { jwtInterceptor } from './jwt.interceptor';
import { AuthService } from '../services/auth.service';

describe('jwtInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let token: string | null;

  beforeEach(() => {
    token = null;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([jwtInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getToken: () => token } }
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
});
