package uk.stevelab.api.media;

import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

/** Moved photos go to the end of the target collection, in the order given. */
public record MovePhotosRequest(@NotEmpty List<@NotNull UUID> photoIds, @NotNull UUID collectionId) {
}
