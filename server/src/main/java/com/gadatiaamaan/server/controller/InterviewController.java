package com.gadatiaamaan.server.controller;

import com.gadatiaamaan.server.dto.InterviewAutofillResponse;
import com.gadatiaamaan.server.dto.TextRequest;
import com.gadatiaamaan.server.service.AutofillService;
import com.gadatiaamaan.server.dto.InterviewRequest;
import com.gadatiaamaan.server.dto.InterviewResponse;
import com.gadatiaamaan.server.service.InterviewService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/interviews")
public class InterviewController {

    private final InterviewService interviewService;
    private final AutofillService autofillService;

    public InterviewController(InterviewService interviewService, AutofillService autofillService) {
        this.interviewService = interviewService;
        this.autofillService = autofillService;
    }

    @GetMapping
    public List<InterviewResponse> getInterviews(@RequestParam(required = false) Long jobId) {
        if (jobId != null) {
            return interviewService.getInterviewsByJob(jobId);
        }
        return interviewService.getAllInterviews();
    }

    @GetMapping("/{id}")
    public InterviewResponse getInterview(@PathVariable Long id) {
        return interviewService.getInterview(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public InterviewResponse createInterview(@Valid @RequestBody InterviewRequest request) {
        return interviewService.createInterview(request);
    }

    @PutMapping("/{id}")
    public InterviewResponse updateInterview(@PathVariable Long id, @Valid @RequestBody InterviewRequest request) {
        return interviewService.updateInterview(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteInterview(@PathVariable Long id) {
        interviewService.deleteInterview(id);
        return ResponseEntity.noContent().build();
    }

    /** Reads a pasted interview invitation to prefill the New Interview form. Nothing is saved. */
    @PostMapping("/extract")
    public InterviewAutofillResponse extract(@Valid @RequestBody TextRequest request) {
        return autofillService.interviewFromText(request.text());
    }
}
