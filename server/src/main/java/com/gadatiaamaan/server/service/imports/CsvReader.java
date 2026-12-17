package com.gadatiaamaan.server.service.imports;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * A small RFC 4180 CSV reader: quoted fields, doubled quotes, and line breaks inside quotes.
 * Rows are returned as maps keyed by lower-cased header name.
 */
final class CsvReader {

    private CsvReader() {}

    /**
     * @param expectedColumn a column the header row must contain; rows before it (such as LinkedIn's
     *                       "Notes:" preamble) are skipped
     */
    static List<Map<String, String>> read(String content, String expectedColumn) {
        List<List<String>> rows = parse(content.startsWith("﻿") ? content.substring(1) : content);
        String expected = expectedColumn.toLowerCase(Locale.ROOT);
        int headerIndex = -1;
        for (int i = 0; i < rows.size(); i++) {
            if (rows.get(i).stream().anyMatch(c -> c.strip().equalsIgnoreCase(expected))) {
                headerIndex = i;
                break;
            }
        }
        if (headerIndex < 0) return List.of();

        List<String> header = rows.get(headerIndex).stream().map(h -> h.strip().toLowerCase(Locale.ROOT)).toList();
        List<Map<String, String>> result = new ArrayList<>();
        for (List<String> row : rows.subList(headerIndex + 1, rows.size())) {
            if (row.stream().allMatch(String::isBlank)) continue;
            Map<String, String> record = new LinkedHashMap<>();
            for (int c = 0; c < header.size(); c++) {
                record.put(header.get(c), c < row.size() ? row.get(c).strip() : "");
            }
            result.add(record);
        }
        return result;
    }

    private static List<List<String>> parse(String content) {
        List<List<String>> rows = new ArrayList<>();
        List<String> row = new ArrayList<>();
        StringBuilder field = new StringBuilder();
        boolean quoted = false;
        for (int i = 0; i < content.length(); i++) {
            char ch = content.charAt(i);
            if (quoted) {
                if (ch == '"' && i + 1 < content.length() && content.charAt(i + 1) == '"') {
                    field.append('"');
                    i++;
                } else if (ch == '"') {
                    quoted = false;
                } else {
                    field.append(ch);
                }
            } else if (ch == '"') {
                quoted = true;
            } else if (ch == ',') {
                row.add(field.toString());
                field.setLength(0);
            } else if (ch == '\n' || ch == '\r') {
                if (ch == '\r' && i + 1 < content.length() && content.charAt(i + 1) == '\n') i++;
                row.add(field.toString());
                field.setLength(0);
                rows.add(row);
                row = new ArrayList<>();
            } else {
                field.append(ch);
            }
        }
        if (field.length() > 0 || !row.isEmpty()) {
            row.add(field.toString());
            rows.add(row);
        }
        return rows;
    }
}
