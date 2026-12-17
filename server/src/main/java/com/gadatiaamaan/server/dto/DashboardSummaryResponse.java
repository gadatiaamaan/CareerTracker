package com.gadatiaamaan.server.dto;

import java.util.List;
import java.util.Map;

/** Everything the dashboard shows, in one response. */
public record DashboardSummaryResponse(
        Map<String, Long> statusCounts,
        List<JobResponse> upcomingDeadlines,
        List<JobResponse> overdueDeadlines,
        List<UpcomingInterviewResponse> upcomingInterviews,
        /* Active jobs whose follow-up date is today or earlier, oldest first. */
        List<JobResponse> followUpsDue,
        SearchStats stats) {
}
