package uk.stevelab.api.collections;

public class CollectionAccessDeniedException extends RuntimeException {
    public CollectionAccessDeniedException() {
        super("Collection access has not been granted.");
    }
}