package com.gadatiaamaan.server.controller;

import com.gadatiaamaan.server.dto.ProfileEntryRequest;
import com.gadatiaamaan.server.dto.ProfileEntryResponse;
import com.gadatiaamaan.server.dto.ProfileImportApplyRequest;
import com.gadatiaamaan.server.dto.ProfileImportPreview;
import com.gadatiaamaan.server.dto.ProfileImportResult;
import com.gadatiaamaan.server.dto.ProfileRequest;
import com.gadatiaamaan.server.dto.ProfileResponse;
import com.gadatiaamaan.server.dto.SectionOrderRequest;
import com.gadatiaamaan.server.dto.TextRequest;
import com.gadatiaamaan.server.model.ProfileSection;
import com.gadatiaamaan.server.service.ProfileService;
import com.gadatiaamaan.server.service.imports.ProfileImportService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/** The career profile, its entries, and imports from a resume or LinkedIn. */
@RestController
@RequestMapping("/api/profile")
public class ProfileController {

    private final ProfileService profileService;
    private final ProfileImportService importService;

    public ProfileController(ProfileService profileService, ProfileImportService importService) {
        this.profileService = profileService;
        this.importService = importService;
    }

    @GetMapping
    public ProfileResponse getProfile() {
        return profileService.getProfile();
    }

    @PutMapping
    public ProfileResponse updateProfile(@Valid @RequestBody ProfileRequest request) {
        return profileService.updateProfile(request);
    }

    @PostMapping("/entries")
    @ResponseStatus(HttpStatus.CREATED)
    public ProfileEntryResponse createEntry(@Valid @RequestBody ProfileEntryRequest request) {
        return profileService.createEntry(request);
    }

    @PutMapping("/entries/{id}")
    public ProfileEntryResponse updateEntry(@PathVariable Long id, @Valid @RequestBody ProfileEntryRequest request) {
        return profileService.updateEntry(id, request);
    }

    @DeleteMapping("/entries/{id}")
    public ResponseEntity<Void> deleteEntry(@PathVariable Long id) {
        profileService.deleteEntry(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/sections/{section}/order")
    public List<ProfileEntryResponse> reorderSection(@PathVariable ProfileSection section,
                                                     @Valid @RequestBody SectionOrderRequest request) {
        return profileService.reorderSection(section, request.ids());
    }

    /** Previews profile data parsed from pasted resume or LinkedIn text (AI). Nothing is saved. */
    @PostMapping("/import/text")
    public ProfileImportPreview importText(@Valid @RequestBody TextRequest request) {
        return importService.fromText(request.text());
    }

    /** Previews profile data from a resume or LinkedIn "Save to PDF" file (AI). Nothing is saved. */
    @PostMapping(value = "/import/pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProfileImportPreview importPdf(@RequestParam("file") MultipartFile file) {
        return importService.fromPdf(file);
    }

    /** Previews profile data from a LinkedIn data export ZIP (no AI). Nothing is saved. */
    @PostMapping(value = "/import/linkedin", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProfileImportPreview importLinkedIn(@RequestParam("file") MultipartFile file) {
        return importService.fromLinkedInExport(file);
    }

    /** Saves the parts of a preview the user kept. */
    @PostMapping("/import/apply")
    public ProfileImportResult applyImport(@Valid @RequestBody ProfileImportApplyRequest request) {
        return importService.apply(request);
    }
}
