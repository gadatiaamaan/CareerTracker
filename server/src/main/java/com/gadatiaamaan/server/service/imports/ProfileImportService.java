package com.gadatiaamaan.server.service.imports;

import com.gadatiaamaan.server.ai.AiClient;
import com.gadatiaamaan.server.ai.Texts;
import com.gadatiaamaan.server.dto.ImportedBasics;
import com.gadatiaamaan.server.dto.ProfileEntryRequest;
import com.gadatiaamaan.server.dto.ProfileImportApplyRequest;
import com.gadatiaamaan.server.dto.ProfileImportPreview;
import com.gadatiaamaan.server.dto.ProfileImportResult;
import com.gadatiaamaan.server.model.Profile;
import com.gadatiaamaan.server.model.ProfileSection;
import com.gadatiaamaan.server.service.ProfileService;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.function.Consumer;
import java.util.function.Supplier;

/**
 * Builds profile import previews from pasted resume text, a resume or LinkedIn PDF, or a LinkedIn data export,
 * and merges a confirmed preview into the profile. Previews are never saved on their own.
 */
@Service
public class ProfileImportService {

    private static final Logger log = LoggerFactory.getLogger(ProfileImportService.class);

    static final long MAX_PDF_BYTES = 5L * 1024 * 1024;
    static final long MAX_ZIP_BYTES = 25L * 1024 * 1024;
    private static final int MAX_PDF_PAGES = 20;
    private static final int MAX_RESUME_CHARS = 30_000;

    private static final String SYSTEM_PROMPT = """
            You convert resumes and LinkedIn profiles into structured data. Copy facts exactly; never invent or
            embellish employers, titles, dates, degrees, metrics, or skills. Use null for anything not stated.""";

    private final AiClient ai;
    private final ProfileService profileService;

    public ProfileImportService(AiClient ai, ProfileService profileService) {
        this.ai = ai;
        this.profileService = profileService;
    }

    /** The structure the model fills in. Dates are strings so partial or odd dates can be cleaned up here. */
    public record ResumeDraft(ImportedBasics basics, List<String> skills, List<EntryDraft> entries) {
        public record EntryDraft(String section, String title, String organization, String location, String startDate,
                          String endDate, Boolean current, String description, String url) {}
    }

    public ProfileImportPreview fromText(String text) {
        return fromResumeText(text, "text");
    }

    public ProfileImportPreview fromPdf(MultipartFile file) {
        requireFile(file, MAX_PDF_BYTES, "PDF", "5 MB");
        if (!ai.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "AI features are unavailable: OPENAI_API_KEY is not configured. Try a LinkedIn data export instead.");
        }
        return fromResumeText(extractPdfText(file), "pdf");
    }

    public ProfileImportPreview fromLinkedInExport(MultipartFile file) {
        requireFile(file, MAX_ZIP_BYTES, "ZIP", "25 MB");
        try (InputStream in = file.getInputStream()) {
            return clean(LinkedInExportParser.parse(in));
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "That file couldn't be read.");
        }
    }

    /**
     * Merges the confirmed parts of a preview: contact fields are filled only where empty (unless
     * {@code overwriteBasics}), skills are added if new, and entries already in the profile are skipped.
     */
    @Transactional
    public ProfileImportResult apply(ProfileImportApplyRequest request) {
        Profile profile = profileService.currentProfile();
        ImportedBasics basics = request.basics() == null ? ImportedBasics.empty() : request.basics();
        boolean overwrite = request.overwriteBasics();
        merge(profile::getFullName, profile::setFullName, basics.fullName(), overwrite);
        merge(profile::getHeadline, profile::setHeadline, basics.headline(), overwrite);
        merge(profile::getEmail, profile::setEmail, basics.email(), overwrite);
        merge(profile::getPhone, profile::setPhone, basics.phone(), overwrite);
        merge(profile::getLocation, profile::setLocation, basics.location(), overwrite);
        merge(profile::getLinkedinUrl, profile::setLinkedinUrl, httpUrlOrNull(basics.linkedinUrl()), overwrite);
        merge(profile::getGithubUrl, profile::setGithubUrl, httpUrlOrNull(basics.githubUrl()), overwrite);
        merge(profile::getWebsiteUrl, profile::setWebsiteUrl, httpUrlOrNull(basics.websiteUrl()), overwrite);
        merge(profile::getSummary, profile::setSummary, basics.summary(), overwrite);

        List<String> skills = new ArrayList<>(profile.getSkills());
        int before = skills.size();
        if (request.skills() != null) skills.addAll(request.skills());
        List<String> merged = ProfileService.normalizeSkills(skills);
        profile.setSkills(merged);
        profileService.save(profile);

        List<ProfileEntryRequest> entries = request.entries() == null ? List.of() : request.entries();
        int added = profileService.addEntriesSkippingDuplicates(entries);
        return new ProfileImportResult(profileService.getProfile(), added, entries.size() - added, merged.size() - before);
    }

    private ProfileImportPreview fromResumeText(String text, String source) {
        if (Texts.isBlank(text)) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "No text was found to import.");
        }
        ResumeDraft draft = ai.structured(SYSTEM_PROMPT, """
                Convert this resume or LinkedIn profile into structured data.

                Resume:
                %s

                Fields:
                - basics: fullName, headline (current title or one-line professional headline), email, phone,
                  location (city and region), linkedinUrl, githubUrl, websiteUrl (portfolio or personal site), summary.
                - skills: individual skills, tools, and technologies, one per item, as written.
                - entries: one item per job, degree, project, certification, or volunteer role, with
                  section (one of EXPERIENCE, EDUCATION, PROJECT, CERTIFICATION, VOLUNTEER),
                  title (job title, degree, project name, or certification name),
                  organization (employer, school, or issuer), location,
                  startDate and endDate as "YYYY-MM" (or "YYYY" if only the year is known; null if absent),
                  current (true if ongoing), description (the bullet points, one per line, without bullet
                  characters), and url.
                """.formatted(Texts.truncate(text, MAX_RESUME_CHARS)), ResumeDraft.class);

        List<String> warnings = new ArrayList<>();
        List<ProfileEntryRequest> entries = new ArrayList<>();
        for (ResumeDraft.EntryDraft e : Objects.requireNonNullElse(draft.entries(), List.<ResumeDraft.EntryDraft>of())) {
            ProfileSection section = parseSection(e.section());
            if (section == null || Texts.isBlank(e.title())) {
                warnings.add("Skipped an item that couldn't be classified: " + Objects.requireNonNullElse(e.title(), "(untitled)"));
                continue;
            }
            boolean current = Boolean.TRUE.equals(e.current()) || MonthDates.meansPresent(e.endDate());
            entries.add(new ProfileEntryRequest(section, e.title(), e.organization(), e.location(),
                    MonthDates.parse(e.startDate()), current ? null : MonthDates.parse(e.endDate()), current,
                    e.description(), e.url()));
        }
        ImportedBasics basics = draft.basics() == null ? ImportedBasics.empty() : draft.basics();
        List<String> skills = Objects.requireNonNullElse(draft.skills(), List.of());
        return clean(new ProfileImportPreview(source, basics, skills, entries, warnings));
    }

    private static String extractPdfText(MultipartFile file) {
        try (PDDocument document = Loader.loadPDF(file.getBytes())) {
            if (document.getNumberOfPages() > MAX_PDF_PAGES) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "That PDF has more than " + MAX_PDF_PAGES + " pages. Upload just your resume.");
            }
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            String text = stripper.getText(document);
            if (text.isBlank()) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "That PDF has no selectable text (it may be a scanned image). Paste the text instead.");
            }
            return text;
        } catch (InvalidPasswordException e) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "That PDF is password-protected. Remove the password and try again.");
        } catch (IOException e) {
            log.info("Could not read uploaded PDF: {}", e.getMessage());
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "That file isn't a readable PDF.");
        }
    }

    /** Trims values and drops anything that would fail validation on apply, so a preview can always be applied. */
    private static ProfileImportPreview clean(ProfileImportPreview preview) {
        ImportedBasics b = preview.basics();
        String email = Texts.clean(b.email());
        ImportedBasics basics = new ImportedBasics(
                limit(b.fullName(), 255), limit(b.headline(), 255),
                email != null && email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+") ? limit(email, 255) : null,
                limit(b.phone(), 50), limit(b.location(), 255),
                httpUrlOrNull(b.linkedinUrl()), httpUrlOrNull(b.githubUrl()), httpUrlOrNull(b.websiteUrl()),
                limit(b.summary(), 5000));

        Set<String> seen = new HashSet<>();
        List<String> skills = preview.skills().stream()
                .map(s -> limit(s, 100)).filter(Objects::nonNull)
                .filter(s -> seen.add(s.toLowerCase(Locale.ROOT)))
                .limit(150).toList();

        List<ProfileEntryRequest> entries = preview.entries().stream().limit(200).map(e -> new ProfileEntryRequest(
                e.section(), limit(e.title(), 255), limit(e.organization(), 255), limit(e.location(), 255),
                e.startDate(),
                e.endDate() != null && e.startDate() != null && e.endDate().isBefore(e.startDate()) ? null : e.endDate(),
                e.current(), limit(e.description(), 5000), httpUrlOrNull(e.url()))).toList();

        return new ProfileImportPreview(preview.source(), basics, skills, entries, preview.warnings());
    }

    private static void merge(Supplier<String> getter, Consumer<String> setter, String imported, boolean overwrite) {
        String value = Texts.clean(imported);
        if (value != null && (overwrite || Texts.isBlank(getter.get()))) {
            setter.accept(value);
        }
    }

    private static ProfileSection parseSection(String value) {
        if (value == null) return null;
        try {
            return ProfileSection.valueOf(value.strip().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static String limit(String value, int max) {
        String cleaned = Texts.clean(value);
        return cleaned == null || cleaned.length() <= max ? cleaned : cleaned.substring(0, max).strip();
    }

    private static String httpUrlOrNull(String url) {
        String cleaned = Texts.clean(url);
        return cleaned != null && cleaned.length() <= 2048 && cleaned.matches("(?i)https?://\\S+") ? cleaned : null;
    }

    private static void requireFile(MultipartFile file, long maxBytes, String kind, String maxLabel) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "file: choose a " + kind + " file to upload");
        }
        if (file.getSize() > maxBytes) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "That file is larger than " + maxLabel + ".");
        }
    }
}
