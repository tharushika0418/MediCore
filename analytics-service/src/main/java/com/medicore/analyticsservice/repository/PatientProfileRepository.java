package com.medicore.analyticsservice.repository;

import com.medicore.analyticsservice.model.PatientProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface PatientProfileRepository extends JpaRepository<PatientProfile, UUID> {
}
