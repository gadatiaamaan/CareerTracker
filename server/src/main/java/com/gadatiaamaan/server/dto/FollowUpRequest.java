package com.gadatiaamaan.server.dto;

import java.time.LocalDate;

/** The follow-up date to set; null clears it. */
public record FollowUpRequest(LocalDate followUpDate) {
}
