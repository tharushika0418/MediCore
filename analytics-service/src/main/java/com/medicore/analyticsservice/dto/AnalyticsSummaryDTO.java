package com.medicore.analyticsservice.dto;

import java.time.Instant;
import java.util.List;

/**
 * Response body for GET /analytics/summary (only aggregates, no personal data).
 */
public record AnalyticsSummaryDTO(
        long totalPatients,
        long newThisMonth,
        long newLastMonth,
        Double averageAge,                        // null when no birth dates are known yet
        List<MonthlyCount> registrationsPerMonth, // last 12 months, oldest first
        List<AgeGroupCount> ageGroups,
        List<RecentEvent> recentActivity) {       // latest 10 events

    public record MonthlyCount(String month, long count) {}       // month = "2026-11"

    public record AgeGroupCount(String ageGroup, long count) {}

    public record RecentEvent(String eventType, Instant occurredAt) {}
}
