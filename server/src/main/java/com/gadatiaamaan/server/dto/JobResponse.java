package com.gadatiaamaan.server.dto;

import com.gadatiaamaan.server.model.FitAnalysis;
import com.gadatiaamaan.server.model.Job;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public class JobResponse {

    private Long id;
    private String jobTitle;
    private boolean archived;
    private Long companyId;
    private String companyName;
    private String companyAbout;
    private String appliedStatus;
    private String jobDescription;
    private String coverLetter;
    private LocalDate appliedDate;
    private LocalDate deadline;
    private String jobUrl;
    private String jobSource;
    private String salaryRange;
    private LocalDateTime createdAt;
    private List<InterviewSummary> interviews;
    private List<NoteResponse> notes;
    private LocalDate followUpDate;
    private Integer fitScore;
    private String tailoredResume;
    private FitAnalysis fitAnalysis;
    private List<StatusChangeResponse> statusHistory;

    /**
     * Maps the fields shown in lists. Detail-only fields (company about, interviews, notes, tailored resume,
     * fit analysis, status history) are left null.
     */
    public static JobResponse from(Job job) {
        JobResponse response = new JobResponse();
        response.setId(job.getId());
        response.setJobTitle(job.getJobTitle());
        response.setCompanyId(job.getCompany().getId());
        response.setCompanyName(job.getCompany().getCompanyName());
        response.setAppliedStatus(job.getAppliedStatus().name());
        response.setJobDescription(job.getJobDescription());
        response.setCoverLetter(job.getCoverLetter());
        response.setAppliedDate(job.getAppliedDate());
        response.setDeadline(job.getDeadline());
        response.setJobUrl(job.getJobUrl());
        response.setJobSource(job.getJobSource());
        response.setSalaryRange(job.getSalaryRange());
        response.setCreatedAt(job.getCreatedAt());
        response.setArchived(job.isArchived());
        response.setFollowUpDate(job.getFollowUpDate());
        response.setFitScore(job.getFitAnalysis() == null ? null : job.getFitAnalysis().score());
        return response;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public boolean isArchived() { return archived; }
    public void setArchived(boolean archived) { this.archived = archived; }

    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String jobTitle) { this.jobTitle = jobTitle; }

    public Long getCompanyId() { return companyId; }
    public void setCompanyId(Long companyId) { this.companyId = companyId; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }

    public String getCompanyAbout() { return companyAbout; }
    public void setCompanyAbout(String companyAbout) { this.companyAbout = companyAbout; }

    public String getAppliedStatus() { return appliedStatus; }
    public void setAppliedStatus(String appliedStatus) { this.appliedStatus = appliedStatus; }

    public String getJobDescription() { return jobDescription; }
    public void setJobDescription(String jobDescription) { this.jobDescription = jobDescription; }

    public String getCoverLetter() { return coverLetter; }
    public void setCoverLetter(String coverLetter) { this.coverLetter = coverLetter; }

    public LocalDate getAppliedDate() { return appliedDate; }
    public void setAppliedDate(LocalDate appliedDate) { this.appliedDate = appliedDate; }

    public LocalDate getDeadline() { return deadline; }
    public void setDeadline(LocalDate deadline) { this.deadline = deadline; }

    public String getJobUrl() { return jobUrl; }
    public void setJobUrl(String jobUrl) { this.jobUrl = jobUrl; }

    public String getJobSource() { return jobSource; }
    public void setJobSource(String jobSource) { this.jobSource = jobSource; }

    public String getSalaryRange() { return salaryRange; }
    public void setSalaryRange(String salaryRange) { this.salaryRange = salaryRange; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public List<InterviewSummary> getInterviews() { return interviews; }
    public void setInterviews(List<InterviewSummary> interviews) { this.interviews = interviews; }

    public List<NoteResponse> getNotes() { return notes; }
    public void setNotes(List<NoteResponse> notes) { this.notes = notes; }

    public LocalDate getFollowUpDate() { return followUpDate; }
    public void setFollowUpDate(LocalDate followUpDate) { this.followUpDate = followUpDate; }

    public Integer getFitScore() { return fitScore; }
    public void setFitScore(Integer fitScore) { this.fitScore = fitScore; }

    public String getTailoredResume() { return tailoredResume; }
    public void setTailoredResume(String tailoredResume) { this.tailoredResume = tailoredResume; }

    public FitAnalysis getFitAnalysis() { return fitAnalysis; }
    public void setFitAnalysis(FitAnalysis fitAnalysis) { this.fitAnalysis = fitAnalysis; }

    public List<StatusChangeResponse> getStatusHistory() { return statusHistory; }
    public void setStatusHistory(List<StatusChangeResponse> statusHistory) { this.statusHistory = statusHistory; }

    public static class InterviewSummary {
        private Long id;
        private String roundName;
        private LocalDate interviewDate;
        private String notes;

        public Long getId() { return id; }
        public void setId(Long id) { this.id = id; }

        public String getRoundName() { return roundName; }
        public void setRoundName(String roundName) { this.roundName = roundName; }

        public LocalDate getInterviewDate() { return interviewDate; }
        public void setInterviewDate(LocalDate interviewDate) { this.interviewDate = interviewDate; }

        public String getNotes() { return notes; }
        public void setNotes(String notes) { this.notes = notes; }
    }
}
