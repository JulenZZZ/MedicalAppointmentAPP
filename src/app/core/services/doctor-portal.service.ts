import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DoctorAgenda, DoctorAppointment, DoctorProfile } from '../models/doctor-portal.model';

/** Endpoints del portal del médico (solo rol Doctor). */
@Injectable({ providedIn: 'root' })
export class DoctorPortalService {
  private http = inject(HttpClient);
  private readonly API_URL = `${environment.apiUrl}/doctor-portal`;

  getProfile(): Observable<DoctorProfile> {
    return this.http.get<DoctorProfile>(`${this.API_URL}/me`);
  }

  getAgenda(date: string): Observable<DoctorAgenda> {
    return this.http.get<DoctorAgenda>(`${this.API_URL}/agenda`, { params: { date } });
  }

  getUpcomingAppointments(days = 7): Observable<DoctorAppointment[]> {
    return this.http.get<DoctorAppointment[]>(`${this.API_URL}/appointments/upcoming`, { params: { days } });
  }

  completeAppointment(appointmentId: number): Observable<DoctorAppointment> {
    return this.http.put<DoctorAppointment>(`${this.API_URL}/appointments/${appointmentId}/complete`, {});
  }
}
