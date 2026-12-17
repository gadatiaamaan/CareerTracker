package com.gadatiaamaan.server.service.imports;

import com.gadatiaamaan.server.ai.Texts;
import com.gadatiaamaan.server.dto.ImportedBasics;
import com.gadatiaamaan.server.dto.ProfileEntryRequest;
import com.gadatiaamaan.server.dto.ProfileImportPreview;
import com.gadatiaamaan.server.model.ProfileSection;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Reads the ZIP from LinkedIn's "Get a copy of your data" export (Settings → Data privacy). The CSV files are
 * already structured, so no AI is needed and nothing leaves the server. Missing files are reported as warnings.
 */
public final class LinkedInExportParser {

    /** Limits that stop a malicious ZIP from exhausting memory. */
    static final int MAX_FILES = 500;
    static final long MAX_CSV_BYTES = 5L * 1024 * 1024;
    static final long MAX_TOTAL_BYTES = 25L * 1024 * 1024;

    private static final Pattern URL = Pattern.compile("https?://[^\\s,\\]\\[\"]+", Pattern.CASE_INSENSITIVE);

    private LinkedInExportParser() {}

    public static ProfileImportPreview parse(InputStream zip) {
        Map<String, String> files = readCsvFiles(zip);
        List<String> warnings = new ArrayList<>();
        List<ProfileEntryRequest> entries = new ArrayList<>();

        entries.addAll(rows(files, "positions.csv", "title").stream().map(r -> entry(ProfileSection.EXPERIENCE,
                r.get("title"), r.get("company name"), r.get("location"), r.get("started on"), r.get("finished on"),
                r.get("description"), null)).filter(Objects::nonNull).toList());
        entries.addAll(rows(files, "education.csv", "school name").stream().map(r -> entry(ProfileSection.EDUCATION,
                firstNonBlank(r.get("degree name"), r.get("school name")), r.get("school name"), null,
                r.get("start date"), r.get("end date"), joinLines(r.get("notes"), r.get("activities")), null))
                .filter(Objects::nonNull).toList());
        entries.addAll(rows(files, "projects.csv", "title").stream().map(r -> entry(ProfileSection.PROJECT,
                r.get("title"), null, null, r.get("started on"), r.get("finished on"), r.get("description"),
                r.get("url"))).filter(Objects::nonNull).toList());
        entries.addAll(rows(files, "certifications.csv", "name").stream().map(r -> entry(ProfileSection.CERTIFICATION,
                r.get("name"), r.get("authority"), null, r.get("started on"), r.get("finished on"), null,
                r.get("url"))).filter(Objects::nonNull).toList());
        entries.addAll(rows(files, "volunteering.csv", "role").stream().map(r -> entry(ProfileSection.VOLUNTEER,
                r.get("role"), r.get("company name"), null, r.get("started on"), r.get("finished on"),
                joinLines(r.get("cause") == null || r.get("cause").isBlank() ? null : "Cause: " + r.get("cause"),
                        r.get("description")), null)).filter(Objects::nonNull).toList());

        List<String> skills = rows(files, "skills.csv", "name").stream()
                .map(r -> Texts.clean(r.get("name"))).filter(Objects::nonNull).toList();

        ImportedBasics basics = basics(files);

        if (!files.containsKey("positions.csv")) {
            warnings.add("No Positions.csv was found, so no work experience was imported. LinkedIn's smaller "
                    + "export can leave it out: request the larger archive, or import your resume PDF instead.");
        }
        if (!files.containsKey("skills.csv")) {
            warnings.add("No Skills.csv was found, so no skills were imported.");
        }
        if (entries.isEmpty() && skills.isEmpty() && basics.equals(ImportedBasics.empty())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "That ZIP doesn't contain LinkedIn profile data (Profile.csv, Positions.csv, Education.csv, ...).");
        }
        return new ProfileImportPreview("linkedin", basics, skills, entries, warnings);
    }

    private static ImportedBasics basics(Map<String, String> files) {
        Map<String, String> profile = rows(files, "profile.csv", "first name").stream().findFirst().orElse(Map.of());
        String fullName = Texts.clean(Stream.of(profile.get("first name"), profile.get("last name"))
                .filter(s -> s != null && !s.isBlank()).map(String::strip).collect(Collectors.joining(" ")));

        List<Map<String, String>> emails = rows(files, "email addresses.csv", "email address");
        String email = emails.stream()
                .filter(r -> "yes".equalsIgnoreCase(r.get("primary"))).findFirst()
                .or(() -> emails.stream().findFirst())
                .map(r -> Texts.clean(r.get("email address"))).orElse(null);

        String phone = Stream.concat(rows(files, "phonenumbers.csv", "number").stream(),
                        rows(files, "phone numbers.csv", "number").stream())
                .map(r -> Texts.clean(r.get("number"))).filter(Objects::nonNull).findFirst().orElse(null);

        String githubUrl = null;
        String websiteUrl = null;
        Matcher urls = URL.matcher(Objects.requireNonNullElse(profile.get("websites"), ""));
        while (urls.find()) {
            String url = urls.group();
            if (url.toLowerCase(Locale.ROOT).contains("github.com")) {
                githubUrl = githubUrl == null ? url : githubUrl;
            } else if (websiteUrl == null) {
                websiteUrl = url;
            }
        }
        return new ImportedBasics(fullName, Texts.clean(profile.get("headline")), email, phone,
                Texts.clean(profile.get("geo location")), null, githubUrl, websiteUrl,
                Texts.clean(profile.get("summary")));
    }

    private static ProfileEntryRequest entry(ProfileSection section, String title, String organization,
                                             String location, String start, String end, String description,
                                             String url) {
        String cleanTitle = Texts.clean(title);
        if (cleanTitle == null) return null;
        boolean current = Texts.isBlank(end) && section != ProfileSection.CERTIFICATION
                && section != ProfileSection.EDUCATION && MonthDates.parse(start) != null
                || MonthDates.meansPresent(end);
        String cleanUrl = Texts.clean(url);
        return new ProfileEntryRequest(section, cleanTitle, Texts.clean(organization), Texts.clean(location),
                MonthDates.parse(start), current ? null : MonthDates.parse(end), current,
                Texts.clean(description), cleanUrl != null && cleanUrl.matches("(?i)https?://\\S+") ? cleanUrl : null);
    }

    private static List<Map<String, String>> rows(Map<String, String> files, String file, String expectedColumn) {
        String content = files.get(file);
        return content == null ? List.of() : CsvReader.read(content, expectedColumn);
    }

    /** Reads every CSV in the ZIP, keyed by lower-cased file name (folders ignored). */
    private static Map<String, String> readCsvFiles(InputStream input) {
        Map<String, String> files = new HashMap<>();
        long total = 0;
        int count = 0;
        try (ZipInputStream zip = new ZipInputStream(input, StandardCharsets.UTF_8)) {
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                if (++count > MAX_FILES) throw tooLarge();
                String name = entry.getName().substring(entry.getName().lastIndexOf('/') + 1).toLowerCase(Locale.ROOT);
                if (entry.isDirectory() || !name.endsWith(".csv")) continue;
                byte[] bytes = readLimited(zip);
                total += bytes.length;
                if (total > MAX_TOTAL_BYTES) throw tooLarge();
                files.put(name, new String(bytes, StandardCharsets.UTF_8));
            }
        } catch (IOException | IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "That file isn't a readable ZIP archive.");
        }
        if (count == 0) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "That file isn't a readable ZIP archive.");
        }
        return files;
    }

    private static byte[] readLimited(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int read;
        while ((read = in.read(buffer)) != -1) {
            if (out.size() + read > MAX_CSV_BYTES) throw tooLarge();
            out.write(buffer, 0, read);
        }
        return out.toByteArray();
    }

    private static ResponseStatusException tooLarge() {
        return new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "That archive is too large to import.");
    }

    private static String firstNonBlank(String a, String b) {
        return Texts.isBlank(a) ? b : a;
    }

    private static String joinLines(String... values) {
        String joined = Stream.of(values).map(Texts::clean).filter(Objects::nonNull).collect(Collectors.joining("\n"));
        return joined.isEmpty() ? null : joined;
    }

    /** Convenience for tests and callers holding the whole upload in memory. */
    public static ProfileImportPreview parse(byte[] zip) {
        return parse(new ByteArrayInputStream(zip));
    }
}
