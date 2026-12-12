package uk.stevelab.api.collections;

public class TooManyPinAttemptsException extends RuntimeException {
    public TooManyPinAttemptsException() {
        super("Too many PIN attempts. Try again later.");
    }
}
