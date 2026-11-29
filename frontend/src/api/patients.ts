import type { Patient, PatientRequest } from '../types/patient';
import { request } from './client';

// /api/patients -> gateway (JwtValidation) -> patient-service /patients
const BASE = '/api/patients';

export const getPatients = () =>
  request<Patient[]>(BASE);

export const createPatient = (patient: PatientRequest) =>
  request<Patient>(BASE, { method: 'POST', body: patient });

export const updatePatient = (id: string, patient: PatientRequest) =>
  request<Patient>(`${BASE}/${id}`, { method: 'PUT', body: patient });

export const deletePatient = (id: string) =>
  request<void>(`${BASE}/${id}`, { method: 'DELETE' });
