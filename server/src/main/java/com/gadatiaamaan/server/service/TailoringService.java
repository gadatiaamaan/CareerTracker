package com.gadatiaamaan.server.service;

import com.gadatiaamaan.server.ai.AiClient;
import com.gadatiaamaan.server.ai.Texts;
import com.gadatiaamaan.server.dto.CoverLetterRequest;
import com.gadatiaamaan.server.dto.CoverLetterResponse;
import com.gadatiaamaan.server.model.FitAnalysis;
import com.gadatiaamaan.server.model.Job;
import com.gadatiaamaan.server.model.Profile;
import com.gadatiaamaan.server.model.ProfileEntry;
import com.gadatiaamaan.server.model.ProfileSection;
import com.gadatiaamaan.server.repository.JobRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Uses the profile to tailor application materials to one job: a fit analysis, a resume, and a cover letter.
 *
 * <p>Two safeguards keep the output truthful. Prompts include only profile facts and tell the model not to
 * invent anything, and the resume is assembled here from real profile entries: the model chooses entries and
 * rewrites bullets, but cannot add employers, titles, dates, or skills that are not in the profile.
 *
 * <p>Contact details (name, email, phone, links) are never sent to the model. They are added to the resume locally.
 */
@Service
@Transactional
public class TailoringService {

    private static final int MAX_POSTING_CHARS = 12_000;
    private static final int MAX_BULLETS_PER_ENTRY = 6;
    private static final int MAX_BULLET_CHARS = 300;
    private static final int MAX_RESUME_SKILLS = 20;
    private static final int MAX_LIST_ITEMS = 8;
    private static final int MAX_SUMMARY_CHARS = 700;

    /** Sections listed only when the model picks them as relevant. Experience, education, and certifications are always listed. */
    private static final Set<ProfileSection> OPTIONAL_SECTIONS = Set.of(ProfileSection.PROJECT, ProfileSection.VOLUNTEER);

    private static final String TRUTHFULNESS_RULES = """
            Use only facts from the candidate profile. Never invent or inflate employers, job titles, dates,
            degrees, certifications, metrics, tools, or skills. You may reword, reorder, and emphasize real
            experience, and you may mirror the posting's terminology where it truthfully describes that experience.""";

    private final AiClient ai;
    private final ProfileService profileService;
    private final JobRepository jobRepository;
    private final Clock clock;

    public TailoringService(AiClient ai, ProfileService profileService, JobRepository jobRepository, Clock clock) {
        this.ai = ai;
        this.profileService = profileService;
        this.jobRepository = jobRepository;
        this.clock = clock;
    }

    /** What the model returns for a resume: a summary, skill names, and bullets for the entries it selects. */
    public record ResumeDraft(String summary, List<String> skills, List<EntryDraft> entries) {
        public record EntryDraft(Long id, List<String> bullets) {}
    }

    public record FitDraft(Integer score, String verdict, List<String> matchedSkills, List<String> missingSkills,
                    List<String> strengths, List<String> gaps, List<String> suggestions) {}

    // ── Fit analysis ─────────────────────────────────────────────────────────

    public FitAnalysis analyzeFit(Long jobId) {
        Job job = findJob(jobId);
        requireDescription(job);
        requireProfile();
        FitDraft draft = ai.structured("""
                You are an experienced technical recruiter. Assess how well a candidate matches a job posting,
                honestly and specifically. """ + TRUTHFULNESS_RULES, """
                Job: %s at %s

                Job posting:
                %s

                Candidate profile:
                %s

                Return:
                - score: 0-100, how well the candidate meets the posting's requirements (70+ is a strong match).
                - verdict: one sentence summarizing the match.
                - matchedSkills: skills the posting asks for that the profile shows.
                - missingSkills: skills or requirements the posting asks for that the profile does not show.
                - strengths: the candidate's strongest selling points for this role, citing their experience.
                - gaps: weaknesses a recruiter would notice.
                - suggestions: specific actions to strengthen this application (what to emphasize, what to prepare).
                Keep each list item under 20 words.
                """.formatted(job.getJobTitle(), job.getCompany().getCompanyName(),
                Texts.truncate(job.getJobDescription(), MAX_POSTING_CHARS), profilePrompt(true)), FitDraft.class);

        FitAnalysis analysis = new FitAnalysis(
                Math.clamp(Objects.requireNonNullElse(draft.score(), 0), 0, 100),
                Objects.requireNonNullElse(Texts.clean(draft.verdict()), ""),
                tidy(draft.matchedSkills()), tidy(draft.missingSkills()), tidy(draft.strengths()),
                tidy(draft.gaps()), tidy(draft.suggestions()),
                LocalDateTime.now(clock));
        job.setFitAnalysis(analysis);
        return analysis;
    }

    // ── Tailored resume ──────────────────────────────────────────────────────

    /** Generates a resume for the job, saves it on the job, and returns it. */
    public String generateResume(Long jobId) {
        Job job = findJob(jobId);
        requireDescription(job);
        requireProfile();
        Profile profile = profileService.currentProfile();
        List<ProfileEntry> entries = profileService.entriesInResumeOrder();

        ResumeDraft draft = ai.structured("""
                You are an expert resume writer who tailors resumes to specific job postings. Write concise,
                results-focused bullets that start with strong verbs. """ + TRUTHFULNESS_RULES, """
                Tailor the candidate's resume to this job: %s at %s

                Job posting:
                %s

                Candidate profile (entry ids in brackets):
                %s

                Return:
                - summary: 2-3 sentences positioning the candidate for this role.
                - skills: up to %d skill names from the profile's skills list, most relevant to the posting first.
                  Use the exact names from the profile.
                - entries: for every EXPERIENCE entry, and for EDUCATION, CERTIFICATION, PROJECT, or VOLUNTEER
                  entries worth showing for this role, give its id and 2-%d bullets. Base each bullet only on that
                  entry's own description. Leave out projects and volunteer roles that are not relevant.
                """.formatted(job.getJobTitle(), job.getCompany().getCompanyName(),
                Texts.truncate(job.getJobDescription(), MAX_POSTING_CHARS), profilePrompt(true),
                MAX_RESUME_SKILLS, MAX_BULLETS_PER_ENTRY), ResumeDraft.class);

        String resume = assembleResume(profile, entries, draft);
        job.setTailoredResume(resume);
        return resume;
    }

    /**
     * Builds the resume from profile data and the model's choices. Package-private so the safeguards can be tested.
     */
    static String assembleResume(Profile profile, List<ProfileEntry> entries, ResumeDraft draft) {
        Map<Long, List<String>> bulletsById = new LinkedHashMap<>();
        for (ResumeDraft.EntryDraft e : Objects.requireNonNullElse(draft.entries(), List.<ResumeDraft.EntryDraft>of())) {
            if (e != null && e.id() != null) {
                bulletsById.put(e.id(), tidyBullets(e.bullets()));
            }
        }

        List<ResumeFormatter.Item> items = new ArrayList<>();
        for (ProfileEntry entry : entries) {
            boolean selected = bulletsById.containsKey(entry.getId());
            if (!selected && OPTIONAL_SECTIONS.contains(entry.getSection())) continue;
            List<String> bullets = selected && !bulletsById.get(entry.getId()).isEmpty()
                    ? bulletsById.get(entry.getId())
                    : ResumeFormatter.bullets(entry.getDescription()).stream().limit(MAX_BULLETS_PER_ENTRY).toList();
            items.add(new ResumeFormatter.Item(entry, bullets));
        }

        // Only skills that exist in the profile, spelled as the profile spells them.
        Map<String, String> profileSkills = profile.getSkills().stream()
                .collect(Collectors.toMap(s -> s.toLowerCase(Locale.ROOT), Function.identity(), (a, b) -> a, LinkedHashMap::new));
        List<String> skills = Objects.requireNonNullElse(draft.skills(), List.<String>of()).stream()
                .filter(Objects::nonNull)
                .map(s -> profileSkills.get(s.strip().toLowerCase(Locale.ROOT)))
                .filter(Objects::nonNull)
                .distinct()
                .limit(MAX_RESUME_SKILLS)
                .toList();
        if (skills.isEmpty()) {
            skills = profile.getSkills().stream().limit(MAX_RESUME_SKILLS).toList();
        }

        String summary = Texts.clean(draft.summary());
        if (summary == null || summary.length() > MAX_SUMMARY_CHARS) {
            summary = profile.getSummary();
        }
        return ResumeFormatter.format(profile, summary, skills, items);
    }

    // ── Cover letters ────────────────────────────────────────────────────────

    /** Drafts a letter for a job that may not be saved yet (New Application). */
    @Transactional(readOnly = true)
    public CoverLetterResponse draftCoverLetter(CoverLetterRequest request) {
        String company = Texts.isBlank(request.getCompanyName()) ? "the company" : request.getCompanyName().strip();
        return new CoverLetterResponse(writeCoverLetter(request.getJobTitle(), company, request.getJobDescription()));
    }

    /** Drafts a letter for a saved job, saves it on the job, and returns it. */
    public CoverLetterResponse generateCoverLetter(Long jobId) {
        Job job = findJob(jobId);
        String letter = writeCoverLetter(job.getJobTitle(), job.getCompany().getCompanyName(), job.getJobDescription());
        job.setCoverLetter(letter);
        return new CoverLetterResponse(letter);
    }

    private String writeCoverLetter(String jobTitle, String company, String description) {
        boolean hasProfile = profileService.hasContent();
        String background = hasProfile
                ? "Candidate profile:\n" + profilePrompt(false)
                : "No candidate profile is available. Keep claims about experience general rather than inventing specifics.";
        return ai.text("""
                You are an expert career coach who writes compelling, concise cover letters in the first person.
                Write 3-4 short paragraphs: why this role and company, the most relevant experience with concrete
                results, and a confident close. Do not include a salutation, date, address block, or signature.
                """ + TRUTHFULNESS_RULES, """
                Write a cover letter for this role.

                Job title: %s
                Company: %s

                Job description:
                %s

                %s
                """.formatted(jobTitle, company,
                Texts.isBlank(description) ? "(not provided)" : Texts.truncate(description, MAX_POSTING_CHARS),
                background)).strip();
    }

    // ── Helpers ──────────────────────────────────────────────────────────────

    /** The profile as prompt text, without contact details. */
    private String profilePrompt(boolean withIds) {
        Profile profile = profileService.currentProfile();
        StringBuilder out = new StringBuilder();
        if (!Texts.isBlank(profile.getHeadline())) out.append("Headline: ").append(profile.getHeadline()).append('\n');
        if (!Texts.isBlank(profile.getSummary())) out.append("Summary: ").append(profile.getSummary()).append('\n');
        if (!profile.getSkills().isEmpty()) out.append("Skills: ").append(String.join(", ", profile.getSkills())).append('\n');

        ProfileSection current = null;
        for (ProfileEntry e : profileService.entriesInResumeOrder()) {
            if (e.getSection() != current) {
                current = e.getSection();
                out.append('\n').append(current.name()).append('\n');
            }
            if (withIds) out.append('[').append(e.getId()).append("] ");
            out.append(e.getTitle());
            if (!Texts.isBlank(e.getOrganization())) out.append(" — ").append(e.getOrganization());
            out.append(" (").append(ResumeFormatter.promptDates(e)).append(")\n");
            for (String bullet : ResumeFormatter.bullets(e.getDescription())) {
                out.append("  - ").append(bullet).append('\n');
            }
        }
        return out.toString().strip();
    }

    private Job findJob(Long id) {
        return jobRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
    }

    private static void requireDescription(Job job) {
        if (Texts.isBlank(job.getJobDescription())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Add the job description first: tailoring needs the posting's requirements.");
        }
    }

    private void requireProfile() {
        if (!profileService.hasContent()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Add your experience and skills on the Profile page first.");
        }
    }

    private static List<String> tidy(List<String> items) {
        return Objects.requireNonNullElse(items, List.<String>of()).stream()
                .map(Texts::clean).filter(Objects::nonNull).distinct().limit(MAX_LIST_ITEMS).toList();
    }

    private static List<String> tidyBullets(List<String> bullets) {
        return Objects.requireNonNullElse(bullets, List.<String>of()).stream()
                .map(Texts::clean).filter(Objects::nonNull)
                .map(b -> b.replaceFirst("^[-*•]+\\s*", ""))
                .filter(b -> !b.isEmpty() && b.length() <= MAX_BULLET_CHARS)
                .limit(MAX_BULLETS_PER_ENTRY)
                .toList();
    }
}
