package com.gadatiaamaan.server.service;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Normalizes job URLs so that links to the same posting compare equal.
 * <p>
 * Ignores the host's letter case, the fragment, trailing slashes, and known tracking parameters.
 * Every other query parameter is kept, because many job sites put the job ID there.
 * The saved URL is never changed; this is only used for comparison.
 */
public final class JobUrls {

    private static final Set<String> TRACKING_PARAMS = Set.of("trk", "trackingid", "refid", "gclid", "fbclid");

    private JobUrls() {}

    /** Returns a comparison key for {@code url}, or {@code null} if it is blank. */
    public static String normalize(String url) {
        if (url == null || url.isBlank()) return null;
        String trimmed = url.trim();
        try {
            URI uri = new URI(trimmed);
            if (uri.getHost() == null) return trimmed;

            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            String host = uri.getHost().toLowerCase(Locale.ROOT);
            String port = uri.getPort() == -1 ? "" : ":" + uri.getPort();
            String path = uri.getRawPath() == null ? "" : uri.getRawPath().replaceAll("/+$", "");
            String query = uri.getRawQuery() == null ? "" : Arrays.stream(uri.getRawQuery().split("&"))
                    .filter(param -> !param.isEmpty() && !isTrackingParam(param))
                    .collect(Collectors.joining("&"));

            return scheme + "://" + host + port + path + (query.isEmpty() ? "" : "?" + query);
        } catch (URISyntaxException e) {
            return trimmed;
        }
    }

    public static boolean sameJob(String a, String b) {
        String na = normalize(a);
        return na != null && na.equals(normalize(b));
    }

    private static boolean isTrackingParam(String param) {
        String name = param.split("=", 2)[0].toLowerCase(Locale.ROOT);
        return name.startsWith("utm_") || TRACKING_PARAMS.contains(name);
    }
}
