package com.gadatiaamaan.server.dto;

import java.time.LocalDate;

/**
 * Interview details read from a pasted invitation, to prefill the New Interview form. The frontend uses
 * {@code companyName} and {@code jobTitle} to pick the matching tracked job.
 */
public record InterviewAutofillResponse(String roundName, LocalDate interviewDate, String companyName,
                                        String jobTitle, String notes) {
}
