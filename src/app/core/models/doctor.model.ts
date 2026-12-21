export interface Doctor {
  id: number;
  name: string;
  specialization: string;
  email?: string;
  isActive?: boolean;
}

export interface CreateDoctorRequest {
  name: string;
  specialization: string;
  email: string;
}
