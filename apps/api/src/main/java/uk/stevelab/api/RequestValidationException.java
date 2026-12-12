package uk.stevelab.api;

/**
 * A request the API refuses because of what it asks for (a taken slug, a missing PIN, an unreadable image...).
 * Answered with 400 and the message, so the message must be written for the admin or visitor to read.
 * Other exceptions never show their message: a library's IllegalArgumentException becomes a plain 500.
 */
public class RequestValidationException extends RuntimeException {
    public RequestValidationException(String message) {
        super(message);
    }

    public RequestValidationException(String message, Throwable cause) {
        super(message, cause);
    }
}
