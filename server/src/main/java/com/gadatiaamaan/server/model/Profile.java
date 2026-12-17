package com.gadatiaamaan.server.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** The user's contact details, summary, and skills. Single row: see {@link #SINGLETON_ID}. */
@Entity
@Table(name = "profile")
public class Profile {

    public static final long SINGLETON_ID = 1L;
    public static final int DEFAULT_WEEKLY_GOAL = 10;

    @Id
    private Long id = SINGLETON_ID;

    @Column(name = "full_name")
    private String fullName;

    private String headline;
    private String email;

    @Column(length = 50)
    private String phone;

    private String location;

    @Column(name = "linkedin_url", length = 2048)
    private String linkedinUrl;

    @Column(name = "github_url", length = 2048)
    private String githubUrl;

    @Column(name = "website_url", length = 2048)
    private String websiteUrl;

    @Column(columnDefinition = "TEXT")
    private String summary;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "skills", columnDefinition = "TEXT[]", nullable = false)
    private List<String> skills = new ArrayList<>();

    @Column(name = "weekly_goal", nullable = false)
    private int weeklyGoal = DEFAULT_WEEKLY_GOAL;

    /** True for rows created by "Load sample data", so they can be removed on their own. */
    @Column(nullable = false)
    private boolean sample = false;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public Long getId() { return id; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getHeadline() { return headline; }
    public void setHeadline(String headline) { this.headline = headline; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }

    public String getLinkedinUrl() { return linkedinUrl; }
    public void setLinkedinUrl(String linkedinUrl) { this.linkedinUrl = linkedinUrl; }

    public String getGithubUrl() { return githubUrl; }
    public void setGithubUrl(String githubUrl) { this.githubUrl = githubUrl; }

    public String getWebsiteUrl() { return websiteUrl; }
    public void setWebsiteUrl(String websiteUrl) { this.websiteUrl = websiteUrl; }

    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }

    public List<String> getSkills() { return skills; }
    public void setSkills(List<String> skills) { this.skills = new ArrayList<>(skills); }

    public int getWeeklyGoal() { return weeklyGoal; }
    public void setWeeklyGoal(int weeklyGoal) { this.weeklyGoal = weeklyGoal; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }

    public boolean isSample() { return sample; }
    public void setSample(boolean sample) { this.sample = sample; }
}
