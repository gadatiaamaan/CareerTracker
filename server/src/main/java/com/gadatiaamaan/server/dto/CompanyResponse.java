package com.gadatiaamaan.server.dto;

import com.gadatiaamaan.server.model.Company;

public class CompanyResponse {

    private Long id;
    private String companyName;
    private String about;

    public static CompanyResponse from(Company company) {
        CompanyResponse response = new CompanyResponse();
        response.setId(company.getId());
        response.setCompanyName(company.getCompanyName());
        response.setAbout(company.getAbout());
        return response;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }

    public String getAbout() { return about; }
    public void setAbout(String about) { this.about = about; }
}
