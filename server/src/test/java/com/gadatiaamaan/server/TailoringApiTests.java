package com.gadatiaamaan.server;

import com.gadatiaamaan.server.dto.AutofillResponse;
import com.gadatiaamaan.server.service.TailoringService.FitDraft;
import com.gadatiaamaan.server.service.TailoringService.ResumeDraft;
import com.gadatiaamaan.server.service.TailoringService.ResumeDraft.EntryDraft;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Job extraction from pasted text, fit analysis, tailored resumes, and cover letters (prd.md, "AI Tailoring"). */
class TailoringApiTests extends IntegrationTestSupport {

    @Test
    void extractsJobDetailsFromPastedText() throws Exception {
        AutofillResponse extracted = new AutofillResponse();
        extracted.setJobTitle("Backend Engineer");
        extracted.setCompanyName("Acme");
        ai.answer(AutofillResponse.class, extracted);

        sendJson(post("/api/jobs/extract"), Map.of("text", "Acme is hiring a Backend Engineer..."))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jobTitle").value("Backend Engineer"))
                .andExpect(jsonPath("$.companyName").value("Acme"));
        assertThat(ai.allPrompts()).contains("Acme is hiring a Backend Engineer...");
    }

    @Test
    void extractionRejectsTextThatIsNotAPosting() throws Exception {
        ai.answer(AutofillResponse.class, new AutofillResponse());
        sendJson(post("/api/jobs/extract"), Map.of("text", "lorem ipsum"))
                .andExpect(status().isUnprocessableEntity());
        sendJson(post("/api/jobs/extract"), Map.of("text", " "))
                .andExpect(status().isBadRequest());
    }

    @Test
    void tailoringNeedsADescriptionAndAProfile() throws Exception {
        long bare = createJob(createCompany("Acme"), "Engineer", "Wishlist", null);
        mvc.perform(post("/api/jobs/{id}/fit", bare))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("job description")));

        long described = jobWithDescription("Globex");
        mvc.perform(post("/api/jobs/{id}/resume", described))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("Profile page")));
        mvc.perform(post("/api/jobs/{id}/fit", 999_999)).andExpect(status().isNotFound());
    }

    @Test
    void fitAnalysisIsClampedSavedAndShownInLists() throws Exception {
        seedProfile();
        long jobId = jobWithDescription("Acme");
        ai.answer(FitDraft.class, new FitDraft(140, " Strong match ", List.of("Java", "Java", " "), List.of("Go"),
                List.of("Led platform work"), List.of(), null));

        mvc.perform(post("/api/jobs/{id}/fit", jobId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.score").value(100))
                .andExpect(jsonPath("$.verdict").value("Strong match"))
                .andExpect(jsonPath("$.matchedSkills", hasSize(1)))
                .andExpect(jsonPath("$.suggestions", hasSize(0)))
                .andExpect(jsonPath("$.analyzedAt").isNotEmpty());

        mvc.perform(get("/api/jobs/{id}", jobId)).andExpect(jsonPath("$.fitAnalysis.score").value(100));
        mvc.perform(get("/api/jobs")).andExpect(jsonPath("$.content[0].fitScore").value(100));
    }

    @Test
    void contactDetailsAreNeverSentToTheModel() throws Exception {
        seedProfile();
        long jobId = jobWithDescription("Acme");
        ai.answer(FitDraft.class, new FitDraft(70, "ok", List.of(), List.of(), List.of(), List.of(), List.of()));
        ai.answer(ResumeDraft.class, new ResumeDraft("Summary", List.of(), List.of()));

        mvc.perform(post("/api/jobs/{id}/fit", jobId)).andExpect(status().isOk());
        mvc.perform(post("/api/jobs/{id}/resume", jobId)).andExpect(status().isOk());
        mvc.perform(post("/api/jobs/{id}/cover-letter", jobId)).andExpect(status().isOk());

        assertThat(ai.allPrompts())
                .contains("Led the payments platform rebuild")
                .doesNotContain("Ada Lovelace", "ada@example.com", "555-0100", "linkedin.com/in/ada");
    }

    @Test
    void resumeUsesOnlyRealProfileFacts() throws Exception {
        seedProfile();
        long jobId = jobWithDescription("Acme");
        long experienceId = entryId("Senior Engineer");
        long projectId = entryId("Side Project");
        ai.answer(ResumeDraft.class, new ResumeDraft(
                "Backend engineer focused on payments.",
                List.of("kafka", "Rust", "Java"),                       // Rust is not in the profile
                List.of(new EntryDraft(experienceId, List.of("- Rebuilt payments on Kafka", "Mentored engineers")),
                        new EntryDraft(424242L, List.of("Invented job")))));  // unknown id

        mvc.perform(post("/api/jobs/{id}/resume", jobId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").value(containsString("# Ada Lovelace")))
                .andExpect(jsonPath("$.content").value(containsString("ada@example.com")))
                .andExpect(jsonPath("$.content").value(containsString("Kafka · Java")))
                .andExpect(jsonPath("$.content").value(not(containsString("Rust"))))
                .andExpect(jsonPath("$.content").value(containsString("### Senior Engineer — Acme Corp")))
                .andExpect(jsonPath("$.content").value(containsString("- Rebuilt payments on Kafka")))
                .andExpect(jsonPath("$.content").value(not(containsString("Invented job"))))
                // Projects appear only when selected; education always appears.
                .andExpect(jsonPath("$.content").value(not(containsString("Side Project"))))
                .andExpect(jsonPath("$.content").value(containsString("## Education")));

        assertThat(projectId).isPositive();
        mvc.perform(get("/api/jobs/{id}", jobId))
                .andExpect(jsonPath("$.tailoredResume").value(containsString("Ada Lovelace")));
    }

    @Test
    void editedResumeIsSavedAndBlankClearsIt() throws Exception {
        long jobId = jobWithDescription("Acme");
        sendJson(put("/api/jobs/{id}/resume", jobId), Map.of("content", "# Me\nEdited"))
                .andExpect(jsonPath("$.content").value("# Me\nEdited\n"));
        sendJson(put("/api/jobs/{id}/resume", jobId), Map.of("content", "  "))
                .andExpect(jsonPath("$.content").doesNotExist());
    }

    @Test
    void coverLetterForASavedJobIsSavedOnTheJob() throws Exception {
        seedProfile();
        long jobId = jobWithDescription("Acme");
        ai.answerText("  Dear team, here is why I fit.  ");

        mvc.perform(post("/api/jobs/{id}/cover-letter", jobId))
                .andExpect(jsonPath("$.coverLetter").value("Dear team, here is why I fit."));
        mvc.perform(get("/api/jobs/{id}", jobId))
                .andExpect(jsonPath("$.coverLetter").value("Dear team, here is why I fit."));
        assertThat(ai.allPrompts()).contains("Candidate profile");
    }

    @Test
    void coverLetterDraftWorksWithoutAProfile() throws Exception {
        sendJson(post("/api/jobs/cover-letter"), Map.of("jobTitle", "Engineer"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.coverLetter").value("A drafted cover letter."));
        assertThat(ai.allPrompts()).contains("No candidate profile is available");
    }

    @Test
    void aiEndpointsReport503WhenNotConfigured() throws Exception {
        ai.setConfigured(false);
        sendJson(post("/api/jobs/extract"), Map.of("text", "posting")).andExpect(status().isServiceUnavailable());
        sendJson(post("/api/jobs/autofill"), Map.of("url", "https://example.com/job")).andExpect(status().isServiceUnavailable());
    }

    @Test
    void autofillRefusesPrivateAddresses() throws Exception {
        for (String url : new String[] {"http://127.0.0.1:8080/api/health", "http://169.254.169.254/latest/meta-data/", "http://localhost/"}) {
            sendJson(post("/api/jobs/autofill"), Map.of("url", url)).andExpect(status().isUnprocessableEntity());
        }
        assertThat(ai.allPrompts()).isEmpty();
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private long jobWithDescription(String company) throws Exception {
        return idOf(postJob(job(createCompany(company), "Backend Engineer", "Wishlist")
                .with("jobDescription", "We need Java and Kafka experience."))
                .andExpect(status().isCreated()));
    }

    private void seedProfile() throws Exception {
        sendJson(put("/api/profile"), Map.of("fullName", "Ada Lovelace", "email", "ada@example.com",
                "phone", "555-0100", "linkedinUrl", "https://linkedin.com/in/ada",
                "summary", "Engineer who ships.", "skills", List.of("Java", "Kafka", "SQL")))
                .andExpect(status().isOk());
        for (Map<String, Object> entry : List.of(
                Map.<String, Object>of("section", "EXPERIENCE", "title", "Senior Engineer", "organization", "Acme Corp",
                        "startDate", "2020-01-01", "current", true, "description", "Led the payments platform rebuild\nMentored 3 engineers"),
                Map.<String, Object>of("section", "PROJECT", "title", "Side Project", "description", "A thing"),
                Map.<String, Object>of("section", "EDUCATION", "title", "B.S. Computer Science", "organization", "State University"))) {
            sendJson(post("/api/profile/entries"), entry).andExpect(status().isCreated());
        }
    }

    private long entryId(String title) throws Exception {
        for (var entry : getJson("/api/profile").get("entries")) {
            if (entry.get("title").asText().equals(title)) return entry.get("id").asLong();
        }
        throw new AssertionError("No entry " + title);
    }
}
