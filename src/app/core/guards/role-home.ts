/** Pantalla principal de cada rol. Un rol desconocido (o sin sesión) va al login. */
export function homeRouteFor(role: string | null): string {
  switch (role) {
    case 'Patient': return '/patient';
    case 'Doctor': return '/doctor';
    case 'Admin': return '/admin';
    default: return '/auth';
  }
}
