export interface TimeSlot {
  id: number;
  doctorId: number;
  doctorName?: string;
  specialization?: string;
  date: string;      // ISO 8601 format
  startTime: string; // ISO 8601 format
  endTime: string;   // ISO 8601 format
  isAvailable: boolean;
}

export interface CreateTimeSlotRequest {
  doctorId: number;
  date: string;      // "YYYY-MM-DD"
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
}
