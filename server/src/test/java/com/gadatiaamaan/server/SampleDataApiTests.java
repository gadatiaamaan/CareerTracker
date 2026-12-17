package com.gadatiaamaan.server;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Loading, removing, and deleting data from the Settings page. */
class SampleDataApiTests extends IntegrationTestSupport {

    @Test
    void sampleDataGivesEveryFeatureSomethingToShow() throws Exception {
        mvc.perform(get("/api/app")).andExpect(jsonPath("$.data.empty").value(true));
        mvc.perform(post("/api/app/sample-data")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.hasSampleData").value(true))
                .andExpect(jsonPath("$.empty").value(false));

        // Dashboard: every section has content and every status is represented.
        mvc.perform(get("/api/dashboard/summary"))
                .andExpect(jsonPath("$.upcomingDeadlines", hasSize(3)))
                .andExpect(jsonPath("$.overdueDeadlines", hasSize(1)))
                .andExpect(jsonPath("$.upcomingInterviews", hasSize(2)))
                .andExpect(jsonPath("$.followUpsDue", hasSize(2)))
                .andExpect(jsonPath("$.statusCounts.*", everyItem(greaterThan(0))))
                .andExpect(jsonPath("$.stats.appliedThisWeek", greaterThan(0)))
                .andExpect(jsonPath("$.stats.offers").value(1))
                .andExpect(jsonPath("$.stats.weeklyGoal").value(6));

        // All Jobs: more than one page, archived jobs, fit scores, literal % search.
        mvc.perform(get("/api/jobs")).andExpect(jsonPath("$.totalElements").value(17)).andExpect(jsonPath("$.totalPages").value(2));
        mvc.perform(get("/api/jobs/archived/count")).andExpect(jsonPath("$.count").value(2));
        mvc.perform(get("/api/jobs").param("search", "100%"))
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].companyName").value("100% Remote Labs"));
        mvc.perform(get("/api/jobs").param("size", "50"))
                .andExpect(jsonPath("$.content[*].fitScore", hasItem(95)))
                .andExpect(jsonPath("$.content[*].fitScore", hasItem(41)));

        // The archived Pebblestone posting is the same job URL with tracking parameters.
        mvc.perform(get("/api/jobs/duplicates").param("url", "https://careers.pebblestone.example/jobs/4821"))
                .andExpect(jsonPath("$", hasSize(2)));

        // Profile: every section filled in.
        mvc.perform(get("/api/profile"))
                .andExpect(jsonPath("$.fullName").value("Morgan Ellis"))
                .andExpect(jsonPath("$.entries", hasSize(9)))
                .andExpect(jsonPath("$.entries[*].section", hasItem("VOLUNTEER")))
                .andExpect(jsonPath("$.entries[*].section", hasItem("CERTIFICATION")));

        // A company with no jobs can be deleted; one with jobs can't.
        JsonNode companies = json.readTree(mvc.perform(get("/api/companies")).andReturn().getResponse().getContentAsString());
        assertThat(companies).hasSize(18);
        mvc.perform(delete("/api/companies/{id}", companyIdOf(companies, "Wren Analytics"))).andExpect(status().isNoContent());
        mvc.perform(delete("/api/companies/{id}", companyIdOf(companies, "Fernwood Health"))).andExpect(status().isConflict());

        // Job detail: tailored resume, cover letter, history, notes (one edited), and interviews.
        long fernwood = idOfJob("Senior Full-Stack Engineer");
        mvc.perform(get("/api/jobs/{id}", fernwood))
                .andExpect(jsonPath("$.tailoredResume").isNotEmpty())
                .andExpect(jsonPath("$.coverLetter").isNotEmpty())
                .andExpect(jsonPath("$.fitAnalysis.score").value(91))
                .andExpect(jsonPath("$.statusHistory", hasSize(2)))
                .andExpect(jsonPath("$.notes[*].updatedAt", hasItem(org.hamcrest.Matchers.notNullValue())));
        mvc.perform(get("/api/jobs/{id}", idOfJob("Software Engineer II")))
                .andExpect(jsonPath("$.jobDescription").doesNotExist());
    }

    @Test
    void sampleDataIsOnlyLoadedIntoAnEmptyTracker() throws Exception {
        createCompany("My Company");
        mvc.perform(post("/api/app/sample-data"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("empty tracker")));
    }

    @Test
    void removingSampleDataKeepsWhatTheUserAdded() throws Exception {
        mvc.perform(post("/api/app/sample-data")).andExpect(status().isCreated());
        JsonNode companies = json.readTree(mvc.perform(get("/api/companies")).andReturn().getResponse().getContentAsString());
        long wren = companyIdOf(companies, "Wren Analytics");
        createJob(wren, "My application at a sample company", "Applied", null);
        createJob(createCompany("My Own Company"), "My own application", "Wishlist", null);
        sendJson(put("/api/profile"), Map.of("fullName", "Real Person", "skills", java.util.List.of("Go")));
        sendJson(post("/api/profile/entries"), Map.of("section", "EXPERIENCE", "title", "My real job"));

        mvc.perform(delete("/api/app/sample-data"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jobsRemoved").value(19))
                .andExpect(jsonPath("$.companiesRemoved").value(17))
                .andExpect(jsonPath("$.profileEntriesRemoved").value(9))
                .andExpect(jsonPath("$.profileRemoved").value(false))
                .andExpect(jsonPath("$.data.hasSampleData").value(false))
                .andExpect(jsonPath("$.data.jobs").value(2));

        mvc.perform(get("/api/companies"))
                .andExpect(jsonPath("$[*].companyName", org.hamcrest.Matchers.containsInAnyOrder("My Own Company", "Wren Analytics")));
        mvc.perform(get("/api/profile"))
                .andExpect(jsonPath("$.fullName").value("Real Person"))
                .andExpect(jsonPath("$.entries[*].title", org.hamcrest.Matchers.contains("My real job")));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM interviews", Long.class)).isZero();
    }

    @Test
    void untouchedSampleProfileIsRemovedToo() throws Exception {
        mvc.perform(post("/api/app/sample-data")).andExpect(status().isCreated());
        mvc.perform(delete("/api/app/sample-data")).andExpect(jsonPath("$.profileRemoved").value(true))
                .andExpect(jsonPath("$.data.empty").value(true));
    }

    @Test
    void deletingAllDataNeedsTypedConfirmation() throws Exception {
        mvc.perform(post("/api/app/sample-data")).andExpect(status().isCreated());
        createJob(createCompany("Mine"), "Mine", "Wishlist", null);

        sendJson(post("/api/app/delete-all-data"), Map.of("confirm", "yes")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/app/delete-all-data")).andExpect(status().isBadRequest());

        sendJson(post("/api/app/delete-all-data"), Map.of("confirm", "DELETE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.empty").value(true));
        for (String table : new String[] {"jobs", "company", "interviews", "notes", "status_changes", "profile", "profile_entries"}) {
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Long.class)).as(table).isZero();
        }
        // The marker stays, so the demo profile won't reload sample data after a restart.
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM app_settings", Long.class)).isEqualTo(1);
    }

    @Test
    void appInfoReportsWhetherAiIsAvailable() throws Exception {
        mvc.perform(get("/api/app")).andExpect(jsonPath("$.aiEnabled").value(true)).andExpect(jsonPath("$.publicDemo").value(false));
        ai.setConfigured(false);
        mvc.perform(get("/api/app")).andExpect(jsonPath("$.aiEnabled").value(false));
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private static long companyIdOf(JsonNode companies, String name) {
        for (JsonNode c : companies) {
            if (name.equals(c.get("companyName").asText())) return c.get("id").asLong();
        }
        throw new AssertionError("No company " + name);
    }

    private long idOfJob(String title) throws Exception {
        JsonNode page = json.readTree(mvc.perform(get("/api/jobs").param("size", "50").param("search", title))
                .andReturn().getResponse().getContentAsString());
        for (JsonNode j : page.get("content")) {
            if (title.equals(j.get("jobTitle").asText())) return j.get("id").asLong();
        }
        throw new AssertionError("No job " + title);
    }
}
