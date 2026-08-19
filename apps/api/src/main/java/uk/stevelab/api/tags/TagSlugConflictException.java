package uk.stevelab.api.tags;

public class TagSlugConflictException extends RuntimeException {
    public TagSlugConflictException(String slug) {
        super("A tag with slug '" + slug + "' already exists.");
    }
}
