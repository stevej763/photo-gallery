package uk.stevelab.api.collections;

import java.time.OffsetDateTime;
import java.util.UUID;

/** cover is null when the collection has no photos. */
public record AdminCollectionResponse(
        UUID id,
        String slug,
        String title,
        String description,
        CollectionVisibility visibility,
        boolean passwordProtected,
        int photoCount,
        boolean homepage,
        boolean allowDownloads,
        CoverPhoto cover,
        OffsetDateTime publishedAt,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {
}
