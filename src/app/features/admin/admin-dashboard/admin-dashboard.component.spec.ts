import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AdminDashboardComponent } from './admin-dashboard.component';
import { environment } from '../../../../environments/environment';
import { formatDate } from '../schedule-generator';

describe('AdminDashboardComponent', () => {
  let component: AdminDashboardComponent;
  let fixture: ComponentFixture<AdminDashboardComponent>;
  let httpMock: HttpTestingController;
  const api = environment.apiUrl;

  const doctors = [
    { id: 2, name: 'Dr. Marcus Vance', specialization: 'Dermatology', email: 'marcus@yourmed.com', isActive: true },
    { id: 1, name: 'Dr. Emily Carter', specialization: 'Cardiology', email: 'emily@yourmed.com', isActive: true },
    { id: 3, name: 'Dr. Hannah Lin', specialization: 'Cardiology', email: 'hannah@yourmed.com', isActive: true }
  ];
  const slots = [
    { id: 10, doctorId: 1, doctorName: 'Dr. Emily Carter', specialization: 'Cardiology', date: '2026-12-22', startTime: '09:00', endTime: '09:30', isAvailable: true },
    { id: 11, doctorId: 1, doctorName: 'Dr. Emily Carter', specialization: 'Cardiology', date: '2026-12-22', startTime: '09:30', endTime: '10:00', isAvailable: true },
    { id: 12, doctorId: 2, doctorName: 'Dr. Marcus Vance', specialization: 'Dermatology', date: '2026-12-23', startTime: '14:00', endTime: '14:30', isAvailable: true }
  ];

  const expectLoad = () => ({
    doctors: httpMock.expectOne(`${api}/doctors`),
    slots: httpMock.expectOne(r => r.url === `${api}/doctors/available`)
  });

  const flushLoad = (d: unknown[] = doctors, s: unknown[] = slots) => {
    const reqs = expectLoad();
    reqs.doctors.flush(d);
    reqs.slots.flush(s);
  };

  const tomorrow = () => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return formatDate(date);
  };

  /** Prepara el generador para crear 3 franjas (09:00–10:30, 30 min) mañana. */
  const setUpThreeSlots = () => {
    component.selectedWeekdays.set([0, 1, 2, 3, 4, 5, 6]);
    component.scheduleForm.setValue({
      doctorId: 3, fromDate: tomorrow(), toDate: tomorrow(), startTime: '09:00', endTime: '10:30', durationMinutes: 30
    });
  };

  /** Responde una a una las peticiones de franjas pendientes con el estado indicado. */
  const answerSlotRequests = (statusFor: (req: TestRequest, index: number) => number) => {
    let index = 0;
    let pending = httpMock.match(`${api}/timeslots`);
    while (pending.length) {
      for (const req of pending) {
        const status = statusFor(req, index++);
        if (status === 200) req.flush({ message: 'ok' });
        else req.flush({ message: 'error' }, { status, statusText: 'Error' });
      }
      pending = httpMock.match(`${api}/timeslots`);
    }
    return index;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminDashboardComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  describe('loading data', () => {
    it('should load doctors sorted by name and the free slots', () => {
      expect(component.isLoading()).toBeTrue();

      flushLoad();

      expect(component.isLoading()).toBeFalse();
      expect(component.doctors().map(d => d.name)).toEqual(['Dr. Emily Carter', 'Dr. Hannah Lin', 'Dr. Marcus Vance']);
      expect(component.freeSlots().length).toBe(3);
    });

    it('should compute the summary per doctor', () => {
      flushLoad();

      expect(component.slotCountByDoctor().get(1)).toBe(2);
      expect(component.slotCountByDoctor().get(2)).toBe(1);
      expect(component.slotCountByDoctor().has(3)).toBeFalse();
      expect(component.nextSlotByDoctor().get(1)?.startTime).toBe('09:00');
      expect(component.doctorsWithoutAvailability()).toBe(1);
      expect(component.specialties()).toEqual(['Cardiology', 'Dermatology']);
    });

    it('should render the doctors and flag the ones without availability', () => {
      flushLoad();
      fixture.detectChanges();
      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

      expect(text).toContain('Dr. Hannah Lin');
      expect(text).toContain('2 free slots');
      expect(text).toContain('No availability');
    });

    it('should show an error and stop loading when the request fails', () => {
      const reqs = expectLoad();
      reqs.doctors.flush(null, { status: 500, statusText: 'Server Error' });

      expect(reqs.slots.cancelled).toBeTrue(); // forkJoin cancela la otra petición

      expect(component.isLoading()).toBeFalse();
      expect(component.loadError()).toBe('Could not load doctors and availability. Please try again.');
    });
  });

  describe('upcoming availability', () => {
    beforeEach(() => flushLoad());

    it('should group free slots by date', () => {
      expect(component.availabilityByDate().map(d => [d.date, d.slots.length])).toEqual([
        ['2026-12-22', 2],
        ['2026-12-23', 1]
      ]);
    });

    it('should filter by doctor', () => {
      component.availabilityDoctorId.set(2);

      expect(component.availabilityByDate().map(d => d.date)).toEqual(['2026-12-23']);
    });
  });

  describe('adding a doctor', () => {
    beforeEach(() => flushLoad());

    it('should not send anything while the form is invalid', () => {
      component.doctorForm.setValue({ name: 'Dr. X', specialization: '', email: 'not-an-email' });

      component.createDoctor();

      httpMock.expectNone(`${api}/doctors`);
      expect(component.doctorForm.touched).toBeTrue();
    });

    it('should create the doctor, reset the form and reload the data', () => {
      component.doctorForm.setValue({ name: '  Dr. Jane Smith ', specialization: 'Neurology', email: 'jane@yourmed.com' });

      component.createDoctor();
      expect(component.isSavingDoctor()).toBeTrue();

      const req = httpMock.expectOne(r => r.method === 'POST' && r.url === `${api}/doctors`);
      expect(req.request.body).toEqual({ name: 'Dr. Jane Smith', specialization: 'Neurology', email: 'jane@yourmed.com', isActive: true });
      req.flush({ message: 'ok' });

      expect(component.isSavingDoctor()).toBeFalse();
      expect(component.doctorNotice()?.type).toBe('success');
      expect(component.doctorForm.value.name).toBe('');
      flushLoad(); // recarga tras el alta
    });

    it('should show the server message when the API rejects the doctor', () => {
      component.doctorForm.setValue({ name: 'Dr. Jane Smith', specialization: 'Neurology', email: 'jane@yourmed.com' });

      component.createDoctor();
      httpMock.expectOne(r => r.method === 'POST').flush({ message: 'Email already in use' }, { status: 400, statusText: 'Bad Request' });

      expect(component.doctorNotice()).toEqual({ type: 'error', text: 'Email already in use' });
      expect(component.isSavingDoctor()).toBeFalse();
    });
  });

  describe('schedule generator', () => {
    beforeEach(() => flushLoad());

    it('should preview the slots for the selected doctor and dates', () => {
      setUpThreeSlots();

      expect(component.schedulePlan().error).toBeNull();
      expect(component.schedulePlan().slots.map(s => s.startTime)).toEqual(['09:00', '09:30', '10:00']);
      expect(component.schedulePlan().slots.every(s => s.doctorId === 3)).toBeTrue();
    });

    it('should require a doctor before generating', () => {
      expect(component.schedulePlan().error).toBe('Select a doctor.');

      component.generateSchedule();

      httpMock.expectNone(`${api}/timeslots`);
    });

    it('should toggle weekdays', () => {
      component.toggleWeekday(6);
      expect(component.isWeekdaySelected(6)).toBeTrue();

      component.toggleWeekday(1);
      expect(component.isWeekdaySelected(1)).toBeFalse();
    });

    it('should preselect the doctor from the team list', () => {
      component.planScheduleFor(component.doctors()[1]);

      expect(component.scheduleForm.controls.doctorId.value).toBe(3);
    });

    it('should create every slot, count the results and reload the availability', () => {
      setUpThreeSlots();

      component.generateSchedule();
      expect(component.progress()?.running).toBeTrue();

      const sent = answerSlotRequests(() => 200);

      expect(sent).toBe(3);
      expect(component.progress()).toEqual({ total: 3, created: 3, skipped: 0, failed: 0, running: false });
      expect(component.scheduleNotice()).toEqual({ type: 'success', text: '3 slots created.' });
      flushLoad();
    });

    it('should send at most 3 requests at the same time', () => {
      component.selectedWeekdays.set([0, 1, 2, 3, 4, 5, 6]);
      component.scheduleForm.setValue({ doctorId: 3, fromDate: tomorrow(), toDate: tomorrow(), startTime: '09:00', endTime: '12:00', durationMinutes: 30 });

      component.generateSchedule();

      const firstWave = httpMock.match(`${api}/timeslots`);
      expect(firstWave.length).toBe(3);
      firstWave.forEach(req => req.flush({ message: 'ok' }));
      answerSlotRequests(() => 200);
      flushLoad();
    });

    it('should count existing slots as skipped and other errors as failed', () => {
      setUpThreeSlots();

      component.generateSchedule();
      answerSlotRequests((_, i) => [200, 400, 500][i]);

      expect(component.progress()).toEqual({ total: 3, created: 1, skipped: 1, failed: 1, running: false });
      expect(component.scheduleNotice()).toEqual({ type: 'error', text: '1 slot created, 1 already existed, 1 failed.' });
      flushLoad();
    });

    it('should not report an error when every slot already existed', () => {
      setUpThreeSlots();

      component.generateSchedule();
      answerSlotRequests(() => 400);

      expect(component.scheduleNotice()).toEqual({ type: 'success', text: 'All these slots already existed. Nothing new was created.' });
      flushLoad();
    });

    it('should stop when the session expires (401)', () => {
      setUpThreeSlots();

      component.generateSchedule();
      const [first] = httpMock.match(`${api}/timeslots`);
      first.flush(null, { status: 401, statusText: 'Unauthorized' });
      httpMock.match(`${api}/timeslots`); // las peticiones en curso se cancelan

      expect(component.progress()?.running).toBeFalse();
      expect(component.scheduleNotice()?.text).toContain('session has expired');
    });

    it('should ignore a second click while generating', () => {
      setUpThreeSlots();

      component.generateSchedule();
      component.generateSchedule();

      expect(answerSlotRequests(() => 200)).toBe(3);
      flushLoad();
    });
  });
});
