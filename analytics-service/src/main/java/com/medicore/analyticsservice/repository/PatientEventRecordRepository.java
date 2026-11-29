package com.medicore.analyticsservice.repository;

import com.medicore.analyticsservice.model.PatientEventRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface PatientEventRecordRepository extends JpaRepository<PatientEventRecord, UUID> {

    List<PatientEventRecord> findByEventTypeAndOccurredAtGreaterThanEqual(String eventType, Instant since);

    List<PatientEventRecord> findTop10ByOrderByOccurredAtDesc();
}
