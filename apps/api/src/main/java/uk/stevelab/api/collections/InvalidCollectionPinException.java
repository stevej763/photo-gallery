package uk.stevelab.api.collections;

public class InvalidCollectionPinException extends RuntimeException {
    public InvalidCollectionPinException() {
        super("The collection PIN is not valid.");
    }
}