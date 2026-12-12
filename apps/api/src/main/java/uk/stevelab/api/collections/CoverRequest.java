package uk.stevelab.api.collections;

import java.util.UUID;

/** photoId null clears the choice, so the first photo becomes the cover again. */
public record CoverRequest(UUID photoId) {
}
