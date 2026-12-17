package com.gadatiaamaan.server.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class CoverLetterRequest {

    @NotBlank
    @Size(max = 255)
    private String jobTitle;

    @Size(max = 255)
    private String companyName;

    @Size(max = 20000)
    private String jobDescription;

    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String jobTitle) { this.jobTitle = jobTitle; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }

    public String getJobDescription() { return jobDescription; }
    public void setJobDescription(String jobDescription) { this.jobDescription = jobDescription; }
}
