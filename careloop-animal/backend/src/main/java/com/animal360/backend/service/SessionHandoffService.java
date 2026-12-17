package com.animal360.backend.service;

import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Service
public class SessionHandoffService {

    private static final long TTL =
            TimeUnit.SECONDS.toNanos(30);

    private static final int MAX_PENDING = 1000;

    private final SecureRandom random =
            new SecureRandom();

    private final Map<String, SessionEntry> sessions =
            new HashMap<>();

    private record SessionEntry(
            String token,
            long expiresAt
    ) {}

    public synchronized String issue(String token) {

        long now = System.nanoTime();

        sessions.entrySet().removeIf(
                entry -> now - entry.getValue().expiresAt() >= 0
        );

        if (sessions.size() >= MAX_PENDING) {
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Too many pending sessions"
            );
        }

        byte[] bytes = new byte[32];
        random.nextBytes(bytes);

        String code = Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(bytes);

        sessions.put(
                digest(code),
                new SessionEntry(token, now + TTL)
        );

        return code;
    }

    public synchronized String redeem(String code) {

        if (code == null ||
                !code.matches("[A-Za-z0-9_-]{43}")) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid session code"
            );
        }

        SessionEntry entry = sessions.remove(
                digest(code)
        );

        if (entry == null ||
                System.nanoTime() - entry.expiresAt() >= 0) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid or expired session code"
            );
        }

        return entry.token();
    }

    private String digest(String code) {

        try {
            MessageDigest sha256 =
                    MessageDigest.getInstance("SHA-256");

            byte[] hash = sha256.digest(
                    code.getBytes(StandardCharsets.UTF_8)
            );

            return Base64.getUrlEncoder()
                    .withoutPadding()
                    .encodeToString(hash);

        } catch (Exception exception) {
            throw new IllegalStateException(
                    "Session code processing failed",
                    exception
            );
        }
    }
}