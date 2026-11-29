package com.medicore.analyticsservice.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.util.UUID;

/**
 * The current, anonymised state of one patient: only what the statistics need.
 * Created/updated by PATIENT_CREATED / PATIENT_UPDATED, removed by PATIENT_DELETED.
 */
@Entity
@Table(name = "patient_profiles")
public class PatientProfile {

    @Id
    private UUID patientId;

    private LocalDate dateOfBirth;

    public UUID getPatientId() {
        return patientId;
    }

    public void setPatientId(UUID patientId) {
        this.patientId = patientId;
    }

    public LocalDate getDateOfBirth() {
        return dateOfBirth;
    }

    public void setDateOfBirth(LocalDate dateOfBirth) {
        this.dateOfBirth = dateOfBirth;
    }
}
