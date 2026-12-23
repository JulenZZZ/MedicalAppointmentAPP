import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DoctorPortalService } from './doctor-portal.service';
import { environment } from '../../../environments/environment';

describe('DoctorPortalService', () => {
  let service: DoctorPortalService;
  let httpMock: HttpTestingController;
  const api = `${environment.apiUrl}/doctor-portal`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DoctorPortalService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should GET the profile, the agenda of a date and the upcoming appointments', () => {
    service.getProfile().subscribe();
    service.getAgenda('2026-12-23').subscribe();
    service.getUpcomingAppointments().subscribe();

    for (const url of ['/me', '/agenda?date=2026-12-23', '/appointments/upcoming?days=7']) {
      const req = httpMock.expectOne(`${api}${url}`);
      expect(req.request.method).withContext(url).toBe('GET');
      req.flush({});
    }
  });

  it('should PUT to complete an appointment', () => {
    service.completeAppointment(100).subscribe();

    const req = httpMock.expectOne(`${api}/appointments/100/complete`);
    expect(req.request.method).toBe('PUT');
    req.flush({});
  });
});
