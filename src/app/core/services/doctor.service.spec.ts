import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DoctorService } from './doctor.service';
import { environment } from '../../../environments/environment';

describe('DoctorService', () => {
  let service: DoctorService;
  let httpMock: HttpTestingController;
  const api = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(DoctorService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should GET the doctors list', () => {
    const doctors = [{ id: 1, name: 'Dr. Sarah Jenkins', specialization: 'Cardiology' }];
    let result: unknown;

    service.getDoctors().subscribe(d => (result = d));

    const req = httpMock.expectOne(`${api}/doctors`);
    expect(req.request.method).toBe('GET');
    req.flush(doctors);
    expect(result).toEqual(doctors);
  });

  it('should GET a doctor by id', () => {
    service.getDoctorById(7).subscribe();

    const req = httpMock.expectOne(`${api}/doctors/7`);
    expect(req.request.method).toBe('GET');
    req.flush({ id: 7, name: 'Dr. X', specialization: 'General' });
  });

  describe('getAvailableTimeSlots', () => {
    it('should use the global endpoint without params when no filter is given', () => {
      service.getAvailableTimeSlots().subscribe();

      const req = httpMock.expectOne(r => r.url === `${api}/doctors/available`);
      expect(req.request.params.keys()).toEqual([]);
      req.flush([]);
    });

    it('should use the doctor endpoint when a doctor is given', () => {
      service.getAvailableTimeSlots(3).subscribe();

      const req = httpMock.expectOne(r => r.url === `${api}/doctors/3/available-timeslots`);
      expect(req.request.params.has('date')).toBeFalse();
      req.flush([]);
    });

    it('should send the date param on the doctor endpoint', () => {
      service.getAvailableTimeSlots(3, '2026-12-01').subscribe();

      const req = httpMock.expectOne(r => r.url === `${api}/doctors/3/available-timeslots`);
      expect(req.request.params.get('date')).toBe('2026-12-01');
      req.flush([]);
    });

    it('should send the date param on the global endpoint', () => {
      service.getAvailableTimeSlots(undefined, '2026-12-01').subscribe();

      const req = httpMock.expectOne(r => r.url === `${api}/doctors/available`);
      expect(req.request.params.get('date')).toBe('2026-12-01');
      req.flush([]);
    });

    it('should treat doctorId 0 as "all doctors"', () => {
      service.getAvailableTimeSlots(0).subscribe();

      const req = httpMock.expectOne(r => r.url === `${api}/doctors/available`);
      expect(req.request.method).toBe('GET');
      req.flush([]);
    });
  });

  it('should POST a new doctor as active', () => {
    service.createDoctor({ name: 'Dr. Jane Smith', specialization: 'Cardiology', email: 'jane@yourmed.com' }).subscribe();

    const req = httpMock.expectOne(`${api}/doctors`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Dr. Jane Smith', specialization: 'Cardiology', email: 'jane@yourmed.com', isActive: true });
    req.flush({ message: 'ok' });
  });

  it('should POST a time slot to the time slots endpoint', () => {
    const slot = { doctorId: 3, date: '2026-12-22', startTime: '09:00', endTime: '09:30' };

    service.createTimeSlot(slot).subscribe();

    const req = httpMock.expectOne(`${api}/timeslots`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(slot);
    req.flush({ message: 'ok' });
  });
});
