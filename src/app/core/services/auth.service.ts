import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { AuthResponse, LoginRequest, RegisterRequest, UserSession } from '../models/auth.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private readonly API_URL = environment.apiUrl + '/auth';

  // Aviso de "sesión caducada" que muestra el formulario de login
  private sessionExpiredSignal = signal<boolean>(false);
  readonly sessionExpiredNotice = this.sessionExpiredSignal.asReadonly();

  // 1. Signal privado con el estado inicial desde localStorage
  private currentUserSignal = signal<UserSession | null>(this.getUserFromStorage());

  // 2. Signals públicos de solo lectura y computados
  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = computed(() => !!this.currentUserSignal());
  readonly userRole = computed(() => this.currentUserSignal()?.role ?? null);

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.API_URL}/login`, credentials).pipe(
      tap(response => this.handleAuthSuccess(response))
    );
  }

  register(data: RegisterRequest): Observable<{ message: string; id: number; email: string }> {
    return this.http.post<{ message: string; id: number; email: string }>(`${this.API_URL}/register`, data);
  }

  logout(): void {
    localStorage.removeItem('user_session');
    this.currentUserSignal.set(null);
  }

  /**
   * Cierra la sesión porque el token ya no es válido (caducado o rechazado por la API)
   * y deja preparado el aviso para el formulario de login.
   */
  expireSession(): void {
    this.logout();
    this.sessionExpiredSignal.set(true);
  }

  dismissSessionExpiredNotice(): void {
    this.sessionExpiredSignal.set(false);
  }

  /** true si hay sesión y su token tiene una fecha de caducidad (exp) ya pasada. */
  hasExpiredToken(): boolean {
    const token = this.getToken();
    return !!token && AuthService.isTokenExpired(token);
  }

  /**
   * Lee el claim "exp" del JWT. Si el token no se puede decodificar no se da por caducado:
   * en ese caso será la API quien lo rechace con un 401.
   */
  static isTokenExpired(token: string, now: number = Date.now()): boolean {
    try {
      const payload = token.split('.')[1];
      if (!payload) return false;
      const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
      const exp = JSON.parse(json)?.exp;
      return typeof exp === 'number' && exp * 1000 <= now;
    } catch {
      return false;
    }
  }

  getToken(): string | null {
    return this.currentUserSignal()?.token ?? null;
  }
  
  wakeUpServer(): void {
  const rootUrl = environment.apiUrl.replace(/\/api\/?$/, '');

  // no-cors: solo queremos despertar la API, no leer la respuesta; evita errores de CORS en consola
  fetch(rootUrl, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
}

  private handleAuthSuccess(response: AuthResponse): void {
    const session: UserSession = {
      userId: response.userId,
      email: response.email,
      role: response.role,
      token: response.token
    };

    localStorage.setItem('user_session', JSON.stringify(session));
    this.currentUserSignal.set(session);
    this.sessionExpiredSignal.set(false);
  }

  private getUserFromStorage(): UserSession | null {
    const data = localStorage.getItem('user_session');
    if (!data) return null;
    try {
      const session = JSON.parse(data) as UserSession;
      // Una sesión guardada con el token caducado no se restaura
      if (session?.token && AuthService.isTokenExpired(session.token)) {
        localStorage.removeItem('user_session');
        this.sessionExpiredSignal.set(true);
        return null;
      }
      return session;
    } catch {
      return null;
    }
  }
}