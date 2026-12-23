import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DoctorDashboardComponent } from './doctor-dashboard.component';
import { environment } from '../../../../environments/environment';

describe('DoctorDashboardComponent', () => {
  let component: DoctorDashboardComponent;
  let fixture: ComponentFixture<DoctorDashboardComponent>;
  let httpMock: HttpTestingController;
  const api = `${environment.apiUrl}/doctor-portal`;
  const day = '2026-12-23';

  const patient = { patientId: 7, patientName: 'Sarah Jenkins', patientEmail: 'sarah@example.com', paymentStatus: 'Paid' };
  const appointment = (id: number, status = 'Scheduled') => ({ id, status, ...patient });
  const agenda = (date = day) => ({
    date, totalSlots: 4, bookedSlots: 2, freeSlots: 1, completedAppointments: 0,
    slots: [
      { timeSlotId: 1, startTime: '09:00', endTime: '09:30', state: 'Booked', appointment: appointment(100) },
      { timeSlotId: 2, startTime: '10:00', endTime: '10:30', state: 'Closed', appointment: null },
      { timeSlotId: 3, startTime: '14:00', endTime: '14:30', state: 'Booked', appointment: appointment(101) },
      { timeSlotId: 4, startTime: '15:00', endTime: '15:30', state: 'Free', appointment: null }
    ]
  });
  const upcoming = [
    { ...appointment(100), timeSlotId: 1, date: day, startTime: '09:00', endTime: '09:30' },
    { ...appointment(101), timeSlotId: 3, date: day, startTime: '14:00', endTime: '14:30' }
  ];

  const expectAgenda = (date: string) => httpMock.expectOne(`${api}/agenda?date=${date}`);
  const expectUpcoming = () => httpMock.expectOne(`${api}/appointments/upcoming?days=7`);
  const expectComplete = (id: number) => httpMock.expectOne(`${api}/appointments/${id}/complete`);
  const flushAll = () => {
    httpMock.expectOne(`${api}/me`).flush({ doctorId: 1, userId: 50, name: 'Dr. Emily Carter', specialization: 'Cardiology', email: 'e@yourmed.com' });
    expectAgenda(day).flush(agenda());
    expectUpcoming().flush(upcoming);
    fixture.detectChanges();
  };
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const button = (label: string) =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).filter(b => b.textContent?.trim() === label);

  beforeEach(() => {
    // Las 12:00 UTC: la cita de las 09:00 ya empezó y la de las 14:00 no
    spyOn(Date, 'now').and.returnValue(Date.UTC(2026, 11, 23, 12, 0));
    TestBed.configureTestingModule({
      imports: [DoctorDashboardComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    fixture = TestBed.createComponent(DoctorDashboardComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('should show the agenda of today with patients, free and closed slots', () => {
    flushAll();

    expect(component.isToday()).toBeTrue();
    for (const expected of ['Dr. Emily Carter', 'Cardiology', 'Sarah Jenkins', '09:00 – 09:30', 'Free slot', 'Closed']) {
      expect(text()).withContext(expected).toContain(expected);
    }
  });

  it('should only offer to complete appointments that have already started', () => {
    flushAll();
    expect(button('Mark as completed').length).toBe(1);

    component.now.set(Date.UTC(2026, 11, 23, 14, 0));
    fixture.detectChanges();

    expect(button('Mark as completed').length).toBe(2);
  });

  it('should ask for confirmation and then update the agenda and the upcoming list', () => {
    flushAll();

    button('Mark as completed')[0].click();
    fixture.detectChanges();
    httpMock.expectNone(`${api}/appointments/100/complete`);

    button('Confirm')[0].click();
    expectComplete(100).flush({ ...upcoming[0], status: 'Completed' });
    fixture.detectChanges();

    expect(component.agenda()?.completedAppointments).toBe(1);
    expect(component.agenda()?.slots[0].appointment?.status).toBe('Completed');
    expect(component.upcoming().map(a => a.id)).toEqual([101]);
    expect(button('Mark as completed').length).toBe(0);
  });

  it('should send nothing when the doctor goes back', () => {
    flushAll();
    button('Mark as completed')[0].click();
    fixture.detectChanges();
    button('Back')[0].click();
    fixture.detectChanges();

    expect(button('Mark as completed').length).toBe(1);
  });

  it('should keep the appointment and show the server message when completing fails', () => {
    flushAll();
    component.completeAppointment(100);
    component.completeAppointment(100); // doble clic: una sola petición
    expectComplete(100).flush({ message: 'Only scheduled appointments can be completed.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    expect(component.agenda()?.slots[0].appointment?.status).toBe('Scheduled');
    expect(text()).toContain('Only scheduled appointments can be completed.');
  });

  it('should not change another day if the doctor moved while completing', () => {
    flushAll();
    component.completeAppointment(100);
    component.moveDay(1);
    expectAgenda('2026-12-24').flush({ ...agenda('2026-12-24'), slots: [] });
    expectComplete(100).flush({ ...upcoming[0], status: 'Completed' });

    expect(component.agenda()?.completedAppointments).toBe(0);
  });

  it('should ignore the answer of a day that is no longer selected', () => {
    flushAll();
    component.moveDay(1);
    const skipped = expectAgenda('2026-12-24');
    component.moveDay(1);

    expect(skipped.cancelled).toBeTrue();
    expectAgenda('2026-12-25').flush(agenda('2026-12-25'));
    expect(component.agenda()?.date).toBe('2026-12-25');
  });

  it('should move across months and years', () => {
    flushAll();
    component.selectDate('2026-12-31');
    expectAgenda('2026-12-31').flush(agenda('2026-12-31'));
    component.moveDay(1);
    expectAgenda('2027-01-01').flush(agenda('2027-01-01'));

    expect(component.selectedDate()).toBe('2027-01-01');
  });

  it('should show an error for each section and recover with Retry', () => {
    httpMock.expectOne(`${api}/me`).flush(null, { status: 500, statusText: 'Error' });
    expectAgenda(day).flush({ message: 'No doctor profile is linked to this account.' }, { status: 404, statusText: 'Not Found' });
    expectUpcoming().flush(null, { status: 500, statusText: 'Error' });
    fixture.detectChanges();

    expect(text()).toContain('No doctor profile is linked to this account.');
    expect(text()).toContain('Could not load your upcoming appointments.');

    button('Retry').forEach(b => b.click());
    expectAgenda(day).flush(agenda());
    expectUpcoming().flush(upcoming);
    fixture.detectChanges();

    expect(button('Retry').length).toBe(0);
    expect(text()).toContain('Sarah Jenkins');
  });
});
