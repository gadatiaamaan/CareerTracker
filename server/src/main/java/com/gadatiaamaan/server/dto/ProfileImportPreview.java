package com.gadatiaamaan.server.dto;

import java.util.List;

/**
 * What an import found. Nothing is saved until the user confirms (a subset of) it with
 * {@code POST /api/profile/import/apply}.
 *
 * @param source   "text", "pdf", or "linkedin"
 * @param warnings things the user should check, such as files missing from a LinkedIn export
 */
public record ProfileImportPreview(
        String source,
        ImportedBasics basics,
        List<String> skills,
        List<ProfileEntryRequest> entries,
        List<String> warnings) {
}
