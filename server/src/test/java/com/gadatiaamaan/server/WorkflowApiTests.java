package com.gadatiaamaan.server;

import org.junit.jupiter.api.Test;

import java.time.DayOfWeek;
import java.time.temporal.TemporalAdjusters;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Status history, follow-ups, progress stats, CSV export, and note editing (prd.md, "Job Search Workflow"). */
class WorkflowApiTests extends IntegrationTestSupport {

    @Test
    void everyStatusChangeIsRecorded() throws Exception {
        long acme = createCompany("Acme");
        long jobId = createJob(acme, "Engineer", "Wishlist", null);
        putJob(jobId, job(acme, "Engineer", "Applied")).andExpect(status().isOk());
        putJob(jobId, job(acme, "Engineer v2", "Applied").with("appliedDate", today.toString())).andExpect(status().isOk());
        putJob(jobId, job(acme, "Engineer v2", "Interview").with("appliedDate", today.toString())).andExpect(status().isOk());

        mvc.perform(get("/api/jobs/{id}", jobId))
                .andExpect(jsonPath("$.statusHistory", hasSize(3)))
                .andExpect(jsonPath("$.statusHistory[0].fromStatus").doesNotExist())
                .andExpect(jsonPath("$.statusHistory[*].toStatus", contains("Wishlist", "Applied", "Interview")))
                .andExpect(jsonPath("$.statusHistory[2].fromStatus").value("Applied"));

        mvc.perform(delete("/api/jobs/{id}", jobId)).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM status_changes", Long.class)).isZero();
    }

    @Test
    void applyingPlansAFollowUpAndClosingClearsIt() throws Exception {
        long acme = createCompany("Acme");
        long jobId = createJob(acme, "Engineer", "Wishlist", null);
        mvc.perform(get("/api/jobs/{id}", jobId)).andExpect(jsonPath("$.followUpDate").doesNotExist());

        putJob(jobId, job(acme, "Engineer", "Applied")).andExpect(jsonPath("$.followUpDate").value(today.plusDays(7).toString()));
        // Editing an applied job keeps the planned date.
        putJob(jobId, job(acme, "Engineer", "Applied").with("appliedDate", today.toString()))
                .andExpect(jsonPath("$.followUpDate").value(today.plusDays(7).toString()));
        putJob(jobId, job(acme, "Engineer", "Rejected").with("appliedDate", today.toString()))
                .andExpect(jsonPath("$.followUpDate").doesNotExist());
    }

    @Test
    void followUpsCanBeSetAndAppearOnTheDashboardWhenDue() throws Exception {
        long acme = createCompany("Acme");
        long due = createJob(acme, "Due", "Applied", null);
        long later = createJob(acme, "Later", "Applied", null);
        long archived = createJob(acme, "Archived", "Applied", null);

        followUp(due, today.minusDays(1).toString()).andExpect(status().isOk());
        followUp(archived, today.toString()).andExpect(status().isOk());
        sendJson(patch("/api/jobs/{id}/archive", archived), Map.of("archived", true));
        mvc.perform(get("/api/dashboard/summary"))
                .andExpect(jsonPath("$.followUpsDue[*].jobTitle", contains("Due")));

        followUp(due, null).andExpect(jsonPath("$.followUpDate").doesNotExist());
        assertThat(later).isPositive();
        mvc.perform(get("/api/dashboard/summary")).andExpect(jsonPath("$.followUpsDue", hasSize(0)));
    }

    @Test
    void statsCountThisWeekAndInterviewRate() throws Exception {
        long acme = createCompany("Acme");
        sendJson(put("/api/profile"), Map.of("weeklyGoal", 5));
        java.time.LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));

        createAppliedJob(acme, "This week", monday);
        createAppliedJob(acme, "Last week", monday.minusDays(1));
        long interviewed = createAppliedJob(acme, "Interviewed", monday.minusDays(10));
        putJob(interviewed, job(acme, "Interviewed", "Interview").with("appliedDate", monday.minusDays(10).toString()));
        // Reached Interview, then was rejected: still counts as interviewed.
        putJob(interviewed, job(acme, "Interviewed", "Rejected").with("appliedDate", monday.minusDays(10).toString()));
        createJob(acme, "Not applied", "Wishlist", null);

        mvc.perform(get("/api/dashboard/summary"))
                .andExpect(jsonPath("$.stats.weekStart").value(monday.toString()))
                .andExpect(jsonPath("$.stats.appliedThisWeek").value(1))
                .andExpect(jsonPath("$.stats.weeklyGoal").value(5))
                .andExpect(jsonPath("$.stats.totalApplied").value(3))
                .andExpect(jsonPath("$.stats.interviewed").value(1))
                .andExpect(jsonPath("$.stats.interviewRatePercent").value(33))
                .andExpect(jsonPath("$.stats.offers").value(0));
    }

    @Test
    void exportsCsvWithDateRangeAndSafeValues() throws Exception {
        long acme = createCompany("Acme, Inc.");
        createAppliedJob(acme, "=HYPERLINK(\"evil\")", today.minusDays(3));
        createAppliedJob(acme, "Old job", today.minusDays(30));
        createJob(acme, "Never applied", "Wishlist", null);

        String all = mvc.perform(get("/api/jobs/export"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("attachment")))
                .andExpect(header().string("Content-Type", org.hamcrest.Matchers.startsWith("text/csv")))
                .andReturn().getResponse().getContentAsString();
        String[] lines = all.split("\r\n");
        assertThat(lines).hasSize(4);
        assertThat(lines[0]).startsWith("Applied Date,Company,Job Title,Status");
        assertThat(lines[1]).contains("Old job");
        assertThat(lines[2]).contains("\"Acme, Inc.\"").contains("\"'=HYPERLINK(\"\"evil\"\")\"");
        assertThat(lines[3]).startsWith(",\"Acme, Inc.\",Never applied");

        String recent = mvc.perform(get("/api/jobs/export").param("from", today.minusDays(7).toString()))
                .andReturn().getResponse().getContentAsString();
        assertThat(recent.split("\r\n")).hasSize(2);

        mvc.perform(get("/api/jobs/export").param("from", today.toString()).param("to", today.minusDays(1).toString()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void notesCanBeEdited() throws Exception {
        long jobId = createJob(createCompany("Acme"), "Engineer", "Applied", null);
        String created = sendJson(post("/api/jobs/{id}/notes", jobId), Map.of("note", "First draft"))
                .andReturn().getResponse().getContentAsString();
        long noteId = json.readTree(created).get("id").asLong();
        String createdAt = json.readTree(created).get("createdAt").asText();

        sendJson(put("/api/jobs/{jobId}/notes/{noteId}", jobId, noteId), Map.of("note", "  Revised  "))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.note").value("Revised"))
                .andExpect(jsonPath("$.createdAt").value(createdAt))
                .andExpect(jsonPath("$.updatedAt").isNotEmpty());
        sendJson(put("/api/jobs/{jobId}/notes/{noteId}", jobId + 1, noteId), Map.of("note", "x"))
                .andExpect(status().isNotFound());
    }

    @Test
    void healthCheckIsAvailable() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"));
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private long createAppliedJob(long companyId, String title, java.time.LocalDate appliedDate) throws Exception {
        return idOf(postJob(job(companyId, title, "Applied").with("appliedDate", appliedDate.toString()))
                .andExpect(status().isCreated()));
    }

    private org.springframework.test.web.servlet.ResultActions followUp(long jobId, String date) throws Exception {
        Map<String, Object> body = new HashMap<>();
        body.put("followUpDate", date);
        return sendJson(patch("/api/jobs/{id}/follow-up", jobId), body);
    }
}
