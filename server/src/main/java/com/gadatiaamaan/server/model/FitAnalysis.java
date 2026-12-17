package com.gadatiaamaan.server.model;

import java.time.LocalDateTime;
import java.util.List;

/**
 * How well the profile matches a job, as judged by the AI. Stored as JSON on the job.
 *
 * @param score         0–100
 * @param matchedSkills skills the posting asks for that the profile shows
 * @param missingSkills skills the posting asks for that the profile does not show
 * @param strengths     the strongest reasons to apply
 * @param gaps          weaknesses to prepare for or address
 * @param suggestions   concrete steps to improve the application
 */
public record FitAnalysis(
        int score,
        String verdict,
        List<String> matchedSkills,
        List<String> missingSkills,
        List<String> strengths,
        List<String> gaps,
        List<String> suggestions,
        LocalDateTime analyzedAt) {
}
