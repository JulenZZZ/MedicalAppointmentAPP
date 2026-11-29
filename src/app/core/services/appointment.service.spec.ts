import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AppointmentService } from './appointment.service';
import { environment } from '../../../environments/environment';

describe('AppointmentService', () => {
  let service: AppointmentService;
  let httpMock: HttpTestingController;
  const api = `${environment.apiUrl}/appointments`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(AppointmentService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should POST a new appointment with the payload', () => {
    const dto = { timeSlotId: 5, paymentMethod: 'SimulatedCreditCard' };

    service.createAppointment(dto).subscribe();

    const req = httpMock.expectOne(api);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    req.flush({});
  });

  it('should GET the appointments of the current patient', () => {
    let result: unknown;

    service.getMyAppointments().subscribe(a => (result = a));

    const req = httpMock.expectOne(`${api}/my-appointments`);
    expect(req.request.method).toBe('GET');
    req.flush([]);
    expect(result).toEqual([]);
  });

  it('should PUT the cancellation of an appointment by id', () => {
    service.cancelAppointment(14).subscribe();

    const req = httpMock.expectOne(`${api}/14/cancel`);
    expect(req.request.method).toBe('PUT');
    req.flush({ message: 'Cancelled' });
  });
});
