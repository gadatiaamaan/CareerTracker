package com.gadatiaamaan.server.model;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "company")
public class Company {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_name", nullable = false)
    private String companyName;

    @Column(columnDefinition = "TEXT")
    private String about;

    /** True for rows created by "Load sample data", so they can be removed on their own. */
    @Column(nullable = false)
    private boolean sample = false;

    /** Read-only side of the relationship. A company with jobs cannot be deleted. */
    @OneToMany(mappedBy = "company")
    private List<Job> jobs = new ArrayList<>();

    public Company() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }

    public String getAbout() { return about; }
    public void setAbout(String about) { this.about = about; }

    public List<Job> getJobs() { return jobs; }
    public void setJobs(List<Job> jobs) { this.jobs = jobs; }

    public boolean isSample() { return sample; }
    public void setSample(boolean sample) { this.sample = sample; }
}
