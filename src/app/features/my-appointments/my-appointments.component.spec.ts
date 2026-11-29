import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MyAppointmentsComponent } from './my-appointments.component';
import { AppointmentResponse } from '../../core/models/appointment.model';

describe('MyAppointmentsComponent', () => {
  let component: MyAppointmentsComponent;
  let fixture: ComponentFixture<MyAppointmentsComponent>;
  let httpMock: HttpTestingController;
  let initialReq: TestRequest;

  const mockAppointment: AppointmentResponse = {
    id: 14,
    timeSlotId: 3,
    doctorId: 2,
    doctorName: 'Dr. Emily Carter',
    specialization: 'Cardiology',
    patientId: 10,
    patientName: 'Sarah Jenkins',
    date: '2026-11-27',
    startTime: '09:00',
    endTime: '09:30',
    status: 'Scheduled',
    paymentStatus: 'Paid',
    amountPaid: 50,
    transactionId: 'TXN-00000014'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MyAppointmentsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(MyAppointmentsComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    spyOn(console, 'error'); // los casos de error registran en consola a propósito
    fixture.detectChanges();

    // Petición inicial de ngOnInit (getMyAppointments); cada test decide cómo responderla
    initialReq = httpMock.expectOne(req => req.url.endsWith('/appointments/my-appointments'));
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    initialReq.flush([]);
    expect(component).toBeTruthy();
  });

  describe('loading appointments', () => {
    it('should show the loading state until the request answers', () => {
      expect(component.isLoading()).toBeTrue();

      initialReq.flush([mockAppointment]);

      expect(component.isLoading()).toBeFalse();
      expect(component.appointments()).toEqual([mockAppointment]);
      expect(component.errorMessage()).toBeNull();
    });

    it('should show an error message and stop loading when the request fails', () => {
      initialReq.flush(null, { status: 500, statusText: 'Server Error' });

      expect(component.isLoading()).toBeFalse();
      expect(component.appointments()).toEqual([]);
      expect(component.errorMessage()).toBe('Could not load your appointments. Please try again.');
    });
  });

  describe('cancelling appointments', () => {
    beforeEach(() => {
      initialReq.flush([mockAppointment]);
      component.openCancelModal(mockAppointment);
    });

    it('should cancel appointment and update status and paymentStatus signals', () => {
      expect(component.appointmentToCancel()).toEqual(mockAppointment);

      component.confirmCancelAppointment();
      expect(component.isCancelling()).toBeTrue();

      const cancelReq = httpMock.expectOne(req => req.url.endsWith('/appointments/14/cancel'));
      expect(cancelReq.request.method).toBe('PUT');
      cancelReq.flush({ message: 'Cancelled' });

      expect(component.appointments()[0].status).toBe('Cancelled');
      expect(component.appointments()[0].paymentStatus).toBe('Refunded');
      expect(component.appointmentToCancel()).toBeNull();
      expect(component.isCancelling()).toBeFalse();
      expect(component.successMessage()).toContain('#14');
    });

    it('should keep the appointment unchanged and show the server message when cancelling fails', () => {
      component.confirmCancelAppointment();

      httpMock
        .expectOne(req => req.url.endsWith('/appointments/14/cancel'))
        .flush({ message: 'Too late to cancel' }, { status: 400, statusText: 'Bad Request' });

      expect(component.appointments()[0].status).toBe('Scheduled');
      expect(component.appointments()[0].paymentStatus).toBe('Paid');
      expect(component.errorMessage()).toBe('Too late to cancel');
      expect(component.isCancelling()).toBeFalse();
      expect(component.appointmentToCancel()).toBeNull();
    });

    it('should show a generic message when the cancel error has no body', () => {
      component.confirmCancelAppointment();

      httpMock
        .expectOne(req => req.url.endsWith('/appointments/14/cancel'))
        .flush(null, { status: 500, statusText: 'Server Error' });

      expect(component.errorMessage()).toBe('Could not cancel the appointment. Please try again.');
    });

    it('should not close the modal while the cancellation is in flight', () => {
      component.confirmCancelAppointment();

      component.closeCancelModal();
      expect(component.appointmentToCancel()).toEqual(mockAppointment);

      httpMock.expectOne(req => req.url.endsWith('/appointments/14/cancel')).flush({ message: 'Cancelled' });
    });

    it('should close the modal without any request when nothing is in flight', () => {
      component.closeCancelModal();

      expect(component.appointmentToCancel()).toBeNull();
      httpMock.expectNone(req => req.url.includes('/cancel'));
    });
  });

  it('should do nothing on confirm when no appointment is selected', () => {
    initialReq.flush([]);

    component.confirmCancelAppointment();

    httpMock.expectNone(req => req.url.includes('/cancel'));
    expect(component.isCancelling()).toBeFalse();
  });

  describe('getStatusBadgeClass', () => {
    beforeEach(() => initialReq.flush([]));

    it('should return a colour per known status, ignoring case', () => {
      expect(component.getStatusBadgeClass('Scheduled')).toContain('text-[#00529B]');
      expect(component.getStatusBadgeClass('COMPLETED')).toContain('text-[#007A3D]');
      expect(component.getStatusBadgeClass('cancelled')).toContain('text-rose-700');
    });

    it('should return the neutral style for unknown statuses', () => {
      expect(component.getStatusBadgeClass('Pending')).toContain('text-slate-700');
    });
  });
});
