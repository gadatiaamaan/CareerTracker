package com.gadatiaamaan.server.dto;

import com.gadatiaamaan.server.model.Profile;

import java.time.LocalDateTime;
import java.util.List;

/** The whole profile. {@code entries} are ordered by section, then position. */
public record ProfileResponse(
        String fullName,
        String headline,
        String email,
        String phone,
        String location,
        String linkedinUrl,
        String githubUrl,
        String websiteUrl,
        String summary,
        List<String> skills,
        int weeklyGoal,
        LocalDateTime updatedAt,
        List<ProfileEntryResponse> entries) {

    public static ProfileResponse from(Profile p, List<ProfileEntryResponse> entries) {
        return new ProfileResponse(p.getFullName(), p.getHeadline(), p.getEmail(), p.getPhone(), p.getLocation(),
                p.getLinkedinUrl(), p.getGithubUrl(), p.getWebsiteUrl(), p.getSummary(), List.copyOf(p.getSkills()),
                p.getWeeklyGoal(), p.getUpdatedAt(), entries);
    }
}
