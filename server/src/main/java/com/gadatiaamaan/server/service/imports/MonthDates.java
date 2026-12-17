package com.gadatiaamaan.server.service.imports;

import java.time.LocalDate;
import java.time.Month;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Parses the loose month/year dates found in resumes and LinkedIn exports into the first day of that month.
 * Accepts "2021-03", "2021-03-15", "03/2021", "Mar 2021", "March 2021", and "2021" (as January).
 */
public final class MonthDates {

    private static final Pattern ISO = Pattern.compile("^(\\d{4})-(\\d{1,2})(?:-\\d{1,2})?$");
    private static final Pattern NUMERIC = Pattern.compile("^(\\d{1,2})/(\\d{4})$");
    private static final Pattern NAMED = Pattern.compile("^([A-Za-z]+)\\.?,?\\s+(\\d{4})$");
    private static final Pattern YEAR = Pattern.compile("^(\\d{4})$");

    private static final Map<String, Month> MONTHS = Stream.of(Month.values()).flatMap(m -> {
        String full = m.name().toLowerCase(Locale.ROOT);
        return Stream.of(Map.entry(full, m), Map.entry(full.substring(0, 3), m));
    }).collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue, (a, b) -> a));

    private MonthDates() {}

    /** The first day of the month, or null if the text is blank, "Present", or not understood. */
    public static LocalDate parse(String text) {
        if (text == null) return null;
        String value = text.strip();
        if (value.isEmpty()) return null;
        try {
            Matcher m;
            if ((m = ISO.matcher(value)).matches()) return of(m.group(1), m.group(2));
            if ((m = NUMERIC.matcher(value)).matches()) return of(m.group(2), m.group(1));
            if ((m = YEAR.matcher(value)).matches()) return of(m.group(1), "1");
            if ((m = NAMED.matcher(value)).matches()) {
                String name = m.group(1).toLowerCase(Locale.ROOT);
                Month month = MONTHS.get(name.length() > 3 && !MONTHS.containsKey(name) ? name.substring(0, 3) : name);
                return month == null ? null : LocalDate.of(Integer.parseInt(m.group(2)), month, 1);
            }
        } catch (java.time.DateTimeException e) {
            return null;
        }
        return null;
    }

    /** Whether the text means the role is ongoing. */
    public static boolean meansPresent(String text) {
        return text != null && text.strip().matches("(?i)present|current|now|ongoing");
    }

    private static LocalDate of(String year, String month) {
        return LocalDate.of(Integer.parseInt(year), Integer.parseInt(month), 1);
    }
}
