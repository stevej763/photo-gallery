package uk.stevelab.api.media;

public class PhotoOrderConflictException extends RuntimeException {
    public PhotoOrderConflictException() {
        super("The photo list has changed since it was loaded. Reload and try again.");
    }
}
