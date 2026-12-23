import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, of, switchMap } from 'rxjs';
import { AgendaSlot, DoctorAgenda, DoctorAppointment, DoctorProfile } from '../../../core/models/doctor-portal.model';
import { DoctorPortalService } from '../../../core/services/doctor-portal.service';

const DAY_MS = 24 * 60 * 60 * 1000;

@Component({
  selector: 'app-doctor-dashboard',
  imports: [DatePipe],
  templateUrl: './doctor-dashboard.component.html'
})
export class DoctorDashboardComponent implements OnInit {
  private portal = inject(DoctorPortalService);
  private destroyRef = inject(DestroyRef);
  private agendaRequests = new Subject<string>();

  // La API guarda y compara las horas en UTC, así que aquí se usa el mismo reloj
  readonly now = signal(Date.now());
  readonly today = computed(() => this.toDateString(this.now()));

  profile = signal<DoctorProfile | null>(null);

  selectedDate = signal(this.toDateString(Date.now()));
  agenda = signal<DoctorAgenda | null>(null);
  isLoadingAgenda = signal(true);
  agendaError = signal<string | null>(null);
  isToday = computed(() => this.selectedDate() === this.today());

  upcoming = signal<DoctorAppointment[]>([]);
  isLoadingUpcoming = signal(true);
  upcomingError = signal<string | null>(null);

  /** Cita que espera confirmación antes de marcarse como completada (no se puede deshacer). */
  confirmingId = signal<number | null>(null);
  completingId = signal<number | null>(null);
  actionError = signal<string | null>(null);

  ngOnInit(): void {
    // switchMap: si se cambia de día deprisa, solo cuenta la última petición
    this.agendaRequests.pipe(
      switchMap(date => this.portal.getAgenda(date).pipe(
        map(agenda => ({ agenda, error: null })),
        catchError((err: HttpErrorResponse) => of({
          agenda: null,
          error: this.errorText(err, 'Could not load your agenda. Please try again.')
        }))
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(({ agenda, error }) => {
      this.agenda.set(agenda);
      this.agendaError.set(error);
      this.isLoadingAgenda.set(false);
    });

    // El botón de completar aparece cuando empieza la cita, sin recargar la página
    const clock = setInterval(() => this.now.set(Date.now()), 60_000);
    this.destroyRef.onDestroy(() => clearInterval(clock));

    // Sin perfil la pantalla sigue siendo útil: el saludo usa un texto genérico
    this.portal.getProfile().pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: profile => this.profile.set(profile), error: () => {} });
    this.loadAgenda();
    this.loadUpcoming();
  }

  selectDate(date: string): void {
    if (!date || date === this.selectedDate()) return;
    this.selectedDate.set(date);
    this.loadAgenda();
  }

  moveDay(offset: number): void {
    this.selectDate(this.toDateString(Date.parse(`${this.selectedDate()}T00:00:00Z`) + offset * DAY_MS));
  }

  loadAgenda(): void {
    this.isLoadingAgenda.set(true);
    this.agendaError.set(null);
    this.actionError.set(null);
    this.confirmingId.set(null);
    this.agendaRequests.next(this.selectedDate());
  }

  loadUpcoming(): void {
    this.isLoadingUpcoming.set(true);
    this.upcomingError.set(null);
    this.portal.getUpcomingAppointments().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: list => {
        this.upcoming.set(list);
        this.isLoadingUpcoming.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.upcomingError.set(this.errorText(err, 'Could not load your upcoming appointments.'));
        this.isLoadingUpcoming.set(false);
      }
    });
  }

  /** Misma regla que la API: solo citas programadas que ya han empezado. */
  canComplete(slot: AgendaSlot): boolean {
    return slot.appointment?.status === 'Scheduled'
      && Date.parse(`${this.selectedDate()}T${slot.startTime}:00Z`) <= this.now();
  }

  completeAppointment(appointmentId: number): void {
    if (this.completingId() !== null) return;
    this.completingId.set(appointmentId);
    this.actionError.set(null);

    this.portal.completeAppointment(appointmentId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updated => {
        this.completingId.set(null);
        this.confirmingId.set(null);
        this.markCompleted(updated);
      },
      error: (err: HttpErrorResponse) => {
        this.completingId.set(null);
        this.confirmingId.set(null);
        this.actionError.set(this.errorText(err, 'Could not complete the appointment. Please try again.'));
      }
    });
  }

  private markCompleted(updated: DoctorAppointment): void {
    this.upcoming.update(list => list.filter(a => a.id !== updated.id));
    // Si mientras tanto se cambió de día, la agenda visible no contiene la cita
    this.agenda.update(agenda => {
      if (!agenda?.slots.some(s => s.appointment?.id === updated.id)) return agenda;
      return {
        ...agenda,
        completedAppointments: agenda.completedAppointments + 1,
        slots: agenda.slots.map(s => s.appointment?.id === updated.id
          ? { ...s, appointment: { ...s.appointment, status: updated.status } }
          : s)
      };
    });
  }

  private toDateString(ms: number): string {
    return new Date(ms).toISOString().slice(0, 10);
  }

  private errorText(err: HttpErrorResponse, fallback: string): string {
    return err.error?.message || fallback;
  }
}
