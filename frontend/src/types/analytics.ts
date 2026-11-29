// Mirrors analytics-service's AnalyticsSummaryDTO
export interface AnalyticsSummary {
  totalPatients: number;
  newThisMonth: number;
  newLastMonth: number;
  averageAge: number | null;
  registrationsPerMonth: { month: string; count: number }[]; // month = "2026-11"
  ageGroups: { ageGroup: string; count: number }[];
  recentActivity: { eventType: string; occurredAt: string }[];
}
