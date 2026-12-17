package com.gadatiaamaan.server.dto;

import jakarta.validation.constraints.Size;

/**
 * Contact details and summary found by an import. Lengths are not validated strictly here because imports
 * are cleaned before saving; see {@code ProfileImportService}.
 */
public record ImportedBasics(
        @Size(max = 255) String fullName,
        @Size(max = 255) String headline,
        @Size(max = 255) String email,
        @Size(max = 50) String phone,
        @Size(max = 255) String location,
        @Size(max = 2048) String linkedinUrl,
        @Size(max = 2048) String githubUrl,
        @Size(max = 2048) String websiteUrl,
        @Size(max = 5000) String summary) {

    public static ImportedBasics empty() {
        return new ImportedBasics(null, null, null, null, null, null, null, null, null);
    }
}
