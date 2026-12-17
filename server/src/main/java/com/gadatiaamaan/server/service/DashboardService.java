package com.gadatiaamaan.server.service;

import com.gadatiaamaan.server.dto.DashboardSummaryResponse;
import com.gadatiaamaan.server.dto.JobResponse;
import com.gadatiaamaan.server.dto.SearchStats;
import com.gadatiaamaan.server.dto.UpcomingInterviewResponse;
import com.gadatiaamaan.server.model.AppliedStatus;
import com.gadatiaamaan.server.repository.InterviewRepository;
import com.gadatiaamaan.server.repository.JobRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.EnumSet;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class DashboardService {

    /** Wishlist deadlines due today through this many days ahead are urgent. */
    static final int DEADLINE_WINDOW_DAYS = 3;
    /** Interviews scheduled today through this many days ahead are shown as upcoming. */
    static final int INTERVIEW_WINDOW_DAYS = 7;

    private final JobService jobService;
    private final JobRepository jobRepository;
    private final InterviewRepository interviewRepository;
    private final ProfileService profileService;
    private final Clock clock;

    public DashboardService(JobService jobService, JobRepository jobRepository,
                            InterviewRepository interviewRepository, ProfileService profileService, Clock clock) {
        this.jobService = jobService;
        this.jobRepository = jobRepository;
        this.interviewRepository = interviewRepository;
        this.profileService = profileService;
        this.clock = clock;
    }

    public DashboardSummaryResponse getSummary() {
        LocalDate today = LocalDate.now(clock);

        // Only jobs not yet applied to have a deadline that still matters.
        List<JobResponse> deadlines = jobRepository
                .findDeadlinesBetween(AppliedStatus.Wishlist, today, today.plusDays(DEADLINE_WINDOW_DAYS))
                .stream().map(JobResponse::from).toList();

        List<JobResponse> overdue = jobRepository
                .findDeadlinesBefore(AppliedStatus.Wishlist, today)
                .stream().map(JobResponse::from).toList();

        List<UpcomingInterviewResponse> interviews = interviewRepository
                .findUpcoming(today, today.plusDays(INTERVIEW_WINDOW_DAYS))
                .stream().map(UpcomingInterviewResponse::from).toList();

        List<JobResponse> followUps = jobRepository.findFollowUpsDue(today)
                .stream().map(JobResponse::from).toList();

        return new DashboardSummaryResponse(jobService.getStatusCounts(), deadlines, overdue, interviews,
                followUps, getStats(today));
    }

    /** Weekly progress and conversion numbers. Weeks start on Monday. */
    SearchStats getStats(LocalDate today) {
        LocalDate weekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        long totalApplied = jobRepository.countByAppliedDateIsNotNull();
        long interviewed = jobRepository.countAppliedThatReached(EnumSet.of(AppliedStatus.Interview, AppliedStatus.Offer));
        int rate = totalApplied == 0 ? 0 : (int) Math.round(100.0 * interviewed / totalApplied);
        return new SearchStats(
                weekStart,
                jobRepository.countByAppliedDateBetween(weekStart, today),
                profileService.currentProfile().getWeeklyGoal(),
                totalApplied,
                interviewed,
                rate,
                jobRepository.countEverReached(AppliedStatus.Offer));
    }
}
