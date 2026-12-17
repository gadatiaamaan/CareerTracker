package com.gadatiaamaan.server;

import com.fasterxml.jackson.databind.JsonNode;
import com.gadatiaamaan.server.dto.ImportedBasics;
import com.gadatiaamaan.server.service.imports.ProfileImportService.ResumeDraft;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItems;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * The sample files the app offers for trying imports (frontend/public/samples) stay readable, and importing them
 * over the sample profile shows both skipped duplicates and new entries.
 */
class SampleFilesTests extends IntegrationTestSupport {

    private static final Path SAMPLES = Path.of("..", "frontend", "public", "samples");

    @Test
    void sampleLinkedInExportAddsOnlyWhatTheSampleProfileLacks() throws Exception {
        mvc.perform(post("/api/app/sample-data")).andExpect(status().isCreated());
        ai.setConfigured(false);

        byte[] zip = Files.readAllBytes(SAMPLES.resolve("linkedin-data-export-morgan-ellis.zip"));
        String preview = mvc.perform(multipart("/api/profile/import/linkedin")
                        .file(new MockMultipartFile("file", "export.zip", "application/zip", zip)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.basics.fullName").value("Morgan Ellis"))
                .andExpect(jsonPath("$.basics.githubUrl").value("https://github.com/morgan-ellis-example"))
                .andExpect(jsonPath("$.entries[*].title", hasItems("Freelance Web Developer", "Budget Buddy CLI",
                        "Meta Front-End Developer Professional Certificate", "Website Volunteer")))
                .andExpect(jsonPath("$.warnings").isEmpty())
                .andReturn().getResponse().getContentAsString();

        JsonNode body = json.readTree(preview);
        sendJson(post("/api/profile/import/apply"), Map.of("basics", body.get("basics"), "overwriteBasics", false,
                        "skills", body.get("skills"), "entries", body.get("entries")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entriesAdded").value(4))
                .andExpect(jsonPath("$.entriesSkipped").value(7))
                .andExpect(jsonPath("$.skillsAdded").value(4));
    }

    @Test
    void sampleResumePdfHasReadableText() throws Exception {
        ai.answer(ResumeDraft.class, new ResumeDraft(ImportedBasics.empty(), List.of(), List.of()));
        byte[] pdf = Files.readAllBytes(SAMPLES.resolve("resume-morgan-ellis.pdf"));
        mvc.perform(multipart("/api/profile/import/pdf")
                        .file(new MockMultipartFile("file", "resume.pdf", "application/pdf", pdf)))
                .andExpect(status().isOk());
        assertThat(ai.allPrompts()).contains("Morgan Ellis", "Budget Buddy CLI", "Tallgrass Health Analytics");
    }

    @Test
    void textSamplesExist() throws Exception {
        assertThat(Files.readString(SAMPLES.resolve("job-posting.txt"))).contains("Halcyon Maps");
        assertThat(Files.readString(SAMPLES.resolve("interview-invite.txt"))).contains("Meadowlark Games");
        assertThat(Files.readString(SAMPLES.resolve("resume-morgan-ellis.txt"))).contains("Tallgrass Health Analytics");
    }
}
