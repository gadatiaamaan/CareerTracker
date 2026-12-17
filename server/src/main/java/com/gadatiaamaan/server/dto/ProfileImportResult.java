package com.gadatiaamaan.server.dto;

/** The profile after an import, with what changed. Entries already in the profile are skipped. */
public record ProfileImportResult(
        ProfileResponse profile,
        int entriesAdded,
        int entriesSkipped,
        int skillsAdded) {
}
