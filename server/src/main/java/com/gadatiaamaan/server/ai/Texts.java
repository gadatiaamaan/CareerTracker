package com.gadatiaamaan.server.ai;

/** Small text helpers shared by the services that build prompts. */
public final class Texts {

    private Texts() {}

    public static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    /** Trims the value, returning null when nothing is left. */
    public static String clean(String value) {
        if (value == null) return null;
        String trimmed = value.strip();
        return trimmed.isEmpty() ? null : trimmed;
    }

    /** Shortens text sent to the model so prompts stay within a predictable size. */
    public static String truncate(String value, int maxChars) {
        if (value == null) return "";
        return value.length() <= maxChars ? value : value.substring(0, maxChars) + "\n[…truncated]";
    }
}
