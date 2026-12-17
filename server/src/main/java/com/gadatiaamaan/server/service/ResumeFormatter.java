package com.gadatiaamaan.server.service;

import com.gadatiaamaan.server.ai.Texts;
import com.gadatiaamaan.server.model.Profile;
import com.gadatiaamaan.server.model.ProfileEntry;
import com.gadatiaamaan.server.model.ProfileSection;

import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Writes a resume as plain text with a small Markdown subset that the frontend renders for printing:
 * {@code #} for the name, {@code ##} for sections, {@code ###} for entries, and {@code -} for bullets.
 * Plain text keeps the result editable and ATS-friendly.
 */
public final class ResumeFormatter {

    private static final DateTimeFormatter MONTH_YEAR = DateTimeFormatter.ofPattern("MMM yyyy", Locale.ENGLISH);
    private static final String SEPARATOR = " · ";

    private static final Map<ProfileSection, String> HEADINGS = new EnumMap<>(Map.of(
            ProfileSection.EXPERIENCE, "Experience",
            ProfileSection.PROJECT, "Projects",
            ProfileSection.EDUCATION, "Education",
            ProfileSection.CERTIFICATION, "Certifications",
            ProfileSection.VOLUNTEER, "Volunteer Experience"));

    private ResumeFormatter() {}

    /** One resume entry: the profile entry and the bullets to print under it. */
    public record Item(ProfileEntry entry, List<String> bullets) {}

    /**
     * @param items entries in the order to print; they are grouped by section in resume order
     */
    public static String format(Profile profile, String summary, List<String> skills, List<Item> items) {
        StringBuilder out = new StringBuilder();

        out.append("# ").append(Objects.requireNonNullElse(Texts.clean(profile.getFullName()), "Your Name")).append('\n');
        if (!Texts.isBlank(profile.getHeadline())) {
            out.append(profile.getHeadline().strip()).append('\n');
        }
        String contact = Stream.of(profile.getLocation(), profile.getEmail(), profile.getPhone(),
                        displayUrl(profile.getLinkedinUrl()), displayUrl(profile.getGithubUrl()),
                        displayUrl(profile.getWebsiteUrl()))
                .map(Texts::clean)
                .filter(Objects::nonNull)
                .collect(Collectors.joining(SEPARATOR));
        if (!contact.isEmpty()) {
            out.append(contact).append('\n');
        }

        if (!Texts.isBlank(summary)) {
            out.append("\n## Summary\n").append(summary.strip()).append('\n');
        }
        if (!skills.isEmpty()) {
            out.append("\n## Skills\n").append(String.join(SEPARATOR, skills)).append('\n');
        }

        for (ProfileSection section : ProfileSection.values()) {
            List<Item> inSection = items.stream().filter(i -> i.entry().getSection() == section).toList();
            if (inSection.isEmpty()) continue;
            out.append("\n## ").append(HEADINGS.get(section)).append('\n');
            for (Item item : inSection) {
                appendItem(out, item);
            }
        }
        return out.toString().strip() + "\n";
    }

    private static void appendItem(StringBuilder out, Item item) {
        ProfileEntry e = item.entry();
        out.append("### ").append(e.getTitle().strip());
        if (!Texts.isBlank(e.getOrganization())) {
            out.append(" — ").append(e.getOrganization().strip());
        }
        out.append('\n');
        String meta = Stream.of(Texts.clean(e.getLocation()), dateRange(e), displayUrl(e.getUrl()))
                .filter(Objects::nonNull)
                .collect(Collectors.joining(SEPARATOR));
        if (!meta.isEmpty()) {
            out.append(meta).append('\n');
        }
        for (String bullet : item.bullets()) {
            out.append("- ").append(bullet).append('\n');
        }
    }

    /** "Jan 2021 – Present", "Jan 2019 – Mar 2021", "Mar 2023", or null. */
    static String dateRange(ProfileEntry e) {
        String start = e.getStartDate() == null ? null : MONTH_YEAR.format(e.getStartDate());
        String end = e.isCurrent() ? "Present" : e.getEndDate() == null ? null : MONTH_YEAR.format(e.getEndDate());
        if (start == null) return end;
        if (end == null || end.equals(start)) return start;
        return start + " – " + end;
    }

    /** Splits a description into bullets: one per non-empty line, without leading bullet characters. */
    public static List<String> bullets(String description) {
        if (Texts.isBlank(description)) return List.of();
        List<String> result = new ArrayList<>();
        for (String line : description.split("\\R")) {
            String cleaned = line.strip().replaceFirst("^[-*•·▪◦]+\\s*", "").strip();
            if (!cleaned.isEmpty()) result.add(cleaned);
        }
        return result;
    }

    /** "https://www.github.com/jdoe/" → "github.com/jdoe". */
    static String displayUrl(String url) {
        if (Texts.isBlank(url)) return null;
        return url.strip().replaceFirst("(?i)^https?://", "").replaceFirst("(?i)^www\\.", "").replaceFirst("/+$", "");
    }

    /** Month-and-year text used in prompts, e.g. "Jan 2021 – Present". */
    public static String promptDates(ProfileEntry e) {
        return Objects.requireNonNullElse(dateRange(e), "dates not given");
    }
}
