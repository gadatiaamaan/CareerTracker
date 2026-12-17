package com.gadatiaamaan.server.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;

/**
 * One item in a profile section: a job, degree, project, volunteer role, or certification.
 * Dates are stored as the first day of their month, since resumes show month and year only.
 */
@Entity
@Table(name = "profile_entries")
public class ProfileEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ProfileSection section;

    /** Role, degree, project name, or certification name. */
    @Column(nullable = false)
    private String title;

    /** Employer, school, or issuing organization. */
    private String organization;

    private String location;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "is_current", nullable = false)
    private boolean current;

    /** Free text; one accomplishment per line becomes one resume bullet. */
    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 2048)
    private String url;

    /** Order within the section, lowest first. */
    @Column(nullable = false)
    private int position;

    /** True for rows created by "Load sample data", so they can be removed on their own. */
    @Column(nullable = false)
    private boolean sample = false;

    public Long getId() { return id; }

    public ProfileSection getSection() { return section; }
    public void setSection(ProfileSection section) { this.section = section; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getOrganization() { return organization; }
    public void setOrganization(String organization) { this.organization = organization; }

    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }

    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }

    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }

    public boolean isCurrent() { return current; }
    public void setCurrent(boolean current) { this.current = current; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }

    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }

    public boolean isSample() { return sample; }
    public void setSample(boolean sample) { this.sample = sample; }
}
