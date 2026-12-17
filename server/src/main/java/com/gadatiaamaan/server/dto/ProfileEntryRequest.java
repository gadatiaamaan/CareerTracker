package com.gadatiaamaan.server.dto;

import com.gadatiaamaan.server.model.ProfileSection;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

/** A profile entry to create or replace. Also the shape of imported entries in a preview. */
public record ProfileEntryRequest(
        @NotNull ProfileSection section,
        @NotBlank @Size(max = 255) String title,
        @Size(max = 255) String organization,
        @Size(max = 255) String location,
        LocalDate startDate,
        LocalDate endDate,
        boolean current,
        @Size(max = 5000) String description,
        @Size(max = 2048) @Pattern(regexp = ValidationPatterns.OPTIONAL_HTTP_URL, message = ValidationPatterns.URL_MESSAGE) String url) {
}
