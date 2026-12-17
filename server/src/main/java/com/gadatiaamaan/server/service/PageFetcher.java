package com.gadatiaamaan.server.service;

import org.jsoup.Connection;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.util.Optional;

/**
 * Fetches a web page the user pointed to and returns its visible text. Every address visited, including each
 * redirect, must be public (see {@link PublicUrls}), so a hosted server cannot be used to reach internal services.
 */
@Component
public class PageFetcher {

    private static final Logger log = LoggerFactory.getLogger(PageFetcher.class);
    private static final int FETCH_TIMEOUT_MS = 12_000;
    private static final String USER_AGENT = "Mozilla/5.0 (compatible; CareerTracker/1.0)";
    private static final int MAX_REDIRECTS = 5;

    private final boolean allowPrivateUrls;

    /**
     * @param allowPrivateUrls whether pages may be fetched from private or local addresses. Off by default;
     *                         turn it on only to test against a page on your own machine.
     */
    public PageFetcher(@Value("${app.autofill.allow-private-urls:false}") boolean allowPrivateUrls) {
        this.allowPrivateUrls = allowPrivateUrls;
    }

    /** The page's visible text, or empty if it can't be fetched, isn't public, or has no text. */
    public Optional<String> fetchText(String url) {
        try {
            String text = fetch(url).body().text();
            return text.isBlank() ? Optional.empty() : Optional.of(text);
        } catch (IOException | IllegalArgumentException e) {
            log.info("Could not fetch {}: {}", url, e.getMessage());
            return Optional.empty();
        }
    }

    /** Follows redirects one hop at a time so every address visited passes the public-address check. */
    private Document fetch(String url) throws IOException {
        String current = url;
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            if (!allowPrivateUrls && !PublicUrls.isPublic(current)) {
                throw new IOException("Refusing to fetch a non-public address");
            }
            Connection.Response response = Jsoup.connect(current)
                    .userAgent(USER_AGENT)
                    .timeout(FETCH_TIMEOUT_MS)
                    .followRedirects(false)
                    .ignoreHttpErrors(true)
                    .execute();
            int status = response.statusCode();
            if (status >= 300 && status < 400 && response.hasHeader("Location")) {
                current = URI.create(current).resolve(response.header("Location")).toString();
                continue;
            }
            if (status >= 400) {
                throw new IOException("HTTP " + status);
            }
            return response.parse();
        }
        throw new IOException("Too many redirects");
    }
}
