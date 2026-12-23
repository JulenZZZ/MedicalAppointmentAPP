export interface DoctorProfile {
  doctorId: number;
  userId: number;
  name: string;
  specialization: string;
  email: string;
}

export interface AgendaAppointment {
  id: number;
  patientId: number;
  patientName: string;
  patientEmail: string;
  status: string;
  paymentStatus: string;
}

export interface AgendaSlot {
  timeSlotId: number;
  startTime: string; // "HH:mm" (UTC, igual que en la API)
  endTime: string;
  state: 'Booked' | 'Free' | 'Closed';
  appointment: AgendaAppointment | null;
}

export interface DoctorAgenda {
  date: string; // "yyyy-MM-dd"
  totalSlots: number;
  bookedSlots: number;
  freeSlots: number;
  completedAppointments: number;
  slots: AgendaSlot[];
}

export interface DoctorAppointment extends AgendaAppointment {
  timeSlotId: number;
  date: string;
  startTime: string;
  endTime: string;
}
