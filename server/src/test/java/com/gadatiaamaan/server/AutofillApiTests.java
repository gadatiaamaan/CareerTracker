package com.gadatiaamaan.server;

import com.gadatiaamaan.server.dto.AutofillResponse;
import com.gadatiaamaan.server.dto.CompanyAutofillResponse;
import com.gadatiaamaan.server.service.AutofillService.InviteDraft;
import com.gadatiaamaan.server.service.PageFetcher;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Autofill from a posting link, a company website, and an interview invitation. Page fetching is stubbed. */
class AutofillApiTests extends IntegrationTestSupport {

    @MockitoBean PageFetcher pageFetcher;

    @Test
    void postingLinkIsReadAndExtracted() throws Exception {
        when(pageFetcher.fetchText(anyString())).thenReturn(Optional.of("Senior Engineer at Acme. Java and Kafka."));
        AutofillResponse answer = new AutofillResponse();
        answer.setJobTitle("Senior Engineer");
        answer.setCompanyName("Acme");
        ai.answer(AutofillResponse.class, answer);

        sendJson(post("/api/jobs/autofill"), Map.of("url", "https://jobs.example.com/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jobTitle").value("Senior Engineer"));
        assertThat(ai.allPrompts()).contains("Java and Kafka");
    }

    @Test
    void companyWebsiteFillsNameAndAbout() throws Exception {
        when(pageFetcher.fetchText("https://acme.example.com")).thenReturn(Optional.of("Acme builds rockets. 40 people, remote."));
        ai.answer(CompanyAutofillResponse.class, new CompanyAutofillResponse("  Acme  ", "Builds rockets. About 40 people, remote."));

        sendJson(post("/api/companies/autofill"), Map.of("url", "https://acme.example.com"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.companyName").value("Acme"))
                .andExpect(jsonPath("$.about").value("Builds rockets. About 40 people, remote."));
        assertThat(ai.allPrompts()).contains("Acme builds rockets");
    }

    @Test
    void unreadableCompanyWebsiteIsReported() throws Exception {
        when(pageFetcher.fetchText(anyString())).thenReturn(Optional.empty());
        sendJson(post("/api/companies/autofill"), Map.of("url", "https://blocked.example.com"))
                .andExpect(status().isUnprocessableEntity());
        sendJson(post("/api/companies/autofill"), Map.of("url", "ftp://x")).andExpect(status().isBadRequest());
        assertThat(ai.allPrompts()).isEmpty();
    }

    @Test
    void interviewInvitationIsExtractedWithTodaysDateForContext() throws Exception {
        ai.answer(InviteDraft.class, new InviteDraft("Technical Interview", "2027-01-14", "Meadowlark Games",
                "Web Platform Engineer", "2:00 PM MT, video call\nWith Priya (Staff Engineer)"));

        sendJson(post("/api/interviews/extract"), Map.of("text", "Hi Morgan, we'd like to invite you to a technical interview..."))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roundName").value("Technical Interview"))
                .andExpect(jsonPath("$.interviewDate").value("2027-01-14"))
                .andExpect(jsonPath("$.companyName").value("Meadowlark Games"))
                .andExpect(jsonPath("$.notes").value(org.hamcrest.Matchers.containsString("Priya")));
        assertThat(ai.allPrompts()).contains("Today is " + today);
    }

    @Test
    void unparseableInterviewDateIsDroppedAndNonInvitationsAreRejected() throws Exception {
        ai.answer(InviteDraft.class, new InviteDraft("Phone Screen", "next Tuesday", "Acme", null, null));
        sendJson(post("/api/interviews/extract"), Map.of("text", "Phone screen next Tuesday with Acme"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.interviewDate").doesNotExist());

        ai.answer(InviteDraft.class, new InviteDraft(null, null, null, null, null));
        sendJson(post("/api/interviews/extract"), Map.of("text", "Lunch on Friday?"))
                .andExpect(status().isUnprocessableEntity());
    }
}
