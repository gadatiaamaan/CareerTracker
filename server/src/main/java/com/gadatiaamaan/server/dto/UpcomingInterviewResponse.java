package com.gadatiaamaan.server.dto;

import com.gadatiaamaan.server.model.Interview;
import com.gadatiaamaan.server.model.Job;

import java.time.LocalDate;

public class UpcomingInterviewResponse {

    private Long id;
    private String roundName;
    private LocalDate interviewDate;
    private Long jobId;
    private String jobTitle;
    private Long companyId;
    private String companyName;

    public static UpcomingInterviewResponse from(Interview interview) {
        Job job = interview.getJob();
        UpcomingInterviewResponse response = new UpcomingInterviewResponse();
        response.setId(interview.getId());
        response.setRoundName(interview.getRoundName());
        response.setInterviewDate(interview.getInterviewDate());
        response.setJobId(job.getId());
        response.setJobTitle(job.getJobTitle());
        response.setCompanyId(job.getCompany().getId());
        response.setCompanyName(job.getCompany().getCompanyName());
        return response;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getRoundName() { return roundName; }
    public void setRoundName(String roundName) { this.roundName = roundName; }

    public LocalDate getInterviewDate() { return interviewDate; }
    public void setInterviewDate(LocalDate interviewDate) { this.interviewDate = interviewDate; }

    public Long getJobId() { return jobId; }
    public void setJobId(Long jobId) { this.jobId = jobId; }

    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String jobTitle) { this.jobTitle = jobTitle; }

    public Long getCompanyId() { return companyId; }
    public void setCompanyId(Long companyId) { this.companyId = companyId; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
}
