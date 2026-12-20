package com.gadatiaamaan.server.service;

import com.gadatiaamaan.server.ai.Texts;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Checks the single user's password (from {@code APP_PASSWORD}) and limits repeated failures per client address.
 * Sign-in is disabled when no password is configured.
 */
@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    static final int MAX_FAILURES = 5;
    static final Duration LOCKOUT = Duration.ofMinutes(15);
    private static final int MAX_TRACKED_ADDRESSES = 10_000;

    private final byte[] passwordHash;
    private final Clock clock;
    private final Map<String, Failures> failures = new ConcurrentHashMap<>();

    private record Failures(int count, Instant firstAt) {}

    public AuthService(@Value("${app.auth.password:}") String password, Clock clock) {
        this.passwordHash = Texts.isBlank(password) ? null : sha256(password);
        this.clock = clock;
        if (passwordHash == null) {
            log.warn("APP_PASSWORD is not set, so sign-in is disabled. Set it before exposing MyCareerTrack beyond your own computer.");
        }
    }

    public boolean isEnabled() {
        return passwordHash != null;
    }

    /**
     * @throws ResponseStatusException 429 after {@value #MAX_FAILURES} failures from the same address within
     *                                 the lockout window, 401 for a wrong password
     */
    public void verify(String password, String clientAddress) {
        Instant now = clock.instant();
        if (failures.size() > MAX_TRACKED_ADDRESSES) {
            failures.values().removeIf(f -> f.firstAt().plus(LOCKOUT).isBefore(now));
        }
        Failures previous = failures.get(clientAddress);
        if (previous != null && previous.firstAt().plus(LOCKOUT).isBefore(now)) {
            failures.remove(clientAddress);
            previous = null;
        }
        if (previous != null && previous.count() >= MAX_FAILURES) {
            long minutes = Math.max(1, Duration.between(now, previous.firstAt().plus(LOCKOUT)).toMinutes());
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Too many failed attempts. Try again in " + minutes + " minute" + (minutes == 1 ? "" : "s") + ".");
        }
        // Compare digests in constant time so response timing reveals nothing about the password.
        if (password == null || !MessageDigest.isEqual(passwordHash, sha256(password))) {
            failures.merge(clientAddress, new Failures(1, now), (old, ignored) -> new Failures(old.count() + 1, old.firstAt()));
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Incorrect password.");
        }
        failures.remove(clientAddress);
    }

    private static byte[] sha256(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is unavailable", e);
        }
    }
}
