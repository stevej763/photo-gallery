package uk.stevelab.api;

import java.util.List;
import java.util.Map;

/**
 * Secrets the API refuses to start without. They have no defaults, so a server with a gap in its .env
 * cannot come up with a guessable admin password or storage key.
 */
final class RequiredSettings {
    static final List<String> NAMES = List.of(
            "ADMIN_USERNAME", "ADMIN_PASSWORD", "DATABASE_PASSWORD", "S3_ACCESS_KEY", "S3_SECRET_KEY");

    private RequiredSettings() {
    }

    /** The required names that are unset or blank in env, in NAMES order. */
    static List<String> missing(Map<String, String> env) {
        return NAMES.stream().filter(name -> env.get(name) == null || env.get(name).isBlank()).toList();
    }

    static String message(List<String> missing) {
        return "Cannot start: required settings are not set: " + String.join(", ", missing)
                + ". Set them in .env (see .env.example) and start again.";
    }
}
