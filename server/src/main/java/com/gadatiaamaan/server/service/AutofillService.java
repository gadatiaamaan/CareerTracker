package com.gadatiaamaan.server.service;

import com.gadatiaamaan.server.ai.AiClient;
import com.gadatiaamaan.server.ai.Texts;
import com.gadatiaamaan.server.dto.AutofillResponse;
import com.gadatiaamaan.server.dto.CompanyAutofillResponse;
import com.gadatiaamaan.server.dto.InterviewAutofillResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Locale;

/**
 * Fills in forms from text the user already has: a job posting (URL or pasted text), a company's website,
 * or an interview invitation. The model copies facts and never invents them; empty results are refused with 422
 * rather than letting it guess.
 */
@Service
public class AutofillService {

    private static final int MAX_POSTING_CHARS = 12_000;
    private static final int MAX_COMPANY_PAGE_CHARS = 8_000;
    private static final int MAX_INVITE_CHARS = 8_000;

    private static final String SYSTEM_PROMPT = """
            You extract structured data from text the user provides. Copy facts exactly as they appear.
            Never invent details: use null for anything the text does not state.""";

    private final AiClient ai;
    private final PageFetcher pageFetcher;
    private final Clock clock;

    public AutofillService(AiClient ai, PageFetcher pageFetcher, Clock clock) {
        this.ai = ai;
        this.pageFetcher = pageFetcher;
        this.clock = clock;
    }

    /** Fetches the posting at {@code url} and extracts its details. */
    public AutofillResponse fromUrl(String url) {
        requireConfigured();
        String text = pageFetcher.fetchText(url).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNPROCESSABLE_ENTITY,
                "Couldn't read that page. Some job sites block automated access: paste the posting text instead."));
        return extract(text, "Job posting URL: " + url);
    }

    /** Extracts details from posting text the user pasted, for sites that block automated access. */
    public AutofillResponse fromText(String text) {
        requireConfigured();
        return extract(text, "The user pasted this text from the posting.");
    }

    /** Reads a company's website and summarizes it for the company's "about" notes. */
    public CompanyAutofillResponse companyFromUrl(String url) {
        requireConfigured();
        String text = pageFetcher.fetchText(url).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNPROCESSABLE_ENTITY, "Couldn't read that website. Check the address, or type the details in."));
        CompanyAutofillResponse result = ai.structured(SYSTEM_PROMPT, """
                Summarize this company from its website, for a job seeker's notes. Website: %s

                Website text:
                %s

                Fields:
                - companyName: the company's name as it presents itself.
                - about: 2 to 4 short sentences, using only facts stated on the page: what the company does and for
                  whom, then size, stage, locations, remote policy, or tech stack if mentioned. No marketing language.
                """.formatted(url, Texts.truncate(text, MAX_COMPANY_PAGE_CHARS)), CompanyAutofillResponse.class);
        if (Texts.isBlank(result.companyName()) && Texts.isBlank(result.about())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Couldn't find company details on that page. Try the company's About page.");
        }
        return new CompanyAutofillResponse(Texts.clean(result.companyName()), Texts.clean(result.about()));
    }

    /** Reads a pasted interview invitation (usually an email) and extracts the round, date, and details. */
    public InterviewAutofillResponse interviewFromText(String text) {
        requireConfigured();
        LocalDate today = LocalDate.now(clock);
        InviteDraft draft = ai.structured(SYSTEM_PROMPT, """
                Extract the interview details from this invitation. Today is %s (%s), for resolving dates like
                "next Tuesday". The year is this year unless the date has already passed, then next year.

                Invitation:
                %s

                Fields:
                - roundName: a short name for the round, such as "Phone Screen", "Technical Interview",
                  "System Design", "Hiring Manager", or "Onsite / Final".
                - interviewDate: the date as YYYY-MM-DD, or null if no specific date is given.
                - companyName: the hiring company.
                - jobTitle: the role, if mentioned.
                - notes: the practical details as short lines: time and time zone, format (video, phone, onsite),
                  meeting link or address, interviewers and their roles, length, and anything to prepare.
                """.formatted(today, today.getDayOfWeek().getDisplayName(java.time.format.TextStyle.FULL, Locale.US),
                Texts.truncate(text, MAX_INVITE_CHARS)), InviteDraft.class);
        if (Texts.isBlank(draft.roundName()) && Texts.isBlank(draft.companyName()) && draft.interviewDate() == null) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "That doesn't look like an interview invitation. Check the text and try again.");
        }
        return new InterviewAutofillResponse(Texts.clean(draft.roundName()), parseDate(draft.interviewDate()),
                Texts.clean(draft.companyName()), Texts.clean(draft.jobTitle()), Texts.clean(draft.notes()));
    }

    /** What the model returns for an invitation; the date arrives as text and is validated here. */
    public record InviteDraft(String roundName, String interviewDate, String companyName, String jobTitle, String notes) {}

    private static LocalDate parseDate(String value) {
        if (Texts.isBlank(value)) return null;
        try {
            return LocalDate.parse(value.strip(), DateTimeFormatter.ISO_LOCAL_DATE);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private AutofillResponse extract(String postingText, String context) {
        AutofillResponse result = ai.structured(SYSTEM_PROMPT, """
                Extract the job details from this posting. %s

                Posting text:
                %s

                Fields:
                - jobTitle: the role's title.
                - companyName: the hiring company (not the job board).
                - jobDescription: the full description, keeping its paragraphs and bullet lists as plain text.
                - salaryRange: the pay range exactly as written, or null.
                - jobSource: where the posting was published. Use one of "LinkedIn", "Indeed", "Wellfound",
                  "Glassdoor", "Built In", or "Company site" (also for applicant systems such as Greenhouse, Lever,
                  or Workday) when one fits; otherwise the site's name; null if unknown.
                """.formatted(context, Texts.truncate(postingText, MAX_POSTING_CHARS)), AutofillResponse.class);
        if (Texts.isBlank(result.getJobTitle()) && Texts.isBlank(result.getCompanyName())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "That doesn't look like a job posting. Check the text and try again.");
        }
        return result;
    }

    /** Checked before fetching, so a missing key is reported without waiting on the network. */
    private void requireConfigured() {
        if (!ai.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "AI features are unavailable: OPENAI_API_KEY is not configured.");
        }
    }
}
