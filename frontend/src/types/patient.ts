// Mirrors patient-service's PatientResponseDTO
export interface Patient {
  id: string;
  name: string;
  email: string;
  address: string;
  dateOfBirth: string; // ISO date, e.g. "1990-05-12"
}

// Mirrors patient-service's PatientRequestDTO
// registeredDate is only required when creating a patient
export interface PatientRequest {
  name: string;
  email: string;
  address: string;
  dateOfBirth: string;
  registeredDate?: string;
}
