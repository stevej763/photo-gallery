package uk.stevelab.api.tags;

import java.util.UUID;

public class TagNotFoundException extends RuntimeException {
    public TagNotFoundException(UUID id) {
        super("Tag not found: " + id);
    }

    public TagNotFoundException(String slug) {
        super("Tag not found: " + slug);
    }
}
