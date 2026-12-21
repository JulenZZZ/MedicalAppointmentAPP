import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, forkJoin, from, mergeMap, of, throwError } from 'rxjs';
import { DoctorService } from '../../../core/services/doctor.service';
import { Doctor } from '../../../core/models/doctor.model';
import { CreateTimeSlotRequest, TimeSlot } from '../../../core/models/timeslot.model';
import { MAX_SLOTS_PER_BATCH, buildSchedule, formatDate } from '../schedule-generator';

type Notice = { type: 'success' | 'error'; text: string } | null;
type SlotResult = 'created' | 'skipped' | 'failed';

export interface GenerationProgress {
  total: number;
  created: number;
  skipped: number;
  failed: number;
  running: boolean;
}

/** Peticiones simultáneas al generar horarios (la API está en el plan gratuito de Azure). */
const GENERATION_CONCURRENCY = 3;

const addDays = (date: Date, days: number): Date => {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
};

@Component({
  selector: 'app-admin-dashboard',
  imports: [CommonModule, ReactiveFormsModule, DatePipe],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.css'
})
export class AdminDashboardComponent implements OnInit {
  private doctorService = inject(DoctorService);
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);

  readonly maxSlotsPerBatch = MAX_SLOTS_PER_BATCH;

  readonly weekdayOptions = [
    { value: 1, label: 'Mon' },
    { value: 2, label: 'Tue' },
    { value: 3, label: 'Wed' },
    { value: 4, label: 'Thu' },
    { value: 5, label: 'Fri' },
    { value: 6, label: 'Sat' },
    { value: 0, label: 'Sun' }
  ];
  readonly durationOptions = [15, 20, 30, 45, 60];

  // --- Datos ---
  doctors = signal<Doctor[]>([]);
  freeSlots = signal<TimeSlot[]>([]);
  isLoading = signal<boolean>(true);
  loadError = signal<string | null>(null);

  // --- Resumen ---
  slotCountByDoctor = computed(() => {
    const counts = new Map<number, number>();
    for (const slot of this.freeSlots()) {
      counts.set(slot.doctorId, (counts.get(slot.doctorId) ?? 0) + 1);
    }
    return counts;
  });

  nextSlotByDoctor = computed(() => {
    const next = new Map<number, TimeSlot>();
    for (const slot of this.freeSlots()) {
      if (!next.has(slot.doctorId)) next.set(slot.doctorId, slot); // la API los devuelve ordenados
    }
    return next;
  });

  specialties = computed(() =>
    [...new Set(this.doctors().map(d => d.specialization).filter(Boolean))].sort()
  );

  doctorsWithoutAvailability = computed(() =>
    this.doctors().filter(d => !this.slotCountByDoctor().has(d.id)).length
  );

  // --- Calendario de huecos libres ---
  availabilityDoctorId = signal<number | null>(null);

  availabilityByDate = computed(() => {
    const doctorId = this.availabilityDoctorId();
    const groups = new Map<string, TimeSlot[]>();
    for (const slot of this.freeSlots()) {
      if (doctorId && slot.doctorId !== doctorId) continue;
      const day = String(slot.date).substring(0, 10);
      if (!groups.has(day)) groups.set(day, []);
      groups.get(day)!.push(slot);
    }
    return [...groups.entries()].slice(0, 7).map(([date, slots]) => ({ date, slots }));
  });

  // --- Alta de médicos ---
  doctorForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    specialization: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]]
  });
  isSavingDoctor = signal<boolean>(false);
  doctorNotice = signal<Notice>(null);

  // --- Generador de horarios ---
  scheduleForm = this.fb.nonNullable.group({
    doctorId: [0, [Validators.required, Validators.min(1)]],
    fromDate: [formatDate(addDays(new Date(), 1)), Validators.required],
    toDate: [formatDate(addDays(new Date(), 14)), Validators.required],
    startTime: ['09:00', Validators.required],
    endTime: ['14:00', Validators.required],
    durationMinutes: [30, Validators.required]
  });
  selectedWeekdays = signal<number[]>([1, 2, 3, 4, 5]);
  private scheduleValue = toSignal(this.scheduleForm.valueChanges, { initialValue: this.scheduleForm.getRawValue() });

  schedulePlan = computed(() => {
    const value = { ...this.scheduleForm.getRawValue(), ...this.scheduleValue() };
    return buildSchedule({
      doctorId: Number(value.doctorId),
      fromDate: value.fromDate,
      toDate: value.toDate,
      weekdays: this.selectedWeekdays(),
      startTime: value.startTime,
      endTime: value.endTime,
      durationMinutes: Number(value.durationMinutes)
    });
  });

  progress = signal<GenerationProgress | null>(null);
  scheduleNotice = signal<Notice>(null);

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.isLoading.set(true);
    this.loadError.set(null);

    forkJoin({
      doctors: this.doctorService.getDoctors(),
      slots: this.doctorService.getAvailableTimeSlots()
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ doctors, slots }) => {
          this.doctors.set([...doctors].sort((a, b) => a.name.localeCompare(b.name)));
          this.freeSlots.set(slots);
          this.isLoading.set(false);
        },
        error: () => {
          this.loadError.set('Could not load doctors and availability. Please try again.');
          this.isLoading.set(false);
        }
      });
  }

  // --- Alta de médicos ---
  isInvalid(control: string): boolean {
    const field = this.doctorForm.get(control);
    return !!field && field.invalid && field.touched;
  }

  createDoctor(): void {
    if (this.doctorForm.invalid || this.isSavingDoctor()) {
      this.doctorForm.markAllAsTouched();
      return;
    }

    const doctor = {
      name: this.doctorForm.controls.name.value.trim(),
      specialization: this.doctorForm.controls.specialization.value.trim(),
      email: this.doctorForm.controls.email.value.trim()
    };

    this.isSavingDoctor.set(true);
    this.doctorNotice.set(null);

    this.doctorService.createDoctor(doctor)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSavingDoctor.set(false);
          this.doctorForm.reset();
          this.doctorNotice.set({ type: 'success', text: `${doctor.name} has been added. Generate a schedule to open their agenda.` });
          this.loadData();
        },
        error: (err: HttpErrorResponse) => {
          this.isSavingDoctor.set(false);
          this.doctorNotice.set({ type: 'error', text: this.errorText(err, 'Could not add the doctor. Please try again.') });
        }
      });
  }

  // --- Generador de horarios ---
  isWeekdaySelected(day: number): boolean {
    return this.selectedWeekdays().includes(day);
  }

  toggleWeekday(day: number): void {
    this.selectedWeekdays.update(days =>
      days.includes(day) ? days.filter(d => d !== day) : [...days, day]
    );
  }

  /** Abre el generador ya preparado para un médico concreto. */
  planScheduleFor(doctor: Doctor): void {
    this.scheduleForm.controls.doctorId.setValue(doctor.id);
    this.scheduleNotice.set(null);
    document.getElementById('schedule-generator')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  generateSchedule(): void {
    const plan = this.schedulePlan();
    if (plan.error || plan.slots.length === 0 || this.progress()?.running) return;

    this.scheduleNotice.set(null);
    this.progress.set({ total: plan.slots.length, created: 0, skipped: 0, failed: 0, running: true });

    from(plan.slots)
      .pipe(
        mergeMap(slot => this.createSlot(slot), GENERATION_CONCURRENCY),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: result => this.progress.update(p => p && { ...p, [result]: p[result] + 1 }),
        error: () => {
          // 401: el interceptor ya cerró la sesión; se detiene la generación
          this.progress.update(p => p && { ...p, running: false });
          this.scheduleNotice.set({ type: 'error', text: 'Your session has expired. The schedule generation was stopped.' });
        },
        complete: () => {
          const p = this.progress();
          this.progress.update(current => current && { ...current, running: false });
          if (p) this.scheduleNotice.set(this.summaryNotice(p));
          this.loadData();
        }
      });
  }

  private createSlot(slot: CreateTimeSlotRequest) {
    return this.doctorService.createTimeSlot(slot).pipe(
      mergeMap(() => of<SlotResult>('created')),
      catchError((err: HttpErrorResponse) => {
        if (err.status === 401) return throwError(() => err);
        // 400: la API rechaza franjas idénticas que ya existen
        return of<SlotResult>(err.status === 400 ? 'skipped' : 'failed');
      })
    );
  }

  private summaryNotice(p: GenerationProgress): Notice {
    if (p.created === 0 && p.failed === 0) {
      return { type: 'success', text: 'All these slots already existed. Nothing new was created.' };
    }
    const parts = [`${p.created} slot${p.created === 1 ? '' : 's'} created`];
    if (p.skipped) parts.push(`${p.skipped} already existed`);
    if (p.failed) parts.push(`${p.failed} failed`);
    return { type: p.failed > 0 ? 'error' : 'success', text: parts.join(', ') + '.' };
  }

  progressPercent(p: GenerationProgress): number {
    return p.total ? Math.round(((p.created + p.skipped + p.failed) / p.total) * 100) : 0;
  }

  private errorText(err: HttpErrorResponse, fallback: string): string {
    if (typeof err?.error === 'string' && err.error) return err.error;
    return err?.error?.message || fallback;
  }
}
