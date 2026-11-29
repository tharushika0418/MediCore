import type { AnalyticsSummary } from '../types/analytics';
import { request } from './client';

// /api/analytics/summary -> gateway (JwtValidation) -> analytics-service /analytics/summary
export const getAnalyticsSummary = () =>
  request<AnalyticsSummary>('/api/analytics/summary');
