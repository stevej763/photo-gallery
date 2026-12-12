package uk.stevelab.api.collections;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

/**
 * In-memory sliding-window limit on failed PIN attempts.
 *
 * Two limits apply: per collection and client IP, and per collection across all IPs. The client IP
 * comes from X-Forwarded-For, which a caller hitting the API directly can forge, so the per-collection
 * cap is what actually bounds a brute-force attempt.
 */
@Component
public class PinAttemptLimiter {
    private static final Duration WINDOW = Duration.ofMinutes(15);
    private static final int MAX_FAILURES_PER_CLIENT = 5;
    private static final int MAX_FAILURES_PER_COLLECTION = 50;

    private final Map<String, Deque<Instant>> failures = new ConcurrentHashMap<>();

    public boolean isLimited(String slug, String clientIp) {
        return count(clientKey(slug, clientIp)) >= MAX_FAILURES_PER_CLIENT
                || count(collectionKey(slug)) >= MAX_FAILURES_PER_COLLECTION;
    }

    public void recordFailure(String slug, String clientIp) {
        record(clientKey(slug, clientIp));
        record(collectionKey(slug));
    }

    public void clear(String slug, String clientIp) {
        failures.remove(clientKey(slug, clientIp));
    }

    private int count(String key) {
        Deque<Instant> attempts = failures.get(key);
        if (attempts == null) return 0;
        synchronized (attempts) {
            prune(attempts);
            if (attempts.isEmpty()) failures.remove(key, attempts);
            return attempts.size();
        }
    }

    private void record(String key) {
        Deque<Instant> attempts = failures.computeIfAbsent(key, ignored -> new ArrayDeque<>());
        synchronized (attempts) {
            prune(attempts);
            attempts.addLast(Instant.now());
        }
    }

    private void prune(Deque<Instant> attempts) {
        Instant cutoff = Instant.now().minus(WINDOW);
        while (!attempts.isEmpty() && attempts.peekFirst().isBefore(cutoff)) {
            attempts.removeFirst();
        }
    }

    private String clientKey(String slug, String clientIp) {
        return slug + "|" + clientIp;
    }

    private String collectionKey(String slug) {
        return slug + "|*";
    }
}
