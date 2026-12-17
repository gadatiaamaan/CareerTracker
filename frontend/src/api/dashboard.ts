import { request } from './client';
import type { Job, StatusCounts } from './jobs';

export interface UpcomingInterview {
  id: number;
  roundName: string;
  interviewDate: string;
  jobId: number;
  jobTitle: string;
  companyId: number;
  companyName: string;
}

export interface DashboardSummary {
  statusCounts: StatusCounts;
  /** Wishlist jobs due today through 3 days from now. */
  upcomingDeadlines: Job[];
  /** Wishlist jobs whose deadline has passed. */
  overdueDeadlines: Job[];
  upcomingInterviews: UpcomingInterview[];
  /** Active jobs whose follow-up date is today or earlier. */
  followUpsDue: Job[];
  stats: SearchStats;
}

export interface SearchStats {
  /** Monday of the current week. */
  weekStart: string;
  appliedThisWeek: number;
  weeklyGoal: number;
  totalApplied: number;
  /** Applied jobs that reached Interview or Offer at any point. */
  interviewed: number;
  interviewRatePercent: number;
  offers: number;
}

export function getDashboardSummary(): Promise<DashboardSummary> {
  return request('/dashboard/summary', { errorMessage: 'Failed to fetch dashboard summary' });
}
