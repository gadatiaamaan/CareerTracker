package com.gadatiaamaan.server;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import java.util.Map;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Jobs, companies, notes, the dashboard, and error handling. */
class ApiIntegrationTests extends IntegrationTestSupport {

    // ── Jobs ──────────────────────────────────────────────────────────────────

    @Test
    void createsAndFetchesJob() throws Exception {
        long companyId = createCompany("Acme");
        long jobId = createJob(companyId, "Backend Engineer", "Applied", null);

        mvc.perform(get("/api/jobs/{id}", jobId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jobTitle").value("Backend Engineer"))
                .andExpect(jsonPath("$.companyName").value("Acme"))
                .andExpect(jsonPath("$.archived").value(false))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andExpect(jsonPath("$.interviews").isArray())
                .andExpect(jsonPath("$.notes").isArray());
    }

    @Test
    void listFiltersBySearchStatusCompanyAndArchived() throws Exception {
        long acme = createCompany("Acme");
        long globex = createCompany("Globex");
        createJob(acme, "Backend Engineer", "Applied", null);
        createJob(acme, "Frontend Engineer", "Wishlist", null);
        long archivedId = createJob(globex, "Data Engineer", "Applied", null);
        patchArchive(archivedId, true).andExpect(status().isOk());

        mvc.perform(get("/api/jobs").param("search", "ACME"))
                .andExpect(jsonPath("$.totalElements").value(2));
        mvc.perform(get("/api/jobs").param("search", "backend"))
                .andExpect(jsonPath("$.content", hasSize(1)));
        mvc.perform(get("/api/jobs").param("status", "Wishlist"))
                .andExpect(jsonPath("$.content[0].jobTitle").value("Frontend Engineer"));
        mvc.perform(get("/api/jobs").param("companyId", String.valueOf(globex)))
                .andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get("/api/jobs").param("archived", "true"))
                .andExpect(jsonPath("$.content[0].jobTitle").value("Data Engineer"));
        mvc.perform(get("/api/jobs/archived/count"))
                .andExpect(jsonPath("$.count").value(1));
    }

    @Test
    void searchTreatsWildcardsLiterally() throws Exception {
        long acme = createCompany("Acme");
        createJob(acme, "Engineer", "Applied", null);

        mvc.perform(get("/api/jobs").param("search", "%"))
                .andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void statusCountsAlwaysIncludeEveryStatus() throws Exception {
        createJob(createCompany("Acme"), "Engineer", "Offer", null);

        mvc.perform(get("/api/jobs/status/count"))
                .andExpect(jsonPath("$.Wishlist").value(0))
                .andExpect(jsonPath("$.Applied").value(0))
                .andExpect(jsonPath("$.Interview").value(0))
                .andExpect(jsonPath("$.Offer").value(1))
                .andExpect(jsonPath("$.Rejected").value(0))
                .andExpect(jsonPath("$.Withdrawn").value(0));
    }

    // ── Status and applied date (prd.md, Status Workflow) ─────────────────────

    @Test
    void wishlistJobNeverHasAnAppliedDate() throws Exception {
        long acme = createCompany("Acme");
        long jobId = idOf(postJob(job(acme, "Engineer", "Wishlist").with("appliedDate", today.toString()))
                .andExpect(status().isCreated()));

        mvc.perform(get("/api/jobs/{id}", jobId)).andExpect(jsonPath("$.appliedDate").doesNotExist());
    }

    @Test
    void movingIntoASubmittedStatusFillsAnEmptyAppliedDate() throws Exception {
        long jobId = createJob(createCompany("Acme"), "Engineer", "Wishlist", null);

        putJob(jobId, job(companyIdOf(jobId), "Engineer", "Interview"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appliedDate").value(today.toString()));
    }

    @Test
    void wishlistToWithdrawnLeavesAppliedDateEmpty() throws Exception {
        long jobId = createJob(createCompany("Acme"), "Engineer", "Wishlist", null);

        putJob(jobId, job(companyIdOf(jobId), "Engineer", "Withdrawn"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appliedDate").doesNotExist());
    }

    @Test
    void appliedToInterviewKeepsTheOriginalAppliedDate() throws Exception {
        long acme = createCompany("Acme");
        String earlier = today.minusDays(10).toString();
        long jobId = idOf(postJob(job(acme, "Engineer", "Applied").with("appliedDate", earlier)));

        putJob(jobId, job(acme, "Engineer", "Interview").with("appliedDate", earlier))
                .andExpect(jsonPath("$.appliedDate").value(earlier));
    }

    @Test
    void appliedDateCanBeClearedExceptOnAppliedJobs() throws Exception {
        long acme = createCompany("Acme");
        long interviewJob = createJob(acme, "Engineer", "Interview", null);
        long appliedJob = createJob(acme, "Designer", "Applied", null);

        putJob(interviewJob, job(acme, "Engineer", "Interview"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appliedDate").doesNotExist());
        putJob(appliedJob, job(acme, "Designer", "Applied"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(startsWith("appliedDate:")));
    }

    @Test
    void futureAppliedDateIsRejectedButLateApplicationsAreAllowed() throws Exception {
        long acme = createCompany("Acme");
        postJob(job(acme, "Engineer", "Applied").with("appliedDate", today.plusDays(1).toString()))
                .andExpect(status().isBadRequest());
        postJob(job(acme, "Engineer", "Applied")
                        .with("appliedDate", today.toString())
                        .with("deadline", today.minusDays(5).toString()))
                .andExpect(status().isCreated());
    }

    @Test
    void jobUrlMustBeHttp() throws Exception {
        postJob(job(createCompany("Acme"), "Engineer", "Wishlist").with("jobUrl", "javascript:alert(1)"))
                .andExpect(status().isBadRequest());
    }

    // ── Duplicate URLs ────────────────────────────────────────────────────────

    @Test
    void duplicateCheckIgnoresTrackingNoiseButNotJobIds() throws Exception {
        long acme = createCompany("Acme");
        long existing = idOf(postJob(job(acme, "Engineer", "Wishlist").with("jobUrl", "https://jobs.example.com/view/123")));
        idOf(postJob(job(acme, "Other", "Wishlist").with("jobUrl", "https://example.com/jobs?jobId=2")));

        mvc.perform(get("/api/jobs/duplicates").param("url", "https://Jobs.Example.com/view/123/?utm_source=x&trk=y#apply"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(existing));
        mvc.perform(get("/api/jobs/duplicates").param("url", "https://example.com/jobs?jobId=1"))
                .andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/api/jobs/duplicates")
                        .param("url", "https://jobs.example.com/view/123")
                        .param("excludeId", String.valueOf(existing)))
                .andExpect(jsonPath("$", hasSize(0)));
        // The URL is saved exactly as entered.
        mvc.perform(get("/api/jobs/{id}", existing))
                .andExpect(jsonPath("$.jobUrl").value("https://jobs.example.com/view/123"));
    }

    // ── Companies ─────────────────────────────────────────────────────────────

    @Test
    void companyNamesAreUniqueIgnoringCaseAndSpaces() throws Exception {
        createCompany("Acme");
        long globex = createCompany("Globex");

        mvc.perform(post("/api/companies").contentType(MediaType.APPLICATION_JSON).content("{\"companyName\":\"acme \"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("A company named \"Acme\" already exists"));
        mvc.perform(put("/api/companies/{id}", globex).contentType(MediaType.APPLICATION_JSON).content("{\"companyName\":\" ACME\"}"))
                .andExpect(status().isConflict());
        mvc.perform(put("/api/companies/{id}", globex).contentType(MediaType.APPLICATION_JSON).content("{\"companyName\":\"GLOBEX\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void companyWithJobsCannotBeDeleted() throws Exception {
        long acme = createCompany("Acme");
        long empty = createCompany("Empty Inc");
        createJob(acme, "Engineer", "Applied", null);

        mvc.perform(delete("/api/companies/{id}", acme)).andExpect(status().isConflict());
        mvc.perform(delete("/api/companies/{id}", empty)).andExpect(status().isNoContent());
    }

    // ── Notes ─────────────────────────────────────────────────────────────────

    @Test
    void addsAndDeletesNotes() throws Exception {
        long jobId = createJob(createCompany("Acme"), "Engineer", "Applied", null);

        long first = idOf(mvc.perform(post("/api/jobs/{id}/notes", jobId)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"note\":\"  Sent follow-up email  \"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.note").value("Sent follow-up email"))
                .andExpect(jsonPath("$.createdAt").isNotEmpty()));
        Thread.sleep(5);
        mvc.perform(post("/api/jobs/{id}/notes", jobId)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"note\":\"Recruiter replied\"}"))
                .andExpect(status().isCreated());

        mvc.perform(get("/api/jobs/{id}", jobId))
                .andExpect(jsonPath("$.notes", hasSize(2)))
                .andExpect(jsonPath("$.notes[0].note").value("Recruiter replied"));

        mvc.perform(delete("/api/jobs/{jobId}/notes/{noteId}", jobId, first))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/jobs/{id}", jobId))
                .andExpect(jsonPath("$.notes", hasSize(1)));

        mvc.perform(delete("/api/jobs/{id}", jobId)).andExpect(status().isNoContent());
        mvc.perform(delete("/api/jobs/{jobId}/notes/{noteId}", jobId, first)).andExpect(status().isNotFound());
    }

    @Test
    void rejectsBlankNote() throws Exception {
        long jobId = createJob(createCompany("Acme"), "Engineer", "Applied", null);

        mvc.perform(post("/api/jobs/{id}/notes", jobId)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"note\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(startsWith("note:")));
    }

    // ── Dashboard ─────────────────────────────────────────────────────────────

    @Test
    void dashboardShowsUrgentAndOverdueWishlistDeadlines() throws Exception {
        long acme = createCompany("Acme");
        createJob(acme, "Due today", "Wishlist", today);
        createJob(acme, "Due in 3 days", "Wishlist", today.plusDays(3));
        createJob(acme, "Due in 4 days", "Wishlist", today.plusDays(4));
        createJob(acme, "Due yesterday", "Wishlist", today.minusDays(1));
        createJob(acme, "Applied, due tomorrow", "Applied", today.plusDays(1));

        mvc.perform(get("/api/dashboard/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.upcomingDeadlines", hasSize(2)))
                .andExpect(jsonPath("$.upcomingDeadlines[0].jobTitle").value("Due today"))
                .andExpect(jsonPath("$.overdueDeadlines", hasSize(1)))
                .andExpect(jsonPath("$.overdueDeadlines[0].jobTitle").value("Due yesterday"))
                .andExpect(jsonPath("$.statusCounts.Wishlist").value(4));
    }

    @Test
    void dashboardShowsInterviewsWithinSevenDays() throws Exception {
        long jobId = createJob(createCompany("Acme"), "Engineer", "Interview", null);
        for (int days : new int[] {0, 7, 8, -1}) {
            mvc.perform(post("/api/interviews").contentType(MediaType.APPLICATION_JSON)
                            .content(json.writeValueAsString(Map.of(
                                    "roundName", "In " + days + " days",
                                    "interviewDate", today.plusDays(days).toString(),
                                    "jobId", jobId))))
                    .andExpect(status().isCreated());
        }

        mvc.perform(get("/api/dashboard/summary"))
                .andExpect(jsonPath("$.upcomingInterviews", hasSize(2)))
                .andExpect(jsonPath("$.upcomingInterviews[0].roundName").value("In 0 days"))
                .andExpect(jsonPath("$.upcomingInterviews[1].roundName").value("In 7 days"));
    }

    // ── Errors ────────────────────────────────────────────────────────────────

    @Test
    void missingJobReturns404WithStandardShape() throws Exception {
        mvc.perform(get("/api/jobs/{id}", 999_999))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"))
                .andExpect(jsonPath("$.message").value("Job not found"));
    }

    @Test
    void badInputReturns400NotServerError() throws Exception {
        mvc.perform(get("/api/jobs/not-a-number"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/jobs").param("status", "Bogus"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/jobs").contentType(MediaType.APPLICATION_JSON).content("{not json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Malformed request body"));
        mvc.perform(get("/api/jobs/by-url"))
                .andExpect(status().isBadRequest());
        patchArchive(1, null).andExpect(status().isBadRequest());
    }

    @Test
    void unknownRouteReturns404() throws Exception {
        mvc.perform(get("/api/nope"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void autofillRejectsNonHttpUrl() throws Exception {
        mvc.perform(post("/api/jobs/autofill")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"url\":\"file:///etc/passwd\"}"))
                .andExpect(status().isBadRequest());
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private ResultActions patchArchive(long jobId, Boolean archived) throws Exception {
        String body = archived == null ? "{}" : "{\"archived\":" + archived + "}";
        return mvc.perform(patch("/api/jobs/{id}/archive", jobId)
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }
}
