import { Routes } from '@angular/router';
import { AuthFormComponent } from './features/auth/auth-form/auth-form.component';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { MyAppointmentsComponent } from './features/my-appointments/my-appointments.component';
import { LandingComponent } from './features/landing/landing.component';

export const routes: Routes = [
  { 
    path: '', 
    component: LandingComponent // carga eager: evita un salto de red antes de pintar el LCP
  },
  { 
    path: 'auth', 
    component: AuthFormComponent 
  },
  { 
    path: 'patient', 
    canActivate: [authGuard, roleGuard(['Patient'])],
    loadComponent: () => import('./features/patient/patient-dashboard/patient-dashboard.component')
      .then(m => m.PatientDashboardComponent)
  },
  {
    path: 'doctor',
    canActivate: [authGuard, roleGuard(['Doctor'])],
    loadComponent: () => import('./features/doctor/doctor-dashboard/doctor-dashboard.component')
      .then(m => m.DoctorDashboardComponent)
  },
  { 
    path: 'admin', 
    canActivate: [authGuard, roleGuard(['Admin'])],
    loadComponent: () => import('./features/admin/admin-dashboard/admin-dashboard.component')
      .then(m => m.AdminDashboardComponent)
  },
  {
    path: 'my-appointments',
    component: MyAppointmentsComponent,
    canActivate: [authGuard] // Asegura que solo un usuario con Token acceda
  },
  { 
    path: '**', 
    redirectTo: 'auth' 
  }
];