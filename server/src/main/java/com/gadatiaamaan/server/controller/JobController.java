package com.gadatiaamaan.server.controller;

import com.gadatiaamaan.server.dto.ArchiveRequest;
import com.gadatiaamaan.server.dto.AutofillRequest;
import com.gadatiaamaan.server.dto.AutofillResponse;
import com.gadatiaamaan.server.dto.CoverLetterRequest;
import com.gadatiaamaan.server.dto.CoverLetterResponse;
import com.gadatiaamaan.server.dto.FollowUpRequest;
import com.gadatiaamaan.server.dto.JobRequest;
import com.gadatiaamaan.server.dto.JobResponse;
import com.gadatiaamaan.server.dto.TailoredResumeRequest;
import com.gadatiaamaan.server.dto.TailoredResumeResponse;
import com.gadatiaamaan.server.dto.TextRequest;
import com.gadatiaamaan.server.model.FitAnalysis;
import com.gadatiaamaan.server.service.AutofillService;
import com.gadatiaamaan.server.service.ExportService;
import com.gadatiaamaan.server.service.JobService;
import com.gadatiaamaan.server.service.TailoringService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;

import java.util.List;
import java.util.Map;


@RestController
@RequestMapping("/api/jobs")
public class JobController {

    private final JobService jobService;
    private final AutofillService autofillService;
    private final TailoringService tailoringService;
    private final ExportService exportService;
    private final Clock clock;

    public JobController(JobService jobService, AutofillService autofillService, TailoringService tailoringService,
                         ExportService exportService, Clock clock) {
        this.jobService = jobService;
        this.autofillService = autofillService;
        this.tailoringService = tailoringService;
        this.exportService = exportService;
        this.clock = clock;
    }

    @GetMapping
    public Page<JobResponse> getJobs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "deadline") String sortBy,
            @RequestParam(defaultValue = "asc") String sortDir,
            @RequestParam(required = false) Long companyId,
            @RequestParam(defaultValue = "false") boolean archived) {
        return jobService.getJobs(page, size, search, status, sortBy, sortDir, companyId, archived);
    }

    @GetMapping("/status/count")
    public Map<String, Long> getStatusCounts() {
        return jobService.getStatusCounts();
    }

    @GetMapping("/archived/count")
    public Map<String, Long> getArchivedCount() {
        return Map.of("count", jobService.getArchivedCount());
    }

    @PostMapping("/autofill")
    public AutofillResponse autofillJob(@Valid @RequestBody AutofillRequest request) {
        return autofillService.fromUrl(request.getUrl());
    }

    /** Extracts job details from posting text the user pasted. */
    @PostMapping("/extract")
    public AutofillResponse extractJob(@Valid @RequestBody TextRequest request) {
        return autofillService.fromText(request.text());
    }

    /** Drafts a cover letter for a job that is not saved yet. Uses the profile when there is one. */
    @PostMapping("/cover-letter")
    public CoverLetterResponse draftCoverLetter(@Valid @RequestBody CoverLetterRequest request) {
        return tailoringService.draftCoverLetter(request);
    }

    /** Applications as CSV, optionally limited to an applied-date range. */
    @GetMapping(value = "/export", produces = "text/csv")
    public ResponseEntity<String> exportCsv(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "true") boolean includeArchived) {
        String filename = "mycareertrack-applications-" + LocalDate.now(clock) + ".csv";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(exportService.exportCsv(from, to, includeArchived));
    }

    /** Other jobs saved with a URL for the same posting; empty when there are none. */
    @GetMapping("/duplicates")
    public List<JobResponse> findDuplicates(@RequestParam String url,
                                            @RequestParam(required = false) Long excludeId) {
        return jobService.findDuplicates(url, excludeId);
    }

    @GetMapping("/by-url")
    public JobResponse getJobByUrl(@RequestParam String url) {
        return jobService.getJobByUrl(url);
    }

    @GetMapping("/{id}")
    public JobResponse getJob(@PathVariable Long id) {
        return jobService.getJob(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public JobResponse createJob(@Valid @RequestBody JobRequest request) {
        return jobService.createJob(request);
    }

    @PutMapping("/{id}")
    public JobResponse updateJob(@PathVariable Long id, @Valid @RequestBody JobRequest request) {
        return jobService.updateJob(id, request);
    }

    @PatchMapping("/{id}/archive")
    public JobResponse archiveJob(@PathVariable Long id, @Valid @RequestBody ArchiveRequest request) {
        return jobService.archiveJob(id, request.getArchived());
    }

    @PatchMapping("/{id}/follow-up")
    public JobResponse setFollowUp(@PathVariable Long id, @RequestBody FollowUpRequest request) {
        return jobService.setFollowUp(id, request.followUpDate());
    }

    /** Scores the profile against the posting and saves the analysis on the job. */
    @PostMapping("/{id}/fit")
    public FitAnalysis analyzeFit(@PathVariable Long id) {
        return tailoringService.analyzeFit(id);
    }

    /** Generates a resume tailored to the posting and saves it on the job. */
    @PostMapping("/{id}/resume")
    public TailoredResumeResponse generateResume(@PathVariable Long id) {
        return new TailoredResumeResponse(tailoringService.generateResume(id));
    }

    /** Saves the user's edits to the tailored resume. */
    @PutMapping("/{id}/resume")
    public TailoredResumeResponse saveResume(@PathVariable Long id, @Valid @RequestBody TailoredResumeRequest request) {
        return new TailoredResumeResponse(jobService.saveTailoredResume(id, request.content()));
    }

    /** Generates a cover letter from the job and profile and saves it on the job. */
    @PostMapping("/{id}/cover-letter")
    public CoverLetterResponse generateCoverLetter(@PathVariable Long id) {
        return tailoringService.generateCoverLetter(id);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteJob(@PathVariable Long id) {
        jobService.deleteJob(id);
        return ResponseEntity.noContent().build();
    }
}
