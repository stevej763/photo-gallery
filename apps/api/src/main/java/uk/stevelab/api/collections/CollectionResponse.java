package uk.stevelab.api.collections;

import java.time.OffsetDateTime;
import java.util.UUID;

public record CollectionResponse(
        UUID id,
        String slug,
        String title,
        String description,
        CollectionVisibility visibility,
        boolean passwordProtected,
        int photoCount,
        boolean homepage,
        OffsetDateTime publishedAt,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {
}