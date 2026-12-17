package com.gadatiaamaan.server.dto;

/** Regular expressions shared by request validation. */
public final class ValidationPatterns {

    private ValidationPatterns() {}

    /** Empty, or an http(s) URL with no spaces. */
    public static final String OPTIONAL_HTTP_URL = "(?i)(https?://\\S+)?";
    public static final String URL_MESSAGE = "must start with http:// or https://";
}
