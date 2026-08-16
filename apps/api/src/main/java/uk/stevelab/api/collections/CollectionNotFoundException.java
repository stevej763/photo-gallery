package uk.stevelab.api.collections;

import java.util.UUID;

public class CollectionNotFoundException extends RuntimeException {
    public CollectionNotFoundException(UUID id) {
        super("Collection not found: " + id);
    }

    public CollectionNotFoundException(String slug) {
        super("Collection not found: " + slug);
    }
}