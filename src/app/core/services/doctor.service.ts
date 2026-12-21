import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { CreateDoctorRequest, Doctor } from '../models/doctor.model';
import { Observable } from 'rxjs/internal/Observable';
import { CreateTimeSlotRequest, TimeSlot } from '../models/timeslot.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class DoctorService {
  private http = inject(HttpClient);
  // Ajusta la URL según el puerto asignado a tu API de .NET (ejemplo: https://localhost:7025/api/Auth)
  private readonly API_URL = environment.apiUrl;

  getDoctors(): Observable<Doctor[]> {
    return this.http.get<Doctor[]>(`${this.API_URL}/doctors`);
  }

  /** Alta de un médico (solo Admin). */
  createDoctor(doctor: CreateDoctorRequest): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.API_URL}/doctors`, { ...doctor, isActive: true });
  }

  /** Crea una franja horaria libre para un médico (solo Admin). */
  createTimeSlot(slot: CreateTimeSlotRequest): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.API_URL}/timeslots`, slot);
  }

  getDoctorById(doctorId: number): Observable<Doctor> {
    return this.http.get<Doctor>(`${this.API_URL}/doctors/${doctorId}`);
  }

  getAvailableTimeSlots(doctorId?: number, date?: string): Observable<TimeSlot[]> {
    /**
   * Obtiene la lista de turnos/horarios disponibles.
   * Permite filtrar opcionalmente por médico (doctorId) y/o por fecha (date).t
   */
    let params = new HttpParams();

    if (date) {
      params = params.set('date', date);
    }

    // Si hay doctorId, llamamos al endpoint específico del doctor
    if (doctorId && doctorId > 0) {
      return this.http.get<TimeSlot[]>(`${this.API_URL}/doctors/${doctorId}/available-timeslots`, { params });
    }

    
    return this.http.get<TimeSlot[]>(`${this.API_URL}/doctors/available`, { params });
  }
}