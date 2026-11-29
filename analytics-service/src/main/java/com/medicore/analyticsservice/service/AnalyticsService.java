package com.medicore.analyticsservice.service;

import com.medicore.analyticsservice.dto.AnalyticsSummaryDTO;
import com.medicore.analyticsservice.dto.AnalyticsSummaryDTO.AgeGroupCount;
import com.medicore.analyticsservice.dto.AnalyticsSummaryDTO.MonthlyCount;
import com.medicore.analyticsservice.dto.AnalyticsSummaryDTO.RecentEvent;
import com.medicore.analyticsservice.model.PatientEventRecord;
import com.medicore.analyticsservice.model.PatientProfile;
import com.medicore.analyticsservice.repository.PatientEventRecordRepository;
import com.medicore.analyticsservice.repository.PatientProfileRepository;
import com.medicore.patient.events.PatientEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

@Service
public class AnalyticsService {

    private static final Logger log = LoggerFactory.getLogger(AnalyticsService.class);

    private static final String CREATED = "PATIENT_CREATED";

    private final PatientEventRecordRepository eventRepository;
    private final PatientProfileRepository profileRepository;

    public AnalyticsService(PatientEventRecordRepository eventRepository,
                            PatientProfileRepository profileRepository) {
        this.eventRepository = eventRepository;
        this.profileRepository = profileRepository;
    }

    @Transactional
    public void recordEvent(PatientEvent event, Instant occurredAt) {
        UUID patientId = UUID.fromString(event.getPatientId());

        PatientEventRecord record = new PatientEventRecord();
        record.setPatientId(patientId);
        record.setEventType(event.getEventType());
        record.setOccurredAt(occurredAt);
        eventRepository.save(record);

        switch (event.getEventType()) {
            case CREATED, "PATIENT_UPDATED" -> {
                PatientProfile profile = new PatientProfile();
                profile.setPatientId(patientId);
                // Events published before dateOfBirth was added have an empty value
                profile.setDateOfBirth(event.getDateOfBirth().isEmpty()
                        ? null : LocalDate.parse(event.getDateOfBirth()));
                profileRepository.save(profile);
            }
            case "PATIENT_DELETED" -> profileRepository.deleteById(patientId);
            default -> log.warn("Unknown eventType {} for patientId={}", event.getEventType(), patientId);
        }
    }

    @Transactional(readOnly = true)
    public AnalyticsSummaryDTO getSummary() {
        List<PatientProfile> profiles = profileRepository.findAll();
        LocalDate today = LocalDate.now(ZoneOffset.UTC);

        // Registrations per month for the last 12 months
        YearMonth thisMonth = YearMonth.from(today);
        Instant since = thisMonth.minusMonths(11).atDay(1).atStartOfDay().toInstant(ZoneOffset.UTC);
        Map<YearMonth, Long> createdPerMonth = eventRepository
                .findByEventTypeAndOccurredAtGreaterThanEqual(CREATED, since).stream()
                .collect(Collectors.groupingBy(
                        e -> YearMonth.from(e.getOccurredAt().atZone(ZoneOffset.UTC)),
                        Collectors.counting()));
        List<MonthlyCount> registrations = IntStream.rangeClosed(0, 11)
                .mapToObj(i -> thisMonth.minusMonths(11 - i))
                .map(month -> new MonthlyCount(month.toString(), createdPerMonth.getOrDefault(month, 0L)))
                .toList();

        // Ages of current patients (unknown birth dates are skipped)
        List<Integer> ages = profiles.stream()
                .map(PatientProfile::getDateOfBirth)
                .filter(Objects::nonNull)
                .map(dob -> Period.between(dob, today).getYears())
                .toList();
        Double averageAge = ages.isEmpty() ? null
                : Math.round(ages.stream().mapToInt(Integer::intValue).average().orElse(0) * 10) / 10.0;

        List<RecentEvent> recent = eventRepository.findTop10ByOrderByOccurredAtDesc().stream()
                .map(e -> new RecentEvent(e.getEventType(), e.getOccurredAt()))
                .toList();

        return new AnalyticsSummaryDTO(
                profiles.size(),
                createdPerMonth.getOrDefault(thisMonth, 0L),
                createdPerMonth.getOrDefault(thisMonth.minusMonths(1), 0L),
                averageAge,
                registrations,
                ageGroups(ages),
                recent);
    }

    private List<AgeGroupCount> ageGroups(List<Integer> ages) {
        return List.of(
                new AgeGroupCount("0-17", countBetween(ages, 0, 17)),
                new AgeGroupCount("18-34", countBetween(ages, 18, 34)),
                new AgeGroupCount("35-49", countBetween(ages, 35, 49)),
                new AgeGroupCount("50-64", countBetween(ages, 50, 64)),
                new AgeGroupCount("65+", countBetween(ages, 65, Integer.MAX_VALUE)));
    }

    private long countBetween(List<Integer> ages, int min, int max) {
        return ages.stream().filter(age -> age >= min && age <= max).count();
    }
}
