package com.gadatiaamaan.server.service;

import com.gadatiaamaan.server.dto.JobRequest;
import com.gadatiaamaan.server.dto.JobResponse;
import com.gadatiaamaan.server.dto.NoteResponse;
import com.gadatiaamaan.server.dto.StatusChangeResponse;
import com.gadatiaamaan.server.model.AppliedStatus;
import com.gadatiaamaan.server.model.Company;
import com.gadatiaamaan.server.model.Interview;
import com.gadatiaamaan.server.model.Job;
import com.gadatiaamaan.server.model.Note;
import com.gadatiaamaan.server.model.StatusChange;
import com.gadatiaamaan.server.repository.CompanyRepository;
import com.gadatiaamaan.server.repository.JobRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

import static com.gadatiaamaan.server.repository.JobSpecifications.belongsToCompany;
import static com.gadatiaamaan.server.repository.JobSpecifications.hasStatus;
import static com.gadatiaamaan.server.repository.JobSpecifications.isArchived;
import static com.gadatiaamaan.server.repository.JobSpecifications.matchesSearch;

@Service
@Transactional
public class JobService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("deadline", "createdAt");
    private static final String DEFAULT_SORT_FIELD = "deadline";
    private static final int MAX_PAGE_SIZE = 500;
    /** Days after applying when a follow-up is suggested. */
    static final int FOLLOW_UP_AFTER_DAYS = 7;
    private static final Set<AppliedStatus> ENDED = EnumSet.of(AppliedStatus.Wishlist, AppliedStatus.Rejected, AppliedStatus.Withdrawn);

    private final JobRepository jobRepository;
    private final CompanyRepository companyRepository;
    private final Clock clock;

    public JobService(JobRepository jobRepository, CompanyRepository companyRepository, Clock clock) {
        this.jobRepository = jobRepository;
        this.companyRepository = companyRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Page<JobResponse> getJobs(int page, int size, String search, String status,
                                     String sortBy, String sortDir, Long companyId, boolean archived) {
        String field = ALLOWED_SORT_FIELDS.contains(sortBy) ? sortBy : DEFAULT_SORT_FIELD;
        Sort.Direction direction = "desc".equalsIgnoreCase(sortDir) ? Sort.Direction.DESC : Sort.Direction.ASC;
        // Secondary sort on id keeps paging stable when many rows share a deadline (or have none).
        Sort sort = Sort.by(direction, field).and(Sort.by(Sort.Direction.DESC, "id"));
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, MAX_PAGE_SIZE), sort);

        Specification<Job> spec = Specification.allOf(
                isArchived(archived),
                matchesSearch(search),
                hasStatus(parseStatus(status)),
                belongsToCompany(companyId));

        return jobRepository.findAll(spec, pageable).map(JobResponse::from);
    }

    @Transactional(readOnly = true)
    public long getArchivedCount() {
        return jobRepository.countByArchivedTrue();
    }

    /** Counts of active (non-archived) jobs per status. All six statuses are always present. */
    @Transactional(readOnly = true)
    public Map<String, Long> getStatusCounts() {
        Map<String, Long> counts = new LinkedHashMap<>();
        Arrays.stream(AppliedStatus.values()).forEach(s -> counts.put(s.name(), 0L));
        jobRepository.countByStatus()
                .forEach(row -> counts.put(((AppliedStatus) row[0]).name(), (Long) row[1]));
        return counts;
    }

    @Transactional(readOnly = true)
    public JobResponse getJob(Long id) {
        Job job = findById(id);
        JobResponse response = JobResponse.from(job);
        response.setCompanyAbout(job.getCompany().getAbout());
        response.setInterviews(job.getInterviews().stream()
                .sorted(Comparator.comparing(Interview::getInterviewDate,
                        Comparator.nullsLast(Comparator.<LocalDate>naturalOrder())))
                .map(JobService::toInterviewSummary)
                .toList());
        response.setNotes(job.getNotes().stream()
                .sorted(Comparator.comparing(Note::getCreatedAt).reversed())
                .map(NoteResponse::from)
                .toList());
        response.setTailoredResume(job.getTailoredResume());
        response.setFitAnalysis(job.getFitAnalysis());
        response.setStatusHistory(job.getStatusChanges().stream()
                .sorted(Comparator.comparing(StatusChange::getChangedAt).thenComparing(StatusChange::getId))
                .map(StatusChangeResponse::from)
                .toList());
        return response;
    }

    /** The most recently added job whose URL points at the same posting (see {@link JobUrls}). */
    @Transactional(readOnly = true)
    public JobResponse getJobByUrl(String url) {
        return jobsWithSameUrl(url, null).stream()
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No job found for this URL"));
    }

    /** Other jobs that point at the same posting as {@code url}, newest first. Used for the duplicate warning. */
    @Transactional(readOnly = true)
    public List<JobResponse> findDuplicates(String url, Long excludeJobId) {
        return jobsWithSameUrl(url, excludeJobId);
    }

    public JobResponse createJob(JobRequest request) {
        Job job = new Job();
        applyRequest(job, request, findCompany(request.getCompanyId()));
        applyAppliedDateRules(job, null, request.getAppliedDate());
        applyStatusSideEffects(job, null);
        return JobResponse.from(jobRepository.save(job));
    }

    public JobResponse updateJob(Long id, JobRequest request) {
        Job job = findById(id);
        AppliedStatus previousStatus = job.getAppliedStatus();
        applyRequest(job, request, findCompany(request.getCompanyId()));
        applyAppliedDateRules(job, previousStatus, request.getAppliedDate());
        applyStatusSideEffects(job, previousStatus);
        return JobResponse.from(job);
    }

    /** Sets or clears ({@code null}) the follow-up date. */
    public JobResponse setFollowUp(Long id, LocalDate followUpDate) {
        Job job = findById(id);
        job.setFollowUpDate(followUpDate);
        return JobResponse.from(job);
    }

    /** Saves the user's edits to the tailored resume; blank clears it. */
    public String saveTailoredResume(Long id, String content) {
        Job job = findById(id);
        job.setTailoredResume(content == null || content.isBlank() ? null : content.strip() + "\n");
        return job.getTailoredResume();
    }

    public JobResponse archiveJob(Long id, boolean archived) {
        Job job = findById(id);
        job.setArchived(archived);
        return JobResponse.from(job);
    }

    public void deleteJob(Long id) {
        jobRepository.delete(findById(id));
    }

    private Job findById(Long id) {
        return jobRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
    }

    private Company findCompany(Long companyId) {
        return companyRepository.findById(companyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Company not found"));
    }

    /**
     * Applied-date rules from prd.md, "Status Workflow":
     * <ul>
     *   <li>Wishlist jobs never have an applied date.</li>
     *   <li>Entering Applied, Interview, Offer, or Rejected fills an empty applied date with today.</li>
     *   <li>Withdrawn never sets or clears it.</li>
     *   <li>An Applied job must have one; on other statuses it may be cleared deliberately.</li>
     * </ul>
     */
    private void applyAppliedDateRules(Job job, AppliedStatus previousStatus, LocalDate requestedDate) {
        AppliedStatus status = job.getAppliedStatus();
        boolean statusChanged = status != previousStatus;

        if (status == AppliedStatus.Wishlist) {
            job.setAppliedDate(null);
        } else if (requestedDate != null) {
            job.setAppliedDate(requestedDate);
        } else if (statusChanged && AppliedStatus.SUBMITTED.contains(status)) {
            job.setAppliedDate(LocalDate.now(clock));
        } else if (status == AppliedStatus.Applied) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "appliedDate: is required when the status is Applied");
        } else {
            job.setAppliedDate(null);
        }

        if (job.getAppliedDate() != null && job.getAppliedDate().isAfter(LocalDate.now(clock))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "appliedDate: cannot be in the future");
        }
    }

    /**
     * Runs when a job is created or its status changes: records the change in the status history and
     * updates the follow-up date (prd.md, "Follow-ups"):
     * <ul>
     *   <li>Entering Applied with no follow-up date plans one {@value #FOLLOW_UP_AFTER_DAYS} days out.</li>
     *   <li>Wishlist, Rejected, and Withdrawn clear it: there is nobody to follow up with.</li>
     * </ul>
     */
    private void applyStatusSideEffects(Job job, AppliedStatus previousStatus) {
        AppliedStatus status = job.getAppliedStatus();
        if (status == previousStatus) return;

        job.getStatusChanges().add(new StatusChange(job, previousStatus, status, LocalDateTime.now(clock)));

        if (ENDED.contains(status)) {
            job.setFollowUpDate(null);
        } else if (status == AppliedStatus.Applied && job.getFollowUpDate() == null) {
            job.setFollowUpDate(LocalDate.now(clock).plusDays(FOLLOW_UP_AFTER_DAYS));
        }
    }

    private List<JobResponse> jobsWithSameUrl(String url, Long excludeJobId) {
        if (JobUrls.normalize(url) == null) return List.of();
        return jobRepository.findByJobUrlIsNotNull().stream()
                .filter(job -> !job.getId().equals(excludeJobId))
                .filter(job -> JobUrls.sameJob(url, job.getJobUrl()))
                .sorted(Comparator.comparing(Job::getCreatedAt).reversed())
                .map(JobResponse::from)
                .toList();
    }

    private static AppliedStatus parseStatus(String status) {
        if (status == null || status.isBlank()) return null;
        try {
            return AppliedStatus.valueOf(status);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid status: " + status);
        }
    }

    private static void applyRequest(Job job, JobRequest request, Company company) {
        job.setJobTitle(request.getJobTitle());
        job.setCompany(company);
        job.setAppliedStatus(request.getAppliedStatus());
        job.setJobDescription(request.getJobDescription());
        job.setCoverLetter(request.getCoverLetter());
        job.setDeadline(request.getDeadline());
        job.setJobUrl(request.getJobUrl());
        job.setJobSource(request.getJobSource());
        job.setSalaryRange(request.getSalaryRange());
    }

    private static JobResponse.InterviewSummary toInterviewSummary(Interview interview) {
        JobResponse.InterviewSummary summary = new JobResponse.InterviewSummary();
        summary.setId(interview.getId());
        summary.setRoundName(interview.getRoundName());
        summary.setInterviewDate(interview.getInterviewDate());
        summary.setNotes(interview.getNotes());
        return summary;
    }
}
