package com.gadatiaamaan.server;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Base for API tests: a real PostgreSQL container, the fake AI client, an empty database before every test,
 * and request helpers. All subclasses share one Spring context.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, FakeAiClient.Config.class})
public abstract class IntegrationTestSupport {

    @Autowired protected MockMvc mvc;
    @Autowired protected ObjectMapper json;
    @Autowired protected JdbcTemplate jdbc;
    @Autowired protected FakeAiClient ai;

    protected final LocalDate today = LocalDate.now();

    @BeforeEach
    void resetState() {
        jdbc.execute("TRUNCATE status_changes, notes, interviews, jobs, company, profile_entries, profile, app_settings RESTART IDENTITY");
        ai.reset();
    }

    protected long createCompany(String name) throws Exception {
        return idOf(mvc.perform(post("/api/companies")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("companyName", name))))
                .andExpect(status().isCreated()));
    }

    protected long createJob(long companyId, String title, String status, LocalDate deadline) throws Exception {
        JobBody body = job(companyId, title, status);
        if (deadline != null) body.with("deadline", deadline.toString());
        return idOf(postJob(body).andExpect(status().isCreated()));
    }

    protected static JobBody job(long companyId, String title, String status) {
        return new JobBody().with("jobTitle", title).with("companyId", companyId).with("appliedStatus", status);
    }

    protected ResultActions postJob(JobBody body) throws Exception {
        return sendJson(post("/api/jobs"), body);
    }

    protected ResultActions putJob(long jobId, JobBody body) throws Exception {
        return sendJson(put("/api/jobs/{id}", jobId), body);
    }

    protected ResultActions sendJson(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request,
                                     Object body) throws Exception {
        return mvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)));
    }

    protected JsonNode getJson(String path, Object... vars) throws Exception {
        return json.readTree(mvc.perform(get(path, vars)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
    }

    protected long companyIdOf(long jobId) throws Exception {
        return getJson("/api/jobs/{id}", jobId).get("companyId").asLong();
    }

    protected long idOf(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString()).get("id").asLong();
    }

    /** A JSON request body built field by field. */
    protected static final class JobBody extends HashMap<String, Object> {
        public JobBody with(String key, Object value) {
            put(key, value);
            return this;
        }
    }
}
