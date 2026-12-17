package com.gadatiaamaan.server.dto;

import java.time.LocalDate;

/**
 * Progress numbers for the dashboard.
 *
 * @param weekStart           Monday of the current week
 * @param appliedThisWeek     jobs with an applied date from {@code weekStart} through today, archived included
 * @param totalApplied        jobs with an applied date, archived included
 * @param interviewed         of those, jobs that ever reached Interview or Offer
 * @param interviewRatePercent {@code interviewed / totalApplied}, rounded; 0 when nothing has been applied to
 * @param offers              jobs that ever reached Offer
 */
public record SearchStats(
        LocalDate weekStart,
        long appliedThisWeek,
        int weeklyGoal,
        long totalApplied,
        long interviewed,
        int interviewRatePercent,
        long offers) {
}
