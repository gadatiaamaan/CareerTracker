package com.gadatiaamaan.server.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * The parts of an import preview the user chose to keep.
 *
 * @param overwriteBasics replace existing contact details and summary; otherwise only empty fields are filled
 */
public record ProfileImportApplyRequest(
        @Valid ImportedBasics basics,
        boolean overwriteBasics,
        @Size(max = 150) List<@NotBlank @Size(max = 100) String> skills,
        @Size(max = 200) List<@Valid ProfileEntryRequest> entries) {
}
