package com.gadatiaamaan.server;

import com.fasterxml.jackson.databind.JsonNode;
import com.gadatiaamaan.server.dto.ImportedBasics;
import com.gadatiaamaan.server.service.imports.ProfileImportService.ResumeDraft;
import com.gadatiaamaan.server.service.imports.ProfileImportService.ResumeDraft.EntryDraft;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The profile, its entries, and imports (prd.md, "Profile"). */
class ProfileApiTests extends IntegrationTestSupport {

    // ── Profile and entries ───────────────────────────────────────────────────

    @Test
    void emptyProfileIsReturnedBeforeAnythingIsSaved() throws Exception {
        mvc.perform(get("/api/profile"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").doesNotExist())
                .andExpect(jsonPath("$.skills", hasSize(0)))
                .andExpect(jsonPath("$.weeklyGoal").value(10))
                .andExpect(jsonPath("$.entries", hasSize(0)));
    }

    @Test
    void savesProfileAndDeduplicatesSkills() throws Exception {
        sendJson(put("/api/profile"), Map.of(
                "fullName", "  Ada Lovelace ", "email", "ada@example.com",
                "linkedinUrl", "https://linkedin.com/in/ada",
                "skills", List.of("Java", " java ", "SQL", "Kafka"), "weeklyGoal", 12))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Ada Lovelace"))
                .andExpect(jsonPath("$.skills", contains("Java", "SQL", "Kafka")))
                .andExpect(jsonPath("$.weeklyGoal").value(12));
    }

    @Test
    void rejectsInvalidProfileFields() throws Exception {
        sendJson(put("/api/profile"), Map.of("email", "not-an-email", "githubUrl", "github.com/ada", "weeklyGoal", 500))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.allOf(
                        org.hamcrest.Matchers.containsString("email"),
                        org.hamcrest.Matchers.containsString("githubUrl"),
                        org.hamcrest.Matchers.containsString("weeklyGoal"))));
    }

    @Test
    void entriesAreOrderedBySectionAndPositionAndCanBeReordered() throws Exception {
        long older = createEntry("EXPERIENCE", "Engineer", "Globex", "2018-01-01", "2020-06-01", false);
        createEntry("EDUCATION", "B.S. Computer Science", "State University", "2012-09-01", "2016-05-01", false);
        long newer = createEntry("EXPERIENCE", "Senior Engineer", "Acme", "2020-07-15", null, true);

        mvc.perform(get("/api/profile"))
                .andExpect(jsonPath("$.entries[*].title", contains("Engineer", "Senior Engineer", "B.S. Computer Science")))
                // Dates are stored as the first of the month; current roles have no end date.
                .andExpect(jsonPath("$.entries[1].startDate").value("2020-07-01"))
                .andExpect(jsonPath("$.entries[1].endDate").doesNotExist());

        sendJson(put("/api/profile/sections/EXPERIENCE/order"), Map.of("ids", List.of(newer, older)))
                .andExpect(status().isOk());
        mvc.perform(get("/api/profile"))
                .andExpect(jsonPath("$.entries[*].title", contains("Senior Engineer", "Engineer", "B.S. Computer Science")));

        sendJson(put("/api/profile/sections/EXPERIENCE/order"), Map.of("ids", List.of(newer)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void entryEndCannotPrecedeStart() throws Exception {
        sendJson(post("/api/profile/entries"), Map.of("section", "EXPERIENCE", "title", "Engineer",
                "startDate", "2020-01-01", "endDate", "2019-01-01"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("endDate: cannot be before the start date"));
    }

    @Test
    void updatesAndDeletesEntries() throws Exception {
        long id = createEntry("PROJECT", "Side project", null, null, null, false);
        sendJson(put("/api/profile/entries/{id}", id), Map.of("section", "PROJECT", "title", "MyCareerTrack",
                "description", "Built it", "url", "https://example.com/mycareertrack"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("MyCareerTrack"));
        mvc.perform(delete("/api/profile/entries/{id}", id)).andExpect(status().isNoContent());
        mvc.perform(delete("/api/profile/entries/{id}", id)).andExpect(status().isNotFound());
    }

    // ── Imports ───────────────────────────────────────────────────────────────

    @Test
    void textImportPreviewsWithoutSaving() throws Exception {
        ai.answer(ResumeDraft.class, new ResumeDraft(
                new ImportedBasics("Ada Lovelace", "Engineer", "bad email", null, "London", null, null,
                        "not a url", "Summary"),
                List.of("Java", "java", "SQL"),
                List.of(new EntryDraft("experience", "Engineer", "Acme", null, "2020-03", "Present", null, "Did things", null),
                        new EntryDraft("HOBBY", "Chess", null, null, null, null, null, null, null))));

        sendJson(post("/api/profile/import/text"), Map.of("text", "Ada Lovelace, Engineer at Acme since March 2020"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.source").value("text"))
                .andExpect(jsonPath("$.basics.fullName").value("Ada Lovelace"))
                // Values that would fail validation are dropped from the preview.
                .andExpect(jsonPath("$.basics.email").doesNotExist())
                .andExpect(jsonPath("$.basics.websiteUrl").doesNotExist())
                .andExpect(jsonPath("$.skills", contains("Java", "SQL")))
                .andExpect(jsonPath("$.entries", hasSize(1)))
                .andExpect(jsonPath("$.entries[0].section").value("EXPERIENCE"))
                .andExpect(jsonPath("$.entries[0].startDate").value("2020-03-01"))
                .andExpect(jsonPath("$.entries[0].current").value(true))
                .andExpect(jsonPath("$.warnings", hasSize(1)));

        mvc.perform(get("/api/profile")).andExpect(jsonPath("$.entries", hasSize(0)));
    }

    @Test
    void pdfImportReadsTheTextAndRejectsBadFiles() throws Exception {
        ai.answer(ResumeDraft.class, new ResumeDraft(ImportedBasics.empty(), List.of("Java"), List.of()));

        mvc.perform(multipart("/api/profile/import/pdf").file(new MockMultipartFile(
                        "file", "resume.pdf", "application/pdf", pdfWithText("Grace Hopper - COBOL pioneer"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.source").value("pdf"));
        assertThat(ai.allPrompts()).contains("Grace Hopper - COBOL pioneer");

        mvc.perform(multipart("/api/profile/import/pdf").file(new MockMultipartFile(
                        "file", "resume.pdf", "application/pdf", "not a pdf".getBytes(StandardCharsets.UTF_8))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.message").value("That file isn't a readable PDF."));

        // A scanned resume has pages but no text layer.
        mvc.perform(multipart("/api/profile/import/pdf").file(new MockMultipartFile(
                        "file", "scan.pdf", "application/pdf", pdfWithText(" "))))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void aiImportsReport503WhenAiIsNotConfigured() throws Exception {
        ai.setConfigured(false);
        mvc.perform(multipart("/api/profile/import/pdf").file(new MockMultipartFile(
                        "file", "resume.pdf", "application/pdf", pdfWithText("Resume"))))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    void linkedInExportImportsWithoutAi() throws Exception {
        ai.setConfigured(false); // proves the ZIP import never calls the model
        byte[] zip = zip(Map.of(
                "Basic_LinkedInDataExport/Profile.csv",
                "First Name,Last Name,Headline,Summary,Geo Location,Websites\n"
                        + "Ada,Lovelace,Analytical Engine Programmer,\"First line\nSecond line\",London,\"[PORTFOLIO:https://ada.example.com,OTHER:https://github.com/ada]\"\n",
                "Email Addresses.csv", "Email Address,Confirmed,Primary,Updated On\nold@example.com,Yes,No,\nada@example.com,Yes,Yes,\n",
                "Positions.csv", "Company Name,Title,Description,Location,Started On,Finished On\n"
                        + "Acme,\"Engineer, Platform\",\"Built \"\"fast\"\" things\",London,Mar 2020,\n"
                        + "Globex,Intern,,Paris,Jun 2018,Aug 2018\n",
                "Education.csv", "School Name,Start Date,End Date,Notes,Degree Name,Activities\nState University,2014,2018,,B.S. Mathematics,Chess club\n",
                "Skills.csv", "Name\nJava\nSQL\n",
                "Certifications.csv", "Name,Url,Authority,Started On,Finished On,License Number\nAWS Developer,https://aws.example.com/cert,Amazon Web Services,Nov 2023,,123\n"));

        String preview = mvc.perform(multipart("/api/profile/import/linkedin")
                        .file(new MockMultipartFile("file", "export.zip", "application/zip", zip)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.source").value("linkedin"))
                .andExpect(jsonPath("$.basics.fullName").value("Ada Lovelace"))
                .andExpect(jsonPath("$.basics.email").value("ada@example.com"))
                .andExpect(jsonPath("$.basics.githubUrl").value("https://github.com/ada"))
                .andExpect(jsonPath("$.basics.websiteUrl").value("https://ada.example.com"))
                .andExpect(jsonPath("$.basics.summary").value("First line\nSecond line"))
                .andExpect(jsonPath("$.skills", contains("Java", "SQL")))
                .andExpect(jsonPath("$.entries[0].title").value("Engineer, Platform"))
                .andExpect(jsonPath("$.entries[0].description").value("Built \"fast\" things"))
                .andExpect(jsonPath("$.entries[0].current").value(true))
                .andExpect(jsonPath("$.entries[1].current").value(false))
                .andExpect(jsonPath("$.entries[1].endDate").value("2018-08-01"))
                .andExpect(jsonPath("$.entries[2].title").value("B.S. Mathematics"))
                .andExpect(jsonPath("$.entries[2].organization").value("State University"))
                .andExpect(jsonPath("$.entries[3].section").value("CERTIFICATION"))
                .andExpect(jsonPath("$.warnings", hasSize(0)))
                .andReturn().getResponse().getContentAsString();

        // Applying the same preview twice adds nothing the second time.
        JsonNode body = json.readTree(preview);
        Map<String, Object> apply = Map.of("basics", body.get("basics"), "overwriteBasics", false,
                "skills", body.get("skills"), "entries", body.get("entries"));
        sendJson(post("/api/profile/import/apply"), apply)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entriesAdded").value(4))
                .andExpect(jsonPath("$.skillsAdded").value(2))
                .andExpect(jsonPath("$.profile.fullName").value("Ada Lovelace"));
        sendJson(post("/api/profile/import/apply"), apply)
                .andExpect(jsonPath("$.entriesAdded").value(0))
                .andExpect(jsonPath("$.entriesSkipped").value(4))
                .andExpect(jsonPath("$.skillsAdded").value(0));
    }

    @Test
    void applyKeepsExistingContactDetailsUnlessAskedToOverwrite() throws Exception {
        sendJson(put("/api/profile"), Map.of("fullName", "Ada L.", "skills", List.of("Java")));
        Map<String, Object> basics = Map.of("fullName", "Ada Lovelace", "headline", "Engineer");

        sendJson(post("/api/profile/import/apply"), Map.of("basics", basics, "overwriteBasics", false, "skills", List.of("java", "Go")))
                .andExpect(jsonPath("$.profile.fullName").value("Ada L."))
                .andExpect(jsonPath("$.profile.headline").value("Engineer"))
                .andExpect(jsonPath("$.profile.skills", contains("Java", "Go")));
        sendJson(post("/api/profile/import/apply"), Map.of("basics", basics, "overwriteBasics", true))
                .andExpect(jsonPath("$.profile.fullName").value("Ada Lovelace"));
    }

    @Test
    void importedEntriesAreSortedNewestFirstWithinTheirSection() throws Exception {
        createEntry("EXPERIENCE", "Junior Developer", "First Co", "2014-01-01", "2016-06-01", false);
        List<Map<String, Object>> entries = List.of(
                Map.of("section", "EXPERIENCE", "title", "Engineer", "organization", "Middle Co",
                        "startDate", "2016-07-01", "endDate", "2020-01-01", "current", false),
                Map.of("section", "EXPERIENCE", "title", "Senior Engineer", "organization", "Now Co",
                        "startDate", "2020-02-01", "current", true));
        sendJson(post("/api/profile/import/apply"), Map.of("overwriteBasics", false, "entries", entries))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profile.entries[*].title", contains("Senior Engineer", "Engineer", "Junior Developer")));
    }

    @Test
    void rejectsFilesThatAreNotLinkedInExports() throws Exception {
        mvc.perform(multipart("/api/profile/import/linkedin")
                        .file(new MockMultipartFile("file", "x.zip", "application/zip", "plain text".getBytes(StandardCharsets.UTF_8))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(multipart("/api/profile/import/linkedin")
                        .file(new MockMultipartFile("file", "x.zip", "application/zip", zip(Map.of("Connections.csv", "First Name\nBob\n")))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("doesn't contain LinkedIn profile data")));
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private long createEntry(String section, String title, String organization, String start, String end,
                             boolean current) throws Exception {
        JobBody body = new JobBody().with("section", section).with("title", title).with("current", current);
        if (organization != null) body.with("organization", organization);
        if (start != null) body.with("startDate", start);
        if (end != null) body.with("endDate", end);
        return idOf(sendJson(post("/api/profile/entries"), body).andExpect(status().isCreated()));
    }

    static byte[] zip(Map<String, String> files) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(out)) {
            for (Map.Entry<String, String> file : files.entrySet()) {
                zip.putNextEntry(new ZipEntry(file.getKey()));
                zip.write(file.getValue().getBytes(StandardCharsets.UTF_8));
                zip.closeEntry();
            }
        }
        return out.toByteArray();
    }

    static byte[] pdfWithText(String text) throws Exception {
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            document.addPage(page);
            try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                content.beginText();
                content.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                content.newLineAtOffset(72, 720);
                content.showText(text);
                content.endText();
            }
            document.save(out);
            return out.toByteArray();
        }
    }
}
