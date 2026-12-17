package com.gadatiaamaan.server.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Contact details, summary, skills, and weekly goal. Replaces the stored values. */
public record ProfileRequest(
        @Size(max = 255) String fullName,
        @Size(max = 255) String headline,
        @Email @Size(max = 255) String email,
        @Size(max = 50) String phone,
        @Size(max = 255) String location,
        @Size(max = 2048) @Pattern(regexp = ValidationPatterns.OPTIONAL_HTTP_URL, message = ValidationPatterns.URL_MESSAGE) String linkedinUrl,
        @Size(max = 2048) @Pattern(regexp = ValidationPatterns.OPTIONAL_HTTP_URL, message = ValidationPatterns.URL_MESSAGE) String githubUrl,
        @Size(max = 2048) @Pattern(regexp = ValidationPatterns.OPTIONAL_HTTP_URL, message = ValidationPatterns.URL_MESSAGE) String websiteUrl,
        @Size(max = 5000) String summary,
        @Size(max = 150) List<@NotBlank @Size(max = 100) String> skills,
        @Min(0) @Max(100) Integer weeklyGoal) {
}
